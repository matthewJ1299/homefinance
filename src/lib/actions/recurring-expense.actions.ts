"use server";

import { revalidatePath } from "next/cache";
import { authedAction } from "@/lib/actions/_shared/authed-action";
import { getAccountRepository, getRecurringExpenseRepository } from "@/lib/repositories";
import {
  PopulationService,
  firstRecurringDate,
  rescheduledDate,
} from "@/lib/services/population.service";
import { nowInAppTz } from "@/lib/utils/app-timezone";
import { firstIssue } from "@/lib/validators/first-issue";
import {
  createRecurringExpenseSchema,
  updateRecurringExpenseSchema,
} from "@/lib/validators/recurring-expense.schema";

export type RecurringExpenseActionResult =
  | { success: true; id?: number }
  | { success: false; error: string };

const PATHS = ["/recurring-expenses", "/settings", "/dashboard", "/budget", "/expenses"];

function refresh(): void {
  for (const path of PATHS) revalidatePath(path);
}

async function canUseAccount(accountId: number | null | undefined, userId: number): Promise<boolean> {
  if (accountId == null) return true;
  return (await getAccountRepository().findAllVisibleToUser(userId)).some((a) => a.id === accountId);
}

export async function createRecurringExpense(formData: {
  categoryId: number;
  amount: number;
  note?: string | null;
  dayOfMonth: number;
  accountId?: number | null;
}): Promise<RecurringExpenseActionResult> {
  return authedAction<RecurringExpenseActionResult>(async ({ userId }) => {
    const parsed = createRecurringExpenseSchema.safeParse(formData);
    if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
    const data = parsed.data;
    if (!(await canUseAccount(data.accountId, userId))) {
      return { success: false, error: "Pick one of your accounts." };
    }
    const today = nowInAppTz().date;
    const created = await getRecurringExpenseRepository().create({
      ...data,
      userId,
      nextDate: firstRecurringDate(today, data.dayOfMonth),
    });
    // One that is due today should not wait for the next hourly run.
    await new PopulationService().recordDue(today, userId);
    refresh();
    return { success: true, id: created.id };
  }, { onError: "That didn't save. Try again." });
}

export async function updateRecurringExpense(
  id: number,
  formData: {
    categoryId?: number;
    amount?: number;
    note?: string | null;
    dayOfMonth?: number;
    accountId?: number | null;
  }
): Promise<RecurringExpenseActionResult> {
  return authedAction<RecurringExpenseActionResult>(async ({ userId }) => {
    const parsed = updateRecurringExpenseSchema.safeParse(formData);
    if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
    const repo = getRecurringExpenseRepository();
    const existing = await repo.findById(id);
    if (!existing || existing.userId !== userId) return { success: false, error: "Not found" };
    if (!(await canUseAccount(parsed.data.accountId, userId))) {
      return { success: false, error: "Pick one of your accounts." };
    }
    const day = parsed.data.dayOfMonth;
    await repo.update(id, {
      ...parsed.data,
      nextDate:
        day != null && day !== existing.dayOfMonth
          ? rescheduledDate(nowInAppTz().date, day, existing.nextDate)
          : undefined,
    });
    refresh();
    return { success: true };
  }, { onError: "That change didn't save. Try again." });
}

export async function deleteRecurringExpense(id: number): Promise<RecurringExpenseActionResult> {
  return authedAction<RecurringExpenseActionResult>(async ({ userId }) => {
    const repo = getRecurringExpenseRepository();
    const existing = await repo.findById(id);
    if (!existing || existing.userId !== userId) return { success: false, error: "Not found" };
    await repo.delete(id);
    refresh();
    return { success: true };
  }, { onError: "That wasn't deleted. Try again." });
}
