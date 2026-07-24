import { z } from "zod";

/**
 * State-Assets resource-calculation data-entry input (Task 5.3).
 *
 * The State-Assets preparer edits the mineral lines + export routing; the server
 * is authoritative for the derived totals (`salesValue`/`totalValue`), so those
 * are OPTIONAL display hints here — {@link recomputeResourceCalcTotals} in
 * resource-calculation-workflow.service recomputes them and they never
 * participate in the frozen input hash. `rate` (royalty rate) is entered until a
 * later slice resolves it from the rate plane.
 */
export const resourceCalcItemInputSchema = z.object({
  mineralType: z.string().trim().min(1),
  quantity: z.string().trim().min(1),
  quantityUnit: z.string().trim().optional(),
  marketPrice: z.string().trim().optional(),
  unitPrice: z.string().trim().optional(),
  rate: z.string().trim().optional(),
  moisture: z.string().trim().optional(),
  quality: z.string().trim().optional(),
  contractNumber: z.string().trim().optional(),
  date: z.string().trim().optional(),
  // Server-derived — accepted but treated as display hints only.
  salesValue: z.string().trim().optional(),
  totalValue: z.string().trim().optional(),
});

export const stateAssetsInputSchema = z.object({
  mineral: z.string().trim().optional(),
  items: z.array(resourceCalcItemInputSchema).min(1),
  exportCheckpoint: z.string().trim().optional(),
  transitCountry: z.string().trim().optional(),
  destinationCountry: z.string().trim().optional(),
  hsCode: z.string().trim().optional(),
  productType: z.string().trim().optional(),
  // Optimistic-lock guard (maps to the If-Match header / calc row_version) +
  // idempotency key for the data-entry PUT.
  expectedVersion: z.number().int().nonnegative().optional(),
  idempotencyKey: z.string().trim().min(1).optional(),
});

export type ResourceCalcItemInput = z.infer<typeof resourceCalcItemInputSchema>;
export type StateAssetsInput = z.infer<typeof stateAssetsInputSchema>;
