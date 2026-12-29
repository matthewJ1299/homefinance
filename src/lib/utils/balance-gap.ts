import type { AccountType } from "@/lib/types";
import { toMinorUnits } from "@/lib/utils/currency";

/**
 * The balance a bank shows, as cents. A credit account is typed as what is owed
 * on it, which the ledger holds as a negative. Null for anything not a number.
 */
export function parseStatedBalance(text: string, type: AccountType): number | null {
  const typed = text.replace(/\s/g, "").replace(",", ".");
  if (typed === "") return null;
  const n = Number(typed);
  if (!Number.isFinite(n)) return null;
  const minor = toMinorUnits(n);
  return type === "credit" && minor !== 0 ? -minor : minor;
}
