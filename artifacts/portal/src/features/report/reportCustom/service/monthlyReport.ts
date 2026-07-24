import ApiBaseAdmin from "@/shared/services/ApiClient";

export const monthlyReportService = {
  async getListMonthlyReport(params: any): Promise<any> {
    return await ApiBaseAdmin.get("/api/v1/monthly-reports", params);
  },
};
