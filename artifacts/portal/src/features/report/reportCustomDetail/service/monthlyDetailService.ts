import axios from "@/shared/services/ApiClient";

export const monthlyDetailService = {
  async getMonthlyReportDetail(id: string): Promise<any> {
    return await axios.get(`/api/v1/monthly-reports/${id}`);
  },
  async cancelMonthlyReport(id: string): Promise<any> {
    return await axios.patch(`/api/v1/monthly-reports/${id}/cancel`, {
      reason: "Report cancelled by company request",
    });
  },
  // delete monthly report
  async deleteMonthlyReport(id: string): Promise<any> {
    return await axios.delete(`/api/v1/monthly-reports/${id}`);
  },
  // approval monthly report
  async approvalMonthlyReport(id: string): Promise<any> {
    return await axios.patch(`/api/v1/monthly-reports/${id}/approve`);
  },
  // rejectMonthlyReport
  async rejectMonthlyReport(id: string, reason: string): Promise<any> {
    return await axios.patch(`/api/v1/monthly-reports/${id}/reject`, {
      reason,
    });
  },
  // update monthly report info
  async updateMonthlyReportInfo(id: string, data: any): Promise<any> {
    return await axios.patch(`/api/v1/monthly-reports/${id}/sections`, data);
  },
};
