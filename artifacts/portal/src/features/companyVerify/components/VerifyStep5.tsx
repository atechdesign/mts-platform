"use client";
import Image from "next/image";
import Delete from "@/assets/icons/register/delete.svg";
import {
  AddCircleOutline,
  EastOutlined,
  PersonOutlineOutlined,
  WestOutlined,
} from "@mui/icons-material";
import { Button, IconButton } from "@mui/material";
import { useCompanyVerify } from "../hook/useCompanyVerify";
import InputTextfield from "@/shared/components/global/InputTextfield";
import FileUploadBox from "@/shared/components/global/FileUploadBox";
import { Controller } from "react-hook-form";
import { useStep5Form } from "../hook/useStep5Form";
import { useEffect, useRef } from "react";

export default function VerifyStep5() {
  const { nextStep } = useCompanyVerify();
  const {
    getDataStep5,
    control,
    handleSubmit,
    errors,
    fields,
    handleAddMachine,
    handleRemoveMachine,
    onSubmit,
    handleMachineDocumentsChange,
    handleMachineImageChange,
    getMachineDocuments,
    getMachineImage,
  } = useStep5Form();

  // Refs สำหรับ file input ของรูปเครื่องจักร
  const imageInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    getDataStep5();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Handle image upload click
  const handleImageClick = (index: number) => {
    imageInputRefs.current[index]?.click();
  };

  // Handle image file change
  const handleImageFileChange = (
    index: number,
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (file) {
      const fileUrl = URL.createObjectURL(file);
      handleMachineImageChange(index, {
        file_name: file.name,
        file_size: file.size,
        file_type: 1,
        file_url: fileUrl,
        file: file,
      });
    }
  };

  return (
    <section>
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="container max-w-screen-xl mx-auto px-4 mt-6 pb-40">
          <div className="p-4 md:p-6 bg-white rounded-[12px] shadow-verify">
            <div className="mb-4 flex justify-between items-center">
              <h4 className="text-lg md:text-xl font-bold">
                ຂໍ້ມູນເຄື່ອງຈັກຂຸດຄົ້ນ
              </h4>
              <Button
                variant="outlined"
                disableElevation
                color="primary"
                startIcon={<AddCircleOutline />}
                className="!rounded-lg"
                type="button"
                onClick={handleAddMachine}
                data-testid="add_machine"
              >
                ເພີ່ມເຄື່ອງຈັກ
              </Button>
            </div>

            {errors.mining_machines &&
              !Array.isArray(errors.mining_machines) && (
                <p className="text-red-500 text-sm mb-4">
                  {errors.mining_machines.message}
                </p>
              )}

            <div className="space-y-4">
              {fields.map((field, index) => (
                <div
                  key={field.id}
                  className="border border-[#DEDDFF] rounded-lg p-4"
                >
                  <div className="flex justify-between items-center">
                    <h5 className="text-md font-bold">#{index + 1}</h5>
                    {fields.length > 1 && (
                      <IconButton
                        onClick={() => handleRemoveMachine(index)}
                        className="border-2 !h-10 !w-10 flex justify-center items-center cursor-pointer !border-[#FFECEC] !rounded-xl active:bg-red-50"
                        data-testid={`remove_machine_${index}`}
                      >
                        <Image
                          src={Delete}
                          height={24}
                          width={24}
                          className="w-6 h-6"
                          alt="delete"
                        />
                      </IconButton>
                    )}
                  </div>

                  {/* Image Upload */}
                  <button
                    type="button"
                    onClick={() => handleImageClick(index)}
                    className="my-2 rounded-lg border border-[#DEDDFF] bg-[#F8FAFF] border-dashed h-20 w-20 flex flex-col items-center justify-center text-center cursor-pointer overflow-hidden"
                    data-testid={`image_upload_${index}`}
                  >
                    {getMachineImage(index) ? (
                      <Image
                        src={getMachineImage(index)!}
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
                    ref={(el) => {
                      imageInputRefs.current[index] = el;
                    }}
                    onChange={(e) => handleImageFileChange(index, e)}
                    data-testid={`image_input_${index}`}
                  />

                  {/* Form Fields */}
                  <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <Controller
                        name={`mining_machines.${index}.machine_name`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputTextfield
                            label="ຊື່ເຄື່ອງຈັກ"
                            placeholder="ກະລຸນາປ້ອນຊື່ເຄື່ອງຈັກ"
                            required
                            value={inputField.value || ""}
                            onChange={inputField.onChange}
                            onBlur={inputField.onBlur}
                            error={
                              !!errors.mining_machines?.[index]?.machine_name
                            }
                            helperText={
                              errors.mining_machines?.[index]?.machine_name
                                ?.message
                            }
                            data-testid={`machine_name_${index}`}
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name={`mining_machines.${index}.machine_brand`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputTextfield
                            label="ຍີ່ຫໍ້ເຄື່ອງຈັກ"
                            placeholder="ກະລຸນາປ້ອນຢີ່ຫໍ້ເຄື່ອງຈັກ"
                            required
                            value={inputField.value || ""}
                            onChange={inputField.onChange}
                            onBlur={inputField.onBlur}
                            error={
                              !!errors.mining_machines?.[index]?.machine_brand
                            }
                            helperText={
                              errors.mining_machines?.[index]?.machine_brand
                                ?.message
                            }
                            data-testid={`machine_brand_${index}`}
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name={`mining_machines.${index}.machine_model`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputTextfield
                            label="ລຸ້ນ"
                            placeholder="ກະລຸນາປ້ອນລຸ້ນເຄື່ອງຈັກ"
                            required
                            value={inputField.value || ""}
                            onChange={inputField.onChange}
                            onBlur={inputField.onBlur}
                            error={
                              !!errors.mining_machines?.[index]?.machine_model
                            }
                            helperText={
                              errors.mining_machines?.[index]?.machine_model
                                ?.message
                            }
                            data-testid={`machine_model_${index}`}
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name={`mining_machines.${index}.manufacture_year`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputTextfield
                            label="ປີທີ່ຜະລິດ"
                            placeholder="ກະລຸນາປ້ອນປີຜະລິດ"
                            required
                            value={inputField.value || ""}
                            onChange={inputField.onChange}
                            onBlur={inputField.onBlur}
                            error={
                              !!errors.mining_machines?.[index]
                                ?.manufacture_year
                            }
                            helperText={
                              errors.mining_machines?.[index]?.manufacture_year
                                ?.message
                            }
                            data-testid={`manufacture_year_${index}`}
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name={`mining_machines.${index}.machine_number`}
                        control={control}
                        render={({ field: inputField }) => (
                          <InputTextfield
                            label="ໝາຍເລກເຄື່ອງຈັກ"
                            placeholder="ກະລຸນາປ້ອນໝາຍເລກເຄື່ອງຈັກ"
                            required
                            value={inputField.value || ""}
                            onChange={inputField.onChange}
                            onBlur={inputField.onBlur}
                            error={
                              !!errors.mining_machines?.[index]?.machine_number
                            }
                            helperText={
                              errors.mining_machines?.[index]?.machine_number
                                ?.message
                            }
                            data-testid={`machine_number_${index}`}
                          />
                        )}
                      />
                    </div>
                    <div className="md:col-span-2">
                      <FileUploadBox
                        files={getMachineDocuments(index)}
                        onFilesChange={(files) =>
                          handleMachineDocumentsChange(index, files)
                        }
                        maxSizeMB={30}
                        label="ເອກະສານທີກ່ຽວຂ້ອງ"
                        required
                        error={!!errors.mining_machines?.[index]?.documents}
                        helperText={
                          errors.mining_machines?.[index]?.documents?.message
                        }
                        data-testid={`documents_${index}`}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-between items-center mt-6">
            <Button
              onClick={() => nextStep(3)}
              variant="outlined"
              disableElevation
              size="small"
              aria-label="close"
              className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF]"
              data-testid="close-step-button"
              startIcon={<WestOutlined />}
              type="button"
            >
              ກັບຄືນ
            </Button>
            <Button
              variant="contained"
              color="primary"
              disableElevation
              size="small"
              aria-label="next-step"
              data-testid="next-step"
              className="!rounded-[12px]"
              endIcon={<EastOutlined />}
              type="submit"
            >
              ດຳເນີນການຕໍ່
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}
