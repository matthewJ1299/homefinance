-- Account lifecycle: per-user approval, household roles, suspension, invites,
-- and a record of what admins did.

-- A person joining an existing house by invite is approved on their own; the
-- household's status says nothing about them. Existing users are all active.
ALTER TABLE users ADD COLUMN IF NOT EXISTS account_status TEXT NOT NULL DEFAULT 'active';
--> statement-breakpoint
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_account_status_ck;
--> statement-breakpoint
ALTER TABLE users ADD CONSTRAINT users_account_status_ck
  CHECK (account_status IN ('pending', 'active', 'rejected', 'suspended'));
--> statement-breakpoint

ALTER TABLE households DROP CONSTRAINT IF EXISTS households_approval_status_check;
--> statement-breakpoint
ALTER TABLE households ADD CONSTRAINT households_approval_status_check
  CHECK (approval_status IN ('pending', 'active', 'rejected', 'suspended'));
--> statement-breakpoint

ALTER TABLE users ADD COLUMN IF NOT EXISTS household_role TEXT NOT NULL DEFAULT 'member';
--> statement-breakpoint
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_household_role_ck;
--> statement-breakpoint
ALTER TABLE users ADD CONSTRAINT users_household_role_ck CHECK (household_role IN ('owner', 'member'));
--> statement-breakpoint
-- The first person in a house is the one who set it up. Only touches houses
-- with no owner, so re-running never overrides a later choice.
UPDATE users u SET household_role = 'owner'
 WHERE u.id = (SELECT MIN(m.id) FROM users m WHERE m.household_id = u.household_id)
   AND NOT EXISTS (
     SELECT 1 FROM users o WHERE o.household_id = u.household_id AND o.household_role = 'owner'
   );
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS household_invites (
  id                  SERIAL PRIMARY KEY,
  household_id        INTEGER NOT NULL REFERENCES households(id) ON DELETE CASCADE,
  -- SHA-256 of the token. The link itself is shown once and never stored.
  token_hash          TEXT NOT NULL UNIQUE,
  -- When set, only this address (lower-cased) can use the invite.
  email               TEXT,
  created_by_user_id  INTEGER,
  accepted_by_user_id INTEGER,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at          TIMESTAMPTZ NOT NULL,
  accepted_at         TIMESTAMPTZ,
  revoked_at          TIMESTAMPTZ
);
--> statement-breakpoint
ALTER TABLE household_invites DROP CONSTRAINT IF EXISTS household_invites_created_by_tenant_fk;
--> statement-breakpoint
ALTER TABLE household_invites ADD CONSTRAINT household_invites_created_by_tenant_fk
  FOREIGN KEY (created_by_user_id, household_id) REFERENCES users (id, household_id)
  ON DELETE SET NULL (created_by_user_id);
--> statement-breakpoint
ALTER TABLE household_invites DROP CONSTRAINT IF EXISTS household_invites_accepted_by_tenant_fk;
--> statement-breakpoint
ALTER TABLE household_invites ADD CONSTRAINT household_invites_accepted_by_tenant_fk
  FOREIGN KEY (accepted_by_user_id, household_id) REFERENCES users (id, household_id)
  ON DELETE SET NULL (accepted_by_user_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS household_invites_household_idx
  ON household_invites (household_id, created_at DESC);
--> statement-breakpoint

-- Single-column references on purpose: the acting admin lives in a different
-- household from the one acted on, as with household_features.granted_by_user_id.
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id             SERIAL PRIMARY KEY,
  actor_user_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action         TEXT NOT NULL,
  household_id   INTEGER REFERENCES households(id) ON DELETE SET NULL,
  target_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  detail         TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS admin_audit_log_created_idx ON admin_audit_log (created_at DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS admin_audit_log_household_idx ON admin_audit_log (household_id, created_at DESC);
