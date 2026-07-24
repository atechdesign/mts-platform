import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import {
  ShipIcon,
  PackageIcon,
  DollarSignIcon,
  ClockIcon,
  SearchIcon,
  FilterIcon,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

const i18n = {
  pageTitle: { lo: "ຕິດຕາມການຂົນສົ່ງສິນຄ້າ", en: "Shipment Tracking" },
  pageDesc: {
    lo: "ຕິດຕາມສະຖານະ ແລະ ເສັ້ນທາງຂອງການຂົນສົ່ງແຮ່ທາດທຸກລາຍການ",
    en: "Track status and route of all mineral shipment deliveries",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbTransport: { lo: "ການຂົນສົ່ງ", en: "Transport" },
  breadcrumbCurrent: { lo: "ຕິດຕາມການຂົນສົ່ງ", en: "Shipment Tracking" },
  totalShipments: { lo: "ການຂົນສົ່ງທັງໝົດ", en: "Total Shipments" },
  inTransit: { lo: "ກຳລັງຂົນສົ່ງ", en: "In Transit" },
  totalValue: { lo: "ມູນຄ່າລວມ", en: "Total Value" },
  avgDelivery: { lo: "ເວລາສະເລ່ຍ", en: "Avg Delivery" },
  searchPlaceholder: { lo: "ຄົ້ນຫາການຂົນສົ່ງ...", en: "Search shipments..." },
  shipmentList: { lo: "ລາຍການຂົນສົ່ງ", en: "Shipment List" },
  monthlyShipments: { lo: "ການຂົນສົ່ງລາຍເດືອນ", en: "Monthly Shipments" },
  shipmentId: { lo: "ລະຫັດ", en: "ID" },
  company: { lo: "ບໍລິສັດ", en: "Company" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  quantity: { lo: "ປະລິມານ", en: "Quantity" },
  destination: { lo: "ປາຍທາງ", en: "Destination" },
  status: { lo: "ສະຖານະ", en: "Status" },
  date: { lo: "ວັນທີ", en: "Date" },
  transit: { lo: "ກຳລັງຂົນສົ່ງ", en: "In Transit" },
  delivered: { lo: "ສົ່ງແລ້ວ", en: "Delivered" },
  loading: { lo: "ກຳລັງໂຫຼດ", en: "Loading" },
  days: { lo: "ມື້", en: "days" },
  domestic: { lo: "ພາຍໃນ", en: "Domestic" },
  export: { lo: "ສົ່ງອອກ", en: "Export" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const shipmentData = [
  {
    id: "SHP-2025-0142",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    mineral: "ທອງຄຳ",
    quantity: "450 kg",
    destination: "ຈີນ",
    status: "transit",
    date: "2025-12-15",
    value: "$28,500,000",
  },
  {
    id: "SHP-2025-0141",
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    mineral: "ທອງແດງ",
    quantity: "1,200 ໂຕນ",
    destination: "ຫວຽດນາມ",
    status: "delivered",
    date: "2025-12-14",
    value: "$10,100,000",
  },
  {
    id: "SHP-2025-0140",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    mineral: "ທອງຄຳ/ທອງແດງ",
    quantity: "800 ໂຕນ",
    destination: "ຈີນ",
    status: "transit",
    date: "2025-12-13",
    value: "$7,650,000",
  },
  {
    id: "SHP-2025-0139",
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    mineral: "ຖ່ານຫີນ",
    quantity: "3,500 ໂຕນ",
    destination: "ຫວຽດນາມ",
    status: "delivered",
    date: "2025-12-12",
    value: "$472,500",
  },
  {
    id: "SHP-2025-0138",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    mineral: "ແຮ່ເຫຼັກ",
    quantity: "5,000 ໂຕນ",
    destination: "ຈີນ",
    status: "loading",
    date: "2025-12-12",
    value: "$565,000",
  },
  {
    id: "SHP-2025-0137",
    company: "ບໍລິສັດ ທອງຄຳ ເຊໂປນ",
    mineral: "ທອງຄຳ",
    quantity: "320 kg",
    destination: "ໄທ",
    status: "delivered",
    date: "2025-12-11",
    value: "$20,300,000",
  },
];

const monthlyData = [
  { month: "ມ.ກ.", domestic: 42, export: 68 },
  { month: "ກ.ພ.", domestic: 38, export: 72 },
  { month: "ມີ.ນ.", domestic: 45, export: 65 },
  { month: "ເມ.ສ.", domestic: 52, export: 78 },
  { month: "ພ.ພ.", domestic: 48, export: 82 },
  { month: "ມິ.ຖ.", domestic: 55, export: 88 },
  { month: "ກ.ລ.", domestic: 40, export: 70 },
  { month: "ສ.ຫ.", domestic: 58, export: 85 },
  { month: "ກ.ຍ.", domestic: 50, export: 75 },
  { month: "ຕ.ລ.", domestic: 46, export: 72 },
  { month: "ພ.ຈ.", domestic: 53, export: 80 },
  { month: "ທ.ວ.", domestic: 44, export: 74 },
];

const kpiCards = [
  {
    id: "total",
    labelKey: "totalShipments" as const,
    value: "1,342",
    icon: ShipIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "transit",
    labelKey: "inTransit" as const,
    value: "38",
    icon: PackageIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "value",
    labelKey: "totalValue" as const,
    value: "$246.9M",
    icon: DollarSignIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "avg",
    labelKey: "avgDelivery" as const,
    value: "3.2",
    icon: ClockIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];

export default function ShipmentTrackingPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [search, setSearch] = useState("");

  const filtered = shipmentData.filter(
    (s) =>
      normalizeSearchText(s.id).includes(normalizeSearchText(search)) ||
      normalizeSearchText(s.company).includes(normalizeSearchText(search)) ||
      normalizeSearchText(s.mineral).includes(normalizeSearchText(search)),
  );

  const statusLabel = (s: string) => {
    if (s === "transit") return t(i18n.transit, language);
    if (s === "delivered") return t(i18n.delivered, language);
    return t(i18n.loading, language);
  };

  const statusVariant = (s: string): "default" | "secondary" | "outline" => {
    if (s === "delivered") return "default";
    if (s === "transit") return "secondary";
    return "outline";
  };

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-shipment-tracking"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-shipment-tracking"
        >
          <span>{t(i18n.breadcrumbHome, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{t(i18n.breadcrumbTransport, language)}</span>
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
                    {card.id === "avg" ? `${t(i18n.days, language)}` : ""}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="card-monthly-chart"
          >
            <h2 className="font-semibold text-[#1e293b] dark:text-white mb-4">
              {t(i18n.monthlyShipments, language)}
            </h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="domestic"
                  name={t(i18n.domestic, language)}
                  fill="#4f46e5"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="export"
                  name={t(i18n.export, language)}
                  fill="#7c3aed"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card
            className="p-4 space-y-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="card-shipment-list"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="font-semibold text-[#1e293b] dark:text-white">
                {t(i18n.shipmentList, language)}
              </h2>
              <Button variant="outline" size="icon" data-testid="button-filter">
                <FilterIcon className="w-4 h-4" />
              </Button>
            </div>
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <input
                className="w-full pl-9 pr-3 py-2 border border-[#e2e8f0] dark:border-[#2d3348] rounded-md text-sm bg-white dark:bg-[#1a1d2e] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
                placeholder={t(i18n.searchPlaceholder, language)}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                data-testid="input-search"
              />
            </div>
            <div className="space-y-3 max-h-[250px] overflow-y-auto">
              {filtered.map((s) => (
                <div
                  key={s.id}
                  className="p-3 border border-[#e2e8f0] dark:border-[#2d3348] rounded-md"
                  data-testid={`item-shipment-${s.id}`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-medium text-sm text-[#4f46e5]">
                      {s.id}
                    </span>
                    <Badge
                      variant={statusVariant(s.status)}
                      className="text-xs"
                    >
                      {statusLabel(s.status)}
                    </Badge>
                  </div>
                  <p className="text-sm text-[#1e293b] dark:text-white mt-1">{s.company}</p>
                  <p className="text-xs text-[#64748b] mt-0.5">
                    {s.mineral} | {s.quantity} → {s.destination}
                  </p>
                  <p className="text-xs text-[#64748b] mt-0.5">
                    {s.value} | {s.date}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
