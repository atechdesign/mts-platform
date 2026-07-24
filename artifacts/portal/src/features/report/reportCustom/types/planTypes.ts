// Interface for individual salary with currency
export interface SalaryWithCurrency {
  currency: string;
  value: string;
}

// Interface for salary information with separate currencies
export interface SalaryInfo {
  minSalary: SalaryWithCurrency;
  maxSalary: SalaryWithCurrency;
  avgSalary: SalaryWithCurrency;
}

// Interface for Lao staff information
export interface LaoStaffInfo {
  localFemale: string; // ຈຳນວນຜູ້ຍິງ (ມາຈາກເມືອງ/ແຂວງທີ່ໂຄງການຂຶ້ນກັບ)
  localMale: string; // ຈຳນວນຜູ້ຊາຍ (ມາຈາກເມືອງ/ແຂວງທີ່ໂຄງການຂຶ້ນກັບ)
  otherFemale: string; // ຈຳນວນຜູ້ຍິງ (ມາຈາກເມືອງ/ແຂວງອື່ນໆ)
  otherMale: string; // ຈຳນວນຜູ້ຊາຍ (ມາຈາກເມືອງ/ແຂວງອື່ນໆ)
}

// Interface for foreign staff information
export interface ForeignStaffInfo {
  female: string; // ຈຳນວນຜູ້ຍິງ
  male: string; // ຈຳນວນຜູ້ຊາຍ
}

// Interface for plan form data
export interface PlanFormData {
  name: string; // ຊື່ລາຍການ
  laoStaff: LaoStaffInfo;
  laoSalary: SalaryInfo;
  foreignStaff: ForeignStaffInfo;
  foreignSalary: SalaryInfo;
}

// Interface for plan data with ID
export interface PlanData extends PlanFormData {
  id: string;
}
