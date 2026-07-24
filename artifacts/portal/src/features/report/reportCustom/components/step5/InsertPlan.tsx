"use client";

import InputSelect from "@/shared/components/global/InputSelect";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { CURRENCY_LIST } from "@/shared/constants";
import { Button } from "@mui/material";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  planFormSchema,
  planFormDefaultValues,
  PlanFormSchemaData,
} from "../../schemas/planFormSchema";
import { PlanFormData } from "../../types/planTypes";

interface InsertPlanProps {
  onClose: () => void;
  onSave: (data: PlanFormData) => void;
}

export default function InsertPlan({
  onClose,
  onSave,
}: Readonly<InsertPlanProps>) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<PlanFormSchemaData>({
    resolver: yupResolver(planFormSchema),
    defaultValues: planFormDefaultValues,
    mode: "onBlur",
  });

  const onSubmit = (data: PlanFormSchemaData) => {
    onSave(data as PlanFormData);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      {/* ຊື່ລາຍການ */}
      <div>
        <Controller
          name="name"
          control={control}
          render={({ field }) => (
            <InputTextfield
              {...field}
              label="ຊື່ລາຍການ"
              placeholder="ກະລຸນາປ້ອນຊື່ລາຍການ"
              required
              error={!!errors.name}
              helperText={errors.name?.message}
              data-testid="input-name"
            />
          )}
        />
      </div>
      <div className="p-4 border-[#DEDDFF] border rounded-[12px] my-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <h4 className="font-bold text-md mb-2">
              ຄົນລາວ (ມາຈາກເມືອງ ຫຼື ແຂວງທີ່ໂຄງການຂຶ້ນກັບ)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* ຈຳນວນຜູ້ຍິງ */}
              <div>
                <Controller
                  name="laoStaff.localFemale"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ຈຳນວນຜູ້ຍິງ"
                      placeholder="ກະລຸນາປ້ອນຈຳນວນຜູ້ຍິງ"
                      required
                      error={!!errors.laoStaff?.localFemale}
                      helperText={errors.laoStaff?.localFemale?.message}
                      data-testid="input-lao-local-female"
                      type="number"
                    />
                  )}
                />
              </div>
              {/* ຈຳນວນຜູ້ຊາຍ */}
              <div>
                <Controller
                  name="laoStaff.localMale"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ຈຳນວນຜູ້ຊາຍ"
                      placeholder="ກະລຸນາປ້ອນຈຳນວນຜູ້ຊາຍ"
                      required
                      error={!!errors.laoStaff?.localMale}
                      helperText={errors.laoStaff?.localMale?.message}
                      data-testid="input-lao-local-male"
                      type="number"
                    />
                  )}
                />
              </div>
            </div>
          </div>
          <div>
            <h4 className="font-bold text-md mb-2">
              ຄົນລາວ (ມາຈາກເມືອງ ຫຼື ແຂວງອື່ນໆ)
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* ຈຳນວນຜູ້ຍິງ */}
              <div>
                <Controller
                  name="laoStaff.otherFemale"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ຈຳນວນຜູ້ຍິງ"
                      placeholder="ກະລຸນາປ້ອນຈຳນວນຜູ້ຍິງ"
                      required
                      error={!!errors.laoStaff?.otherFemale}
                      helperText={errors.laoStaff?.otherFemale?.message}
                      data-testid="input-lao-other-female"
                      type="number"
                    />
                  )}
                />
              </div>
              {/* ຈຳນວນຜູ້ຊາຍ */}
              <div>
                <Controller
                  name="laoStaff.otherMale"
                  control={control}
                  render={({ field }) => (
                    <InputTextfield
                      {...field}
                      value={field.value?.toString() ?? ""}
                      label="ຈຳນວນຜູ້ຊາຍ"
                      placeholder="ກະລຸນາປ້ອນຈຳນວນຜູ້ຊາຍ"
                      required
                      error={!!errors.laoStaff?.otherMale}
                      helperText={errors.laoStaff?.otherMale?.message}
                      data-testid="input-lao-other-male"
                      type="number"
                    />
                  )}
                />
              </div>
            </div>
          </div>
        </div>
        {/* ການຈ່າຍເງິນເດືອນ */}
        <h4 className="font-bold text-md mb-2 mt-4">ການຈ່າຍເງິນເດືອນ</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* ເງິນເດືອນຕ່ຳສຸດ */}
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-3">
              <Controller
                name="laoSalary.minSalary.currency"
                control={control}
                render={({ field }) => (
                  <InputSelect
                    {...field}
                    label="ສະກຸນເງິນ"
                    placeholder="ເລືອກ"
                    items={CURRENCY_LIST}
                    required
                    error={!!errors.laoSalary?.minSalary?.currency}
                    helperText={errors.laoSalary?.minSalary?.currency?.message}
                    data-testid="lao_salary_currency_min"
                  />
                )}
              />
            </div>
            <div className="col-span-9">
              <Controller
                name="laoSalary.minSalary.value"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    {...field}
                    value={field.value?.toString() ?? ""}
                    type="number"
                    label="ເງິນເດືອນຕ່ຳສຸດ"
                    placeholder="ກະລຸນາລະບຸເງິນເດືອນຕ່ຳສຸດ"
                    required
                    error={!!errors.laoSalary?.minSalary?.value}
                    helperText={errors.laoSalary?.minSalary?.value?.message}
                    data-testid="lao_salary_min"
                  />
                )}
              />
            </div>
          </div>
          {/* ເງິນເດືອນສູງສຸດ */}
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-3">
              <Controller
                name="laoSalary.maxSalary.currency"
                control={control}
                render={({ field }) => (
                  <InputSelect
                    {...field}
                    label="ສະກຸນເງິນ"
                    placeholder="ເລືອກ"
                    items={CURRENCY_LIST}
                    required
                    error={!!errors.laoSalary?.maxSalary?.currency}
                    helperText={errors.laoSalary?.maxSalary?.currency?.message}
                    data-testid="lao_salary_currency_max"
                  />
                )}
              />
            </div>
            <div className="col-span-9">
              <Controller
                name="laoSalary.maxSalary.value"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    {...field}
                    value={field.value?.toString() ?? ""}
                    type="number"
                    label="ເງິນເດືອນສູງສຸດ"
                    placeholder="ກະລຸນາລະບຸເງິນເດືອນສູງສຸດ"
                    required
                    error={!!errors.laoSalary?.maxSalary?.value}
                    helperText={errors.laoSalary?.maxSalary?.value?.message}
                    data-testid="lao_salary_max"
                  />
                )}
              />
            </div>
          </div>
          {/* ເງິນເດືອນສະເລ່ຍ */}
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-3">
              <Controller
                name="laoSalary.avgSalary.currency"
                control={control}
                render={({ field }) => (
                  <InputSelect
                    {...field}
                    label="ສະກຸນເງິນ"
                    placeholder="ເລືອກ"
                    items={CURRENCY_LIST}
                    required
                    error={!!errors.laoSalary?.avgSalary?.currency}
                    helperText={errors.laoSalary?.avgSalary?.currency?.message}
                    data-testid="lao_salary_currency_avg"
                  />
                )}
              />
            </div>
            <div className="col-span-9">
              <Controller
                name="laoSalary.avgSalary.value"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    {...field}
                    value={field.value?.toString() ?? ""}
                    type="number"
                    label="ເງິນເດືອນສະເລ່ຍ"
                    placeholder="ກະລຸນາລະບຸເງິນເດືອນສະເລ່ຍ"
                    required
                    error={!!errors.laoSalary?.avgSalary?.value}
                    helperText={errors.laoSalary?.avgSalary?.value?.message}
                    data-testid="lao_salary_avg"
                  />
                )}
              />
            </div>
          </div>
        </div>
      </div>
      {/* ຄົນຕ່າງປະເທດ */}
      <div className="p-4 border-[#DEDDFF] border rounded-[12px]">
        <h4 className="font-bold text-md mb-2">ຄົນຕ່າງປະເທດ</h4>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {/* ຈຳນວນຜູ້ຍິງ */}
          <div>
            <Controller
              name="foreignStaff.female"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ຈຳນວນຜູ້ຍິງ"
                  placeholder="ກະລຸນາປ້ອນຈຳນວນຜູ້ຍິງ"
                  required
                  error={!!errors.foreignStaff?.female}
                  helperText={errors.foreignStaff?.female?.message}
                  data-testid="input-foreign-female"
                  type="number"
                />
              )}
            />
          </div>
          {/* ຈຳນວນຜູ້ຊາຍ */}
          <div>
            <Controller
              name="foreignStaff.male"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ຈຳນວນຜູ້ຊາຍ"
                  placeholder="ກະລຸນາປ້ອນຈຳນວນຜູ້ຊາຍ"
                  required
                  error={!!errors.foreignStaff?.male}
                  helperText={errors.foreignStaff?.male?.message}
                  data-testid="input-foreign-male"
                  type="number"
                />
              )}
            />
          </div>
        </div>
        <h4 className="font-bold text-md mb-2 mt-4">ການຈ່າຍເງິນເດືອນ</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* ເງິນເດືອນຕ່ຳສຸດ */}
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-3">
              <Controller
                name="foreignSalary.minSalary.currency"
                control={control}
                render={({ field }) => (
                  <InputSelect
                    {...field}
                    label="ສະກຸນເງິນ"
                    placeholder="ເລືອກ"
                    items={CURRENCY_LIST}
                    required
                    error={!!errors.foreignSalary?.minSalary?.currency}
                    helperText={
                      errors.foreignSalary?.minSalary?.currency?.message
                    }
                    data-testid="foreign_salary_currency_min"
                  />
                )}
              />
            </div>
            <div className="col-span-9">
              <Controller
                name="foreignSalary.minSalary.value"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    {...field}
                    value={field.value?.toString() ?? ""}
                    type="number"
                    label="ເງິນເດືອນຕ່ຳສຸດ"
                    placeholder="ກະລຸນາລະບຸເງິນເດືອນຕ່ຳສຸດ"
                    required
                    error={!!errors.foreignSalary?.minSalary?.value}
                    helperText={errors.foreignSalary?.minSalary?.value?.message}
                    data-testid="foreign_salary_min"
                  />
                )}
              />
            </div>
          </div>
          {/* ເງິນເດືອນສູງສຸດ */}
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-3">
              <Controller
                name="foreignSalary.maxSalary.currency"
                control={control}
                render={({ field }) => (
                  <InputSelect
                    {...field}
                    label="ສະກຸນເງິນ"
                    placeholder="ເລືອກ"
                    items={CURRENCY_LIST}
                    required
                    error={!!errors.foreignSalary?.maxSalary?.currency}
                    helperText={
                      errors.foreignSalary?.maxSalary?.currency?.message
                    }
                    data-testid="foreign_salary_currency_max"
                  />
                )}
              />
            </div>
            <div className="col-span-9">
              <Controller
                name="foreignSalary.maxSalary.value"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    {...field}
                    value={field.value?.toString() ?? ""}
                    type="number"
                    label="ເງິນເດືອນສູງສຸດ"
                    placeholder="ກະລຸນາລະບຸເງິນເດືອນສູງສຸດ"
                    required
                    error={!!errors.foreignSalary?.maxSalary?.value}
                    helperText={errors.foreignSalary?.maxSalary?.value?.message}
                    data-testid="foreign_salary_max"
                  />
                )}
              />
            </div>
          </div>
          {/* ເງິນເດືອນສະເລ່ຍ */}
          <div className="grid grid-cols-12 gap-2">
            <div className="col-span-3">
              <Controller
                name="foreignSalary.avgSalary.currency"
                control={control}
                render={({ field }) => (
                  <InputSelect
                    {...field}
                    label="ສະກຸນເງິນ"
                    placeholder="ເລືອກ"
                    items={CURRENCY_LIST}
                    required
                    error={!!errors.foreignSalary?.avgSalary?.currency}
                    helperText={
                      errors.foreignSalary?.avgSalary?.currency?.message
                    }
                    data-testid="foreign_salary_currency_avg"
                  />
                )}
              />
            </div>
            <div className="col-span-9">
              <Controller
                name="foreignSalary.avgSalary.value"
                control={control}
                render={({ field }) => (
                  <InputTextfield
                    {...field}
                    value={field.value?.toString() ?? ""}
                    type="number"
                    label="ເງິນເດືອນສະເລ່ຍ"
                    placeholder="ກະລຸນາລະບຸເງິນເດືອນສະເລ່ຍ"
                    required
                    error={!!errors.foreignSalary?.avgSalary?.value}
                    helperText={errors.foreignSalary?.avgSalary?.value?.message}
                    data-testid="foreign_salary_avg"
                  />
                )}
              />
            </div>
          </div>
        </div>
      </div>
      {/* action */}
      <div className="md:col-span-2 flex justify-end items-center gap-4 my-6">
        <Button
          variant="outlined"
          className="!rounded-xl !border-[#DEDDFF] !text-[#616161] !px-6 !normal-case"
          data-testid="close-dialog"
          type="button"
          onClick={onClose}
        >
          ຍົກເລີກ
        </Button>
        <Button
          variant="contained"
          className="!rounded-xl !bg-[#4F46E5] !text-white !px-6 !normal-case"
          data-testid="save-dialog"
          disableElevation
          type="submit"
        >
          ບັນທຶກ
        </Button>
      </div>
    </form>
  );
}
