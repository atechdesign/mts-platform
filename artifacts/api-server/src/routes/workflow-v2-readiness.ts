import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { requirePermission } from "../middlewares/require-permission";
import { WORKFLOW_PERMISSION_KEYS } from "../lib/workflow-permission-keys";
import { runWorkflowV2Reconciliation } from "../services/workflow-v2-reconciliation.service";

/**
 * Workflow v2 canary-readiness endpoint (Phase 12 / Task 12.3). Runs the shadow
 * reconciliation invariants and reports readiness. Automation/reconciliation gated
 * (super_admin is implicitly granted WORKFLOW_AUTOMATION_RETRY). Read-only.
 */
const router: Router = Router();

router.get(
  "/workflow-v2-readiness",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.WORKFLOW_AUTOMATION_RETRY),
  async (_req: Request, res: Response) => {
    try {
      const report = await runWorkflowV2Reconciliation();
      const violations = report.checks.filter((c) => !c.ok);
      res.json({
        ready: report.ready,
        checkedAt: new Date().toISOString(),
        summary: {
          total: report.checks.length,
          passed: report.checks.filter((c) => c.ok && !c.skipped).length,
          skipped: report.checks.filter((c) => c.skipped).length,
          violated: violations.length,
        },
        violations,
        checks: report.checks,
      });
    } catch (e: any) {
      res.status(500).json({ error: e?.message ?? "reconciliation failed" });
    }
  },
);

export default router;
