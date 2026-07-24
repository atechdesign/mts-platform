import axios from "@/shared/services/ApiClient";

export const digitalService = {
  async getDigitalMapArea(id: string): Promise<any[]> {
    return await axios.get(`/api/v1/company-verifications/location-details`, {
      company_detail_id: id,
    });
  },
};
