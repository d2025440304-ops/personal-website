-- 每个频道只允许一个 hero；否则公开 API 组装时后者会静默覆盖前者。
CREATE UNIQUE INDEX IF NOT EXISTS content_items_single_hero_idx
    ON content_items (channel)
    WHERE type = 'hero';
