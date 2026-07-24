"use client";

import {
  AddCircleOutline,
  CloseRounded,
  EastOutlined,
  SaveAsOutlined,
  WestOutlined,
} from "@mui/icons-material";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import { useReportCustomForm } from "../hook/reportCustomForm";
import { useReportStep5Form } from "../hook/useReportStep5Form";
import InsertPlan from "./step5/InsertPlan";
import EditPlan from "./step5/EditPlan";
import TablePlan from "./step5/TablePlan";
import { useEffect } from "react";
export default function ReportStep5() {
  const { nextStep } = useReportCustomForm();
  const {
    openDialog,
    openDialogEdit,
    setOpenDialog,
    setOpenDialogEdit,
    planList,
    addPlan,
    deletePlan,
    updatePlan,
    selectedPlan,
    setSelectedPlan,
    onSubmit,
    getDataReportStep5,
    onSaveDraft,
  } = useReportStep5Form();
  useEffect(() => {
    getDataReportStep5();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <div className="p-4 md:p-6 bg-white rounded-[12px] shadow-register">
        <div className="flex flex-col md:flex-row md:justify-between gap-2 md:gap-0 md:items-center mb-4">
          <h4 className="text-md md:text-xl font-bold mb-2">
            ຂໍ້ມູນການໃຊ້ແຮງງານ ແລະ ການໃຊ້ຈ່າຍຄ່າແຮງງານ
          </h4>
          <Button
            variant="outlined"
            disableElevation
            color="primary"
            startIcon={<AddCircleOutline />}
            className="!rounded-[12px] !w-full md:!w-auto"
            type="button"
            onClick={() => setOpenDialog(true)}
          >
            ເພີ່ມແຜນການໃຊ້ແຮງງານ
          </Button>
        </div>
        <div>
          <TablePlan
            data={planList}
            onDelete={deletePlan}
            onEdit={(plan) => {
              setSelectedPlan(plan);
              setOpenDialogEdit(true);
            }}
          />
        </div>
      </div>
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
        <DialogContent className="!px-2 md:!px-4">
          <InsertPlan onClose={() => setOpenDialog(false)} onSave={addPlan} />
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
            onSave={updatePlan}
          />
        </DialogContent>
      </Dialog>
      {/* action buttons */}
      <div className="flex justify-between items-center mt-6 pb-40">
        <Button
          variant="outlined"
          disableElevation
          size="small"
          aria-label="close"
          className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF]"
          data-testid="close-step-button"
          startIcon={<WestOutlined />}
          type="button"
          onClick={() => nextStep(3)}
        >
          ຍົກເລີກ
        </Button>
        <div className="flex items-center gap-4">
          <Button
            variant="outlined"
            disableElevation
            size="small"
            aria-label="close"
            className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF]"
            data-testid="save-draft-button"
            startIcon={<SaveAsOutlined />}
            type="button"
            onClick={onSaveDraft}
          >
            ບັນທຶກສະບັບຮ່າງ
          </Button>
          <Button
            variant="contained"
            color="primary"
            disableElevation
            size="small"
            aria-label="next-step"
            data-testid="next-step"
            className="!rounded-[12px]"
            endIcon={<EastOutlined />}
            onClick={onSubmit}
          >
            ດຳເນີນການຕໍ່
          </Button>
        </div>
      </div>
    </div>
  );
}
