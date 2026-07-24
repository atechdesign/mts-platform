"use client";

import { AddCircleOutline, CloseRounded } from "@mui/icons-material";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import { MonthlyReport } from "@/shared/types/report/custom/reportCustom";
import TableMineral from "@/features/report/reportCustom/components/step2/TableMineral";
import EditMineral from "@/features/report/reportCustom/components/step2/EditMineral";
import { useEffect } from "react";
import InsertMineral from "@/features/report/reportCustom/components/step2/InsertMineral";
import { checkRole } from "@/shared/hooks/global";
import { useMiningInfo } from "./hook/useMiningInfo";

export default function MiningInfo({
  dataDetail,
}: Readonly<{ dataDetail: MonthlyReport | null }>) {
  const {
    mineralLabel,
    dataInfo,
    setDataInfo,
    openInsertMineral,
    setOpenInsertMineral,
    openEdit,
    setOpenEdit,
    selectedMineral,
    setSelectedMineral,
    handleDeleteMineral,
    handleEditMineral,
    handleUpdateMineral,
    addMineral,
    mapMinedMineralToMineralData,
  } = useMiningInfo();
  useEffect(() => {
    if (dataDetail?.step2?.mined_minerals) {
      const mappedData = mapMinedMineralToMineralData(
        dataDetail.step2.mined_minerals
      );
      setDataInfo(mappedData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataDetail]);

  return (
    <section>
      <div className="flex md:flex-row flex-col md:items-center items-start gap-2 md:gap-0 justify-between mb-3">
        <h6 className="text-[#202020] text-lg !font-bold">
          ຂໍ້ມູນແຮ່ທາດທີ່ຂຸດຄົ້ນ
        </h6>
        {checkRole(dataDetail?.status || "", "PENDING") && (
          <Button
            variant="outlined"
            disableElevation
            color="primary"
            startIcon={<AddCircleOutline />}
            className="!rounded-[12px] !w-full md:!w-auto"
            type="button"
            onClick={() => setOpenInsertMineral(true)}
          >
            ເພີ່ມແຮ່ທາດທີ່ຂຸດຄົ້ນ
          </Button>
        )}
      </div>
      <TableMineral
        data={dataInfo}
        onDelete={handleDeleteMineral}
        onEdit={handleEditMineral}
        labelHeader={mineralLabel}
        isAction={!checkRole(dataDetail?.status || "", "PENDING")}
      />
      {/* dialog insert mineral */}
      <Dialog
        open={openInsertMineral}
        onClose={() => setOpenInsertMineral(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle className="!font-bold flex items-center justify-between">
          ເພີ່ມແຮ່ທາດ
          <IconButton
            onClick={() => setOpenInsertMineral(false)}
            data-testid="close-dialog"
            size="small"
            className="!h-10 !w-10 !rounded-xl !p-0"
          >
            <div className="h-10 w-10 border-[#FFECEC] border text-red-500 rounded-xl flex items-center justify-center cursor-pointer">
              <CloseRounded />
            </div>
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <InsertMineral
            onClose={() => setOpenInsertMineral(false)}
            onSave={addMineral}
            label={mineralLabel}
          />
        </DialogContent>
      </Dialog>
      {/* dialog edit mineral */}
      <Dialog
        open={openEdit}
        onClose={() => setOpenEdit(false)}
        maxWidth="lg"
        fullWidth
      >
        <DialogTitle className="!font-bold flex items-center justify-between">
          ແກ້ໄຂແຮ່ທາດ
          <IconButton
            onClick={() => setOpenEdit(false)}
            data-testid="close-dialog"
            size="small"
            className="!h-10 !w-10 !rounded-xl !p-0"
          >
            <div className="h-10 w-10 border-[#FFECEC] border text-red-500 rounded-xl flex items-center justify-center cursor-pointer">
              <CloseRounded />
            </div>
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <EditMineral
            onClose={() => {
              setOpenEdit(false);
              setSelectedMineral(null);
            }}
            data={selectedMineral}
            onSave={handleUpdateMineral}
            label={mineralLabel}
          />
        </DialogContent>
      </Dialog>
    </section>
  );
}
