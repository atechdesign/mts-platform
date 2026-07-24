import test from "node:test";
import assert from "node:assert/strict";

import {
  reconcileAllocations,
  normalizeMineral,
  buildAllocationKey,
  computeContentHash,
} from "../annual-plan-allocations";

test("normalizeMineral trims + NFKC-normalizes", () => {
  assert.equal(normalizeMineral("  Gold  "), "Gold");
  assert.equal(normalizeMineral(""), "");
  // NFKC is idempotent for the same input.
  assert.equal(normalizeMineral("ຄຳ"), normalizeMineral("ຄຳ"));
});

test("buildAllocationKey is case-insensitive on the mineral", () => {
  assert.equal(buildAllocationKey("Gold", "h1"), buildAllocationKey("gold", "h1"));
  assert.notEqual(buildAllocationKey("Gold", "h1"), buildAllocationKey("Gold", "h2"));
});

test("reconcileAllocations keeps stable id, adds new, deactivates removed", () => {
  const existing = [
    { id: "id-gold-h1", mineralNormalized: "Gold", periodId: "h1", active: true },
    { id: "id-gold-h2", mineralNormalized: "Gold", periodId: "h2", active: true },
  ];
  const input = [
    { mineral: "Gold", unit: "kg", periodId: "h1", requestedQuantity: 100 }, // update in place
    { mineral: "Copper", unit: "kg", periodId: "h1", requestedQuantity: 50 }, // new
    // Gold/h2 dropped → deactivate
  ];
  const rec = reconcileAllocations(existing, input);

  assert.deepEqual(rec.toUpdate.map((u) => u.id), ["id-gold-h1"]);
  assert.equal(rec.toUpdate[0].requestedQuantity, "100");
  assert.deepEqual(
    rec.toInsert.map((i) => `${i.mineralNormalized}:${i.periodId}`),
    ["Copper:h1"],
  );
  assert.deepEqual(rec.toDeactivate, ["id-gold-h2"]);
});

test("reconcileAllocations ignores inactive existing rows (treats as new)", () => {
  const existing = [
    { id: "x", mineralNormalized: "Gold", periodId: "h1", active: false },
  ];
  const rec = reconcileAllocations(existing, [
    { mineral: "Gold", unit: "kg", periodId: "h1", requestedQuantity: 10 },
  ]);
  assert.equal(rec.toInsert.length, 1);
  assert.equal(rec.toUpdate.length, 0);
  assert.equal(rec.toDeactivate.length, 0);
});

test("computeContentHash is stable regardless of key order", () => {
  const h1 = computeContentHash({ a: 1, b: [{ x: 1, y: 2 }] });
  const h2 = computeContentHash({ b: [{ y: 2, x: 1 }], a: 1 });
  assert.equal(h1, h2);
  assert.notEqual(h1, computeContentHash({ a: 2, b: [] }));
});
