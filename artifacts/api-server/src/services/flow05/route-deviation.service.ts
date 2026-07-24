import { pool } from "../../db";
import { pointToPolylineMeters, type GeoPoint } from "../../lib/geo-distance";
import { evaluateAlertRules, type AlertRule } from "../../lib/monitoring-rules";
import { incidentDedupeKey } from "../../lib/monitoring-correlation";
import { raiseIncident } from "./monitoring-incidents.service";

/**
 * Flow 05 (Task 8.2) — route-corridor definition + GPS route-deviation.
 *
 * A movement's planned route is stored as a versioned corridor (polyline + a
 * tolerance in metres). An ingested GPS point is measured against the latest
 * corridor; a point beyond tolerance is a deviation that feeds the published
 * alert ruleset (maxRouteDeviationMeters) and raises a deduped advisory incident
 * — never an automatic legal hold. No corridor ⇒ no deviation signal (silent).
 */

const DEFAULT_TOLERANCE_M = 500;

export class RouteCorridorError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export interface DefineCorridorInput {
  geometry: [number, number][]; // [lng, lat] pairs (GeoJSON order)
  toleranceMeters?: number;
  decisionSource?: string | null;
}

/** Define (version) the planned corridor for a manifest. */
export async function defineCorridor(
  manifestId: string,
  input: DefineCorridorInput,
  actor: { id?: number | null },
): Promise<{ id: string; version: number; toleranceMeters: number }> {
  if (!manifestId) throw new RouteCorridorError(422, "VALIDATION_ERROR", "manifestId required");
  if (!Array.isArray(input.geometry) || input.geometry.length < 2) {
    throw new RouteCorridorError(422, "VALIDATION_ERROR", "geometry must be a polyline of ≥2 [lng,lat] points");
  }
  if (!input.geometry.every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => Number.isFinite(n)))) {
    throw new RouteCorridorError(422, "VALIDATION_ERROR", "geometry points must be [lng,lat] numbers");
  }
  const tolerance = Number.isFinite(Number(input.toleranceMeters)) && Number(input.toleranceMeters) > 0
    ? Number(input.toleranceMeters)
    : DEFAULT_TOLERANCE_M;

  const next = (
    await pool.query(`SELECT COALESCE(MAX(version),0)+1 AS v FROM trip_route_corridors WHERE manifest_id=$1`, [manifestId])
  ).rows[0].v;
  const ins = await pool.query(
    `INSERT INTO trip_route_corridors (manifest_id, version, geometry, tolerance_meters, decision_source, effective_from)
     VALUES ($1,$2,$3::jsonb,$4,$5, now())
     RETURNING id, version`,
    [manifestId, next, JSON.stringify(input.geometry), tolerance, input.decisionSource ?? (actor.id != null ? `user:${actor.id}` : "system")],
  );
  return { id: String(ins.rows[0].id), version: Number(ins.rows[0].version), toleranceMeters: tolerance };
}

export interface DeviationResult {
  configured: boolean;
  deviationMeters?: number;
  toleranceMeters?: number;
  beyond?: boolean;
}

/** Measure a GPS point against the manifest's latest corridor. */
export async function checkRouteDeviation(manifestId: string, point: GeoPoint): Promise<DeviationResult> {
  const corr = (
    await pool.query(
      `SELECT geometry, tolerance_meters FROM trip_route_corridors WHERE manifest_id=$1 ORDER BY version DESC LIMIT 1`,
      [manifestId],
    )
  ).rows[0];
  if (!corr) return { configured: false };
  const geometry = (corr.geometry ?? []) as [number, number][];
  const tolerance = Number(corr.tolerance_meters ?? DEFAULT_TOLERANCE_M);
  const deviation = pointToPolylineMeters(point, geometry);
  return {
    configured: true,
    deviationMeters: Number.isFinite(deviation) ? Math.round(deviation) : undefined,
    toleranceMeters: tolerance,
    beyond: Number.isFinite(deviation) && deviation > tolerance,
  };
}

/**
 * Evaluate a GPS point for route deviation and raise deduped incidents per
 * triggered published rule. Best-effort: intended to be called (and caught) from
 * GPS ingestion so it never fails the ingest.
 */
export async function evaluateGpsDeviation(
  manifestId: string,
  point: GeoPoint,
  ctx: { companyId?: number | null; checkpointId?: string | null } = {},
): Promise<void> {
  const dev = await checkRouteDeviation(manifestId, point);
  if (!dev.configured || !dev.beyond || dev.deviationMeters == null) return;

  const rules = await pool.query(`SELECT key, severity, thresholds FROM monitoring_alert_rules WHERE status='published'`);
  if (rules.rowCount === 0) return;
  const triggered = evaluateAlertRules({ routeDeviationMeters: dev.deviationMeters }, rules.rows as AlertRule[]);
  for (const t of triggered) {
    await raiseIncident({
      dedupeKey: incidentDedupeKey({ ruleKey: t.ruleKey, manifestId, checkpointId: ctx.checkpointId ?? null, companyId: ctx.companyId ?? null }),
      severity: t.severity,
      ruleKey: t.ruleKey,
      companyId: ctx.companyId ?? null,
      manifestId,
      evidence: { reason: t.reason, deviationMeters: dev.deviationMeters },
    });
  }
}
