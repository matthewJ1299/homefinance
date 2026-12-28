import { createHash, randomInt } from "crypto";

export const RECOVERY_CODE_COUNT = 10;

/** No 0/O or 1/I/L, because these get copied from paper. */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const LENGTH = 10;

export function generateRecoveryCodes(): string[] {
  const codes = new Set<string>();
  while (codes.size < RECOVERY_CODE_COUNT) {
    const chars = Array.from({ length: LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]);
    codes.add(`${chars.slice(0, 5).join("")}-${chars.slice(5).join("")}`);
  }
  return [...codes];
}

/** Null when it cannot be a recovery code. Case, spaces and the dash do not matter. */
export function hashRecoveryCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, "");
  if (code.length !== LENGTH) return null;
  return createHash("sha256").update(code).digest("hex");
}
