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
 * OTP-verified approve flow. Set by POST /api/approvals/approve.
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
   * When true, the approver must upload a wet-signed scan/photo of the
   * generated document before this step can be marked completed. Used as
   * a workaround until the e-signature integration ships.
   */
  requiresSignedDocument?: boolean;
  /** Wet-signed document attached by the approver before approving. */
  signedDocument?: SignedDocument;
  /**
   * When true, the approver must upload the externally-issued ໃບແຈ້ງມອບ
   * (commitment / payment notice) received from TaxRIS before this step
   * can be marked completed. The file lives outside our system; we only
   * archive a copy as evidence of payment.
   */
  requiresCommitmentNotice?: boolean;
  /** ໃບແຈ້ງມອບ uploaded after the customer pays TaxRIS. */
  commitmentNotice?: SignedDocument;
  /** OTP-verified e-signature applied at approval time. */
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
 * Match steps that need the externally-issued ໃບແຈ້ງມອບ from TaxRIS — i.e.
 * the TaxRIS-payment / OBL-prep step. Used to seed sensible defaults so
 * admins don't have to flip the flag on every workflow definition.
 *
 * Catches both old naming (`ມອບພັນທະ` legacy) and new naming
 * (`ສົ່ງຂໍ້ມູນ TaxRIS ... ໃບແຈ້ງມອບ`).
 *
 * Mutually exclusive with `isCommitmentApprovalAction`: the OBL step itself
 * never needs the commitment notice (that's its predecessor's job). Without
 * this guard, legacy OBL action names like "ອອກໃບຢັ້ງຢືນການມອບພັນທະ"
 * (which contain the substring "ມອບພັນທະ") would trigger a phantom upload
 * requirement on the OBL step.
 */
export function isStepDefaultRequiresCommitmentNotice(action: string): boolean {
  const a = action || "";
  if (isCommitmentApprovalAction(a)) return false;
  return (
    a.includes("ມອບພັນທະ") ||
    a.includes("ໃບແຈ້ງມອບ") ||
    (a.includes("TaxRIS") && a.includes("ມອບ"))
  );
}

/**
 * Whether a step is currently gated on a wet-signed upload.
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
 * Whether a step is currently gated on a ໃບແຈ້ງມອບ upload.
 *
 * Explicit `true` always wins. Otherwise we fall back to the keyword default
 * so the OBL step (action contains "ມອບພັນທະ") always requires the notice.
 *
 * Note: explicit `false` is intentionally ignored here — older snapshots
 * stored `false` for every step due to a bug in the build pipeline (the old
 * `step.requiresCommitmentNotice === true` line). Honoring that `false`
 * would permanently break OBL uploads on legacy data with no way to repair
 * short of a DB migration. If we ever need a real admin opt-out we can add
 * a separate `commitmentNoticeOptOut` flag rather than overloading this one.
 */
export function stepRequiresCommitmentNotice(step: WorkflowStep): boolean {
  if (step?.requiresCommitmentNotice === true) return true;
  return isStepDefaultRequiresCommitmentNotice(step?.action ?? "");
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

export const RESOURCE_CALCULATION_BASE_STEPS: ApprovalWorkflowDefinitionStep[] = [
  // Step 1 — Creator submits the calculation. The system generates the
  // first official document (ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນ) on submit.
  {
    id: "rc_base_s1",
    name: "ສ້າງໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
    fromDept: "ບໍລິສັດ (ຜູ້ຮ້ອງຂໍ)",
    toAction: "ສ້າງໜັງສືຄິດໄລ່ ແລະ ສົ່ງເຂົ້າລະບົບ",
    approver: "ຕາງໜ້າບໍລິສັດ",
    role: "ຜູ້ຍື່ນຄຳຮ້ອງ",
    type: "review",
    stepType: "creator",
    requiresSignedDocument: false,
    deadlineHours: 24,
  },
  // Step 2 — Approver downloads the generated CAL letter, prints, signs
  // + stamps, scans, uploads the wet-signed scan back, then approves.
  {
    id: "rc_base_s2",
    name: "ດາວໂຫຼດ ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ ແລະ ອັບໂຫຼດເອກະສານ",
    fromDept: "ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
    toAction: "ອອກໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
    approver: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
    role: "ຫົວໜ້າກົມ",
    type: "approve",
    stepType: "approve",
    requiresSignedDocument: true,
    deadlineHours: 16,
  },
  // Step 3 — TaxRIS payment simulation + commitment-notice upload. Runs
  // automatically when the user triggers `simulateTaxRISPayment`; the
  // step also accepts a manual upload of ໃບແຈ້ງມອບ from TaxRIS as
  // audit evidence. stepType="api" so the detail page renders the
  // simulate-payment chrome instead of the generic approve buttons.
  {
    id: "rc_base_s3",
    name: "TaxRIS — ຈຳລອງການຊຳລະ ແລະ ອັບໂຫຼດໃບແຈ້ງມອບ",
    fromDept: "ກົມສ່ວຍສາອາກອນ (TaxRIS)",
    toAction: "ຈຳລອງການຊຳລະເງິນ ແລະ ອັບໂຫຼດໃບແຈ້ງມອບ ຈາກ TaxRIS",
    approver: "TaxRIS API",
    role: "API (TaxRIS)",
    type: "approve",
    stepType: "api",
    requiresCommitmentNotice: true,
    deadlineHours: 24,
  },
  // Step 4 — Approver downloads the generated OBL certificate, prints,
  // signs + stamps, scans, uploads, then approves → workflow complete.
  // The keyword `ໃບຢັ້ງຢືນການມອບ` triggers `isCommitmentApprovalAction`
  // so the orange panel switches to "Download OBL" mode.
  {
    id: "rc_base_s4",
    name: "ດາວໂຫຼດ ໃບຢັ້ງຢືນການມອບເງິນຄ່າຊັບພະຍາກອນແຮ່ທາດ ແລະ ອັບໂຫຼດເອກະສານ",
    fromDept: "ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
    toAction: "ອອກໃບຢັ້ງຢືນການມອບເງິນຄ່າຊັບພະຍາກອນແຮ່ທາດ",
    approver: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
    role: "ຫົວໜ້າກົມ",
    type: "approve",
    stepType: "approve",
    requiresSignedDocument: true,
    deadlineHours: 8,
  },
];

export type CalculationStatus =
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
    const requiresCommitmentNotice =
      step.requiresCommitmentNotice ??
      isStepDefaultRequiresCommitmentNotice(action);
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
  const synced = base.map((target, idx) => {
    const previous = findMatchingExistingStep(target, idx, existing, used);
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
      // Snapshot keeps its own gate flag — admin changes don't retro-affect
      // calcs already in flight.
      requiresSignedDocument:
        previous.requiresSignedDocument ?? target.requiresSignedDocument,
      signedDocument: previous.signedDocument,
      requiresCommitmentNotice:
        previous.requiresCommitmentNotice ?? target.requiresCommitmentNotice,
      commitmentNotice: previous.commitmentNotice,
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

  // Strip any legacy "ຍື່ນຂໍ E-Permit" step from older saved snapshots —
  // the resource-calculation workflow is now 4 steps and E-Permit issuance
  // lives in its own module.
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
