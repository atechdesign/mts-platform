/**
 * Flow 02 offline-replay + session-lease enforcement (Task 3.3-tail).
 *
 * The inspection "session lease" (quality_inspection_sessions) is created at
 * start and closed at complete/void — but historically it was NEVER read on the
 * write paths, so an expired/foreign/superseded lease imposed no restriction and
 * offline retries had no idempotency. These are the PURE decision helpers that
 * saveResultDraft / completeInspection wire in.
 *
 * Design contract — all ADDITIVE + opt-in. The online admin path sends none of
 * the lease coordinates and keeps working byte-for-byte:
 *  - evaluateLeaseGuard: enforced ONLY when the client presents lease coords
 *    (sessionId / baseServerVersion / inspectionId). Distinguishes EXPIRED
 *    (just re-lease) from STALE (re-sync data) so an offline client can recover.
 *  - shouldApplyDraftItem: last-writer-by-INTENT (client timestamp), so an
 *    out-of-order replay cannot clobber a newer value.
 *  - resolveIdempotentComplete: a dropped 200 + retry of MY completion returns
 *    the completed result instead of a spurious 409; a genuine re-completion of
 *    a DIFFERENT inspection (after void→restart) or by another officer still
 *    conflicts.
 */

export interface LeaseSessionRow {
  id: string;
  assigneeUserId: number | null;
  inspectionId: string | null;
  baseServerVersion: number | null;
  expiresAt: Date | string | null;
  closedAt: Date | string | null;
}

export interface LeaseClaim {
  actorId: number | null;
  sessionId?: string | null;
  baseServerVersion?: number | null;
  inspectionId?: string | null;
}

export type LeaseCode = "QI_SESSION_EXPIRED" | "QI_SESSION_STALE";
export type LeaseDecision = { ok: true } | { ok: false; code: LeaseCode; message: string };

function toDate(v: Date | string | null | undefined): Date | null {
  if (v == null) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** True when the client presents any lease coordinate (→ the guard engages). */
export function leaseCoordsPresent(claim: LeaseClaim): boolean {
  return claim.sessionId != null || claim.baseServerVersion != null || claim.inspectionId != null;
}

/**
 * Decide whether a write may proceed against the request's live lease.
 * Opt-in: with no lease coordinates the caller is a legacy/online client and is
 * allowed through unchanged (backward-compat bridge until the offline client
 * ships the coordinates; flip to mandatory behind a per-company flag later).
 */
export function evaluateLeaseGuard(session: LeaseSessionRow | null, claim: LeaseClaim, now: Date): LeaseDecision {
  if (!leaseCoordsPresent(claim)) return { ok: true };

  // No open lease to honour → the offline session is gone. Client re-leases.
  if (!session || session.closedAt != null) {
    return { ok: false, code: "QI_SESSION_EXPIRED", message: "Your inspection session has ended. Re-open the inspection to continue." };
  }
  // Expiry FIRST — distinct from stale so the client knows to re-lease (not re-sync).
  const expires = toDate(session.expiresAt);
  if (expires != null && expires.getTime() <= now.getTime()) {
    return { ok: false, code: "QI_SESSION_EXPIRED", message: "Your inspection session has expired. Re-open the inspection to continue." };
  }
  // Ownership — an actor with no id is never silently trusted.
  if (claim.actorId == null || session.assigneeUserId !== claim.actorId) {
    return { ok: false, code: "QI_SESSION_STALE", message: "This inspection session belongs to another officer. Re-sync before continuing." };
  }
  // Session identity — the client is holding a different lease than the live one.
  if (claim.sessionId != null && claim.sessionId !== session.id) {
    return { ok: false, code: "QI_SESSION_STALE", message: "Your inspection session is out of date. Re-sync before continuing." };
  }
  // The active inspection changed under the lease (e.g. void → restart).
  if (claim.inspectionId != null && session.inspectionId != null && claim.inspectionId !== session.inspectionId) {
    return { ok: false, code: "QI_SESSION_STALE", message: "This inspection was superseded. Re-sync before continuing." };
  }
  // Base version drift — client captured a different lease baseline.
  if (claim.baseServerVersion != null && session.baseServerVersion != null && claim.baseServerVersion !== session.baseServerVersion) {
    return { ok: false, code: "QI_SESSION_STALE", message: "Your inspection session is out of date. Re-sync before continuing." };
  }
  return { ok: true };
}

/**
 * Last-writer-by-intent for a single draft item. `incoming`/`stored` are the
 * client-stamped edit times. When either is absent there is no basis to reject,
 * so we keep today's overwrite semantics (apply). A strictly-older incoming edit
 * is ignored so an out-of-order offline replay cannot clobber newer data.
 */
export function shouldApplyDraftItem(
  incoming: Date | string | null | undefined,
  stored: Date | string | null | undefined,
): boolean {
  const inc = toDate(incoming ?? null);
  const sto = toDate(stored ?? null);
  if (inc == null || sto == null) return true;
  return inc.getTime() >= sto.getTime();
}

export type CompleteResolution = "proceed" | "return" | "conflict";

/**
 * Resolve a complete-inspection call for offline-safe idempotency.
 *  - in_progress            → proceed (normal completion)
 *  - completed, provably MY exact inspection (bound by inspectionId + officer)
 *                           → return (re-send the completed result, no re-work)
 *  - completed otherwise / any terminal status → conflict (a real 409; a
 *    re-completion of a DIFFERENT inspection after void→restart must NOT be
 *    silently swallowed)
 */
export function resolveIdempotentComplete(input: {
  requestStatus: string;
  storedInspectionId: string | null;
  storedInspectorId: number | null;
  clientInspectionId?: string | null;
  actorId: number | null;
}): CompleteResolution {
  if (input.requestStatus === "inspection_in_progress") return "proceed";
  if (input.requestStatus === "completed") {
    if (
      input.clientInspectionId != null &&
      input.storedInspectionId != null &&
      input.clientInspectionId === input.storedInspectionId &&
      input.actorId != null &&
      input.storedInspectorId === input.actorId
    ) {
      return "return";
    }
    return "conflict";
  }
  return "conflict";
}

/** Coded 409 — the offline lease is gone/expired; the client should re-lease. */
export class QISessionExpiredError extends Error {
  code = "QI_SESSION_EXPIRED";
  status = 409;
  constructor(m = "Your inspection session has expired. Re-open the inspection to continue.") {
    super(m);
  }
}

/** Coded 409 — the offline lease is out of date; the client should re-sync. */
export class QISessionStaleError extends Error {
  code = "QI_SESSION_STALE";
  status = 409;
  constructor(m = "Your inspection session is out of date. Re-sync before continuing.") {
    super(m);
  }
}

/** Map a failed lease decision to the matching coded error. */
export function leaseErrorFor(decision: Extract<LeaseDecision, { ok: false }>): QISessionExpiredError | QISessionStaleError {
  return decision.code === "QI_SESSION_EXPIRED" ? new QISessionExpiredError(decision.message) : new QISessionStaleError(decision.message);
}
