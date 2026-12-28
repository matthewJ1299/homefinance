import { addDays, format, parseISO } from "date-fns";
import { withTransaction } from "@/lib/db";
import { getRequestContext, runWithRequestContext } from "@/lib/db/request-context";
import {
  getAccountRepository,
  getRecurringIncomeRepository,
  getRecurringExpenseRepository,
} from "@/lib/repositories";
import { ExpenseService } from "@/lib/services/expense.service";
import { IncomeService } from "@/lib/services/income.service";
import { dateForMonthAndDay, nextDateForDay, nextMonth } from "@/lib/utils/date";

export interface RecordDueResult {
  incomeCreated: number;
  expensesCreated: number;
  errors: string[];
}

/** A year of missed months is recorded on one run. Older than that is history. */
const MAX_CATCH_UP = 12;

/** Records regular bills and income on the day they fall due. */
export class PopulationService {
  constructor(
    private recurringIncomeRepo = getRecurringIncomeRepository(),
    private recurringExpenseRepo = getRecurringExpenseRepository(),
    private incomeService = new IncomeService(),
    private expenseService = new ExpenseService(),
    private accountRepo = getAccountRepository()
  ) {}

  /**
   * Records everything due on or before `today`, for one person or the whole
   * household. Safe to run as often as you like: each template carries the date
   * of its next one, so deleting what it recorded does not bring it back.
   */
  async recordDue(today: string, userId?: number): Promise<RecordDueResult> {
    const result: RecordDueResult = { incomeCreated: 0, expensesCreated: 0, errors: [] };

    const income = userId != null
      ? await this.recurringIncomeRepo.findByUserId(userId)
      : await this.recurringIncomeRepo.findAll();
    for (const rec of income) {
      await this.recordTemplate(rec, today, this.recurringIncomeRepo, result.errors, async (date, accountId) => {
        await this.incomeService.create(rec.userId, {
          amount: rec.amount,
          type: rec.type,
          description: rec.description,
          date,
          accountId,
          recurringIncomeId: rec.id,
        });
        result.incomeCreated += 1;
      });
    }

    const expenses = userId != null
      ? await this.recurringExpenseRepo.findByUserId(userId)
      : await this.recurringExpenseRepo.findAll();
    for (const rec of expenses) {
      await this.recordTemplate(rec, today, this.recurringExpenseRepo, result.errors, async (date, accountId) => {
        await this.expenseService.create(rec.userId, {
          categoryId: rec.categoryId,
          amount: rec.amount,
          note: rec.note,
          date,
          accountId,
          recurringExpenseId: rec.id,
        });
        result.expensesCreated += 1;
      });
    }

    for (const error of result.errors) console.error("[Recurring]", error);
    return result;
  }

  private async recordTemplate(
    rec: { id: number; userId: number; dayOfMonth: number; accountId: number | null; nextDate: string | null },
    today: string,
    repo: { advance(id: number, from: string | null, to: string): Promise<boolean> },
    errors: string[],
    record: (date: string, accountId: number | null) => Promise<void>
  ): Promise<void> {
    // As its owner, so the account check is the one they would get themselves.
    await runWithRequestContext({ ...getRequestContext(), userId: String(rec.userId) }, async () => {
      try {
        let due = rec.nextDate;
        if (due == null) {
          due = nextDateForDay(today, rec.dayOfMonth);
          if (!(await repo.advance(rec.id, null, due))) return;
        }
        for (let i = 0; i < MAX_CATCH_UP && due <= today; i++) {
          const date: string = due;
          const next = dateForMonthAndDay(nextMonth(date.slice(0, 7)), rec.dayOfMonth);
          const claimed = await withTransaction(async () => {
            if (!(await repo.advance(rec.id, date, next))) return false;
            await record(date, await this.usableAccount(rec.accountId, rec.userId));
            return true;
          });
          if (!claimed) return;
          due = next;
        }
      } catch (e) {
        errors.push(`Template ${rec.id}: ${e instanceof Error ? e.message : String(e)}`);
      }
    });
  }

  /** An account that has since stopped being shared must not stop the bill being recorded. */
  private async usableAccount(accountId: number | null, userId: number): Promise<number | null> {
    if (accountId == null) return null;
    const visible = await this.accountRepo.findAllVisibleToUser(userId);
    return visible.some((a) => a.id === accountId) ? accountId : null;
  }
}

/** The first repeat for a new template. */
export function firstRecurringDate(today: string, dayOfMonth: number, recordedOn?: string): string {
  if (!recordedOn) return nextDateForDay(today, dayOfMonth);
  // Two weeks on, so a salary entered a day or two early is not entered twice.
  const after = format(addDays(parseISO(recordedOn), 15), "yyyy-MM-dd");
  return nextDateForDay(after > today ? after : today, dayOfMonth);
}

/** Where a template picks up when its day changes: the same month it was due next, if still ahead. */
export function rescheduledDate(today: string, dayOfMonth: number, nextDate: string | null): string {
  if (nextDate) {
    const moved = dateForMonthAndDay(nextDate.slice(0, 7), dayOfMonth);
    if (moved >= today) return moved;
  }
  return nextDateForDay(today, dayOfMonth);
}
