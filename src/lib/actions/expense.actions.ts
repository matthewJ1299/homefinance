"use server";

import { revalidatePath } from "next/cache";
import { authedAction } from "@/lib/actions/_shared/authed-action";
import { firstIssue } from "@/lib/validators/first-issue";
import type { UpdateExpenseInput } from "@/lib/repositories/interfaces/expense.repository";
import { ExpenseService } from "@/lib/services/expense.service";
import { BudgetService } from "@/lib/services/budget.service";
import { SplitService } from "@/lib/services/split.service";
import { budgetMonthKeyForUser } from "@/lib/utils/budget-month-for-user";
import {
  getExpenseRepository,
  getUserRepository,
  getSplitSettlementRepository,
  getSplitAllocationRepository,
  getExpenseParticipantRepository,
} from "@/lib/repositories";
import type { ExpenseWithDetails } from "@/lib/types";
import {
  updateExpenseSchema,
  createExpenseWithParticipantsSchema,
} from "@/lib/validators/expense.schema";
import { splitExpenseWithRatios } from "@/lib/services/finance/accounts";
import {
  divideEqually,
  validateParticipantShares,
  type ParticipantShare,
} from "@/lib/services/finance/participants";
import { splitAddedPayload, splitPushRecipients } from "@/lib/push/split-notification";

export type ExpenseActionResult =
  | {
      success: true;
      id?: number;
      warning?: string;
      /** What is left in the category after this spend. Negative when over. */
      budgetRemaining?: number;
      categoryName?: string;
      isOverspent?: boolean;
      /** The saver's own share, which is what hit their envelope. */
      myShare?: number;
    }
  | { success: false; error: string };

/**
 * Push "X added a shared spend" to everyone else in the split, each with their
 * own share. Best-effort: the save has already gone through, and a push that
 * fails (keys missing, a stale device) must never turn it into an error.
 *
 * This is the one place a split notification is sent from, so every entry
 * point that writes a shared spend says the same thing. It used to live only
 * in `addSplitExpense`, which nothing calls -- the Add sheet goes through
 * `addExpenseWithParticipants` -- so no shared spend ever notified anyone.
 */
async function notifySplitParticipants(input: {
  adderUserId: number;
  adderName: string;
  amountMinor: number;
  note: string | null | undefined;
  participants: { userId: number; shareMinor: number }[];
}): Promise<void> {
  const recipients = splitPushRecipients(input.adderUserId, input.participants);
  if (recipients.length === 0) return;
  try {
    const { NotificationService, isNotificationConfigured } = await import(
      "@/lib/services/notification.service"
    );
    if (!isNotificationConfigured()) return;
    const notificationService = new NotificationService();
    for (const r of recipients) {
      await notificationService.sendToUser(
        r.userId,
        splitAddedPayload({
          adderName: input.adderName,
          amountMinor: input.amountMinor,
          note: input.note,
          shareMinor: r.shareMinor,
        })
      );
    }
  } catch {
    // Notification failure must not affect the primary operation
  }
}

/**
 * The Add sheet's save path. One action for solo and shared spends: the caller
 * always sends participants, and a solo spend is simply a one-person list.
 * Returns what the spend did to the category so the toast can say it.
 */
