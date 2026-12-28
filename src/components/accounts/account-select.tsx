"use client";

import { useId } from "react";
import { Label } from "@/components/ui/label";

export interface AccountChoice {
  id: number;
  name: string;
}

/** Which account money moved through, with "none" always on offer. */
export function AccountSelect({
  label,
  accounts,
  value,
  onChange,
  className = "",
}: {
  label: string;
  accounts: AccountChoice[];
  value: number | null;
  onChange: (accountId: number | null) => void;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={className}>
      <Label htmlFor={id} className="text-xs">
        {label}
      </Label>
      <select
        id={id}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))}
        className="mt-1 block h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm"
      >
        <option value="">No account</option>
        {accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
    </div>
  );
}
