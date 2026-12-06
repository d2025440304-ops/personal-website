package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/d2025440304-ops/personal-website/server/internal/auth"
	"github.com/d2025440304-ops/personal-website/server/internal/store"
)

func integrationStore(t *testing.T) (*store.ContentStore, func()) {
	t.Helper()
	databaseURL := os.Getenv("TEST_DATABASE_URL")
	if databaseURL == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	if !strings.Contains(databaseURL, "personal_website_test") {
		t.Fatal("TEST_DATABASE_URL must point to a dedicated personal_website_test database")
	}
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	pool, err := store.Open(ctx, databaseURL)
	if err != nil {
		t.Fatalf("open test database: %v", err)
	}
	lockConn, err := pool.Acquire(ctx)
	if err != nil {
		pool.Close()
		t.Fatalf("acquire integration lock connection: %v", err)
	}
	if _, err := lockConn.Exec(ctx, "SELECT pg_advisory_lock(72727272)"); err != nil {
		lockConn.Release()
		pool.Close()
		t.Fatalf("acquire integration advisory lock: %v", err)
	}
	// 锁必须握到用例结束，而不是初始化完就放：
	// store 包的集成测试也会做同样的破坏性重置（DROP + migrate + seed），
	// 只要有一方在别人断言中途重置，就会看到表消失或数据变了——
	// 表现为随机的 "record not found"，尤其在 -shuffle 改变执行顺序时。
	cleanup := func() {
		if _, err := lockConn.Exec(context.Background(), "SELECT pg_advisory_unlock(72727272)"); err != nil {
			t.Errorf("release integration advisory lock: %v", err)
		}
		lockConn.Release()
		pool.Close()
	}

	if _, err := pool.Exec(ctx, "DROP TABLE IF EXISTS media_assets, admin_sessions, admin_users, content_revisions, content_items, schema_migrations"); err != nil {
		cleanup()
		t.Fatalf("reset test database: %v", err)
	}
	if err := store.Migrate(ctx, pool); err != nil {
		cleanup()
		t.Fatalf("migrate test database: %v", err)
	}
	if _, err := store.SeedIfEmpty(ctx, pool); err != nil {
		cleanup()
		t.Fatalf("seed test database: %v", err)
	}
	return store.NewContentStore(pool), cleanup
}

func requestJSON(t *testing.T, handler http.Handler, method, path string, body any, cookie *http.Cookie, csrf string) *httptest.ResponseRecorder {
	t.Helper()
	var reader io.Reader
	if body != nil {
		raw, err := json.Marshal(body)
		if err != nil {
			t.Fatalf("marshal request: %v", err)
		}
		reader = bytes.NewReader(raw)
	}
	req := httptest.NewRequest(method, path, reader)
	req.RemoteAddr = "203.0.113.10:12345"
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if cookie != nil {
		req.AddCookie(cookie)
	}
	if csrf != "" {
		req.Header.Set("X-CSRF-Token", csrf)
	}
	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, req)
	return rec
}

