"use server";

import { revalidatePath } from "next/cache";
import { authedAction } from "@/lib/actions/_shared/authed-action";
import { getAccountRepository, getRecurringIncomeRepository } from "@/lib/repositories";
import {
  PopulationService,
  firstRecurringDate,
  rescheduledDate,
} from "@/lib/services/population.service";
import { nowInAppTz } from "@/lib/utils/app-timezone";
import { firstIssue } from "@/lib/validators/first-issue";
import {
  createRecurringIncomeSchema,
  updateRecurringIncomeSchema,
} from "@/lib/validators/recurring-income.schema";

export type RecurringIncomeActionResult =
  | { success: true; id?: number }
  | { success: false; error: string };

const PATHS = ["/recurring-income", "/settings", "/dashboard", "/budget", "/income"];

function refresh(): void {
  for (const path of PATHS) revalidatePath(path);
}

async function canUseAccount(accountId: number | null | undefined, userId: number): Promise<boolean> {
  if (accountId == null) return true;
  return (await getAccountRepository().findAllVisibleToUser(userId)).some((a) => a.id === accountId);
}

export async function createRecurringIncome(formData: {
  amount: number;
  type: "salary" | "ad_hoc";
  description?: string | null;
  dayOfMonth: number;
  accountId?: number | null;
  /** The day this month's was already entered, if it was. */
  recordedOn?: string;
}): Promise<RecurringIncomeActionResult> {
  return authedAction<RecurringIncomeActionResult>(async ({ userId }) => {
    const parsed = createRecurringIncomeSchema.safeParse(formData);
    if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
    const { recordedOn, ...data } = parsed.data;
    if (!(await canUseAccount(data.accountId, userId))) {
      return { success: false, error: "Pick one of your accounts." };
    }
    const today = nowInAppTz().date;
    const created = await getRecurringIncomeRepository().create({
      ...data,
      userId,
      nextDate: firstRecurringDate(today, data.dayOfMonth, recordedOn),
    });
    // One that is due today should not wait for the next hourly run.
    await new PopulationService().recordDue(today, userId);
    refresh();
    return { success: true, id: created.id };
  }, { onError: "That didn't save. Try again." });
}

export async function updateRecurringIncome(
  id: number,
  formData: {
    amount?: number;
    type?: "salary" | "ad_hoc";
    description?: string | null;
    dayOfMonth?: number;
    accountId?: number | null;
  }
): Promise<RecurringIncomeActionResult> {
  return authedAction<RecurringIncomeActionResult>(async ({ userId }) => {
    const parsed = updateRecurringIncomeSchema.safeParse(formData);
    if (!parsed.success) return { success: false, error: firstIssue(parsed.error) };
    const repo = getRecurringIncomeRepository();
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

export async function deleteRecurringIncome(id: number): Promise<RecurringIncomeActionResult> {
  return authedAction<RecurringIncomeActionResult>(async ({ userId }) => {
    const repo = getRecurringIncomeRepository();
    const existing = await repo.findById(id);
    if (!existing || existing.userId !== userId) return { success: false, error: "Not found" };
    await repo.delete(id);
    refresh();
    return { success: true };
  }, { onError: "That wasn't deleted. Try again." });
}
