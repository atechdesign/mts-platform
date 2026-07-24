import { useState, useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  LayoutDashboardIcon,
  DollarSignIcon,
  TruckIcon,
  GaugeIcon,
  BuildingIcon,
  FileTextIcon,
  ClipboardCheckIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  BrainCircuitIcon,
  QrCodeIcon,
  LockIcon,
  CheckCircle2Icon,
  XCircleIcon,
  ClockIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  BarChart3Icon,
  UsersIcon,
  SearchIcon,
  ChevronRightIcon,
  ArrowUpRightIcon,
  BadgeAlertIcon,
  ReceiptIcon,
  LandmarkIcon,
  CalendarIcon,
  RefreshCwIcon,
  PackageIcon,
  MapPinIcon,
  StarIcon,
  CreditCardIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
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
  AreaChart,
  Area,
  LineChart,
  Line,
} from "recharts";
import { useLanguage } from "@/lib/useLanguage";
import { formatNumber } from "@/lib/utils";


type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);

const COLORS = [
  "#4f46e5",
  "#7c3aed",
  "#0284c7",
  "#059669",
  "#d97706",
  "#db2777",
  "#ea580c",
  "#0891b2",
];

const MODULES = [
  {
    id: "dashboard",
    icon: LayoutDashboardIcon,
    lo: "Dashboard",
    en: "Dashboard",
    color: "#4f46e5",
  },
  {
    id: "revenue",
    icon: DollarSignIcon,
    lo: "ລາຍຮັບລັດ",
    en: "State Revenue",
    color: "#7c3aed",
  },
  {
    id: "quota",
    icon: GaugeIcon,
    lo: "ໂຄຕ້າ",
    en: "Quota Mgmt",
    color: "#0284c7",
  },
  {
    id: "movement",
    icon: TruckIcon,
    lo: "ອະນຸຍາດຂົນສົ່ງ",
    en: "Movement Auth",
    color: "#059669",
  },
  {
    id: "certificate",
    icon: QrCodeIcon,
    lo: "ໃບຢັ້ງຢືນ",
    en: "Certificates",
    color: "#d97706",
  },
  {
    id: "enforcement",
    icon: ShieldCheckIcon,
    lo: "ບັງຄັບໃຊ້",
    en: "Enforcement",
    color: "#db2777",
  },
  {
    id: "companies",
    icon: BuildingIcon,
    lo: "ຕິດຕາມບໍລິສັດ",
    en: "Company Monitor",
    color: "#ea580c",
  },
  {
    id: "analytics",
    icon: BrainCircuitIcon,
    lo: "ວິເຄາະຄວາມສ່ຽງ",
    en: "Analytics & Risk",
    color: "#0891b2",
  },
];

const revenueMonthly = [
  { month: "ຕ.ລ", concession: 4200, land: 1100, forest: 800, deposit: 600 },
  { month: "ພ.ຈ", concession: 4800, land: 1200, forest: 850, deposit: 650 },
  { month: "ທ.ວ", concession: 5100, land: 1300, forest: 900, deposit: 700 },
  { month: "ມ.ກ", concession: 4600, land: 1150, forest: 820, deposit: 620 },
  { month: "ກ.ພ", concession: 4900, land: 1250, forest: 870, deposit: 680 },
  { month: "ມ.ນ", concession: 5400, land: 1380, forest: 950, deposit: 750 },
];

const quotaData = [
  { name: "ຄຳ", quota: 120, used: 98, unit: "ໂຕນ" },
  { name: "ທອງແດງ", quota: 80, used: 65, unit: "ໂຕນ" },
  { name: "ດີບຸກ", quota: 45, used: 38, unit: "ໂຕນ" },
  { name: "ທາດເຫຼັກ", quota: 200, used: 142, unit: "ໂຕນ" },
  { name: "ຕາເວັນ", quota: 30, used: 18, unit: "ໂຕນ" },
];

const transportPie = [
  { name: "ອະນຸມັດ", value: 142, color: "#059669" },
  { name: "ລໍຖ້າ", value: 38, color: "#d97706" },
  { name: "ປະຕິເສດ", value: 12, color: "#ef4444" },
];

const companies = [
  {
    id: "C001",
    name: "ບໍລິສັດ ລາວທອງ ຈຳກັດ",
    type: "ຄຳ",
    status: "active",
    quota: 82,
    payment: "ຊຳລະແລ້ວ",
    risk: "low",
  },
  {
    id: "C002",
    name: "ບໍລິສັດ ພູເບັ້ຍ ມາຍນິງ",
    type: "ທອງແດງ",
    status: "active",
    quota: 91,
    payment: "ຄ້າງ",
    risk: "high",
  },
  {
    id: "C003",
    name: "ບໍລິສັດ ລາວ ມິເນີຣ",
    type: "ດີບຸກ",
    status: "active",
    quota: 67,
    payment: "ຊຳລະແລ້ວ",
    risk: "low",
  },
  {
    id: "C004",
    name: "ບໍລິສັດ ອາຊຽນ ມາຍນິງ",
    type: "ທາດເຫຼັກ",
    status: "suspended",
    quota: 0,
    payment: "ຄ້າງ",
    risk: "high",
  },
  {
    id: "C005",
    name: "ບໍລິສັດ ສີທອງ ມາຍນິງ",
    type: "ຄຳ",
    status: "active",
    quota: 55,
    payment: "ຊຳລະແລ້ວ",
    risk: "medium",
  },
  {
    id: "C006",
    name: "ບໍລິສັດ ຄຳຄູນ ໂກລ",
    type: "ຄຳ",
    status: "active",
    quota: 78,
    payment: "ຊຳລະແລ້ວ",
    risk: "low",
  },
];

