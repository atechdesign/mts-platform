import { pool } from "../../db";
import { parseVerifyToken } from "../../lib/verify-token";
import { ClearanceError } from "./checkpoint-clearance.service";

/**
 * Flow 06 (Task 10.1) — the scenario-aware QR dossier an officer sees after a
 * scan. It resolves the SAME high-entropy verify-token identity the QR carries
 * (lib/verify-token.ts — NOT a sequential id lookup), assembles the movement's
 * lineage/documents from strong IDs, and is SCOPED: the officer must hold an
 * active assignment at the manifest's checkpoint. A `direct_permit` scenario
 * explicitly reports quality_requirement_status='not_required' and never
 * fabricates inspection/result/certificate rows.
 *
 * Every sub-source is read defensively — a missing/absent table degrades that
 * section to null rather than failing the whole dossier.
 */

async function safeOne(sql: string, params: unknown[]): Promise<Record<string, any> | null> {
  try {
    const r = await pool.query(sql, params);
    return r.rows[0] ?? null;
  } catch {
    return null; // absent table/column in this env → section unavailable
  }
}
async function safeMany(sql: string, params: unknown[]): Promise<Record<string, any>[]> {
  try {
    return (await pool.query(sql, params)).rows;
  } catch {
    return [];
  }
}
/** Non-swallowing read for SECURITY-relevant rows — a DB error must NOT fail open. */
async function hardOne(sql: string, params: unknown[]): Promise<Record<string, any> | null> {
  return (await pool.query(sql, params)).rows[0] ?? null;
}

/** The checkpoints an officer is actively assigned to right now (server-time shift window). */
async function officerActiveCheckpoints(officerUserId: number): Promise<string[]> {
  const r = await pool.query(
    `SELECT DISTINCT checkpoint_id FROM checkpoint_officer_assignments
       WHERE officer_user_id=$1 AND active = true
         AND (shift_start IS NULL OR shift_start <= now())
         AND (shift_end IS NULL OR now() < shift_end)`,
    [officerUserId],
  );
  return r.rows.map((x) => String(x.checkpoint_id));
}

/**
 * Resolve the QR token to a manifest id. A manifest token is direct; a mov (permit)
 * token can map to MANY per-truck manifests, so we prefer one at a checkpoint the
 * officer is assigned to, then the most recent — never blindly the oldest.
 */
async function resolveManifestId(token: string, activeCheckpoints: string[]): Promise<string | null> {
  const parsed = parseVerifyToken(token);
  if (!parsed) return null;
  if (parsed.docType === "manifest") return parsed.entityId;
  if (parsed.docType === "mov") {
    const m = await hardOne(
      `SELECT id FROM transport_manifests
         WHERE permit_id=$1 OR e_permit_ref=$1
         ORDER BY (checkpoint_id = ANY($2::text[])) DESC NULLS LAST, created_at DESC
         LIMIT 1`,
      [parsed.entityId, activeCheckpoints.length ? activeCheckpoints : [""]],
    );
    return m ? String(m.id) : null;
  }
  return null;
}

