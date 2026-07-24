/**
 * Zod schemas for the quota-approval submission endpoints.
 *
 * These are intentionally narrow whitelists — they `omit` every
 * server-managed field so a portal user cannot inject elevated state
 * (e.g. `approvalStatus: 'approved'`, a different `approvedByUserId`,
 * a pre-seeded `quantityRemaining`, etc.) by sending it in the body.
 *
 * See: services/quotas-db.service.ts → `submitRequest`
 */
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import {
  quotaPlansTable,
  quotaSalesTable,
} from "../db/schema/quotas";

// Fields the server (and ONLY the server) is allowed to write when a
// request is created — never accept these from the client body.
const SERVER_MANAGED_PLAN_FIELDS = {
  id: true,
  approvalStatus: true,
  submittedByUserId: true,
  submittedAt: true,
  workflowId: true,
  currentStep: true,
  approvedByUserId: true,
  approvedAt: true,
  rejectionReason: true,
  status: true,
  quantityRemaining: true,
  quantityConsumed: true,
  createdAt: true,
} as const;

const SERVER_MANAGED_SALE_FIELDS = {
  id: true,
  approvalStatus: true,
  submittedByUserId: true,
  submittedAt: true,
  workflowId: true,
  currentStep: true,
  approvedByUserId: true,
  approvedAt: true,
  rejectionReason: true,
  createdAt: true,
} as const;

/**
 * Quota PLAN submission — accepts the business fields (year, mineralType,
 * planAmount, etc.) but rejects every server-managed column. companyId/tin
 * may still appear, but the route handler will overwrite them with values
 * derived from the authenticated user's company (unless the caller is a
 * government role acting on behalf of a company).
 */
export const submitQuotaPlanSchema = createInsertSchema(quotaPlansTable)
  .omit(SERVER_MANAGED_PLAN_FIELDS)
  .partial()
  .extend({
    year: z.number().int().positive(),
    // companyName is optional here — the route handler fills it from
    // resolveCompanyForUser for company-portal callers who don't send it.
    // Government callers acting on behalf of a company MUST provide it.
    companyName: z.string().min(1, "companyName required").optional(),
    planAmount: z.union([z.string(), z.number()]).refine(
      (v) => v != null && String(v).trim().length > 0,
      "planAmount required",
    ),
  });

export type SubmitQuotaPlanInput = z.infer<typeof submitQuotaPlanSchema>;

/**
 * Quota SALE submission — same approach. `status` is NOT omitted because
 * quota_sales has no `status` column (only `approvalStatus`), so the
 * service code never writes one. We treat the sale insert similarly.
 */
export const submitQuotaSaleSchema = createInsertSchema(quotaSalesTable)
  .omit(SERVER_MANAGED_SALE_FIELDS)
  .partial()
  .extend({
    year: z.number().int().positive(),
    // companyName is optional here — the route handler fills it from
    // resolveCompanyForUser for company-portal callers who don't send it
    // (the portal's sales-request form never collects it), mirroring the
    // annual-plan schema. Government callers acting on behalf of a
    // company MUST provide it.
    companyName: z.string().min(1, "companyName required").optional(),
  });

export type SubmitQuotaSaleInput = z.infer<typeof submitQuotaSaleSchema>;

/**
 * Strip server-managed fields from any object (defense-in-depth). Even
 * after Zod validation, additional sanitization here guarantees the
 * service layer never sees these keys.
 */
export function stripServerManagedQuotaFields<T extends Record<string, any>>(
  payload: T,
): T {
  const out: Record<string, any> = { ...payload };
  for (const k of [
    "id",
    "approvalStatus",
    "approvedByUserId",
    "approvedAt",
    "rejectionReason",
    "quantityRemaining",
    "quantityConsumed",
    "status",
    "submittedByUserId",
    "submittedAt",
    "workflowId",
    "currentStep",
    "createdAt",
  ]) {
    delete out[k];
  }
  return out as T;
}
