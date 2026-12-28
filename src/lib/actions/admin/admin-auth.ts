import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { authedAction, type ActionFailure } from "@/lib/actions/_shared/authed-action";
import { requireSuperAdmin } from "@/lib/db/request-context";
import { AdminRuleError } from "@/lib/services/admin/admin-rules";

export type AdminActionResult<T extends object = object> = ({ success: true } & T) | ActionFailure;

/**
 * `authedAction` plus the super-admin check, input parsing, and refreshing every
 * admin page (the nav badge counts pending approvals, so they all can change).
 *
 * A broken rule comes back in its own words. Anything unexpected falls through to
 * `authedAction`, which logs it and shows generic text in production.
 */
export async function adminAction<S extends z.ZodTypeAny, T extends object>(
  schema: S,
  input: z.input<S>,
  handler: (data: z.output<S>, actorUserId: number) => Promise<T | void>
): Promise<AdminActionResult<T>> {
  return authedAction<{ success: true } & T>(async ({ userId }) => {
    try {
      requireSuperAdmin();
    } catch {
      return { success: false, error: "Only a super-admin can do that." };
    }
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message ?? "Check what you entered and try again.",
      };
    }
    try {
      const extra = await handler(parsed.data, userId);
      revalidatePath("/admin", "layout");
      return { success: true, ...(extra ?? {}) } as { success: true } & T;
    } catch (err) {
      if (!(err instanceof AdminRuleError)) throw err;
      // Often a sign the page is out of date, so refresh it as well.
      revalidatePath("/admin", "layout");
      return { success: false, error: err.message };
    }
  });
}
