import { getCategoryRepository } from "@/lib/repositories";
import { AccountService } from "@/lib/services/account.service";
import { ExpenseService } from "@/lib/services/expense.service";
import { IncomeService } from "@/lib/services/income.service";

const UNACCOUNTED = "Unaccounted";
const NOTE = "Balance check";

/** Closes the gap between what the app thinks an account holds and what the bank says. */
export class BalanceCheckService {
  constructor(
    private accounts = new AccountService(),
    private expenses = new ExpenseService(),
    private income = new IncomeService(),
    private categoryRepo = getCategoryRepository()
  ) {}

  /** Returns the gap that was closed: negative when money was missing. */
  async setStarting(userId: number, accountId: number, statedMinor: number): Promise<number> {
    const gap = statedMinor - (await this.balance(userId, accountId));
    await this.accounts.setStartingBalance(userId, accountId, statedMinor);
    return gap;
  }

  /**
   * Records a gap nobody can explain as one visible line.
   *
   * Missing money is a spend under Unaccounted. Extra money is income: put
   * against Unaccounted it would sit in a category nobody spends from, instead
   * of being there to assign.
   */
  async recordUnexplained(
    userId: number,
    accountId: number,
    statedMinor: number,
    date: string
  ): Promise<number> {
    const gap = statedMinor - (await this.balance(userId, accountId));
    if (gap < 0) {
      await this.expenses.create(userId, {
        categoryId: await this.unaccountedCategoryId(),
        amount: -gap,
        date,
        accountId,
        note: NOTE,
      });
    } else if (gap > 0) {
      await this.income.create(userId, {
        amount: gap,
        type: "ad_hoc",
        description: `${UNACCOUNTED} (${NOTE.toLowerCase()})`,
        date,
        accountId,
      });
    }
    return gap;
  }

  private async balance(userId: number, accountId: number): Promise<number> {
    const account = await this.accounts.getAccountWithBalance(userId, accountId);
    if (!account) throw new Error("Account not found.");
    return account.balance;
  }

  private async unaccountedCategoryId(): Promise<number> {
    const existing = await this.categoryRepo.findBySemanticKey("unaccounted");
    if (existing) return existing.id;
    const created = await this.categoryRepo.create({
      name: UNACCOUNTED,
      groupName: "Adjustments",
      costType: "variable",
      sortOrder: 999,
      semanticKey: "unaccounted",
    });
    return created.id;
  }
}
