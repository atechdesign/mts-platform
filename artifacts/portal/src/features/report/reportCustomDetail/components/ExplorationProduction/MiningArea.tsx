"use client";

import { EditOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import { MonthlyReport } from "@/shared/types/report/custom/reportCustom";
import { useEffect } from "react";
import useMiningArea from "./hook/useMiningArea";
import EditMiningAreaDialog from "./EditMiningAreaDialog";
import { checkRole } from "@/shared/hooks/global";

export default function MiningArea({
  dataDetail,
}: Readonly<{ dataDetail: MonthlyReport | null }>) {
  const {
    info,
    openDialog,
    handleCloseDialog,
    handleSave,
    setInfo,
    setOpenDialog,
  } = useMiningArea();

  useEffect(() => {
    if (dataDetail) {
      setInfo(dataDetail?.step2?.mining_area);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataDetail]);

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h6 className="text-[#202020] text-lg !font-bold">
          ເນື້ອທີ່ການຂຸດຄົ້ນ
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
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
          <div>
            <p className="text-sm text-[#616161] mb-1">
              ເນື້ອທີ່ການຂຸດຄົ້ນທັງໝົດ (Km2)
            </p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.total_area?.toLocaleString() || "0"}
            </p>
          </div>
          {/* ຈຳນວນເຂດ ການຂຸດຄົ້ນທັງໝົດ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">
              ຈຳນວນເຂດ ການຂຸດຄົ້ນທັງໝົດ
            </p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.total_zones?.toLocaleString() || "0"}
            </p>
          </div>
          {/* ເນື້ອທີ່ ທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ (Km2) */}
          <div>
            <p className="text-sm text-[#616161] mb-1">
              ເນື້ອທີ່ ທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ (Km2)
            </p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.completed_area?.toLocaleString() || "0"}
            </p>
          </div>
          {/* ຈຳນວນເຂດ ທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">
              ຈຳນວນເຂດ ທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ
            </p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.completed_zones?.toLocaleString() || "0"}
            </p>
          </div>
          {/* ເນື້ອທີ່ ທີ່ຟື້ນຟູແລ້ວ (Km2) */}
          <div>
            <p className="text-sm text-[#616161] mb-1">
              ເນື້ອທີ່ ທີ່ຟື້ນຟູແລ້ວ (Km2)
            </p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.restored_area?.toLocaleString() || "0"}
            </p>
          </div>
          {/* ຈຳນວນເຂດ ທີ່ຟື້ນຟູແລ້ວ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">
              ຈຳນວນເຂດ ທີ່ຟື້ນຟູແລ້ວ
            </p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.restored_zones?.toLocaleString() || "0"}
            </p>
          </div>
          {/* ເນື້ອທີ່ ທີ່ຍັງເຫຼືອ (Km2) */}
          <div>
            <p className="text-sm text-[#616161] mb-1">
              ເນື້ອທີ່ ທີ່ຍັງເຫຼືອ (Km2)
            </p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.remaining_area?.toLocaleString() || "0"}
            </p>
          </div>
          {/* ຈຳນວນເຂດ ທີ່ຍັງເຫຼືອ */}
          <div>
            <p className="text-sm text-[#616161] mb-1">ຈຳນວນເຂດ ທີ່ຍັງເຫຼືອ</p>
            <p className="text-sm !font-bold text-[#202020]">
              {info?.remaining_zones?.toLocaleString() || "0"}
            </p>
          </div>
        </div>
      </div>
      {/* Edit Dialog */}
      <EditMiningAreaDialog
        open={openDialog}
        onClose={handleCloseDialog}
        data={info}
        onSave={handleSave}
      />
    </section>
  );
}
