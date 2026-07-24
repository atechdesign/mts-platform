"use client";

import { useState, useEffect } from "react";
import { Button, Box } from "@mui/material";
import InputTextfield from "@/shared/components/global/InputTextfield";
import FileUploadBox, {
  UploadedFile,
} from "@/shared/components/global/FileUploadBox";
import { useCompanyInfo } from "@/features/company/hook/useCompanyInfo";
import { getImage } from "@/shared/hooks/global";

interface FormEnterpriseInfoProps {
  onClose: () => void;
}

export default function FormEnterpriseInfo({
  onClose,
}: Readonly<FormEnterpriseInfoProps>) {
  const { companyData } = useCompanyInfo();

  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [logoFiles, setLogoFiles] = useState<UploadedFile[]>([]);
  const [businessIdFiles, setBusinessIdFiles] = useState<UploadedFile[]>([]);

  useEffect(() => {
    if (companyData?.regis_request) {
      setPhone(companyData.regis_request.phone_of_business || "");
      setEmail(companyData.regis_request.email_of_business || "");

      if (companyData.regis_request.logo_company) {
        setLogoFiles([
          {
            file_name: "logo.png",
            file_size: 0,
            file_type: 1,
            file_url: getImage(companyData.regis_request.logo_company) || "",
          },
        ]);
      }

      if (companyData.regis_request.business_id_img) {
        setBusinessIdFiles([
          {
            file_name: "Document.pdf",
            file_size: 0,
            file_type: 2,
            file_url: getImage(companyData.regis_request.business_id_img) || "",
          },
        ]);
      }
    }
  }, [companyData]);

  const handleSave = () => {
    // In a real application, this would call an API
    console.log("Saving enterprise info:", {
      phone,
      email,
      logoFiles,
      businessIdFiles,
    });
    onClose();
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="md:col-span-2">
          <FileUploadBox
            label="ໂລໂກ້ບໍລິສັດ"
            files={logoFiles}
            onFilesChange={setLogoFiles}
            acceptedTypes={["image/png", "image/jpg", "image/jpeg"]}
            maxSizeMB={30}
          />
        </div>

        <div>
          <InputTextfield
            label="ຂໍ້ມູນເບີໂທລະສັບທີ່ຢູ່ໃນທະບຽນວິສາຫະກິດ"
            placeholder="ກະລຸນາປ້ອນເບີໂທລະສັບ"
            value={phone}
            onChange={(val) => setPhone(val || "")}
            required
          />
        </div>

        <div>
          <InputTextfield
            label="ອີເມວ (ຖ້າມີ)"
            placeholder="ກະລຸນາປ້ອນອີເມວ"
            value={email}
            onChange={(val) => setEmail(val || "")}
          />
        </div>

        <div className="md:col-span-2">
          <FileUploadBox
            label="ໃບທະບຽນວິສາຫະກິດ"
            files={businessIdFiles}
            onFilesChange={setBusinessIdFiles}
            required
          />
        </div>
      </div>

      <Box className="flex justify-end gap-3 pt-4">
        <Button
          variant="outlined"
          className="!rounded-xl !border-[#DEDDFF] !text-[#616161] !px-8 !normal-case"
          onClick={onClose}
        >
          ຍົກເລີກ
        </Button>
        <Button
          variant="contained"
          className="!rounded-xl !bg-[#4F46E5] !text-white !px-8 !normal-case"
          onClick={handleSave}
        >
          ບັນທຶກ
        </Button>
      </Box>
    </div>
  );
}
