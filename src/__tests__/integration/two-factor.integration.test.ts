import "./helpers/load-env";
import { execFileSync } from "node:child_process";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { totpCode, totpStep } from "@/lib/access/totp";
import { all, get, run } from "@/lib/db";
import { runWithRequestContext } from "@/lib/db/request-context";
import {
  getSignInAttemptRepository,
  getTwoFactorRepository,
  getUserRepository,
} from "@/lib/repositories";
import { FAILURES_BEFORE_LOCK, SignInGuard } from "@/lib/services/sign-in-guard.service";
import { TwoFactorService } from "@/lib/services/two-factor.service";

const stamp = `${Date.now()}`;
const email = `twofactor.${stamp}@test.local`;
const ip = `test-${stamp}`;
const caller = { email, ip, userAgent: "Vitest" };

describe.skipIf(!process.env.DATABASE_URL)("two-step sign-in", () => {
  let householdId = 0;
  let userId = 0;
  const notify = vi.fn(async () => {});
  const guard = () => new SignInGuard(getSignInAttemptRepository(), getUserRepository(), notify);
  // Each its own context, as separate requests would have.
  const isolated = <T>(fn: () => Promise<T>) => runWithRequestContext({}, fn);

  beforeAll(async () => {
    householdId = (await get<{ id: number }>("INSERT INTO households (name) VALUES (?) RETURNING id", [
      `__2fa_${stamp}`,
    ]))!.id;
    userId = (await get<{ id: number }>(
      "INSERT INTO users (name, email, password_hash, household_id) VALUES ('T', ?, 'x', ?) RETURNING id",
      [email, householdId]
    ))!.id;
  });

  beforeEach(async () => {
    notify.mockClear();
    await getTwoFactorRepository().remove(userId);
    await run("DELETE FROM sign_in_attempts WHERE ip LIKE ?", [`${ip}%`]);
    await run("DELETE FROM sign_in_alerts WHERE ip LIKE ?", [`${ip}%`]);
  });

  afterAll(async () => {
    await run("DELETE FROM sign_in_attempts WHERE ip LIKE ?", [`${ip}%`]);
    await run("DELETE FROM sign_in_alerts WHERE ip LIKE ?", [`${ip}%`]);
    await run("DELETE FROM admin_audit_log WHERE household_id = ?", [householdId]);
    await run("DELETE FROM users WHERE id = ?", [userId]);
    await run("DELETE FROM households WHERE id = ?", [householdId]);
  });

  async function turnOn() {
    const service = new TwoFactorService();
    const { secret } = (await service.start(userId, email))!;
    // The step before now, so the current one is still unspent for the test.
    const codes = (await service.confirm(userId, totpCode(secret, totpStep() - 1)))!;
    return { service, secret, codes };
  }

  it("is not on until a code proves the app works", async () => {
    const service = new TwoFactorService();
    await service.start(userId, email);
    expect(await service.isEnabled(userId)).toBe(false);
    expect((await getUserRepository().getAuthState(userId))?.twoFactorEnabled).toBe(false);
    expect(await service.confirm(userId, "000000")).toBeNull();
    await turnOn();
    expect((await getUserRepository().getAuthState(userId))?.twoFactorEnabled).toBe(true);
    expect(await service.start(userId, email)).toBeNull();
  });

  it("accepts each app code once, even when used twice at the same moment", async () => {
    const { service, secret } = await turnOn();
    const code = totpCode(secret, totpStep());
    const results = await Promise.all([1, 2, 3].map(() => isolated(() => service.verify(userId, code))));
    expect(results.filter(Boolean)).toHaveLength(1);
  });

  it("accepts each recovery code once, and stores none of them", async () => {
    const { service, codes } = await turnOn();
    expect(await service.verify(userId, codes[0])).toBe(true);
    expect(await service.verify(userId, codes[0])).toBe(false);
    expect((await service.status(userId)).recoveryCodesLeft).toBe(codes.length - 1);
    const stored = await all<{ code_hash: string }>(
      "SELECT code_hash FROM user_recovery_codes WHERE user_id = ?",
      [userId]
    );
    expect(stored.some((r) => codes.includes(r.code_hash))).toBe(false);
    await service.renewRecoveryCodes(userId);
    expect(await service.verify(userId, codes[1])).toBe(false);
  });

  it("locks after five failures and alerts once, with the details", async () => {
    for (let i = 0; i < FAILURES_BEFORE_LOCK; i++) {
      const attempt = await guard().begin(caller);
      expect(attempt).not.toBeNull();
      await attempt!.failed("password");
      expect(notify).toHaveBeenCalledTimes(i === FAILURES_BEFORE_LOCK - 1 ? 1 : 0);
    }
    expect(await guard().begin(caller)).toBeNull();
    // Another address is not locked out by it.
    expect(await guard().begin({ ...caller, ip: `${ip}-home` })).not.toBeNull();

    const alerts = await all("SELECT email, user_id, ip, user_agent, reason, failures FROM sign_in_alerts WHERE ip = ?", [ip]);
    expect(alerts).toEqual([
      { email, user_id: userId, ip, user_agent: "Vitest", reason: "password", failures: 5 },
    ]);
  });

  it("starts counting again after a successful sign-in", async () => {
    for (let i = 0; i < 4; i++) await (await guard().begin(caller))!.failed("password");
    await (await guard().begin(caller))!.succeeded();
    for (let i = 0; i < 4; i++) await (await guard().begin(caller))!.failed("password");
    expect(await guard().begin(caller)).not.toBeNull();
    expect(notify).not.toHaveBeenCalled();
  });

  it("lets no more than five through when guesses arrive together", async () => {
    const attempts = await Promise.all(
      Array.from({ length: 20 }, () => isolated(() => guard().begin(caller)))
    );
    const allowed = attempts.filter((a) => a !== null);
    expect(allowed.length).toBeLessThanOrEqual(FAILURES_BEFORE_LOCK);
  });

  it("can be reset from the server, which also lifts the block", async () => {
    await turnOn();
    for (let i = 0; i < 5; i++) await (await guard().begin(caller))!.failed("code");
    const out = execFileSync("npx", ["tsx", "src/lib/db/reset-two-factor.ts", email.toUpperCase()], {
      env: { ...process.env, DB_LOG: "off" },
      encoding: "utf8",
    });
    expect(out).toContain("Two-step sign-in is off");
    expect(await new TwoFactorService().isEnabled(userId)).toBe(false);
    expect(await guard().begin(caller)).not.toBeNull();
    const audit = await all("SELECT action, actor_user_id FROM admin_audit_log WHERE target_user_id = ?", [userId]);
    expect(audit).toEqual([{ action: "user.two_factor_reset", actor_user_id: null }]);
  });
});
