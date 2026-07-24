import test from "node:test";
import assert from "node:assert/strict";

import {
  isValidClearanceTransition,
  deriveClearanceResult,
  canExit,
  canArrive,
  canStartInspection,
  isTerminalClearance,
  evaluateChecklist,
} from "../checkpoint-clearance";

const ITEMS = [
  { itemKey: "qr_valid", required: true, blocksClearanceOnFail: true },
  { itemKey: "plate_matches", required: true, blocksClearanceOnFail: true },
  { itemKey: "photo", required: false, blocksClearanceOnFail: false }, // optional, non-blocking
];

test("arrival and inspection-start are distinct steps", () => {
  assert.ok(isValidClearanceTransition("awaiting_vehicle", "arrived"));
  assert.ok(isValidClearanceTransition("arrived", "inspecting"));
  // arrival cannot skip straight to inspecting
  assert.ok(!isValidClearanceTransition("awaiting_vehicle", "inspecting"));
});

test("server-derived result: pass clears, anything else holds", () => {
  assert.equal(deriveClearanceResult("passed"), "export_cleared");
  assert.equal(deriveClearanceResult("failed"), "held");
  assert.equal(deriveClearanceResult("in_progress"), "held");
});

test("hold reopens a reinspection attempt", () => {
  assert.ok(isValidClearanceTransition("held", "inspecting"));
  assert.ok(!isValidClearanceTransition("held", "export_cleared")); // must re-inspect, not jump
});

test("export exit only from a cleared clearance, and is terminal", () => {
  assert.ok(canExit("export_cleared"));
  assert.ok(!canExit("held"));
  assert.ok(!canExit("arrived"));
  assert.ok(isValidClearanceTransition("export_cleared", "export_exited"));
  assert.ok(isTerminalClearance("export_exited"));
  assert.ok(!isValidClearanceTransition("export_exited", "export_cleared"));
});

test("arrival gate + inspection-start gate", () => {
  assert.ok(canArrive("awaiting_vehicle"));
  assert.ok(canArrive("approaching"));
  assert.ok(!canArrive("arrived"));
  assert.ok(canStartInspection("arrived"));
  assert.ok(canStartInspection("held"));
  assert.ok(!canStartInspection("export_cleared"));
});

test("self-transition is allowed (idempotent replay)", () => {
  assert.ok(isValidClearanceTransition("arrived", "arrived"));
  assert.ok(isValidClearanceTransition("export_exited", "export_exited"));
});

test("checklist: a missing REQUIRED answer is rejected, never coerced to na", () => {
  const r = evaluateChecklist(ITEMS, {
    qr_valid: { result: "pass" },
    // plate_matches (required) not answered
    photo: { result: "pass" },
  });
  assert.equal(r.ok, false);
  assert.deepEqual(r.missingRequired, ["plate_matches"]);
});

test("checklist: omitting an OPTIONAL (required:false) item is allowed (a clean pass is not blocked)", () => {
  const r = evaluateChecklist(ITEMS, {
    qr_valid: { result: "pass" },
    plate_matches: { result: "pass" },
    // photo (required:false) omitted
  });
  assert.equal(r.ok, true);
  assert.equal(r.outcome, "passed");
});

test("checklist: a fail with no notes/evidence is rejected", () => {
  const r = evaluateChecklist(ITEMS, {
    qr_valid: { result: "pass" },
    plate_matches: { result: "fail" }, // no notes, no evidence
    photo: { result: "pass" },
  });
  assert.equal(r.ok, false);
  assert.deepEqual(r.invalidFail, ["plate_matches"]);
});

test("checklist: all-pass → passed; a blocking fail (with evidence) → failed", () => {
  assert.equal(
    evaluateChecklist(ITEMS, { qr_valid: { result: "pass" }, plate_matches: { result: "pass" }, photo: { result: "pass" } }).outcome,
    "passed",
  );
  assert.equal(
    evaluateChecklist(ITEMS, {
      qr_valid: { result: "pass" },
      plate_matches: { result: "fail", notes: "wrong plate" },
      photo: { result: "pass" },
    }).outcome,
    "failed",
  );
});

test("checklist: an all-'na' submission can NEVER clear a checkpoint with blocking items (holds)", () => {
  const r = evaluateChecklist(ITEMS, {
    qr_valid: { result: "na" },
    plate_matches: { result: "na" },
    photo: { result: "na" },
  });
  assert.equal(r.ok, true); // it's a valid submission…
  assert.equal(r.outcome, "failed"); // …but a blocking item unaffirmed → held, not cleared
});

test("checklist: 'na' on a blocking item alone holds; non-blocking 'na' is fine", () => {
  assert.equal(
    evaluateChecklist(ITEMS, { qr_valid: { result: "pass" }, plate_matches: { result: "na" }, photo: { result: "pass" } }).outcome,
    "failed", // plate_matches is blocking → na holds
  );
  assert.equal(
    evaluateChecklist(ITEMS, { qr_valid: { result: "pass" }, plate_matches: { result: "pass" }, photo: { result: "na" } }).outcome,
    "passed", // photo is non-blocking → na is fine
  );
});

test("checklist: a NON-blocking fail (with evidence) still passes the clearance", () => {
  const r = evaluateChecklist(ITEMS, {
    qr_valid: { result: "pass" },
    plate_matches: { result: "pass" },
    photo: { result: "fail", evidenceHash: "h1" }, // non-blocking
  });
  assert.equal(r.ok, true);
  assert.equal(r.outcome, "passed");
});

test("checklist: a template with ZERO active items can never clear (vacuous-pass guard)", () => {
  const r = evaluateChecklist([], { anything: { result: "pass" } });
  assert.equal(r.ok, false);
  assert.equal(r.noActiveItems, true);
});
