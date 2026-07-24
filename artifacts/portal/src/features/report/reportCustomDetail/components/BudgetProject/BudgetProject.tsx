"use client";

import { EditOutlined } from "@mui/icons-material";
import { Button, Chip } from "@mui/material";
import { checkRole, getBgCurrency } from "@/shared/hooks/global";
import { MonthlyReport } from "@/shared/types/report/custom/reportCustom";
import { useEffect } from "react";
import useBudget from "./hook/useBudget";
import EditBudgetDialog from "./EditBudgetDialog";

export default function BudgetProject({
  dataDetail,
}: Readonly<{ dataDetail: MonthlyReport | null }>) {
  const {
    info,
    openDialog,
    handleCloseDialog,
    handleSave,
    setInfo,
    setOpenDialog,
  } = useBudget();

  useEffect(() => {
    if (dataDetail) {
      setInfo(dataDetail?.step1?.budget);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataDetail]);

  return (
    <section>
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-[#202020] text-lg md:text-xl !font-bold">
          ງົບປະມານທີ່ໃຊ້ຈ່າຍໃນໂຄງການ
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
          <div>
            <p className="text-sm text-[#616161] mb-2">
              ງົບປະມານທີ່ໃຊ້ຈ່າຍໃນເດືອນນີ້
            </p>
            <div className="flex items-center gap-2">
              <Chip
                label={info?.currency || "LAK"}
                size="small"
                className={`!rounded-md !font-bold ${getBgCurrency(info?.currency || "LAK")}`}
              />
              <p className="text-sm !font-bold text-[#202020]">
                {info?.monthly_budget?.toLocaleString() || "0"}
              </p>
            </div>
          </div>
          <div>
            <p className="text-sm text-[#616161] mb-2">ຕາມແຜນການ</p>
            <div className="flex items-center gap-2">
              <Chip
                label={info?.currency || "LAK"}
                size="small"
                className={`!rounded-md !font-bold ${getBgCurrency(info?.currency || "LAK")}`}
              />
              <p className="text-sm !font-bold text-[#202020]">
                {info?.planned_budget?.toLocaleString() || "0"}
              </p>
            </div>
          </div>
          <div>
            <p className="text-sm text-[#616161] mb-2">ໃຊ້ຈ່າຍຕົວຈິງ</p>
            <div className="flex items-center gap-2">
              <Chip
                label={info?.currency || "LAK"}
                size="small"
                className={`!rounded-md !font-bold ${getBgCurrency(info?.currency || "LAK")}`}
              />
              <p className="text-sm !font-bold text-[#202020]">
                {info?.actual_budget?.toLocaleString() || "0"}
              </p>
            </div>
          </div>
          <div>
            <p className="text-sm text-[#616161] mb-2">ຜິດດ່ຽງ (+/-)</p>
            <div className="flex items-center gap-2">
              <Chip
                label={info?.currency || "LAK"}
                size="small"
                className={`!rounded-md !font-bold ${getBgCurrency(info?.currency || "LAK")}`}
              />
              <p className="text-sm !font-bold text-[#202020]">
                {info?.variance?.toLocaleString() || "0"}
              </p>
            </div>
          </div>
        </div>
      </div>
      {/* Edit Dialog */}
      <EditBudgetDialog
        open={openDialog}
        onClose={handleCloseDialog}
        data={info}
        onSave={handleSave}
      />
    </section>
  );
}
