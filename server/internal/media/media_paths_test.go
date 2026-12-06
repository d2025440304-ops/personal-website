package media

import (
	"bytes"
	"context"
	"errors"
	"image"
	"image/color"
	"image/jpeg"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/aws/aws-sdk-go-v2/service/s3"
	webp "github.com/gen2brain/webp"

	"github.com/d2025440304-ops/personal-website/server/internal/store"
)

// scriptedObjectStore 与 service_test.go 里的 fakeObjectStore 分开：
// 那份 fake 的默认行为是"永远成功"，错误路径需要能注入失败的版本，
// 而不是把成功用例的语义改掉。
type scriptedObjectStore struct {
	puts      map[string][]byte
	deleted   []string
	putErr    error
	deleteErr error
}

func newScriptedObjectStore() *scriptedObjectStore {
	return &scriptedObjectStore{puts: make(map[string][]byte)}
}

func (f *scriptedObjectStore) Put(_ context.Context, key string, body []byte, _ string) error {
	if f.putErr != nil {
		return f.putErr
	}
	f.puts[key] = append([]byte(nil), body...)
	return nil
}

func (f *scriptedObjectStore) Delete(_ context.Context, key string) error {
	f.deleted = append(f.deleted, key)
	if f.deleteErr != nil {
		return f.deleteErr
	}
	delete(f.puts, key)
	return nil
}

func (f *scriptedObjectStore) PublicURL(key string) string { return "https://media.test/" + key }

type scriptedAssetRepo struct {
	assets    map[string]store.MediaAsset
	lookups   int
	createErr error
	lookupErr error
	usageErr  error
	usage     int
	lastLimit int
	deleted   []string
	// afterCreate 用来模拟并发上传：第一次按 sha 查不到，插入时撞到唯一约束，
	// 再查一次就能拿到先登记成功的那条记录。
	afterCreate *store.MediaAsset
}

func newScriptedAssetRepo() *scriptedAssetRepo {
	return &scriptedAssetRepo{assets: make(map[string]store.MediaAsset)}
}

func (f *scriptedAssetRepo) CreateMediaAsset(_ context.Context, asset store.MediaAsset) (store.MediaAsset, error) {
	if f.createErr != nil {
		return store.MediaAsset{}, f.createErr
	}
	if _, exists := f.assets[asset.SHA256]; exists {
		return store.MediaAsset{}, store.ErrMediaExists
	}
	f.assets[asset.SHA256] = asset
	return asset, nil
}

func (f *scriptedAssetRepo) MediaAssetBySHA256(_ context.Context, sha256 string) (store.MediaAsset, error) {
	f.lookups++
	if f.lookupErr != nil {
		return store.MediaAsset{}, f.lookupErr
	}
	if f.lookups > 1 && f.afterCreate != nil {
		return *f.afterCreate, nil
	}
	if asset, ok := f.assets[sha256]; ok {
		return asset, nil
	}
	return store.MediaAsset{}, store.ErrNotFound
}

func (f *scriptedAssetRepo) MediaAssetByID(_ context.Context, id string) (store.MediaAsset, error) {
	for _, asset := range f.assets {
		if asset.ID == id {
			return asset, nil
		}
	}
	return store.MediaAsset{}, store.ErrNotFound
}

func (f *scriptedAssetRepo) ListMediaAssets(_ context.Context, limit int) ([]store.MediaAsset, error) {
	f.lastLimit = limit
	out := make([]store.MediaAsset, 0, len(f.assets))
	for _, asset := range f.assets {
		out = append(out, asset)
	}
	return out, nil
}

func (f *scriptedAssetRepo) CountMediaUsage(context.Context, string) (int, error) {
	if f.usageErr != nil {
		return 0, f.usageErr
	}
	return f.usage, nil
}

func (f *scriptedAssetRepo) DeleteMediaAsset(_ context.Context, id string) error {
	for key, asset := range f.assets {
		if asset.ID == id {
			delete(f.assets, key)
			f.deleted = append(f.deleted, id)
			return nil
		}
	}
	return store.ErrNotFound
}

