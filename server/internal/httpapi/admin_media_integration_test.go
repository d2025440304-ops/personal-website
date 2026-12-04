package httpapi

import (
	"bytes"
	"context"
	"encoding/json"
	"image"
	"image/png"
	"io"
	"log/slog"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"github.com/d2025440304-ops/personal-website/server/internal/auth"
	"github.com/d2025440304-ops/personal-website/server/internal/media"
	"github.com/d2025440304-ops/personal-website/server/internal/store"
)

func adminSessionForTest(t *testing.T, handler http.Handler) (*http.Cookie, string) {
	t.Helper()
	login := requestJSON(t, handler, http.MethodPost, "/api/v1/admin/login", map[string]string{"username": "admin", "password": "integration-test-password"}, nil, "")
	if login.Code != http.StatusOK {
		t.Fatalf("login: expected 200, got %d: %s", login.Code, login.Body.String())
	}
	var payload struct {
		CSRFToken string `json:"csrfToken"`
	}
	if err := json.Unmarshal(login.Body.Bytes(), &payload); err != nil {
		t.Fatalf("decode login response: %v", err)
	}
	var cookie *http.Cookie
	for _, candidate := range login.Result().Cookies() {
		if candidate.Name == adminSessionCookie {
			cookie = candidate
		}
	}
	if cookie == nil || payload.CSRFToken == "" {
		t.Fatal("login response missing session cookie or csrf token")
	}
	return cookie, payload.CSRFToken
}

func pngBody(t *testing.T, width, height int) []byte {
	t.Helper()
	img := image.NewNRGBA(image.Rect(0, 0, width, height))
	var out bytes.Buffer
	if err := png.Encode(&out, img); err != nil {
		t.Fatalf("encode png: %v", err)
	}
	return out.Bytes()
}

func mediaUploadRequest(t *testing.T, handler http.Handler, filename string, data []byte, cookie *http.Cookie, csrf string) *httptest.ResponseRecorder {
	t.Helper()
	var body bytes.Buffer
	writer := multipart.NewWriter(&body)
	part, err := writer.CreateFormFile("file", filename)
	if err != nil {
		t.Fatalf("create multipart file: %v", err)
	}
	if _, err := part.Write(data); err != nil {
		t.Fatalf("write multipart file: %v", err)
	}
	if err := writer.Close(); err != nil {
		t.Fatalf("close multipart writer: %v", err)
	}
	req := httptest.NewRequest(http.MethodPost, "/api/v1/admin/media", &body)
	req.RemoteAddr = "203.0.113.10:12345"
	req.Header.Set("Content-Type", writer.FormDataContentType())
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

func TestAdminMediaLifecycleIntegration(t *testing.T) {
	contents, closePool := integrationStore(t)
	defer closePool()

	passwordHash, err := auth.HashPassword("integration-test-password")
	if err != nil {
		t.Fatalf("hash password: %v", err)
	}
	if err := contents.UpsertAdminUser(context.Background(), "admin_test", "admin", passwordHash); err != nil {
		t.Fatalf("create admin user: %v", err)
	}

	objects, err := media.NewLocalObjectStore(t.TempDir(), "http://api.test/media")
	if err != nil {
		t.Fatalf("create local object store: %v", err)
	}
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	server := NewServer(contents, logger, []string{"http://localhost:5173"}, false, WithMedia(media.NewService(objects, contents), objects.Root()))
	handler := server.Handler()
	cookie, csrf := adminSessionForTest(t, handler)

	if rec := mediaUploadRequest(t, handler, "test.png", pngBody(t, 64, 48), cookie, ""); rec.Code != http.StatusForbidden {
		t.Fatalf("upload without csrf: expected 403, got %d", rec.Code)
	}
	if rec := mediaUploadRequest(t, handler, "fake.png", []byte("not an image"), cookie, csrf); rec.Code != http.StatusBadRequest {
		t.Fatalf("upload fake image: expected 400, got %d", rec.Code)
	}

	upload := mediaUploadRequest(t, handler, "test.png", pngBody(t, 64, 48), cookie, csrf)
	if upload.Code != http.StatusCreated {
		t.Fatalf("upload png: expected 201, got %d: %s", upload.Code, upload.Body.String())
	}
	var uploadPayload struct {
		Item store.MediaAsset `json:"item"`
	}
	if err := json.Unmarshal(upload.Body.Bytes(), &uploadPayload); err != nil {
		t.Fatalf("decode upload response: %v", err)
	}
	asset := uploadPayload.Item
	if asset.ID == "" || asset.MimeType != "image/webp" || asset.Width != 64 || asset.Height != 48 || !strings.HasPrefix(asset.PublicURL, "http://api.test/media/images/") {
		t.Fatalf("unexpected media asset: %+v", asset)
	}
	if _, err := os.Stat(objects.Root() + "/" + asset.ObjectKey); err != nil {
		t.Fatalf("processed object missing from local store: %v", err)
	}

	mediaPath := strings.TrimPrefix(asset.PublicURL, "http://api.test")
	mediaReq := httptest.NewRequest(http.MethodGet, mediaPath, nil)
	mediaRec := httptest.NewRecorder()
	handler.ServeHTTP(mediaRec, mediaReq)
	if mediaRec.Code != http.StatusOK || mediaRec.Header().Get("Content-Type") != "image/webp" {
		t.Fatalf("local media route: expected 200 image/webp, got %d %q", mediaRec.Code, mediaRec.Header().Get("Content-Type"))
	}

	momentData := map[string]any{
		"id":         "media-test-moment",
		"frameNo":    "99A",
		"date":       "2026-12",
		"location":   "测试地点",
		"category":   "日常",
		"title":      "媒体测试",
		"excerpt":    "测试图片绑定",
		"exif":       "35mm",
		"accentTint": "1 2 3",
		"image":      asset.PublicURL,
	}
	create := requestJSON(t, handler, http.MethodPost, "/api/v1/admin/content", map[string]any{
		"channel":   "life",
		"type":      "life_moment",
		"slug":      "media-test-moment",
		"sortOrder": 999,
		"data":      momentData,
	}, cookie, csrf)
	if create.Code != http.StatusCreated {
		t.Fatalf("create content using media: expected 201, got %d: %s", create.Code, create.Body.String())
	}
	var createPayload struct {
		Item store.ContentItem `json:"item"`
	}
	if err := json.Unmarshal(create.Body.Bytes(), &createPayload); err != nil {
		t.Fatalf("decode create response: %v", err)
	}

	deleteInUse := requestJSON(t, handler, http.MethodDelete, "/api/v1/admin/media/"+asset.ID, nil, cookie, csrf)
	if deleteInUse.Code != http.StatusConflict {
		t.Fatalf("delete in-use media: expected 409, got %d: %s", deleteInUse.Code, deleteInUse.Body.String())
	}
	if rec := requestJSON(t, handler, http.MethodDelete, "/api/v1/admin/content/"+createPayload.Item.ID, nil, cookie, csrf); rec.Code != http.StatusOK {
		t.Fatalf("delete test content: expected 200, got %d", rec.Code)
	}
	if rec := requestJSON(t, handler, http.MethodDelete, "/api/v1/admin/media/"+asset.ID, nil, cookie, csrf); rec.Code != http.StatusOK {
		t.Fatalf("delete unused media: expected 200, got %d: %s", rec.Code, rec.Body.String())
	}
	if _, err := os.Stat(objects.Root() + "/" + asset.ObjectKey); !os.IsNotExist(err) {
		t.Fatalf("media object should be removed, stat err=%v", err)
	}
}
