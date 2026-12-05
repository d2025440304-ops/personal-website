package httpapi

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/d2025440304-ops/personal-website/server/internal/store"
)

type fakeStore struct {
	pingErr    error
	contentErr error
	items      []store.ContentItem
	channel    string
}

func (f *fakeStore) Ping(context.Context) error {
	return f.pingErr
}

func (f *fakeStore) PublishedContent(_ context.Context, channel string) ([]store.ContentItem, error) {
	f.channel = channel
	if f.contentErr != nil {
		return nil, f.contentErr
	}
	return f.items, nil
}

func (f *fakeStore) AdminUserByUsername(context.Context, string) (store.AdminUser, error) {
	return store.AdminUser{}, store.ErrNotFound
}

func (f *fakeStore) AdminUserByID(context.Context, string) (store.AdminUser, error) {
	return store.AdminUser{}, store.ErrNotFound
}

func (f *fakeStore) CreateAdminSession(context.Context, store.AdminSession) error { return nil }

func (f *fakeStore) AdminSessionByTokenHash(context.Context, string) (store.AdminSession, error) {
	return store.AdminSession{}, store.ErrNotFound
}

func (f *fakeStore) RevokeAdminSession(context.Context, string) error { return nil }

func (f *fakeStore) ListAdminContent(context.Context, string, string) ([]store.ContentItem, error) {
	return nil, nil
}

func (f *fakeStore) ContentByID(context.Context, string) (store.ContentItem, error) {
	return store.ContentItem{}, store.ErrNotFound
}

func (f *fakeStore) CreateContent(_ context.Context, item store.ContentItem) (store.ContentItem, error) {
	return item, nil
}

func (f *fakeStore) SaveContentDraft(_ context.Context, id, slug string, sortOrder int, data json.RawMessage) (store.ContentItem, error) {
	return store.ContentItem{ID: id, Slug: slug, SortOrder: sortOrder, DraftData: data}, nil
}

func (f *fakeStore) PublishContent(context.Context, string) (store.ContentItem, error) {
	return store.ContentItem{}, store.ErrNotFound
}

func (f *fakeStore) UnpublishContent(context.Context, string) (store.ContentItem, error) {
	return store.ContentItem{}, store.ErrNotFound
}

func (f *fakeStore) ContentRevisions(context.Context, string) ([]store.ContentRevision, error) {
	return nil, nil
}

func (f *fakeStore) RestoreRevisionAsDraft(context.Context, string, int) (store.ContentItem, error) {
	return store.ContentItem{}, store.ErrNotFound
}

func (f *fakeStore) DeleteContent(context.Context, string) error { return nil }

func newTestServer(s Store) *Server {
	logger := slog.New(slog.NewJSONHandler(io.Discard, nil))
	return NewServer(s, logger, []string{"http://localhost:5173", "https://dbexy.me"}, false)
}

func item(channel, typ, slug string, data string) store.ContentItem {
	return store.ContentItem{
		ID:          channel + "-" + typ + "-" + slug,
		Channel:     channel,
		Type:        typ,
		Slug:        slug,
		Status:      "published",
		SortOrder:   1,
		Data:        json.RawMessage(data),
		Version:     1,
		CreatedAt:   time.Now(),
		UpdatedAt:   time.Now(),
		PublishedAt: nil,
	}
}

func TestHealthz(t *testing.T) {
	server := newTestServer(&fakeStore{})
	req := httptest.NewRequest(http.MethodGet, "/healthz", nil)
	rec := httptest.NewRecorder()

	server.Handler().ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	if rec.Body.String() == "" {
		t.Fatal("expected response body")
	}
}

func TestReadyz(t *testing.T) {
	t.Run("database ready", func(t *testing.T) {
		server := newTestServer(&fakeStore{})
		req := httptest.NewRequest(http.MethodGet, "/readyz", nil)
		rec := httptest.NewRecorder()

		server.Handler().ServeHTTP(rec, req)

		if rec.Code != http.StatusOK {
			t.Fatalf("expected 200, got %d", rec.Code)
		}
	})

	t.Run("database unavailable", func(t *testing.T) {
		server := newTestServer(&fakeStore{pingErr: errors.New("down")})
		req := httptest.NewRequest(http.MethodGet, "/readyz", nil)
		rec := httptest.NewRecorder()

		server.Handler().ServeHTTP(rec, req)

		if rec.Code != http.StatusServiceUnavailable {
			t.Fatalf("expected 503, got %d", rec.Code)
		}
	})
}

