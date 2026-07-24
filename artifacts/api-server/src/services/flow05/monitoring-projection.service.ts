import { pool } from "../../db";
import {
  classifyFreshness,
  worstFreshness,
  DEFAULT_FRESHNESS_POLICY,
  type FreshnessStatus,
} from "../../lib/monitoring-freshness";

/**
 * Flow 05 (Task 8.1 tail) — scoped, freshness-aware monitoring projections.
 *
 * Read-only assemblers over the canonical monitoring tables. Every source reports
 * live|stale|unavailable|not_configured from its own policy + last observation, so
 * a projection never presents stale telemetry as live. Company callers see only
 * their own scope; a national caller (no companyId) sees everything. Additive —
 * new endpoints; the legacy /api/transport/tracking + wim/gps routes are untouched.
 */

export interface MonitoringScope {
  companyId: number | null;
  national: boolean; // caller reads across all companies (government)
}

interface SourceView {
  id: string;
  sourceType: string;
  checkpointId: string | null;
  deviceId: string | null;
  location: string | null;
  freshness: FreshnessStatus;
  ageMs: number | null;
  lastObservedAt: string | null;
}

function classifySourceRow(row: Record<string, any>, nowMs: number): SourceView {
  const policy = {
    freshWindowMs: Number(row.fresh_window_ms) || DEFAULT_FRESHNESS_POLICY.freshWindowMs,
    staleCeilingMs: Number(row.stale_ceiling_ms) || DEFAULT_FRESHNESS_POLICY.staleCeilingMs,
  };
  const last = row.last_observed_at ? new Date(row.last_observed_at).getTime() : null;
  const f = classifyFreshness({ configured: row.enabled !== false, lastObservedAtMs: last, nowMs, policy });
  return {
    id: String(row.id),
    sourceType: String(row.source_type),
    checkpointId: row.checkpoint_id ?? null,
    deviceId: row.device_id ?? null,
    location: row.location ?? null,
    freshness: f.status,
    ageMs: f.ageMs,
    lastObservedAt: row.last_observed_at ? new Date(row.last_observed_at).toISOString() : null,
  };
}

/** Health of every monitoring source in scope, each with a freshness verdict. */
export async function getSourceHealth(scope: MonitoringScope, sourceTypes?: string[]) {
  const nowMs = Date.now();
  const res = await pool.query(
    `SELECT * FROM monitoring_sources
       WHERE ($1::boolean OR company_id = $2)
         AND ($3::text[] IS NULL OR source_type = ANY($3::text[]))
       ORDER BY source_type, created_at`,
    [scope.national, scope.companyId, sourceTypes && sourceTypes.length ? sourceTypes : null],
  );
  const sources = res.rows.map((r) => classifySourceRow(r, nowMs));
  // Overall status reflects the health of CONFIGURED sources — a single disabled/
  // absent source shouldn't tank a projection whose live sources are reporting.
  // (Each source's own not_configured state is still visible in the list.)
  const configured = sources.filter((s) => s.freshness !== "not_configured");
  const status = configured.length ? worstFreshness(configured.map((s) => s.freshness)) : "not_configured";
  return { status, sources };
}

async function openIncidents(scope: MonitoringScope, limit = 50) {
  const res = await pool.query(
    `SELECT id, dedupe_key, rule_key, severity, company_id, manifest_id, status,
            version, first_observed_at, last_observed_at
       FROM monitoring_alert_incidents
      WHERE status IN ('open','acknowledged')
        AND ($1::boolean OR company_id = $2)
      ORDER BY last_observed_at DESC NULLS LAST
      LIMIT $3`,
    [scope.national, scope.companyId, limit],
  );
  return res.rows;
}

/**
 * The export/checkpoint dimension: checkpoint-source health + recent normalized
 * passages (scoped to the caller's manifests) + open incidents. Overall status is
 * the WEAKEST source — the projection is only as live as its worst input.
 */
export async function getCheckpointProjection(scope: MonitoringScope) {
  const nowMs = Date.now();
  const health = await getSourceHealth(scope, ["wim", "checkpoint_weight", "static_scale", "cctv"]);

  // Passages are scoped by their manifest's company (unmatched → national only).
  const passages = await pool.query(
    `SELECT p.id, p.manifest_id, p.checkpoint_id, p.plate, p.observed_weight_kg,
            p.correlation_status, p.observed_at
       FROM checkpoint_passage_events p
       LEFT JOIN transport_manifests m ON m.id = p.manifest_id
      WHERE $1::boolean OR m.company_id = $2
      ORDER BY p.observed_at DESC NULLS LAST
      LIMIT 50`,
    [scope.national, scope.companyId],
  );

  return {
    status: health.status,
    generatedAt: new Date(nowMs).toISOString(),
    sources: health.sources,
    recentPassages: passages.rows,
    openIncidents: await openIncidents(scope),
  };
}

/** In-transit dimension: GPS-source health + open incidents (movement telemetry). */
export async function getInTransitProjection(scope: MonitoringScope) {
  const nowMs = Date.now();
  const health = await getSourceHealth(scope, ["gps"]);
  return {
    status: health.status,
    generatedAt: new Date(nowMs).toISOString(),
    sources: health.sources,
    openIncidents: await openIncidents(scope),
  };
}

/** Mine-area dimension: drone/cctv/production-feed source health + open incidents. */
export async function getMineAreaProjection(scope: MonitoringScope) {
  const nowMs = Date.now();
  const health = await getSourceHealth(scope, ["drone", "cctv", "production_feed"]);
  return {
    status: health.status,
    generatedAt: new Date(nowMs).toISOString(),
    sources: health.sources,
    openIncidents: await openIncidents(scope),
  };
}

/** Scoped list of currently-open alert incidents. */
export async function listOpenIncidents(scope: MonitoringScope) {
  return { incidents: await openIncidents(scope, 200) };
}
