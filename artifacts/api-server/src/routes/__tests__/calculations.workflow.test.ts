/**
 * Pure-logic tests for the server-side normalizeWorkflowSteps.
 *
 * Run from apps/api:
 *   cd apps/api && node --import tsx --test src/routes/__tests__/calculations.workflow.test.ts
 *
 * Captures the contract behind Bug 2 — never overwrite a completed step,
 * find special steps by keyword instead of hardcoded array index.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  advancePastAutoWorkflowSteps,
  deriveCalcStatusForStep,
  getDefaultResourceCalculationSteps,
  normalizeWorkflowSteps,
  deriveCalcStatusFromNextStep,
} from "../calculations-workflow.ts";

type AnyStep = {
  action: string;
  name?: string;
  role?: string;
  status?: string;
  statusType: "completed" | "pending" | "active" | "waiting" | "rejected";
  avatar?: string;
};

const step = (action: string, statusType: AnyStep["statusType"]): AnyStep => ({
  action,
  name: "Tester",
  role: "Reviewer",
  status: "",
  statusType,
  avatar: "T",
});

test("normalizeWorkflowSteps backfills missing commitment step", () => {
  const result = normalizeWorkflowSteps([step("ກວດສອບ", "completed")] as any);
  assert.ok(
    result.some((s) => s.action.includes("ມອບພັນທະ")),
    "expected commitment step to be added when missing",
  );
});

test(
  "normalizeWorkflowSteps does NOT roll back a completed commitment step " +
    "when status='pending_commitment_approval' (Bug 2 regression)",
  () => {
    const steps = [
      step("ກວດສອບ", "completed"),
      step("ຊຳລະ TaxRIS", "completed"),
      step("ຫົວໜ້າກົມ", "completed"),
      step("ອອກໃບຢັ້ງຢືນການມອບພັນທະ", "completed"),
      step("ຍື່ນຂໍ E-Permit", "waiting"),
    ];
    const result = normalizeWorkflowSteps(
      steps as any,
      "pending_commitment_approval" as any,
    );
    const commit = result.find((s) => s.action.includes("ມອບພັນທະ"))!;
    assert.equal(
      commit.statusType,
      "completed",
      "completed commitment must remain completed — never overwrite",
    );
  },
);

test(
  "normalizeWorkflowSteps locates commitment by KEYWORD even when at index 1 " +
    "(custom workflow regression)",
  () => {
    const steps = [
      step("ກວດທົ່ວໄປ", "completed"),
      step("ອອກໃບຢັ້ງຢືນການມອບພັນທະ", "active"),
      step("ຫົວໜ້າກົມ ອະນຸມັດ", "waiting"),
    ];
    const result = normalizeWorkflowSteps(
      steps as any,
      "pending_commitment_approval" as any,
    );
    assert.equal(result[1].statusType, "pending");
    assert.equal(result[0].statusType, "completed");
  },
);

test("normalizeWorkflowSteps marks all not-completed steps as completed when status='approved'", () => {
  const steps = [
    step("ກວດສອບ", "completed"),
    step("ຊຳລະ TaxRIS", "completed"),
    step("ຫົວໜ້າກົມ", "pending"),
    step("ອອກໃບຢັ້ງຢືນການມອບພັນທະ", "waiting"),
  ];
  const result = normalizeWorkflowSteps(steps as any, "approved" as any);
  for (const s of result) {
    assert.equal(s.statusType, "completed", `step ${s.action} not completed`);
  }
});

test("normalizeWorkflowSteps strips legacy E-Permit without capping custom workflows", () => {
  const steps = Array.from({ length: 10 }, (_, i) =>
    step(`Step ${i}`, "waiting"),
  );
  steps.push(step("ຍື່ນຂໍ E-Permit", "waiting"));
  const result = normalizeWorkflowSteps(steps as any);
  assert.equal(result.length, 10);
  assert.equal(
    result.find((s) => s.action.includes("E-Permit")),
    undefined,
  );
});

test("normalizeWorkflowSteps returns [] for undefined or empty input", () => {
  assert.deepEqual(normalizeWorkflowSteps(undefined as any), []);
  assert.deepEqual(normalizeWorkflowSteps([] as any), []);
});

test("default resource-calculation workflow is the 7-step flow (3 OTP + QR + 2 auto)", () => {
  const steps = getDefaultResourceCalculationSteps();
  assert.equal(steps.length, 7);
  assert.equal(steps[0].stepType, "creator");
  assert.equal(steps[0].statusType, "completed");
  // Three OTP calc-letter signatures in ascending authority.
  assert.equal(steps[1].role, "ວິຊາການຄິດໄລ່");
  assert.equal(steps[1].stepType, "approve");
  assert.equal(steps[1].requiresSignedDocument, true);
  assert.equal(steps[2].role, "ຫົວໜ້າພະແນກ");
  assert.equal(steps[2].requiresSignedDocument, true);
  assert.equal(steps[3].role, "ຫົວໜ້າກົມ");
  assert.equal(steps[3].requiresSignedDocument, true);
  // Every CAL step keeps "ໜັງສືຄິດໄລ່" so isCalculationLetterAction resolves all three.
  for (const i of [1, 2, 3]) assert.ok(steps[i].action.includes("ໜັງສືຄິດໄລ່"));
  // QR payment (api) then two auto steps (OBL certificate + E-Permit letter).
  assert.equal(steps[4].stepType, "api");
  assert.ok(steps[4].action.includes("QR"));
  assert.equal(steps[5].stepType, "auto");
  assert.ok(steps[5].action.includes("ມອບພັນທະ"));
  assert.equal(steps[6].stepType, "auto");
  assert.ok(steps[6].action.includes("ເຄື່ອນຍ້າຍ"));
  // The movement step must NOT contain "E-Permit" or normalizeWorkflowSteps
  // would filter it out of the timeline.
  assert.ok(!steps[6].action.includes("E-Permit"));
  assert.ok(!(steps[6].role || "").includes("E-Permit"));
});

test("deriveCalcStatusFromNextStep buckets the 3 signer roles distinctly", () => {
  assert.equal(
    deriveCalcStatusFromNextStep({
      action: "ວິຊາການ ເຊັນ OTP ໜັງສືຄິດໄລ່",
      role: "ວິຊາການຄິດໄລ່",
      isLastStep: false,
    }).status,
    "pending_officer",
  );
  assert.equal(
    deriveCalcStatusFromNextStep({
      action: "ຫົວໜ້າພະແນກ ກວດສອບ ໜັງສືຄິດໄລ່",
      role: "ຫົວໜ້າພະແນກ",
      isLastStep: false,
    }).status,
    "pending_section_head",
  );
  assert.equal(
    deriveCalcStatusFromNextStep({
      action: "ອອກໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
      role: "ຫົວໜ້າກົມ",
      isLastStep: false,
    }).status,
    "pending_director",
  );
  assert.equal(
    deriveCalcStatusFromNextStep({
      action: "ອອກ QR Code ແຈ້ງມອບ ແລະ ຊຳລະ",
      role: "API (TaxRIS)",
      isLastStep: false,
    }).status,
    "pending_payment",
  );
});

test("normalizeWorkflowSteps keeps the auto movement step visible (not filtered as E-Permit)", () => {
  const steps = getDefaultResourceCalculationSteps();
  const result = normalizeWorkflowSteps(steps as any);
  assert.equal(result.length, 7);
  assert.ok(result.some((s) => (s.action || "").includes("ເຄື່ອນຍ້າຍ")));
});

test("advancePastAutoWorkflowSteps skips consecutive auto steps and finalizes when no manual step remains", () => {
  const steps = [
    { stepType: "approve", name: "manual 1" },
    { stepType: "auto", name: "auto 1" },
    { stepType: "auto", name: "auto 2" },
  ];
  const result = advancePastAutoWorkflowSteps(steps as any, 0);
  assert.deepEqual(result.autoStepIndexes, [1, 2]);
  assert.equal(result.finalized, true);
  assert.equal(result.nextStepIndex, 2);
  assert.equal(result.pendingStepIndex, null);
});

test("advancePastAutoWorkflowSteps stops at the first manual step after an auto chain", () => {
  const steps = [
    { stepType: "approve", name: "manual 1" },
    { stepType: "auto", name: "auto 1" },
    { stepType: "approve", name: "manual 2" },
    { stepType: "auto", name: "auto 2" },
  ];
  const result = advancePastAutoWorkflowSteps(steps as any, 0);
  assert.deepEqual(result.autoStepIndexes, [1]);
  assert.equal(result.finalized, false);
  assert.equal(result.nextStepIndex, 2);
  assert.equal(result.pendingStepIndex, 2);
});

test("deriveCalcStatusForStep routes a manual Lao movement step to pending_permit", () => {
  const result = deriveCalcStatusForStep(
    {
      action: "ອອກໜັງສືເຄື່ອນຍ້າຍແຮ່ທາດ",
      role: "ຫົວໜ້າກົມ",
      statusType: "waiting",
      stepType: "approve",
    } as any,
    6,
    6,
  );
  assert.equal(result.status, "pending_permit");
});
