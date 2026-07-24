import { createHash } from "node:crypto";
import { pool } from "../../db";
import {
  correlateCheckpointPassage,
  incidentDedupeKey,
  type ManifestCandidate,
} from "../../lib/monitoring-correlation";
import { evaluateAlertRules, type AlertRule } from "../../lib/monitoring-rules";
import { verifyDeviceHmac } from "../flow03/gps-trip.service";
import { raiseIncident } from "./monitoring-incidents.service";

/**
 * Flow 05 (Task 8.1/8.2) — normalize a raw checkpoint/WIM reading into the
 * canonical checkpoint_passage_events, deduped by the provider's source event id
 * and correlated to a manifest by STRONG facts only (fuzzy/multi stays
 * unmatched/ambiguous). Reads the existing transport_manifests for candidates and
 * writes the new monitoring tables — it does not mutate the manifest.
 */

// A manifest is a live candidate at a checkpoint only in these non-terminal states.
const TERMINAL_MANIFEST = new Set(["cancelled", "rejected", "closed", "exported", "arrived"]);

export interface CheckpointPassageInput {
  sourceEventId?: string | null;
  manifestId?: string | null;
  plate?: string | null;
  checkpointId?: string | null;
  deviceId?: string | null;
  observedWeightKg?: number | string | null;
  observedAt?: Date | string | null;
  mediaRef?: string | null;
  rawPayload?: unknown;
}

export interface CheckpointPassageResult {
  passageId: string;
  correlationStatus: string;
  manifestId: string | null;
  deduped: boolean;
}

async function loadCandidates(
  checkpointId: string | null,
  plate: string | null,
): Promise<ManifestCandidate[]> {
  if (!checkpointId && !plate) return [];
  const res = await pool.query(
    `SELECT id, plate, status FROM transport_manifests
       WHERE ($1::text IS NULL OR checkpoint_id = $1)
          OR ($2::text IS NULL OR plate = $2)`,
    [checkpointId, plate],
  );
  return res.rows.map((r) => ({
    manifestId: String(r.id),
    plate: r.plate ?? null,
    active: !TERMINAL_MANIFEST.has(String(r.status ?? "")),
  }));
}

/**
 * The canonical string a checkpoint/WIM device signs (order-fixed, null-safe). The
 * device HMACs exactly these raw fields; the server reconstructs the same string.
 */
export function canonicalPassagePayload(p: {
  deviceId: string;
  sourceEventId: string;
  plate?: string | null;
  checkpointId?: string | null;
  observedWeightKg?: number | string | null;
  observedAt?: string | null;
}): string {
  return [
    p.deviceId,
    p.sourceEventId,
    p.plate ?? "",
    p.checkpointId ?? "",
    String(p.observedWeightKg ?? ""),
    p.observedAt ?? "",
  ].join("|");
}

export interface DevicePassageIngestInput extends CheckpointPassageInput {
  signature?: string | null;
}

/**
 * HARDWARE-authenticated checkpoint/WIM passage ingest — the HMAC over the
 * canonical payload (vs the device's registered secret) is the credential, NOT a
 * user JWT. Reuses the gps_devices registry. Additive: feeds recordCheckpointPassage
 * (dedupe + strong-fact correlation) so real WIM data flows into the projections,
 * without touching the legacy /api/wim proxy.
 */
export async function ingestCheckpointPassage(
  input: DevicePassageIngestInput,
): Promise<{ ok: false; reason: string } | ({ ok: true } & CheckpointPassageResult)> {
  const deviceId = (input.deviceId ?? "").trim();
  const sourceEventId = (input.sourceEventId ?? "").trim();
  if (!deviceId || !input.signature || !sourceEventId) return { ok: false, reason: "unauthorized" };
  const dev = await verifyDeviceHmac(
    deviceId,
    String(input.signature),
    canonicalPassagePayload({
      deviceId,
      sourceEventId,
      plate: input.plate,
      checkpointId: input.checkpointId,
      observedWeightKg: input.observedWeightKg,
      observedAt: typeof input.observedAt === "string" ? input.observedAt : null,
    }),
  );
  if (!dev) return { ok: false, reason: "unauthorized" };
  const result = await recordCheckpointPassage(input);
  // Rule-driven raising (best-effort — never fails ingestion): a fresh reading that
  // breaches a published rule opens/folds a deduped incident. Skip replays.
  if (!result.deduped) {
    await applyPassageAlertRules(result, {
      checkpointId: input.checkpointId ?? null,
      observedWeightKg: input.observedWeightKg ?? null,
      companyId: dev.companyId ?? null,
      observedAt: typeof input.observedAt === "string" ? input.observedAt : null,
    }).catch(() => undefined);
  }
  return { ok: true, ...result };
}

/**
 * Evaluate the PUBLISHED alert ruleset against a passage and raise/fold a deduped
 * incident per triggered rule. Reads the matched manifest for declared weight +
 * company scope. Never auto-issues a legal hold (the incident engine forbids it).
 */
