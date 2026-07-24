"use client";

import {
  EastOutlined,
  RadioButtonCheckedOutlined,
  RadioButtonUncheckedOutlined,
  WestOutlined,
} from "@mui/icons-material";
import { Button } from "@mui/material";
import { useCompanyVerify } from "../hook/useCompanyVerify";
import InputTextfield from "@/shared/components/global/InputTextfield";
import { Controller } from "react-hook-form";
import { useStep6Form } from "../hook/useStep6Form";
import { useEffect } from "react";

export default function VerifyStep6() {
  const { nextStep } = useCompanyVerify();
  const {
    getDataStep6,
    control,
    handleSubmit,
    errors,
    onSubmit,
    hasInternet,
    egateSystem,
    cctvSystem,
    scaleSystem,
    handleInternetChange,
    handleSystemChange,
  } = useStep6Form();

  useEffect(() => {
    getDataStep6();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const systemConfigs = [
    {
      key: "egate_system" as const,
      title: "ລະບົບປະຕູອີເລັກໂຕນິກ (E-gate)",
      label: "E-gate",
      hasSystem: egateSystem?.has_system,
    },
    {
      key: "cctv_system" as const,
      title: "ລະບົບກ້ອງວົງຈອນປິດ (CCTV)",
      label: "ກ້ອງວົງຈອນປິດ",
      hasSystem: cctvSystem?.has_system,
    },
    {
      key: "scale_system" as const,
      title: "ລະບົບຕາຊັ່ງ",
      label: "ຕາຊັ່ງ",
      hasSystem: scaleSystem?.has_system,
    },
  ];

  return (
    <section>
      <form onSubmit={handleSubmit(onSubmit)}>
        <div className="container max-w-screen-xl mx-auto px-4 mt-6 pb-40">
          {/* ข้อมูลอินเตอร์เน็ต */}
          <div className="p-4 md:p-6 bg-white rounded-[12px] shadow-verify">
            <h4 className="text-lg md:text-xl font-bold mb-4">
              ຂໍ້ມູນອິນເຕີເນັດ
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => handleInternetChange(true)}
                  className={`border ${hasInternet ? "border-primary" : "border-[#BDBDBD]"} bg-[#F1F0FF] rounded-[12px] p-3 flex items-center gap-4 text-left`}
                  data-testid="has_internet"
                >
                  {hasInternet ? (
                    <RadioButtonCheckedOutlined className="!text-primary" />
                  ) : (
                    <RadioButtonUncheckedOutlined className="!text-[#616161]" />
                  )}
                  <p>ມີອິນເຕີເນັດ</p>
                </button>
                <button
                  type="button"
                  onClick={() => handleInternetChange(false)}
                  className={`border ${hasInternet ? "border-[#BDBDBD]" : "border-primary"} bg-[#F1F0FF] rounded-[12px] p-3 flex items-center gap-4 text-left`}
                  data-testid="has_internet"
                >
                  {hasInternet ? (
                    <RadioButtonUncheckedOutlined className="!text-[#616161]" />
                  ) : (
                    <RadioButtonCheckedOutlined className="!text-primary" />
                  )}
                  <p>ບໍ່ມີອິນເຕີເນັດ</p>
                </button>
              </div>
              <div className="hidden md:block"></div>
            </div>
            {hasInternet && (
              <>
                <div className="my-4">
                  <Controller
                    name="internet_provider"
                    control={control}
                    render={({ field }) => (
                      <InputTextfield
                        label="ບໍລິສັດທີ່ໃຫ້ບໍລິການອິນເຕີເນັດ"
                        placeholder="ກະລຸນາລະບຸບໍລິສັດທີ່ໃຫ້ບໍລິການອິນເຕີເນັດ"
                        required
                        value={field.value || ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        error={!!errors.internet_provider}
                        helperText={errors.internet_provider?.message}
                        data-testid="internet_provider"
                      />
                    )}
                  />
                </div>
                <div>
                  <Controller
                    name="internet_remarks"
                    control={control}
                    render={({ field }) => (
                      <InputTextfield
                        label="ໝາຍເຫດ"
                        placeholder="ກະລຸນາລະບຸໝາຍເຫດ"
                        value={field.value || ""}
                        onChange={field.onChange}
                        onBlur={field.onBlur}
                        data-testid="internet_remarks"
                      />
                    )}
                  />
                </div>
              </>
            )}
          </div>

          {/* ระบบต่างๆ */}
          {systemConfigs.map((config) => (
            <div
              key={config.key}
              className="p-4 md:p-6 bg-white rounded-[12px] shadow-verify mt-4"
            >
              <h4 className="text-lg md:text-xl font-bold mb-4">
                {config.title}
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => handleSystemChange(config.key, true)}
                    className={`border ${config.hasSystem ? "border-primary" : "border-[#BDBDBD]"} bg-[#F1F0FF] rounded-[12px] p-3 flex items-center gap-4 text-left`}
                    data-testid={`has_system_${config.key}`}
                  >
                    {config.hasSystem ? (
                      <RadioButtonCheckedOutlined className="!text-primary" />
                    ) : (
                      <RadioButtonUncheckedOutlined className="!text-[#616161]" />
                    )}
                    <p>ມີລະບົບ{config.label}</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSystemChange(config.key, false)}
                    className={`border ${config.hasSystem ? "border-[#BDBDBD]" : "border-primary"} bg-[#F1F0FF] rounded-[12px] p-3 flex items-center gap-4 text-left`}
                    data-testid={`has_system_${config.key}`}
                  >
                    {config.hasSystem ? (
                      <RadioButtonUncheckedOutlined className="!text-[#616161]" />
                    ) : (
                      <RadioButtonCheckedOutlined className="!text-primary" />
                    )}
                    <p>ບໍ່ມີລະບົບ{config.label}</p>
                  </button>
                </div>
                <div className="hidden md:block"></div>
              </div>
              {config.hasSystem && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                  <div>
                    <Controller
                      name={`${config.key}.quantity`}
                      control={control}
                      render={({ field }) => (
                        <InputTextfield
                          label={`ຈຳນວນ${config.label}`}
                          placeholder={`ກະລຸນາລະບຸຈຳນວນ${config.label}`}
                          required
                          value={field.value || ""}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          error={
                            !!(
                              errors as Record<
                                string,
                                { quantity?: { message?: string } }
                              >
                            )[config.key]?.quantity
                          }
                          helperText={
                            (
                              errors as Record<
                                string,
                                { quantity?: { message?: string } }
                              >
                            )[config.key]?.quantity?.message
                          }
                          data-testid={`quantity_${config.key}`}
                        />
                      )}
                    />
                  </div>
                  <div>
                    <Controller
                      name={`${config.key}.details`}
                      control={control}
                      render={({ field }) => (
                        <InputTextfield
                          label="ລາຍລະອຽດ"
                          placeholder="ກະລຸນາລະບຸລາຍລະອຽດ"
                          value={field.value || ""}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          data-testid={`details_${config.key}`}
                        />
                      )}
                    />
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* action */}
          <div className="flex justify-between items-center mt-6">
            <Button
              onClick={() => nextStep(4)}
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
