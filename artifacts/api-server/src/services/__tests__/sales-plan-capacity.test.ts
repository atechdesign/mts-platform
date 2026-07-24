import test from "node:test";
import assert from "node:assert/strict";

import { computeAvailable } from "../sales-plan-capacity.service";

test("available subtracts all three consumption channels", () => {
  assert.equal(
    computeAvailable({ total: 1000, issuedSdQty: 200, directConsumedQty: 100, heldQty: 150 }),
    550,
  );
});

test("a fresh plan with nothing consumed is fully available", () => {
  assert.equal(
    computeAvailable({ total: 500, issuedSdQty: 0, directConsumedQty: 0, heldQty: 0 }),
    500,
  );
});

test("over-commitment is surfaced as a negative balance, never clamped to zero", () => {
  // Two channels together exceed the plan — the caller MUST see this, not a hidden 0.
  assert.equal(
    computeAvailable({ total: 300, issuedSdQty: 200, directConsumedQty: 0, heldQty: 200 }),
    -100,
  );
});
