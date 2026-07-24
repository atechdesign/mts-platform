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
import { useMiningProduct } from "./hook/useMiningProduct";

// Function to map MinedMineral to MineralData

export default function MiningProduct({
  dataDetail,
}: Readonly<{ dataDetail: MonthlyReport | null }>) {
  const {
    dataInfo,
    setDataInfo,
    handleDeleteMineral,
    handleEditMineral,
    handleUpdateMineral,
    addMineral,
    openInsertMineral,
    setOpenInsertMineral,
    openEdit,
    setOpenEdit,
    selectedMineral,
    setSelectedMineral,
    mineralLabelProduct,
    mapProducedMineralToMineralData,
  } = useMiningProduct();
  useEffect(() => {
    if (dataDetail?.step2?.produced_minerals) {
      const mappedData = mapProducedMineralToMineralData(
        dataDetail.step2.produced_minerals
      );
      setDataInfo(mappedData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataDetail]);

  return (
    <section>
      <div className="flex flex-col md:flex-row gap-2 md:gap-0 items-start md:items-center justify-between mb-3">
        <h6 className="text-[#202020] text-lg !font-bold">2. ການຜະລິດແຮ່ທາດ</h6>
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
            ເພີ່ມແຮ່ທາດທີ່ຜະລິດ
          </Button>
        )}
      </div>
      <TableMineral
        data={dataInfo}
        onDelete={handleDeleteMineral}
        onEdit={handleEditMineral}
        labelHeader={mineralLabelProduct}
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
            label={mineralLabelProduct}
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
            label={mineralLabelProduct}
          />
        </DialogContent>
      </Dialog>
    </section>
  );
}
