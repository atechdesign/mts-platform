/**
 * Pure helpers extracted from calculationStore.ts so they can be unit-tested
 * without pulling in @tanstack/react-query / fetch / browser globals.
 *
 * REGRESSION GUARDS — read before editing:
 *  1. Always locate special steps (commitment / E-Permit) by KEYWORD, not by
 *     array index. Workflows are user-configurable at /approval-workflow;
 *     hardcoding `steps[4]` etc. will silently break custom workflows.
 *  2. NEVER overwrite a step that is already `completed`. Doing so caused
 *     Bug 2 (server) / Bug 3 (client) where an approved step rolled back to
 *     pending after a re-render or DB round-trip.
 *  3. The E-Permit step is intentionally filtered out of the calculation
 *     workflow (E-Permit lives in its own module). Re-adding it as a step
 *     here will reintroduce the original "approve goes nowhere" bug.
 */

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
 * Immutable e-signature snapshot captured when an approver signs a step via the
 * OTP-verified approve flow (mirrors the server's ESignatureSnapshot). Set only
 * by POST /api/approvals/approve — the client never writes it.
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
    // System-driven step that completes automatically after payment (OBL
    // certificate + E-Permit movement letter). No human approve / OTP.
    | "auto";
  /**
   * When true, the approver must apply an OTP-verified e-signature to the
   * generated document before this step can be marked completed. Legacy
   * rows may still satisfy this with an already-uploaded signed scan.
   */
  requiresSignedDocument?: boolean;
  /** Legacy wet-signed document attached before OTP e-signature shipped. */
  signedDocument?: SignedDocument;
  /**
   * Legacy flag from the old TaxRIS notice upload flow. Kept in the type so
   * historical workflow snapshots still deserialize, but active approval no
   * longer blocks on this flag.
   */
  requiresCommitmentNotice?: boolean;
  /** Legacy TaxRIS notice attachment, if an older record already has one. */
  commitmentNotice?: SignedDocument;
  /**
   * OTP-verified e-signature applied at approval time. Replaces the wet-signed
   * `signedDocument` upload; only ever set by the server approve endpoint.
   */
  eSignature?: ESignatureSnapshot;
}

/**
 * Match steps that produce an official document the approver must wet-sign
 * before completing — currently CAL (ໜັງສືຄິດໄລ່ / ໜັງສືແຈ້ງຈຳໜ່າຍ) and OBL
 * (ໃບຢັ້ງຢືນ). Used to seed sensible defaults; the admin can override
 * per-step.
 */
export function isStepDefaultRequiresSignedDocument(action: string): boolean {
  const a = action || "";
  return (
    a.includes("ໜັງສືຄິດໄລ່") ||
    a.includes("ອອກໜັງສືແຈ້ງຈຳໜ່າຍ") ||
    a.includes("ອອກໃບຢັ້ງຢືນ")
  );
}

/**
 * The "issue commitment certificate" step (formerly OBL ມອບພັນທະ, now
 * "ອອກໃບຢັ້ງຢືນການມອບເງິນຄ່າຊັບພະຍາກອນແຮ່ທາດ"). UI uses this to switch
 * preview tabs, gate the cert generator, and label the download bar.
 *
 * Matches both naming variants so legacy data still resolves correctly.
 * Declared above the commitment-notice predicate so the latter can call
 * it to enforce mutual exclusion (an OBL step is never also a commitment-
 * notice step).
 */
export function isCommitmentApprovalAction(action: string): boolean {
  const a = action || "";
  return a.includes("ມອບພັນທະ") || a.includes("ໃບຢັ້ງຢືນການມອບ");
}

function isCalculationLetterAction(action: string): boolean {
  const a = action || "";
  return (
    a.includes("ໜັງສືຄິດໄລ່") ||
    a.includes("ອອກໜັງສືແຈ້ງຈຳໜ່າຍ")
  );
}

