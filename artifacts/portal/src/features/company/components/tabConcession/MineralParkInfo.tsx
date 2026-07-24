"use client";

import CardFile from "@/shared/components/global/CardFile";
import { AddOutlined, DeleteOutlined, EditOutlined } from "@mui/icons-material";
import { Button, Chip } from "@mui/material";
import { useState } from "react";
import { useConcession } from "./hook/useConcession";
import { MiningAreaData } from "./type/concessionType";
import FormMineralParkInfo from "./FormMineralParkInfo";
import { useCompanyInfo } from "../../hook/useCompanyInfo";
import {
  formatNumber,
  getColorStatus,
  getFileTypeFromPath,
  getImage,
  getTextStatus,
} from "@/shared/hooks/global";

export default function MineralParkInfo() {
  const { companyData } = useCompanyInfo();
  const { updateMiningArea } = useConcession();
  const [isInsert, setIsInsert] = useState<boolean>(false);
  const [isEdit, setIsEdit] = useState<number>(-1);

  const handleSubmit = async (data: MiningAreaData, index: number) => {
    await updateMiningArea(data, index.toString());
    setIsInsert(false);
    setIsEdit(-1);
  };

  return (
    <div className="bg-white rounded-[12px] shadow-company p-4 md:p-6">
      {isInsert ? (
        <FormMineralParkInfo
          onClose={() => setIsInsert(false)}
          isInsert
          onSubmit={(data) =>
            handleSubmit(
              data,
              companyData?.company_verification?.step3?.mining_areas?.length ||
                0,
            )
          }
        />
      ) : (
        <div>
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 md:gap-0">
            <h6 className="text-md md:text-lg !font-bold !text-[#202020]">
              ຂໍ້ມູນລານພັກແຮ່ທາດ
            </h6>
            <Button
              variant="outlined"
              startIcon={<AddOutlined />}
              className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !px-6 !normal-case !w-full md:!w-auto"
              disabled={isInsert || isEdit !== -1}
              onClick={() => setIsInsert(true)}
            >
              ເພີ່ມລານພັກແຮ່ທາດ
            </Button>
          </div>
          {companyData?.company_verification?.step3?.mining_areas?.length ===
          0 ? (
            <p className="text-[#616161] text-center">ບໍ່ມີລານພັກແຮ່ທາດ</p>
          ) : (
            companyData?.company_verification?.step3?.mining_areas?.map(
              (item, idx) => (
                <div
                  key={"mining-area-" + idx}
                  className="border border-[#DEDDFF] rounded-[12px] p-4 md:p-6 mt-4"
                >
                  {isEdit === idx ? (
                    <FormMineralParkInfo
                      onClose={() => setIsEdit(-1)}
                      initialData={item}
                      onSubmit={(data) => handleSubmit(data, idx)}
                    />
                  ) : (
                    <div>
                      <div className="flex justify-between items-center mb-4">
                        <div className="flex items-center gap-2">
                          <h6 className="text-md md:text-lg !font-bold !text-[#202020]">
                            ລານພັກແຮ່ທາດ #{idx + 1}
                          </h6>
                          <Chip
                            label={getTextStatus(
                              companyData?.company_verification
                                ?.section_approvals?.step3_mining_areas?.[idx]
                                ?.status || "",
                            )}
                            className={`!font-medium !rounded-lg ${getColorStatus(
                              companyData?.company_verification
                                ?.section_approvals?.step3_mining_areas?.[idx]
                                ?.status || "",
                            )}`}
                          />
                        </div>
                        <div className="flex items-center gap-2 mb-4">
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<EditOutlined />}
                            className="!rounded-xl !border-[#DEDDFF] !text-[#4F46E5] !normal-case !bg-white"
                            onClick={() => setIsEdit(idx)}
                            data-testid="edit-button"
                          >
                            ແກ້ໄຂ
                          </Button>
                          {/* delete */}
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<DeleteOutlined />}
                            className="!rounded-xl !border-[#FEC4C4] !text-[#FC4242] !normal-case !bg-white"
                          >
                            ລຶບ
                          </Button>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <p className="text-[#616161] mb-1">ຊື່ລານພັກແຮ່ທາດ</p>
                          <p className="font-bold">
                            {item?.mining_area_name || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#616161] mb-1">
                            ປະເພດລານພັກແຮ່ທາດ
                          </p>
                          <Chip
                            label={item?.mining_area_type || "-"}
                            className="!bg-[#FFECEC] !text-[#FC4242] !font-medium !rounded-lg"
                          />
                        </div>
                        <div>
                          <p className="text-[#616161] mb-1">ທີ່ຕັ້ງ</p>
                          <p className="font-bold">
                            {item?.mining_area_location || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#616161] mb-1">ຕຳແໜ່ງທີ່ຕັ້ງ</p>
                          <p className="font-bold">
                            {item?.mining_area_position || "-"}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#616161] mb-1">
                            ຂະໜາດລານພັກແຮ່ທາດ
                          </p>
                          <p className="font-bold">
                            {formatNumber(item?.mining_area_size, {
                              fallback: "-",
                            })}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#616161] mb-1">
                            ປະລິມານທີ່ສາມາດຈັດເກັບໄດ້
                          </p>
                          <p className="font-bold">
                            {formatNumber(item?.mineral_volume, {
                              fallback: "-",
                            })}
                          </p>
                        </div>
                        <div>
                          <p className="text-[#616161] mb-1">
                            ລັກສະນະການເປັນເຈົ້າຂອງ
                          </p>
                          <Chip
                            label={item?.ownership_type || "-"}
                            className="!bg-[#F1F0FFFC] !text-primary !font-medium !rounded-lg"
                          />
                        </div>
                        <div className="md:col-span-2">
                          <p className="text-[#616161] mb-2">
                            ອັບໂຫຼດເອກະສານທີ່ກ່ຽວຂ້ອງ
                          </p>
                          {item?.related_documents?.length === 0 ||
                          !item?.related_documents?.length ? (
                            <p className="text-[#616161] mb-2 text-sm">
                              ບໍ່ມີເອກະສານທີ່ກ່ຽວຂ້ອງ
                            </p>
                          ) : (
                            item?.related_documents?.map((file, idx) => (
                              <div key={"key" + idx}>
                                <CardFile
                                  fileName="document"
                                  fileUrl={getImage(file || "") || ""}
                                  fileType={getFileTypeFromPath(file || "")}
                                  fileSize={0}
                                />
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ),
            )
          )}
        </div>
      )}
    </div>
  );
}
