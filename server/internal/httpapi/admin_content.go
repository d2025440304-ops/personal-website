package httpapi

import (
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"regexp"
	"strconv"
	"strings"

	"github.com/d2025440304-ops/personal-website/server/internal/contentvalidate"
	"github.com/d2025440304-ops/personal-website/server/internal/store"
	"github.com/jackc/pgx/v5/pgconn"
)

var slugPattern = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,79}$`)

var contentTypes = map[string]bool{
	"life/hero":                 true,
	"life/life_moment":          true,
	"life/life_rhythm":          true,
	"study/hero":                true,
	"study/study_track":         true,
	"study/study_note":          true,
	"thoughts/hero":             true,
	"thoughts/thought_essay":    true,
	"thoughts/thought_fragment": true,
	"tech/hero":                 true,
	"tech/tech_project":         true,
	"tech/tech_about":           true,
	"tech/site_settings":        true,
}

func validChannel(channel string) bool {
	return channel == "life" || channel == "study" || channel == "thoughts" || channel == "tech"
}

func validStatus(status string) bool {
	return status == "draft" || status == "published" || status == "archived"
}

func validMetadata(channel, typ, slug string, sortOrder int) error {
	if !validChannel(channel) {
		return fmt.Errorf("channel must be one of life, study, thoughts, tech")
	}
	if !contentTypes[channel+"/"+typ] {
		return fmt.Errorf("unsupported content type %s/%s", channel, typ)
	}
	if !slugPattern.MatchString(slug) {
		return fmt.Errorf("slug must use lowercase letters, numbers and hyphens")
	}
	if sortOrder < -9999 || sortOrder > 9999 {
		return fmt.Errorf("sortOrder must be between -9999 and 9999")
	}
	return nil
}

// validateIdentityMatchesSlug 防止后台创建一个 slug，却在内容内部写另一个 id/key。
// 前端用这些 id 做锚点和 React key，错位后会出现重复 key、锚点失效和排查困难。
func validateIdentityMatchesSlug(typ, slug string, data json.RawMessage) error {
	var obj map[string]any
	if err := json.Unmarshal(data, &obj); err != nil {
		return fmt.Errorf("content data must be a json object")
	}
	if typ == "tech_about" && slug != "about" {
		return fmt.Errorf("tech_about slug must be about")
	}
	if typ == "site_settings" && slug != "settings" {
		return fmt.Errorf("site_settings slug must be settings")
	}
	key := ""
	if typ == "tech_project" {
		key = "key"
	} else if typ != "hero" && typ != "life_rhythm" && typ != "tech_about" && typ != "site_settings" {
		key = "id"
	}
	if key == "" {
		return nil
	}
	value, _ := obj[key].(string)
	if value != slug {
		return fmt.Errorf("%s must match slug %q", key, slug)
	}
	return nil
}

func isUniqueViolation(err error) bool {
	var pgErr *pgconn.PgError
	return errors.As(err, &pgErr) && pgErr.Code == "23505"
}

func writeNotFoundOrInternal(w http.ResponseWriter, err error, noun string) bool {
	if errors.Is(err, store.ErrNotFound) {
		writeError(w, http.StatusNotFound, "not_found", noun+" was not found")
		return true
	}
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "failed to access "+noun)
		return true
	}
	return false
}

func (s *Server) handleAdminListContent(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireAdmin(w, r); !ok {
		return
	}
	channel := r.URL.Query().Get("channel")
	status := r.URL.Query().Get("status")
	if channel != "" && !validChannel(channel) {
		writeError(w, http.StatusBadRequest, "bad_channel", "channel must be one of life, study, thoughts, tech")
		return
	}
	if status != "" && !validStatus(status) {
		writeError(w, http.StatusBadRequest, "bad_status", "status must be one of draft, published, archived")
		return
	}
	items, err := s.store.ListAdminContent(r.Context(), channel, status)
	if err != nil {
		s.logger.Error("list admin content failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "failed to list content")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (s *Server) handleAdminGetContent(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireAdmin(w, r); !ok {
		return
	}
	item, err := s.store.ContentByID(r.Context(), r.PathValue("id"))
	if writeNotFoundOrInternal(w, err, "content") {
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"item": item})
}

type createContentRequest struct {
	Channel   string          `json:"channel"`
	Type      string          `json:"type"`
	Slug      string          `json:"slug"`
	SortOrder *int            `json:"sortOrder"`
	Data      json.RawMessage `json:"data"`
}

func (s *Server) handleAdminCreateContent(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireAdmin(w, r); !ok {
		return
	}
	var req createContentRequest
	if !decodeJSONBody(w, r, &req) {
		return
	}
	sortOrder := 100
	if req.SortOrder != nil {
		sortOrder = *req.SortOrder
	}
	req.Slug = strings.TrimSpace(req.Slug)
	if err := validMetadata(req.Channel, req.Type, req.Slug, sortOrder); err != nil {
		writeError(w, http.StatusBadRequest, "bad_content_metadata", err.Error())
		return
	}
	if len(req.Data) == 0 {
		writeError(w, http.StatusBadRequest, "missing_data", "content data is required")
		return
	}
	if err := contentvalidate.Validate(req.Channel, req.Type, req.Data); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_content_data", err.Error())
		return
	}
	if err := validateIdentityMatchesSlug(req.Type, req.Slug, req.Data); err != nil {
		writeError(w, http.StatusBadRequest, "content_identity_mismatch", err.Error())
		return
	}

	item := store.ContentItem{
		ID:        req.Channel + "-" + req.Type + "-" + req.Slug,
		Channel:   req.Channel,
		Type:      req.Type,
		Slug:      req.Slug,
		SortOrder: sortOrder,
		Data:      req.Data,
	}
	created, err := s.store.CreateContent(r.Context(), item)
	if isUniqueViolation(err) {
		writeError(w, http.StatusConflict, "content_exists", "content with this channel/type/slug already exists")
		return
	}
	if err != nil {
		s.logger.Error("create content failed", "error", err)
		writeError(w, http.StatusInternalServerError, "internal_error", "failed to create content")
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"item": created})
}

type saveDraftRequest struct {
	Slug      *string         `json:"slug"`
	SortOrder *int            `json:"sortOrder"`
	Data      json.RawMessage `json:"data"`
}

func (s *Server) handleAdminSaveDraft(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	existing, err := s.store.ContentByID(r.Context(), id)
	if writeNotFoundOrInternal(w, err, "content") {
		return
	}
	var req saveDraftRequest
	if !decodeJSONBody(w, r, &req) {
		return
	}
	if req.Slug == nil && req.SortOrder == nil && len(req.Data) == 0 {
		writeError(w, http.StatusBadRequest, "empty_patch", "at least one editable field is required")
		return
	}

	slug := existing.Slug
	if req.Slug != nil {
		slug = strings.TrimSpace(*req.Slug)
	}
	sortOrder := existing.SortOrder
	if req.SortOrder != nil {
		sortOrder = *req.SortOrder
	}
	data := existing.Data
	if len(existing.DraftData) > 0 {
		data = existing.DraftData
	}
	if len(req.Data) > 0 {
		data = req.Data
	}
	if err := validMetadata(existing.Channel, existing.Type, slug, sortOrder); err != nil {
		writeError(w, http.StatusBadRequest, "bad_content_metadata", err.Error())
		return
	}
	if err := contentvalidate.Validate(existing.Channel, existing.Type, data); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_content_data", err.Error())
		return
	}
	if err := validateIdentityMatchesSlug(existing.Type, slug, data); err != nil {
		writeError(w, http.StatusBadRequest, "content_identity_mismatch", err.Error())
		return
	}

	updated, err := s.store.SaveContentDraft(r.Context(), id, slug, sortOrder, data)
	if isUniqueViolation(err) {
		writeError(w, http.StatusConflict, "content_exists", "content with this channel/type/slug already exists")
		return
	}
	if writeNotFoundOrInternal(w, err, "content") {
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"item": updated})
}

func (s *Server) handleAdminPublishContent(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	current, err := s.store.ContentByID(r.Context(), id)
	if writeNotFoundOrInternal(w, err, "content") {
		return
	}
	payload := current.Data
	if len(current.DraftData) > 0 {
		payload = current.DraftData
	}
	// 发布前再校验一次：即使草稿是旧版本接口或直接改库写入的，也不能绕过当前 schema。
	if err := contentvalidate.Validate(current.Channel, current.Type, payload); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_content_data", err.Error())
		return
	}
	effectiveSlug := current.Slug
	if current.DraftSlug != nil {
		effectiveSlug = *current.DraftSlug
	}
	effectiveSortOrder := current.SortOrder
	if current.DraftSortOrder != nil {
		effectiveSortOrder = *current.DraftSortOrder
	}
	if err := validMetadata(current.Channel, current.Type, effectiveSlug, effectiveSortOrder); err != nil {
		writeError(w, http.StatusBadRequest, "bad_content_metadata", err.Error())
		return
	}
	if err := validateIdentityMatchesSlug(current.Type, effectiveSlug, payload); err != nil {
		writeError(w, http.StatusBadRequest, "content_identity_mismatch", err.Error())
		return
	}
	published, err := s.store.PublishContent(r.Context(), id)
	if isUniqueViolation(err) {
		writeError(w, http.StatusConflict, "content_exists", "draft slug conflicts with existing content")
		return
	}
	if writeNotFoundOrInternal(w, err, "content") {
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"item": published})
}

func (s *Server) handleAdminUnpublishContent(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireAdmin(w, r); !ok {
		return
	}
	item, err := s.store.UnpublishContent(r.Context(), r.PathValue("id"))
	if writeNotFoundOrInternal(w, err, "content") {
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"item": item})
}

func (s *Server) handleAdminDeleteContent(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	item, err := s.store.ContentByID(r.Context(), id)
	if writeNotFoundOrInternal(w, err, "content") {
		return
	}
	// 已发布内容不能直接删除；先下架能避免一个误操作同时造成公开展示缺失。
	if item.Status == "published" {
		writeError(w, http.StatusConflict, "content_is_published", "unpublish content before deleting it")
		return
	}
	if writeNotFoundOrInternal(w, s.store.DeleteContent(r.Context(), id), "content") {
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"ok": true})
}

func (s *Server) handleAdminContentRevisions(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireAdmin(w, r); !ok {
		return
	}
	id := r.PathValue("id")
	if _, err := s.store.ContentByID(r.Context(), id); writeNotFoundOrInternal(w, err, "content") {
		return
	}
	revisions, err := s.store.ContentRevisions(r.Context(), id)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "internal_error", "failed to list revisions")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": revisions})
}

func (s *Server) handleAdminRestoreRevision(w http.ResponseWriter, r *http.Request) {
	if _, ok := s.requireAdmin(w, r); !ok {
		return
	}
	version, err := strconv.Atoi(r.PathValue("version"))
	if err != nil || version <= 0 {
		writeError(w, http.StatusBadRequest, "bad_version", "version must be a positive integer")
		return
	}
	item, err := s.store.RestoreRevisionAsDraft(r.Context(), r.PathValue("id"), version)
	if writeNotFoundOrInternal(w, err, "revision") {
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"item": item})
}
