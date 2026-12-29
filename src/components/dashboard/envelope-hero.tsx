"use client";

import { cn } from "@/lib/utils";
import { formatRand } from "@/lib/utils/currency";
import { MoneyPlant } from "@/components/illustrations";

interface EnvelopeHeroProps {
  envelopeLeft: number;
  envelopeTotal: number;
  spent: number;
  daysLeft: number;
  /** "25 Aug – 24 Sep". */
  periodLabel: string;
  /** How far through the budget period today is, 0-100. */
  elapsedPct: number;
  owedToYou: number;
  onBreakdown: () => void;
  /** They started budgeting near the end of this month, so a daily figure means nothing. */
  isShortFirstMonth?: boolean;
  hasHousemates?: boolean;
}

export function EnvelopeHero({
  envelopeLeft,
  envelopeTotal,
  spent,
  daysLeft,
  periodLabel,
  elapsedPct,
  owedToYou,
  onBreakdown,
  isShortFirstMonth = false,
  hasHousemates = false,
}: EnvelopeHeroProps) {
  const perDay = daysLeft > 0 ? Math.round(envelopeLeft / daysLeft) : envelopeLeft;
  const usedPct = envelopeTotal > 0 ? Math.min(100, (spent / envelopeTotal) * 100) : 0;
  const isNegative = envelopeLeft < 0;
  const figure = formatRand(envelopeLeft);

  return (
    <section className="relative overflow-hidden rounded-3xl bg-hero p-5 text-hero-foreground">
      <MoneyPlant className="absolute right-1.5 top-2.5 h-28 w-28" />
      <h2 className="font-sans text-base font-medium">Left to spend</h2>

      <p
        className={cn(
          "mt-1.5 whitespace-nowrap pr-24 font-display font-semibold leading-none tracking-tight tabular-nums",
          figure.length > 11 ? "text-[clamp(1.75rem,8.5vw,3.25rem)]" : "text-[clamp(2.25rem,11vw,3.25rem)]"
        )}
      >
        {figure}
      </p>

      {/* A negative figure changes the sentence, not just the colour: "R -1 200 a
          day" is nonsense. */}
      <p className="mt-3 pr-24 text-[0.95rem] leading-snug">
        {isNegative ? (
          <>
            {envelopeTotal > 0
              ? "You've spent more than you budgeted. "
              : "You've spent this much without a budget for it. "}
            <strong>Fix it below.</strong>
          </>
        ) : isShortFirstMonth ? (
          <>
            Your first month ends in {daysLeft} {daysLeft === 1 ? "day" : "days"}. What you
            don&apos;t use stays in its category.
          </>
        ) : (
          <>
            About <strong>{formatRand(perDay)} a day</strong> for the {daysLeft} days left.
          </>
        )}
      </p>

      <div className="relative mt-4 h-3 rounded-full bg-hero-track">
        <div
          className={cn(
            "h-full rounded-full transition-all",
            // Changes only when spending is 10+ points ahead of the month. Any
            // tighter and it cries wolf on the day after payday.
            usedPct > elapsedPct + 10 ? "bg-[#f5a578]" : "bg-sun"
          )}
          style={{ width: `${usedPct}%` }}
        />
        <div
          className="absolute -inset-y-1 w-0.5 rounded bg-hero-foreground"
          style={{ left: `${elapsedPct}%` }}
          aria-hidden
        />
      </div>

      <div className="mt-2.5 flex items-end justify-between gap-3 text-sm text-hero-muted">
        <p className="tabular-nums">
          {formatRand(spent)} spent of {formatRand(envelopeTotal)}
          <span className="block">{periodLabel}</span>
          {hasHousemates ? (
            <span className="block">Shared costs count your share only</span>
          ) : null}
          {/* Never in the figure above: your share already left your envelope, so
              adding the debt back would count the same rand twice. */}
          {owedToYou > 0 ? (
            <span className="block">Plus {formatRand(owedToYou)} owed to you</span>
          ) : null}
        </p>
        <button
          type="button"
          onClick={onBreakdown}
          className="-mb-2 -mr-2 min-h-11 shrink-0 cursor-pointer rounded-lg px-2 font-semibold text-hero-foreground"
        >
          Breakdown
        </button>
      </div>
    </section>
  );
}
