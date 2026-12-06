package httpapi

import (
	"crypto/subtle"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/d2025440304-ops/personal-website/server/internal/auth"
	"github.com/d2025440304-ops/personal-website/server/internal/store"
)

const adminSessionCookie = "pw_admin_session"

type loginLimiter struct {
	mu        sync.Mutex
	max       int
	window    time.Duration
	attempts  map[string][]time.Time
	lastSweep time.Time
}

const loginLimiterMaxKeys = 4096

func newLoginLimiter(max int, window time.Duration) *loginLimiter {
	return &loginLimiter{max: max, window: window, attempts: make(map[string][]time.Time)}
}

func pruneLoginAttempts(attempts []time.Time, cutoff time.Time) []time.Time {
	kept := attempts[:0]
	for _, attempt := range attempts {
		if attempt.After(cutoff) {
			kept = append(kept, attempt)
		}
	}
	return kept
}

func (l *loginLimiter) sweepLocked(now time.Time) {
	if now.Sub(l.lastSweep) < l.window {
		return
	}
	cutoff := now.Add(-l.window)
	for key, attempts := range l.attempts {
		kept := pruneLoginAttempts(attempts, cutoff)
		if len(kept) == 0 {
			delete(l.attempts, key)
		} else {
			l.attempts[key] = kept
		}
	}
	l.lastSweep = now
}

func (l *loginLimiter) allow(key string, now time.Time) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	l.sweepLocked(now)
	// key 由 IP + 用户名组成，恶意请求可以制造大量用户名。容量满时拒绝新 key；
	// 不能清空已有状态，否则攻击者能用假 key 洗掉真实用户名的限流记录。
	if len(l.attempts) >= loginLimiterMaxKeys {
		if _, exists := l.attempts[key]; !exists {
			return false
		}
	}
	cutoff := now.Add(-l.window)
	kept := pruneLoginAttempts(l.attempts[key], cutoff)
	if len(kept) >= l.max {
		l.attempts[key] = kept
		return false
	}
	l.attempts[key] = append(kept, now)
	return true
}

func (l *loginLimiter) reset(key string) {
	l.mu.Lock()
	delete(l.attempts, key)
	l.mu.Unlock()
}

// clientIP 返回用于限流的客户端地址。
// 托管平台的边缘代理会把真实来源追加到 X-Forwarded-For 末尾；客户端自带的值只会出现在更靠前的位置，
// 因此只取最后一个合法 IP。未声明可信代理时完全忽略该头部。
func (s *Server) clientIP(r *http.Request) string {
	if s.trustProxy {
		if forwarded := r.Header.Values("X-Forwarded-For"); len(forwarded) > 0 {
			parts := strings.Split(forwarded[len(forwarded)-1], ",")
			if ip := net.ParseIP(strings.TrimSpace(parts[len(parts)-1])); ip != nil {
				return ip.String()
			}
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err == nil {
		return host
	}
	return r.RemoteAddr
}

// decodeJSONBody 要求真正的 application/json，限制请求体大小并拒绝顶层未知字段。
// Content-Type 也是 CSRF 防线：application/json 会触发浏览器预检，攻击者不能用 text/plain/no-cors 绕过。
func decodeJSONBody(w http.ResponseWriter, r *http.Request, dst any) bool {
	mediaType, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || strings.ToLower(mediaType) != "application/json" {
		writeError(w, http.StatusUnsupportedMediaType, "unsupported_media_type", "Content-Type must be application/json")
		return false
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	decoder := json.NewDecoder(r.Body)
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(dst); err != nil {
		writeError(w, http.StatusBadRequest, "bad_json", "request body must be valid json")
		return false
	}
	if err := decoder.Decode(&struct{}{}); !errors.Is(err, io.EOF) {
		writeError(w, http.StatusBadRequest, "bad_json", "request body must contain exactly one json value")
		return false
	}
	return true
}

type adminIdentity struct {
	session store.AdminSession
	user    store.AdminUser
}

func (s *Server) authenticateAdmin(r *http.Request) (adminIdentity, error) {
	cookie, err := r.Cookie(adminSessionCookie)
	if err != nil || cookie.Value == "" || len(cookie.Value) > 256 {
		return adminIdentity{}, store.ErrNotFound
	}
	tokenHash := auth.TokenHash(cookie.Value)
	session, err := s.store.AdminSessionByTokenHash(r.Context(), tokenHash)
	if err != nil {
		return adminIdentity{}, err
	}
	user, err := s.store.AdminUserByID(r.Context(), session.UserID)
	if err != nil {
		return adminIdentity{}, err
	}
	return adminIdentity{session: session, user: user}, nil
}

func isSafeMethod(method string) bool {
	return method == http.MethodGet || method == http.MethodHead || method == http.MethodOptions
}

// requireAdmin 同时完成 Session 认证和变更请求 CSRF 校验。
// CSRF token 绑定在服务端会话里，不只是双提交 Cookie，因此攻击者无法靠种 Cookie 伪造。
func (s *Server) requireAdmin(w http.ResponseWriter, r *http.Request) (adminIdentity, bool) {
	identity, err := s.authenticateAdmin(r)
	if err != nil {
		writeError(w, http.StatusUnauthorized, "unauthorized", "admin session is required")
		return adminIdentity{}, false
	}
	if !isSafeMethod(r.Method) {
		provided := r.Header.Get("X-CSRF-Token")
		if provided == "" || subtle.ConstantTimeCompare([]byte(provided), []byte(identity.session.CSRFToken)) != 1 {
			writeError(w, http.StatusForbidden, "bad_csrf_token", "valid X-CSRF-Token header is required")
			return adminIdentity{}, false
		}
	}
	return identity, true
}

type adminSessionResponse struct {
	Authenticated bool `json:"authenticated"`
	User          struct {
		ID       string `json:"id"`
		Username string `json:"username"`
	} `json:"user,omitempty"`
	CSRFToken string    `json:"csrfToken,omitempty"`
	ExpiresAt time.Time `json:"expiresAt,omitempty"`
}

func sessionResponse(identity adminIdentity) adminSessionResponse {
	out := adminSessionResponse{
		Authenticated: true,
		CSRFToken:     identity.session.CSRFToken,
		ExpiresAt:     identity.session.ExpiresAt,
	}
	out.User.ID = identity.user.ID
	out.User.Username = identity.user.Username
	return out
}

func (s *Server) setAdminCookie(w http.ResponseWriter, token string, expiresAt time.Time) {
	http.SetCookie(w, &http.Cookie{
		Name:     adminSessionCookie,
		Value:    token,
		Path:     "/",
		Expires:  expiresAt,
		MaxAge:   int(time.Until(expiresAt).Seconds()),
		HttpOnly: true,
		Secure:   s.secureCookies,
		SameSite: http.SameSiteLaxMode,
	})
}

func (s *Server) clearAdminCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     adminSessionCookie,
		Value:    "",
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   s.secureCookies,
		SameSite: http.SameSiteLaxMode,
	})
}

type adminLoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

func (s *Server) handleAdminLogin(w http.ResponseWriter, r *http.Request) {
	var req adminLoginRequest
	if !decodeJSONBody(w, r, &req) {
		return
	}
	req.Username = strings.TrimSpace(req.Username)
	if req.Username == "" || req.Password == "" || len(req.Password) > 512 {
		writeError(w, http.StatusBadRequest, "bad_credentials_shape", "username and password are required")
		return
	}

	now := time.Now()
	ip := s.clientIP(r)
	limitKey := ip + "|" + strings.ToLower(req.Username)
	// 两层桶：IP 桶按来源封顶（换用户名也绕不过），IP+用户名桶挡住针对单个账号的密码喷洒。
	if !s.ipLoginLimiter.allow(ip, now) || !s.loginLimiter.allow(limitKey, now) {
		writeError(w, http.StatusTooManyRequests, "login_rate_limited", "too many login attempts, try again later")
		return
	}

	user, userErr := s.store.AdminUserByUsername(r.Context(), req.Username)
	// 用户不存在时也执行一次 Argon2 校验，避免通过响应时间明显区分“用户不存在”和“密码错误”。
	passwordHash := "$argon2id$v=19$m=65536,t=3,p=2$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
	if userErr == nil {
		passwordHash = user.PasswordHash
	}
	passwordOK := auth.VerifyPassword(passwordHash, req.Password)
	if userErr != nil || !passwordOK {
		writeError(w, http.StatusUnauthorized, "bad_credentials", "invalid username or password")
		return
	}
	s.loginLimiter.reset(limitKey)
	s.ipLoginLimiter.reset(ip)

	sessionToken, err := auth.RandomToken(32)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "failed to create session")
		return
	}
	csrfToken, err := auth.RandomToken(32)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "failed to create session")
		return
	}
	sessionID, err := auth.RandomToken(16)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "failed to create session")
		return
	}
	expiresAt := time.Now().UTC().Add(14 * 24 * time.Hour)
	session := store.AdminSession{
		ID:        "sess_" + sessionID,
		UserID:    user.ID,
		TokenHash: auth.TokenHash(sessionToken),
		CSRFToken: csrfToken,
		ExpiresAt: expiresAt,
	}
	if err := s.store.CreateAdminSession(r.Context(), session); err != nil {
		s.logger.Error("create admin session failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "failed to create session")
		return
	}

	identity := adminIdentity{session: session, user: user}
	s.setAdminCookie(w, sessionToken, expiresAt)
	writeJSON(w, http.StatusOK, sessionResponse(identity))
}

func (s *Server) handleAdminSession(w http.ResponseWriter, r *http.Request) {
	identity, err := s.authenticateAdmin(r)
	if err != nil {
		writeJSON(w, http.StatusOK, adminSessionResponse{Authenticated: false})
		return
	}
	writeJSON(w, http.StatusOK, sessionResponse(identity))
}

func (s *Server) handleAdminLogout(w http.ResponseWriter, r *http.Request) {
	identity, ok := s.requireAdmin(w, r)
	if !ok {
		return
	}
	if err := s.store.RevokeAdminSession(r.Context(), identity.session.TokenHash); err != nil {
		s.logger.Error("revoke admin session failed", "error", err)
	}
	s.clearAdminCookie(w)
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}
