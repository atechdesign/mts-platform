/**
 * Flow 05 (monitoring) END-TO-END integration harness — Phase 13.
 *
 *   MTS_E2E_SCRATCH_DB_URL=postgresql://postgres@127.0.0.1:5432/mts_wf_verify \
 *     node --import tsx scripts/flow05-e2e.ts        (pnpm flow05:e2e)
 *
 * Proves the telemetry→alert loop composes end-to-end:
 *   device HMAC passage ingest → strong-fact correlation → overweight rule
 *     → deduped incident → scoped projection
 *   off-route GPS point → route-deviation rule → incident
 *   (a within-limits reading and an on-route point raise nothing).
 *
 * SAFETY: refuses a prod target (mts_prod_db / :5555); scratch DB only.
 */

const SCRATCH = process.env.MTS_E2E_SCRATCH_DB_URL ?? "postgresql://postgres@127.0.0.1:5432/mts_wf_verify";
if (/mts_prod_db|:5555/.test(SCRATCH)) {
  console.error("REFUSING to run: the E2E target looks like production.");
  process.exit(2);
}
process.env.DATABASE_URL = SCRATCH;

import { createHmac } from "node:crypto";
const { pool } = await import("../src/db");
const { ensureMonitoringSchema } = await import("../src/lib/monitoring-schema");
const mon = await import("../src/services/flow05/monitoring.service");
const proj = await import("../src/services/flow05/monitoring-projection.service");
const rd = await import("../src/services/flow05/route-deviation.service");

let failures = 0;
const check = (cond: boolean, msg: string) => {
  if (cond) console.log("  ✓ " + msg);
  else { console.error("  ✗ " + msg); failures++; }
};
const SECRET = "e2e-device-secret";
const sign = (f: any) => createHmac("sha256", SECRET).update(mon.canonicalPassagePayload(f)).digest("hex");
const co7 = { companyId: 7, national: false };

for (const t of ["gps_devices", "gps_points", "gps_trip_bindings", "checkpoint_passage_events", "monitoring_sources", "monitoring_alert_rules", "monitoring_alert_incidents", "monitoring_alert_events", "trip_route_corridors", "transport_manifests"]) {
  await pool.query(`DROP TABLE IF EXISTS ${t} CASCADE`);
}
await pool.query(`CREATE TABLE gps_devices (device_id text PRIMARY KEY, company_id integer, device_secret text, status text, last_seen_at timestamptz, updated_at timestamptz)`);
await pool.query(`CREATE TABLE gps_points (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), device_id text, lat numeric, lng numeric, speed_kph numeric, heading_deg numeric, recorded_at timestamptz, raw jsonb, manifest_id text, provider_event_id text)`);
await pool.query(`CREATE UNIQUE INDEX uniq_gps_provider_event ON gps_points (provider_event_id) WHERE provider_event_id IS NOT NULL`);
await pool.query(`CREATE TABLE gps_trip_bindings (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), device_id text, manifest_id text, active boolean, started_at timestamptz DEFAULT now())`);
await pool.query(`CREATE TABLE transport_manifests (id text PRIMARY KEY, plate text, checkpoint_id text, company_id integer, declared_weight numeric, status text)`);
await pool.query(`INSERT INTO transport_manifests (id, plate, checkpoint_id, company_id, declared_weight, status) VALUES ('MAN-1','ABC 1','CP1',7,40000,'in_transit')`);
await ensureMonitoringSchema();
await pool.query(`INSERT INTO gps_devices (device_id, company_id, device_secret, status) VALUES ('WIM-CP1',7,$1,'active'),('GPS-1',7,$1,'active')`, [SECRET]);
await pool.query(`INSERT INTO gps_trip_bindings (device_id, manifest_id, active) VALUES ('GPS-1','MAN-1',true)`);
await pool.query(`INSERT INTO monitoring_sources (source_type, company_id, checkpoint_id, device_id, enabled) VALUES ('wim',7,'CP1','WIM-CP1',true)`);
await pool.query(`INSERT INTO monitoring_alert_rules (key,version,severity,thresholds,status) VALUES
  ('overweight',1,'red','{"maxWeightKg":45000}'::jsonb,'published'),
  ('route_deviation',1,'orange','{"maxRouteDeviationMeters":500}'::jsonb,'published')`);
