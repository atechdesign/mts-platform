import ApiBaseAdmin from "@/shared/services/ApiClient";

export const customReportService = {
  async submitCustomReport(data: any): Promise<any> {
    return await ApiBaseAdmin.post("/api/v1/monthly-reports", data);
  },
};
