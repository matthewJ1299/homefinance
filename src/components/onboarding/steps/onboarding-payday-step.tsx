"use client";

import { Label } from "@/components/ui/label";
import { ordinalDay } from "@/lib/utils/date";

const DAYS = Array.from({ length: 28 }, (_, i) => i + 1);

/** The choice is saved when they continue. */
export function OnboardingPaydayStep({
  day,
  onChange,
}: {
  day: number;
  onChange: (day: number) => void;
}) {
  return (
    <div className="max-w-sm space-y-1.5">
      <Label htmlFor="onboarding-payday">Payday (day of the month)</Label>
      <select
        id="onboarding-payday"
        className="flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
        value={day}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {DAYS.map((d) => (
          <option key={d} value={d}>
            {ordinalDay(d)} of the month
          </option>
        ))}
      </select>
      <p className="text-xs text-muted-foreground">
        This sets the budget month for the whole house, so you all look at the same one.
      </p>
    </div>
  );
}
