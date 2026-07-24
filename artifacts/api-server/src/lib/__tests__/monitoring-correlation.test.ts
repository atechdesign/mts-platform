import test from "node:test";
import assert from "node:assert/strict";

import {
  correlateCheckpointPassage,
  incidentDedupeKey,
  type ManifestCandidate,
} from "../monitoring-correlation";

const cands: ManifestCandidate[] = [
  { manifestId: "M1", plate: "ABC 123", active: true },
  { manifestId: "M2", plate: "XYZ 999", active: true },
  { manifestId: "M3", plate: "ABC 123", active: false }, // terminal — not a live candidate
];

test("explicit existing manifest id is the strongest match", () => {
  const r = correlateCheckpointPassage({ manifestId: "M2", plate: "ABC123" }, cands);
  assert.deepEqual(r, { status: "matched", manifestId: "M2" });
});

test("an explicit id naming no candidate falls back to plate, not blind trust", () => {
  const r = correlateCheckpointPassage({ manifestId: "GHOST", plate: "XYZ999" }, cands);
  assert.deepEqual(r, { status: "matched", manifestId: "M2" });
});

test("plate matches exactly one ACTIVE candidate → matched (terminal ignored)", () => {
  // M1 active + M3 terminal share the plate — only M1 counts, so it is unambiguous.
  const r = correlateCheckpointPassage({ plate: "abc 123" }, cands);
  assert.deepEqual(r, { status: "matched", manifestId: "M1" });
});

test("plate matching >1 active candidate is ambiguous, never auto-picked", () => {
  const twoActive: ManifestCandidate[] = [
    { manifestId: "A", plate: "DUP 1", active: true },
    { manifestId: "B", plate: "DUP1", active: true },
  ];
  assert.deepEqual(correlateCheckpointPassage({ plate: "DUP1" }, twoActive), { status: "ambiguous" });
});

test("no plate and no candidate → unmatched", () => {
  assert.deepEqual(correlateCheckpointPassage({ plate: "NOPE" }, cands), { status: "unmatched" });
  assert.deepEqual(correlateCheckpointPassage({}, cands), { status: "unmatched" });
});

test("incidentDedupeKey is deterministic + null-safe", () => {
  assert.equal(incidentDedupeKey({ ruleKey: "overweight", manifestId: "M1", checkpointId: "CP1", companyId: 7 }), "overweight|M1|CP1|7");
  assert.equal(incidentDedupeKey({ ruleKey: "gap" }), "gap|-|-|-");
});
