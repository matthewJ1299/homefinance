/**
 * Paying someone back, end to end. See docs/shared-costs.md.
 * Requires DATABASE_URL and `npm run db:push`.
 */
import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import { getExpenseRepository, getSplitSettlementRepository } from "@/lib/repositories";
import { AccountService } from "@/lib/services/account.service";
import { IncomeService } from "@/lib/services/income.service";
import { ReportService } from "@/lib/services/report.service";
import { SplitService } from "@/lib/services/split.service";
import { runWithRequestContext } from "@/lib/db/request-context";
import { withHouseholdFixture, type FixtureContext } from "./helpers/fixture";

const HAS_DB = Boolean(process.env.DATABASE_URL);

/** Ann earns R 10 000, all of it in Groceries. She pays R 1 000 and Ben owes half. */
async function withDebt(
  body: (
    ctx: FixtureContext & {
      ann: { id: number; name: string };
      ben: { id: number; name: string };
      groupId: number;
      groceries: number;
      asBen: <T>(fn: () => Promise<T>) => Promise<T>;
      money: () => Promise<{ left: number; unassigned: number; income: number }>;
      share: (day: string) => Promise<unknown>;
    }
  ) => Promise<void>
) {
  await withHouseholdFixture({ memberCount: 2 }, async (ctx) => {
    const { run, lastInsertId } = await import("@/lib/db");
    const { householdId, month, svc } = ctx;
    const [ann, ben] = ctx.users;
    const groceries = ctx.categories.find((c) => c.name === "Groceries")!.id;
    await run(
      `INSERT INTO categories (name, group_name, household_id, is_active, sort_order, cost_type, semantic_key)
       VALUES ('Splits', 'Fixture', ?, true, 9, 'variable', 'splits')`,
      [householdId]
    );
    await run("INSERT INTO split_groups (name, is_default, household_id) VALUES ('Default', true, ?)", [householdId]);
    const groupId = await lastInsertId();
    try {
      await new IncomeService().create(ann.id, { amount: 1_000_000, type: "salary", date: `${month}-01` });
      await svc.budget.setAllocation(groceries, month, 1_000_000, ann.id);
      const share = (day: string) =>
        svc.expense.create(ann.id, {
          categoryId: groceries,
          amount: 100_000,
          date: `${month}-${day}`,
          participants: [
            { userId: ann.id, shareMinor: 50_000 },
            { userId: ben.id, shareMinor: 50_000 },
          ],
        });
      await share("05");
      await body({
        ...ctx,
        ann,
        ben,
        groupId,
        groceries,
        share,
        asBen: (fn) =>
          runWithRequestContext({ householdId, userId: String(ben.id), userName: ben.name }, fn),
        money: async () => {
          const o = await svc.budget.getOverview(month, ann.id);
          expect(o.incomeBreakdown.entries.reduce((s, e) => s + e.amount, 0)).toBe(o.totalIncome);
          return { left: o.envelopeLeft, unassigned: o.unassigned, income: o.totalIncome };
        },
      });
    } finally {
      await run("DELETE FROM split_settlements WHERE household_id = ?", [householdId]);
      await run("DELETE FROM expenses WHERE household_id = ?", [householdId]);
      await run("DELETE FROM split_groups WHERE household_id = ?", [householdId]);
    }
  });
}

