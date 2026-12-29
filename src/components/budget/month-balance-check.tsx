"use client";

import { useId, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { reconcileAccount } from "@/lib/actions/account-reconcile.actions";
import { addExpenseWithParticipants } from "@/lib/actions/expense.actions";
import { addIncome } from "@/lib/actions/income.actions";
import type { AccountWithBalance } from "@/lib/types";
import { cn } from "@/lib/utils";
import { parseStatedBalance } from "@/lib/utils/balance-gap";
import { formatRand, fromMinorUnits, toMinorUnits } from "@/lib/utils/currency";

interface CheckContext {
  categories: { id: number; name: string }[];
  meUserId: number;
  lastDay: string;
  today: string;
}

/**
 * "How much do you actually have?" One optional box per account. A gap is
 * explained on the spot and dated to the month that is ending, so the budget is
 * right before it rolls over.
 */
export function MonthBalanceCheck({
  accounts,
  previousLabel,
  ...context
}: CheckContext & { accounts: AccountWithBalance[]; previousLabel: string }) {
  return (
    <Card className="rounded-2xl p-4">
      <h2 className="text-lg font-semibold tracking-tight">How much do you actually have?</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Type what your bank shows. If it doesn&rsquo;t match, we&rsquo;ll sort it out before{" "}
        {previousLabel} closes. Leave out any account you like.
      </p>
      <ul className="mt-2 divide-y">
        {accounts.map((account) => (
          <AccountRow key={account.id} account={account} {...context} />
        ))}
      </ul>
    </Card>
  );
}

function AccountRow({ account, ...context }: CheckContext & { account: AccountWithBalance }) {
  const id = useId();
  const [text, setText] = useState("");
  const isCredit = account.type === "credit";
  const stated = parseStatedBalance(text, account.type);
  const gap = stated == null ? null : stated - account.balance;

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="min-w-[8rem] flex-1">
          <Label htmlFor={id} className="text-sm font-semibold">
            {account.name}
          </Label>
          <p id={`${id}-now`} className="text-xs tabular-nums text-muted-foreground">
            {isCredit && account.balance <= 0
              ? `We have you owing ${formatRand(-account.balance)}`
              : isCredit
                ? `We have you ${formatRand(account.balance)} in credit`
                : `We have ${formatRand(account.balance)}`}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          {isCredit ? <span className="text-xs text-muted-foreground">You owe</span> : null}
          <Input
            id={id}
            inputMode="decimal"
            placeholder="0.00"
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-describedby={`${id}-now`}
            className="w-32 text-right tabular-nums"
          />
        </div>
      </div>
      <div aria-live="polite">
        {text.trim() !== "" && stated == null ? (
          <p className="mt-2 text-sm text-destructive">Enter an amount, like 1500.00.</p>
        ) : null}
        {gap === 0 ? (
          <p className="mt-2 flex items-center gap-1.5 text-sm font-medium text-success">
            <Check className="h-4 w-4" aria-hidden /> Matches
          </p>
        ) : null}
        {gap != null && gap !== 0 ? (
          <ExplainGap
            // Whatever is left after one answer is a new question.
            key={gap}
            account={account}
            stated={stated!}
            gap={gap}
            {...context}
          />
        ) : null}
      </div>
    </li>
  );
}

type Answer = "logged" | "starting" | "unknown";

function ExplainGap({
  account,
  stated,
  gap,
  categories,
  meUserId,
  lastDay,
  today,
}: CheckContext & { account: AccountWithBalance; stated: number; gap: number }) {
  const router = useRouter();
  const id = useId();
  const [pending, startTransition] = useTransition();
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [amount, setAmount] = useState(fromMinorUnits(Math.abs(gap)).toFixed(2));
  const [categoryId, setCategoryId] = useState<number | "">("");
  const [date, setDate] = useState(lastDay);
  const [note, setNote] = useState("");
  /** Held until the new balance arrives, so a second tap cannot add it twice. */
  const [saved, setSaved] = useState(false);
  const missing = gap < 0;
  const size = formatRand(Math.abs(gap));
  const amountMinor = toMinorUnits(Number(amount.replace(/\s/g, "").replace(",", ".")) || 0);

  const answers: { value: Answer; label: string }[] = [
    { value: "logged", label: missing ? "A spend I forgot" : "Money I didn't log" },
    ...(account.hasStartingBalance
      ? []
      : [{ value: "starting" as const, label: "It was like that before I started" }]),
    { value: "unknown", label: "I don't know" },
  ];

  function save() {
    startTransition(async () => {
      const result = await (answer === "logged"
        ? missing
          ? addExpenseWithParticipants({
              categoryId: Number(categoryId),
              amount: amountMinor,
              note: note.trim() || null,
              date,
              accountId: account.id,
              participants: [{ userId: meUserId, shareMinor: amountMinor }],
            })
          : addIncome({
              amount: amountMinor,
              incomeKind: "other",
              description: note.trim() || null,
              date,
              accountId: account.id,
            })
        : reconcileAccount(
            account.id,
            stated,
            answer === "starting" ? "starting" : "unaccounted",
            lastDay
          ));
      if (!result.success) {
        toast.error(result.error);
        return;
      }
      setSaved(true);
      toast.success(answer === "starting" ? "Starting balance set." : "Added.");
      router.refresh();
    });
  }

  const canSave =
    answer != null &&
    (answer !== "logged" ||
      (amountMinor > 0 && date !== "" && date <= today && (!missing || categoryId !== "")));

  return (
    <fieldset className="mt-3 rounded-xl bg-muted p-3" disabled={pending || saved}>
      <legend className="sr-only">What happened to {size}?</legend>
      <p className="text-sm font-medium">
        {missing ? `${size} less than we have.` : `${size} more than we have.`} What happened?
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {answers.map((a) => (
          <button
            key={a.value}
            type="button"
            aria-pressed={answer === a.value}
            onClick={() => setAnswer(a.value)}
            className={cn(
              "min-h-11 cursor-pointer rounded-full border px-3.5 text-sm font-medium",
              answer === a.value
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-card"
            )}
          >
            {a.label}
          </button>
        ))}
      </div>

      {answer === "logged" ? (
        <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-3">
          <div>
            <Label htmlFor={`${id}-amount`}>Amount (R)</Label>
            <Input
              id={`${id}-amount`}
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </div>
          {missing ? (
            <div>
              <Label htmlFor={`${id}-category`}>Category</Label>
              <select
                id={`${id}-category`}
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : "")}
                className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="">Pick one</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div>
            <Label htmlFor={`${id}-date`}>Date</Label>
            <Input
              id={`${id}-date`}
              type="date"
              max={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor={`${id}-note`}>Note (optional)</Label>
            <Input
              id={`${id}-note`}
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>
      ) : null}

      {answer != null ? (
        <>
          <p className="mt-3 text-sm text-muted-foreground">
            {answer === "logged"
              ? "More than one? Change the amount and save them one at a time."
              : answer === "starting"
                ? "Sets the balance only. Your budget doesn't change."
                : missing
                  ? `Adds one ${size} spend called Unaccounted, so the balance is right.`
                  : `Adds ${size} of income called Unaccounted, so the balance is right.`}
          </p>
          <Button type="button" onClick={save} disabled={!canSave || pending} className="mt-2 h-11">
            {pending || saved ? "Saving…" : "Save"}
          </Button>
        </>
      ) : null}
    </fieldset>
  );
}
