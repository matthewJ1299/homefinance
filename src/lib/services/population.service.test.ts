import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/repositories", () => ({}));
vi.mock("@/lib/services/expense.service", () => ({ ExpenseService: class {} }));
vi.mock("@/lib/services/income.service", () => ({ IncomeService: class {} }));

import { firstRecurringDate, rescheduledDate } from "./population.service";

describe("when a regular bill or income is next due", () => {
  it("starts this month if the day is still ahead, and today counts", () => {
    expect(firstRecurringDate("2026-03-10", 25)).toBe("2026-03-25");
    expect(firstRecurringDate("2026-03-25", 25)).toBe("2026-03-25");
    expect(firstRecurringDate("2026-03-26", 25)).toBe("2026-04-25");
  });

  it("uses the last day of a shorter month", () => {
    expect(firstRecurringDate("2026-02-10", 31)).toBe("2026-02-28");
  });

  it("waits a month when this month's was entered by hand", () => {
    expect(firstRecurringDate("2026-03-10", 25, "2026-03-25")).toBe("2026-04-25");
    expect(firstRecurringDate("2026-03-24", 25, "2026-03-24")).toBe("2026-04-25");
  });

  it("does not record a second one when the day changes after this month's", () => {
    // Due on the 1st, already recorded for March, moved to the 25th on March 10.
    expect(rescheduledDate("2026-03-10", 25, "2026-04-01")).toBe("2026-04-25");
    // Not recorded yet, so it just moves.
    expect(rescheduledDate("2026-03-10", 28, "2026-03-25")).toBe("2026-03-28");
    expect(rescheduledDate("2026-03-10", 5, "2026-03-25")).toBe("2026-04-05");
  });
});
