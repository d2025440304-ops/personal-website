package media

import (
	"context"
	"crypto/rand"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"time"

	"github.com/d2025440304-ops/personal-website/server/internal/store"
)

var ErrMediaInUse = errors.New("media asset is still referenced")

// AssetRepository 是媒体服务需要的数据库能力，便于用 fake 仓储做单测。
type AssetRepository interface {
	CreateMediaAsset(ctx context.Context, asset store.MediaAsset) (store.MediaAsset, error)
	MediaAssetBySHA256(ctx context.Context, sha256 string) (store.MediaAsset, error)
	MediaAssetByID(ctx context.Context, id string) (store.MediaAsset, error)
	ListMediaAssets(ctx context.Context, limit int) ([]store.MediaAsset, error)
	CountMediaUsage(ctx context.Context, publicURL string) (int, error)
	DeleteMediaAsset(ctx context.Context, id string) error
}

type Service struct {
	objects ObjectStore
	assets  AssetRepository
}

func NewService(objects ObjectStore, assets AssetRepository) *Service {
	return &Service{objects: objects, assets: assets}
}

func randomMediaID() (string, error) {
	buf := make([]byte, 9)
	if _, err := rand.Read(buf); err != nil {
		return "", fmt.Errorf("generate media id: %w", err)
	}
	return "med_" + base64.RawURLEncoding.EncodeToString(buf), nil
}

// Upload 处理图片、写对象存储，最后登记数据库元数据。
// 顺序很重要：先写对象再写数据库；如果数据库失败，会尽力清理刚写入的对象，避免孤儿文件。
func (s *Service) Upload(ctx context.Context, uploaderID string, input io.Reader) (store.MediaAsset, error) {
	processed, err := ProcessImage(input)
	if err != nil {
		return store.MediaAsset{}, err
	}
	if existing, err := s.assets.MediaAssetBySHA256(ctx, processed.SHA256); err == nil {
		return existing, nil
	} else if !errors.Is(err, store.ErrNotFound) {
		return store.MediaAsset{}, fmt.Errorf("check duplicate media asset: %w", err)
	}

	key := ObjectKeyForHash(processed.SHA256)
	if err := s.objects.Put(ctx, key, processed.Data, processed.MimeType); err != nil {
		return store.MediaAsset{}, err
	}
	id, err := randomMediaID()
	if err != nil {
		_ = s.objects.Delete(ctx, key)
		return store.MediaAsset{}, err
	}
	asset := store.MediaAsset{
		ID:         id,
		ObjectKey:  key,
		PublicURL:  s.objects.PublicURL(key),
		MimeType:   processed.MimeType,
		Width:      processed.Width,
		Height:     processed.Height,
		SizeBytes:  processed.Size,
		SHA256:     processed.SHA256,
		UploadedBy: &uploaderID,
		CreatedAt:  time.Now().UTC(),
	}
	created, err := s.assets.CreateMediaAsset(ctx, asset)
	if errors.Is(err, store.ErrMediaExists) {
		// 并发上传同一张图时，对象内容相同；返回先登记成功的那一条即可。
		if existing, lookupErr := s.assets.MediaAssetBySHA256(ctx, processed.SHA256); lookupErr == nil {
			return existing, nil
		}
	}
	if err != nil {
		_ = s.objects.Delete(ctx, key)
		return store.MediaAsset{}, err
	}
	return created, nil
}

func (s *Service) List(ctx context.Context, limit int) ([]store.MediaAsset, error) {
	return s.assets.ListMediaAssets(ctx, limit)
}

// Delete 采用“先查引用，再删对象，再删元数据”的顺序。
// 对象删除在 S3/本地实现里都是幂等的；如果随后数据库删除失败，重试仍能完成清理。
// 反过来先删元数据再删对象，一旦对象删除失败，就会失去重试所需的记录并留下孤儿对象。
func (s *Service) Delete(ctx context.Context, id string) error {
	asset, err := s.assets.MediaAssetByID(ctx, id)
	if err != nil {
		return err
	}
	usage, err := s.assets.CountMediaUsage(ctx, asset.PublicURL)
	if err != nil {
		return err
	}
	if usage > 0 {
		return fmt.Errorf("%w in %d content snapshot(s)", ErrMediaInUse, usage)
	}
	if err := s.objects.Delete(ctx, asset.ObjectKey); err != nil {
		return err
	}
	return s.assets.DeleteMediaAsset(ctx, id)
}
