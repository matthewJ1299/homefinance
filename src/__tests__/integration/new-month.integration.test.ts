/**
 * Closing a month: matching the bank, and choosing what to do with money that
 * never got a job. See docs/new-month.md. Requires DATABASE_URL and `npm run db:push`.
 */
import { describe, expect, it } from "vitest";
import { withHouseholdFixture } from "./helpers/fixture";
import { AccountService } from "@/lib/services/account.service";
import { BalanceCheckService } from "@/lib/services/balance-check.service";
import { IncomeService } from "@/lib/services/income.service";

const HAS_DB = Boolean(process.env.DATABASE_URL);

describe.runIf(HAS_DB)("starting a new month", () => {
  it("brings in money without a job only when asked, and only once", async () => {
    await withHouseholdFixture({ memberCount: 1 }, async ({ users, months, categories, svc }) => {
      const me = users[0].id;
      await new IncomeService().create(me, { amount: 1_000_00, type: "salary", date: `${months[0]}-01` });
      await svc.budget.setAllocation(categories[0].id, months[0], 700_00, me);

      await svc.budget.openMonth(months[1], me, { useLeftover: true });
      const used = await svc.budget.getOverview(months[1], me);
      expect(used.leftoverCarried).toBe(300_00);
      // 300 brought in, less the 700 template that repeats.
      expect(used.unassigned).toBe(-400_00);
      expect((await svc.budget.openMonth(months[1], me, { useLeftover: true })).opened).toBe(false);

      await svc.budget.setAllocation(categories[0].id, months[1], 100_00, me);
      await svc.budget.openMonth(months[2], me);
      const left = await svc.budget.getOverview(months[2], me);
      expect(left.leftoverCarried).toBe(0);
      expect(left.unassigned).toBe(-100_00);
    });
  });

  it("uses the figure after balances were put right, not the one on screen", async () => {
    await withHouseholdFixture({ memberCount: 1 }, async ({ users, months, categories, svc }) => {
      const me = users[0].id;
      const account = await new AccountService().createAccount(me, { name: "Cheque", type: "bank" });
      const check = new BalanceCheckService();
      await new IncomeService().create(me, {
        amount: 1_000_00, type: "salary", date: `${months[0]}-01`, accountId: account.id,
      });
      await svc.budget.setAllocation(categories[0].id, months[0], 1_000_00, me);

      // The bank has 50 more than we do. It becomes money to assign.
      expect(await check.recordUnexplained(me, account.id, 1_050_00, `${months[0]}-28`)).toBe(50_00);
      const more = await svc.budget.getOverview(months[0], me);
      expect([more.totalIncome, more.unassigned]).toEqual([1_050_00, 50_00]);

      // Now it has 80 less. Nobody budgeted for that, so it comes off next month.
      expect(await check.recordUnexplained(me, account.id, 970_00, `${months[0]}-28`)).toBe(-80_00);
      expect(await check.recordUnexplained(me, account.id, 970_00, `${months[0]}-28`)).toBe(0);
      expect((await new AccountService().getAccountWithBalance(me, account.id))!.balance).toBe(970_00);

      await svc.budget.openMonthBacklog(me, months[1], { useLeftover: true });
      const next = await svc.budget.getOverview(months[1], me);
      expect([next.leftoverCarried, next.carriedOverspend]).toEqual([50_00, 80_00]);
    });
  });
});
