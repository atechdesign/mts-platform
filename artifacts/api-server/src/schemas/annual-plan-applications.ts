import { z } from "zod";

/**
 * Zod contract for the Annual Plan application aggregate (ADR 0006, Task 1.1).
 *
 * The five-section `fullPlan` snapshot is kept as a flexible passthrough object
 * (the exact section shape is finalized with the Portal form in Phase 2); the
 * load-bearing `allocations` array — which drives the issued quota — is
 * validated strictly here. The server re-derives/normalizes mineral, unit,
 * period and company/project lineage; client lineage labels are never trusted.
 */

const positiveQuantity = z.union([
  z.number().positive(),
  z.string().regex(/^\d+(\.\d{1,3})?$/, "quantity must be a positive number"),
]);

export const allocationInputSchema = z.object({
  // Client sends the mineral label + period; the server normalizes the mineral
  // and validates the period id against master/config.
  mineral: z.string().min(1),
  unit: z.string().min(1),
  periodId: z.string().min(1),
  requestedQuantity: positiveQuantity,
});
export type AllocationInput = z.infer<typeof allocationInputSchema>;

// Five-section plan snapshot — flexible passthrough; `salesPlan` (when present)
// is the allocation source matrix cross-checked in the service.
const fullPlanSchema = z.object({}).passthrough();

const baseApplicationBody = z.object({
  concessionProjectId: z.number().int().positive(),
  planYear: z.number().int().gte(2000).lte(2100),
  fullPlan: fullPlanSchema.optional(),
  allocations: z
    .array(allocationInputSchema)
    .min(1, "at least one allocation is required")
    .superRefine((allocations, ctx) => {
      // No duplicate (mineral, period) allocation key within one submission.
      const seen = new Set<string>();
      allocations.forEach((a, i) => {
        const key = `${a.mineral.trim().toLowerCase()}::${a.periodId}`;
        if (seen.has(key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `duplicate allocation for mineral+period at index ${i}`,
            path: [i],
          });
        }
        seen.add(key);
      });
    }),
});

export const createApplicationSchema = baseApplicationBody.extend({
  intent: z.enum(["draft", "submit"]).default("draft"),
});
export type CreateApplicationBody = z.infer<typeof createApplicationSchema>;

export const patchApplicationSchema = z.object({
  expectedVersion: z.number().int().gte(0),
  fullPlan: fullPlanSchema.optional(),
  allocations: baseApplicationBody.shape.allocations.optional(),
});
export type PatchApplicationBody = z.infer<typeof patchApplicationSchema>;

export const reviewApplicationSchema = z
  .object({
    expectedVersion: z.number().int().gte(0),
    decision: z.enum(["approve", "reject", "request_changes"]),
    reason: z.string().min(1).optional(),
    // JSON-pointer-ish field annotations for reject / request_changes.
    fieldAnnotations: z
      .array(z.object({ path: z.string().min(1), message: z.string().min(1) }))
      .optional(),
  })
  .superRefine((body, ctx) => {
    if (body.decision !== "approve" && !body.reason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "reason is required for reject / request_changes",
        path: ["reason"],
      });
    }
  });
export type ReviewApplicationBody = z.infer<typeof reviewApplicationSchema>;

export const cancelApplicationSchema = z.object({
  expectedVersion: z.number().int().gte(0),
  reason: z.string().min(1),
});
export type CancelApplicationBody = z.infer<typeof cancelApplicationSchema>;

// Stage 2 — authorized fee override. `amount` null/omitted clears the override
// and reverts to the computed formula fee; a set value must be positive.
export const setCustomFeeSchema = z.object({
  expectedVersion: z.number().int().gte(0).optional(),
  amount: z
    .union([z.number().positive(), z.string().regex(/^\d+(\.\d{1,2})?$/), z.null()])
    .optional(),
  currency: z.string().trim().min(3).max(8).optional(),
  reason: z.string().trim().min(1).max(500).optional(),
});
export type SetCustomFeeBody = z.infer<typeof setCustomFeeSchema>;
