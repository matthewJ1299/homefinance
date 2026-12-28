import { describe, it, expect, vi, beforeEach } from "vitest";
import { BudgetService } from "./budget.service";
import { SummaryService } from "./summary.service";
import {
  calculateBudgetOverviewArithmetic,
  calculateMonthlySnapshotArithmetic,
} from "@/lib/services/finance/accounts";

/**
 * Unit tests for budget and summary calculation logic.
 * Repositories are mocked so we only assert on formulas: balance, remaining, unallocated, adherence, etc.
 */

vi.mock("@/lib/repositories", () => ({
  getMortgageRepository: () => ({}),
  getBudgetRepository: vi.fn(),
  getCategoryRepository: vi.fn(),
  getIncomeRepository: vi.fn(),
  getExpenseRepository: vi.fn(),
  getExpenseParticipantRepository: vi.fn().mockReturnValue({
    createMany: vi.fn(),
    replaceForExpense: vi.fn(),
    findByExpenseId: vi.fn().mockResolvedValue([]),
    getSharesForExpenses: vi.fn().mockResolvedValue(new Map()),
    deleteByExpenseId: vi.fn(),
  }),
  getSplitAllocationRepository: vi.fn().mockReturnValue({
    create: vi.fn(),
  }),
  getSplitGroupRepository: vi.fn().mockReturnValue({
    findDefault: vi.fn().mockResolvedValue(null),
  }),
  getUserRepository: vi.fn().mockReturnValue({
    getBudgetMonthStartDay: vi.fn().mockResolvedValue(1),
    updateBudgetMonthStartDay: vi.fn().mockResolvedValue(undefined),
    // Transfer display names, batched and tenant-scoped (was raw SQL in the service).
    namesByIds: vi.fn().mockResolvedValue(new Map()),
  }),
  // The budget month start day is a household setting since migration 0042.
  getHouseholdRepository: vi.fn().mockReturnValue({
    getBudgetMonthStartDay: vi.fn().mockResolvedValue(1),
    setBudgetMonthStartDay: vi.fn().mockResolvedValue(undefined),
    clearBudgetMonthNotice: vi.fn().mockResolvedValue(undefined),
    getCurrent: vi.fn().mockResolvedValue(null),
  }),
  getAccountTransactionRepository: vi.fn().mockReturnValue({
    create: vi.fn(),
    getBalance: vi.fn().mockResolvedValue(0),
    findByAccount: vi.fn().mockResolvedValue([]),
  }),
}));

vi.mock("@/lib/db", () => ({
  all: vi.fn().mockResolvedValue([]),
  // getOverview no longer writes; materialiseAllocationsForMonth (openMonth only) does.
  withTransaction: vi.fn(async (fn: () => Promise<unknown>) => fn()),
}));

