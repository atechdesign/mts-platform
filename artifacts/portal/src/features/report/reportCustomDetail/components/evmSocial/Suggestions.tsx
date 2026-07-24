import { EditOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import { MonthlyReport } from "@/shared/types/report/custom/reportCustom";
import { useEffect, useState } from "react";
import EditSuggestionsDialog from "./EditSuggestionsDialog";
import { checkRole } from "@/shared/hooks/global";
import { monthlyDetailService } from "../../service/monthlyDetailService";
import { useParams } from "next/navigation";

export default function Suggestions({
  dataDetail,
}: Readonly<{ dataDetail: MonthlyReport | null }>) {
  const [dataInfo, setDataInfo] = useState<string | null>(
    dataDetail?.step6?.suggestions || ""
  );
  const [openEditDialog, setOpenEditDialog] = useState(false);
  const params = useParams();

  const handleSave = async (value: string) => {
    setDataInfo(value);
    try {
      const body = {
        section: "suggestions",
        data: {
          suggestions: value,
        },
      };
      await monthlyDetailService.updateMonthlyReportInfo(
        params.id as string,
        body
      );
    } catch (e) {
      console.log(e);
    }
  };

  useEffect(() => {
    setDataInfo(dataDetail?.step6?.suggestions || "");
  }, [dataDetail]);

  return (
    <div>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-[#202020] text-lg md:text-xl !font-bold mb-3">
          ຂໍ້ສະເໜີອື່ນໆ
        </h4>
        {checkRole(dataDetail?.status || "", "PENDING") && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<EditOutlined />}
            className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white"
            onClick={() => setOpenEditDialog(true)}
          >
            ແກ້ໄຂ
          </Button>
        )}
      </div>
      <div className="border border-[#DEDDFF] rounded-[12px] p-4">
        <p className="text-sm text-[#616161] mb-1">ຂໍ້ສະເໜີ</p>
        <p className="text-sm !font-bold text-[#202020]">{dataInfo || "-"}</p>
      </div>

      <EditSuggestionsDialog
        open={openEditDialog}
        onClose={() => setOpenEditDialog(false)}
        data={dataInfo}
        onSave={handleSave}
      />
    </div>
  );
}
