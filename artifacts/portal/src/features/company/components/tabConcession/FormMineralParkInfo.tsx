"use client";

import { useState, useEffect } from "react";
import FileUploadBox from "@/shared/components/global/FileUploadBox";
import InputSelect from "@/shared/components/global/InputSelect";
import InputTextfield from "@/shared/components/global/InputTextfield";
import {
  OWNERSHIP_TYPES,
  STOCKYARD_TYPES,
} from "@/shared/constants/verifyCompany";
import { Button } from "@mui/material";
import { MiningAreaData } from "./type/concessionType";

interface Props {
  onClose: () => void;
  onSubmit: (data: MiningAreaData) => void;
  initialData?: MiningAreaData;
  isInsert?: boolean;
}

export default function FormMineralParkInfo({
  onClose,
  onSubmit,
  initialData,
  isInsert,
}: Readonly<Props>) {
  const [formData, setFormData] = useState<MiningAreaData>({
    mining_area_name: "",
    mining_area_type: "",
    mining_area_location: "",
    mining_area_position: "",
    mining_area_size: "",
    mineral_volume: "",
    ownership_type: "",
    related_documents: [],
  });

  useEffect(() => {
    if (initialData) {
      setFormData({
        mining_area_name: initialData.mining_area_name || "",
        mining_area_type: initialData.mining_area_type || "",
        mining_area_location: initialData.mining_area_location || "",
        mining_area_position: initialData.mining_area_position || "",
        mining_area_size: initialData.mining_area_size || "",
        mineral_volume: initialData.mineral_volume || "",
        ownership_type: initialData.ownership_type || "",
        related_documents: initialData.related_documents || [],
      });
    }
  }, [initialData]);

  const handleChange = (field: keyof MiningAreaData, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {isInsert ? (
          <div className="md:col-span-2">
            <h4 className=" font-bold text-lg md:text-xl">ສ້າງລານພັກແຮ່ທາດ</h4>
          </div>
        ) : (
          <div className="md:col-span-2 flex justify-end items-center gap-4">
            <Button
              variant="outlined"
              onClick={onClose}
              color="primary"
              className="!w-24"
            >
              ຍົກເລີກ
            </Button>
            <Button
              variant="contained"
              color="primary"
              disableElevation
              className="!w-32"
              onClick={() => onSubmit(formData)}
            >
              ບັນທຶກ
            </Button>
          </div>
        )}
        <div>
          <InputTextfield
            label="ຊື່ລານພັກແຮ່ທາດ"
            placeholder="ກະລຸນາປ້ອນລານພັກແຮ່ທາດ"
            required
            value={formData.mining_area_name}
            onChange={(val) => handleChange("mining_area_name", val)}
          />
        </div>
        <div>
          <InputSelect
            label="ປະເພດລານພັກແຮ່ທາດ"
            placeholder="ເລືອກປະເພດ"
            required
            items={STOCKYARD_TYPES}
            optionLabelKey="name"
            optionValueKey="name"
            value={formData.mining_area_type}
            onChange={(val) => handleChange("mining_area_type", val)}
          />
        </div>
        <div>
          <InputTextfield
            label="ທີ່ຕັ້ງລານພັກແຮ່ທາດ"
            placeholder="ບ້ານ, ເມືອງ, ແຂວງ"
            required
            value={formData.mining_area_location}
            onChange={(val) => handleChange("mining_area_location", val)}
          />
        </div>
        <div>
          <InputTextfield
            label="ຕຳແໜ່ງທີ່ຕັ້ງ"
            placeholder="ກະລຸນາປ້ອນຕຳແໜ່ງທີ່ຕັ້ງ"
            required
            value={formData.mining_area_position}
            onChange={(val) => handleChange("mining_area_position", val)}
          />
        </div>
        <div>
          <InputTextfield
            label="ເນື້ອທີ່ລານພັກແຮ່ທາດ (HA)"
            placeholder="ກະລຸນາປ້ອນເນື້ອທີ່ລານພັກແຮ່ທາດ"
            required
            value={formData.mining_area_size}
            onChange={(val) => handleChange("mining_area_size", val)}
          />
        </div>
        <div>
          <InputTextfield
            label="ປະລິມານແຮ່ທາດທີ່ສາມາດຈັດເກັບໄດ້ (Tons)"
            placeholder="ກະລຸນາປ້ອນປະລິມານ"
            required
            value={formData.mineral_volume}
            onChange={(val) => handleChange("mineral_volume", val)}
          />
        </div>
        <div>
          <InputSelect
            label="ລັກສະນະການເປັນເຈົ້າຂອງ"
            placeholder="ເລືອກລັກສະນະ"
            items={OWNERSHIP_TYPES}
            optionLabelKey="name"
            optionValueKey="name"
            value={formData.ownership_type}
            onChange={(val) => handleChange("ownership_type", val)}
          />
        </div>
        {/* file input */}
        <div className="md:col-span-2">
          <FileUploadBox
            files={(formData.related_documents as any) || []}
            onFilesChange={(files) => handleChange("related_documents", files)}
            maxSizeMB={30}
            label="ເອກະສານທີກ່ຽວຂ້ອງ"
            required
          />
        </div>
        {isInsert && (
          <div className="md:col-span-2 flex justify-end items-center gap-6">
            <Button
              variant="outlined"
              onClick={onClose}
              color="primary"
              className="!w-24"
            >
              ຍົກເລີກ
            </Button>
            <Button
              variant="contained"
              color="primary"
              disableElevation
              className="!minw-32"
              onClick={() => onSubmit(formData)}
            >
              ເພີ່ມລານພັກແຮ່ທາດ
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
