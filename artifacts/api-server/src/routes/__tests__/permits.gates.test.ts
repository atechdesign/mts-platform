/**
 * Pure-logic tests for the permit submission gate.
 *
 * Run from apps/api:
 *   cd apps/api && node --import tsx --test src/routes/__tests__/permits.gates.test.ts
 *
 * No DB or network access is required — these tests exercise the exported
 * canSubmitPermit helper which captures the contract described by Bug 5.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import { canSubmitPermit } from "../permits-gates.ts";

test("canSubmitPermit allows pending_permit (legacy path)", () => {
  assert.equal(canSubmitPermit({ calcStatus: "pending_permit" }), true);
});

test("canSubmitPermit allows auto_from_calculation when calc is approved (Bug 5)", () => {
  assert.equal(
    canSubmitPermit({
      calcStatus: "approved",
      source: "auto_from_calculation",
    }),
    true,
    "After commitment is approved as the LAST step, calc.status='approved' and " +
      "the auto-create call must still pass — without this branch every auto " +
      "permit creation 409s.",
  );
});

test("canSubmitPermit rejects manual submission when calc is approved", () => {
  assert.equal(
    canSubmitPermit({ calcStatus: "approved", source: "manual" }),
    false,
    "Approved calcs are NOT acceptable for manual permit submissions — they must " +
      "have already been processed via auto-create.",
  );
});

test("canSubmitPermit rejects auto submission when calc is pending_review", () => {
  assert.equal(
    canSubmitPermit({
      calcStatus: "pending_review",
      source: "auto_from_calculation",
    }),
    false,
  );
});

test("canSubmitPermit rejects rejected/cancelled calcs", () => {
  for (const status of ["rejected", "cancelled"]) {
    assert.equal(
      canSubmitPermit({ calcStatus: status, source: "auto_from_calculation" }),
      false,
      `calcs with status=${status} must never accept new permit submissions`,
    );
  }
});

test("canSubmitPermit treats missing source as manual (default safe)", () => {
  assert.equal(canSubmitPermit({ calcStatus: "approved" }), false);
});