func TestAdminContentLifecycleIntegration(t *testing.T) {
	contents, closePool := integrationStore(t)
	defer closePool()

	passwordHash, err := auth.HashPassword("integration-test-password")
	if err != nil {
		t.Fatalf("hash password: %v", err)
	}
	ctx := context.Background()
	if err := contents.UpsertAdminUser(ctx, "admin_test", "admin", passwordHash); err != nil {
		t.Fatalf("create admin user: %v", err)
	}

	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	server := NewServer(contents, logger, []string{"http://localhost:5173"}, false)
	handler := server.Handler()

	if rec := requestJSON(t, handler, http.MethodGet, "/api/v1/admin/content", nil, nil, ""); rec.Code != http.StatusUnauthorized {
		t.Fatalf("unauthenticated admin list: expected 401, got %d", rec.Code)
	}
	if rec := requestJSON(t, handler, http.MethodPost, "/api/v1/admin/login", map[string]string{"username": "admin", "password": "wrong-password"}, nil, ""); rec.Code != http.StatusUnauthorized {
		t.Fatalf("bad login: expected 401, got %d", rec.Code)
	}

	login := requestJSON(t, handler, http.MethodPost, "/api/v1/admin/login", map[string]string{"username": "admin", "password": "integration-test-password"}, nil, "")
	if login.Code != http.StatusOK {
		t.Fatalf("login: expected 200, got %d: %s", login.Code, login.Body.String())
	}
	var session struct {
		Authenticated bool   `json:"authenticated"`
		CSRFToken     string `json:"csrfToken"`
	}
	if err := json.Unmarshal(login.Body.Bytes(), &session); err != nil {
		t.Fatalf("decode login response: %v", err)
	}
	if !session.Authenticated || session.CSRFToken == "" {
		t.Fatalf("bad session response: %+v", session)
	}
	var cookie *http.Cookie
	for _, candidate := range login.Result().Cookies() {
		if candidate.Name == adminSessionCookie {
			cookie = candidate
		}
	}
	if cookie == nil || !cookie.HttpOnly {
		t.Fatal("expected HttpOnly admin session cookie")
	}
	if cookie.Path != "/" || cookie.SameSite != http.SameSiteLaxMode || cookie.MaxAge <= 0 || cookie.Secure {
		t.Fatalf("unexpected admin cookie attributes: %+v", cookie)
	}

	noteData := map[string]any{
		"id": "note-admin-test", "kind": "笔记", "date": "2026-12", "title": "后台集成测试", "topic": "测试", "summary": "发布版本",
		"takeaways": []string{"草稿不公开", "发布才上线"},
	}
	createBody := map[string]any{"channel": "study", "type": "study_note", "slug": "note-admin-test", "sortOrder": 20, "data": noteData}

	if rec := requestJSON(t, handler, http.MethodPost, "/api/v1/admin/content", createBody, cookie, ""); rec.Code != http.StatusForbidden {
		t.Fatalf("create without csrf: expected 403, got %d", rec.Code)
	}
	created := requestJSON(t, handler, http.MethodPost, "/api/v1/admin/content", createBody, cookie, session.CSRFToken)
	if created.Code != http.StatusCreated {
		t.Fatalf("create content: expected 201, got %d: %s", created.Code, created.Body.String())
	}
	var createResponse struct {
		Item store.ContentItem `json:"item"`
	}
	if err := json.Unmarshal(created.Body.Bytes(), &createResponse); err != nil {
		t.Fatalf("decode create response: %v", err)
	}
	contentID := createResponse.Item.ID
	if createResponse.Item.Status != "draft" {
		t.Fatalf("expected draft status, got %q", createResponse.Item.Status)
	}

	publicBefore := requestJSON(t, handler, http.MethodGet, "/api/v1/public/content", nil, nil, "")
	if strings.Contains(publicBefore.Body.String(), "note-admin-test") {
		t.Fatal("draft content leaked into public content")
	}

	badPatch := map[string]any{"data": map[string]any{"id": "note-admin-test"}}
	if rec := requestJSON(t, handler, http.MethodPatch, "/api/v1/admin/content/"+contentID, badPatch, cookie, session.CSRFToken); rec.Code != http.StatusBadRequest {
		t.Fatalf("invalid patch: expected 400, got %d", rec.Code)
	}

	noteData["summary"] = "第二版发布内容"
	patch := requestJSON(t, handler, http.MethodPatch, "/api/v1/admin/content/"+contentID, map[string]any{"data": noteData}, cookie, session.CSRFToken)
	if patch.Code != http.StatusOK {
		t.Fatalf("save draft: expected 200, got %d: %s", patch.Code, patch.Body.String())
	}
	publicAfterDraft := requestJSON(t, handler, http.MethodGet, "/api/v1/public/content", nil, nil, "")
	if strings.Contains(publicAfterDraft.Body.String(), "note-admin-test") {
		t.Fatal("saved draft leaked into public content before publish")
	}

	published := requestJSON(t, handler, http.MethodPost, "/api/v1/admin/content/"+contentID+"/publish", nil, cookie, session.CSRFToken)
	if published.Code != http.StatusOK {
		t.Fatalf("publish: expected 200, got %d: %s", published.Code, published.Body.String())
	}
	publicAfterPublish := requestJSON(t, handler, http.MethodGet, "/api/v1/public/content", nil, nil, "")
	if !strings.Contains(publicAfterPublish.Body.String(), "第二版发布内容") {
		t.Fatal("published content did not become public")
	}

	noteData["summary"] = "未发布草稿"
	noteData["id"] = "note-admin-test-renamed"
	if rec := requestJSON(t, handler, http.MethodPatch, "/api/v1/admin/content/"+contentID, map[string]any{"data": noteData, "slug": "note-admin-test-renamed", "sortOrder": 1}, cookie, session.CSRFToken); rec.Code != http.StatusOK {
		t.Fatalf("save post-publish draft: expected 200, got %d", rec.Code)
	}
	publicWithDraft := requestJSON(t, handler, http.MethodGet, "/api/v1/public/content", nil, nil, "")
	if strings.Contains(publicWithDraft.Body.String(), "未发布草稿") || !strings.Contains(publicWithDraft.Body.String(), "第二版发布内容") {
		t.Fatal("draft update affected public snapshot")
	}
	adminListWithDraft := requestJSON(t, handler, http.MethodGet, "/api/v1/admin/content", nil, cookie, "")
	if !strings.Contains(adminListWithDraft.Body.String(), "note-admin-test-renamed") {
		t.Fatal("draft slug was not exposed to admin draft state")
	}

	if rec := requestJSON(t, handler, http.MethodPost, "/api/v1/admin/content/"+contentID+"/publish", nil, cookie, session.CSRFToken); rec.Code != http.StatusOK {
		t.Fatalf("republish: expected 200, got %d: %s", rec.Code, rec.Body.String())
	}
	revisions := requestJSON(t, handler, http.MethodGet, "/api/v1/admin/content/"+contentID+"/revisions", nil, cookie, "")
	if revisions.Code != http.StatusOK || !strings.Contains(revisions.Body.String(), "未发布草稿") {
		t.Fatalf("expected two revisions including latest publish, got %d: %s", revisions.Code, revisions.Body.String())
	}

	restored := requestJSON(t, handler, http.MethodPost, "/api/v1/admin/content/"+contentID+"/restore/1", nil, cookie, session.CSRFToken)
	if restored.Code != http.StatusOK {
		t.Fatalf("restore revision: expected 200, got %d: %s", restored.Code, restored.Body.String())
	}
	if !strings.Contains(restored.Body.String(), "第二版发布内容") {
		t.Fatal("restored revision was not placed in draft data")
	}

	if rec := requestJSON(t, handler, http.MethodDelete, "/api/v1/admin/content/"+contentID, nil, cookie, session.CSRFToken); rec.Code != http.StatusConflict {
		t.Fatalf("delete published content: expected 409, got %d", rec.Code)
	}
	if rec := requestJSON(t, handler, http.MethodPost, "/api/v1/admin/content/"+contentID+"/unpublish", nil, cookie, session.CSRFToken); rec.Code != http.StatusOK {
		t.Fatalf("unpublish: expected 200, got %d", rec.Code)
	}
	publicAfterUnpublish := requestJSON(t, handler, http.MethodGet, "/api/v1/public/content", nil, nil, "")
	if strings.Contains(publicAfterUnpublish.Body.String(), "note-admin-test") {
		t.Fatal("archived content remained public")
	}
	if rec := requestJSON(t, handler, http.MethodDelete, "/api/v1/admin/content/"+contentID, nil, cookie, session.CSRFToken); rec.Code != http.StatusOK {
		t.Fatalf("delete archived content: expected 200, got %d", rec.Code)
	}

	if rec := requestJSON(t, handler, http.MethodPost, "/api/v1/admin/logout", nil, cookie, ""); rec.Code != http.StatusForbidden {
		t.Fatalf("logout without csrf: expected 403, got %d", rec.Code)
	}
	if rec := requestJSON(t, handler, http.MethodPost, "/api/v1/admin/logout", nil, cookie, session.CSRFToken); rec.Code != http.StatusOK {
		t.Fatalf("logout: expected 200, got %d", rec.Code)
	}
	sessionAfterLogout := requestJSON(t, handler, http.MethodGet, "/api/v1/admin/session", nil, cookie, "")
	if !strings.Contains(sessionAfterLogout.Body.String(), `"authenticated":false`) {
		t.Fatalf("expected revoked session to be unauthenticated, got %s", sessionAfterLogout.Body.String())
	}
}