function isTaxRisPaymentAction(action: string): boolean {
  const a = action || "";
  return (
    a.includes("TaxRIS") ||
    a.includes("ຈ່າຍ") ||
    a.includes("ຊຳລະ") ||
    a.includes("ໃບແຈ້ງມອບ")
  );
}

/**
 * The TaxRIS notice upload gate is retired. The TaxRIS step is now satisfied
 * by paid/ref status from the gateway or manual confirmation; old attached
 * files remain viewable as legacy evidence only.
 */
export function isStepDefaultRequiresCommitmentNotice(action: string): boolean {
  void action;
  return false;
}

/**
 * Whether a step is currently gated on an OTP/e-signature proof.
 *
 * Resolution order:
 *   - explicit `true`           → gated
 *   - explicit `false`          → not gated (admin override wins)
 *   - `undefined` (legacy data) → fall back to keyword default so calcs
 *                                 created before the feature shipped still
 *                                 gate their CAL / OBL steps without a DB
 *                                 migration.
 */
export function stepRequiresSignedDocument(step: WorkflowStep): boolean {
  if (step?.requiresSignedDocument === true) return true;
  if (step?.requiresSignedDocument === false) return false;
  return isStepDefaultRequiresSignedDocument(step?.action ?? "");
}

/** Whether the gate is satisfied (file present). */
export function stepHasSignedDocument(step: WorkflowStep): boolean {
  return Boolean(step?.signedDocument?.url);
}

/**
 * Whether a step is currently gated on a TaxRIS notice upload. Always false
 * for the OTP/e-signature flow; legacy truthy commitment-notice snapshots
 * are intentionally ignored.
 */
export function stepRequiresCommitmentNotice(step: WorkflowStep): boolean {
  void step;
  return false;
}

export function stepHasCommitmentNotice(step: WorkflowStep): boolean {
  return Boolean(step?.commitmentNotice?.url);
}

export const RESOURCE_CALCULATION_MODULE_ID = "resource_calculation";

export interface ApprovalWorkflowDefinitionStep {
  id?: string | number;
  name?: string;
  labelShort?: string;
  labelFull?: string;
  action?: string;
  actionLao?: string;
  fromDept?: string;
  toAction?: string;
  approver?: string;
  assigneeName?: string;
  role?: string;
  roleLao?: string;
  type?: string;
  stepType?: WorkflowStep["stepType"];
  deadlineHours?: number;
  staffId?: string;
  approverUserId?: string;
  requiresSignedDocument?: boolean;
  requiresCommitmentNotice?: boolean;
  approverUser?: ApproverUserSnapshot;
  approverUserIds?: string[];
  approverUsers?: ApproverUserSnapshot[];
}

/**
 * Read approver user IDs from a step. Falls back to the legacy single field
 * when the array is missing/empty so old data stays readable.
 */
export function getApproverUserIds(
  step: { approverUserIds?: string[]; approverUserId?: string } | undefined,
): string[] {
  if (!step) return [];
  if (step.approverUserIds && step.approverUserIds.length > 0) {
    return step.approverUserIds.filter((id): id is string => Boolean(id));
  }
  return step.approverUserId ? [step.approverUserId] : [];
}

export function getApproverEmails(
  step:
    | {
        approverEmails?: string[];
        approverEmail?: string;
        approverUsers?: ApproverUserSnapshot[];
        approverUser?: ApproverUserSnapshot;
      }
    | undefined,
): string[] {
  if (!step) return [];
  if (step.approverEmails && step.approverEmails.length > 0) {
    return step.approverEmails.filter((e): e is string => Boolean(e));
  }
  if (step.approverUsers && step.approverUsers.length > 0) {
    return step.approverUsers
      .map((u) => u?.email)
      .filter((e): e is string => Boolean(e));
  }
  if (step.approverEmail) return [step.approverEmail];
  if (step.approverUser?.email) return [step.approverUser.email];
  return [];
}

