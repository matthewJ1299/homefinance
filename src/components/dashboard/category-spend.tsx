import Link from "next/link";
import { formatRand } from "@/lib/utils/currency";
import { Card } from "@/components/ui/card";
import { SectionHeader } from "@/components/ui/section-header";

export interface CategorySpendRow {
  categoryId: number;
  categoryName: string;
  spent: number;
}

/**
 * Tracker-mode counterpart to `CategoryRemaining`: categorized actuals with no
 * envelope layer. Budgeting is the assignment layer on top of this -- turn it
 * off and the spend-by-category view is what stays. Bars are relative to the
 * biggest spender, so they read as "where it went" rather than "how much of a
 * target".
 */
export function CategorySpend({
  categories,
  showCount = 5,
}: {
  categories: CategorySpendRow[];
  showCount?: number;
}) {
  const withSpend = categories.filter((c) => c.spent > 0).sort((a, b) => b.spent - a.spent);
  const max = withSpend[0]?.spent ?? 0;

  if (withSpend.length === 0) return null;

  return (
    <Card className="rounded-3xl px-[1.125rem] pb-2 pt-4">
      <SectionHeader
        title="Where it went this month"
        className="mb-1"
        action={
          <Link href="/expenses" className="-my-2 inline-flex min-h-11 items-center px-1 text-sm font-semibold text-primary">
            All {withSpend.length}
          </Link>
        }
      />
      <ul className="divide-y">
        {withSpend.slice(0, showCount).map((c) => (
          <li key={c.categoryId} className="space-y-2 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate">{c.categoryName}</span>
              <span className="shrink-0 font-semibold tabular-nums">{formatRand(c.spent)}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${max > 0 ? Math.min(100, (c.spent / max) * 100) : 0}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
