import { useReportCustomForm } from "./reportCustomForm";
import { generateId } from "@/shared/utils/generateId";
import { useState, useCallback } from "react";
import { MineralData, MineralFormData } from "../types/mineralTypes";
import { SaleExportData, SaleExportFormData } from "../types/saleExportTypes";
import { notification } from "@/shared/hooks/global";
import { useAppDispatch, useAppSelector } from "@/shared/store/index";
import {
  setSaleLocalList,
  setSaleExportList,
} from "@/shared/store/reports/custom";

export const useReportStep3Form = () => {
  const { nextStep } = useReportCustomForm();
  const dispatch = useAppDispatch();
  const { saleLocalList, saleExportList } = useAppSelector(
    (state) => state.customReport
  );

  // ການຈຳໜ່າຍພາຍໃນ (Domestic Sales)
  const [openInsertDomesticSales, setOpenInsertDomesticSales] = useState(false);
  const [openInsertExport, setOpenInsertExport] = useState(false);
  const [openEditDomesticSales, setOpenEditDomesticSales] = useState(false);
  const [openEditExport, setOpenEditExport] = useState(false);
  const [domesticSalesList, setDomesticSalesList] = useState<MineralData[]>([]);
  const [exportList, setExportList] = useState<SaleExportData[]>([]);
  const [selectedMineral, setSelectedMineral] = useState<MineralData | null>(
    null
  );
  const [selectedExport, setSelectedExport] = useState<SaleExportData | null>(
    null
  );
  const localLabel = [
    "ແຜນການຈຳໜ່າຍພາຍໃນ",
    "ຈຳນວນຈຳໜ່າຍໄດ້ຕົວຈິງ",
    "ປຽບທຽບແຜນການຈຳໜ່າຍພາຍໃນ",
  ];
  const exportLabel = [
    "ແຜນການສົ່ງອອກ",
    "ຈຳນວນສົ່ງອອກຕົວຈິງ",
    "ປຽບທຽບແຜນການສົ່ງອອກ",
  ];

  // Add new mineral to domestic sales list
  const addDomesticSales = useCallback((data: MineralFormData) => {
    const newMineral: MineralData = {
      ...data,
      id: generateId(),
    };
    setDomesticSalesList((prev) => [...prev, newMineral]);
    setOpenInsertDomesticSales(false);
  }, []);

  // Delete mineral from domestic sales list
  const deleteDomesticSales = useCallback((id: string) => {
    setDomesticSalesList((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Update mineral in domestic sales list
  const updateDomesticSales = useCallback((data: MineralData) => {
    setDomesticSalesList((prev) =>
      prev.map((item) => (item.id === data.id ? data : item))
    );
    setOpenEditDomesticSales(false);
    setSelectedMineral(null);
  }, []);

  // Add new mineral to export list
  const addExport = useCallback((data: SaleExportFormData) => {
    const newMineral: SaleExportData = {
      ...data,
      id: generateId(),
    };
    setExportList((prev) => [...prev, newMineral]);
    setOpenInsertExport(false);
  }, []);

  // Delete mineral from export list
  const deleteExport = useCallback((id: string) => {
    setExportList((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Update mineral in export list
  const updateExport = useCallback((data: SaleExportData) => {
    setExportList((prev) =>
      prev.map((item) => (item.id === data.id ? data : item))
    );
    setOpenEditExport(false);
    setSelectedExport(null);
  }, []);

  const onSubmit = () => {
    if (!domesticSalesList?.length) {
      return notification("warning", "ກະລຸນາເພີ່ມຂໍ້ມູນການຈຳໜ່າຍພາຍໃນ", null);
    }
    if (!exportList?.length) {
      return notification(
        "warning",
        "ກະລຸນາເພີ່ມຂໍ້ມູນການສົ່ງອອກໄປຕ່າງປະເທດ",
        null
      );
    }
    dispatch(setSaleLocalList(domesticSalesList));
    dispatch(setSaleExportList(exportList));
    notification("success", "ບັນທຶກຂໍ້ມູນສຳເລັດ", null);
    nextStep(3);
  };
  const onSaveDraft = () => {
    dispatch(setSaleLocalList(domesticSalesList));
    dispatch(setSaleExportList(exportList));
    notification("success", "ບັນທຶກສຳເລັດ", null);
  };
  const getDataReport3 = () => {
    if (saleLocalList?.length) {
      setDomesticSalesList(saleLocalList);
    }
    if (saleExportList?.length) {
      setExportList(saleExportList);
    }
  };
  return {
    nextStep,
    onSubmit,
    openInsertDomesticSales,
    setOpenInsertDomesticSales,
    openInsertExport,
    setOpenInsertExport,
    openEditDomesticSales,
    setOpenEditDomesticSales,
    openEditExport,
    setOpenEditExport,
    domesticSalesList,
    addDomesticSales,
    deleteDomesticSales,
    updateDomesticSales,
    exportList,
    addExport,
    deleteExport,
    updateExport,
    selectedMineral,
    setSelectedMineral,
    localLabel,
    exportLabel,
    selectedExport,
    setSelectedExport,
    getDataReport3,
    onSaveDraft,
  };
};
