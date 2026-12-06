package httpapi

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

func TestSecurityHeadersAndAdminResponsesAreNotStored(t *testing.T) {
	server := newTestServer(&fakeStore{})
	req := httptest.NewRequest(http.MethodGet, "/api/v1/admin/session", nil)
	rec := httptest.NewRecorder()

	server.Handler().ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", rec.Code)
	}
	checks := map[string]string{
		"X-Content-Type-Options": "nosniff",
		"Referrer-Policy":        "no-referrer",
		"X-Frame-Options":        "DENY",
		"Cache-Control":          "no-store",
	}
	for header, expected := range checks {
		if got := rec.Header().Get(header); got != expected {
			t.Errorf("%s: expected %q, got %q", header, expected, got)
		}
	}
	if csp := rec.Header().Get("Content-Security-Policy"); !strings.Contains(csp, "default-src 'none'") || !strings.Contains(csp, "frame-ancestors 'none'") {
		t.Fatalf("unexpected api CSP: %q", csp)
	}
}

func TestSecureCookieFlagPropagatesToSessionCookie(t *testing.T) {
	server := newTestServer(&fakeStore{})
	server.secureCookies = true
	rec := httptest.NewRecorder()
	server.setAdminCookie(rec, "session-token", time.Now().Add(time.Hour))

	cookies := rec.Result().Cookies()
	if len(cookies) != 1 || !cookies[0].Secure || !cookies[0].HttpOnly || cookies[0].SameSite != http.SameSiteLaxMode {
		t.Fatalf("unexpected secure session cookie attributes: %+v", cookies)
	}
}

func TestJSONEndpointsRequireApplicationJSONContentType(t *testing.T) {
	server := newTestServer(&fakeStore{})
	req := httptest.NewRequest(http.MethodPost, "/api/v1/admin/login", strings.NewReader(`{"username":"admin","password":"x"}`))
	req.Header.Set("Content-Type", "text/plain")
	rec := httptest.NewRecorder()

	server.Handler().ServeHTTP(rec, req)

	if rec.Code != http.StatusUnsupportedMediaType {
		t.Fatalf("text/plain login body should be rejected with 415, got %d", rec.Code)
	}
}

func TestPreflightAllowsPrivateNetworkOnlyForAllowedOrigins(t *testing.T) {
	server := newTestServer(&fakeStore{})

	allowed := httptest.NewRequest(http.MethodOptions, "/api/v1/admin/session", nil)
	allowed.Header.Set("Origin", "https://dbexy.me")
	allowed.Header.Set("Access-Control-Request-Private-Network", "true")
	recAllowed := httptest.NewRecorder()
	server.Handler().ServeHTTP(recAllowed, allowed)
	if recAllowed.Code != http.StatusNoContent {
		t.Fatalf("expected 204 for allowed origin preflight, got %d", recAllowed.Code)
	}
	if got := recAllowed.Header().Get("Access-Control-Allow-Private-Network"); got != "true" {
		t.Fatalf("expected Access-Control-Allow-Private-Network=true, got %q", got)
	}

	disallowed := httptest.NewRequest(http.MethodOptions, "/api/v1/admin/session", nil)
	disallowed.Header.Set("Origin", "https://evil.example")
	disallowed.Header.Set("Access-Control-Request-Private-Network", "true")
	recDisallowed := httptest.NewRecorder()
	server.Handler().ServeHTTP(recDisallowed, disallowed)
	if recDisallowed.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for disallowed origin, got %d", recDisallowed.Code)
	}
	if got := recDisallowed.Header().Get("Access-Control-Allow-Private-Network"); got != "" {
		t.Fatalf("disallowed origin must not receive private-network header, got %q", got)
	}
}

