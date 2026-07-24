"use client";

import { useState, useEffect } from "react";
import { useCompanyVerify } from "@/features/companyVerify/hook/useCompanyVerify";
import { useCompanyInfo } from "@/features/company/hook/useCompanyInfo";
import DatePicker from "@/shared/components/global/DatePicker";
import InputSelect from "@/shared/components/global/InputSelect";
import InputTextfield from "@/shared/components/global/InputTextfield";
import {
  INVESTMENT_FORMS,
  ENTERPRISE_TYPES,
} from "@/shared/constants/verifyCompany";
import { Button } from "@mui/material";
import { FormData, ShareholderData } from "./type/concessionType";

interface Props {
  onClose: () => void;
  onSubmit: (data: FormData) => void;
}

export default function EditInvestmentInfo({
  onClose,
  onSubmit,
}: Readonly<Props>) {
  const { CURRENCY_LIST } = useCompanyVerify();
  const { companyData } = useCompanyInfo();

  const [formData, setFormData] = useState<FormData>({
    investment_form: "",
    investment_value_currency: "",
    investment_value: "",
    business_type: "",
    shareholders: [
      { country: "", share_percent: "" },
      { country: "", share_percent: "" },
    ],
    registered_capital_currency: "",
    registered_capital: "",
    investment_permit_number: "",
    investment_permit_date: "",
    valid_period: "",
  });

  // Map data from companyData when component mounts
  useEffect(() => {
    const step3 = companyData?.company_verification?.step3;
    if (step3) {
      setFormData({
        investment_form: step3.investment_form || "",
        investment_value_currency: step3.investment_value_currency || "",
        investment_value: step3.investment_value?.toString() || "",
        business_type: step3.business_type || "",
        shareholders: [
          {
            country: step3.shareholders?.[0]?.country || "",
            share_percent: step3.shareholders?.[0]?.share_percent || "",
          },
          {
            country: step3.shareholders?.[1]?.country || "",
            share_percent: step3.shareholders?.[1]?.share_percent || "",
          },
        ],
        registered_capital_currency: step3.registered_capital_currency || "",
        registered_capital: step3.registered_capital || "",
        investment_permit_number: step3.investment_permit_number || "",
        investment_permit_date: step3.investment_permit_date || "",
        valid_period: step3.valid_period || "",
      });
    }
  }, [companyData]);

  const handleChange = (
    field: keyof FormData,
    value: string | number | null,
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value?.toString() || "" }));
  };

  const handleShareholderChange = (
    index: number,
    field: keyof ShareholderData,
    value: string | null,
  ) => {
    setFormData((prev) => {
      const newShareholders = [...prev.shareholders];
      newShareholders[index] = {
        ...newShareholders[index],
        [field]: value || "",
      };
      return { ...prev, shareholders: newShareholders };
    });
  };

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className=" md:col-span-2 flex justify-end gap-4">
          <Button
            variant="outlined"
            color="primary"
            disableElevation
            className="!w-24"
            onClick={onClose}
            data-testid="close-edit-investment-info"
          >
            ຍົກເລີກ
          </Button>
          <Button
            variant="contained"
            color="primary"
            disableElevation
            className="!w-32"
            data-testid="save-edit-investment-info"
            onClick={() => onSubmit(formData)}
          >
            ບັນທຶກ
          </Button>
        </div>
        <div>
          <InputSelect
            label="ຮູບການລົງທຶນ"
            placeholder="ກະລຸນາປ້ອນຮູບການລົງທຶນ"
            required
            optionValueKey="name"
            optionLabelKey="name"
            items={INVESTMENT_FORMS}
            value={formData.investment_form}
            onChange={(value) => handleChange("investment_form", value)}
            data-testid="investment_form"
          />
        </div>
        <div className="grid grid-cols-12 gap-2">
          <div className="col-span-12 md:col-span-3">
            <InputSelect
              label="ສະກຸນເງິນ"
              placeholder="ເລືອກສະກຸນເງິນ"
              required
              items={CURRENCY_LIST}
              value={formData.investment_value_currency}
              onChange={(value) =>
                handleChange("investment_value_currency", value)
              }
              data-testid="investment_value_currency"
            />
          </div>
          <div className="col-span-12 md:col-span-9">
            <InputTextfield
              label="ທຶນຈົດທະບຽນ"
              placeholder="ທຶນຈົດທະບຽນ"
              type="number"
              required
              value={formData.investment_value}
              onChange={(value) => handleChange("investment_value", value)}
            />
          </div>
        </div>
        <div>
          <InputSelect
            label="ປະເພດວິສາຫະກິດ"
            placeholder="ກະລຸນາປ້ອນປະເພດວິສາຫະກິດ"
            required
            optionValueKey="name"
            optionLabelKey="name"
            items={ENTERPRISE_TYPES}
            value={formData.business_type}
            onChange={(value) => handleChange("business_type", value)}
            data-testid="enterprise_type"
          />
        </div>
        <div className="grid grid-cols-12 gap-2">
          <div className="col-span-6 md:col-span-4">
            <InputTextfield
              label="ປະເທດ"
              placeholder="ກະລຸນາປ້ອນປະເທດ"
              required
              value={formData.shareholders[0]?.country}
              onChange={(value) => handleShareholderChange(0, "country", value)}
            />
          </div>
          <div className="col-span-6 md:col-span-2">
            <InputTextfield
              type="number"
              label="ຖືຫຸ້ນ/ເປີເຊັນ"
              placeholder="ກະລຸນາປ້ອນຈຳນວນ"
              required
              value={`${formData?.shareholders?.[0]?.share_percent}` || ""}
              onChange={(value) =>
                handleShareholderChange(0, "share_percent", value)
              }
            />
          </div>
          <div className="col-span-6 md:col-span-4">
            <InputTextfield
              label="ປະເທດ"
              placeholder="ກະລຸນາປ້ອນປະເທດ"
              required
              value={formData.shareholders[1]?.country}
              onChange={(value) => handleShareholderChange(1, "country", value)}
            />
          </div>
          <div className="col-span-6 md:col-span-2">
            <InputTextfield
              type="number"
              label="ຖືຫຸ້ນ/ເປີເຊັນ"
              placeholder="ກະລຸນາປ້ອນຈຳນວນ"
              required
              value={`${formData?.shareholders?.[1]?.share_percent}` || ""}
              onChange={(value) =>
                handleShareholderChange(1, "share_percent", value)
              }
            />
          </div>
        </div>
        <div className="grid grid-cols-12 gap-2">
          <div className="col-span-12 md:col-span-3">
            <InputSelect
              label="ສະກຸນເງິນ"
              placeholder="ເລືອກສະກຸນເງິນ"
              required
              items={CURRENCY_LIST}
              value={formData.registered_capital_currency}
              onChange={(value) =>
                handleChange("registered_capital_currency", value)
              }
              data-testid="registered_capital_currency"
            />
          </div>
          <div className="col-span-12 md:col-span-9">
            <InputTextfield
              label="ມູນຄ່າການລົງທຶນ"
              placeholder="ກະລຸນາປ້ອນມູນຄ່າການລົງທຶນ"
              type="number"
              required
              value={formData.registered_capital}
              onChange={(value) => handleChange("registered_capital", value)}
            />
          </div>
        </div>
        <div>
          <InputTextfield
            label="ໃບອະນຸຍາດລົງທຶນ ເລກທີ"
            placeholder="ກະລຸນາປ້ອນໃບອະນຸຍາດລົງທຶນ ເລກທີ"
            required
            value={formData.investment_permit_number}
            onChange={(value) =>
              handleChange("investment_permit_number", value)
            }
          />
        </div>
        <div>
          <DatePicker
            label="ໃບອະນຸຍາດລົງທຶນ ລົງວັນທີ"
            required
            value={formData.investment_permit_date}
            onChange={(value) => handleChange("investment_permit_date", value)}
          />
        </div>
        <div>
          <InputTextfield
            label="ຢູ່ໃນໄລຍະ"
            placeholder="ກະລຸນາປ້ອນໄລຍະໂຄງການ"
            required
            value={`${formData?.valid_period}` || ""}
            onChange={(value) => handleChange("valid_period", value)}
          />
        </div>
      </div>
    </div>
  );
}
