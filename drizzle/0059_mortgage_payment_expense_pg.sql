-- A bond payment knows which spend it came from, so editing or deleting the
-- spend can change or remove the payment.
ALTER TABLE mortgage_payments ADD COLUMN IF NOT EXISTS expense_id INTEGER;
--> statement-breakpoint
ALTER TABLE mortgage_payments DROP CONSTRAINT IF EXISTS mortgage_payments_expense_tenant_fk;
--> statement-breakpoint
ALTER TABLE mortgage_payments ADD CONSTRAINT mortgage_payments_expense_tenant_fk
  FOREIGN KEY (expense_id, household_id) REFERENCES expenses (id, household_id) ON DELETE CASCADE;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS mortgage_payments_expense_idx ON mortgage_payments (expense_id);
--> statement-breakpoint
-- Payments recorded from a spend before now carry no link. Pair them up by
-- person, day and amount, one to one, so editing the spend does not add a
-- second payment.
WITH spends AS (
  SELECT e.id, e.household_id, e.user_id, e.date, e.amount,
         ROW_NUMBER() OVER (PARTITION BY e.household_id, e.user_id, e.date, e.amount ORDER BY e.id) AS n
    FROM expenses e
    JOIN categories c ON c.id = e.category_id AND c.household_id = e.household_id
   WHERE (c.semantic_key = 'mortgage' OR (c.semantic_key IS NULL AND lower(trim(c.name)) = 'mortgage'))
     AND NOT EXISTS (SELECT 1 FROM mortgage_payments p WHERE p.expense_id = e.id)
), payments AS (
  SELECT p.id, p.household_id, p.user_id, p.payment_date, p.amount,
         ROW_NUMBER() OVER (PARTITION BY p.household_id, p.user_id, p.payment_date, p.amount ORDER BY p.id) AS n
    FROM mortgage_payments p
   WHERE p.expense_id IS NULL AND NOT p.is_extra_payment
)
UPDATE mortgage_payments mp
   SET expense_id = s.id
  FROM payments p
  JOIN spends s ON s.household_id = p.household_id AND s.user_id = p.user_id
               AND s.date = p.payment_date AND s.amount = p.amount AND s.n = p.n
 WHERE mp.id = p.id;
