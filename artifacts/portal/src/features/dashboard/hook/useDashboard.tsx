import { CardToday } from "@/shared/types/dashboard";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ApexOptions } from "apexcharts";
import { useTranslation } from "react-i18next";
import axios from "@/shared/services/axios";

type SalesBucket = {
  totalUsd: number;
  totalLak: number;
  exportUsd: number;
  exportLak: number;
  domesticUsd: number;
  domesticLak: number;
};
type SalesMonth = SalesBucket & { month: number; monthLabel: string };
interface DashboardApi {
  companyName: string;
  companyNameEn: string;
  salesByMonth: SalesMonth[];
  salesToday: SalesBucket;
}

interface DashboardCtx {
  data: DashboardApi | null;
  loading: boolean;
}
const DashboardContext = createContext<DashboardCtx>({
  data: null,
  loading: true,
});

/**
 * Fetches the company dashboard ONCE (GET /api/v1/companies/me/dashboard) and
 * shares it with the cards + charts below — which previously rendered
 * hardcoded mock numbers. Wrap the dashboard page in this provider.
 */
export function DashboardProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<DashboardApi | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    const token =
      typeof window !== "undefined" ? localStorage.getItem("auth_token") : null;
    axios
      .get("/api/v1/companies/me/dashboard", {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      })
      .then((res) => {
        if (alive) setData((res.data?.data ?? null) as DashboardApi | null);
      })
      .catch(() => {
        if (alive) setData(null);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);
  return (
    <DashboardContext.Provider value={{ data, loading }}>
      {children}
    </DashboardContext.Provider>
  );
}

export const useDaeshboard = () => {
  const { t } = useTranslation();
  const { data } = useContext(DashboardContext);

  // 12-month numeric series (USD value = Σ volume×price), indexed Jan→Dec.
  const monthSeries = useMemo(() => {
    const byMonth = new Map<number, SalesMonth>();
    (data?.salesByMonth ?? []).forEach((r) => byMonth.set(Number(r.month), r));
    const pick = (key: keyof SalesBucket) =>
      Array.from(
        { length: 12 },
        (_, i) => Number(byMonth.get(i + 1)?.[key]) || 0,
      );
    return {
      totalUsd: pick("totalUsd"),
      exportUsd: pick("exportUsd"),
      domesticUsd: pick("domesticUsd"),
    };
  }, [data]);

  const st = data?.salesToday;
  const listCardToday: CardToday[] = [
    {
      label: t("ຍອດຂາຍທັງໝົດວັນນີ້"),
      totalUsd: st?.totalUsd ?? 0,
      totalLak: st?.totalLak ?? 0,
    },
    {
      label: t("ສົ່ງອອກ"),
      totalUsd: st?.exportUsd ?? 0,
      totalLak: st?.exportLak ?? 0,
    },
    {
      label: t("ຂາຍໃນປະເທດ"),
      totalUsd: st?.domesticUsd ?? 0,
      totalLak: st?.domesticLak ?? 0,
    },
  ];

  // chat sale
  const yearToday = new Date().getFullYear().toString();
  const [saleYear, setSaleYear] = useState<string>(yearToday);
  const [exportYear, setExportYear] = useState<string>(yearToday);

  // Generate list of years (2025-2015)
  const generateYearList = () => {
    const currentYear = new Date().getFullYear();
    const years = [];
    for (let year = currentYear; year >= 2015; year--) {
      years.push(year.toString());
    }
    return years;
  };

  const [listYear, setListYear] = useState<string[]>(generateYearList());

  const getListYear = () => {
    setListYear(generateYearList());
  };

  const serieSale: { name: string; data: number[] }[] = [
    { name: "Total Sales", data: monthSeries.totalUsd },
  ];

  // chart options for chat sale
  const chartOptionSale: ApexOptions = {
    chart: {
      id: "sales-chart",
      zoom: {
        enabled: false,
      },
      toolbar: {
        show: false,
      },
      fontFamily: "NotoSansLao, Roboto, sans-serif",
      width: "100%",
      height: 320,
    },
    markers: {
      size: 4,
      colors: ["#4F46E5"],
      shape: "circle",
      strokeColors: ["#4F46E5"],
      strokeWidth: 2,
      hover: {
        size: 6,
        sizeOffset: 1,
      },
    },
    dataLabels: {
      enabled: false,
    },
    fill: {
      type: "gradient",
      colors: ["#4F46E5"],
      gradient: {
        shade: "light",
        type: "vertical",
        shadeIntensity: 0.4,
        opacityFrom: 0.6,
        opacityTo: 0.2,
        stops: [0, 100],
      },
    },
    stroke: {
      curve: "straight",
      colors: ["#4F46E5"],
      width: 2,
    },
    xaxis: {
      categories: [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ],
      labels: {
        style: {
          fontSize: "12px",
          fontFamily: "PhetsarathOT",
          fontWeight: "normal",
          colors: "#19293B",
        },
      },
    },
    yaxis: {
      labels: {
        style: {
          fontSize: "12px",
          fontFamily: "PhetsarathOT",
          fontWeight: "normal",
          colors: "#19293B",
        },
        formatter: (value) => {
          return `$${value.toLocaleString()}`;
        },
      },
    },
    tooltip: {
      y: {
        formatter: (value) => {
          return `$${value.toLocaleString()}`;
        },
      },
    },
    grid: {
      borderColor: "#E5E6EA",
      strokeDashArray: 5,
    },
  };
  // chart options for chat export
  const chartOptionsExport: ApexOptions = {
    chart: {
      id: "export-chart",
      stacked: false,
      toolbar: { show: false },
      zoom: { enabled: false },
      fontFamily: "NotoSansLao, Roboto, sans-serif",
      width: "100%",
    },
    plotOptions: {
      bar: { columnWidth: "55%" },
    },
    dataLabels: { enabled: false },
    stroke: { show: true, width: 2, colors: ["transparent"] },
    xaxis: {
      categories: [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
      ],
    },
    yaxis: {
      labels: {
        formatter: (val) => `$${Number(val).toLocaleString()}`,
      },
    },
    colors: ["#4F46E5", "#007AFF"],
    grid: { borderColor: "#E5E6EA" },
  };
  const seriesExport: { name: string; data: number[] }[] = [
    { name: t("ສົ່ງອອກ"), data: monthSeries.exportUsd },
    { name: t("ຍອກຂາຍພາຍໃນ"), data: monthSeries.domesticUsd },
  ];
  return {
    listCardToday,
    // chat sale
    saleYear,
    setSaleYear,
    listYear,
    getListYear,
    serieSale,
    chartOptionSale,
    // chat export
    exportYear,
    setExportYear,
    seriesExport,
    chartOptionsExport,
  };
};
