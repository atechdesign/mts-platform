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
import InputTextfield from "@/shared/components/global/InputTextfield";
import TableMineral from "./step2/TableMineral";
import { useReportStep2Form } from "../hook/useReportStep2Form";
import InsertMineral from "./step2/InsertMineral";
import EditMineral from "./step2/EditMineral";
import { useEffect, useState } from "react";
import { Controller } from "react-hook-form";

export default function ReportStep2() {
  const {
    nextStep,
    control,
    handleSubmit,
    errors,
    onSubmit,
    openInsertMineral,
    setOpenInsertMineral,
    mineralList,
    addMineral,
    deleteMineral,
    updateMineral,
    addMineralProduction,
    deleteMineralProduction,
    updateMineralProduction,
    mineralProduction,
    openEditMineral,
    setOpenEditMineral,
    selectedMineral,
    setSelectedMineral,
    getReportStep2Data,
    mineralLabel,
    mineralLabelProduct,
    onSaveDraft,
  } = useReportStep2Form();
  const [typeInsert, setTypeInsert] = useState<number>(1);
  const [typeEdit, setTypeEdit] = useState<number>(1);

  // Handle edit mineral from table 1 (ການຂຸດຄົ້ນແຮ່ທາດ)
  const handleEditMineral = (mineral: typeof selectedMineral) => {
    setSelectedMineral(mineral);
    setTypeEdit(1);
    setOpenEditMineral(true);
  };

  // Handle edit mineral from table 2 (ການຜະລິດແຮ່ທາດ)
  const handleEditMineralProduction = (mineral: typeof selectedMineral) => {
    setSelectedMineral(mineral);
    setTypeEdit(2);
    setOpenEditMineral(true);
  };
  useEffect(() => {
    getReportStep2Data();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div>
      <form>
        <div className="bg-white rounded-[12px] p-4 md:p-6 shadow-register">
          <h4 className="text-md md:text-xl font-bold mb-2">
            ຂໍ້ມູນການຂຸດຄົ້ນ ແລະ ການຜະລິດ
          </h4>
          <h6 className="text-md md:text-lg font-bold mb-4">
            1. ການຂຸດຄົ້ນແຮ່ທາດ
          </h6>
          <div className="border-[#DEDDFF] border p-4 rounded-[12px]">
            {/* ລາຍລະອຽດການຂຸດຄົ້ນ */}
            <h6 className="text-md md:text-lg font-bold mb-2">
              ລາຍລະອຽດການຂຸດຄົ້ນ
            </h6>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {/* ຄຸນນະພາບແຮ່ທາດ ສະເລ່ຍ */}
              <div>
                <Controller
                  name="mineral_quality"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ຄຸນນະພາບແຮ່ທາດ ສະເລ່ຍ"
                      placeholder="ກະລຸນາປ້ອນຄຸນນະພາບແຮ່ທາດ ສະເລ່ຍ"
                      required
                      error={!!errors.mineral_quality}
                      helperText={errors.mineral_quality?.message}
                    />
                  )}
                />
              </div>
              {/* ປະລິມານສະສົມແຮ່ທ່າດ ທີ່ນຳເຂົ້າຂຸດຄົ້ນທັງໝົດ */}
              <div>
                <Controller
                  name="total_accumulated_mineral"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ປະລິມານສະສົມແຮ່ທ່າດ ທີ່ນຳເຂົ້າຂຸດຄົ້ນທັງໝົດ"
                      placeholder="ກະລຸນາປ້ອນປະລິມານສະສົມແຮ່ທ່າດ ທີ່ນຳເຂົ້າຂຸດຄົ້ນທັງໝົດ"
                      required
                      error={!!errors.total_accumulated_mineral}
                      helperText={errors.total_accumulated_mineral?.message}
                      type="number"
                    />
                  )}
                />
              </div>
              {/* ປະລິມານແຮ່ທາດ ທີ່ຂຸດຄົ້ນໄດ້ຕົວຈິງ ທັງໝົດ */}
              <div>
                <Controller
                  name="total_actual_mined"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ປະລິມານແຮ່ທາດ ທີ່ຂຸດຄົ້ນໄດ້ຕົວຈິງ ທັງໝົດ"
                      placeholder="ກະລຸນາປ້ອນປະລິມານແຮ່ທາດ ທີ່ຂຸດຄົ້ນໄດ້ຕົວຈິງ ທັງໝົດ"
                      required
                      error={!!errors.total_actual_mined}
                      helperText={errors.total_actual_mined?.message}
                      type="number"
                    />
                  )}
                />
              </div>
              {/* ປະລິມານແຮ່ທ່າດ ທີ່ຍັງເຫຼືອທັງໝົດ */}
              <div>
                <Controller
                  name="total_remaining_mineral"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ປະລິມານແຮ່ທ່າດ ທີ່ຍັງເຫຼືອທັງໝົດ"
                      placeholder="ກະລຸນາປ້ອນປະລິມານແຮ່ທ່າດ ທີ່ຍັງເຫຼືອທັງໝົດ"
                      required
                      error={!!errors.total_remaining_mineral}
                      helperText={errors.total_remaining_mineral?.message}
                      type="number"
                    />
                  )}
                />
              </div>
            </div>
            {/* ເນື້ອທີ່ການຂຸດຄົ້ນ */}
            <h6 className="text-md md:text-lg font-bold mb-2">
              ເນື້ອທີ່ການຂຸດຄົ້ນ
            </h6>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              {/* ເນື້ອທີ່ການຂຸດຄົ້ນທັງໝົດ (Km2) */}
              <div>
                <Controller
                  name="total_mining_area"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ເນື້ອທີ່ການຂຸດຄົ້ນທັງໝົດ (Km2)"
                      placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                      required
                      type="number"
                      error={!!errors.total_mining_area}
                      helperText={errors.total_mining_area?.message}
                    />
                  )}
                />
              </div>
              {/* ຈຳນວນເຂດ ການຂຸດຄົ້ນທັງໝົດ */}
              <div>
                <Controller
                  name="total_mining_zones"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ຈຳນວນເຂດ ການຂຸດຄົ້ນທັງໝົດ"
                      placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                      required
                      type="number"
                      error={!!errors.total_mining_zones}
                      helperText={errors.total_mining_zones?.message}
                    />
                  )}
                />
              </div>
              {/* ເນື້ອທີ່ ທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ (Km2) */}
              <div>
                <Controller
                  name="completed_mining_area"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ເນື້ອທີ່ ທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ (Km2)"
                      placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                      required
                      type="number"
                      error={!!errors.completed_mining_area}
                      helperText={errors.completed_mining_area?.message}
                    />
                  )}
                />
              </div>
              {/* ຈຳນວນເຂດ ທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ */}
              <div>
                <Controller
                  name="completed_mining_zones"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ຈຳນວນເຂດ ທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ"
                      placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                      required
                      type="number"
                      error={!!errors.completed_mining_zones}
                      helperText={errors.completed_mining_zones?.message}
                    />
                  )}
                />
              </div>
              {/* ເນື້ອທີ່ ທີ່ຟື້ນຟູແລ້ວ (Km2) */}
              <div>
                <Controller
                  name="restored_area"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ເນື້ອທີ່ ທີ່ຟື້ນຟູແລ້ວ (Km2)"
                      placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                      required
                      type="number"
                      error={!!errors.restored_area}
                      helperText={errors.restored_area?.message}
                    />
                  )}
                />
              </div>
              {/* ຈຳນວນເຂດ ທີ່ຟື້ນຟູແລ້ວ */}
              <div>
                <Controller
                  name="restored_zones"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ຈຳນວນເຂດ ທີ່ຟື້ນຟູແລ້ວ"
                      placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                      required
                      type="number"
                      error={!!errors.restored_zones}
                      helperText={errors.restored_zones?.message}
                    />
                  )}
                />
              </div>
              {/* ເນື້ອທີ່ ທີ່ຍັງເຫຼືອ (Km2) */}
              <div>
                <Controller
                  name="remaining_area"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ເນື້ອທີ່ ທີ່ຍັງເຫຼືອ (Km2)"
                      placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                      required
                      type="number"
                      error={!!errors.remaining_area}
                      helperText={errors.remaining_area?.message}
                    />
                  )}
                />
              </div>
              {/* ຈຳນວນເຂດ ທີ່ຍັງເຫຼືອ */}
              <div>
                <Controller
                  name="remaining_zones"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ຈຳນວນເຂດ ທີ່ຍັງເຫຼືອ"
                      placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                      required
                      type="number"
                      error={!!errors.remaining_zones}
                      helperText={errors.remaining_zones?.message}
                    />
                  )}
                />
              </div>
            </div>
            {/* ຂໍ້ມູນແຮ່ທາດທີ່ຂຸດຄົ້ນ */}
            <div>
              <div className="flex flex-col md:flex-row md:justify-between gap-2 md:gap-0 md:items-center mb-4">
                <h6 className="text-md md:text-lg font-bold">
                  ຂໍ້ມູນແຮ່ທາດທີ່ຂຸດຄົ້ນ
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
                    setOpenInsertMineral(true);
                    setTypeInsert(1);
                  }}
                >
                  ເພີ່ມແຮ່ທາດທີ່ຂຸດຄົ້ນ
                </Button>
              </div>
              <TableMineral
                data={mineralList}
                onDelete={deleteMineral}
                onEdit={handleEditMineral}
                labelHeader={mineralLabel}
              />
            </div>
          </div>
          <div className="mt-6">
            <div className="flex flex-col md:flex-row md:justify-between gap-2 md:gap-0 md:items-center mb-4">
              <h6 className="text-md md:text-lg font-bold">2.ການຜະລິດແຮ່ທາດ</h6>
              <Button
                variant="outlined"
                disableElevation
                color="primary"
                startIcon={<AddCircleOutline />}
                className="!rounded-[12px] !w-full md:!w-auto"
                type="button"
                data-testid="add-table1"
                onClick={() => {
                  setOpenInsertMineral(true);
                  setTypeInsert(2);
                }}
              >
                ເພີ່ມແຮ່ທາດທີ່ຜະລິດ
              </Button>
            </div>
            <TableMineral
              data={mineralProduction}
              onDelete={deleteMineralProduction}
              onEdit={handleEditMineralProduction}
              labelHeader={mineralLabelProduct}
            />
          </div>
        </div>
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
              onSave={typeInsert === 1 ? addMineral : addMineralProduction}
              label={typeInsert === 1 ? mineralLabel : mineralLabelProduct}
            />
          </DialogContent>
        </Dialog>
        {/* dialog edit mineral */}
        <Dialog
          open={openEditMineral}
          onClose={() => setOpenEditMineral(false)}
          maxWidth="lg"
          fullWidth
        >
          <DialogTitle className="!font-bold flex items-center justify-between">
            ແກ້ໄຂແຮ່ທາດ
            <IconButton
              onClick={() => setOpenEditMineral(false)}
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
                setOpenEditMineral(false);
                setSelectedMineral(null);
              }}
              data={selectedMineral}
              onSave={typeEdit === 1 ? updateMineral : updateMineralProduction}
              label={typeEdit === 1 ? mineralLabel : mineralLabelProduct}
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
            onClick={() => nextStep(0)}
          >
            ຍົກເລີກ
          </Button>
          <div className="flex items-center gap-4">
            <Button
              variant="outlined"
              disableElevation
              size="small"
              aria-label="save-draft-button"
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
              onClick={handleSubmit(onSubmit)}
            >
              ດຳເນີນການຕໍ່
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
