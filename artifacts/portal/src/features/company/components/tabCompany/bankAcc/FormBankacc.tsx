"use client";

import InputAutocomplete from "@/shared/components/global/InputAutocomplete";
import InputSelect from "@/shared/components/global/InputSelect";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { useState, useEffect } from "react";
import { Button } from "@mui/material";
import { useCompanyInfo } from "@/features/company/hook/useCompanyInfo";
import {
  BANK_LIST,
  BANK_ACCOUNT_TYPES,
  CURRENCY_LIST,
} from "@/shared/constants";
import { DataFormBankAcc } from "./type";

interface FormBankaccProps {
  onClose: () => void;
  isInsert?: boolean;
  initialData?: DataFormBankAcc;
  onUpdate?: (data: DataFormBankAcc) => void;
}

export default function FormBankacc({
  onClose,
  isInsert = true,
  initialData,
  onUpdate,
}: Readonly<FormBankaccProps>) {
  const [index] = useState(0);
  const { handleCloseEdit } = useCompanyInfo();

  // State สำหรับ form fields
  const [formData, setFormData] = useState<DataFormBankAcc>({
    bankName: "",
    accountType: "",
    accountName: "",
    currency: "LAK",
    accountNumber: "",
  });

  // Map initialData เข้า form เมื่อ edit (มี initialData)
  useEffect(() => {
    if (initialData) {
      setFormData({
        bankName: initialData.bankName || "",
        accountType: initialData.accountType || "",
        accountName: initialData.accountName || "",
        currency: initialData.currency || "",
        accountNumber: initialData.accountNumber || "",
      });
    }
  }, [initialData]);

  const handleChange =
    (field: keyof DataFormBankAcc) => (value: string | null) => {
      setFormData((prev) => ({ ...prev, [field]: value || "" }));
    };

  const handleSave = () => {
    if (onUpdate) {
      onUpdate(formData);
    }
    handleCloseEdit(onClose);
  };

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <InputAutocomplete
            label="ຊື່ທະນາຄານ"
            placeholder="ເລືອກທະນາຄານ"
            items={BANK_LIST}
            item_value="name"
            item_text="name"
            required
            value={formData.bankName}
            onChange={(val) => handleChange("bankName")(String(val))}
            data_testid={`bank_name_import_export_account-${index}`}
          />
        </div>
        <div>
          <InputSelect
            label="ປະເພດບັນຊີ"
            placeholder="ເລືອກປະເພດບັນຊີ"
            items={BANK_ACCOUNT_TYPES}
            required
            value={formData.accountType}
            onChange={(val) => handleChange("accountType")(String(val))}
            data_testid={`account_type_import_export_account-${index}`}
          />
        </div>
        <div>
          <InputTextfield
            label="ຊື່ບັນຊີ"
            placeholder="ກະລຸນາປ້ອນຊື່ບັນຊີ"
            required
            value={formData.accountName}
            onChange={handleChange("accountName")}
            data_testid={`account_name_import_export_account-${index}`}
          />
        </div>
        <div className="grid grid-cols-12 gap-2">
          <div className="col-span-3">
            <InputSelect
              label="ສະກຸນເງິນ"
              placeholder="ເລືອກ"
              items={CURRENCY_LIST}
              required
              value={formData.currency}
              onChange={(val) => handleChange("currency")(String(val))}
              data_testid={`currency_guarantee_account-${index}`}
            />
          </div>
          <div className="col-span-9">
            <InputTextfield
              label="ເລກບັນຊີ"
              placeholder="ກະລຸນາປ້ອນເລກບັນຊີ"
              required
              value={formData.accountNumber}
              onChange={handleChange("accountNumber")}
              data_testid={`account_number_guarantee_account-${index}`}
            />
          </div>
        </div>
        <div className="md:col-span-2 flex justify-end items-center gap-4 mt-4">
          <Button
            variant="outlined"
            className="!rounded-xl !border-[#DEDDFF] !text-[#616161] !px-6 !normal-case"
            onClick={() => handleCloseEdit(onClose)}
            data-testid="close-dialog"
          >
            ຍົກເລີກ
          </Button>
          <Button
            variant="contained"
            className="!rounded-xl !bg-[#4F46E5] !text-white !px-6 !normal-case"
            onClick={handleSave}
            data-testid="save-dialog"
          >
            ບັນທຶກ
          </Button>
        </div>
      </div>
    </div>
  );
}
