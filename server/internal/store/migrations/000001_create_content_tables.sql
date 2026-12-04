CREATE TABLE IF NOT EXISTS content_items (
    id text PRIMARY KEY,
    channel text NOT NULL,
    type text NOT NULL,
    slug text NOT NULL,
    status text NOT NULL CHECK (status IN ('draft', 'published', 'archived')),
    sort_order integer NOT NULL DEFAULT 0,
    data jsonb NOT NULL,
    version integer NOT NULL DEFAULT 1 CHECK (version > 0),
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    published_at timestamptz,
    UNIQUE (channel, type, slug)
);

CREATE INDEX IF NOT EXISTS content_items_public_idx
    ON content_items (channel, type, sort_order)
    WHERE status = 'published';

CREATE TABLE IF NOT EXISTS content_revisions (
    id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    content_item_id text NOT NULL REFERENCES content_items(id) ON DELETE CASCADE,
    version integer NOT NULL CHECK (version > 0),
    data jsonb NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (content_item_id, version)
);
