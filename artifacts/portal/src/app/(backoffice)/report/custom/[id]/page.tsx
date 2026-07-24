"use client";

import DelIcon from "@/assets/icons/delIcon";
import DomesticSales from "@/features/report/reportCustomDetail/components/saleInfo/DomesticSales";
import BudgetProject from "@/features/report/reportCustomDetail/components/BudgetProject/BudgetProject";
import ConcessionProjectInfo from "@/features/report/reportCustomDetail/components/ConcessionProjectInfo/ConcessionProjectInfo";
import ExplorationDetail from "@/features/report/reportCustomDetail/components/ExplorationProduction/ExplorationDetail";
import MiningArea from "@/features/report/reportCustomDetail/components/ExplorationProduction/MiningArea";
import MiningInfo from "@/features/report/reportCustomDetail/components/ExplorationProduction/MiningInfo";
import MiningProduct from "@/features/report/reportCustomDetail/components/ExplorationProduction/MiningProduct";
import ReportInfo from "@/features/report/reportCustomDetail/components/reportInfo/ReportInfo";
import { useReportCustomDetail } from "@/features/report/reportCustomDetail/hook/useReportCustomDetail";
import {
  checkRole,
  formatDateTime,
  getColorStatus,
  getImage,
  getTextStatus,
} from "@/shared/hooks/global";
import {
  AccessTimeFilled,
  ArrowBackOutlined,
  ArrowDownwardRounded,
  CheckCircle,
  CheckCircleOutline,
  Close,
  HighlightOffRounded,
  NavigateNext,
} from "@mui/icons-material";
import {
  Avatar,
  Breadcrumbs,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Link,
  Step,
  StepIconProps,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from "@mui/material";
import { useRouter } from "next/navigation";
import SaleExport from "@/features/report/reportCustomDetail/components/saleInfo/SaleExport";
import Obligations from "@/features/report/reportCustomDetail/components/obligations/Obligations";
import LaborPlans from "@/features/report/reportCustomDetail/components/laborPlans/LaborPlans";
import EnvironmentalIncidents from "@/features/report/reportCustomDetail/components/evmSocial/EnvironmentalIncidents";
import AccidentIncidents from "@/features/report/reportCustomDetail/components/evmSocial/AccidentIncidents";
import Suggestions from "@/features/report/reportCustomDetail/components/evmSocial/Suggestions";
import { useEffect } from "react";
import { useAppSelector } from "@/shared/store/index";
import EyeIcon from "@/assets/icons/report/eyeIcon";

export default function CustomReportDetail() {
  const router = useRouter();
  const { dataUser } = useAppSelector((state) => state.global);
  const breadcrumbs = [
    <Link underline="hover" key="1" color="primary" href="/report/custom">
      ຈັດການລາຍງານ
    </Link>,
    <Typography key="3" className="!text-[#616161] dark:text-slate-300">
      ລາຍລະອຽດລາຍງານ
    </Typography>,
  ];
  const {
    step,
    dataDetail,
    loading,
    fetchMonthlyReportDetail,
    cancelMonthlyReport,
    deleteMonthlyReport,
    approvalMonthlyReport,
    rejectMonthlyReport,
    openRejectDialog,
    setOpenRejectDialog,
    rejectReason,
    setRejectReason,
  } = useReportCustomDetail();

  const downloadDocument = async (link: string) => {
    try {
      const response = await fetch(link);
      const blob = await response.blob();
      const url = globalThis.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = link.split("/").pop() || "document.pdf";
      document.body.appendChild(a);
      a.click();
      globalThis.URL.revokeObjectURL(url);
      a.remove();
    } catch (error) {
      console.error("Download failed:", error);
      globalThis.open(link, "_blank");
    }
  };

  useEffect(() => {
    fetchMonthlyReportDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section>
      <div className="pb-32">
        <div className="bg-white dark:bg-slate-800 border-b border-[#DEDDFF] dark:border-slate-700 py-3 shadow-register sticky top-16 left-0 right-0 z-50">
          <div className="container max-w-screen-2xl mx-auto px-4">
            <Breadcrumbs
              separator={<NavigateNext fontSize="small" />}
              aria-label="breadcrumb"
            >
              {breadcrumbs}
            </Breadcrumbs>
            <div className="flex lg:flex-row flex-col justify-between lg:items-center gap-2 md:gap-0">
              <div className="flex gap-4 mt-4">
                <Button
                  variant="outlined"
                  className="!text-primary !border-[#DEDDFF] dark:border-slate-700 !rounded-[12px] !h-10 !min-w-10 !p-0"
                  onClick={() => router.back()}
                >
                  <ArrowBackOutlined />
                </Button>
                <div>
                  <div className="flex items-center gap-4 mb-1">
                    <h4 className="font-bold text-md md:text-xl">
                      {dataDetail?.step1?.report_info?.report_title || "-"}
                    </h4>
                    <Chip
                      size="small"
                      className={`${getColorStatus(dataDetail?.status || "")} !rounded-lg px-3`}
                      label={getTextStatus(dataDetail?.status || "")}
                    />
                    {step === 1 &&
                      (dataDetail?.status === "REJECTED" ||
                        dataDetail?.status === "CANCELLED") && (
                        <Button
                          variant="outlined"
                          color="error"
                          className="!border-[#FFECEC] !rounded-[12px]"
                          startIcon={<DelIcon />}
                          size="small"
                          disabled={loading}
                          onClick={() =>
                            deleteMonthlyReport(dataDetail?.id || "")
                          }
                        >
                          ລຶບ
                        </Button>
                      )}
                  </div>
                  <p className="text-sm text-[#616161] dark:text-slate-300">
                    ອັບເດດລ່າສຸດ {formatDateTime(dataDetail?.updated_at || "")}
                  </p>
                </div>
              </div>
              {checkRole(dataUser?.role || "", "ADMIN") &&
              dataDetail?.status === "PENDING" ? (
                <div className="flex items-center justify-end gap-4">
                  <Button
                    variant="outlined"
                    color="error"
                    className="!border-[#FFECEC] !rounded-[12px]"
                    startIcon={<HighlightOffRounded />}
                    disabled={loading}
                    onClick={() => setOpenRejectDialog(true)}
                  >
                    ປະຕິເສດ
                  </Button>

                  <Button
                    variant="contained"
                    className="!rounded-[12px] !bg-[#00C853] !text-[#fff]"
                    startIcon={<CheckCircleOutline />}
                    disableElevation
                    disabled={loading}
                    onClick={approvalMonthlyReport}
                  >
                    ອະນຸມັດ
                  </Button>
                </div>
              ) : (
                <div className="text-end">
                  {dataDetail?.status === "PENDING" && (
                    <Button
                      variant="outlined"
                      color="error"
                      className="!border-[#FFECEC] !rounded-[12px]"
                      startIcon={<HighlightOffRounded />}
                      disabled={loading}
                      onClick={cancelMonthlyReport}
                    >
                      ຍົກເລີກ
                    </Button>
                  )}
                  {/*  ດາວໂຫຼດລາຍງານ */}
                  {step === 1 &&
                    dataDetail?.status !== "REJECTED" &&
                    dataDetail?.status !== "CANCELLED" && (
                      <div className="flex flex-col gap-2">
                        <p className="font-medium">
                          <span className="text-[#616161] dark:text-slate-300">ເລກທີເອກະສານ:</span>{" "}
                          {dataDetail?.document_number || "-"}
                        </p>
                        <div className="flex justify-end items-center gap-2">
                          <Button
                            variant="contained"
                            className="!rounded-[12px] !bg-[#00C853]"
                            startIcon={<ArrowDownwardRounded />}
                            size="small"
                            disableElevation
                            disabled={loading}
                            onClick={() =>
                              downloadDocument(dataDetail?.pdf_path || "")
                            }
                          >
                            ດາວໂຫຼດເອກະສານ
                          </Button>
                          <Button
                            variant="contained"
                            color="primary"
                            className="!rounded-[12px]"
                            startIcon={<EyeIcon />}
                            size="small"
                            disableElevation
                            disabled={loading}
                            onClick={() =>
                              window.open(dataDetail?.pdf_path || "")
                            }
                          >
                            ເບິ່ງເອກະສານ
                          </Button>
                        </div>
                      </div>
                    )}
                </div>
              )}
            </div>
          </div>
        </div>
        {/* step */}
        <div className="container max-w-screen-xl mx-auto px-2 my-4">
          {/* reject message */}
          {dataDetail?.status === "REJECTED" && (
            <div className="bg-white dark:bg-slate-800 rounded-[12px] p-4 md:p-6 shadow-register mb-4 border border-red-500">
              <p>
                <span className="text-red-500 font-medium">
                  ເຫດຜົນໃນການປະຕິເສດ:{" "}
                </span>
                {""} {dataDetail?.reject_reason || "-"}
              </p>
            </div>
          )}
          {/*  */}
          <div className="bg-white dark:bg-slate-800 rounded-[12px] p-4 md:p-6 shadow-register">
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
                  borderColor: "#FF9800",
                  borderTopWidth: 3,
                  borderRadius: 1,
                },
                "& .Mui-active .MuiStepConnector-line": {
                  borderColor:
                    dataDetail?.status === "REJECTED" ||
                    dataDetail?.status === "CANCELLED"
                      ? "error.main"
                      : "primary.main",
                  borderTopWidth: 3,
                  borderRadius: 1,
                },
              }}
              className="!flex"
            >
              <Step>
                <StepLabel
                  StepIconComponent={(props) =>
                    CustomStepIcon({ ...props, status: dataDetail?.status })
                  }
                >
                  <div className="flex flex-col justify-center items-center gap-1">
                    <Avatar
                      alt="Remy Sharp"
                      src={
                        getImage(
                          dataDetail?.workflow_steps[0]?.profile_img || "",
                        ) || ""
                      }
                      sx={{ width: 24, height: 24 }}
                    />
                    <p className="text-sm">
                      {dataDetail?.workflow_steps[0]?.actor_name || "-"}
                    </p>
                    <Chip
                      size="small"
                      className="!rounded-[12px] !bg-[#F7FFFA] !text-[#00C853]"
                      label={dataDetail?.workflow_steps[0]?.action_label || "-"}
                    />
                    <p className="step-number text-[#616161] dark:text-slate-300 text-xs">
                      {formatDateTime(dataDetail?.created_at || "") || "-"}
                    </p>
                  </div>
                </StepLabel>
              </Step>
              <Step>
                <StepLabel
                  StepIconComponent={(props) =>
                    CustomStepIcon({ ...props, status: dataDetail?.status })
                  }
                >
                  <div className="flex flex-col justify-center items-center gap-2">
                    <Avatar
                      alt="Remy Sharp"
                      src={
                        getImage(
                          dataDetail?.workflow_steps[1]?.profile_img || "",
                        ) || ""
                      }
                      sx={{ width: 24, height: 24 }}
                    />
                    <p className="text-sm">
                      {dataDetail?.workflow_steps[1]?.actor_name || "-"}
                    </p>
                    <Chip
                      size="small"
                      className={`${getColorStatus(dataDetail?.status || "")} !rounded-[12px]`}
                      label={getTextStatus(dataDetail?.status || "")}
                    />
                    <p className="step-number text-[#616161] dark:text-slate-300 text-xs">
                      {formatDateTime(dataDetail?.updated_at || "") || "-"}
                    </p>
                  </div>
                </StepLabel>
              </Step>
            </Stepper>
          </div>
        </div>
        {/*  */}
        <div className="container max-w-screen-xl mx-auto px-2 space-y-4">
          <div className="bg-white dark:bg-slate-800 rounded-[12px] p-4 md:p-6 space-y-4 shadow-register">
            <ReportInfo dataDetail={dataDetail} />
            <ConcessionProjectInfo dataDetail={dataDetail} />
            <BudgetProject dataDetail={dataDetail} />
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-[12px] p-4 md:p-6 space-y-4 shadow-register">
            <h4 className="text-[#202020] dark:text-slate-100 text-lg md:text-xl !font-bold mb-3">
              ຂໍ້ມູນການຂຸດຄົ້ນ ແລະ ການຜະລິດ
            </h4>
            <h6 className="text-[#202020] dark:text-slate-100 text-lg !font-bold mb-3">
              1. ການຂຸດຄົ້ນແຮ່ທາດ
            </h6>
            <div className="border border-[#DEDDFF] dark:border-slate-700 rounded-[12px] p-4 space-y-4">
              <ExplorationDetail dataDetail={dataDetail} />
              <MiningArea dataDetail={dataDetail} />
              <MiningInfo dataDetail={dataDetail} />
            </div>
            <MiningProduct dataDetail={dataDetail} />
          </div>
          {/*  */}
          <div className="bg-white dark:bg-slate-800 rounded-[12px] p-4 md:p-6 shadow-register">
            <h4 className="text-[#202020] dark:text-slate-100 text-lg md:text-xl !font-bold mb-3">
              ຂໍ້ມູນການຈຳໜ່າຍ
            </h4>
            <div className="space-y-4">
              <DomesticSales dataDetail={dataDetail} />
              <SaleExport dataDetail={dataDetail} />
            </div>
          </div>
          {/* ຂໍ້ມູນການປະຕິບັດພັນທະຕ່າງໆ */}
          <div className="bg-white dark:bg-slate-800 rounded-[12px] p-4 md:p-6 shadow-register">
            <Obligations dataDetail={dataDetail} />
          </div>
          {/* labor_plans */}
          <div className="bg-white dark:bg-slate-800 rounded-[12px] p-4 md:p-6 shadow-register">
            <LaborPlans dataDetail={dataDetail} />
          </div>
          {/* EVM_Social */}
          <div className="bg-white dark:bg-slate-800 rounded-[12px] p-4 md:p-6 shadow-register">
            <h4 className="text-[#202020] dark:text-slate-100 text-lg md:text-xl !font-bold mb-3">
              ສະພາບສິ່ງແວດລ້ອມ ແລະ ສັງຄົມ
            </h4>
            <div className="space-y-4">
              <EnvironmentalIncidents dataDetail={dataDetail} />
              <AccidentIncidents dataDetail={dataDetail} />
            </div>
          </div>
          {/* suggestions */}
          <div className="bg-white dark:bg-slate-800 rounded-[12px] p-4 md:p-6 shadow-register">
            <Suggestions dataDetail={dataDetail} />
          </div>
        </div>
      </div>

      {/* Reject Reason Dialog */}
      <Dialog
        open={openRejectDialog}
        onClose={() => setOpenRejectDialog(false)}
        maxWidth="sm"
        fullWidth
        sx={{
          zIndex: 999,
        }}
      >
        <DialogTitle className="!flex !justify-between !items-center">
          <span className="font-bold">ເຫດຜົນໃນການປະຕິເສດ</span>
          <IconButton
            size="small"
            onClick={() => setOpenRejectDialog(false)}
            disabled={loading}
          >
            <Close />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label="ເຫດຜົນ"
            placeholder="ກະລຸນາປ້ອນເຫດຜົນໃນການປະຕິເສດ"
            fullWidth
            multiline
            rows={4}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            disabled={loading}
            size="small"
            sx={{
              padding: "4px",
              "& .MuiInputBase-input": {
                padding: "4px",
              },
            }}
          />
        </DialogContent>
        <DialogActions className="!px-6 !pb-4">
          <Button
            variant="outlined"
            onClick={() => setOpenRejectDialog(false)}
            disabled={loading}
            className="!rounded-[12px]"
          >
            ຍົກເລີກ
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={rejectMonthlyReport}
            disabled={loading || !rejectReason.trim()}
            className="!rounded-[12px]"
            disableElevation
          >
            ປະຕິເສດລາຍງານ
          </Button>
        </DialogActions>
      </Dialog>
    </section>
  );
}
function CustomStepIcon(props: Readonly<StepIconProps> & { status?: string }) {
  const { active, completed, status, icon } = props;

  if (
    (status === "REJECTED" || status === "CANCELLED") &&
    String(icon) === "2"
  ) {
    return (
      <div className="w-8 h-8 rounded-full bg-[#FFECEC] flex items-center justify-center">
        <HighlightOffRounded className="text-red-500 text-md" />
      </div>
    );
  }

  if (completed) {
    return (
      <div className="w-8 h-8 rounded-full bg-[#DDF6E8] flex items-center justify-center">
        <CheckCircle className="text-success text-sm" />
      </div>
    );
  }

  if (active) {
    return (
      <div className="w-8 h-8 rounded-full bg-[#DDF6E8] flex items-center justify-center">
        <CheckCircle className="text-success text-md" />
      </div>
    );
  }

  return (
    <div className="w-8 h-8 rounded-full bg-[#FFF5E6] flex items-center justify-center">
      <AccessTimeFilled className="text-[#FF9900] text-md" />
    </div>
  );
}