export async function applyPassageAlertRules(
  passage: CheckpointPassageResult,
  ctx: { checkpointId: string | null; observedWeightKg: number | string | null; companyId: number | null; observedAt: string | null },
): Promise<void> {
  const rulesRes = await pool.query(
    `SELECT key, severity, thresholds FROM monitoring_alert_rules WHERE status='published'`,
  );
  if (rulesRes.rowCount === 0) return;

  let declaredWeightKg: number | null = null;
  let companyId = ctx.companyId;
  if (passage.manifestId) {
    const m = (await pool.query(`SELECT declared_weight, company_id FROM transport_manifests WHERE id=$1`, [passage.manifestId])).rows[0];
    declaredWeightKg = m?.declared_weight != null ? Number(m.declared_weight) : null;
    companyId = companyId ?? (m?.company_id != null ? Number(m.company_id) : null);
  }

  const triggered = evaluateAlertRules(
    { observedWeightKg: ctx.observedWeightKg != null ? Number(ctx.observedWeightKg) : null, declaredWeightKg },
    rulesRes.rows as AlertRule[],
  );
  for (const t of triggered) {
    await raiseIncident({
      dedupeKey: incidentDedupeKey({ ruleKey: t.ruleKey, manifestId: passage.manifestId, checkpointId: ctx.checkpointId, companyId }),
      severity: t.severity,
      ruleKey: t.ruleKey,
      companyId,
      manifestId: passage.manifestId,
      observedAt: ctx.observedAt,
      evidence: { reason: t.reason, passageId: passage.passageId },
    });
  }
}

export async function recordCheckpointPassage(
  input: CheckpointPassageInput,
): Promise<CheckpointPassageResult> {
  const sourceEventId = (input.sourceEventId ?? "").trim() || null;

  // Dedupe: a provider replay of the same event is a no-op.
  if (sourceEventId) {
    const existing = await pool.query(
      `SELECT id, correlation_status, manifest_id FROM checkpoint_passage_events WHERE source_event_id=$1`,
      [sourceEventId],
    );
    if (existing.rows[0]) {
      return {
        passageId: String(existing.rows[0].id),
        correlationStatus: String(existing.rows[0].correlation_status),
        manifestId: existing.rows[0].manifest_id ?? null,
        deduped: true,
      };
    }
  }

  const checkpointId = (input.checkpointId ?? "").trim() || null;
  const plate = (input.plate ?? "").trim() || null;
  const candidates = await loadCandidates(checkpointId, plate);
  const correlation = correlateCheckpointPassage(
    { manifestId: input.manifestId, plate, checkpointId },
    candidates,
  );

  const rawHash = input.rawPayload
    ? createHash("sha256").update(JSON.stringify(input.rawPayload)).digest("hex")
    : null;
  const observedAt = input.observedAt
    ? new Date(input.observedAt).toISOString()
    : null;

  const ins = await pool.query(
    `INSERT INTO checkpoint_passage_events
       (manifest_id, checkpoint_id, device_id, plate, observed_weight_kg, media_ref,
        correlation_status, source_event_id, observed_at, raw_payload_hash)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::timestamptz,$10)
     ON CONFLICT (source_event_id) WHERE source_event_id IS NOT NULL DO NOTHING
     RETURNING id, correlation_status, manifest_id`,
    [
      correlation.manifestId ?? null,
      checkpointId,
      (input.deviceId ?? "").trim() || null,
      plate,
      input.observedWeightKg ?? null,
      input.mediaRef ?? null,
      correlation.status,
      sourceEventId,
      observedAt,
      rawHash,
    ],
  );

  // Lost the dedupe race — read the row the other writer inserted.
  if (!ins.rows[0]) {
    const raced = await pool.query(
      `SELECT id, correlation_status, manifest_id FROM checkpoint_passage_events WHERE source_event_id=$1`,
      [sourceEventId],
    );
    return {
      passageId: String(raced.rows[0].id),
      correlationStatus: String(raced.rows[0].correlation_status),
      manifestId: raced.rows[0].manifest_id ?? null,
      deduped: true,
    };
  }

  // Best-effort: stamp source liveness so freshness projections reflect it.
  if (observedAt && (input.deviceId || checkpointId)) {
    await pool
      .query(
        `UPDATE monitoring_sources
            SET last_observed_at=GREATEST(COALESCE(last_observed_at, $3::timestamptz), $3::timestamptz),
                updated_at=now()
          WHERE enabled = true AND (device_id=$1 OR checkpoint_id=$2)`,
        [(input.deviceId ?? "").trim() || null, checkpointId, observedAt],
      )
      .catch(() => undefined);
  }

  return {
    passageId: String(ins.rows[0].id),
    correlationStatus: String(ins.rows[0].correlation_status),
    manifestId: ins.rows[0].manifest_id ?? null,
    deduped: false,
  };
}