export function getApproverUsers(
  step:
    | {
        approverUsers?: ApproverUserSnapshot[];
        approverUser?: ApproverUserSnapshot;
      }
    | undefined,
): ApproverUserSnapshot[] {
  if (!step) return [];
  if (step.approverUsers && step.approverUsers.length > 0) {
    return step.approverUsers.filter((u): u is ApproverUserSnapshot => Boolean(u));
  }
  return step.approverUser ? [step.approverUser] : [];
}

/**
 * Format the names of all approvers for a step. Used in display strings.
 */
export function formatApproverNames(
  step:
    | {
        approverUsers?: ApproverUserSnapshot[];
        approverUser?: ApproverUserSnapshot;
        approver?: string;
        name?: string;
      }
    | undefined,
  separator = " / ",
): string {
  if (!step) return "";
  const users = getApproverUsers(step);
  if (users.length > 0) {
    const names = users
      .map((u) => u?.name)
      .filter((n): n is string => Boolean(n));
    if (names.length > 0) return names.join(separator);
  }
  return String(step.approver || step.name || "");
}

// MUST stay byte-compatible (action / role / stepType / requiresSignedDocument)
// with the server's getDefaultResourceCalculationSteps() in
// mts-api-v3/src/routes/calculations-workflow.ts. syncWorkflowStepsWithDefinition
// runs on every detail-page load and rebuilds each calc's steps FROM this base —
// if the shapes drift, a 7-step calc gets collapsed back and re-persisted. The
// explicit `action` field (not just `name`/`toAction`) is what pickDefinitionAction
// returns first, so it must equal the server `action` for exact-match carry-over.
export const RESOURCE_CALCULATION_BASE_STEPS: ApprovalWorkflowDefinitionStep[] = [
  // Step 0 — Creator submits the calculation.
  {
    id: "rc_base_s1",
    name: "ສ້າງໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
    fromDept: "ບໍລິສັດ (ຜູ້ຮ້ອງຂໍ)",
    action: "ສ້າງໜັງສືຄິດໄລ່ ແລະ ສົ່ງເຂົ້າລະບົບ",
    toAction: "ສ້າງໜັງສືຄິດໄລ່ ແລະ ສົ່ງເຂົ້າລະບົບ",
    approver: "ຕາງໜ້າບໍລິສັດ",
    role: "ຜູ້ຍື່ນຄຳຮ້ອງ",
    type: "review",
    stepType: "creator",
    requiresSignedDocument: false,
    deadlineHours: 24,
  },
  // Steps 1-3 — the calculation letter (ໜັງສືຄິດໄລ່) is OTP-signed by three
  // officials in ascending authority, each filling a distinct signature column
  // (officer→creator, section_head→section, director→director). Every action
  // keeps the substring "ໜັງສືຄິດໄລ່" so isCalculationLetterAction() resolves
  // all three to the same downloadable letter.
  {
    id: "rc_base_s2",
    name: "ວິຊາການ ເຊັນ OTP ໜັງສືຄິດໄລ່",
    fromDept: "ພະແນກຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    action: "ວິຊາການ ເຊັນ OTP ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
    toAction: "ວິຊາການ ເຊັນ OTP ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
    approver: "ວິຊາການຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    role: "ວິຊາການຄິດໄລ່",
    type: "approve",
    stepType: "approve",
    requiresSignedDocument: true,
    deadlineHours: 16,
  },
  {
    id: "rc_base_s3",
    name: "ຫົວໜ້າພະແນກ ກວດສອບ ແລະ ເຊັນ OTP",
    fromDept: "ພະແນກຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    action: "ຫົວໜ້າພະແນກ ກວດສອບ ໜັງສືຄິດໄລ່ ແລະ ເຊັນ OTP",
    toAction: "ຫົວໜ້າພະແນກ ກວດສອບ ໜັງສືຄິດໄລ່ ແລະ ເຊັນ OTP",
    approver: "ຫົວໜ້າພະແນກຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    role: "ຫົວໜ້າພະແນກ",
    type: "approve",
    stepType: "approve",
    requiresSignedDocument: true,
    deadlineHours: 16,
  },
  {
    id: "rc_base_s4",
    name: "ອອກໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
    fromDept: "ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
    action: "ອອກໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
    toAction: "ອອກໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
    approver: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
    role: "ຫົວໜ້າກົມ",
    type: "approve",
    stepType: "approve",
    requiresSignedDocument: true,
    deadlineHours: 16,
  },
  // Step 4 — TaxRIS QR payment (ອອກ QR Code ແຈ້ງມອບ ແລະ ຊຳລະ). Satisfied by the
  // paid/ref state from the gateway; auto-advances once paid.
  {
    id: "rc_base_s5",
    name: "ອອກ QR Code ແຈ້ງມອບ ແລະ ຊຳລະ",
    fromDept: "ກົມສ່ວຍສາອາກອນ (TaxRIS)",
    action: "ອອກ QR Code ແຈ້ງມອບ ແລະ ຊຳລະ",
    toAction: "ອອກ QR Code ແຈ້ງມອບ ແລະ ຊຳລະ",
    approver: "TaxRIS API",
    role: "API (TaxRIS)",
    type: "auto",
    stepType: "api",
    requiresSignedDocument: false,
    deadlineHours: 24,
  },
  // Steps 5-6 — after payment these auto-complete via settleCalculationAfterPayment
  // and are stamped with the director's e-signature from the calc-letter approval.
  // NOTE: keep the substring "E-Permit" OUT of the movement step so
  // normalizeWorkflowSteps() does not filter it.
  {
    id: "rc_base_s6",
    name: "ໃບຢັ້ງຢືນການມອບພັນທະ (ອັດຕະໂນມັດ)",
    fromDept: "ລະບົບ MTS",
    action: "ໃບຢັ້ງຢືນການມອບພັນທະ",
    toAction: "ໃບຢັ້ງຢືນການມອບພັນທະ",
    approver: "ລະບົບ MTS",
    role: "ລະບົບ (ອັດຕະໂນມັດ)",
    type: "auto",
    stepType: "auto",
    requiresSignedDocument: false,
    deadlineHours: 1,
  },
  {
    id: "rc_base_s7",
    name: "ອອກໜັງສືເຄື່ອນຍ້າຍແຮ່ທາດ (ອັດຕະໂນມັດ)",
    fromDept: "ລະບົບ MTS",
    action: "ອອກໜັງສືເຄື່ອນຍ້າຍແຮ່ທາດ",
    toAction: "ອອກໜັງສືເຄື່ອນຍ້າຍແຮ່ທາດ",
    approver: "ລະບົບ MTS",
    role: "ລະບົບ (ອັດຕະໂນມັດ)",
    type: "auto",
    stepType: "auto",
    requiresSignedDocument: false,
    deadlineHours: 1,
  },
];

