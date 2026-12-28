"use client";

import { cn } from "@/lib/utils";
import type { HomeMode } from "@/lib/features/home-mode";

const CHOICES: Array<{ mode: HomeMode; title: string; body: string }> = [
  {
    mode: "budget",
    title: "Yes, help me budget",
    body: "Give your income jobs, like groceries or fuel, and see what's left in each. Home opens on your money.",
  },
  {
    mode: "tracker",
    title: "No, just keep track",
    body: "Calendar, lists, shared costs and what you've spent, without planning it first. Home opens on the family.",
  },
];

export function OnboardingStyleStep({
  mode,
  onChange,
  disabled,
}: {
  mode: HomeMode;
  onChange: (mode: HomeMode) => void;
  disabled: boolean;
}) {
  return (
    <fieldset className="space-y-3" disabled={disabled}>
      <legend className="sr-only">Do you want to budget?</legend>
      {CHOICES.map((choice) => (
        <label
          key={choice.mode}
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-2xl border p-4",
            mode === choice.mode && "border-primary bg-primary/[0.06]"
          )}
        >
          <input
            type="radio"
            name="onboarding-style"
            className="mt-1 h-4 w-4 accent-primary"
            checked={mode === choice.mode}
            onChange={() => onChange(choice.mode)}
          />
          <span className="min-w-0">
            <span className="block text-sm font-semibold">{choice.title}</span>
            <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
              {choice.body}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
