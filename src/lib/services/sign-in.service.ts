import bcrypt from "bcryptjs";
import { getUserRepository } from "@/lib/repositories";
import type { UserForAuth } from "@/lib/repositories/interfaces/user.repository";
import { SignInGuard, type SignInCaller } from "@/lib/services/sign-in-guard.service";
import { TwoFactorService } from "@/lib/services/two-factor.service";

export type SignInResult =
  | { status: "ok"; user: UserForAuth; usedTwoFactor: boolean }
  | { status: "wrong_password" | "code_needed" | "wrong_code" | "locked" };

/** Compared against when nobody has the address, so the reply takes as long either way. */
const NO_ACCOUNT_HASH = "$2a$12$B21hHUcWAdUAGEfYrBrhhuypfnuy75EsdTigOTjLX9JZZmUPV/Zba";

export class SignInService {
  constructor(
    private users: Pick<ReturnType<typeof getUserRepository>, "findByEmailForAuth"> = getUserRepository(),
    private guard: Pick<SignInGuard, "begin"> = new SignInGuard(),
    private twoFactor: Pick<TwoFactorService, "isEnabled" | "verify"> = new TwoFactorService()
  ) {}

  async signIn(caller: SignInCaller, password: string, code: string): Promise<SignInResult> {
    const attempt = await this.guard.begin(caller);
    if (!attempt) return { status: "locked" };

    const user = await this.users.findByEmailForAuth(caller.email);
    const matches = await bcrypt.compare(password, user?.passwordHash ?? NO_ACCOUNT_HASH);
    if (!user || !matches) {
      await attempt.failed("password");
      return { status: "wrong_password" };
    }

    const usedTwoFactor = await this.twoFactor.isEnabled(user.id);
    if (usedTwoFactor) {
      if (!code.trim()) {
        await attempt.codeNeeded();
        return { status: "code_needed" };
      }
      if (!(await this.twoFactor.verify(user.id, code))) {
        await attempt.failed("code");
        return { status: "wrong_code" };
      }
    }
    await attempt.succeeded();
    return { status: "ok", user, usedTwoFactor };
  }
}
