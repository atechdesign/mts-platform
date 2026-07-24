import { Router, type Request, type Response, type NextFunction } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { requirePermission } from "../middlewares/require-permission";
import { WORKFLOW_PERMISSION_KEYS } from "../lib/workflow-permission-keys";
import { WORKFLOW_FLAGS, isFlagEnabled } from "../lib/workflow-feature-flags";
import * as ctrl from "../controllers/annual-plans.controller";

/**
 * Annual Plan application routes (Task 1.1). New endpoints — `{status,data}`
 * envelope, behind the annual_plan_v2 flags (a disabled flag returns 404 so the
 * feature is invisible outside the cohort). Company self-service is authorized
 * by company ownership (enforced in the service), not a permission key; the
 * government inbox is gated by `annual_plan.review`.
 */

function requireAnnualPlanFlag(flagKey: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const companyId = (req.user as { companyId?: unknown } | undefined)?.companyId;
    const enabled = await isFlagEnabled(flagKey, {
      companyId: companyId != null ? Number(companyId) : null,
    });
    if (!enabled) {
      res.status(404).json({ error: "NOT_FOUND", message: "Not found" });
      return;
    }
    next();
  };
}

const router = Router();
const readFlag = requireAnnualPlanFlag(WORKFLOW_FLAGS.ANNUAL_PLAN_V2_READ);
const writeFlag = requireAnnualPlanFlag(WORKFLOW_FLAGS.ANNUAL_PLAN_V2_WRITE);
const paymentFlag = requireAnnualPlanFlag(WORKFLOW_FLAGS.ANNUAL_PLAN_PAYMENT_SESSION);

/** Dev/test-only routes must never mount in production. */
function devOnly(_req: Request, res: Response, next: NextFunction): void {
  if (process.env.NODE_ENV === "production") {
    res.status(404).json({ error: "NOT_FOUND", message: "Not found" });
    return;
  }
  next();
}

router.post("/annual-plan-applications", requireAuth, writeFlag, ctrl.createApplicationHandler);
// Static segments MUST precede the `:id` param route.
router.get("/annual-plan-applications/me", requireAuth, readFlag, ctrl.listMyApplicationsHandler);
router.get(
  "/annual-plan-applications/inbox",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_REVIEW),
  ctrl.listInboxHandler,
);
// Every application, any review status — feeds admin's quota-management KPI
// cards (e.g. "awaiting payment"), which need more than the pending_review
// inbox. Same reviewer permission as the inbox.
router.get(
  "/annual-plan-applications/all",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_REVIEW),
  ctrl.listAllApplicationsHandler,
);
// Task 1.6 — copy a prior plan into a clean draft (static routes before `:id`).
router.get(
  "/annual-plan-applications/copy-sources",
  requireAuth,
  readFlag,
  ctrl.listCopySourcesHandler,
);
router.post(
  "/annual-plan-applications/copy-from-prior",
  requireAuth,
  writeFlag,
  ctrl.copyFromPriorHandler,
);
router.get("/annual-plan-applications/:id", requireAuth, readFlag, ctrl.getApplicationHandler);
// Stage 3 — full immutable audit history (every state change + signature, with
// actor id/role/timestamp). Same read audience as the detail: a company sees
// only its own; a government reviewer sees any.
router.get(
  "/annual-plan-applications/:id/audit",
  requireAuth,
  readFlag,
  ctrl.getAuditTrailHandler,
);
router.patch("/annual-plan-applications/:id", requireAuth, writeFlag, ctrl.patchApplicationHandler);
router.post(
  "/annual-plan-applications/:id/submit",
  requireAuth,
  writeFlag,
  ctrl.submitApplicationHandler,
);
router.post(
  "/annual-plan-applications/:id/resubmit",
  requireAuth,
  writeFlag,
  ctrl.resubmitApplicationHandler,
);
router.post(
  "/annual-plan-applications/:id/cancel",
  requireAuth,
  writeFlag,
  ctrl.cancelApplicationHandler,
);
// DGM review — permission-gated (a minister without `annual_plan.review` is 403).
router.post(
  "/annual-plan-applications/:id/review",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_REVIEW),
  ctrl.reviewApplicationHandler,
);

// Fee override (Stage 2) — authorized reviewers only (same permission as the
// review inbox). Sets/clears the manual fee that overrides the computed formula.
router.post(
  "/annual-plan-applications/:id/fee-override",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_REVIEW),
  ctrl.setFeeOverrideHandler,
);

// Payment (Task 1.3 dev/v1 slice) — session behind the payment-session flag.
router.post(
  "/annual-plan-applications/:id/payment-session",
  requireAuth,
  paymentFlag,
  ctrl.paymentSessionHandler,
);
router.get(
  "/annual-plan-applications/:id/payment",
  requireAuth,
  readFlag,
  ctrl.getPaymentHandler,
);
router.get(
  "/annual-plan-applications/:id/quality-inspection-readiness",
  requireAuth,
  readFlag,
  ctrl.readinessHandler,
);
// DEV/TEST ONLY — simulate a verified paid callback (never in production).
router.post(
  "/dev/payment-orders/:id/confirm",
  devOnly,
  requireAuth,
  ctrl.devConfirmPaymentHandler,
);

export default router;