// TestLocalObjectStoreWritesReadsAndCleansUp 覆盖本地对象存储的真实磁盘行为。
// 这条路径在生产不跑（生产用 S3），但本地开发与 e2e 都依赖它；
// 写坏一个字节就会让"上传成功但站点破图"这种问题只在上线后才暴露。
func TestLocalObjectStoreWritesReadsAndCleansUp(t *testing.T) {
	root := filepath.Join(t.TempDir(), "media")
	objects, err := NewLocalObjectStore(root, "https://cdn.test/media/")
	if err != nil {
		t.Fatalf("create local store: %v", err)
	}
	if objects.Root() != root {
		t.Fatalf("unexpected root %q", objects.Root())
	}

	ctx := context.Background()
	key := ObjectKeyForHash(strings.Repeat("c", 64))
	if err := objects.Put(ctx, key, []byte("first-bytes"), "image/webp"); err != nil {
		t.Fatalf("put object: %v", err)
	}
	path := filepath.Join(root, filepath.FromSlash(key))
	onDisk, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("read written object: %v", err)
	}
	if string(onDisk) != "first-bytes" {
		t.Fatalf("unexpected object content %q", onDisk)
	}

	// 同一 key 重写要整体覆盖：S3 语义下 put 是覆盖，本地实现不能变成追加。
	if err := objects.Put(ctx, key, []byte("second"), "image/webp"); err != nil {
		t.Fatalf("overwrite object: %v", err)
	}
	onDisk, err = os.ReadFile(path)
	if err != nil || string(onDisk) != "second" {
		t.Fatalf("overwrite left stale content: %q err=%v", onDisk, err)
	}
	// 原子写靠临时文件 + rename 实现；残留的 .upload-* 会让媒体目录越跑越大。
	entries, err := os.ReadDir(filepath.Dir(path))
	if err != nil {
		t.Fatalf("read media directory: %v", err)
	}
	for _, entry := range entries {
		if strings.HasPrefix(entry.Name(), ".upload-") {
			t.Fatalf("temporary upload file left behind: %s", entry.Name())
		}
	}

	if got := objects.PublicURL(key); got != "https://cdn.test/media/"+key {
		t.Fatalf("unexpected public url %q", got)
	}

	if err := objects.Delete(ctx, key); err != nil {
		t.Fatalf("delete object: %v", err)
	}
	if _, err := os.Stat(path); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("expected object file removed, stat err=%v", err)
	}
	// 删除幂等：重试删除（对象已消失）不能变成 500。
	if err := objects.Delete(ctx, key); err != nil {
		t.Fatalf("delete should be idempotent, got %v", err)
	}
}

func TestNewLocalObjectStoreValidatesAndCreatesRoot(t *testing.T) {
	if _, err := NewLocalObjectStore("  ", "https://cdn.test"); err == nil {
		t.Fatal("empty root must be rejected")
	}
	if _, err := NewLocalObjectStore(t.TempDir(), " "); err == nil {
		t.Fatal("empty public base url must be rejected")
	}

	nested := filepath.Join(t.TempDir(), "a", "b", "c")
	if _, err := NewLocalObjectStore(nested, "https://cdn.test"); err != nil {
		t.Fatalf("create nested local store: %v", err)
	}
	info, err := os.Stat(nested)
	if err != nil || !info.IsDir() {
		t.Fatalf("local store root should be created recursively, stat err=%v", err)
	}
}

type erroringS3API struct {
	putErr    error
	deleteErr error
}

func (f erroringS3API) PutObject(context.Context, *s3.PutObjectInput, ...func(*s3.Options)) (*s3.PutObjectOutput, error) {
	return nil, f.putErr
}

func (f erroringS3API) DeleteObject(context.Context, *s3.DeleteObjectInput, ...func(*s3.Options)) (*s3.DeleteObjectOutput, error) {
	return nil, f.deleteErr
}

// TestS3ObjectStoreConfigAndErrorWrapping 保证对象存储故障能被上层区分出来。
// 如果 Put/Delete 把 SDK 错误原样吞掉，HTTP 层就无法把"存储不可用"和"图片非法"分开报。
func TestS3ObjectStoreConfigAndErrorWrapping(t *testing.T) {
	objects, err := NewS3ObjectStore(S3Config{
		Region: "auto", Bucket: "media-bucket",
		AccessKeyID: "key", SecretAccessKey: "secret",
		PublicBaseURL: "https://cdn.test/",
	})
	if err != nil {
		t.Fatalf("create s3 store: %v", err)
	}
	key := ObjectKeyForHash(strings.Repeat("d", 64))
	if got := objects.PublicURL(key); got != "https://cdn.test/"+key {
		t.Fatalf("unexpected s3 public url %q", got)
	}

	broken := &S3ObjectStore{
		client:        erroringS3API{putErr: errors.New("boom"), deleteErr: errors.New("bang")},
		bucket:        "media-bucket",
		publicBaseURL: "https://cdn.test",
	}
	ctx := context.Background()
	if err := broken.Put(ctx, key, []byte("x"), "image/webp"); err == nil || !strings.Contains(err.Error(), "put s3 media object") {
		t.Fatalf("expected wrapped put error, got %v", err)
	}
	if err := broken.Delete(ctx, key); err == nil || !strings.Contains(err.Error(), "delete s3 media object") {
		t.Fatalf("expected wrapped delete error, got %v", err)
	}
	if err := broken.Put(ctx, "images/not-a-hash.webp", []byte("x"), "image/webp"); err == nil {
		t.Fatal("s3 store must reject keys that are not content hashes")
	}
}

