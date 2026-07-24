export interface LicenseData {
  id: number;
  item: string;
  number: string;
  date: string;
  expiry_date: string;
  document: { url: string };
  status: string;
  obligations?: Record<string, ObligationData>;
}

export interface ObligationData {
  amount: string;
  currency: string;
  payment_condition: string;
  payment_date: string;
}
export interface Category {
  tag: string;
  label: string;
  status: string;
}
