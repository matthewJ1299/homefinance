import { z } from "zod";
import { optionalCoercedAccountId } from "./coerce-account-id";

export const settleSplitSchema = z.object({
  recipientUserId: z.number().int().positive(),
  amountCents: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  groupId: z.number().int().positive(),
  fromAccountId: optionalCoercedAccountId,
});
export type SettleSplitInput = z.infer<typeof settleSplitSchema>;

export const updateSettlementSchema = z.object({
  settlementId: z.number().int().positive(),
  amountCents: z.number().int().positive(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export type UpdateSettlementInput = z.infer<typeof updateSettlementSchema>;

export const deleteSettlementSchema = z.object({
  settlementId: z.number().int().positive(),
});
export type DeleteSettlementInput = z.infer<typeof deleteSettlementSchema>;
