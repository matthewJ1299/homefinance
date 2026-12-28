"use server";

import { revalidatePath } from "next/cache";
import { authedAction, type ActionFailure } from "@/lib/actions/_shared/authed-action";
import {
  HouseholdInviteRuleError,
  HouseholdInviteService,
  type CreatedHouseholdInvite,
} from "@/lib/services/household-invite.service";
import {
  createHouseholdInviteSchema,
  revokeHouseholdInviteSchema,
  type CreateHouseholdInviteInput,
} from "@/lib/validators/household-invite.schema";

/** Breaking a rule is the app working, so it must not reach the crash handler. */
async function reportingRules<R>(work: () => Promise<R>): Promise<R | ActionFailure> {
  try {
    return await work();
  } catch (err) {
    if (err instanceof HouseholdInviteRuleError) return { success: false, error: err.message };
    throw err;
  }
}

function revalidateHouseholdPanels(): void {
  revalidatePath("/settings");
  revalidatePath("/welcome");
}

export async function createHouseholdInvite(
  input: CreateHouseholdInviteInput
): Promise<({ success: true } & CreatedHouseholdInvite) | ActionFailure> {
  return authedAction<{ success: true } & CreatedHouseholdInvite>(
    () =>
      reportingRules(async () => {
        const parsed = createHouseholdInviteSchema.safeParse(input);
        if (!parsed.success) {
          throw new HouseholdInviteRuleError(parsed.error.issues[0].message);
        }
        const created = await new HouseholdInviteService().create(parsed.data);
        revalidateHouseholdPanels();
        return { success: true as const, ...created };
      }),
    { onError: "That invite didn't save. Try again." }
  );
}

export async function revokeHouseholdInvite(
  inviteId: number
): Promise<{ success: true } | ActionFailure> {
  return authedAction<{ success: true }>(
    () =>
      reportingRules(async () => {
        const parsed = revokeHouseholdInviteSchema.safeParse({ inviteId });
        if (!parsed.success) throw new HouseholdInviteRuleError("We couldn't find that invite.");
        await new HouseholdInviteService().revoke(parsed.data.inviteId);
        revalidateHouseholdPanels();
        return { success: true as const };
      }),
    { onError: "That invite is still open. Try revoking it again." }
  );
}
