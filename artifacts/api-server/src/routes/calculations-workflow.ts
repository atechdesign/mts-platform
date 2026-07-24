/**
 * Pure helpers extracted from calculations.ts so they can be unit-tested
 * without pulling in the DB pool / express / drizzle. The route file
 * re-exports / imports from here for backward compatibility.
 *
 * REGRESSION GUARDS — read before editing:
 *  1. Locate special steps (commitment / E-Permit) by KEYWORD via findIndex,
 *     never by array index. Bug 2 was caused by hardcoded `normalized[4]` /
 *     `normalized[5]` which silently broke when the workflow shape varied.
 *  2. NEVER overwrite a step that is already `completed`. Each branch below
 *     guards on `statusType !== "completed"` for exactly this reason.
 *  3. The LEGACY E-Permit request step (role "API (E-Permit)", action
 *     "ຍື່ນຂໍ E-Permit …") is filtered out of resource-calculation snapshots by
 *     the isPermit() guard below. The NEW auto movement-letter step
 *     ("ອອກໜັງສືເຄື່ອນຍ້າຍແຮ່ທາດ", role "ລະບົບ (ອັດຕະໂນມັດ)") is INTENTIONALLY
 *     kept in the timeline: it represents the E-Permit being auto-issued after
 *     payment. It deliberately avoids the "E-Permit" substring so isPermit()
 *     leaves it visible — do NOT put "E-Permit" in its action/role.
 */

export {
  advancePastAutoWorkflowSteps,
  isAutoWorkflowStep,
} from "../lib/workflow-step-mode";

export type WorkflowStepStatus =
  | "completed"
  | "pending"
  | "active"
  | "waiting";

export interface SignedDocument {
  url: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  uploadedByUserId?: string;
  uploadedByName?: string;
}

export interface ApproverUserSnapshot {
  id?: string;
  name?: string;
  email?: string;
  positionName?: string;
  deptName?: string;
  divName?: string;
  ministryName?: string;
}

/**
 * Immutable e-signature snapshot captured when an approver signs a step via
 * the OTP-verified approve flow. Replaces the old "upload a scanned wet
 * signature" (`signedDocument`) proof. `signatureImage`/`stampImage` are base64
 * data URLs copied from the approver's enrolled signature AT SIGNING TIME, so
 * a later change to their enrolled signature never mutates a signed document.
 */
export interface ESignatureSnapshot {
  approverUserId: string;
  approverName: string;
  approverRole: string;
  signatureImage: string;
  stampImage?: string;
  signedAt: string;
  otpChannel: "sms" | "email";
  otpContactMasked: string;
  // Task 5.3 — the frozen calc input hash this signature attests to (present
  // once the calc has gone through State-Assets data-entry freeze). Records
  // exactly what was signed; a later amendment re-freezes to a different hash.
  inputHash?: string;
}

export interface WorkflowStep {
  action: string;
  name: string;
  role: string;
  status: string;
  statusType: WorkflowStepStatus;
  avatar: string;
  comment?: string;
  completedAt?: string;
  approverEmail?: string;
  approverUserId?: string;
  approverEmails?: string[];
  approverUserIds?: string[];
  approverUsers?: ApproverUserSnapshot[];
  approvedByUserId?: string;
  approvedByEmail?: string;
  approvedByName?: string;
  stepType?:
    | "acknowledge"
    | "approve"
    | "api"
    | "submit_approve"
    | "creator"
    // System-driven step that completes automatically (no human approve /
    // OTP). Used for the post-payment OBL certificate + E-Permit movement
    // letter, which the settle cascade finalizes with the director's
    // e-signature once TaxRIS is paid.
    | "auto";
  requiresSignedDocument?: boolean;
  signedDocument?: SignedDocument;
  // Legacy TaxRIS notice upload flag/attachment. Historical snapshots may
  // still carry these fields, but active approval no longer blocks on them.
  requiresCommitmentNotice?: boolean;
  commitmentNotice?: SignedDocument;
  // E-signature proof — set only by the OTP-verified approve endpoint.
  eSignature?: ESignatureSnapshot;
}

