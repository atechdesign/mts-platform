import { dialogConfirm, notification } from "@/shared/hooks/global";
import { useAppSelector, useAppDispatch } from "@/shared/store/index";
import { setCompanyData } from "@/shared/store/company";
import { useRegister } from "@/features/register/hooks/useRegister";
import { registerService } from "@/features/register/services/registerService";
import { getApiCompanyData } from "@/features/company/service/companyService";

export const useCompanyInfo = () => {
  const dispatch = useAppDispatch();
  const { companyData } = useAppSelector((state) => state.company);
  const { dataUser } = useAppSelector((state) => state.global);
  const { companyInfo, setCompanyInfo } = useRegister();
  //   bank account
  const handleCloseEdit = (onClose: () => void) => {
    onClose();
  };
  const handleDelete = async (onClose: () => void) => {
    const s = await dialogConfirm("ທ່ານຕ້ອງການລົບບັນຊີນີ້ບໍ?", null, null);
    if (!s) return;
    onClose();
  };

  const getDataCompanyID = async () => {
    try {
      const { data } = await registerService.getBusinessDetail({
        business_id: dataUser?.company_detail?.business_id || "",
      });
      if (
        data?.data?.GetEnterpriseRecordResult?.publicEnterpriseRecord
          ?.enterpriseId?._text
      ) {
        setCompanyInfo(data?.data?.GetEnterpriseRecordResult);
      }
    } catch {}
  };

  const getCompanyData = async () => {
    try {
      if (companyData?.company_verification?.id) return;
      const rep = await getApiCompanyData.getDataCompany();
      if (rep) {
        dispatch(setCompanyData(rep));
      }
    } catch (error: any) {
      notification("error", error?.message, null);
    }
  };

  return {
    handleCloseEdit,
    handleDelete,
    companyData,
    dataUser,
    companyInfo,
    getDataCompanyID,
    getCompanyData,
  };
};
