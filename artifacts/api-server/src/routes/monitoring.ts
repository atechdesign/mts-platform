import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { requirePermission } from "../middlewares/require-permission";
import { WORKFLOW_PERMISSION_KEYS } from "../lib/workflow-permission-keys";
import { WORKFLOW_FLAGS, isFlagEnabled } from "../lib/workflow-feature-flags";
import {
  getCheckpointProjection,
  getInTransitProjection,
  getMineAreaProjection,
  getSourceHealth,
  listOpenIncidents,
  type MonitoringScope,
} from "../services/flow05/monitoring-projection.service";
import { transitionIncident, type IncidentAction } from "../services/flow05/monitoring-incidents.service";
import { ingestCheckpointPassage } from "../services/flow05/monitoring.service";
import { defineCorridor, checkRouteDeviation } from "../services/flow05/route-deviation.service";

/**
 * Flow 05 (Task 8.1/8.3 tail) — scoped, freshness-aware monitoring projections +
 * incident lifecycle actions. Additive new endpoints behind the Flow 05 flags
 * (OFF). A company caller (companyId set) is scoped to its own data; a national
 * caller (no companyId, government) reads across all companies.
 */
const router: Router = Router();

function scopeOf(req: Request): MonitoringScope {
  const companyId = (req.user as { companyId?: number } | undefined)?.companyId ?? null;
  return { companyId, national: companyId == null };
}

function actorOf(req: Request) {
  const u = req.user as { id?: number; role?: string } | undefined;
  return { id: u?.id ?? null, role: u?.role ?? null };
}

function fail(res: Response, e: any): void {
  const status = typeof e?.status === "number" ? e.status : 500;
  res.status(status).json({ error: e?.code ?? "internal_error", message: e?.message });
}

async function requireRead(req: Request, res: Response): Promise<boolean> {
  if (!(await isFlagEnabled(WORKFLOW_FLAGS.MONITORING_V2_READ, { companyId: scopeOf(req).companyId ?? undefined }))) {
    res.status(404).json({ error: "monitoring_v2_not_enabled" });
    return false;
  }
  return true;
}

async function requireAlertActions(req: Request, res: Response): Promise<boolean> {
  if (!(await isFlagEnabled(WORKFLOW_FLAGS.MONITORING_ALERT_ACTIONS, { companyId: scopeOf(req).companyId ?? undefined }))) {
    res.status(404).json({ error: "monitoring_alert_actions_not_enabled" });
    return false;
  }
  return true;
}

// ── Device-authenticated ingestion (HARDWARE HMAC, NOT a user JWT) ─────────
// Additive: feeds the projections with real checkpoint/WIM readings without
// touching the legacy /api/wim proxy. Behind the monitoring read flag.
router.post("/integrations/checkpoint/passages", async (req: Request, res: Response) => {
  try {
    if (!(await isFlagEnabled(WORKFLOW_FLAGS.MONITORING_V2_READ, {}))) {
      res.status(404).json({ error: "monitoring_v2_not_enabled" });
      return;
    }
    const result = await ingestCheckpointPassage(req.body ?? {});
    if (!result.ok) {
      res.status(result.reason === "unauthorized" ? 401 : 422).json({ error: result.reason });
      return;
    }
    res.json({
      ok: true,
      passageId: result.passageId,
      correlationStatus: result.correlationStatus,
      manifestId: result.manifestId,
      deduped: result.deduped,
    });
  } catch (e: any) {
    fail(res, e);
  }
});

// ── Route corridor: define the planned route + read current deviation ──────
router.post(
  "/transport-manifests/:id/route-corridor",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.MONITORING_SOURCE_CONFIGURE),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireRead(req, res))) return;
      const b = req.body ?? {};
      const result = await defineCorridor(
        String(req.params.id),
        { geometry: b.geometry, toleranceMeters: b.toleranceMeters, decisionSource: b.decisionSource },
        actorOf(req),
      );
      res.status(201).json({ corridor: result });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

router.get(
  "/transport-manifests/:id/route-deviation",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.MONITORING_READ_OWN),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireRead(req, res))) return;
      const lat = Number(req.query.lat);
      const lng = Number(req.query.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        res.status(400).json({ error: "VALIDATION_ERROR", message: "lat + lng required" });
        return;
      }
      res.json(await checkRouteDeviation(String(req.params.id), { lat, lng }));
    } catch (e: any) {
      fail(res, e);
    }
  },
);

// ── Scoped read projections (each dimension reports its freshness) ─────────
const PROJECTIONS: Record<string, (s: MonitoringScope) => Promise<unknown>> = {
  "mine-area": getMineAreaProjection,
  "in-transit": getInTransitProjection,
  checkpoint: getCheckpointProjection,
};

for (const [path, fn] of Object.entries(PROJECTIONS)) {
  router.get(
    `/monitoring/${path}`,
    requireAuth,
    requirePermission(WORKFLOW_PERMISSION_KEYS.MONITORING_READ_OWN),
    async (req: Request, res: Response) => {
      try {
        if (!(await requireRead(req, res))) return;
        res.json(await fn(scopeOf(req)));
      } catch (e: any) {
        fail(res, e);
      }
    },
  );
}

router.get(
  "/monitoring/sources",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.MONITORING_READ_OWN),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireRead(req, res))) return;
      res.json(await getSourceHealth(scopeOf(req)));
    } catch (e: any) {
      fail(res, e);
    }
  },
);

router.get(
  "/monitoring/incidents",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.MONITORING_READ_OWN),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireRead(req, res))) return;
      res.json(await listOpenIncidents(scopeOf(req)));
    } catch (e: any) {
      fail(res, e);
    }
  },
);

// ── Incident lifecycle actions ─────────────────────────────────────────────
const ACTION_PERMISSION: Record<IncidentAction, string> = {
  acknowledge: WORKFLOW_PERMISSION_KEYS.MONITORING_ALERT_ACKNOWLEDGE,
  resolve: WORKFLOW_PERMISSION_KEYS.MONITORING_ALERT_RESOLVE,
  dismiss: WORKFLOW_PERMISSION_KEYS.MONITORING_ALERT_RESOLVE,
};

function incidentActionRoute(action: IncidentAction) {
  return [
    requireAuth,
    requirePermission(ACTION_PERMISSION[action]),
    async (req: Request, res: Response) => {
      try {
        if (!(await requireAlertActions(req, res))) return;
        const result = await transitionIncident(String(req.params.id), action, actorOf(req), req.body?.expectedVersion);
        res.json({ incident: result });
      } catch (e: any) {
        fail(res, e);
      }
    },
  ] as const;
}

router.post("/monitoring/incidents/:id/acknowledge", ...incidentActionRoute("acknowledge"));
router.post("/monitoring/incidents/:id/resolve", ...incidentActionRoute("resolve"));
router.post("/monitoring/incidents/:id/dismiss", ...incidentActionRoute("dismiss"));

export default router;