func TestUnsafeRequestsRejectDisallowedOriginAndCrossSiteFetchMetadata(t *testing.T) {
	server := newTestServer(&fakeStore{})
	for _, test := range []struct {
		name      string
		origin    string
		fetchSite string
	}{
		{name: "disallowed origin", origin: "https://evil.example"},
		{name: "cross-site metadata without origin", fetchSite: "cross-site"},
	} {
		t.Run(test.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodPost, "/api/v1/admin/login", strings.NewReader(`{"username":"admin","password":"x"}`))
			req.Header.Set("Content-Type", "application/json")
			if test.origin != "" {
				req.Header.Set("Origin", test.origin)
			}
			if test.fetchSite != "" {
				req.Header.Set("Sec-Fetch-Site", test.fetchSite)
			}
			rec := httptest.NewRecorder()

			server.Handler().ServeHTTP(rec, req)

			if rec.Code != http.StatusForbidden {
				t.Fatalf("expected 403, got %d", rec.Code)
			}
		})
	}
}

func TestUnsafeRequestFromAllowedOriginStillReachesHandler(t *testing.T) {
	server := newTestServer(&fakeStore{})
	req := httptest.NewRequest(http.MethodPost, "/api/v1/admin/login", strings.NewReader(`{"username":"admin","password":"wrong"}`))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Origin", "http://localhost:5173")
	req.Header.Set("Sec-Fetch-Site", "same-site")
	rec := httptest.NewRecorder()

	server.Handler().ServeHTTP(rec, req)

	// fakeStore 没有这个用户，所以 401 证明请求穿过 CORS 防线进入认证逻辑；403 才表示误伤。
	if rec.Code != http.StatusUnauthorized {
		t.Fatalf("allowed origin should reach authentication and get 401 here, got %d", rec.Code)
	}
	if got := rec.Header().Get("Access-Control-Allow-Origin"); got != "http://localhost:5173" {
		t.Fatalf("expected allowed CORS origin, got %q", got)
	}
}

func TestClientIPIgnoresForwardedHeadersUnlessTrusted(t *testing.T) {
	req := httptest.NewRequest(http.MethodPost, "/api/v1/admin/login", nil)
	req.RemoteAddr = "10.0.0.7:5555"
	req.Header.Set("X-Forwarded-For", "6.6.6.6, 203.0.113.9")

	untrusted := newTestServer(&fakeStore{})
	if got := untrusted.clientIP(req); got != "10.0.0.7" {
		t.Fatalf("untrusted server must use TCP peer, got %q", got)
	}

	trusted := newTestServer(&fakeStore{})
	trusted.trustProxy = true
	if got := trusted.clientIP(req); got != "203.0.113.9" {
		t.Fatalf("trusted proxy should use the last forwarded hop, got %q", got)
	}

	req.Header.Set("X-Forwarded-For", "not-an-ip")
	if got := trusted.clientIP(req); got != "10.0.0.7" {
		t.Fatalf("invalid forwarded value should fall back to TCP peer, got %q", got)
	}
}

func TestLoginLimiterPrunesAndCapsAttemptKeys(t *testing.T) {
	limiter := newLoginLimiter(2, time.Minute)
	now := time.Unix(1_800_000_000, 0)
	if !limiter.allow("ip|user", now) || !limiter.allow("ip|user", now) {
		t.Fatal("first two attempts should be allowed")
	}
	if limiter.allow("ip|user", now) {
		t.Fatal("third attempt inside window should be limited")
	}
	if !limiter.allow("ip|user", now.Add(2*time.Minute)) {
		t.Fatal("expired attempts should be pruned")
	}

	for i := 0; i < loginLimiterMaxKeys+100; i++ {
		limiter.allow(fmt.Sprintf("ip|user-%d", i), now.Add(3*time.Minute))
	}
	limiter.mu.Lock()
	gotKeys := len(limiter.attempts)
	_, firstKeySurvived := limiter.attempts["ip|user-0"]
	limiter.mu.Unlock()
	if gotKeys > loginLimiterMaxKeys {
		t.Fatalf("limiter attempts map exceeded cap: %d keys", gotKeys)
	}
	if !firstKeySurvived {
		t.Fatal("capacity pressure must not evict/reset existing limiter state")
	}
	if limiter.allow("ip|totally-new-user", now.Add(3*time.Minute)) {
		t.Fatal("new keys should be rejected while the bounded limiter map is full")
	}
}
