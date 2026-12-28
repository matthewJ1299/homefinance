import type { RecurringExpense } from "@/lib/types";

export interface IRecurringExpenseRepository {
  findAll(): Promise<RecurringExpense[]>;
  findByUserId(userId: number): Promise<RecurringExpense[]>;
  findById(id: number): Promise<RecurringExpense | null>;
  create(data: {
    userId: number;
    categoryId: number;
    amount: number;
    note?: string | null;
    dayOfMonth: number;
    accountId?: number | null;
    nextDate: string;
  }): Promise<RecurringExpense>;
  update(
    id: number,
    data: {
      categoryId?: number;
      amount?: number;
      note?: string | null;
      dayOfMonth?: number;
      accountId?: number | null;
      nextDate?: string;
    }
  ): Promise<void>;
  /**
   * Moves the template on to its next day. False when another run got there
   * first, which is what stops two servers recording the same bill.
   */
  advance(id: number, from: string | null, to: string): Promise<boolean>;
  delete(id: number): Promise<void>;
}