describe("budget calculations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("balance = totalIncome - totalExpenses", async () => {
    const { getBudgetRepository, getCategoryRepository } = await import("@/lib/repositories");
    const { getIncomeRepository } = await import("@/lib/repositories");
    const { ExpenseService } = await import("./expense.service");

    vi.mocked(getCategoryRepository).mockReturnValue({
      findAll: vi.fn().mockResolvedValue([
        { id: 1, name: "Food", groupName: "Living", costType: "variable", defaultAmount: null },
      ]),
    } as never);

    vi.mocked(getIncomeRepository).mockReturnValue({
      findByMonth: vi.fn().mockResolvedValue([
        { userId: 1, amount: 20_000 },
      ]),
    } as never);

    vi.mocked(getBudgetRepository).mockReturnValue({
      getAllocationsForMonths: vi.fn().mockResolvedValue([]),
      getAllocationsForMonth: vi.fn().mockResolvedValue([]),
      getTransfersForMonth: vi.fn().mockResolvedValue([]),
      getCarriedInForMonth: vi.fn().mockResolvedValue(new Map()),
      setCarriedIn: vi.fn().mockResolvedValue(undefined),
      getMonthOpenState: vi.fn().mockResolvedValue(null),
      recordMonthOpen: vi.fn().mockResolvedValue(undefined),
      upsertAllocation: vi.fn().mockResolvedValue(undefined),
    } as never);

    vi.mocked(await import("@/lib/repositories")).getExpenseRepository = vi.fn().mockReturnValue({
      findByMonth: vi.fn().mockResolvedValue([
        { id: 1, userId: 1, categoryId: 1, amount: 12_000, date: "2024-03-01" },
      ]),
    }) as never;

    const budgetService = new BudgetService();
    const overview = await budgetService.getOverview("2024-03", 1);

    expect(overview.totalIncome).toBe(20_000);
    expect(overview.totalExpenses).toBe(12_000);
    expect(overview.balance).toBe(20_000 - 12_000);
  });

  it("remaining = allocated - spent per category", async () => {
    const { getBudgetRepository, getCategoryRepository } = await import("@/lib/repositories");

    vi.mocked(getCategoryRepository).mockReturnValue({
      findAll: vi.fn().mockResolvedValue([
        { id: 1, name: "Food", groupName: "Living", costType: "variable", defaultAmount: null },
      ]),
    } as never);

    vi.mocked(getBudgetRepository).mockReturnValue({
      getAllocationsForMonths: vi.fn().mockResolvedValue([
        { categoryId: 1, month: "2024-03", allocatedAmount: 5_000 },
      ]),
      getAllocationsForMonth: vi.fn().mockResolvedValue([
        { categoryId: 1, allocatedAmount: 5_000 },
      ]),
      getTransfersForMonth: vi.fn().mockResolvedValue([]),
      getCarriedInForMonth: vi.fn().mockResolvedValue(new Map()),
      setCarriedIn: vi.fn().mockResolvedValue(undefined),
      getMonthOpenState: vi.fn().mockResolvedValue(null),
      recordMonthOpen: vi.fn().mockResolvedValue(undefined),
      upsertAllocation: vi.fn().mockResolvedValue(undefined),
    } as never);

    const { getIncomeRepository, getExpenseRepository } = await import("@/lib/repositories");
    vi.mocked(getIncomeRepository).mockReturnValue({
      findByMonth: vi.fn().mockResolvedValue([{ userId: 1, amount: 10_000 }]),
    } as never);
    vi.mocked(getExpenseRepository).mockReturnValue({
      findByMonth: vi.fn().mockResolvedValue([
        { id: 1, userId: 1, categoryId: 1, amount: 3_000, date: "2024-03-01" },
      ]),
    } as never);

    const budgetService = new BudgetService();
    const overview = await budgetService.getOverview("2024-03", 1);

    const row = overview.categories[0];
    expect(row.allocated).toBe(5_000);
    expect(row.spent).toBe(3_000);
    expect(row.remaining).toBe(5_000 - 3_000);
    expect(row.isOverspent).toBe(false);

    const expected = calculateBudgetOverviewArithmetic({
      totalIncome: 10_000,
      totalExpenses: 3_000,
      categories: [{ id: 1, name: "Food", groupName: "Living", costType: "variable" }],
      allocationMap: new Map([[1, 5_000]]),
      carriedInMap: new Map(),
      expenses: [{ userId: 1, categoryId: 1, amount: 3_000 }],
      spentByCategory: { 1: 3_000 },
    });

    expect(overview.balance).toBe(expected.balance);
    expect(overview.totalAllocated).toBe(expected.totalAllocated);
    expect(overview.unallocated).toBe(expected.unallocated);
    expect(overview.isBalanced).toBe(expected.isBalanced);
    expect(overview.categories).toEqual(expected.categoryRows);
  });

  it("isOverspent is true when spent > allocated", async () => {
    const { getBudgetRepository, getCategoryRepository } = await import("@/lib/repositories");

    vi.mocked(getCategoryRepository).mockReturnValue({
      findAll: vi.fn().mockResolvedValue([
        { id: 1, name: "Food", groupName: "Living", costType: "variable", defaultAmount: null },
      ]),
    } as never);

    vi.mocked(getBudgetRepository).mockReturnValue({
      getAllocationsForMonths: vi.fn().mockResolvedValue([
        { categoryId: 1, month: "2024-03", allocatedAmount: 2_000 },
      ]),
      getAllocationsForMonth: vi.fn().mockResolvedValue([
        { categoryId: 1, allocatedAmount: 2_000 },
      ]),
      getTransfersForMonth: vi.fn().mockResolvedValue([]),
      getCarriedInForMonth: vi.fn().mockResolvedValue(new Map()),
      setCarriedIn: vi.fn().mockResolvedValue(undefined),
      getMonthOpenState: vi.fn().mockResolvedValue(null),
      recordMonthOpen: vi.fn().mockResolvedValue(undefined),
      upsertAllocation: vi.fn().mockResolvedValue(undefined),
    } as never);

    const { getIncomeRepository, getExpenseRepository } = await import("@/lib/repositories");
    vi.mocked(getIncomeRepository).mockReturnValue({
      findByMonth: vi.fn().mockResolvedValue([{ userId: 1, amount: 10_000 }]),
    } as never);
    vi.mocked(getExpenseRepository).mockReturnValue({
      findByMonth: vi.fn().mockResolvedValue([
        { id: 1, userId: 1, categoryId: 1, amount: 2_500, date: "2024-03-01" },
      ]),
    } as never);

    const budgetService = new BudgetService();
    const overview = await budgetService.getOverview("2024-03", 1);

    const row = overview.categories[0];
    expect(row.remaining).toBe(2_000 - 2_500);
    expect(row.isOverspent).toBe(true);
  });

  it("unallocated = totalIncome - totalAllocated", async () => {
    const { getBudgetRepository, getCategoryRepository } = await import("@/lib/repositories");

    vi.mocked(getCategoryRepository).mockReturnValue({
      findAll: vi.fn().mockResolvedValue([
        { id: 1, name: "Food", groupName: "Living", costType: "variable", defaultAmount: null },
        { id: 2, name: "Rent", groupName: "Living", costType: "fixed", defaultAmount: null },
      ]),
    } as never);

    vi.mocked(getBudgetRepository).mockReturnValue({
      getAllocationsForMonths: vi.fn().mockResolvedValue([
        { categoryId: 1, month: "2024-03", allocatedAmount: 3_000 },
        { categoryId: 2, month: "2024-03", allocatedAmount: 7_000 },
      ]),
      getAllocationsForMonth: vi.fn().mockResolvedValue([
        { categoryId: 1, allocatedAmount: 3_000 },
        { categoryId: 2, allocatedAmount: 7_000 },
      ]),
      getTransfersForMonth: vi.fn().mockResolvedValue([]),
      getCarriedInForMonth: vi.fn().mockResolvedValue(new Map()),
      setCarriedIn: vi.fn().mockResolvedValue(undefined),
      getMonthOpenState: vi.fn().mockResolvedValue(null),
      recordMonthOpen: vi.fn().mockResolvedValue(undefined),
      upsertAllocation: vi.fn().mockResolvedValue(undefined),
    } as never);

    const { getIncomeRepository, getExpenseRepository } = await import("@/lib/repositories");
    vi.mocked(getIncomeRepository).mockReturnValue({
      findByMonth: vi.fn().mockResolvedValue([{ userId: 1, amount: 15_000 }]),
    } as never);
    vi.mocked(getExpenseRepository).mockReturnValue({
      findByMonth: vi.fn().mockResolvedValue([]),
    } as never);

    const budgetService = new BudgetService();
    const overview = await budgetService.getOverview("2024-03", 1);

    expect(overview.totalAllocated).toBe(3_000 + 7_000);
    expect(overview.unallocated).toBe(15_000 - 10_000);
    expect(overview.isBalanced).toBe(false);
  });
});

