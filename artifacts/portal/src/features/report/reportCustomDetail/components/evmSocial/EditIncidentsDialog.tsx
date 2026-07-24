"use client";

import { Incidents } from "@/shared/types/report/custom/reportCustom";
import InputTextfield from "@/shared/components/global/InputTextfield";
import DatePicker from "@/shared/components/global/DatePicker";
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
  incidentsSchema,
  IncidentsFormData,
  incidentsDefaultValues,
} from "./schemas/incidentsSchema";

interface EditIncidentsDialogProps {
  open: boolean;
  onClose: () => void;
  data: Incidents | null;
  onSave?: (data: Incidents) => void;
  title: string;
}

export default function EditIncidentsDialog({
  open,
  onClose,
  data,
  onSave,
  title,
}: Readonly<EditIncidentsDialogProps>) {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<IncidentsFormData>({
    resolver: yupResolver(incidentsSchema),
    defaultValues: incidentsDefaultValues,
  });

  useEffect(() => {
    if (data) {
      reset({
        event: data.event || "",
        count: data.count || 0,
        location: data.location || "",
        incident_date: data.incident_date || "",
        impact: data.impact || "",
        resolution: data.resolution || "",
      });
    }
  }, [data, reset]);

  const onSubmit = (formData: IncidentsFormData) => {
    if (onSave) {
      onSave(formData as Incidents);
    }
    onClose();
  };

  const handleClose = () => {
    reset(incidentsDefaultValues);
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
        <span className="text-lg font-bold text-[#202020]">{title}</span>
        <IconButton onClick={handleClose} size="small">
          <Close />
        </IconButton>
      </DialogTitle>
      <form onSubmit={handleSubmit(onSubmit)}>
        <DialogContent className="!p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
            {/* ເຫດການທີ່ເກີດຂຶ້ນ */}
            <div className="md:col-span-2">
              <Controller
                name="event"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ເຫດການທີ່ເກີດຂຶ້ນ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="ປ້ອນເຫດການທີ່ເກີດຂຶ້ນ"
                    error={!!errors.event}
                    helperText={errors.event?.message}
                  />
                )}
              />
            </div>
            {/* ຈຳນວນຄັ້ງທີ່ເກີດຂຶ້ນ */}
            <div>
              <Controller
                name="count"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ຈຳນວນຄັ້ງທີ່ເກີດຂຶ້ນ"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນຈຳນວນຄັ້ງ"
                    error={!!errors.count}
                    helperText={errors.count?.message}
                  />
                )}
              />
            </div>
            {/* ສະຖານທີ່ເກີດເຫດ */}
            <div>
              <Controller
                name="location"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ສະຖານທີ່ເກີດເຫດ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="ປ້ອນສະຖານທີ່ເກີດເຫດ"
                    error={!!errors.location}
                    helperText={errors.location?.message}
                  />
                )}
              />
            </div>
            {/* ວັນທີເກີດເຫດ */}
            <div>
              <Controller
                name="incident_date"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    label="ວັນທີເກີດເຫດ"
                    required
                    value={field.value || null}
                    onChange={(date) => field.onChange(date || "")}
                    error={!!errors.incident_date}
                    helperText={errors.incident_date?.message}
                  />
                )}
              />
            </div>
            {/* ມີຜົນກະທົບແນວໃດ */}
            <div>
              <Controller
                name="impact"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ມີຜົນກະທົບແນວໃດ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="ປ້ອນຜົນກະທົບ"
                    error={!!errors.impact}
                    helperText={errors.impact?.message}
                  />
                )}
              />
            </div>
            {/* ໄດ້ແກ້ໄຂແນວໃດ */}
            <div className="md:col-span-2">
              <Controller
                name="resolution"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ໄດ້ແກ້ໄຂແນວໃດ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="ປ້ອນວິທີແກ້ໄຂ"
                    error={!!errors.resolution}
                    helperText={errors.resolution?.message}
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
