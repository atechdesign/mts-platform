"use client";

import { MiningArea } from "@/shared/types/report/custom/reportCustom";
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
  miningAreaSchema,
  MiningAreaFormData,
  miningAreaDefaultValues,
} from "./schemas/miningAreaSchema";

interface EditMiningAreaDialogProps {
  open: boolean;
  onClose: () => void;
  data: MiningArea | null;
  onSave?: (data: MiningArea) => void;
}

export default function EditMiningAreaDialog({
  open,
  onClose,
  data,
  onSave,
}: Readonly<EditMiningAreaDialogProps>) {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<MiningAreaFormData>({
    resolver: yupResolver(miningAreaSchema),
    defaultValues: miningAreaDefaultValues,
  });

  useEffect(() => {
    if (data) {
      reset({
        total_area: data.total_area || 0,
        total_zones: data.total_zones || 0,
        completed_area: data.completed_area || 0,
        completed_zones: data.completed_zones || 0,
        restored_area: data.restored_area || 0,
        restored_zones: data.restored_zones || 0,
        remaining_area: data.remaining_area || 0,
        remaining_zones: data.remaining_zones || 0,
      });
    }
  }, [data, reset]);

  const onSubmit = (formData: MiningAreaFormData) => {
    if (onSave) {
      onSave(formData as MiningArea);
    }
    onClose();
  };

  const handleClose = () => {
    reset(miningAreaDefaultValues);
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
          ແກ້ໄຂເນື້ອທີ່ການຂຸດຄົ້ນ
        </span>
        <IconButton onClick={handleClose} size="small">
          <Close />
        </IconButton>
      </DialogTitle>
      <form onSubmit={handleSubmit(onSubmit)}>
        <DialogContent className="!p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
            {/* ເນື້ອທີ່ການຂຸດຄົ້ນທັງໝົດ */}
            <div>
              <Controller
                name="total_area"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ເນື້ອທີ່ການຂຸດຄົ້ນທັງໝົດ (Km2)"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນເນື້ອທີ່"
                    error={!!errors.total_area}
                    helperText={errors.total_area?.message}
                  />
                )}
              />
            </div>
            {/* ຈຳນວນເຂດ ການຂຸດຄົ້ນທັງໝົດ */}
            <div>
              <Controller
                name="total_zones"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ຈຳນວນເຂດ ການຂຸດຄົ້ນທັງໝົດ"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນຈຳນວນເຂດ"
                    error={!!errors.total_zones}
                    helperText={errors.total_zones?.message}
                  />
                )}
              />
            </div>
            {/* ເນື້ອທີ່ ທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ */}
            <div>
              <Controller
                name="completed_area"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ເນື້ອທີ່ ທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ (Km2)"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນເນື້ອທີ່"
                    error={!!errors.completed_area}
                    helperText={errors.completed_area?.message}
                  />
                )}
              />
            </div>
            {/* ຈຳນວນເຂດ ທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ */}
            <div>
              <Controller
                name="completed_zones"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ຈຳນວນເຂດ ທີ່ຂຸດຄົ້ນສຳເລັດແລ້ວ"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນຈຳນວນເຂດ"
                    error={!!errors.completed_zones}
                    helperText={errors.completed_zones?.message}
                  />
                )}
              />
            </div>
            {/* ເນື້ອທີ່ ທີ່ຟື້ນຟູແລ້ວ */}
            <div>
              <Controller
                name="restored_area"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ເນື້ອທີ່ ທີ່ຟື້ນຟູແລ້ວ (Km2)"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນເນື້ອທີ່"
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
                    label="ຈຳນວນເຂດ ທີ່ຟື້ນຟູແລ້ວ"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນຈຳນວນເຂດ"
                    error={!!errors.restored_zones}
                    helperText={errors.restored_zones?.message}
                  />
                )}
              />
            </div>
            {/* ເນື້ອທີ່ ທີ່ຍັງເຫຼືອ */}
            <div>
              <Controller
                name="remaining_area"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ເນື້ອທີ່ ທີ່ຍັງເຫຼືອ (Km2)"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນເນື້ອທີ່"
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
                    label="ຈຳນວນເຂດ ທີ່ຍັງເຫຼືອ"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນຈຳນວນເຂດ"
                    error={!!errors.remaining_zones}
                    helperText={errors.remaining_zones?.message}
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
