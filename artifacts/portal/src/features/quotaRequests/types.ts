/**
 * Shared types for the company-portal quota request flow.
 * Mirrors the wire format expected by mts-api-v3
 * (`/api/quota-requests` and `/api/quota-sales-requests`).
 */

export type RecordType = "quota_plan" | "quota_sale";

export type ApprovalStatus =
  | "draft"
  | "pending_review"
  | "approved"
  | "rejected"
  | "revision_requested";

export interface QuotaPlanRequestForm {
  year: number;
  mineralType: string;
  unit: string;
  planAmount: string;
  concessionProjectId?: number;
  concessionArea?: string;
  agreementNo?: string;
  agreementDate?: string;
  certNo?: string;
  certDate?: string;
  note?: string;
}

export interface QuotaSalesRequestForm {
  year: number;
  mineralType: string;
  unit: string;
  qtyExport: string;
  qtyDomestic: string;
  quotaPlanId?: number;
  decisionNo?: string;
  decisionDate?: string;
  certNo?: string;
  certDate?: string;
  remark?: string;
}

export interface MyRequest {
  id: number;
  _recordType: RecordType;
  year: number;
  companyName?: string;
  mineralType?: string;
  unit?: string;
  planAmount?: string;
  qtyTotal?: string;
  approvalStatus: ApprovalStatus;
  currentStep: number;
  workflowId: number | null;
  submittedAt: string | null;
  approvedAt: string | null;
  rejectionReason?: string;
  note?: string;
  concessionProjectId?: number | null;
  concessionArea?: string | null;
  agreementNo?: string | null;
  agreementDate?: string | null;
  certNo?: string | null;
  certDate?: string | null;
}

export interface QuotaPaymentView {
  id: string;
  status: string;
  amount: string;
  currency: string;
  qrPayload: string | null;
  expiresAt: string | null;
  paidAt: string | null;
}

export interface WorkflowStep {
  id?: string;
  name?: string;
  approverRoles?: string[];
  role?: string;
}

export interface WorkflowSummary {
  id: number;
  moduleId: string;
  nameLao: string;
  nameEn: string | null;
  steps: WorkflowStep[];
}

export interface ApprovalHistoryItem {
  id: number;
  stepIndex: number;
  stepName: string | null;
  action: "submit" | "approve" | "reject" | "request_revision" | "comment";
  actorRole: string | null;
  actorName: string | null;
  comment: string | null;
  createdAt: string;
}
