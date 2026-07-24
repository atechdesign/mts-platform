import { useReportCustomForm } from "./reportCustomForm";
import { generateId } from "@/shared/utils/generateId";
import { useState, useCallback } from "react";
import { MineralData, MineralFormData } from "../types/mineralTypes";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import {
  reportStep2Schema,
  reportStep2DefaultValues,
  ReportStep2FormData,
} from "../schemas/reportStep2Schema";
import { notification } from "@/shared/hooks/global";
import { useAppDispatch, useAppSelector } from "@/shared/store";
import {
  setMineralList as setMineralListStore,
  setMineralProductionList,
  setReportStep2Data,
} from "@/shared/store/reports/custom/index";

export const useReportStep2Form = () => {
  const { nextStep } = useReportCustomForm();
  const dispatch = useAppDispatch();
  const {
    reportStep2Data,
    mineralList: mineralListData,
    mineralProductionList,
  } = useAppSelector((state) => state.customReport);

  // React Hook Form
  const {
    control,
    handleSubmit,
    formState: { errors },
    reset,
    watch,
  } = useForm<ReportStep2FormData>({
    resolver: yupResolver(reportStep2Schema),
    defaultValues: reportStep2DefaultValues,
    mode: "onBlur",
  });

  //   ຂໍ້ມູນແຮ່ທາດທີ່ຂຸດຄົ້ນ
  const [openInsertMineral, setOpenInsertMineral] = useState(false);
  const [openEditMineral, setOpenEditMineral] = useState(false);
  const [mineralList, setMineralList] = useState<MineralData[]>([]);
  const [mineralProduction, setMineralProduction] = useState<MineralData[]>([]);
  const [selectedMineral, setSelectedMineral] = useState<MineralData | null>(
    null
  );
  const mineralLabel = [
    "ແຜນການຂຸດຄົ້ນ",
    "ຂຸດຄົ້ນໄດ້ຕົວຈິງ",
    "ປຽບທຽບແຜນການຂຸດຄົ້ນ",
  ];
  const mineralLabelProduct = [
    "ແຜນການຜະລິດ",
    "ຜະລິດໄດ້ຕົວຈິງ",
    "ປຽບທຽບແຜນການຜະລິດ",
  ];

  // Add new mineral to list
  const addMineral = useCallback((data: MineralFormData) => {
    const newMineral: MineralData = {
      ...data,
      id: generateId(),
    };
    setMineralList((prev) => [...prev, newMineral]);
    setOpenInsertMineral(false);
  }, []);

  // Delete mineral from list
  const deleteMineral = useCallback((id: string) => {
    setMineralList((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Update mineral in list
  const updateMineral = useCallback((data: MineralData) => {
    setMineralList((prev) =>
      prev.map((item) => (item.id === data.id ? data : item))
    );
    setOpenEditMineral(false);
    setSelectedMineral(null);
  }, []);

  const addMineralProduction = useCallback((data: MineralFormData) => {
    const newMineral: MineralData = {
      ...data,
      id: generateId(),
    };
    setMineralProduction((prev) => [...prev, newMineral]);
    setOpenInsertMineral(false);
  }, []);

  const deleteMineralProduction = useCallback((id: string) => {
    setMineralProduction((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Update mineral production in list
  const updateMineralProduction = useCallback((data: MineralData) => {
    setMineralProduction((prev) =>
      prev.map((item) => (item.id === data.id ? data : item))
    );
    setOpenEditMineral(false);
    setSelectedMineral(null);
  }, []);

  const onSubmit = (data: ReportStep2FormData) => {
    if (!mineralList?.length) {
      return notification("warning", "ກະລຸນາເພີ່ມຂໍ້ມູນແຮ່ທາດທີ່ຂຸດຄົ້ນ", null);
    }
    if (!mineralProduction?.length) {
      return notification("warning", "ກະລຸນາເພີ່ມຂໍ້ມູນການຜະລິດແຮ່ທາດ", null);
    }
    if (data) {
      dispatch(setMineralListStore(mineralList));
      dispatch(setMineralProductionList(mineralProduction));
      dispatch(setReportStep2Data(data));
      notification("success", "ບັນທຶກຂໍ້ມູນສຳເລັດ", null);
      nextStep(2);
    }
  };
  const onSaveDraft = () => {
    dispatch(setMineralListStore(mineralList));
    dispatch(setMineralProductionList(mineralProduction));
    dispatch(setReportStep2Data(watch()));
    notification("success", "ບັນທຶກສຳເລັດ", null);
  };
  const getReportStep2Data = () => {
    if (reportStep2Data) {
      reset(reportStep2Data);
    }
    if (mineralListData?.length) {
      setMineralList(mineralListData);
    }
    if (mineralProductionList?.length) {
      setMineralProduction(mineralProductionList);
    }
  };

  return {
    nextStep,
    control,
    handleSubmit,
    errors,
    onSubmit,
    openInsertMineral,
    setOpenInsertMineral,
    openEditMineral,
    setOpenEditMineral,
    mineralList,
    addMineral,
    deleteMineral,
    updateMineral,
    mineralProduction,
    addMineralProduction,
    deleteMineralProduction,
    updateMineralProduction,
    selectedMineral,
    setSelectedMineral,
    getReportStep2Data,
    mineralLabel,
    mineralLabelProduct,
    onSaveDraft,
  };
};
