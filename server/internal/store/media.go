package store

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

var ErrMediaExists = errors.New("media asset already exists")

// MediaAsset 是已经处理并写入对象存储的图片元数据；图片字节本体不在数据库里。
type MediaAsset struct {
	ID         string    `json:"id"`
	ObjectKey  string    `json:"objectKey"`
	PublicURL  string    `json:"publicUrl"`
	MimeType   string    `json:"mimeType"`
	Width      int       `json:"width"`
	Height     int       `json:"height"`
	SizeBytes  int64     `json:"sizeBytes"`
	SHA256     string    `json:"sha256"`
	UploadedBy *string   `json:"uploadedBy,omitempty"`
	CreatedAt  time.Time `json:"createdAt"`
}

func scanMediaAsset(row scanner) (MediaAsset, error) {
	var asset MediaAsset
	err := row.Scan(
		&asset.ID,
		&asset.ObjectKey,
		&asset.PublicURL,
		&asset.MimeType,
		&asset.Width,
		&asset.Height,
		&asset.SizeBytes,
		&asset.SHA256,
		&asset.UploadedBy,
		&asset.CreatedAt,
	)
	return asset, err
}

const mediaColumns = `id, object_key, public_url, mime_type, width, height, size_bytes, sha256, uploaded_by, created_at`

func (s *ContentStore) CreateMediaAsset(ctx context.Context, asset MediaAsset) (MediaAsset, error) {
	created, err := scanMediaAsset(s.pool.QueryRow(ctx, `
		INSERT INTO media_assets (id, object_key, public_url, mime_type, width, height, size_bytes, sha256, uploaded_by)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
		RETURNING `+mediaColumns,
		asset.ID, asset.ObjectKey, asset.PublicURL, asset.MimeType, asset.Width, asset.Height, asset.SizeBytes, asset.SHA256, asset.UploadedBy,
	))
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return created, ErrMediaExists
		}
		return created, fmt.Errorf("create media asset: %w", err)
	}
	return created, nil
}

func (s *ContentStore) MediaAssetBySHA256(ctx context.Context, sha256 string) (MediaAsset, error) {
	asset, err := scanMediaAsset(s.pool.QueryRow(ctx, `SELECT `+mediaColumns+` FROM media_assets WHERE sha256 = $1`, sha256))
	if errors.Is(err, pgx.ErrNoRows) {
		return asset, ErrNotFound
	}
	if err != nil {
		return asset, fmt.Errorf("query media asset by sha256: %w", err)
	}
	return asset, nil
}

func (s *ContentStore) MediaAssetByID(ctx context.Context, id string) (MediaAsset, error) {
	asset, err := scanMediaAsset(s.pool.QueryRow(ctx, `SELECT `+mediaColumns+` FROM media_assets WHERE id = $1`, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return asset, ErrNotFound
	}
	if err != nil {
		return asset, fmt.Errorf("query media asset %s: %w", id, err)
	}
	return asset, nil
}

func (s *ContentStore) ListMediaAssets(ctx context.Context, limit int) ([]MediaAsset, error) {
	if limit <= 0 || limit > 200 {
		limit = 100
	}
	rows, err := s.pool.Query(ctx, `SELECT `+mediaColumns+` FROM media_assets ORDER BY created_at DESC, id DESC LIMIT $1`, limit)
	if err != nil {
		return nil, fmt.Errorf("list media assets: %w", err)
	}
	defer rows.Close()
	assets := make([]MediaAsset, 0)
	for rows.Next() {
		asset, err := scanMediaAsset(rows)
		if err != nil {
			return nil, fmt.Errorf("scan media asset: %w", err)
		}
		assets = append(assets, asset)
	}
	return assets, rows.Err()
}

// CountMediaUsage 统计当前内容、草稿和历史 revision 中的 URL 引用。
// revision 也必须算进去：否则删除图片后，恢复旧版本会得到破图。
func (s *ContentStore) CountMediaUsage(ctx context.Context, publicURL string) (int, error) {
	var count int
	err := s.pool.QueryRow(ctx, `
		SELECT (
			SELECT count(*) FROM content_items
			WHERE position($1 in data::text) > 0 OR position($1 in coalesce(draft_data::text, '')) > 0
		) + (
			SELECT count(*) FROM content_revisions
			WHERE position($1 in data::text) > 0
		)
	`, publicURL).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("count media usage: %w", err)
	}
	return count, nil
}

func (s *ContentStore) DeleteMediaAsset(ctx context.Context, id string) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM media_assets WHERE id = $1`, id)
	if err != nil {
		return fmt.Errorf("delete media asset %s: %w", id, err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}