describe("summary calculations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("netPosition = totalIncome - totalExpenses", async () => {
    const { getIncomeRepository, getBudgetRepository } = await import("@/lib/repositories");
    vi.mocked(getIncomeRepository).mockReturnValue({
      findByMonth: vi.fn().mockResolvedValue([
        { userId: 1, amount: 30_000 },
      ]),
    } as never);
    vi.mocked(getBudgetRepository).mockReturnValue({
      getAllocationsForMonth: vi.fn().mockResolvedValue([]),
    } as never);
    vi.mocked(await import("@/lib/repositories")).getExpenseRepository = vi.fn().mockReturnValue({
      findByMonth: vi.fn().mockResolvedValue([
        { id: 1, userId: 1, categoryId: 1, amount: 22_000, date: "2024-03-01" },
      ]),
    }) as never;

    const summaryService = new SummaryService();
    const snapshot = await summaryService.getMonthlySnapshot("2024-03", 1);

    expect(snapshot.totalIncome).toBe(30_000);
    expect(snapshot.totalExpenses).toBe(22_000);
    expect(snapshot.netPosition).toBe(30_000 - 22_000);
  });

  it("adherencePct = (spent / assigned) * 100 when assigned > 0", async () => {
    const { getIncomeRepository, getBudgetRepository } = await import("@/lib/repositories");
    vi.mocked(getIncomeRepository).mockReturnValue({
      findByMonth: vi.fn().mockResolvedValue([{ userId: 1, amount: 10_000 }]),
    } as never);
    vi.mocked(getBudgetRepository).mockReturnValue({
      getAllocationsForMonth: vi.fn().mockResolvedValue([
        { categoryId: 1, allocatedAmount: 4_000 },
      ]),
    } as never);
    vi.mocked(await import("@/lib/repositories")).getExpenseRepository = vi.fn().mockReturnValue({
      findByMonth: vi.fn().mockResolvedValue([
        { id: 1, userId: 1, categoryId: 1, amount: 3_000, date: "2024-03-01" },
      ]),
    }) as never;
    vi.mocked(await import("@/lib/repositories")).getCategoryRepository = vi.fn().mockReturnValue({
      findAll: vi.fn().mockResolvedValue([
        { id: 1, name: "Food", groupName: "Living", costType: "variable", defaultAmount: null },
      ]),
    }) as never;

    const summaryService = new SummaryService();
    const snapshot = await summaryService.getMonthlySnapshot("2024-03", 1);

    const adherence = snapshot.budgetAdherence.find((a) => a.categoryName === "Food");
    expect(adherence).toBeDefined();
    expect(adherence!.assigned).toBe(4_000);
    expect(adherence!.spent).toBe(3_000);
    expect(adherence!.adherencePct).toBe((3_000 / 4_000) * 100);

    const expected = calculateMonthlySnapshotArithmetic({
      month: "2024-03",
      incomeEntries: [{ userId: 1, amount: 10_000 }],
      totalExpenses: 3_000,
      spentByCategory: { 1: 3_000 },
      allocations: [{ categoryId: 1, allocatedAmount: 4_000 }],
      categoryIdToName: new Map([[1, "Food"]]),
      expensesByUser: { 1: 3_000 },
    });

    expect(snapshot.netPosition).toBe(expected.netPosition);
    expect(snapshot.budgetAdherence).toEqual(expected.budgetAdherence);
    expect(snapshot.incomeByUser).toEqual(expected.incomeByUser);
  });
});
