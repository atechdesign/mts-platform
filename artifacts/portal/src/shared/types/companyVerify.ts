export type NullableDate = Date | string | null;

export interface BankAccount {
  bank_name: string | null;
  account_type: string | null;
  account_number: string | null;
  account_name: string | null;
}

export interface LocalOffice {
  office_name: string | null;
  address: string | null;
  country_code: string | null;
  phone: string | null;
  email: string | null;
  map_location: string | null;
}

export interface CompanyAddressForm {
  // ທີ່ຢູ່ສຳນັກງານໃຫຍ່
  headquarters_address: string | null;
  website: string | null;
  country_code: string | null;
  phone: string | null;
  email: string | null;
  map_location: string | null;

  // ຫ້ອງການທ້ອງຖີ່ນ
  local_offices: LocalOffice[];

  // ບັນຊີສຳລັບການນຳເຂົ້າ ແລະ ສົ່ງອອກ
  import_export_accounts: BankAccount[];

  // ບັນຊີສຳລັບເງິນຄ້ຳປະກັນ
  guarantee_accounts: BankAccount[];
}

// Type สำหรับ polygon coordinate
export interface PolygonCoordinate {
  lng: number;
  lat: number;
}

// Type สำหรับ form input (รองรับ null)
export interface Step3FormInput {
  investment_form: string | null;
  registered_capital_currency: string | null;
  registered_capital: string | null;
  enterprise_type: string | null;
  shareholder_country_1: string | null;
  shareholder_percentage_1: string | null;
  shareholder_country_2: string | null;
  shareholder_percentage_2: string | null;
  investment_value_currency: string | null;
  investment_value: string | null;
  investment_license_no: string | null;
  investment_license_date: NullableDate;
  project_phase: string | null;
  project_type: string | null;
  // ข้อมูลโครงการสัมปทาน
  concession_project_no: string | null;
  concession_project_name: string | null;
  mineral_type: string | null;
  concession_area: string | null;
  project_start_date: NullableDate;
  project_end_date: NullableDate;
  concession_location: string | null;
  mine_coordinates: string | null; // Combined lat, lng format: "17.9757, 102.6331"
  concession_polygon_coordinates: PolygonCoordinate[];
  concession_documents: Array<{
    file_name: string;
    file_size: number;
    file_type: number;
    file_url: string;
  }>;
  mineral_stockyards: Array<{
    stockyard_name: string | null;
    stockyard_type: string | null;
    stockyard_address: string | null;
    stockyard_location: string | null;
    stockyard_area: string | null;
    stockyard_capacity: string | null;
    ownership_type: string | null;
    documents: Array<{
      file_name: string;
      file_size: number;
      file_type: number;
      file_url: string;
    }>;
  }>;
}

// Type สำหรับ Step5 - ข้อมูลเครื่องจักรขุดค้น
export interface MiningMachine {
  machine_name: string | null;
  machine_brand: string | null;
  machine_model: string | null;
  manufacture_year: string | null;
  machine_number: string | null;
  machine_image: string | null;
  documents: Array<{
    file_name: string;
    file_size: number;
    file_type: number;
    file_url: string;
  }>;
}

export interface Step5FormInput {
  mining_machines: MiningMachine[];
}

// Type สำหรับ Step6 - ข้อมูลระบบต่างๆ
export interface SystemInfo {
  has_system: boolean;
  quantity: string | null;
  details: string | null;
}

export interface Step6FormInput {
  // ข้อมูลอินเตอร์เน็ต
  has_internet: boolean;
  internet_provider: string | null;
  internet_remarks: string | null;

  // ระบบ E-gate
  egate_system: SystemInfo;

  // ระบบกล้องวงจรปิด CCTV
  cctv_system: SystemInfo;

  // ระบบตาชั่ง
  scale_system: SystemInfo;
}

// Type สำหรับ Step7 - ข้อมูลพนักงาน
export interface StaffGenderCount {
  female_count: string | null;
  male_count: string | null;
}

export interface SalaryRange {
  min_salary: string | null;
  max_salary: string | null;
  currency: string | null;
}

export interface LaoStaffInfo {
  local_province: StaffGenderCount; // คนลาว (มาจากเมืองหรือแขวงที่โครงการขึ้นกับ)
  other_province: StaffGenderCount; // คนลาว (มาจากเมืองหรือแขวงอื่น)
  salary: SalaryRange;
}

export interface ForeignStaffInfo {
  staff_count: StaffGenderCount;
  salary: SalaryRange;
}

export interface StaffCategory {
  category_name: string;
  lao_staff: LaoStaffInfo;
  foreign_staff: ForeignStaffInfo;
}

export interface Step7FormInput {
  staff_categories: StaffCategory[];
}
