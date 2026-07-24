export interface MonthlyReport {
  id: string;
  track_id: string;
  report_info: {
    report_title: string;
    report_start_date: string;
    report_end_date: string;
    project_expression: string;
  };
  request_status: "PENDING" | "APPROVED" | "REJECTED";
  status: "PENDING" | "APPROVED" | "REJECTED";
  status_updated_at: string;
  created_at: string;
  updated_at: string;
}
