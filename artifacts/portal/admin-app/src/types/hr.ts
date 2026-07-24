export type Currency = "LAK" | "USD" | "THB" | "CNY";
export type LaborCategory = "lao" | "foreign";
export type VerifyStatus = "pending" | "verified";

export interface LaborRecord {
  id: number;
  name: string;
  nationality: string;
  category: LaborCategory;
  subType: string;
  role: string;
  company: string;
  position: string;
  salaryAmount: number;
  currency: Currency;
  verifyStatus: VerifyStatus;
}

export interface CompanyProfile {
  name: string;
  areaHa: number;
  transportTons: number;
}

export interface HRDashboardData {
  COMPANY_PROFILES: CompanyProfile[];
  LABOR_LIST: LaborRecord[];
}

export interface ForeignWorkerRow {
  id: number;
  wId: string;
  name: string;
  nationality: string;
  nationalityEn: string;
  company: string;
  companyEn: string;
  role: string;
  roleEn: string;
  permit: string;
  expires: string;
  status: "valid" | "expiring" | "expired";
}

export interface ForeignWorkersDashboardData {
  PIE_DATA: { name: string; nameEn: string; value: number; color: string }[];
  BAR_DATA: { m: string; mEn: string; v: number }[];
  ROWS: ForeignWorkerRow[];
}
