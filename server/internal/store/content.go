package store

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

var ErrNotFound = errors.New("record not found")

// ContentItem 是一条可发布内容。
// Data 是公开快照；DraftData 是后台编辑中的草稿，只有 publish 才会复制进 Data。
type ContentItem struct {
	ID             string          `json:"id"`
	Channel        string          `json:"channel"`
	Type           string          `json:"type"`
	Slug           string          `json:"slug"`
	Status         string          `json:"status"`
	SortOrder      int             `json:"sortOrder"`
	Data           json.RawMessage `json:"data"`
	DraftData      json.RawMessage `json:"draftData,omitempty"`
	DraftSlug      *string         `json:"draftSlug,omitempty"`
	DraftSortOrder *int            `json:"draftSortOrder,omitempty"`
	Version        int             `json:"version"`
	CreatedAt      time.Time       `json:"createdAt"`
	UpdatedAt      time.Time       `json:"updatedAt"`
	PublishedAt    *time.Time      `json:"publishedAt,omitempty"`
	DraftUpdatedAt *time.Time      `json:"draftUpdatedAt,omitempty"`
}

type ContentRevision struct {
	ContentItemID string          `json:"contentItemId"`
	Version       int             `json:"version"`
	Slug          *string         `json:"slug,omitempty"`
	SortOrder     *int            `json:"sortOrder,omitempty"`
	Data          json.RawMessage `json:"data"`
	CreatedAt     time.Time       `json:"createdAt"`
}

// ContentStore 封装内容查询，http 层只依赖方法而不是 pgxpool 的具体类型。
type ContentStore struct {
	pool *pgxpool.Pool
}

func NewContentStore(pool *pgxpool.Pool) *ContentStore {
	return &ContentStore{pool: pool}
}

func (s *ContentStore) Ping(ctx context.Context) error {
	return s.pool.Ping(ctx)
}

const contentColumns = `id, channel, type, slug, status, sort_order, data::text, draft_data::text, draft_slug, draft_sort_order, version, created_at, updated_at, published_at, draft_updated_at`

type scanner interface {
	Scan(dest ...any) error
}

func scanContentItem(row scanner) (ContentItem, error) {
	var item ContentItem
	var data string
	var draftData *string
	err := row.Scan(
		&item.ID,
		&item.Channel,
		&item.Type,
		&item.Slug,
		&item.Status,
		&item.SortOrder,
		&data,
		&draftData,
		&item.DraftSlug,
		&item.DraftSortOrder,
		&item.Version,
		&item.CreatedAt,
		&item.UpdatedAt,
		&item.PublishedAt,
		&item.DraftUpdatedAt,
	)
	if err != nil {
		return item, err
	}
	item.Data = json.RawMessage(data)
	if draftData != nil {
		item.DraftData = json.RawMessage(*draftData)
	}
	return item, nil
}

func scanContentRows(rows pgx.Rows) ([]ContentItem, error) {
	items := make([]ContentItem, 0)
	for rows.Next() {
		item, err := scanContentItem(rows)
		if err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	return items, rows.Err()
}

// PublishedContent 只读公开快照；空 channel 表示读取全部频道。
func (s *ContentStore) PublishedContent(ctx context.Context, channel string) ([]ContentItem, error) {
	query := `SELECT ` + contentColumns + ` FROM content_items WHERE status = 'published'`
	args := []any{}
	if channel != "" {
		query += " AND channel = $1"
		args = append(args, channel)
	}
	query += " ORDER BY channel, type, sort_order, slug"

	rows, err := s.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("query published content: %w", err)
	}
	defer rows.Close()
	items, err := scanContentRows(rows)
	if err != nil {
		return nil, fmt.Errorf("scan published content: %w", err)
	}
	return items, nil
}

