import { ReportInfo } from "@/shared/types/report/custom/reportCustom";
import { useState } from "react";
import { reportInfoService } from "../service/reportInfoService";
import { useParams } from "next/navigation";
export default function useReportInfo() {
  const [info, setInfo] = useState<ReportInfo | null>(null);
  const [openDialog, setOpenDialog] = useState(false);
  const [loading, setLoading] = useState(false);
  const params = useParams();

  const handleCloseDialog = () => {
    setOpenDialog(false);
  };

  const handleSave = async (data: ReportInfo) => {
    try {
      setLoading(true);
      const body = {
        section: "report_info",
        data: {
          report_info: {
            report_title: data.report_title,
            report_start_date: data.report_start_date,
            report_end_date: data.report_end_date,
            project_expression: data.project_expression,
          },
        },
      };
      await reportInfoService.updateReportInfo(body, params.id as string);
      setInfo(data);
      setLoading(false);
    } catch (error) {
      console.log(error);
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