// TestServiceUploadFailurePaths 逐条盯住"上传失败时不能留下孤儿对象"。
// 对象存储有成本、也有关联的 CDN 缓存；孤儿文件不会自己消失。
func TestServiceUploadFailurePaths(t *testing.T) {
	ctx := context.Background()
	validPNG := testPNG(t, 32, 32)

	t.Run("非法图片在处理阶段就被拒绝", func(t *testing.T) {
		objects := newScriptedObjectStore()
		repo := newScriptedAssetRepo()
		service := NewService(objects, repo)

		if _, err := service.Upload(ctx, "admin-1", strings.NewReader("definitely not an image")); !errors.Is(err, ErrInvalidImage) {
			t.Fatalf("expected ErrInvalidImage, got %v", err)
		}
		if len(objects.puts) != 0 {
			t.Fatalf("no object should be written for invalid input: %v", objects.puts)
		}
		if len(repo.assets) != 0 {
			t.Fatalf("no metadata should be written for invalid input: %v", repo.assets)
		}
	})

	t.Run("对象存储失败直接上抛且不落库", func(t *testing.T) {
		objects := newScriptedObjectStore()
		objects.putErr = errors.New("storage unavailable")
		repo := newScriptedAssetRepo()
		service := NewService(objects, repo)

		if _, err := service.Upload(ctx, "admin-1", bytes.NewReader(validPNG)); err == nil || !strings.Contains(err.Error(), "storage unavailable") {
			t.Fatalf("expected storage error to surface, got %v", err)
		}
		if len(repo.assets) != 0 {
			t.Fatalf("metadata must not be written when storage fails: %v", repo.assets)
		}
	})

	t.Run("去重查询失败不能当成没有重复", func(t *testing.T) {
		objects := newScriptedObjectStore()
		repo := newScriptedAssetRepo()
		repo.lookupErr = errors.New("db unavailable")
		service := NewService(objects, repo)

		// 把数据库故障误判成"没有重复"会导致重复写对象、重复登记，
		// 所以这里必须是硬失败而不是继续走上传流程。
		if _, err := service.Upload(ctx, "admin-1", bytes.NewReader(validPNG)); err == nil || !strings.Contains(err.Error(), "check duplicate media asset") {
			t.Fatalf("expected dedupe lookup error to surface, got %v", err)
		}
		if len(objects.puts) != 0 {
			t.Fatalf("object must not be written when dedupe check fails: %v", objects.puts)
		}
	})

	t.Run("并发上传同一张图返回先登记的那条", func(t *testing.T) {
		processed, err := ProcessImage(bytes.NewReader(validPNG))
		if err != nil {
			t.Fatalf("process image: %v", err)
		}
		existing := store.MediaAsset{ID: "med_existing", SHA256: processed.SHA256, ObjectKey: ObjectKeyForHash(processed.SHA256)}
		objects := newScriptedObjectStore()
		repo := newScriptedAssetRepo()
		repo.createErr = store.ErrMediaExists
		repo.afterCreate = &existing
		service := NewService(objects, repo)

		asset, err := service.Upload(ctx, "admin-1", bytes.NewReader(validPNG))
		if err != nil {
			t.Fatalf("concurrent upload should not fail: %v", err)
		}
		if asset.ID != existing.ID {
			t.Fatalf("expected the existing asset %q, got %q", existing.ID, asset.ID)
		}
		if len(objects.deleted) != 0 {
			t.Fatalf("deduplicated upload must not delete the shared object: %v", objects.deleted)
		}
	})

	t.Run("元数据写入失败要清理刚写入的对象", func(t *testing.T) {
		objects := newScriptedObjectStore()
		repo := newScriptedAssetRepo()
		repo.createErr = errors.New("insert failed")
		service := NewService(objects, repo)

		if _, err := service.Upload(ctx, "admin-1", bytes.NewReader(validPNG)); err == nil {
			t.Fatal("expected upload to fail when metadata insert fails")
		}
		if len(objects.deleted) != 1 {
			t.Fatalf("orphan object cleanup expected, deleted=%v", objects.deleted)
		}
		if len(objects.puts) != 0 {
			t.Fatalf("cleaned-up object should be removed from the store: %v", objects.puts)
		}
	})
}

