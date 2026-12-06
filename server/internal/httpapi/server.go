package httpapi

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"strings"
	"time"

	"github.com/d2025440304-ops/personal-website/server/internal/media"
	"github.com/d2025440304-ops/personal-website/server/internal/store"
)

// Store 是 HTTP 层需要的存储接口，方便单测用内存假实现替换 PostgreSQL。
type Store interface {
	Ping(ctx context.Context) error
	PublishedContent(ctx context.Context, channel string) ([]store.ContentItem, error)
	AdminUserByUsername(ctx context.Context, username string) (store.AdminUser, error)
	AdminUserByID(ctx context.Context, id string) (store.AdminUser, error)
	CreateAdminSession(ctx context.Context, session store.AdminSession) error
	AdminSessionByTokenHash(ctx context.Context, tokenHash string) (store.AdminSession, error)
	RevokeAdminSession(ctx context.Context, tokenHash string) error
	ListAdminContent(ctx context.Context, channel, status string) ([]store.ContentItem, error)
	ContentByID(ctx context.Context, id string) (store.ContentItem, error)
	CreateContent(ctx context.Context, item store.ContentItem) (store.ContentItem, error)
	SaveContentDraft(ctx context.Context, id, slug string, sortOrder int, data json.RawMessage) (store.ContentItem, error)
	PublishContent(ctx context.Context, id string) (store.ContentItem, error)
	UnpublishContent(ctx context.Context, id string) (store.ContentItem, error)
	ContentRevisions(ctx context.Context, id string) ([]store.ContentRevision, error)
	RestoreRevisionAsDraft(ctx context.Context, id string, version int) (store.ContentItem, error)
	DeleteContent(ctx context.Context, id string) error
}

// Server 保存路由和中间件依赖。
type Server struct {
	store          Store
	logger         *slog.Logger
	mux            *http.ServeMux
	allowedOrigins map[string]struct{}
	secureCookies  bool
	trustProxy     bool
	loginLimiter   *loginLimiter
	ipLoginLimiter *loginLimiter
	mediaService   *media.Service
	localMediaRoot string
}

type ServerOption func(*Server)

// WithMedia 启用媒体上传 API；localMediaRoot 非空时同时公开本地开发图片。
func WithMedia(mediaService *media.Service, localMediaRoot string) ServerOption {
	return func(s *Server) {
		s.mediaService = mediaService
		s.localMediaRoot = localMediaRoot
	}
}

// WithTrustedProxyHeaders 声明服务只部署在会追加 X-Forwarded-For 的可信反向代理之后。
// 未开启时一律使用 TCP 对端地址，避免客户端伪造头部绕过登录限流。
func WithTrustedProxyHeaders(enabled bool) ServerOption {
	return func(s *Server) {
		s.trustProxy = enabled
	}
}

func NewServer(store Store, logger *slog.Logger, allowedOrigins []string, secureCookies bool, options ...ServerOption) *Server {
	s := &Server{
		store:          store,
		logger:         logger,
		mux:            http.NewServeMux(),
		allowedOrigins: make(map[string]struct{}, len(allowedOrigins)),
		secureCookies:  secureCookies,
		loginLimiter:   newLoginLimiter(5, 5*time.Minute),
		// 每个 IP 单独的桶：用户名可以随便换，换一次就多一次 Argon2id 计算（64 MiB / 次）。
		// 只按 IP+用户名限流等于把内存压测接口暴露给任何人不带凭证地刷。
		ipLoginLimiter: newLoginLimiter(20, 5*time.Minute),
	}
	for _, origin := range allowedOrigins {
		s.allowedOrigins[origin] = struct{}{}
	}
	for _, option := range options {
		option(s)
	}
	s.routes()
	return s
}

