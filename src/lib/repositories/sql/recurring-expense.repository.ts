import { all, get, run, lastInsertId } from "@/lib/db";
import { coerceBigIntOrNull } from "@/lib/db/coerce-bigint";
import { requireHouseholdId } from "@/lib/db/request-context";
import type { RecurringExpense } from "@/lib/types";
import type { IRecurringExpenseRepository } from "../interfaces/recurring-expense.repository";

interface Row {
  id: number;
  user_id: number;
  category_id: number;
  amount: number;
  note: string | null;
  day_of_month: number;
  account_id: number | string | null;
  next_date: string | null;
}

function toRecurringExpense(r: Row): RecurringExpense {
  return {
    id: r.id,
    userId: r.user_id,
    categoryId: r.category_id,
    amount: r.amount,
    note: r.note,
    dayOfMonth: r.day_of_month,
    accountId: coerceBigIntOrNull(r.account_id),
    nextDate: r.next_date,
  };
}

export class RecurringExpenseRepository implements IRecurringExpenseRepository {
  async findAll(): Promise<RecurringExpense[]> {
    const hid = requireHouseholdId();
    const rows = await all<Row>(
      "SELECT id, user_id, category_id, amount, note, day_of_month, account_id, next_date FROM recurring_expenses WHERE household_id = ? ORDER BY user_id, id",
      [hid]
    );
    return rows.map(toRecurringExpense);
  }

  async findByUserId(userId: number): Promise<RecurringExpense[]> {
    const hid = requireHouseholdId();
    const rows = await all<Row>(
      "SELECT id, user_id, category_id, amount, note, day_of_month, account_id, next_date FROM recurring_expenses WHERE user_id = ? AND household_id = ? ORDER BY id",
      [userId, hid]
    );
    return rows.map(toRecurringExpense);
  }

  async findById(id: number): Promise<RecurringExpense | null> {
    const hid = requireHouseholdId();
    const row = await get<Row>(
      "SELECT id, user_id, category_id, amount, note, day_of_month, account_id, next_date FROM recurring_expenses WHERE id = ? AND household_id = ?",
      [id, hid]
    );
    return row ? toRecurringExpense(row) : null;
  }

  async create(data: {
    userId: number;
    categoryId: number;
    amount: number;
    note?: string | null;
    dayOfMonth: number;
    accountId?: number | null;
    nextDate: string;
  }): Promise<RecurringExpense> {
    const hid = requireHouseholdId();
    await run(
      "INSERT INTO recurring_expenses (user_id, household_id, category_id, amount, note, day_of_month, account_id, next_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [
        data.userId,
        hid,
        data.categoryId,
        data.amount,
        data.note ?? null,
        Math.min(31, Math.max(1, data.dayOfMonth)),
        data.accountId ?? null,
        data.nextDate,
      ]
    );
    const id = await lastInsertId();
    const row = (await get<Row>(
      "SELECT id, user_id, category_id, amount, note, day_of_month, account_id, next_date FROM recurring_expenses WHERE id = ? AND household_id = ?",
      [id, hid]
    ))!;
    return toRecurringExpense(row);
  }

  async update(
    id: number,
    data: {
      categoryId?: number;
      amount?: number;
      note?: string | null;
      dayOfMonth?: number;
      accountId?: number | null;
      nextDate?: string;
    }
  ): Promise<void> {
    const updates: string[] = [];
    const params: (string | number | null)[] = [];
    if (data.categoryId != null) {
      updates.push("category_id = ?");
      params.push(data.categoryId);
    }
    if (data.amount != null) {
      updates.push("amount = ?");
      params.push(data.amount);
    }
    if (data.note !== undefined) {
      updates.push("note = ?");
      params.push(data.note);
    }
    if (data.dayOfMonth != null) {
      updates.push("day_of_month = ?");
      params.push(Math.min(31, Math.max(1, data.dayOfMonth)));
    }
    if (data.accountId !== undefined) {
      updates.push("account_id = ?");
      params.push(data.accountId);
    }
    if (data.nextDate != null) {
      updates.push("next_date = ?");
      params.push(data.nextDate);
    }
    if (updates.length === 0) return;
    const hid = requireHouseholdId();
    params.push(id, hid);
    await run(`UPDATE recurring_expenses SET ${updates.join(", ")} WHERE id = ? AND household_id = ?`, params);
  }

  async advance(id: number, from: string | null, to: string): Promise<boolean> {
    const hid = requireHouseholdId();
    const row = await get<{ id: number }>(
      `UPDATE recurring_expenses SET next_date = ?
        WHERE id = ? AND household_id = ? AND next_date IS NOT DISTINCT FROM ? RETURNING id`,
      [to, id, hid, from]
    );
    return row != null;
  }

  async delete(id: number): Promise<void> {
    const hid = requireHouseholdId();
    await run("DELETE FROM recurring_expenses WHERE id = ? AND household_id = ?", [id, hid]);
  }
}
