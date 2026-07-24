"use client";

import InputAutocomplete from "@/shared/components/global/InputAutocomplete";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { MINERAL_TYPES } from "@/shared/constants/verifyCompany";
import { Button } from "@mui/material";
import { SaleExportData } from "../../types/saleExportTypes";
import { useEffect } from "react";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  saleExportFormSchema,
  saleExportFormDefaultValues,
  SaleExportFormSchemaData,
} from "../../schemas/saleExportFormSchema";
import InputSelect from "@/shared/components/global/InputSelect";
import { CONTINENTS } from "@/shared/constants";

interface EditSaleExportProps {
  onClose: () => void;
  data: SaleExportData | null;
  onSave: (data: SaleExportData) => void;
  label: string[];
}

export default function EditSaleExport({
  onClose,
  data,
  onSave,
  label,
}: Readonly<EditSaleExportProps>) {
  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<SaleExportFormSchemaData>({
    resolver: yupResolver(saleExportFormSchema),
    defaultValues: saleExportFormDefaultValues,
    mode: "onBlur",
  });

  // Populate form with existing data
  useEffect(() => {
    if (data) {
      reset({
        mineralType: data.mineralType || "",
        unit: data.unit || "",
        planQuantity: String(data.planQuantity || ""),
        planValueLAK: String(data.planValueLAK || ""),
        planValueTHB: String(data.planValueTHB || ""),
        planValueUSD: String(data.planValueUSD || ""),
        actualQuantity: String(data.actualQuantity || ""),
        actualValueLAK: String(data.actualValueLAK || ""),
        actualValueTHB: String(data.actualValueTHB || ""),
        actualValueUSD: String(data.actualValueUSD || ""),
        compareQuantity: String(data.compareQuantity || ""),
        compareValueLAK: String(data.compareValueLAK || ""),
        compareValueTHB: String(data.compareValueTHB || ""),
        compareValueUSD: String(data.compareValueUSD || ""),
        continent: data.continent || "",
        country: data.country || "",
        mineralStock: data.mineralStock || "",
      });
    }
  }, [data, reset]);

  const onSubmit = (formData: SaleExportFormSchemaData) => {
    if (!data) return;
    onSave({
      id: data.id,
      ...formData,
    } as SaleExportData);
  };

  return (
    <div>
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className=" grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* ຊະນິດແຮ່ທາດ */}
          <div>
            <Controller
              name="mineralType"
              control={control}
              render={({ field }) => (
                <InputAutocomplete
                  {...field}
                  value={field.value ?? null}
                  onChange={(val) => field.onChange(val)}
                  label="ຊະນິດແຮ່ທາດ"
                  placeholder="ເລືອກຊະນິດແຮ່ທາດ"
                  items={MINERAL_TYPES}
                  item_text="name"
                  item_value="name"
                  required
                  error={!!errors.mineralType}
                  helperText={errors.mineralType?.message}
                />
              )}
            />
          </div>
          {/* ຫົວໜ່ວຍ */}
          <div>
            <Controller
              name="unit"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  label="ຫົວໜ່ວຍ"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  error={!!errors.unit}
                  helperText={errors.unit?.message}
                />
              )}
            />
          </div>
        </div>
        {/*  */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          <h6 className="text-md font-bold md:col-span-2 lg:col-span-4">
            {label[0]}
          </h6>
          {/* ຈຳນວນ */}
          <div>
            <Controller
              name="planQuantity"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ຈຳນວນ"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="number"
                  error={!!errors.planQuantity}
                  helperText={errors.planQuantity?.message}
                />
              )}
            />
          </div>
          {/* ມູນຄ່າ (ກີບ) */}
          <div>
            <Controller
              name="planValueLAK"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ມູນຄ່າ (ກີບ)"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="number"
                  startIcon="LAK"
                  error={!!errors.planValueLAK}
                  helperText={errors.planValueLAK?.message}
                />
              )}
            />
          </div>
          {/* ມູນຄ່າ (ບາດ) */}
          <div>
            <Controller
              name="planValueTHB"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ມູນຄ່າ (ບາດ)"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="number"
                  startIcon="THB"
                  error={!!errors.planValueTHB}
                  helperText={errors.planValueTHB?.message}
                />
              )}
            />
          </div>
          {/* ມູນຄ່າ (ໂດລາ) */}
          <div>
            <Controller
              name="planValueUSD"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ມູນຄ່າ (ໂດລາ)"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="number"
                  startIcon="USD"
                  error={!!errors.planValueUSD}
                  helperText={errors.planValueUSD?.message}
                />
              )}
            />
          </div>
          {/* ຂຸດຄົ້ນໄດ້ຕົວຈິງ */}
          <h6 className="text-md font-bold md:col-span-2 lg:col-span-4">
            {label[1]}
          </h6>
          {/* ຈຳນວນ */}
          <div>
            <Controller
              name="actualQuantity"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ຈຳນວນ"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="number"
                  error={!!errors.actualQuantity}
                  helperText={errors.actualQuantity?.message}
                />
              )}
            />
          </div>
          {/* ມູນຄ່າ (ກີບ) */}
          <div>
            <Controller
              name="actualValueLAK"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ມູນຄ່າ (ກີບ)"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="number"
                  startIcon="LAK"
                  error={!!errors.actualValueLAK}
                  helperText={errors.actualValueLAK?.message}
                />
              )}
            />
          </div>
          {/* ມູນຄ່າ (ບາດ) */}
          <div>
            <Controller
              name="actualValueTHB"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ມູນຄ່າ (ບາດ)"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="number"
                  startIcon="THB"
                  error={!!errors.actualValueTHB}
                  helperText={errors.actualValueTHB?.message}
                />
              )}
            />
          </div>
          {/* ມູນຄ່າ (ໂດລາ) */}
          <div>
            <Controller
              name="actualValueUSD"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ມູນຄ່າ (ໂດລາ)"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="number"
                  startIcon="USD"
                  error={!!errors.actualValueUSD}
                  helperText={errors.actualValueUSD?.message}
                />
              )}
            />
          </div>
          {/* ປຽບທຽບແຜນການຂຸດຄົ້ນ */}
          <h6 className="text-md font-bold md:col-span-2 lg:col-span-4">
            {label[2]}
          </h6>
          {/* ຈຳນວນ */}
          <div>
            <Controller
              name="compareQuantity"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ຈຳນວນ"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="number"
                  error={!!errors.compareQuantity}
                  helperText={errors.compareQuantity?.message}
                />
              )}
            />
          </div>
          {/* ມູນຄ່າ (ກີບ) */}
          <div>
            <Controller
              name="compareValueLAK"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ມູນຄ່າ (ກີບ)"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="number"
                  startIcon="LAK"
                  error={!!errors.compareValueLAK}
                  helperText={errors.compareValueLAK?.message}
                />
              )}
            />
          </div>
          {/* ມູນຄ່າ (ບາດ) */}
          <div>
            <Controller
              name="compareValueTHB"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ມູນຄ່າ (ບາດ)"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="number"
                  startIcon="THB"
                  error={!!errors.compareValueTHB}
                  helperText={errors.compareValueTHB?.message}
                />
              )}
            />
          </div>
          {/* ມູນຄ່າ (ໂດລາ) */}
          <div>
            <Controller
              name="compareValueUSD"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ມູນຄ່າ (ໂດລາ)"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="number"
                  startIcon="USD"
                  error={!!errors.compareValueUSD}
                  helperText={errors.compareValueUSD?.message}
                />
              )}
            />
          </div>
          {/* continent */}
          <div className="md:col-span-2">
            <Controller
              name="continent"
              control={control}
              render={({ field }) => (
                <InputSelect
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ທະວີບທີສົ່ງອອກ"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  error={!!errors.continent}
                  helperText={errors.continent?.message}
                  items={CONTINENTS}
                  optionLabelKey="name_en"
                  optionValueKey="name_en"
                />
              )}
            />
          </div>
          {/* country */}
          <div className="md:col-span-2">
            <Controller
              name="country"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ປະເທດທີສົ່ງອອກ"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="text"
                  error={!!errors.country}
                  helperText={errors.country?.message}
                />
              )}
            />
          </div>
          {/* mineralStock */}
          <div className="md:col-span-2">
            <Controller
              name="mineralStock"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ຈຳນວນແຮ່ທາດທີຄ້າງສາງ"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  type="number"
                  error={!!errors.mineralStock}
                  helperText={errors.mineralStock?.message}
                />
              )}
            />
          </div>
        </div>
        {/* action */}
        <div className="md:col-span-2 flex justify-end items-center gap-4 my-6">
          <Button
            variant="outlined"
            className="!rounded-xl !border-[#DEDDFF] !text-[#616161] !px-6 !normal-case"
            onClick={onClose}
            data-testid="close-dialog"
            type="button"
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
    </div>
  );
}
