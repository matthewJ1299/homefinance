import type { ShapeHouseholdExportInput } from "./shape";

/**
 * Cuts the household's rows down to what the person exporting may see: their
 * own records, plus whatever the house shares. What someone else earns or
 * spends on their own is never in the file, by any route -- including the
 * ledger, where a salary paid into a shared account would show as a credit.
 */
export function visibleToExporter(input: ShapeHouseholdExportInput): ShapeHouseholdExportInput {
  const me = input.exportedBy.id;

  const accounts = input.accounts.filter((a) => a.ownerUserId === me || a.isShared);
  const accountIds = new Set(accounts.map((a) => a.id));
  const canSeeAccount = (id: number | null | undefined) => id != null && accountIds.has(id);

  const inOn = new Set(input.participants.filter((p) => p.userId === me).map((p) => p.expenseId));
  const expenses = input.expenses
    .filter(
      (e) => e.userId === me || e.paidByUserId === me || inOn.has(e.id) || canSeeAccount(e.accountId)
    )
    // A shared spend can still have come out of someone's private account.
    .map((e) => (canSeeAccount(e.accountId) ? e : { ...e, accountId: null }));
  const expenseIds = new Set(expenses.map((e) => e.id));

  const income = input.income.filter((i) => i.userId === me);
  const incomeIds = new Set(income.map((i) => i.id));

  return {
    ...input,
    accounts,
    expenses,
    participants: input.participants.filter((p) => expenseIds.has(p.expenseId)),
    income,
    transfers: input.transfers.filter(
      (t) => canSeeAccount(t.fromAccountId) && canSeeAccount(t.toAccountId)
    ),
    ledger: input.ledger.filter(
      (row) =>
        canSeeAccount(row.accountId) &&
        (row.referenceType !== "income" || incomeIds.has(row.referenceId ?? -1))
    ),
    settlements: input.settlements
      .filter((s) => s.payerUserId === me || s.recipientUserId === me)
      // Each of these points at one side's own record.
      .map((s) => ({
        ...s,
        expenseId: s.payerUserId === me ? s.expenseId : null,
        incomeId: s.recipientUserId === me ? s.incomeId : null,
      })),
  };
}