export type CalculationStatus =
  | "pending"
  // Entry state created by the quality-control trigger (ອອກໜັງສືແຈ້ງຈຳໜ່າຍ →
  // auto-create). ໂມດູນຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ starts here: the calculator
  // (ຜູ້ຄິດໄລ່ / ກົມຄຸ້ມຄອງຊັບສິນ) has not yet confirmed the calculation.
  | "awaiting_calculation"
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

export function getDefaultPermitWorkflowStep(): WorkflowStep {
  return {
    action: "ຍື່ນຂໍ E-Permit / ການເຄື່ອນຍ້າຍແຮ່ທາດ",
    name: "E-Permit System",
    role: "API (E-Permit)",
    status: "ລໍຖ້າ",
    statusType: "waiting",
    avatar: "/figmaAssets/image-37.png",
  };
}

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

function pickDefinitionAction(
  step: ApprovalWorkflowDefinitionStep,
  idx: number,
): string {
  return String(
    step.action ||
      step.actionLao ||
      step.labelFull ||
      step.name ||
      step.toAction ||
      `ຂັ້ນຕອນ ${idx + 1}`,
  );
}

function pickDefinitionApprover(step: ApprovalWorkflowDefinitionStep): string {
  const users = getApproverUsers(step);
  if (users.length > 0) {
    const names = users
      .map((u) => u?.name)
      .filter((n): n is string => Boolean(n));
    if (names.length > 0) return names.join(" / ");
  }
  return String(
    step.approver || step.assigneeName || step.role || "",
  );
}

