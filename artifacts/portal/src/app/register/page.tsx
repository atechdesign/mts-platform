"use client";
import React, { useEffect } from "react";
import {
  Step,
  StepLabel,
  Stepper,
  StepIconProps,
  Button,
  Checkbox,
  Chip,
} from "@mui/material";
import {
  Pending,
  CheckCircleRounded,
  AccessTimeFilled,
  NavigateNext,
  HomeOutlined,
  EastOutlined,
  WestOutlined,
} from "@mui/icons-material";
import { useRegister } from "@/features/register/hooks/useRegister";
import HeaderStep from "@/features/register/components/HeaderStep";
import { useAppSelector } from "@/shared/store/index";
import Navbar from "@/features/landing/components/Navbar";
import Policy from "@/features/register/components/Policy";
import { useAuth } from "@/shared/hooks/auth";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { t } from "i18next";
function CustomStepIcon(props: Readonly<StepIconProps>) {
  const { active, completed } = props;

  if (completed) {
    return (
      <div className="w-8 h-8 rounded-full bg-success/20 flex items-center justify-center">
        <CheckCircleRounded className="text-success text-sm" />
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

export default function Register(): JSX.Element {
  const { list_steps, list_content } = useRegister();
  const { setOpen, open, isPolicyAccepted, setIsPolicyAccepted } = useAuth();
  const router = useRouter();
  const { step } = useAppSelector((state) => state.global);
  const setBgColor = (step: number, idx: number) => {
    if (step > idx) {
      return "!bg-[#F7FFFA] !text-[#00C853]";
    } else if (step === idx) {
      return "!bg-[#F1F0FFFC] !text-primary";
    } else {
      return "!bg-[#FFF5E6] !text-[#FF9900]";
    }
  };
  const setLabel = (step: number, idx: number) => {
    if (step > idx) {
      return t("register.status.entered");
    } else if (step === idx) {
      return t("register.status.in_progress");
    } else {
      return t("register.status.pending");
    }
  };
  const setTextColor = (step: number, idx: number) => {
    if (step > idx) {
      return "text-[#00C853]";
    } else if (step === idx) {
      return "text-primary";
    } else {
      return "text-[#FF9900]";
    }
  };
  useEffect(() => {
    const isAcceptedPolicy = sessionStorage.getItem("isAccepted");
    if (isAcceptedPolicy) {
      const value = JSON.parse(isAcceptedPolicy);
      setOpen(value != 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section
      style={{ boxShadow: "0 10px 20px 0 rgba(216, 214, 255, 0.30)" }}
      className="pb-16 bg-[#F8FAFF]"
    >
      <Navbar />
      <div className="py-2 mt-[100px] lg:mt-[120px] bg-[#F1F0FFFC]">
        <div className="container max-w-screen-xl mx-auto px-4">
          <ul className="flex items-center gap-2 text-sm md:text-md">
            <li
              className="text-primary flex items-center gap-2 cursor-pointer"
              data-testid="home_breadcrumb_link"
            >
              <Link href="/">
                <HomeOutlined /> {t("ໜ້າຫຼັກ")}
              </Link>
            </li>
            <li>
              <NavigateNext />
            </li>
            <li className="text-[#616161]">{t("register.title")}</li>
          </ul>
        </div>
      </div>
      {open ? (
        <div className="bg-[#F8FAFF] py-6 px-4">
          <div className="container max-w-screen-xl mx-auto bg-white rounded-lg p-6">
            <h4 className="font-bold text-md mb-4">{t("policy.title")}</h4>
            <Policy />
            <div className="flex items-center justify-end gap-2 mt-4">
              <Checkbox
                aria-label="Accept Terms and Conditions"
                checked={isPolicyAccepted}
                onChange={(e) => {
                  setIsPolicyAccepted(e.target.checked);
                }}
                data-testid="accept_policy_checkbox"
              />
              <p className="text-sm md:text-md font-bold">
                {t("register.accepted")}
              </p>
            </div>
          </div>
          <div className="container max-w-screen-xl mx-auto">
            <div className="flex justify-between items-center gap-4 mt-4">
              <Button
                onClick={() => {
                  router.push("/");
                }}
                size="small"
                variant="outlined"
                className="!text-sm !py-2 !text-primary !bg-[#fff] !hover:bg-[#e0e0e0] !rounded-lg !border !border-[#DEDDFF]"
                disableElevation
                aria-label="Close Terms and Conditions"
                data-testid="close_policy_button"
                startIcon={<WestOutlined />}
              >
                {t("ຍົກເລີກ")}
              </Button>
              <Button
                disabled={!isPolicyAccepted}
                size="small"
                className="!text-sm !py-2 !rounded-lg"
                variant="contained"
                color="primary"
                disableElevation
                aria-label="Accept Terms and Conditions"
                data-testid="accept_policy_button"
                endIcon={<EastOutlined />}
                onClick={() => {
                  setOpen(false);
                  sessionStorage.setItem("isAccepted", "1");
                }}
              >
                {t("ດຳເນີນການຕໍ່")}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* step */}
          <div className="bg-white py-12">
            <div className="container max-w-screen-2xl mx-auto px-4">
              <Stepper
                activeStep={step}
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
              >
                {list_steps.map((elm, idx) => (
                  <Step key={elm.title}>
                    <StepLabel StepIconComponent={CustomStepIcon}>
                      <span className="step-number">
                        {" "}
                        {t("register.step.index")} {idx + 1}
                      </span>{" "}
                      <br />
                      <span className="my-2 inline-block font-bold text-[12px] md:text-[14px]">
                        {elm.title}
                      </span>{" "}
                      <br />
                      <span
                        className={`${setTextColor(step, idx)} inline-block`}
                      >
                        <Chip
                          size="small"
                          className={`${setBgColor(step, idx)}`}
                          label={setLabel(step, idx)}
                        />
                      </span>
                    </StepLabel>
                  </Step>
                ))}
              </Stepper>
            </div>
          </div>

          {/* header step */}

          {list_content.map((elm, idx) => {
            if (step === idx) {
              return (
                <div key={elm.title}>
                  <HeaderStep title={elm.title} subtitle={elm.subtitle} />
                  <div className="container max-w-screen-xl mx-auto px-4 my-12">
                    {elm.content}
                  </div>
                </div>
              );
            }
          })}
          {/* content */}
        </>
      )}
    </section>
  );
}
