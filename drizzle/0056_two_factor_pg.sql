-- Two-step sign-in, and a record of failed sign-ins.
--
-- None of these tables is tenant-scoped: they belong to a person or to an email
-- address someone typed, and are read before any household is known.

CREATE TABLE IF NOT EXISTS user_two_factor (
  user_id          INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  -- AES-256-GCM. Useless without the server's key.
  secret_encrypted TEXT NOT NULL,
  -- Null while the person has scanned the code but not yet proved it works.
  enabled_at       TIMESTAMPTZ,
  -- The last 30-second step accepted, so one code cannot be used twice.
  last_used_step   BIGINT NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS user_recovery_codes (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code_hash  TEXT NOT NULL,
  used_at    TIMESTAMPTZ,
  UNIQUE (user_id, code_hash)
);
--> statement-breakpoint

-- Never holds a password or a code: a failed attempt is often the real one with
-- a typo in it.
CREATE TABLE IF NOT EXISTS sign_in_attempts (
  id         BIGSERIAL PRIMARY KEY,
  email      TEXT NOT NULL,
  ip         TEXT NOT NULL,
  outcome    TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
--> statement-breakpoint
ALTER TABLE sign_in_attempts DROP CONSTRAINT IF EXISTS sign_in_attempts_outcome_ck;
--> statement-breakpoint
ALTER TABLE sign_in_attempts ADD CONSTRAINT sign_in_attempts_outcome_ck
  CHECK (outcome IN ('failed', 'code_needed', 'success', 'cleared'));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS sign_in_attempts_email_idx ON sign_in_attempts (email, created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS sign_in_attempts_ip_idx ON sign_in_attempts (ip, created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS sign_in_attempts_created_idx ON sign_in_attempts (created_at);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS sign_in_alerts (
  id         SERIAL PRIMARY KEY,
  email      TEXT NOT NULL,
  -- Null when nobody has an account with that address.
  user_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ip         TEXT NOT NULL,
  user_agent TEXT,
  reason     TEXT NOT NULL,
  failures   INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
--> statement-breakpoint
ALTER TABLE sign_in_alerts DROP CONSTRAINT IF EXISTS sign_in_alerts_reason_ck;
--> statement-breakpoint
ALTER TABLE sign_in_alerts ADD CONSTRAINT sign_in_alerts_reason_ck
  CHECK (reason IN ('password', 'code'));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS sign_in_alerts_created_idx ON sign_in_alerts (created_at DESC);
--> statement-breakpoint

-- Per admin, like feedback_last_seen_at. Null means "never opened it".
ALTER TABLE users ADD COLUMN IF NOT EXISTS sign_in_alerts_last_seen_at TIMESTAMPTZ;
