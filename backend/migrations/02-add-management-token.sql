-- SHA-256 hex digest of the management token returned when a link is created.
-- The raw token is never stored. Links created before this migration have no digest,
-- so they cannot be deleted through the API.
ALTER TABLE urls ADD COLUMN IF NOT EXISTS management_token_hash TEXT;
