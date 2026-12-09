-- The app writes listings.expires_at (optional expiry); the initial Postgres schema omitted it.
ALTER TABLE listings ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