const riskAlerts = [
  {
    id: 1,
    company: "ບໍລິສັດ ພູເບັ້ຍ ມາຍນິງ",
    type: "quota",
    lo: "ຂົນແຮ່ເກີນໂຄຕ້າ 12%",
    en: "Quota exceeded by 12%",
    severity: "high",
  },
  {
    id: 2,
    company: "ບໍລິສັດ ອາຊຽນ ມາຍນິງ",
    type: "payment",
    lo: "ຄ້າງຊຳລະ 3 ເດືອນ",
    en: "3 months overdue payment",
    severity: "high",
  },
  {
    id: 3,
    company: "ບໍລິສັດ ສີທອງ ມາຍນິງ",
    type: "transport",
    lo: "ເສັ້ນທາງຜິດປົກກະຕິ",
    en: "Abnormal transport route",
    severity: "medium",
  },
  {
    id: 4,
    company: "ບໍລິສັດ ລາວ ມິເນີຣ",
    type: "revenue",
    lo: "ລາຍຮັບຕ່ຳກ່ວາຄາດ 8%",
    en: "Revenue 8% below forecast",
    severity: "low",
  },
];

const permits = [
  {
    id: "P2026-0041",
    company: "ບໍລິສັດ ລາວທອງ",
    mineral: "ຄຳ",
    weight: "42t",
    route: "ວຽງຈັນ → ສະຫວັນ",
    status: "approved",
    date: "15/03/2026",
  },
  {
    id: "P2026-0042",
    company: "ບໍລິສັດ ພູເບັ້ຍ",
    mineral: "ທອງແດງ",
    weight: "28t",
    route: "ຫຼວງພຣະບາງ → ວຽງຈັນ",
    status: "pending",
    date: "15/03/2026",
  },
  {
    id: "P2026-0043",
    company: "ບໍລິສັດ ລາວ ມິເນີຣ",
    mineral: "ດີບຸກ",
    weight: "15t",
    route: "ສາວັນນະເຂດ → ດ່ານສາກົນ",
    status: "approved",
    date: "14/03/2026",
  },
  {
    id: "P2026-0044",
    company: "ບໍລິສັດ ຄຳຄູນ",
    mineral: "ຄຳ",
    weight: "35t",
    route: "ຜົ້ງສາລີ → ວຽງຈັນ",
    status: "rejected",
    date: "14/03/2026",
  },
];

const certs = [
  {
    id: "CERT-2026-0089",
    company: "ບໍລິສັດ ລາວທອງ",
    type: "ໃບຢັ້ງຢືນຄຸນນະພາບ",
    issued: "10/03/2026",
    expiry: "10/03/2027",
    status: "valid",
  },
  {
    id: "CERT-2026-0088",
    company: "ບໍລິສັດ ລາວ ມິເນີຣ",
    type: "ໃບຢັ້ງຢືນການດຳເນີນງານ",
    issued: "08/03/2026",
    expiry: "08/03/2027",
    status: "valid",
  },
  {
    id: "CERT-2026-0072",
    company: "ບໍລິສັດ ສີທອງ",
    type: "ໃບອະນຸຍາດຊັ້ນ 2",
    issued: "15/01/2026",
    expiry: "15/01/2027",
    status: "expiring",
  },
  {
    id: "CERT-2025-0055",
    company: "ບໍລິສັດ ອາຊຽນ",
    type: "ໃບຢັ້ງຢືນການດຳເນີນງານ",
    issued: "10/11/2025",
    expiry: "01/03/2026",
    status: "expired",
  },
];

const riskTimeline = [
  { month: "ຕ.ລ", quota: 2, revenue: 1, transport: 3 },
  { month: "ພ.ຈ", quota: 1, revenue: 2, transport: 2 },
  { month: "ທ.ວ", quota: 3, revenue: 1, transport: 1 },
  { month: "ມ.ກ", quota: 2, revenue: 3, transport: 4 },
  { month: "ກ.ພ", quota: 1, revenue: 2, transport: 2 },
  { month: "ມ.ນ", quota: 4, revenue: 1, transport: 3 },
];

