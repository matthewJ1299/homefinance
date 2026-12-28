import { z } from "zod";
import { ACCESS_STATUSES, HOUSEHOLD_ROLES } from "@/lib/access/account-access";
import { FEATURE_KEYS } from "@/lib/features/registry";

const id = z.number().int().positive().max(2_147_483_647);
const householdName = z
  .string()
  .trim()
  .min(1, "Give the house a name")
  .max(120, "Keep the house name under 120 characters");
const personName = z
  .string()
  .trim()
  .min(1, "Enter their name")
  .max(120, "Keep the name under 120 characters");
const email = z.string().trim().email("Enter a valid email address");
/** Blank means "generate one for me". */
const optionalPassword = z
  .string()
  .refine((v) => v === "" || v.length >= 10, "Password must be at least 10 characters")
  .transform((v) => v || null);

export const createHouseholdSchema = z.object({ name: householdName });

export const createHouseholdWithOwnerSchema = z.object({
  householdName,
  ownerName: personName,
  ownerEmail: email,
  ownerPassword: optionalPassword,
});

export const createUserInHouseholdSchema = z.object({
  householdId: id,
  name: personName,
  email,
  password: optionalPassword,
  householdRole: z.enum(HOUSEHOLD_ROLES),
});

export const renameHouseholdSchema = z.object({ householdId: id, name: householdName });

export const householdStatusSchema = z.object({
  householdId: id,
  status: z.enum(ACCESS_STATUSES),
});

export const householdEntitlementsSchema = z.object({
  householdId: id,
  enabledFeatures: z.array(z.enum(FEATURE_KEYS)),
  aiTier: z.enum(["free", "paid"]),
});

export const userStatusSchema = z.object({ userId: id, status: z.enum(ACCESS_STATUSES) });
export const userRoleSchema = z.object({ userId: id, role: z.enum(HOUSEHOLD_ROLES) });
export const userSuperAdminSchema = z.object({ userId: id, isSuperAdmin: z.boolean() });
export const userMoveSchema = z.object({ userId: id, householdId: id });
export const userIdSchema = z.object({ userId: id });

export const registerHouseholdSchema = z.object({
  householdName: z.string().trim().min(1, "Household name is required").max(120),
  name: z.string().trim().min(1, "Your name is required").max(120),
  email: z.string().trim().email("Valid email required"),
  password: z.string().min(10, "Password must be at least 10 characters"),
});
