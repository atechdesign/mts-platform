"use client";

import {
  SaveAsOutlined,
  SaveOutlined,
  WestOutlined,
} from "@mui/icons-material";
import { Button } from "@mui/material";
import { useReportCustomForm } from "../hook/reportCustomForm";
import InputTextfield from "@/shared/components/global/InputTextfield";
import DatePicker from "@/shared/components/global/DatePicker";
import { Controller } from "react-hook-form";
import { useReportStep6Form } from "../hook/useReportStep6Form";
import { useEffect } from "react";

export default function ReportStep6() {
  const { nextStep } = useReportCustomForm();
  const {
    control,
    handleSubmit,
    errors,
    onSubmit,
    onSaveDraft,
    getDataReportStep6,
    loading,
  } = useReportStep6Form();

  useEffect(() => {
    getDataReportStep6();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <div className="bg-white rounded-[12px] shadow-register p-4 md:p-6">
        <h4 className="text-md md:text-xl font-bold mb-3">
          ສະພາບສິ່ງແວດລ້ອມ ແລະ ສັງຄົມ
        </h4>
        <div>
          <h6 className="text-md md:text-lg font-bold mb-2">1. ສະພາບແວດລ້ອມ</h6>
          <div className="border-[#DEDDFF] border p-4 rounded-[12px]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* ເຫດການທີ່ເກີດຂຶ້ນ */}
              <div>
                <Controller
                  name="environment.event"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ເຫດການທີ່ເກີດຂຶ້ນ"
                      placeholder="ກະລຸນາປ້ອນເຫດການທີ່ເກີດຂຶ້ນ"
                      required
                      error={!!errors.environment?.event}
                      helperText={errors.environment?.event?.message}
                    />
                  )}
                />
              </div>
              {/* ຈຳນວນຄັ້ງທີ່ເກີດຂຶ້ນ */}
              <div>
                <Controller
                  name="environment.count"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ຈຳນວນຄັ້ງທີ່ເກີດຂຶ້ນ"
                      placeholder="ກະລຸນາປ້ອນຈຳນວນຄັ້ງທີ່ເກີດຂຶ້ນ"
                      required
                      type="number"
                      error={!!errors.environment?.count}
                      helperText={errors.environment?.count?.message}
                    />
                  )}
                />
              </div>
              {/* ສະຖານທີ່ເກີດເຫດ */}
              <div>
                <Controller
                  name="environment.location"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ສະຖານທີ່ເກີດເຫດ"
                      placeholder="ກະລຸນາປ້ອນສະຖານທີ່ເກີດເຫດ"
                      required
                      error={!!errors.environment?.location}
                      helperText={errors.environment?.location?.message}
                    />
                  )}
                />
              </div>
              {/* ວັນທີເກີດເຫດ */}
              <div>
                <Controller
                  name="environment.date"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      label="ວັນທີເກີດເຫດ"
                      value={field.value}
                      onChange={field.onChange}
                      error={!!errors.environment?.date}
                      helperText={errors.environment?.date?.message}
                    />
                  )}
                />
              </div>
              {/* ມີຜົນກະທົບແນວໃດ */}
              <div>
                <Controller
                  name="environment.impact"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ມີຜົນກະທົບແນວໃດ"
                      placeholder="ກະລຸນາປ້ອນມີຜົນກະທົບແນວໃດ"
                      required
                      error={!!errors.environment?.impact}
                      helperText={errors.environment?.impact?.message}
                    />
                  )}
                />
              </div>
              {/* ໄດ້ແກ້ໄຂແນວໃດ */}
              <div>
                <Controller
                  name="environment.solution"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ໄດ້ແກ້ໄຂແນວໃດ"
                      placeholder="ກະລຸນາປ້ອນໄດ້ແກ້ໄຂແນວໃດ"
                      required
                      error={!!errors.environment?.solution}
                      helperText={errors.environment?.solution?.message}
                    />
                  )}
                />
              </div>
            </div>
          </div>
        </div>
        {/* ສະພາບເຫດການເກີດອຸບັດຕິເຫດ */}
        <div className="my-4">
          <h6 className="text-md md:text-lg font-bold mb-2">
            2. ສະພາບເຫດການເກີດອຸບັດຕິເຫດ
          </h6>
          <div className="border-[#DEDDFF] border p-4 rounded-[12px]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* ເຫດການທີ່ເກີດຂຶ້ນ */}
              <div>
                <Controller
                  name="accident.event"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ເຫດການທີ່ເກີດຂຶ້ນ"
                      placeholder="ກະລຸນາປ້ອນເຫດການທີ່ເກີດຂຶ້ນ"
                      required
                      error={!!errors.accident?.event}
                      helperText={errors.accident?.event?.message}
                    />
                  )}
                />
              </div>
              {/* ຈຳນວນຄັ້ງທີ່ເກີດຂຶ້ນ */}
              <div>
                <Controller
                  name="accident.count"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ຈຳນວນຄັ້ງທີ່ເກີດຂຶ້ນ"
                      placeholder="ກະລຸນາປ້ອນຈຳນວນຄັ້ງທີ່ເກີດຂຶ້ນ"
                      required
                      type="number"
                      error={!!errors.accident?.count}
                      helperText={errors.accident?.count?.message}
                    />
                  )}
                />
              </div>
              {/* ສະຖານທີ່ເກີດເຫດ */}
              <div>
                <Controller
                  name="accident.location"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ສະຖານທີ່ເກີດເຫດ"
                      placeholder="ກະລຸນາປ້ອນສະຖານທີ່ເກີດເຫດ"
                      required
                      error={!!errors.accident?.location}
                      helperText={errors.accident?.location?.message}
                    />
                  )}
                />
              </div>
              {/* ວັນທີເກີດເຫດ */}
              <div>
                <Controller
                  name="accident.date"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      label="ວັນທີເກີດເຫດ"
                      value={field.value}
                      onChange={field.onChange}
                      error={!!errors.accident?.date}
                      helperText={errors.accident?.date?.message}
                    />
                  )}
                />
              </div>
              {/* ມີຜົນກະທົບແນວໃດ */}
              <div>
                <Controller
                  name="accident.impact"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ມີຜົນກະທົບແນວໃດ"
                      placeholder="ກະລຸນາປ້ອນມີຜົນກະທົບແນວໃດ"
                      required
                      error={!!errors.accident?.impact}
                      helperText={errors.accident?.impact?.message}
                    />
                  )}
                />
              </div>
              {/* ໄດ້ແກ້ໄຂແນວໃດ */}
              <div>
                <Controller
                  name="accident.solution"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ໄດ້ແກ້ໄຂແນວໃດ"
                      placeholder="ກະລຸນາປ້ອນໄດ້ແກ້ໄຂແນວໃດ"
                      required
                      error={!!errors.accident?.solution}
                      helperText={errors.accident?.solution?.message}
                    />
                  )}
                />
              </div>
            </div>
          </div>
        </div>
        {/* ຂໍ້ສະເໜີຕ່າງໆ */}
        <div>
          <h6 className="text-md md:text-lg font-bold mb-2">ຂໍ້ສະເໜີຕ່າງໆ</h6>
          <div className="border-[#DEDDFF] border p-4 rounded-[12px]">
            {/* ຂໍ້ສະເໜີ */}
            <div>
              <Controller
                name="suggestion"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    {...field}
                    label="ຂໍ້ສະເໜີ"
                    placeholder="ກະລຸນາປ້ອນຂໍ້ສະເໜີ"
                    required
                    error={!!errors.suggestion}
                    helperText={errors.suggestion?.message}
                  />
                )}
              />
            </div>
          </div>
        </div>
      </div>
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
          onClick={() => nextStep(4)}
          disabled={loading}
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
            disabled={loading}
          >
            ບັນທຶກສະບັບຮ່າງ
          </Button>
          <Button
            variant="contained"
            color="primary"
            disableElevation
            size="small"
            aria-label="next-step"
            data-testid="submit-button"
            className="!rounded-[12px]"
            startIcon={<SaveOutlined />}
            type="submit"
            disabled={loading}
          >
            ສ້າງລາຍງານ
          </Button>
        </div>
      </div>
    </form>
  );
}
