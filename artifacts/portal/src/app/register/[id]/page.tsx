"use client";
import Navbar from "@/features/landing/components/Navbar";
import { useRegister } from "@/features/register/hooks/useRegister";
import { copyCode, formatDateTime } from "@/shared/hooks/global";

import {
  AccessTimeFilled,
  CancelRounded,
  CheckCircleRounded,
  ContentCopyOutlined,
  EastOutlined,
  HomeOutlined,
  NavigateNext,
} from "@mui/icons-material";
import {
  Box,
  Button,
  Chip,
  IconButton,
  Step,
  StepLabel,
  Stepper,
} from "@mui/material";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

const CustomStepIconActive = () => {
  return (
    <div className="w-8 h-8 rounded-full bg-[#DDF6E8] flex items-center justify-center">
      <CheckCircleRounded className="text-success text-sm" />
    </div>
  );
};

const CustomStepIconPanding = () => {
  return (
    <div className="w-8 h-8 rounded-full bg-[#FFF5E6] flex items-center justify-center">
      <AccessTimeFilled className="text-[#FF9900] text-md" />
    </div>
  );
};

const CustomStepIconRejected = () => {
  return (
    <div className="w-8 h-8 rounded-full bg-[#FFEBEE] flex items-center justify-center">
      <CancelRounded className="text-[#D32F2F] text-md" />
    </div>
  );
};
export default function RegisterSubmit() {
  const router = useRouter();
  const {
    params,
    statusRegister,
    // check status register
    getStatusStep,
    stepRegis,
  } = useRegister();
  useEffect(() => {
    getStatusStep();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);
  return (
    <section
      style={{ boxShadow: "0 10px 20px 0 rgba(216, 214, 255, 0.30)" }}
      className="pb-16 bg-[#F8FAFF]"
    >
      <Navbar />
      <div className="py-2 mt-[100px] lg:mt-[120px] bg-[#F1F0FFFC]">
        <div className="container max-w-screen-xl mx-auto px-4">
          <ul className="flex items-center gap-2 text-sm md:text-md">
            <li className="text-primary flex items-center gap-2 cursor-pointer">
              <Box onClick={() => router.push("/")}>
                <HomeOutlined /> ໜ້າຫຼັກ
              </Box>
            </li>
            <li>
              <NavigateNext />
            </li>
            <li className="text-[#616161]">
              ລົງທະບຽນຂໍອະນຸຍາດນຳໃຊ້ລະບົບ e-Service
            </li>
          </ul>
        </div>
      </div>
      {/* step */}
      <div className="bg-white py-12">
        <div className="container max-w-screen-lg mx-auto px-4">
          <Stepper
            activeStep={Math.max(stepRegis, 0)}
            alternativeLabel
            sx={{
              "& .MuiStepConnector-line": {
                borderColor:
                  stepRegis === -1
                    ? "#FFCDD2"
                    : stepRegis >= 1
                      ? "#00C853"
                      : "#FFDFB0",
                borderTopWidth: 3,
                borderRadius: 1,
              },
            }}
          >
            <Step>
              <StepLabel StepIconComponent={CustomStepIconActive}>
                <span className="my-2 inline-block font-bold text-[12px] md:text-[14px]">
                  ລົງທະບຽນຂໍອະນຸຍາດນຳໃຊ້ລະບົບ e-Service
                </span>{" "}
                <br />
                <Chip
                  size="small"
                  className="!bg-[#F7FFFA] !text-[#00C853]"
                  label="ສົ່ງຂໍ້ມູນແລ້ວ"
                />
                <p className="text-xs text-[#BDBDBD] mt-1">
                  {formatDateTime(statusRegister?.updated_at || "")}
                </p>
              </StepLabel>
            </Step>
            <Step>
              <StepLabel
                StepIconComponent={
                  stepRegis === 1
                    ? CustomStepIconActive
                    : stepRegis === -1
                      ? CustomStepIconRejected
                      : CustomStepIconPanding
                }
              >
                <span className="my-2 inline-block font-bold text-[12px] md:text-[14px]">
                  ອະນຸມັດການລົງທະບຽນ
                </span>{" "}
                <br />
                <Chip
                  size="small"
                  className={
                    stepRegis === 1
                      ? "!bg-[#F7FFFA] !text-[#00C853]"
                      : stepRegis === -1
                        ? "!bg-[#FFEBEE] !text-[#D32F2F]"
                        : "!bg-[#FFF5E6] !text-[#FF9900]"
                  }
                  label={
                    stepRegis === 1
                      ? "ອະນຸມັດແລ້ວ"
                      : stepRegis === -1
                        ? "ປະຕິເສດ"
                        : "ລໍຖ້າອະນຸມັດ"
                  }
                />
                {stepRegis !== 0 && (
                  <p className="text-xs text-[#BDBDBD] mt-1">
                    {formatDateTime(statusRegister?.updated_at || "")}
                  </p>
                )}
              </StepLabel>
            </Step>
          </Stepper>
        </div>
      </div>
      {/* content */}
      <div className="container max-w-screen-xl mx-auto px-4">
        <div className="mt-6 bg-white rounded-[12px] shadow-register py-16 flex justify-center items-center">
          <div className="text-center w-full">
            <div
              className={`h-[150px] w-[150px] flex justify-center items-center rounded-[54px] mx-auto ${
                stepRegis === 1
                  ? "bg-[#DDF6E8]"
                  : stepRegis === -1
                    ? "bg-[#FFEBEE]"
                    : "bg-[#FFF5E6]"
              }`}
            >
              {stepRegis === 1 ? (
                <CheckCircleRounded className="!text-[120px] !text-success" />
              ) : stepRegis === -1 ? (
                <CancelRounded className="!text-[120px] !text-[#D32F2F]" />
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="93"
                  height="93"
                  viewBox="0 0 93 93"
                  fill="none"
                >
                  <path
                    d="M74.6366 32.3483L52.2268 9.94235L52.0384 9.78857L51.9 9.67323C51.6361 9.42294 51.3547 9.19168 51.058 8.98122C50.9582 8.92018 50.8555 8.86373 50.7505 8.81206L50.5659 8.71979L50.3737 8.6083C50.1661 8.48912 49.9547 8.36609 49.7355 8.27382C48.9695 7.96953 48.1595 7.79039 47.3365 7.74328C47.2596 7.73815 47.184 7.72918 47.1097 7.71636L46.7945 7.68945H23.066C21.0267 7.68945 19.071 8.49955 17.629 9.94153C16.187 11.3835 15.377 13.3392 15.377 15.3785V76.891C15.377 78.9303 16.187 80.886 17.629 82.328C19.071 83.77 21.0267 84.5801 23.066 84.5801H49.2473C47.5983 82.8649 46.2028 80.923 45.1029 78.8133H23.066C22.5562 78.8133 22.0673 78.6108 21.7068 78.2503C21.3463 77.8898 21.1438 77.4008 21.1438 76.891V15.3785C21.1438 14.8687 21.3463 14.3798 21.7068 14.0193C22.0673 13.6588 22.5562 13.4562 23.066 13.4562H46.1332V30.7566C46.1332 32.7959 46.9433 34.7516 48.3853 36.1936C49.8273 37.6356 51.783 38.4457 53.8223 38.4457H71.1227V42.5824C73.103 42.89 75.0392 43.4347 76.8895 44.2048V37.7844C76.889 35.7453 76.0786 33.7899 74.6366 32.3483ZM51.9 17.766L66.8091 32.6789H53.8223C53.3125 32.6789 52.8235 32.4764 52.463 32.1159C52.1025 31.7554 51.9 31.2665 51.9 30.7566V17.766ZM41.3275 67.2797H42.2887C42.2938 69.2686 42.5168 71.1909 42.9576 73.0465H41.3275C40.5628 73.0465 39.8294 72.7427 39.2887 72.202C38.7479 71.6612 38.4441 70.9278 38.4441 70.1631C38.4441 69.3984 38.7479 68.665 39.2887 68.1242C39.8294 67.5835 40.5628 67.2797 41.3275 67.2797ZM42.9576 61.5129C43.4382 59.483 44.1648 57.553 45.1029 55.7461H41.3275C40.5628 55.7461 39.8294 56.0499 39.2887 56.5906C38.7479 57.1314 38.4441 57.8648 38.4441 58.6295C38.4441 59.3942 38.7479 60.1276 39.2887 60.6684C39.8294 61.2091 40.5628 61.5129 41.3275 61.5129H42.9576ZM49.2473 49.9793C51.6227 47.5001 54.4836 45.537 57.6514 44.2125H41.3275C40.5628 44.2125 39.8294 44.5163 39.2887 45.057C38.7479 45.5978 38.4441 46.3312 38.4441 47.0959C38.4441 47.8606 38.7479 48.594 39.2887 49.1348C39.8294 49.6755 40.5628 49.9793 41.3275 49.9793H49.2473ZM29.7939 44.2125C29.0292 44.2125 28.2958 44.5163 27.7551 45.057C27.2143 45.5978 26.9105 46.3312 26.9105 47.0959C26.9105 47.8606 27.2143 48.594 27.7551 49.1348C28.2958 49.6755 29.0292 49.9793 29.7939 49.9793C30.5587 49.9793 31.2921 49.6755 31.8328 49.1348C32.3736 48.594 32.6773 47.8606 32.6773 47.0959C32.6773 46.3312 32.3736 45.5978 31.8328 45.057C31.2921 44.5163 30.5587 44.2125 29.7939 44.2125ZM26.9105 58.6295C26.9105 57.8648 27.2143 57.1314 27.7551 56.5906C28.2958 56.0499 29.0292 55.7461 29.7939 55.7461C30.5587 55.7461 31.2921 56.0499 31.8328 56.5906C32.3736 57.1314 32.6773 57.8648 32.6773 58.6295C32.6773 59.3942 32.3736 60.1276 31.8328 60.6684C31.2921 61.2091 30.5587 61.5129 29.7939 61.5129C29.0292 61.5129 28.2958 61.2091 27.7551 60.6684C27.2143 60.1276 26.9105 59.3942 26.9105 58.6295ZM26.9105 70.1631C26.9105 69.3984 27.2143 68.665 27.7551 68.1242C28.2958 67.5835 29.0292 67.2797 29.7939 67.2797C30.5587 67.2797 31.2921 67.5835 31.8328 68.1242C32.3736 68.665 32.6773 69.3984 32.6773 70.1631C32.6773 70.9278 32.3736 71.6612 31.8328 72.202C31.2921 72.7427 30.5587 73.0465 29.7939 73.0465C29.0292 73.0465 28.2958 72.7427 27.7551 72.202C27.2143 71.6612 26.9105 70.9278 26.9105 70.1631ZM88.423 67.2797C88.423 61.6717 86.1953 56.2934 82.2298 52.328C78.2644 48.3625 72.8861 46.1348 67.2781 46.1348C61.6701 46.1348 56.2918 48.3625 52.3264 52.328C48.361 56.2934 46.1332 61.6717 46.1332 67.2797C46.1332 72.8877 48.361 78.266 52.3264 82.2314C56.2918 86.1968 61.6701 88.4246 67.2781 88.4246C72.8861 88.4246 78.2644 86.1968 82.2298 82.2314C86.1953 78.266 88.423 72.8877 88.423 67.2797ZM66.2017 68.8867C65.8974 68.6855 65.6567 68.4019 65.5076 68.069C65.3585 67.7361 65.3072 67.3677 65.3597 67.0067L65.3559 51.9016C65.3559 51.3917 65.5584 50.9028 65.9189 50.5423C66.2794 50.1818 66.7683 49.9793 67.2781 49.9793C67.7879 49.9793 68.2769 50.1818 68.6374 50.5423C68.9979 50.9028 69.2004 51.3917 69.2004 51.9016L69.2042 65.3574H78.8002C79.31 65.3574 79.7989 65.5599 80.1594 65.9204C80.5199 66.2809 80.7225 66.7699 80.7225 67.2797C80.7225 67.7895 80.5199 68.2784 80.1594 68.6389C79.7989 68.9994 79.31 69.202 78.8002 69.202H67.5088C67.0493 69.2577 66.5852 69.1457 66.2017 68.8867Z"
                    fill="#FF9900"
                  />
                </svg>
              )}
            </div>
            {stepRegis === 0 && (
              <h2 className="font-bold mt-4 text-[#202020] text-3xl">
                ລົງທະບຽນສຳເລັດແລ້ວ
              </h2>
            )}
            {stepRegis === -1 && (
              <h2 className="font-bold mt-4 text-[#D32F2F] text-3xl">
                ການລົງທະບຽນຖືກປະຕິເສດ
              </h2>
            )}
            <Chip
              label={
                stepRegis === 1
                  ? "ອະນຸມັດແລ້ວ"
                  : stepRegis === -1
                    ? "ປະຕິເສດ"
                    : "ລໍຖ້າອະນຸມັດ"
              }
              className={`${
                stepRegis === 1
                  ? "!bg-[#DDF6E8] !text-success"
                  : stepRegis === -1
                    ? "!bg-[#FFEBEE] !text-[#D32F2F]"
                    : "!bg-[#FFF5E6] !text-[#FF9900]"
              } mt-4`}
              size="medium"
            />
            {stepRegis === 0 && (
              <div className="mt-4">
                <p className="text-sm text-[#616161]">
                  ພວກເຮົາກຳລັງກວດສອບຂໍ້ມູນຂອງທ່ານ ຫຼັງຈາກກວດສອບສຳເລັດແລ້ວ
                </p>
                <p className="text-sm text-[#616161]">
                  ຈະແຈ້ງໃຫ້ທ່ານຊາບພາຍໃນ 48ຊົ່ວໂມງ (ໂມງລັດຖະການ)
                </p>
                <h4 className="mt-2">
                  ID ຂອງທ່ານແມ່ນ:{""}
                  <span className="text-primary font-bold mx-3">
                    {params?.id}
                  </span>
                  <IconButton
                    size="small"
                    onClick={() => copyCode((params?.id as string) || "")}
                  >
                    <ContentCopyOutlined fontSize="small" />
                  </IconButton>
                </h4>
              </div>
            )}
            {stepRegis === -1 && (
              <div className="mt-4 max-w-2xl mx-auto">
                {statusRegister?.reviewer_notes && (
                  <div className="rounded-lg border border-[#FFCDD2] bg-[#FFEBEE] px-4 py-3 text-left">
                    <p className="text-sm font-medium text-[#C62828] mb-1">
                      ເຫດຜົນທີ່ປະຕິເສດ
                    </p>
                    <p className="text-sm text-[#5D2528]">
                      {statusRegister.reviewer_notes}
                    </p>
                  </div>
                )}
                <p className="text-sm text-[#616161] mt-4">
                  ກະລຸນາແກ້ໄຂ ແລະ ລົງທະບຽນໃໝ່ ຫຼື ຕິດຕໍ່ກັບແອັດມິນເພື່ອຂໍຂໍ້ມູນເພີ່ມເຕີມ
                </p>
                <h4 className="mt-2">
                  ID ຂອງທ່ານແມ່ນ:{""}
                  <span className="text-primary font-bold mx-3">
                    {params?.id}
                  </span>
                  <IconButton
                    size="small"
                    onClick={() => copyCode((params?.id as string) || "")}
                  >
                    <ContentCopyOutlined fontSize="small" />
                  </IconButton>
                </h4>
              </div>
            )}
          </div>
        </div>
        <div className="flex justify-end items-center mt-10 mb-20">
          <Button
            onClick={() => router.push("/")}
            variant="contained"
            color="primary"
            disableElevation
            size="small"
            aria-label="back to home"
            data-testid="back-to-home"
            className="!rounded-[12px]"
            endIcon={<EastOutlined />}
          >
            ກັບໄປໜ້າຫຼັກ
          </Button>
        </div>
      </div>
    </section>
  );
}
