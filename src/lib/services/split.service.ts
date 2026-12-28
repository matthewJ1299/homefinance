import { addDays, format, parseISO } from "date-fns";
import {
  getExpenseRepository,
  getSplitAllocationRepository,
  getSplitSettlementRepository,
  getSplitGroupRepository,
  getUserRepository,
  getCategoryRepository,
  getIncomeRepository,
  getAccountTransactionRepository,
  getExpenseParticipantRepository,
} from "@/lib/repositories";
import type { OwedLineItemRow } from "@/lib/repositories/interfaces/split-allocation.repository";
import { budgetMonthKeyForUser } from "@/lib/utils/budget-month-for-user";
import type { SplitBalance, SplitHistoryItem } from "@/lib/types";
import { calculateSplitBalance, splitExpense } from "@/lib/services/finance/accounts";
import { AccountService } from "@/lib/services/account.service";
import { ExpenseService } from "@/lib/services/expense.service";
import { formatRand } from "@/lib/utils/currency";
import { withTransaction } from "@/lib/db";

/** Past any date the app accepts, so a statement covers what the balance covers. */
const FOREVER = "9999-12-31";

export type CreateSplitOptions =
  | { type: "equal" }
  | { type: "full" }
  | { type: "exact"; myShareCents: number; otherShareCents: number };

export class SplitService {
  constructor(
    private expenseRepo = getExpenseRepository(),
    private allocationRepo = getSplitAllocationRepository(),
    private settlementRepo = getSplitSettlementRepository(),
    private splitGroupRepo = getSplitGroupRepository(),
    private userRepo = getUserRepository(),
    private categoryRepo = getCategoryRepository(),
    private incomeRepo = getIncomeRepository(),
    private accountTxRepo = getAccountTransactionRepository(),
    private participantRepo = getExpenseParticipantRepository(),
    private expenses = new ExpenseService(),
    private accounts = new AccountService()
  ) {}

  // createSplit removed. Creating a shared expense is
  // ExpenseService.create(userId, { ..., participants }) -- one path for solo
  // and shared spends, and it works for any number of people. This file keeps
  // balances, settlement and history.

  /**
   * Split allocations since the day after the last settlement between these two users
   * (all history if they have never settled), in both directions.
   *
   * `carriedOver` is what those items do not explain: the rest of a part-payment,
   * or a spend on the day of it. Owed + carried - owing is always the balance.
   */
  async getStatementSinceLastSettlement(
    viewerUserId: number,
    otherUserId: number,
    groupId?: number
  ): Promise<{
    owedItems: OwedLineItemRow[];
    owingItems: OwedLineItemRow[];
    owedTotal: number;
    owingTotal: number;
    /** Positive when they owe the viewer. */
    carriedOver: number;
    lastSettlementDate: string | null;
  }> {
    const last = await this.settlementRepo.findLatestBetween(
      viewerUserId,
      otherUserId,
      groupId
    );
    const start = last
      ? format(addDays(parseISO(last.date), 1), "yyyy-MM-dd")
      : "1970-01-01";
    const [balance, owedItems, owingItems] = await Promise.all([
      this.getBalance(viewerUserId, groupId),
      this.allocationRepo.findOwedToPayerInPeriod(
        viewerUserId,
        otherUserId,
        start,
        FOREVER,
        groupId
      ),
      this.allocationRepo.findOwedToPayerInPeriod(
        otherUserId,
        viewerUserId,
        start,
        FOREVER,
        groupId
      ),
    ]);
    const owedTotal = owedItems.reduce((sum, item) => sum + item.amount, 0);
    const owingTotal = owingItems.reduce((sum, item) => sum + item.amount, 0);
    const them = balance.perUser.find((u) => u.userId === otherUserId);
    return {
      owedItems,
      owingItems,
      owedTotal,
      owingTotal,
      carriedOver: (them?.owedToMe ?? 0) - (them?.iOwe ?? 0) - (owedTotal - owingTotal),
      lastSettlementDate: last?.date ?? null,
    };
  }

  async getBalance(currentUserId: number, groupId?: number): Promise<SplitBalance> {
    const allocations = await this.allocationRepo.findAllForBalance(groupId);
    const settlements = await this.settlementRepo.findAllForUser(currentUserId, groupId);
    return calculateSplitBalance({ currentUserId, allocations, settlements });
  }

