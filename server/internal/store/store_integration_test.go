package store

import (
	"context"
	"os"
	"strings"
	"testing"
	"time"
)

// TestMigrateSeedAndReadIntegration 需要显式提供 TEST_DATABASE_URL。
// 为避免误伤开发库，连接串里必须包含 personal_website_test；CI/本地都应使用独立测试库。
func TestMigrateSeedAndReadIntegration(t *testing.T) {
	databaseURL := os.Getenv("TEST_DATABASE_URL")
	if databaseURL == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	if !strings.Contains(databaseURL, "personal_website_test") {
		t.Fatal("TEST_DATABASE_URL must point to a dedicated personal_website_test database")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 15*time.Second)
	defer cancel()

	pool, err := Open(ctx, databaseURL)
	if err != nil {
		t.Fatalf("open test database: %v", err)
	}
	defer pool.Close()

	// 这是专用测试库；每次用空表验证 migration + seed 的完整链路。
	if _, err := pool.Exec(ctx, "DROP TABLE IF EXISTS content_revisions, content_items, schema_migrations"); err != nil {
		t.Fatalf("reset test database: %v", err)
	}

	if err := Migrate(ctx, pool); err != nil {
		t.Fatalf("first migrate: %v", err)
	}
	if err := Migrate(ctx, pool); err != nil {
		t.Fatalf("second migrate should be idempotent: %v", err)
	}

	inserted, err := SeedIfEmpty(ctx, pool)
	if err != nil {
		t.Fatalf("seed empty database: %v", err)
	}
	if inserted != 33 {
		t.Fatalf("expected 33 seed items, got %d", inserted)
	}
	again, err := SeedIfEmpty(ctx, pool)
	if err != nil {
		t.Fatalf("second seed: %v", err)
	}
	if again != 0 {
		t.Fatalf("second seed should be a no-op, got %d", again)
	}

	contents := NewContentStore(pool)
	items, err := contents.PublishedContent(ctx, "")
	if err != nil {
		t.Fatalf("read published content: %v", err)
	}
	if len(items) != 33 {
		t.Fatalf("expected 33 published items, got %d", len(items))
	}
	lifeItems, err := contents.PublishedContent(ctx, "life")
	if err != nil {
		t.Fatalf("read life content: %v", err)
	}
	if len(lifeItems) != 10 {
		t.Fatalf("expected 10 life items, got %d", len(lifeItems))
	}
}
