import { CardReportCustom } from "@/shared/types/report/custom/reportCustom";
import {
  AccessTimeRounded,
  ApartmentRounded,
  CheckCircleOutlineRounded,
  HighlightOffRounded,
} from "@mui/icons-material";
import { createElement, useState } from "react";
import { monthlyReportService } from "../service/monthlyReport";
import { MonthlyReport } from "../types/monthlyReport";
import { useReportCustomDetail } from "../../reportCustomDetail/hook/useReportCustomDetail";

export default function useReportCustom() {
  const [dataCard, setDataCard] = useState<CardReportCustom[]>([
    {
      title: "ລາຍງານທັງໝົດ",
      count: 0,
      icon: createElement(ApartmentRounded, {
        className: "!text-lg !md:text-4xl",
      }),
      className: "!bg-[#DEDDFF] !text-primary",
    },
    {
      title: "ລໍຖ້າອະນຸມັດ",
      count: 0,
      icon: createElement(AccessTimeRounded, {
        className: "!text-lg !md:text-4xl",
      }),
      className: "!bg-[#FFFAF1] !text-[#FF9900]",
    },
    {
      title: "ປະຕິເສດ",
      count: 0,
      icon: createElement(HighlightOffRounded, {
        className: "!text-lg !md:text-4xl",
      }),
      className: "!bg-[#FFF4F4] !text-[#FC4242]",
    },
    {
      title: "ຍົກເລີກ",
      count: 0,
      icon: createElement(HighlightOffRounded, {
        className: "!text-lg !md:text-4xl",
      }),
      className: "!bg-[#FFF4F4] !text-[#FC4242]",
    },
    {
      title: "ອະນຸມັດແລ້ວ",
      count: 0,
      icon: createElement(CheckCircleOutlineRounded, {
        className: "!text-lg !md:text-4xl",
      }),
      className: "!bg-[#EEFFF5] !text-[#00C853]",
    },
  ]);
  const [page, setPage] = useState<number>(1);
  const [limit, setLimit] = useState<number>(10);
  const [totalItem, setTotalItem] = useState<number>(0);
  const [search, setSearch] = useState<string | null>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [dataMonthlyReport, setDataMonthlyReport] = useState<MonthlyReport[]>(
    [],
  );

  const getListMonthlyReport = async () => {
    try {
      setLoading(true);
      const params = {
        report_title: search || "",
        page: page,
        limit: limit,
      };
      const { reports, status_counts, pagination } =
        await monthlyReportService.getListMonthlyReport(params);
      setDataCard([
        {
          title: "ລາຍງານທັງໝົດ",
          count: status_counts?.total || 0,
          icon: createElement(ApartmentRounded, {
            className: "!text-lg !md:text-4xl",
          }),
          className: "!bg-[#DEDDFF] !text-primary",
        },
        {
          title: "ລໍຖ້າອະນຸມັດ",
          count: status_counts?.pending || 0,
          icon: createElement(AccessTimeRounded, {
            className: "!text-lg !md:text-4xl",
          }),
          className: "!bg-[#FFFAF1] !text-[#FF9900]",
        },
        {
          title: "ປະຕິເສດ",
          count: status_counts?.rejected || 0,
          icon: createElement(HighlightOffRounded, {
            className: "!text-lg !md:text-4xl",
          }),
          className: "!bg-[#FFF4F4] !text-[#FC4242]",
        },
        {
          title: "ຍົກເລີກ",
          count: status_counts?.cancelled || 0,
          icon: createElement(HighlightOffRounded, {
            className: "!text-lg !md:text-4xl",
          }),
          className: "!bg-[#FFF4F4] !text-[#FC4242]",
        },
        {
          title: "ອະນຸມັດແລ້ວ",
          count: status_counts?.approved || 0,
          icon: createElement(CheckCircleOutlineRounded, {
            className: "!text-lg !md:text-4xl",
          }),
          className: "!bg-[#EEFFF5] !text-[#00C853]",
        },
      ]);
      setDataMonthlyReport(reports || []);
      setTotalItem(pagination?.total_items || 0);

      setLoading(false);
    } catch {
      setLoading(false);
    } finally {
      setLoading(false);
    }
  };
  const { deleteMonthlyReport } = useReportCustomDetail();

  const onDeleteItem = async (id: string) => {
    try {
      setLoading(true);
      await deleteMonthlyReport(id);
      getListMonthlyReport();
      setLoading(false);
    } catch {
      setLoading(false);
    } finally {
      setLoading(false);
    }
  };

  return {
    dataCard,
    search,
    setSearch,
    getListMonthlyReport,
    loading,
    page,
    setPage,
    limit,
    setLimit,
    totalItem,
    dataMonthlyReport,
    onDeleteItem,
  };
}
