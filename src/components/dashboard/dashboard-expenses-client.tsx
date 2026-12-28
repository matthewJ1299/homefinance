"use client";

import Link from "next/link";
import { useCallback, useMemo } from "react";
import type { Category, ExpenseWithDetails, SplitGroup } from "@/lib/types";
import type { IncomeEntry } from "@/lib/repositories/interfaces/income.repository";
import type { CategoryBudgetHint } from "@/components/expenses/category-picker";
import { usePropSyncedState } from "@/hooks/use-prop-synced-state";
import { WhenDashboardTileEnabled } from "@/components/dashboard/when-dashboard-tile-enabled";
import { HomeQuickAddLauncher } from "@/components/dashboard/home-quick-add-launcher";
import { DashboardRecentTransactionsList } from "@/components/dashboard/dashboard-recent-transactions-list";
import { buildRecentMergedByDate } from "@/lib/utils/dashboard-recent-transactions";
import { Card } from "@/components/ui/card";
import { SectionHeader } from "@/components/ui/section-header";
import { formatRand } from "@/lib/utils/currency";

export function DashboardExpensesClient({
  userId,
  month,
  monthLabelPretty,
  categories,
  otherUserName,
  primaryAccountId,
  initialExpenses,
  incomeEntries,
  mergedTransactionsDisplayLimit,
}: {
  userId: number;
  month: string;
  monthLabelPretty: string;
  categories: Category[];
  otherUserName?: string;
  primaryAccountId?: number | null;
  initialExpenses: ExpenseWithDetails[];
  incomeEntries: IncomeEntry[];
  mergedTransactionsDisplayLimit: number;
}) {
  const [expensesState, setExpensesState] = usePropSyncedState(initialExpenses);

  const optimisticUpsertExpense = useCallback(
    (next: ExpenseWithDetails) => {
      const snapshot = expensesState;
      setExpensesState((prev) => {
        const idx = prev.findIndex((e) => e.id === next.id);
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = next;
          return copy;
        }
        return [next, ...prev];
      });
      return () => setExpensesState(snapshot);
    },
    [expensesState, setExpensesState]
  );

  const optimisticRemoveExpense = useCallback(
    (expense: ExpenseWithDetails) => {
      const snapshot = expensesState;
      setExpensesState((prev) => prev.filter((e) => e.id !== expense.id));
      return () => setExpensesState(snapshot);
    },
    [expensesState, setExpensesState]
  );

  const merged = useMemo(
    () =>
      buildRecentMergedByDate(
        expensesState,
        incomeEntries,
        primaryAccountId,
        mergedTransactionsDisplayLimit
      ),
    [expensesState, incomeEntries, primaryAccountId, mergedTransactionsDisplayLimit]
  );

  return (
    <>
      {/* Phones have the same thing as the centre button in the bottom bar. */}
      <WhenDashboardTileEnabled tile="quickAdd">
        <div className="hidden md:block">
          <HomeQuickAddLauncher />
        </div>
      </WhenDashboardTileEnabled>

      <WhenDashboardTileEnabled tile="transactions">
        <Card className="rounded-3xl px-[1.125rem] pb-3 pt-4">
          <SectionHeader
            title="Recent transactions"
            action={
              <Link
                href={`/expenses?month=${encodeURIComponent(month)}`}
                className="text-sm font-semibold text-primary"
              >
                View more
              </Link>
            }
          />
          <p className="mb-3 text-sm tabular-nums text-muted-foreground">
            {monthLabelPretty}: {formatRand(merged.incomeSumMinor)} in, {formatRand(merged.expenseSumMinor)} out
          </p>
          <DashboardRecentTransactionsList
            byDate={merged.byDate}
            dates={merged.dates}
            categories={categories}
            otherUserName={otherUserName}
            onOptimisticRemoveExpense={optimisticRemoveExpense}
            onOptimisticUpsertExpense={optimisticUpsertExpense}
          />
        </Card>
      </WhenDashboardTileEnabled>
    </>
  );
}
