"use client";

import { useState, useMemo, useEffect, useCallback, useId } from "react";
import type { ExpenseWithDetails, AccountType } from "@/lib/types";
import type { IncomeEntry } from "@/lib/repositories/interfaces/income.repository";
import type { Category, SplitGroup } from "@/lib/types";
import type { UserSummary } from "@/lib/repositories/interfaces/user.repository";
import { INCOME_KINDS, type IncomeKind } from "@/lib/types/income-type";
import { ExpenseList } from "./expense-list";
import { IncomeList } from "@/components/income/income-list";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAddSheet } from "@/components/add/add-sheet-context";
import { formatRand, fromMinorUnits } from "@/lib/utils/currency";
import { parseAccountsApiPayload } from "@/lib/utils/accounts-api";
import { usePropSyncedState } from "@/hooks/use-prop-synced-state";

interface ExpensesPageClientProps {
  month: string;
  currentUserId: number;
  users: UserSummary[];
  categories: Category[];
  splitGroups?: SplitGroup[];
  expenses: ExpenseWithDetails[];
  incomeEntries: IncomeEntry[];
  /** Preselects the income filter, so /income can redirect here. */
  initialType?: "all" | "expense" | "income";
}

function sumAmount(items: { amount: number }[]): number {
  return items.reduce((s, e) => s + e.amount, 0);
}

const filterClass =
  "min-h-11 min-w-0 max-w-full cursor-pointer rounded-full border border-border bg-card px-3.5 text-sm";

