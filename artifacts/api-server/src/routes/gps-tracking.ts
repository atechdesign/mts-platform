import { Router, type Request, type Response } from "express";
import { z } from "zod";
import { pool } from "../db";
import { requireAuth } from "../middlewares/require-auth";
import { requirePermission } from "../middlewares/require-permission";
import { WORKFLOW_PERMISSION_KEYS } from "../lib/workflow-permission-keys";
import { WORKFLOW_FLAGS, isFlagEnabled } from "../lib/workflow-feature-flags";
import {
  ingestGpsPoint,
  bindDeviceTrip,
  getManifestGps,
} from "../services/flow03/gps-trip.service";

/**
 * Device-scoped GPS tracking routes (Task 5.5, slice 2).
 *
 * - POST /api/integrations/gps/points — HARDWARE-authenticated ingest (device
 *   HMAC signature, NOT a user JWT), behind the `movement_gps_enabled` flag.
 * - POST /api/transport-manifests/:id/gps/bind — bind a device to a manifest trip.
 * - GET  /api/transport-manifests/:id/gps — company-scoped trip points.
 *
 * Additive — the legacy anonymous `POST /api/gps/points` (portal-gps) is untouched.
 */
const router: Router = Router();

const ingestSchema = z.object({
  deviceId: z.string().trim().min(1),
  providerEventId: z.string().trim().min(1),
  lat: z.number(),
  lng: z.number(),
  speedKph: z.number().nullish(),
  headingDeg: z.number().nullish(),
  recordedAt: z.string().trim().min(1),
  raw: z.unknown().optional(),
  signature: z.string().trim().min(1),
});

// Device-authenticated — no requireAuth (a user JWT must NOT be able to post as
// hardware). The HMAC over the canonical payload is the credential.
router.post("/integrations/gps/points", async (req: Request, res: Response) => {
  try {
    if (!(await isFlagEnabled(WORKFLOW_FLAGS.MOVEMENT_GPS, {}))) {
      res.status(404).json({ error: "movement_gps_not_enabled" });
      return;
    }
    const parsed = ingestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "VALIDATION_ERROR", details: parsed.error.flatten() });
      return;
    }
    const result = await ingestGpsPoint(parsed.data);
    if (!result.ok) {
      res.status(result.reason === "unauthorized" ? 401 : 422).json({ error: result.reason });
      return;
    }
    res.json({ ok: true, deduped: result.deduped, manifestId: result.manifestId });
  } catch (e: any) {
    res.status(500).json({ error: e?.message ?? "gps ingest failed" });
  }
});

/** Confirm the caller may act on this manifest (own company, or government). */
async function ownsManifest(req: Request, manifestId: string): Promise<"ok" | "not_found" | "forbidden"> {
  const m = (await pool.query(`SELECT company_id FROM transport_manifests WHERE id=$1`, [manifestId])).rows[0];
  if (!m) return "not_found";
  const companyId = (req.user as { companyId?: number } | undefined)?.companyId;
  if (companyId != null && m.company_id != null && Number(m.company_id) !== Number(companyId)) {
    return "forbidden";
  }
  return "ok";
}

router.post(
  "/transport-manifests/:id/gps/bind",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.TRANSPORT_DISPATCH),
  async (req: Request, res: Response) => {
    try {
      if (!(await isFlagEnabled(WORKFLOW_FLAGS.MOVEMENT_GPS, {
        companyId: (req.user as { companyId?: number } | undefined)?.companyId,
      }))) {
        res.status(404).json({ error: "movement_gps_not_enabled" });
        return;
      }
      const deviceId = String(req.body?.deviceId ?? "").trim();
      if (!deviceId) {
        res.status(400).json({ error: "missing_device_id" });
        return;
      }
      const manifestId = String(req.params.id);
      const own = await ownsManifest(req, manifestId);
      if (own !== "ok") {
        res.status(own === "not_found" ? 404 : 403).json({ error: own });
        return;
      }
      const binding = await bindDeviceTrip(manifestId, deviceId);
      res.json({ ok: true, bindingId: binding.id });
    } catch (e: any) {
      res.status(500).json({ error: e?.message ?? "gps bind failed" });
    }
  },
);

router.get(
  "/transport-manifests/:id/gps",
  requireAuth,
  async (req: Request, res: Response) => {
    try {
      const u = req.user as { companyId?: number } | undefined;
      // Government callers (no companyId) read nationally; companies are scoped.
      const result = await getManifestGps(String(req.params.id), {
        companyId: u?.companyId ?? null,
        national: u?.companyId == null,
      });
      if (!result.ok) {
        res.status(result.reason === "not_found" ? 404 : 403).json({ error: result.reason });
        return;
      }
      res.json({ ok: true, points: result.points });
    } catch (e: any) {
      res.status(500).json({ error: e?.message ?? "gps read failed" });
    }
  },
);

export default router;
