CREATE TABLE IF NOT EXISTS media_assets (
    id text PRIMARY KEY,
    object_key text NOT NULL UNIQUE,
    public_url text NOT NULL,
    mime_type text NOT NULL,
    width integer NOT NULL CHECK (width > 0),
    height integer NOT NULL CHECK (height > 0),
    size_bytes bigint NOT NULL CHECK (size_bytes > 0),
    sha256 text NOT NULL UNIQUE,
    uploaded_by text REFERENCES admin_users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS media_assets_created_idx ON media_assets (created_at DESC);
