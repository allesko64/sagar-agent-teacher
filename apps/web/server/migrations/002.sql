ALTER TABLE checks ADD COLUMN IF NOT EXISTS awards jsonb NOT NULL DEFAULT '[]';
CREATE INDEX IF NOT EXISTS reward_totals ON reward_events(owner,created_at DESC);
