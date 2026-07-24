import {
  ConcessionProjectData,
  FormData as InvestmentInfo,
  MiningAreaData,
} from "../type/concessionType";
import { updateCompanyInfo } from "@/features/company/service/companyService";
import { useAppSelector } from "@/shared/store/index";
export const useConcession = () => {
  const { dataUser } = useAppSelector((state) => state.global);
  const id = dataUser?.company_detail?.id || "";

  const updateInvestmentInfo = async (data: InvestmentInfo) => {
    try {
      const body = {
        section: "step3_investment_info",
        index: "0",
        data: {
          investment_form: data.investment_form,
          registered_capital_currency: data.registered_capital_currency,
          registered_capital: data.registered_capital,
          business_type: data.business_type,
          shareholders: data.shareholders,
          investment_value_currency: data.investment_value_currency,
          investment_value: Number.parseInt(data.investment_value),
          investment_permit_number: data.investment_permit_number,
          investment_permit_date: data.investment_permit_date,
          investment_permit_expiry_date: "",
          valid_period: data.valid_period,
        },
      };
      const res = await updateCompanyInfo(body, id);
      return res;
    } catch (error) {
      console.log(error);
    }
  };

  const updateConcessionProject = async (data: ConcessionProjectData) => {
    try {
      const body = {
        section: "step3_contract_project",
        index: "",
        data: {
          contract_project_number: data.contract_project_number,
          contract_project_name: data.contract_project_name,
          mineral_type: data.mineral_type,
          contract_area: data.contract_area,
          project_start_date: data.project_start_date,
          project_end_date: data.project_end_date,
          project_location: data.project_location,
          location_details: data.location_details,
          related_documents: [],
        },
      };
      await updateCompanyInfo(body, id);
    } catch (error) {
      console.log(error);
    }
  };

  const updateMiningArea = async (data: MiningAreaData, index: string) => {
    try {
      const body = {
        section: "step3_mining_areas",
        index: index,
        data: {
          mining_area_name: data.mining_area_name,
          mining_area_type: data.mining_area_type,
          mining_area_location: data.mining_area_location,
          mining_area_position: data.mining_area_position,
          mining_area_size: data.mining_area_size,
          mineral_volume: data.mineral_volume,
          ownership_type: data.ownership_type,
          related_documents: data.related_documents || [],
        },
      };
      await updateCompanyInfo(body, id);
    } catch (error) {
      console.log(error);
    }
  };

  return {
    updateInvestmentInfo,
    updateConcessionProject,
    updateMiningArea,
  };
};
