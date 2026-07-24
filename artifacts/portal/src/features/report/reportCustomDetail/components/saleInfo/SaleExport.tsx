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
import SaleExportTable from "@/features/report/reportCustom/components/step3/DomesticSales";
import InsertSaleExport from "@/features/report/reportCustom/components/step3/InserSaleExport";
import EditSaleExport from "@/features/report/reportCustom/components/step3/EditSaleExport";
import { useEffect } from "react";
import { checkRole } from "@/shared/hooks/global";
import { useSaleExport } from "./hook/useSaleExport";

// Function to map MinedMineral to MineralData

export default function SaleExport({
  dataDetail,
}: Readonly<{ dataDetail: MonthlyReport | null }>) {
  const {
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
    labelSaleExport,
    mapSaleExportToMineralData,
  } = useSaleExport();
  useEffect(() => {
    if (dataDetail?.step3?.export_sales) {
      const mappedData = mapSaleExportToMineralData(
        dataDetail.step3.export_sales
      );
      setDataInfo(mappedData);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataDetail]);

  return (
    <section>
      <div className="flex flex-col md:flex-row gap-2 md:gap-0 items-start md:items-center justify-between mb-3">
        <h6 className="text-[#202020] text-lg !font-bold">
          2. ການສົ່ງອອກໄປຕ່າງປະເທດ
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
            ເພີ່ມແຮ່ທາດທີ່ສົ່ງອອກໄປຕ່າງປະເທດ
          </Button>
        )}
      </div>
      <SaleExportTable
        data={dataInfo}
        onDelete={handleDeleteMineral}
        onEdit={handleEditMineral}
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
          ເພີ່ມແຮ່ທາດທີ່ສົ່ງອອກໄປຕ່າງປະເທດ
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
          <InsertSaleExport
            onClose={() => setOpenInsertMineral(false)}
            onSave={addMineral}
            label={labelSaleExport}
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
          ແກ້ໄຂແຮ່ທາດທີ່ສົ່ງອອກໄປຕ່າງປະເທດ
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
          <EditSaleExport
            onClose={() => {
              setOpenEdit(false);
              setSelectedMineral(null);
            }}
            data={selectedMineral}
            onSave={handleUpdateMineral}
            label={labelSaleExport}
          />
        </DialogContent>
      </Dialog>
    </section>
  );
}
