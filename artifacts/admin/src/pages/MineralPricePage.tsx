import { useState, useEffect, useCallback } from "react";
import { Card } from "@/components/ui/card";
import { NumberInput } from "@/components/NumberInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import {
  DollarSignIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  SearchIcon,
  BarChart3Icon,
  EditIcon,
  SaveIcon,
  XIcon,
  SettingsIcon,
  CheckCircleIcon,
} from "lucide-react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { formatNumber } from "@/lib/utils";


const i18n = {
  pageTitle: { lo: "ການຄຸ້ມຄອງລາຄາແຮ່ທາດ", en: "Mineral Price Management" },
  pageDesc: {
    lo: "ຄຸ້ມຄອງ ແລະ ອັບເດດລາຄາຕະຫຼາດ ແລະ ອ້າງອີງຂອງທຸກຊະນິດແຮ່ທາດ",
    en: "Manage and update market and reference prices for all mineral types",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbCalc: { lo: "ການຄຳນວນ", en: "Calculation" },
  breadcrumbCurrent: { lo: "ລາຄາແຮ່ທາດ", en: "Mineral Price" },
  currentPrices: { lo: "ລາຄາຕະຫຼາດໂລກ", en: "World Market Prices" },
  adminPrices: { lo: "ລາຄາກຳນົດໂດຍ Admin", en: "Admin-Defined Prices" },
  adminPricesDesc: {
    lo: "ລາຄາສຳລັບແຮ່ທາດທີ່ບໍ່ມີລາຄາກາງຕະຫຼາດໂລກ (ຖ່ານຫີນ, ຫີນ, ທາດເຫຍ ແລະ ອື່ນໆ)",
    en: "Prices for minerals without world market rates (coal, stone, rare minerals, etc.)",
  },
  priceHistory: { lo: "ປະຫວັດລາຄາ", en: "Price History" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  currentPrice: { lo: "ລາຄາປັດຈຸບັນ", en: "Current Price" },
  change24h: { lo: "ປ່ຽນແປງ 24h", en: "24h Change" },
  change7d: { lo: "ປ່ຽນແປງ 7d", en: "7d Change" },
  unit: { lo: "ໜ່ວຍ", en: "Unit" },
  lastUpdate: { lo: "ອັບເດດລ່າສຸດ", en: "Last Update" },
  searchPlaceholder: { lo: "ຄົ້ນຫາແຮ່ທາດ...", en: "Search minerals..." },
  priceComparison: {
    lo: "ປຽບທຽບລາຄາ 12 ເດືອນ",
    en: "12 Month Price Comparison",
  },
  allMinerals: { lo: "ແຮ່ທາດທັງໝົດ", en: "All Minerals" },
  avgPrice: { lo: "ລາຄາສະເລ່ຍ", en: "Average Price" },
  highestPrice: { lo: "ລາຄາສູງສຸດ", en: "Highest Price" },
  lowestPrice: { lo: "ລາຄາຕ່ຳສຸດ", en: "Lowest Price" },
  editPrices: { lo: "ແກ້ໄຂລາຄາ", en: "Edit Prices" },
  savePrices: { lo: "ບັນທຶກ", en: "Save" },
  cancelEdit: { lo: "ຍົກເລີກ", en: "Cancel" },
  saveSuccess: { lo: "ບັນທຶກລາຄາສຳເລັດ!", en: "Prices saved successfully!" },
  priceUsdMt: { lo: "ລາຄາ (USD/mt)", en: "Price (USD/mt)" },
  sourceLabel: { lo: "ແຫຼ່ງ", en: "Source" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const priceData = [
  {
    id: 1,
    mineral: "ທອງຄຳ (Gold)",
    price: "$63,450",
    unit: "/kg",
    change24h: "+1.2%",
    change7d: "+3.5%",
    up24: true,
    up7: true,
    lastUpdate: "2025-12-15 14:30",
  },
  {
    id: 2,
    mineral: "ທອງແດງ (Copper)",
    price: "$8,430",
    unit: "/ໂຕນ",
    change24h: "-0.8%",
    change7d: "+2.1%",
    up24: false,
    up7: true,
    lastUpdate: "2025-12-15 14:30",
  },
  {
    id: 3,
    mineral: "ແຮ່ເຫຼັກ (Iron Ore)",
    price: "$113",
    unit: "/ໂຕນ",
    change24h: "+0.5%",
    change7d: "-1.2%",
    up24: true,
    up7: false,
    lastUpdate: "2025-12-15 14:30",
  },
  {
    id: 4,
    mineral: "ຖ່ານຫີນ (Coal)",
    price: "$135",
    unit: "/ໂຕນ",
    change24h: "-1.5%",
    change7d: "-3.2%",
    up24: false,
    up7: false,
    lastUpdate: "2025-12-15 14:30",
  },
  {
    id: 5,
    mineral: "ແຮ່ດີບຸກ (Tin)",
    price: "$28,820",
    unit: "/ໂຕນ",
    change24h: "+2.1%",
    change7d: "+4.8%",
    up24: true,
    up7: true,
    lastUpdate: "2025-12-15 14:30",
  },
  {
    id: 6,
    mineral: "ສັງກະສີ (Zinc)",
    price: "$2,485",
    unit: "/ໂຕນ",
    change24h: "+0.3%",
    change7d: "+1.1%",
    up24: true,
    up7: true,
    lastUpdate: "2025-12-15 14:30",
  },
  {
    id: 7,
    mineral: "ຕະກົ່ວ (Lead)",
    price: "$2,120",
    unit: "/ໂຕນ",
    change24h: "-0.2%",
    change7d: "+0.8%",
    up24: false,
    up7: true,
    lastUpdate: "2025-12-15 14:30",
  },
];

const historyData = [
  { month: "ມ.ກ.", gold: 58200, copper: 7800, tin: 25400 },
  { month: "ກ.ພ.", gold: 59100, copper: 7950, tin: 26100 },
  { month: "ມີ.ນ.", gold: 57800, copper: 8100, tin: 25800 },
  { month: "ເມ.ສ.", gold: 60200, copper: 8250, tin: 27200 },
  { month: "ພ.ພ.", gold: 61500, copper: 8400, tin: 27800 },
  { month: "ມິ.ຖ.", gold: 62100, copper: 8100, tin: 28100 },
  { month: "ກ.ລ.", gold: 60800, copper: 8300, tin: 27500 },
  { month: "ສ.ຫ.", gold: 61900, copper: 8500, tin: 28400 },
  { month: "ກ.ຍ.", gold: 62800, copper: 8200, tin: 28600 },
  { month: "ຕ.ລ.", gold: 63100, copper: 8350, tin: 28900 },
  { month: "ພ.ຈ.", gold: 62500, copper: 8450, tin: 28500 },
  { month: "ທ.ວ.", gold: 63450, copper: 8430, tin: 28820 },
];

const kpiCards = [
  {
    id: "total",
    labelKey: "allMinerals" as const,
    value: "24",
    icon: BarChart3Icon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "avg",
    labelKey: "avgPrice" as const,
    value: "$15,209",
    icon: DollarSignIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "high",
    labelKey: "highestPrice" as const,
    value: "$63,450",
    icon: TrendingUpIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "low",
    labelKey: "lowestPrice" as const,
    value: "$113",
    icon: TrendingDownIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];

interface AdminMineralRow {
  key: string;
  label: string;
  category: string;
  defaultPrice: number;
}

const ADMIN_MINERAL_ROWS: AdminMineralRow[] = [
  {
    key: "lignite",
    label: "ລິກໄນ (Lignite Coal)",
    category: "ຖ່ານຫີນ",
    defaultPrice: 45.0,
  },
  {
    key: "sub_bituminous",
    label: "ຊັບບີທູມີນັດ (Sub-Bituminous)",
    category: "ຖ່ານຫີນ",
    defaultPrice: 75.0,
  },
  {
    key: "bituminous",
    label: "ບີທູມິນັດ (Bituminous)",
    category: "ຖ່ານຫີນ",
    defaultPrice: 135.4,
  },
  {
    key: "anthracite",
    label: "ແອນຕຣາໄຊ (Anthracite)",
    category: "ຖ່ານຫີນ",
    defaultPrice: 180.0,
  },
  {
    key: "limestone",
    label: "ຫີນປູນ (Limestone)",
    category: "ວັດຖຸດິນ",
    defaultPrice: 15.0,
  },
  {
    key: "granite",
    label: "ກາໄນ (Granite)",
    category: "ວັດຖຸດິນ",
    defaultPrice: 25.0,
  },
  {
    key: "basalt",
    label: "ບາຊານ (Basalt)",
    category: "ວັດຖຸດິນ",
    defaultPrice: 18.0,
  },
  {
    key: "sand",
    label: "ຊາຍ (Sand)",
    category: "ວັດຖຸດິນ",
    defaultPrice: 12.0,
  },
  {
    key: "rare_earth",
    label: "ທາດເຫຍ (Rare Earth)",
    category: "ແຮ່ທາດຫາຍາກ",
    defaultPrice: 45000.0,
  },
  {
    key: "diamond",
    label: "ເພັດ (Diamond)",
    category: "ພົດ / ອັນລ້ຳຄ່າ",
    defaultPrice: 50000.0,
  },
  {
    key: "ruby",
    label: "ທັບທິມ (Ruby)",
    category: "ພົດ / ອັນລ້ຳຄ່າ",
    defaultPrice: 15000.0,
  },
  {
    key: "sapphire",
    label: "ໄພຈຶ (Sapphire)",
    category: "ພົດ / ອັນລ້ຳຄ່າ",
    defaultPrice: 12000.0,
  },
  {
    key: "morladok",
    label: "ທ່ານ (Morladok)",
    category: "ພົດ / ອັນລ້ຳຄ່າ",
    defaultPrice: 8000.0,
  },
  {
    key: "jade",
    label: "ຫຍກ (Jade)",
    category: "ພົດ / ອັນລ້ຳຄ່າ",
    defaultPrice: 10000.0,
  },
  {
    key: "pearl",
    label: "ໄຂ່ມຸກ (Pearl)",
    category: "ພົດ / ອັນລ້ຳຄ່າ",
    defaultPrice: 5000.0,
  },
  {
    key: "platinum",
    label: "ໂລຫະຂາວ (Platinum)",
    category: "ໂລຫະ",
    defaultPrice: 980.0,
  },
  {
    key: "silver",
    label: "ເງີນ (Silver)",
    category: "ໂລຫະ",
    defaultPrice: 28.92,
  },
  {
    key: "aluminum",
    label: "ອາລູມີນຽມ (Aluminum)",
    category: "ໂລຫະ",
    defaultPrice: 2350.0,
  },
];

const CATEGORY_COLORS: Record<string, string> = {
  ຖ່ານຫີນ: "bg-[#1e293b] text-white",
  ວັດຖຸດິນ: "bg-[#92400e] text-white",
  ແຮ່ທາດຫາຍາກ: "bg-[#4f46e5] text-white",
  "ພົດ / ອັນລ້ຳຄ່າ": "bg-[#0891b2] text-white",
  ໂລຫະ: "bg-[#374151] text-white",
};

export default function MineralPricePage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [search, setSearch] = useState("");
  const [editMode, setEditMode] = useState(false);
  const [adminPrices, setAdminPrices] = useState<Record<string, number>>({});
  const [editPrices, setEditPrices] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [loadingPrices, setLoadingPrices] = useState(true);

  const filtered = priceData.filter((p) =>
    normalizeSearchText(p.mineral).includes(normalizeSearchText(search)),
  );

  const loadAdminPrices = useCallback(() => {
    setLoadingPrices(true);
    fetch("/api/admin-mineral-price", { credentials: "include" })
      .then((r) => r.json())
      .then((data: Record<string, number>) => {
        const merged: Record<string, number> = {};
        ADMIN_MINERAL_ROWS.forEach((row) => {
          merged[row.key] = data[row.key] ?? row.defaultPrice;
        });
        setAdminPrices(merged);
        setLoadingPrices(false);
      })
      .catch(() => {
        const fallback: Record<string, number> = {};
        ADMIN_MINERAL_ROWS.forEach((row) => {
          fallback[row.key] = row.defaultPrice;
        });
        setAdminPrices(fallback);
        setLoadingPrices(false);
      });
  }, []);

  useEffect(() => {
    loadAdminPrices();
  }, [loadAdminPrices]);

  const handleEdit = () => {
    const draft: Record<string, string> = {};
    ADMIN_MINERAL_ROWS.forEach((row) => {
      draft[row.key] = (adminPrices[row.key] ?? row.defaultPrice).toString();
    });
    setEditPrices(draft);
    setEditMode(true);
    setSaveSuccess(false);
  };

  const handleCancel = () => {
    setEditMode(false);
    setEditPrices({});
  };

  const handleSave = async () => {
    setSaving(true);
    const payload: Record<string, number> = {};
    ADMIN_MINERAL_ROWS.forEach((row) => {
      const v = parseFloat(editPrices[row.key]);
      if (!isNaN(v) && v >= 0) payload[row.key] = v;
    });
    try {
      const r = await fetch("/api/admin-mineral-price", { credentials: "include",
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (r.ok) {
        const result = await r.json();
        const merged: Record<string, number> = {};
        ADMIN_MINERAL_ROWS.forEach((row) => {
          merged[row.key] =
            result.prices?.[row.key] ?? payload[row.key] ?? row.defaultPrice;
        });
        setAdminPrices(merged);
        setEditMode(false);
        setEditPrices({});
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 3000);
      }
    } catch (err) { console.warn("[Ignored Error]", err); } finally {
      setSaving(false);
    }
  };

  const categories = Array.from(
    new Set(ADMIN_MINERAL_ROWS.map((r) => r.category)),
  );

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-mineral-price"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-mineral-price"
        >
          <span>{t(i18n.breadcrumbHome, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{t(i18n.breadcrumbCalc, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(i18n.breadcrumbCurrent, language)}
          </span>
        </div>
        <h1
          className="text-2xl font-bold text-[#1e293b] dark:text-white"
          data-testid="text-page-title"
        >
          {t(i18n.pageTitle, language)}
        </h1>
        <p className="text-sm text-[#64748b] mt-0.5 ">
          {t(i18n.pageDesc, language)}
        </p>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((card) => (
            <Card
              key={card.id}
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
              data-testid={`card-kpi-${card.id}`}
            >
              <div className="flex items-center gap-3">
                <div className={`p-2.5 rounded-md ${card.color}`}>
                  <card.icon className={`w-5 h-5 ${card.iconColor}`} />
                </div>
                <div>
                  <p className="text-xs text-[#64748b]">
                    {t(i18n[card.labelKey], language)}
                  </p>
                  <p className="text-xl font-bold text-[#1e293b] dark:text-white">
                    {card.value}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="card-price-chart"
        >
          <h2 className="font-semibold text-[#1e293b] dark:text-white mb-4">
            {t(i18n.priceComparison, language)}
          </h2>
          <ResponsiveContainer width="100%" height={350}>
            <AreaChart data={historyData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis
                tick={{ fontSize: 11 }}
                tickFormatter={(v) => `$${v.toLocaleString()}`}
              />
              <Tooltip formatter={(v: number) => `$${v.toLocaleString()}`} />
              <Legend />
              <Area
                type="monotone"
                dataKey="gold"
                name="Gold"
                stroke="#4f46e5"
                fill="#4f46e5"
                fillOpacity={0.1}
              />
              <Area
                type="monotone"
                dataKey="copper"
                name="Copper"
                stroke="#7c3aed"
                fill="#7c3aed"
                fillOpacity={0.1}
              />
              <Area
                type="monotone"
                dataKey="tin"
                name="Tin"
                stroke="#06b6d4"
                fill="#06b6d4"
                fillOpacity={0.1}
              />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        <Card
          className="p-4 space-y-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="card-price-table"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="font-semibold text-[#1e293b] dark:text-white">
              {t(i18n.currentPrices, language)}
            </h2>
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <input
                className="pl-9 pr-3 py-2 border border-[#e2e8f0] dark:border-[#2d3348] rounded-md text-sm bg-white dark:bg-[#1a1d2e] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
                placeholder={t(i18n.searchPlaceholder, language)}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                data-testid="input-search"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium">
                    {t(i18n.mineral, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] font-medium">
                    {t(i18n.currentPrice, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] font-medium">
                    {t(i18n.change24h, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] font-medium">
                    {t(i18n.change7d, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium">
                    {t(i18n.lastUpdate, language)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr
                    key={p.id}
                    className="border-b border-[#f1f5f9]"
                    data-testid={`row-price-${p.id}`}
                  >
                    <td className="py-2.5 px-3 font-medium text-[#1e293b] dark:text-white">
                      {p.mineral}
                    </td>
                    <td className="py-2.5 px-3 text-right text-[#1e293b] dark:text-white font-semibold">
                      {formatNumber(p.price)}
                      <span className="text-[#94a3b8] font-normal">
                        {p.unit}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`inline-flex items-center gap-1 ${p.up24 ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                      >
                        {p.up24 ? (
                          <TrendingUpIcon className="w-3 h-3" />
                        ) : (
                          <TrendingDownIcon className="w-3 h-3" />
                        )}
                        {p.change24h}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`inline-flex items-center gap-1 ${p.up7 ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                      >
                        {p.up7 ? (
                          <TrendingUpIcon className="w-3 h-3" />
                        ) : (
                          <TrendingDownIcon className="w-3 h-3" />
                        )}
                        {p.change7d}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[#94a3b8] text-xs">
                      {p.lastUpdate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="card-admin-prices"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
            <div>
              <div className="flex items-center gap-2">
                <SettingsIcon className="w-4 h-4 text-[#4f46e5]" />
                <h2 className="font-semibold text-[#1e293b] dark:text-white">
                  {t(i18n.adminPrices, language)}
                </h2>
                <Badge className="bg-[#e0e7ff] hover:bg-[#e0e7ff] text-[#4f46e5] text-[10px] px-2 py-0">
                  Admin-Defined
                </Badge>
              </div>
              <p className="text-xs text-[#64748b] mt-0.5 ">
                {t(i18n.adminPricesDesc, language)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {saveSuccess && (
                <span className="flex items-center gap-1 text-[#16a34a] text-sm font-medium">
                  <CheckCircleIcon className="w-4 h-4" />
                  {t(i18n.saveSuccess, language)}
                </span>
              )}
              {!editMode ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={handleEdit}
                  className="gap-1.5 border-[#4f46e5] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                  data-testid="btn-edit-admin-prices"
                >
                  <EditIcon className="w-3.5 h-3.5" />
                  {t(i18n.editPrices, language)}
                </Button>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={handleCancel}
                    className="gap-1.5"
                    disabled={saving}
                    data-testid="btn-cancel-edit"
                  >
                    <XIcon className="w-3.5 h-3.5" />
                    {t(i18n.cancelEdit, language)}
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSave}
                    className="gap-1.5 bg-[#4f46e5] hover:bg-[#4338ca] text-white"
                    disabled={saving}
                    data-testid="btn-save-admin-prices"
                  >
                    <SaveIcon className="w-3.5 h-3.5" />
                    {saving ? "..." : t(i18n.savePrices, language)}
                  </Button>
                </>
              )}
            </div>
          </div>

          {loadingPrices ? (
            <div className="py-8 text-center text-[#94a3b8] text-sm">
              ກຳລັງໂຫຼດ...
            </div>
          ) : (
            <div className="space-y-4">
              {categories.map((cat) => (
                <div key={cat}>
                  <div
                    className={`inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded mb-2 ${CATEGORY_COLORS[cat] || "bg-[#f1f5f9] text-[#475569]"}`}
                  >
                    {cat}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-[#f1f5f9]">
                          <th className="text-left py-1.5 px-3 text-[#94a3b8] font-medium text-xs">
                            {t(i18n.mineral, language)}
                          </th>
                          <th className="text-right py-1.5 px-3 text-[#94a3b8] font-medium text-xs">
                            {t(i18n.priceUsdMt, language)}
                          </th>
                          <th className="text-left py-1.5 px-3 text-[#94a3b8] font-medium text-xs">
                            {t(i18n.sourceLabel, language)}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {ADMIN_MINERAL_ROWS.filter(
                          (r) => r.category === cat,
                        ).map((row) => (
                          <tr
                            key={row.key}
                            className="border-b border-[#f8fafc] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                            data-testid={`row-admin-price-${row.key}`}
                          >
                            <td className="py-2 px-3 font-medium text-[#334155] dark:text-[#cbd5e1]">
                              {row.label}
                            </td>
                            <td className="py-2 px-3 text-right">
                              {editMode ? (
                                <div className="flex items-center justify-end gap-1">
                                  <span className="text-[#94a3b8] text-xs">
                                    $
                                  </span>
                                  <NumberInput
                                    className="w-28 border border-[#c7d2fe] dark:border-[#312e5f] rounded px-2 py-1 text-right text-sm focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 bg-[#f8faff]"
                                    value={editPrices[row.key] ?? ""}
                                    onChange={(v) =>
                                      setEditPrices((p) => ({
                                        ...p,
                                        [row.key]: v,
                                      }))
                                    }
                                    data-testid={`input-price-${row.key}`}
                                  />
                                  <span className="text-[#94a3b8] text-xs">
                                    /mt
                                  </span>
                                </div>
                              ) : (
                                <span className="font-semibold text-[#1e293b] dark:text-white">
                                  $
                                  {(
                                    adminPrices[row.key] ?? row.defaultPrice
                                  ).toLocaleString("en-US", {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2,
                                  })}
                                  <span className="text-[#94a3b8] font-normal text-xs">
                                    /mt
                                  </span>
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 text-xs text-[#94a3b8]">
                              Admin (ລາຄາກຳນົດໂດຍ Admin)
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 p-3 bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg text-xs text-[#64748b] ">
            <p className="font-semibold text-[#334155] dark:text-[#cbd5e1] mb-1">{isLo ? "ໝາຍເຫດ:" : "Note:"}</p>
            <p>
              • ລາຄາທີ່ກຳນົດຢູ່ນີ້ຈະຖືກໃຊ້ ອັດຕະໂນມັດ ໃນໂມດູນ
              "ການຄິດໄລ່ຄ່າຊັບພະຍາກອນ"
            </p>
            <p>• ສາມາດແກ້ໄຂລາຄາ ລາຍໂຄງການ ໄດ້ໃນໜ້າຄິດໄລ່ (ຊ່ອງ "ລາຄາຕະຫຼາດ")</p>
            <p>
              • ສູດ:{" "}
              <span className="font-mono text-[#4f46e5]">
                (ລາຄາ Admin − ລາຄາ Admin × ຄວາມຊຸ່ມ × 50%) × ຄຸນະພາບ%
              </span>
            </p>
          </div>
        </Card>
      </div>
    </div>
  );
}
