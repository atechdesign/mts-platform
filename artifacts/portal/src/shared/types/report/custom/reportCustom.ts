export interface CardReportCustom {
  title: string;
  count: number;
  icon: React.ReactNode;
  className: string;
}

export interface MonthlyReport {
  id: string;
  track_id: string;
  document_number: string;
  document_hash: string;
  step1: Step1;
  step2: Step2;
  step3: Step3;
  step4: Step4;
  step5: Step5;
  step6: Step6;
  request_status: string;
  status: string;
  status_updated_at: string;
  created_at: string;
  updated_at: string;
  reject_reason: string;
  decision_reason: string;
  workflow_steps: WorkflowStep[];
  pdf_path: string;
}
export interface WorkflowStep {
  actor_id: string;
  actor_name: string;
  action: string;
  action_label: string;
  timestamp: string;
  is_current: boolean;
  profile_img: string;
}
export interface WorkflowStep {
  actor_id: string;
  actor_name: string;
  action: string;
  action_label: string;
  timestamp: string;
  is_current: boolean;
}

export interface Step1 {
  report_info: ReportInfo;
  concession_project: ConcessionProject;
  budget: Budget;
}

export interface Budget {
  currency: string;
  monthly_budget: number;
  planned_budget: number;
  actual_budget: number;
  variance: number;
}

export interface ConcessionProject {
  project_number: string;
  project_name: string;
  area_size: number;
  project_start_date: string;
  project_end_date: string;
  project_location: string;
  project_type: string;
  project_stage: string;
}

export interface ReportInfo {
  report_title: string;
  report_start_date: string;
  report_end_date: string;
  project_expression: string;
}

export interface Step2 {
  mining_info: MiningInfo;
  mining_area: MiningArea;
  mined_minerals: MinedMineral[];
  produced_minerals: MinedMineral[];
}

export interface MinedMineral {
  mineral_type: string;
  unit: string;
  planned: Actual;
  actual: Actual;
  comparison: Actual;
}

export interface Actual {
  quantity: number;
  value_lak: number;
  value_thb: number;
  value_usd: number;
}

export interface MiningArea {
  total_area: number;
  total_zones: number;
  completed_area: number;
  completed_zones: number;
  restored_area: number;
  restored_zones: number;
  remaining_area: number;
  remaining_zones: number;
}

export interface MiningInfo {
  average_quality: string;
  cumulative_volume: number;
  actual_mined_volume: number;
  remaining_volume: number;
}

export interface Step3 {
  domestic_sales: MinedMineral[];
  export_sales: ExportSale[];
}

export interface ExportSale {
  mineral_type: string;
  unit: string;
  planned: Actual;
  actual: Actual;
  comparison: Actual;
  continent: string;
  country: string;
  warehouse_stock: string;
}

export interface Step4 {
  obligations: Obligation[];
}

export interface Obligation {
  beneficiary: string;
  obligation_items: ObligationItem[];
}

export interface ObligationItem {
  description: string;
  location: string;
  monthly_payment: MonthlyPayment;
  non_payment: NonPayment;
}

export interface MonthlyPayment {
  value_lak: number;
  value_thb: number;
  value_usd: number;
  invoice_number: string;
  invoice_date: string;
}

export interface NonPayment {
  info: string;
  remark: string;
}

export interface Step5 {
  labor_plans: LaborPlan[];
}

export interface LaborPlan {
  category_name: string;
  local_from_project_area: Foreign;
  local_from_other_area: Foreign;
  local_salary: Salary;
  foreign: Foreign;
  foreign_salary: Salary;
}

export interface Foreign {
  female_count: number;
  male_count: number;
}

export interface Salary {
  min_salary_currency: string;
  min_salary: number;
  max_salary_currency: string;
  max_salary: number;
  average_salary_currency: string;
  average_salary: number;
}

export interface Step6 {
  environmental_incidents: Incidents;
  accident_incidents: Incidents;
  suggestions: string;
}

export interface Incidents {
  event: string;
  count: number;
  location: string;
  incident_date: string;
  impact: string;
  resolution: string;
}
