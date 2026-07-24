import { test } from "node:test";
import assert from "node:assert/strict";

import {
  CHECKPOINT_OFFICER_ROLE,
  DEFAULT_CHECKPOINT_TEMPLATE,
  buildPublicManifestDocument,
  isCheckpointInspectionRole,
  normalizeInspectionResult,
} from "../checkpoint-inspection.ts";

test("default checkpoint template has the required blocking safety checks", () => {
  const items = DEFAULT_CHECKPOINT_TEMPLATE.items;
  const itemByKey = new Map(items.map((item) => [item.key, item]));

  assert.equal(DEFAULT_CHECKPOINT_TEMPLATE.id, "transport_manifest_checkpoint_v1");
  assert.equal(DEFAULT_CHECKPOINT_TEMPLATE.isActive, true);
  assert.equal(DEFAULT_CHECKPOINT_TEMPLATE.isDefault, true);
  assert.equal(items.length >= 10, true);

  for (const key of [
    "qr_valid",
    "manifest_approved",
    "plate_matches",
    "cargo_matches",
    "weight_within_tolerance",
    "checkpoint_route_matches",
    "movement_certificate_present",
  ]) {
    assert.equal(itemByKey.get(key)?.blocksClearanceOnFail, true, key);
  }
});

test("checkpoint inspection role allows checkpoint officer and government roles only", () => {
  assert.equal(CHECKPOINT_OFFICER_ROLE, "checkpoint_officer");
  assert.equal(isCheckpointInspectionRole("checkpoint_officer"), true);
  assert.equal(isCheckpointInspectionRole("super_admin"), true);
  assert.equal(isCheckpointInspectionRole("admin"), true);
  assert.equal(isCheckpointInspectionRole("officer"), true);
  assert.equal(isCheckpointInspectionRole("company_user"), false);
  assert.equal(isCheckpointInspectionRole("operator"), false);
});

test("normalizeInspectionResult collapses unsupported values to hold", () => {
  assert.equal(normalizeInspectionResult("pass"), "pass");
  assert.equal(normalizeInspectionResult("FAIL"), "fail");
  assert.equal(normalizeInspectionResult("anything"), "hold");
  assert.equal(normalizeInspectionResult(undefined), "hold");
});

test("public manifest document exposes only safe fields", () => {
  const doc = buildPublicManifestDocument({
    id: "QTM-2026-001",
    company: "MTS Mining",
    company_tin: "123456789",
    mineral: "Copper",
    plate: "ກກ 1234",
    driver: "Driver One",
    declared_weight: "20.5000",
    actual_weight: "20.6",
    origin: "Mine A",
    destination: "Checkpoint B",
    checkpoint_id: "CP-SVK",
    status: "approved",
    approval_status: "approved",
    evidence: [{ url: "/private/photo.jpg" }],
    notes: "internal note",
  });

  assert.deepEqual(doc, {
    id: "QTM-2026-001",
    company: "MTS Mining",
    companyTin: "123456789",
    mineral: "Copper",
    plate: "ກກ 1234",
    driver: "Driver One",
    declaredWeight: "20.5000",
    actualWeight: "20.6",
    origin: "Mine A",
    destination: "Checkpoint B",
    checkpointId: "CP-SVK",
    status: "approved",
    approvalStatus: "approved",
  });
  assert.equal("evidence" in doc, false);
  assert.equal("notes" in doc, false);
});
