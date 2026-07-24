"use client";

import {
  AddCircleOutline,
  CloseRounded,
  EastOutlined,
  SaveAsOutlined,
  WestOutlined,
} from "@mui/icons-material";
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import TableMineral from "./step2/TableMineral";
import InsertMineral from "./step2/InsertMineral";
import EditMineral from "./step2/EditMineral";
import { useReportStep3Form } from "../hook/useReportStep3Form";
import { useEffect, useState } from "react";
import InsertSaleExport from "./step3/InserSaleExport";
import EditSaleExport from "./step3/EditSaleExport";
import SaleExport from "./step3/DomesticSales";

export default function ReportStep3() {
  const {
    nextStep,
    onSubmit,
    openInsertDomesticSales,
    setOpenInsertDomesticSales,
    openInsertExport,
    setOpenInsertExport,
    openEditDomesticSales,
    setOpenEditDomesticSales,
    openEditExport,
    setOpenEditExport,
    domesticSalesList,
    addDomesticSales,
    deleteDomesticSales,
    updateDomesticSales,
    exportList,
    addExport,
    deleteExport,
    updateExport,
    selectedMineral,
    setSelectedMineral,
    localLabel,
    exportLabel,
    selectedExport,
    setSelectedExport,
    getDataReport3,
    onSaveDraft,
  } = useReportStep3Form();

  const [typeInsert, setTypeInsert] = useState<number>(1);
  const [typeEdit, setTypeEdit] = useState<number>(1);

  // Handle edit mineral from table 1 (ການຈຳໜ່າຍພາຍໃນ)
  const handleEditDomesticSales = (mineral: typeof selectedMineral) => {
    setSelectedMineral(mineral);
    setTypeEdit(1);
    setOpenEditDomesticSales(true);
  };

  // Handle edit mineral from table 2 (ການສົ່ງອອກໄປຕ່າງປະເທດ)
  const handleEditExport = (mineral: typeof selectedExport) => {
    setSelectedExport(mineral);
    setTypeEdit(2);
    setOpenEditExport(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit();
  };
  useEffect(() => {
    getDataReport3();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section>
      <form>
        <div className="p-4 md:p-6 rounded-[12px] bg-white shadow-register">
          <h4 className="text-md md:text-xl font-bold mb-2">ຂໍ້ມູນການຈຳໜ່າຍ</h4>
          <div>
            {/* ການຈຳໜ່າຍພາຍໃນ */}
            <div>
              <div className="flex flex-col md:flex-row md:justify-between gap-2 md:gap-0 md:items-center mb-4">
                <h6 className="text-md md:text-lg font-bold">
                  1. ການຈຳໜ່າຍພາຍໃນ
                </h6>
                <Button
                  variant="outlined"
                  disableElevation
                  color="primary"
                  startIcon={<AddCircleOutline />}
                  className="!rounded-[12px] !w-full md:!w-auto"
                  type="button"
                  data-testid="add-table1"
                  onClick={() => {
                    setOpenInsertDomesticSales(true);
                    setTypeInsert(1);
                  }}
                >
                  ເພີ່ມແຮ່ທາດທີ່ຈຳໜ່າຍພາຍໃນ
                </Button>
              </div>
              <TableMineral
                data={domesticSalesList}
                onDelete={deleteDomesticSales}
                onEdit={handleEditDomesticSales}
                labelHeader={localLabel}
              />
            </div>
            {/* ການສົ່ງອອກໄປຕ່າງປະເທດ */}
            <div className="mt-10">
              <div className="flex flex-col md:flex-row md:justify-between gap-2 md:gap-0 md:items-center mb-4">
                <h6 className="text-md md:text-lg font-bold">
                  2. ການສົ່ງອອກໄປຕ່າງປະເທດ
                </h6>
                <Button
                  variant="outlined"
                  disableElevation
                  color="primary"
                  startIcon={<AddCircleOutline />}
                  className="!rounded-[12px] !w-full md:!w-auto"
                  type="button"
                  data-testid="add-table2"
                  onClick={() => {
                    setOpenInsertExport(true);
                    setTypeInsert(2);
                  }}
                >
                  ເພີ່ມແຮ່ທາດທີ່ສົ່ງອອກໄປຕ່າງປະເທດ
                </Button>
              </div>
              <SaleExport
                data={exportList}
                onDelete={deleteExport}
                onEdit={handleEditExport}
              />
            </div>
          </div>
        </div>
        {/* dialog insert mineral local */}
        <Dialog
          open={openInsertDomesticSales}
          onClose={() => setOpenInsertDomesticSales(false)}
          maxWidth="lg"
          fullWidth
        >
          <DialogTitle className="!font-bold flex items-center justify-between">
            ເພີ່ມແຮ່ທາດ
            <IconButton
              onClick={() => setOpenInsertDomesticSales(false)}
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
              onClose={() => setOpenInsertDomesticSales(false)}
              onSave={addDomesticSales}
              label={typeInsert === 1 ? localLabel : exportLabel}
            />
          </DialogContent>
        </Dialog>
        {/* dialog edit mineral local */}
        <Dialog
          open={openEditDomesticSales}
          onClose={() => setOpenEditDomesticSales(false)}
          maxWidth="lg"
          fullWidth
        >
          <DialogTitle className="!font-bold flex items-center justify-between">
            ແກ້ໄຂແຮ່ທາດ
            <IconButton
              onClick={() => setOpenEditDomesticSales(false)}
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
                setOpenEditDomesticSales(false);
                setSelectedMineral(null);
              }}
              data={selectedMineral}
              onSave={updateDomesticSales}
              label={typeEdit === 1 ? localLabel : exportLabel}
            />
          </DialogContent>
        </Dialog>

        {/* dialog insert mineral export */}
        <Dialog
          open={openInsertExport}
          onClose={() => setOpenInsertExport(false)}
          maxWidth="lg"
          fullWidth
        >
          <DialogTitle className="!font-bold flex items-center justify-between">
            ເພີ່ມແຮ່ທາດ
            <IconButton
              onClick={() => setOpenInsertExport(false)}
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
              onClose={() => setOpenInsertExport(false)}
              onSave={addExport}
              label={exportLabel}
            />
          </DialogContent>
        </Dialog>
        {/* dialog edit mineral export */}
        <Dialog
          open={openEditExport}
          onClose={() => setOpenEditExport(false)}
          maxWidth="lg"
          fullWidth
        >
          <DialogTitle className="!font-bold flex items-center justify-between">
            ແກ້ໄຂແຮ່ທາດ
            <IconButton
              onClick={() => setOpenEditExport(false)}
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
                setOpenEditExport(false);
                setSelectedExport(null);
              }}
              data={selectedExport}
              onSave={updateExport}
              label={exportLabel}
            />
          </DialogContent>
        </Dialog>
        {/* action buttons */}
        <div className="flex justify-between items-center mt-6 pb-40">
          <Button
            variant="outlined"
            disableElevation
            size="small"
            aria-label="close"
            className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF]"
            data-testid="close-step-button"
            startIcon={<WestOutlined />}
            type="button"
            onClick={() => nextStep(1)}
          >
            ຍົກເລີກ
          </Button>
          <div className="flex items-center gap-4">
            <Button
              variant="outlined"
              disableElevation
              size="small"
              aria-label="close"
              className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF]"
              data-testid="save-draft-button"
              startIcon={<SaveAsOutlined />}
              type="button"
              onClick={onSaveDraft}
            >
              ບັນທຶກສະບັບຮ່າງ
            </Button>
            <Button
              variant="contained"
              color="primary"
              disableElevation
              size="small"
              aria-label="next-step"
              data-testid="next-step"
              className="!rounded-[12px]"
              endIcon={<EastOutlined />}
              onClick={handleSubmit}
            >
              ດຳເນີນການຕໍ່
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}
