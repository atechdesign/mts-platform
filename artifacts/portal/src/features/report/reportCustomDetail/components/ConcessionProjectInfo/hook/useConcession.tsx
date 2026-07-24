import { ConcessionProject } from "@/shared/types/report/custom/reportCustom";
import { useState } from "react";
import { monthlyDetailService } from "../../../service/monthlyDetailService";
import { useParams } from "next/navigation";

export default function useConcession() {
  const params = useParams();
  const [info, setInfo] = useState<ConcessionProject | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleCloseDialog = () => {
    setOpenDialog(false);
  };

  const handleSave = (data: ConcessionProject) => {
    setInfo(data);
    setLoading(true);
    try {
      console.log(data);
      const body = {
        section: "concession_project",
        data: {
          concession_project: {
            ...data,
          },
        },
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
      setLoading(false);
    } catch {
      setLoading(false);
    }
  };
  return {
    info,
    setInfo,
    openDialog,
    setOpenDialog,
    handleCloseDialog,
    handleSave,
    loading,
  };
}
