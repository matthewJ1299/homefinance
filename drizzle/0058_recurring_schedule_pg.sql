-- Regular bills and income run on their own schedule, and can use an account.
--
-- next_date is the next day a template should be recorded. It replaces asking
-- "is there already a row this month?", which recreated anything you deleted.
ALTER TABLE recurring_expenses ADD COLUMN IF NOT EXISTS next_date TEXT;
--> statement-breakpoint
ALTER TABLE recurring_expenses ADD COLUMN IF NOT EXISTS account_id BIGINT;
--> statement-breakpoint
ALTER TABLE recurring_income ADD COLUMN IF NOT EXISTS next_date TEXT;
--> statement-breakpoint
ALTER TABLE recurring_income ADD COLUMN IF NOT EXISTS account_id BIGINT;
--> statement-breakpoint
ALTER TABLE recurring_expenses DROP CONSTRAINT IF EXISTS recurring_expenses_account_tenant_fk;
--> statement-breakpoint
ALTER TABLE recurring_expenses ADD CONSTRAINT recurring_expenses_account_tenant_fk
  FOREIGN KEY (account_id, household_id) REFERENCES accounts (id, household_id)
  ON DELETE SET NULL (account_id);
--> statement-breakpoint
ALTER TABLE recurring_income DROP CONSTRAINT IF EXISTS recurring_income_account_tenant_fk;
--> statement-breakpoint
ALTER TABLE recurring_income ADD CONSTRAINT recurring_income_account_tenant_fk
  FOREIGN KEY (account_id, household_id) REFERENCES accounts (id, household_id)
  ON DELETE SET NULL (account_id);
--> statement-breakpoint
ALTER TABLE recurring_expenses DROP CONSTRAINT IF EXISTS recurring_expenses_next_date_check;
--> statement-breakpoint
ALTER TABLE recurring_expenses ADD CONSTRAINT recurring_expenses_next_date_check
  CHECK (next_date IS NULL OR next_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$');
--> statement-breakpoint
ALTER TABLE recurring_income DROP CONSTRAINT IF EXISTS recurring_income_next_date_check;
--> statement-breakpoint
ALTER TABLE recurring_income ADD CONSTRAINT recurring_income_next_date_check
  CHECK (next_date IS NULL OR next_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$');
--> statement-breakpoint
-- Where each template picks up. One that has been running continues after its
-- last row: 15 days on, so rent paid a day early is not recorded twice. One
-- that has not run for two months starts from today instead, because its owner
-- has been entering those by hand or not at all.
WITH base AS (
  SELECT r.id, r.day_of_month,
         CASE WHEN MAX(e.date)::date >= t.today - 62 THEN MAX(e.date)::date + 15 ELSE t.today END AS from_day
    FROM recurring_expenses r
    CROSS JOIN (SELECT (now() AT TIME ZONE 'Africa/Johannesburg')::date AS today) t
    LEFT JOIN expenses e ON e.recurring_expense_id = r.id AND e.household_id = r.household_id
   WHERE r.next_date IS NULL
   GROUP BY r.id, r.day_of_month, t.today
), candidates AS (
  SELECT b.id, b.from_day,
         LEAST(m.first + b.day_of_month - 1, (m.first + INTERVAL '1 month')::date - 1) AS day
    FROM base b
    CROSS JOIN LATERAL (
      SELECT (date_trunc('month', b.from_day) + make_interval(months => n))::date AS first
        FROM generate_series(0, 1) AS n
    ) m
)
UPDATE recurring_expenses r
   SET next_date = to_char(c.day, 'YYYY-MM-DD')
  FROM (SELECT id, MIN(day) AS day FROM candidates WHERE day >= from_day GROUP BY id) c
 WHERE r.id = c.id;
--> statement-breakpoint
WITH base AS (
  SELECT r.id, r.day_of_month,
         CASE WHEN MAX(i.date)::date >= t.today - 62 THEN MAX(i.date)::date + 15 ELSE t.today END AS from_day
    FROM recurring_income r
    CROSS JOIN (SELECT (now() AT TIME ZONE 'Africa/Johannesburg')::date AS today) t
    LEFT JOIN income i ON i.recurring_income_id = r.id AND i.household_id = r.household_id
   WHERE r.next_date IS NULL
   GROUP BY r.id, r.day_of_month, t.today
), candidates AS (
  SELECT b.id, b.from_day,
         LEAST(m.first + b.day_of_month - 1, (m.first + INTERVAL '1 month')::date - 1) AS day
    FROM base b
    CROSS JOIN LATERAL (
      SELECT (date_trunc('month', b.from_day) + make_interval(months => n))::date AS first
        FROM generate_series(0, 1) AS n
    ) m
)
UPDATE recurring_income r
   SET next_date = to_char(c.day, 'YYYY-MM-DD')
  FROM (SELECT id, MIN(day) AS day FROM candidates WHERE day >= from_day GROUP BY id) c
 WHERE r.id = c.id;
