import { afterEach, describe, expect, it, vi } from "vitest";
import { generateRecoveryCodes, hashRecoveryCode, RECOVERY_CODE_COUNT } from "./recovery-codes";
import { base32Decode, base32Encode, generateTotpSecret, matchTotp, totpCode, totpStep } from "./totp";
import { decryptTotpSecret, encryptTotpSecret } from "./two-factor-crypto";
import { mustSetUpTwoFactor } from "./two-factor-policy";

afterEach(() => vi.unstubAllEnvs());

describe("totp", () => {
  const secret = base32Encode(Buffer.from("12345678901234567890"));

  // RFC 6238 appendix B, last six digits.
  it.each([
    [59, "287082"],
    [1111111109, "081804"],
    [1111111111, "050471"],
    [1234567890, "005924"],
    [2000000000, "279037"],
    [20000000000, "353130"],
  ])("matches the published vector at %i seconds", (seconds, code) => {
    expect(totpCode(secret, totpStep(seconds * 1000))).toBe(code);
  });

  it("allows one step of clock drift and no more", () => {
    const now = 1_700_000_000_000;
    const step = totpStep(now);
    expect(matchTotp(secret, totpCode(secret, step - 1), now)).toBe(step - 1);
    expect(matchTotp(secret, totpCode(secret, step + 1), now)).toBe(step + 1);
    expect(matchTotp(secret, totpCode(secret, step - 2), now)).toBeNull();
    expect(matchTotp(secret, totpCode(secret, step + 2), now)).toBeNull();
  });

  it("refuses anything that is not six digits", () => {
    for (const code of ["", "12345", "1234567", "abcdef", "12 456"]) {
      expect(matchTotp(secret, code)).toBeNull();
    }
  });

  it("makes 160-bit secrets that survive base32", () => {
    const made = generateTotpSecret();
    expect(base32Decode(made)).toHaveLength(20);
    expect(base32Encode(base32Decode(made))).toBe(made);
  });
});

describe("recovery codes", () => {
  it("are distinct, and match however they are typed", () => {
    const codes = generateRecoveryCodes();
    expect(new Set(codes).size).toBe(RECOVERY_CODE_COUNT);
    const [code] = codes;
    expect(hashRecoveryCode(` ${code.toLowerCase().replace("-", " ")} `)).toBe(hashRecoveryCode(code));
  });

  it("are never confused with an app code", () => {
    expect(hashRecoveryCode("123456")).toBeNull();
  });
});

describe("stored secret", () => {
  it("decrypts only for the person it belongs to, with the same key", () => {
    vi.stubEnv("TWO_FACTOR_ENCRYPTION_KEY", "a-key-that-is-long-enough");
    const stored = encryptTotpSecret(7, "SECRET");
    expect(stored).not.toContain("SECRET");
    expect(decryptTotpSecret(7, stored)).toBe("SECRET");
    expect(() => decryptTotpSecret(8, stored)).toThrow();
    vi.stubEnv("TWO_FACTOR_ENCRYPTION_KEY", "another-key-long-enough");
    expect(() => decryptTotpSecret(7, stored)).toThrow();
  });
});

describe("mustSetUpTwoFactor", () => {
  it("applies to super-admins only, until it is on", () => {
    vi.stubEnv("ADMIN_TWO_FACTOR_OPTIONAL", "");
    expect(mustSetUpTwoFactor({ isSuperAdmin: true, twoFactorEnabled: false })).toBe(true);
    expect(mustSetUpTwoFactor({ isSuperAdmin: true, twoFactorEnabled: true })).toBe(false);
    expect(mustSetUpTwoFactor({ isSuperAdmin: false, twoFactorEnabled: false })).toBe(false);
  });
});
