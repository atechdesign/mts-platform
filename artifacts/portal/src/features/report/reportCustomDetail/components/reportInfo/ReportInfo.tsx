"use client";

import {
  checkRole,
  formatDateTime,
  getColorStatus,
  getTextStatus,
} from "@/shared/hooks/global";
import { EditOutlined } from "@mui/icons-material";
import { Button, Chip } from "@mui/material";
import { MonthlyReport } from "@/shared/types/report/custom/reportCustom";
import { useEffect } from "react";
import useReportInfo from "./hook/useReportInfo";
import EditReportInfoDialog from "./EditReportInfoDialog";

export default function ReportInfo({
  dataDetail,
}: Readonly<{ dataDetail: MonthlyReport | null }>) {
  const {
    info,
    openDialog,
    loading,
    handleCloseDialog,
    handleSave,
    setInfo,
    setOpenDialog,
  } = useReportInfo();

  useEffect(() => {
    if (dataDetail) {
      setInfo(dataDetail?.step1?.report_info);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataDetail]);

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-[#202020] text-lg md:text-xl !font-bold">
          ຂໍ້ມູນລາຍງານ
        </h4>
        {checkRole(dataDetail?.status || "", "PENDING") && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<EditOutlined />}
            className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white"
            onClick={() => setOpenDialog(true)}
            disabled={loading}
          >
            ແກ້ໄຂ
          </Button>
        )}
      </div>
      <div className="border border-[#DEDDFF] bg-[#F8FAFF] rounded-[12px] p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <p className="text-sm text-[#616161] mb-1">ຫົວຂໍ້ການລາຍງານ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.report_title || "-"}
            </p>
          </div>
          <div>
            <p className="text-sm text-[#616161] mb-1">ຊ່ວງໄລຍະເວລາການລາຍງານ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {formatDateTime(info?.report_start_date || "") || "-"} -{" "}
              {formatDateTime(info?.report_end_date || "") || "-"}
            </p>
          </div>
          {/* ການສະແດງອອກຂອງໂຄງການ */}
          <div className="md:col-span-2">
            <p className="text-sm text-[#616161] mb-1">ການສະແດງອອກຂອງໂຄງການ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.project_expression || "-"}
            </p>
          </div>
          {/* ວັນທີສ້າງລາຍງານ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">ວັນທີສ້າງລາຍງານ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {formatDateTime(dataDetail?.created_at || "") || "-"}
            </p>
          </div>
          {/* ສະຖານະການລາຍງານ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">ສະຖານະການລາຍງານ</p>
            <Chip
              size="small"
              className={`${getColorStatus(dataDetail?.status || "")} !rounded-[12px]`}
              label={getTextStatus(dataDetail?.status || "")}
            />
          </div>
        </div>
      </div>
      {/* Edit Dialog */}
      <EditReportInfoDialog
        open={openDialog}
        onClose={handleCloseDialog}
        data={info}
        onSave={handleSave}
      />
    </section>
  );
}
