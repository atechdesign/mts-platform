import { useState, useCallback } from "react";
import { generateId } from "@/shared/utils/generateId";
import { PlanData, PlanFormData } from "../types/planTypes";
import { notification } from "@/shared/hooks/global";
import { useReportCustomForm } from "../hook/reportCustomForm";
import { useAppDispatch, useAppSelector } from "@/shared/store/index";
import { setReportStep5Data } from "@/shared/store/reports/custom";
import { monthlyDetailService } from "../../reportCustomDetail/service/monthlyDetailService";
import { useParams } from "next/navigation";

export const useReportStep5Form = () => {
  const dispatch = useAppDispatch();
  const { reportStep5Data } = useAppSelector((state) => state.customReport);
  const { nextStep } = useReportCustomForm();
  const [openDialog, setOpenDialog] = useState(false);
  const [openDialogEdit, setOpenDialogEdit] = useState(false);
  const [planList, setPlanList] = useState<PlanData[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<PlanData | null>(null);
  const params = useParams();

  // Add plan to list
  const addPlan = useCallback((data: PlanFormData) => {
    const newPlan: PlanData = {
      ...data,
      id: generateId(),
    };
    setPlanList((prev) => [...prev, newPlan]);
    setOpenDialog(false);
  }, []);

  const addPlanApi = (data: PlanFormData) => {
    try {
      const newPlan: PlanData = {
        ...data,
        id: generateId(),
      };
      setPlanList((prev) => [...prev, newPlan]);
      setOpenDialog(false);
      const body = {
        section: "labor_plans",
        index: planList.length,
        data: {
          labor_plans: {
            category_name: data.name,
            local_from_project_area: {
              female_count: Number.parseInt(data.laoStaff.localFemale),
              male_count: Number.parseInt(data.laoStaff.localMale),
            },
            local_from_other_area: {
              female_count: Number.parseInt(data.laoStaff.otherFemale),
              male_count: Number.parseInt(data.laoStaff.otherMale),
            },
            local_salary: {
              min_salary_currency: data?.laoSalary?.minSalary?.currency || "",
              min_salary: Number.parseInt(
                data?.laoSalary?.minSalary?.value || "0"
              ),
              max_salary_currency: data?.laoSalary?.maxSalary?.currency || "",
              max_salary: Number.parseInt(
                data?.laoSalary?.maxSalary?.value || "0"
              ),
              average_salary_currency:
                data?.laoSalary?.avgSalary?.currency || "",
              average_salary: Number.parseInt(
                data?.laoSalary?.avgSalary?.value || "0"
              ),
            },
            foreign: {
              female_count: Number.parseInt(data.foreignStaff.female),
              male_count: Number.parseInt(data.foreignStaff.male),
            },
            foreign_salary: {
              min_salary_currency:
                data?.foreignSalary?.minSalary?.currency || "",
              min_salary: Number.parseInt(
                data?.foreignSalary?.minSalary?.value || "0"
              ),
              max_salary_currency:
                data?.foreignSalary?.maxSalary?.currency || "",
              max_salary: Number.parseInt(
                data?.foreignSalary?.maxSalary?.value || "0"
              ),
              average_salary_currency:
                data?.foreignSalary?.avgSalary?.currency || "",
              average_salary: Number.parseInt(
                data?.foreignSalary?.avgSalary?.value || "0"
              ),
            },
          },
        },
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
    } catch (e) {
      console.log(e);
    }
  };

  // Delete plan from list
  const deletePlan = useCallback((id: string) => {
    setPlanList((prev) => prev.filter((item) => item.id !== id));
  }, []);
  const deletePlanApi = (id: string) => {
    setPlanList((prev) => prev.filter((item) => item.id !== id));
    try {
      const body = {
        section: "labor_plans",
        index: planList.findIndex((item) => item.id === id),
        action: "remove",
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
    } catch (e) {
      console.log(e);
    }
  };

  // Update plan in list
  const updatePlan = useCallback((data: PlanData) => {
    setPlanList((prev) =>
      prev.map((item) => (item.id === data.id ? data : item))
    );
    setOpenDialogEdit(false);
    setSelectedPlan(null);
  }, []);
  const updatePlanApi = (data: PlanData) => {
    setPlanList((prev) =>
      prev.map((item) => (item.id === data.id ? data : item))
    );
    setOpenDialogEdit(false);
    setSelectedPlan(null);
    try {
      const index = planList.findIndex((item) => item.id === data.id);
      const body = {
        section: "labor_plans",
        index: index,
        data: {
          labor_plans: {
            category_name: data.name,
            local_from_project_area: {
              female_count: Number.parseInt(data.laoStaff.localFemale),
              male_count: Number.parseInt(data.laoStaff.localMale),
            },
            local_from_other_area: {
              female_count: Number.parseInt(data.laoStaff.otherFemale),
              male_count: Number.parseInt(data.laoStaff.otherMale),
            },
            local_salary: {
              min_salary_currency: data?.laoSalary?.minSalary?.currency || "",
              min_salary: Number.parseInt(
                data?.laoSalary?.minSalary?.value || "0"
              ),
              max_salary_currency: data?.laoSalary?.maxSalary?.currency || "",
              max_salary: Number.parseInt(
                data?.laoSalary?.maxSalary?.value || "0"
              ),
              average_salary_currency:
                data?.laoSalary?.avgSalary?.currency || "",
              average_salary: Number.parseInt(
                data?.laoSalary?.avgSalary?.value || "0"
              ),
            },
            foreign: {
              female_count: Number.parseInt(data.foreignStaff.female),
              male_count: Number.parseInt(data.foreignStaff.male),
            },
            foreign_salary: {
              min_salary_currency:
                data?.foreignSalary?.minSalary?.currency || "",
              min_salary: Number.parseInt(
                data?.foreignSalary?.minSalary?.value || "0"
              ),
              max_salary_currency:
                data?.foreignSalary?.maxSalary?.currency || "",
              max_salary: Number.parseInt(
                data?.foreignSalary?.maxSalary?.value || "0"
              ),
              average_salary_currency:
                data?.foreignSalary?.avgSalary?.currency || "",
              average_salary: Number.parseInt(
                data?.foreignSalary?.avgSalary?.value || "0"
              ),
            },
          },
        },
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
    } catch (e) {
      console.log(e);
    }
  };

  const onSubmit = () => {
    if (!planList?.length) {
      return notification("warning", "ກະລຸນາເພີ່ມແຜນການໃຊ້ແຮງງານ", null);
    }
    dispatch(setReportStep5Data(planList));
    nextStep(5);
  };

  const onSaveDraft = () => {
    dispatch(setReportStep5Data(planList));
    notification("success", "ບັນທຶກສຳເລັດ", null);
  };
  const getDataReportStep5 = () => {
    if (reportStep5Data?.length) {
      setPlanList(reportStep5Data);
    }
  };

  return {
    openDialog,
    openDialogEdit,
    setOpenDialog,
    setOpenDialogEdit,
    planList,
    setPlanList,
    addPlan,
    deletePlan,
    updatePlan,
    selectedPlan,
    setSelectedPlan,
    onSubmit,
    onSaveDraft,
    getDataReportStep5,
    updatePlanApi,
    addPlanApi,
    deletePlanApi,
  };
};