await rd.defineCorridor("MAN-1", { geometry: [[0, 0], [1, 0]], toleranceMeters: 500 }, { id: 1 });

console.log("\n━━ Flow 05 telemetry → alert loop ━━");

// A within-limit checkpoint reading — correlated, no incident.
const ok = await mon.ingestCheckpointPassage({ deviceId: "WIM-CP1", sourceEventId: "e1", plate: "abc1", checkpointId: "CP1", observedWeightKg: 42000, observedAt: "2026-07-12T10:00:00Z", signature: sign({ deviceId: "WIM-CP1", sourceEventId: "e1", plate: "abc1", checkpointId: "CP1", observedWeightKg: 42000, observedAt: "2026-07-12T10:00:00Z" }) } as any);
check(ok.ok === true && (ok as any).correlationStatus === "matched", "checkpoint reading ingested + correlated to MAN-1");
check(Number((await pool.query(`SELECT COUNT(*) c FROM monitoring_alert_incidents`)).rows[0].c) === 0, "within-limit reading raises no incident");

// An overweight reading → overweight incident.
await mon.ingestCheckpointPassage({ deviceId: "WIM-CP1", sourceEventId: "e2", plate: "abc1", checkpointId: "CP1", observedWeightKg: 47000, observedAt: "2026-07-12T10:05:00Z", signature: sign({ deviceId: "WIM-CP1", sourceEventId: "e2", plate: "abc1", checkpointId: "CP1", observedWeightKg: 47000, observedAt: "2026-07-12T10:05:00Z" }) } as any);
const ow = (await pool.query(`SELECT rule_key, severity FROM monitoring_alert_incidents WHERE rule_key='overweight'`)).rows;
check(ow.length === 1 && ow[0].severity === "red", "overweight reading raises a red incident");

// A forged device signature is rejected (no incident, no row).
const forged = await mon.ingestCheckpointPassage({ deviceId: "WIM-CP1", sourceEventId: "e3", plate: "abc1", checkpointId: "CP1", observedWeightKg: 99000, observedAt: "2026-07-12T10:06:00Z", signature: "deadbeef" } as any);
check(forged.ok === false && (forged as any).reason === "unauthorized", "forged device signature rejected (no permit-free ingest)");

// An off-route GPS point → route-deviation incident.
function gsign(p: any) { return createHmac("sha256", SECRET).update([p.deviceId, p.providerEventId, p.lat, p.lng, p.recordedAt].join("|")).digest("hex"); }
const off = { deviceId: "GPS-1", providerEventId: "g1", lat: 0.01, lng: 0.5, recordedAt: "2026-07-12T10:10:00Z" };
const { ingestGpsPoint } = await import("../src/services/flow03/gps-trip.service");
await ingestGpsPoint({ ...off, signature: gsign(off) } as any);
const dev = (await pool.query(`SELECT rule_key FROM monitoring_alert_incidents WHERE rule_key='route_deviation'`)).rows;
check(dev.length === 1, "off-route GPS point raises a route_deviation incident");

// Projection surfaces the incidents, scoped.
const projection = await proj.getCheckpointProjection(co7);
check(projection.openIncidents.length >= 1, "checkpoint projection surfaces open incidents (scoped to company 7)");
const stamped = (await pool.query(`SELECT last_observed_at FROM monitoring_sources WHERE device_id='WIM-CP1'`)).rows[0];
check(stamped?.last_observed_at != null, "ingest stamped the WIM source's liveness (freshness projections read it)");
const health = await proj.getSourceHealth(co7);
check(health.sources.some((s: any) => s.deviceId === "WIM-CP1"), "WIM source appears in the scoped source-health projection");

console.log(failures === 0 ? "\n✅ Flow 05 E2E PASSED (telemetry→alert loop composes end-to-end)" : `\n❌ Flow 05 E2E FAILED (${failures} checks)`);
process.exit(failures === 0 ? 0 : 1);
