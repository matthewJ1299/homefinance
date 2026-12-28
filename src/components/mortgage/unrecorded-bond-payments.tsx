"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { recordMissingBondPayments } from "@/lib/actions/mortgage.actions";
import { formatRand } from "@/lib/utils/currency";

/**
 * Bond spends from before they counted here, or from before the loan was set
 * up. Offered rather than added, because someone may have typed the loan's
 * balance as it stood after paying them.
 */
export function UnrecordedBondPayments({ count, totalMinor }: { count: number; totalMinor: number }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  if (count === 0) return null;

  const add = () =>
    startTransition(async () => {
      const result = await recordMissingBondPayments();
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      toast.success("Bond payments added.");
      router.refresh();
    });

  return (
    <Card className="space-y-3 rounded-2xl p-4">
      <p className="text-sm leading-relaxed">
        {count === 1 ? "1 bond payment" : `${count} bond payments`} in your spending, {formatRand(totalMinor)}{" "}
        in all, {count === 1 ? "isn\u2019t" : "aren\u2019t"} counted here yet. If the loan amount you typed is
        from before {count === 1 ? "it" : "them"}, add {count === 1 ? "it" : "them"} to get the right balance.
      </p>
      <Button type="button" onClick={add} disabled={isPending}>
        {isPending ? "Adding…" : count === 1 ? "Add it" : "Add them"}
      </Button>
    </Card>
  );
}
