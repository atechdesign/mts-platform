import { pool } from "../../db";
import { appendWorkflowEvent } from "../workflow-events.service";
import { isValidPhysicalTransition } from "../../lib/movement-status";

/**
 * Per-truck physical manifest lifecycle (Task 5.5, slice 1).
 *
 * Fills the missing DEPART endpoint and drives the (previously dead)
 * `transport_manifests.movement_status/movement_version/departed_at/
 * destination_arrived_at` columns through the physical transitions
 * planned/approved → departed → in_transit/checkpoint_arrived →
 * destination_arrived. Additive: it does NOT touch the legacy `status`
 * lifecycle (pending_review→approved→arrived→closed) or the stockyard posting
 * (`ensureStockyardTransactionForManifest`), and every write is behind the
 * `movement_physical_enabled` flag at the route layer.
 *
 * THE DEPART GATE is the core of "per-truck fiscal gates": a truck may depart
 * only when its manifest is approved, its backing permit is issued, and ITS OWN
 * per-truck tax (the `tax_declarations` row keyed by manifest_id) is paid — an
 * issued E-Permit alone never moves a truck. Authoritative checkpoint
 * clear/hold/export stays with Phase 10; these are movement primitives only.
 */

// ── Pure depart gate ─────────────────────────────────────────────────────
export interface ManifestDepartContext {
  manifestStatus: string; // legacy lifecycle status
  manifestApprovalStatus: string;
  permitIssued: boolean;
  taxPaymentStatus: string | null; // per-truck tax_declarations.payment_status
}

// Manifest lifecycle statuses that forbid a new physical departure (terminal, or
// already past departure on the legacy path).
const TERMINAL_MANIFEST = new Set(["cancelled", "rejected", "closed", "exported", "arrived"]);

export function canDepartManifest(c: ManifestDepartContext): { ok: boolean; reason?: string } {
  if (TERMINAL_MANIFEST.has(String(c.manifestStatus))) return { ok: false, reason: "manifest_terminal" };
  if (c.manifestApprovalStatus !== "approved") return { ok: false, reason: "manifest_not_approved" };
  if (!c.permitIssued) return { ok: false, reason: "permit_not_issued" };
  if (c.taxPaymentStatus !== "paid") return { ok: false, reason: "per_truck_tax_not_paid" };
  return { ok: true };
}

// Permit statuses that count as "issued" (movement authorized).
const PERMIT_ISSUED = new Set(["in_transit", "issued", "approved"]);
// Physical statuses that mean the truck has already left (idempotent depart).
const ALREADY_MOVED = new Set([
  "departed",
  "in_transit",
  "checkpoint_arrived",
  "cleared",
  "held",
  "destination_arrived",
  "closed",
]);

export interface ManifestLifecycleResult {
  ok: boolean;
  reason?: string;
  manifestId: string;
  movementStatus?: string;
  movementVersion?: number;
}

interface Actor {
  userId?: number | null;
  role?: string;
  companyId?: number | null;
}

async function currentPhysical(m: Record<string, any>): Promise<string> {
  // The physical lane is unset on manifests created before this flow; a
  // reviewed-approved manifest is physically "approved" (ready to depart).
  return String(m.movement_status || (m.approval_status === "approved" ? "approved" : "planned"));
}

/**
 * Advance one manifest's physical lane, version-checked, appending an event.
 * `gate` (optional) runs the depart gate before the transition.
 */
