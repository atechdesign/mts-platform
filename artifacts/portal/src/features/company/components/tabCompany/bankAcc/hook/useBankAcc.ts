import { useAppSelector } from "@/shared/store/index";
import { DataFormBankAcc } from "../type";
import { updateCompanyInfo } from "@/features/company/service/companyService";
export const useBankAcc = () => {
  const { dataUser } = useAppSelector((state) => state.global);
  const updateBankAcc = async (
    data: DataFormBankAcc,
    index: string,
    type: string,
  ) => {
    try {
      const body = {
        section: type,
        index: index,
        data: {
          bank_name: data.bankName,
          account_type: data.accountType,
          account_name: data.accountName,
          currency: data.currency,
          account_number: data.accountNumber,
        },
      };
      await updateCompanyInfo(body, dataUser?.company_detail?.id || "");
    } catch (err) {
      console.log(err);
    }
  };
  return {
    updateBankAcc,
  };
};
