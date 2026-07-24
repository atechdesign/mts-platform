import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { requirePermission } from "../middlewares/require-permission";
import { WORKFLOW_PERMISSION_KEYS } from "../lib/workflow-permission-keys";
import {
  getOutboxSummary,
  retryOutboxJob,
  recoverStaleOutboxLocks,
} from "../services/workflow-outbox.service";
import { getFlagConfig, isFlagEnabled, WORKFLOW_FLAGS } from "../lib/workflow-feature-flags";
import { ok } from "../lib/api-response";
import { pool } from "../db";
import { z } from "zod";
import {
  retryCertificateBatch,
  BatchTooLargeError,
  MAX_CERT_BATCH,
} from "../services/annual-certificate-batch.service";

/**
 * Workflow v2 operations/observability endpoints (Task 0.3).
 *
 * Telemetry + safe re-queue for the durable outbox. Everything here is gated by
 * `workflow.automation.retry` and can ONLY move delivery state (retry a failed
 * job, recover a stale lock) — it can never approve/pay/issue or otherwise
 * change a business decision. New endpoints use the standard `{status,data}`
 * envelope (ADR 0006 / cross-project-conventions §1).
 */
const router = Router();
const requireAutomationRetry = requirePermission(
  WORKFLOW_PERMISSION_KEYS.WORKFLOW_AUTOMATION_RETRY,
);

router.get(
  "/workflow-operations/outbox/summary",
  requireAuth,
  requireAutomationRetry,
  async (_req: Request, res: Response) => {
    res.json(ok({ outbox: await getOutboxSummary() }));
  },
);

router.post(
  "/workflow-operations/outbox/:id/retry",
  requireAuth,
  requireAutomationRetry,
  async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const requeued = await retryOutboxJob(id);
    if (!requeued) {
      res.status(404).json({
        error: "NOT_FOUND",
        message: "Outbox job not found or not in a retryable state",
      });
      return;
    }
    res.json(ok({ id, status: "pending" }));
  },
);

router.post(
  "/workflow-operations/outbox/recover-stale-locks",
  requireAuth,
  requireAutomationRetry,
  async (_req: Request, res: Response) => {
    res.json(ok({ recovered: await recoverStaleOutboxLocks() }));
  },
);

router.get(
  "/workflow-operations/flags",
  requireAuth,
  requireAutomationRetry,
  async (_req: Request, res: Response) => {
    res.json(ok({ flags: await getFlagConfig() }));
  },
);

// ── Task 1.7 — safe annual-certificate retry batch (automation, not approval) ──
const requireAnnualAutomationRetry = requirePermission(
  WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_AUTOMATION_RETRY,
);
const retryBatchSchema = z.object({
  items: z
    .array(
      z.object({
        applicationId: z.string().uuid(),
        expectedVersion: z.number().int().gte(0).optional(),
        idempotencyKey: z.string().min(1).optional(),
      }),
    )
    .min(1)
    .max(MAX_CERT_BATCH),
});

router.post(
  "/workflow-operations/annual-certificates/retry-batch",
  requireAuth,
  requireAnnualAutomationRetry,
  async (req: Request, res: Response) => {
    const parsed = retryBatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "VALIDATION_ERROR",
        message: `Provide 1–${MAX_CERT_BATCH} items with a valid applicationId`,
        details: parsed.error.flatten(),
      });
      return;
    }
    try {
      const results = await retryCertificateBatch(pool, parsed.data.items, {
        // Cohort guard: only re-queue applications whose company is in the
        // annual-plan write cohort (canary-safe). Settling is otherwise the
        // worker's job — this never bypasses its signer/approved/paid gates.
        isCohortEnabled: (companyId) =>
          isFlagEnabled(WORKFLOW_FLAGS.ANNUAL_PLAN_V2_WRITE, {
            companyId: companyId ?? null,
          }),
      });
      const summary = results.reduce<Record<string, number>>((acc, r) => {
        acc[r.status] = (acc[r.status] ?? 0) + 1;
        return acc;
      }, {});
      res.json(ok({ results, summary }));
    } catch (err) {
      if (err instanceof BatchTooLargeError) {
        res.status(err.status).json({ error: err.code, message: err.message });
        return;
      }
      res.status(500).json({ error: "INTERNAL_ERROR", message: "Batch failed" });
    }
  },
);

export default router;
