package media

import (
	"bytes"
	"context"
	"errors"
	"testing"

	"github.com/d2025440304-ops/personal-website/server/internal/store"
)

type fakeObjectStore struct {
	puts    map[string][]byte
	deleted []string
}

func newFakeObjectStore() *fakeObjectStore {
	return &fakeObjectStore{puts: make(map[string][]byte)}
}

func (f *fakeObjectStore) Put(_ context.Context, key string, body []byte, _ string) error {
	f.puts[key] = append([]byte(nil), body...)
	return nil
}
func (f *fakeObjectStore) Delete(_ context.Context, key string) error {
	f.deleted = append(f.deleted, key)
	delete(f.puts, key)
	return nil
}
func (f *fakeObjectStore) PublicURL(key string) string { return "https://media.test/" + key }

type fakeAssetRepo struct {
	assets map[string]store.MediaAsset
	usage  int
}

func newFakeAssetRepo() *fakeAssetRepo {
	return &fakeAssetRepo{assets: make(map[string]store.MediaAsset)}
}

func (f *fakeAssetRepo) CreateMediaAsset(_ context.Context, asset store.MediaAsset) (store.MediaAsset, error) {
	if _, exists := f.assets[asset.SHA256]; exists {
		return store.MediaAsset{}, store.ErrMediaExists
	}
	f.assets[asset.SHA256] = asset
	return asset, nil
}
func (f *fakeAssetRepo) MediaAssetBySHA256(_ context.Context, sha256 string) (store.MediaAsset, error) {
	asset, ok := f.assets[sha256]
	if !ok {
		return store.MediaAsset{}, store.ErrNotFound
	}
	return asset, nil
}
func (f *fakeAssetRepo) MediaAssetByID(_ context.Context, id string) (store.MediaAsset, error) {
	for _, asset := range f.assets {
		if asset.ID == id {
			return asset, nil
		}
	}
	return store.MediaAsset{}, store.ErrNotFound
}
func (f *fakeAssetRepo) ListMediaAssets(_ context.Context, _ int) ([]store.MediaAsset, error) {
	out := make([]store.MediaAsset, 0, len(f.assets))
	for _, asset := range f.assets {
		out = append(out, asset)
	}
	return out, nil
}
func (f *fakeAssetRepo) CountMediaUsage(context.Context, string) (int, error) { return f.usage, nil }
func (f *fakeAssetRepo) DeleteMediaAsset(_ context.Context, id string) error {
	for key, asset := range f.assets {
		if asset.ID == id {
			delete(f.assets, key)
			return nil
		}
	}
	return store.ErrNotFound
}

func TestServiceUploadDeduplicatesSameImage(t *testing.T) {
	objects := newFakeObjectStore()
	repo := newFakeAssetRepo()
	service := NewService(objects, repo)
	input := testPNG(t, 64, 64)

	first, err := service.Upload(context.Background(), "admin-1", bytes.NewReader(input))
	if err != nil {
		t.Fatalf("first upload: %v", err)
	}
	second, err := service.Upload(context.Background(), "admin-1", bytes.NewReader(input))
	if err != nil {
		t.Fatalf("second upload: %v", err)
	}
	if first.ID != second.ID {
		t.Fatalf("duplicate upload should return existing asset: %s != %s", first.ID, second.ID)
	}
	if len(objects.puts) != 1 {
		t.Fatalf("expected one deduplicated object, got %d", len(objects.puts))
	}
}

func TestServiceDeleteRefusesReferencedAsset(t *testing.T) {
	objects := newFakeObjectStore()
	repo := newFakeAssetRepo()
	repo.usage = 1
	service := NewService(objects, repo)
	asset, err := service.Upload(context.Background(), "admin-1", bytes.NewReader(testPNG(t, 64, 64)))
	if err != nil {
		t.Fatalf("upload: %v", err)
	}
	err = service.Delete(context.Background(), asset.ID)
	if !errors.Is(err, ErrMediaInUse) {
		t.Fatalf("expected in-use error, got %v", err)
	}
	if len(objects.deleted) != 0 {
		t.Fatalf("referenced object should not be deleted: %v", objects.deleted)
	}
}
