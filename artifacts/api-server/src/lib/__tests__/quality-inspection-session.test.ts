import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateLeaseGuard,
  shouldApplyDraftItem,
  resolveIdempotentComplete,
  leaseCoordsPresent,
  type LeaseSessionRow,
} from "../quality-inspection-session";

const NOW = new Date("2026-07-12T10:00:00.000Z");
const FUTURE = new Date("2026-07-12T18:00:00.000Z").toISOString();
const PAST = new Date("2026-07-12T09:00:00.000Z").toISOString();

function session(over: Partial<LeaseSessionRow> = {}): LeaseSessionRow {
  return {
    id: "sess-1",
    assigneeUserId: 17,
    inspectionId: "insp-1",
    baseServerVersion: 3,
    expiresAt: FUTURE,
    closedAt: null,
    ...over,
  };
}

// ── leaseCoordsPresent — opt-in detection ──────────────────────────────────
test("leaseCoordsPresent is false only when the client sends no lease coordinates", () => {
  assert.equal(leaseCoordsPresent({ actorId: 17 }), false);
  assert.equal(leaseCoordsPresent({ actorId: 17, sessionId: null, baseServerVersion: null, inspectionId: null }), false);
  assert.equal(leaseCoordsPresent({ actorId: 17, sessionId: "sess-1" }), true);
  assert.equal(leaseCoordsPresent({ actorId: 17, baseServerVersion: 3 }), true);
  assert.equal(leaseCoordsPresent({ actorId: 17, inspectionId: "insp-1" }), true);
});

// ── evaluateLeaseGuard ─────────────────────────────────────────────────────
test("legacy/online client (no coords) bypasses the lease even with no session", () => {
  assert.deepEqual(evaluateLeaseGuard(null, { actorId: 17 }, NOW), { ok: true });
  // and even if a session exists it is not consulted when no coords are sent
  assert.deepEqual(evaluateLeaseGuard(session({ assigneeUserId: 999 }), { actorId: 17 }, NOW), { ok: true });
});

test("no open lease → EXPIRED (re-lease), taking precedence over ownership", () => {
  const d = evaluateLeaseGuard(null, { actorId: 17, sessionId: "sess-1" }, NOW);
  assert.equal(d.ok, false);
  assert.equal((d as { code: string }).code, "QI_SESSION_EXPIRED");
});

test("a closed session is treated as gone → EXPIRED", () => {
  const d = evaluateLeaseGuard(session({ closedAt: PAST }), { actorId: 17, sessionId: "sess-1" }, NOW);
  assert.equal((d as { code: string }).code, "QI_SESSION_EXPIRED");
});

test("expiry is checked BEFORE ownership — expired + wrong owner → EXPIRED", () => {
  const d = evaluateLeaseGuard(session({ expiresAt: PAST, assigneeUserId: 999 }), { actorId: 17, sessionId: "sess-1" }, NOW);
  assert.equal((d as { code: string }).code, "QI_SESSION_EXPIRED");
});

test("expires_at exactly now is expired (<= now)", () => {
  const d = evaluateLeaseGuard(session({ expiresAt: NOW.toISOString() }), { actorId: 17, sessionId: "sess-1" }, NOW);
  assert.equal((d as { code: string }).code, "QI_SESSION_EXPIRED");
});

test("wrong owner (fresh, unexpired lease) → STALE", () => {
  const d = evaluateLeaseGuard(session({ assigneeUserId: 999 }), { actorId: 17, sessionId: "sess-1" }, NOW);
  assert.equal((d as { code: string }).code, "QI_SESSION_STALE");
});

test("client holds a different sessionId than the live lease → STALE", () => {
  const d = evaluateLeaseGuard(session(), { actorId: 17, sessionId: "sess-OTHER" }, NOW);
  assert.equal((d as { code: string }).code, "QI_SESSION_STALE");
});

test("active inspection changed under the lease (void→restart) → STALE", () => {
  const d = evaluateLeaseGuard(session(), { actorId: 17, sessionId: "sess-1", inspectionId: "insp-OTHER" }, NOW);
  assert.equal((d as { code: string }).code, "QI_SESSION_STALE");
});