  /** One row per other household member, netted, for the Splits screen. */
  async getBalances(currentUserId: number, groupId?: number): Promise<Array<{
    userId: number;
    userName: string;
    owedToMe: number;
    iOwe: number;
    net: number;
    itemCount: number;
    lastSettledDate: string | null;
  }>> {
    const balance = await this.getBalance(currentUserId, groupId);
    const members = await this.userRepo.findAllExcept(currentUserId);
    return Promise.all(
      members.map(async (m) => {
        const row = balance.perUser.find((u) => u.userId === m.id);
        const last = await this.settlementRepo.findLatestBetween(currentUserId, m.id, groupId);
        const statement = await this.getStatementSinceLastSettlement(
          currentUserId, m.id, groupId
        );
        return {
          userId: m.id,
          userName: m.name,
          owedToMe: row?.owedToMe ?? 0,
          iOwe: row?.iOwe ?? 0,
          net: (row?.owedToMe ?? 0) - (row?.iOwe ?? 0),
          itemCount: statement.owedItems.length + statement.owingItems.length,
          lastSettledDate: last?.date ?? null,
        };
      })
    );
  }

  /**
   * One person pays another back.
   *
   * For the payer it is a spend: their share of the original cost reaches their
   * budget now. For the recipient it only returns money. Their budget took their
   * own share at the time, so nothing in it moves, and the income row is money
   * in that `IncomeEntry.isRepayment` keeps out of income totals.
   */
  async settle(input: {
    payer: { id: number; name: string };
    recipient: { id: number; name: string };
    amountCents: number;
    date: string;
    groupId: number;
    /** One of the payer's accounts, or null to leave balances alone. */
    fromAccountId?: number | null;
  }): Promise<void> {
    const { payer, recipient, amountCents, date, groupId } = input;
    const fromAccountId = input.fromAccountId ?? null;
    const splitsCategory = await this.categoryRepo.findBySemanticKey("splits");
    if (!splitsCategory) {
      throw new Error("Splits category not found. Run db:seed to create it.");
    }
    const incomeMonth = await budgetMonthKeyForUser(recipient.id, date);
    // If the payer isn't tracking this in an account, neither side moves.
    const toAccountId =
      fromAccountId == null ? null : await this.accounts.getMainAccountId(recipient.id);

    await withTransaction(async () => {
      const { id: expenseId } = await this.expenses.create(payer.id, {
        categoryId: splitsCategory.id,
        amount: amountCents,
        note: `Settlement to ${recipient.name}`,
        date,
        accountId: fromAccountId,
      });
      const { id: incomeId } = await this.incomeRepo.create({
        userId: recipient.id,
        amount: amountCents,
        type: "ad_hoc",
        description: `Settlement from ${payer.name}`,
        date,
        month: incomeMonth,
        accountId: toAccountId,
      });
      if (toAccountId != null) {
        await this.accountTxRepo.create({
          accountId: toAccountId,
          accountOwnerId: recipient.id,
          amount: amountCents,
          transactionType: "income",
          referenceType: "income",
          referenceId: incomeId,
        });
      }
      await this.settlementRepo.create({
        payerUserId: payer.id,
        recipientUserId: recipient.id,
        amount: amountCents,
        date,
        expenseId,
        incomeId,
        splitExpenseGroupId: groupId,
      });
    });
  }

  async updateSettlement(
    settlementId: number,
    payerUserId: number,
    amountCents: number,
    date: string,
    recipientUserName: string
  ): Promise<void> {
    const settlement = await this.requireOwnSettlement(settlementId, payerUserId, "edit");
    if (amountCents <= 0) throw new Error("Amount must be greater than zero.");

    // What would be owed if this one had never been paid. An old overpayment can
    // still be brought down, or have its date fixed.
    const owed = await this.getBalance(payerUserId, settlement.splitExpenseGroupId ?? undefined);
    const withThem = owed.perUser.find((u) => u.userId === settlement.recipientUserId);
    const most = (withThem?.iOwe ?? 0) - (withThem?.owedToMe ?? 0) + settlement.amount;
    if (amountCents > Math.max(most, settlement.amount)) {
      throw new Error(`You only owe ${formatRand(Math.max(most, 0))}. Enter at most that amount.`);
    }

    const incomeMonth = await budgetMonthKeyForUser(settlement.recipientUserId, date);
    await withTransaction(async () => {
      await this.settlementRepo.update(settlementId, { amount: amountCents, date });
      if (settlement.expenseId != null) {
        await this.expenses.update(settlement.expenseId, payerUserId, {
          amount: amountCents,
          date,
          note: `Settlement to ${recipientUserName}`,
        });
        await this.participantRepo.replaceForExpense(settlement.expenseId, [
          { userId: payerUserId, shareMinor: amountCents },
        ]);
      }
      if (settlement.incomeId != null) {
        await this.incomeRepo.update(settlement.incomeId, {
          amount: amountCents,
          date,
          month: incomeMonth,
        });
        await this.accountTxRepo.updateAmountByReference("income", settlement.incomeId, amountCents);
      }
    });
  }

