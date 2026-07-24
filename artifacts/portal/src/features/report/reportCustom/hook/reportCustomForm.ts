import { createElement } from "react";
import ReportStep1 from "../components/ReportStep1";
import ReportStep2 from "../components/ReportStep2";
import ReportStep3 from "../components/ReportStep3";
import ReportStep4 from "../components/ReportStep4";
import ReportStep5 from "../components/ReportStep5";
import ReportStep6 from "../components/ReportStep6";
import ReportStep7 from "../components/ReportStep7";
// store report custom
import { setReportStep } from "@/shared/store/reports/custom";
import { useAppDispatch, useAppSelector } from "@/shared/store/index";
export const useReportCustomForm = () => {
  const dispatch = useAppDispatch();
  const { reportStep } = useAppSelector((state) => state.customReport);
  const list_steps = [
    "ຂໍ້ມູນໂຄງການສຳປະທານ",
    "ຂໍ້ມູນການຂຸດຄົ້ນ ແລະ ການຜະລິດ",
    "ຂໍ້ມູນການຈຳໜ່າຍ",
    "ຂໍ້ມູນການປະຕິບັດພັນທະຕ່າງໆ",
    "ແຜນການໃຊ້ງານແຮງງານ",
    "ສະພາບສິ່ງແວດລ້ອມ ແລະ ສັງຄົມ",
  ];
  const nextStep = (step: number) => {
    dispatch(setReportStep(step));
  };
  const getStepTextClass = (idx: number) => {
    if (reportStep > idx) return "text-success";
    if (reportStep === idx) return "text-primary";
    return "text-warning";
  };
  const getChipClass = (idx: number) => {
    if (reportStep > idx) return "!bg-[#F7FFFA] !text-[#00C853]";
    if (reportStep === idx) return "!bg-[#F1F0FFFC] !text-primary";
    return "!bg-[#FFF5E6] !text-[#FF9900]";
  };
  const getStepLabel = (idx: number) => {
    if (reportStep > idx) return "ປ້ອນຂໍ້ມູນແລ້ວ";
    if (reportStep === idx) return "ກຳລັງປ້ອນຂໍ້ມູນ";
    return "ລໍຖ້າ";
  };
  const list_content = [
    { content: createElement(ReportStep1) },
    { content: createElement(ReportStep2) },
    { content: createElement(ReportStep3) },
    { content: createElement(ReportStep4) },
    { content: createElement(ReportStep5) },
    { content: createElement(ReportStep6) },
    { content: createElement(ReportStep7) },
  ];
  return {
    reportStep,
    list_steps,
    getStepTextClass,
    getChipClass,
    getStepLabel,
    list_content,
    nextStep,
  };
};