export function ExpensesPageClient({
  month,
  currentUserId,
  users,
  categories,
  splitGroups = [],
  expenses,
  incomeEntries,
  initialType = "all",
}: ExpensesPageClientProps) {
  const searchFieldId = useId();
  // The my/theirs/combined toggle is gone: you see your own rows plus rows on
  // shared accounts, which is the honest answer to "whose money is this?".
  const addSheet = useAddSheet();
  const [typeFilter, setTypeFilter] = useState(initialType);
  const [incomeKind, setIncomeKind] = useState<IncomeKind | "all">("all");
  const [accountId, setAccountId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [expensesState, setExpensesState] = usePropSyncedState(expenses);
  const currentUserName = users.find((u) => u.id === currentUserId)?.name ?? "You";
  const [accounts, setAccounts] = useState<
    Array<{ id: number; name: string; type: AccountType }>
  >([]);

  useEffect(() => {
    fetch("/api/accounts")
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => {
        const { accounts: list } = parseAccountsApiPayload(data);
        setAccounts(list);
      });
  }, []);

  function filterByAccount<T extends { accountId?: number | null }>(
    items: T[],
    selectedAccountId: number | null
  ): T[] {
    if (selectedAccountId == null || selectedAccountId === 0) return items;
    return items.filter(
      (e) => e.accountId != null && Number(e.accountId) === selectedAccountId
    );
  }

  function filterByCategory<T extends { categoryId: number }>(
    items: T[],
    selectedCategoryId: number | null
  ): T[] {
    if (selectedCategoryId == null || selectedCategoryId === 0) return items;
    return items.filter((e) => e.categoryId === selectedCategoryId);
  }

  const filteredExpenses = useMemo(() => {
    if (typeFilter === "income") return [];
    const byAccount = filterByAccount(expensesState, accountId);
    return filterByCategory(byAccount, categoryId);
  }, [expensesState, typeFilter, accountId, categoryId]);

  const searchFilteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return filteredExpenses;
    return filteredExpenses.filter((e) => {
      const hay = [
        e.note,
        e.categoryName,
        e.userName,
        e.date,
        String(fromMinorUnits(e.amount)),
        String(e.amount),
      ]
        .map((x) => String(x ?? "").toLowerCase())
        .join(" ");
      return hay.includes(q);
    });
  }, [filteredExpenses, searchQuery]);
  const filteredIncome = useMemo(() => {
    if (typeFilter === "expense") return [];
    if (incomeKind === "all") return incomeEntries;
    return incomeEntries.filter((i) => i.incomeKind === incomeKind);
  }, [incomeEntries, typeFilter, incomeKind]);
  const expenseTotal = useMemo(() => sumAmount(filteredExpenses), [filteredExpenses]);
  const incomeTotal = useMemo(() => sumAmount(filteredIncome), [filteredIncome]);
  // Your own share of what you paid, which is the figure Home and Budget use.
  const ownShareTotal = useMemo(
    () =>
      filteredExpenses
        .filter((e) => e.userId === currentUserId)
        .reduce((sum, e) => sum + (e.myShare ?? e.amount), 0),
    [filteredExpenses, currentUserId]
  );
  const showsShare = typeFilter !== "income" && ownShareTotal !== expenseTotal;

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

  const optimisticReplaceExpenseId = useCallback(
    (tempId: number, realId: number) => {
      setExpensesState((prev) =>
        prev.map((e) => (e.id === tempId ? { ...e, id: realId } : e))
      );
    },
    [setExpensesState]
  );

  const optimisticRemoveExpense = useCallback(
    (expense: ExpenseWithDetails) => {
      const snapshot = expensesState;
      setExpensesState((prev) => prev.filter((e) => e.id !== expense.id));
      return () => setExpensesState(snapshot);
    },
    [expensesState, setExpensesState]
  );

  return (
    <div className="flex flex-col gap-6">
      <Card className="rounded-3xl p-5">
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          {[
            { label: "Money in", value: incomeTotal },
            { label: "Money out", value: expenseTotal },
            ...(showsShare ? [{ label: "Your share of that", value: ownShareTotal }] : []),
          ].map((figure) => (
            <div key={figure.label}>
              <dt className="text-sm text-muted-foreground">{figure.label}</dt>
              <dd className="text-xl font-semibold tabular-nums">{formatRand(figure.value)}</dd>
            </div>
          ))}
        </dl>
        {showsShare ? (
          <p className="mt-2 text-sm text-muted-foreground">
            This page lists full amounts. Home and Budget count your share only.
          </p>
        ) : null}
      </Card>

      <div className="flex flex-col gap-3">
        <div>
          <label htmlFor={searchFieldId} className="sr-only">
            Search
          </label>
          <Input
            id={searchFieldId}
            type="search"
            enterKeyHint="search"
            placeholder="Search notes, categories, people, amounts"
            className="rounded-full bg-card px-4"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", "expense", "income"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              aria-pressed={typeFilter === t}
              className={`min-h-11 rounded-full px-4 text-sm font-semibold cursor-pointer ${
                typeFilter === t ? "bg-emphasis text-emphasis-foreground" : "bg-card text-foreground"
              }`}
            >
              {t === "all" ? "Everything" : t === "expense" ? "Money out" : "Money in"}
            </button>
          ))}
          {typeFilter === "income" ? (
            <select
              value={incomeKind}
              onChange={(ev) => setIncomeKind(ev.target.value as IncomeKind | "all")}
              aria-label="Income type"
              className={filterClass}
            >
              <option value="all">All types</option>
              {INCOME_KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </select>
          ) : null}
          {typeFilter !== "income" && categories.length > 0 ? (
            <select
              aria-label="Category"
              className={filterClass}
              value={categoryId ?? ""}
              onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          ) : null}
          {typeFilter !== "income" && accounts.length > 0 ? (
            <select
              aria-label="Account"
              className={filterClass}
              value={accountId ?? ""}
              onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">All accounts</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          ) : null}
        </div>
        {/* One entry surface. The old inline form split with one other person
            and could not express a 3-person spend at all. Phones have the
            centre button in the menu bar for this. */}
        <Button
          type="button"
          onClick={() => addSheet?.open()}
          disabled={!addSheet}
          className="hidden h-11 self-start rounded-full px-5 md:inline-flex"
        >
          Add a spend
        </Button>
      </div>
      {/* Money in and money out in one list, which is the point of folding
          /income into this page. Without this the income filter showed a total
          and nothing to look at. */}
      {typeFilter !== "income" ? (
        <ExpenseList
          expenses={searchFilteredExpenses}
          showOwner
          grouped
          categories={categories}
          otherUserName={users.find((u) => u.id !== currentUserId)?.name}
          onOptimisticRemoveExpense={optimisticRemoveExpense}
          onOptimisticUpsertExpense={optimisticUpsertExpense}
        />
      ) : null}
      {typeFilter !== "expense" ? (
        <section className="space-y-2">
          {typeFilter === "all" ? (
            <h2 className="px-1 text-lg font-semibold tracking-tight">Money in</h2>
          ) : null}
          <Card className="rounded-3xl px-5 py-1">
            <IncomeList entries={filteredIncome} />
          </Card>
        </section>
      ) : null}
    </div>
  );
}
