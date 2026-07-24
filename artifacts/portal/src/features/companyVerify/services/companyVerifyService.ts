import ApiBaseAdmin from "@/shared/services/ApiBaseAdmin";

export const companyVerifyService = {
  async submitCompanyVerify(data: FormData): Promise<any> {
    return await ApiBaseAdmin.postFormData(
      "/api/v1/admin/company-verifications",
      data
    );
  },
};
