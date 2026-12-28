"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import {
  authedAction,
  type ActionFailure,
  type AuthedActionContext,
} from "@/lib/actions/_shared/authed-action";
import { signInCallerFrom } from "@/lib/access/sign-in-caller";
import { mustSetUpTwoFactor } from "@/lib/access/two-factor-policy";
import type { SignInFailureReason } from "@/lib/repositories/interfaces/sign-in-attempt.repository";
import { PasswordService } from "@/lib/services/password.service";
import { SignInGuard } from "@/lib/services/sign-in-guard.service";
import { TwoFactorService, type TwoFactorSetup } from "@/lib/services/two-factor.service";
import { twoFactorCodeSchema, twoFactorPasswordSchema } from "@/lib/validators/two-factor.schema";

type Codes = { success: true; recoveryCodes: string[] };

const WRONG_CODE = "That code didn't work. Wait for the next one and try again.";

/**
 * The same limit as signing in. Someone at an unlocked phone must not get
 * unlimited guesses at the password or code that would let them take it over.
 */
async function limited(
  { session }: AuthedActionContext,
  reason: SignInFailureReason,
  check: () => Promise<boolean>
): Promise<ActionFailure | null> {
  const caller = signInCallerFrom(session.user.email ?? "", await headers());
  const attempt = await new SignInGuard().begin(caller);
  if (!attempt) return { success: false, error: "Too many tries. Wait 15 minutes and try again." };
  if (await check()) {
    await attempt.succeeded();
    return null;
  }
  await attempt.failed(reason);
  return { success: false, error: reason === "code" ? WRONG_CODE : "That isn't your password." };
}

function firstIssue(error: z.ZodError): ActionFailure {
  return { success: false, error: error.issues[0]?.message ?? "Check what you entered." };
}

export async function startTwoFactor(
  input: z.input<typeof twoFactorPasswordSchema>
): Promise<({ success: true } & TwoFactorSetup) | ActionFailure> {
  return authedAction<{ success: true } & TwoFactorSetup>(async (ctx) => {
    const parsed = twoFactorPasswordSchema.safeParse(input);
    if (!parsed.success) return firstIssue(parsed.error);
    const refused = await limited(ctx, "password", () =>
      new PasswordService().verifyPassword(ctx.userId, parsed.data.password)
    );
    if (refused) return refused;
    const setup = await new TwoFactorService().start(ctx.userId, ctx.session.user.email ?? "");
    if (!setup) return { success: false, error: "Two-step sign-in is already on." };
    return { success: true, ...setup };
  });
}

/**
 * Deliberately revalidates nothing. This browser signed in without a code, so
 * the session ends here, and a refresh would replace the recovery codes with
 * the login page before anyone had read them.
 */
export async function confirmTwoFactor(
  input: z.input<typeof twoFactorCodeSchema>
): Promise<Codes | ActionFailure> {
  return authedAction<Codes>(async ({ userId }) => {
    const parsed = twoFactorCodeSchema.safeParse(input);
    if (!parsed.success) return firstIssue(parsed.error);
    const recoveryCodes = await new TwoFactorService().confirm(userId, parsed.data.code);
    if (!recoveryCodes) {
      return {
        success: false,
        error: "That code didn't match. Check that your phone sets its time automatically.",
      };
    }
    return { success: true, recoveryCodes };
  });
}

export async function renewRecoveryCodes(
  input: z.input<typeof twoFactorCodeSchema>
): Promise<Codes | ActionFailure> {
  return authedAction<Codes>(async (ctx) => {
    const parsed = twoFactorCodeSchema.safeParse(input);
    if (!parsed.success) return firstIssue(parsed.error);
    const service = new TwoFactorService();
    const refused = await limited(ctx, "code", () => service.verify(ctx.userId, parsed.data.code));
    if (refused) return refused;
    const recoveryCodes = await service.renewRecoveryCodes(ctx.userId);
    revalidatePath("/settings");
    return { success: true, recoveryCodes };
  });
}

export async function turnOffTwoFactor(
  input: z.input<typeof twoFactorCodeSchema>
): Promise<{ success: true } | ActionFailure> {
  return authedAction<{ success: true }>(async (ctx) => {
    const isSuperAdmin = ctx.session.user.isSuperAdmin === true;
    if (mustSetUpTwoFactor({ isSuperAdmin, twoFactorEnabled: false })) {
      return { success: false, error: "Super-admins have to keep two-step sign-in on." };
    }
    const parsed = twoFactorCodeSchema.safeParse(input);
    if (!parsed.success) return firstIssue(parsed.error);
    const service = new TwoFactorService();
    const refused = await limited(ctx, "code", () => service.verify(ctx.userId, parsed.data.code));
    if (refused) return refused;
    await service.remove(ctx.userId);
    revalidatePath("/settings");
    return { success: true };
  });
}
