/**
 * "Spread it for me" against a real database: node-pg returns SUM() as a string,
 * which the pure `computeSpreadIncrements` tests cannot see.
 *
 * Requires DATABASE_URL and `npm run db:push`.
 */
import { describe, it, expect } from "vitest";
import { ExpenseRepository } from "@/lib/repositories/sql/expense.repository";
import { withHouseholdFixture } from "./helpers/fixture";

const HAS_DB = Boolean(process.env.DATABASE_URL);

describe.runIf(HAS_DB)("spreading unassigned money", () => {
  it("shares all of it, in proportion to past spending", async () => {
    await withHouseholdFixture({ memberCount: 1 }, async ({ householdId, users, months, categories, svc }) => {
      const { run } = await import("@/lib/db");
      const me = users[0].id;
      const groceries = categories.find((c) => c.name === "Groceries")!.id;
      const fuel = categories.find((c) => c.name === "Fuel")!.id;
      const month = months[2];

      for (const m of [months[0], months[1]]) {
        await svc.expense.create(me, { categoryId: groceries, amount: 150_000, date: `${m}-15` });
        await svc.expense.create(me, { categoryId: fuel, amount: 50_000, date: `${m}-15` });
      }
      await run(
        "INSERT INTO income (user_id, amount, type, description, date, month, household_id) VALUES (?, ?, 'salary', 'Pay', ?, ?, ?)",
        [me, 1_000_000, `${month}-15`, month, householdId]
      );
      await svc.budget.setAllocation(groceries, month, 100_000, me);
      await svc.budget.setAllocation(fuel, month, 100_000, me);

      const { unassigned } = await svc.budget.getOverview(month, me);
      expect(unassigned).toBe(800_000);

      const plan = await svc.budget.computeSpreadPlan(month, me);
      expect(plan!.items.map((i) => [i.categoryId, i.increment])).toEqual([
        [groceries, 600_000],
        [fuel, 200_000],
      ]);

      expect(await svc.budget.autoAllocate(month, me)).toEqual({ success: true, updated: 2 });
      expect((await svc.budget.getOverview(month, me)).unassigned).toBe(0);
    });
  });

  it("returns spending totals as numbers with and without a budget-month start day", async () => {
    await withHouseholdFixture({ memberCount: 1 }, async ({ users, month, categories, svc }) => {
      const me = users[0].id;
      const cat = categories[0].id;
      await svc.expense.create(me, { categoryId: cat, amount: 12_345, date: `${month}-15` });
      const repo = new ExpenseRepository();
      expect(await repo.getSpendingByCategoryForMonths([month], me)).toEqual({ [cat]: 12_345 });
      expect(await repo.getSpendingByCategoryForMonths([month], me, 1)).toEqual({ [cat]: 12_345 });
    });
  });
});
