"use client";

import { ConcessionProject } from "@/shared/types/report/custom/reportCustom";
import DatePicker from "@/shared/components/global/DatePicker";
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
import InputSelect from "@/shared/components/global/InputSelect";
import { PROJECT_TYPE } from "@/shared/constants/verifyCompany";
import InputAutocomplete from "@/shared/components/global/InputAutocomplete";
import { PROJECT_STEPS } from "@/shared/constants";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  concessionProjectSchema,
  ConcessionProjectFormData,
  concessionProjectDefaultValues,
} from "./schemas/concessionProjectSchema";

interface EditConcessionProjectDialogProps {
  open: boolean;
  onClose: () => void;
  data: ConcessionProject | null;
  onSave?: (data: ConcessionProject) => void;
}

export default function EditConcessionProjectDialog({
  open,
  onClose,
  data,
  onSave,
}: Readonly<EditConcessionProjectDialogProps>) {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ConcessionProjectFormData>({
    resolver: yupResolver(concessionProjectSchema),
    defaultValues: concessionProjectDefaultValues,
  });

  useEffect(() => {
    if (data) {
      reset({
        project_number: data.project_number || "",
        project_name: data.project_name || "",
        area_size: data.area_size || 0,
        project_start_date: data.project_start_date || "",
        project_end_date: data.project_end_date || "",
        project_location: data.project_location || "",
        project_type: data.project_type || "",
        project_stage: data.project_stage || "",
      });
    }
  }, [data, reset]);

  const onSubmit = (formData: ConcessionProjectFormData) => {
    if (onSave) {
      onSave(formData as ConcessionProject);
    }
    onClose();
  };

  const handleClose = () => {
    reset(concessionProjectDefaultValues);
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
          ແກ້ໄຂຂໍ້ມູນໂຄງການສຳປະທານ
        </span>
        <IconButton onClick={handleClose} size="small">
          <Close />
        </IconButton>
      </DialogTitle>
      <form onSubmit={handleSubmit(onSubmit)}>
        <DialogContent className="!p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
            {/* ເລກທີໂຄງການສຳປະທານ */}
            <div className="md:col-span-2">
              <Controller
                name="project_number"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ເລກທີໂຄງການສຳປະທານ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="ປ້ອນເລກທີໂຄງການສຳປະທານ"
                    error={!!errors.project_number}
                    helperText={errors.project_number?.message}
                  />
                )}
              />
            </div>
            {/* ຊື່ໂຄງການສຳປະທານ */}
            <div>
              <Controller
                name="project_name"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ຊື່ໂຄງການສຳປະທານ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="ປ້ອນຊື່ໂຄງການສຳປະທານ"
                    error={!!errors.project_name}
                    helperText={errors.project_name?.message}
                  />
                )}
              />
            </div>
            {/* ຂະໜາດເນື້ອທີ່ສຳປະທານ */}
            <div>
              <Controller
                name="area_size"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ຂະໜາດເນື້ອທີ່ສຳປະທານ"
                    required
                    type="number"
                    value={field.value?.toString() || ""}
                    onChange={(value) =>
                      field.onChange(value ? Number(value) : 0)
                    }
                    placeholder="ປ້ອນຂະໜາດເນື້ອທີ່"
                    error={!!errors.area_size}
                    helperText={errors.area_size?.message}
                  />
                )}
              />
            </div>
            {/* ວັນທີເລີ່ມໂຄງການ */}
            <div>
              <Controller
                name="project_start_date"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    label="ວັນທີເລີ່ມໂຄງການ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    error={!!errors.project_start_date}
                    helperText={errors.project_start_date?.message}
                  />
                )}
              />
            </div>
            {/* ວັນທີສິ້ນສຸດໂຄງການ */}
            <div>
              <Controller
                name="project_end_date"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    label="ວັນທີສິ້ນສຸດໂຄງການ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    error={!!errors.project_end_date}
                    helperText={errors.project_end_date?.message}
                  />
                )}
              />
            </div>
            {/* ທີ່ຕັ້ງໂຄງການສຳປະທານ */}
            <div>
              <Controller
                name="project_location"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ທີ່ຕັ້ງໂຄງການສຳປະທານ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="ປ້ອນທີ່ຕັ້ງໂຄງການ"
                    error={!!errors.project_location}
                    helperText={errors.project_location?.message}
                  />
                )}
              />
            </div>
            {/* ປະເພດຂອງໂຄງການ */}
            <div>
              <Controller
                name="project_type"
                control={control}
                render={({ field }) => (
                  <InputSelect
                    label="ປະເພດຂອງໂຄງການ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="ເລືອກປະເພດໂຄງການ"
                    optionLabelKey="name"
                    optionValueKey="name"
                    items={PROJECT_TYPE}
                    error={!!errors.project_type}
                    helperText={errors.project_type?.message}
                  />
                )}
              />
            </div>
            {/* ຂັ້ນຕອນຂອງໂຄງການ */}
            <div className="md:col-span-2">
              <Controller
                name="project_stage"
                control={control}
                render={({ field }) => (
                  <InputAutocomplete
                    label="ຂັ້ນຕອນຂອງໂຄງການ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="ເລືອກຂັ້ນຕອນຂອງໂຄງການ"
                    items={PROJECT_STEPS}
                    error={!!errors.project_stage}
                    helperText={errors.project_stage?.message}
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
