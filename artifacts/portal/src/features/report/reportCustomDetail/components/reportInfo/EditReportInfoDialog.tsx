"use client";

import { ReportInfo } from "@/shared/types/report/custom/reportCustom";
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
  TextField,
} from "@mui/material";
import { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  reportInfoSchema,
  ReportInfoFormData,
  reportInfoDefaultValues,
} from "./schemas/reportInfoSchema";

interface EditReportInfoDialogProps {
  open: boolean;
  onClose: () => void;
  data: ReportInfo | null;
  onSave?: (data: ReportInfo) => void;
}

export default function EditReportInfoDialog({
  open,
  onClose,
  data,
  onSave,
}: Readonly<EditReportInfoDialogProps>) {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ReportInfoFormData>({
    resolver: yupResolver(reportInfoSchema),
    defaultValues: reportInfoDefaultValues,
  });

  useEffect(() => {
    if (data) {
      reset({
        report_title: data.report_title || "",
        report_start_date: data.report_start_date || "",
        report_end_date: data.report_end_date || "",
        project_expression: data.project_expression || "",
      });
    }
  }, [data, reset]);

  const onSubmit = (formData: ReportInfoFormData) => {
    if (onSave) {
      onSave(formData as ReportInfo);
    }
    onClose();
  };

  const handleClose = () => {
    reset(reportInfoDefaultValues);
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
          ແກ້ໄຂຂໍ້ມູນລາຍງານ
        </span>
        <IconButton onClick={handleClose} size="small">
          <Close />
        </IconButton>
      </DialogTitle>
      <form onSubmit={handleSubmit(onSubmit)}>
        <DialogContent className="!p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
            {/* ຫົວຂໍ້ການລາຍງານ */}
            <div className="md:col-span-2">
              <Controller
                name="report_title"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    label="ຫົວຂໍ້ການລາຍງານ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="ປ້ອນຫົວຂໍ້ການລາຍງານ"
                    error={!!errors.report_title}
                    helperText={errors.report_title?.message}
                  />
                )}
              />
            </div>
            {/* ວັນທີເລີ່ມຕົ້ນ */}
            <div>
              <Controller
                name="report_start_date"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    label="ວັນທີເລີ່ມຕົ້ນລາຍງານ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    error={!!errors.report_start_date}
                    helperText={errors.report_start_date?.message}
                  />
                )}
              />
            </div>
            {/* ວັນທີສິ້ນສຸດ */}
            <div>
              <Controller
                name="report_end_date"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    label="ວັນທີສິ້ນສຸດລາຍງານ"
                    required
                    value={field.value}
                    onChange={field.onChange}
                    error={!!errors.report_end_date}
                    helperText={errors.report_end_date?.message}
                  />
                )}
              />
            </div>
            {/* ການສະແດງອອກຂອງໂຄງການ */}
            <div className="md:col-span-2">
              <Controller
                name="project_expression"
                control={control}
                render={({ field }) => (
                  <div>
                    <p className="mb-1 text-[14px]">
                      ການສະແດງອອກຂອງໂຄງການ{" "}
                      <span className="text-red-500">*</span>
                    </p>
                    <TextField
                      fullWidth
                      multiline
                      rows={4}
                      placeholder="ປ້ອນການສະແດງອອກຂອງໂຄງການ"
                      value={field.value}
                      onChange={field.onChange}
                      error={!!errors.project_expression}
                      helperText={errors.project_expression?.message}
                      size="small"
                      sx={{
                        "& .MuiOutlinedInput-root": {
                          borderRadius: 1,
                          background: "#fff",
                        },
                      }}
                    />
                  </div>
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
