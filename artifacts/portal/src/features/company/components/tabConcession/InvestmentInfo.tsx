"use client";

import { Chip, Button, Box, Typography } from "@mui/material";
import { EditOutlined } from "@mui/icons-material";
import CardFile from "@/shared/components/global/CardFile";
import { useEffect, useState } from "react";
import EditInvestmentInfo from "./EditInvestmentInfo";
import { useCompanyInfo } from "@/features/company/hook/useCompanyInfo";
import {
  formatDate,
  formatNumberWithComma,
  getBgCurrency,
  getColorStatus,
  getFileTypeFromPath,
  getImage,
  getTextStatus,
} from "@/shared/hooks/global";
import { FormData } from "./type/concessionType";
import { useConcession } from "./hook/useConcession";

export default function InvestmentInfo() {
  const { companyData } = useCompanyInfo();
  const { updateInvestmentInfo } = useConcession();
  const [openEdit, setOpenEdit] = useState<boolean>(false);
  const [formData, setFormData] = useState<FormData>({
    investment_form: "",
    investment_value_currency: "",
    investment_value: "",
    business_type: "",
    shareholders: [],
    registered_capital_currency: "",
    registered_capital: "",
    investment_permit_number: "",
    investment_permit_date: "",
    valid_period: "",
  });

  const onSubmit = (data: FormData) => {
    setOpenEdit(false);
    updateInvestmentInfo(data);
    setFormData(data);
  };

  useEffect(() => {
    if (companyData) {
      setFormData({
        investment_form:
          companyData?.company_verification?.step3?.investment_form || "",
        investment_value_currency:
          companyData?.company_verification?.step3?.investment_value_currency ||
          "",
        investment_value:
          companyData?.company_verification?.step3?.investment_value?.toLocaleString() ||
          "",
        business_type:
          companyData?.company_verification?.step3?.business_type || "",
        shareholders:
          companyData?.company_verification?.step3?.shareholders || [],
        registered_capital_currency:
          companyData?.company_verification?.step3
            ?.registered_capital_currency || "",
        registered_capital:
          companyData?.company_verification?.step3?.registered_capital || "",
        investment_permit_number:
          companyData?.company_verification?.step3?.investment_permit_number ||
          "",
        investment_permit_date:
          companyData?.company_verification?.step3?.investment_permit_date ||
          "",
        valid_period:
          companyData?.company_verification?.step3?.valid_period || "",
      });
    }
  }, [companyData]);
  return (
    <div className="bg-white rounded-[12px] shadow-company p-4 md:p-6">
      {openEdit ? (
        <EditInvestmentInfo
          onClose={() => setOpenEdit(false)}
          onSubmit={onSubmit}
        />
      ) : (
        <div>
          <div className="flex flex-col md:flex-row gap-2 md:gap-4 items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <h4 className="text-[#202020] font-bold text-lg md:text-xl">
                ຂໍ້ມູນການລົງທຶນ
              </h4>
              <Chip
                label={getTextStatus(
                  companyData?.company_verification?.section_approvals
                    ?.step3_investment_info?.status || "",
                )}
                size="small"
                className={`${getColorStatus(
                  companyData?.company_verification?.section_approvals
                    ?.step3_investment_info?.status || "",
                )} !font-medium !rounded-full`}
              />
            </div>
            <Button
              variant="outlined"
              startIcon={<EditOutlined />}
              size="small"
              className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50"
              onClick={() => setOpenEdit(true)}
              data-testid="edit-investment-info"
            >
              ແກ້ໄຂ
            </Button>
          </div>
          <div className=" border border-[#DEDDFF] rounded-[12px] p-4 md:p-6 mb-4">
            <div className=" grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <p className="text-[#616161] mb-1">ຮູບການລົງທຶນ</p>
                <p className="font-bold">{formData?.investment_form || "-"}</p>
              </div>
              <div className="lg:col-span-2">
                <p className="text-[#616161] mb-1">ທຶນຈົດທະບຽນ</p>
                <Box className="flex items-center gap-2">
                  <Chip
                    label={formData?.investment_value_currency || "0"}
                    size="small"
                    className={`!rounded-md !font-bold ${getBgCurrency(
                      formData?.investment_value_currency || "-",
                    )}`}
                  />
                  <Typography className="!text-[#202020] !font-bold">
                    {formatNumberWithComma(formData?.investment_value || "0") ||
                      "0"}
                  </Typography>
                </Box>
              </div>
              <div>
                <p className="text-[#616161] mb-1">ປະເພດວິສາຫະກິດ</p>
                <p className="font-bold">{formData?.business_type || "-"}</p>
              </div>
              <div>
                <p className="text-[#616161] mb-1">ປະເທດ</p>
                <p className="font-bold">
                  {formData?.shareholders?.[0]?.country || "-"}-
                  {formData?.shareholders?.[1]?.country || "-"}
                </p>
              </div>
              <div>
                <p className="text-[#616161] mb-1">ຖືຫຸ້ນ/ເປີເຊັນ</p>
                <p className="font-bold">
                  {formData?.shareholders?.[0]?.country || "-"} (
                  {formData?.shareholders?.[0]?.share_percent || "-"}) -
                  {formData?.shareholders?.[1]?.country || "-"} (
                  {formData?.shareholders?.[1]?.share_percent || "-"})
                </p>
              </div>
              <div>
                <p className="text-[#616161] mb-1">ມູນຄ່າການລົງທຶນ</p>
                <Box className="flex items-center gap-2">
                  <Chip
                    label={formData?.registered_capital_currency || "-"}
                    size="small"
                    className={`!rounded-md !font-bold ${getBgCurrency(
                      formData?.registered_capital_currency || "-",
                    )}`}
                  />
                  <Typography className="!text-[#202020] !font-bold">
                    {formatNumberWithComma(
                      formData?.registered_capital || "0",
                    ) || "0"}
                  </Typography>
                </Box>
              </div>
              <div className="lg:col-span-2">
                <p className="text-[#616161] mb-1">ໃບອະນຸຍາດລົງທຶນ ເລກທີ</p>
                <p className="font-bold">
                  {formData?.investment_permit_number || "-"}
                </p>
              </div>
              <div>
                <p className="text-[#616161] mb-1">ໃບອະນຸຍາດລົງທຶນ ລົງວັນທີ</p>
                <p className="font-bold">
                  {formatDate(formData?.investment_permit_date || "") || "-"}
                </p>
              </div>
              <div>
                <p className="text-[#616161] mb-1">ຢູ່ໃນໄລຍະ</p>
                <Chip
                  label={`${formData?.valid_period}`}
                  size="small"
                  className="!bg-[#F7FFFA] !text-[#00C853] !font-medium"
                />
              </div>
            </div>
          </div>
          <p className="text-[#616161] mb-2">ອັບໂຫຼດເອກະສານທີ່ກ່ຽວຂ້ອງ</p>
          {companyData?.company_verification?.step3?.related_documents
            ?.length === 0 ? (
            <p className="text-[#616161] mb-2">ບໍ່ມີເອກະສານທີ່ກ່ຽວຂ້ອງ</p>
          ) : (
            companyData?.company_verification?.step3?.related_documents?.map(
              (file, idx) => (
                <div key={"key" + idx}>
                  <CardFile
                    fileName="document.pdf"
                    fileUrl={getImage(file || "") || ""}
                    fileType={getFileTypeFromPath(file || "")}
                    fileSize={0}
                  />
                </div>
              ),
            )
          )}
        </div>
      )}
    </div>
  );
}
