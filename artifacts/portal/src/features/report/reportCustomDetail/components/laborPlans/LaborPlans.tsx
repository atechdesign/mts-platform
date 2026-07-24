"use client";

import { generateId } from "@/shared/utils/generateId";

import EditPlan from "@/features/report/reportCustom/components/step5/EditPlan";
import InsertPlan from "@/features/report/reportCustom/components/step5/InsertPlan";
import TablePlan from "@/features/report/reportCustom/components/step5/TablePlan";
import { useReportStep5Form } from "@/features/report/reportCustom/hook/useReportStep5Form";
import { PlanData } from "@/features/report/reportCustom/types/planTypes";
import { checkRole } from "@/shared/hooks/global";
import {
  MonthlyReport,
  LaborPlan,
} from "@/shared/types/report/custom/reportCustom";
import { AddCircleOutline, CloseRounded } from "@mui/icons-material";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import { useEffect } from "react";

// Function to map LaborPlan to PlanData
const mapLaborPlanToPlanData = (laborPlans: LaborPlan[]): PlanData[] => {
  return laborPlans.map((item) => ({
    id: generateId(),
    name: item.category_name || "",
    // Lao Staff Info
    laoStaff: {
      localFemale:
        item.local_from_project_area?.female_count?.toString() || "0",
      localMale: item.local_from_project_area?.male_count?.toString() || "0",
      otherFemale: item.local_from_other_area?.female_count?.toString() || "0",
      otherMale: item.local_from_other_area?.male_count?.toString() || "0",
    },
    // Lao Salary Info
    laoSalary: {
      minSalary: {
        currency: item.local_salary?.min_salary_currency || "LAK",
        value: item.local_salary?.min_salary?.toString() || "0",
      },
      maxSalary: {
        currency: item.local_salary?.max_salary_currency || "LAK",
        value: item.local_salary?.max_salary?.toString() || "0",
      },
      avgSalary: {
        currency: item.local_salary?.average_salary_currency || "LAK",
        value: item.local_salary?.average_salary?.toString() || "0",
      },
    },
    // Foreign Staff Info
    foreignStaff: {
      female: item.foreign?.female_count?.toString() || "0",
      male: item.foreign?.male_count?.toString() || "0",
    },
    // Foreign Salary Info
    foreignSalary: {
      minSalary: {
        currency: item.foreign_salary?.min_salary_currency || "LAK",
        value: item.foreign_salary?.min_salary?.toString() || "0",
      },
      maxSalary: {
        currency: item.foreign_salary?.max_salary_currency || "LAK",
        value: item.foreign_salary?.max_salary?.toString() || "0",
      },
      avgSalary: {
        currency: item.foreign_salary?.average_salary_currency || "LAK",
        value: item.foreign_salary?.average_salary?.toString() || "0",
      },
    },
  }));
};

export default function LaborPlans({
  dataDetail,
}: Readonly<{
  dataDetail: MonthlyReport | null;
}>) {
  const {
    planList,
    setPlanList,
    setSelectedPlan,
    setOpenDialogEdit,
    setOpenDialog,
    addPlanApi,
    deletePlanApi,
    updatePlanApi,
    openDialog,
    openDialogEdit,
    selectedPlan,
  } = useReportStep5Form();

  useEffect(() => {
    if (dataDetail?.step5?.labor_plans) {
      const mappedData = mapLaborPlanToPlanData(dataDetail.step5.labor_plans);
      setPlanList(mappedData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataDetail]);

  const handleEditPlan = (plan: PlanData) => {
    setSelectedPlan(plan);
    setOpenDialogEdit(true);
  };

  return (
    <div>
      <div className="flex flex-col md:flex-row gap-2 md:gap-0 items-start md:items-center justify-between mb-3">
        <h4 className="text-[#202020] text-lg md:text-xl !font-bold">
          ແຜນການໃຊ້ແຮງງານ ແລະ ການໃຊ້ຈ່າຍຄ່າແຮງງານ
        </h4>
        {checkRole(dataDetail?.status || "", "PENDING") && (
          <Button
            variant="outlined"
            disableElevation
            color="primary"
            startIcon={<AddCircleOutline />}
            className="!rounded-[12px] !w-full md:!w-auto"
            type="button"
            onClick={() => setOpenDialog(true)}
          >
            ເພີ່ມລາຍການແຜນການໃຊ້ແຮງງານ
          </Button>
        )}
      </div>
      <TablePlan
        data={planList}
        onDelete={deletePlanApi}
        onEdit={handleEditPlan}
        isAction={!checkRole(dataDetail?.status || "", "PENDING")}
      />
      {/* dialog insert  */}
      <Dialog
        open={openDialog}
        onClose={() => setOpenDialog(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle className="!font-bold flex items-center justify-between">
          ເພີ່ມແຜນການໃຊ້ແຮງງານ
          <IconButton
            onClick={() => setOpenDialog(false)}
            data-testid="close-dialog"
            size="small"
            className="!h-10 !w-10 !rounded-xl !p-0"
          >
            <div className="h-10 w-10 border-[#FFECEC] border text-red-500 rounded-xl flex items-center justify-center cursor-pointer">
              <CloseRounded />
            </div>
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <InsertPlan
            onClose={() => setOpenDialog(false)}
            onSave={addPlanApi}
          />
        </DialogContent>
      </Dialog>
      {/* dialog edit  */}
      <Dialog
        open={openDialogEdit}
        onClose={() => {
          setOpenDialogEdit(false);
          setSelectedPlan(null);
        }}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle className="!font-bold flex items-center justify-between">
          ແກ້ໄຂແຜນການໃຊ້ແຮງງານ
          <IconButton
            onClick={() => {
              setOpenDialogEdit(false);
              setSelectedPlan(null);
            }}
            data-testid="close-dialog"
            size="small"
            className="!h-10 !w-10 !rounded-xl !p-0"
          >
            <div className="h-10 w-10 border-[#FFECEC] border text-red-500 rounded-xl flex items-center justify-center cursor-pointer">
              <CloseRounded />
            </div>
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <EditPlan
            initialData={selectedPlan}
            onClose={() => {
              setOpenDialogEdit(false);
              setSelectedPlan(null);
            }}
            onSave={updatePlanApi}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
