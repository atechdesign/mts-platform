import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  isValidLegalTransition,
  isValidFiscalTransition,
  isValidPhysicalTransition,
  canDepart,
} from "../movement-status";

const __dirname = dirname(fileURLToPath(import.meta.url));
const libDir = dirname(__dirname);
const servicesDir = join(dirname(libDir), "services");

test("legal transitions follow the chain and reject skips", () => {
  assert.ok(isValidLegalTransition("awaiting_calculation", "calculation_data_entry"));
  assert.ok(isValidLegalTransition("obl_issued", "epermit_issued"));
  assert.ok(!isValidLegalTransition("awaiting_calculation", "epermit_issued"));
  assert.ok(isValidLegalTransition("epermit_issued", "epermit_issued")); // idempotent
});

test("Flow 04 transport-authorization wait state (Task 6.1)", () => {
  // OBL → wait state → E-Permit, AND the direct Flow-03 path stays valid.
  assert.ok(isValidLegalTransition("obl_issued", "awaiting_transport_authorization"));
  assert.ok(isValidLegalTransition("awaiting_transport_authorization", "epermit_issued"));
  assert.ok(isValidLegalTransition("obl_issued", "epermit_issued"));
  // No going backwards from the wait state.
  assert.ok(!isValidLegalTransition("awaiting_transport_authorization", "obl_issued"));
});

test("fiscal + physical transitions", () => {
  assert.ok(isValidFiscalTransition("approved", "paid"));
  assert.ok(!isValidFiscalTransition("not_assessed", "paid"));
  assert.ok(isValidPhysicalTransition("approved", "departed"));
  assert.ok(!isValidPhysicalTransition("planned", "departed"));
  assert.ok(isValidPhysicalTransition("checkpoint_arrived", "held"));
});

test("depart gate: issued E-Permit alone is not enough (needs fiscal cleared)", () => {
  assert.equal(canDepart("epermit_issued", "paid"), true);
  assert.equal(canDepart("epermit_issued", "ledger_posted"), true);
  assert.equal(canDepart("epermit_issued", "not_assessed"), false);
  assert.equal(canDepart("epermit_issued", "approved"), false);
  assert.equal(canDepart("obl_issued", "paid"), false);
});

test("advancePhysical enforces the depart gate in the service", () => {
  const svc = readFileSync(join(servicesDir, "flow03", "movement-lane.service.ts"), "utf8");
  assert.match(svc, /canDepart\(mc\.legal_status, mc\.fiscal_status\)/);
  assert.match(svc, /Cannot depart/);
});
