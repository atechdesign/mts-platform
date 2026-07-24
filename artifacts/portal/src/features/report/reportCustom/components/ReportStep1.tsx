"use client";

import DatePicker from "@/shared/components/global/DatePicker";
import InputAutocomplete from "@/shared/components/global/InputAutocomplete";
import InputSelect from "@/shared/components/global/InputSelect";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { CURRENCY_LIST, PROJECT_STEPS } from "@/shared/constants";
import {
  EastOutlined,
  SaveAsOutlined,
  WestOutlined,
} from "@mui/icons-material";
import { Button } from "@mui/material";
import { useReportStep1Form } from "../hook/useReportStep1Form";
import { Controller } from "react-hook-form";
import { PROJECT_TYPE } from "@/shared/constants/verifyCompany";
import { useEffect } from "react";

export default function ReportStep1() {
  const {
    control,
    handleSubmit,
    errors,
    onSubmit,
    watch,
    getDataStep1,
    onSaveDraft,
  } = useReportStep1Form();
  const selectedCurrency = watch("currency") || "LAK";

  useEffect(() => {
    getDataStep1();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="bg-white p-4 md:p-6 shadow-verify rounded-[12px]">
          <h4 className="text-md md:text-xl font-bold mb-4">ຂໍ້ມູນລາຍງານ</h4>
          <div className="bg-[#F1F0FF] p-4 rounded-[12px]">
            <div className=" grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* ຫົວຂໍ້ການລາຍງານ */}
              <div>
                <Controller
                  name="report_title"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ຫົວຂໍ້ການລາຍງານ"
                      placeholder="ກະລຸນາປ້ອນຫົວຂໍ້ການລາຍງານ"
                      required
                      error={!!errors.report_title}
                      helperText={errors.report_title?.message}
                    />
                  )}
                />
              </div>
              {/* ຊ່ວງໄລຍະເວລາການລາຍງານ */}
              <div>
                <p className="text-sm mb-2">
                  ຊ່ວງໄລຍະເວລາການລາຍງານ {""}
                  <span className="text-red-500">*</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Controller
                      name="report_period_start"
                      control={control}
                      render={({ field }) => (
                        <DatePicker
                          {...field}
                          value={field.value ?? null}
                          onChange={(date) => field.onChange(date)}
                          error={!!errors.report_period_start}
                          helperText={errors.report_period_start?.message}
                        />
                      )}
                    />
                  </div>
                  <div>
                    <Controller
                      name="report_period_end"
                      control={control}
                      render={({ field }) => (
                        <DatePicker
                          {...field}
                          value={field.value ?? null}
                          onChange={(date) => field.onChange(date)}
                          error={!!errors.report_period_end}
                          helperText={errors.report_period_end?.message}
                        />
                      )}
                    />
                  </div>
                </div>
              </div>
              {/* ການສະແດງອອກຂອງໂຄງການ */}
              <div className="md:col-span-2">
                <Controller
                  name="project_description"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ການສະແດງອອກຂອງໂຄງການ"
                      placeholder="ກະລຸນາປ້ອນການສະແດງອອກຂອງໂຄງການ"
                      required
                      error={!!errors.project_description}
                      helperText={errors.project_description?.message}
                    />
                  )}
                />
              </div>
            </div>
          </div>
        </div>
        {/*  */}
        <div className="bg-white p-4 md:p-6 shadow-verify rounded-[12px] my-6">
          <h4 className="text-md md:text-xl font-bold mb-4">
            ຂໍ້ມູນໂຄງການສຳປະທານ
          </h4>
          <div className="border-[#DEDDFF] border p-4 rounded-[12px]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* ເລກທີໂຄງການສຳປະທານ */}
              <div className="md:col-span-2">
                <Controller
                  name="concession_project_no"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ເລກທີໂຄງການສຳປະທານ"
                      placeholder="ກະລຸນາປ້ອນເລກທີໂຄງການສຳປະທານ"
                      required
                      error={!!errors.concession_project_no}
                      helperText={errors.concession_project_no?.message}
                    />
                  )}
                />
              </div>
              {/* ຊື່ໂຄງການສຳປະທານ */}
              <div>
                <Controller
                  name="concession_project_name"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ຊື່ໂຄງການສຳປະທານ"
                      placeholder="ກະລຸນາປ້ອນຊື່ໂຄງການສຳປະທານ"
                      required
                      error={!!errors.concession_project_name}
                      helperText={errors.concession_project_name?.message}
                    />
                  )}
                />
              </div>
              {/* ຂະໜາດເນື້ອທີ່ສຳປະທານ */}
              <div>
                <Controller
                  name="concession_area_size"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ກະໜາດເນື້ອທີ່ສຳປະທານ"
                      placeholder="ກະລຸນາປ້ອນກະໜາດເນື້ອທີ່ສຳປະທານ"
                      required
                      error={!!errors.concession_area_size}
                      helperText={errors.concession_area_size?.message}
                      type="number"
                    />
                  )}
                />
              </div>
              {/* ໄລຍະເວລາຂອງໂຄງການ */}
              <div>
                <p className="text-sm mb-2">
                  ໄລຍະເວລາຂອງໂຄງການ {""}
                  <span className="text-red-500">*</span>
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <Controller
                      name="project_duration_start"
                      control={control}
                      render={({ field }) => (
                        <DatePicker
                          {...field}
                          value={field.value ?? null}
                          onChange={(date) => field.onChange(date)}
                          error={!!errors.project_duration_start}
                          helperText={errors.project_duration_start?.message}
                        />
                      )}
                    />
                  </div>
                  <div>
                    <Controller
                      name="project_duration_end"
                      control={control}
                      render={({ field }) => (
                        <DatePicker
                          {...field}
                          value={field.value ?? null}
                          onChange={(date) => field.onChange(date)}
                          error={!!errors.project_duration_end}
                          helperText={errors.project_duration_end?.message}
                        />
                      )}
                    />
                  </div>
                </div>
              </div>
              {/* ທີ່ຕັ້ງໂຄງການສຳປະທານ */}
              <div>
                <Controller
                  name="concession_location"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      label="ທີ່ຕັ້ງໂຄງການສຳປະທານ"
                      placeholder="ກະລຸນາປ້ອນທີ່ຕັ້ງໂຄງການສຳປະທານ"
                      required
                      error={!!errors.concession_location}
                      helperText={errors.concession_location?.message}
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
                    <InputAutocomplete
                      {...field}
                      value={field.value ?? null}
                      onChange={(val) => field.onChange(val)}
                      label="ປະເພດຂອງໂຄງການ"
                      placeholder="ກະລຸນາປ້ອນປະເພດຂອງໂຄງການ"
                      required
                      items={PROJECT_TYPE}
                      error={!!errors.project_type}
                      helperText={errors.project_type?.message}
                    />
                  )}
                />
              </div>
              {/* ຂັ້ນຕອນຂອງໂຄງການ */}
              <div>
                <Controller
                  name="project_stage"
                  control={control}
                  render={({ field }) => (
                    <InputAutocomplete
                      {...field}
                      value={field.value ?? null}
                      onChange={(val) => field.onChange(val)}
                      label="ຂັ້ນຕອນຂອງໂຄງການ"
                      placeholder="ກະລຸນາປ້ອນຂັ້ນຕອນຂອງໂຄງການ"
                      required
                      items={PROJECT_STEPS}
                      error={!!errors.project_stage}
                      helperText={errors.project_stage?.message}
                    />
                  )}
                />
              </div>
            </div>
          </div>
        </div>
        {/*ງົບປະມານທີ່ໃຊ້ຈ່າຍໃນໂຄງການ  */}
        <div className="bg-white p-4 md:p-6 shadow-verify rounded-[12px]">
          <h4 className="text-md md:text-xl font-bold mb-4">
            ງົບປະມານທີ່ໃຊ້ຈ່າຍໃນໂຄງການ
          </h4>
          <div className="border-[#DEDDFF] border p-4 rounded-[12px]">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <div className="grid grid-cols-12">
                  <div className="col-span-6 sm:col-span-3">
                    <Controller
                      name="currency"
                      control={control}
                      render={({ field }) => (
                        <InputSelect
                          {...field}
                          value={field.value as string | number | null}
                          label="ເລືອກສະກຸນເງິນ"
                          placeholder="ເລືອກ"
                          items={CURRENCY_LIST}
                          required
                          error={!!errors.currency}
                          helperText={errors.currency?.message}
                        />
                      )}
                    />
                  </div>
                </div>
              </div>
              {/* ງົບປະມານທີ່ໃຊ້ຈ່າຍໃນເດືອນນີ້ */}
              <div>
                <Controller
                  name="budget_spent_this_month"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ງົບປະມານທີ່ໃຊ້ຈ່າຍໃນເດືອນນີ້"
                      placeholder="ກະລຸນາລະບຸຈຳນວນເງິນ"
                      required
                      type="number"
                      startIcon={selectedCurrency}
                      error={!!errors.budget_spent_this_month}
                      helperText={errors.budget_spent_this_month?.message}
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
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ຕາມແຜນການ"
                      placeholder="ກະລຸນາລະບຸຈຳນວນເງິນ"
                      required
                      type="number"
                      startIcon={selectedCurrency}
                      error={!!errors.planned_budget}
                      helperText={errors.planned_budget?.message}
                    />
                  )}
                />
              </div>
              {/* ໃຊ້ຈ່າຍຕົວຈິງ */}
              <div>
                <Controller
                  name="actual_spending"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ໃຊ້ຈ່າຍຕົວຈິງ"
                      placeholder="ກະລຸນາລະບຸຈຳນວນເງິນ"
                      required
                      type="number"
                      startIcon={selectedCurrency}
                      error={!!errors.actual_spending}
                      helperText={errors.actual_spending?.message}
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
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ຜິດດ່ຽງ (+/-)"
                      placeholder="ກະລຸນາລະບຸຈຳນວນເງິນ"
                      required
                      type="number"
                      startIcon={selectedCurrency}
                      error={!!errors.variance}
                      helperText={errors.variance?.message}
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
              type="submit"
            >
              ດຳເນີນການຕໍ່
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
