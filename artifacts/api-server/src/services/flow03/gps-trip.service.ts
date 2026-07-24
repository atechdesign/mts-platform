import { createHmac, timingSafeEqual } from "node:crypto";
import { pool } from "../../db";

/**
 * Device-scoped GPS ingest + trip binding (Task 5.5, slice 2).
 *
 * The legacy `POST /api/gps/points` is anonymous — anyone can post any device's
 * location. This adds a HARDWARE-authenticated ingest: the device signs a
 * canonical payload with its registered secret (HMAC-SHA256), so a user JWT
 * alone can never impersonate a device. Points are deduped by
 * `provider_event_id`, bound to the device's ACTIVE trip (→ manifest), and
 * validated for plausible lat/lng/speed. Reads are company-scoped: a company
 * sees only its own manifest's trip; national GPS needs a separate permission.
 * Additive — the legacy route + tables are untouched; new columns are self-healed.
 */

// ── Device HMAC credential ───────────────────────────────────────────────
export function canonicalGpsPayload(p: {
  deviceId: string;
  providerEventId: string;
  lat: number | string;
  lng: number | string;
  recordedAt: string;
}): string {
  return [p.deviceId, p.providerEventId, p.lat, p.lng, p.recordedAt].join("|");
}

export interface ResolvedDevice {
  deviceId: string;
  companyId: number | null;
}

/** Verify a device's HMAC signature over the canonical payload (timing-safe). */
export async function verifyDeviceHmac(
  deviceId: string,
  signatureHex: string,
  canonicalPayload: string,
): Promise<ResolvedDevice | null> {
  const dev = (
    await pool.query(
      `SELECT device_id, company_id, device_secret, status FROM gps_devices WHERE device_id=$1`,
      [deviceId],
    )
  ).rows[0];
  if (!dev || !dev.device_secret) return null;
  if (dev.status && dev.status !== "active") return null;
  const expected = createHmac("sha256", String(dev.device_secret)).update(canonicalPayload).digest("hex");
  const a = Buffer.from(String(signatureHex), "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return { deviceId: String(dev.device_id), companyId: dev.company_id ?? null };
}

// ── Ingest ───────────────────────────────────────────────────────────────
export interface GpsIngestInput {
  deviceId: string;
  providerEventId: string;
  lat: number;
  lng: number;
  speedKph?: number | null;
  headingDeg?: number | null;
  recordedAt: string;
  raw?: unknown;
  signature: string;
}

export type GpsIngestResult =
  | { ok: true; deduped: boolean; manifestId: string | null }
  | { ok: false; reason: "unauthorized" | "invalid_reading" };

function plausibleReading(i: GpsIngestInput): boolean {
  if (!Number.isFinite(i.lat) || i.lat < -90 || i.lat > 90) return false;
  if (!Number.isFinite(i.lng) || i.lng < -180 || i.lng > 180) return false;
  if (i.speedKph != null && (!Number.isFinite(i.speedKph) || i.speedKph < 0 || i.speedKph > 300)) return false;
  return true;
}

export async function ingestGpsPoint(input: GpsIngestInput): Promise<GpsIngestResult> {
  const device = await verifyDeviceHmac(
    input.deviceId,
    input.signature,
    canonicalGpsPayload(input),
  );
  if (!device) return { ok: false, reason: "unauthorized" };
  if (!plausibleReading(input)) return { ok: false, reason: "invalid_reading" };

  // Bind the point to the device's active trip (→ manifest), if any.
  const binding = (
    await pool.query(
      `SELECT manifest_id FROM gps_trip_bindings WHERE device_id=$1 AND active=true ORDER BY started_at DESC LIMIT 1`,
      [input.deviceId],
    )
  ).rows[0];
  const manifestId = binding?.manifest_id ?? null;

  // Provider-event dedup — a re-delivered point is a no-op.
  const ins = await pool.query(
    `INSERT INTO gps_points (device_id, lat, lng, speed_kph, heading_deg, recorded_at, raw, manifest_id, provider_event_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9)
     ON CONFLICT (provider_event_id) WHERE provider_event_id IS NOT NULL DO NOTHING
     RETURNING id`,
    [
      input.deviceId,
      input.lat,
      input.lng,
      input.speedKph ?? null,
      input.headingDeg ?? null,
      input.recordedAt,
      JSON.stringify(input.raw ?? {}),
      manifestId,
      input.providerEventId,
    ],
  );
  await pool.query(`UPDATE gps_devices SET last_seen_at=now(), updated_at=now() WHERE device_id=$1`, [input.deviceId]);

  const deduped = ins.rows.length === 0;
  // Flow 05 route-deviation (best-effort, never fails ingest): a FRESH point bound
  // to a manifest is measured against its planned corridor; a beyond-tolerance
  // point raises a deduped advisory incident via the published ruleset.
  if (!deduped && manifestId) {
    const { evaluateGpsDeviation } = await import("../flow05/route-deviation.service");
    await evaluateGpsDeviation(
      String(manifestId),
      { lat: input.lat, lng: input.lng },
      { companyId: device.companyId ?? null },
    ).catch(() => undefined);
  }
  return { ok: true, deduped, manifestId };
}

// ── Trip binding ─────────────────────────────────────────────────────────
/** Bind a device to a manifest's trip — one active binding per device. */
export async function bindDeviceTrip(manifestId: string, deviceId: string): Promise<{ id: string }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `UPDATE gps_trip_bindings SET active=false, ended_at=now() WHERE device_id=$1 AND active=true`,
      [deviceId],
    );
    const ins = await client.query(
      `INSERT INTO gps_trip_bindings (manifest_id, device_id, active) VALUES ($1,$2,true) RETURNING id`,
      [manifestId, deviceId],
    );
    await client.query("COMMIT");
    return { id: ins.rows[0].id as string };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function endDeviceTrip(deviceId: string): Promise<number> {
  const r = await pool.query(
    `UPDATE gps_trip_bindings SET active=false, ended_at=now() WHERE device_id=$1 AND active=true`,
    [deviceId],
  );
  return r.rowCount ?? 0;
}

// ── Scoped read ──────────────────────────────────────────────────────────
export interface GpsReadScope {
  companyId?: number | null;
  national?: boolean; // caller holds the national-monitoring permission
}

export type GpsReadResult =
  | { ok: true; points: any[] }
  | { ok: false; reason: "not_found" | "forbidden" };

/** Points for a manifest's trip, scoped: own company, or national permission. */
export async function getManifestGps(manifestId: string, scope: GpsReadScope): Promise<GpsReadResult> {
  const m = (await pool.query(`SELECT company_id FROM transport_manifests WHERE id=$1`, [manifestId])).rows[0];
  if (!m) return { ok: false, reason: "not_found" };
  if (!scope.national) {
    if (scope.companyId == null) return { ok: false, reason: "forbidden" };
    if (m.company_id != null && Number(m.company_id) !== Number(scope.companyId)) {
      return { ok: false, reason: "forbidden" };
    }
  }
  const points = (
    await pool.query(
      `SELECT id, device_id, lat, lng, speed_kph, heading_deg, recorded_at
         FROM gps_points WHERE manifest_id=$1 ORDER BY recorded_at ASC LIMIT 5000`,
      [manifestId],
    )
  ).rows;
  return { ok: true, points };
}
