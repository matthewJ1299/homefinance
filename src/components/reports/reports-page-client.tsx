"use client";

import { format, parseISO } from "date-fns";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/ui/section-header";
import { formatRand } from "@/lib/utils/currency";
import { formatMonth } from "@/lib/utils/date";
import type {
  BudgetAccuracyRow,
  CategoryTotalRow,
  MonthlyInOutRow,
  MortgageSplitRow,
} from "@/lib/services/report.service";

type Tab = "overview" | "categories" | "accuracy" | "house";

const TABS: Array<{ key: Tab; label: string }> = [
  { key: "overview", label: "Overview" },
  { key: "categories", label: "Categories" },
  { key: "accuracy", label: "Budget accuracy" },
  { key: "house", label: "The house" },
];

/** Bars only. A line implies a trend between points that months do not have. */
function InOutBars({ months, currentMonth }: { months: MonthlyInOutRow[]; currentMonth: string }) {
  const max = Math.max(1, ...months.map((m) => Math.max(m.incomeMinor, m.spentMinor)));
  return (
    <div className="overflow-x-auto">
      <div className="flex h-[132px] min-w-full items-end justify-between gap-1">
        {months.map((m) => {
          // The current month is dimmed: comparing a part-month against full
          // ones is the most common way a chart like this misleads.
          const isPartial = m.month === currentMonth;
          return (
            <div
              key={m.month}
              className={cn("flex flex-1 flex-col items-center gap-1.5", isPartial && "opacity-45")}
              title={`${formatMonth(m.month)} · in ${formatRand(m.incomeMinor)} · out ${formatRand(m.spentMinor)}`}
            >
              <div className="flex h-[120px] items-end gap-0.5">
                <div
                  className="w-[7px] rounded-t-sm bg-success"
                  style={{ height: `${(m.incomeMinor / max) * 120}px` }}
                />
                <div
                  className="w-[7px] rounded-t-sm bg-sun"
                  style={{ height: `${(m.spentMinor / max) * 120}px` }}
                />
              </div>
              <span className="text-[0.5625rem] font-semibold text-muted-foreground">
                {format(parseISO(`${m.month}-01`), "MMM")}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Bar({ pct, tone = "primary" }: { pct: number; tone?: "primary" | "destructive" }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
      <div
        className={cn("h-full rounded-full", tone === "destructive" ? "bg-destructive" : "bg-primary")}
        style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
      />
    </div>
  );
}

export function ReportsPageClient({
  months,
  categories,
  accuracy,
  mortgage,
  observations,
  currentMonth,
  periodLabel,
}: {
  months: MonthlyInOutRow[];
  categories: CategoryTotalRow[];
  accuracy: BudgetAccuracyRow[];
  mortgage: MortgageSplitRow[];
  observations: string[];
  currentMonth: string;
  periodLabel: string;
}) {
  const [tab, setTab] = useState<Tab>("overview");

  if (months.length === 0) {
    return (
      <EmptyState
        title="Nothing to report yet"
        message="Once you've logged a month or two, this is where the shape of it shows up."
      />
    );
  }

  const totalIn = months.reduce((s, m) => s + m.incomeMinor, 0);
  const totalOut = months.reduce((s, m) => s + m.spentMinor, 0);
  // A part month would drag the average down.
  const finished = months.filter((m) => m.month < currentMonth);
  const thisMonth = months.find((m) => m.month === currentMonth);
  const average = (pick: (m: MonthlyInOutRow) => number) =>
    Math.round(finished.reduce((sum, m) => sum + pick(m), 0) / Math.max(1, finished.length));
  // Twelve rows is a screenful; the tail becomes one row so the shares still
  // add to 100% and the list does not run off the bottom of a phone.
  const CATEGORY_ROWS = 12;
  const topCategories = categories.slice(0, CATEGORY_ROWS);
  const restCategories = categories.slice(CATEGORY_ROWS);
  const restTotal = restCategories.reduce((sum, c) => sum + c.totalMinor, 0);
  const restShare = restCategories.reduce((sum, c) => sum + c.share, 0);
  const maxCategory = Math.max(1, ...categories.map((c) => c.totalMinor));
  // Hoisted: this was recomputed inside the row map, once per bar.
  const mortgageWindow = mortgage.slice(0, 36);
  const mortgageMax = Math.max(
    1,
    ...mortgageWindow.map((x) => x.interestMinor + x.equityMinor)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "min-h-11 rounded-full border px-3.5 text-sm font-medium cursor-pointer",
              tab === t.key
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-muted text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Reports are per-user by design; the toggle that used to say so is
          gone, so the scope has to be stated. */}
      <p className="text-xs text-muted-foreground">Your own spending · {periodLabel}</p>

      {tab === "overview" ? (
        <section className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 lg:grid-cols-2">
          <Card className="rounded-2xl p-4 lg:col-span-2">
            <div className="flex flex-wrap justify-between gap-x-4 gap-y-1 pb-3 text-sm tabular-nums">
              <span>
                <span className="text-muted-foreground">In </span>
                <span className="font-semibold text-success">{formatRand(totalIn)}</span>
              </span>
              <span>
                <span className="text-muted-foreground">Out </span>
                <span className="font-semibold">{formatRand(totalOut)}</span>
              </span>
              <span>
                <span className="text-muted-foreground">Kept </span>
                <span
                  className={cn(
                    "font-semibold",
                    totalIn - totalOut < 0 && "text-destructive"
                  )}
                >
                  {formatRand(totalIn - totalOut)}
                </span>
              </span>
            </div>
            <InOutBars months={months} currentMonth={currentMonth} />
            {/* `title` tooltips do not exist on touch, and this is a phone app:
                the colours and the faded bar had to be said in words. */}
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 pt-2 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-success" /> Money in
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-sm bg-sun" /> Money out
              </span>
              <span>The faded month is still running.</span>
            </div>
          </Card>

          {finished.length > 0 ? (
            <Card className="rounded-2xl p-4">
              <h2 className="text-lg font-semibold tracking-tight">Your usual month</h2>
              <p className="text-sm text-muted-foreground">
                {finished.length === 1
                  ? `From ${formatMonth(finished[0].month)}, your only finished month so far.`
                  : `The average of ${finished.length} finished months.`}
              </p>
              <dl className="mt-2">
                {[
                  { label: "Comes in", value: average((m) => m.incomeMinor) },
                  { label: "Goes out", value: average((m) => m.spentMinor) },
                  { label: "Kept", value: average((m) => m.incomeMinor - m.spentMinor) },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex flex-wrap justify-between gap-x-3 border-b border-border/50 py-2.5 last:border-0"
                  >
                    <dt>{row.label}</dt>
                    <dd
                      className={cn(
                        "font-semibold tabular-nums",
                        row.value < 0 && "text-destructive"
                      )}
                    >
                      {formatRand(row.value)}
                    </dd>
                  </div>
                ))}
              </dl>
              {thisMonth ? (
                <p className="mt-1 text-sm text-muted-foreground">
                  {formatMonth(thisMonth.month)} so far: {formatRand(thisMonth.spentMinor)} out.
                </p>
              ) : null}
            </Card>
          ) : null}

          {categories.length > 0 ? (
            <Card className="rounded-2xl p-4">
              <SectionHeader
                title="Where most of it goes"
                action={
                  <button
                    type="button"
                    onClick={() => setTab("categories")}
                    className="-my-2 inline-flex min-h-11 cursor-pointer items-center px-1 text-sm font-semibold text-primary"
                  >
                    See all
                  </button>
                }
              />
              <ul className="mt-1">
                {categories.slice(0, 5).map((c) => (
                  <li key={c.categoryId} className="space-y-1.5 py-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span>{c.name}</span>
                      <span className="font-semibold tabular-nums">{formatRand(c.totalMinor)}</span>
                    </div>
                    <Bar pct={(c.totalMinor / maxCategory) * 100} />
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {observations.length > 0 ? (
            <Card className="rounded-2xl border-success/35 bg-success-surface p-4 lg:col-span-2">
              <p className="text-[0.8125rem] font-semibold text-success">Worth doing</p>
              <ul className="mt-1.5 space-y-1 text-sm">
                {observations.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            </Card>
          ) : null}
        </section>
      ) : null}

      {tab === "categories" ? (
        <section className="space-y-2.5">
          <SectionHeader title="Where it went" />
          <Card className="rounded-2xl px-3.5 py-1.5">
            {topCategories.map((c) => (
              <div key={c.categoryId} className="space-y-1.5 border-b border-border/50 py-3 last:border-0">
                <div className="flex items-baseline justify-between gap-2.5">
                  <span className="min-w-0 truncate text-sm font-medium">{c.name}</span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {formatRand(c.totalMinor)}
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                      {Math.round(c.share * 100)}%
                    </span>
                  </span>
                </div>
                <Bar pct={(c.totalMinor / maxCategory) * 100} />
              </div>
            ))}
            {restCategories.length > 0 ? (
              <div className="space-y-1.5 border-b border-border/50 py-3 last:border-0">
                <div className="flex items-baseline justify-between gap-2.5">
                  <span className="min-w-0 truncate text-sm font-medium text-muted-foreground">
                    Everything else ({restCategories.length})
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {formatRand(restTotal)}
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                      {Math.round(restShare * 100)}%
                    </span>
                  </span>
                </div>
                <Bar pct={(restTotal / maxCategory) * 100} />
              </div>
            ) : null}
          </Card>
        </section>
      ) : null}

      {tab === "accuracy" ? (
        <section className="space-y-2.5">
          <SectionHeader title="Assigned versus actual" />
          <Card className="rounded-2xl px-3.5 py-1.5">
            {accuracy.map((r) => {
              const over = r.deltaMinor < 0;
              const cap = Math.max(r.assignedMinor, r.spentMinor, 1);
              return (
                <div key={r.categoryId} className="space-y-1.5 border-b border-border/50 py-3 last:border-0">
                  <div className="flex items-baseline justify-between gap-2.5">
                    <div className="min-w-0">
                      <span className="text-sm font-medium">{r.name}</span>
                      <span className="block text-[0.6875rem] text-muted-foreground tabular-nums">
                        {formatRand(r.spentMinor)} spent of {formatRand(r.assignedMinor)} assigned
                      </span>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 text-sm font-semibold tabular-nums",
                        over ? "text-destructive" : "text-primary"
                      )}
                    >
                      {formatRand(Math.abs(r.deltaMinor))} {over ? "over" : "spare"}
                    </span>
                  </div>
                  <Bar pct={(r.spentMinor / cap) * 100} tone={over ? "destructive" : "primary"} />
                </div>
              );
            })}
          </Card>
        </section>
      ) : null}

      {tab === "house" ? (
        <section className="space-y-2.5">
          <SectionHeader title="Interest versus equity" />
          {mortgage.length === 0 ? (
            <EmptyState
              title="No bond set up"
              message="Add the house on the Mortgage page and this fills in."
            />
          ) : (
            <Card className="rounded-2xl p-4">
              <div className="overflow-x-auto">
                <div className="flex h-[132px] min-w-full items-end justify-between gap-1">
                  {mortgageWindow.map((m) => {
                    return (
                      <div
                        key={m.month}
                        className="flex flex-1 flex-col items-center gap-1.5"
                        title={`${m.month} · interest ${formatRand(m.interestMinor)} · equity ${formatRand(m.equityMinor)}`}
                      >
                        <div className="flex h-[120px] items-end gap-0.5">
                          <div
                            className="w-[7px] rounded-t-sm bg-destructive"
                            style={{ height: `${(m.interestMinor / mortgageMax) * 120}px` }}
                          />
                          <div
                            className="w-[7px] rounded-t-sm bg-success"
                            style={{ height: `${(m.equityMinor / mortgageMax) * 120}px` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              <p className="pt-2 text-xs text-muted-foreground">
                Red is interest, green is what you actually own. The green grows.
              </p>
            </Card>
          )}
        </section>
      ) : null}
    </div>
  );
}
