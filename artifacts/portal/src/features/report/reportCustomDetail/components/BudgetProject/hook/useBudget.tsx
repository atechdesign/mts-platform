import { Budget } from "@/shared/types/report/custom/reportCustom";
import { useState } from "react";
import { monthlyDetailService } from "../../../service/monthlyDetailService";
import { useParams } from "next/navigation";

export default function useBudget() {
  const [info, setInfo] = useState<Budget | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const params = useParams();
  const handleCloseDialog = () => {
    setOpenDialog(false);
  };

  const handleSave = async (data: Budget) => {
    setInfo(data);
    setOpenDialog(false);
    try {
      const body = {
        section: "budget",
        data: {
          budget: {
            ...data,
          },
        },
      };
      await monthlyDetailService.updateMonthlyReportInfo(
        params.id as string,
        body
      );
    } catch (error) {
      console.log(error);
    }
  };

  return {
    info,
    setInfo,
    openDialog,
    setOpenDialog,
    handleCloseDialog,
    handleSave,
  };
}
