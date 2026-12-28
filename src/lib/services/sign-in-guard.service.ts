import { getSignInAttemptRepository, getUserRepository } from "@/lib/repositories";
import type { SignInFailureReason } from "@/lib/repositories/interfaces/sign-in-attempt.repository";
import { notifySuperAdmins } from "@/lib/services/super-admin-notifier";

export const SIGN_IN_WINDOW_MINUTES = 15;
export const FAILURES_BEFORE_LOCK = 5;
/**
 * Higher than the per-address limit on purpose. If five wrong guesses from
 * anywhere locked an email, a stranger could keep its owner out for good.
 */
export const EMAIL_FAILURES_BEFORE_LOCK = 30;
export const IP_FAILURES_BEFORE_LOCK = 50;
/** Beyond this many alerts in an hour they are still recorded, but not pushed. */
const PUSHES_PER_HOUR = 10;
const KEEP_ATTEMPTS_DAYS = 30;

export interface SignInCaller {
  email: string;
  ip: string;
  userAgent: string | null;
}

/** An attempt that was let through. Exactly one of these must be called. */
export interface SignInAttempt {
  succeeded(): Promise<void>;
  /** The password was right and a code is still needed. Not a failure, not a sign-in. */
  codeNeeded(): Promise<void>;
  failed(reason: SignInFailureReason): Promise<void>;
}

export class SignInGuard {
  constructor(
    private attempts = getSignInAttemptRepository(),
    private users: Pick<ReturnType<typeof getUserRepository>, "findByEmailForAuth"> = getUserRepository(),
    private notify: typeof notifySuperAdmins = notifySuperAdmins
  ) {}

  /** Null when there have been too many failures; the caller must not look at the password. */
  async begin(caller: SignInCaller): Promise<SignInAttempt | null> {
    const email = caller.email.trim().toLowerCase().slice(0, 254);
    const { ip } = caller;
    const id = await this.attempts.begin(email, ip);
    // Includes the row just written, so N parallel guesses each see the others.
    const count = await this.attempts.countRecentFailures(email, ip, SIGN_IN_WINDOW_MINUTES);
    if (
      count.emailAndIp > FAILURES_BEFORE_LOCK ||
      count.email > EMAIL_FAILURES_BEFORE_LOCK ||
      count.ip > IP_FAILURES_BEFORE_LOCK
    ) {
      await this.attempts.discard(id);
      return null;
    }

    return {
      succeeded: async () => {
        await this.attempts.settle(id, "success");
        await this.attempts.deleteOlderThan(KEEP_ATTEMPTS_DAYS);
      },
      codeNeeded: () => this.attempts.settle(id, "code_needed"),
      failed: async (reason) => {
        const now = await this.attempts.countRecentFailures(email, ip, SIGN_IN_WINDOW_MINUTES);
        if (now.emailAndIp >= FAILURES_BEFORE_LOCK || now.email >= EMAIL_FAILURES_BEFORE_LOCK) {
          await this.raiseAlert({ ...caller, email }, reason, now.emailAndIp >= FAILURES_BEFORE_LOCK ? now.emailAndIp : now.email);
        }
      },
    };
  }

  private async raiseAlert(
    caller: SignInCaller,
    reason: SignInFailureReason,
    failures: number
  ): Promise<void> {
    const user = await this.users.findByEmailForAuth(caller.email);
    const alertId = await this.attempts.createAlert({
      email: caller.email,
      userId: user?.id ?? null,
      ip: caller.ip,
      userAgent: caller.userAgent?.slice(0, 400) ?? null,
      reason,
      failures,
      windowMinutes: SIGN_IN_WINDOW_MINUTES,
    });
    if (alertId == null || (await this.attempts.countAlertsSince(60)) > PUSHES_PER_HOUR) return;
    // Not awaited: a slow push service must not hold up the sign-in response.
    void this.notify({
      title: "Failed sign-ins",
      body: `${failures} failed attempts for ${caller.email}${user ? "" : " (no such account)"} from ${caller.ip}.`,
      url: "/admin/sign-ins",
    });
  }
}
