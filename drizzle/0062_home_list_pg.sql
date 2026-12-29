-- The list each person wants on their Home. Null shows the oldest one.
ALTER TABLE users ADD COLUMN IF NOT EXISTS home_list_id INTEGER;
--> statement-breakpoint
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_home_list_id_tenant_fk;
--> statement-breakpoint
ALTER TABLE shared_lists DROP CONSTRAINT IF EXISTS shared_lists_id_household_uk;
--> statement-breakpoint
ALTER TABLE shared_lists ADD CONSTRAINT shared_lists_id_household_uk UNIQUE (id, household_id);
--> statement-breakpoint
ALTER TABLE users ADD CONSTRAINT users_home_list_id_tenant_fk
  FOREIGN KEY (home_list_id, household_id) REFERENCES shared_lists (id, household_id) ON DELETE SET NULL (home_list_id);
