/**
 * Regular bills, bond payments, starting balances and moving a spend between
 * accounts. Requires DATABASE_URL and `npm run db:push`.
 */
import { describe, expect, it } from "vitest";
import { withHouseholdFixture } from "./helpers/fixture";
import { runWithRequestContext } from "@/lib/db/request-context";
import {
  getIncomeRepository,
  getMortgageRepository,
  getRecurringExpenseRepository,
  getRecurringIncomeRepository,
} from "@/lib/repositories";
import { AccountService } from "@/lib/services/account.service";
import { MortgageService } from "@/lib/services/mortgage.service";
import { PopulationService } from "@/lib/services/population.service";

const HAS_DB = Boolean(process.env.DATABASE_URL);

const bank = (userId: number, name = "Cheque", startingBalance?: number) =>
  new AccountService().createAccount(userId, { name, type: "bank", startingBalance });
const balance = async (userId: number, id: number) =>
  (await new AccountService().getAccountWithBalance(userId, id))!.balance;

describe.runIf(HAS_DB)("regular bills and income", () => {
  it("are recorded on their day, against their account, once", async () => {
    await withHouseholdFixture({ memberCount: 1 }, async ({ householdId, users, categories, svc }) => {
      const me = users[0].id;
      const account = await bank(me);
      await getRecurringIncomeRepository().create({
        userId: me, amount: 1_000_00, type: "salary", dayOfMonth: 25,
        accountId: account.id, nextDate: "2026-03-25",
      });
      await getRecurringExpenseRepository().create({
        userId: me, categoryId: categories[3].id, amount: 400_00, note: "Rent", dayOfMonth: 31,
        accountId: account.id, nextDate: "2026-03-31",
      });
      // As the hourly run does it: a household, and nobody signed in.
      const run = (today: string) =>
        runWithRequestContext({ householdId }, () => new PopulationService().recordDue(today));

      expect(await run("2026-03-24")).toMatchObject({ incomeCreated: 0, expensesCreated: 0 });
      // Two servers at once, then again an hour later.
      await Promise.all([run("2026-03-31"), run("2026-03-31")]);
      await run("2026-03-31");
      expect(await balance(me, account.id)).toBe(600_00);

      // Deleting one is a decision, so it stays deleted.
      const { expenses } = await svc.expense.getByMonth("2026-03", me);
      expect(expenses.map((e) => e.date)).toEqual(["2026-03-31"]);
      await svc.expense.delete(expenses[0].id);
      await run("2026-03-31");
      expect((await svc.expense.getByMonth("2026-03", me)).expenses).toEqual([]);

      // Two months down, and April has no 31st.
      await run("2026-05-31");
      expect((await svc.expense.getByMonth("2026-04", me)).expenses.map((e) => e.date)).toEqual(["2026-04-30"]);
      expect((await svc.expense.getByMonth("2026-05", me)).expenses.map((e) => e.date)).toEqual(["2026-05-31"]);
      expect(await getIncomeRepository().findByMonth("2026-05", me)).toHaveLength(1);
    });
  });

  it("are still recorded when their account stops being shared", async () => {
    await withHouseholdFixture({ memberCount: 2 }, async ({ householdId, users, categories, svc }) => {
      const [ann, ben] = users;
      const joint = await new AccountService().createAccount(ben.id, { name: "Joint", type: "bank", isShared: true });
      await getRecurringExpenseRepository().create({
        userId: ann.id, categoryId: categories[0].id, amount: 100_00, dayOfMonth: 5,
        accountId: joint.id, nextDate: "2026-03-05",
      });
      await new AccountService().updateAccount(ben.id, joint.id, { isShared: false });
      const result = await runWithRequestContext({ householdId }, () =>
        new PopulationService().recordDue("2026-03-05")
      );
      expect(result.errors).toEqual([]);
      expect((await svc.expense.getByMonth("2026-03", ann.id)).expenses).toHaveLength(1);
      expect(await balance(ben.id, joint.id)).toBe(0);
    });
  });
});

describe.runIf(HAS_DB)("accounts", () => {
  it("a starting balance is not a spend, and can only be set once", async () => {
    await withHouseholdFixture({ memberCount: 1 }, async ({ users, month, svc }) => {
      const me = users[0].id;
      const withStart = await bank(me, "New", 1_500_00);
      expect(withStart.balance).toBe(1_500_00);
      await expect(new AccountService().setStartingBalance(me, withStart.id, 1)).rejects.toThrow(/already/);

      const older = await bank(me, "Older");
      await new AccountService().setStartingBalance(me, older.id, 900_00);
      expect(await balance(me, older.id)).toBe(900_00);
      const { accounts } = await new AccountService().listAccountsForUser(me);
      expect(accounts.every((a) => a.hasStartingBalance)).toBe(true);

      const overview = await svc.budget.getOverview(month, me);
      expect([overview.totalIncome, overview.totalExpenses]).toEqual([0, 0]);
    });
  });

  it("moving a spend moves the money, and changing your own amount changes your share", async () => {
    await withHouseholdFixture({ memberCount: 1 }, async ({ users, month, categories, svc }) => {
      const me = users[0].id;
      const [a, b] = [await bank(me, "A", 1_000_00), await bank(me, "B", 1_000_00)];
      const { id } = await svc.expense.create(me, {
        categoryId: categories[0].id, amount: 100_00, date: `${month}-10`, accountId: a.id,
      });
      await svc.expense.update(id, me, { accountId: b.id, amount: 150_00 });
      expect([await balance(me, a.id), await balance(me, b.id)]).toEqual([1_000_00, 850_00]);
      const row = (await svc.budget.getOverview(month, me)).categories.find(
        (c) => c.categoryId === categories[0].id
      );
      expect(row!.spent).toBe(150_00);

      await svc.expense.update(id, me, { accountId: null });
      expect(await balance(me, b.id)).toBe(1_000_00);
      await svc.expense.update(id, me, { accountId: a.id });
      expect(await balance(me, a.id)).toBe(850_00);
    });
  });
});

