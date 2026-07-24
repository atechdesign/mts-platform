import { MonthlyReport } from "@/shared/types/report/custom/reportCustom";
import { useState } from "react";
import { monthlyDetailService } from "../service/monthlyDetailService";
import { useParams, useRouter } from "next/navigation";
import { dialogConfirm, notification } from "@/shared/hooks/global";

export const useReportCustomDetail = () => {
  const [step, setStep] = useState(0);
  const [dataDetail, setDataDetail] = useState<MonthlyReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [openRejectDialog, setOpenRejectDialog] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const params = useParams();
  const router = useRouter();

  const fetchMonthlyReportDetail = async () => {
    setLoading(true);
    try {
      const response = await monthlyDetailService.getMonthlyReportDetail(
        params.id as string
      );
      setStep(response?.status === "PENDING" ? 0 : 1);
      setDataDetail(response);
    } catch (error) {
      setLoading(false);
      console.error("Error fetching monthly report detail:", error);
      setDataDetail(null);
    } finally {
      setLoading(false);
    }
  };

  const cancelMonthlyReport = async () => {
    const s = await dialogConfirm(
      "ຕ້ອງການຍົກເລີກ?",
      "ທ່ານຕ້ອງການຍົກເລີກລາຍງານປະຈຳເດືອນ",
      null
    );
    if (!s) return;
    setLoading(true);
    try {
      await monthlyDetailService.cancelMonthlyReport(params.id as string);
      notification("success", "ລາຍງານປະຈຳເດືອນຍົກເລີກສຳເລັດ", null);
      setDataDetail(null);
      router.push("/report/custom");
    } catch (error: any) {
      console.error("Error canceling monthly report:", error);
      const errorMessage = error?.message || "ລາຍງານປະຈຳເດືອນຍົກເລີກບໍ່ສຳເລັດ";
      notification("error", errorMessage, null);
    } finally {
      setLoading(false);
    }
  };

  // delete monthly report
  const deleteMonthlyReport = async (id: string) => {
    const s = await dialogConfirm(
      "ຕ້ອງການລຶບ?",
      "ທ່ານຕ້ອງການລຶບລາຍງານປະຈຳເດືອນ",
      null
    );
    if (!s) return;
    setLoading(true);
    try {
      await monthlyDetailService.deleteMonthlyReport(id);
      notification("success", "ລາຍງານປະຈຳເດືອນລຶບສຳເລັດ", null);
      setDataDetail(null);
      router.push("/report/custom");
    } catch (error: any) {
      console.error("Error deleting monthly report:", error);
      const errorMessage = error?.message || "ລາຍງານປະຈຳເດືອນລຶບບໍ່ສຳເລັດ";
      notification("error", errorMessage, null);
    } finally {
      setLoading(false);
    }
  };

  // approval monthly report
  const approvalMonthlyReport = async () => {
    const s = await dialogConfirm(
      "ທ່ານແນ່ໃຈບໍ?",
      "ທ່ານຕ້ອງການອະນຸມັດການລາຍງານ",
      null
    );
    if (!s) return;
    setLoading(true);
    try {
      await monthlyDetailService.approvalMonthlyReport(params.id as string);
      notification("success", "ລາຍງານປະຈຳເດືອນອະນຸມັດສຳເລັດ", null);
      setDataDetail(null);
      router.push("/report/custom");
    } catch (error: any) {
      console.error("Error approving monthly report:", error);
      const errorMessage = error?.message || "ລາຍງານປະຈຳເດືອນອະນຸມັດບໍ່ສຳເລັດ";
      notification("error", errorMessage, null);
    } finally {
      setLoading(false);
    }
  };

  // reject monthly report with reason
  const rejectMonthlyReport = async () => {
    if (!rejectReason.trim()) {
      notification("warning", "ກະລຸນາປ້ອນເຫດຜົນໃນການປະຕິເສດ", null);
      return;
    }
    const s = await dialogConfirm(
      "ທ່ານແນ່ໃຈບໍ?",
      "ທ່ານຕ້ອງການປະຕິເສດການລາຍງານ",
      null
    );
    if (!s) return;
    setLoading(true);
    try {
      await monthlyDetailService.rejectMonthlyReport(
        params.id as string,
        rejectReason
      );
      notification("success", "ປະຕິເສດລາຍງານປະຈຳເດືອນສຳເລັດ", null);
      setDataDetail(null);
      setOpenRejectDialog(false);
      setRejectReason("");
      router.push("/report/custom");
    } catch (error: any) {
      console.error("Error rejecting monthly report:", error);
      const errorMessage = error?.message || "ປະຕິເສດລາຍງານປະຈຳເດືອນບໍ່ສຳເລັດ";
      notification("error", errorMessage, null);
    } finally {
      setLoading(false);
    }
  };

  return {
    step,
    setStep,
    dataDetail,
    setDataDetail,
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
  };
};
