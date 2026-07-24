import axios from "@/shared/services/ApiClient";
export const reportInfoService = {
  async updateReportInfo(data: any, id: string) {
    const response = await axios.patch(
      `/api/v1/monthly-reports/${id}/sections`,
      data
    );
    return response;
  },
};