function pickDefinitionRole(step: ApprovalWorkflowDefinitionStep): string {
  const users = getApproverUsers(step);
  const firstPosition = users[0]?.positionName;
  return String(
    firstPosition || step.role || step.roleLao || step.fromDept || "",
  );
}

function pickDefinitionStepType(
  step: ApprovalWorkflowDefinitionStep,
): WorkflowStep["stepType"] {
  if (step.stepType) return step.stepType;
  if (step.type === "auto") return "api";
  if (step.type === "forward" || step.type === "review") return "approve";
  return "approve";
}

function workflowStatusForIndex(args: {
  idx: number;
  pendingIndex: number;
  completedCount: number;
}): Pick<WorkflowStep, "status" | "statusType"> {
  if (args.idx < args.completedCount) {
    return {
      status:
        args.idx === 0 ? "ສ້າງລາຍການແລ້ວ" : "ອະນຸມັດແລ້ວ",
      statusType: "completed",
    };
  }
  if (args.idx === args.pendingIndex) {
    return {
      status: "ກຳລັງດຳເນີນການ",
      statusType: "pending",
    };
  }
  return { status: "ລໍຖ້າ", statusType: "waiting" };
}

export function isResourceCalculationWorkflow(workflow: any): boolean {
  const moduleId = workflow?.moduleId || workflow?.module;
  const isActive =
    workflow?.isActive !== false && workflow?.status !== "inactive";
  return moduleId === RESOURCE_CALCULATION_MODULE_ID && isActive;
}

export function workflowDefinitionToCalculationSteps(
  steps?: ApprovalWorkflowDefinitionStep[],
  options: {
    completedCount?: number;
    pendingIndex?: number;
    completedAt?: string;
  } = {},
): WorkflowStep[] {
  const source =
    steps && steps.length > 0 ? steps : RESOURCE_CALCULATION_BASE_STEPS;
  const completedCount = options.completedCount ?? 0;
  const pendingIndex = options.pendingIndex ?? 0;

  return source.map((step, idx) => {
    const status = workflowStatusForIndex({ idx, pendingIndex, completedCount });
    const action = pickDefinitionAction(step, idx);
    const requiresSignedDocument =
      step.requiresSignedDocument ??
      isStepDefaultRequiresSignedDocument(action);
    const requiresCommitmentNotice = false;
    const userIds = getApproverUserIds(step);
    const users = getApproverUsers(step);
    const emails = users
      .map((u) => u?.email)
      .filter((e): e is string => Boolean(e));
    const firstUserId = userIds[0] || step.staffId || undefined;
    const firstEmail = emails[0] || step.approverUser?.email;
    return {
      action,
      name: pickDefinitionApprover(step),
      role: pickDefinitionRole(step),
      status: status.status,
      statusType: status.statusType,
      avatar: "/figmaAssets/image-37.png",
      completedAt:
        status.statusType === "completed" ? options.completedAt : undefined,
      approverEmail: firstEmail,
      approverUserId: firstUserId,
      approverEmails: emails.length > 0 ? emails : undefined,
      approverUserIds: userIds.length > 0 ? userIds : undefined,
      approverUsers: users.length > 0 ? users : undefined,
      stepType: pickDefinitionStepType(step),
      requiresSignedDocument,
      requiresCommitmentNotice,
    };
  });
}

function normalizeMatchText(value?: string): string {
  return (value || "").replace(/\s+/g, " ").trim().toLowerCase();
}

function isCommitmentStep(step: WorkflowStep): boolean {
  return isCommitmentApprovalAction(step.action || "");
}

