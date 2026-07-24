import { z } from "zod";

/**
 * Zod contracts for the versioned shared formula plane (Task 0.5).
 * Variable names/units are strictly whitelisted so the safe evaluator can never
 * be fed an injection or an undeclared reference.
 */

// A declared variable the safe expression may reference. `type` is "number"
// because the evaluator is arithmetic-only; `unit` is display metadata.
export const variableDeclarationSchema = z.object({
  name: z
    .string()
    .regex(/^[a-z][a-z0-9_]{0,39}$/, "variable name must be snake_case"),
  type: z.literal("number").default("number"),
  unit: z.string().regex(/^[a-z][a-z0-9_]{0,19}$/).optional(),
  description: z.string().max(200).optional(),
});
export type VariableDeclaration = z.infer<typeof variableDeclarationSchema>;

export const CURRENCY_WHITELIST = ["LAK", "USD", "THB", "CNY"] as const;
const currencySchema = z.enum(CURRENCY_WHITELIST);
const unitSchema = z.string().regex(/^[a-z][a-z0-9_]{0,19}$/);

const expressionSchema = z
  .string()
  .trim()
  .min(1, "expression is required")
  .max(2000);

export const createDraftSchema = z.object({
  moduleKey: z.string().min(1),
  expression: expressionSchema,
  variables: z.array(variableDeclarationSchema).max(64).default([]),
  currency: currencySchema.nullish(),
  unit: unitSchema.nullish(),
  supersedesId: z.string().uuid().optional(),
});
export type CreateDraftInput = z.infer<typeof createDraftSchema>;

export const previewSchema = z.object({
  moduleKey: z.string().min(1),
  expression: expressionSchema,
  variables: z.array(variableDeclarationSchema).max(64).default([]),
  currency: currencySchema.nullish(),
  unit: unitSchema.nullish(),
  // Concrete numeric values for the declared variables (safe preview only).
  sampleInputs: z.record(z.string(), z.number().finite()).default({}),
});
export type PreviewInput = z.infer<typeof previewSchema>;

export const publishSchema = z.object({
  effectiveFrom: z.string().datetime({ offset: true }).optional(),
  effectiveTo: z.string().datetime({ offset: true }).nullish(),
  expectedVersion: z.number().int().positive().optional(),
  // Representative values used to assert a positive result before publishing.
  representativeInputs: z.record(z.string(), z.number().finite()).default({}),
});
export type PublishInput = z.infer<typeof publishSchema>;

export const listQuerySchema = z.object({
  module: z.string().min(1),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});
