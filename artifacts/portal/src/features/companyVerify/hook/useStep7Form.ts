import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Step7FormInput } from "@/shared/types/companyVerify";
import { companyVerifyService } from "../services/companyVerifyService";
import {
  step7Schema,
  step7DefaultValues,
  STAFF_CATEGORIES,
} from "../schemas/step7Schema";
import { useCompanyVerify } from "./useCompanyVerify";
import {
  useAppDispatch,
  useAppSelector,
  setSelectType,
  setDataStep2,
  setDataStep3,
  setDataStep4,
  setDataStep5,
  setDataStep6,
  setDataStep7,
} from "@/shared/store";
import { notification } from "@/shared/hooks/global";
import { useState } from "react";
import {
  clearAllFilesFromIndexedDB,
  useFileStorage,
} from "@/shared/hooks/useVerifyFileStorage";
import { clearAllFilesFromIndexedDB2 } from "@/shared/lib/indexedDB";
import { useStep3Form } from "./useStep3Form";
import { useStep4Form } from "./useStep4Form";
import { useStep5Form } from "./useStep5Form";

export const useStep7Form = () => {
  const dispatch = useAppDispatch();
  const {
    selectType,
    dataStep2,
    dataStep3,
    dataStep4,
    dataStep5,
    dataStep6,
    dataStep7,
  } = useAppSelector((state) => state.companyVerify);
  const [loading, setLoading] = useState(false);
  const { nextStep } = useCompanyVerify();

  // Form setup
  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<Step7FormInput>({
    resolver: yupResolver(step7Schema) as never,
    defaultValues: step7DefaultValues,
    mode: "onBlur",
  });

  // Get data from store
  const getDataStep7 = () => {
    if (dataStep7) {
      reset({ ...dataStep7 });
    }
  };
  const { listType } = useCompanyVerify();
  // Get files from indexedDB setp 2
  const { getFilesFromIndexedDB, documentBusines, mineral_stockyardsFiles } =
    useStep3Form();
  // Get files from indexedDB setp 3
  const {
    loadStep4FilesFromIndexedDB,
    setDataListFileTag1,
    listFileTag1,
    setDataListFileTag2,
    listFileTag2,
    setDataListFileTag3,
    listFileTag3,
  } = useStep4Form();

  // Get files from indexedDB step 5
  const { clearMiningMachineFromIndexedDB } = useFileStorage();
  const { getDataStep5, machineDocuments, machineImages } = useStep5Form();

  // Form submit handler
  const onSubmit = async (data: Step7FormInput) => {
    try {
      setLoading(true);
      const bodyStep1 = {
        user_types:
          listType
            .filter((type) => selectType.includes(type.value))
            .map((type) => type.label) || [],
      };
      //  convert "17.97422443807038, 102.62817136162118" to [17.97422443807038, 102.62817136162118]
      const [lat, long] = dataStep2?.map_location
        ? dataStep2.map_location
            .split(",")
            .map((coord) => Number.parseFloat(coord.trim()))
        : [0, 0];
      const [localLat, localLong] = dataStep2?.local_offices?.[0]?.map_location
        ? dataStep2.local_offices[0].map_location
            .split(",")
            .map((coord) => Number.parseFloat(coord.trim()))
        : [0, 0];
      // susscus
      const bodyStep2 = {
        headquarters_address: dataStep2?.headquarters_address,
        website: dataStep2?.website,
        contact_phone: `${dataStep2?.country_code}${dataStep2?.phone}`,
        email: dataStep2?.email,
        headquarters_location: {
          address: dataStep2?.headquarters_address || "",
          lat: lat || 0,
          long: long || 0,
        },
        local_office_name: dataStep2?.local_offices?.[0]?.office_name || "",
        local_office_address: dataStep2?.local_offices?.[0]?.address || "",
        local_office_phone: `${dataStep2?.local_offices?.[0]?.country_code || ""}${
          dataStep2?.local_offices?.[0]?.phone || ""
        }`,
        local_office_email: dataStep2?.local_offices?.[0]?.email || "",
        local_office_location: {
          address: dataStep2?.local_offices?.[0]?.address || "",
          lat: localLat || 0,
          long: localLong || 0,
        },
        bank_accounts:
          dataStep2?.import_export_accounts.map((acc) => ({
            bank_name: acc.bank_name || "",
            account_type: acc?.account_type || "",
            account_name: acc?.account_name || "",
            currency: acc?.currency || "",
            account_number: acc?.account_number || "",
          })) || [],
        guarantee_account:
          dataStep2?.guarantee_accounts.map((acc) => ({
            bank_name: acc.bank_name || "",
            account_type: acc?.account_type || "",
            account_name: acc?.account_name || "",
            currency: acc?.currency || "",
            account_number: acc?.account_number || "",
          })) || [],
      };
      const bodyStep3 = {
        investment_info: {
          investment_form: dataStep3?.investment_form,
          registered_capital_currency: dataStep3?.registered_capital_currency,
          registered_capital: dataStep3?.registered_capital,
          business_type: dataStep3?.mineral_type,
          shareholders: [
            {
              country: dataStep3?.shareholder_country_1,
              share_percent: dataStep3?.shareholder_percentage_1 || 0,
            },
            {
              country: dataStep3?.shareholder_country_2,
              share_percent: dataStep3?.shareholder_percentage_2 || 0,
            },
          ],
          investment_value_currency: dataStep3?.investment_value_currency,
          investment_value: String(dataStep3?.investment_value),
          investment_permit_number: dataStep3?.investment_license_no,
          investment_permit_date: dataStep3?.investment_license_date,
          investment_permit_expiry_date: new Date(),
          valid_period: dataStep3?.project_phase,
        },
        contract_project: {
          contract_project_number: dataStep3?.concession_project_no,
          contract_project_name: dataStep3?.concession_project_name,
          mineral_type: dataStep3?.mineral_type,
          contract_area: dataStep3?.concession_area,
          project_start_date: dataStep3?.project_start_date,
          project_end_date: dataStep3?.project_end_date,
          project_location: dataStep3?.concession_location,
          location_details:
            dataStep3?.concession_polygon_coordinates.map((coord) => [
              coord.lng,
              coord.lat,
            ]) || [],
          related_documents: [],
        },
        mining_areas:
          dataStep3?.mineral_stockyards?.map((stockyard) => ({
            mining_area_name: stockyard?.stockyard_name,
            mining_area_type: stockyard?.stockyard_type,
            mining_area_location: stockyard?.stockyard_location,
            mining_area_position: stockyard?.stockyard_address,
            mining_area_size: stockyard?.stockyard_area,
            mineral_volume: stockyard?.stockyard_capacity,
            ownership_type: stockyard?.ownership_type,
            related_documents: [],
          })) || [],
      };
      const bodyStep4 = {
        investment_permit_document: {
          document_number: dataStep4?.category1?.investment_permit?.document_no,
          issue_date: dataStep4?.category1?.investment_permit?.issue_date,
          expiry_date: dataStep4?.category1?.investment_permit?.expiry_date,
          document_file: "",
        },
        contract_project_document: {
          document_number:
            dataStep4?.category1?.concession_project?.document_no,
          issue_date: dataStep4?.category1?.concession_project?.issue_date,
          expiry_date: dataStep4?.category1?.concession_project?.expiry_date,
          document_file: "",
        },
        import_export_registration: {
          document_number:
            dataStep4?.category1?.import_export_certificate?.document_no,
          issue_date:
            dataStep4?.category1?.import_export_certificate?.issue_date,
          expiry_date:
            dataStep4?.category1?.import_export_certificate?.expiry_date,
          document_file: "",
        },
        import_export_account_document: {
          document_number:
            dataStep4?.category1?.bank_account_certificate?.document_no,
          issue_date:
            dataStep4?.category1?.bank_account_certificate?.issue_date,
          expiry_date:
            dataStep4?.category1?.bank_account_certificate?.expiry_date,
          document_file: "",
        },
        annual_tax_certificate: {
          document_number:
            dataStep4?.category1?.annual_tax_certificate?.document_no,
          issue_date: dataStep4?.category1?.annual_tax_certificate?.issue_date,
          expiry_date:
            dataStep4?.category1?.annual_tax_certificate?.expiry_date,
          document_file: "",
        },
        exploration_contract: {
          document_number:
            dataStep4?.category2?.exploration_contract?.document_no,
          issue_date: dataStep4?.category2?.exploration_contract?.issue_date,
          expiry_date: dataStep4?.category2?.exploration_contract?.expiry_date,
          document_file: "",
        },
        exploration_survey_contract: {
          document_number:
            dataStep4?.category2?.exploration_concession?.document_no,
          issue_date: dataStep4?.category2?.exploration_concession?.issue_date,
          expiry_date:
            dataStep4?.category2?.exploration_concession?.expiry_date,
          document_file: "",
        },
        development_contract: {
          document_number:
            dataStep4?.category3?.mine_development_concession?.document_no,
          issue_date:
            dataStep4?.category3?.mine_development_concession?.issue_date,
          expiry_date:
            dataStep4?.category3?.mine_development_concession?.expiry_date,
          document_file: "",
        },
        development_obligations: {
          currency:
            dataStep4?.category3?.mine_development_concession?.concession_fee
              ?.currency || "LAK",
          value:
            dataStep4?.category3?.mine_development_concession?.concession_fee
              ?.amount || 0,
          payment_terms:
            dataStep4?.category3?.mine_development_concession?.concession_fee
              ?.payment_condition || "",
          payment_due_date:
            dataStep4?.category3?.mine_development_concession?.concession_fee
              ?.payment_date || new Date().toISOString(),
        },
        social_development_fund: {
          currency:
            dataStep4?.category3?.mine_development_concession
              ?.social_development_fund?.currency || "LAK",
          value:
            dataStep4?.category3?.mine_development_concession
              ?.social_development_fund?.amount || 0,
          payment_terms:
            dataStep4?.category3?.mine_development_concession
              ?.social_development_fund?.payment_condition || "",
          payment_due_date:
            dataStep4?.category3?.mine_development_concession
              ?.social_development_fund?.payment_date ||
            new Date().toISOString(),
        },
        local_development_fund: {
          currency:
            dataStep4?.category3?.mine_development_concession
              ?.local_development_fund?.currency || "LAK",
          value:
            dataStep4?.category3?.mine_development_concession
              ?.local_development_fund?.amount || 0,
          payment_terms:
            dataStep4?.category3?.mine_development_concession
              ?.local_development_fund?.payment_condition || "",
          payment_due_date:
            dataStep4?.category3?.mine_development_concession
              ?.local_development_fund?.payment_date ||
            new Date().toISOString(),
        },
        project_management_fund: {
          currency:
            dataStep4?.category3?.mine_development_concession
              ?.project_management_fund?.currency || "LAK",
          value:
            dataStep4?.category3?.mine_development_concession
              ?.project_management_fund?.amount || 0,
          payment_terms:
            dataStep4?.category3?.mine_development_concession
              ?.project_management_fund?.payment_condition || "",
          payment_due_date:
            dataStep4?.category3?.mine_development_concession
              ?.project_management_fund?.payment_date ||
            new Date().toISOString(),
        },
        staff_development_fund: {
          currency:
            dataStep4?.category3?.mine_development_concession
              ?.staff_training_fund?.currency || "LAK",
          value:
            dataStep4?.category3?.mine_development_concession
              ?.staff_training_fund?.amount || 0,
          payment_terms:
            dataStep4?.category3?.mine_development_concession
              ?.staff_training_fund?.payment_condition || "",
          payment_due_date:
            dataStep4?.category3?.mine_development_concession
              ?.staff_training_fund?.payment_date || new Date().toISOString(),
        },
        environmental_protection_fund: {
          currency:
            dataStep4?.category3?.mine_development_concession
              ?.environmental_protection_fund?.currency || "LAK",
          value:
            dataStep4?.category3?.mine_development_concession
              ?.environmental_protection_fund?.amount || 0,
          payment_terms:
            dataStep4?.category3?.mine_development_concession
              ?.environmental_protection_fund?.payment_condition || "",
          payment_due_date:
            dataStep4?.category3?.mine_development_concession
              ?.environmental_protection_fund?.payment_date ||
            new Date().toISOString(),
        },
        mining_permit: {
          document_number: dataStep4?.category3?.mining_permit?.document_no,
          issue_date:
            dataStep4?.category3?.mining_permit?.issue_date ||
            new Date().toISOString(),
          expiry_date:
            dataStep4?.category3?.mining_permit?.expiry_date ||
            new Date().toISOString(),
          document_file: "",
        },
        processing_permit: {
          document_number: dataStep4?.category3?.processing_permit?.document_no,
          issue_date:
            dataStep4?.category3?.processing_permit?.issue_date ||
            new Date().toISOString(),
          expiry_date:
            dataStep4?.category3?.processing_permit?.expiry_date ||
            new Date().toISOString(),
          document_file: "",
        },
        mineral_trading_permit: {
          document_number: dataStep4?.category3?.trading_permit?.document_no,
          issue_date:
            dataStep4?.category3?.trading_permit?.issue_date ||
            new Date().toISOString(),
          expiry_date:
            dataStep4?.category3?.trading_permit?.expiry_date ||
            new Date().toISOString(),
          document_file: "",
        },
        feasibility_study: {
          document_number: dataStep4?.category3?.feasibility_study?.document_no,
          issue_date:
            dataStep4?.category3?.feasibility_study?.issue_date ||
            new Date().toISOString(),
          expiry_date:
            dataStep4?.category3?.feasibility_study?.expiry_date ||
            new Date().toISOString(),
          document_file: "",
        },
        esia: {
          document_number: dataStep4?.category3?.esia?.document_no,
          issue_date:
            dataStep4?.category3?.esia?.issue_date || new Date().toISOString(),
          expiry_date:
            dataStep4?.category3?.esia?.expiry_date || new Date().toISOString(),
          document_file: "",
        },
      };
      const bodyStep5 = {
        machinery:
          dataStep5?.mining_machines.map((machine) => ({
            machinery_name: machine.machine_name || "",
            machinery_brand: machine.machine_brand || "",
            model: machine.machine_model || "",
            production_year: machine.manufacture_year || "",
            serial_number: machine.machine_number || "",
            image_file: "",
            related_documents: [],
          })) || [],
      };
      const bodyStep6 = {
        internet: {
          has_internet: dataStep6?.has_internet || false,
          service_provider: dataStep6?.internet_provider || "",
          notes: dataStep6?.internet_remarks || "",
        },
        egate: {
          has_egate: dataStep6?.egate_system?.has_system || false,
          count: dataStep6?.egate_system?.quantity || "0",
          details: dataStep6?.egate_system?.details || "",
        },
        cctv: {
          has_cctv: dataStep6?.cctv_system?.has_system || false,
          count: dataStep6?.cctv_system?.quantity || "0",
          details: dataStep6?.cctv_system?.details || "",
        },
        scale: {
          has_scale: dataStep6?.scale_system?.has_system || false,
          count: dataStep6?.scale_system?.quantity || "0",
          details: dataStep6?.scale_system?.details || "",
        },
      };
      // susscus
      const bodyStep7 = {
        management_staff: {
          local_from_project_area_female:
            data?.staff_categories?.[0]?.lao_staff?.local_province
              ?.female_count || 0,
          local_from_project_area_male:
            data?.staff_categories?.[0]?.lao_staff?.local_province
              ?.male_count || 0,
          local_from_other_area_female:
            data?.staff_categories?.[0]?.lao_staff?.other_province
              ?.female_count || 0,
          local_from_other_area_male:
            data?.staff_categories?.[0]?.lao_staff?.other_province
              ?.male_count || 0,
          local_min_salary:
            data?.staff_categories?.[0]?.lao_staff?.salary?.min_salary || 0,
          local_max_salary:
            data?.staff_categories?.[0]?.lao_staff?.salary?.max_salary || 0,
          foreign_female:
            data?.staff_categories?.[0]?.foreign_staff?.staff_count
              ?.female_count || 0,
          foreign_male:
            data?.staff_categories?.[0]?.foreign_staff?.staff_count
              ?.male_count || 0,
          foreign_min_salary:
            data?.staff_categories?.[0]?.foreign_staff?.salary?.min_salary || 0,
          foreign_max_salary:
            data?.staff_categories?.[0]?.foreign_staff?.salary?.max_salary || 0,
        },
        professional_staff: {
          local_from_project_area_female:
            data?.staff_categories?.[1]?.lao_staff?.local_province
              ?.female_count || 0,
          local_from_project_area_male:
            data?.staff_categories?.[1]?.lao_staff?.local_province
              ?.male_count || 0,
          local_from_other_area_female:
            data?.staff_categories?.[1]?.lao_staff?.other_province
              ?.female_count || 0,
          local_from_other_area_male:
            data?.staff_categories?.[1]?.lao_staff?.other_province
              ?.male_count || 0,
          local_min_salary:
            data?.staff_categories?.[1]?.lao_staff?.salary?.min_salary || 0,
          local_max_salary:
            data?.staff_categories?.[1]?.lao_staff?.salary?.max_salary || 0,
          foreign_female:
            data?.staff_categories?.[1]?.foreign_staff?.staff_count
              ?.female_count || 0,
          foreign_male:
            data?.staff_categories?.[1]?.foreign_staff?.staff_count
              ?.male_count || 0,
          foreign_min_salary:
            data?.staff_categories?.[1]?.foreign_staff?.salary?.min_salary || 0,
          foreign_max_salary:
            data?.staff_categories?.[1]?.foreign_staff?.salary?.max_salary || 0,
        },
        workers: {
          local_from_project_area_female:
            data?.staff_categories?.[2]?.lao_staff?.local_province
              ?.female_count || 0,
          local_from_project_area_male:
            data?.staff_categories?.[2]?.lao_staff?.local_province
              ?.male_count || 0,
          local_from_other_area_female:
            data?.staff_categories?.[2]?.lao_staff?.other_province
              ?.female_count || 0,
          local_from_other_area_male:
            data?.staff_categories?.[2]?.lao_staff?.other_province
              ?.male_count || 0,
          local_min_salary:
            data?.staff_categories?.[2]?.lao_staff?.salary?.min_salary || 0,
          local_max_salary:
            data?.staff_categories?.[2]?.lao_staff?.salary?.max_salary || 0,
          foreign_female:
            data?.staff_categories?.[2]?.foreign_staff?.staff_count
              ?.female_count || 0,
          foreign_male:
            data?.staff_categories?.[2]?.foreign_staff?.staff_count
              ?.male_count || 0,
          foreign_min_salary:
            data?.staff_categories?.[2]?.foreign_staff?.salary?.min_salary || 0,
          foreign_max_salary:
            data?.staff_categories?.[2]?.foreign_staff?.salary?.max_salary || 0,
        },
        daily_workers: {
          local_from_project_area_female:
            data?.staff_categories?.[3]?.lao_staff?.local_province
              ?.female_count || 0,
          local_from_project_area_male:
            data?.staff_categories?.[3]?.lao_staff?.local_province
              ?.male_count || 0,
          local_from_other_area_female:
            data?.staff_categories?.[3]?.lao_staff?.other_province
              ?.female_count || 0,
          local_from_other_area_male:
            data?.staff_categories?.[3]?.lao_staff?.other_province
              ?.male_count || 0,
          local_min_salary:
            data?.staff_categories?.[3]?.lao_staff?.salary?.min_salary || 0,
          local_max_salary:
            data?.staff_categories?.[3]?.lao_staff?.salary?.max_salary || 0,
          foreign_female:
            data?.staff_categories?.[3]?.foreign_staff?.staff_count
              ?.female_count || 0,
          foreign_male:
            data?.staff_categories?.[3]?.foreign_staff?.staff_count
              ?.male_count || 0,
          foreign_min_salary:
            data?.staff_categories?.[3]?.foreign_staff?.salary?.min_salary || 0,
          foreign_max_salary:
            data?.staff_categories?.[3]?.foreign_staff?.salary?.max_salary || 0,
        },
      };

      const formdata = new FormData();
      formdata.append("track_id", "");
      formdata.append("step1", JSON.stringify(bodyStep1));
      formdata.append("step2", JSON.stringify(bodyStep2));
      formdata.append("step3", JSON.stringify(bodyStep3));
      formdata.append("step4", JSON.stringify(bodyStep4));
      formdata.append("step5", JSON.stringify(bodyStep5));
      formdata.append("step6", JSON.stringify(bodyStep6));
      formdata.append("step7", JSON.stringify(bodyStep7));
      if (documentBusines?.length !== 0) {
        documentBusines.forEach((item) => {
          formdata.append("contract_project_related_documents", item?.file);
        });
      }
      if (mineral_stockyardsFiles?.length !== 0) {
        mineral_stockyardsFiles.forEach((item) => {
          item?.forEach((file) => {
            formdata.append("mining_area_documents", file?.file);
          });
        });
      }
      const docFieldMap = [
        { key: "doc1", field: "investment_permit_document" },
        { key: "doc2", field: "contract_project_document" },
        { key: "doc3", field: "import_export_registration" },
        { key: "doc4", field: "import_export_account_document" },
        { key: "doc5", field: "annual_tax_certificate" },
      ] as const;

      docFieldMap.forEach(({ key, field }) => {
        listFileTag1[key]?.forEach((item) =>
          formdata.append(field, item || "")
        );
      });
      const docFieldMap2 = [
        { key: "doc1", field: "exploration_contract" },
        { key: "doc2", field: "exploration_survey_contract" },
      ] as const;

      docFieldMap2.forEach(({ key, field }) => {
        listFileTag2[key]?.forEach((item) =>
          formdata.append(field, item || "")
        );
      });

      const docFieldMap3 = [
        { key: "doc1", field: "mine_development_concession" },
        { key: "doc2", field: "mining_permit" },
        { key: "doc3", field: "processing_permit" },
        { key: "doc4", field: "trading_permit" },
        { key: "doc5", field: "feasibility_study" },
        { key: "doc6", field: "esia" },
      ] as const;

      docFieldMap3.forEach(({ key, field }) => {
        listFileTag3[key]?.forEach((item) =>
          formdata.append(field, item || "")
        );
      });

      // Append machinery files from step 5 IndexedDB
      machineImages.forEach((image, idx) => {
        if (image?.file) {
          formdata.append("machinery_image", image.file);
          machineDocuments?.[idx]?.forEach((doc) => {
            if (doc?.file) {
              formdata.append("machinery_documents", doc.file);
            }
          });
        }
      });

      dispatch(setDataStep7(data));
      await companyVerifyService.submitCompanyVerify(formdata);
      setLoading(false);
      notification("success", "ບັນທຶກຂໍ້ມູນສຳເລັດ", null);
      dispatch(setSelectType([]));
      dispatch(setDataStep2(null));
      dispatch(setDataStep3(null));
      dispatch(setDataStep4(null));
      dispatch(setDataStep5(null));
      dispatch(setDataStep6(null));
      dispatch(setDataStep7(null));
      await clearAllFilesFromIndexedDB();
      await clearMiningMachineFromIndexedDB();
      await clearAllFilesFromIndexedDB2();
      nextStep(7);
    } catch (err: any) {
      setLoading(false);
      console.log(err);
      notification("error", err.error || "ບັນທຶກຂໍ້ມູນບໍ່ສຳເລັດ", null);
    }
  };

  return {
    getDataStep7,
    loading,
    // Form
    control,
    handleSubmit,
    errors,
    onSubmit,
    // Constants
    STAFF_CATEGORIES,
    // get file step2
    getFilesFromIndexedDB,
    // get file step3
    loadStep4FilesFromIndexedDB,
    setDataListFileTag1,
    setDataListFileTag2,
    setDataListFileTag3,
    // get file step5
    getDataStep5,
  };
};
