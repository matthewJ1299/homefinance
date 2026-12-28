"use client";

import Link from "next/link";
import { Coins } from "@/components/illustrations";
import { Card } from "@/components/ui/card";
import { useDashboardTilesSettings } from "@/components/settings/dashboard-tiles-settings";
import { formatRand } from "@/lib/utils/currency";
import { cn } from "@/lib/utils";

export interface SharedBalance {
  userId: number;
  userName: string;
  /** Positive when they owe you. */
  net: number;
}

function sentence({ userName, net }: SharedBalance): string {
  const name = userName.split(" ")[0];
  return net > 0 ? `${name} owes you ${formatRand(net)}` : `You owe ${name} ${formatRand(-net)}`;
}

/** Where you stand with each person, and for the family Home the two money facts that need no budget. */
export function SharedCostsCard({
  balances,
  facts = [],
  showSettled = false,
}: {
  balances: SharedBalance[];
  facts?: { label: string; value: string; href: string }[];
  /** Say so when nobody owes anything, rather than showing no row. */
  showSettled?: boolean;
}) {
  // The Settings toggle hides who owes whom, not the plain facts below it.
  const showBalances = useDashboardTilesSettings().state.splitBalance;
  const open = showBalances ? balances.filter((b) => b.net !== 0) : [];
  const settled = showBalances && showSettled && open.length === 0;
  if (open.length === 0 && facts.length === 0 && !settled) return null;
  return (
    <Card className="divide-y rounded-3xl px-[1.125rem] py-1">
      {open.map((b, i) => (
        <Link key={b.userId} href="/splits" className="flex min-h-[3.625rem] items-center gap-3">
          <Coins className={cn("h-10 w-11", i > 0 && "invisible")} />
          <span className="min-w-0 flex-1">{sentence(b)}</span>
          <span className="shrink-0 font-semibold text-primary">{b.net < 0 ? "Settle" : "View"}</span>
        </Link>
      ))}
      {settled ? (
        <Link href="/splits" className="flex min-h-[3.625rem] items-center gap-3">
          <Coins className="h-10 w-11" />
          <span className="flex-1">Shared costs are all settled up</span>
        </Link>
      ) : null}
      {facts.map((f) => (
        <Link key={f.label} href={f.href} className="flex min-h-[3.25rem] items-center justify-between gap-3">
          <span>{f.label}</span>
          <span className="font-semibold tabular-nums">{f.value}</span>
        </Link>
      ))}
    </Card>
  );
}
