package httpapi

import (
	"errors"
	"net/http"
	"time"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"

	"github.com/d2025440304-ops/personal-website/server/internal/media"
	"github.com/d2025440304-ops/personal-website/server/internal/store"
)

func (s *Server) handleAdminListMedia(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireAdmin(w, r); !ok {
		return
	}
	limit := 100
	if raw := r.URL.Query().Get("limit"); raw != "" {
		parsed, err := strconv.Atoi(raw)
		if err != nil || parsed <= 0 || parsed > 200 {
			writeError(w, http.StatusBadRequest, "bad_limit", "limit must be an integer between 1 and 200")
			return
		}
		limit = parsed
	}
	assets, err := s.mediaService.List(r.Context(), limit)
	if err != nil {
		s.logger.Error("list media assets failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "failed to list media assets")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": assets})
}

func (s *Server) handleAdminUploadMedia(w http.ResponseWriter, r *http.Request) {
	identity, ok := s.requireAdmin(w, r)
	if !ok {
		return
	}
	// 全局 10s 读写超时只适合 JSON；图片上传要容纳慢速上行、解码重编码和对象存储写入，单独放宽。
	// 测试用 ResponseRecorder 不支持 deadline，忽略 ErrNotSupported 即可。
	controller := http.NewResponseController(w)
	deadline := time.Now().Add(mediaUploadTimeout)
	_ = controller.SetReadDeadline(deadline)
	_ = controller.SetWriteDeadline(deadline)
	// multipart 会有边界和表单开销，因此 HTTP 层略宽，真正的图片上限由 ProcessImage 的 10 MiB 控制。
	r.Body = http.MaxBytesReader(w, r.Body, 12<<20)
	if err := r.ParseMultipartForm(12 << 20); err != nil {
		var maxBytesErr *http.MaxBytesError
		if errors.As(err, &maxBytesErr) {
			writeError(w, http.StatusRequestEntityTooLarge, "media_too_large", "image upload exceeds the size limit")
			return
		}
		writeError(w, http.StatusBadRequest, "bad_multipart", "request must be multipart/form-data")
		return
	}
	file, _, err := r.FormFile("file")
	if err != nil {
		writeError(w, http.StatusBadRequest, "missing_file", "multipart field file is required")
		return
	}
	defer file.Close()

	asset, err := s.mediaService.Upload(r.Context(), identity.user.ID, file)
	if errors.Is(err, media.ErrInvalidImage) {
		writeError(w, http.StatusBadRequest, "invalid_image", err.Error())
		return
	}
	if err != nil {
		s.logger.Error("upload media asset failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "failed to upload media asset")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"item": asset})
}

func (s *Server) handleAdminDeleteMedia(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireAdmin(w, r); !ok {
		return
	}
	err := s.mediaService.Delete(r.Context(), r.PathValue("id"))
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", "media asset was not found")
		return
	}
	if errors.Is(err, media.ErrMediaInUse) {
		writeError(w, http.StatusConflict, "media_in_use", err.Error())
		return
	}
	if err != nil {
		s.logger.Error("delete media asset failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "failed to delete media asset")
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

// handleLocalMedia 只服务对象 key 白名单内的本地开发文件，避免把 /media/ 变成任意文件读取接口。
func (s *Server) handleLocalMedia(w http.ResponseWriter, r *http.Request) {
	key := strings.TrimPrefix(r.URL.Path, "/media/")
	if !validLocalMediaKey(key) {
		writeError(w, http.StatusNotFound, "not_found", "media object was not found")
		return
	}
	w.Header().Set("Content-Type", "image/webp")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	http.ServeFile(w, r, filepath.Join(s.localMediaRoot, filepath.FromSlash(key)))
}

const mediaUploadTimeout = 90 * time.Second

var localMediaKeyPattern = regexp.MustCompile(`^images/[a-f0-9]{64}\.webp$`)

func validLocalMediaKey(key string) bool {
	return localMediaKeyPattern.MatchString(key)
}