func TestServiceDeleteOrderAndFailureModes(t *testing.T) {
	ctx := context.Background()
	validPNG := testPNG(t, 24, 24)

	uploadFixture := func(t *testing.T) (*scriptedObjectStore, *scriptedAssetRepo, *Service, store.MediaAsset) {
		t.Helper()
		objects := newScriptedObjectStore()
		repo := newScriptedAssetRepo()
		service := NewService(objects, repo)
		asset, err := service.Upload(ctx, "admin-1", bytes.NewReader(validPNG))
		if err != nil {
			t.Fatalf("upload fixture: %v", err)
		}
		return objects, repo, service, asset
	}

	t.Run("未被引用时先删对象再删元数据", func(t *testing.T) {
		objects, repo, service, asset := uploadFixture(t)
		if err := service.Delete(ctx, asset.ID); err != nil {
			t.Fatalf("delete asset: %v", err)
		}
		if len(objects.deleted) != 1 || objects.deleted[0] != asset.ObjectKey {
			t.Fatalf("expected object %q to be deleted, got %v", asset.ObjectKey, objects.deleted)
		}
		if len(repo.deleted) != 1 || repo.deleted[0] != asset.ID {
			t.Fatalf("expected metadata %q to be deleted, got %v", asset.ID, repo.deleted)
		}
		if err := service.Delete(ctx, asset.ID); !errors.Is(err, store.ErrNotFound) {
			t.Fatalf("expected ErrNotFound on second delete, got %v", err)
		}
	})

	t.Run("仍被引用时一个字节都不删", func(t *testing.T) {
		objects, repo, service, asset := uploadFixture(t)
		repo.usage = 2
		if err := service.Delete(ctx, asset.ID); !errors.Is(err, ErrMediaInUse) {
			t.Fatalf("expected ErrMediaInUse, got %v", err)
		}
		if len(objects.deleted) != 0 || len(repo.deleted) != 0 {
			t.Fatalf("referenced asset must stay untouched: objects=%v metadata=%v", objects.deleted, repo.deleted)
		}
	})

	t.Run("引用计数查询失败时不删对象", func(t *testing.T) {
		objects, repo, service, asset := uploadFixture(t)
		repo.usageErr = errors.New("count failed")
		if err := service.Delete(ctx, asset.ID); err == nil {
			t.Fatal("expected usage query error to surface")
		}
		if len(objects.deleted) != 0 {
			t.Fatalf("object must survive an inconclusive usage check: %v", objects.deleted)
		}
	})

	t.Run("对象删除失败时保留元数据以便重试", func(t *testing.T) {
		objects, repo, service, asset := uploadFixture(t)
		objects.deleteErr = errors.New("storage unavailable")
		if err := service.Delete(ctx, asset.ID); err == nil {
			t.Fatal("expected object delete error to surface")
		}
		// 先删对象再删元数据的唯一理由：失败时记录还在，重试能完成清理。
		if len(repo.deleted) != 0 {
			t.Fatalf("metadata must be kept when object deletion fails: %v", repo.deleted)
		}
		if _, err := repo.MediaAssetByID(ctx, asset.ID); err != nil {
			t.Fatalf("asset should still be registered: %v", err)
		}
	})
}

func TestServiceListPassesLimitThrough(t *testing.T) {
	repo := newScriptedAssetRepo()
	service := NewService(newScriptedObjectStore(), repo)
	if _, err := service.List(context.Background(), 42); err != nil {
		t.Fatalf("list assets: %v", err)
	}
	if repo.lastLimit != 42 {
		t.Fatalf("expected limit 42 to reach the repository, got %d", repo.lastLimit)
	}
}