test("base_server_version mismatch → STALE", () => {
  const d = evaluateLeaseGuard(session(), { actorId: 17, sessionId: "sess-1", baseServerVersion: 99 }, NOW);
  assert.equal((d as { code: string }).code, "QI_SESSION_STALE");
});

test("matching owner + sessionId + inspectionId + baseServerVersion, unexpired → ok", () => {
  assert.deepEqual(
    evaluateLeaseGuard(session(), { actorId: 17, sessionId: "sess-1", inspectionId: "insp-1", baseServerVersion: 3 }, NOW),
    { ok: true },
  );
});

test("actorId null with coords present → STALE (never silently trusted)", () => {
  const d = evaluateLeaseGuard(session(), { actorId: null, sessionId: "sess-1" }, NOW);
  assert.equal((d as { code: string }).code, "QI_SESSION_STALE");
});

// ── shouldApplyDraftItem — last-writer-by-intent ───────────────────────────
test("shouldApplyDraftItem: null incoming or null stored → apply (today's overwrite)", () => {
  assert.equal(shouldApplyDraftItem(null, null), true);
  assert.equal(shouldApplyDraftItem("2026-07-12T10:00:00Z", null), true);
  assert.equal(shouldApplyDraftItem(null, "2026-07-12T10:00:00Z"), true);
});

test("shouldApplyDraftItem: newer applies, older is ignored, equal applies", () => {
  assert.equal(shouldApplyDraftItem("2026-07-12T11:00:00Z", "2026-07-12T10:00:00Z"), true);
  assert.equal(shouldApplyDraftItem("2026-07-12T09:00:00Z", "2026-07-12T10:00:00Z"), false);
  assert.equal(shouldApplyDraftItem("2026-07-12T10:00:00Z", "2026-07-12T10:00:00Z"), true);
});

test("shouldApplyDraftItem: unparseable timestamp is treated as absent → apply", () => {
  assert.equal(shouldApplyDraftItem("not-a-date", "2026-07-12T10:00:00Z"), true);
});

// ── resolveIdempotentComplete ──────────────────────────────────────────────
test("in_progress → proceed", () => {
  assert.equal(
    resolveIdempotentComplete({ requestStatus: "inspection_in_progress", storedInspectionId: "insp-1", storedInspectorId: 17, clientInspectionId: "insp-1", actorId: 17 }),
    "proceed",
  );
});

test("completed + same inspection + same officer → return (idempotent replay)", () => {
  assert.equal(
    resolveIdempotentComplete({ requestStatus: "completed", storedInspectionId: "insp-1", storedInspectorId: 17, clientInspectionId: "insp-1", actorId: 17 }),
    "return",
  );
});

test("completed + DIFFERENT inspection (void→restart re-completion) → conflict, not swallowed", () => {
  assert.equal(
    resolveIdempotentComplete({ requestStatus: "completed", storedInspectionId: "insp-2", storedInspectorId: 17, clientInspectionId: "insp-1", actorId: 17 }),
    "conflict",
  );
});

test("completed + same inspection but different officer → conflict", () => {
  assert.equal(
    resolveIdempotentComplete({ requestStatus: "completed", storedInspectionId: "insp-1", storedInspectorId: 99, clientInspectionId: "insp-1", actorId: 17 }),
    "conflict",
  );
});

test("completed but client sent no inspectionId → cannot prove → conflict (today's 409)", () => {
  assert.equal(
    resolveIdempotentComplete({ requestStatus: "completed", storedInspectionId: "insp-1", storedInspectorId: 17, clientInspectionId: null, actorId: 17 }),
    "conflict",
  );
});

test("any other terminal status (rejected/cancelled) → conflict", () => {
  assert.equal(
    resolveIdempotentComplete({ requestStatus: "rejected", storedInspectionId: null, storedInspectorId: null, clientInspectionId: "insp-1", actorId: 17 }),
    "conflict",
  );
});
