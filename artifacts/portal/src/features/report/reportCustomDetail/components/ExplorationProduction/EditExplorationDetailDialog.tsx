"use client";

import { MiningInfo } from "@/shared/types/report/custom/reportCustom";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { Close } from "@mui/icons-material";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  miningInfoSchema,
  MiningInfoFormData,
  miningInfoDefaultValues,
} from "./schemas/miningInfoSchema";

interface EditExplorationDetailDialogProps {
  open: boolean;
  onClose: () => void;
  data: MiningInfo | null;
  onSave?: (data: MiningInfo) => void;
}

export default function EditExplorationDetailDialog({
  open,
  onClose,
  data,
  onSave,
}: Readonly<EditExplorationDetailDialogProps>) {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MiningInfoFormData>({
    resolver: yupResolver(miningInfoSchema),
    defaultValues: miningInfoDefaultValues,
  });

  useEffect(() => {
    if (data) {
      reset({
        average_quality: data.average_quality || "",
        cumulative_volume: data.cumulative_volume || 0,
        actual_mined_volume: data.actual_mined_volume || 0,
        remaining_volume: data.remaining_volume || 0,
      });
    }
  }, [data, reset]);

  const onSubmit = (formData: MiningInfoFormData) => {
    if (onSave) {
      onSave(formData as MiningInfo);
    }
    onClose();
  };

  const handleClose = () => {
    reset(miningInfoDefaultValues);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="md"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: "16px",
            boxShadow: "0px 4px 20px rgba(0, 0, 0, 0.15)",
          },
        },
      }}
    >
      <DialogTitle className="flex items-center justify-between !py-3 !px-4 border-b border-[#DEDDFF]">
        <span className="text-lg font-bold text-[#202020]">
          ແກ້ໄຂລາຍລະອຽດການຂຸດຄົ້ນ
        </span>
        <IconButton onClick={handleClose} size="small">
          <Close />
        </IconButton>
      </DialogTitle>
      <form onSubmit={handleSubmit(onSubmit)}>
        <DialogContent className="!p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
            {/* ຄຸນນະພາບແຮ່ທາດ ສະເລ່ຍ */}
            <div>
              <Controller
                name="average_quality"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ຄຸນນະພາບແຮ່ທາດ ສະເລ່ຍ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="ປ້ອນຄຸນນະພາບແຮ່ທາດສະເລ່ຍ"
                    error={!!errors.average_quality}
                    helperText={errors.average_quality?.message}
                  />
                )}
              />
            </div>
            {/* ປະລິມານສະສົມແຮ່ທາດ ທີ່ນຳເຂົ້າຂຸດຄົ້ນທັງໝົດ */}
            <div>
              <Controller
                name="cumulative_volume"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ປະລິມານສະສົມແຮ່ທາດ ທີ່ນຳເຂົ້າຂຸດຄົ້ນທັງໝົດ"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນປະລິມານ"
                    error={!!errors.cumulative_volume}
                    helperText={errors.cumulative_volume?.message}
                  />
                )}
              />
            </div>
            {/* ປະລິມານແຮ່ທາດ ທີ່ຂຸດຄົ້ນໄດ້ຕົວຈິງ ທັງໝົດ */}
            <div>
              <Controller
                name="actual_mined_volume"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ປະລິມານແຮ່ທາດ ທີ່ຂຸດຄົ້ນໄດ້ຕົວຈິງ ທັງໝົດ"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນປະລິມານ"
                    error={!!errors.actual_mined_volume}
                    helperText={errors.actual_mined_volume?.message}
                  />
                )}
              />
            </div>
            {/* ປະລິມານແຮ່ທາດ ທີ່ຍັງເຫຼືອທັງໝົດ */}
            <div>
              <Controller
                name="remaining_volume"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ປະລິມານແຮ່ທາດ ທີ່ຍັງເຫຼືອທັງໝົດ"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນປະລິມານ"
                    error={!!errors.remaining_volume}
                    helperText={errors.remaining_volume?.message}
                  />
                )}
              />
            </div>
          </div>
        </DialogContent>
        <DialogActions className="!p-4 border-t border-[#DEDDFF]">
          <Button
            variant="outlined"
            onClick={handleClose}
            className="!rounded-xl !border-[#DEDDFF] !text-[#616161] !normal-case"
          >
            ຍົກເລີກ
          </Button>
          <Button
            type="submit"
            variant="contained"
            className="!rounded-xl !bg-[#4F46E5] !text-white !normal-case"
          >
            ບັນທຶກ
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
