import { MiningInfo } from "@/shared/types/report/custom/reportCustom";
import { useState } from "react";
import { monthlyDetailService } from "@/features/report/reportCustomDetail/service/monthlyDetailService";
import { useParams } from "next/navigation";

export default function useExplorationDetail() {
  const [info, setInfo] = useState<MiningInfo | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const params = useParams();

  const handleCloseDialog = () => {
    setOpenDialog(false);
  };

  const handleSave = async (data: MiningInfo) => {
    setInfo(data);
    setOpenDialog(false);
    try {
      const body = {
        section: "mining_info",
        data: {
          mining_info: {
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
