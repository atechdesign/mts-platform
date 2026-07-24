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
  /** Concession project name from companies.concession_name. */
  concessionName?: string;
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
  source?:
    | "plan"
    | "calculation"
    | "permit"
    | "declaration"
    | "company"
    | "orphan-sales";
  sourceRef?: string;
  concessionProjectId?: number | null;
  concessionProjectIds?: number[];
  planStatus?: string | null;
  quantityConsumed?: number;
  quantityRemaining?: number;
  /** ISO timestamp from quota_plans.created_at — used by the "ອັບເດດຫຼ້າສຸດ"
   *  column on the Annual Quota table. Falls back to cert_date /
   *  agreement_date when the plan predates created_at tracking. */
  createdAt?: string | null;
  /** ISO timestamp from quota_plans.updated_at (latest across merged
   *  plan rows). Frontend reads this for the lastUpdated cell + sort. */
  updatedAt?: string | null;
}
