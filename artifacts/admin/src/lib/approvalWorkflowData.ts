export interface WorkflowStepDisplay {
  id: string;
  labelShort: string;
  labelFull: string;
  approver: string;
  approverShort: string;
  role: string;
  type: string;
  deadlineHours: number;
}

export interface QuotaWorkflowStep {
  id: string;
  name: string;
  fromDept: string;
  toAction: string;
  approver: string;
  role: string;
  type: string;
  deadlineHours: number;
}

/**
 * Picks the active quota_request workflow's steps from a list of workflows
 * (usually sourced from the `/api/approval-workflows` TanStack Query cache).
 * Returns null when no matching active workflow is found.
 */
export function pickQuotaWorkflowSteps(
  workflows: Array<{
    id?: string;
    module?: string;
    status?: string;
    steps?: QuotaWorkflowStep[];
  }> | null | undefined,
): QuotaWorkflowStep[] | null {
  if (!Array.isArray(workflows)) return null;
  const wf = workflows.find(
    (w) => w?.module === "quota_request" && w?.status === "active",
  );
  if (!wf || !wf.steps || wf.steps.length === 0) return null;
  return wf.steps;
}

/**
 * @deprecated Use pickQuotaWorkflowSteps against the live /api/approval-workflows
 * query result. This stub returns null so existing call sites degrade gracefully.
 * Will be removed in a follow-up once all callers are confirmed on the API path.
 */
export function getQuotaWorkflowSteps(): QuotaWorkflowStep[] | null {
  return null;
}

// One-time cleanup of legacy localStorage key — safe to run on every module
// load because removeItem is a no-op when the key is absent.
if (typeof window !== "undefined") {
  try {
    localStorage.removeItem("mts_approval_workflows"); // allowed: one-time legacy cleanup
  } catch {
    /* ignore — storage may be unavailable in SSR or sandboxed contexts */
  }
}

export const RC_WORKFLOW_STEPS: WorkflowStepDisplay[] = [
  {
    id: "rc_s1",
    labelShort: "ສົ່ງຂໍ້ມູນ",
    labelFull: "ສົ່ງຂໍ້ມູນເຂົ້າລະບົບ",
    approver: "ຕາງໜ້າບໍລິສັດ",
    approverShort: "ບໍລິສັດ",
    role: "ຜູ້ຍື່ນຄຳຮ້ອງ",
    type: "review",
    deadlineHours: 24,
  },
  {
    id: "rc_s2",
    labelShort: "ຮັບໜັງສື",
    labelFull: "ຮັບ ແລະ ບັນທຶກໜັງສື",
    approver: "ນ. ດາວວັນ ສຸດທິວົງ",
    approverShort: "ນ.ດາວວັນ",
    role: "ຫົວໜ້າຂາເຂົ້າ-ຂາອອກ",
    type: "review",
    deadlineHours: 8,
  },
  {
    id: "rc_s3",
    labelShort: "ກວດສອບ",
    labelFull: "ກວດສອບ ແລະ ສົ່ງຕໍ່ອະນຸມັດ",
    approver: "ທ. ສົມພອນ ພົມມາ",
    approverShort: "ທ.ສົມພອນ",
    role: "ຫົວໜ້າພະແນກ",
    type: "review",
    deadlineHours: 24,
  },
  {
    id: "rc_s4",
    labelShort: "ອອກໜັງສື",
    labelFull: "ອອກໜັງສືແຈ້ງຈຳໜ່າຍ",
    approver: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
    approverShort: "ທ.ວິນລະນຸກ",
    role: "ຫົວໜ້າກົມ",
    type: "approve",
    deadlineHours: 16,
  },
  {
    id: "rc_s5",
    labelShort: "ມອບພັນທະ",
    labelFull: "ອອກໃບຢັ້ງຢືນການມອບພັນທະ",
    approver: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
    approverShort: "ທ.ວິນລະນຸກ",
    role: "ຫົວໜ້າກົມ",
    type: "approve",
    deadlineHours: 8,
  },
];

export function getResourceCalcSteps(): WorkflowStepDisplay[] {
  return RC_WORKFLOW_STEPS;
}
