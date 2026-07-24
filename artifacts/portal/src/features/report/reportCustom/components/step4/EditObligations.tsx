"use client";

import DatePicker from "@/shared/components/global/DatePicker";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { Button } from "@mui/material";
import { useForm, Controller } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  obligationsFormSchema,
  obligationsFormDefaultValues,
  ObligationsFormSchemaData,
} from "../../schemas/obligationsFormSchema";
import {
  ObligationsData,
  ObligationsFormData,
} from "../../types/obligationsTypes";

const formatInvoiceDate = (date: string | Date | null | undefined): string => {
  if (!date) return "";
  if (typeof date === "string") return date;
  if (date instanceof Date) return date.toISOString();
  return "";
};

interface EditObligationsProps {
  initialData: ObligationsData | null;
  onClose: () => void;
  onSave: (data: ObligationsData) => void;
}

export default function EditObligations({
  initialData,
  onClose,
  onSave,
}: Readonly<EditObligationsProps>) {
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ObligationsFormSchemaData>({
    resolver: yupResolver(obligationsFormSchema),
    defaultValues: initialData
      ? {
          description: initialData.description,
          location: initialData.location,
          valueLAK: initialData.valueLAK,
          valueTHB: initialData.valueTHB,
          valueUSD: initialData.valueUSD,
          invoiceNumber: initialData.invoiceNumber,
          invoiceDate: formatInvoiceDate(initialData.invoiceDate),
          notPerformedInfo: initialData.notPerformedInfo,
          note: initialData.note,
        }
      : obligationsFormDefaultValues,
    mode: "onBlur",
  });

  const onSubmit = (data: ObligationsFormSchemaData) => {
    if (initialData) {
      onSave({
        ...(data as ObligationsFormData),
        id: initialData.id,
      });
    }
  };

  return (
    <div>
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* ລາຍລະອຽດຂອງພັນທະ */}
          <div>
            <Controller
              name="description"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  label="ລາຍລະອຽດຂອງພັນທະ"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  error={!!errors.description}
                  helperText={errors.description?.message}
                  data-testid="input-description"
                />
              )}
            />
          </div>
          {/* ສະຖານທີ່ມອບ */}
          <div>
            <Controller
              name="location"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  label="ສະຖານທີ່ມອບ"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  error={!!errors.location}
                  helperText={errors.location?.message}
                  data-testid="input-location"
                />
              )}
            />
          </div>
        </div>
        <h4 className="font-bold text-md mb-2 mt-4">ປະຕິບັດພັນທະໃນເດືອນ</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
          {/* ມູນຄ່າ (ກີບ) */}
          <div className="lg:col-span-2">
            <Controller
              name="valueLAK"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ມູນຄ່າ (ກີບ)"
                  placeholder="ກະລຸນາລະບຸຈຳນວນເງິນ"
                  required
                  error={!!errors.valueLAK}
                  helperText={errors.valueLAK?.message}
                  data-testid="input-price-lak"
                  type="number"
                  startIcon="LAK"
                />
              )}
            />
          </div>
          {/* ມູນຄ່າ (ບາດ) */}
          <div className="lg:col-span-2">
            <Controller
              name="valueTHB"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ມູນຄ່າ (ບາດ)"
                  placeholder="ກະລຸນາລະບຸຈຳນວນເງິນ"
                  required
                  error={!!errors.valueTHB}
                  helperText={errors.valueTHB?.message}
                  data-testid="input-price-bath"
                  type="number"
                  startIcon="THB"
                />
              )}
            />
          </div>
          {/* ມູນຄ່າ (ໂດລາ) */}
          <div className="lg:col-span-2">
            <Controller
              name="valueUSD"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  value={field.value?.toString() ?? ""}
                  label="ມູນຄ່າ (ໂດລາ)"
                  placeholder="ກະລຸນາລະບຸຈຳນວນເງິນ"
                  required
                  error={!!errors.valueUSD}
                  helperText={errors.valueUSD?.message}
                  data-testid="input-price-dollar"
                  type="number"
                  startIcon="USD"
                />
              )}
            />
          </div>
          {/* ເລກທີໃບບິນ */}
          <div className="lg:col-span-3">
            <Controller
              name="invoiceNumber"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  label="ເລກທີໃບບິນ"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  error={!!errors.invoiceNumber}
                  helperText={errors.invoiceNumber?.message}
                  data-testid="input-invoice-number"
                />
              )}
            />
          </div>
          {/* ລົງວັນທີ */}
          <div className="lg:col-span-3">
            <Controller
              name="invoiceDate"
              control={control}
              render={({ field }) => (
                <DatePicker
                  label="ລົງວັນທີ"
                  required
                  value={field.value}
                  onChange={field.onChange}
                  error={!!errors.invoiceDate}
                  helperText={errors.invoiceDate?.message}
                />
              )}
            />
          </div>
        </div>
        <h4 className="font-bold text-md mb-2 mt-4">
          ບໍ່ໄດ້ປະຕິບັດພັນທະໃນເດືອນ
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* ຂໍ້ມູນ */}
          <div>
            <Controller
              name="notPerformedInfo"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  label="ຂໍ້ມູນ"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  error={!!errors.notPerformedInfo}
                  helperText={errors.notPerformedInfo?.message}
                  data-testid="input-description-2"
                />
              )}
            />
          </div>
          {/* ໝາຍເຫດ */}
          <div>
            <Controller
              name="note"
              control={control}
              render={({ field }) => (
                <InputTextfield
                  {...field}
                  label="ໝາຍເຫດ"
                  placeholder="ກະລຸນາລະບຸຂໍ້ມູນ"
                  required
                  error={!!errors.note}
                  helperText={errors.note?.message}
                  data-testid="input-note"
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
    </div>
  );
}
