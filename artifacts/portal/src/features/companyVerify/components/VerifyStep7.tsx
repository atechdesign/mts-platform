"use client";
import { EastOutlined, WestOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";
import { useCompanyVerify } from "../hook/useCompanyVerify";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { Controller } from "react-hook-form";
import { useStep7Form } from "../hook/useStep7Form";
import { useEffect } from "react";
import InputSelect from "@/shared/components/global/InputSelect";
import { CURRENCY_LIST } from "@/shared/constants/verifyCompany";

export default function VerifyStep7() {
  const { nextStep } = useCompanyVerify();
  const {
    loading,
    getDataStep7,
    control,
    handleSubmit,
    errors,
    onSubmit,
    STAFF_CATEGORIES,
    // get file step2
    getFilesFromIndexedDB,
    // get file step3
    loadStep4FilesFromIndexedDB,
    setDataListFileTag1,
    setDataListFileTag2,
    setDataListFileTag3,
    // get file step5
    getDataStep5,
  } = useStep7Form();

  useEffect(() => {
    getFilesFromIndexedDB();
    const loadData = async () => {
      await loadStep4FilesFromIndexedDB();
      setDataListFileTag1();
      setDataListFileTag2();
      setDataListFileTag3();
      await getDataStep5();
    };
    loadData();
    getDataStep7();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section>
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="container max-w-screen-xl mx-auto px-4 mt-6 pb-40">
          {/* list of form */}
          {STAFF_CATEGORIES.map((categoryName, index) => (
            <div
              key={categoryName}
              className="p-4 md:p-6 bg-white rounded-[12px] shadow-verify mt-6"
            >
              <h4 className="text-md md:text-xl font-bold mb-3">
                {categoryName}
              </h4>

              {/* พนักงานลาว */}
              <div className="rounded-[12px] border border-[#d9d9d9] p-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* คนลาว - มาจากเมืองหรือแขวงที่โครงการขึ้นกับ */}
                  <div className="grid grid-cols-2 gap-2">
                    <h5 className="text-md font-bold col-span-2">
                      ຄົນລາວ (ມາຈາກເມືອງ ຫຼື ແຂວງທີ່ໂຄງການຂຶ້ນກັບ)
                    </h5>
                    <div>
                      <Controller
                        name={`staff_categories.${index}.lao_staff.local_province.female_count`}
                        control={control}
                        render={({ field }) => (
                          <InputTextfield
                            type="number"
                            label="ຈຳນວນຜູ້ຍິງ"
                            placeholder="ກະລຸນາລະບຸຈຳນວນຜູ້ຍິງ"
                            required
                            value={field.value || ""}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            error={
                              !!errors.staff_categories?.[index]?.lao_staff
                                ?.local_province?.female_count
                            }
                            helperText={
                              errors.staff_categories?.[index]?.lao_staff
                                ?.local_province?.female_count?.message
                            }
                            data-testid={`staff_categories.${index}.lao_staff.local_province.female_count`}
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name={`staff_categories.${index}.lao_staff.local_province.male_count`}
                        control={control}
                        render={({ field }) => (
                          <InputTextfield
                            type="number"
                            label="ຈຳນວນຜູ້ຊາຍ"
                            placeholder="ກະລຸນາລະບຸຈຳນວນຜູ້ຊາຍ"
                            required
                            value={field.value || ""}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            error={
                              !!errors.staff_categories?.[index]?.lao_staff
                                ?.local_province?.male_count
                            }
                            helperText={
                              errors.staff_categories?.[index]?.lao_staff
                                ?.local_province?.male_count?.message
                            }
                            data-testid={`staff_categories.${index}.lao_staff.local_province.male_count`}
                          />
                        )}
                      />
                    </div>
                  </div>

                  {/* คนลาว - มาจากเมืองหรือแขวงอื่น */}
                  <div className="grid grid-cols-2 gap-2 items-end">
                    <h5 className="text-md font-bold col-span-2">
                      ຄົນລາວ (ມາຈາກເມືອງ ຫຼື ແຂວງອື່ນ)
                    </h5>
                    <div>
                      <Controller
                        name={`staff_categories.${index}.lao_staff.other_province.female_count`}
                        control={control}
                        render={({ field }) => (
                          <InputTextfield
                            type="number"
                            label="ຈຳນວນຜູ້ຍິງ"
                            placeholder="ກະລຸນາລະບຸຈຳນວນຜູ້ຍິງ"
                            required
                            value={field.value || ""}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            error={
                              !!errors.staff_categories?.[index]?.lao_staff
                                ?.other_province?.female_count
                            }
                            helperText={
                              errors.staff_categories?.[index]?.lao_staff
                                ?.other_province?.female_count?.message
                            }
                            data-testid={`staff_categories.${index}.lao_staff.other_province.female_count`}
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name={`staff_categories.${index}.lao_staff.other_province.male_count`}
                        control={control}
                        render={({ field }) => (
                          <InputTextfield
                            type="number"
                            label="ຈຳນວນຜູ້ຊາຍ"
                            placeholder="ກະລຸນາລະບຸຈຳນວນຜູ້ຊາຍ"
                            required
                            value={field.value || ""}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            error={
                              !!errors.staff_categories?.[index]?.lao_staff
                                ?.other_province?.male_count
                            }
                            helperText={
                              errors.staff_categories?.[index]?.lao_staff
                                ?.other_province?.male_count?.message
                            }
                            data-testid={`staff_categories.${index}.lao_staff.other_province.male_count`}
                          />
                        )}
                      />
                    </div>
                  </div>
                </div>

                {/* เงินเดือนคนลาว */}
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
                  <div>
                    <h5 className="text-md font-bold md:col-span-2 mb-2">
                      ການຈ່າຍເງິນເດືອນ
                    </h5>
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-3">
                        <Controller
                          name={`staff_categories.${index}.lao_staff.salary.currency`}
                          control={control}
                          render={({ field }) => (
                            <InputSelect
                              label="ສະກຸນເງິນ"
                              placeholder="ເລືອກ"
                              items={CURRENCY_LIST}
                              required
                              value={field.value || ""}
                              onChange={field.onChange}
                              error={
                                !!errors.staff_categories?.[index]?.lao_staff
                                  ?.salary?.currency
                              }
                              helperText={
                                errors.staff_categories?.[index]?.lao_staff
                                  ?.salary?.currency?.message
                              }
                              data-testid={`staff_categories.${index}.lao_staff.salary.currency`}
                            />
                          )}
                        />
                      </div>
                      <div className="col-span-9">
                        <Controller
                          name={`staff_categories.${index}.lao_staff.salary.min_salary`}
                          control={control}
                          render={({ field }) => (
                            <InputTextfield
                              type="number"
                              label="ເງິນເດືອນຕ່ຳສຸດ"
                              placeholder="ກະລຸນາລະບຸເງິນເດືອນຕ່ຳສຸດ"
                              required
                              value={field.value || ""}
                              onChange={field.onChange}
                              onBlur={field.onBlur}
                              error={
                                !!errors.staff_categories?.[index]?.lao_staff
                                  ?.salary?.min_salary
                              }
                              helperText={
                                errors.staff_categories?.[index]?.lao_staff
                                  ?.salary?.min_salary?.message
                              }
                              data-testid={`staff_categories.${index}.lao_staff.salary.min_salary`}
                            />
                          )}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-3">
                      <Controller
                        name={`staff_categories.${index}.lao_staff.salary.currency`}
                        control={control}
                        render={({ field }) => (
                          <InputSelect
                            label="ສະກຸນເງິນ"
                            placeholder="ເລືອກ"
                            items={CURRENCY_LIST}
                            required
                            value={field.value || ""}
                            onChange={field.onChange}
                            error={
                              !!errors.staff_categories?.[index]?.lao_staff
                                ?.salary?.currency
                            }
                            helperText={
                              errors.staff_categories?.[index]?.lao_staff
                                ?.salary?.currency?.message
                            }
                            data-testid={`staff_categories.${index}.lao_staff.salary.currency`}
                          />
                        )}
                      />
                    </div>
                    <div className="col-span-9">
                      <Controller
                        name={`staff_categories.${index}.lao_staff.salary.max_salary`}
                        control={control}
                        render={({ field }) => (
                          <InputTextfield
                            type="number"
                            label="ເງິນເດືອນສູງສຸດ"
                            placeholder="ກະລຸນາລະບຸເງິນເດືອນສູງສຸດ"
                            required
                            value={field.value || ""}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            error={
                              !!errors.staff_categories?.[index]?.lao_staff
                                ?.salary?.max_salary
                            }
                            helperText={
                              errors.staff_categories?.[index]?.lao_staff
                                ?.salary?.max_salary?.message
                            }
                            data-testid={`staff_categories.${index}.lao_staff.salary.max_salary`}
                          />
                        )}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* พนักงานต่างชาติ */}
              <div className="rounded-[12px] border border-[#d9d9d9] p-4 mt-4">
                <div className="grid grid-cols-1 gap-4">
                  {/* จำนวนพนักงานต่างชาติ */}
                  <div className="grid grid-cols-2 gap-2">
                    <h5 className="text-md font-bold col-span-2">
                      ຄົນຕ່າງປະເທດ
                    </h5>
                    <div>
                      <Controller
                        name={`staff_categories.${index}.foreign_staff.staff_count.female_count`}
                        control={control}
                        render={({ field }) => (
                          <InputTextfield
                            type="number"
                            label="ຈຳນວນຜູ້ຍິງ"
                            placeholder="ກະລຸນາລະບຸຈຳນວນຜູ້ຍິງ"
                            required
                            value={field.value || ""}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            error={
                              !!errors.staff_categories?.[index]?.foreign_staff
                                ?.staff_count?.female_count
                            }
                            helperText={
                              errors.staff_categories?.[index]?.foreign_staff
                                ?.staff_count?.female_count?.message
                            }
                            data-testid={`staff_categories.${index}.foreign_staff.staff_count.female_count`}
                          />
                        )}
                      />
                    </div>
                    <div>
                      <Controller
                        name={`staff_categories.${index}.foreign_staff.staff_count.male_count`}
                        control={control}
                        render={({ field }) => (
                          <InputTextfield
                            type="number"
                            label="ຈຳນວນຜູ້ຊາຍ"
                            placeholder="ກະລຸນາລະບຸຈຳນວນຜູ້ຊາຍ"
                            required
                            value={field.value || ""}
                            onChange={field.onChange}
                            onBlur={field.onBlur}
                            error={
                              !!errors.staff_categories?.[index]?.foreign_staff
                                ?.staff_count?.male_count
                            }
                            helperText={
                              errors.staff_categories?.[index]?.foreign_staff
                                ?.staff_count?.male_count?.message
                            }
                            data-testid={`staff_categories.${index}.foreign_staff.staff_count.male_count`}
                          />
                        )}
                      />
                    </div>
                  </div>

                  {/* เงินเดือนพนักงานต่างชาติ */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    <h5 className="text-md font-bold md:col-span-2">
                      ການຈ່າຍເງິນເດືອນ
                    </h5>
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-3">
                        <Controller
                          name={`staff_categories.${index}.foreign_staff.salary.currency`}
                          control={control}
                          render={({ field }) => (
                            <InputSelect
                              label="ສະກຸນເງິນ"
                              placeholder="ເລືອກ"
                              items={CURRENCY_LIST}
                              required
                              value={field.value || ""}
                              onChange={field.onChange}
                              error={
                                !!errors.staff_categories?.[index]
                                  ?.foreign_staff?.salary?.currency
                              }
                              helperText={
                                errors.staff_categories?.[index]?.foreign_staff
                                  ?.salary?.currency?.message
                              }
                              data-testid={`staff_categories.${index}.foreign_staff.salary.currency`}
                            />
                          )}
                        />
                      </div>
                      <div className="col-span-9">
                        <Controller
                          name={`staff_categories.${index}.foreign_staff.salary.min_salary`}
                          control={control}
                          render={({ field }) => (
                            <InputTextfield
                              type="number"
                              label="ເງິນເດືອນຕ່ຳສຸດ"
                              placeholder="ກະລຸນາລະບຸເງິນເດືອນຕ່ຳສຸດ"
                              required
                              value={field.value || ""}
                              onChange={field.onChange}
                              onBlur={field.onBlur}
                              error={
                                !!errors.staff_categories?.[index]
                                  ?.foreign_staff?.salary?.min_salary
                              }
                              helperText={
                                errors.staff_categories?.[index]?.foreign_staff
                                  ?.salary?.min_salary?.message
                              }
                              data-testid={`staff_categories.${index}.foreign_staff.salary.min_salary`}
                            />
                          )}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-3">
                        <Controller
                          name={`staff_categories.${index}.foreign_staff.salary.currency`}
                          control={control}
                          render={({ field }) => (
                            <InputSelect
                              label="ສະກຸນເງິນ"
                              placeholder="ເລືອກ"
                              items={CURRENCY_LIST}
                              required
                              value={field.value || ""}
                              onChange={field.onChange}
                              error={
                                !!errors.staff_categories?.[index]
                                  ?.foreign_staff?.salary?.currency
                              }
                              helperText={
                                errors.staff_categories?.[index]?.foreign_staff
                                  ?.salary?.currency?.message
                              }
                              data-testid={`staff_categories.${index}.foreign_staff.salary.currency`}
                            />
                          )}
                        />
                      </div>
                      <div className="col-span-9">
                        <Controller
                          name={`staff_categories.${index}.foreign_staff.salary.max_salary`}
                          control={control}
                          render={({ field }) => (
                            <InputTextfield
                              type="number"
                              label="ເງິນເດືອນສູງສຸດ"
                              placeholder="ກະລຸນາລະບຸເງິນເດືອນສູງສຸດ"
                              required
                              value={field.value || ""}
                              onChange={field.onChange}
                              onBlur={field.onBlur}
                              error={
                                !!errors.staff_categories?.[index]
                                  ?.foreign_staff?.salary?.max_salary
                              }
                              helperText={
                                errors.staff_categories?.[index]?.foreign_staff
                                  ?.salary?.max_salary?.message
                              }
                              data-testid={`staff_categories.${index}.foreign_staff.salary.max_salary`}
                            />
                          )}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* action */}
          <div className="flex justify-between items-center mt-6">
            <Button
              onClick={() => nextStep(5)}
              variant="outlined"
              disableElevation
              size="small"
              aria-label="close"
              className="!rounded-[12px] !bg-white !text-primary !border-[#DEDDFF]"
              data-testid="close-step-button"
              startIcon={<WestOutlined />}
              type="button"
              disabled={loading}
            >
              ກັບຄືນ
            </Button>
            <Button
              disabled={loading}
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
              ສົ່ງຂໍຢືນຢັນຂໍ້ມູນບໍລິສັດ
            </Button>
          </div>
        </div>
      </form>
    </section>
  );
}