func TestPublicContentGroupsKnownTypes(t *testing.T) {
	fake := &fakeStore{items: []store.ContentItem{
		item("life", "hero", "hero", `{"lines":["a"],"lede":"b","primaryLabel":"c","secondaryLabel":"d"}`),
		item("life", "life_moment", "m1", `{"id":"m1","title":"moment"}`),
		item("life", "life_rhythm", "r1", `{"label":"rhythm","tags":["a"]}`),
		item("study", "study_track", "t1", `{"id":"t1","title":"track"}`),
		item("study", "study_note", "n1", `{"id":"n1","title":"note"}`),
		item("thoughts", "thought_essay", "e1", `{"id":"e1","title":"essay"}`),
		item("thoughts", "thought_fragment", "f1", `{"id":"f1","quote":"quote"}`),
		item("tech", "hero", "hero", `{"lines":["tech"],"lede":"tech-lede"}`),
		item("tech", "tech_about", "about", `{"title":"关于"}`),
		item("tech", "site_settings", "settings", `{"brandName":"Dai"}`),
		item("tech", "tech_project", "p1", `{"key":"p1","name":"project"}`),
	}}
	server := newTestServer(fake)
	req := httptest.NewRequest(http.MethodGet, "/api/v1/public/content", nil)
	rec := httptest.NewRecorder()

	server.Handler().ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", rec.Code, rec.Body.String())
	}
	if got := rec.Header().Get("Cache-Control"); got != "no-store" {
		t.Fatalf("expected no-store cache control, got %q", got)
	}

	var body struct {
		Channels struct {
			Life struct {
				Hero    map[string]any   `json:"hero"`
				Moments []map[string]any `json:"moments"`
				Rhythm  []map[string]any `json:"rhythm"`
			} `json:"life"`
			Study struct {
				Tracks []map[string]any `json:"tracks"`
				Notes  []map[string]any `json:"notes"`
			} `json:"study"`
			Thoughts struct {
				Essays    []map[string]any `json:"essays"`
				Fragments []map[string]any `json:"fragments"`
			} `json:"thoughts"`
			Tech struct {
				Hero     map[string]any   `json:"hero"`
				About    map[string]any   `json:"about"`
				Settings map[string]any   `json:"settings"`
				Projects []map[string]any `json:"projects"`
			} `json:"tech"`
		} `json:"channels"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("decode response: %v", err)
	}
	if body.Channels.Life.Hero["lede"] != "b" {
		t.Fatalf("unexpected hero: %#v", body.Channels.Life.Hero)
	}
	if body.Channels.Tech.Hero["lede"] != "tech-lede" || body.Channels.Tech.About["title"] != "关于" || body.Channels.Tech.Settings["brandName"] != "Dai" {
		t.Fatalf("unexpected tech singletons: %+v", body.Channels.Tech)
	}
	checks := map[string]int{
		"moments":   len(body.Channels.Life.Moments),
		"rhythm":    len(body.Channels.Life.Rhythm),
		"tracks":    len(body.Channels.Study.Tracks),
		"notes":     len(body.Channels.Study.Notes),
		"essays":    len(body.Channels.Thoughts.Essays),
		"fragments": len(body.Channels.Thoughts.Fragments),
		"projects":  len(body.Channels.Tech.Projects),
	}
	for name, got := range checks {
		if got != 1 {
			t.Errorf("%s: expected 1 item, got %d", name, got)
		}
	}
}

func TestPublicContentRejectsUnknownChannel(t *testing.T) {
	server := newTestServer(&fakeStore{})
	req := httptest.NewRequest(http.MethodGet, "/api/v1/public/content?channel=nope", nil)
	rec := httptest.NewRecorder()

	server.Handler().ServeHTTP(rec, req)

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected 400, got %d", rec.Code)
	}
}

func TestPublicContentPassesChannelToStore(t *testing.T) {
	fake := &fakeStore{}
	server := newTestServer(fake)
	req := httptest.NewRequest(http.MethodGet, "/api/v1/public/content?channel=life", nil)
	rec := httptest.NewRecorder()

	server.Handler().ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	if fake.channel != "life" {
		t.Fatalf("expected store channel life, got %q", fake.channel)
	}
}

func TestPublicContentStoreErrorIsInternal(t *testing.T) {
	server := newTestServer(&fakeStore{contentErr: errors.New("query failed")})
	req := httptest.NewRequest(http.MethodGet, "/api/v1/public/content", nil)
	rec := httptest.NewRecorder()

	server.Handler().ServeHTTP(rec, req)

	if rec.Code != http.StatusInternalServerError {
		t.Fatalf("expected 500, got %d", rec.Code)
	}
}

func TestCORSAllowsConfiguredOrigin(t *testing.T) {
	server := newTestServer(&fakeStore{})
	req := httptest.NewRequest(http.MethodGet, "/api/v1/public/content", nil)
	req.Header.Set("Origin", "http://localhost:5173")
	rec := httptest.NewRecorder()

	server.Handler().ServeHTTP(rec, req)

	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "http://localhost:5173" {
		t.Fatalf("expected CORS origin, got %q", got)
	}
}

func TestCORSDoesNotAllowUnknownOrigin(t *testing.T) {
	server := newTestServer(&fakeStore{})
	req := httptest.NewRequest(http.MethodGet, "/api/v1/public/content", nil)
	req.Header.Set("Origin", "https://evil.example")
	rec := httptest.NewRecorder()

	server.Handler().ServeHTTP(rec, req)

	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "" {
		t.Fatalf("expected no CORS origin, got %q", got)
	}
}
