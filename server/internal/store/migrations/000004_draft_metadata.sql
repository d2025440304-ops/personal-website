ALTER TABLE content_items
    ADD COLUMN IF NOT EXISTS draft_slug text,
    ADD COLUMN IF NOT EXISTS draft_sort_order integer;

ALTER TABLE content_revisions
    ADD COLUMN IF NOT EXISTS slug text,
    ADD COLUMN IF NOT EXISTS sort_order integer;

-- 历史 revision 是在引入元数据版本化之前写入的；用当前公开元数据回填，保证恢复时有完整快照。
UPDATE content_revisions revision
SET slug = item.slug,
    sort_order = item.sort_order
FROM content_items item
WHERE revision.content_item_id = item.id
  AND revision.slug IS NULL;
