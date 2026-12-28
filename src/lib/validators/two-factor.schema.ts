import { z } from "zod";

export const twoFactorPasswordSchema = z.object({
  password: z.string().min(1, "Enter your password.").max(200),
});

/** An app code, or a recovery code where one is accepted. */
export const twoFactorCodeSchema = z.object({
  code: z.string().trim().min(6, "Enter the code.").max(20, "That doesn't look like a code."),
});
