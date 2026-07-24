import { ExportSale } from "@/shared/types/report/custom/reportCustom";
import { generateId } from "@/shared/utils/generateId";
import {
  SaleExportData,
  SaleExportFormData,
} from "@/features/report/reportCustom/types/saleExportTypes";
import { useState } from "react";
import { monthlyDetailService } from "../../../service/monthlyDetailService";
import { useParams } from "next/navigation";
export const useSaleExport = () => {
  const mapSaleExportToMineralData = (
    minerals: ExportSale[]
  ): SaleExportData[] => {
    return minerals.map((item, index) => ({
      id: `mineral-${index}`,
      mineralType: item?.mineral_type || "",
      unit: item.unit || "",
      // ແຜນການສົ່ງອອກ
      planQuantity: item.planned?.quantity?.toString() || "0",
      planValueLAK: item.planned?.value_lak?.toString() || "0",
      planValueTHB: item.planned?.value_thb?.toString() || "0",
      planValueUSD: item.planned?.value_usd?.toString() || "0",
      // ຈຳນວນສົ່ງອອກຕົວຈິງ
      actualQuantity: item.actual?.quantity?.toString() || "0",
      actualValueLAK: item.actual?.value_lak?.toString() || "0",
      actualValueTHB: item.actual?.value_thb?.toString() || "0",
      actualValueUSD: item.actual?.value_usd?.toString() || "0",
      // ປຽບທຽບແຜນການສົ່ງອອກ
      compareQuantity: item.comparison?.quantity?.toString() || "0",
      compareValueLAK: item.comparison?.value_lak?.toString() || "0",
      compareValueTHB: item.comparison?.value_thb?.toString() || "0",
      compareValueUSD: item.comparison?.value_usd?.toString() || "0",
      continent: item.continent || "",
      country: item.country || "",
      mineralStock: item.warehouse_stock || "",
    }));
  };
  const labelSaleExport = [
    "ແຜນການສົ່ງອອກ",
    "ຈຳນວນສົ່ງອອກຕົວຈິງ",
    "ປຽບທຽບແຜນການສົ່ງອອກ",
  ];
  const [dataInfo, setDataInfo] = useState<SaleExportData[]>([]);
  const [openInsertMineral, setOpenInsertMineral] = useState(false);
  const [openEdit, setOpenEdit] = useState(false);
  const [selectedMineral, setSelectedMineral] = useState<SaleExportData | null>(
    null
  );
  const params = useParams();

  // Handle delete mineral
  const handleDeleteMineral = (id: string) => {
    setDataInfo((prev) => prev.filter((item) => item.id !== id));
    try {
      const index = dataInfo.findIndex((item) => item.id === id);
      const body = {
        section: "export_sales",
        action: "remove",
        index: index,
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
    } catch (err) {
      console.log(err);
    }
  };

  // Handle edit mineral - open dialog with selected mineral
  const handleEditMineral = (mineral: SaleExportData) => {
    setSelectedMineral(mineral);
    setOpenEdit(true);
  };

  // Handle update mineral after edit
  const handleUpdateMineral = (updatedMineral: SaleExportData) => {
    setDataInfo((prev) =>
      prev.map((item) =>
        item.id === updatedMineral.id ? updatedMineral : item
      )
    );
    setOpenEdit(false);
    setSelectedMineral(null);
    try {
      const index = dataInfo.findIndex((item) => item.id === updatedMineral.id);
      const body = {
        section: "export_sales",
        index: index,
        data: {
          export_sales: {
            mineral_type: updatedMineral?.mineralType,
            unit: updatedMineral?.unit,
            planned: {
              quantity: Number.parseInt(updatedMineral?.planQuantity),
              value_lak: Number.parseInt(updatedMineral?.planValueLAK),
              value_thb: Number.parseInt(updatedMineral?.planValueTHB),
              value_usd: Number.parseInt(updatedMineral?.planValueUSD),
            },
            actual: {
              quantity: Number.parseInt(updatedMineral?.actualQuantity),
              value_lak: Number.parseInt(updatedMineral?.actualValueLAK),
              value_thb: Number.parseInt(updatedMineral?.actualValueTHB),
              value_usd: Number.parseInt(updatedMineral?.actualValueUSD),
            },
            comparison: {
              quantity: Number.parseInt(updatedMineral?.compareQuantity),
              value_lak: Number.parseInt(updatedMineral?.compareValueLAK),
              value_thb: Number.parseInt(updatedMineral?.compareValueTHB),
              value_usd: Number.parseInt(updatedMineral?.compareValueUSD),
            },
            continent: updatedMineral?.continent,
            country: updatedMineral?.country,
            warehouse_stock: updatedMineral?.mineralStock,
          },
        },
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
    } catch (err) {
      console.log(err);
    }
  };
  const addMineral = (mineral: SaleExportFormData) => {
    const newMineral: SaleExportData = {
      ...mineral,
      id: generateId(),
    };
    setDataInfo((prev) => [...prev, newMineral]);
    setOpenInsertMineral(false);
    try {
      const index = dataInfo.findIndex((item) => item.id === newMineral.id);
      const body = {
        section: "export_sales",
        action: "add",
        index: index,
        data: {
          export_sales: {
            mineral_type: newMineral?.mineralType,
            unit: newMineral?.unit,
            planned: {
              quantity: Number.parseInt(newMineral?.planQuantity),
              value_lak: Number.parseInt(newMineral?.planValueLAK),
              value_thb: Number.parseInt(newMineral?.planValueTHB),
              value_usd: Number.parseInt(newMineral?.planValueUSD),
            },
            actual: {
              quantity: Number.parseInt(newMineral?.actualQuantity),
              value_lak: Number.parseInt(newMineral?.actualValueLAK),
              value_thb: Number.parseInt(newMineral?.actualValueTHB),
              value_usd: Number.parseInt(newMineral?.actualValueUSD),
            },
            comparison: {
              quantity: Number.parseInt(newMineral?.compareQuantity),
              value_lak: Number.parseInt(newMineral?.compareValueLAK),
              value_thb: Number.parseInt(newMineral?.compareValueTHB),
              value_usd: Number.parseInt(newMineral?.compareValueUSD),
            },
            continent: newMineral?.continent,
            country: newMineral?.country,
            warehouse_stock: newMineral?.mineralStock,
          },
        },
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
    } catch (err) {
      console.log(err);
    }
  };

  return {
    dataInfo,
    setDataInfo,
    openInsertMineral,
    setOpenInsertMineral,
    openEdit,
    setOpenEdit,
    selectedMineral,
    setSelectedMineral,
    handleDeleteMineral,
    handleEditMineral,
    handleUpdateMineral,
    addMineral,
    labelSaleExport,
    mapSaleExportToMineralData,
  };
};