/** Mirrors the helper of the same name on the client. */
function isStepDefaultRequiresSignedDocument(action: string): boolean {
  const a = action || "";
  return a.includes("ອອກໜັງສືແຈ້ງຈຳໜ່າຍ") || a.includes("ອອກໃບຢັ້ງຢືນ");
}

export function stepRequiresSignedDocument(step: WorkflowStep): boolean {
  if (step?.requiresSignedDocument === true) return true;
  if (step?.requiresSignedDocument === false) return false;
  return isStepDefaultRequiresSignedDocument(step?.action ?? "");
}

export function stepHasSignedDocument(step: WorkflowStep): boolean {
  return Boolean(step?.signedDocument?.url);
}

/** True once an OTP-verified e-signature has been applied to the step. */
export function stepHasESignature(step: WorkflowStep): boolean {
  return Boolean(step?.eSignature?.signatureImage);
}

/**
 * The signature requirement is satisfied by EITHER a legacy uploaded scan
 * (`signedDocument`) OR a new OTP-verified e-signature (`eSignature`). Used by
 * the approval gates so the e-signature flow replaces the upload without
 * breaking historical records that still carry a scanned document.
 */
export function stepHasSignatureProof(step: WorkflowStep): boolean {
  return stepHasSignedDocument(step) || stepHasESignature(step);
}

/** TaxRIS notice uploads are retired; paid/ref status is the approval proof. */
export function stepRequiresCommitmentNotice(step: WorkflowStep): boolean {
  void step;
  return false;
}

export function stepHasCommitmentNotice(step: WorkflowStep): boolean {
  return Boolean(step?.commitmentNotice?.url);
}

export type CalculationStatus =
  // AI-267 — entry state created by the quality-control trigger (ລໍຖ້າຄິດໄລ່),
  // before the ຜູ້ຄິດໄລ່ (State-Assets) confirms the calculation. Collapses to the
  // company-facing "awaiting_calculation" bucket (see resource-movement-workflow.ts).
  | "awaiting_calculation"
  | "pending"
  | "pending_officer"
  | "pending_section_head"
  | "pending_director"
  | "pending_payment"
  | "pending_commitment_approval"
  | "pending_permit"
  | "approved"
  | "rejected"
  | "draft"
  | "cancelled";

export function getDefaultCommitmentStep(): WorkflowStep {
  return {
    action: "ອອກໃບຢັ້ງຢືນການມອບພັນທະ",
    name: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
    role: "ຫົວໜ້າກົມ",
    status: "ລໍຖ້າ",
    statusType: "waiting",
    avatar: "/figmaAssets/image-37.png",
  };
}

export function getDefaultPermitStep(): WorkflowStep {
  return {
    action: "ຍື່ນຂໍ E-Permit / ການເຄື່ອນຍ້າຍແຮ່ທາດ",
    name: "E-Permit System",
    role: "API (E-Permit)",
    status: "ລໍຖ້າ",
    statusType: "waiting",
    avatar: "/figmaAssets/image-37.png",
  };
}

