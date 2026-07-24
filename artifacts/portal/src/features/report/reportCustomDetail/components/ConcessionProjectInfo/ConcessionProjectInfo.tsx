"use client";

import { EditOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import { MonthlyReport } from "@/shared/types/report/custom/reportCustom";
import { useEffect } from "react";
import { checkRole, formatDateTime, formatNumber } from "@/shared/hooks/global";
import EditConcessionProjectDialog from "./EditConcessionProjectDialog";
import useConcession from "./hook/useConcession";

export default function ConcessionProjectInfo({
  dataDetail,
}: Readonly<{ dataDetail: MonthlyReport | null }>) {
  const {
    info,
    openDialog,
    handleCloseDialog,
    handleSave,
    setInfo,
    setOpenDialog,
  } = useConcession();
  useEffect(() => {
    if (dataDetail) {
      setInfo(dataDetail?.step1?.concession_project);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataDetail]);

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-[#202020] text-lg md:text-xl !font-bold">
          ຂໍ້ມູນໂຄງການສຳປະທານ
        </h4>
        {checkRole(dataDetail?.status || "", "PENDING") && (
          <Button
            size="small"
            variant="outlined"
            startIcon={<EditOutlined />}
            className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white"
            onClick={() => setOpenDialog(true)}
          >
            ແກ້ໄຂ
          </Button>
        )}
      </div>
      <div className="border border-[#DEDDFF] rounded-[12px] p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <p className="text-sm text-[#616161] mb-1">ເລກທີໂຄງການສຳປະທານ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.project_number || "-"}
            </p>
          </div>
          {/* ຊື່ໂຄງການສຳປະທານ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">ຊື່ໂຄງການສຳປະທານ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.project_name || "-"}
            </p>
          </div>
          {/* ຂະໜາດເນື້ອທີ່ສຳປະທານ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">ຂະໜາດເນື້ອທີ່ສຳປະທານ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.area_size ? formatNumber(info.area_size) : "-"}
            </p>
          </div>
          {/* ໄລຍະເວລາຂອງໂຄງການ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">ໄລຍະເວລາຂອງໂຄງການ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {formatDateTime(info?.project_start_date || "") || "-"} -{" "}
              {formatDateTime(info?.project_end_date || "") || "-"}
            </p>
          </div>
          {/* ທີ່ຕັ້ງໂຄງການສຳປະທານ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">ທີ່ຕັ້ງໂຄງການສຳປະທານ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.project_location || "-"}
            </p>
          </div>
          {/* ປະເພດຂອງໂຄງການ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">ປະເພດຂອງໂຄງການ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.project_type || "-"}
            </p>
          </div>
          {/* ຂັ້ນຕອນຂອງໂຄງການ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">ຂັ້ນຕອນຂອງໂຄງການ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.project_stage || "-"}
            </p>
          </div>
        </div>
      </div>
      {/* Edit Dialog */}
      <EditConcessionProjectDialog
        open={openDialog}
        onClose={handleCloseDialog}
        data={info}
        onSave={handleSave}
      />
    </section>
  );
}