func (s *Server) routes() {
	s.mux.HandleFunc("GET /healthz", s.handleHealthz)
	s.mux.HandleFunc("GET /readyz", s.handleReadyz)
	s.mux.HandleFunc("GET /api/v1/public/content", s.handlePublicContent)
	s.mux.HandleFunc("POST /api/v1/admin/login", s.handleAdminLogin)
	s.mux.HandleFunc("POST /api/v1/admin/logout", s.handleAdminLogout)
	s.mux.HandleFunc("GET /api/v1/admin/session", s.handleAdminSession)
	s.mux.HandleFunc("GET /api/v1/admin/content", s.handleAdminListContent)
	s.mux.HandleFunc("POST /api/v1/admin/content", s.handleAdminCreateContent)
	s.mux.HandleFunc("GET /api/v1/admin/content/{id}", s.handleAdminGetContent)
	s.mux.HandleFunc("PATCH /api/v1/admin/content/{id}", s.handleAdminSaveDraft)
	s.mux.HandleFunc("POST /api/v1/admin/content/{id}/publish", s.handleAdminPublishContent)
	s.mux.HandleFunc("POST /api/v1/admin/content/{id}/unpublish", s.handleAdminUnpublishContent)
	s.mux.HandleFunc("DELETE /api/v1/admin/content/{id}", s.handleAdminDeleteContent)
	s.mux.HandleFunc("GET /api/v1/admin/content/{id}/revisions", s.handleAdminContentRevisions)
	s.mux.HandleFunc("POST /api/v1/admin/content/{id}/restore/{version}", s.handleAdminRestoreRevision)
	if s.mediaService != nil {
		s.mux.HandleFunc("GET /api/v1/admin/media", s.handleAdminListMedia)
		s.mux.HandleFunc("POST /api/v1/admin/media", s.handleAdminUploadMedia)
		s.mux.HandleFunc("DELETE /api/v1/admin/media/{id}", s.handleAdminDeleteMedia)
	}
	if s.localMediaRoot != "" {
		s.mux.HandleFunc("GET /media/", s.handleLocalMedia)
	}
}

// Handler 返回包完横切关注点的根 handler。
func (s *Server) Handler() http.Handler {
	return s.withLogging(s.withSecurityHeaders(s.withCORS(s.mux)))
}

// withSecurityHeaders 放置 API 的基础浏览器安全头。
// 管理响应统一 no-store；媒体文件的长缓存仍由 /media/ handler 自己覆盖。
func (s *Server) withSecurityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()")
		// Secure Cookie 只在 HTTPS 部署下为真，HSTS 用同一个开关：本地 http 开发不能把 localhost 锁进 HSTS。
		if s.secureCookies {
			w.Header().Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		}
		if strings.HasPrefix(r.URL.Path, "/api/") {
			w.Header().Set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'; base-uri 'none'")
			w.Header().Set("Cache-Control", "no-store")
		}
		next.ServeHTTP(w, r)
	})
}