export function getDefaultResourceCalculationSteps(): WorkflowStep[] {
  return [
    {
      action: "ສ້າງໜັງສືຄິດໄລ່ ແລະ ສົ່ງເຂົ້າລະບົບ",
      name: "ຕາງໜ້າບໍລິສັດ",
      role: "ຜູ້ຍື່ນຄຳຮ້ອງ",
      status: "ສ້າງລາຍການແລ້ວ",
      statusType: "completed",
      avatar: "/figmaAssets/image-37.png",
      stepType: "creator",
    },
    // The calculation letter (ໜັງສືຄິດໄລ່) carries THREE signature+stamp
    // columns and must be OTP-signed by three officials in ascending
    // authority BEFORE payment. Each action keeps the substring "ໜັງສືຄິດໄລ່"
    // so isCalculationLetterAction() resolves all three to the same letter
    // (download + OTP-sign), and each role canonicalizes to a distinct
    // signature column (officer→creator, section_head→section,
    // director_general→director).
    {
      action: "ວິຊາການ ເຊັນ OTP ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
      name: "ວິຊາການຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
      role: "ວິຊາການຄິດໄລ່",
      status: "ກຳລັງດຳເນີນການ",
      statusType: "pending",
      avatar: "/figmaAssets/image-37.png",
      stepType: "approve",
      requiresSignedDocument: true,
    },
    {
      action: "ຫົວໜ້າພະແນກ ກວດສອບ ໜັງສືຄິດໄລ່ ແລະ ເຊັນ OTP",
      name: "ຫົວໜ້າພະແນກຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
      role: "ຫົວໜ້າພະແນກ",
      status: "ລໍຖ້າ",
      statusType: "waiting",
      avatar: "/figmaAssets/image-37.png",
      stepType: "approve",
      requiresSignedDocument: true,
    },
    {
      action: "ອອກໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
      name: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
      role: "ຫົວໜ້າກົມ",
      status: "ລໍຖ້າ",
      statusType: "waiting",
      avatar: "/figmaAssets/image-37.png",
      stepType: "approve",
      requiresSignedDocument: true,
    },
    {
      action: "ອອກ QR Code ແຈ້ງມອບ ແລະ ຊຳລະ",
      name: "TaxRIS API",
      role: "API (TaxRIS)",
      status: "ລໍຖ້າ",
      statusType: "waiting",
      avatar: "/figmaAssets/image-37.png",
      stepType: "api",
    },
    // After payment, these two auto-complete via settleCalculationAfterPayment
    // — no human OTP. They are stamped with the director's e-signature from
    // the calc-letter approval above. NOTE: keep the substring "E-Permit" OUT
    // of the movement step's action/role so normalizeWorkflowSteps() does not
    // filter it (see the isPermit guard).
    {
      action: "ໃບຢັ້ງຢືນການມອບພັນທະ",
      name: "ລະບົບ MTS",
      role: "ລະບົບ (ອັດຕະໂນມັດ)",
      status: "ລໍຖ້າ",
      statusType: "waiting",
      avatar: "/figmaAssets/image-37.png",
      stepType: "auto",
    },
    {
      action: "ອອກໜັງສືເຄື່ອນຍ້າຍແຮ່ທາດ",
      name: "ລະບົບ MTS",
      role: "ລະບົບ (ອັດຕະໂນມັດ)",
      status: "ລໍຖ້າ",
      statusType: "waiting",
      avatar: "/figmaAssets/image-37.png",
      stepType: "auto",
    },
  ];
}

export function normalizeWorkflowSteps(
  steps: WorkflowStep[] | undefined,
  status?: CalculationStatus,
): WorkflowStep[] {
  if (!steps || steps.length === 0) return [];
  const isPermit = (step: WorkflowStep) =>
    (step.action || "").includes("E-Permit") ||
    (step.role || "").includes("E-Permit");
  const next = steps.filter((step) => !isPermit(step));
  const isLegacyShort = next.length < 4;
  if (
    isLegacyShort &&
    !next.some((step) => (step.action || "").includes("ມອບພັນທະ"))
  ) {
    next.push(getDefaultCommitmentStep());
  }
  const normalized = next;

  // Find special steps by keyword, not hardcoded index
  const commitmentIdx = normalized.findIndex((s) =>
    (s.action || "").includes("ມອບພັນທະ"),
  );
  const permitIdx = normalized.findIndex(isPermit);

  if (status === "approved") {
    // Mark all remaining non-completed steps as completed
    for (let i = 0; i < normalized.length; i++) {
      if (normalized[i].statusType !== "completed") {
        normalized[i] = {
          ...normalized[i],
          statusType: "completed",
          status: "ອະນຸມັດແລ້ວ",
        };
      }
    }
  } else if (status === "pending_commitment_approval") {
    // Only set commitment step to pending IF it's not already completed
    if (
      commitmentIdx >= 0 &&
      normalized[commitmentIdx].statusType !== "completed"
    ) {
      normalized[commitmentIdx] = {
        ...normalized[commitmentIdx],
        statusType: "pending",
        status: "ກຳລັງດຳເນີນການ",
      };
    }
    // Only set permit step to waiting IF it's not already completed
    if (
      permitIdx >= 0 &&
      normalized[permitIdx].statusType !== "completed"
    ) {
      normalized[permitIdx] = {
        ...normalized[permitIdx],
        statusType: "waiting",
        status: "ລໍຖ້າ",
      };
    }
  } else if (status === "pending_permit") {
    if (
      permitIdx >= 0 &&
      normalized[permitIdx].statusType !== "completed"
    ) {
      normalized[permitIdx] = {
        ...normalized[permitIdx],
        statusType: "pending",
        status: "ກຳລັງດຳເນີນການ",
      };
    }
  }

  return normalized;
}

