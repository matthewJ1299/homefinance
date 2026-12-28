-- Why an admin turned someone away or paused them, in their words. Shown to
-- the person, and cleared as soon as they are let back in.
ALTER TABLE households ADD COLUMN IF NOT EXISTS access_note TEXT;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN IF NOT EXISTS access_note TEXT;