  async deleteSettlement(settlementId: number, payerUserId: number): Promise<void> {
    const settlement = await this.requireOwnSettlement(settlementId, payerUserId, "delete");
    await withTransaction(async () => {
      // First: it points at the other two, and the database refuses to remove
      // either while it does. Their ledger rows go with them.
      await this.settlementRepo.delete(settlementId);
      if (settlement.incomeId != null) await this.incomeRepo.delete(settlement.incomeId);
      if (settlement.expenseId != null) await this.expenses.delete(settlement.expenseId);
    });
  }

  private async requireOwnSettlement(
    settlementId: number,
    payerUserId: number,
    action: "edit" | "delete"
  ) {
    const settlement = await this.settlementRepo.findById(settlementId);
    if (!settlement) throw new Error("Settlement not found.");
    if (settlement.payerUserId !== payerUserId) {
      throw new Error(`Only the payer can ${action} this settlement.`);
    }
    return settlement;
  }

  /**
   * Records a settlement for an expense already created (e.g. from dashboard with category Splits).
   * Creates income for the recipient and a settlement record so the splits page shows it and reduces "I owe".
   */
  async recordSettlementForExpense(
    expenseId: number,
    payerUserId: number,
    amountCents: number,
    date: string,
    payerUserName: string,
    recipientUserName: string,
    recipientUserId: number
  ): Promise<void> {
    const incomeMonth = await budgetMonthKeyForUser(recipientUserId, date);

    let incomeId: number | null = null;
    try {
      const income = await this.incomeRepo.create({
        userId: recipientUserId,
        amount: amountCents,
        type: "ad_hoc",
        description: `Settlement from ${payerUserName}`,
        date,
        month: incomeMonth,
      });
      incomeId = income.id;
      const defaultGroup = await this.splitGroupRepo.findDefault();
      await this.settlementRepo.create({
        payerUserId,
        recipientUserId,
        amount: amountCents,
        date,
        expenseId,
        incomeId,
        splitExpenseGroupId: defaultGroup?.id ?? null,
      });
    } catch (e) {
      if (incomeId != null) await this.incomeRepo.delete(incomeId);
      throw e;
    }
  }

  async getSplitHistory(userId: number, groupId?: number): Promise<SplitHistoryItem[]> {
    const expenses = await this.expenseRepo.findSplitExpenses(groupId);
    const settlements = await this.settlementRepo.findAllForUser(userId, groupId);

    // One query for the whole page rather than one three-table join per row.
    const allocationsByExpense = await this.allocationRepo.findByExpenseIds(
      expenses.map((e) => e.id)
    );

    const result: SplitHistoryItem[] = [];
    for (const exp of expenses) {
      const allocations = allocationsByExpense.get(exp.id) ?? [];
      result.push({
        type: "expense",
        expenseId: exp.id,
        paidByUserId: exp.userId,
        paidByUserName: exp.userName,
        totalAmount: exp.amount,
        categoryId: exp.categoryId,
        categoryName: exp.categoryName,
        date: exp.date,
        note: exp.note,
        allocations: allocations.map((a) => ({ userId: a.userId, userName: a.userName, amount: a.amount })),
      });
    }
    for (const s of settlements) {
      result.push({
        type: "settlement",
        settlementId: s.id,
        expenseId: s.expenseId ?? null,
        incomeId: s.incomeId ?? null,
        payerUserId: s.payerUserId,
        payerUserName: s.payerUserName,
        recipientUserId: s.recipientUserId,
        recipientUserName: s.recipientUserName,
        amount: s.amount,
        date: s.date,
      });
    }
    return result.sort((a, b) => b.date.localeCompare(a.date));
  }
}
