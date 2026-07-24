import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  step6FormSchema,
  step6FormDefaultValues,
  Step6FormSchemaData,
} from "../schemas/step6FormSchema";
import { useAppDispatch, useAppSelector } from "@/shared/store/index";
import {
  setReportStep1Data,
  setReportStep2Data,
  setMineralList,
  setMineralProductionList,
  setSaleLocalList,
  setSaleExportList,
  setReportStep4Data,
  setReportStep5Data,
  setReportStep6Data,
} from "@/shared/store/reports/custom/index";
import { notification } from "@/shared/hooks/global";
import { customReportService } from "../service/rpcustomservice";
import { useReportCustomForm } from "./reportCustomForm";
import { useState } from "react";
export const useReportStep6Form = () => {
  const { nextStep } = useReportCustomForm();
  const dispatch = useAppDispatch();
  const {
    reportStep1Data,
    reportStep2Data,
    mineralList,
    mineralProductionList,
    saleLocalList,
    saleExportList,
    reportStep4Data,
    reportStep5Data,
    reportStep6Data,
  } = useAppSelector((state) => state.customReport);
  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
  } = useForm<Step6FormSchemaData>({
    resolver: yupResolver(step6FormSchema),
    defaultValues: step6FormDefaultValues,
    mode: "onBlur",
  });
  const [loading, setLoading] = useState(false);

  const onSubmit = async (data: Step6FormSchemaData) => {
    try {
      setLoading(true);
      const step1 = {
        report_info: {
          report_title: reportStep1Data?.report_title,
          report_start_date: reportStep1Data?.report_period_start,
          report_end_date: reportStep1Data?.report_period_end,
          project_expression: reportStep1Data?.project_description,
        },
        concession_project: {
          project_number: reportStep1Data?.concession_project_no,
          project_name: reportStep1Data?.concession_project_name,
          area_size: Number.parseInt(
            reportStep1Data?.concession_area_size || "0"
          ),
          project_start_date: reportStep1Data?.project_duration_start,
          project_end_date: reportStep1Data?.project_duration_end,
          project_location: reportStep1Data?.concession_location,
          project_type: reportStep1Data?.project_type,
          project_stage: reportStep1Data?.project_stage,
        },
        budget: {
          currency: reportStep1Data?.currency,
          monthly_budget: Number.parseInt(
            reportStep1Data?.budget_spent_this_month || "0"
          ),
          planned_budget: Number.parseInt(
            reportStep1Data?.planned_budget || "0"
          ),
          actual_budget: Number.parseInt(
            reportStep1Data?.actual_spending || "0"
          ),
          variance: Number.parseInt(reportStep1Data?.variance || "0"),
        },
      };
      const step2 = {
        mining_info: {
          average_quality: reportStep2Data?.mineral_quality,
          cumulative_volume: Number.parseInt(
            reportStep2Data?.total_accumulated_mineral || "0"
          ),
          actual_mined_volume: Number.parseInt(
            reportStep2Data?.total_actual_mined || "0"
          ),
          remaining_volume: Number.parseInt(
            reportStep2Data?.total_remaining_mineral || "0"
          ),
        },
        mining_area: {
          total_area: Number.parseInt(
            reportStep2Data?.total_mining_area || "0"
          ),
          total_zones: Number.parseInt(
            reportStep2Data?.total_mining_zones || "0"
          ),
          completed_area: Number.parseInt(
            reportStep2Data?.completed_mining_area || "0"
          ),
          completed_zones: Number.parseInt(
            reportStep2Data?.completed_mining_zones || "0"
          ),
          restored_area: Number.parseInt(reportStep2Data?.restored_area || "0"),
          restored_zones: Number.parseInt(
            reportStep2Data?.restored_zones || "0"
          ),
          remaining_area: Number.parseInt(
            reportStep2Data?.remaining_area || "0"
          ),
          remaining_zones: Number.parseInt(
            reportStep2Data?.remaining_zones || "0"
          ),
        },
        mined_minerals:
          mineralList.map((item) => ({
            mineral_type: item?.mineralType,
            unit: item?.unit,
            planned: {
              quantity: Number.parseInt(item?.planQuantity || "0"),
              value_lak: Number.parseInt(item?.planValueLAK || "0"),
              value_thb: Number.parseInt(item?.planValueTHB || "0"),
              value_usd: Number.parseInt(item?.planValueUSD || "0"),
            },
            actual: {
              quantity: Number.parseInt(item?.actualQuantity || "0"),
              value_lak: Number.parseInt(item?.actualValueLAK || "0"),
              value_thb: Number.parseInt(item?.actualValueTHB || "0"),
              value_usd: Number.parseInt(item?.actualValueUSD || "0"),
            },
            comparison: {
              quantity: Number.parseInt(item?.compareQuantity || "0"),
              value_lak: Number.parseInt(item?.compareValueLAK || "0"),
              value_thb: Number.parseInt(item?.compareValueTHB || "0"),
              value_usd: Number.parseInt(item?.compareValueUSD || "0"),
            },
          })) || [],
        produced_minerals:
          mineralProductionList.map((item) => ({
            mineral_type: item?.mineralType,
            unit: item?.unit,
            planned: {
              quantity: Number.parseInt(item?.planQuantity || "0"),
              value_lak: Number.parseInt(item?.planValueLAK || "0"),
              value_thb: Number.parseInt(item?.planValueTHB || "0"),
              value_usd: Number.parseInt(item?.planValueUSD || "0"),
            },
            actual: {
              quantity: Number.parseInt(item?.actualQuantity || "0"),
              value_lak: Number.parseInt(item?.actualValueLAK || "0"),
              value_thb: Number.parseInt(item?.actualValueTHB || "0"),
              value_usd: Number.parseInt(item?.actualValueUSD || "0"),
            },
            comparison: {
              quantity: Number.parseInt(item?.compareQuantity || "0"),
              value_lak: Number.parseInt(item?.compareValueLAK || "0"),
              value_thb: Number.parseInt(item?.compareValueTHB || "0"),
              value_usd: Number.parseInt(item?.compareValueUSD || "0"),
            },
          })) || [],
      };
      const step3 = {
        domestic_sales:
          saleLocalList.map((item) => ({
            mineral_type: item?.mineralType,
            unit: item?.unit,
            planned: {
              quantity: Number.parseInt(item?.planQuantity || "0"),
              value_lak: Number.parseInt(item?.planValueLAK || "0"),
              value_thb: Number.parseInt(item?.planValueTHB || "0"),
              value_usd: Number.parseInt(item?.planValueUSD || "0"),
            },
            actual: {
              quantity: Number.parseInt(item?.actualQuantity || "0"),
              value_lak: Number.parseInt(item?.actualValueLAK || "0"),
              value_thb: Number.parseInt(item?.actualValueTHB || "0"),
              value_usd: Number.parseInt(item?.actualValueUSD || "0"),
            },
            comparison: {
              quantity: Number.parseInt(item?.compareQuantity || "0"),
              value_lak: Number.parseInt(item?.compareValueLAK || "0"),
              value_thb: Number.parseInt(item?.compareValueTHB || "0"),
              value_usd: Number.parseInt(item?.compareValueUSD || "0"),
            },
          })) || [],
        export_sales:
          saleExportList.map((item) => ({
            mineral_type: item?.mineralType,
            unit: item?.unit,
            planned: {
              quantity: Number.parseInt(item?.planQuantity || "0"),
              value_lak: Number.parseInt(item?.planValueLAK || "0"),
              value_thb: Number.parseInt(item?.planValueTHB || "0"),
              value_usd: Number.parseInt(item?.planValueUSD || "0"),
            },
            actual: {
              quantity: Number.parseInt(item?.actualQuantity || "0"),
              value_lak: Number.parseInt(item?.actualValueLAK || "0"),
              value_thb: Number.parseInt(item?.actualValueTHB || "0"),
              value_usd: Number.parseInt(item?.actualValueUSD || "0"),
            },
            comparison: {
              quantity: Number.parseInt(item?.compareQuantity || "0"),
              value_lak: Number.parseInt(item?.compareValueLAK || "0"),
              value_thb: Number.parseInt(item?.compareValueTHB || "0"),
              value_usd: Number.parseInt(item?.compareValueUSD || "0"),
            },
            continent: item?.continent,
            country: item?.country,
            warehouse_stock: item?.mineralStock,
          })) || [],
      };
      const step4 = {
        obligations:
          reportStep4Data.map((item) => ({
            beneficiary: item?.receiver,
            obligation_items:
              item.obligations.map((elm) => ({
                description: elm?.description,
                location: elm?.location,
                monthly_payment: {
                  value_lak: Number.parseInt(elm?.valueLAK || "0"),
                  value_thb: Number.parseInt(elm?.valueTHB || "0"),
                  value_usd: Number.parseInt(elm?.valueUSD || "0"),
                  invoice_number: elm?.invoiceNumber,
                  invoice_date: elm?.invoiceDate,
                },
                non_payment: {
                  info: elm?.notPerformedInfo,
                  remark: elm?.note,
                },
              })) || [],
          })) || [],
      };
      const step5 = {
        labor_plans:
          reportStep5Data.map((item) => ({
            category_name: item?.name,
            local_from_project_area: {
              female_count: Number.parseInt(item?.laoStaff?.localFemale || "0"),
              male_count: Number.parseInt(item?.laoStaff?.localMale || "0"),
            },
            local_from_other_area: {
              female_count: Number.parseInt(item?.laoStaff?.otherFemale || "0"),
              male_count: Number.parseInt(item?.laoStaff?.otherMale || "0"),
            },
            local_salary: {
              min_salary_currency: item?.laoSalary?.minSalary?.currency,
              min_salary: Number.parseInt(
                item?.laoSalary?.minSalary?.value || "0"
              ),
              max_salary_currency: item?.laoSalary?.maxSalary?.currency,
              max_salary: Number.parseInt(
                item?.laoSalary?.maxSalary?.value || "0"
              ),
              average_salary_currency: item?.laoSalary?.avgSalary?.currency,
              average_salary: Number.parseInt(
                item?.laoSalary?.avgSalary?.value || "0"
              ),
            },
            foreign: {
              female_count: Number.parseInt(item?.foreignStaff?.female || "0"),
              male_count: Number.parseInt(item?.foreignStaff?.male || "0"),
            },
            foreign_salary: {
              min_salary_currency: item?.foreignSalary?.minSalary?.currency,
              min_salary: Number.parseInt(
                item?.foreignSalary?.minSalary?.value || "0"
              ),
              max_salary_currency: item?.foreignSalary?.maxSalary?.currency,
              max_salary: Number.parseInt(
                item?.foreignSalary?.maxSalary?.value || "0"
              ),
              average_salary_currency: item?.foreignSalary?.avgSalary?.currency,
              average_salary: Number.parseInt(
                item?.foreignSalary?.avgSalary?.value || "0"
              ),
            },
          })) || [],
      };
      const step6 = {
        environmental_incidents: {
          event: data?.environment?.event,
          count: Number.parseInt(data?.environment?.count || "0"),
          location: data?.environment?.location,
          incident_date: data?.environment?.date,
          impact: data?.environment?.impact,
          resolution: data?.environment?.solution,
        },
        accident_incidents: {
          event: data?.accident?.event,
          count: Number.parseInt(data?.accident?.count || "0"),
          location: data?.accident?.location,
          incident_date: data?.accident?.date,
          impact: data?.accident?.impact,
          resolution: data?.accident?.solution,
        },
        suggestions: data?.suggestion,
      };
      const body = {
        track_id: "",
        company_id: "",
        step1,
        step2,
        step3,
        step4,
        step5,
        step6,
      };
      await customReportService.submitCustomReport(body);
      setLoading(false);
      await notification("success", "ສ້າງລາຍງານສຳເລັດ", null);
      dispatch(setReportStep1Data(null));
      dispatch(setReportStep2Data(null));
      dispatch(setMineralList([]));
      dispatch(setMineralProductionList([]));
      dispatch(setSaleLocalList([]));
      dispatch(setSaleExportList([]));
      dispatch(setReportStep4Data([]));
      dispatch(setReportStep5Data([]));
      dispatch(setReportStep6Data(null));
      nextStep(6);
    } catch (e: any) {
      console.log(e);
      setLoading(false);
      notification("error", e?.message, null);
    }
  };

  const onSaveDraft = () => {
    dispatch(setReportStep6Data(watch()));
    notification("success", "ບັນທຶກສຳເລັດ", null);
  };
  const getDataReportStep6 = () => {
    if (reportStep6Data) {
      reset(reportStep6Data);
    }
  };
  return {
    control,
    handleSubmit,
    errors,
    onSubmit,
    onSaveDraft,
    getDataReportStep6,
    loading,
  };
};
