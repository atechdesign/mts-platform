"use client";

import FileUploadBox from "@/shared/components/global/FileUploadBox";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { PersonOutlineOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import Image from "next/image";

interface EditHeavyMachineryInfoProps {
  onClose: () => void;
}
export default function EditHeavyMachineryInfo({
  onClose,
}: Readonly<EditHeavyMachineryInfoProps>) {
  return (
    <div>
      <button
        type="button"
        onClick={() => {}}
        className="my-2 rounded-lg border border-[#DEDDFF] bg-[#F8FAFF] border-dashed h-20 w-20 flex flex-col items-center justify-center text-center cursor-pointer overflow-hidden"
        data-testid="image_upload"
      >
        {false ? (
          <Image
            src={""}
            alt="Machine"
            width={80}
            height={80}
            className="w-full h-full object-cover"
          />
        ) : (
          <>
            <div className="bg-[#F5F5F5] h-10 w-10 flex flex-col justify-center items-center rounded-lg mx-auto">
              <PersonOutlineOutlined />
            </div>
            <p className="text-xs mt-1">ອັບໂຫຼດຮູບ</p>
          </>
        )}
      </button>
      <input
        type="file"
        accept="image/*"
        className="hidden"
        ref={() => {}}
        onChange={() => {}}
        data-testid="image_input"
      />
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <InputTextfield
            label="ຊື່ເຄື່ອງຈັກ"
            placeholder="ກະລຸນາປ້ອນຊື່ເຄື່ອງຈັກ"
            required
            data-testid="machine_name"
          />
        </div>
        <div>
          <InputTextfield
            label="ຍີ່ຫໍ້ເຄື່ອງຈັກ"
            placeholder="ກະລຸນາປ້ອນຢີ່ຫໍ້ເຄື່ອງຈັກ"
            required
            data-testid="machine_brand"
          />
        </div>
        <div>
          <InputTextfield
            label="ລຸ້ນ"
            placeholder="ກະລຸນາປ້ອນລຸ້ນເຄື່ອງຈັກ"
            required
            data-testid="machine_model"
          />
        </div>
        <div>
          <InputTextfield
            label="ປີທີ່ຜະລິດ"
            placeholder="ກະລຸນາປ້ອນປີຜະລິດ"
            required
            data-testid="manufacture_year"
          />
        </div>
        <div>
          <InputTextfield
            label="ໝາຍເລກເຄື່ອງຈັກ"
            placeholder="ກະລຸນາປ້ອນໝາຍເລກເຄື່ອງຈັກ"
            required
            data-testid="machine_number"
          />
        </div>
        <div className="md:col-span-2">
          <FileUploadBox
            files={[]}
            onFilesChange={() => {}}
            maxSizeMB={30}
            label="ເອກະສານທີກ່ຽວຂ້ອງ"
            required
            data-testid="documents"
          />
        </div>
        <div className="md:col-span-2 flex justify-end items-center gap-6">
          <Button
            variant="outlined"
            color="primary"
            onClick={onClose}
            className="!w-24"
          >
            ຍົກເລີກ
          </Button>
          <Button
            variant="contained"
            color="primary"
            className="!w-32"
            disableElevation
          >
            ບັນທຶກ
          </Button>
        </div>
      </div>
    </div>
  );
}
