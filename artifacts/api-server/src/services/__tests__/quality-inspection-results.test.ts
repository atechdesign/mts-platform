import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  deriveInspectionOutcome,
  findMissingRequired,
  findMissingMeasurementGroups,
  normalizeTemplateItems,
  normalizeMeasurementGroups,
  MeasurementGroupError,
} from "../../lib/quality-inspection-outcome";

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const read = (p: string) => readFileSync(p, "utf8");

const TMPL = [
  { key: "purity", required: true, blocksOnFail: true },
  { key: "moisture", required: true, blocksOnFail: false },
];

test("deriveInspectionOutcome: blocking fail → failed; all pass → passed", () => {
  assert.equal(deriveInspectionOutcome(TMPL, [{ key: "purity", result: "pass" }, { key: "moisture", result: "pass" }]), "passed");
  assert.equal(deriveInspectionOutcome(TMPL, [{ key: "purity", result: "fail" }, { key: "moisture", result: "pass" }]), "failed");
  // a non-blocking failure does not fail the inspection
  assert.equal(deriveInspectionOutcome(TMPL, [{ key: "purity", result: "pass" }, { key: "moisture", result: "fail" }]), "passed");
});

test("findMissingRequired flags unanswered required items only", () => {
  assert.deepEqual(findMissingRequired(TMPL, [{ key: "purity", result: "pass" }]), ["moisture"]);
  assert.deepEqual(findMissingRequired(TMPL, [{ key: "purity", result: "na" }, { key: "moisture", result: "pass" }]), []);
});

test("normalizeMeasurementGroups accepts the 3 groups, rejects unknown/malformed", () => {
  // Valid subset — returns only the provided groups.
  assert.deepEqual(
    normalizeMeasurementGroups({ quality: { purity: 99.9 }, size: { d50: 12 } }),
    { quality: { purity: 99.9 }, size: { d50: 12 } },
  );
  // Nothing provided → null.
  assert.equal(normalizeMeasurementGroups(null), null);
  assert.equal(normalizeMeasurementGroups(undefined), null);
  assert.equal(normalizeMeasurementGroups({}), null);
  // A null group is skipped (partial update), not an error.
  assert.deepEqual(normalizeMeasurementGroups({ concentration: { au: 5 }, size: null }), { concentration: { au: 5 } });
  // Unknown top-level key → error.
  assert.throws(() => normalizeMeasurementGroups({ weight: { kg: 1 } }), MeasurementGroupError);
  // A non-object group → error.
  assert.throws(() => normalizeMeasurementGroups({ quality: 5 }), MeasurementGroupError);
  assert.throws(() => normalizeMeasurementGroups({ size: [1, 2] }), MeasurementGroupError);
  assert.throws(() => normalizeMeasurementGroups("nope"), MeasurementGroupError);
});

test("findMissingMeasurementGroups requires all 3 assay groups with values before completion", () => {
  assert.deepEqual(
    findMissingMeasurementGroups({ quality: { purity: 99.9 }, size: { d50: 12 }, concentration: { fe: 62 } }),
    [],
  );
  assert.deepEqual(findMissingMeasurementGroups({ quality: { purity: 99.9 } }), ["size", "concentration"]);
  assert.deepEqual(findMissingMeasurementGroups({ quality: {}, size: { d50: 12 }, concentration: { fe: 62 } }), ["quality"]);
  assert.deepEqual(findMissingMeasurementGroups(null), ["quality", "size", "concentration"]);
});

test("normalizeTemplateItems tolerates snake/camel + junk", () => {
  assert.deepEqual(
    normalizeTemplateItems([{ key: "a", blocks_on_fail: true, required: true }, {}, "x", { key: "" }]),
    [{ key: "a", required: true, blocksOnFail: true }],
  );
});

test("complete derives outcome server-side; failed releases reservation", () => {
  const svc = read(join(servicesDir, "quality-inspection-results.service.ts"));
  assert.match(svc, /deriveInspectionOutcome/);
  assert.match(svc, /QI_INCOMPLETE_CHECKLIST/);
  assert.match(svc, /QI_INCOMPLETE_MEASUREMENTS/);
  assert.match(svc, /status='released'/);
  assert.match(svc, /issuance_status/);
  // Task 3.4 gate correction: completion no longer issues the SD directly — the
  // SD is enqueued by the technical-sign handler (passed + paid + signed) instead.
  assert.doesNotMatch(svc, /qi:\$\{requestId\}:sales_declaration/);
});

test("SD issuance is enqueued by the signing handler only when passed + paid + signed", () => {
  const sign = read(join(servicesDir, "quality-inspection-signing.service.ts"));
  assert.match(sign, /qi:\$\{requestId\}:sales_declaration/);
  assert.match(sign, /outcome === "passed"/);
  // The SD handler defends the gate too.
  const sd = read(join(servicesDir, "quality-sales-declaration.service.ts"));
  assert.match(sd, /QUALITY_RESULT_NOT_ISSUABLE/);
  assert.match(sd, /signature_status !== "signed" \|\| gate\.payment_status !== "paid"/);
});

test("start requires confirmed appointment + assigned officer + published template", () => {
  const svc = read(join(servicesDir, "quality-inspection-results.service.ts"));
  assert.match(svc, /Only the assigned officer/);
  assert.match(svc, /status='confirmed'/);
  assert.match(svc, /QI_NO_ACTIVE_TEMPLATE/);
});

test("draft save and complete remain bound to the started inspector", () => {
  const svc = read(join(servicesDir, "quality-inspection-results.service.ts"));
  assert.match(svc, /inspector_user_id/);
  assert.match(svc, /Only the assigned officer may save inspection results/);
  assert.match(svc, /Only the assigned officer may complete this inspection/);
});
