"use client";

import InputSelect from "@/shared/components/global/InputSelect";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { CURRENCY_LIST } from "@/shared/constants";
import { Button } from "@mui/material";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  planFormSchema,
  PlanFormSchemaData,
} from "../../schemas/planFormSchema";
import { PlanData, PlanFormData } from "../../types/planTypes";

interface EditPlanProps {
  initialData: PlanData | null;
  onClose: () => void;
  onSave: (data: PlanData) => void;
}

export default function EditPlan({
  initialData,
  onClose,
  onSave,
}: Readonly<EditPlanProps>) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<PlanFormSchemaData>({
    resolver: yupResolver(planFormSchema),
    defaultValues: initialData
      ? {
          name: initialData.name,
          laoStaff: initialData.laoStaff,
          laoSalary: initialData.laoSalary,
          foreignStaff: initialData.foreignStaff,
          foreignSalary: initialData.foreignSalary,
        }
      : undefined,
    mode: "onBlur",
  });

  const onSubmit = (data: PlanFormSchemaData) => {
    if (initialData) {
      onSave({
        ...(data as PlanFormData),
        id: initialData.id,
      });
    }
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
                      type="number"
                    />
                  )}
                />
              </div>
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
                      type="number"
                    />
                  )}
                />
              </div>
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
                      type="number"
                    />
                  )}
                />
              </div>
            </div>
          </div>
        </div>
        <h4 className="font-bold text-md mb-2 mt-4">ການຈ່າຍເງິນເດືອນ</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
                  />
                )}
              />
            </div>
          </div>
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
                  />
                )}
              />
            </div>
          </div>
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
                  type="number"
                />
              )}
            />
          </div>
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
                  type="number"
                />
              )}
            />
          </div>
        </div>
        <h4 className="font-bold text-md mb-2 mt-4">ການຈ່າຍເງິນເດືອນ</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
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
                  />
                )}
              />
            </div>
          </div>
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
                  />
                )}
              />
            </div>
          </div>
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
          type="button"
          onClick={onClose}
        >
          ຍົກເລີກ
        </Button>
        <Button
          variant="contained"
          className="!rounded-xl !bg-[#4F46E5] !text-white !px-6 !normal-case"
          disableElevation
          type="submit"
        >
          ບັນທຶກ
        </Button>
      </div>
    </form>
  );
}
