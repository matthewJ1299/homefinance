"use server";

import type { z } from "zod";
import { adminAction, type AdminActionResult } from "@/lib/actions/admin/admin-auth";
import { AdminHouseholdService } from "@/lib/services/admin/admin-household.service";
import {
  createHouseholdSchema,
  householdEntitlementsSchema,
  householdStatusSchema,
  renameHouseholdSchema,
} from "@/lib/validators/admin.schema";

export async function adminCreateHousehold(
  input: z.input<typeof createHouseholdSchema>
): Promise<AdminActionResult> {
  return adminAction(createHouseholdSchema, input, async ({ name }, actor) => {
    await new AdminHouseholdService().create(actor, name);
  });
}

export async function adminRenameHousehold(
  input: z.input<typeof renameHouseholdSchema>
): Promise<AdminActionResult> {
  return adminAction(renameHouseholdSchema, input, ({ householdId, name }, actor) =>
    new AdminHouseholdService().rename(actor, householdId, name)
  );
}

export async function adminSetHouseholdStatus(
  input: z.input<typeof householdStatusSchema>
): Promise<AdminActionResult> {
  return adminAction(householdStatusSchema, input, async ({ householdId, status, note }, actor) => {
    await new AdminHouseholdService().setStatus(actor, householdId, status, note);
  });
}

export async function adminSetHouseholdEntitlements(
  input: z.input<typeof householdEntitlementsSchema>
): Promise<AdminActionResult> {
  return adminAction(householdEntitlementsSchema, input, (data, actor) =>
    new AdminHouseholdService().setEntitlements(actor, data)
  );
}
