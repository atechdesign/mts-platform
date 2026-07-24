"use client";

import { Budget } from "@/shared/types/report/custom/reportCustom";
import InputTextfield from "@/shared/components/global/InputTextfield";
import InputSelect from "@/shared/components/global/InputSelect";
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
  budgetSchema,
  BudgetFormData,
  budgetDefaultValues,
} from "./schemas/budgetSchema";
import { CURRENCY_LIST } from "@/shared/constants";

interface EditBudgetDialogProps {
  open: boolean;
  onClose: () => void;
  data: Budget | null;
  onSave?: (data: Budget) => void;
}

export default function EditBudgetDialog({
  open,
  onClose,
  data,
  onSave,
}: Readonly<EditBudgetDialogProps>) {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
    watch,
  } = useForm<BudgetFormData>({
    resolver: yupResolver(budgetSchema),
    defaultValues: budgetDefaultValues,
  });

  const selectCurrency = watch("currency") || "LAK";

  useEffect(() => {
    if (data) {
      reset({
        currency: data.currency || "LAK",
        monthly_budget: data.monthly_budget || 0,
        planned_budget: data.planned_budget || 0,
        actual_budget: data.actual_budget || 0,
        variance: data.variance || 0,
      });
    }
  }, [data, reset]);

  const onSubmit = (formData: BudgetFormData) => {
    if (onSave) {
      onSave(formData as Budget);
    }
    onClose();
  };

  const handleClose = () => {
    reset(budgetDefaultValues);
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
          ແກ້ໄຂງົບປະມານທີ່ໃຊ້ຈ່າຍໃນໂຄງການ
        </span>
        <IconButton onClick={handleClose} size="small">
          <Close />
        </IconButton>
      </DialogTitle>
      <form onSubmit={handleSubmit(onSubmit)}>
        <DialogContent className="!p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
            {/* ສະກຸນເງິນ */}
            <div className="md:col-span-2">
              <Controller
                name="currency"
                control={control}
                render={({ field }) => (
                  <InputSelect
                    label="ສະກຸນເງິນ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="ເລືອກສະກຸນເງິນ"
                    items={CURRENCY_LIST}
                    error={!!errors.currency}
                    helperText={errors.currency?.message}
                  />
                )}
              />
            </div>
            {/* ງົບປະມານທີ່ໃຊ້ຈ່າຍໃນເດືອນນີ້ */}
            <div>
              <Controller
                name="monthly_budget"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ງົບປະມານທີ່ໃຊ້ຈ່າຍໃນເດືອນນີ້"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນຈຳນວນເງິນ"
                    error={!!errors.monthly_budget}
                    helperText={errors.monthly_budget?.message}
                    startIcon={selectCurrency}
                  />
                )}
              />
            </div>
            {/* ຕາມແຜນການ */}
            <div>
              <Controller
                name="planned_budget"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ຕາມແຜນການ"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນຈຳນວນເງິນ"
                    error={!!errors.planned_budget}
                    helperText={errors.planned_budget?.message}
                    startIcon={selectCurrency}
                  />
                )}
              />
            </div>
            {/* ໃຊ້ຈ່າຍຕົວຈິງ */}
            <div>
              <Controller
                name="actual_budget"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ໃຊ້ຈ່າຍຕົວຈິງ"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນຈຳນວນເງິນ"
                    error={!!errors.actual_budget}
                    helperText={errors.actual_budget?.message}
                    startIcon={selectCurrency}
                  />
                )}
              />
            </div>
            {/* ຜິດດ່ຽງ (+/-) */}
            <div>
              <Controller
                name="variance"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ຜິດດ່ຽງ (+/-)"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນຈຳນວນເງິນ"
                    error={!!errors.variance}
                    helperText={errors.variance?.message}
                    startIcon={selectCurrency}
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
