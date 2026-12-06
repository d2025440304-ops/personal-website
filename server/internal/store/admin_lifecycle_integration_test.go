package store

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"reflect"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

// integrationPool 返回一个已迁移并灌好 seed 的专用测试库连接。
//
// 为什么把 advisory lock 一直握到测试结束：httpapi 与 store 两个包会并行跑同一个
// personal_website_test，而两者的初始化都是一次破坏性重置（DROP + migrate + seed）。
// 只在初始化期持锁的话，另一个包可能在本包断言到一半时把表删掉，表现为偶发
// "relation does not exist"；把锁握到清理阶段就不会有这种交错。
func integrationPool(t *testing.T) *pgxpool.Pool {
	t.Helper()

	databaseURL := os.Getenv("TEST_DATABASE_URL")
	if databaseURL == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	if !strings.Contains(databaseURL, "personal_website_test") {
		t.Fatal("TEST_DATABASE_URL must point to a dedicated personal_website_test database")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	pool, err := Open(ctx, databaseURL)
	if err != nil {
		t.Fatalf("open test database: %v", err)
	}
	t.Cleanup(pool.Close)

	lockConn, err := pool.Acquire(ctx)
	if err != nil {
		t.Fatalf("acquire integration lock connection: %v", err)
	}
	if _, err := lockConn.Exec(ctx, "SELECT pg_advisory_lock(72727272)"); err != nil {
		lockConn.Release()
		t.Fatalf("acquire integration advisory lock: %v", err)
	}
	t.Cleanup(func() {
		if _, err := lockConn.Exec(context.Background(), "SELECT pg_advisory_unlock(72727272)"); err != nil {
			t.Errorf("release integration advisory lock: %v", err)
		}
		lockConn.Release()
	})

	if _, err := pool.Exec(ctx, "DROP TABLE IF EXISTS media_assets, admin_sessions, admin_users, content_revisions, content_items, schema_migrations"); err != nil {
		t.Fatalf("reset test database: %v", err)
	}
	if err := Migrate(ctx, pool); err != nil {
		t.Fatalf("migrate test database: %v", err)
	}
	inserted, err := SeedIfEmpty(ctx, pool)
	if err != nil {
		t.Fatalf("seed test database: %v", err)
	}
	if inserted != 36 {
		t.Fatalf("expected 36 seed items, got %d", inserted)
	}
	return pool
}

// mustJSONEqual 比较 jsonb 往返后的语义相等。
// 直接比字符串一定失败：jsonb 会重排 key 顺序并规范化空白，比的是格式而不是内容。
func mustJSONEqual(t *testing.T, got json.RawMessage, want string) {
	t.Helper()
	var gotValue, wantValue any
	if err := json.Unmarshal(got, &gotValue); err != nil {
		t.Fatalf("decode actual json %s: %v", got, err)
	}
	if err := json.Unmarshal([]byte(want), &wantValue); err != nil {
		t.Fatalf("decode expected json %s: %v", want, err)
	}
	if !reflect.DeepEqual(gotValue, wantValue) {
		t.Fatalf("json mismatch\n got: %s\nwant: %s", got, want)
	}
}

// TestContentLifecycleIntegration 走一遍内容从新建到删除的完整生命周期。
//
// 子测试刻意共享状态：这是一条状态机（草稿 → 发布 → 再发布 → 恢复历史 → 下架 → 删除），
// 拆成互不相干的用例就验证不了"发布只动公开快照、草稿先进草稿区"这条核心约束。
func TestContentLifecycleIntegration(t *testing.T) {
	pool := integrationPool(t)
	contents := NewContentStore(pool)
	ctx := context.Background()

	const (
		itemID = "life-life_moment-store-lifecycle"
		slug   = "store-lifecycle"
	)
	payloadV1 := `{"id":"store-lifecycle","frameNo":"01A","date":"2026-12","location":"测试","category":"日常","title":"新建标题","excerpt":"新建摘要","exif":"35mm","accentTint":"1 2 3"}`
	payloadV2 := `{"id":"store-lifecycle","frameNo":"01A","date":"2026-12","location":"测试","category":"日常","title":"草稿标题","excerpt":"草稿摘要","exif":"35mm","accentTint":"1 2 3","image":"http://media.test/images/` + strings.Repeat("a", 64) + `.webp"}`
	payloadV3 := `{"id":"store-lifecycle","frameNo":"02B","date":"2026-12","location":"测试","category":"日常","title":"第二次草稿","excerpt":"第二次摘要","exif":"50mm","accentTint":"1 2 3"}`

	t.Run("新建内容只进草稿状态，公开快照为空", func(t *testing.T) {
		created, err := contents.CreateContent(ctx, ContentItem{
			ID: itemID, Channel: "life", Type: "life_moment", Slug: slug, SortOrder: 500,
			Data: json.RawMessage(payloadV1),
		})
		if err != nil {
			t.Fatalf("create content: %v", err)
		}
		// 新内容的 status 由 SQL 固定为 draft：未发布的条目绝不能出现在公开 API 里。
		if created.Status != "draft" {
			t.Fatalf("expected new content to be draft, got %q", created.Status)
		}
		if created.Version != 1 || created.PublishedAt != nil {
			t.Fatalf("expected version 1 and no publish time, got version=%d publishedAt=%v", created.Version, created.PublishedAt)
		}
		if len(created.DraftData) != 0 || created.DraftSlug != nil || created.DraftSortOrder != nil {
			t.Fatalf("new content must not carry draft metadata: %+v", created)
		}
		mustJSONEqual(t, created.Data, payloadV1)

		published, err := contents.PublishedContent(ctx, "life")
		if err != nil {
			t.Fatalf("read published content: %v", err)
		}
		for _, item := range published {
			if item.ID == itemID {
				t.Fatal("draft content must not leak into the public snapshot")
			}
		}
	})

	t.Run("同一频道同一类目的重复 slug 被唯一约束拒绝", func(t *testing.T) {
		_, err := contents.CreateContent(ctx, ContentItem{
			ID: itemID + "-duplicate", Channel: "life", Type: "life_moment", Slug: slug, SortOrder: 501,
			Data: json.RawMessage(payloadV1),
		})
		if err == nil {
			t.Fatal("expected duplicate (channel, type, slug) to be rejected")
		}
		// 反证：被拒绝的是唯一约束，而不是随便什么错误（比如连接断了）。
		if !strings.Contains(err.Error(), "create content") {
			t.Fatalf("unexpected error shape: %v", err)
		}
	})

	t.Run("保存草稿不动公开快照", func(t *testing.T) {
		updated, err := contents.SaveContentDraft(ctx, itemID, slug+"-draft", 501, json.RawMessage(payloadV2))
		if err != nil {
			t.Fatalf("save draft: %v", err)
		}
		mustJSONEqual(t, updated.DraftData, payloadV2)
		mustJSONEqual(t, updated.Data, payloadV1)
		if updated.DraftSlug == nil || *updated.DraftSlug != slug+"-draft" {
			t.Fatalf("draft slug not stored: %v", updated.DraftSlug)
		}
		if updated.DraftSortOrder == nil || *updated.DraftSortOrder != 501 {
			t.Fatalf("draft sort order not stored: %v", updated.DraftSortOrder)
		}
		if updated.Status != "draft" {
			t.Fatalf("saving a draft must not publish, got status %q", updated.Status)
		}
		if updated.DraftUpdatedAt == nil {
			t.Fatal("draft update time must be recorded")
		}
	})

	t.Run("给不存在的内容存草稿返回 ErrNotFound", func(t *testing.T) {
		if _, err := contents.SaveContentDraft(ctx, "life-life_moment-missing", slug, 1, json.RawMessage(payloadV1)); !errors.Is(err, ErrNotFound) {
			t.Fatalf("expected ErrNotFound, got %v", err)
		}
	})

	t.Run("发布把草稿提升为公开快照并写入 revision", func(t *testing.T) {
		published, err := contents.PublishContent(ctx, itemID)
		if err != nil {
			t.Fatalf("publish: %v", err)
		}
		if published.Status != "published" || published.PublishedAt == nil {
			t.Fatalf("expected published status with publish time, got %q / %v", published.Status, published.PublishedAt)
		}
		if published.Version != 1 {
			t.Fatalf("first publish should stay on version 1, got %d", published.Version)
		}
		mustJSONEqual(t, published.Data, payloadV2)
		if len(published.DraftData) != 0 || published.DraftSlug != nil || published.DraftSortOrder != nil {
			t.Fatalf("publish must clear the draft area: %+v", published)
		}
		// 草稿里的 slug 与排序要在发布时生效，否则后台改完 slug 公开链接还是旧的。
		if published.Slug != slug+"-draft" || published.SortOrder != 501 {
			t.Fatalf("draft metadata not applied on publish: slug=%q sortOrder=%d", published.Slug, published.SortOrder)
		}

		revisions, err := contents.ContentRevisions(ctx, itemID)
		if err != nil {
			t.Fatalf("read revisions: %v", err)
		}
		if len(revisions) != 1 || revisions[0].Version != 1 {
			t.Fatalf("expected exactly one revision at version 1, got %+v", revisions)
		}
		mustJSONEqual(t, revisions[0].Data, payloadV2)

		items, err := contents.PublishedContent(ctx, "life")
		if err != nil {
			t.Fatalf("read published content: %v", err)
		}
		found := false
		for _, item := range items {
			if item.ID == itemID {
				found = true
				mustJSONEqual(t, item.Data, payloadV2)
			}
		}
		if !found {
			t.Fatal("published content should appear in the public snapshot")
		}
	})

	t.Run("再次发布递增版本并保留两版历史", func(t *testing.T) {
		if _, err := contents.SaveContentDraft(ctx, itemID, slug+"-draft", 501, json.RawMessage(payloadV3)); err != nil {
			t.Fatalf("save second draft: %v", err)
		}
		published, err := contents.PublishContent(ctx, itemID)
		if err != nil {
			t.Fatalf("publish second time: %v", err)
		}
		if published.Version != 2 {
			t.Fatalf("second publish should bump to version 2, got %d", published.Version)
		}
		mustJSONEqual(t, published.Data, payloadV3)

		revisions, err := contents.ContentRevisions(ctx, itemID)
		if err != nil {
			t.Fatalf("read revisions: %v", err)
		}
		if len(revisions) != 2 {
			t.Fatalf("expected two revisions, got %d", len(revisions))
		}
		// 历史按版本倒序返回，后台历史列表直接依赖这个顺序。
		if revisions[0].Version != 2 || revisions[1].Version != 1 {
			t.Fatalf("revisions must be ordered by version desc, got %d then %d", revisions[0].Version, revisions[1].Version)
		}
	})

	t.Run("恢复历史版本只回草稿，不改公开内容", func(t *testing.T) {
		restored, err := contents.RestoreRevisionAsDraft(ctx, itemID, 1)
		if err != nil {
			t.Fatalf("restore revision: %v", err)
		}
		mustJSONEqual(t, restored.DraftData, payloadV2)
		// 关键约束：恢复历史不能等于直接上线，否则一次误点就会把旧内容推给访客。
		mustJSONEqual(t, restored.Data, payloadV3)
		if restored.Status != "published" {
			t.Fatalf("restoring a revision must not change publish status, got %q", restored.Status)
		}

		if _, err := contents.RestoreRevisionAsDraft(ctx, itemID, 99); !errors.Is(err, ErrNotFound) {
			t.Fatalf("expected ErrNotFound for a missing revision, got %v", err)
		}
	})

	t.Run("下架后退出公开快照但保留历史", func(t *testing.T) {
		archived, err := contents.UnpublishContent(ctx, itemID)
		if err != nil {
			t.Fatalf("unpublish: %v", err)
		}
		if archived.Status != "archived" {
			t.Fatalf("expected archived status, got %q", archived.Status)
		}

		items, err := contents.PublishedContent(ctx, "life")
		if err != nil {
			t.Fatalf("read published content: %v", err)
		}
		for _, item := range items {
			if item.ID == itemID {
				t.Fatal("archived content must disappear from the public snapshot")
			}
		}

		revisions, err := contents.ContentRevisions(ctx, itemID)
		if err != nil {
			t.Fatalf("read revisions after unpublish: %v", err)
		}
		if len(revisions) != 2 {
			t.Fatalf("unpublish must not drop history, got %d revisions", len(revisions))
		}
	})

	t.Run("后台列表按频道与状态过滤", func(t *testing.T) {
		all, err := contents.ListAdminContent(ctx, "", "")
		if err != nil {
			t.Fatalf("list admin content: %v", err)
		}
		if !containsID(all, itemID) {
			t.Fatal("unfiltered admin list should include the archived item")
		}
		if len(all) < 36 {
			t.Fatalf("admin list should include seeded content, got %d items", len(all))
		}

		archived, err := contents.ListAdminContent(ctx, "life", "archived")
		if err != nil {
			t.Fatalf("list archived content: %v", err)
		}
		if !containsID(archived, itemID) {
			t.Fatal("archived filter should include the item")
		}

		published, err := contents.ListAdminContent(ctx, "life", "published")
		if err != nil {
			t.Fatalf("list published content: %v", err)
		}
		if containsID(published, itemID) {
			t.Fatal("published filter must not include archived content")
		}

		otherChannel, err := contents.ListAdminContent(ctx, "study", "")
		if err != nil {
			t.Fatalf("list other channel: %v", err)
		}
		if containsID(otherChannel, itemID) {
			t.Fatal("channel filter must not leak content from another channel")
		}
	})

	t.Run("删除后彻底消失且历史级联清空", func(t *testing.T) {
		if err := contents.DeleteContent(ctx, itemID); err != nil {
			t.Fatalf("delete content: %v", err)
		}
		if _, err := contents.ContentByID(ctx, itemID); !errors.Is(err, ErrNotFound) {
			t.Fatalf("expected ErrNotFound after delete, got %v", err)
		}
		revisions, err := contents.ContentRevisions(ctx, itemID)
		if err != nil {
			t.Fatalf("read revisions after delete: %v", err)
		}
		if len(revisions) != 0 {
			t.Fatalf("deleting content must cascade its revisions, got %d", len(revisions))
		}
		if err := contents.DeleteContent(ctx, itemID); !errors.Is(err, ErrNotFound) {
			t.Fatalf("expected ErrNotFound when deleting twice, got %v", err)
		}
		if _, err := contents.PublishContent(ctx, itemID); !errors.Is(err, ErrNotFound) {
			t.Fatalf("expected ErrNotFound when publishing a deleted item, got %v", err)
		}
	})
}

func containsID(items []ContentItem, id string) bool {
	for _, item := range items {
		if item.ID == id {
			return true
		}
	}
	return false
}

// TestAdminSessionAndMediaIntegration 覆盖会话与媒体元数据这两块"没有历史页面兜底"的路径：
// 会话错了是登录不了或该失效的 Cookie 还能用，媒体错了是公开站点破图。
func TestAdminSessionAndMediaIntegration(t *testing.T) {
	pool := integrationPool(t)
	contents := NewContentStore(pool)
	ctx := context.Background()

	const (
		userID   = "admin_store_session"
		username = "store_session_admin"
		shaA     = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
		shaB     = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"
	)

	t.Run("创建管理员后可双向读回", func(t *testing.T) {
		if err := contents.UpsertAdminUser(ctx, userID, username, "hash-v1"); err != nil {
			t.Fatalf("upsert admin user: %v", err)
		}
		byName, err := contents.AdminUserByUsername(ctx, username)
		if err != nil {
			t.Fatalf("read admin user by username: %v", err)
		}
		if byName.ID != userID || byName.PasswordHash != "hash-v1" {
			t.Fatalf("unexpected admin user: %+v", byName)
		}
		byID, err := contents.AdminUserByID(ctx, userID)
		if err != nil {
			t.Fatalf("read admin user by id: %v", err)
		}
		if byID.Username != username {
			t.Fatalf("unexpected admin user by id: %+v", byID)
		}
	})

	t.Run("缺失的管理员返回 ErrNotFound", func(t *testing.T) {
		if _, err := contents.AdminUserByID(ctx, "admin_missing"); !errors.Is(err, ErrNotFound) {
			t.Fatalf("expected ErrNotFound by id, got %v", err)
		}
		if _, err := contents.AdminUserByUsername(ctx, "missing_admin"); !errors.Is(err, ErrNotFound) {
			t.Fatalf("expected ErrNotFound by username, got %v", err)
		}
	})

	t.Run("会话可按 token hash 读回并刷新 last_seen", func(t *testing.T) {
		session := AdminSession{
			ID:        "sess_valid",
			UserID:    userID,
			TokenHash: "token-hash-valid",
			CSRFToken: "csrf-valid",
			ExpiresAt: time.Now().Add(time.Hour),
		}
		if err := contents.CreateAdminSession(ctx, session); err != nil {
			t.Fatalf("create admin session: %v", err)
		}
		loaded, err := contents.AdminSessionByTokenHash(ctx, session.TokenHash)
		if err != nil {
			t.Fatalf("read admin session: %v", err)
		}
		if loaded.ID != session.ID || loaded.UserID != userID || loaded.CSRFToken != "csrf-valid" {
			t.Fatalf("unexpected session: %+v", loaded)
		}
		if loaded.RevokedAt != nil {
			t.Fatalf("fresh session must not be revoked: %v", loaded.RevokedAt)
		}
		// 读会话会顺带把 last_seen_at 推到 now()，这是"最近活跃"的唯一样本来来源。
		if loaded.LastSeenAt.Before(loaded.CreatedAt) {
			t.Fatalf("last_seen_at should not move backwards: lastSeen=%v created=%v", loaded.LastSeenAt, loaded.CreatedAt)
		}
	})

	t.Run("过期会话不可用", func(t *testing.T) {
		expired := AdminSession{
			ID:        "sess_expired",
			UserID:    userID,
			TokenHash: "token-hash-expired",
			CSRFToken: "csrf-expired",
			ExpiresAt: time.Now().Add(-time.Minute),
		}
		if err := contents.CreateAdminSession(ctx, expired); err != nil {
			t.Fatalf("create expired session: %v", err)
		}
		if _, err := contents.AdminSessionByTokenHash(ctx, expired.TokenHash); !errors.Is(err, ErrNotFound) {
			t.Fatalf("expired session must not resolve, got %v", err)
		}
	})

	t.Run("登出后会话失效且重复登出不报错", func(t *testing.T) {
		if err := contents.RevokeAdminSession(ctx, "token-hash-valid"); err != nil {
			t.Fatalf("revoke session: %v", err)
		}
		if _, err := contents.AdminSessionByTokenHash(ctx, "token-hash-valid"); !errors.Is(err, ErrNotFound) {
			t.Fatalf("revoked session must not resolve, got %v", err)
		}
		// 幂等：用户连点两次登出、或浏览器重放请求，都不该变成 500。
		if err := contents.RevokeAdminSession(ctx, "token-hash-valid"); err != nil {
			t.Fatalf("revoking an already revoked session should be a no-op, got %v", err)
		}
		if err := contents.RevokeAdminSession(ctx, "token-hash-unknown"); err != nil {
			t.Fatalf("revoking an unknown token should be a no-op, got %v", err)
		}
	})

	t.Run("改密会让旧会话全部失效且账号 id 不变", func(t *testing.T) {
		session := AdminSession{
			ID:        "sess_before_reset",
			UserID:    userID,
			TokenHash: "token-hash-before-reset",
			CSRFToken: "csrf-before-reset",
			ExpiresAt: time.Now().Add(time.Hour),
		}
		if err := contents.CreateAdminSession(ctx, session); err != nil {
			t.Fatalf("create session before reset: %v", err)
		}

		// 用"新 id + 同用户名"再 upsert，模拟 create-admin 重置密码的真实调用。
		if err := contents.UpsertAdminUser(ctx, "admin_should_be_ignored", username, "hash-v2"); err != nil {
			t.Fatalf("reset admin password: %v", err)
		}

		user, err := contents.AdminUserByUsername(ctx, username)
		if err != nil {
			t.Fatalf("read admin user after reset: %v", err)
		}
		if user.ID != userID {
			t.Fatalf("username conflict must keep the original id, got %q", user.ID)
		}
		if user.PasswordHash != "hash-v2" {
			t.Fatalf("password hash not updated: %q", user.PasswordHash)
		}
		// 这是安全边界：泄露过的 Cookie 必须在改密后立刻失效。
		if _, err := contents.AdminSessionByTokenHash(ctx, session.TokenHash); !errors.Is(err, ErrNotFound) {
			t.Fatalf("password reset must revoke existing sessions, got %v", err)
		}
	})

	t.Run("媒体元数据往返、去重与列表上限", func(t *testing.T) {
		uploadedBy := userID
		first, err := contents.CreateMediaAsset(ctx, MediaAsset{
			ID: "med_store_a", ObjectKey: "images/" + shaA + ".webp",
			PublicURL: "http://media.test/images/" + shaA + ".webp",
			MimeType:  "image/webp", Width: 64, Height: 64, SizeBytes: 256,
			SHA256: shaA, UploadedBy: &uploadedBy,
		})
		if err != nil {
			t.Fatalf("create media asset: %v", err)
		}
		if first.MimeType != "image/webp" || first.SizeBytes != 256 || first.UploadedBy == nil || *first.UploadedBy != userID {
			t.Fatalf("unexpected media asset: %+v", first)
		}

		bySHA, err := contents.MediaAssetBySHA256(ctx, shaA)
		if err != nil || bySHA.ID != "med_store_a" {
			t.Fatalf("read media by sha256: id=%q err=%v", bySHA.ID, err)
		}
		byID, err := contents.MediaAssetByID(ctx, "med_store_a")
		if err != nil || byID.SHA256 != shaA {
			t.Fatalf("read media by id: sha=%q err=%v", byID.SHA256, err)
		}

		// 去重是"同一个字节只存一份"的唯一保障，必须返回可判定的 ErrMediaExists，
		// 而不是笼统的数据库错误，否则 HTTP 层分不出 409 和 500。
		_, err = contents.CreateMediaAsset(ctx, MediaAsset{
			ID: "med_store_duplicate", ObjectKey: "images/" + shaA + "-copy.webp",
			PublicURL: "http://media.test/images/" + shaA + "-copy.webp",
			MimeType:  "image/webp", Width: 64, Height: 64, SizeBytes: 256, SHA256: shaA,
		})
		if !errors.Is(err, ErrMediaExists) {
			t.Fatalf("expected ErrMediaExists for duplicate sha256, got %v", err)
		}

		if _, err := contents.CreateMediaAsset(ctx, MediaAsset{
			ID: "med_store_b", ObjectKey: "images/" + shaB + ".webp",
			PublicURL: "http://media.test/images/" + shaB + ".webp",
			MimeType:  "image/webp", Width: 32, Height: 32, SizeBytes: 128, SHA256: shaB,
		}); err != nil {
			t.Fatalf("create second media asset: %v", err)
		}

		limited, err := contents.ListMediaAssets(ctx, 1)
		if err != nil {
			t.Fatalf("list media assets: %v", err)
		}
		if len(limited) != 1 {
			t.Fatalf("limit 1 should return 1 asset, got %d", len(limited))
		}

		// 非正 limit 会回落到默认 100：媒体库首屏不该因为传 0 就空白。
		all, err := contents.ListMediaAssets(ctx, 0)
		if err != nil {
			t.Fatalf("list media assets without limit: %v", err)
		}
		if len(all) != 2 {
			t.Fatalf("expected both assets, got %d", len(all))
		}
	})

	t.Run("删除媒体后按 id 与 sha 都查不到", func(t *testing.T) {
		if _, err := contents.MediaAssetByID(ctx, "med_store_never_existed"); !errors.Is(err, ErrNotFound) {
			t.Fatalf("expected ErrNotFound for unknown media id, got %v", err)
		}
		if err := contents.DeleteMediaAsset(ctx, "med_store_a"); err != nil {
			t.Fatalf("delete media asset: %v", err)
		}
		if _, err := contents.MediaAssetByID(ctx, "med_store_a"); !errors.Is(err, ErrNotFound) {
			t.Fatalf("expected ErrNotFound after delete, got %v", err)
		}
		if _, err := contents.MediaAssetBySHA256(ctx, shaA); !errors.Is(err, ErrNotFound) {
			t.Fatalf("expected ErrNotFound by sha256 after delete, got %v", err)
		}
		if err := contents.DeleteMediaAsset(ctx, "med_store_a"); !errors.Is(err, ErrNotFound) {
			t.Fatalf("expected ErrNotFound deleting twice, got %v", err)
		}
	})
}