// TestProcessImageFormatBranches 把解码分支按真实文件格式走一遍。
// 每一条都对应一个只在特定上传源（iPhone HEIC 截图转出、微信导出、老 GIF 改名）下才会踩到的分支。
func TestProcessImageFormatBranches(t *testing.T) {
	still := image.NewNRGBA(image.Rect(0, 0, 40, 30))
	still.Set(1, 1, color.NRGBA{R: 200, G: 10, B: 10, A: 255})

	t.Run("WebP 静态图可处理", func(t *testing.T) {
		var buf bytes.Buffer
		if err := webp.Encode(&buf, still, webp.Options{Lossless: true}); err != nil {
			t.Fatalf("encode webp fixture: %v", err)
		}
		processed, err := ProcessImage(bytes.NewReader(buf.Bytes()))
		if err != nil {
			t.Fatalf("process still webp: %v", err)
		}
		if processed.Width != 40 || processed.Height != 30 {
			t.Fatalf("unexpected dimensions %dx%d", processed.Width, processed.Height)
		}
	})

	t.Run("动图 WebP 被拒绝", func(t *testing.T) {
		// 两帧必须真的不同，否则编码器会把动画塌缩成一帧静态图，用例就失去意义。
		second := image.NewNRGBA(image.Rect(0, 0, 40, 30))
		second.Set(2, 2, color.NRGBA{R: 10, G: 200, B: 10, A: 255})
		var buf bytes.Buffer
		animation := &webp.WEBP{Image: []image.Image{still, second}, Delay: []int{100, 100}}
		if err := webp.EncodeAll(&buf, animation); err != nil {
			t.Fatalf("encode animated webp fixture: %v", err)
		}
		if _, err := ProcessImage(bytes.NewReader(buf.Bytes())); !errors.Is(err, ErrInvalidImage) || !strings.Contains(err.Error(), "animated") {
			t.Fatalf("expected animated webp to be rejected, got %v", err)
		}
	})

	t.Run("JPEG 走 imaging 解码分支", func(t *testing.T) {
		var buf bytes.Buffer
		if err := jpeg.Encode(&buf, still, nil); err != nil {
			t.Fatalf("encode jpeg fixture: %v", err)
		}
		processed, err := ProcessImage(bytes.NewReader(buf.Bytes()))
		if err != nil {
			t.Fatalf("process jpeg: %v", err)
		}
		if processed.MimeType != processedMediaMIME || processed.Ext != processedMediaExt {
			t.Fatalf("unexpected normalized output: %+v", processed)
		}
	})

	t.Run("超过字节上限在解码前被拒绝", func(t *testing.T) {
		oversized := make([]byte, MaxUploadBytes+16)
		copy(oversized, testPNG(t, 8, 8))
		if _, err := ProcessImage(bytes.NewReader(oversized)); !errors.Is(err, ErrInvalidImage) || !strings.Contains(err.Error(), "MiB") {
			t.Fatalf("expected size limit error, got %v", err)
		}
	})

	t.Run("伪造 PNG 头（内容不是图片）被拒绝", func(t *testing.T) {
		fake := append([]byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'}, bytes.Repeat([]byte{0x00}, 64)...)
		if _, err := ProcessImage(bytes.NewReader(fake)); !errors.Is(err, ErrInvalidImage) || !strings.Contains(err.Error(), "header") {
			t.Fatalf("expected header decode error, got %v", err)
		}
	})

	t.Run("超出尺寸上限被拒绝", func(t *testing.T) {
		// 只宽 8001 像素、高 1 像素：文件很小，但已经越过单边上限。
		wide := image.NewNRGBA(image.Rect(0, 0, MaxSourceDimension+1, 1))
		var buf bytes.Buffer
		if err := jpeg.Encode(&buf, wide, nil); err != nil {
			t.Fatalf("encode wide jpeg fixture: %v", err)
		}
		if _, err := ProcessImage(bytes.NewReader(buf.Bytes())); !errors.Is(err, ErrInvalidImage) || !strings.Contains(err.Error(), "dimensions") {
			t.Fatalf("expected dimension limit error, got %v", err)
		}
	})

	t.Run("空文件被拒绝", func(t *testing.T) {
		if _, err := ProcessImage(bytes.NewReader(nil)); !errors.Is(err, ErrInvalidImage) {
			t.Fatalf("expected empty file rejection, got %v", err)
		}
	})

	t.Run("读取失败的输入原样上抛", func(t *testing.T) {
		if _, err := ProcessImage(io.MultiReader(strings.NewReader("x"), errReader{})); err == nil || !strings.Contains(err.Error(), "read image upload") {
			t.Fatalf("expected read error to surface, got %v", err)
		}
	})
}

type errReader struct{}

func (errReader) Read([]byte) (int, error) { return 0, errors.New("read exploded") }
