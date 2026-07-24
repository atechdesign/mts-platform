import { DataFormEditOffice } from "../type/type";
import { useAppSelector } from "@/shared/store/index";
import { updateCompanyInfo } from "@/features/company/service/companyService";
export const useCompanyaddress = () => {
  const { dataUser } = useAppSelector((state) => state.global);
  const updateOfficeHead = async (data: DataFormEditOffice) => {
    try {
      const body = {
        section: "step2_headquarters",
        index: "",
        data: {
          headquarters_address: data?.address,
          website: data?.website,
          contact_phone: data?.phone,
          email: data?.email,
          headquarters_location: {
            address: data?.address,
            lat: data?.lat,
            long: data?.lng,
          },
        },
      };
      await updateCompanyInfo(body, dataUser?.company_detail?.id || "");
    } catch (err) {
      console.log(err);
    }
  };
  const updateOfficeLocal = async (data: DataFormEditOffice) => {
    try {
      const body = {
        section: "step2_local_office",
        index: "",
        data: {
          local_office_name: data?.officeName,
          local_office_address: data?.address,
          local_office_phone: data?.phone,
          local_office_email: data?.email,
          local_office_location: {
            address: data?.address,
            lat: data?.lat,
            long: data?.lng,
          },
        },
      };
      await updateCompanyInfo(body, dataUser?.company_detail?.id || "");
    } catch (err) {
      console.log(err);
    }
  };
  return {
    updateOfficeHead,
    updateOfficeLocal,
  };
};