describe.runIf(HAS_DB)("repayments", () => {
  it("changes nothing in the recipient's budget, and can be undone", async () => {
    await withDebt(async ({ ann, ben, groupId, month, asBen, money, svc }) => {
      const splits = new SplitService();
      const before = await money();
      expect(before).toEqual({ left: 950_000, unassigned: 0, income: 1_000_000 });

      await asBen(() =>
        splits.settle({ payer: ben, recipient: ann, amountCents: 50_000, date: `${month}-10`, groupId })
      );
      expect(await money()).toEqual(before);
      expect((await splits.getBalance(ann.id)).net).toBe(0);

      const { entries } = await new IncomeService().getByMonth(month, ann.id);
      expect(entries.map((e) => [e.amount, e.isRepayment])).toEqual([[1_000_000, false], [50_000, true]]);
      const [report] = await new ReportService().monthlyInOut(ann.id, `${month}-01`, `${month}-28`);
      expect(report.incomeMinor).toBe(1_000_000);

      // Ben's share reaches his budget now.
      expect((await svc.budget.getOverview(month, ben.id)).totalExpenses).toBe(50_000);

      const [s] = await getSplitSettlementRepository().findAllForUser(ben.id);
      await expect(splits.deleteSettlement(s.id, ann.id)).rejects.toThrow("Only the payer");
      await asBen(() => splits.deleteSettlement(s.id, ben.id));
      expect(await money()).toEqual(before);
      expect((await splits.getBalance(ann.id)).net).toBe(50_000);
      expect((await svc.budget.getOverview(month, ben.id)).totalExpenses).toBe(0);
    });
  });

  it("moves both accounts when the payer picks one, through an edit and a delete", async () => {
    await withDebt(async ({ ann, ben, groupId, month, asBen }) => {
      const splits = new SplitService();
      const accounts = new AccountService();
      const hers = await accounts.createAccount(ann.id, { name: "Ann", type: "bank" });
      const his = await accounts.createAccount(ben.id, { name: "Ben", type: "bank" });
      const balances = async () => [
        (await accounts.getAccountWithBalance(ann.id, hers.id))!.balance,
        (await accounts.getAccountWithBalance(ben.id, his.id))!.balance,
      ];
      const settle = (fromAccountId: number | null) =>
        asBen(() =>
          splits.settle({ payer: ben, recipient: ann, amountCents: 30_000, date: `${month}-10`, groupId, fromAccountId })
        );

      await expect(settle(hers.id)).rejects.toThrow("Account not found");
      expect(await getSplitSettlementRepository().findAllForUser(ben.id)).toEqual([]);

      await settle(his.id);
      expect(await balances()).toEqual([30_000, -30_000]);
      const [s] = await getSplitSettlementRepository().findAllForUser(ben.id);
      const edit = (cents: number) =>
        asBen(() => splits.updateSettlement(s.id, ben.id, cents, `${month}-11`, ann.name));
      await expect(edit(50_001)).rejects.toThrow("You only owe");
      await edit(50_000);
      expect(await balances()).toEqual([50_000, -50_000]);
      await asBen(() => splits.deleteSettlement(s.id, ben.id));
      expect(await balances()).toEqual([0, 0]);

      await settle(null);
      expect(await balances()).toEqual([0, 0]);
    });
  });

  it("keeps the statement equal to the balance after a part-payment", async () => {
    await withDebt(async ({ ann, ben, groupId, month, asBen, share }) => {
      const splits = new SplitService();
      await asBen(() =>
        splits.settle({ payer: ben, recipient: ann, amountCents: 20_000, date: `${month}-10`, groupId })
      );
      await share("10"); // the same day
      await share("12");
      for (const [viewer, other, sign] of [[ann, ben, 1], [ben, ann, -1]] as const) {
        const st = await splits.getStatementSinceLastSettlement(viewer.id, other.id);
        expect(st.owedItems.length + st.owingItems.length).toBe(1);
        expect(st.owedTotal - st.owingTotal + st.carriedOver).toBe(sign * 130_000);
      }
    });
  });

  it("the clean-up removes only the old extra spends", async () => {
    await withDebt(async ({ ann, ben, groupId, groceries, month, asBen, money }) => {
      const { run } = await import("@/lib/db");
      await asBen(() =>
        new SplitService().settle({ payer: ben, recipient: ann, amountCents: 50_000, date: `${month}-10`, groupId })
      );
      const before = await money();
      const old = (note: string, amount: number) =>
        getExpenseRepository().create({ userId: ann.id, categoryId: groceries, amount, note, date: `${month}-10`, month });
      await old("Repaid by Member 2", -50_000);
      expect((await money()).left).toBe(before.left + 50_000);
      const kept = [await old("Repaid by hand", 100), await old("Balance check", -200)];

      await run(readFileSync("drizzle/0057_repayment_double_count_pg.sql", "utf8"));
      const left = (await getExpenseRepository().findAllByUserId(ann.id)).map((e) => e.id);
      expect(left).toEqual(expect.arrayContaining(kept.map((k) => k.id)));
      expect((await money()).left).toBe(before.left + 100);
    });
  });
});
