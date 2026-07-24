export interface CompanyData {
  regis_request: RegisRequest;
  company_verification: CompanyVerification;
}
export interface RegisRequest {
  id: string;
  track_id: string;
  business_id: string;
  enterprise_number: string;
  company_name: string;
  registered_by: string;
  registered_date: string;
  status: string;
  tax_information_number: string;
  tax_registration_date: string;
  tax_status: string;
  vat_status: string;
  address: string;
  phone_of_business: string;
  email_of_business: string;
  logo_company: string;
  business_id_img: string;
  first_name_of_owner: string;
  last_name_of_owner: string;
  phone_of_owner: string;
  address_of_owner: string;
  identify_type: "IDCard";
  identify_code: string;
  identify_regis: string;
  identify_exp: string;
  identify_img: string;
  identify_with_person_img: string;
  verify_type: string;
  verify_email: boolean;
  verify_phone: boolean;
  request_status: string;
  approve_comment: string;
  created_at: string;
  updated_at: string;
}

// Approval Types
export type ApprovalStatus = "APPROVED" | "PENDING" | "REJECTED";

export interface ApprovedBy {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: string;
}

export interface ApprovalInfo {
  status: ApprovalStatus;
  approved_by: ApprovedBy;
  approved_at: string;
  comment: string;
}

export type IndexedApproval = Record<string, ApprovalInfo>;

export interface SectionApprovals {
  // Step 2
  step2_headquarters?: ApprovalInfo;
  step2_local_office?: ApprovalInfo;
  step2_bank_accounts?: IndexedApproval;
  step2_guarantee_accounts?: IndexedApproval;
  // Step 3
  step3_investment_info?: ApprovalInfo;
  step3_contract_project?: ApprovalInfo;
  step3_mining_areas?: IndexedApproval;
  // Step 4
  step4_investment_permit_document?: ApprovalInfo;
  step4_contract_project_document?: ApprovalInfo;
  step4_import_export_registration?: ApprovalInfo;
  step4_import_export_account_document?: ApprovalInfo;
  step4_annual_tax_certificate?: ApprovalInfo;
  step4_exploration_contract?: ApprovalInfo;
  step4_exploration_survey_contract?: ApprovalInfo;
  step4_development_contract?: ApprovalInfo;
  step4_development_obligations?: ApprovalInfo;
  step4_social_development_fund?: ApprovalInfo;
  step4_local_development_fund?: ApprovalInfo;
  step4_project_management_fund?: ApprovalInfo;
  step4_staff_development_fund?: ApprovalInfo;
  step4_environmental_protection_fund?: ApprovalInfo;
  step4_mining_permit?: ApprovalInfo;
  step4_processing_permit?: ApprovalInfo;
  step4_mineral_trading_permit?: ApprovalInfo;
  step4_feasibility_study?: ApprovalInfo;
  step4_esia?: ApprovalInfo;
  // Step 5
  step5_machinery?: IndexedApproval;
  // Step 6
  step6_internet?: ApprovalInfo;
  step6_egate?: ApprovalInfo;
  step6_cctv?: ApprovalInfo;
  step6_scale?: ApprovalInfo;
  // Step 7
  step7_management_staff?: ApprovalInfo;
  step7_professional_staff?: ApprovalInfo;
  step7_workers?: ApprovalInfo;
  step7_daily_workers?: ApprovalInfo;
}

export interface CompanyVerification {
  id: string;
  track_id: string;
  step1: CompanyStep1;
  step2: CompanyStep2;
  step3: CompanyStep3;
  step4: { [key: string]: CompanyStep4 };
  step5: CompanyStep5;
  step6: CompanyStep6;
  step7: CompanyStep7;
  request_status: string;
  status: string;
  status_updated_at: Date;
  approve_comment: string;
  created_at: Date;
  updated_at: Date;
  section_approvals?: SectionApprovals;
}

export interface CompanyStep1 {
  user_types: string[];
}

export interface CompanyStep2 {
  headquarters_address: string;
  website: string;
  contact_phone: string;
  email: string;
  headquarters_location_address: string;
  headquarters_location_lat: number;
  headquarters_location_long: number;
  local_office_name: string;
  local_office_address: string;
  local_office_phone: string;
  local_office_email: string;
  local_office_location_address: string;
  local_office_location_lat: number;
  local_office_location_long: number;
  bank_accounts: BankAccount[];
  guarantee_accounts: BankAccount[];
}

export interface BankAccount {
  id: string;
  bank_name: string;
  account_type: string;
  account_name: string;
  currency: string;
  account_number: string;
  status: string;
}

export interface CompanyStep3 {
  investment_form: string;
  registered_capital_currency: string;
  registered_capital: string;
  business_type: string;
  shareholders: Shareholder[];
  investment_value_currency: string;
  investment_value: number;
  investment_permit_number: string;
  investment_permit_date: Date;
  investment_permit_expiry_date: Date;
  valid_period: string;
  contract_project_number: string;
  contract_project_name: string;
  mineral_type: string;
  contract_area: string;
  project_start_date: Date;
  project_end_date: Date;
  project_location: string;
  location_details: Array<number[]>;
  mining_areas: MiningArea[];
  related_documents: string[];
}

export interface MiningArea {
  mining_area_name: string;
  mining_area_type: string;
  mining_area_location: string;
  mining_area_position: string;
  mining_area_size: string;
  mineral_volume: string;
  ownership_type: string;
  status: string;
  related_documents: string[];
}

export interface Shareholder {
  country: string;
  share_percent: number;
}

export interface CompanyStep4 {
  document_number: string;
  issue_date: string;
  expiry_date?: string;
  document_file: string;
  status: string;
}

export interface CompanyStep5 {
  machinery: Machinery[];
}

export interface Machinery {
  machinery_name: string;
  machinery_brand: string;
  model: string;
  production_year: string;
  serial_number: string;
  image_file: string;
  related_documents: string[];
  status: string;
}

export interface CompanyStep6 {
  internet: Internet;
  egate: Cctv;
  cctv: Cctv;
  scale: Cctv;
}

export interface Cctv {
  has_equipment: boolean;
  count: string;
  details: string;
  status: string;
}

export interface Internet {
  has_equipment: boolean;
  service_provider: string;
  notes: string;
  status: string;
}

export interface CompanyStep7 {
  management_staff: DailyWorkers;
  professional_staff: DailyWorkers;
  workers: DailyWorkers;
  daily_workers: DailyWorkers;
}

export interface DailyWorkers {
  local_from_project_area_female: number;
  local_from_project_area_male: number;
  local_from_other_area_female: number;
  local_from_other_area_male: number;
  local_min_salary: number;
  local_max_salary: number;
  foreign_female: number;
  foreign_male: number;
  foreign_min_salary: number;
  foreign_max_salary: number;
  local_min_salary_currency: string;
  local_max_salary_currency: string;
  local_salary_average_currency: string;
  foreign_min_salary_currency: string;
  foreign_max_salary_currency: string;
  foreign_salary_average_currency: string;
}