func (s *Server) handleHealthz(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) handleReadyz(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	if err := s.store.Ping(ctx); err != nil {
		writeError(w, http.StatusServiceUnavailable, "not_ready", "database is not reachable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

type lifeContent struct {
	Hero    json.RawMessage   `json:"hero"`
	Moments []json.RawMessage `json:"moments"`
	Rhythm  []json.RawMessage `json:"rhythm"`
}

type studyContent struct {
	Hero   json.RawMessage   `json:"hero"`
	Tracks []json.RawMessage `json:"tracks"`
	Notes  []json.RawMessage `json:"notes"`
}

type thoughtsContent struct {
	Hero      json.RawMessage   `json:"hero"`
	Essays    []json.RawMessage `json:"essays"`
	Fragments []json.RawMessage `json:"fragments"`
}

type techContent struct {
	Hero     json.RawMessage   `json:"hero,omitempty"`
	About    json.RawMessage   `json:"about,omitempty"`
	Settings json.RawMessage   `json:"settings,omitempty"`
	Projects []json.RawMessage `json:"projects"`
}

type publicContentResponse struct {
	GeneratedAt time.Time `json:"generatedAt"`
	Channels    struct {
		Life     lifeContent     `json:"life"`
		Study    studyContent    `json:"study"`
		Thoughts thoughtsContent `json:"thoughts"`
		Tech     techContent     `json:"tech"`
	} `json:"channels"`
}

func newPublicContentResponse() publicContentResponse {
	var out publicContentResponse
	out.GeneratedAt = time.Now().UTC()
	out.Channels.Life.Moments = make([]json.RawMessage, 0)
	out.Channels.Life.Rhythm = make([]json.RawMessage, 0)
	out.Channels.Study.Tracks = make([]json.RawMessage, 0)
	out.Channels.Study.Notes = make([]json.RawMessage, 0)
	out.Channels.Thoughts.Essays = make([]json.RawMessage, 0)
	out.Channels.Thoughts.Fragments = make([]json.RawMessage, 0)
	out.Channels.Tech.Projects = make([]json.RawMessage, 0)
	return out
}

func (s *Server) handlePublicContent(w http.ResponseWriter, r *http.Request) {
	channel := r.URL.Query().Get("channel")
	if channel != "" && channel != "life" && channel != "study" && channel != "thoughts" && channel != "tech" {
		writeError(w, http.StatusBadRequest, "bad_channel", "channel must be one of life, study, thoughts, tech")
		return
	}

	items, err := s.store.PublishedContent(r.Context(), channel)
	if err != nil {
		s.logger.Error("query public content failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "failed to load content")
		return
	}

	out := newPublicContentResponse()
	for _, item := range items {
		switch item.Channel + "/" + item.Type {
		case "life/hero":
			out.Channels.Life.Hero = item.Data
		case "life/life_moment":
			out.Channels.Life.Moments = append(out.Channels.Life.Moments, item.Data)
		case "life/life_rhythm":
			out.Channels.Life.Rhythm = append(out.Channels.Life.Rhythm, item.Data)
		case "study/hero":
			out.Channels.Study.Hero = item.Data
		case "study/study_track":
			out.Channels.Study.Tracks = append(out.Channels.Study.Tracks, item.Data)
		case "study/study_note":
			out.Channels.Study.Notes = append(out.Channels.Study.Notes, item.Data)
		case "thoughts/hero":
			out.Channels.Thoughts.Hero = item.Data
		case "thoughts/thought_essay":
			out.Channels.Thoughts.Essays = append(out.Channels.Thoughts.Essays, item.Data)
		case "thoughts/thought_fragment":
			out.Channels.Thoughts.Fragments = append(out.Channels.Thoughts.Fragments, item.Data)
		case "tech/hero":
			out.Channels.Tech.Hero = item.Data
		case "tech/tech_about":
			out.Channels.Tech.About = item.Data
		case "tech/site_settings":
			out.Channels.Tech.Settings = item.Data
		case "tech/tech_project":
			out.Channels.Tech.Projects = append(out.Channels.Tech.Projects, item.Data)
		}
	}

	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, http.StatusOK, out)
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}

func writeError(w http.ResponseWriter, status int, code, message string) {
	writeJSON(w, status, map[string]any{
		"error": map[string]string{
			"code":    code,
			"message": message,
		},
	})
}

// withCORS 只放行配置里的站点来源；管理接口依赖 Cookie，因此凭证模式也必须随 origin 白名单一起收紧。
func (s *Server) withCORS(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" {
			// 无论是否允许，这个响应都随 Origin 变化；缓存层必须按 Origin 分开。
			w.Header().Add("Vary", "Origin")
			if _, ok := s.allowedOrigins[origin]; ok {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				w.Header().Set("Access-Control-Allow-Credentials", "true")
			}
		}

		_, originAllowed := s.allowedOrigins[origin]
		if r.Method == http.MethodOptions {
			if !originAllowed {
				writeError(w, http.StatusForbidden, "origin_not_allowed", "origin is not allowed")
				return
			}
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, X-CSRF-Token")
			if strings.EqualFold(r.Header.Get("Access-Control-Request-Private-Network"), "true") {
				w.Header().Set("Access-Control-Allow-Private-Network", "true")
			}
			w.WriteHeader(http.StatusNoContent)
			return
		}

		// CORS 响应头只能阻止浏览器读取响应，不能阻止 simple/no-cors 请求到达服务端。
		// 对会产生副作用的方法，白名单 Origin 和 Fetch Metadata 必须在服务端再挡一层。
		if !isSafeMethod(r.Method) {
			fetchSite := r.Header.Get("Sec-Fetch-Site")
			if (origin != "" && !originAllowed) || fetchSite == "cross-site" {
				writeError(w, http.StatusForbidden, "origin_not_allowed", "origin is not allowed")
				return
			}
		}
		next.ServeHTTP(w, r)
	})
}

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (w *statusWriter) WriteHeader(status int) {
	w.status = status
	w.ResponseWriter.WriteHeader(status)
}

// withLogging 记录请求结果；不记录 query，避免未来把敏感参数写进日志。
func (s *Server) withLogging(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		sw := &statusWriter{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(sw, r)
		s.logger.Info("http request",
			"method", r.Method,
			"path", r.URL.Path,
			"status", sw.status,
			"duration_ms", time.Since(start).Milliseconds(),
		)
	})
}
