"use client";

import { useState, useEffect } from "react";
import { Button, Box, Typography } from "@mui/material";
import InputTextfield from "@/shared/components/global/InputTextfield";
import DatePicker from "@/shared/components/global/DatePicker";
import FileUploadBox, {
  UploadedFile,
} from "@/shared/components/global/FileUploadBox";
import { useCompanyInfo } from "@/features/company/hook/useCompanyInfo";
import { getImage } from "@/shared/hooks/global";

interface FormPersonalInfoProps {
  onClose: () => void;
}

export default function FormPersonalInfo({
  onClose,
}: Readonly<FormPersonalInfoProps>) {
  const { companyData } = useCompanyInfo();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [identifyCode, setIdentifyCode] = useState("");
  const [identifyExp, setIdentifyExp] = useState<string | null>(null);

  const [identifyFiles, setIdentifyFiles] = useState<UploadedFile[]>([]);
  const [identifyWithPersonFiles, setIdentifyWithPersonFiles] = useState<
    UploadedFile[]
  >([]);

  useEffect(() => {
    if (companyData?.regis_request) {
      setFirstName(companyData.regis_request.first_name_of_owner || "");
      setLastName(companyData.regis_request.last_name_of_owner || "");
      setPhone(companyData.regis_request.phone_of_owner || "");
      setAddress(companyData.regis_request.address || "");
      setIdentifyCode(companyData.regis_request.identify_code || "");
      setIdentifyExp(companyData.regis_request.identify_exp || null);

      if (companyData.regis_request.identify_img) {
        setIdentifyFiles([
          {
            file_name: "ບັດປະຈຳຕົວ.pdf",
            file_size: 0,
            file_type: 2,
            file_url: getImage(companyData.regis_request.identify_img) || "",
          },
        ]);
      }

      if (companyData.regis_request.identify_with_person_img) {
        setIdentifyWithPersonFiles([
          {
            file_name: "Photo.jpg",
            file_size: 0,
            file_type: 1,
            file_url:
              getImage(companyData.regis_request.identify_with_person_img) ||
              "",
          },
        ]);
      }
    }
  }, [companyData]);

  const handleSave = () => {
    // In a real application, this would call an API
    console.log("Saving personal info:", {
      firstName,
      lastName,
      phone,
      address,
      identifyCode,
      identifyExp,
      identifyFiles,
      identifyWithPersonFiles,
    });
    onClose();
  };

  return (
    <div className="space-y-6">
      <Box>
        <Typography className="!font-bold !text-[#202020] !mb-4">
          ຂໍ້ມູນເຈົ້າຂອງບໍລິສັດ
        </Typography>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <InputTextfield
              label="ຊື່"
              placeholder="ກະລຸນາປ້ອນຊື່"
              value={firstName}
              onChange={(val) => setFirstName(val || "")}
              required
            />
          </div>
          <div>
            <InputTextfield
              label="ນາມສະກຸນ"
              placeholder="ກະລຸນາປ້ອນນາມສະກຸນ"
              value={lastName}
              onChange={(val) => setLastName(val || "")}
              required
            />
          </div>
          <div>
            <InputTextfield
              label="ເບີໂທຕິດຕໍ່ (ບໍລິສັດ/ສ່ວນຕົວ) ຫຼື WhatsApp"
              placeholder="ກະລຸນາປ້ອນເບີໂທລະສັບ"
              value={phone}
              onChange={(val) => setPhone(val || "")}
              required
            />
          </div>
          <div>
            <InputTextfield
              label="ທີ່ຢູ່ປັດຈຸບັນ"
              placeholder="ກະລຸນາປ້ອນທີ່ຢູ່"
              value={address}
              onChange={(val) => setAddress(val || "")}
              required
            />
          </div>
        </div>
      </Box>

      <Box>
        <Typography className="!font-bold !text-[#202020] !mb-4">
          ເອກະສານຢືນຢັນຕົວຕົນ
        </Typography>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <InputTextfield
              label="ເລກທີບັດປະຈຳຕົວ"
              placeholder="ກະລຸນາປ້ອນເລກທີບັດປະຈຳຕົວ"
              value={identifyCode}
              onChange={(val) => setIdentifyCode(val || "")}
              required
            />
          </div>
          <div>
            <DatePicker
              label="ວັນທີໝົດອາຍຸ"
              value={identifyExp}
              onChange={setIdentifyExp}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <FileUploadBox
              label="ໄຟລ໌ບັດປະຈຳຕົວ"
              files={identifyFiles}
              onFilesChange={setIdentifyFiles}
              required
            />
          </div>
          <div>
            <FileUploadBox
              label="ຮູບພາບຢືນຢັນຕົວຕົນ"
              files={identifyWithPersonFiles}
              onFilesChange={setIdentifyWithPersonFiles}
              acceptedTypes={["image/png", "image/jpg", "image/jpeg"]}
              required
            />
          </div>
        </div>
      </Box>

      <Box className="flex justify-end gap-3 pt-4 border-t border-[#DEDDFF]">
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