function StatCard({
  icon: Icon,
  lo,
  en,
  value,
  sub,
  color,
  lang,
}: {
  icon: any;
  lo: string;
  en: string;
  value: string;
  sub?: string;
  color: string;
  lang: Lang;
}) {
  return (
    <div className="bg-white dark:bg-[#16192a] rounded-2xl p-4 border border-[#e2e8f0] dark:border-[#2d3348] flex items-start gap-3">
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: `${color}18` }}
      >
        <Icon className="w-5 h-5" style={{ color }} />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] text-[#64748b]  leading-tight">
          {lang === "lo" ? lo : en}
        </p>
        <p className="text-[20px] font-bold text-[#1e293b] dark:text-white leading-tight mt-0.5">
          {value}
        </p>
        {sub && <p className="text-[11px] text-[#94a3b8] mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function SectionTitle({
  lo,
  en,
  lang,
}: {
  lo: string;
  en: string;
  lang: Lang;
}) {
  return (
    <h3 className="text-[13px] font-semibold text-[#312e81] dark:text-[#a5b4fc]  mb-3">
      {lang === "lo" ? lo : en}
    </h3>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    active: {
      label: "ດຳເນີນການ",
      cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    },
    suspended: {
      label: "ໂຕ້ຢ້ານ",
      cls: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    },
    approved: {
      label: "ອະນຸມັດ",
      cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    },
    pending: {
      label: "ລໍຖ້າ",
      cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    },
    rejected: {
      label: "ປະຕິເສດ",
      cls: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    },
    valid: {
      label: "ໃຊ້ໄດ້",
      cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    },
    expiring: {
      label: "ໃກ້ໝົດ",
      cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    },
    expired: {
      label: "ໝົດອາຍຸ",
      cls: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    },
    low: { label: "ຕ່ຳ", cls: "bg-emerald-100 text-emerald-700" },
    medium: { label: "ກາງ", cls: "bg-amber-100 text-amber-700" },
    high: { label: "ສູງ", cls: "bg-red-100 text-red-700" },
  };
  const v = map[status] || {
    label: status,
    cls: "bg-slate-100 text-slate-700",
  };
  return (
    <span
      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${v.cls}`}
    >
      {v.label}
    </span>
  );
}

/* ---- Module Panels ---- */
function DashboardModule({ lang }: { lang: Lang }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          icon={TruckIcon}
          lo="ປະລິມານຂົນສົ່ງ"
          en="Mineral Moved"
          value="4,820t"
          sub="ເດືອນນີ້"
          color="#4f46e5"
          lang={lang}
        />
        <StatCard
          icon={DollarSignIcon}
          lo="ລາຍຮັບລັດ"
          en="State Revenue"
          value="₭ 48.2B"
          sub="+9.4% vs ເດືອນກ່ອນ"
          color="#7c3aed"
          lang={lang}
        />
        <StatCard
          icon={GaugeIcon}
          lo="ການໃຊ້ໂຄຕ້າ"
          en="Quota Used"
          value="78.4%"
          sub="ຂອງໂຄຕ້າທັງໝົດ"
          color="#0284c7"
          lang={lang}
        />
        <StatCard
          icon={BuildingIcon}
          lo="ບໍລິສັດດຳເນີນການ"
          en="Active Companies"
          value="24"
          sub="ຈາກ 28 ທັງໝົດ"
          color="#059669"
          lang={lang}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#16192a] rounded-2xl p-4 border border-[#e2e8f0] dark:border-[#2d3348]">
          <SectionTitle
            lo="ລາຍຮັບລວມ (ລ້ານກີບ)"
            en="Total Revenue (Millions LAK)"
            lang={lang}
          />
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={revenueMonthly}>
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Area
                type="monotone"
                dataKey="concession"
                stroke="#4f46e5"
                fill="url(#areaGrad)"
                name="ສຳປະທານ"
              />
              <Area
                type="monotone"
                dataKey="land"
                stroke="#7c3aed"
                fill="transparent"
                name="ທີ່ດິນ"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white dark:bg-[#16192a] rounded-2xl p-4 border border-[#e2e8f0] dark:border-[#2d3348]">
          <SectionTitle
            lo="ການອະນຸຍາດຂົນສົ່ງ"
            en="Transport Permits"
            lang={lang}
          />
          <div className="flex items-center justify-center">
            <PieChart width={160} height={160}>
              <Pie
                data={transportPie}
                cx={75}
                cy={75}
                innerRadius={40}
                outerRadius={70}
                dataKey="value"
              >
                {transportPie.map((e, i) => (
                  <Cell key={i} fill={e.color} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
            <div className="flex flex-col gap-2 ml-4">
              {transportPie.map((e) => (
                <div key={e.name} className="flex items-center gap-2">
                  <div
                    className="w-3 h-3 rounded-full"
                    style={{ background: e.color }}
                  />
                  <span className="text-[12px] text-[#64748b] ">
                    {e.name} <strong>{e.value}</strong>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="bg-white dark:bg-[#16192a] rounded-2xl p-4 border border-[#e2e8f0] dark:border-[#2d3348]">
        <SectionTitle
          lo="ການໃຊ້ໂຄຕ້າລາຍແຮ່ທາດ"
          en="Quota Utilization by Mineral"
          lang={lang}
        />
        {quotaData.map((q) => (
          <div key={q.name} className="mb-3">
            <div className="flex justify-between text-[12px] mb-1">
              <span className="font-medium text-[#1e293b] dark:text-white">
                {q.name}
              </span>
              <span className="text-[#64748b]">
                {formatNumber(q.used)}/{formatNumber(q.quota)} {q.unit}
              </span>
            </div>
            <Progress value={(q.used / q.quota) * 100} className="h-2" />
          </div>
        ))}
      </div>
    </div>
  );
}

function RevenueModule({ lang }: { lang: Lang }) {
  const payments = [
    {
      company: "ບໍລິສັດ ລາວທອງ",
      concession: 8400,
      land: 1200,
      forest: 600,
      deposit: 500,
      status: "paid",
    },
    {
      company: "ບໍລິສັດ ພູເບັ້ຍ",
      concession: 6200,
      land: 900,
      forest: 400,
      deposit: 400,
      status: "overdue",
    },
    {
      company: "ບໍລິສັດ ລາວ ມິເນີຣ",
      concession: 4800,
      land: 700,
      forest: 300,
      deposit: 350,
      status: "paid",
    },
    {
      company: "ບໍລິສັດ ສີທອງ",
      concession: 5100,
      land: 800,
      forest: 350,
      deposit: 380,
      status: "partial",
    },
    {
      company: "ບໍລິສັດ ຄຳຄູນ ໂກລ",
      concession: 7200,
      land: 1100,
      forest: 500,
      deposit: 460,
      status: "paid",
    },
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <StatCard
          icon={DollarSignIcon}
          lo="ລາຍຮັບຊຳລະແລ້ວ"
          en="Revenue Collected"
          value="₭ 38.6B"
          sub="+11.2%"
          color="#7c3aed"
          lang={lang}
        />
        <StatCard
          icon={AlertTriangleIcon}
          lo="ຄ້າງຊຳລະ"
          en="Overdue"
          value="₭ 9.6B"
          sub="4 ບໍລິສັດ"
          color="#ef4444"
          lang={lang}
        />
        <StatCard
          icon={BuildingIcon}
          lo="ຊຳລະຄົບ"
          en="Fully Paid"
          value="18"
          sub="ບໍລິສັດ"
          color="#059669"
          lang={lang}
        />
      </div>
      <div className="bg-white dark:bg-[#16192a] rounded-2xl p-4 border border-[#e2e8f0] dark:border-[#2d3348]">
        <SectionTitle
          lo="ລາຍລະອຽດການຊຳລະລາຍເດືອນ (ລ້ານກີບ)"
          en="Monthly Payment Details (Million LAK)"
          lang={lang}
        />
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={revenueMonthly}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="month" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            <Bar
              dataKey="concession"
              name="ສຳປະທານ"
              fill="#4f46e5"
              radius={[3, 3, 0, 0]}
            />
            <Bar
              dataKey="land"
              name="ທີ່ດິນ"
              fill="#7c3aed"
              radius={[3, 3, 0, 0]}
            />
            <Bar
              dataKey="forest"
              name="ປ່າໄມ້"
              fill="#059669"
              radius={[3, 3, 0, 0]}
            />
            <Bar
              dataKey="deposit"
              name="ເງິນປະກັນ"
              fill="#d97706"
              radius={[3, 3, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="bg-white dark:bg-[#16192a] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
        <div className="p-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
          <SectionTitle
            lo="ການຊຳລະຂອງແຕ່ລະບໍລິສັດ (ລ້ານກີບ)"
            en="Per-Company Payments (M LAK)"
            lang={lang}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-[#f8fafc] dark:bg-[#1e2235]">
              <tr>
                {[
                  "ລຳດັບ",
                  "ບໍລິສັດ",
                  "ສຳປະທານ",
                  "ທີ່ດິນ",
                  "ປ່າໄມ້",
                  "ປະກັນ",
                  "ສະຖານະ",
                  "ຈັດການ",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-3 py-2 text-left text-[#64748b] font-semibold"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {payments.map((p, i) => (
                <tr
                  key={i}
                  className="border-t border-[#f1f5f9] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#1a1d2e]"
                >
                  <td className="px-3 py-2 text-[#94a3b8]">{i + 1}</td>
                  <td className="px-3 py-2 font-medium text-[#1e293b] dark:text-white">
                    {p.company}
                  </td>
                  <td className="px-3 py-2 text-[#64748b]">
                    {p.concession.toLocaleString()}
                  </td>
                  <td className="px-3 py-2 text-[#64748b]">
                    {p.land.toLocaleString()}
                  </td>
                  <td className="px-3 py-2 text-[#64748b]">
                    {p.forest.toLocaleString()}
                  </td>
                  <td className="px-3 py-2 text-[#64748b]">
                    {p.deposit.toLocaleString()}
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge
                      status={
                        p.status === "paid"
                          ? "approved"
                          : p.status === "overdue"
                            ? "rejected"
                            : "pending"
                      }
                    />
                  </td>
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-0.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded text-[11px] gap-0.5"
                      >
                        <EyeIcon className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#64748b] hover:bg-[#f1f5f9] rounded text-[11px] gap-0.5"
                      >
                        <PencilIcon className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#ef4444] hover:bg-[#fef2f2] rounded text-[11px] gap-0.5"
                      >
                        <Trash2Icon className="w-3 h-3" />
                      </Button>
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
}

function QuotaModule({ lang }: { lang: Lang }) {
  const quarterly = [
    {
      company: "ບໍລິສັດ ລາວທອງ",
      mineral: "ຄຳ",
      annual: 120,
      q1: 30,
      q2: 32,
      q3: 28,
      q4: 30,
      used: 98,
    },
    {
      company: "ບໍລິສັດ ພູເບັ້ຍ",
      mineral: "ທອງແດງ",
      annual: 80,
      q1: 20,
      q2: 22,
      q3: 18,
      q4: 20,
      used: 87,
    },
    {
      company: "ບໍລິສັດ ລາວ ມິເນີຣ",
      mineral: "ດີບຸກ",
      annual: 45,
      q1: 11,
      q2: 12,
      q3: 10,
      q4: 12,
      used: 38,
    },
    {
      company: "ບໍລິສັດ ສີທອງ",
      mineral: "ຄຳ",
      annual: 90,
      q1: 22,
      q2: 24,
      q3: 20,
      q4: 24,
      used: 62,
    },
    {
      company: "ບໍລິສັດ ຄຳຄູນ",
      mineral: "ຄຳ",
      annual: 60,
      q1: 15,
      q2: 16,
      q3: 14,
      q4: 15,
      used: 48,
    },
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          icon={GaugeIcon}
          lo="ໂຄຕ້າທັງໝົດ"
          en="Total Quota"
          value="395t"
          sub="ລາຍປີ"
          color="#0284c7"
          lang={lang}
        />
        <StatCard
          icon={TrendingUpIcon}
          lo="ໃຊ້ໄປ"
          en="Used"
          value="333t"
          sub="84.3%"
          color="#7c3aed"
          lang={lang}
        />
        <StatCard
          icon={ReceiptIcon}
          lo="ຄຳຮ້ອງລໍຖ້າ"
          en="Pending Req."
          value="7"
          sub="ຄຳຮ້ອງ"
          color="#d97706"
          lang={lang}
        />
        <StatCard
          icon={AlertTriangleIcon}
          lo="ເກີນໂຄຕ້າ"
          en="Over Quota"
          value="2"
          sub="ບໍລິສັດ"
          color="#ef4444"
          lang={lang}
        />
      </div>
      <div className="bg-white dark:bg-[#16192a] rounded-2xl p-4 border border-[#e2e8f0] dark:border-[#2d3348]">
        <SectionTitle
          lo="ການໃຊ້ໂຄຕ້າ vs ທີ່ອະນຸມັດ (ໂຕນ)"
          en="Quota Used vs Approved (tons)"
          lang={lang}
        />
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={quotaData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Legend />
            <Bar
              dataKey="quota"
              name="ໂຄຕ້າ"
              fill="#e0e7ff"
              radius={[3, 3, 0, 0]}
            />
            <Bar
              dataKey="used"
              name="ໃຊ້ໄປ"
              fill="#4f46e5"
              radius={[3, 3, 0, 0]}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="bg-white dark:bg-[#16192a] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
        <div className="p-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
          <SectionTitle
            lo="ໂຄຕ້າລາຍໄຕມາດ"
            en="Quarterly Quota Breakdown"
            lang={lang}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-[#f8fafc] dark:bg-[#1e2235]">
              <tr>
                {[
                  "ລຳດັບ",
                  "ບໍລິສັດ",
                  "ແຮ່ທາດ",
                  "ລາຍປີ",
                  "Q1",
                  "Q2",
                  "Q3",
                  "Q4",
                  "ໃຊ້ໄປ",
                  "%",
                  "ຈັດການ",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-3 py-2 text-left text-[#64748b] font-semibold"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {quarterly.map((q, i) => {
                const pct = Math.round((q.used / q.annual) * 100);
                return (
                  <tr
                    key={i}
                    className="border-t border-[#f1f5f9] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#1a1d2e]"
                  >
                    <td className="px-3 py-2 text-[#94a3b8]">{i + 1}</td>
                    <td className="px-3 py-2 font-medium text-[#1e293b] dark:text-white">
                      {q.company}
                    </td>
                    <td className="px-3 py-2 text-[#64748b]">{q.mineral}</td>
                    <td className="px-3 py-2 text-[#64748b]">{q.annual}t</td>
                    <td className="px-3 py-2 text-[#64748b]">{q.q1}t</td>
                    <td className="px-3 py-2 text-[#64748b]">{q.q2}t</td>
                    <td className="px-3 py-2 text-[#64748b]">{q.q3}t</td>
                    <td className="px-3 py-2 text-[#64748b]">{q.q4}t</td>
                    <td className="px-3 py-2 font-semibold text-[#1e293b] dark:text-white">
                      {formatNumber(q.used)}t
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`text-[11px] font-bold ${pct > 90 ? "text-red-600" : pct > 70 ? "text-amber-600" : "text-emerald-600"}`}
                      >
                        {pct}%
                      </span>
                    </td>
                    <td className="px-3 py-1.5">
                      <div className="flex items-center gap-0.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 px-1.5 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded"
                        >
                          <EyeIcon className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 px-1.5 text-[#64748b] hover:bg-[#f1f5f9] rounded"
                        >
                          <PencilIcon className="w-3 h-3" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 px-1.5 text-[#ef4444] hover:bg-[#fef2f2] rounded"
                        >
                          <Trash2Icon className="w-3 h-3" />
                        </Button>
                      </div>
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
}

function MovementModule({ lang }: { lang: Lang }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          icon={TruckIcon}
          lo="ໃບອະນຸຍາດທັງໝົດ"
          en="Total Permits"
          value="192"
          sub="ເດືອນນີ້"
          color="#059669"
          lang={lang}
        />
        <StatCard
          icon={CheckCircle2Icon}
          lo="ອະນຸມັດ"
          en="Approved"
          value="142"
          sub="73.9%"
          color="#059669"
          lang={lang}
        />
        <StatCard
          icon={ClockIcon}
          lo="ລໍຖ້າ"
          en="Pending"
          value="38"
          sub="19.8%"
          color="#d97706"
          lang={lang}
        />
        <StatCard
          icon={XCircleIcon}
          lo="ປະຕິເສດ"
          en="Rejected"
          value="12"
          sub="6.3%"
          color="#ef4444"
          lang={lang}
        />
      </div>
      <div className="bg-white dark:bg-[#16192a] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
        <div className="px-4 pt-4 pb-2">
          <SectionTitle
            lo="ຄຳຮ້ອງຂໍໃບອະນຸຍາດຂົນສົ່ງ"
            en="Transport Permit Applications"
            lang={lang}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-[#f8fafc] dark:bg-[#1e2235]">
              <tr>
                {[
                  "ລຳດັບ",
                  "ລະຫັດ",
                  "ບໍລິສັດ",
                  "ແຮ່ທາດ",
                  "ນ້ຳໜັກ",
                  "ເສັ້ນທາງ",
                  "ສະຖານະ",
                  "ວັນທີ",
                  "ຈັດການ",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-3 py-2 text-left text-[#64748b] font-semibold"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {permits.map((p, i) => (
                <tr
                  key={i}
                  className="border-t border-[#f1f5f9] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#1a1d2e]"
                >
                  <td className="px-3 py-2 text-[#94a3b8]">{i + 1}</td>
                  <td className="px-3 py-2 font-mono text-[#4f46e5]">{p.id}</td>
                  <td className="px-3 py-2 font-medium text-[#1e293b] dark:text-white">
                    {p.company}
                  </td>
                  <td className="px-3 py-2 text-[#64748b]">{p.mineral}</td>
                  <td className="px-3 py-2 text-[#64748b]">{formatNumber(p.weight)}</td>
                  <td className="px-3 py-2 text-[#64748b]">{p.route}</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={p.status} />
                  </td>
                  <td className="px-3 py-2 text-[#94a3b8]">{p.date}</td>
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-0.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded"
                      >
                        <EyeIcon className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#64748b] hover:bg-[#f1f5f9] rounded"
                      >
                        <PencilIcon className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#ef4444] hover:bg-[#fef2f2] rounded"
                      >
                        <Trash2Icon className="w-3 h-3" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="bg-white dark:bg-[#16192a] rounded-2xl p-4 border border-[#e2e8f0] dark:border-[#2d3348]">
        <SectionTitle
          lo="ການຕິດຕາມລົດ (GPS Live)"
          en="Vehicle Tracking (GPS Live)"
          lang={lang}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            {
              plate: "ປທ-1234",
              mineral: "ຄຳ 42t",
              from: "ວຽງຈັນ",
              to: "ດ່ານສາກົນ",
              pct: 65,
              status: "moving",
            },
            {
              plate: "ກພ-5678",
              mineral: "ທອງແດງ 28t",
              from: "ຫຼວງພຣະບາງ",
              to: "ວຽງຈັນ",
              pct: 40,
              status: "moving",
            },
            {
              plate: "ຊທ-9012",
              mineral: "ດີບຸກ 15t",
              from: "ສາວັນ",
              to: "ດ່ານ",
              pct: 88,
              status: "nearly",
            },
            {
              plate: "ບທ-3456",
              mineral: "ຄຳ 35t",
              from: "ຜົ້ງສາລີ",
              to: "ວຽງຈັນ",
              pct: 20,
              status: "moving",
            },
          ].map((v) => (
            <div
              key={v.plate}
              className="flex items-center gap-3 p-3 rounded-xl bg-[#f8fafc] dark:bg-[#1a1d2e]"
            >
              <TruckIcon className="w-8 h-8 text-[#4f46e5] shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex justify-between text-[12px] mb-1">
                  <span className="font-bold text-[#1e293b] dark:text-white">
                    {v.plate}
                  </span>
                  <span className="text-[#64748b]">{v.mineral}</span>
                </div>
                <div className="flex justify-between text-[11px] text-[#94a3b8] mb-1.5">
                  <span>
                    {v.from} → {v.to}
                  </span>
                  <span>{v.pct}%</span>
                </div>
                <Progress value={v.pct} className="h-1.5" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CertificateModule({ lang }: { lang: Lang }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          icon={QrCodeIcon}
          lo="ໃບຢັ້ງຢືນທັງໝົດ"
          en="Total Certs"
          value="284"
          sub="ໃຊ້ໄດ້"
          color="#d97706"
          lang={lang}
        />
        <StatCard
          icon={CheckCircle2Icon}
          lo="ໃຊ້ໄດ້"
          en="Valid"
          value="261"
          sub="91.9%"
          color="#059669"
          lang={lang}
        />
        <StatCard
          icon={ClockIcon}
          lo="ໃກ້ໝົດອາຍຸ"
          en="Expiring Soon"
          value="14"
          sub="30 ມື້"
          color="#d97706"
          lang={lang}
        />
        <StatCard
          icon={XCircleIcon}
          lo="ໝົດອາຍຸ"
          en="Expired"
          value="9"
          sub="ຕ້ອງຕໍ່ອາຍຸ"
          color="#ef4444"
          lang={lang}
        />
      </div>
      <div className="bg-white dark:bg-[#16192a] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
        <div className="px-4 pt-4 pb-2">
          <SectionTitle
            lo="ໃບຢັ້ງຢືນລ່າສຸດ"
            en="Recent Certificates"
            lang={lang}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-[#f8fafc] dark:bg-[#1e2235]">
              <tr>
                {[
                  "ລຳດັບ",
                  "ລະຫັດ",
                  "ບໍລິສັດ",
                  "ປະເພດ",
                  "ອອກວັນທີ",
                  "ໝົດວັນທີ",
                  "ສະຖານະ",
                  "ຈັດການ",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-3 py-2 text-left text-[#64748b] font-semibold"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {certs.map((c, i) => (
                <tr
                  key={i}
                  className="border-t border-[#f1f5f9] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#1a1d2e]"
                >
                  <td className="px-3 py-2 text-[#94a3b8]">{i + 1}</td>
                  <td className="px-3 py-2 font-mono text-[#4f46e5]">{c.id}</td>
                  <td className="px-3 py-2 font-medium text-[#1e293b] dark:text-white">
                    {c.company}
                  </td>
                  <td className="px-3 py-2 text-[#64748b]">{c.type}</td>
                  <td className="px-3 py-2 text-[#64748b]">{c.issued}</td>
                  <td className="px-3 py-2 text-[#64748b]">{c.expiry}</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-0.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded"
                      >
                        <EyeIcon className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#64748b] hover:bg-[#f1f5f9] rounded"
                      >
                        <PencilIcon className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#ef4444] hover:bg-[#fef2f2] rounded"
                      >
                        <Trash2Icon className="w-3 h-3" />
                      </Button>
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
}

function EnforcementModule({ lang }: { lang: Lang }) {
  const actions = [
    {
      company: "ບໍລິສັດ ອາຊຽນ ມາຍນິງ",
      action: "lock",
      lo: "ໂຕ້ຢ້ານການດຳເນີນງານ",
      en: "Operations Suspended",
      date: "10/03/2026",
      reason: "ຄ້າງຊຳລະ 3 ເດືອນ",
    },
    {
      company: "ບໍລິສັດ ພູເບັ້ຍ",
      action: "quota",
      lo: "ໂຕ້ຢ້ານຄຳຂໍໂຄຕ້າ",
      en: "Quota Request Blocked",
      date: "12/03/2026",
      reason: "ຂົນເກີນໂຄຕ້າ 12%",
    },
    {
      company: "ບໍລິສັດ ສີທອງ",
      action: "permit",
      lo: "ໂຕ້ຢ້ານອອກໃບອະນຸຍາດ",
      en: "Permit Issuance Blocked",
      date: "14/03/2026",
      reason: "ເອກະສານບໍ່ຄົບ",
    },
  ];
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <StatCard
          icon={LockIcon}
          lo="ໂຕ້ຢ້ານ"
          en="Suspended"
          value="4"
          sub="ບໍລິສັດ"
          color="#ef4444"
          lang={lang}
        />
        <StatCard
          icon={AlertTriangleIcon}
          lo="ສ່ຽງ"
          en="At Risk"
          value="6"
          sub="ຕ້ອງຕິດຕາມ"
          color="#d97706"
          lang={lang}
        />
        <StatCard
          icon={ReceiptIcon}
          lo="ຄ່າປັບໄໝ"
          en="Penalties"
          value="₭ 2.4B"
          sub="ລວມ"
          color="#7c3aed"
          lang={lang}
        />
      </div>
      <div className="bg-white dark:bg-[#16192a] rounded-2xl p-4 border border-[#e2e8f0] dark:border-[#2d3348]">
        <SectionTitle
          lo="ມາດຕະການລ່າສຸດ"
          en="Recent Enforcement Actions"
          lang={lang}
        />
        <div className="flex flex-col gap-3">
          {actions.map((a, i) => (
            <div
              key={i}
              className="flex items-start gap-3 p-3 rounded-xl bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-900/20"
            >
              <LockIcon className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-[13px] font-semibold text-[#1e293b] dark:text-white">
                  {a.company}
                </p>
                <p className="text-[12px] text-[#64748b] ">
                  {lang === "lo" ? a.lo : a.en}
                </p>
                <p className="text-[11px] text-[#94a3b8] mt-0.5">
                  {a.reason} · {a.date}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-white dark:bg-[#16192a] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
        <div className="px-4 pt-4 pb-2">
          <SectionTitle
            lo="ການຕິດຕາມສັນຍາ"
            en="Contract Expiry Monitoring"
            lang={lang}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-[#f8fafc] dark:bg-[#1e2235]">
              <tr>
                {[
                  "ລຳດັບ",
                  "ບໍລິສັດ",
                  "ປະເພດສັນຍາ",
                  "ໝົດອາຍຸ",
                  "ສະຖານະ",
                  "ຈັດການ",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-3 py-2 text-left text-[#64748b] font-semibold"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[
                {
                  company: "ບໍລິສັດ ລາວ ມິເນີຣ",
                  type: "ສຳປະທານຄຳ",
                  expiry: "15/06/2026",
                  status: "expiring",
                },
                {
                  company: "ບໍລິສັດ ສີທອງ",
                  type: "ໃຊ້ທີ່ດິນ",
                  expiry: "30/04/2026",
                  status: "expiring",
                },
                {
                  company: "ບໍລິສັດ ອາຊຽນ",
                  type: "ດຳເນີນງານ",
                  expiry: "01/03/2026",
                  status: "expired",
                },
              ].map((r, i) => (
                <tr
                  key={i}
                  className="border-t border-[#f1f5f9] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#1a1d2e]"
                >
                  <td className="px-3 py-2 text-[#94a3b8]">{i + 1}</td>
                  <td className="px-3 py-2 font-medium text-[#1e293b] dark:text-white">
                    {r.company}
                  </td>
                  <td className="px-3 py-2 text-[#64748b]">{r.type}</td>
                  <td className="px-3 py-2 text-[#64748b]">{r.expiry}</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-0.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded"
                      >
                        <EyeIcon className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#64748b] hover:bg-[#f1f5f9] rounded"
                      >
                        <PencilIcon className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#ef4444] hover:bg-[#fef2f2] rounded"
                      >
                        <Trash2Icon className="w-3 h-3" />
                      </Button>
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
}

function CompaniesModule({ lang }: { lang: Lang }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          icon={BuildingIcon}
          lo="ທັງໝົດ"
          en="Total"
          value="28"
          sub="ບໍລິສັດ"
          color="#ea580c"
          lang={lang}
        />
        <StatCard
          icon={CheckCircle2Icon}
          lo="ດຳເນີນການ"
          en="Active"
          value="24"
          sub="ບໍລິສັດ"
          color="#059669"
          lang={lang}
        />
        <StatCard
          icon={LockIcon}
          lo="ໂຕ້ຢ້ານ"
          en="Suspended"
          value="4"
          sub="ບໍລິສັດ"
          color="#ef4444"
          lang={lang}
        />
        <StatCard
          icon={ClockIcon}
          lo="ສ່ຽງ"
          en="At Risk"
          value="6"
          sub="ຕ້ອງດູແລ"
          color="#d97706"
          lang={lang}
        />
      </div>
      <div className="bg-white dark:bg-[#16192a] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
        <div className="px-4 pt-4 pb-2">
          <SectionTitle lo="ໂປຣໄຟລ໌ບໍລິສັດ" en="Company Profiles" lang={lang} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead className="bg-[#f8fafc] dark:bg-[#1e2235]">
              <tr>
                {[
                  "ລຳດັບ",
                  "ID",
                  "ບໍລິສັດ",
                  "ປະເພດ",
                  "ສະຖານະ",
                  "ໂຄຕ້າ%",
                  "ການຊຳລະ",
                  "ຄວາມສ່ຽງ",
                  "ຈັດການ",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-3 py-2 text-left text-[#64748b] font-semibold"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {companies.map((c, i) => (
                <tr
                  key={i}
                  className="border-t border-[#f1f5f9] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#1a1d2e]"
                >
                  <td className="px-3 py-2 text-[#94a3b8]">{i + 1}</td>
                  <td className="px-3 py-2 font-mono text-[#4f46e5]">{c.id}</td>
                  <td className="px-3 py-2 font-medium text-[#1e293b] dark:text-white">
                    {c.name}
                  </td>
                  <td className="px-3 py-2 text-[#64748b]">{c.type}</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`font-bold ${c.quota > 80 ? "text-red-600" : c.quota > 60 ? "text-amber-600" : "text-emerald-600"}`}
                    >
                      {formatNumber(c.quota)}%
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge
                      status={
                        c.payment === "ຊຳລະແລ້ວ" ? "approved" : "rejected"
                      }
                    />
                  </td>
                  <td className="px-3 py-2">
                    <StatusBadge status={c.risk} />
                  </td>
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-0.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded"
                      >
                        <EyeIcon className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#64748b] hover:bg-[#f1f5f9] rounded"
                      >
                        <PencilIcon className="w-3 h-3" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[#ef4444] hover:bg-[#fef2f2] rounded"
                      >
                        <Trash2Icon className="w-3 h-3" />
                      </Button>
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
}

function AnalyticsModule({ lang }: { lang: Lang }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard
          icon={BrainCircuitIcon}
          lo="AI Alerts"
          en="AI Alerts"
          value="4"
          sub="ສ່ຽງ"
          color="#0891b2"
          lang={lang}
        />
        <StatCard
          icon={TrendingUpIcon}
          lo="ເກີນໂຄຕ້າ"
          en="Over Quota"
          value="2"
          sub="ກວດພົບ"
          color="#ef4444"
          lang={lang}
        />
        <StatCard
          icon={AlertTriangleIcon}
          lo="ລາຍຮັບຜິດປົກກະຕິ"
          en="Revenue Anomaly"
          value="3"
          sub="ບໍລິສັດ"
          color="#d97706"
          lang={lang}
        />
        <StatCard
          icon={TruckIcon}
          lo="ຂົນສົ່ງສົງໄສ"
          en="Suspicious Transport"
          value="1"
          sub="ກວດພົບ"
          color="#7c3aed"
          lang={lang}
        />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-[#16192a] rounded-2xl p-4 border border-[#e2e8f0] dark:border-[#2d3348]">
          <SectionTitle
            lo="AI Alert ລາຍເດືອນ"
            en="Monthly AI Alerts"
            lang={lang}
          />
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={riskTimeline}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Legend />
              <Line
                type="monotone"
                dataKey="quota"
                stroke="#ef4444"
                name="ໂຄຕ້າ"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="revenue"
                stroke="#d97706"
                name="ລາຍຮັບ"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
              <Line
                type="monotone"
                dataKey="transport"
                stroke="#4f46e5"
                name="ຂົນສົ່ງ"
                strokeWidth={2}
                dot={{ r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="bg-white dark:bg-[#16192a] rounded-2xl p-4 border border-[#e2e8f0] dark:border-[#2d3348]">
          <SectionTitle
            lo="AI Alerts ລ່າສຸດ"
            en="Recent AI Alerts"
            lang={lang}
          />
          <div className="flex flex-col gap-2">
            {riskAlerts.map((a) => (
              <div
                key={a.id}
                className={`flex items-start gap-2 p-2.5 rounded-xl border ${
                  a.severity === "high"
                    ? "bg-red-50 dark:bg-red-900/10 border-red-100 dark:border-red-900/20"
                    : a.severity === "medium"
                      ? "bg-amber-50 dark:bg-amber-900/10 border-amber-100 dark:border-amber-900/20"
                      : "bg-blue-50 dark:bg-blue-900/10 border-blue-100 dark:border-blue-900/20"
                }`}
              >
                <BrainCircuitIcon
                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                    a.severity === "high"
                      ? "text-red-500"
                      : a.severity === "medium"
                        ? "text-amber-500"
                        : "text-blue-500"
                  }`}
                />
                <div>
                  <p className="text-[12px] font-semibold text-[#1e293b] dark:text-white">
                    {a.company}
                  </p>
                  <p className="text-[11px] text-[#64748b] ">
                    {lang === "lo" ? a.lo : a.en}
                  </p>
                </div>
                <StatusBadge status={a.severity} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function StateAssetDeptPage() {
  const { language } = useLanguage();
  const lang = language as Lang;

  const [activeModule, setActiveModule] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const p = new URLSearchParams(window.location.search).get("module");
      if (p && MODULES.some((m) => m.id === p)) return p;
    }
    return "dashboard";
  });

  useEffect(() => {
    const handler = (e: Event) => {
      const mod = (e as CustomEvent).detail;
      if (mod && MODULES.some((m) => m.id === mod)) setActiveModule(mod);
    };
    window.addEventListener("sadept-module", handler);
    return () => window.removeEventListener("sadept-module", handler);
  }, []);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search).get("module");
    if (p && MODULES.some((m) => m.id === p)) setActiveModule(p);
  }, [typeof window !== "undefined" ? window.location.search : ""]);

  const activeMod = MODULES.find((m) => m.id === activeModule) || MODULES[0];

  const renderModule = () => {
    switch (activeModule) {
      case "dashboard":
        return <DashboardModule lang={lang} />;
      case "revenue":
        return <RevenueModule lang={lang} />;
      case "quota":
        return <QuotaModule lang={lang} />;
      case "movement":
        return <MovementModule lang={lang} />;
      case "certificate":
        return <CertificateModule lang={lang} />;
      case "enforcement":
        return <EnforcementModule lang={lang} />;
      case "companies":
        return <CompaniesModule lang={lang} />;
      case "analytics":
        return <AnalyticsModule lang={lang} />;
      default:
        return <DashboardModule lang={lang} />;
    }
  };

  return (
    <div className="flex flex-col h-full min-h-screen bg-[#f8fafc] dark:bg-[#0f1117] pt-[64px]">
      {/* Header */}
      <div className="bg-white dark:bg-[#16192a] border-b border-[#e2e8f0] dark:border-[#2d3348] px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-bold text-[#312e81] dark:text-[#a5b4fc] ">
            {t(
              "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
              "Dept. of State Asset Management",
              lang,
            )}
          </h1>
          <p className="text-[12px] text-[#94a3b8] ">
            {t(
              "ລະບົບຕິດຕາມ ແລະ ຄຸ້ມຄອງຊັບສິນແຮ່ທາດ",
              "Mineral Asset Tracking & Management System",
              lang,
            )}
          </p>
        </div>
        <div className="flex items-center gap-2 text-[12px] text-[#64748b]">
          <RefreshCwIcon className="w-4 h-4" />
          <span>
            {t("ອັບເດດລ່າສຸດ:", "Last updated:", lang)} 15/03/2026 09:42
          </span>
        </div>
      </div>

      {/* Module tabs */}
      <div className="bg-white dark:bg-[#16192a] border-b border-[#e2e8f0] dark:border-[#2d3348] px-4">
        <div className="flex gap-1 overflow-x-auto py-2 scrollbar-hide">
          {MODULES.map((m) => {
            const isAct = activeModule === m.id;
            return (
              <button
                key={m.id}
                onClick={() => {
                  setActiveModule(m.id);
                  window.history.pushState(
                    {},
                    "",
                    `/state-asset-dept?module=${m.id}`,
                  );
                  window.dispatchEvent(
                    new CustomEvent("sadept-module", { detail: m.id }),
                  );
                }}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-[12px]  whitespace-nowrap transition-all shrink-0 ${
                  isAct
                    ? "text-white font-semibold "
                    : "text-[#64748b] hover:bg-[#f0eeff] dark:hover:bg-[#1a1d2e]"
                }`}
                style={isAct ? { background: m.color } : {}}
              >
                <m.icon className="w-3.5 h-3.5" />
                {lang === "lo" ? m.lo : m.en}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 p-5 overflow-y-auto">
        <div className="flex items-center gap-2 mb-4">
          <activeMod.icon
            className="w-5 h-5"
            style={{ color: activeMod.color }}
          />
          <h2 className="text-[16px] font-bold text-[#1e293b] dark:text-white ">
            {lang === "lo" ? activeMod.lo : activeMod.en}
          </h2>
        </div>
        {renderModule()}
      </div>
    </div>
  );
}
