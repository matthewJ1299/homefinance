"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MoneyPlant } from "@/components/illustrations";
import { Button } from "@/components/ui/button";
import { updateHomeModeAction } from "@/lib/actions/user-preferences.actions";
import { formatRand } from "@/lib/utils/currency";

/** Home for someone who has spent this month but never given any money a job. */
export function NoBudgetCard({ spent, periodLabel }: { spent: number; periodLabel: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const justTrack = () =>
    startTransition(async () => {
      const result = await updateHomeModeAction("tracker");
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Budgeting is off. You can switch it on again in Settings.");
      router.refresh();
    });

  return (
    <section className="relative overflow-hidden rounded-3xl bg-hero p-5 text-hero-foreground">
      <MoneyPlant className="absolute right-1.5 top-2.5 h-28 w-28" />
      <h2 className="font-sans text-base font-medium">Spent in {periodLabel}</h2>
      <p className="mt-1.5 whitespace-nowrap pr-24 font-display text-[clamp(1.75rem,8.5vw,3.25rem)] font-semibold leading-none tracking-tight tabular-nums">
        {formatRand(spent)}
      </p>
      <p className="mt-3 pr-24 text-[0.95rem] leading-snug">
        You haven&rsquo;t set a budget for this month. Do you want one?
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Link
          href="/budget"
          className="inline-flex min-h-11 items-center rounded-full bg-sun px-4 text-sm font-semibold text-sun-foreground"
        >
          Set up a budget
        </Link>
        <Button
          type="button"
          variant="ghost"
          onClick={justTrack}
          disabled={pending}
          className="h-11 rounded-full px-4 text-hero-foreground hover:bg-white/10"
        >
          {pending ? "Switching…" : "No, just track"}
        </Button>
      </div>
    </section>
  );
}
