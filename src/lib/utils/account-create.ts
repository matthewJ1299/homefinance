import type { AccountType } from "@/lib/types";

export interface AccountCreateDraft {
  name: string;
  type: AccountType;
  creditLimitInput: string;
  /** What it holds, or what is owed on a credit account. Blank for "not saying". */
  balanceInput?: string;
}

export interface AccountCreateValidated {
  name: string;
  type: AccountType;
  creditLimitMinorUnits: number | null;
  startingBalanceMinorUnits: number | null;
}

function parseMinorUnitsFromDecimalInput(raw: string): number | null {
  const normalized = raw.replace(/\s/g, "").replace(",", ".");
  if (!normalized) return null;
  const n = Number(normalized);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
}

export function validateAccountCreateDraft(draft: AccountCreateDraft):
  | { ok: true; value: AccountCreateValidated }
  | { ok: false; error: string } {
  const name = draft.name.trim();
  if (!name) return { ok: false, error: "Account name is required." };

  const type = draft.type;
  let startingBalanceMinorUnits: number | null = null;
  if (draft.balanceInput?.trim()) {
    const typed = parseMinorUnitsFromDecimalInput(draft.balanceInput);
    if (typed == null) return { ok: false, error: "Enter the balance as an amount, like 1500.00." };
    startingBalanceMinorUnits = type === "credit" && typed !== 0 ? -typed : typed;
  }
  switch (type) {
    case "bank":
    case "savings":
      return { ok: true, value: { name, type, creditLimitMinorUnits: null, startingBalanceMinorUnits } };
    case "credit": {
      const creditLimitMinorUnits = parseMinorUnitsFromDecimalInput(draft.creditLimitInput);
      if (creditLimitMinorUnits == null || creditLimitMinorUnits <= 0) {
        return { ok: false, error: "Credit limit must be greater than 0." };
      }
      return { ok: true, value: { name, type, creditLimitMinorUnits, startingBalanceMinorUnits } };
    }
    default: {
      const _exhaustive: never = type;
      return { ok: false, error: `Unsupported account type: ${String(_exhaustive)}` };
    }
  }
}

