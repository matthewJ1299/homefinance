import { z } from "zod";

/** bcrypt ignores everything past this, so a longer password would be a lie. */
export const MAX_PASSWORD_BYTES = 72;
export const MIN_PASSWORD_LENGTH = 10;

const personFields = {
  name: z.string().trim().min(1, "Your name is required").max(120, "That name is too long"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "That email address is too long")
    .email("Enter a valid email address"),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
    .refine(
      (value) => new TextEncoder().encode(value).length <= MAX_PASSWORD_BYTES,
      "That password is too long. Keep it to 72 characters or fewer."
    ),
  confirmPassword: z.string(),
};

const passwordsMatch = (value: { password: string; confirmPassword: string }) =>
  value.password === value.confirmPassword;
const mismatch = { message: "The two passwords don't match", path: ["confirmPassword"] };

export const registerHouseholdSchema = z
  .object({
    householdName: z
      .string()
      .trim()
      .min(1, "Household name is required")
      .max(120, "That household name is too long"),
    ...personFields,
  })
  .refine(passwordsMatch, mismatch);

export const registerWithInviteSchema = z.object(personFields).refine(passwordsMatch, mismatch);
