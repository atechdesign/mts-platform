"use client";

import { useStep4Form } from "@/features/companyVerify/hook/useStep4Form";
import DatePicker from "@/shared/components/global/DatePicker";
import FileUploadBox from "@/shared/components/global/FileUploadBox";
import InputSelect from "@/shared/components/global/InputSelect";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { Button } from "@mui/material";
import { useEffect, useState } from "react";
import { LicenseData, ObligationData } from "./type/license";
import { getFileTypeFromPath } from "@/shared/hooks/global";

interface EditGategory3Props {
  onClose: () => void;
  data: LicenseData[];
}
export default function EditGategory3({
  onClose,
  data,
}: Readonly<EditGategory3Props>) {
  const {
    CATEGORY3_DOCS,
    OBLIGATION_LABELS,
    CURRENCY_LIST,
    PAYMENT_CONDITIONS,
  } = useStep4Form();
  const [formData, setFormData] = useState<LicenseData[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (data && data.length > 0) {
      setFormData(data);
    }
  }, [data]);

  const handleInputChange = (
    index: number,
    field: keyof LicenseData,
    value: string,
  ) => {
    const newFormData = [...formData];
    newFormData[index] = { ...newFormData[index], [field]: value };
    setFormData(newFormData);
  };

  const handleObligationChange = (
    docIndex: number,
    obligationKey: string,
    field: keyof ObligationData,
    value: string,
  ) => {
    const newFormData = [...formData];
    const docData = newFormData[docIndex];
    docData.obligations ??= {};
    if (!docData.obligations[obligationKey]) {
      docData.obligations[obligationKey] = {
        amount: "",
        currency: "",
        payment_condition: "",
        payment_date: "",
      };
    }
    docData.obligations[obligationKey] = {
      ...docData.obligations[obligationKey],
      [field]: value,
    };
    setFormData(newFormData);
  };

  const handleSave = () => {
    setLoading(true);
    console.log("Saving data:", formData);
    onClose();
    setLoading(false);
  };

  return (
    <div>
      <div className="flex justify-end items-center gap-6 mb-4 sticky top-[77px] left-0 right-0 z-50 bg-white py-2">
        <Button
          variant="outlined"
          onClick={onClose}
          color="primary"
          data-testid="close_button"
          className="!w-24"
        >
          ຍົກເລີກ
        </Button>
        <Button
          variant="contained"
          onClick={handleSave}
          color="primary"
          data-testid="submit_button"
          className="!w-32"
          disableElevation
          disabled={loading}
        >
          ບັນທຶກ
        </Button>
      </div>
      {CATEGORY3_DOCS.map((doc, index) => (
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
                  onChange={(val) =>
                    handleInputChange(index, "number", val || "")
                  }
                />
              </div>
              <div>
                <DatePicker
                  label="ວັນທີອອກເອກະສານ"
                  required
                  data-testid={`issue_date_${doc.key}`}
                  value={formData[index]?.date || ""}
                  onChange={(val) =>
                    handleInputChange(index, "date", val || "")
                  }
                />
              </div>
              <div>
                <DatePicker
                  label="ວັນທີເອກະສານໝົດອາຍຸ"
                  required
                  data-testid={`expiry_date_${doc.key}`}
                  value={formData[index]?.expiry_date || ""}
                  onChange={(val) =>
                    handleInputChange(index, "expiry_date", val || "")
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

            {/* พันธะสำหรับเอกสารสัมปทานพัฒนาบ่อแร่ */}
            {doc.key === "mine_development_concession" && (
              <div className="mt-4">
                <h4 className="text-md font-bold mb-2">
                  ຂໍ້ມູນລາຍລະອຽດຂອງການປະຕິບັດພັນທະຈະສະແດງຂື້ນອັດຕະໂນມັດອີງຕາມການແຈ້ງເອກະສານຂອງທ່ານ
                </h4>
                {OBLIGATION_LABELS.map((obligation, oblIndex) => (
                  <div key={obligation.key} className="mb-4">
                    <p className="text-sm font-bold mb-2">
                      {oblIndex + 1}. {obligation.label}
                    </p>
                    <div className="border border-[#DEDDFF] bg-[#F8FAFF] rounded-[12px] p-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                        <div className="grid grid-cols-12 gap-2">
                          <div className="col-span-3">
                            <InputSelect
                              label="ສະກຸນເງິນ"
                              placeholder="ເລືອກ"
                              items={CURRENCY_LIST}
                              required
                              data-testid={`currency_${obligation.key}`}
                              value={
                                formData[index]?.obligations?.[obligation.key]
                                  ?.currency || ""
                              }
                              onChange={(val: any) =>
                                handleObligationChange(
                                  index,
                                  obligation.key,
                                  "currency",
                                  val,
                                )
                              }
                            />
                          </div>
                          <div className="col-span-9">
                            <InputTextfield
                              type="number"
                              label="ຈຳນວນ"
                              placeholder="ປ້ອນຈຳນວນ"
                              required
                              data-testid={`amount_${obligation.key}`}
                              value={
                                formData[index]?.obligations?.[obligation.key]
                                  ?.amount || ""
                              }
                              onChange={(val) =>
                                handleObligationChange(
                                  index,
                                  obligation.key,
                                  "amount",
                                  val || "",
                                )
                              }
                            />
                          </div>
                        </div>
                        <div>
                          <InputSelect
                            label="ເງື່ອນໄຂການຊຳລະເງິນ"
                            placeholder="ເລືອກການຊຳລະ"
                            required
                            items={PAYMENT_CONDITIONS}
                            data-testid={`payment_condition_${obligation.key}`}
                            value={
                              formData[index]?.obligations?.[obligation.key]
                                ?.payment_condition || ""
                            }
                            onChange={(val: any) =>
                              handleObligationChange(
                                index,
                                obligation.key,
                                "payment_condition",
                                val || "",
                              )
                            }
                          />
                        </div>
                        <div>
                          <DatePicker
                            label="ກຳນົດວັນທີຊຳລະເງິນ"
                            required
                            data-testid={`payment_date_${obligation.key}`}
                            value={
                              formData[index]?.obligations?.[obligation.key]
                                ?.payment_date || ""
                            }
                            onChange={(val) =>
                              handleObligationChange(
                                index,
                                obligation.key,
                                "payment_date",
                                val || "",
                              )
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
