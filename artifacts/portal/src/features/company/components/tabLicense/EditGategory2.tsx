"use client";

import { useStep4Form } from "@/features/companyVerify/hook/useStep4Form";
import DatePicker from "@/shared/components/global/DatePicker";
import FileUploadBox from "@/shared/components/global/FileUploadBox";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { Button } from "@mui/material";
import { LicenseData } from "./type/license";
import { useEffect, useState } from "react";
import { getFileTypeFromPath } from "@/shared/hooks/global";

interface EditGategory2Props {
  onClose: () => void;
  data: LicenseData[];
}
export default function EditGategory2({
  onClose,
  data,
}: Readonly<EditGategory2Props>) {
  const { CATEGORY2_DOCS } = useStep4Form();
  const [formData, setFormData] = useState<LicenseData[]>([]);
  const handleInputChange = (
    index: number,
    field: keyof LicenseData,
    value: string,
  ) => {
    const newFormData = [...formData];
    newFormData[index] = { ...newFormData[index], [field]: value };
    setFormData(newFormData);
  };

  useEffect(() => {
    if (data && data.length > 0) {
      setFormData(data);
    }
  }, [data]);
  return (
    <div>
      <div className="mt-6">
        <div className="flex justify-end items-center gap-6 sticky top-[77px] left-0 right-0 z-50 bg-white py-2">
          <Button
            variant="outlined"
            color="primary"
            className="!w-24"
            onClick={onClose}
          >
            ຍົກເລີກ
          </Button>
          <Button
            variant="contained"
            color="primary"
            disableElevation
            className="!w-32"
          >
            ບັນທຶກ
          </Button>
        </div>
        {CATEGORY2_DOCS.map((doc, index) => (
          <div key={doc.key}>
            <h5 className="text-sm font-bold mb-2">
              {index + 1}. {doc.label}
            </h5>
            <div className="mb-4 border border-[#DEDDFF] rounded-[12px] p-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <InputTextfield
                    label="ເລກທີຂອງເອກະສານ"
                    placeholder="ກະລຸນາລະບຸເລກທີຂອງເອກະສານ"
                    required
                    data-testid={`document_no_${doc.key}`}
                    value={formData[index]?.number || ""}
                    onChange={(e) =>
                      handleInputChange(index, "number", e || "")
                    }
                  />
                </div>
                <div>
                  <DatePicker
                    label="ວັນທີອອກເອກະສານ"
                    required
                    data-testid={`issue_date_${doc.key}`}
                    value={formData[index]?.date || ""}
                    onChange={(e) => handleInputChange(index, "date", e || "")}
                  />
                </div>
                <div>
                  <DatePicker
                    label="ວັນທີເອກະສານໝົດອາຍຸ"
                    required
                    data-testid={`expiry_date_${doc.key}`}
                    value={formData[index]?.expiry_date || ""}
                    onChange={(e) =>
                      handleInputChange(index, "expiry_date", e || "")
                    }
                  />
                </div>
                <div className="md:col-span-2">
                  <FileUploadBox
                    files={
                      formData[index]?.document?.url
                        ? [
                            {
                              file_name: "Document",
                              file_url: formData[index].document.url,
                              file_type: getFileTypeFromPath(
                                formData[index].document.url,
                              ),
                              file_size: 0,
                            },
                          ]
                        : []
                    }
                    onFilesChange={() => {}}
                    maxSizeMB={30}
                    label="ເອກະສານທີກ່ຽວຂ້ອງ"
                    required
                    data-testid={`files_${doc.key}`}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
