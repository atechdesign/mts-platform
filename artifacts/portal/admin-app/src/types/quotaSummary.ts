export type QuotaApprovalStatus =
  | "approved"
  | "pending"
  | "rejected"
  | "suspended";

export interface QuotaSummaryRow {
  id: number;
  year: number;
  companyId?: number | null;
  tin: string;
  company: string;
  companyEn: string;
  mineral: string;
  mineralEn: string;
  concession: string;
  agreementNo: string;
  agreementDate: string;
  certNo: string;
  certDate: string;
  unit: string;
  annual: number;
  salesPlanQty: number;
  declaration: number;
  transport: number;
  used: number;
  remaining: number;
  approval: QuotaApprovalStatus;
  approvedBy: string;
  approvedDate: string;
  q: [number, number, number, number];
  note?: string;
  source?: "plan" | "calculation" | "permit" | "declaration" | "company";
  sourceRef?: string;
}