async function advanceManifest(
  manifestId: string,
  toStatus: string,
  eventType: string,
  actor: Actor,
  gate?: (m: Record<string, any>, client: any) => Promise<{ ok: boolean; reason?: string }>,
  isAlreadyDone?: (m: Record<string, any>) => boolean,
): Promise<ManifestLifecycleResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const m = (
      await client.query(`SELECT * FROM transport_manifests WHERE id=$1 FOR UPDATE`, [manifestId])
    ).rows[0];
    if (!m) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "not_found", manifestId };
    }
    // Idempotent — already at the target, or already progressed past it.
    if (m.movement_status === toStatus || (isAlreadyDone && isAlreadyDone(m))) {
      await client.query("COMMIT");
      return {
        ok: true,
        manifestId,
        movementStatus: String(m.movement_status ?? toStatus),
        movementVersion: Number(m.movement_version ?? 0),
      };
    }
    if (gate) {
      const g = await gate(m, client);
      if (!g.ok) {
        await client.query("ROLLBACK");
        return { ok: false, reason: g.reason, manifestId };
      }
    }
    const from = await currentPhysical(m);
    if (!isValidPhysicalTransition(from, toStatus)) {
      await client.query("ROLLBACK");
      return { ok: false, reason: `invalid_transition:${from}->${toStatus}`, manifestId };
    }
    const expectedVersion = Number(m.movement_version ?? 0);
    const tsCol =
      toStatus === "departed"
        ? ", departed_at=now()"
        : toStatus === "destination_arrived"
          ? ", destination_arrived_at=now()"
          : "";
    const upd = await client.query(
      `UPDATE transport_manifests
          SET movement_status=$2, movement_version=COALESCE(movement_version,0)+1${tsCol}
        WHERE id=$1 AND COALESCE(movement_version,0)=$3
        RETURNING movement_version`,
      [manifestId, toStatus, expectedVersion],
    );
    if (upd.rows.length === 0) {
      await client.query("ROLLBACK");
      return { ok: false, reason: "stale_version", manifestId };
    }
    await appendWorkflowEvent(
      {
        aggregateType: "transport_manifest",
        aggregateId: manifestId,
        eventType,
        fromStatus: from,
        toStatus,
        actorType: actor.userId != null ? "user" : "system",
        actorUserId: actor.userId ?? null,
        actorRole: actor.role,
        idempotencyKey: `manifest:${manifestId}:${toStatus}`,
      },
      client,
    );
    await client.query("COMMIT");
    return {
      ok: true,
      manifestId,
      movementStatus: toStatus,
      movementVersion: Number(upd.rows[0].movement_version),
    };
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Depart a truck — enforces the per-truck fiscal + permit-issued gate. */
export async function departManifest(manifestId: string, actor: Actor = {}): Promise<ManifestLifecycleResult> {
  return advanceManifest(
    manifestId,
    "departed",
    "manifest_departed",
    actor,
    async (m, client) => {
      // Ownership: a company caller may only dispatch its OWN manifest.
      // Government callers (no companyId) are national and skip this.
      if (
        actor.companyId != null &&
        m.company_id != null &&
        Number(m.company_id) !== Number(actor.companyId)
      ) {
        return { ok: false, reason: "not_owner" };
      }
      const permit = m.permit_id
        ? (await client.query(`SELECT status FROM permit_requests WHERE id=$1`, [m.permit_id])).rows[0]
        : null;
      const permitIssued = permit ? PERMIT_ISSUED.has(String(permit.status)) : false;
      const tax = (
        await client.query(
          `SELECT payment_status FROM tax_declarations WHERE manifest_id=$1 ORDER BY updated_at DESC NULLS LAST LIMIT 1`,
          [manifestId],
        )
      ).rows[0];
      return canDepartManifest({
        manifestStatus: String(m.status ?? ""),
        manifestApprovalStatus: String(m.approval_status ?? ""),
        permitIssued,
        taxPaymentStatus: tax?.payment_status ?? null,
      });
    },
    // Already departed or progressed further → idempotent success.
    (m) => ALREADY_MOVED.has(String(m.movement_status)),
  );
}

/** Record a checkpoint arrival (primitive; does NOT post stockyard — Phase 10 owns clear/hold). */
export async function manifestCheckpointArrival(manifestId: string, actor: Actor = {}): Promise<ManifestLifecycleResult> {
  return advanceManifest(manifestId, "checkpoint_arrived", "manifest_checkpoint_arrived", actor);
}

/** Record a destination arrival (primitive; close/stockyard stays on the legacy path). */
export async function manifestDestinationArrival(manifestId: string, actor: Actor = {}): Promise<ManifestLifecycleResult> {
  return advanceManifest(manifestId, "destination_arrived", "manifest_destination_arrived", actor);
}
