export interface LocalizedString {
  lo: string;
  en: string;
}

export interface KpiCardData {
  id: string;
  labelLo: string;
  labelEn: string;
  value: number;
  change: string;
  up: boolean;
  color: string;
  iconColor: string;
  isPercent?: boolean;
}

export interface SalesRecord {
  id: number;
  company: LocalizedString;
  mineral: LocalizedString;
  volume: number;
  buyer: string;
  buyerName: string;
  price: number;
  total: string;
  shipmentId: string;
  date: string;
  status: string;
}

export interface TaxAssessmentRecord {
  id: number;
  company: string;
  companyEn: string;
  taxType: string;
  taxTypeEn: string;
  assessed: number;
  paid: number;
  balance: number;
  dueDate: string;
  status: string;
}

export interface TaxByType {
  name: string;
  nameEn: string;
  value: number;
  color: string;
}

export interface MonthlyCollection {
  month: string;
  monthEn: string;
  target: number;
  collected: number;
}
