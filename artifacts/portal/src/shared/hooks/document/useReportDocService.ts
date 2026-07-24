import axios from "@/shared/services/ApiClient";
export const reportDocumentService = {
  async getDocumentById(id: string): Promise<any> {
    return await axios.get(`/api/v1/monthly-reports/hash/${id}`);
  },
};
