// Interface for mineral data
export interface SaleExportFormData {
  mineralType: string;
  unit: string;
  // แผນการຂຸດຄົ້ນ (Mining Plan)
  planQuantity: string;
  planValueLAK: string;
  planValueTHB: string;
  planValueUSD: string;
  // ຂຸດຄົ້ນໄດ້ຕົວຈິງ (Actual Mining)
  actualQuantity: string;
  actualValueLAK: string;
  actualValueTHB: string;
  actualValueUSD: string;
  // ປຽບທຽບແຜນການຂຸດຄົ້ນ (Comparison)
  compareQuantity: string;
  compareValueLAK: string;
  compareValueTHB: string;
  compareValueUSD: string;
  continent: string;
  country: string;
  mineralStock: string;
}

export interface SaleExportData extends SaleExportFormData {
  id: string;
}
