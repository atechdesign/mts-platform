"use client";

import { EditOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import { MonthlyReport } from "@/shared/types/report/custom/reportCustom";
import { useEffect } from "react";
import useExplorationDetail from "./hook/useExplorationDetail";
import EditExplorationDetailDialog from "./EditExplorationDetailDialog";
import { checkRole } from "@/shared/hooks/global";

export default function ExplorationDetail({
  dataDetail,
}: Readonly<{ dataDetail: MonthlyReport | null }>) {
  const {
    info,
    openDialog,
    handleCloseDialog,
    handleSave,
    setInfo,
    setOpenDialog,
  } = useExplorationDetail();

  useEffect(() => {
    if (dataDetail) {
      setInfo(dataDetail?.step2?.mining_info);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataDetail]);

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h6 className="text-[#202020] text-lg !font-bold">
          ລາຍລະອຽດການຂຸດຄົ້ນ
        </h6>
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
          <div>
            <p className="text-sm text-[#616161] mb-1">ຄຸນນະພາບແຮ່ທາດ ສະເລ່ຍ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.average_quality || "-"}
            </p>
          </div>
          <div>
            <p className="text-sm text-[#616161] mb-1">
              ປະລິມານສະສົມແຮ່ທາດ ທີ່ນຳເຂົ້າຂຸດຄົ້ນທັງໝົດ
            </p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.cumulative_volume?.toLocaleString() || "0"}
            </p>
          </div>
          {/* ປະລິມານແຮ່ທາດ ທີ່ຂຸດຄົ້ນໄດ້ຕົວຈິງ ທັງໝົດ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">
              ປະລິມານແຮ່ທາດ ທີ່ຂຸດຄົ້ນໄດ້ຕົວຈິງ ທັງໝົດ
            </p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.actual_mined_volume?.toLocaleString() || "0"}
            </p>
          </div>
          {/* ປະລິມານແຮ່ທາດ ທີ່ຍັງເຫຼືອທັງໝົດ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">
              ປະລິມານແຮ່ທາດ ທີ່ຍັງເຫຼືອທັງໝົດ
            </p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.remaining_volume?.toLocaleString() || "0"}
            </p>
          </div>
        </div>
      </div>
      {/* Edit Dialog */}
      <EditExplorationDetailDialog
        open={openDialog}
        onClose={handleCloseDialog}
        data={info}
        onSave={handleSave}
      />
    </section>
  );
}
