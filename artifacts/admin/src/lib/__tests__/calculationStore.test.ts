/**
 * Pure-logic tests for the client calculation store helpers.
 *
 * Run from the workspace root:
 *   cd apps/web && node --import tsx --test src/lib/__tests__/calculationStore.test.ts
 *
 * No DB or network access is required. These tests pin down the contracts that
 * caused the original "approve goes nowhere" bug chain (Bugs 1-4) so that any
 * future refactor of normalizeWorkflowSteps / advanceWorkflowStep cannot
 * silently regress them.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

import {
  normalizeWorkflowSteps,
  deriveCalcStatusFromNextStep,
  isStepDefaultRequiresSignedDocument,
  stepHasSignedDocument,
  stepRequiresSignedDocument,
  syncWorkflowStepsWithDefinition,
  workflowDefinitionToCalculationSteps,
  type WorkflowStep,
  type CalculationStatus,
} from "../calculation-workflow.ts";

// Tests that referred to SavedCalculation["status"] now use CalculationStatus
// directly — the new pure-helper module decouples the bucketed status enum
// from the larger SavedCalculation shape.
type SavedCalculation = { status: CalculationStatus };

const step = (
  action: string,
  statusType: WorkflowStep["statusType"],
  extra: Partial<WorkflowStep> = {},
): WorkflowStep => ({
  action,
  name: "Tester",
  role: "Reviewer",
  status: "",
  statusType,
  avatar: "T",
  ...extra,
});

const calcSteps = (overrides: Partial<WorkflowStep>[] = []): WorkflowStep[] => {
  const base: WorkflowStep[] = [
    step("ກວດສອບເອກະສານ", "completed"),
    step("ຊຳລະ TaxRIS", "completed"),
    step("ອະນຸມັດໂດຍ ຫົວໜ້າກົມ", "completed"),
    step("ອອກໃບຢັ້ງຢືນການມອບພັນທະ", "pending"),
    step("ຍື່ນຂໍ E-Permit", "waiting"),
  ];
  return base.map((s, i) => ({ ...s, ...(overrides[i] || {}) }));
};

// -----------------------------------------------------------------------------
// normalizeWorkflowSteps — client side
// -----------------------------------------------------------------------------

test("normalizeWorkflowSteps strips legacy E-Permit step", () => {
  const result = normalizeWorkflowSteps(calcSteps()) ?? [];
  assert.equal(
    result.find((s) => s.action.includes("E-Permit")),
    undefined,
    "E-Permit step must be filtered out — it lives in its own module now",
  );
  assert.equal(result.length, 4, "expected 4 steps after E-Permit removal");
});

test(
  "normalizeWorkflowSteps does NOT roll back a completed commitment step " +
    "even when status is pending_commitment_approval (Bug 2 regression)",
  () => {
    const steps = calcSteps([
      {},
      {},
      {},
      { statusType: "completed", status: "ອະນຸມັດແລ້ວ" }, // commitment
    ]);
    const result = normalizeWorkflowSteps(
      steps,
      "pending_commitment_approval" as SavedCalculation["status"],
    ) ?? [];
    const commit = result.find((s) => s.action.includes("ມອບພັນທະ"))!;
    assert.equal(
      commit.statusType,
      "completed",
      "completed commitment must remain completed across normalize passes",
    );
  },
);

test("normalizeWorkflowSteps marks all steps completed when status='approved'", () => {
  const result = normalizeWorkflowSteps(
    calcSteps(),
    "approved" as SavedCalculation["status"],
  ) ?? [];
  const commit = result.find((s) => s.action.includes("ມອບພັນທະ"))!;
  assert.equal(commit.statusType, "completed");
});

test("normalizeWorkflowSteps locates commitment by KEYWORD, not index (custom workflow)", () => {
  // A user-customized workflow places the commitment step at index 1.
  const custom: WorkflowStep[] = [
    step("ກວດທົ່ວໄປ", "completed"),
    step("ອອກໃບຢັ້ງຢືນການມອບພັນທະ", "pending"),
    step("ຫົວໜ້າກົມ ອະນຸມັດ", "waiting"),
  ];
  const result = normalizeWorkflowSteps(
    custom,
    "pending_commitment_approval" as SavedCalculation["status"],
  ) ?? [];
  assert.equal(
    result[1].statusType,
    "pending",
    "the commitment step at index 1 must be marked pending — keyword lookup not index",
  );
  assert.equal(
    result[0].statusType,
    "completed",
    "earlier completed steps must remain untouched",
  );
});

test("workflowDefinitionToCalculationSteps creates the submitted resource workflow snapshot", () => {
  const result = workflowDefinitionToCalculationSteps(undefined, {
    completedCount: 1,
    pendingIndex: 1,
    completedAt: "28/04/2026, 14:47",
  });

  assert.equal(result.length, 4);
  assert.match(result[0].action, /ສ້າງໜັງສື/);
  assert.equal(result[0].statusType, "completed");
  assert.match(result[1].action, /ໜັງສືຄິດໄລ່/);
  assert.equal(result[1].statusType, "pending");
  assert.equal(result.find((s) => s.action.includes("E-Permit")), undefined);
});

test("syncWorkflowStepsWithDefinition preserves progress while adopting the base definition", () => {
  const existing: WorkflowStep[] = [
    step("ເລີ່ມຕົ້ນ", "completed"),
    step("ກວດສອບ", "completed"),
    step("ອະນຸມັດ", "completed"),
    step("ແຈ້ງຊຳລະ", "completed"),
    step("ອອກໃບຢັ້ງຢືນ", "completed"),
    step("ອອກໃບຢັ້ງຢືນການມອບພັນທະ", "pending"),
    step("ຍື່ນຂໍ E-Permit", "waiting"),
  ];

  const result = syncWorkflowStepsWithDefinition(
    existing,
    undefined,
    "pending_commitment_approval",
  );

  assert.equal(result.length, 4);
  assert.match(result[0].action, /ສ້າງໜັງສື/);
  assert.equal(result[0].statusType, "completed");
  assert.match(result[3].action, /ໃບຢັ້ງຢືນການມອບ/);
  assert.equal(result[3].statusType, "pending");
  assert.equal(result.find((s) => s.action.includes("E-Permit")), undefined);
});

// -----------------------------------------------------------------------------
// deriveCalcStatusFromNextStep
// -----------------------------------------------------------------------------

test("deriveCalcStatusFromNextStep recognises commitment step", () => {
  const r = deriveCalcStatusFromNextStep({
    action: "ດາວໂຫຼດ ໃບຢັ້ງຢືນການມອບເງິນຄ່າຊັບພະຍາກອນແຮ່ທາດ ແລະ ອັບໂຫຼດເອກະສານ",
    role: "ກວດສອບ",
    isLastStep: false,
  });
  assert.equal(r.status, "pending_commitment_approval");
});

test("deriveCalcStatusFromNextStep recognises E-Permit step", () => {
  const r = deriveCalcStatusFromNextStep({
    action: "ຍື່ນຂໍ E-Permit",
    role: "ຫົວໜ້າ E-Permit",
    isLastStep: true,
  });
  assert.equal(r.status, "pending_permit");
});

test("deriveCalcStatusFromNextStep recognises TaxRIS payment step", () => {
  const r = deriveCalcStatusFromNextStep({
    action: "ຊຳລະ TaxRIS",
    role: "API",
    isLastStep: false,
  });
  assert.equal(r.status, "pending_payment");
});

test("deriveCalcStatusFromNextStep recognises director step", () => {
  const r = deriveCalcStatusFromNextStep({
    action: "ອະນຸມັດ",
    role: "ຫົວໜ້າກົມ",
    isLastStep: false,
  });
  assert.equal(r.status, "pending_director");
});

test("deriveCalcStatusFromNextStep falls back to generic pending", () => {
  const r = deriveCalcStatusFromNextStep({
    action: "ກວດສອບເອກະສານ",
    role: "Reviewer",
    isLastStep: false,
  });
  assert.equal(r.status, "pending");
  assert.match(r.statusLabel, /ລໍຖ້າ Reviewer/);
});

// -----------------------------------------------------------------------------
// Wet-signed document gate helpers
// -----------------------------------------------------------------------------

test("isStepDefaultRequiresSignedDocument matches CAL and OBL action keywords", () => {
  assert.equal(isStepDefaultRequiresSignedDocument("ອອກໜັງສືແຈ້ງຈຳໜ່າຍ"), true);
  assert.equal(
    isStepDefaultRequiresSignedDocument("ອອກໃບຢັ້ງຢືນການມອບພັນທະ"),
    true,
  );
  assert.equal(isStepDefaultRequiresSignedDocument("ກວດສອບເອກະສານ"), false);
  assert.equal(isStepDefaultRequiresSignedDocument(""), false);
});

test(
  "stepRequiresSignedDocument falls back to keyword default for legacy steps " +
    "that pre-date the feature (no requiresSignedDocument field saved)",
  () => {
    const legacyCal = step("ອອກໜັງສືແຈ້ງຈຳໜ່າຍ", "pending"); // no flag
    const legacyObl = step("ອອກໃບຢັ້ງຢືນການມອບພັນທະ", "pending"); // no flag
    const legacyOther = step("ອະນຸມັດ", "pending"); // generic
    const adminOptedOut = step("ອອກໜັງສືແຈ້ງຈຳໜ່າຍ", "pending", {
      requiresSignedDocument: false, // explicit override
    });

    assert.equal(stepRequiresSignedDocument(legacyCal), true);
    assert.equal(stepRequiresSignedDocument(legacyObl), true);
    assert.equal(stepRequiresSignedDocument(legacyOther), false);
    assert.equal(
      stepRequiresSignedDocument(adminOptedOut),
      false,
      "explicit false from admin must beat the keyword fallback",
    );
  },
);

test(
  "stepRequiresSignedDocument / stepHasSignedDocument together describe the gate",
  () => {
    const ungated = step("ກວດສອບ", "pending");
    const gatedEmpty = step("ອອກໜັງສືແຈ້ງຈຳໜ່າຍ", "pending", {
      requiresSignedDocument: true,
    });
    const gatedFilled = step("ອອກໃບຢັ້ງຢືນການມອບພັນທະ", "pending", {
      requiresSignedDocument: true,
      signedDocument: {
        url: "/uploads/scan.pdf",
        fileName: "scan.pdf",
        mimeType: "application/pdf",
        sizeBytes: 1024,
        uploadedAt: "30/04/2026, 14:25",
      },
    });

    assert.equal(stepRequiresSignedDocument(ungated), false);
    assert.equal(stepHasSignedDocument(ungated), false);

    assert.equal(stepRequiresSignedDocument(gatedEmpty), true);
    assert.equal(stepHasSignedDocument(gatedEmpty), false);

    assert.equal(stepRequiresSignedDocument(gatedFilled), true);
    assert.equal(stepHasSignedDocument(gatedFilled), true);
  },
);

test(
  "workflowDefinitionToCalculationSteps seeds requiresSignedDocument on CAL/OBL",
  () => {
    const result = workflowDefinitionToCalculationSteps(undefined, {
      pendingIndex: 0,
    });
    const cal = result.find(
      (s) => s.stepType === "approve" && s.action.includes("ໜັງສືຄິດໄລ່"),
    )!;
    const obl = result.find((s) => s.action.includes("ໃບຢັ້ງຢືນການມອບ"))!;
    const submit = result.find((s) => s.action.includes("ສ້າງໜັງສື"))!;
    assert.equal(cal.requiresSignedDocument, true);
    assert.equal(obl.requiresSignedDocument, true);
    assert.equal(submit.requiresSignedDocument, false);
  },
);

test(
  "workflowDefinitionToCalculationSteps respects an explicit override",
  () => {
    const result = workflowDefinitionToCalculationSteps(
      [
        {
          name: "ອອກໜັງສືແຈ້ງຈຳໜ່າຍ",
          requiresSignedDocument: false,
        },
        { name: "ກວດສອບ", requiresSignedDocument: true },
      ],
      { pendingIndex: 0 },
    );
    assert.equal(result[0].requiresSignedDocument, false);
    assert.equal(result[1].requiresSignedDocument, true);
  },
);

test(
  "syncWorkflowStepsWithDefinition preserves a previously attached signedDocument",
  () => {
    const previous: WorkflowStep[] = [
      step("ສ້າງລາຍການ", "completed"),
      step("ກວດສອບ", "completed"),
      step("ຫົວໜ້າພະແນກ ອະນຸມັດ", "completed"),
      step("ອອກໜັງສືແຈ້ງຈຳໜ່າຍ", "pending", {
        requiresSignedDocument: true,
        signedDocument: {
          url: "/uploads/wet-cal.pdf",
          fileName: "wet-cal.pdf",
          mimeType: "application/pdf",
          sizeBytes: 2048,
          uploadedAt: "29/04/2026, 09:10",
        },
      }),
      step("ອອກໃບຢັ້ງຢືນການມອບພັນທະ", "waiting", {
        requiresSignedDocument: true,
      }),
    ];
    const result = syncWorkflowStepsWithDefinition(previous, undefined);
    const cal = result.find((s) => s.action.includes("ໜັງສືຄິດໄລ່"))!;
    assert.equal(cal.requiresSignedDocument, true);
    assert.equal(cal.signedDocument?.url, "/uploads/wet-cal.pdf");
  },
);
