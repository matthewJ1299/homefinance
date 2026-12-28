/**
 * Two people in one house. Knowing the id of someone's private record must not be
 * enough to read or change it. Requires DATABASE_URL and `npm run db:push`.
 */
import { describe, expect, it } from "vitest";
import {
  getAccountRepository,
  getAccountTransactionRepository,
  getCalendarEventRepository,
  getSharedListItemRepository,
  getSharedListRepository,
  getUserRepository,
} from "@/lib/repositories";
import { runWithRequestContext } from "@/lib/db/request-context";
import { ExpenseService } from "@/lib/services/expense.service";
import { PasswordService } from "@/lib/services/password.service";
import { withHouseholdFixture } from "./helpers/fixture";

const HAS_DB = Boolean(process.env.DATABASE_URL);

describe.runIf(HAS_DB)("privacy between housemates", () => {
  it("keeps a personal list, its items and a personal event out of reach", async () => {
    await withHouseholdFixture({ memberCount: 2 }, async ({ householdId, users }) => {
      const { run } = await import("@/lib/db");
      const as = <T>(i: number, fn: () => Promise<T>) =>
        runWithRequestContext({ householdId, userId: String(users[i].id), userName: users[i].name }, fn);
      const lists = getSharedListRepository();
      const items = getSharedListItemRepository();
      const events = getCalendarEventRepository();

      const made = await as(0, async () => {
        const list = await lists.create({ name: "Surprise", visibility: "personal" });
        const shared = await lists.create({ name: "Groceries", visibility: "shared" });
        return {
          list: list.id,
          item: (await items.create({ listId: list.id, label: "Ring" })).id,
          sharedItem: (await items.create({ listId: shared.id, label: "Milk" })).id,
          event: (
            await events.create({
              createdByUserId: users[0].id,
              name: "Interview",
              date: "2026-01-05",
              recurrenceType: "none",
              isShared: false,
            })
          ).id,
        };
      });

      await as(1, async () => {
        expect(await items.findById(made.item)).toBeNull();
        expect(await items.findByListId(made.list)).toEqual([]);
        await expect(items.create({ listId: made.list, label: "Nosy" })).rejects.toThrow();
        await items.update(made.item, { completed: true });
        await items.update(made.item, { label: "Changed" });
        await items.delete(made.item);
        await items.deleteCompletedByListId(made.list);
        await lists.update(made.list, { name: "Changed" });
        await lists.delete(made.list);

        expect(await events.findById(made.event)).toBeNull();
        await events.update(made.event, { name: "Changed" });
        await events.delete(made.event);

        // Shared things still work for everyone.
        await items.update(made.sharedItem, { completed: true });
      });

      await as(0, async () => {
        expect(await lists.findById(made.list)).toMatchObject({ name: "Surprise" });
        expect(await items.findById(made.item)).toMatchObject({ label: "Ring", completed: false });
        expect(await items.findById(made.sharedItem)).toMatchObject({ completed: true });
        expect(await events.findById(made.event)).toMatchObject({ name: "Interview" });
        await events.delete(made.event);
        expect(await events.findById(made.event)).toBeNull();
      });
      await run("DELETE FROM shared_lists WHERE household_id = ?", [householdId]);
    });
  });

  it("refuses a spend against someone's private account, and allows a shared one", async () => {
    await withHouseholdFixture({ memberCount: 2 }, async ({ users, categories, month }) => {
      const [me, them] = users.map((u) => u.id);
      const accounts = getAccountRepository();
      const secret = await accounts.create(them, { name: "Theirs", type: "bank" });
      const joint = await accounts.create(them, { name: "Joint", type: "bank", isShared: true });
      const spend = (accountId: number) =>
        new ExpenseService().create(me, { categoryId: categories[0].id, amount: 100, date: `${month}-05`, accountId });

      await expect(spend(secret.id)).rejects.toThrow("Account not found");
      await spend(joint.id);
      const ledger = getAccountTransactionRepository();
      expect([await ledger.getBalance(secret.id), await ledger.getBalance(joint.id)]).toEqual([0, -100]);
    });
  });

  it("gives a new stamp whenever the password changes or is reset", async () => {
    await withHouseholdFixture({ memberCount: 1 }, async ({ users }) => {
      const id = users[0].id;
      const current = async () => (await getUserRepository().getAuthState(id))!.passwordStamp;
      const before = await current();
      const returned = await new PasswordService().setPassword(id, "Another-pass-1");
      expect(await current()).toBe(returned);
      await new PasswordService().adminResetPassword(id);
      expect(new Set([before, returned, await current()]).size).toBe(3);
    });
  });
});
