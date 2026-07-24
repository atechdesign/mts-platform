/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import {
  AccessTimeFilled,
  ArrowBackOutlined,
  CheckCircle,
  Pending,
} from "@mui/icons-material";
import {
  Button,
  Chip,
  Step,
  StepIconProps,
  StepLabel,
  Stepper,
} from "@mui/material";
import { useReportCustomForm } from "@/features/report/reportCustom/hook/reportCustomForm";
import { useRouter } from "next/navigation";
import { useAppSelector } from "@/shared/store";
import { useEffect } from "react";
import { checkRole } from "@/shared/hooks/global";

export default function ReportCustomForm() {
  const router = useRouter();
  const {
    reportStep: step,
    list_steps,
    list_content,
    getStepTextClass,
    getChipClass,
    getStepLabel,
  } = useReportCustomForm();
  const { dataUser } = useAppSelector((state) => state?.global);
  useEffect(() => {
    if (!checkRole(dataUser?.role || "", "staff")) {
      router.push("/report/custom");
    }
  }, []);
  return (
    <section>
      <div className="bg-white dark:bg-slate-800 shadow-verify">
        <div className="border-b border-[#DEDDFF] dark:border-slate-700">
          <div className="container max-w-screen-2xl mx-auto p-4">
            <div className="flex items-center gap-4">
              <Button
                variant="outlined"
                className="!text-primary !border-[#DEDDFF] dark:border-slate-700 !rounded-[12px] !h-10 !min-w-10 !p-0"
                onClick={() => router.back()}
              >
                <ArrowBackOutlined />
              </Button>
              <h4 className="font-bold text-xl">ສ້າງລາຍງານ</h4>
            </div>
          </div>
        </div>
        {/* step */}
        <div className="container max-w-screen-2xl mx-auto p-4">
          <Stepper
            activeStep={step}
            alternativeLabel
            sx={{
              "& .MuiStepConnector-line": {
                borderColor: "#DEDDFF",
                borderTopWidth: 2,
                borderRadius: 1,
              },
              "& .Mui-completed .MuiStepConnector-line": {
                borderColor: "success.main",
                borderTopWidth: 3,
                borderRadius: 1,
              },
              "& .Mui-active .MuiStepConnector-line": {
                borderColor: "primary.main",
                borderTopWidth: 3,
                borderRadius: 1,
              },
            }}
            className="!hidden md:!flex"
          >
            {list_steps.map((elm, idx) => (
              <Step key={elm}>
                <StepLabel StepIconComponent={CustomStepIcon}>
                  <span className="step-number text-[#616161] dark:text-slate-300">
                    ຂັ້ນຕອນ {idx + 1}
                  </span>{" "}
                  <br />
                  <span className="my-1 hidden md:inline-block font-bold text-xs">
                    {elm}
                  </span>{" "}
                  <br />
                  <span
                    className={`${getStepTextClass(idx)} hidden md:inline-block`}
                  >
                    <Chip
                      size="small"
                      className={getChipClass(idx)}
                      label={getStepLabel(idx)}
                    />
                  </span>
                </StepLabel>
              </Step>
            ))}
          </Stepper>
          {/* Mobile Step Indicator - Enhanced */}
          <div className="flex md:hidden">
            <div className="w-full bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 rounded-2xl p-4 shadow-lg border border-primary/20">
              <div className="flex items-center gap-4">
                {/* Animated Icon */}
                <div className="relative">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-br from-primary to-primary/80 flex items-center justify-center shadow-lg animate-pulse">
                    <Pending className="text-white !text-2xl" />
                  </div>
                  <div className="absolute -top-1 -right-1 w-5 h-5 bg-success rounded-full flex items-center justify-center shadow-md">
                    <span className="text-white text-xs font-bold">{step}</span>
                  </div>
                </div>

                {/* Content */}
                <div className="flex-1">
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm text-gray-600">
                      ຂັ້ນຕອນທີ{" "}
                      <span className="font-bold text-primary">{step + 1}</span>{" "}
                      ຈາກ{" "}
                      <span className="font-bold text-primary">
                        {list_steps?.length || 0}
                      </span>
                    </p>
                    <div className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                      {list_steps?.length
                        ? Math.round((step / list_steps.length) * 100)
                        : 0}
                      %
                    </div>
                  </div>

                  <p className="font-bold text-sm mb-2 text-gray-800 line-clamp-1">
                    {list_steps[step] || ""}
                  </p>

                  {/* Progress Bar */}
                  <div className="w-full bg-gray-200 rounded-full h-2 mb-2 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-primary to-primary/70 rounded-full transition-all duration-500 ease-out"
                      style={{
                        width: `${list_steps?.length ? (step / list_steps.length) * 100 : 0}%`,
                      }}
                    />
                  </div>

                  <Chip
                    size="small"
                    icon={<Pending className="!text-primary" />}
                    className="!bg-white dark:bg-slate-800 !text-primary !font-medium !border !border-primary/30 !shadow-sm"
                    label="ກຳລັງປ້ອນຂໍ້ມູນ"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* content */}
      {list_content.map((elm, idx) => {
        if (step === idx) {
          return (
            <div key={"step-" + idx}>
              <div className="container max-w-screen-xl mx-auto px-4 mt-6">
                {elm.content}
              </div>
            </div>
          );
        }
      })}
    </section>
  );
}
function CustomStepIcon(props: Readonly<StepIconProps>) {
  const { active, completed } = props;

  if (completed) {
    return (
      <div className="w-8 h-8 rounded-full bg-[#DDF6E8] flex items-center justify-center">
        <CheckCircle className="text-success text-sm" />
      </div>
    );
  }

  if (active) {
    return (
      <div className="w-8 h-8 rounded-full bg-[#E5E7EB] flex items-center justify-center">
        <Pending className="text-primary text-md" />
      </div>
    );
  }

  return (
    <div className="w-8 h-8 rounded-full bg-[#FFF5E6] flex items-center justify-center">
      <AccessTimeFilled className="text-[#FF9900] text-md" />
    </div>
  );
}
