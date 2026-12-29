import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatRand } from "@/lib/utils/currency";
import { Card } from "@/components/ui/card";
import { Ring } from "@/components/ui/ring";
import { SectionHeader } from "@/components/ui/section-header";

export interface CategoryRemainingRow {
  categoryId: number;
  categoryName: string;
  available: number;
  assigned: number;
  carriedIn: number;
  spent: number;
  rollover: boolean;
  groupName: string;
}

export function CategoryRemaining({
  categories,
  showCount = 5,
}: {
  categories: CategoryRemainingRow[];
  showCount?: number;
}) {
  // Most useful first: what's over, then what's tight, then the rest.
  const ordered = [...categories].sort((a, b) => {
    if (a.available < 0 !== b.available < 0) return a.available < 0 ? -1 : 1;
    const capA = a.assigned + a.carriedIn;
    const capB = b.assigned + b.carriedIn;
    return (capA ? a.available / capA : 1) - (capB ? b.available / capB : 1);
  });

  return (
    <Card className="rounded-3xl px-[1.125rem] pb-1.5 pt-4">
      <SectionHeader
        title="Categories"
        className="mb-1"
        action={
          <Link href="/budget" className="-my-2 inline-flex min-h-11 items-center px-1 text-sm font-semibold text-primary">
            All {categories.length}
          </Link>
        }
      />
      <ul className="divide-y">
        {ordered.slice(0, showCount).map((c) => {
          const cap = c.assigned + c.carriedIn;
          const isOver = c.available < 0;
          // "saved" instead of "left" for sinking funds. R3 600 *left* in Car
          // service sounds like budget you failed to spend; R3 600 *saved* is
          // the thing you are pleased about.
          const isSaving = c.groupName === "Saving up" || (c.carriedIn > 0 && c.spent === 0);
          return (
            <li key={c.categoryId} className="flex min-h-[3.625rem] flex-wrap items-center gap-x-3.5 gap-y-1 py-2">
              <Ring pct={cap > 0 ? (c.spent / cap) * 100 : 0} over={isOver} />
              <span className="min-w-[6rem] flex-1">
                <span className="block truncate">{c.categoryName}</span>
                {c.carriedIn > 0 ? (
                  <span className="block text-xs text-muted-foreground">
                    {formatRand(c.carriedIn)} carried over
                  </span>
                ) : null}
              </span>
              <span className={cn("ml-auto font-semibold tabular-nums", isOver && "text-destructive")}>
                {isOver
                  ? `${formatRand(Math.abs(c.available))} over`
                  : `${formatRand(c.available)} ${isSaving ? "saved" : "left"}`}
              </span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
