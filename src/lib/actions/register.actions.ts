"use server";

import type { ZodError } from "zod";
import { after } from "next/server";
import { headers } from "next/headers";
import { registerHouseholdSchema, registerWithInviteSchema } from "@/lib/validators/register.schema";
import { RegistrationService, type RegistrationResult } from "@/lib/services/registration.service";
import { clientIpFromForwardedFor, registrationLimiter } from "@/lib/access/registration-limits";

type RegisterActionResult = { success: true } | { success: false; error: string };

const GENERIC_ERROR = "We could not create that account. Try again.";

type Attempt = (service: RegistrationService) => Promise<RegistrationResult>;

function readForm(formData: FormData): { attempt: Attempt } | { error: string } {
  const fields = Object.fromEntries(formData);

  // An empty or broken invite is still an attempt to join. It must fail as one
  // rather than quietly create a house the person did not ask for.
  if (formData.has("invite")) {
    const parsed = registerWithInviteSchema.safeParse(fields);
    if (!parsed.success) return { error: firstIssue(parsed.error) };
    const token = String(formData.get("invite"));
    return { attempt: (service) => service.joinByInvite({ ...parsed.data, token }) };
  }

  const parsed = registerHouseholdSchema.safeParse(fields);
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  return { attempt: (service) => service.registerPendingHousehold(parsed.data) };
}

function firstIssue(error: ZodError): string {
  return error.issues[0]?.message ?? "Invalid input";
}

/** Creates a new house, or joins one when the form carries an invite. */
export async function registerAction(formData: FormData): Promise<RegisterActionResult> {
  let giveBackSlot: (() => void) | null = null;
  try {
    // Hidden from people, so only a script fills it in.
    if (formData.get("website")) return { success: false, error: GENERIC_ERROR };

    const form = readForm(formData);
    if ("error" in form) return { success: false, error: form.error };

    const ip = clientIpFromForwardedFor((await headers()).get("x-forwarded-for"));
    if (ip != null) {
      giveBackSlot = registrationLimiter.take(ip);
      if (!giveBackSlot) {
        return {
          success: false,
          error: "Too many accounts were created from your connection. Try again in an hour.",
        };
      }
    }

    const service = new RegistrationService();
    const result = await form.attempt(service);
    if (!result.success) {
      giveBackSlot?.();
      return { success: false, error: result.error };
    }

    after(() => service.notifySuperAdmins(result.registration));
    return { success: true };
  } catch (err) {
    giveBackSlot?.();
    // Public endpoint: never surface database text to an unauthenticated caller.
    console.error("[register] failed:", err);
    return { success: false, error: GENERIC_ERROR };
  }
}
