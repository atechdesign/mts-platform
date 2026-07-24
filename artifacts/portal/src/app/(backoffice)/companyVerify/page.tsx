"use client";
import {
  Step,
  StepLabel,
  Stepper,
  StepIconProps,
  Chip,
  IconButton,
  Box,
} from "@mui/material";
import {
  Pending,
  AccessTimeFilled,
  NavigateNext,
  HomeOutlined,
  CheckCircle,
  ArrowUpward,
} from "@mui/icons-material";
import { useCompanyVerify } from "@/features/companyVerify/hook/useCompanyVerify";
import { useEffect, useState } from "react";
import HeaderStep from "@/features/register/components/HeaderStep";
// import verify step store
import { useAppSelector } from "@/shared/store/index";
import VerifyStep1 from "@/features/companyVerify/components/VerifyStep1";
import ApprovalStatusPanel from "@/features/companyVerify/components/ApprovalStatusPanel";

export default function CompanyVerification(): JSX.Element {
  const { list_steps, list_content } = useCompanyVerify();
  const { verifyStep = 0 } = useAppSelector((state) => state.companyVerify);
  const [isShow, setIsShow] = useState(false);

  // convert to function : ${verifyStep > idx ? "text-success" : verifyStep === idx ? "text-primary" : "text-warning"}
  const getStepTextClass = (idx: number) => {
    if (verifyStep > idx) return "text-success";
    if (verifyStep === idx) return "text-primary";
    return "text-warning";
  };
  const getChipClass = (idx: number) => {
    if (verifyStep > idx) return "!bg-[#F7FFFA] !text-[#00C853]";
    if (verifyStep === idx) return "!bg-[#F1F0FFFC] !text-primary";
    return "!bg-[#FFF5E6] !text-[#FF9900]";
  };
  const getStepLabel = (idx: number) => {
    if (verifyStep > idx) return "ປ້ອນຂໍ້ມູນແລ້ວ";
    if (verifyStep === idx) return "ກຳລັງປ້ອນຂໍ້ມູນ";
    return "ລໍຖ້າ";
  };

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 300) {
        setIsShow(true);
      } else {
        setIsShow(false);
      }
    };
    window.addEventListener("scroll", handleScroll);
    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);
  return (
    <section className="bg-[#f8faff] dark:bg-slate-800/50 dark:bg-slate-800 h-full">
      {/* breadcrumb */}
      <div className="bg-[#F1F0FFFC] py-2">
        <div className="container max-w-screen-xl mx-auto px-4">
          <ul className="flex items-center gap-2 text-sm md:text-md">
            <li className="text-primary flex items-center gap-2">
              <HomeOutlined /> ໜ້າຫຼັກ
            </li>
            <li>
              <NavigateNext />
            </li>
            <li className="text-[#616161] dark:text-slate-300">
              ຂໍຢືນຢັນຂໍ້ມູນບໍລິສັດ {verifyStep}
            </li>
          </ul>
        </div>
      </div>
      <ApprovalStatusPanel />
      {/* step 1 */}
      {verifyStep === 0 ? (
        <VerifyStep1 />
      ) : (
        <>
          {/* list step */}
          <div className="bg-white dark:bg-slate-800 py-6 md:py-10">
            <div className="container max-w-screen-xl mx-auto px-4">
              <Stepper
                activeStep={verifyStep - 1}
                alternativeLabel
                sx={{
                  "& .MuiStepConnector-line": {
                    borderColor: "#e5e7eb",
                    borderTopWidth: 3,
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
                      <span className="step-number">ຂັ້ນຕອນ {idx + 1}</span>{" "}
                      <br />
                      <span className="my-1 hidden md:inline-block font-bold text-xs">
                        {elm}
                      </span>{" "}
                      <br />
                      <span
                        className={`${getStepTextClass(idx + 1)} hidden md:inline-block`}
                      >
                        <Chip
                          size="small"
                          className={getChipClass(idx + 1)}
                          label={getStepLabel(idx + 1)}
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
                        <span className="text-white text-xs font-bold">
                          {verifyStep}
                        </span>
                      </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm text-gray-600">
                          ຂັ້ນຕອນທີ{" "}
                          <span className="font-bold text-primary">
                            {verifyStep}
                          </span>{" "}
                          ຈາກ{" "}
                          <span className="font-bold text-primary">
                            {list_steps?.length || 0}
                          </span>
                        </p>
                        <div className="text-xs font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                          {list_steps?.length
                            ? Math.round((verifyStep / list_steps.length) * 100)
                            : 0}
                          %
                        </div>
                      </div>

                      <p className="font-bold text-sm mb-2 text-gray-800 line-clamp-1">
                        {list_steps[verifyStep] || ""}
                      </p>

                      {/* Progress Bar */}
                      <div className="w-full bg-gray-200 rounded-full h-2 mb-2 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-primary to-primary/70 rounded-full transition-all duration-500 ease-out"
                          style={{
                            width: `${list_steps?.length ? (verifyStep / list_steps.length) * 100 : 0}%`,
                          }}
                        />
                      </div>

                      <Chip
                        size="small"
                        icon={<Pending className="!text-primary" />}
                        className="!bg-white dark:bg-slate-800 dark:!bg-slate-800 dark:bg-slate-800 !text-primary !font-medium !border !border-primary/30 !shadow-sm"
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
            if (verifyStep === idx + 1) {
              return (
                <div key={elm.title}>
                  <HeaderStep title={elm.title} subtitle={elm.subtitle} />
                  <div className="container max-w-screen-xl mx-auto">
                    {elm.content}
                  </div>
                </div>
              );
            }
          })}
          {isShow && (
            <div className="bottom-4 right-4" style={{ position: "fixed" }}>
              <Box
                onClick={() => window.scrollTo(0, 0)}
                data-testid="scroll-to-top-button"
                className="bg-white dark:bg-slate-800 rounded-xl border border-[#DEDDFF] dark:border-slate-700 cursor-pointer"
              >
                <IconButton>
                  <ArrowUpward className="!text-primary" />
                </IconButton>
              </Box>
            </div>
          )}
        </>
      )}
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