function findMatchingExistingStep(
  target: WorkflowStep,
  targetIndex: number,
  existing: WorkflowStep[],
  used: Set<number>,
): WorkflowStep | undefined {
  const targetAction = normalizeMatchText(target.action);
  const exactActionIdx = existing.findIndex(
    (step, idx) =>
      !used.has(idx) &&
      targetAction &&
      normalizeMatchText(step.action) === targetAction,
  );
  if (exactActionIdx >= 0) {
    used.add(exactActionIdx);
    return existing[exactActionIdx];
  }

  if (isCommitmentStep(target)) {
    const commitmentIdx = existing.findIndex(
      (step, idx) => !used.has(idx) && isCommitmentStep(step),
    );
    if (commitmentIdx >= 0) {
      used.add(commitmentIdx);
      return existing[commitmentIdx];
    }
  }

  if (isCalculationLetterAction(target.action)) {
    const calcLetterIdx = existing.findIndex(
      (step, idx) =>
        !used.has(idx) && isCalculationLetterAction(step.action || ""),
    );
    if (calcLetterIdx >= 0) {
      used.add(calcLetterIdx);
      return existing[calcLetterIdx];
    }
  }

  if (isTaxRisPaymentAction(target.action)) {
    const taxRisIdx = existing.findIndex(
      (step, idx) =>
        !used.has(idx) && isTaxRisPaymentAction(step.action || ""),
    );
    if (taxRisIdx >= 0) {
      used.add(taxRisIdx);
      return existing[taxRisIdx];
    }
  }

  if (existing[targetIndex] && !used.has(targetIndex)) {
    used.add(targetIndex);
    return existing[targetIndex];
  }
  return undefined;
}

export function syncWorkflowStepsWithDefinition(
  existingSteps: WorkflowStep[] | undefined,
  definitionSteps: ApprovalWorkflowDefinitionStep[] | undefined,
  status?: CalculationStatus,
): WorkflowStep[] {
  const existing = normalizeWorkflowSteps(existingSteps, status) || [];
  const base = workflowDefinitionToCalculationSteps(definitionSteps, {
    pendingIndex: 0,
  });
  const used = new Set<number>();
  // PASS 1 — claim exact-action matches up front so a renamed/added step never
  // steals another step's existing signature via a weaker keyword match. When
  // the CAL letter grew from one director step to three (officer/section/
  // director), the officer target would otherwise grab a legacy calc's director
  // signature by the shared "calc letter" keyword. Exact matches are unique, so
  // this pass is order-independent.
  const exactMatches: (WorkflowStep | undefined)[] = base.map((target) => {
    const targetAction = normalizeMatchText(target.action);
    if (!targetAction) return undefined;
    const idx = existing.findIndex(
      (s, i) => !used.has(i) && normalizeMatchText(s.action) === targetAction,
    );
    if (idx < 0) return undefined;
    used.add(idx);
    return existing[idx];
  });
  // PASS 2 — keyword / positional matching for anything still unmatched.
  const synced = base.map((target, idx) => {
    const previous =
      exactMatches[idx] ?? findMatchingExistingStep(target, idx, existing, used);
    if (!previous) return target;
    return {
      ...target,
      status: previous.status || target.status,
      statusType: previous.statusType || target.statusType,
      comment: previous.comment,
      completedAt: previous.completedAt,
      approverEmail: target.approverEmail || previous.approverEmail,
      approverUserId: target.approverUserId || previous.approverUserId,
      approverEmails: target.approverEmails || previous.approverEmails,
      approverUserIds: target.approverUserIds || previous.approverUserIds,
      approverUsers: target.approverUsers || previous.approverUsers,
      approvedByUserId: previous.approvedByUserId,
      approvedByEmail: previous.approvedByEmail,
      approvedByName: previous.approvedByName,
      requiresSignedDocument:
        previous.requiresSignedDocument ?? target.requiresSignedDocument,
      signedDocument: previous.signedDocument,
      requiresCommitmentNotice: false,
      commitmentNotice: previous.commitmentNotice,
      // Carry the OTP-verified e-signature snapshot through the definition
      // sync — without this it was dropped (and re-persisted empty), so the
      // signature never rendered on the document after approval.
      eSignature: previous.eSignature,
    };
  });
  return normalizeWorkflowSteps(synced, status) || synced;
}

