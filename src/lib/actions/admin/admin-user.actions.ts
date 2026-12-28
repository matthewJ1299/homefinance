"use server";

import type { z } from "zod";
import { adminAction, type AdminActionResult } from "@/lib/actions/admin/admin-auth";
import { AdminUserService } from "@/lib/services/admin/admin-user.service";
import {
  createHouseholdWithOwnerSchema,
  createUserInHouseholdSchema,
  userIdSchema,
  userMoveSchema,
  userRoleSchema,
  userStatusSchema,
  userSuperAdminSchema,
} from "@/lib/validators/admin.schema";

/** Null when the admin typed the password themselves. */
type WithTempPassword = { tempPassword: string | null };

export async function adminCreateHouseholdAndOwner(
  input: z.input<typeof createHouseholdWithOwnerSchema>
): Promise<AdminActionResult<WithTempPassword>> {
  return adminAction(createHouseholdWithOwnerSchema, input, async (data, actor) => {
    const { tempPassword } = await new AdminUserService().createHouseWithOwner(actor, data);
    return { tempPassword };
  });
}

export async function adminCreateUserInHousehold(
  input: z.input<typeof createUserInHouseholdSchema>
): Promise<AdminActionResult<WithTempPassword>> {
  return adminAction(createUserInHouseholdSchema, input, async (data, actor) => {
    const { tempPassword } = await new AdminUserService().createUserInHouse(actor, data);
    return { tempPassword };
  });
}

export async function adminSetUserStatus(
  input: z.input<typeof userStatusSchema>
): Promise<AdminActionResult> {
  return adminAction(userStatusSchema, input, async ({ userId, status, note }, actor) => {
    await new AdminUserService().setStatus(actor, userId, status, note);
  });
}

export async function adminSetUserRole(
  input: z.input<typeof userRoleSchema>
): Promise<AdminActionResult> {
  return adminAction(userRoleSchema, input, ({ userId, role }, actor) =>
    new AdminUserService().setRole(actor, userId, role)
  );
}

export async function adminSetUserSuperAdmin(
  input: z.input<typeof userSuperAdminSchema>
): Promise<AdminActionResult> {
  return adminAction(userSuperAdminSchema, input, ({ userId, isSuperAdmin }, actor) =>
    new AdminUserService().setSuperAdmin(actor, userId, isSuperAdmin)
  );
}

export async function adminMoveUser(
  input: z.input<typeof userMoveSchema>
): Promise<AdminActionResult> {
  return adminAction(userMoveSchema, input, ({ userId, householdId }, actor) =>
    new AdminUserService().move(actor, userId, householdId)
  );
}

export async function adminResetTwoFactor(
  input: z.input<typeof userIdSchema>
): Promise<AdminActionResult> {
  return adminAction(userIdSchema, input, ({ userId }, actor) =>
    new AdminUserService().resetTwoFactor(actor, userId)
  );
}

export async function adminResetUserPassword(
  input: z.input<typeof userIdSchema>
): Promise<AdminActionResult<{ tempPassword: string }>> {
  return adminAction(userIdSchema, input, async ({ userId }, actor) => ({
    tempPassword: await new AdminUserService().resetPassword(actor, userId),
  }));
}
