"use client";

import { useEffect, useState } from "react";
import {
  EastOutlined,
  ExpandMore,
  ExpandLess,
  WestOutlined,
} from "@mui/icons-material";
import { Box, Button, CircularProgress } from "@mui/material";
import { Controller } from "react-hook-form";
import { useCompanyVerify } from "../hook/useCompanyVerify";
import { useStep4Form } from "../hook/useStep4Form";
import InputTextfield from "@/shared/components/global/InputTextfield";
import DatePicker from "@/shared/components/global/DatePicker";
import FileUploadBox from "@/shared/components/global/FileUploadBox";
import InputSelect from "@/shared/components/global/InputSelect";

export default function VerifyStep4() {
  const { nextStep } = useCompanyVerify();
  const {
    control,
    handleSubmit,
    errors,
    onSubmit,
    getDataStep4,
    CURRENCY_LIST,
    PAYMENT_CONDITIONS,
    OBLIGATION_LABELS,
    CATEGORY1_DOCS,
    CATEGORY2_DOCS,
    CATEGORY3_DOCS,
    handleDocumentFilesChange,
    getDocumentFiles,
    getCategoryCompletion,
    loadStep4FilesFromIndexedDB,
  } = useStep4Form();

  useEffect(() => {
    const loadData = async () => {
      getDataStep4();
      await loadStep4FilesFromIndexedDB();
    };
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getBgColor = (value: number, total: number) => {
    if (value < 1) return { bg: "!bg-[#FFDFB0]", color: "!text-[#FF8C00]" };
    else if (value < total)
      return { bg: "!bg-[#DEDDFF]", color: "!text-[#4F46E5]" };
    else return { bg: "!bg-[#B0EECA]", color: "!text-[#00C853]" };
  };

  const category1Completion = getCategoryCompletion("category1");
  const category2Completion = getCategoryCompletion("category2");
  const category3Completion = getCategoryCompletion("category3");

  const [document1, setDocument1] = useState<boolean>(true);
  const [document2, setDocument2] = useState<boolean>(true);
  const [document3, setDocument3] = useState<boolean>(true);

  return (
    <section>
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="container max-w-screen-xl mx-auto px-4 mt-6 pb-40">
          {/* ເອກະສານໝວດທີ 1 */}
          <div className="p-4 md:p-6 rounded-[12px] bg-white shadow-verify">
            <Box
              onClick={() => setDocument1(!document1)}
              className={`p-3 flex justify-between items-center rounded-[12px] cursor-pointer ${getBgColor(category1Completion.completed, category1Completion.total).bg}`}
              data-testid="category1"
            >
              <div className="flex items-center gap-2">
                <Box sx={{ position: "relative", display: "inline-flex" }}>
                  <CircularProgress
                    size={50}
                    variant="determinate"
                    value={
                      category1Completion.total > 0
                        ? (category1Completion.completed /
                            category1Completion.total) *
                          100
                        : 0
                    }
                    className={
                      getBgColor(
                        category1Completion.completed,
                        category1Completion.total
                      ).color
                    }
                  />
                  <Box
                    sx={{
                      top: 0,
                      left: 0,
                      bottom: 0,
                      right: 0,
                      position: "absolute",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {category1Completion.completed}/{category1Completion.total}
                  </Box>
                </Box>
                <h4 className="font-bold text-md">ເອກະສານໝວດທີ 1</h4>
              </div>
              {document1 ? (
                <ExpandLess className="!text-[#202020]" />
              ) : (
                <ExpandMore className="!text-[#202020]" />
              )}
            </Box>
            {document1 && (
              <div className="mt-6">
                {CATEGORY1_DOCS.map((doc, index) => (
                  <div key={doc.key}>
                    <h5 className="text-sm font-bold mb-2">
                      {index + 1}. {doc.label}
                    </h5>
                    <div className="mb-4 border border-[#DEDDFF] rounded-[12px] p-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="md:col-span-2">
                          <Controller
                            name={`category1.${doc.key}.document_no`}
                            control={control}
                            render={({ field }) => (
                              <InputTextfield
                                label="ເລກທີຂອງເອກະສານ"
                                placeholder="ກະລຸນາລະບຸເລກທີຂອງເອກະສານ"
                                required
                                value={field.value || ""}
                                onChange={field.onChange}
                                onBlur={field.onBlur}
                                error={
                                  !!errors.category1?.[doc.key]?.document_no
                                }
                                helperText={
                                  errors.category1?.[doc.key]?.document_no
                                    ?.message
                                }
                                data-testid={`document_no_${doc.key}`}
                              />
                            )}
                          />
                        </div>
                        <div>
                          <Controller
                            name={`category1.${doc.key}.issue_date`}
                            control={control}
                            render={({ field }) => (
                              <DatePicker
                                label="ວັນທີອອກເອກະສານ"
                                required
                                value={field.value}
                                onChange={field.onChange}
                                error={
                                  !!errors.category1?.[doc.key]?.issue_date
                                }
                                helperText={
                                  errors.category1?.[doc.key]?.issue_date
                                    ?.message
                                }
                                data-testid={`issue_date_${doc.key}`}
                              />
                            )}
                          />
                        </div>
                        <div>
                          <Controller
                            name={`category1.${doc.key}.expiry_date`}
                            control={control}
                            render={({ field }) => (
                              <DatePicker
                                label="ວັນທີເອກະສານໝົດອາຍຸ"
                                required
                                value={field.value}
                                onChange={field.onChange}
                                error={
                                  !!errors.category1?.[doc.key]?.expiry_date
                                }
                                helperText={
                                  errors.category1?.[doc.key]?.expiry_date
                                    ?.message
                                }
                                data-testid={`expiry_date_${doc.key}`}
                              />
                            )}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <FileUploadBox
                            files={getDocumentFiles("category1", doc.key)}
                            onFilesChange={(files) =>
                              handleDocumentFilesChange(
                                "category1",
                                doc.key,
                                files
                              )
                            }
                            maxSizeMB={30}
                            label="ເອກະສານທີກ່ຽວຂ້ອງ"
                            required
                            error={!!errors.category1?.[doc.key]?.files}
                            helperText={
                              errors.category1?.[doc.key]?.files?.message
                            }
                            data-testid={`files_${doc.key}`}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ເອກະສານໝວດທີ 2 */}
          <div className="p-4 md:p-6 rounded-[12px] bg-white shadow-verify my-4">
            <Box
              onClick={() => setDocument2(!document2)}
              className={`p-3 flex justify-between items-center rounded-[12px] ${getBgColor(category2Completion.completed, category2Completion.total).bg} cursor-pointer`}
              data-testid="category2"
            >
              <div className="flex items-center gap-2">
                <Box sx={{ position: "relative", display: "inline-flex" }}>
                  <CircularProgress
                    size={50}
                    variant="determinate"
                    value={
                      category2Completion.total > 0
                        ? (category2Completion.completed /
                            category2Completion.total) *
                          100
                        : 0
                    }
                    className={
                      getBgColor(
                        category2Completion.completed,
                        category2Completion.total
                      ).color
                    }
                  />
                  <Box
                    sx={{
                      top: 0,
                      left: 0,
                      bottom: 0,
                      right: 0,
                      position: "absolute",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {category2Completion.completed}/{category2Completion.total}
                  </Box>
                </Box>
                <h4 className="font-bold text-md">ເອກະສານໝວດທີ 2</h4>
              </div>
              {document2 ? (
                <ExpandLess className="!text-[#202020]" />
              ) : (
                <ExpandMore className="!text-[#202020]" />
              )}
            </Box>
            {document2 && (
              <div className="mt-6">
                {CATEGORY2_DOCS.map((doc, index) => (
                  <div key={doc.key}>
                    <h5 className="text-sm font-bold mb-2">
                      {index + 1}. {doc.label}
                    </h5>
                    <div className="mb-4 border border-[#DEDDFF] rounded-[12px] p-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="md:col-span-2">
                          <Controller
                            name={`category2.${doc.key}.document_no`}
                            control={control}
                            render={({ field }) => (
                              <InputTextfield
                                label="ເລກທີຂອງເອກະສານ"
                                placeholder="ກະລຸນາລະບຸເລກທີຂອງເອກະສານ"
                                required
                                value={field.value || ""}
                                onChange={field.onChange}
                                onBlur={field.onBlur}
                                error={
                                  !!errors.category2?.[doc.key]?.document_no
                                }
                                helperText={
                                  errors.category2?.[doc.key]?.document_no
                                    ?.message
                                }
                                data-testid={`document_no_${doc.key}`}
                              />
                            )}
                          />
                        </div>
                        <div>
                          <Controller
                            name={`category2.${doc.key}.issue_date`}
                            control={control}
                            render={({ field }) => (
                              <DatePicker
                                label="ວັນທີອອກເອກະສານ"
                                required
                                value={field.value}
                                onChange={field.onChange}
                                error={
                                  !!errors.category2?.[doc.key]?.issue_date
                                }
                                helperText={
                                  errors.category2?.[doc.key]?.issue_date
                                    ?.message
                                }
                                data-testid={`issue_date_${doc.key}`}
                              />
                            )}
                          />
                        </div>
                        <div>
                          <Controller
                            name={`category2.${doc.key}.expiry_date`}
                            control={control}
                            render={({ field }) => (
                              <DatePicker
                                label="ວັນທີເອກະສານໝົດອາຍຸ"
                                required
                                value={field.value}
                                onChange={field.onChange}
                                error={
                                  !!errors.category2?.[doc.key]?.expiry_date
                                }
                                helperText={
                                  errors.category2?.[doc.key]?.expiry_date
                                    ?.message
                                }
                                data-testid={`expiry_date_${doc.key}`}
                              />
                            )}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <FileUploadBox
                            files={getDocumentFiles("category2", doc.key)}
                            onFilesChange={(files) =>
                              handleDocumentFilesChange(
                                "category2",
                                doc.key,
                                files
                              )
                            }
                            maxSizeMB={30}
                            label="ເອກະສານທີກ່ຽວຂ້ອງ"
                            required
                            error={!!errors.category2?.[doc.key]?.files}
                            helperText={
                              errors.category2?.[doc.key]?.files?.message
                            }
                            data-testid={`files_${doc.key}`}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* ເອກະສານໝວດທີ 3 */}
          <div className="p-4 md:p-6 rounded-[12px] bg-white shadow-verify">
            <Box
              onClick={() => setDocument3(!document3)}
              className={`p-3 flex justify-between items-center rounded-[12px] ${getBgColor(category3Completion.completed, category3Completion.total).bg} cursor-pointer`}
              data-testid="category3"
            >
              <div className="flex items-center gap-2">
                <Box sx={{ position: "relative", display: "inline-flex" }}>
                  <CircularProgress
                    size={50}
                    className={
                      getBgColor(
                        category3Completion.completed,
                        category3Completion.total
                      ).color
                    }
                    variant="determinate"
                    value={
                      category3Completion.total > 0
                        ? (category3Completion.completed /
                            category3Completion.total) *
                          100
                        : 0
                    }
                  />
                  <Box
                    sx={{
                      top: 0,
                      left: 0,
                      bottom: 0,
                      right: 0,
                      position: "absolute",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {category3Completion.completed}/{category3Completion.total}
                  </Box>
                </Box>
                <h4 className="font-bold text-md">ເອກະສານໝວດທີ 3</h4>
              </div>
              {document3 ? (
                <ExpandLess className="!text-[#202020]" />
              ) : (
                <ExpandMore className="!text-[#202020]" />
              )}
            </Box>
            {document3 && (
              <div className="mt-6">
                {CATEGORY3_DOCS.map((doc, index) => (
                  <div key={doc.key}>
                    <h5 className="text-sm font-bold mb-2">
                      {index + 1}. {doc.label}
                    </h5>
                    <div className="mb-4 border border-[#DEDDFF] rounded-[12px] p-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="md:col-span-2">
                          <Controller
                            name={`category3.${doc.key}.document_no`}
                            control={control}
                            render={({ field }) => (
                              <InputTextfield
                                label="ເລກທີຂອງເອກະສານ"
                                placeholder="ກະລຸນາລະບຸເລກທີຂອງເອກະສານ"
                                required
                                value={field.value || ""}
                                onChange={field.onChange}
                                onBlur={field.onBlur}
                                error={
                                  !!errors.category3?.[doc.key]?.document_no
                                }
                                helperText={
                                  errors.category3?.[doc.key]?.document_no
                                    ?.message
                                }
                                data-testid={`document_no_${doc.key}`}
                              />
                            )}
                          />
                        </div>
                        <div>
                          <Controller
                            name={`category3.${doc.key}.issue_date`}
                            control={control}
                            render={({ field }) => (
                              <DatePicker
                                label="ວັນທີອອກເອກະສານ"
                                required
                                value={field.value}
                                onChange={field.onChange}
                                error={
                                  !!errors.category3?.[doc.key]?.issue_date
                                }
                                helperText={
                                  errors.category3?.[doc.key]?.issue_date
                                    ?.message
                                }
                                data-testid={`issue_date_${doc.key}`}
                              />
                            )}
                          />
                        </div>
                        <div>
                          <Controller
                            name={`category3.${doc.key}.expiry_date`}
                            control={control}
                            render={({ field }) => (
                              <DatePicker
                                label="ວັນທີເອກະສານໝົດອາຍຸ"
                                required
                                value={field.value}
                                onChange={field.onChange}
                                error={
                                  !!errors.category3?.[doc.key]?.expiry_date
                                }
                                helperText={
                                  errors.category3?.[doc.key]?.expiry_date
                                    ?.message
                                }
                                data-testid={`expiry_date_${doc.key}`}
                              />
                            )}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <FileUploadBox
                            files={getDocumentFiles("category3", doc.key)}
                            onFilesChange={(files) =>
                              handleDocumentFilesChange(
                                "category3",
                                doc.key,
                                files
                              )
                            }
                            maxSizeMB={30}
                            label="ເອກະສານທີກ່ຽວຂ້ອງ"
                            required
                            error={!!errors.category3?.[doc.key]?.files}
                            helperText={
                              errors.category3?.[doc.key]?.files?.message
                            }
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
                              <div className="md:border md:border-[#DEDDFF] md:bg-[#F8FAFF] rounded-[12px] md:p-4">
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                                  <div className="grid grid-cols-12 gap-2">
                                    <div className="col-span-3">
                                      <Controller
                                        name={`category3.mine_development_concession.${obligation.key}.currency`}
                                        control={control}
                                        render={({ field }) => (
                                          <InputSelect
                                            label="ສະກຸນເງິນ"
                                            placeholder="ເລືອກ"
                                            items={CURRENCY_LIST}
                                            required
                                            value={field.value || ""}
                                            onChange={field.onChange}
                                            onBlur={field.onBlur}
                                            error={
                                              !!(
                                                errors.category3
                                                  ?.mine_development_concession as any
                                              )?.[obligation.key]?.currency
                                            }
                                            helperText={
                                              (
                                                errors.category3
                                                  ?.mine_development_concession as any
                                              )?.[obligation.key]?.currency
                                                ?.message
                                            }
                                            data-testid={`currency_${obligation.key}`}
                                          />
                                        )}
                                      />
                                    </div>
                                    <div className="col-span-9">
                                      <Controller
                                        name={`category3.mine_development_concession.${obligation.key}.amount`}
                                        control={control}
                                        render={({ field }) => (
                                          <InputTextfield
                                            type="number"
                                            label="ຈຳນວນ"
                                            placeholder="ປ້ອນຈຳນວນ"
                                            required
                                            value={field.value || ""}
                                            onChange={field.onChange}
                                            onBlur={field.onBlur}
                                            error={
                                              !!(
                                                errors.category3
                                                  ?.mine_development_concession as any
                                              )?.[obligation.key]?.amount
                                            }
                                            helperText={
                                              (
                                                errors.category3
                                                  ?.mine_development_concession as any
                                              )?.[obligation.key]?.amount
                                                ?.message
                                            }
                                            data-testid={`amount_${obligation.key}`}
                                          />
                                        )}
                                      />
                                    </div>
                                  </div>
                                  <div>
                                    <Controller
                                      name={`category3.mine_development_concession.${obligation.key}.payment_condition`}
                                      control={control}
                                      render={({ field }) => (
                                        <InputSelect
                                          label="ເງື່ອນໄຂການຊຳລະເງິນ"
                                          placeholder="ເລືອກການຊຳລະ"
                                          required
                                          items={PAYMENT_CONDITIONS}
                                          value={field.value || ""}
                                          onChange={field.onChange}
                                          onBlur={field.onBlur}
                                          error={
                                            !!(
                                              errors.category3
                                                ?.mine_development_concession as any
                                            )?.[obligation.key]
                                              ?.payment_condition
                                          }
                                          helperText={
                                            (
                                              errors.category3
                                                ?.mine_development_concession as any
                                            )?.[obligation.key]
                                              ?.payment_condition?.message
                                          }
                                          data-testid={`payment_condition_${obligation.key}`}
                                        />
                                      )}
                                    />
                                  </div>
                                  <div>
                                    <Controller
                                      name={`category3.mine_development_concession.${obligation.key}.payment_date`}
                                      control={control}
                                      render={({ field }) => (
                                        <DatePicker
                                          label="ກຳນົດວັນທີຊຳລະເງິນ"
                                          required
                                          value={field.value}
                                          onChange={field.onChange}
                                          error={
                                            !!(
                                              errors.category3
                                                ?.mine_development_concession as any
                                            )?.[obligation.key]?.payment_date
                                          }
                                          helperText={
                                            (
                                              errors.category3
                                                ?.mine_development_concession as any
                                            )?.[obligation.key]?.payment_date
                                              ?.message
                                          }
                                          data-testid={`payment_date_${obligation.key}`}
                                        />
                                      )}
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
            )}
          </div>

          {/* action */}
          <div className="flex justify-between items-center mt-6">
            <Button
              onClick={() => nextStep(2)}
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
