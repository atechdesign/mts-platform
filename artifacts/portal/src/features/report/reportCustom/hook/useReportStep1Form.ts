import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  reportStep1Schema,
  reportStep1DefaultValues,
  ReportStep1FormData,
} from "../schemas/reportStep1Schema";
import { notification } from "@/shared/hooks/global";
import { useReportCustomForm } from "../hook/reportCustomForm";
import { useDispatch, useSelector } from "react-redux";
import { setReportStep1Data } from "@/shared/store/reports/custom";
import { RootState } from "@/shared/store";

export const useReportStep1Form = () => {
  const { nextStep } = useReportCustomForm();
  const dispatch = useDispatch();
  const reportStep1Data = useSelector(
    (state: RootState) => state.customReport.reportStep1Data
  );
  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
  } = useForm<ReportStep1FormData>({
    resolver: yupResolver(reportStep1Schema),
    defaultValues: reportStep1DefaultValues,
    mode: "onBlur",
  });

  const onSubmit = (data: ReportStep1FormData) => {
    if (data) {
      notification("success", "ບັນທຶກຂໍ້ມູນສຳເລັດ", null); // Mock success
      nextStep(1);
      dispatch(setReportStep1Data(data));
    }
  };
  const onSaveDraft = () => {
    dispatch(setReportStep1Data(watch()));
    notification("success", "ບັນທຶກສຳເລັດ", null);
  };
  const getDataStep1 = () => {
    if (reportStep1Data) {
      reset(reportStep1Data);
    }
  };

  return {
    control,
    handleSubmit,
    errors,
    onSubmit,
    reset,
    watch,
    getDataStep1,
    onSaveDraft,
  };
};