export function normalizeWorkflowSteps(
  steps: WorkflowStep[] | undefined,
  status?: CalculationStatus,
): WorkflowStep[] | undefined {
  if (!steps || steps.length === 0) return steps;

  const findIdx = (arr: WorkflowStep[], pred: (s: WorkflowStep) => boolean) =>
    arr.findIndex(pred);
  const isCommitment = (s: WorkflowStep) =>
    isCommitmentApprovalAction(s.action || "");
  const isPermit = (s: WorkflowStep) =>
    (s.action || "").includes("E-Permit") ||
    (s.role || "").includes("E-Permit");

  // Strip only the LEGACY "ຍື່ນຂໍ E-Permit" request step (role "API (E-Permit)")
  // from older saved snapshots. The new auto movement-letter step
  // ("ອອກໜັງສືເຄື່ອນຍ້າຍແຮ່ທາດ", role "ລະບົບ (ອັດຕະໂນມັດ)") deliberately avoids
  // the "E-Permit" substring so it stays visible in the 7-step workflow.
  const next = steps.filter((s) => !isPermit(s));

  // Backfill: only restore the Commitment step when a legacy short workflow
  // is missing it. The Permit backfill is intentionally gone.
  const isLegacyShort = next.length < 4;
  if (isLegacyShort) {
    if (findIdx(next, isCommitment) === -1) {
      next.push(getDefaultCommitmentStep());
    }
  }

  const normalized = next;
  const commitmentIdx = findIdx(normalized, isCommitment);
  const permitIdx = findIdx(normalized, isPermit);

  if (status === "approved") {
    for (let i = 0; i < normalized.length; i++) {
      if (normalized[i].statusType !== "completed") {
        normalized[i] = {
          ...normalized[i],
          statusType: "completed",
          status: "ອະນຸມັດແລ້ວ",
        };
      }
    }
  }

  if (commitmentIdx >= 0 && status === "approved") {
    normalized[commitmentIdx] = {
      ...normalized[commitmentIdx],
      statusType: "completed",
      status: "ອະນຸມັດແລ້ວ",
    };
  }
  if (permitIdx >= 0 && status === "approved") {
    normalized[permitIdx] = {
      ...normalized[permitIdx],
      statusType: "completed",
      status: "ອະນຸມັດແລ້ວ",
    };
  }

  if (status === "approved") {
    return normalized;
  }

  if (status === "pending_permit" && permitIdx >= 0) {
    normalized[permitIdx] = {
      ...normalized[permitIdx],
      statusType: "pending",
      status: "ກຳລັງດຳເນີນການ",
    };
  }

  if (status === "pending_commitment_approval" && commitmentIdx >= 0) {
    // Guard: don't roll back a step that's already completed (parity with
    // the server-side normalizer at apps/api/src/routes/calculations-workflow).
    if (normalized[commitmentIdx].statusType !== "completed") {
      normalized[commitmentIdx] = {
        ...normalized[commitmentIdx],
        statusType: "pending",
        status: "ກຳລັງດຳເນີນການ",
      };
    }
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
  }

  return normalized;
}

/**
 * Pure helper used by advanceWorkflowStep — given the next step's action +
 * role keywords (and whether it's the last step), derive the bucketed
 * calc-level status the state machine should land in.
 *
 * REGRESSION GUARD: keep this purely keyword-based (no array indices). The
 * step list shape varies across tenants and across legacy data — see Bug 2.
 */
export function deriveCalcStatusFromNextStep(args: {
  action: string;
  role: string;
  isLastStep: boolean;
}): { status: CalculationStatus; statusLabel: string } {
  const action = args.action || "";
  const role = args.role || "";
  if (action.includes("E-Permit") || role.includes("E-Permit")) {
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
