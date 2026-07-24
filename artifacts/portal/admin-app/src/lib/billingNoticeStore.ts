export type BillingNoticeType = "concession" | "fund";

export type BillingNoticePaymentStatus = "pending" | "paid" | "overdue";

export type BillingNoticeWorkflowStatus =
  | "issued"
  | "sent_to_taxris"
  | "paid_pending_approval"
  | "approved";

export type BillingNoticeWorkflowStepKey =
  | "issue_notice"
  | "send_taxris"
  | "confirm_payment"
  | "approve_certificate";

export interface BillingNoticeWorkflowStep {
  key: BillingNoticeWorkflowStepKey;
  titleLo: string;
  titleEn: string;
  statusType: "completed" | "pending" | "waiting";
  completedAt?: string | null;
  comment?: string | null;
}

export interface BillingNoticeFundRow {
  key: string;
  lo: string;
  en: string;
  lak: number;
}

export interface BillingNoticeSnapshotBase {
  companyId: number;
  companyName: string;
  concessionName: string;
  area: string;
  minerals: string;
  province: string;
  district?: string;
  village?: string;
  tin: string;
  year?: number;
  issueDate: string;
  dueDate: string;
  paymentWindowDays: number;
  previewDocumentNumber?: string;
  previewIssueDate?: string;
  baseAmountLAK: number;
  penaltyLAK: number;
  amountLAK: number;
}

export interface BillingNoticeConcessionSnapshot {
  areaHa: number;
  ratePerHaUSD: number;
  years: number;
  customRateUSD?: number | null;
}

export interface BillingNoticeFundSnapshot {
  rows: BillingNoticeFundRow[];
}

export interface BillingNoticeFormSnapshot extends BillingNoticeSnapshotBase {
  concession?: BillingNoticeConcessionSnapshot | null;
  fund?: BillingNoticeFundSnapshot | null;
}

export interface BillingNoticeDraftPayload {
  type: BillingNoticeType;
  issueDate: string;
  dueDate: string;
  amountLAK: number;
  status: BillingNoticePaymentStatus;
  demandDate: string | null;
  workflowStatus: BillingNoticeWorkflowStatus;
  workflowSteps: BillingNoticeWorkflowStep[];
  currentStepIndex: number;
  formSnapshot: BillingNoticeFormSnapshot;
}

export interface BillingNoticeRecord extends BillingNoticeDraftPayload {
  id: string;
  companyId: number;
  companyName: string;
  tin: string;
  email: string;
  phone: string;
  taxrisTrackingNumber?: string | null;
  taxrisStatus?: "pending" | "paid" | null;
  taxrisPaidAt?: string | null;
  taxrisPaymentRef?: string | null;
  approvalComment?: string | null;
  approvedBy?: string | null;
  approvedAt?: string | null;
  certificateNumber?: string | null;
  certificateDate?: string | null;
  emailSent?: boolean;
  smsSent?: boolean;
}

export const NOTICE_PAYMENT_WINDOW_DAYS = 15;

export const NOTICE_APPROVER = {
  name: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
  roleLo: "ຫົວໜ້າກົມ",
  roleEn: "Director General",
};

export function formatBillingWorkflowTimestamp(
  value: Date | string = new Date(),
): string {
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

export function addDaysToIsoDate(dateLike: string, days: number): string {
  const parsed = new Date(dateLike);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString().slice(0, 10);
  }
  parsed.setDate(parsed.getDate() + days);
  return parsed.toISOString().slice(0, 10);
}

export function getBillingNoticeTaxrisRef(noticeId: string): string {
  return `BN:${noticeId}`;
}

export function createBillingNoticeWorkflow(
  completedAt: string = formatBillingWorkflowTimestamp(),
): {
  workflowStatus: BillingNoticeWorkflowStatus;
  workflowSteps: BillingNoticeWorkflowStep[];
  currentStepIndex: number;
} {
  return {
    workflowStatus: "issued",
    currentStepIndex: 1,
    workflowSteps: [
      {
        key: "issue_notice",
        titleLo: "ອອກໃບແຈ້ງ",
        titleEn: "Issue Notice",
        statusType: "completed",
        completedAt,
      },
      {
        key: "send_taxris",
        titleLo: "ສົ່ງໄປ TaxRIS",
        titleEn: "Send to TaxRIS",
        statusType: "pending",
      },
      {
        key: "confirm_payment",
        titleLo: "ຢືນຢັນການຊຳລະ",
        titleEn: "Confirm Payment",
        statusType: "waiting",
      },
      {
        key: "approve_certificate",
        titleLo: "ອະນຸມັດ & ອອກໃບຢັ້ງຢືນ",
        titleEn: "Approve & Issue Certificate",
        statusType: "waiting",
      },
    ],
  };
}

function cloneWorkflowSteps(
  steps: BillingNoticeWorkflowStep[] | undefined,
): BillingNoticeWorkflowStep[] {
  return (steps || []).map((step) => ({ ...step }));
}

