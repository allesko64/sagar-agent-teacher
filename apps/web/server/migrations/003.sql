-- Audio is never stored. Keep one current attempt per learner, topic and round.
CREATE TABLE IF NOT EXISTS bittu_attempts (
  owner text NOT NULL, topic text NOT NULL, round int NOT NULL, id uuid UNIQUE NOT NULL,
  revision int NOT NULL, state jsonb NOT NULL, lease uuid, lease_until timestamptz,
  expires_at timestamptz NOT NULL, PRIMARY KEY(owner, topic, round)
);
CREATE INDEX IF NOT EXISTS bittu_expiry ON bittu_attempts(expires_at);
CREATE TABLE IF NOT EXISTS bittu_mastery (
  owner text NOT NULL, topic text NOT NULL, round int NOT NULL,
  attempt uuid UNIQUE NOT NULL, score int NOT NULL CHECK(score BETWEEN 75 AND 100),
  achieved_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner, topic, round)
);
CREATE TABLE IF NOT EXISTS bittu_usage (
  bucket text PRIMARY KEY, calls int NOT NULL, expires_at timestamptz NOT NULL
);
