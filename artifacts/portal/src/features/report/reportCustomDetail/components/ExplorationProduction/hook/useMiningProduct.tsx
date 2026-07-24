import { MinedMineral } from "@/shared/types/report/custom/reportCustom";
import { generateId } from "@/shared/utils/generateId";
import {
  MineralData,
  MineralFormData,
} from "@/features/report/reportCustom/types/mineralTypes";
import { useState } from "react";
import { monthlyDetailService } from "../../../service/monthlyDetailService";
import { useParams } from "next/navigation";
export const useMiningProduct = () => {
  const mapProducedMineralToMineralData = (
    minerals: MinedMineral[]
  ): MineralData[] => {
    return minerals.map((item, index) => ({
      id: `mineral-${index}`,
      mineralType: item.mineral_type || "",
      unit: item.unit || "",
      // ແຜນການຂຸດຄົ້ນ (Mining Plan)
      planQuantity: item.planned?.quantity?.toString() || "0",
      planValueLAK: item.planned?.value_lak?.toString() || "0",
      planValueTHB: item.planned?.value_thb?.toString() || "0",
      planValueUSD: item.planned?.value_usd?.toString() || "0",
      // ຂຸດຄົ້ນໄດ້ຕົວຈິງ (Actual Mining)
      actualQuantity: item.actual?.quantity?.toString() || "0",
      actualValueLAK: item.actual?.value_lak?.toString() || "0",
      actualValueTHB: item.actual?.value_thb?.toString() || "0",
      actualValueUSD: item.actual?.value_usd?.toString() || "0",
      // ປຽບທຽບແຜນການຂຸດຄົ້ນ (Comparison)
      compareQuantity: item.comparison?.quantity?.toString() || "0",
      compareValueLAK: item.comparison?.value_lak?.toString() || "0",
      compareValueTHB: item.comparison?.value_thb?.toString() || "0",
      compareValueUSD: item.comparison?.value_usd?.toString() || "0",
    }));
  };
  const mineralLabelProduct = [
    "ແຜນການຜະລິດ",
    "ຜະລິດໄດ້ຕົວຈິງ",
    "ປຽບທຽບແຜນການຜະລິດ",
  ];
  const params = useParams();
  const [dataInfo, setDataInfo] = useState<MineralData[]>([]);
  const [openInsertMineral, setOpenInsertMineral] = useState(false);
  const [openEdit, setOpenEdit] = useState(false);
  const [selectedMineral, setSelectedMineral] = useState<MineralData | null>(
    null
  );

  // Handle delete mineral
  const handleDeleteMineral = (id: string) => {
    setDataInfo((prev) => prev.filter((item) => item.id !== id));
    try {
      const index = dataInfo.findIndex((item) => item.id === id);
      const body = {
        section: "produced_minerals",
        action: "remove",
        index: index,
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
    } catch (err) {
      console.log(err);
    }
  };

  // Handle edit mineral - open dialog with selected mineral
  const handleEditMineral = (mineral: MineralData) => {
    setSelectedMineral(mineral);
    setOpenEdit(true);
  };

  // Handle update mineral after edit
  const handleUpdateMineral = (updatedMineral: MineralData) => {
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
        section: "produced_minerals",
        index: index,
        data: {
          produced_minerals: {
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
          },
        },
      };
      monthlyDetailService.updateMonthlyReportInfo(params.id as string, body);
    } catch (error) {
      console.log(error);
    }
  };
  const addMineral = (mineral: MineralFormData) => {
    const newMineral: MineralData = {
      ...mineral,
      id: generateId(),
    };
    setDataInfo((prev) => [...prev, newMineral]);
    setOpenInsertMineral(false);
    try {
      const body = {
        section: "produced_minerals",
        action: "add",
        data: {
          produced_minerals: {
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
    handleDeleteMineral,
    handleEditMineral,
    handleUpdateMineral,
    addMineral,
    openInsertMineral,
    setOpenInsertMineral,
    openEdit,
    setOpenEdit,
    selectedMineral,
    setSelectedMineral,
    mineralLabelProduct,
    mapProducedMineralToMineralData,
  };
};
