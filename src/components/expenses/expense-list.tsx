import type { ExpenseWithDetails } from "@/lib/types";
import type { Category } from "@/lib/types";
import { ExpenseItem } from "./expense-item";
import { format } from "date-fns";
import { cn } from "@/lib/utils";

interface ExpenseListProps {
  expenses: ExpenseWithDetails[];
  showOwner?: boolean;
  categories?: Category[];
  otherUserName?: string;
  className?: string;
  /** Puts each day on its own card. Leave off inside something that is already a card. */
  grouped?: boolean;
  onOptimisticRemoveExpense?: (expense: ExpenseWithDetails) => () => void;
  onOptimisticUpsertExpense?: (next: ExpenseWithDetails) => () => void;
}

export function ExpenseList({
  expenses,
  showOwner = false,
  categories = [],
  otherUserName,
  className,
  grouped = false,
  onOptimisticRemoveExpense,
  onOptimisticUpsertExpense,
}: ExpenseListProps) {
  const byDate = expenses.reduce<Record<string, ExpenseWithDetails[]>>((acc, e) => {
    (acc[e.date] ??= []).push(e);
    return acc;
  }, {});
  const dates = Object.keys(byDate).sort((a, b) => b.localeCompare(a));

  if (dates.length === 0) {
    return (
      <p className="text-muted-foreground text-sm py-6 text-center" role="status">
        No expenses this month.
      </p>
    );
  }

  return (
    <div className={className ?? ""}>
      {dates.map((date) => (
        <div key={date} className="mb-4">
          <h3
            className={cn(
              "mb-2 text-muted-foreground",
              grouped ? "px-1 text-sm font-semibold" : "text-xs font-medium"
            )}
          >
            {format(new Date(date + "T12:00:00"), "EEEE, d MMMM")}
          </h3>
          <div className={cn(grouped && "rounded-3xl bg-card px-5 py-1.5 shadow-sm")}>
            {byDate[date].map((expense) => (
              <ExpenseItem
                key={expense.id}
                expense={expense}
                showOwner={showOwner}
                categories={categories}
                otherUserName={otherUserName}
                onOptimisticRemoveExpense={onOptimisticRemoveExpense}
                onOptimisticUpsertExpense={onOptimisticUpsertExpense}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