/** Mirrors the client helper — matches the OBL (commitment-approval) step. */
export function isCommitmentApprovalAction(action: string): boolean {
  const a = action || "";
  return a.includes("ມອບພັນທະ") || a.includes("ໃບຢັ້ງຢືນການມອບ");
}

export function isMovementPermitAction(action: string, role = ""): boolean {
  const a = action || "";
  const r = role || "";
  return (
    a.includes("E-Permit") ||
    r.includes("E-Permit") ||
    a.includes("ເຄື່ອນຍ້າຍ") ||
    r.includes("ເຄື່ອນຍ້າຍ")
  );
}

/**
 * Server port of the client's deriveCalcStatusFromNextStep
 * (mts-admin-v3/src/lib/calculation-workflow.ts). After an approve-step is
 * completed, the calc-level status bucket is derived from the NEXT step's
 * action/role keywords (never a hardcoded index) so custom workflows land in
 * the right state-machine bucket. Kept byte-for-byte compatible so the OTP
 * approve path advances a calc exactly like the legacy client path did.
 */
export function deriveCalcStatusFromNextStep(args: {
  action: string;
  role: string;
  isLastStep: boolean;
}): { status: CalculationStatus; statusLabel: string } {
  const action = args.action || "";
  const role = args.role || "";
  if (isMovementPermitAction(action, role)) {
    return {
      status: "pending_permit",
      statusLabel: "ລໍຖ້າອະນຸມັດການເຄື່ອນຍ້າຍແຮ່ທາດ",
    };
  }
  if (isCommitmentApprovalAction(action)) {
    return {
      status: "pending_commitment_approval",
      statusLabel: "ລໍຖ້າອະນຸມັດອອກໃບມອບພັນທະ",
    };
  }
  if (
    action.includes("ຊຳລະ") ||
    action.includes("TaxRIS") ||
    role.includes("TaxRIS") ||
    role.includes("API")
  ) {
    return { status: "pending_payment", statusLabel: "ລໍຖ້າຈ່າຍ TaxRIS" };
  }
  if (role.includes("ຫົວໜ້າພະແນກ")) {
    return {
      status: "pending_section_head",
      statusLabel: role ? `ລໍຖ້າ ${role}` : "ລໍຖ້າ ຫົວໜ້າພະແນກ",
    };
  }
  if (role.includes("ວິຊາການ") || role.includes("ເຈົ້າໜ້າທີ")) {
    return {
      status: "pending_officer",
      statusLabel: role ? `ລໍຖ້າ ${role}` : "ລໍຖ້າ ວິຊາການ",
    };
  }
  if (role.includes("ຫົວໜ້າກົມ") || role.includes("ຜູ້ອຳນວຍການກົມ")) {
    return {
      status: "pending_director",
      statusLabel: role ? `ລໍຖ້າ ${role}` : "ລໍຖ້າ ຫົວໜ້າກົມ",
    };
  }
  return {
    status: "pending",
    statusLabel: role ? `ລໍຖ້າ ${role}` : "ລໍຖ້າອະນຸມັດ",
  };
}

export function deriveCalcStatusForStep(
  step: Pick<WorkflowStep, "action" | "role"> | null | undefined,
  stepIndex: number,
  lastStepIndex: number,
): { status: CalculationStatus; statusLabel: string } {
  return deriveCalcStatusFromNextStep({
    action: step?.action || "",
    role: step?.role || "",
    isLastStep: stepIndex >= lastStepIndex,
  });
}
