"use server";

import { revalidatePath } from "next/cache";
import { authedAction } from "@/lib/actions/_shared/authed-action";
import { AccountService } from "@/lib/services/account.service";
import { BalanceCheckService } from "@/lib/services/balance-check.service";
import { nowInAppTz } from "@/lib/utils/app-timezone";

export type ReconcileAccountResult =
  | { success: true; adjusted: number }
  | { success: false; error: string };

/**
 * Accepts the gap between what the app thinks an account holds and what the
 * bank says, as one visible line.
 *
 * Never a silent correction: the difference becomes a real transaction, so
 * reports can separate it and the number stays honest. The one exception is an
 * account's starting balance, which was never spent or earned.
 */
export async function reconcileAccount(
  accountId: number,
  statedBalanceMinor: number,
  as: "unaccounted" | "starting" = "unaccounted",
  /** The day to record it on. A month being closed wants its own last day. */
  date?: string
): Promise<ReconcileAccountResult> {
  return authedAction<{ success: true; adjusted: number }>(async ({ userId }) => {
    if (!Number.isInteger(statedBalanceMinor)) {
      return { success: false, error: "Enter the balance your bank shows." };
    }
    const today = nowInAppTz().date;
    if (date != null && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today)) {
      return { success: false, error: "Pick a date that isn't in the future." };
    }
    // The owner's job: two people accepting the same gap would record it twice.
    if (!(await new AccountService().getAccountWithBalance(userId, accountId))) {
      return { success: false, error: "Account not found." };
    }

    const check = new BalanceCheckService();
    const adjusted =
      as === "starting"
        ? await check.setStarting(userId, accountId, statedBalanceMinor)
        : await check.recordUnexplained(userId, accountId, statedBalanceMinor, date ?? today);

    for (const path of ["/accounts", "/dashboard", "/expenses", "/budget"]) revalidatePath(path);
    return { success: true, adjusted };
  }, { onError: "The balance check didn't save. Nothing was adjusted." });
}