export async function getCheckpointDossier(token: string, actor: { id?: number | null; role?: string }) {
  // The reader must be an on-duty officer; their checkpoints also disambiguate a mov QR.
  const activeCheckpoints = await officerActiveCheckpoints(Number(actor.id));

  const manifestId = await resolveManifestId(token, activeCheckpoints);
  if (!manifestId) throw new ClearanceError(404, "DOSSIER_NOT_FOUND", "QR does not resolve to a manifest");

  // Security-relevant reads (manifest + clearance) are HARD — a DB error must not
  // fail open to an unscoped dossier.
  const manifest = await hardOne(
    `SELECT id, plate, company_id, permit_id, movement_case_id, calculation_id, mineral,
            checkpoint_id, status, movement_status, declared_weight, destination_type, origin_type
       FROM transport_manifests WHERE id=$1`,
    [manifestId],
  );
  if (!manifest) throw new ClearanceError(404, "DOSSIER_NOT_FOUND", "manifest not found");

  const clearance = await hardOne(`SELECT * FROM checkpoint_clearances WHERE manifest_id=$1`, [manifestId]);
  // Scope, FAIL-CLOSED: if the manifest is homed to a checkpoint, the officer must be
  // assigned there; if it has none yet (not arrived), the reader must at least be an
  // on-duty officer. A null checkpoint no longer skips the check.
  const scopeCheckpoint = clearance?.checkpoint_id ?? manifest.checkpoint_id ?? null;
  if (scopeCheckpoint) {
    if (!activeCheckpoints.includes(String(scopeCheckpoint))) {
      throw new ClearanceError(403, "DOSSIER_FORBIDDEN", "you are not assigned to this manifest's checkpoint");
    }
  } else if (activeCheckpoints.length === 0) {
    throw new ClearanceError(403, "DOSSIER_FORBIDDEN", "an active checkpoint assignment is required");
  }

  // Movement case (by manifest backlink, else by shared permit).
  const movementCase = await safeOne(
    `SELECT id, sales_declaration_id, calculation_id, permit_id, obligation_certificate_id,
            quality_inspection_request_id, legal_status, fiscal_status, physical_status
       FROM movement_cases
      WHERE ($1::uuid IS NOT NULL AND id = $1::uuid) OR ($2::text IS NOT NULL AND permit_id = $2::text)
      ORDER BY (id = $1::uuid) DESC LIMIT 1`,
    [manifest.movement_case_id ?? null, manifest.permit_id ?? null],
  );

  const ePermit = movementCase
    ? await safeOne(
        `SELECT document_number, status, signer_name, signer_role, issued_at, revoked_at
           FROM movement_epermits WHERE movement_case_id=$1`,
        [movementCase.id],
      )
    : null;

  const salesDeclaration = movementCase?.sales_declaration_id
    ? await safeOne(`SELECT id, status, approval_status, volume FROM sales_declarations WHERE id=$1`, [movementCase.sales_declaration_id])
    : null;

  const scenario = movementCase
    ? await safeOne(
        `SELECT scenario_outcome, scenario_rule_key, status FROM transport_movement_requests WHERE movement_case_id=$1 ORDER BY created_at DESC LIMIT 1`,
        [movementCase.id],
      )
    : null;

  // quality requirement: direct scenario is explicitly NOT required (no fabricated rows).
  let qualityRequirementStatus: "required" | "not_required" | "unknown" = "unknown";
  if (scenario?.scenario_outcome === "direct_permit") qualityRequirementStatus = "not_required";
  else if (scenario?.scenario_outcome === "quality_required") qualityRequirementStatus = "required";
  else if (movementCase?.quality_inspection_request_id) qualityRequirementStatus = "required";

  const tax = await safeOne(
    `SELECT tax_amount, payment_status FROM tax_declarations WHERE manifest_id=$1 ORDER BY updated_at DESC NULLS LAST LIMIT 1`,
    [manifestId],
  );

  const advisoryAlerts = await safeMany(
    `SELECT severity, rule_key, status, last_observed_at FROM monitoring_alert_incidents
      WHERE manifest_id=$1 AND status IN ('open','acknowledged') ORDER BY last_observed_at DESC NULLS LAST`,
    [manifestId],
  );

  return {
    manifest: {
      id: manifest.id,
      plate: manifest.plate,
      mineral: manifest.mineral,
      declaredWeight: manifest.declared_weight,
      checkpointId: scopeCheckpoint,
      status: manifest.status,
      movementStatus: manifest.movement_status,
      originType: manifest.origin_type,
      destinationType: manifest.destination_type,
    },
    scenario: scenario ? { outcome: scenario.scenario_outcome, ruleKey: scenario.scenario_rule_key } : null,
    qualityRequirementStatus,
    salesDeclaration, // present only when the quality/SD path produced one
    movementCase: movementCase
      ? { legalStatus: movementCase.legal_status, fiscalStatus: movementCase.fiscal_status, physicalStatus: movementCase.physical_status }
      : null,
    ePermit, // EP number + signer + status, when issued
    tax: tax ? { amount: tax.tax_amount, paymentStatus: tax.payment_status } : null,
    clearance: clearance ? { status: clearance.status, attemptNo: clearance.attempt_no, holdReason: clearance.hold_reason } : null,
    advisoryAlerts, // shown as evidence; do NOT auto-block clearance
  };
}
