"use client";

import { EditOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import TableCategory from "./TableCategory";
import { useEffect, useState } from "react";

import EditGategory1 from "./EditGategory1";
import EditGategory2 from "./EditGategory2";
import EditGategory3 from "./EditGategory3";
import { useCompanyInfo } from "../../hook/useCompanyInfo";
import { formatDate } from "@/shared/hooks/global";
import { LicenseData, Category } from "./type/license";

export default function LicenseInfo() {
  const { companyData } = useCompanyInfo();
  const [isEditCategory, setIsEditCategory] = useState<number>(0);

  const [dataCategory1, setDataCategory1] = useState<LicenseData[]>([]);
  const [dataCategory2, setDataCategory2] = useState<LicenseData[]>([]);
  const [dataCategory3, setDataCategory3] = useState<LicenseData[]>([]);

  const category1: Category[] = [
    {
      tag: "investment_permit_document",
      label: "ເອກະສານອະນຸຍາດລົງທຶນ",
      status:
        companyData?.company_verification?.section_approvals
          ?.step4_investment_permit_document?.status || "",
    },
    {
      tag: "contract_project_document",
      label: "ເອກະສານໂຄງການສຳປະທານ",
      status:
        companyData?.company_verification?.section_approvals
          ?.step4_contract_project_document?.status || "",
    },
    {
      tag: "import_export_registration",
      label: "ໃບຢັ້ງຢືນການລົງທະບຽນຜູ້ນຳເຂົ້າ ແລະ ສົ່ງອອກສິນຄ້າ",
      status:
        companyData?.company_verification?.section_approvals
          ?.step4_import_export_registration?.status || "",
    },
    {
      tag: "import_export_account_document",
      label:
        "ໜັງສືຢັ້ງຢືນແຈ້ງລົງທະບຽນເພື່ອເປີດ ຫຼື ຫັນບັນຊີເງິນຝາກກ່ຽວກັບການນຳເຂົ້າ - ສົ່ງອອກ",
      status:
        companyData?.company_verification?.section_approvals
          ?.step4_import_export_account_document?.status || "",
    },
    {
      tag: "annual_tax_certificate",
      label: "ໃບຢັ້ງຢືນການມອບອາກອນປະຈຳປີ",
      status:
        companyData?.company_verification?.section_approvals
          ?.step4_annual_tax_certificate?.status || "",
    },
  ];

  const category2: Category[] = [
    {
      tag: "exploration_contract",
      label: "ສັນຍາສຳປະທານເພື່ອດຳເນີນການຊອກຄົ້ນ - ສຳຫຼວດແຮ່ທາດ",
      status:
        companyData?.company_verification?.section_approvals
          ?.step4_exploration_contract?.status || "",
    },
    {
      tag: "exploration_survey_contract",
      label: "ສັນຍາການຊອກຄົ້ນສຳຫຼວດແຮ່ທາດ",
      status:
        companyData?.company_verification?.section_approvals
          ?.step4_exploration_survey_contract?.status || "",
    },
  ];

  const category3: Category[] = [
    {
      tag: "development_contract",
      label: "ເອກະສານສັນຍາສຳປະທານພັດທະນາບໍ່ແຮ່",
      status:
        companyData?.company_verification?.section_approvals
          ?.step4_development_contract?.status || "",
    },
    {
      tag: "mining_permit",
      label: "ເອກະສານໃບອະນຸຍາດຂຸດຄົ້ນບໍ່ແຮ່",
      status:
        companyData?.company_verification?.section_approvals
          ?.step4_mining_permit?.status || "",
    },
    {
      tag: "processing_permit",
      label: "ເອກະສານອະນຸຍາດດຳເນີນກິດຈະການປຸງແຕ່ງແຮ່ທາດ",
      status:
        companyData?.company_verification?.section_approvals
          ?.step4_processing_permit?.status || "",
    },
    {
      tag: "mineral_trading_permit",
      label:
        "ເອກະສານອະນຸຍາດດຳເນີນກິດຈະການສະເພາະຊື້ - ຂາຍແຮ່ທາດ ແລະ ຜະລິດຕະພັນແຮ່ທາດ",
      status:
        companyData?.company_verification?.section_approvals
          ?.step4_mineral_trading_permit?.status || "",
    },
    {
      tag: "feasibility_study",
      label: "ບົດວິພາກເສດຖະກິດ (FS)",
      status:
        companyData?.company_verification?.section_approvals
          ?.step4_feasibility_study?.status || "",
    },
    {
      tag: "esia",
      label: "ບົດວິພາກຜົນກະທົບທາງດ້ານສັງຄົມ ແລະ ສິ່ງແວດລ້ອມ (ESIA)",
      status:
        companyData?.company_verification?.section_approvals?.step4_esia
          ?.status || "",
    },
  ];

  const setDataTable = () => {
    const tag1 =
      category1.map((item, index) => ({
        id: index + 1,
        item: item.label,
        number:
          companyData?.company_verification?.step4?.[item.tag]
            ?.document_number || "-",
        date:
          formatDate(
            companyData?.company_verification?.step4?.[item.tag]?.issue_date ||
              "",
          ) || "-",
        expiry_date:
          formatDate(
            companyData?.company_verification?.step4?.[item.tag]?.expiry_date ||
              "",
          ) || "-",
        document: {
          url:
            companyData?.company_verification?.step4?.[item.tag]
              ?.document_file || "",
        },
        status: item.status,
      })) || [];
    setDataCategory1(tag1);

    const tag2 =
      category2.map((item, index) => ({
        id: index + 1,
        item: item.label,
        number:
          companyData?.company_verification?.step4?.[item.tag]
            ?.document_number || "-",
        date:
          formatDate(
            companyData?.company_verification?.step4?.[item.tag]?.issue_date ||
              "",
          ) || "-",
        expiry_date:
          formatDate(
            companyData?.company_verification?.step4?.[item.tag]?.expiry_date ||
              "",
          ) || "-",
        document: {
          url:
            companyData?.company_verification?.step4?.[item.tag]
              ?.document_file || "",
        },
        status: item.status,
      })) || [];
    setDataCategory2(tag2);

    const tag3 =
      category3.map((item, index) => ({
        id: index + 1,
        item: item.label,
        number:
          companyData?.company_verification?.step4?.[item.tag]
            ?.document_number || "-",
        date:
          formatDate(
            companyData?.company_verification?.step4?.[item.tag]?.issue_date ||
              "",
          ) || "-",
        expiry_date:
          formatDate(
            companyData?.company_verification?.step4?.[item.tag]?.expiry_date ||
              "",
          ) || "-",
        document: {
          url:
            companyData?.company_verification?.step4?.[item.tag]
              ?.document_file || "",
        },
        status: item.status,
        obligations:
          item.tag === "development_contract"
            ? {
                concession_fee: (
                  companyData?.company_verification?.step4?.[item.tag] as any
                )?.concession_fee,
                social_development_fund: (
                  companyData?.company_verification?.step4?.[item.tag] as any
                )?.social_development_fund,
                local_development_fund: (
                  companyData?.company_verification?.step4?.[item.tag] as any
                )?.local_development_fund,
                project_management_fund: (
                  companyData?.company_verification?.step4?.[item.tag] as any
                )?.project_management_fund,
                staff_training_fund: (
                  companyData?.company_verification?.step4?.[item.tag] as any
                )?.staff_training_fund,
                environmental_protection_fund: (
                  companyData?.company_verification?.step4?.[item.tag] as any
                )?.environmental_protection_fund,
              }
            : undefined,
      })) || [];
    setDataCategory3(tag3);
  };

  useEffect(() => {
    setDataTable();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [companyData]);

  return (
    <div className="bg-white rounded-[12px] shadow-company p-4 md:p-6">
      <h4 className="text-md md:text-lg !font-bold !text-[#202020] mb-4">
        ຂໍ້ມູນສັນຍາ ແລະ ໃບອະນຸຍາດ (ລວມທັງຂໍ້ມູນການປະຕິບັດພັນທະຕິດພັນ)
      </h4>
      {isEditCategory === 1 && (
        <div>
          <h4 className="text-lg md:text-xl font-bold mb-4 text-center text-primary">
            ແກ້ໄຂເອກະສານໝວດທີ #1
          </h4>
          <EditGategory1
            data={dataCategory1}
            onClose={() => setIsEditCategory(0)}
          />
        </div>
      )}

      {isEditCategory === 2 && (
        <div>
          <h4 className="text-lg md:text-xl font-bold mb-4 text-center text-primary">
            ແກ້ໄຂເອກະສານໝວດທີ #2
          </h4>
          <EditGategory2
            data={dataCategory2}
            onClose={() => setIsEditCategory(0)}
          />
        </div>
      )}

      {isEditCategory === 3 && (
        <div>
          <h4 className="text-lg md:text-xl font-bold mb-4 text-center text-primary">
            ແກ້ໄຂເອກະສານໝວດທີ #3
          </h4>
          <EditGategory3
            data={dataCategory3}
            onClose={() => setIsEditCategory(0)}
          />
        </div>
      )}

      {isEditCategory === 0 && (
        <div className="border border-[#DEDDFF] rounded-[12px] p-4 md:p-6">
          <div className="mb-6">
            <div className="flex justify-between items-center mb-4">
              <h6 className="text-md md:text-lg !font-bold !text-[#202020]">
                ເອກະສານໝວດທີ #1
              </h6>
              {/* btn edit */}
              <Button
                variant="outlined"
                startIcon={<EditOutlined />}
                size="small"
                className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50"
                onClick={() => setIsEditCategory(1)}
                data-testid="edit-category-1"
              >
                ແກ້ໄຂ
              </Button>
            </div>
            <TableCategory data={dataCategory1} />
          </div>
          <div className="mb-6">
            <div className="flex justify-between items-center mb-4">
              <h6 className="text-md md:text-lg !font-bold !text-[#202020]">
                ເອກະສານໝວດທີ #2
              </h6>

              {/* btn edit */}
              <Button
                variant="outlined"
                startIcon={<EditOutlined />}
                size="small"
                className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50"
                onClick={() => setIsEditCategory(2)}
                data-testid="edit-category-2"
              >
                ແກ້ໄຂ
              </Button>
            </div>
            <TableCategory data={dataCategory2} />
          </div>
          <div className="mb-6">
            <div className="flex justify-between items-center mb-4">
              <h6 className="text-md md:text-lg !font-bold !text-[#202020]">
                ເອກະສານໝວດທີ #3
              </h6>
              {/* btn edit */}
              <Button
                variant="outlined"
                startIcon={<EditOutlined />}
                size="small"
                className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white hover:!bg-slate-50"
                onClick={() => setIsEditCategory(3)}
                data-testid="edit-category-3"
              >
                ແກ້ໄຂ
              </Button>
            </div>
            <TableCategory data={dataCategory3} />
          </div>
        </div>
      )}
    </div>
  );
}
