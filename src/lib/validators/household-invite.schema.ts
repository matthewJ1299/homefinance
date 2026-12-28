import { z } from "zod";

export const createHouseholdInviteSchema = z.object({
  /** Blank means anyone holding the link can use it. */
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254, "That email is too long.")
    .refine((v) => v === "" || z.string().email().safeParse(v).success, {
      message: "That doesn't look like an email address.",
    })
    .nullish()
    .transform((v) => v || null),
});

export const revokeHouseholdInviteSchema = z.object({
  inviteId: z.number().int().positive(),
});

export type CreateHouseholdInviteInput = z.input<typeof createHouseholdInviteSchema>;
