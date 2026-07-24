import test from "node:test";
import assert from "node:assert/strict";

import {
  parseAnnualPlanNote,
  deriveLegacyAllocations,
  sanitizeFullPlan,
  extractAttachmentNames,
} from "../annual-plan-copy.service";

/**
 * Task 1.6 — behavioural coverage of the pure copy-mapping logic (the DB paths
 * are exercised by the live-DB drive). These guard the safety-critical rules:
 * legacy notes are parsed defensively, sibling ambiguity is hash-detectable,
 * periods collapse safely, and signatures/attachments never survive a copy.
 */

const legacyNote = (annualPlan: unknown) =>
  JSON.stringify({ source: "annual_quota_plan", period: "2026", annualPlan });

test("parseAnnualPlanNote extracts an annual plan + stable hash", () => {
  const p = parseAnnualPlanNote(legacyNote({ project: { company: "X" }, salesPlan: { rows: [] } }));
  assert.ok(p.annualPlan);
  assert.equal(p.malformed, false);
  assert.equal(typeof p.hash, "string");
  assert.equal(p.hash!.length, 64);
});

test("parseAnnualPlanNote: non-annual and malformed notes are handled safely", () => {
  assert.equal(parseAnnualPlanNote(null).annualPlan, null);
  assert.equal(parseAnnualPlanNote("").annualPlan, null);
  // Valid JSON but not an annual-plan source → not a copyable source (not malformed).
  const notAnnual = parseAnnualPlanNote(JSON.stringify({ source: "something_else" }));
  assert.equal(notAnnual.annualPlan, null);
  assert.equal(notAnnual.malformed, false);
  // Broken JSON → malformed.
  assert.equal(parseAnnualPlanNote("{not json").malformed, true);
  // annual source but missing annualPlan object → malformed (partial).
  assert.equal(parseAnnualPlanNote(JSON.stringify({ source: "annual_quota_plan" })).malformed, true);
});

test("canonical hash is order-insensitive (siblings with reordered keys are NOT ambiguous)", () => {
  const a = parseAnnualPlanNote(legacyNote({ project: { a: 1, b: 2 }, salesPlan: { rows: [] } }));
  const b = parseAnnualPlanNote(legacyNote({ salesPlan: { rows: [] }, project: { b: 2, a: 1 } }));
  assert.equal(a.hash, b.hash); // same content, different key order → same hash
  const c = parseAnnualPlanNote(legacyNote({ project: { a: 1, b: 3 }, salesPlan: { rows: [] } }));
  assert.notEqual(a.hash, c.hash); // different content → different hash → would be ambiguous
});

test("deriveLegacyAllocations collapses periods to an annual total per mineral", () => {
  const annualPlan = {
    salesPlan: {
      periods: ["Q1", "Q2", "Q3", "Q4"],
      rows: [
        { mineral: "Gold", unit: "kg", total: { qty: 120 }, byPeriod: [] },
        { mineral: "Gold", unit: "kg", total: { qty: 30 }, byPeriod: [] }, // same mineral → summed
        { mineral: "Tin", unit: "ton", total: { qty: 50 }, byPeriod: [] },
        { mineral: "Zero", unit: "ton", total: { qty: 0 }, byPeriod: [] }, // dropped (no qty)
        { mineral: "", unit: "ton", total: { qty: 9 }, byPeriod: [] }, // dropped (no mineral)
      ],
    },
  };
  const { allocations, warnings } = deriveLegacyAllocations(annualPlan);
  const byMineral = Object.fromEntries(allocations.map((a) => [a.mineral, a.requestedQuantity]));
  assert.equal(allocations.length, 2);
  assert.equal(byMineral["Gold"], 150); // 120 + 30 summed
  assert.equal(byMineral["Tin"], 50);
  assert.ok(allocations.every((a) => a.periodId === "annual"));
  // The collapse must be surfaced as a warning to re-map before submit.
  assert.ok(warnings.some((w) => /per-period/.test(w.message)));
});

test("deriveLegacyAllocations returns nothing (no warning) for an empty sales plan", () => {
  const { allocations, warnings } = deriveLegacyAllocations({ salesPlan: { rows: [] } });
  assert.equal(allocations.length, 0);
  assert.equal(warnings.length, 0);
});

test("sanitizeFullPlan strips signatures/receipts/attachments, keeps business sections", () => {
  const out = sanitizeFullPlan({
    project: { company: "X" },
    salesPlan: { rows: [] },
    budget: { total: 1 },
    // must be stripped
    relatedDocuments: [{ name: "permit.pdf" }],
    signature: "img",
    stamp: "img",
    certNo: "AQ-123",
    certDate: "2026-01-01",
    receipts: [{ id: 1 }],
  });
  assert.deepEqual(Object.keys(out).sort(), ["budget", "project", "salesPlan"]);
  assert.equal("relatedDocuments" in out, false);
  assert.equal("signature" in out, false);
  assert.equal("certNo" in out, false);
});

test("extractAttachmentNames pulls prior names for a re-upload checklist (strings + objects)", () => {
  assert.deepEqual(
    extractAttachmentNames({
      relatedDocuments: [
        "contract.pdf",
        { name: "map.png" },
        { title: "eia.pdf" },
        { filename: "license.pdf" },
        { irrelevant: 1 },
        "contract.pdf", // dedup
      ],
    }),
    ["contract.pdf", "map.png", "eia.pdf", "license.pdf"],
  );
  assert.deepEqual(extractAttachmentNames({}), []);
});
