import test from "node:test";
import assert from "node:assert/strict";
import {
  canonicalize,
  computeResourceCalcInputHash,
  recomputeResourceCalcTotals,
  calcRowToResourceInput,
  isOtpChallengeFresh,
  requiresAmendment,
  toNumber,
  RESOURCE_CALC_STEP_KEYS,
  RESOURCE_CALC_SIGNATURE_STEP_KEYS,
} from "../resource-calculation-workflow.service";
import type { StateAssetsInput } from "../../schemas/resource-calculation";

const base: StateAssetsInput = {
  mineral: "ຄຳ",
  exportCheckpoint: "CK1",
  destinationCountry: "TH",
  items: [
    { mineralType: "ຄຳ", quantity: "40", marketPrice: "100", quantityUnit: "ton" },
  ],
};

test("canonicalize is stable under key reordering + preserves array order", () => {
  assert.equal(canonicalize({ b: 1, a: 2 }), canonicalize({ a: 2, b: 1 }));
  assert.equal(canonicalize({ x: { d: 1, c: 2 } }), '{"x":{"c":2,"d":1}}');
  assert.equal(canonicalize([3, 1, 2]), "[3,1,2]"); // arrays keep order
});

test("toNumber tolerates commas + junk", () => {
  assert.equal(toNumber("1,000"), 1000);
  assert.equal(toNumber("40"), 40);
  assert.equal(toNumber(""), 0);
  assert.equal(toNumber(undefined), 0);
  assert.equal(toNumber("abc"), 0);
});

test("input hash: identical authoritative inputs → identical hash (order/whitespace-independent)", () => {
  const h1 = computeResourceCalcInputHash(base);
  // Reorder top-level keys + item keys, pad whitespace → same hash.
  const reordered: StateAssetsInput = {
    items: [{ quantityUnit: "ton", marketPrice: "100", quantity: "40", mineralType: "ຄຳ" }],
    destinationCountry: "TH",
    exportCheckpoint: "CK1",
    mineral: "ຄຳ",
  };
  assert.equal(computeResourceCalcInputHash(reordered), h1);
});

test("input hash: client display totals NEVER change the hash (freeze excludes derived)", () => {
  const h1 = computeResourceCalcInputHash(base);
  const tampered: StateAssetsInput = {
    ...base,
    items: [{ ...base.items[0], salesValue: "999999", totalValue: "1" }],
  };
  assert.equal(computeResourceCalcInputHash(tampered), h1, "salesValue/totalValue must not affect the hash");
});

test("input hash: item order is a no-op; authoritative changes DO change it", () => {
  const two: StateAssetsInput = {
    ...base,
    items: [
      { mineralType: "ຄຳ", quantity: "40", marketPrice: "100" },
      { mineralType: "ເງິນ", quantity: "10", marketPrice: "50" },
    ],
  };
  const swapped: StateAssetsInput = { ...two, items: [two.items[1], two.items[0]] };
  assert.equal(computeResourceCalcInputHash(swapped), computeResourceCalcInputHash(two), "reordering items is a no-op");

  assert.notEqual(computeResourceCalcInputHash({ ...base, items: [{ ...base.items[0], quantity: "41" }] }), computeResourceCalcInputHash(base));
  assert.notEqual(computeResourceCalcInputHash({ ...base, exportCheckpoint: "CK2" }), computeResourceCalcInputHash(base));
  assert.notEqual(computeResourceCalcInputHash({ ...base, items: [{ ...base.items[0], rate: "5" }] }), computeResourceCalcInputHash(base));
});

test("recompute: server-authoritative salesValue = price × qty, grand total sums; client hints ignored", () => {
  const input: StateAssetsInput = {
    items: [
      { mineralType: "ຄຳ", quantity: "40", marketPrice: "100", salesValue: "1", totalValue: "1" },
      { mineralType: "ເງິນ", quantity: "10", unitPrice: "50" }, // falls back to unitPrice
    ],
  };
  const { items, grandTotal } = recomputeResourceCalcTotals(input);
  assert.equal(items[0].salesValue, 4000, "40 × 100 — client hint of 1 ignored");
  assert.equal(items[0].totalValue, 4000);
  assert.equal(items[1].salesValue, 500, "10 × 50 via unitPrice fallback");
  assert.equal(grandTotal, 4500);
});

test("OTP freshness: all three must still match; legacy (null captured) is not enforced", () => {
  const current = { stepKey: "calculator_sign", entityVersion: 3, inputHash: "abc" };
  assert.equal(isOtpChallengeFresh({ stepKey: "calculator_sign", entityVersion: 3, inputHash: "abc" }, current), true);
  // Any drift → stale.
  assert.equal(isOtpChallengeFresh({ stepKey: "calculator_sign", entityVersion: 4, inputHash: "abc" }, current), false, "version drift");
  assert.equal(isOtpChallengeFresh({ stepKey: "calculator_sign", entityVersion: 3, inputHash: "xyz" }, current), false, "input drift");
  assert.equal(isOtpChallengeFresh({ stepKey: "state_assets_authority_sign", entityVersion: 3, inputHash: "abc" }, current), false, "step drift");
  // Legacy challenge with no captured binding → treated as fresh (backward compat).
  assert.equal(isOtpChallengeFresh({}, current), true);
});

test("amendment: free before first signature; required when signed inputs change", () => {
  assert.equal(requiresAmendment("abc", "xyz", 0), false, "no signatures yet → free edit");
  assert.equal(requiresAmendment("abc", "abc", 2), false, "signed but unchanged → no amendment");
  assert.equal(requiresAmendment("abc", "xyz", 1), true, "signed + changed → amendment");
  assert.equal(requiresAmendment(null, "xyz", 1), true, "signed with no frozen hash + a change → amendment");
});

test("calcRowToResourceInput hashes LIVE items — any item mutation changes the hash", () => {
  // Simulates the OTP freshness recompute path. A calc row's stored items +
  // export columns → the hashable input; the hash tracks the live items so a
  // legacy PATCH that swaps items (without touching input_hash) is caught.
  const row = {
    mineral: "ຄຳ",
    items: [{ mineralType: "ຄຳ", quantity: "40", marketPrice: "100", salesValue: 4000 }],
    export_checkpoint: "CK1",
  };
  const h1 = computeResourceCalcInputHash(calcRowToResourceInput(row));
  // Items stored as a JSON string (jsonb sometimes arrives as text) → same hash.
  const rowStr = { ...row, items: JSON.stringify(row.items) };
  assert.equal(computeResourceCalcInputHash(calcRowToResourceInput(rowStr)), h1, "string vs array items → same hash");
  // Mutating an item quantity (the bypass an attacker would attempt) changes it.
  const tampered = { ...row, items: [{ ...row.items[0], quantity: "999" }] };
  assert.notEqual(computeResourceCalcInputHash(calcRowToResourceInput(tampered)), h1, "item mutation → hash drift");
  // A stored server-derived salesValue does NOT affect it (excluded from freeze).
  const reSaled = { ...row, items: [{ ...row.items[0], salesValue: 1 }] };
  assert.equal(computeResourceCalcInputHash(calcRowToResourceInput(reSaled)), h1);
});

test("stable step keys expose the 3 signature steps in order", () => {
  assert.deepEqual(RESOURCE_CALC_SIGNATURE_STEP_KEYS, [
    "calculator_sign",
    "state_assets_authority_sign",
    "revenue_verifier_sign",
  ]);
  assert.equal(RESOURCE_CALC_STEP_KEYS.STATE_ASSETS_DATA_ENTRY, "state_assets_data_entry");
});
