"use client";

import { nowInAppTz } from "@/lib/utils/app-timezone";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Sheet } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SelectField } from "@/components/ui/select-field";
import { formatRand, toMinorUnits } from "@/lib/utils/currency";
import { settleSplit } from "@/lib/actions/split.actions";

export interface SettleAccount {
  id: number;
  name: string;
}

/** Says what paying someone back does to your own budget, before you do it. */
export function SettleSheet({
  open,
  onOpenChange,
  recipient,
  groupId,
  accounts,
  defaultAccountId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  recipient: { userId: number; userName: string; iOwe: number } | null;
  groupId: number | null;
  /** The payer's own accounts. */
  accounts: SettleAccount[];
  defaultAccountId: number | null;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(() => nowInAppTz().date);
  const [accountId, setAccountId] = useState<number | null>(defaultAccountId);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open || !recipient) return;
    setAmount((recipient.iOwe / 100).toFixed(2));
    setDate(nowInAppTz().date);
    setAccountId(defaultAccountId);
    setError(null);
  }, [open, recipient, defaultAccountId]);

  if (!recipient) return null;
  const firstName = recipient.userName.split(" ")[0];

  const amountMinor = (() => {
    const n = Number(amount.replace(",", "."));
    return Number.isFinite(n) && n > 0 ? toMinorUnits(n) : 0;
  })();

  function submit() {
    if (groupId == null) {
      setError("No split group to settle in.");
      return;
    }
    if (amountMinor <= 0) {
      setError("Enter a valid amount.");
      return;
    }
    if (amountMinor > recipient!.iOwe) {
      setError(`You owe ${formatRand(recipient!.iOwe)} at most.`);
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await settleSplit({
        recipientUserId: recipient!.userId,
        amountCents: amountMinor,
        date,
        groupId: groupId!,
        fromAccountId: accountId ?? undefined,
      });
      if (!res.success) {
        setError(res.error);
        toast.error(res.error);
        return;
      }
      toast.success(`Settled ${formatRand(amountMinor)} with ${recipient!.userName}.`);
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} label={`Settle with ${recipient.userName}`}>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div>
          <h2 className="text-lg font-semibold">Settle with {recipient.userName}</h2>
          <p className="text-sm text-muted-foreground">You owe {formatRand(recipient.iOwe)}.</p>
        </div>

        <div className="flex gap-2">
          <Input
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            aria-label="Amount"
            className="tabular-nums"
          />
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-label="Date"
            className="w-40 shrink-0"
          />
        </div>

        {accounts.length > 0 ? (
          <div className="space-y-1.5">
            <Label htmlFor="settle-from">Paid from</Label>
            <SelectField
              id="settle-from"
              className="h-11 rounded-xl text-base"
              value={accountId ?? ""}
              onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : null)}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
              <option value="">Don&apos;t change any balances</option>
            </SelectField>
          </div>
        ) : null}

        <p className="rounded-xl bg-muted px-3.5 py-2.5 text-sm leading-relaxed">
          This is your share of what {firstName} paid, so it comes out of your Splits category.
          {accountId != null ? ` It goes into ${firstName}\u2019s main account.` : ""}
        </p>

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <Button
          onClick={submit}
          disabled={pending || amountMinor <= 0}
          className="h-12 w-full rounded-xl text-base"
        >
          {pending ? "Settling…" : `Settle ${formatRand(amountMinor)}`}
        </Button>
      </div>
    </Sheet>
  );
}
