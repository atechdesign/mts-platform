import axios from "@/shared/services/ApiClient";

export const getApiCompanyData = {
  async getDataCompany(): Promise<any> {
    return await axios.get("/api/v1/my-company-verifications");
  },
};

export const updateCompanyInfo = async (data: any, id: string) => {
  return await axios.patch(
    `/api/v1/company-verifications/${id}/sections/resubmit`,
    data,
  );
};
