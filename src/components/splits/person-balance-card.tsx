"use client";

import { format, parseISO } from "date-fns";
import { cn } from "@/lib/utils";
import { AvatarCircle } from "@/components/ui/avatar-circle";
import { Button } from "@/components/ui/button";
import { formatRand } from "@/lib/utils/currency";

export interface PersonBalance {
  userId: number;
  userName: string;
  owedToMe: number;
  iOwe: number;
  net: number;
  itemCount: number;
  lastSettledDate: string | null;
}

/** One card per household member. The overall figure is above; this is the who. */
export function PersonBalanceCard({
  balance: b,
  onSettle,
  onHistory,
}: {
  balance: PersonBalance;
  onSettle: (b: PersonBalance) => void;
  onHistory: (b: PersonBalance) => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-3.5">
      <AvatarCircle userId={b.userId} name={b.userName} size={38} />
      <div className="min-w-0 flex-1">
        <p className="text-[0.9375rem] font-semibold">{b.userName}</p>
        <p
          className={cn(
            "text-[0.8125rem] font-medium",
            b.net > 0 ? "text-success" : b.net < 0 ? "text-destructive" : "text-muted-foreground"
          )}
        >
          {b.net > 0
            ? `Owes you ${formatRand(b.net)}`
            : b.net < 0
              ? `You owe ${formatRand(-b.net)}`
              : "Settled up"}
        </p>
        <p className="text-xs text-muted-foreground">
          {b.net === 0 && b.lastSettledDate
            ? `Last settled ${format(parseISO(b.lastSettledDate), "d MMM")}`
            : b.itemCount === 0 && b.net !== 0
              ? "Left over from before the last repayment"
              : `${b.itemCount} shared spend${b.itemCount === 1 ? "" : "s"}${b.lastSettledDate ? " since the last repayment" : ""}`}
        </p>
      </div>
      <Button
        // Only the person who owes can pay it back.
        variant={b.net < 0 ? "default" : "outline"}
        onClick={() => (b.net < 0 ? onSettle(b) : onHistory(b))}
        className="h-11 shrink-0 rounded-full px-3.5 text-[0.8125rem]"
      >
        {b.net < 0 ? "Settle" : "History"}
      </Button>
    </div>
  );
}
