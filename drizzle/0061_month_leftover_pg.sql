-- Money that never got a job last month, when the person chose to use it in the
-- new one. Recorded once, as the month opens.
ALTER TABLE budget_month_opens
  ADD COLUMN IF NOT EXISTS leftover_carried_minor INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE budget_month_opens DROP CONSTRAINT IF EXISTS budget_month_opens_leftover_ck;
--> statement-breakpoint
ALTER TABLE budget_month_opens ADD CONSTRAINT budget_month_opens_leftover_ck
  CHECK (leftover_carried_minor >= 0);
