import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { WORKFLOW_FLAGS, isFlagEnabled } from "../lib/workflow-feature-flags";
import { ok } from "../lib/api-response";
import { getMovementCaseProjection } from "../services/flow03/case-projection.service";

/**
 * Flow 03 movement-case tracking (Task 5.1). One projection with the legal /
 * fiscal / physical lanes + allowed actions + reconciliation warnings that
 * Admin/Portal/App all consume. Scoped: a company sees its own case; a foreign
 * id is 404. Behind the movement_case_v2 read flag.
 */
const router = Router();

router.get("/workflow-tracking/sales-declarations/:id", requireAuth, async (req: Request, res: Response) => {
  const cid = (req.user as { companyId?: unknown } | undefined)?.companyId;
  const companyId = cid != null ? Number(cid) : null;
  if (!(await isFlagEnabled(WORKFLOW_FLAGS.MOVEMENT_CASE_V2_READ, { companyId }))) {
    res.status(404).json({ error: "NOT_FOUND", message: "Not found" });
    return;
  }
  const proj = await getMovementCaseProjection({ companyId }, Number(req.params.id));
  if (!proj) {
    res.status(404).json({ error: "NOT_FOUND", message: "Movement case not found" });
    return;
  }
  res.json(ok(proj));
});

export default router;