export function normalizeBillingNoticeWorkflow(
  input: Pick<
    Partial<BillingNoticeRecord>,
    | "workflowStatus"
    | "workflowSteps"
    | "currentStepIndex"
    | "status"
    | "taxrisTrackingNumber"
    | "certificateNumber"
  >,
): {
  workflowStatus: BillingNoticeWorkflowStatus;
  workflowSteps: BillingNoticeWorkflowStep[];
  currentStepIndex: number;
} {
  const initial = createBillingNoticeWorkflow();
  const workflowSteps =
    cloneWorkflowSteps(input.workflowSteps) || cloneWorkflowSteps(initial.workflowSteps);

  if (workflowSteps.length === 0) {
    return initial;
  }

  const derivedStatus: BillingNoticeWorkflowStatus =
    input.workflowStatus ||
    (input.certificateNumber
      ? "approved"
      : input.status === "paid"
        ? "paid_pending_approval"
        : input.taxrisTrackingNumber
          ? "sent_to_taxris"
          : "issued");

  const setStep = (
    index: number,
    statusType: BillingNoticeWorkflowStep["statusType"],
    completedAt?: string | null,
  ) => {
    if (!workflowSteps[index]) return;
    workflowSteps[index] = {
      ...workflowSteps[index],
      statusType,
      completedAt:
        statusType === "completed"
          ? completedAt || workflowSteps[index].completedAt || null
          : null,
    };
  };

  setStep(0, "completed", workflowSteps[0]?.completedAt || formatBillingWorkflowTimestamp());
  setStep(1, "waiting");
  setStep(2, "waiting");
  setStep(3, "waiting");

  if (derivedStatus === "issued") {
    setStep(1, "pending");
    return { workflowStatus: derivedStatus, workflowSteps, currentStepIndex: 1 };
  }

  setStep(1, "completed", workflowSteps[1]?.completedAt || null);

  if (derivedStatus === "sent_to_taxris") {
    setStep(2, "pending");
    return { workflowStatus: derivedStatus, workflowSteps, currentStepIndex: 2 };
  }

  setStep(2, "completed", workflowSteps[2]?.completedAt || null);

  if (derivedStatus === "paid_pending_approval") {
    setStep(3, "pending");
    return { workflowStatus: derivedStatus, workflowSteps, currentStepIndex: 3 };
  }

  setStep(3, "completed", workflowSteps[3]?.completedAt || null);
  return { workflowStatus: "approved", workflowSteps, currentStepIndex: 3 };
}

export function markBillingNoticeSentToTaxris(
  notice: Pick<BillingNoticeRecord, "workflowSteps" | "workflowStatus">,
  completedAt: string = formatBillingWorkflowTimestamp(),
): Pick<
  BillingNoticeRecord,
  "workflowStatus" | "workflowSteps" | "currentStepIndex"
> {
  const normalized = normalizeBillingNoticeWorkflow(notice);
  const workflowSteps = cloneWorkflowSteps(normalized.workflowSteps);
  workflowSteps[1] = {
    ...workflowSteps[1],
    statusType: "completed",
    completedAt,
  };
  workflowSteps[2] = {
    ...workflowSteps[2],
    statusType: "pending",
    completedAt: null,
  };
  return {
    workflowStatus: "sent_to_taxris",
    workflowSteps,
    currentStepIndex: 2,
  };
}

export function markBillingNoticePaid(
  notice: Pick<
    BillingNoticeRecord,
    "workflowSteps" | "workflowStatus" | "status" | "taxrisTrackingNumber"
  >,
  completedAt: string = formatBillingWorkflowTimestamp(),
): Pick<
  BillingNoticeRecord,
  "workflowStatus" | "workflowSteps" | "currentStepIndex" | "status"
> {
  const normalized = normalizeBillingNoticeWorkflow(notice);
  const workflowSteps = cloneWorkflowSteps(normalized.workflowSteps);
  workflowSteps[2] = {
    ...workflowSteps[2],
    statusType: "completed",
    completedAt,
  };
  workflowSteps[3] = {
    ...workflowSteps[3],
    statusType: "pending",
    completedAt: null,
  };
  return {
    status: "paid",
    workflowStatus: "paid_pending_approval",
    workflowSteps,
    currentStepIndex: 3,
  };
}

export function markBillingNoticeApproved(
  notice: Pick<BillingNoticeRecord, "workflowSteps" | "workflowStatus">,
  completedAt: string = formatBillingWorkflowTimestamp(),
  comment?: string | null,
): Pick<
  BillingNoticeRecord,
  "workflowStatus" | "workflowSteps" | "currentStepIndex" | "approvalComment"
> {
  const normalized = normalizeBillingNoticeWorkflow(notice);
  const workflowSteps = cloneWorkflowSteps(normalized.workflowSteps);
  workflowSteps[3] = {
    ...workflowSteps[3],
    statusType: "completed",
    completedAt,
    comment: comment || workflowSteps[3]?.comment || null,
  };
  return {
    workflowStatus: "approved",
    workflowSteps,
    currentStepIndex: 3,
    approvalComment: comment || null,
  };
}
