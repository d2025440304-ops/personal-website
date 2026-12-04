package store

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// ContentItem 是一条可发布内容；Data 按类型保存结构化 JSON，由后端在写入侧做类型校验。
type ContentItem struct {
	ID          string          `json:"id"`
	Channel     string          `json:"channel"`
	Type        string          `json:"type"`
	Slug        string          `json:"slug"`
	Status      string          `json:"status"`
	SortOrder   int             `json:"sortOrder"`
	Data        json.RawMessage `json:"data"`
	Version     int             `json:"version"`
	CreatedAt   time.Time       `json:"createdAt"`
	UpdatedAt   time.Time       `json:"updatedAt"`
	PublishedAt *time.Time      `json:"publishedAt,omitempty"`
}

// ContentStore 封装内容查询，http 层只依赖方法而不是 pgxpool 的具体类型。
type ContentStore struct {
	pool *pgxpool.Pool
}

func NewContentStore(pool *pgxpool.Pool) *ContentStore {
	return &ContentStore{pool: pool}
}

func (s *ContentStore) Ping(ctx context.Context) error {
	return s.pool.Ping(ctx)
}

// PublishedContent 按发布时间线读取公开内容；空 channel 表示读取全部频道。
func (s *ContentStore) PublishedContent(ctx context.Context, channel string) ([]ContentItem, error) {
	query := `
		SELECT id, channel, type, slug, status, sort_order, data::text, version, created_at, updated_at, published_at
		FROM content_items
		WHERE status = 'published'
	`
	args := []any{}
	if channel != "" {
		query += " AND channel = $1"
		args = append(args, channel)
	}
	query += " ORDER BY channel, type, sort_order, slug"

	rows, err := s.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("query published content: %w", err)
	}
	defer rows.Close()

	items := make([]ContentItem, 0)
	for rows.Next() {
		var item ContentItem
		var data string
		if err := rows.Scan(
			&item.ID,
			&item.Channel,
			&item.Type,
			&item.Slug,
			&item.Status,
			&item.SortOrder,
			&data,
			&item.Version,
			&item.CreatedAt,
			&item.UpdatedAt,
			&item.PublishedAt,
		); err != nil {
			return nil, fmt.Errorf("scan published content: %w", err)
		}
		item.Data = json.RawMessage(data)
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, fmt.Errorf("iterate published content: %w", err)
	}
	return items, nil
}
