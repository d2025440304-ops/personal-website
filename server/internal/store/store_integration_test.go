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

	// httpapi 与 store 两个包会并行测试同一个专用库；advisory lock 保证 destructive reset 不交错。
	lockConn, err := pool.Acquire(ctx)
	if err != nil {
		t.Fatalf("acquire integration lock connection: %v", err)
	}
	defer lockConn.Release()
	if _, err := lockConn.Exec(ctx, "SELECT pg_advisory_lock(72727272)"); err != nil {
		t.Fatalf("acquire integration advisory lock: %v", err)
	}
	defer func() {
		if _, err := lockConn.Exec(context.Background(), "SELECT pg_advisory_unlock(72727272)"); err != nil {
			t.Errorf("release integration advisory lock: %v", err)
		}
	}()

	// 这是专用测试库；每次用空表验证 migration + seed 的完整链路。
	if _, err := pool.Exec(ctx, "DROP TABLE IF EXISTS media_assets, admin_sessions, admin_users, content_revisions, content_items, schema_migrations"); err != nil {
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
	if inserted != 36 {
		t.Fatalf("expected 36 seed items, got %d", inserted)
	}

	var revisionSlug *string
	var revisionSortOrder *int
	if err := pool.QueryRow(ctx, "SELECT slug, sort_order FROM content_revisions WHERE content_item_id = 'life-hero' AND version = 1").Scan(&revisionSlug, &revisionSortOrder); err != nil {
		t.Fatalf("query seed revision metadata: %v", err)
	}
	if revisionSlug == nil || *revisionSlug != "hero" || revisionSortOrder == nil {
		t.Fatalf("seed revision missing metadata snapshot: slug=%v sortOrder=%v", revisionSlug, revisionSortOrder)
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
	if len(items) != 36 {
		t.Fatalf("expected 36 published items, got %d", len(items))
	}
	lifeItems, err := contents.PublishedContent(ctx, "life")
	if err != nil {
		t.Fatalf("read life content: %v", err)
	}
	if len(lifeItems) != 10 {
		t.Fatalf("expected 10 life items, got %d", len(lifeItems))
	}

	// 媒体引用保护必须覆盖草稿、当前快照和 revision；这里直接用 PostgreSQL jsonb 的真实序列化验证。
	if err := contents.UpsertAdminUser(ctx, "admin_media_test", "media_admin", "not-a-real-password-hash"); err != nil {
		t.Fatalf("create media admin user: %v", err)
	}
	sha := "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
	publicURL := "http://media.test/images/" + sha + ".webp"
	mediaAsset, err := contents.CreateMediaAsset(ctx, MediaAsset{
		ID:        "med_integration",
		ObjectKey: "images/" + sha + ".webp",
		PublicURL: publicURL,
		MimeType:  "image/webp",
		Width:     64,
		Height:    64,
		SizeBytes: 128,
		SHA256:    sha,
		UploadedBy: func() *string {
			id := "admin_media_test"
			return &id
		}(),
	})
	if err != nil {
		t.Fatalf("create media asset: %v", err)
	}
	if mediaAsset.ID != "med_integration" {
		t.Fatalf("unexpected created media asset: %+v", mediaAsset)
	}
	if _, err := contents.CreateMediaAsset(ctx, mediaAsset); err == nil {
		t.Fatal("duplicate media sha256 should be rejected")
	}

	contentID := "life-life_moment-media-reference-test"
	baseData := []byte(`{"id":"media-reference-test","frameNo":"99A","date":"2026-12","location":"测试","category":"日常","title":"媒体引用","excerpt":"摘要","exif":"35mm","accentTint":"1 2 3"}`)
	if _, err := contents.CreateContent(ctx, ContentItem{ID: contentID, Channel: "life", Type: "life_moment", Slug: "media-reference-test", SortOrder: 999, Data: baseData}); err != nil {
		t.Fatalf("create media reference content: %v", err)
	}
	usage, err := contents.CountMediaUsage(ctx, publicURL)
	if err != nil || usage != 0 {
		t.Fatalf("unreferenced media usage: count=%d err=%v", usage, err)
	}

	draftData := []byte(`{"id":"media-reference-test","frameNo":"99A","date":"2026-12","location":"测试","category":"日常","title":"媒体引用","excerpt":"摘要","exif":"35mm","accentTint":"1 2 3","image":"` + publicURL + `"}`)
	if _, err := contents.SaveContentDraft(ctx, contentID, "media-reference-test", 999, draftData); err != nil {
		t.Fatalf("save draft with media reference: %v", err)
	}
	usage, err = contents.CountMediaUsage(ctx, publicURL)
	if err != nil || usage != 1 {
		t.Fatalf("draft media usage: count=%d err=%v", usage, err)
	}
	if _, err := contents.PublishContent(ctx, contentID); err != nil {
		t.Fatalf("publish media reference content: %v", err)
	}
	usage, err = contents.CountMediaUsage(ctx, publicURL)
	if err != nil || usage != 2 {
		t.Fatalf("published + revision media usage: count=%d err=%v", usage, err)
	}
	if err := contents.DeleteContent(ctx, contentID); err != nil {
		t.Fatalf("delete media reference content: %v", err)
	}
	usage, err = contents.CountMediaUsage(ctx, publicURL)
	if err != nil || usage != 0 {
		t.Fatalf("deleted content media usage: count=%d err=%v", usage, err)
	}
	if err := contents.DeleteMediaAsset(ctx, mediaAsset.ID); err != nil {
		t.Fatalf("delete media asset metadata: %v", err)
	}
}
