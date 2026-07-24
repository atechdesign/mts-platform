import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import {
  BuildingIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CheckCircleIcon,
  PauseCircleIcon,
  XCircleIcon,
  MapPinIcon,
  LayersIcon,
  RulerIcon,
  GemIcon,
  TrendingUpIcon,
  ActivityIcon,
  CalendarIcon,
  FileTextIcon,
  AlertTriangleIcon,
  ClockIcon,
  ZapIcon,
  SlidersHorizontalIcon,
  MapIcon,
  ListIcon,
  ChevronUpIcon,
  ArrowRightIcon,
  RefreshCwIcon,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/lib/useLanguage";
import { useProjectStages } from "@/hooks/useMasterDataCategory";
import translations, { t } from "@/lib/translations";
import { useQuery } from "@tanstack/react-query";
import { type CompanyData } from "@/lib/companyData";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

const ITEMS_PER_PAGE = 10;

const PIE_COLORS = [
  "#4f46e5",
  "#06b6d4",
  "#f59e0b",
  "#ef4444",
  "#10b981",
  "#8b5cf6",
  "#ec4899",
  "#f97316",
  "#14b8a6",
  "#6366f1",
  "#84cc16",
  "#0ea5e9",
];

const MINERAL_COLORS: Record<string, string> = {
  ຄຳ: "#f59e0b",
  ທອງແດງ: "#ea580c",
  ເຫຼັກ: "#64748b",
  ຖ່ານຫີນ: "#1e293b",
  ດີບຸກ: "#8b5cf6",
  ກົ່ວ: "#7c3aed",
  ສັງກະສີ: "#06b6d4",
  ບາຣິດ: "#0ea5e9",
  ຫີນກ່ຽວ: "#6b7280",
  ຫີນປູນ: "#a8a29e",
  ດິນຊາຍ: "#d97706",
  ໂປແຕສ: "#16a34a",
  ຍິບຊໍ່: "#e879f9",
  ເກືອ: "#fb923c",
};

function getMineralColor(mineral: string): string {
  for (const [key, color] of Object.entries(MINERAL_COLORS)) {
    if (mineral.includes(key)) return color;
  }
  return PIE_COLORS[Math.abs(mineral.charCodeAt(0)) % PIE_COLORS.length];
}

const STAGE_COLORS: Record<string, string> = {
  ສຳຫຼວດ: "#10b981",
  ຊອກຄົ້ນ: "#f59e0b",
  ຂຸດຄົ້ນ: "#4f46e5",
  ປຸງແຕ່ງ: "#06b6d4",
};

function getStageColor(stage: string): string {
  return (
    STAGE_COLORS[stage] ||
    PIE_COLORS[Math.abs(stage.charCodeAt(0)) % PIE_COLORS.length]
  );
}

export const ConcessionOverviewPage = (): JSX.Element => {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { label: stageLabel } = useProjectStages();
  const c = translations.concession;
  const [, navigate] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const [stageFilter, setStageFilter] = useState<string>("all");
  const [provinceFilter, setProvinceFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [companyFilter, setCompanyFilter] = useState<string>("all");
  const [mineralFilter, setMineralFilter] = useState<string>("all");
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"dashboard" | "map">("dashboard");
  const [showFilters, setShowFilters] = useState(false);
  const [pg1, setPg1] = useState(1);
  const [pg2, setPg2] = useState(1);
  const [pg3, setPg3] = useState(1);
  const [pg4, setPg4] = useState(1);
  const [pg5, setPg5] = useState(1);
  const [pg6, setPg6] = useState(1);
  const [pg7, setPg7] = useState(1);
  const [pg8, setPg8] = useState(1);
  const [pg9, setPg9] = useState(1);

  const { data: allData = [] } = useQuery<CompanyData[]>({
    queryKey: ["/api/companies"],
  });

  const provinces = useMemo(() => {
    const set = new Set<string>();
    allData.forEach((c) => {
      if (c.province) set.add(c.province);
    });
    return Array.from(set).sort();
  }, [allData]);

  const stages = useMemo(() => {
    const set = new Set<string>();
    allData.forEach((c) => {
      if (c.stage) set.add(c.stage);
    });
    return Array.from(set).sort();
  }, [allData]);

  const filteredData = useMemo(() => {
    let data = allData;
    if (stageFilter !== "all")
      data = data.filter((c) => c.stage === stageFilter);
    if (provinceFilter !== "all")
      data = data.filter((c) => c.province === provinceFilter);
    if (statusFilter !== "all")
      data = data.filter((c) => c.statusType === statusFilter);
    if (companyFilter !== "all")
      data = data.filter((c) => c.concessionName === companyFilter);
    if (mineralFilter !== "all")
      data = data.filter((c) =>
        c.minerals.some((m) => m.includes(mineralFilter)),
      );
    if (yearFilter !== "all")
      data = data.filter((c) => {
        const dateStr = c.licenseDate || c.contractDate || "";
        return dateStr.includes(yearFilter);
      });
    if (searchQuery.trim()) {
      const q = normalizeSearchText(searchQuery);
      data = data.filter(
        (c) =>
          normalizeSearchText(c.nameLao).includes(q) ||
          normalizeSearchText(c.concessionName).includes(q) ||
          normalizeSearchText(c.director).includes(q) ||
          normalizeSearchText(c.province).includes(q) ||
          (c.tin && normalizeSearchText(c.tin).includes(q)) ||
          c.minerals.some((m) => normalizeSearchText(m).includes(q)),
      );
    }
    return data;
  }, [
    searchQuery,
    stageFilter,
    provinceFilter,
    statusFilter,
    companyFilter,
    mineralFilter,
    yearFilter,
    allData,
  ]);

  const stats = useMemo(() => {
    const total = allData.length;
    const activeCount = allData.filter((c) => c.statusType === "active").length;
    const pausedCount = allData.filter((c) => c.statusType === "paused").length;
    const cancelledCount = allData.filter(
      (c) => c.statusType === "cancelled",
    ).length;
    const totalArea = allData.reduce(
      (sum, c) =>
        sum +
        (typeof c.area === "number" ? c.area : parseFloat(String(c.area)) || 0),
      0,
    );
    const allMinerals = new Set<string>();
    allData.forEach((c) => c.minerals.forEach((m) => allMinerals.add(m)));
    const uniqueProvinces = new Set(
      allData.map((c) => c.province).filter(Boolean),
    );
    const grantedNotMining = allData.filter(
      (c) =>
        c.statusType === "active" &&
        c.stage !== "ຂຸດຄົ້ນ" &&
        c.stage !== "ປຸງແຕ່ງ",
    ).length;
    return {
      total,
      activeCount,
      pausedCount,
      cancelledCount,
      totalArea,
      totalMinerals: allMinerals.size,
      totalProvinces: uniqueProvinces.size,
      grantedNotMining,
    };
  }, [allData]);

  const stageDistribution = useMemo(() => {
    const map = new Map<string, number>();
    allData.forEach((c) => {
      if (c.stage) map.set(c.stage, (map.get(c.stage) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value, color: getStageColor(name) }))
      .sort((a, b) => b.value - a.value);
  }, [allData]);

  const mineralDistribution = useMemo(() => {
    const map = new Map<string, number>();
    allData.forEach((c) =>
      c.minerals.forEach((m) => {
        map.set(m, (map.get(m) || 0) + 1);
      }),
    );
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value, color: getMineralColor(name) }))
      .sort((a, b) => b.value - a.value);
  }, [allData]);

  const provinceDistribution = useMemo(() => {
    const map = new Map<
      string,
      {
        count: number;
        area: number;
        active: number;
        paused: number;
        cancelled: number;
      }
    >();
    allData.forEach((c) => {
      const p = c.province || "ບໍ່ລະບຸ";
      const cur = map.get(p) || {
        count: 0,
        area: 0,
        active: 0,
        paused: 0,
        cancelled: 0,
      };
      cur.count++;
      cur.area +=
        typeof c.area === "number" ? c.area : parseFloat(String(c.area)) || 0;
      if (c.statusType === "active") cur.active++;
      else if (c.statusType === "paused") cur.paused++;
      else cur.cancelled++;
      map.set(p, cur);
    });
    return Array.from(map.entries())
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.count - a.count);
  }, [allData]);

  const statusDistribution = useMemo(
    () => [
      {
        name: t(c.activeCol, language),
        value: stats.activeCount,
        color: "#10b981",
      },
      {
        name: t(c.pausedCol, language),
        value: stats.pausedCount,
        color: "#f59e0b",
      },
      {
        name: t(c.cancelledCol, language),
        value: stats.cancelledCount,
        color: "#ef4444",
      },
    ],
    [stats, language],
  );

  const evaluationDistribution = useMemo(() => {
    const map = new Map<string, number>();
    allData.forEach((c) => {
      const ev = c.evaluation?.trim() || "ບໍ່ມີ";
      map.set(ev, (map.get(ev) || 0) + 1);
    });
    return Array.from(map.entries())
      .map(([name, value], i) => ({
        name,
        value,
        color: PIE_COLORS[i % PIE_COLORS.length],
      }))
      .sort((a, b) => b.value - a.value);
  }, [allData]);

  const mineralAreaDistribution = useMemo(() => {
    const map = new Map<string, number>();
    allData.forEach((c) => {
      const area =
        typeof c.area === "number" ? c.area : parseFloat(String(c.area)) || 0;
      c.minerals.forEach((m) => {
        map.set(m, (map.get(m) || 0) + area);
      });
    });
    return Array.from(map.entries())
      .map(([name, area]) => ({ name, area: Math.round(area) }))
      .sort((a, b) => b.area - a.area)
      .slice(0, 12);
  }, [allData]);

  const provinceBarData = useMemo(() => {
    const activeKey = t(c.activeCol, language);
    const pausedKey = t(c.pausedCol, language);
    const cancelledKey = t(c.cancelledCol, language);
    return provinceDistribution.slice(0, 10).map((p) => ({
      name: p.name,
      fullName: p.name,
      [activeKey]: p.active,
      [pausedKey]: p.paused,
      [cancelledKey]: p.cancelled,
      total: p.count,
    }));
  }, [provinceDistribution, language]);

  const stageAreaData = useMemo(() => {
    const map = new Map<string, number>();
    allData.forEach((c) => {
      if (c.stage) {
        const area =
          typeof c.area === "number" ? c.area : parseFloat(String(c.area)) || 0;
        map.set(c.stage, (map.get(c.stage) || 0) + area);
      }
    });
    return Array.from(map.entries())
      .map(([name, area]) => ({ name, area: Math.round(area) }))
      .sort((a, b) => b.area - a.area);
  }, [allData]);

  const topConcessions = useMemo(() => {
    return [...allData]
      .sort((a, b) => {
        const aArea =
          typeof a.area === "number" ? a.area : parseFloat(String(a.area)) || 0;
        const bArea =
          typeof b.area === "number" ? b.area : parseFloat(String(b.area)) || 0;
        return bArea - aArea;
      })
      .slice(0, 5);
  }, [allData]);

  const licenseData = useMemo(() => {
    const total = allData.length;
    const active = allData.filter((c) => c.statusType === "active").length;
    const expired =
      allData.filter((c) => c.statusType === "cancelled").length +
      allData.filter((c) => c.statusType === "paused").length;

    const foreign = allData.filter(
      (c) => c.investCompany === "ລົງທຶນຕ່າງປະເທດ",
    );
    const domestic = allData.filter((c) => c.investCompany === "ລົງທຶນພາຍໃນ");
    const joint = allData.filter((c) => c.investCompany === "ຮ່ວມທຶນ");

    const contractTypes = [
      {
        name: "Foreign Investment",
        value: foreign.length,
        pct: total > 0 ? Math.round((foreign.length / total) * 100) : 0,
        color: "#6366f1",
      },
      {
        name: "Domestic Investment",
        value: domestic.length,
        pct: total > 0 ? Math.round((domestic.length / total) * 100) : 0,
        color: "#818cf8",
      },
      {
        name: "Joint Venture",
        value: joint.length,
        pct: total > 0 ? Math.round((joint.length / total) * 100) : 0,
        color: "#f97316",
      },
    ];

    const countryMap = new Map<string, number>();
    allData.forEach((c) => {
      const country = c.investCountry?.trim();
      if (country) countryMap.set(country, (countryMap.get(country) || 0) + 1);
    });
    const investingCountries = Array.from(countryMap.entries())
      .map(([country, licenses]) => ({ country, licenses }))
      .sort((a, b) => b.licenses - a.licenses)
      .slice(0, 8);

    const jointCountryMap = new Map<string, number>();
    joint.forEach((c) => {
      const country = c.investCountry?.trim();
      if (country)
        jointCountryMap.set(country, (jointCountryMap.get(country) || 0) + 1);
    });
    const allJointCountries = Array.from(jointCountryMap.entries())
      .map(([country, licenses]) => ({
        country: `Laos - ${country}`,
        licenses,
      }))
      .sort((a, b) => b.licenses - a.licenses)
      .slice(0, 9);

    const yearMap = new Map<string, number>();
    allData.forEach((c) => {
      const dateStr = c.licenseDate || c.contractDate || "";
      const match = dateStr.match(/(\d{4})/);
      if (match) {
        const year = parseInt(match[1]);
        if (year >= 1993 && year <= 2015) {
          yearMap.set("1993 - 2015", (yearMap.get("1993 - 2015") || 0) + 1);
        } else if (year >= 2016) {
          const key = String(year);
          yearMap.set(key, (yearMap.get(key) || 0) + 1);
        }
      }
    });
    const yearTrend = [
      { year: "1993 - 2015", count: yearMap.get("1993 - 2015") || 0 },
      ...Array.from({ length: 10 }, (_, i) => {
        const y = String(2016 + i);
        return { year: y, count: yearMap.get(y) || 0 };
      }),
    ];

    const mineralTypeMap = new Map<string, number>();
    allData.forEach((c) =>
      c.minerals.forEach((m) => {
        mineralTypeMap.set(m, (mineralTypeMap.get(m) || 0) + 1);
      }),
    );
    const mineralTypes = Array.from(mineralTypeMap.entries())
      .map(([mineral, licenses]) => ({ mineral, licenses }))
      .sort((a, b) => b.licenses - a.licenses)
      .slice(0, 10);

    const provinceCountMap = new Map<string, number>();
    allData.forEach((c) => {
      const p = c.province?.trim();
      if (p) provinceCountMap.set(p, (provinceCountMap.get(p) || 0) + 1);
    });
    const provincesByLicense = Array.from(provinceCountMap.entries())
      .map(([province, licenses]) => ({ province, licenses }))
      .sort((a, b) => b.licenses - a.licenses);
    const topProvinces = provincesByLicense.slice(0, 10);
    const othersCount = provincesByLicense
      .slice(10)
      .reduce((s, p) => s + p.licenses, 0);

    const mineralAreaMap = new Map<string, number>();
    allData.forEach((c) => {
      const area =
        typeof c.area === "number" ? c.area : parseFloat(String(c.area)) || 0;
      c.minerals.forEach((m) =>
        mineralAreaMap.set(m, (mineralAreaMap.get(m) || 0) + area),
      );
    });
    const mineralsByArea = Array.from(mineralAreaMap.entries())
      .map(([mineral, area]) => ({ mineral, area: Math.round(area) }))
      .sort((a, b) => b.area - a.area)
      .slice(0, 10);

    const provinceAreaMap = new Map<string, number>();
    allData.forEach((c) => {
      const p = c.province?.trim();
      const area =
        typeof c.area === "number" ? c.area : parseFloat(String(c.area)) || 0;
      if (p) provinceAreaMap.set(p, (provinceAreaMap.get(p) || 0) + area);
    });
    const provincesByArea = Array.from(provinceAreaMap.entries())
      .map(([province, area]) => ({ province, area: Math.round(area) }))
      .sort((a, b) => b.area - a.area)
      .slice(0, 10);

    const totalAreaAll = allData.reduce(
      (s, c) =>
        s +
        (typeof c.area === "number" ? c.area : parseFloat(String(c.area)) || 0),
      0,
    );
    const activeArea = allData
      .filter((c) => c.statusType === "active")
      .reduce(
        (s, c) =>
          s +
          (typeof c.area === "number"
            ? c.area
            : parseFloat(String(c.area)) || 0),
        0,
      );
    const expiredArea = totalAreaAll - activeArea;

    const topCompaniesByArea = [...allData]
      .map((c) => ({
        name: c.nameLao || "-",
        mineral: c.minerals[0] || "-",
        mineralEn: c.minerals[0] || "-",
        area:
          typeof c.area === "number" ? c.area : parseFloat(String(c.area)) || 0,
        province: c.province || "-",
        status: c.statusType,
      }))
      .sort((a, b) => b.area - a.area)
      .slice(0, 10);

    return {
      total,
      active,
      expired,
      contractTypes,
      investingCountries,
      jointVentures: allJointCountries,
      yearTrend,
      mineralTypes,
      topProvinces,
      othersCount,
      mineralsByArea,
      provincesByArea,
      totalArea: totalAreaAll,
      activeArea,
      expiredArea,
      topCompaniesByArea,
    };
  }, [allData]);

  // ── Smart Alert computed data ──
  const smartAlerts = useMemo(() => {
    const now = new Date();
    const in12Months = new Date(now);
    in12Months.setMonth(in12Months.getMonth() + 12);

    const parseDate = (dateStr: string): Date | null => {
      if (!dateStr) return null;
      // DD/MM/YYYY
      const m1 = dateStr.match(/^(d{1,2})[/-](d{1,2})[/-](d{4})$/);
      if (m1)
        return new Date(parseInt(m1[3]), parseInt(m1[2]) - 1, parseInt(m1[1]));
      // YYYY/MM/DD or YYYY-MM-DD
      const m2 = dateStr.match(/^(d{4})[/-](d{1,2})[/-](d{1,2})$/);
      if (m2)
        return new Date(parseInt(m2[1]), parseInt(m2[2]) - 1, parseInt(m2[3]));
      return null;
    };

    const expiringList = allData.filter((c) => {
      const d = parseDate(c.licenseDate || c.contractDate || "");
      return d !== null && d >= now && d <= in12Months;
    });

    const suspendedList = allData.filter((c) => c.statusType === "paused");
    const recentMiningList = allData
      .filter((c) => c.stage === "ຂຸດຄົ້ນ" && c.statusType === "active")
      .slice(0, 8);

    return {
      expiringCount: expiringList.length,
      expiringList: expiringList.slice(0, 5),
      suspendedCount: suspendedList.length,
      suspendedList: suspendedList.slice(0, 5),
      recentMiningCount: recentMiningList.length,
      recentMiningList,
    };
  }, [allData]);

  // ── Stage Funnel (progression pipeline) ──
  const stageFunnelData = useMemo(() => {
    const stageOrder = ["ຊອກຄົ້ນ", "ສຳຫຼວດ", "ຂຸດຄົ້ນ", "ປຸງແຕ່ງ"];
    const base = allData.length || 1;
    return stageOrder
      .map((stage) => {
        const count = allData.filter((c) => c.stage === stage).length;
        return {
          name: stage,
          value: count,
          pct: base > 0 ? Math.round((count / base) * 100) : 0,
          color: getStageColor(stage),
        };
      })
      .filter((s) => s.value > 0);
  }, [allData]);

  // ── Recently updated (active + mining/processing stage, sorted by most area) ──
  const recentlyUpdated = useMemo(() => {
    return [...allData]
      .filter((c) => c.statusType === "active")
      .sort((a, b) => {
        const aArea =
          typeof a.area === "number" ? a.area : parseFloat(String(a.area)) || 0;
        const bArea =
          typeof b.area === "number" ? b.area : parseFloat(String(b.area)) || 0;
        return bArea - aArea;
      })
      .slice(0, 8);
  }, [allData]);

  // ── Unique years from license/contract dates ──
  const uniqueYears = useMemo(() => {
    const set = new Set<string>();
    allData.forEach((c) => {
      const dateStr = c.licenseDate || c.contractDate || "";
      const m = dateStr.match(/(d{4})/);
      if (m && parseInt(m[1]) >= 2000 && parseInt(m[1]) <= 2030) set.add(m[1]);
    });
    return Array.from(set).sort().reverse();
  }, [allData]);

  // ── Unique minerals for filter ──
  const uniqueMinerals = useMemo(() => {
    const set = new Set<string>();
    allData.forEach((c) => c.minerals.forEach((m) => set.add(m)));
    return Array.from(set).sort();
  }, [allData]);

  const COUNTRY_FLAGS: Record<string, string> = {
    "ສປ ຈີນ": "\u{1F1E8}\u{1F1F3}",
    ຈີນ: "\u{1F1E8}\u{1F1F3}",
    ຫວຽດນາມ: "\u{1F1FB}\u{1F1F3}",
    ໄທ: "\u{1F1F9}\u{1F1ED}",
    ອົດສະຕຣາລີ: "\u{1F1E6}\u{1F1FA}",
    ເກົາຫຼີ: "\u{1F1F0}\u{1F1F7}",
    ສິງກະໂປ: "\u{1F1F8}\u{1F1EC}",
    ມາເລເຊຍ: "\u{1F1F2}\u{1F1FE}",
    ຣັດເຊຍ: "\u{1F1F7}\u{1F1FA}",
    ອັງກິດ: "\u{1F1EC}\u{1F1E7}",
    ໄຕ້ຫວັນ: "\u{1F1F9}\u{1F1FC}",
    ຍີ່ປຸ່ນ: "\u{1F1EF}\u{1F1F5}",
    ລາວ: "\u{1F1F1}\u{1F1E6}",
    ອິນເດຍ: "\u{1F1EE}\u{1F1F3}",
    ຝຣັ່ງ: "\u{1F1EB}\u{1F1F7}",
  };

  const getFlag = useCallback((countryName: string) => {
    for (const [key, flag] of Object.entries(COUNTRY_FLAGS)) {
      if (countryName.includes(key)) return flag;
    }
    return "\u{1F3F3}\u{FE0F}";
  }, []);

  const summaryCards = [
    {
      label: t(c.totalProjects, language),
      value: formatNumber(stats.total),
      valueColor: "text-[#4f46e5]",
      valueBg: "bg-[rgba(241,240,255,0.99)]",
      iconBg: "bg-[rgba(241,240,255,0.99)]",
      icon: LayersIcon,
    },
    {
      label: t(c.active, language),
      value: formatNumber(stats.activeCount),
      valueColor: "text-[#10b981]",
      valueBg: "bg-[#eefff5]",
      iconBg: "bg-[#eefff5]",
      icon: CheckCircleIcon,
    },
    {
      label: t(c.paused, language),
      value: formatNumber(stats.pausedCount),
      valueColor: "text-[#f59e0b]",
      valueBg: "bg-[#fffaf1]",
      iconBg: "bg-[#fffaf1]",
      icon: PauseCircleIcon,
    },
    {
      label: t(c.cancelled, language),
      value: formatNumber(stats.cancelledCount),
      valueColor: "text-[#ef4444]",
      valueBg: "bg-[#fef2f2]",
      iconBg: "bg-[#fef2f2]",
      icon: XCircleIcon,
    },
    {
      label: t(c.mineralTypes, language),
      value: formatNumber(stats.totalMinerals),
      valueColor: "text-[#7c3aed]",
      valueBg: "bg-[#f3e8ff]",
      iconBg: "bg-[#f3e8ff]",
      icon: GemIcon,
    },
    {
      label: t(c.provinces, language),
      value: formatNumber(stats.totalProvinces),
      valueColor: "text-[#0891b2]",
      valueBg: "bg-[#ecfeff]",
      iconBg: "bg-[#ecfeff]",
      icon: MapPinIcon,
    },
    {
      label:
        language === "lo"
          ? "ສຳປະທານແລ້ວ ແຕ່ບໍ່ຂຸດຄົ້ນ"
          : "Granted but Not Mining",
      value: formatNumber(stats.grantedNotMining),
      valueColor: "text-[#ea580c]",
      valueBg: "bg-[#fff7ed]",
      iconBg: "bg-[#fff7ed]",
      icon: AlertTriangleIcon,
    },
  ];

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload || !payload.length) return null;
    return (
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-lg p-3">
        <p className="text-xs font-medium text-[#202020] dark:text-[#e2e8f0] mb-1">
          {payload[0]?.payload?.fullName || label}
        </p>
        {payload.map((p: any, i: number) => (
          <p key={i} className="text-xs text-[#64748b]">
            <span
              className="inline-block size-2 rounded-full mr-1.5"
              style={{ backgroundColor: p.color || p.fill }}
            />
            {p.name}:{" "}
            <span className="font-medium text-[#202020] dark:text-[#e2e8f0]">
              {typeof p.value === "number"
                ? p.value.toLocaleString("en-US")
                : p.value}
            </span>
          </p>
        ))}
      </div>
    );
  };

  const PieTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    return (
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-lg p-3">
        <p className="text-xs font-medium text-[#202020] dark:text-[#e2e8f0]">
          {payload[0].name}
        </p>
        <p
          className="text-sm font-bold"
          style={{ color: payload[0].payload.color }}
        >
          {payload[0].value} {t(c.projectsTooltip, language)}
        </p>
      </div>
    );
  };

  const renderLicenseDashboard = () => {
    const maxInvesting = licenseData.investingCountries[0]?.licenses || 1;
    const maxJoint = licenseData.jointVentures[0]?.licenses || 1;
    return (
      <div className="space-y-5" data-testid="dashboard-license">
        <div>
          <h2 className="font-bold text-[#202020] text-xl mb-1">
            {t(c.concessionLicenseTitle, language)}
          </h2>
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-[#202020] text-[15px]">
              {t(c.totalConcessionLicense, language)}
            </h3>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[13px] text-[#475569] ">
              <CalendarIcon className="size-3.5" />
              {t(c.yearToDateBtn, language)}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              className="bg-gradient-to-br from-[#6366f1] to-[#818cf8] rounded-2xl p-5 text-white relative overflow-hidden"
              data-testid="card-license-total"
            >
              <div className="absolute right-3 top-1/2 -translate-y-1/2 opacity-10">
                <FileTextIcon className="size-16" />
              </div>
              <p className="text-sm font-medium opacity-90">
                {t(c.totalLicenseCard, language)}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[11px] opacity-70 bg-white/15 rounded px-1.5 py-0.5">
                  {t(c.latestUpdateCard, language)}
                </span>
              </div>
              <p className="font-bold text-[28px] mt-2">
                {licenseData.total} {t(c.licensesUnit, language)}
              </p>
            </div>
            <div
              className="bg-gradient-to-br from-[#818cf8] to-[#a5b4fc] rounded-2xl p-5 text-white relative overflow-hidden"
              data-testid="card-license-active"
            >
              <div className="absolute right-3 top-1/2 -translate-y-1/2 opacity-10">
                <CheckCircleIcon className="size-16" />
              </div>
              <p className="text-sm font-medium opacity-90">
                {t(c.activeLicenseCard, language)}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[11px] opacity-70 bg-white/15 rounded px-1.5 py-0.5">
                  {t(c.latestUpdateCard, language)}
                </span>
              </div>
              <p className="font-bold text-[28px] mt-2">
                {licenseData.active} {t(c.licensesUnit, language)}
              </p>
            </div>
            <div
              className="bg-gradient-to-br from-[#f97316] to-[#fb923c] rounded-2xl p-5 text-white relative overflow-hidden"
              data-testid="card-license-expired"
            >
              <div className="absolute right-3 top-1/2 -translate-y-1/2 opacity-10">
                <AlertTriangleIcon className="size-16" />
              </div>
              <p className="text-sm font-medium opacity-90">
                {t(c.expiredLicenseCard, language)}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-[11px] opacity-70 bg-white/15 rounded px-1.5 py-0.5">
                  {t(c.latestUpdateCard, language)}
                </span>
              </div>
              <p className="font-bold text-[28px] mt-2">
                {licenseData.expired} {t(c.licensesUnit, language)}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-6 ">
          <div className="flex items-center justify-between mb-5">
            <h3 className="font-bold text-[#202020] text-[15px]">
              {t(c.allContractsYear, language)}
            </h3>
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[13px] text-[#475569] ">
              <CalendarIcon className="size-3.5" />
              {t(c.yearToDateBtn, language)}
            </div>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-8">
            <div className="flex flex-col gap-4 flex-1">
              {licenseData.contractTypes.map((ct, i) => (
                <div key={i} className="flex items-center gap-3">
                  <div
                    className="size-3 rounded-sm shrink-0"
                    style={{ backgroundColor: ct.color }}
                  />
                  <span className="text-[14px] text-[#202020] font-medium min-w-[170px]">
                    {ct.name}
                  </span>
                  <span className="text-[14px] text-[#475569] font-semibold">
                    {ct.value} {t(c.licensesUnit, language)} | {ct.pct}%
                  </span>
                </div>
              ))}
            </div>
            <div className="w-[220px] h-[220px] shrink-0">
              <ResponsiveContainer width={220} height={220}>
                <PieChart>
                  <Pie
                    data={licenseData.contractTypes}
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    innerRadius={0}
                    paddingAngle={2}
                    dataKey="value"
                    label={({ pct }) => `${pct}%`}
                  >
                    {licenseData.contractTypes.map((entry, i) => (
                      <Cell key={i} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid #e2e8f0",
                      fontSize: 12,
                    }}
                    formatter={(value: number, name: string) => [
                      `${value} ${t(c.licensesUnit, language)}`,
                      name,
                    ]}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-6 ">
            <h3 className="font-bold text-[#202020] text-[15px] mb-1">
              {t(c.topInvestingCountries, language)}
            </h3>
            <p className="text-[12px] text-[#94a3b8] mb-3">
              {t(c.yearToDate, language)}
            </p>
            <div className="flex items-center gap-1.5 mb-4">
              <div className="size-2.5 rounded-sm bg-[#6366f1]" />
              <span className="text-xs text-[#6366f1] font-medium">
                {t(c.numberOfLicense, language)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="table-investing-countries">
                <thead>
                  <tr className="border-b border-[#f1f5f9]">
                    <th className="text-left py-2 px-2 text-[11px] font-semibold text-[#94a3b8] w-10">
                      {t(c.noCol, language)}
                    </th>
                    <th className="text-left py-2 px-2 text-[11px] font-semibold text-[#94a3b8]">
                      {t(c.countryCol, language)}
                    </th>
                    <th className="text-left py-2 px-2 text-[11px] font-semibold text-[#94a3b8]">
                      {t(c.licensesUnit, language)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {licenseData.investingCountries
                    .slice((pg1 - 1) * 10, pg1 * 10)
                    .map((row, i) => (
                      <tr
                        key={i}
                        className="border-b border-[#f8fafc] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                        data-testid={`row-investing-${i}`}
                      >
                        <td className="py-2.5 px-2 text-xs text-[#94a3b8]">
                          {String(i + 1).padStart(2, "0")}
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-2">
                            <span className="text-base">
                              {getFlag(row.country)}
                            </span>
                            <span className="text-[13px] text-[#202020] font-medium">
                              {row.country}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 w-[45%]">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-[#f1f5f9] rounded-full h-[18px] overflow-hidden">
                              <div
                                className="bg-[#6366f1] h-full rounded-full flex items-center justify-end pr-2 transition-all"
                                style={{
                                  width: `${Math.max((row.licenses / maxInvesting) * 100, 12)}%`,
                                }}
                              >
                                <span className="text-[10px] text-white font-bold">
                                  {row.licenses}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-6 ">
            <h3 className="font-bold text-[#202020] text-[15px] mb-1">
              {t(c.topJointVenture, language)}
            </h3>
            <p className="text-[12px] text-[#94a3b8] mb-3">
              {t(c.yearToDate, language)}
            </p>
            <div className="flex items-center gap-1.5 mb-4">
              <div className="size-2.5 rounded-sm bg-[#f97316]" />
              <span className="text-xs text-[#f97316] font-medium">
                {t(c.numberOfLicense, language)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full" data-testid="table-joint-ventures">
                <thead>
                  <tr className="border-b border-[#f1f5f9]">
                    <th className="text-left py-2 px-2 text-[11px] font-semibold text-[#94a3b8] w-10">
                      {t(c.noCol, language)}
                    </th>
                    <th className="text-left py-2 px-2 text-[11px] font-semibold text-[#94a3b8]">
                      {t(c.countryCol, language)}
                    </th>
                    <th className="text-left py-2 px-2 text-[11px] font-semibold text-[#94a3b8]">
                      {t(c.licensesUnit, language)}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {licenseData.jointVentures
                    .slice((pg2 - 1) * 10, pg2 * 10)
                    .map((row, i) => {
                      const partnerCountry = row.country.replace("Laos - ", "");
                      return (
                        <tr
                          key={i}
                          className="border-b border-[#f8fafc] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                          data-testid={`row-joint-${i}`}
                        >
                          <td className="py-2.5 px-2 text-xs text-[#94a3b8]">
                            {String(i + 1).padStart(2, "0")}
                          </td>
                          <td className="py-2.5 px-2">
                            <div className="flex items-center gap-2">
                              <span className="text-base">
                                {getFlag("ລາວ")}
                              </span>
                              <span className="text-base">
                                {getFlag(partnerCountry)}
                              </span>
                              <span className="text-[13px] text-[#202020] font-medium">
                                {row.country}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-2 w-[35%]">
                            <div className="flex items-center gap-2">
                              <div className="flex-1 bg-[#fff7ed] rounded-full h-[18px] overflow-hidden">
                                <div
                                  className="bg-[#f97316] h-full rounded-full flex items-center justify-end pr-2 transition-all"
                                  style={{
                                    width: `${Math.max((row.licenses / maxJoint) * 100, 15)}%`,
                                  }}
                                >
                                  <span className="text-[10px] text-white font-bold">
                                    {row.licenses}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  {licenseData.jointVentures.length === 0 && (
                    <tr>
                      <td
                        colSpan={3}
                        className="py-8 text-center text-[#94a3b8] text-sm"
                      >
                        {t(c.noDataShort, language)}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-6 ">
          <h3 className="font-bold text-[#202020] text-[15px] mb-1">
            {t(c.trendOfMining, language)}
          </h3>
          <div className="flex items-center gap-1.5 mb-4">
            <div className="size-2.5 rounded-sm bg-[#6366f1]" />
            <span className="text-xs text-[#6366f1] font-medium">
              {t(c.numberOfLicense, language)}
            </span>
          </div>
          <div className="h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={licenseData.yearTrend}
                margin={{ left: 0, right: 10, top: 10, bottom: 5 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f1f5f9"
                  vertical={false}
                />
                <XAxis
                  dataKey="year"
                  tick={{ fontSize: 11, fill: "#64748b" }}
                  angle={-20}
                  textAnchor="end"
                  height={50}
                />
                <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #e2e8f0",
                    fontSize: 12,
                  }}
                  formatter={(value: number) => [
                    `${value} ${t(c.licenses, language)}`,
                    t(c.numberOfLicense, language),
                  ]}
                />
                <Bar
                  dataKey="count"
                  fill="#6366f1"
                  radius={[4, 4, 0, 0]}
                  barSize={40}
                  label={{
                    position: "top",
                    fontSize: 11,
                    fill: "#6366f1",
                    fontWeight: 700,
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-6 ">
            <div className="flex items-center justify-between mb-1">
              <h3 className="font-bold text-[#202020] text-[15px]">
                {t(c.topMineralByType, language)}
              </h3>
            </div>
            <p className="text-[12px] text-[#94a3b8] mb-3">
              {t(c.yearToDate, language)}
            </p>
            <div className="flex items-center gap-1.5 mb-4">
              <div className="size-2.5 rounded-sm bg-[#6366f1]" />
              <span className="text-xs text-[#6366f1] font-medium">
                {t(c.numberOfLicense, language)}
              </span>
            </div>
            <table className="w-full" data-testid="table-mineral-types">
              <thead>
                <tr className="border-b border-[#f1f5f9]">
                  <th className="text-left py-2 px-2 text-[11px] font-semibold text-[#94a3b8] w-10">
                    {t(c.noCol, language)}
                  </th>
                  <th className="text-left py-2 px-2 text-[11px] font-semibold text-[#94a3b8]">
                    {t(c.mineralTypesCol, language)}
                  </th>
                  <th className="text-left py-2 px-2 text-[11px] font-semibold text-[#94a3b8]">
                    {t(c.licenses, language)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {licenseData.mineralTypes
                  .slice((pg3 - 1) * 10, pg3 * 10)
                  .map((row, i) => (
                    <tr
                      key={i}
                      className="border-b border-[#f8fafc] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                      data-testid={`row-mineral-type-${i}`}
                    >
                      <td className="py-2.5 px-2 text-xs text-[#94a3b8]">
                        {String(i + 1).padStart(2, "0")}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-2">
                          <div className="size-6 rounded bg-[#f1f5f9] flex items-center justify-center">
                            <GemIcon className="size-3.5 text-[#64748b]" />
                          </div>
                          <span className="text-[13px] text-[#202020] font-medium">
                            {row.mineral}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 w-[40%]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-[#f1f5f9] rounded-full h-[18px] overflow-hidden">
                            <div
                              className="bg-[#6366f1] h-full rounded-full flex items-center justify-end pr-2 transition-all"
                              style={{
                                width: `${Math.max((row.licenses / (licenseData.mineralTypes[0]?.licenses || 1)) * 100, 12)}%`,
                              }}
                            >
                              <span className="text-[10px] text-white font-bold">
                                {row.licenses}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-6 ">
            <h3 className="font-bold text-[#202020] text-[15px] mb-1">
              {t(c.provincesWithMost, language)}
            </h3>
            <p className="text-[12px] text-[#94a3b8] mb-4">
              {t(c.yearToDate, language)}
            </p>
            <table className="w-full" data-testid="table-province-licenses">
              <thead>
                <tr className="border-b border-[#f1f5f9] bg-[#f8fafc] dark:bg-[#0f111a]">
                  <th className="text-left py-2 px-3 text-[11px] font-semibold text-[#94a3b8] w-10">
                    {t(c.noCol, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[11px] font-semibold text-[#94a3b8]">
                    {t(c.province, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[11px] font-semibold text-[#94a3b8]">
                    {t(c.licenses, language)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {licenseData.topProvinces
                  .slice((pg4 - 1) * 10, pg4 * 10)
                  .map((row, i) => (
                    <tr
                      key={i}
                      className="border-b border-[#f8fafc] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                      data-testid={`row-province-license-${i}`}
                    >
                      <td className="py-2 px-3 text-xs text-[#94a3b8]">
                        {String(i + 1).padStart(2, "0")}
                      </td>
                      <td className="py-2 px-3 text-[13px] text-[#202020] font-medium">
                        {row.province}
                      </td>
                      <td className="py-2 px-3 text-right text-[13px] text-[#202020] font-semibold">
                        {row.licenses}
                      </td>
                    </tr>
                  ))}
                {licenseData.othersCount > 0 && (
                  <tr className="border-b border-[#f8fafc] bg-[#f8fafc] dark:bg-[#0f111a]">
                    <td className="py-2 px-3 text-xs text-[#94a3b8]">
                      {licenseData.topProvinces.length + 1}
                    </td>
                    <td className="py-2 px-3 text-[13px] text-[#64748b] italic">
                      {t(c.others, language)}
                    </td>
                    <td className="py-2 px-3 text-right text-[13px] text-[#64748b] font-semibold">
                      {licenseData.othersCount}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderAreaDashboard = () => (
    <div className="space-y-5" data-testid="dashboard-area">
      <div>
        <h2 className="font-bold text-[#202020] text-xl mb-1">
          {t(c.concessionAreaTitle, language)}
        </h2>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-[#202020] text-[15px]">
            {t(c.totalConcessionArea, language)}
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div
            className="bg-gradient-to-br from-[#6366f1] to-[#818cf8] rounded-2xl p-5 text-white relative overflow-hidden"
            data-testid="card-area-total"
          >
            <div className="absolute right-3 top-1/2 -translate-y-1/2 opacity-10">
              <RulerIcon className="size-16" />
            </div>
            <p className="text-sm font-medium opacity-90">
              {t(c.totalAreaCard, language)}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[11px] opacity-70 bg-white/15 rounded px-1.5 py-0.5">
                {t(c.latestUpdateCard, language)}
              </span>
            </div>
            <p className="font-bold text-[26px] mt-2">
              {licenseData.totalArea.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              HA
            </p>
          </div>
          <div
            className="bg-gradient-to-br from-[#818cf8] to-[#a5b4fc] rounded-2xl p-5 text-white relative overflow-hidden"
            data-testid="card-area-active"
          >
            <div className="absolute right-3 top-1/2 -translate-y-1/2 opacity-10">
              <CheckCircleIcon className="size-16" />
            </div>
            <p className="text-sm font-medium opacity-90">
              {t(c.activeAreaCard, language)}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[11px] opacity-70 bg-white/15 rounded px-1.5 py-0.5">
                {t(c.latestUpdateCard, language)}
              </span>
            </div>
            <p className="font-bold text-[26px] mt-2">
              {licenseData.activeArea.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              HA
            </p>
          </div>
          <div
            className="bg-gradient-to-br from-[#f97316] to-[#fb923c] rounded-2xl p-5 text-white relative overflow-hidden"
            data-testid="card-area-expired"
          >
            <div className="absolute right-3 top-1/2 -translate-y-1/2 opacity-10">
              <AlertTriangleIcon className="size-16" />
            </div>
            <p className="text-sm font-medium opacity-90">
              {t(c.expiredAreaCard, language)}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-[11px] opacity-70 bg-white/15 rounded px-1.5 py-0.5">
                {t(c.latestUpdateCard, language)}
              </span>
            </div>
            <p className="font-bold text-[26px] mt-2">
              {licenseData.expiredArea.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}{" "}
              HA
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-6 ">
          <h3 className="font-bold text-[#202020] text-[15px] mb-1">
            {t(c.mineralsLargestArea, language)}
          </h3>
          <p className="text-[12px] text-[#94a3b8] mb-4">
            {t(c.yearToDate, language)}
          </p>
          <table className="w-full" data-testid="table-mineral-area">
            <thead>
              <tr className="border-b border-[#f1f5f9]">
                <th className="text-left py-2 px-2 text-[11px] font-semibold text-[#94a3b8] w-10">
                  {t(c.noCol, language)}
                </th>
                <th className="text-left py-2 px-2 text-[11px] font-semibold text-[#94a3b8]">
                  {t(c.mineralTypesCol, language)}
                </th>
                <th className="text-right py-2 px-2 text-[11px] font-semibold text-[#94a3b8]">
                  (HA)
                </th>
              </tr>
            </thead>
            <tbody>
              {licenseData.mineralsByArea
                .slice((pg5 - 1) * 10, pg5 * 10)
                .map((row, i) => (
                  <tr
                    key={i}
                    className="border-b border-[#f8fafc] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                    data-testid={`row-mineral-area-${i}`}
                  >
                    <td className="py-2.5 px-2 text-xs text-[#94a3b8]">
                      {String(i + 1).padStart(2, "0")}
                    </td>
                    <td className="py-2.5 px-2">
                      <div className="flex items-center gap-2">
                        <div className="size-6 rounded bg-[#f1f5f9] flex items-center justify-center">
                          <GemIcon className="size-3.5 text-[#64748b]" />
                        </div>
                        <span className="text-[13px] text-[#202020] font-medium">
                          {row.mineral}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right text-[13px] text-[#202020] font-semibold">
                      {row.area.toLocaleString("en-US")}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-6 ">
          <h3 className="font-bold text-[#202020] text-[15px] mb-1">
            {t(c.provincesWithMost, language)}
          </h3>
          <p className="text-[12px] text-[#94a3b8] mb-4">
            {t(c.yearToDate, language)}
          </p>
          <table className="w-full" data-testid="table-province-area">
            <thead>
              <tr className="border-b border-[#f1f5f9] bg-[#f8fafc] dark:bg-[#0f111a]">
                <th className="text-left py-2 px-3 text-[11px] font-semibold text-[#94a3b8] w-10">
                  {t(c.noCol, language)}
                </th>
                <th className="text-left py-2 px-3 text-[11px] font-semibold text-[#94a3b8]">
                  {t(c.province, language)}
                </th>
                <th className="text-right py-2 px-3 text-[11px] font-semibold text-[#94a3b8]">
                  {t(c.licenses, language)}
                </th>
              </tr>
            </thead>
            <tbody>
              {licenseData.provincesByArea
                .slice((pg6 - 1) * 10, pg6 * 10)
                .map((row, i) => (
                  <tr
                    key={i}
                    className="border-b border-[#f8fafc] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                    data-testid={`row-province-area-${i}`}
                  >
                    <td className="py-2 px-3 text-xs text-[#94a3b8]">
                      {String(i + 1).padStart(2, "0")}
                    </td>
                    <td className="py-2 px-3 text-[13px] text-[#202020] font-medium">
                      {row.province}
                    </td>
                    <td className="py-2 px-3 text-right text-[13px] text-[#202020] font-semibold">
                      {row.area.toLocaleString("en-US")}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#f1f5f9]">
          <h3 className="font-bold text-[#202020] text-[15px]">
            {t(c.companyMostArea, language)}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm" data-testid="table-company-area">
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#0f111a]">
                <th className="text-left px-5 py-3 font-semibold text-[#64748b] text-xs w-12">
                  {t(c.noCol, language)}
                </th>
                <th className="text-left px-5 py-3 font-semibold text-[#64748b] text-xs">
                  {t(c.productsCol, language)}
                </th>
                <th className="text-left px-5 py-3 font-semibold text-[#64748b] text-xs">
                  {t(c.productCol, language)}
                </th>
                <th className="text-right px-5 py-3 font-semibold text-[#64748b] text-xs">
                  {t(c.areaHA, language)}
                </th>
                <th className="text-left px-5 py-3 font-semibold text-[#64748b] text-xs">
                  {t(c.province, language)}
                </th>
                <th className="text-left px-5 py-3 font-semibold text-[#64748b] text-xs">
                  {t(c.statusCol, language)}
                </th>
              </tr>
            </thead>
            <tbody>
              {licenseData.topCompaniesByArea
                .slice((pg7 - 1) * 10, pg7 * 10)
                .map((row, i) => (
                  <tr
                    key={i}
                    className="border-t border-[#f1f5f9] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                    data-testid={`row-company-area-${i}`}
                  >
                    <td className="px-5 py-3.5 text-[#94a3b8] text-xs">
                      {String(i + 1).padStart(2, "0")}
                    </td>
                    <td className="px-5 py-3.5 text-[#202020] text-xs font-medium max-w-[200px] truncate">
                      {row.name}
                    </td>
                    <td className="px-5 py-3.5 text-[#475569] text-xs">
                      {row.mineral}
                    </td>
                    <td className="px-5 py-3.5 text-right text-[#202020] text-xs font-semibold">
                      {row.area.toLocaleString("en-US")}
                    </td>
                    <td className="px-5 py-3.5 text-[#475569] text-xs">
                      {row.province}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        className={`text-[11px] ${row.status === "active" ? "bg-emerald-50 text-emerald-700" : row.status === "paused" ? "bg-amber-50 text-amber-700" : "bg-red-50 text-red-600"}`}
                      >
                        {row.status === "active"
                          ? t(c.statusActive, language)
                          : row.status === "paused"
                            ? t(c.statusPaused, language)
                            : t(c.statusCancelled, language)}
                      </Badge>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderOverviewDashboard = () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div
        className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4"
        data-testid="chart-status-distribution"
      >
        <h3 className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0] mb-3">
          {t(c.statusDistribution, language)}
        </h3>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="w-full sm:w-1/2 h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {statusDistribution.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-col gap-2 w-full sm:w-1/2">
            {statusDistribution.map((item, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#f8fafc] dark:bg-[#12141f]"
              >
                <div className="flex items-center gap-2">
                  <div
                    className="size-3 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-xs text-[#475569] dark:text-[#94a3b8]">
                    {item.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#202020] dark:text-[#e2e8f0]">
                    {formatNumber(item.value)}
                  </span>
                  <span className="text-xs text-[#94a3b8]">
                    (
                    {stats.total
                      ? ((item.value / stats.total) * 100).toFixed(1)
                      : 0}
                    %)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div
        className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4"
        data-testid="chart-stage-distribution"
      >
        <h3 className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0] mb-3">
          {t(c.stageDistribution, language)}
        </h3>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="w-full sm:w-1/2 h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stageDistribution}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {stageDistribution.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-col gap-2 w-full sm:w-1/2">
            {stageDistribution.map((item, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-2 p-2 rounded-lg bg-[#f8fafc] dark:bg-[#12141f]"
              >
                <div className="flex items-center gap-2">
                  <div
                    className="size-3 rounded-full"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-xs text-[#475569] dark:text-[#94a3b8]">
                    {item.name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-[#202020] dark:text-[#e2e8f0]">
                    {formatNumber(item.value)}
                  </span>
                  <span className="text-xs text-[#94a3b8]">
                    (
                    {stats.total
                      ? ((item.value / stats.total) * 100).toFixed(1)
                      : 0}
                    %)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div
        className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4"
        data-testid="chart-evaluation-distribution"
      >
        <h3 className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0] mb-3">
          {t(c.evaluationChart, language)}
        </h3>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="w-full sm:w-1/2 h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={evaluationDistribution}
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {evaluationDistribution.map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-col gap-1.5 w-full sm:w-1/2 max-h-[200px] overflow-y-auto">
            {evaluationDistribution.map((item, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-[#f8fafc] dark:bg-[#12141f]"
              >
                <div className="flex items-center gap-2">
                  <div
                    className="size-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-[11px] text-[#475569] dark:text-[#94a3b8]">
                    {item.name}
                  </span>
                </div>
                <span className="text-xs font-bold text-[#202020] dark:text-[#e2e8f0]">
                  {formatNumber(item.value)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div
        className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4"
        data-testid="chart-top-concessions"
      >
        <h3 className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0] mb-3">
          {t(c.topByArea, language)}
        </h3>
        <div className="flex flex-col gap-2">
          {topConcessions.length === 0 && (
            <p className="text-sm text-[#94a3b8] text-center py-6">
              {t(c.noDataShort, language)}
            </p>
          )}
          {topConcessions.map((tc, i) => {
            const area =
              typeof tc.area === "number"
                ? tc.area
                : parseFloat(String(tc.area)) || 0;
            const firstArea = topConcessions[0]
              ? typeof topConcessions[0].area === "number"
                ? topConcessions[0].area
                : parseFloat(String(topConcessions[0].area)) || 1
              : 1;
            const maxArea = firstArea || 1;
            const pct = maxArea > 0 ? (area / maxArea) * 100 : 0;
            return (
              <div
                key={tc.id}
                className="flex items-center gap-3 p-2 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] cursor-pointer hover:bg-[#eeedff] dark:hover:bg-[#1e2030] transition-colors"
                onClick={() => navigate(`/company-management/${tc.id}`)}
                data-testid={`top-concession-${tc.id}`}
              >
                <span className="text-xs text-[#94a3b8] w-5 text-center shrink-0">
                  {i + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs text-[#202020] dark:text-[#e2e8f0] font-medium truncate">
                      {tc.nameLao}
                    </span>
                    <span className="text-xs text-[#4f46e5] font-bold shrink-0 ml-2">
                      {area.toLocaleString("en-US")} ha
                    </span>
                  </div>
                  <div className="w-full bg-[#e2e8f0] dark:bg-[#2a2d3e] rounded-full h-1.5">
                    <div
                      className="bg-[#4f46e5] h-1.5 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderMineralDashboard = () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div
        className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4"
        data-testid="chart-mineral-count"
      >
        <h3 className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0] mb-3">
          {t(c.mineralCountByType, language)}
        </h3>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <div className="w-full sm:w-1/2 h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={mineralDistribution.slice(0, 10)}
                  cx="50%"
                  cy="50%"
                  innerRadius={45}
                  outerRadius={85}
                  paddingAngle={2}
                  dataKey="value"
                >
                  {mineralDistribution.slice(0, 10).map((entry, i) => (
                    <Cell key={i} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip content={<PieTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-col gap-1.5 w-full sm:w-1/2 max-h-[250px] overflow-y-auto">
            {mineralDistribution.map((item, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-2 p-1.5 rounded-lg bg-[#f8fafc] dark:bg-[#12141f]"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className="size-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-[11px] text-[#475569] dark:text-[#94a3b8] truncate">
                    {item.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-xs font-bold text-[#202020] dark:text-[#e2e8f0]">
                    {formatNumber(item.value)}
                  </span>
                  <span className="text-[10px] text-[#94a3b8]">
                    (
                    {stats.total
                      ? ((item.value / stats.total) * 100).toFixed(1)
                      : 0}
                    %)
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div
        className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4"
        data-testid="chart-mineral-area"
      >
        <h3 className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0] mb-3">
          {t(c.mineralAreaByType, language)}
        </h3>
        <div className="h-[280px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={mineralAreaDistribution}
              layout="vertical"
              margin={{ left: 10, right: 20, top: 5, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                type="number"
                tick={{ fontSize: 10 }}
                tickFormatter={(v) => v.toLocaleString("en-US")}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={80}
                tick={{ fontSize: 10 }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar
                dataKey="area"
                fill="#4f46e5"
                radius={[0, 4, 4, 0]}
                barSize={16}
                name={t(c.areaHaLabel, language)}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div
        className="lg:col-span-2 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4"
        data-testid="chart-mineral-stage"
      >
        <h3 className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0] mb-3">
          {t(c.mineralByStage, language)}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
          {mineralDistribution.slice(0, 12).map((mineral, i) => {
            const mineralCompanies = allData.filter((c) =>
              c.minerals.includes(mineral.name),
            );
            const byStage = new Map<string, number>();
            mineralCompanies.forEach((c) => {
              if (c.stage)
                byStage.set(c.stage, (byStage.get(c.stage) || 0) + 1);
            });
            return (
              <div
                key={i}
                className="bg-[#f8fafc] dark:bg-[#12141f] rounded-lg p-3"
              >
                <div className="flex items-center gap-1.5 mb-2">
                  <div
                    className="size-2.5 rounded-full"
                    style={{ backgroundColor: mineral.color }}
                  />
                  <span className="text-xs font-medium text-[#202020] dark:text-[#e2e8f0] truncate">
                    {mineral.name}
                  </span>
                </div>
                <p className="text-lg font-bold text-[#4f46e5] mb-1">
                  {mineral.value}
                </p>
                <div className="flex flex-col gap-0.5">
                  {Array.from(byStage.entries()).map(([stage, count]) => (
                    <div
                      key={stage}
                      className="flex items-center justify-between"
                    >
                      <span className="text-[10px] text-[#94a3b8]">
                        {stage}
                      </span>
                      <span className="text-[10px] font-medium text-[#475569] dark:text-[#94a3b8]">
                        {formatNumber(count)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );

  const renderProvinceDashboard = () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div
        className="lg:col-span-2 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4"
        data-testid="chart-province-bar"
      >
        <h3 className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0] mb-3">
          {t(c.provinceByStatus, language)}
        </h3>
        <div className="h-[430px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={provinceBarData}
              margin={{ left: 10, right: 20, top: 5, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10 }}
                interval={0}
                angle={-35}
                textAnchor="end"
                height={150}
              />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Bar
                dataKey={t(c.activeCol, language)}
                stackId="a"
                fill="#10b981"
                radius={[0, 0, 0, 0]}
                barSize={28}
              />
              <Bar
                dataKey={t(c.pausedCol, language)}
                stackId="a"
                fill="#f59e0b"
              />
              <Bar
                dataKey={t(c.cancelledCol, language)}
                stackId="a"
                fill="#ef4444"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div
        className="lg:col-span-2 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl overflow-hidden"
        data-testid="table-province-detail"
      >
        <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
          <h3 className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0]">
            {t(c.provinceDetail, language)}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full" style={{ minWidth: "700px" }}>
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#12141f]">
                <th className="px-4 py-2.5 text-left">
                  <span className="font-normal text-xs text-[#64748b]">
                    {t(c.provinceColHead, language)}
                  </span>
                </th>
                <th className="px-4 py-2.5 text-center">
                  <span className="font-normal text-xs text-[#64748b]">
                    {t(c.totalCol, language)}
                  </span>
                </th>
                <th className="px-4 py-2.5 text-center">
                  <span className="font-normal text-xs text-[#10b981]">
                    {t(c.activeCol, language)}
                  </span>
                </th>
                <th className="px-4 py-2.5 text-center">
                  <span className="font-normal text-xs text-[#f59e0b]">
                    {t(c.pausedCol, language)}
                  </span>
                </th>
                <th className="px-4 py-2.5 text-center">
                  <span className="font-normal text-xs text-[#ef4444]">
                    {t(c.cancelledCol, language)}
                  </span>
                </th>
                <th className="px-4 py-2.5 text-right">
                  <span className="font-normal text-xs text-[#64748b]">
                    {t(c.areaColHead, language)}
                  </span>
                </th>
                <th className="px-4 py-2.5 text-right">
                  <span className="font-normal text-xs text-[#64748b]">
                    {t(c.ratioCol, language)}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {provinceDistribution
                .slice((pg8 - 1) * 10, pg8 * 10)
                .map((p, i) => (
                  <tr
                    key={i}
                    className="border-t border-[#e2e8f0] dark:border-[#2a2d3e] hover:bg-[#f8faff] dark:hover:bg-[#1e2030] transition-colors cursor-pointer"
                    onClick={() => {
                      setProvinceFilter(p.name);
                      setCurrentPage(1);
                    }}
                    data-testid={`row-province-${i}`}
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <MapPinIcon className="size-3.5 text-[#4f46e5] shrink-0" />
                        <span className="text-xs text-[#202020] dark:text-[#e2e8f0] font-medium">
                          {p.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className="text-sm font-bold text-[#4f46e5]">
                        {formatNumber(p.count)}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className="text-xs text-[#10b981] font-medium">
                        {p.active}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className="text-xs text-[#f59e0b] font-medium">
                        {p.paused}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-center">
                      <span className="text-xs text-[#ef4444] font-medium">
                        {p.cancelled}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <span className="text-xs text-[#202020] dark:text-[#e2e8f0]">
                        {p.area.toLocaleString("en-US", {
                          maximumFractionDigits: 0,
                        })}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div className="w-16 bg-[#e2e8f0] dark:bg-[#2a2d3e] rounded-full h-1.5">
                          <div
                            className="bg-[#4f46e5] h-1.5 rounded-full"
                            style={{
                              width: `${stats.total ? (p.count / stats.total) * 100 : 0}%`,
                            }}
                          />
                        </div>
                        <span className="text-[10px] text-[#94a3b8] w-10 text-right">
                          {stats.total
                            ? ((p.count / stats.total) * 100).toFixed(1)
                            : 0}
                          %
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderStageDashboard = () => (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <div
        className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4"
        data-testid="chart-stage-area"
      >
        <h3 className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0] mb-3">
          {t(c.stageAreaChart, language)}
        </h3>
        <div className="h-[250px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={stageAreaData}
              margin={{ left: 10, right: 20, top: 5, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis
                tick={{ fontSize: 10 }}
                tickFormatter={(v) => v.toLocaleString("en-US")}
              />
              <Tooltip content={<CustomTooltip />} />
              <Bar
                dataKey="area"
                name={t(c.areaHaLabel, language)}
                radius={[4, 4, 0, 0]}
                barSize={40}
              >
                {stageAreaData.map((entry, i) => (
                  <Cell key={i} fill={getStageColor(entry.name)} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div
        className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4"
        data-testid="chart-stage-detail"
      >
        <h3 className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0] mb-3">
          {t(c.stageDetailTitle, language)}
        </h3>
        <div className="flex flex-col gap-3">
          {stageDistribution.map((stage, i) => {
            const stageCompanies = allData.filter(
              (c) => c.stage === stage.name,
            );
            const stageArea = stageCompanies.reduce(
              (sum, c) =>
                sum +
                (typeof c.area === "number"
                  ? c.area
                  : parseFloat(String(c.area)) || 0),
              0,
            );
            const activePct = stageCompanies.length
              ? (stageCompanies.filter((c) => c.statusType === "active")
                  .length /
                  stageCompanies.length) *
                100
              : 0;
            const stMinerals = new Set<string>();
            stageCompanies.forEach((c) =>
              c.minerals.forEach((m) => stMinerals.add(m)),
            );
            return (
              <div
                key={i}
                className="bg-[#f8fafc] dark:bg-[#12141f] rounded-xl p-4 cursor-pointer hover:bg-[#eeedff] dark:hover:bg-[#1e2030] transition-colors"
                onClick={() => {
                  setStageFilter(stage.name);
                  setCurrentPage(1);
                }}
                data-testid={`stage-card-${i}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div
                      className="size-3 rounded-full"
                      style={{ backgroundColor: stage.color }}
                    />
                    <span className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0]">
                      {stageLabel(stage.name)}
                    </span>
                  </div>
                  <span
                    className="text-xl font-bold"
                    style={{ color: stage.color }}
                  >
                    {stage.value}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-3 mt-2">
                  <div>
                    <p className="text-[10px] text-[#94a3b8] uppercase">
                      {t(c.areaLabel, language)}
                    </p>
                    <p className="text-xs font-medium text-[#202020] dark:text-[#e2e8f0]">
                      {stageArea.toLocaleString("en-US", {
                        maximumFractionDigits: 0,
                      })}{" "}
                      ha
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#94a3b8] uppercase">
                      {t(c.activeRate, language)}
                    </p>
                    <p className="text-xs font-medium text-[#10b981]">
                      {activePct.toFixed(0)}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-[#94a3b8] uppercase">
                      {t(c.mineralsLabel, language)}
                    </p>
                    <p className="text-xs font-medium text-[#202020] dark:text-[#e2e8f0]">
                      {stMinerals.size} {t(c.typesUnit, language)}
                    </p>
                  </div>
                </div>
                <div className="w-full bg-[#e2e8f0] dark:bg-[#2a2d3e] rounded-full h-1.5 mt-3">
                  <div
                    className="h-1.5 rounded-full transition-all"
                    style={{
                      width: `${stats.total ? (stage.value / stats.total) * 100 : 0}%`,
                      backgroundColor: stage.color,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        className="lg:col-span-2 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4"
        data-testid="chart-stage-province"
      >
        <h3 className="text-sm font-semibold text-[#202020] dark:text-[#e2e8f0] mb-3">
          {t(c.stageByProvince, language)}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full" style={{ minWidth: "600px" }}>
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#12141f]">
                <th className="px-3 py-2 text-left">
                  <span className="font-normal text-xs text-[#64748b]">
                    {t(c.provinceColHead, language)}
                  </span>
                </th>
                {stageDistribution.map((s) => (
                  <th key={s.name} className="px-3 py-2 text-center">
                    <span
                      className="font-normal text-xs"
                      style={{ color: s.color }}
                    >
                      {s.name}
                    </span>
                  </th>
                ))}
                <th className="px-3 py-2 text-center">
                  <span className="font-normal text-xs text-[#64748b]">
                    {t(c.totalSum, language)}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              {provinceDistribution.slice(0, 12).map((prov, i) => {
                const provCompanies = allData.filter(
                  (c) => c.province === prov.name,
                );
                return (
                  <tr
                    key={i}
                    className="border-t border-[#e2e8f0] dark:border-[#2a2d3e] hover:bg-[#f8faff] dark:hover:bg-[#1e2030]"
                  >
                    <td className="px-3 py-2">
                      <span className="text-xs text-[#202020] dark:text-[#e2e8f0] font-medium">
                        {prov.name}
                      </span>
                    </td>
                    {stageDistribution
                      .slice((pg9 - 1) * 10, pg9 * 10)
                      .map((s) => {
                        const count = provCompanies.filter(
                          (c) => c.stage === s.name,
                        ).length;
                        return (
                          <td key={s.name} className="px-3 py-2 text-center">
                            <span
                              className={` text-xs ${count > 0 ? "font-medium text-[#202020] dark:text-[#e2e8f0]" : "text-[#d1d5db]"}`}
                            >
                              {count || "—"}
                            </span>
                          </td>
                        );
                      })}
                    <td className="px-3 py-2 text-center">
                      <span className="text-xs font-bold text-[#4f46e5]">
                        {formatNumber(prov.count)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  // ── Filter Bar ──
  const renderFilterBar = () => (
    <div
      className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4"
      data-testid="section-filter-bar"
    >
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <SlidersHorizontalIcon className="size-4 text-[#4f46e5]" />
          <span className="text-sm font-semibold text-[#0f172a] dark:text-white">
            ກັ່ນຕອງ Dashboard
          </span>
        </div>
        <div className="flex items-center gap-1.5 bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-3 py-1.5">
          <MapPinIcon className="size-3.5 text-[#64748b]" />
          <select
            value={provinceFilter}
            onChange={(e) => {
              setProvinceFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="text-xs text-[#374151] bg-transparent border-none outline-none cursor-pointer min-w-[90px]"
            data-testid="filter-province"
          >
            <option value="all">ທຸກແຂວງ</option>
            {provinces.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1.5 bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-3 py-1.5">
          <GemIcon className="size-3.5 text-[#64748b]" />
          <select
            value={mineralFilter}
            onChange={(e) => {
              setMineralFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="text-xs text-[#374151] bg-transparent border-none outline-none cursor-pointer min-w-[90px]"
            data-testid="filter-mineral"
          >
            <option value="all">ທຸກແຮ່ທາດ</option>
            {uniqueMinerals.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1.5 bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-3 py-1.5">
          <CalendarIcon className="size-3.5 text-[#64748b]" />
          <select
            value={yearFilter}
            onChange={(e) => {
              setYearFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="text-xs text-[#374151] bg-transparent border-none outline-none cursor-pointer min-w-[60px]"
            data-testid="filter-year"
          >
            <option value="all">ທຸກປີ</option>
            {uniqueYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
        {(provinceFilter !== "all" ||
          mineralFilter !== "all" ||
          yearFilter !== "all" ||
          stageFilter !== "all") && (
          <button
            onClick={() => {
              setProvinceFilter("all");
              setMineralFilter("all");
              setYearFilter("all");
              setStageFilter("all");
              setCurrentPage(1);
            }}
            className="flex items-center gap-1 text-xs text-[#ef4444] hover:text-[#dc2626] transition-colors"
            data-testid="btn-reset-filters"
          >
            <RefreshCwIcon className="size-3.5" /> ລ້າງ Filter
          </button>
        )}
        <div className="ml-auto flex items-center gap-2">
          <div className="flex items-center bg-[#f1f5f9] rounded-lg p-0.5 gap-0.5">
            <button
              onClick={() => setViewMode("dashboard")}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs transition-colors ${viewMode === "dashboard" ? "bg-white dark:bg-[#1a1d2e] shadow text-[#4f46e5] font-semibold" : "text-[#64748b] hover:text-[#4f46e5]"}`}
              data-testid="btn-view-dashboard"
            >
              <ListIcon className="size-3.5" /> Dashboard
            </button>
            <button
              onClick={() => setViewMode("map")}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs transition-colors ${viewMode === "map" ? "bg-white dark:bg-[#1a1d2e] shadow text-[#4f46e5] font-semibold" : "text-[#64748b] hover:text-[#4f46e5]"}`}
              data-testid="btn-view-map"
            >
              <MapIcon className="size-3.5" /> ແຜນທີ່
            </button>
          </div>
        </div>
      </div>
      {(mineralFilter !== "all" ||
        yearFilter !== "all" ||
        provinceFilter !== "all") && (
        <div className="flex flex-wrap items-center gap-2 mt-2.5 pt-2.5 border-t border-[#f1f5f9]">
          <span className="text-[11px] text-[#94a3b8]">ກຳລັງ Filter:</span>
          {provinceFilter !== "all" && (
            <span className="bg-[#eeedff] text-[#4f46e5] text-[11px] px-2 py-0.5 rounded-full">
              {provinceFilter}
            </span>
          )}
          {mineralFilter !== "all" && (
            <span className="bg-[#fef3c7] text-[#d97706] text-[11px] px-2 py-0.5 rounded-full">
              {mineralFilter}
            </span>
          )}
          {yearFilter !== "all" && (
            <span className="bg-[#dcfce7] text-[#16a34a] text-[11px] px-2 py-0.5 rounded-full">
              ປີ {yearFilter}
            </span>
          )}
        </div>
      )}
    </div>
  );

  // ── Smart Alert Cards ──
  const renderSmartAlerts = () => (
    <div
      className="grid grid-cols-1 sm:grid-cols-3 gap-4"
      data-testid="section-smart-alerts"
    >
      <div
        className="bg-gradient-to-br from-orange-500 to-orange-400 rounded-2xl p-5 text-white relative overflow-hidden"
        data-testid="card-expiring-contracts"
      >
        <div className="absolute -right-3 -top-3 opacity-10">
          <ClockIcon className="size-20" />
        </div>
        <div className="flex items-center justify-between mb-3">
          <div className="bg-white/20 rounded-lg p-2">
            <ClockIcon className="size-5" />
          </div>
          <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full ">
            ໃນ 12 ເດືອນ
          </span>
        </div>
        <p className="font-extrabold text-[36px] leading-none">
          {formatNumber(smartAlerts.expiringCount)}
        </p>
        <p className="text-sm mt-1 opacity-90 font-semibold">ສັນຍາໃກ້ໝົດອາຍຸ</p>
        <p className="text-[11px] opacity-75 mt-1">ຕ້ອງດຳເນີນການຕໍ່ໃບອະນຸຍາດ</p>
        {smartAlerts.expiringList.length > 0 && (
          <div className="mt-3 space-y-1">
            {smartAlerts.expiringList.slice(0, 3).map((item, i) => (
              <div
                key={i}
                className="flex items-center gap-1.5 bg-white/15 rounded px-2 py-1"
              >
                <ArrowRightIcon className="size-3 shrink-0 opacity-75" />
                <span className="text-[10px] truncate">{item.nameLao}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div
        className="bg-gradient-to-br from-red-600 to-red-500 rounded-2xl p-5 text-white relative overflow-hidden"
        data-testid="card-suspended-projects"
      >
        <div className="absolute -right-3 -top-3 opacity-10">
          <PauseCircleIcon className="size-20" />
        </div>
        <div className="flex items-center justify-between mb-3">
          <div className="bg-white/20 rounded-lg p-2">
            <PauseCircleIcon className="size-5" />
          </div>
          <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full ">
            ຢຸດຊົ່ວຄາວ
          </span>
        </div>
        <p className="font-extrabold text-[36px] leading-none">
          {formatNumber(smartAlerts.suspendedCount)}
        </p>
        <p className="text-sm mt-1 opacity-90 font-semibold">ໂຄງການຖືກຢຸດພັກ</p>
        <p className="text-[11px] opacity-75 mt-1">ຕ້ອງການການທົບທວນຄືນ</p>
        {smartAlerts.suspendedList.length > 0 && (
          <div className="mt-3 space-y-1">
            {smartAlerts.suspendedList.slice(0, 3).map((item, i) => (
              <div
                key={i}
                className="flex items-center gap-1.5 bg-white/15 rounded px-2 py-1"
              >
                <ArrowRightIcon className="size-3 shrink-0 opacity-75" />
                <span className="text-[10px] truncate">{item.nameLao}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <div
        className="bg-gradient-to-br from-emerald-600 to-emerald-500 rounded-2xl p-5 text-white relative overflow-hidden"
        data-testid="card-recent-approvals"
      >
        <div className="absolute -right-3 -top-3 opacity-10">
          <ZapIcon className="size-20" />
        </div>
        <div className="flex items-center justify-between mb-3">
          <div className="bg-white/20 rounded-lg p-2">
            <ZapIcon className="size-5" />
          </div>
          <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-full ">
            ຂຸດຄົ້ນ
          </span>
        </div>
        <p className="font-extrabold text-[36px] leading-none">
          {formatNumber(smartAlerts.recentMiningCount)}
        </p>
        <p className="text-sm mt-1 opacity-90 font-semibold">
          ອະນຸມັດຂຸດຄົ້ນແລ້ວ
        </p>
        <p className="text-[11px] opacity-75 mt-1">
          ໂຄງການ Active ຂັ້ນຕອນຂຸດຄົ້ນ
        </p>
        {smartAlerts.recentMiningList.length > 0 && (
          <div className="mt-3 space-y-1">
            {smartAlerts.recentMiningList.slice(0, 3).map((item, i) => (
              <div
                key={i}
                className="flex items-center gap-1.5 bg-white/15 rounded px-2 py-1"
              >
                <ArrowRightIcon className="size-3 shrink-0 opacity-75" />
                <span className="text-[10px] truncate">{item.nameLao}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  // ── Stage Funnel ──
  const renderFunnelSection = () => {
    const maxVal = Math.max(...stageFunnelData.map((s) => s.value), 1);
    return (
      <div
        className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-6"
        data-testid="section-stage-funnel"
      >
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="font-bold text-[#0f172a] dark:text-white text-[15px]">
              Stage Progression — ທໍ່ໂຄງການ
            </h3>
            <p className="text-[12px] text-[#94a3b8] mt-0.5">
              ສັດສ່ວນໂຄງການຈາກຊອກຄົ້ນ ▶ ຂຸດຄົ້ນ
            </p>
          </div>
          <div className="text-right">
            <p className="text-2xl font-extrabold text-[#4f46e5]">
              {formatNumber(stats.total)}
            </p>
            <p className="text-[11px] text-[#94a3b8]">ໂຄງການທັງໝົດ</p>
          </div>
        </div>
        <div className="flex flex-col items-center gap-1.5">
          {stageFunnelData.map((stage, i) => {
            const widthPct = maxVal > 0 ? (stage.value / maxVal) * 100 : 100;
            const minW = 30;
            const adjustedWidth = minW + (widthPct * (100 - minW)) / 100;
            return (
              <div
                key={stage.name}
                className="w-full flex flex-col items-center gap-0.5"
              >
                {i > 0 && (
                  <div className="flex items-center gap-2 py-0.5">
                    <div className="w-12 h-px bg-[#e2e8f0]" />
                    <ChevronDownIcon className="size-3.5 text-[#cbd5e1]" />
                    <div className="w-12 h-px bg-[#e2e8f0]" />
                  </div>
                )}
                <div
                  className="flex items-center justify-between px-5 py-3 rounded-xl cursor-pointer hover:opacity-90 transition-all"
                  style={{
                    width: adjustedWidth + "%",
                    backgroundColor: stage.color,
                    minWidth: "240px",
                  }}
                  onClick={() => {
                    setStageFilter(stage.name);
                    setCurrentPage(1);
                  }}
                  data-testid={"funnel-stage-" + stage.name}
                >
                  <div className="flex items-center gap-2">
                    <div className="size-2.5 rounded-full bg-white/40" />
                    <span className="text-white text-sm font-bold">
                      {stageLabel(stage.name)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-white font-extrabold text-lg">
                      {stage.value}
                    </span>
                    <span className="text-white/80 text-xs bg-white/20 rounded px-1.5 py-0.5">
                      {stage.pct}%
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        {stageFunnelData.length === 0 && (
          <p className="text-sm text-[#94a3b8] text-center py-8">
            ບໍ່ມີຂໍ້ມູນ Stage
          </p>
        )}
      </div>
    );
  };

  // ── Recently Updated Projects Table ──
  const renderRecentlyUpdated = () => (
    <div
      className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
      data-testid="section-recently-updated"
    >
      <div className="flex items-center justify-between px-6 py-4 border-b border-[#f1f5f9]">
        <div>
          <h3 className="font-bold text-[#0f172a] dark:text-white text-[15px]">
            ໂຄງການທີ່ມີການເຄື່ອນໄຫວລ່າສຸດ
          </h3>
          <p className="text-[12px] text-[#94a3b8] mt-0.5">
            Active projects ຈັດລຽງຕາມຂະໜາດພື້ນທີ່
          </p>
        </div>
        <Badge className="bg-[#eeedff] text-[#4f46e5] rounded-full text-xs">
          {formatNumber(recentlyUpdated.length)} ໂຄງການ
        </Badge>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full" style={{ minWidth: "700px" }}>
          <thead>
            <tr className="bg-[#f8fafc] dark:bg-[#0f111a]">
              <th className="px-4 py-2.5 text-left font-normal text-[11px] text-[#94a3b8]">
                #
              </th>
              <th className="px-4 py-2.5 text-left font-normal text-[11px] text-[#94a3b8]">
                ຊື່ໂຄງການ
              </th>
              <th className="px-4 py-2.5 text-left font-normal text-[11px] text-[#94a3b8]">
                ແຂວງ
              </th>
              <th className="px-4 py-2.5 text-left font-normal text-[11px] text-[#94a3b8]">
                ແຮ່ທາດ
              </th>
              <th className="px-4 py-2.5 text-center font-normal text-[11px] text-[#94a3b8]">
                ຂັ້ນຕອນ
              </th>
              <th className="px-4 py-2.5 text-right font-normal text-[11px] text-[#94a3b8]">
                ເນື້ອທີ່ (HA)
              </th>
              <th className="px-4 py-2.5 text-center font-normal text-[11px] text-[#94a3b8]">
                ການດຳເນີນງານ
              </th>
            </tr>
          </thead>
          <tbody>
            {recentlyUpdated.map((item, i) => {
              const area =
                typeof item.area === "number"
                  ? item.area
                  : parseFloat(String(item.area)) || 0;
              const stageColor = getStageColor(item.stage || "");
              return (
                <tr
                  key={item.id}
                  className="border-t border-[#f1f5f9] hover:bg-[#f8faff] transition-colors cursor-pointer"
                  onClick={() => navigate(`/company-management/${item.id}`)}
                  data-testid={"row-recently-" + i}
                >
                  <td className="px-4 py-3 text-xs text-[#94a3b8]">
                    {String(i + 1).padStart(2, "0")}
                  </td>
                  <td className="px-4 py-3 max-w-[180px]">
                    <p className="text-xs font-semibold text-[#0f172a] dark:text-white truncate">
                      {item.nameLao}
                    </p>
                    {item.tin && (
                      <p className="text-[10px] text-[#94a3b8] font-mono">
                        {item.tin}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <MapPinIcon className="size-3 text-[#4f46e5] shrink-0" />
                      <span className="text-xs text-[#475569]">
                        {item.province || "—"}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {(item.minerals || []).slice(0, 2).map((m, mi) => (
                        <span
                          key={mi}
                          className="text-[10px] px-1.5 py-0.5 rounded "
                          style={{
                            backgroundColor: getMineralColor(m) + "22",
                            color: getMineralColor(m),
                          }}
                        >
                          {m}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span
                      className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
                      style={{
                        backgroundColor: stageColor + "22",
                        color: stageColor,
                      }}
                    >
                      {item.stage || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right text-xs font-bold text-[#4f46e5]">
                    {area.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 ">
                      ດຳເນີນງານ
                    </span>
                  </td>
                </tr>
              );
            })}
            {recentlyUpdated.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="px-4 py-8 text-center text-sm text-[#94a3b8]"
                >
                  ບໍ່ມີຂໍ້ມູນ
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

  // ── Map View ──
  const renderMapView = () => (
    <div
      className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-6"
      data-testid="section-map-view"
    >
      <div className="flex items-center gap-3 mb-5">
        <div className="bg-[#eeedff] rounded-xl p-2.5">
          <MapIcon className="size-5 text-[#4f46e5]" />
        </div>
        <div>
          <h3 className="font-bold text-[#0f172a] dark:text-white text-[15px]">
            ແຜນທີ່ໂຄງການທົ່ວປະເທດ
          </h3>
          <p className="text-[12px] text-[#94a3b8]">
            ຄລິກແຂວງເພື່ອ Filter · ທັງໝົດ {formatNumber(stats.total)} ໂຄງການ
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        {provinceDistribution.map((prov, i) => {
          const maxCount = provinceDistribution[0]?.count || 1;
          const intensity = prov.count / maxCount;
          const isSelected = provinceFilter === prov.name;
          return (
            <div
              key={i}
              className={
                "rounded-xl p-4 flex flex-col gap-1.5 cursor-pointer transition-all hover:scale-105 border-2 " +
                (isSelected ? "border-[#4f46e5]" : "border-transparent")
              }
              style={{
                backgroundColor:
                  "rgba(79,70,229," + (0.06 + intensity * 0.55) + ")",
              }}
              onClick={() => setProvinceFilter(isSelected ? "all" : prov.name)}
              data-testid={"map-province-" + i}
            >
              <div className="flex items-center gap-1.5">
                <MapPinIcon className="size-3.5 shrink-0 text-[#4f46e5]" />
                <span className="text-xs font-bold text-[#1e1b4b] truncate">
                  {prov.name}
                </span>
              </div>
              <p className="text-xl font-extrabold text-[#4f46e5]">
                {formatNumber(prov.count)}
              </p>
              <div className="flex gap-1 flex-wrap">
                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-700 ">
                  {formatNumber(prov.active)} ດຳເນີນ
                </span>
                {prov.paused > 0 && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-orange-100 text-orange-700 ">
                    {formatNumber(prov.paused)} ຢຸດ
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex-1 bg-[#f8faff] pt-[64px] dark:bg-[#0f111a]">
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex flex-col items-start gap-1.5 w-full">
          <nav className="flex items-center gap-1.5 text-sm text-[#64748b] ">
            <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
              ໜ້າຫຼັກ
            </span>
            <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
            <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
              ໂມດູນໂຄງການສຳປະທານ
            </span>
            <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
            <span className="text-[#4f46e5] font-medium">
              {t(c.breadcrumbConcession, language)}
            </span>
          </nav>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
            <div className="flex-1 min-w-0">
              <h1
                className="font-semibold text-[#202020] text-lg sm:text-[24px] leading-[1.334]"
                data-testid="text-page-title"
              >
                {t(c.pageHeading, language)}
              </h1>
              <p className="text-sm text-[#64748b] mt-0.5 ">
                {language === "lo"
                  ? "ພາບລວມໂຄງການສໍາປະທານທຸກຂະໜາດ ຕາມກົດໝາຍວ່າດ້ວຍດ້ວຍແຮ່ທາດ"
                  : "Overview of all concession projects by scale, governed by the Mining Law"}
              </p>
            </div>
            <Badge
              className="bg-[#eeedff] text-[#4f46e5] px-3 py-1 rounded-full text-xs font-normal"
              data-testid="badge-total-concessions"
            >
              {formatNumber(stats.total)} {t(c.projectsUnit, language)}
            </Badge>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div
          className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3"
          data-testid="section-summary-kpis"
        >
          {summaryCards.map((card, i) => {
            const Icon = card.icon;
            return (
              <div
                key={i}
                className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4"
                data-testid={`card-summary-kpi-${i}`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className={`${card.iconBg} rounded-lg p-1.5`}>
                    <Icon className={`size-4 ${card.valueColor}`} />
                  </div>
                </div>
                <p className={` text-xl font-bold ${card.valueColor}`}>
                  {card.value}
                </p>
                <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5 leading-tight">
                  {card.label}
                </p>
              </div>
            );
          })}
        </div>

        {renderFilterBar()}

        {renderSmartAlerts()}

        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          data-testid="section-concession-fees"
        >
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4">
            <p className="text-xs text-[#64748b]">
              {language === "en" ? "Total Concession Fees" : "ຄ່າສຳປະທານລວມ"}
            </p>
            <p
              className="text-xl font-bold text-[#4f46e5] mt-1"
              data-testid="text-total-concession-fee"
            >
              $12,500,000
            </p>
            <p className="text-xs text-[#16a34a] mt-1">
              +8.2% {language === "en" ? "vs last year" : "ທຽບປີກ່ອນ"}
            </p>
          </div>
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4">
            <p className="text-xs text-[#64748b]">
              {language === "en" ? "Fees Collected" : "ເກັບຄ່າທຳນຽມໄດ້"}
            </p>
            <p
              className="text-xl font-bold text-[#16a34a] mt-1"
              data-testid="text-fees-collected"
            >
              $10,200,000
            </p>
            <p className="text-xs text-[#64748b] mt-1">
              81.6% {language === "en" ? "collection rate" : "ອັດຕາການເກັບ"}
            </p>
          </div>
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4">
            <p className="text-xs text-[#64748b]">
              {language === "en" ? "Fees Outstanding" : "ຄ່າທຳນຽມຄ້າງ"}
            </p>
            <p
              className="text-xl font-bold text-[#d97706] mt-1"
              data-testid="text-fees-outstanding"
            >
              $2,300,000
            </p>
            <p className="text-xs text-[#dc2626] mt-1">
              {formatNumber(stats.pausedCount + stats.cancelledCount)}{" "}
              {language === "en" ? "companies overdue" : "ບໍລິສັດຄ້າງຊຳລະ"}
            </p>
          </div>
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4">
            <p className="text-xs text-[#64748b]">
              {language === "en" ? "Avg Fee / Concession" : "ຄ່າທຳນຽມສະເລ່ຍ"}
            </p>
            <p
              className="text-xl font-bold text-[#7c3aed] mt-1"
              data-testid="text-avg-fee"
            >
              $
              {stats.total > 0
                ? Math.round(12500000 / stats.total).toLocaleString()
                : "0"}
            </p>
            <p className="text-xs text-[#64748b] mt-1">
              {language === "en" ? "per active concession" : "ຕໍ່ສຳປະທານ"}
            </p>
          </div>
        </div>

        {(stats.pausedCount + stats.cancelledCount) > 0 && (
          <div
            className="bg-[#fef2f2] dark:bg-[#2a1515] border border-[#fee2e2] dark:border-[#5a2020] rounded-xl p-4"
            data-testid="section-inactive-concessions"
          >
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangleIcon className="size-5 text-[#dc2626]" />
              <h3 className="text-sm font-semibold text-[#dc2626]">
                {language === "en"
                  ? "Inactive Concessions Alert"
                  : "ສຳປະທານບໍ່ມີກິດຈະກຳເຕືອນ"}
              </h3>
              <Badge className="bg-[#dc2626] text-white text-[10px] px-2 py-0.5 rounded-full">
                {formatNumber(stats.pausedCount + stats.cancelledCount)}
              </Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {allData
                .filter((c) => c.statusType !== "active")
                .slice(0, 6)
                .map((item, i) => (
                  <div
                    key={i}
                    className="bg-white dark:bg-[#1a1d2e] rounded-lg p-3 border border-[#fee2e2] dark:border-[#3a1515] cursor-pointer"
                    onClick={() => navigate(`/company-management/${item.id}`)}
                    data-testid={`card-inactive-${i}`}
                  >
                    <div className="flex items-center gap-2">
                      <BuildingIcon className="size-4 text-[#dc2626] shrink-0" />
                      <span className="text-xs font-medium text-[#202020] dark:text-[#e2e8f0] truncate">
                        {item.nameLao}
                      </span>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-[10px] text-[#64748b]">
                        {item.province}
                      </span>
                      <Badge
                        className={`text-[10px] px-1.5 py-0.5 rounded ${item.statusType === "paused" ? "bg-[#fff3e1] text-[#f90]" : "bg-[#fef2f2] text-[#dc2626]"}`}
                      >
                        {item.statusType === "paused"
                          ? language === "en"
                            ? "Paused"
                            : "ຢຸດຊົ່ວຄາວ"
                          : language === "en"
                            ? "Cancelled"
                            : "ຍົກເລີກ"}
                      </Badge>
                    </div>
                    <p className="text-[10px] text-[#94a3b8] mt-1">
                      {language === "en"
                        ? "No mining activity detected"
                        : "ບໍ່ພົບກິດຈະກຳການຂຸດຄົ້ນ"}
                    </p>
                  </div>
                ))}
            </div>
          </div>
        )}

        {renderLicenseDashboard()}
        {renderAreaDashboard()}
        {renderOverviewDashboard()}
        {renderMineralDashboard()}
        {renderProvinceDashboard()}
        {viewMode === "map" ? renderMapView() : null}

        {renderFunnelSection()}

        {renderRecentlyUpdated()}

        {renderStageDashboard()}
      </div>
    </div>
  );
};