export async function addExpenseWithParticipants(formData: {
  categoryId: number;
  amount: number;
  note?: string | null;
  date: string;
  accountId?: number;
  participants: { userId: number; shareMinor: number }[];
}): Promise<ExpenseActionResult> {
  return authedAction<ExpenseActionResult>(async ({ session, userId }) => {

    const parsed = createExpenseWithParticipantsSchema.safeParse(formData);
    if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };

    const valid = validateParticipantShares(parsed.data.amount, parsed.data.participants, userId);
    if (!valid.ok) return { success: false, error: valid.error };

    const members = await getUserRepository().findAll();
    const memberIds = new Set(members.map((m) => m.id));
    if (parsed.data.participants.some((p) => !memberIds.has(p.userId))) {
      return { success: false, error: "Someone is not in this household." };
    }

    const service = new ExpenseService();
    const { id } = await service.create(userId, parsed.data);

    const myShare = parsed.data.participants.find((p) => p.userId === userId)!.shareMinor;
    // The spend is saved by now. Failing to describe it must not look like it
    // was lost, or it gets entered again.
    const row = await new BudgetService()
      .getOverview(await budgetMonthKeyForUser(userId, parsed.data.date), userId)
      .then((o) => o.categories.find((c) => c.categoryId === parsed.data.categoryId))
      .catch(() => undefined);

    for (const path of ["/dashboard", "/expenses", "/budget", "/splits", "/what-i-owe", "/mortgage"]) {
      revalidatePath(path);
    }

    // A solo spend is a one-person list, so this is a no-op for it: only the
    // other people in a shared spend hear about it.
    await notifySplitParticipants({
      adderUserId: userId,
      adderName: session.user.name ?? "Someone",
      amountMinor: parsed.data.amount,
      note: parsed.data.note,
      participants: parsed.data.participants,
    });

    return {
      success: true,
      id,
      myShare,
      budgetRemaining: row?.available,
      categoryName: row?.categoryName,
      isOverspent: (row?.available ?? 0) < 0,
    };
  }, { onError: "That spend didn't save, so nothing was recorded. Try again." });
}

export type GetExpenseForEditResult =
  | { success: true; expense: ExpenseWithDetails; allocations?: Array<{ userId: number; userName: string; amount: number }> }
  | { success: false; error: string };

export async function getExpenseForEdit(expenseId: number): Promise<GetExpenseForEditResult> {
  return authedAction<GetExpenseForEditResult>(async ({ userId }) => {
    const expenseRepo = getExpenseRepository();
    const expense = await expenseRepo.findById(expenseId);
    if (!expense) {
      return { success: false, error: "Expense not found." };
    }
    if (expense.userId !== userId) {
      return { success: false, error: "You can only edit your own expenses." };
    }
    if (!expense.splitGroupId) {
      return { success: true, expense };
    }
    const allocationRepo = getSplitAllocationRepository();
    const allocations = await allocationRepo.findByExpenseId(expenseId);
    return {
      success: true,
      expense,
      allocations: allocations.map((a) => ({ userId: a.userId, userName: a.userName, amount: a.amount })),
    };
  });
}

