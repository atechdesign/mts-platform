import { useState } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  PackageIcon,
  TruckIcon,
  WarehouseIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ClockIcon,
  MapPinIcon,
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
  PieChart,
  Pie,
  Cell,
} from "recharts";

const labels = {
  pageTitle: { lo: "ສາງພັກແຮ່ທາດ", en: "Mineral Staging Yard" },
  pageDesc: {
    lo: "ຕິດຕາມ ແລະ ຄຸ້ມຄອງການເກັບສາງ ແລະ ຫຼຽວສາງແຮ່ທາດໃນທຸກຈຸດ",
    en: "Track and manage mineral stockyard and staging yard inventory",
  },
  breadcrumbHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  breadcrumbProduction: {
    lo: "ການຕິດຕາມການຜະລິດ",
    en: "Production Monitoring",
  },
  breadcrumbPage: { lo: "ສາງພັກແຮ່ທາດ", en: "Mineral Staging Yard" },
  totalStaged: { lo: "ແຮ່ທາດພັກທັງໝົດ", en: "Total Staged Minerals" },
  awaitingTransport: { lo: "ລໍຖ້າຂົນສົ່ງ", en: "Awaiting Transport" },
  dispatchedToday: { lo: "ສົ່ງອອກມື້ນີ້", en: "Dispatched Today" },
  stagingYards: { lo: "ຈຳນວນສາງພັກ", en: "Staging Yards" },
  tons: { lo: "ໂຕນ", en: "Tons" },
  lots: { lo: "ລ໋ອດ", en: "Lots" },
  active: { lo: "ເປີດໃຊ້ງານ", en: "Active" },
  stagedByMineral: {
    lo: "ແຮ່ທາດພັກແຍກຕາມປະເພດ",
    en: "Staged Minerals by Type",
  },
  yardUtilization: {
    lo: "ອັດຕາການນຳໃຊ້ສາງພັກ",
    en: "Staging Yard Utilization",
  },
  stagingYardStatus: { lo: "ສະຖານະສາງພັກ", en: "Staging Yard Status" },
  yardName: { lo: "ຊື່ສາງພັກ", en: "Yard Name" },
  location: { lo: "ທີ່ຕັ້ງ", en: "Location" },
  capacity: { lo: "ຄວາມຈຸ (ໂຕນ)", en: "Capacity (Tons)" },
  currentLoad: { lo: "ປະລິມານປັດຈຸບັນ", en: "Current Load" },
  utilization: { lo: "ອັດຕາໃຊ້ງານ", en: "Utilization" },
  status: { lo: "ສະຖານະ", en: "Status" },
  available: { lo: "ວ່າງ", en: "Available" },
  nearFull: { lo: "ໃກ້ເຕັມ", en: "Near Full" },
  full: { lo: "ເຕັມ", en: "Full" },
  pendingLots: { lo: "ລ໋ອດທີ່ລໍຖ້າ", en: "Pending Lots" },
  lotId: { lo: "ລະຫັດລ໋ອດ", en: "Lot ID" },
  mineral: { lo: "ແຮ່ທາດ", en: "Mineral" },
  weight: { lo: "ນ້ຳໜັກ (ໂຕນ)", en: "Weight (Tons)" },
  arrivalDate: { lo: "ວັນທີ່ເຂົ້າ", en: "Arrival Date" },
  scheduledDispatch: { lo: "ກຳນົດສົ່ງອອກ", en: "Scheduled Dispatch" },
  waitingDays: { lo: "ລໍຖ້າ (ມື້)", en: "Waiting (Days)" },
  dailyMovement: { lo: "ການເຄື່ອນໄຫວປະຈຳວັນ", en: "Daily Movement (7 Days)" },
  incoming: { lo: "ເຂົ້າ", en: "Incoming" },
  outgoing: { lo: "ອອກ", en: "Outgoing" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const stagedByMineral = [
  { name: { lo: "ທອງຄຳ", en: "Gold" }, value: 850, color: "#eab308" },
  { name: { lo: "ທອງແດງ", en: "Copper" }, value: 12500, color: "#ea580c" },
  { name: { lo: "ແຮ່ເຫຼັກ", en: "Iron Ore" }, value: 45000, color: "#64748b" },
  { name: { lo: "ຖ່ານຫີນ", en: "Coal" }, value: 28000, color: "#1e293b" },
  { name: { lo: "ດີບຸກ", en: "Tin" }, value: 3200, color: "#06b6d4" },
  { name: { lo: "ບັອກໄຊ", en: "Bauxite" }, value: 8500, color: "#dc2626" },
  { name: { lo: "ສັງກະສີ", en: "Zinc" }, value: 4200, color: "#8b5cf6" },
];

const yardData = [
  {
    id: 1,
    name: { lo: "ສາງພັກ ເຊໂປນ", en: "Sepon Staging Yard" },
    location: { lo: "ແຂວງ ສະຫວັນນະເຂດ", en: "Savannakhet" },
    capacity: 50000,
    current: 38500,
    status: "nearFull",
  },
  {
    id: 2,
    name: { lo: "ສາງພັກ ພູເບ້ຍ", en: "Phoubia Staging Yard" },
    location: { lo: "ແຂວງ ຊຽງຂວາງ", en: "Xiengkhouang" },
    capacity: 30000,
    current: 12000,
    status: "available",
  },
  {
    id: 3,
    name: { lo: "ສາງພັກ ບ້ານ ໂພນໂຮງ", en: "Ban Phonhong Yard" },
    location: { lo: "ແຂວງ ວຽງຈັນ", en: "Vientiane" },
    capacity: 40000,
    current: 39800,
    status: "full",
  },
  {
    id: 4,
    name: { lo: "ສາງພັກ ຫຼວງພະບາງ", en: "Luang Prabang Yard" },
    location: { lo: "ແຂວງ ຫຼວງພະບາງ", en: "Luang Prabang" },
    capacity: 25000,
    current: 8600,
    status: "available",
  },
  {
    id: 5,
    name: { lo: "ສາງພັກ ຫົງສາ", en: "Hongsa Staging Yard" },
    location: { lo: "ແຂວງ ໄຊຍະບູລີ", en: "Xaignabouli" },
    capacity: 35000,
    current: 28000,
    status: "nearFull",
  },
  {
    id: 6,
    name: { lo: "ສາງພັກ ອັດຕະປື", en: "Attapeu Staging Yard" },
    location: { lo: "ແຂວງ ອັດຕະປື", en: "Attapeu" },
    capacity: 20000,
    current: 5350,
    status: "available",
  },
];

const pendingLots = [
  {
    id: "LOT-2026-0412",
    mineral: { lo: "ທອງຄຳ", en: "Gold" },
    weight: 25.5,
    arrival: "2026-03-05",
    dispatch: "2026-03-11",
    days: 5,
  },
  {
    id: "LOT-2026-0413",
    mineral: { lo: "ທອງແດງ", en: "Copper" },
    weight: 480,
    arrival: "2026-03-07",
    dispatch: "2026-03-12",
    days: 3,
  },
  {
    id: "LOT-2026-0414",
    mineral: { lo: "ແຮ່ເຫຼັກ", en: "Iron Ore" },
    weight: 2200,
    arrival: "2026-03-06",
    dispatch: "2026-03-10",
    days: 4,
  },
  {
    id: "LOT-2026-0415",
    mineral: { lo: "ຖ່ານຫີນ", en: "Coal" },
    weight: 1800,
    arrival: "2026-03-08",
    dispatch: "2026-03-13",
    days: 2,
  },
  {
    id: "LOT-2026-0416",
    mineral: { lo: "ບັອກໄຊ", en: "Bauxite" },
    weight: 950,
    arrival: "2026-03-04",
    dispatch: "2026-03-10",
    days: 6,
  },
  {
    id: "LOT-2026-0417",
    mineral: { lo: "ສັງກະສີ", en: "Zinc" },
    weight: 340,
    arrival: "2026-03-09",
    dispatch: "2026-03-14",
    days: 1,
  },
  {
    id: "LOT-2026-0418",
    mineral: { lo: "ດີບຸກ", en: "Tin" },
    weight: 180,
    arrival: "2026-03-03",
    dispatch: "2026-03-10",
    days: 7,
  },
  {
    id: "LOT-2026-0419",
    mineral: { lo: "ທອງຄຳ", en: "Gold" },
    weight: 18.2,
    arrival: "2026-03-09",
    dispatch: "2026-03-15",
    days: 1,
  },
];

const dailyMovement = [
  { day: { lo: "04 ມີ.ນ.", en: "Mar 04" }, incoming: 3200, outgoing: 2800 },
  { day: { lo: "05 ມີ.ນ.", en: "Mar 05" }, incoming: 4100, outgoing: 3500 },
  { day: { lo: "06 ມີ.ນ.", en: "Mar 06" }, incoming: 2800, outgoing: 4200 },
  { day: { lo: "07 ມີ.ນ.", en: "Mar 07" }, incoming: 5200, outgoing: 3100 },
  { day: { lo: "08 ມີ.ນ.", en: "Mar 08" }, incoming: 3800, outgoing: 4500 },
  { day: { lo: "09 ມີ.ນ.", en: "Mar 09" }, incoming: 4600, outgoing: 3900 },
  { day: { lo: "10 ມີ.ນ.", en: "Mar 10" }, incoming: 3500, outgoing: 2600 },
];

export function MineralStockPage() {
  const [pg1, setPg1] = useState(1);
  const [pg2, setPg2] = useState(1);

  const { language } = useLanguage();

  const totalStaged = stagedByMineral.reduce((sum, m) => sum + m.value, 0);

  const statCards = [
    {
      id: "total-staged",
      label: t(labels.totalStaged, language),
      value: totalStaged.toLocaleString(),
      sub: t(labels.tons, language),
      icon: PackageIcon,
      color: "bg-[#eef2ff]",
      iconColor: "text-[#4f46e5]",
    },
    {
      id: "awaiting",
      label: t(labels.awaitingTransport, language),
      value: pendingLots.length.toString(),
      sub: t(labels.lots, language),
      icon: ClockIcon,
      color: "bg-[#fff7ed]",
      iconColor: "text-[#d97706]",
    },
    {
      id: "dispatched",
      label: t(labels.dispatchedToday, language),
      value: "2,600",
      sub: t(labels.tons, language),
      icon: TruckIcon,
      color: "bg-[#f0fdf4]",
      iconColor: "text-[#16a34a]",
    },
    {
      id: "yards",
      label: t(labels.stagingYards, language),
      value: yardData.length.toString(),
      sub: t(labels.active, language),
      icon: WarehouseIcon,
      color: "bg-[#eef2ff]",
      iconColor: "text-[#4f46e5]",
    },
  ];

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="mineral-stock-page"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-stock"
        >
          <span>{t(labels.breadcrumbHome, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{t(labels.breadcrumbProduction, language)}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {t(labels.breadcrumbPage, language)}
          </span>
        </nav>

        <h1
          className="text-2xl font-bold text-[#1e293b] dark:text-white"
          data-testid="text-page-title"
        >
          {t(labels.pageTitle, language)}
        </h1>
        <p className="text-sm text-[#64748b] mt-0.5 ">
          {t(labels.pageDesc, language)}
        </p>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((card) => (
            <Card
              key={card.id}
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
              data-testid={`card-stat-${card.id}`}
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                    {card.label}
                  </p>
                  <p className="text-2xl font-bold text-[#1e293b] dark:text-white">
                    {card.value}
                  </p>
                  <p className="text-xs text-[#94a3b8]">{card.sub}</p>
                </div>
                <div className={`p-3 rounded-md ${card.color}`}>
                  <card.icon className={`w-5 h-5 ${card.iconColor}`} />
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-staged-by-mineral"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {t(labels.stagedByMineral, language)}
            </h3>
            <div className="flex items-center gap-6">
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={stagedByMineral.map((m) => ({
                      name: t(m.name, language),
                      value: m.value,
                      color: m.color,
                    }))}
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    innerRadius={50}
                    dataKey="value"
                    paddingAngle={2}
                  >
                    {stagedByMineral.map((m, i) => (
                      <Cell key={i} fill={m.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: number) =>
                      `${val.toLocaleString()} ${t(labels.tons, language)}`
                    }
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
              {stagedByMineral.map((m, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: m.color }}
                  />
                  <span className="text-xs text-[#64748b] dark:text-[#94a3b8] truncate">
                    {t(m.name, language)}
                  </span>
                </div>
              ))}
            </div>
          </Card>

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-daily-movement"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {t(labels.dailyMovement, language)}
            </h3>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart
                data={dailyMovement.map((d) => ({
                  day: t(d.day, language),
                  [t(labels.incoming, language)]: d.incoming,
                  [t(labels.outgoing, language)]: d.outgoing,
                }))}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey={t(labels.incoming, language)}
                  fill="#4f46e5"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey={t(labels.outgoing, language)}
                  fill="#f59e0b"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="table-yard-status"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {t(labels.stagingYardStatus, language)}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155]">
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium">
                    {t(labels.yardName, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium">
                    {t(labels.location, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] font-medium">
                    {t(labels.capacity, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] font-medium">
                    {t(labels.currentLoad, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium w-40">
                    {t(labels.utilization, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium">
                    {t(labels.status, language)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {yardData.slice((pg1 - 1) * 10, pg1 * 10).map((yard) => {
                  const pct = Math.round((yard.current / yard.capacity) * 100);
                  return (
                    <tr
                      key={yard.id}
                      className="border-b border-[#f1f5f9] dark:border-[#1e293b]"
                      data-testid={`row-yard-${yard.id}`}
                    >
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <WarehouseIcon className="w-4 h-4 text-[#4f46e5] shrink-0" />
                          <span className="text-[#1e293b] dark:text-white font-medium">
                            {t(yard.name, language)}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5">
                          <MapPinIcon className="w-3.5 h-3.5 text-[#94a3b8] shrink-0" />
                          <span className="text-[#64748b] dark:text-[#94a3b8]">
                            {t(yard.location, language)}
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right text-[#64748b] dark:text-[#94a3b8]">
                        {yard.capacity.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-right font-medium text-[#1e293b] dark:text-white">
                        {yard.current.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-2">
                          <Progress value={pct} className="h-2 flex-1" />
                          <span className="text-xs font-medium text-[#64748b] w-10 text-right">
                            {pct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <Badge
                          variant={
                            yard.status === "available"
                              ? "default"
                              : yard.status === "nearFull"
                                ? "secondary"
                                : "destructive"
                          }
                        >
                          {yard.status === "available"
                            ? t(labels.available, language)
                            : yard.status === "nearFull"
                              ? t(labels.nearFull, language)
                              : t(labels.full, language)}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="table-pending-lots"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {t(labels.pendingLots, language)}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155]">
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium">
                    {t(labels.lotId, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium">
                    {t(labels.mineral, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] font-medium">
                    {t(labels.weight, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium">
                    {t(labels.arrivalDate, language)}
                  </th>
                  <th className="text-left py-2 px-3 text-[#64748b] font-medium">
                    {t(labels.scheduledDispatch, language)}
                  </th>
                  <th className="text-right py-2 px-3 text-[#64748b] font-medium">
                    {t(labels.waitingDays, language)}
                  </th>
                </tr>
              </thead>
              <tbody>
                {pendingLots.slice((pg2 - 1) * 10, pg2 * 10).map((lot) => (
                  <tr
                    key={lot.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b]"
                    data-testid={`row-lot-${lot.id}`}
                  >
                    <td className="py-2.5 px-3 text-[#1e293b] dark:text-white font-mono text-xs">
                      {lot.id}
                    </td>
                    <td className="py-2.5 px-3 text-[#64748b] dark:text-[#94a3b8]">
                      {t(lot.mineral, language)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-medium text-[#1e293b] dark:text-white">
                      {lot.weight.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <ArrowDownIcon className="w-3.5 h-3.5 text-[#16a34a]" />
                        <span className="text-[#64748b] dark:text-[#94a3b8]">
                          {lot.arrival}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <ArrowUpIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                        <span className="text-[#64748b] dark:text-[#94a3b8]">
                          {lot.dispatch}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <Badge
                        variant={
                          lot.days >= 5
                            ? "destructive"
                            : lot.days >= 3
                              ? "secondary"
                              : "outline"
                        }
                      >
                        {lot.days} {language === "lo" ? "ມື້" : "days"}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
