import { z } from "zod";

export const recurringIncomeTypeSchema = z.enum(["salary", "ad_hoc"]);

export const createRecurringIncomeSchema = z.object({
  amount: z.number().int().positive(),
  type: recurringIncomeTypeSchema,
  description: z.string().max(500).optional().nullable(),
  dayOfMonth: z.number().int().min(1).max(31),
  accountId: z.number().int().positive().nullable().optional(),
  /** The day this month's was already entered, so the first repeat is next month's. */
  recordedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const updateRecurringIncomeSchema = z.object({
  amount: z.number().int().positive().optional(),
  type: recurringIncomeTypeSchema.optional(),
  description: z.string().max(500).optional().nullable(),
  dayOfMonth: z.number().int().min(1).max(31).optional(),
  accountId: z.number().int().positive().nullable().optional(),
});