describe.runIf(HAS_DB)("the bond", () => {
  it("follows the spend: shared, edited, moved away and deleted", async () => {
    await withHouseholdFixture({ memberCount: 2 }, async ({ householdId, users, month, categories, svc }) => {
      const { run, lastInsertId } = await import("@/lib/db");
      const [ann, ben] = users;
      await run(
        `INSERT INTO categories (name, group_name, household_id, is_active, sort_order, cost_type, semantic_key)
         VALUES ('Home loan', 'Fixture', ?, true, 9, 'variable', 'mortgage')`,
        [householdId]
      );
      const bond = await lastInsertId();
      const spend = (amount: number, day: string) =>
        svc.expense.create(ann.id, {
          categoryId: bond, amount, date: `${month}-${day}`,
          participants: [
            { userId: ann.id, shareMinor: amount * 0.6 },
            { userId: ben.id, shareMinor: amount * 0.4 },
          ],
        });
      const early = await spend(5_000_00, "02"); // before there is a loan to pay

      const service = new MortgageService();
      const config = await service.saveConfig({
        propertyValue: 1_000_000_00, loanAmount: 900_000_00, annualInterestRate: 0.1, loanTermMonths: 240,
        startDate: `${month}-01`, targetEquityUserAPct: 0.5,
        users: [
          { userId: ann.id, initialDeposit: 0, baseSplitPct: 0.6 },
          { userId: ben.id, initialDeposit: 0, baseSplitPct: 0.4 },
        ],
      });
      const paid = async () =>
        (await getMortgageRepository().getPayments(config.id))
          .map((p) => [p.userId, p.amount])
          .sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      try {
        expect(await paid()).toEqual([]);
        expect(await service.findUnrecordedExpenses()).toEqual([{ id: early.id, amount: 5_000_00 }]);
        await svc.expense.syncBondPayment(early.id);
        expect(await service.findUnrecordedExpenses()).toEqual([]);
        await svc.expense.delete(early.id);
        expect(await paid()).toEqual([]);

        const { id } = await spend(10_000_00, "05");
        expect(await paid()).toEqual([[ann.id, 6_000_00], [ben.id, 4_000_00]]);
        const [first] = await getMortgageRepository().getPayments(config.id);
        expect(first.interestPortion).toBeGreaterThan(0);

        await svc.expense.update(id, ann.id, { amount: 12_000_00 }, [
          { userId: ann.id, shareMinor: 12_000_00 },
        ]);
        expect(await paid()).toEqual([[ann.id, 12_000_00]]);

        await svc.expense.update(id, ann.id, { categoryId: categories[0].id });
        expect(await paid()).toEqual([]);
        await svc.expense.update(id, ann.id, { categoryId: bond });
        expect(await paid()).toHaveLength(1);
        await svc.expense.delete(id);
        expect(await paid()).toEqual([]);
      } finally {
        for (const table of ["mortgage_schedule_snapshots", "mortgage_payments", "mortgage_user_configs", "mortgage_configs"]) {
          await run(`DELETE FROM ${table} WHERE household_id = ?`, [householdId]);
        }
      }
    });
  });
});

describe.runIf(HAS_DB)("a category that costs the same every month", () => {
  it("can be zero for one month and comes back the next", async () => {
    await withHouseholdFixture({ memberCount: 1 }, async ({ users, months, categories, svc }) => {
      const me = users[0].id;
      const rent = categories[3].id;
      await svc.category.update(rent, { costType: "fixed", defaultAmount: 800_00 });
      const assigned = async (month: string) =>
        (await svc.budget.getOverview(month, me)).categories.find((c) => c.categoryId === rent)!.assigned;
      expect(await assigned(months[0])).toBe(800_00);
      await svc.budget.setAllocation(rent, months[0], 0, me);
      expect(await assigned(months[0])).toBe(0);
      expect(await assigned(months[1])).toBe(800_00);
      await svc.budget.openMonth(months[1], me);
      expect(await assigned(months[1])).toBe(800_00);
    });
  });
});