export async function updateExpense(
  id: number,
  formData: {
    categoryId?: number;
    amount?: number;
    note?: string | null;
    date?: string;
    splitType?: "equal" | "full" | "exact";
    myShareCents?: number;
    otherShareCents?: number;
    /** Null means "not from an account". */
    accountId?: number | null;
  }
): Promise<ExpenseActionResult> {
  return authedAction<ExpenseActionResult>(async ({ userId }) => {
    const parsed = updateExpenseSchema.safeParse(formData);
    if (!parsed.success) {
      return { success: false, error: firstIssue(parsed.error) };
    }

    const expenseRepo = getExpenseRepository();
    const expense = await expenseRepo.findById(id);
    if (!expense) {
      return { success: false, error: "Expense not found." };
    }
    if (expense.userId !== userId) {
      return { success: false, error: "You can only edit your own expenses." };
    }

    const settlementRepo = getSplitSettlementRepository();
    const linkedSettlement = await settlementRepo.findByExpenseId(id);
    if (linkedSettlement) {
      return {
        success: false,
        error: "This is a split settlement. Edit it from the Splits page.",
      };
    }

    const updatePayload: UpdateExpenseInput = {};
    if (parsed.data.categoryId != null) updatePayload.categoryId = parsed.data.categoryId;
    if (parsed.data.amount != null) updatePayload.amount = parsed.data.amount;
    if (parsed.data.note !== undefined) updatePayload.note = parsed.data.note;
    if (parsed.data.date != null) updatePayload.date = parsed.data.date;

    if (parsed.data.accountId !== undefined) updatePayload.accountId = parsed.data.accountId;

    let participants: ParticipantShare[] | undefined;
    const isSplit = Boolean(expense.splitGroupId);
    const shouldUpdateAllocations =
      isSplit && (parsed.data.splitType != null || parsed.data.amount != null);
    if (shouldUpdateAllocations) {
      const allocationRepo = getSplitAllocationRepository();
      const participantRepo = getExpenseParticipantRepository();
      const totalCents = parsed.data.amount ?? expense.amount;
      const payerId = expense.paidByUserId ?? expense.userId;

      // Who was in on it is recorded on the expense. Reading it back beats asking
      // the household who else exists -- that is what got the wrong housemate
      // charged when there were three.
      const existing = await participantRepo.findByExpenseId(id);
      let roster = existing.map((p) => p.userId);
      if (roster.length === 0) {
        // Pre-backfill row: reconstruct from the debt ledger.
        const allocations = await allocationRepo.findByExpenseId(id);
        roster = [payerId, ...allocations.map((a) => a.userId)];
      }
      const coParticipants = roster.filter((u) => u !== payerId);
      if (coParticipants.length === 0) roster = [payerId];

      let shares: Record<number, number>;
      if (parsed.data.participants?.length) {
        // An explicit list is the user's own arithmetic; honour it and let
        // validation below say so if it does not add up.
        roster = parsed.data.participants.map((p) => p.userId);
        shares = Object.fromEntries(
          parsed.data.participants.map((p) => [p.userId, p.shareMinor])
        );
      } else if (coParticipants.length > 0 && parsed.data.splitType === "full") {
        const theirs = divideEqually(totalCents, coParticipants);
        shares = { [payerId]: 0, ...theirs };
      } else if (parsed.data.splitType === "exact") {
        if (coParticipants.length !== 1) {
          return { success: false, error: "Set each person's share individually when more than two people are in on it." };
        }
        const otherShare = parsed.data.otherShareCents ?? 0;
        shares = { [payerId]: totalCents - otherShare, [coParticipants[0]]: otherShare };
      } else if (parsed.data.splitType === "equal") {
        shares = divideEqually(totalCents, roster);
      } else {
        // Amount changed with the split untouched: hold the existing proportions
        // and let the ratio helper place the remainder so the shares still sum.
        const weights: Record<string, number> = {};
        for (const u of roster) {
          weights[String(u)] =
            existing.find((p) => p.userId === u)?.shareMinor
            ?? (u === payerId ? Math.max(0, expense.amount) : 0);
        }
        const anyWeight = Object.values(weights).some((w) => w > 0);
        const scaled = anyWeight
          ? splitExpenseWithRatios({ amount: totalCents, splits: weights })
          : Object.fromEntries(Object.entries(divideEqually(totalCents, roster)).map(([k, v]) => [k, v]));
        shares = Object.fromEntries(Object.entries(scaled).map(([k, v]) => [Number(k), v]));
      }

      participants = roster.map((u) => ({ userId: u, shareMinor: shares[u] ?? 0 }));
      const valid = validateParticipantShares(totalCents, participants, payerId);
      if (!valid.ok) return { success: false, error: valid.error };
    }

    await new ExpenseService().update(id, userId, updatePayload, participants);

    revalidatePath("/dashboard");
    revalidatePath("/expenses");
    revalidatePath("/splits");
    revalidatePath("/budget");
    revalidatePath("/mortgage");
    return { success: true };
  }, { onError: "That change didn't save. Try again." });
}

export async function deleteExpense(id: number): Promise<ExpenseActionResult> {
  return authedAction<ExpenseActionResult>(async ({ userId }) => {
    const expenseRepo = getExpenseRepository();
    const expense = await expenseRepo.findById(id);
    if (!expense) {
      return { success: false, error: "Expense not found." };
    }
    if (expense.userId !== userId) {
      return { success: false, error: "You can only delete your own expenses." };
    }
    const service = new ExpenseService();
    if (expense.splitGroupId) {
      await service.deleteBySplitGroup(expense.splitGroupId);
    } else {
      // A repayment is three records for one event, so they go together.
      const settlement = await getSplitSettlementRepository().findByExpenseId(id);
      if (settlement) await new SplitService().deleteSettlement(settlement.id, expense.userId);
      else await service.delete(id);
    }
    revalidatePath("/dashboard");
    revalidatePath("/expenses");
    revalidatePath("/splits");
    revalidatePath("/income");
    revalidatePath("/budget");
    revalidatePath("/mortgage");
    return { success: true };
  }, { onError: "That spend wasn't deleted. Try again." });
}
