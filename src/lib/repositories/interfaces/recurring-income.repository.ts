import type { RecurringIncome } from "@/lib/types";
import type { IncomeType } from "@/lib/types";

export interface IRecurringIncomeRepository {
  findAll(): Promise<RecurringIncome[]>;
  findByUserId(userId: number): Promise<RecurringIncome[]>;
  findById(id: number): Promise<RecurringIncome | null>;
  create(data: {
    userId: number;
    amount: number;
    type: IncomeType;
    description?: string | null;
    dayOfMonth: number;
    accountId?: number | null;
    nextDate: string;
  }): Promise<RecurringIncome>;
  update(
    id: number,
    data: {
      amount?: number;
      type?: IncomeType;
      description?: string | null;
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
