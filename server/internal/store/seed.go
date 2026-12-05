package store

import (
	"context"
	_ "embed"
	"encoding/json"
	"fmt"

	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed seeds/content.seed.json
var contentSeedJSON []byte

type seedDocument struct {
	Items []seedItem `json:"items"`
}

type seedItem struct {
	ID        string          `json:"id"`
	Channel   string          `json:"channel"`
	Type      string          `json:"type"`
	Slug      string          `json:"slug"`
	Status    string          `json:"status"`
	SortOrder int             `json:"sortOrder"`
	Data      json.RawMessage `json:"data"`
}

// SeedIfEmpty 在内容表为空时导入全部初始内容；若表里已有旧内容，只补充尚未入库的单页配置项
// （hero / tech_about / site_settings），这样既能自动升级线上旧库，又不会复活被删除的列表条目或覆盖已编辑内容。
func SeedIfEmpty(ctx context.Context, pool *pgxpool.Pool) (int, error) {
	var existing int
	if err := pool.QueryRow(ctx, "SELECT count(*) FROM content_items").Scan(&existing); err != nil {
		return 0, fmt.Errorf("count content items: %w", err)
	}

	var doc seedDocument
	if err := json.Unmarshal(contentSeedJSON, &doc); err != nil {
		return 0, fmt.Errorf("parse embedded content seed: %w", err)
	}
	if len(doc.Items) == 0 {
		return 0, fmt.Errorf("embedded content seed is empty")
	}

	tx, err := pool.Begin(ctx)
	if err != nil {
		return 0, fmt.Errorf("begin content seed: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	inserted := 0
	for _, item := range doc.Items {
		if existing > 0 && !isUpgradeSingletonType(item.Type) {
			continue
		}
		if item.ID == "" || item.Channel == "" || item.Type == "" || item.Slug == "" {
			return 0, fmt.Errorf("seed item missing required identity fields: %+v", item)
		}
		if len(item.Data) == 0 || string(item.Data) == "null" {
			return 0, fmt.Errorf("seed item %s has empty data", item.ID)
		}
		status := item.Status
		if status == "" {
			status = "published"
		}
		tag, err := tx.Exec(ctx, `
			INSERT INTO content_items (id, channel, type, slug, status, sort_order, data, version, published_at)
			VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, 1, CASE WHEN $5 = 'published' THEN now() ELSE NULL END)
			ON CONFLICT (id) DO NOTHING
		`, item.ID, item.Channel, item.Type, item.Slug, status, item.SortOrder, string(item.Data))
		if err != nil {
			return 0, fmt.Errorf("insert seed item %s: %w", item.ID, err)
		}
		if tag.RowsAffected() == 0 {
			continue
		}
		inserted++
		if _, err := tx.Exec(ctx, `
			INSERT INTO content_revisions (content_item_id, version, slug, sort_order, data)
			VALUES ($1, 1, $2, $3, $4::jsonb)
		`, item.ID, item.Slug, item.SortOrder, string(item.Data)); err != nil {
			return 0, fmt.Errorf("insert seed revision %s: %w", item.ID, err)
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return 0, fmt.Errorf("commit content seed: %w", err)
	}
	return inserted, nil
}

func isUpgradeSingletonType(typ string) bool {
	return typ == "hero" || typ == "tech_about" || typ == "site_settings"
}