// ListAdminContent 读取后台内容；与公开接口不同，它会带 draft_data 和所有状态。
func (s *ContentStore) ListAdminContent(ctx context.Context, channel, status string) ([]ContentItem, error) {
	query := `SELECT ` + contentColumns + ` FROM content_items WHERE TRUE`
	args := []any{}
	if channel != "" {
		args = append(args, channel)
		query += fmt.Sprintf(" AND channel = $%d", len(args))
	}
	if status != "" {
		args = append(args, status)
		query += fmt.Sprintf(" AND status = $%d", len(args))
	}
	query += " ORDER BY channel, type, sort_order, slug"
	rows, err := s.pool.Query(ctx, query, args...)
	if err != nil {
		return nil, fmt.Errorf("query admin content: %w", err)
	}
	defer rows.Close()
	items, err := scanContentRows(rows)
	if err != nil {
		return nil, fmt.Errorf("scan admin content: %w", err)
	}
	return items, nil
}

func (s *ContentStore) ContentByID(ctx context.Context, id string) (ContentItem, error) {
	item, err := scanContentItem(s.pool.QueryRow(ctx, `SELECT `+contentColumns+` FROM content_items WHERE id = $1`, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return item, ErrNotFound
	}
	if err != nil {
		return item, fmt.Errorf("query content %s: %w", id, err)
	}
	return item, nil
}

func (s *ContentStore) CreateContent(ctx context.Context, item ContentItem) (ContentItem, error) {
	created, err := scanContentItem(s.pool.QueryRow(ctx, `
		INSERT INTO content_items (id, channel, type, slug, status, sort_order, data, version)
		VALUES ($1, $2, $3, $4, 'draft', $5, $6::jsonb, 1)
		RETURNING `+contentColumns,
		item.ID, item.Channel, item.Type, item.Slug, item.SortOrder, string(item.Data),
	))
	if err != nil {
		return created, fmt.Errorf("create content: %w", err)
	}
	return created, nil
}

// SaveContentDraft 更新元数据并把当前 JSON 放入草稿区；公开快照不受影响。
func (s *ContentStore) SaveContentDraft(ctx context.Context, id, slug string, sortOrder int, data json.RawMessage) (ContentItem, error) {
	item, err := scanContentItem(s.pool.QueryRow(ctx, `
		UPDATE content_items
		SET draft_slug = $2,
		    draft_sort_order = $3,
		    draft_data = $4::jsonb,
		    draft_updated_at = now(),
		    updated_at = now()
		WHERE id = $1
		RETURNING `+contentColumns,
		id, slug, sortOrder, string(data),
	))
	if errors.Is(err, pgx.ErrNoRows) {
		return item, ErrNotFound
	}
	if err != nil {
		return item, fmt.Errorf("save content draft %s: %w", id, err)
	}
	return item, nil
}

// PublishContent 把草稿复制成公开快照，并同事务写入一条正式 revision。
func (s *ContentStore) PublishContent(ctx context.Context, id string) (ContentItem, error) {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return ContentItem{}, fmt.Errorf("begin publish content: %w", err)
	}
	defer func() { _ = tx.Rollback(ctx) }()

	current, err := scanContentItem(tx.QueryRow(ctx, `SELECT `+contentColumns+` FROM content_items WHERE id = $1 FOR UPDATE`, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return ContentItem{}, ErrNotFound
	}
	if err != nil {
		return ContentItem{}, fmt.Errorf("lock content %s: %w", id, err)
	}
	payload := current.Data
	if len(current.DraftData) > 0 {
		payload = current.DraftData
	}
	effectiveSlug := current.Slug
	if current.DraftSlug != nil {
		effectiveSlug = *current.DraftSlug
	}
	effectiveSortOrder := current.SortOrder
	if current.DraftSortOrder != nil {
		effectiveSortOrder = *current.DraftSortOrder
	}

	updated, err := scanContentItem(tx.QueryRow(ctx, `
		UPDATE content_items
		SET slug = $3,
		    sort_order = $4,
		    data = $2::jsonb,
		    draft_data = NULL,
		    draft_slug = NULL,
		    draft_sort_order = NULL,
		    draft_updated_at = NULL,
		    status = 'published',
		    version = CASE WHEN published_at IS NULL THEN 1 ELSE version + 1 END,
		    published_at = now(),
		    updated_at = now()
		WHERE id = $1
		RETURNING `+contentColumns,
		id, string(payload), effectiveSlug, effectiveSortOrder,
	))
	if err != nil {
		return ContentItem{}, fmt.Errorf("publish content %s: %w", id, err)
	}
	if _, err := tx.Exec(ctx, `
		INSERT INTO content_revisions (content_item_id, version, slug, sort_order, data)
		VALUES ($1, $2, $3, $4, $5::jsonb)
	`, id, updated.Version, effectiveSlug, effectiveSortOrder, string(payload)); err != nil {
		return ContentItem{}, fmt.Errorf("write content revision %s: %w", id, err)
	}
	if err := tx.Commit(ctx); err != nil {
		return ContentItem{}, fmt.Errorf("commit publish content %s: %w", id, err)
	}
	return updated, nil
}

func (s *ContentStore) UnpublishContent(ctx context.Context, id string) (ContentItem, error) {
	item, err := scanContentItem(s.pool.QueryRow(ctx, `
		UPDATE content_items
		SET status = 'archived', updated_at = now()
		WHERE id = $1
		RETURNING `+contentColumns,
		id,
	))
	if errors.Is(err, pgx.ErrNoRows) {
		return item, ErrNotFound
	}
	if err != nil {
		return item, fmt.Errorf("unpublish content %s: %w", id, err)
	}
	return item, nil
}

func (s *ContentStore) ContentRevisions(ctx context.Context, id string) ([]ContentRevision, error) {
	rows, err := s.pool.Query(ctx, `
		SELECT content_item_id, version, slug, sort_order, data::text, created_at
		FROM content_revisions
		WHERE content_item_id = $1
		ORDER BY version DESC
	`, id)
	if err != nil {
		return nil, fmt.Errorf("query content revisions %s: %w", id, err)
	}
	defer rows.Close()
	revisions := make([]ContentRevision, 0)
	for rows.Next() {
		var revision ContentRevision
		var data string
		if err := rows.Scan(&revision.ContentItemID, &revision.Version, &revision.Slug, &revision.SortOrder, &data, &revision.CreatedAt); err != nil {
			return nil, fmt.Errorf("scan content revision %s: %w", id, err)
		}
		revision.Data = json.RawMessage(data)
		revisions = append(revisions, revision)
	}
	return revisions, rows.Err()
}

// RestoreRevisionAsDraft 只把历史版本放回草稿区，不直接改公开内容；是否上线仍由 publish 决定。
func (s *ContentStore) RestoreRevisionAsDraft(ctx context.Context, id string, version int) (ContentItem, error) {
	var data string
	var slug *string
	var sortOrder *int
	err := s.pool.QueryRow(ctx, `
		SELECT data::text, slug, sort_order FROM content_revisions WHERE content_item_id = $1 AND version = $2
	`, id, version).Scan(&data, &slug, &sortOrder)
	if errors.Is(err, pgx.ErrNoRows) {
		return ContentItem{}, ErrNotFound
	}
	if err != nil {
		return ContentItem{}, fmt.Errorf("query revision %s/%d: %w", id, version, err)
	}
	item, err := scanContentItem(s.pool.QueryRow(ctx, `
		UPDATE content_items
		SET draft_data = $2::jsonb,
		    draft_slug = $3,
		    draft_sort_order = $4,
		    draft_updated_at = now(),
		    updated_at = now()
		WHERE id = $1
		RETURNING `+contentColumns,
		id, data, slug, sortOrder,
	))
	if errors.Is(err, pgx.ErrNoRows) {
		return item, ErrNotFound
	}
	if err != nil {
		return item, fmt.Errorf("restore revision as draft %s/%d: %w", id, version, err)
	}
	return item, nil
}

func (s *ContentStore) DeleteContent(ctx context.Context, id string) error {
	tag, err := s.pool.Exec(ctx, `DELETE FROM content_items WHERE id = $1`, id)
	if err != nil {
		return fmt.Errorf("delete content %s: %w", id, err)
	}
	if tag.RowsAffected() == 0 {
		return ErrNotFound
	}
	return nil
}
