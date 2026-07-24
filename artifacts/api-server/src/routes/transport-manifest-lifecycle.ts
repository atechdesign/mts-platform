import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { requirePermission } from "../middlewares/require-permission";
import { WORKFLOW_PERMISSION_KEYS } from "../lib/workflow-permission-keys";
import { WORKFLOW_FLAGS, isFlagEnabled } from "../lib/workflow-feature-flags";
import {
  departManifest,
  manifestCheckpointArrival,
  manifestDestinationArrival,
  type ManifestLifecycleResult,
} from "../services/flow03/manifest-lifecycle.service";

/**
 * Per-truck physical manifest lifecycle routes (Task 5.5, slice 1).
 *
 * NEW endpoints (the depart endpoint did not exist before) driving the v2
 * physical lane on `transport_manifests.movement_status`. All writes are behind
 * the `movement_physical_enabled` flag (OFF by default) so the legacy manifest
 * lifecycle is untouched until staged rollout. Depart enforces the per-truck
 * fiscal gate (this truck's tax must be paid) — issued ≠ departed.
 */
const router: Router = Router();

// reason → HTTP status for the lifecycle result.
const STATUS_BY_REASON: Record<string, number> = {
  not_found: 404,
  not_owner: 403,
  manifest_terminal: 409,
  manifest_not_approved: 409,
  permit_not_issued: 409,
  per_truck_tax_not_paid: 409,
  stale_version: 409,
};

function respond(res: Response, result: ManifestLifecycleResult): void {
  if (result.ok) {
    res.json({
      ok: true,
      manifestId: result.manifestId,
      movementStatus: result.movementStatus,
      movementVersion: result.movementVersion,
    });
    return;
  }
  const reason = String(result.reason ?? "conflict");
  const status = STATUS_BY_REASON[reason] ?? (reason.startsWith("invalid_transition") ? 422 : 409);
  res.status(status).json({ error: reason, manifestId: result.manifestId });
}

/** Gate every route on the movement-physical flag (scoped by the caller's company). */
async function requireMovementPhysical(req: Request, res: Response): Promise<boolean> {
  const companyId = (req.user as { companyId?: number } | undefined)?.companyId;
  if (!(await isFlagEnabled(WORKFLOW_FLAGS.MOVEMENT_PHYSICAL, { companyId }))) {
    res.status(404).json({ error: "movement_physical_not_enabled" });
    return false;
  }
  return true;
}

function actorOf(req: Request): { userId?: number | null; role?: string; companyId?: number | null } {
  const u = req.user as { id?: number; role?: string; companyId?: number } | undefined;
  return { userId: u?.id ?? null, role: u?.role, companyId: u?.companyId ?? null };
}

router.post(
  "/transport-manifests/:id/depart",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.TRANSPORT_DISPATCH),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireMovementPhysical(req, res))) return;
      respond(res, await departManifest(String(req.params.id), actorOf(req)));
    } catch (e: any) {
      res.status(500).json({ error: e?.message ?? "depart failed" });
    }
  },
);

router.post(
  "/transport-manifests/:id/checkpoint-arrival",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.TRANSPORT_CHECKPOINT),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireMovementPhysical(req, res))) return;
      respond(res, await manifestCheckpointArrival(String(req.params.id), actorOf(req)));
    } catch (e: any) {
      res.status(500).json({ error: e?.message ?? "checkpoint-arrival failed" });
    }
  },
);

router.post(
  "/transport-manifests/:id/destination-arrival",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.TRANSPORT_DESTINATION),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireMovementPhysical(req, res))) return;
      respond(res, await manifestDestinationArrival(String(req.params.id), actorOf(req)));
    } catch (e: any) {
      res.status(500).json({ error: e?.message ?? "destination-arrival failed" });
    }
  },
);

export default router;
