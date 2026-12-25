CREATE TABLE IF NOT EXISTS profiles (
 owner text PRIMARY KEY, locale text NOT NULL DEFAULT 'en', active text NOT NULL DEFAULT 'decision',
 created_at timestamptz NOT NULL DEFAULT now(), world_revision integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS enrollments (
 owner text REFERENCES profiles ON DELETE CASCADE, lab text, version text NOT NULL,
 PRIMARY KEY(owner,lab)
);
CREATE TABLE IF NOT EXISTS drafts (
 owner text REFERENCES profiles ON DELETE CASCADE, task text, version text,
 source text NOT NULL CHECK(octet_length(source)<=32768), revision int NOT NULL CHECK(revision>0),
 saved_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner,version,task)
);
CREATE TABLE IF NOT EXISTS checks (
 owner text REFERENCES profiles ON DELETE CASCADE, id uuid, version text NOT NULL, revisions jsonb NOT NULL,
 state text NOT NULL CHECK(state IN ('running','pass','fail','stale','unavailable')),
 results jsonb NOT NULL DEFAULT '{}', created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(owner,id)
);
CREATE INDEX IF NOT EXISTS recent_checks ON checks(owner,created_at DESC);
CREATE TABLE IF NOT EXISTS submissions (
 owner text, request uuid, task text, revision int NOT NULL, digest text NOT NULL, result text NOT NULL,
 PRIMARY KEY(owner,request,task), FOREIGN KEY(owner,request) REFERENCES checks(owner,id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS progress (
 owner text REFERENCES profiles ON DELETE CASCADE, objective text, version text,
 first_pass uuid NOT NULL, completed_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner,objective,version)
);
CREATE TABLE IF NOT EXISTS reward_events (
 owner text REFERENCES profiles ON DELETE CASCADE, award text, coins int NOT NULL, xp int NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(owner,award)
);
CREATE TABLE IF NOT EXISTS reservations (
 id uuid PRIMARY KEY, owner text REFERENCES profiles ON DELETE CASCADE, units int NOT NULL CHECK(units>0),
 expires_at timestamptz NOT NULL, settled boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS current_usage ON reservations(expires_at);
CREATE TABLE IF NOT EXISTS conversations (
 owner text REFERENCES profiles ON DELETE CASCADE, id uuid, chapter text, mode text CHECK(mode IN ('tutor','teach')), PRIMARY KEY(owner,id)
);
CREATE TABLE IF NOT EXISTS turns (
 owner text, conversation uuid, id uuid, role text, body text, channel text, delivery text, seq bigint GENERATED ALWAYS AS IDENTITY,
 FOREIGN KEY(owner,conversation) REFERENCES conversations(owner,id) ON DELETE CASCADE, PRIMARY KEY(owner,conversation,id,role)
);
CREATE TABLE IF NOT EXISTS learning_notes (
 owner text REFERENCES profiles ON DELETE CASCADE, concept text, tag text, last_seen timestamptz DEFAULT now(), resolved_at timestamptz, PRIMARY KEY(owner,concept)
);
CREATE TABLE IF NOT EXISTS voice_sessions (
 owner text, conversation uuid, room text PRIMARY KEY, expires_at timestamptz, status text, last_activity timestamptz,
 FOREIGN KEY(owner,conversation) REFERENCES conversations(owner,id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS one_voice ON voice_sessions(owner) WHERE status='active';
