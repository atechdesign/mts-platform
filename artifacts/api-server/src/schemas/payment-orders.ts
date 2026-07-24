import { z } from "zod";

/**
 * Zod validation for payment-order inputs (Phase 0 / Task 0.2).
 *
 * Consumed by the Phase 1+ payment routes. Kept provider-agnostic here — a
 * concrete provider callback schema is added when the approved provider spec is
 * locked (plan Task 0.1 / Task 1.3), never guessed from the calculation TaxRIS
 * contract.
 */

const amountSchema = z.union([
  z.number().positive(),
  z.string().regex(/^\d+(\.\d{1,2})?$/, "amount must be a positive decimal"),
]);

export const createPaymentOrderSchema = z.object({
  purpose: z.string().min(1),
  entityType: z.string().min(1),
  entityId: z.string().min(1),
  companyId: z.number().int().positive().optional(),
  provider: z.string().min(1),
  idempotencyKey: z.string().min(1),
  amount: amountSchema,
  currency: z.string().min(1).max(8).default("LAK"),
  expiresAt: z.coerce.date().optional(),
});
export type CreatePaymentOrderBody = z.infer<typeof createPaymentOrderSchema>;

/**
 * Generic provider payment-event body. At least one of providerEventId /
 * providerTransactionRef is required so the event can be deduped — a duplicate
 * of either is a no-op at the service + DB (unique index) layers.
 */
export const providerPaymentEventSchema = z
  .object({
    providerEventId: z.string().min(1).optional(),
    providerTransactionRef: z.string().min(1).optional(),
    status: z.string().min(1),
    amount: amountSchema.optional(),
    currency: z.string().min(1).max(8).optional(),
  })
  .refine((d) => Boolean(d.providerEventId || d.providerTransactionRef), {
    message: "providerEventId or providerTransactionRef is required",
  });
export type ProviderPaymentEventBody = z.infer<typeof providerPaymentEventSchema>;
