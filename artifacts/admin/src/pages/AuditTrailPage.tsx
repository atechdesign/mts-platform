import { useState, useMemo, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";
import {
  FileTextIcon,
  SearchIcon,
  ChevronRightIcon,
  ChevronLeftIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  UserIcon,
  DatabaseIcon,
  ActivityIcon,
  ShieldIcon,
  EditIcon,
  TrashIcon,
  PlusIcon,
  LogInIcon,
  LogOutIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  DownloadIcon,
  FilterIcon,
  RefreshCwIcon,
  SlidersHorizontalIcon,
} from "lucide-react";

const PAGE_SIZE = 10;
function buildPageNums(total: number, current: number): (number | string)[] {
  const p: (number | string)[] = [];
  if (total <= 7) {
    for (let i = 1; i <= total; i++) p.push(i);
  } else {
    p.push(1);
    if (current > 3) p.push("...");
    for (
      let i = Math.max(2, current - 1);
      i <= Math.min(total - 1, current + 1);
      i++
    )
      p.push(i);
    if (current < total - 2) p.push("...");
    p.push(total);
  }
  return p;
}

const lb = {
  pageTitle: { lo: "ການກວດສອບຂໍ້ມູນ", en: "Audit Trail" },
  pageDesc: {
    lo: "ຕິດຕາມ ແລະ ບັນທຶກການເຄື່ອນໄຫວທັງໝົດຂອງຜູ້ໃຊ້ ແລະ ການປ່ຽນແປງໃນລະບົບ",
    en: "Track and log all user activities and changes across the system",
  },
  bcHome: { lo: "ໜ້າຫຼັກ", en: "Home" },
  bcAudit: { lo: "ການກວດສອບຂໍ້ມູນ", en: "Audit Trail" },
  tabSystemLogs: { lo: "ບັນທຶກລະບົບ", en: "System Logs" },
  tabDataChanges: { lo: "ການປ່ຽນແປງຂໍ້ມູນ", en: "Data Changes" },
  tabUserActivity: { lo: "ກິດຈະກຳຜູ້ໃຊ້", en: "User Activity" },
  search: { lo: "ຄົ້ນຫາ...", en: "Search..." },
  filter: { lo: "ກັ່ນຕອງ", en: "Filter" },
  export: { lo: "ສົ່ງອອກ", en: "Export" },
  refresh: { lo: "ໂຫຼດໃໝ່", en: "Refresh" },
  timestamp: { lo: "ເວລາ", en: "Timestamp" },
  level: { lo: "ລະດັບ", en: "Level" },
  source: { lo: "ແຫຼ່ງ", en: "Source" },
  message: { lo: "ຂໍ້ຄວາມ", en: "Message" },
  ipAddress: { lo: "IP Address", en: "IP Address" },
  user: { lo: "ຜູ້ໃຊ້", en: "User" },
  action: { lo: "ການກະທຳ", en: "Action" },
  entity: { lo: "ຂໍ້ມູນ", en: "Entity" },
  entityId: { lo: "ລະຫັດ", en: "ID" },
  oldValue: { lo: "ຄ່າເກົ່າ", en: "Old Value" },
  newValue: { lo: "ຄ່າໃໝ່", en: "New Value" },
  field: { lo: "ຊ່ອງຂໍ້ມູນ", en: "Field" },
  session: { lo: "Session", en: "Session" },
  duration: { lo: "ໄລຍະເວລາ", en: "Duration" },
  device: { lo: "ອຸປະກອນ", en: "Device" },
  info: { lo: "INFO", en: "INFO" },
  warn: { lo: "WARN", en: "WARN" },
  errorLvl: { lo: "ERROR", en: "ERROR" },
  debug: { lo: "DEBUG", en: "DEBUG" },
  totalLogs: { lo: "ບັນທຶກທັງໝົດ", en: "Total Logs" },
  todayLogs: { lo: "ມື້ນີ້", en: "Today" },
  warnings: { lo: "ຄຳເຕືອນ", en: "Warnings" },
  errors: { lo: "ຂໍ້ຜິດພາດ", en: "Errors" },
  totalChanges: { lo: "ການປ່ຽນແປງ", en: "Total Changes" },
  created: { lo: "ສ້າງໃໝ່", en: "Created" },
  updated: { lo: "ແກ້ໄຂ", en: "Updated" },
  deleted: { lo: "ລົບ", en: "Deleted" },
  activeUsers: { lo: "ຜູ້ໃຊ້ online", en: "Online Users" },
  loginCount: { lo: "ເຂົ້າລະບົບ", en: "Logins" },
  avgSession: { lo: "Session ສະເລ່ຍ", en: "Avg Session" },
  pageViews: { lo: "ເບິ່ງໜ້າ", en: "Page Views" },
};

const t = (entry: { lo: string; en: string }, lang: "lo" | "en") => entry[lang];

const systemLogs = [
  {
    id: 1,
    time: "2026-03-13 11:42:30",
    level: "INFO" as const,
    source: "API Gateway",
    message: "POST /api/quota-management - 200 OK (142ms)",
    ip: "192.168.1.100",
  },
  {
    id: 2,
    time: "2026-03-13 11:42:28",
    level: "INFO" as const,
    source: "GPS Service",
    message: "Received 87 GPS positions from Teltonika API",
    ip: "10.0.0.5",
  },
  {
    id: 3,
    time: "2026-03-13 11:41:55",
    level: "WARN" as const,
    source: "WIM Bridge",
    message: "High latency detected on WIM East station (>2000ms)",
    ip: "10.0.0.12",
  },
  {
    id: 4,
    time: "2026-03-13 11:41:30",
    level: "ERROR" as const,
    source: "IoT Gateway",
    message: "Connection timeout: Fuel Level Sensor - Tank 3 (CAN Bus)",
    ip: "10.0.0.20",
  },
  {
    id: 5,
    time: "2026-03-13 11:41:00",
    level: "INFO" as const,
    source: "Auth Service",
    message: "User login: admin@mts.com from Chrome/Windows",
    ip: "202.137.10.55",
  },
  {
    id: 6,
    time: "2026-03-13 11:40:45",
    level: "INFO" as const,
    source: "Quota Engine",
    message: "Auto-deduction: 28.5T Gold from ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    ip: "10.0.0.1",
  },
  {
    id: 7,
    time: "2026-03-13 11:40:30",
    level: "WARN" as const,
    source: "Customs API",
    message: "TaxRIS API response slow: 1250ms (threshold: 1000ms)",
    ip: "10.0.0.8",
  },
  {
    id: 8,
    time: "2026-03-13 11:40:15",
    level: "INFO" as const,
    source: "Report Engine",
    message: "Monthly mineral report generated for Feb 2026",
    ip: "10.0.0.1",
  },
  {
    id: 9,
    time: "2026-03-13 11:39:50",
    level: "DEBUG" as const,
    source: "Cache",
    message: "Cache invalidated: company_list, quota_data",
    ip: "10.0.0.1",
  },
  {
    id: 10,
    time: "2026-03-13 11:39:30",
    level: "ERROR" as const,
    source: "Email Service",
    message: "Failed to send notification to ບໍລິສັດ ຈຳປາສັກ ໂກນ: SMTP timeout",
    ip: "10.0.0.3",
  },
  {
    id: 11,
    time: "2026-03-13 11:39:00",
    level: "INFO" as const,
    source: "Backup",
    message: "Database backup completed: mts_prod (1.2GB)",
    ip: "10.0.0.2",
  },
  {
    id: 12,
    time: "2026-03-13 11:38:30",
    level: "INFO" as const,
    source: "ASYCUDA",
    message: "Synced 12 export declarations from customs",
    ip: "10.0.0.8",
  },
];

const dataChanges = [
  {
    id: 1,
    time: "2026-03-13 11:42:00",
    user: "ບຸນມີ ດວງດີ",
    action: "UPDATE" as const,
    entity: "Quota",
    entityId: "QT-2026-001",
    field: "used_amount",
    oldValue: "1,622 T",
    newValue: "1,650 T",
    reason: "Auto-deduction",
  },
  {
    id: 2,
    time: "2026-03-13 11:40:00",
    user: "System",
    action: "CREATE" as const,
    entity: "Transport Log",
    entityId: "TL-20260313-042",
    field: "-",
    oldValue: "-",
    newValue: "28.5T Gold shipment",
    reason: "GPS auto-detect",
  },
  {
    id: 3,
    time: "2026-03-13 11:38:00",
    user: "ສົມພອນ ແກ້ວບຸນ",
    action: "UPDATE" as const,
    entity: "Company",
    entityId: "COM-001",
    field: "contact_phone",
    oldValue: "021-555-0100",
    newValue: "021-555-0200",
    reason: "Manual edit",
  },
  {
    id: 4,
    time: "2026-03-13 11:35:00",
    user: "ວິໄລ ສີສະຫວາດ",
    action: "CREATE" as const,
    entity: "Inspection Report",
    entityId: "IR-2026-089",
    field: "-",
    oldValue: "-",
    newValue: "Site inspection at ບໍ່ທອງສະຫວັນ",
    reason: "New record",
  },
  {
    id: 5,
    time: "2026-03-13 11:30:00",
    user: "ບຸນມີ ດວງດີ",
    action: "DELETE" as const,
    entity: "Draft Report",
    entityId: "DR-2026-015",
    field: "-",
    oldValue: "Feb 2026 draft",
    newValue: "-",
    reason: "Superseded",
  },
  {
    id: 6,
    time: "2026-03-13 11:25:00",
    user: "System",
    action: "UPDATE" as const,
    entity: "FOB Price",
    entityId: "FP-GOLD-2026",
    field: "price_usd",
    oldValue: "$2,150/oz",
    newValue: "$2,165/oz",
    reason: "API sync",
  },
  {
    id: 7,
    time: "2026-03-13 11:20:00",
    user: "ສົມພອນ ແກ້ວບຸນ",
    action: "UPDATE" as const,
    entity: "Concession",
    entityId: "CON-003",
    field: "status",
    oldValue: "Active",
    newValue: "Paused",
    reason: "Compliance issue",
  },
  {
    id: 8,
    time: "2026-03-13 11:15:00",
    user: "ບຸນທຽງ ໄຊຍະສິດ",
    action: "CREATE" as const,
    entity: "Fine",
    entityId: "FN-2026-011",
    field: "-",
    oldValue: "-",
    newValue: "₭175,000,000 penalty",
    reason: "Over-quota",
  },
];

const userActivities = [
  {
    id: 1,
    user: "ບຸນມີ ດວງດີ",
    email: "bounmi@mts.com",
    role: "Super Admin",
    action: "Login",
    time: "2026-03-13 08:00:15",
    device: "Chrome / Windows",
    ip: "202.137.10.55",
    duration: "3h 42m",
  },
  {
    id: 2,
    user: "ສົມພອນ ແກ້ວບຸນ",
    email: "somphon@mts.com",
    role: "Manager",
    action: "Login",
    time: "2026-03-13 08:15:30",
    device: "Safari / macOS",
    ip: "202.137.10.60",
    duration: "3h 27m",
  },
  {
    id: 3,
    user: "ວິໄລ ສີສະຫວາດ",
    email: "vilai@mts.com",
    role: "Officer",
    action: "Login",
    time: "2026-03-13 08:30:00",
    device: "Chrome / Android",
    ip: "115.84.72.100",
    duration: "3h 12m",
  },
  {
    id: 4,
    user: "ບຸນທຽງ ໄຊຍະສິດ",
    email: "bounthieng@mts.com",
    role: "Admin",
    action: "Login",
    time: "2026-03-13 09:00:00",
    device: "Firefox / Linux",
    ip: "202.137.10.70",
    duration: "2h 42m",
  },
  {
    id: 5,
    user: "ບຸນມີ ດວງດີ",
    email: "bounmi@mts.com",
    role: "Super Admin",
    action: "ເບິ່ງ Quota Management",
    time: "2026-03-13 10:30:00",
    device: "Chrome / Windows",
    ip: "202.137.10.55",
    duration: "-",
  },
  {
    id: 6,
    user: "ສົມພອນ ແກ້ວບຸນ",
    email: "somphon@mts.com",
    role: "Manager",
    action: "ແກ້ໄຂ Company Profile",
    time: "2026-03-13 11:00:00",
    device: "Safari / macOS",
    ip: "202.137.10.60",
    duration: "-",
  },
  {
    id: 7,
    user: "ວິໄລ ສີສະຫວາດ",
    email: "vilai@mts.com",
    role: "Officer",
    action: "ສ້າງ Inspection Report",
    time: "2026-03-13 11:35:00",
    device: "Chrome / Android",
    ip: "115.84.72.100",
    duration: "-",
  },
  {
    id: 8,
    user: "ບຸນມີ ດວງດີ",
    email: "bounmi@mts.com",
    role: "Super Admin",
    action: "Export ລາຍງານ PDF",
    time: "2026-03-13 11:40:00",
    device: "Chrome / Windows",
    ip: "202.137.10.55",
    duration: "-",
  },
];

const levelColors = {
  INFO: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",
  WARN: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
  ERROR: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400",
  DEBUG: "bg-gray-100 text-gray-600 dark:bg-gray-800/50 dark:text-gray-400",
};

const actionColors = {
  CREATE:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
  UPDATE: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",
  DELETE: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400",
};
const actionIcons = { CREATE: PlusIcon, UPDATE: EditIcon, DELETE: TrashIcon };

function StatCard({
  title,
  value,
  sub,
  icon: Icon,
  color,
}: {
  title: string;
  value: string;
  sub?: string;
  icon: any;
  color: string;
}) {
  return (
    <Card className="p-4 shadow-none border-0 bg-white dark:bg-[#1a1d2e]">
      <div className="flex items-start gap-3">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${color}`}
        >
          <Icon className="w-5 h-5 text-white" />
        </div>
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="text-xs text-[#64748b] ">{title}</span>
          <span className="text-xl font-bold text-[#1e293b] dark:text-white ">
            {value}
          </span>
          {sub && <span className="text-xs text-[#64748b] ">{sub}</span>}
        </div>
      </div>
    </Card>
  );
}

export function AuditTrailPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [location] = useLocation();
  const defaultTab = useMemo(() => {
    if (location.includes("data-changes")) return "data-changes";
    if (location.includes("user-activity")) return "user-activity";
    return "system-logs";
  }, [location]);
  const [search, setSearch] = useState("");
  const [sysPage, setSysPage] = useState(1);
  const [dataPage, setDataPage] = useState(1);
  const [actPage, setActPage] = useState(1);
  const [sysLevelFilter, setSysLevelFilter] = useState("all");
  const [dataActionFilter, setDataActionFilter] = useState("all");
  const [actActionFilter, setActActionFilter] = useState("all");
  const [showSysCol, setShowSysCol] = useState(false);
  const [showDataCol, setShowDataCol] = useState(false);
  const [showActCol, setShowActCol] = useState(false);
  const [sysColVis, setSysColVis] = useState({
    level: true,
    source: true,
    message: true,
    ip: true,
  });
  const [dataColVis, setDataColVis] = useState({
    action: true,
    entity: true,
    field: true,
    oldValue: true,
    newValue: true,
  });
  const [actColVis, setActColVis] = useState({
    action: true,
    device: true,
    ip: true,
    duration: true,
  });
  const sysColRef = useRef<HTMLDivElement>(null);
  const dataColRef = useRef<HTMLDivElement>(null);
  const actColRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (sysColRef.current && !sysColRef.current.contains(e.target as Node))
        setShowSysCol(false);
      if (dataColRef.current && !dataColRef.current.contains(e.target as Node))
        setShowDataCol(false);
      if (actColRef.current && !actColRef.current.contains(e.target as Node))
        setShowActCol(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const filteredSys = useMemo(() => {
    let d = systemLogs;
    if (sysLevelFilter !== "all")
      d = d.filter((l) => l.level === sysLevelFilter);
    if (search.trim())
      d = d.filter(
        (l) =>
          normalizeSearchText(l.message).includes(normalizeSearchText(search)) ||
          normalizeSearchText(l.source).includes(normalizeSearchText(search)),
      );
    return d;
  }, [sysLevelFilter, search]);

  const filteredData = useMemo(() => {
    let d = dataChanges;
    if (dataActionFilter !== "all")
      d = d.filter((c) => c.action === dataActionFilter);
    if (search.trim())
      d = d.filter(
        (c) =>
          c.user.includes(search) ||
          normalizeSearchText(c.entity).includes(normalizeSearchText(search)),
      );
    return d;
  }, [dataActionFilter, search]);

  const filteredAct = useMemo(() => {
    let d = userActivities;
    if (actActionFilter !== "all")
      d = d.filter((a) => a.action === actActionFilter);
    if (search.trim())
      d = d.filter(
        (a) =>
          normalizeSearchText(a.email).includes(normalizeSearchText(search)) ||
          normalizeSearchText(a.action).includes(normalizeSearchText(search)),
      );
    return d;
  }, [actActionFilter, search]);

  const sysTotalPages = Math.max(1, Math.ceil(filteredSys.length / PAGE_SIZE));
  const dataTotalPages = Math.max(
    1,
    Math.ceil(filteredData.length / PAGE_SIZE),
  );
  const actTotalPages = Math.max(1, Math.ceil(filteredAct.length / PAGE_SIZE));
  const pagedSys = filteredSys.slice(
    (sysPage - 1) * PAGE_SIZE,
    sysPage * PAGE_SIZE,
  );
  const pagedData = filteredData.slice(
    (dataPage - 1) * PAGE_SIZE,
    dataPage * PAGE_SIZE,
  );
  const pagedAct = filteredAct.slice(
    (actPage - 1) * PAGE_SIZE,
    actPage * PAGE_SIZE,
  );

  const warnCount = systemLogs.filter((l) => l.level === "WARN").length;
  const errorCount = systemLogs.filter((l) => l.level === "ERROR").length;
  const createCount = dataChanges.filter((d) => d.action === "CREATE").length;
  const updateCount = dataChanges.filter((d) => d.action === "UPDATE").length;
  const deleteCount = dataChanges.filter((d) => d.action === "DELETE").length;
  const uniqueUsers = [...new Set(userActivities.map((u) => u.email))].length;
  const loginCount = userActivities.filter((u) => u.action === "Login").length;

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="audit-trail-page"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
        <nav
          className="flex items-center gap-2 text-sm text-[#64748b] "
          data-testid="breadcrumb-audit"
        >
          <span>{t(lb.bcHome, language)}</span>
          <ChevronRightIcon className="w-3.5 h-3.5" />
          <span className="text-[#4f46e5] font-medium">
            {t(lb.bcAudit, language)}
          </span>
        </nav>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1
              className="text-2xl font-bold text-[#1e293b] dark:text-white "
              data-testid="text-page-title"
            >
              {t(lb.pageTitle, language)}
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5 ">
              {t(lb.pageDesc, language)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <input
                aria-label={t(lb.search, language)}
                className="pl-9 pr-4 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white w-[200px] focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] outline-none"
                placeholder={t(lb.search, language)}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                data-testid="input-search-audit"
              />
            </div>
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              data-testid="btn-export"
            >
              <DownloadIcon className="w-4 h-4" />
              {t(lb.export, language)}
            </Button>
          </div>
        </div>
      </div>

      <div className="p-3 sm:p-6">
        <Tabs defaultValue={defaultTab} key={defaultTab} className="w-full">
          <TabsList
            className="w-full justify-start bg-white dark:bg-[#1a1d2e] rounded-xl p-1 mb-4 gap-1 h-auto flex-wrap border border-[#e2e8f0] dark:border-[#2d3348]"
            data-testid="tabs-audit"
          >
            {[
              { v: "system-logs", icon: FileTextIcon, label: lb.tabSystemLogs },
              {
                v: "data-changes",
                icon: DatabaseIcon,
                label: lb.tabDataChanges,
              },
              { v: "user-activity", icon: UserIcon, label: lb.tabUserActivity },
            ].map((tab) => (
              <TabsTrigger
                key={tab.v}
                value={tab.v}
                className="rounded-lg px-4 py-2 text-sm gap-2 data-[state=active]:bg-[#4f46e5] data-[state=active]:text-white data-[state=active]:"
                data-testid={`tab-${tab.v}`}
              >
                <tab.icon className="w-4 h-4" />
                {t(tab.label, language)}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="system-logs" className="flex flex-col gap-4 mt-0">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard
                title={t(lb.totalLogs, language)}
                value={systemLogs.length.toString()}
                sub={t(lb.todayLogs, language)}
                icon={FileTextIcon}
                color="bg-[#4f46e5]"
              />
              <StatCard
                title="INFO"
                value={systemLogs
                  .filter((l) => l.level === "INFO")
                  .length.toString()}
                icon={CheckCircle2Icon}
                color="bg-blue-500"
              />
              <StatCard
                title={t(lb.warnings, language)}
                value={warnCount.toString()}
                icon={AlertTriangleIcon}
                color="bg-amber-500"
              />
              <StatCard
                title={t(lb.errors, language)}
                value={errorCount.toString()}
                icon={AlertTriangleIcon}
                color="bg-red-500"
              />
            </div>

            <div
              className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
              data-testid="table-system-logs"
            >
              <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                <select
                  value={sysLevelFilter}
                  onChange={(e) => {
                    setSysLevelFilter(e.target.value);
                    setSysPage(1);
                  }}
                  className="h-9 px-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#64748b] dark:text-[#94a3b8] focus:outline-none cursor-pointer"
                >
                  <option value="all">
                    {isEn ? "All Levels" : "ລະດັບທັງໝົດ"}
                  </option>
                  <option value="INFO">INFO</option>
                  <option value="WARN">WARN</option>
                  <option value="ERROR">ERROR</option>
                </select>
                <div className="relative" ref={sysColRef}>
                  <Button
                    variant="outline"
                    className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                    onClick={() => setShowSysCol((p) => !p)}
                  >
                    <SlidersHorizontalIcon className="w-4 h-4" />
                    <span className="hidden sm:inline ">
                      {isEn ? "Columns" : "ຕັ້ງຄ່າຖັນ"}
                    </span>
                  </Button>
                  {showSysCol && (
                    <div className="absolute right-0 top-full mt-2 w-44 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                      {(["level", "source", "message", "ip"] as const).map(
                        (key) => (
                          <button
                            key={key}
                            onClick={() =>
                              setSysColVis((p) => ({ ...p, [key]: !p[key] }))
                            }
                            className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                          >
                            <span className="text-sm text-[#1e293b] dark:text-white ">
                              {isEn
                                ? {
                                    level: "Level",
                                    source: "Source",
                                    message: "Message",
                                    ip: "IP Address",
                                  }[key]
                                : {
                                    level: "ລະດັບ",
                                    source: "ແຫຼ່ງ",
                                    message: "ຂໍ້ຄວາມ",
                                    ip: "IP Address",
                                  }[key]}
                            </span>
                            <div
                              className={`w-4 h-4 rounded border flex items-center justify-center ${sysColVis[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                            >
                              {sysColVis[key] && (
                                <span className="text-white text-[10px] font-bold">
                                  ✓
                                </span>
                              )}
                            </div>
                          </button>
                        ),
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm ">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f]">
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs w-10">
                        ລຳດັບ
                      </th>
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        {t(lb.timestamp, language)}
                      </th>
                      {sysColVis.level && (
                        <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                          {t(lb.level, language)}
                        </th>
                      )}
                      {sysColVis.source && (
                        <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                          {t(lb.source, language)}
                        </th>
                      )}
                      {sysColVis.message && (
                        <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                          {t(lb.message, language)}
                        </th>
                      )}
                      {sysColVis.ip && (
                        <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                          {t(lb.ipAddress, language)}
                        </th>
                      )}
                      <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        {isEn ? "Actions" : "ຈັດການ"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedSys.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="py-10 text-center text-sm text-[#94a3b8]"
                        >
                          {isEn ? "No logs found" : "ບໍ່ພົບຂໍ້ມູນ"}
                        </td>
                      </tr>
                    )}
                    {pagedSys.map((log, idx) => (
                      <tr
                        key={log.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                        data-testid={`row-log-${log.id}`}
                      >
                        <td className="py-2.5 px-3 text-xs text-[#94a3b8]">
                          {(sysPage - 1) * PAGE_SIZE + idx + 1}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-[#64748b] font-mono whitespace-nowrap">
                          {log.time}
                        </td>
                        {sysColVis.level && (
                          <td className="py-2.5 px-3 text-center">
                            <Badge
                              className={`text-[10px] font-mono border-0 ${levelColors[log.level]}`}
                            >
                              {log.level}
                            </Badge>
                          </td>
                        )}
                        {sysColVis.source && (
                          <td className="py-2.5 px-3 text-[#1e293b] dark:text-white font-medium text-xs">
                            {log.source}
                          </td>
                        )}
                        {sysColVis.message && (
                          <td className="py-2.5 px-3 text-[#64748b] text-xs max-w-[400px] truncate font-mono">
                            {log.message}
                          </td>
                        )}
                        {sysColVis.ip && (
                          <td className="py-2.5 px-3 text-xs text-[#94a3b8] font-mono">
                            {log.ip}
                          </td>
                        )}
                        <td className="py-2.5 px-3">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                            >
                              <EyeIcon className="w-3 h-3" />
                              <span className="">{isEn ? "View" : "ເບິ່ງ"}</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] dark:hover:bg-red-950/30 rounded-lg text-xs"
                            >
                              <Trash2Icon className="w-3 h-3" />
                              <span className="">{isEn ? "Delete" : "ລຶບ"}</span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-sm text-[#64748b]">
                  {isEn
                    ? `Showing ${filteredSys.length > 0 ? (sysPage - 1) * PAGE_SIZE + 1 : 0}–${Math.min(sysPage * PAGE_SIZE, filteredSys.length)} of ${filteredSys.length}`
                    : `ສະແດງ ${filteredSys.length > 0 ? (sysPage - 1) * PAGE_SIZE + 1 : 0}–${Math.min(sysPage * PAGE_SIZE, filteredSys.length)} ຈາກ ${formatNumber(filteredSys.length)} ລາຍການ`}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() => setSysPage((p) => Math.max(1, p - 1))}
                    disabled={sysPage === 1}
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </Button>
                  {buildPageNums(sysTotalPages, sysPage).map((pg, i) =>
                    typeof pg === "string" ? (
                      <span
                        key={`d${i}`}
                        className="px-1 text-[#94a3b8] text-xs"
                      >
                        ...
                      </span>
                    ) : (
                      <Button
                        key={pg}
                        variant={pg === sysPage ? "default" : "outline"}
                        size="icon"
                        className={`size-8 rounded-lg text-xs ${pg === sysPage ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                        onClick={() => setSysPage(pg)}
                      >
                        {pg}
                      </Button>
                    ),
                  )}
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() =>
                      setSysPage((p) => Math.min(sysTotalPages, p + 1))
                    }
                    disabled={sysPage === sysTotalPages}
                  >
                    <ChevronRightIcon className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent
            value="data-changes"
            className="flex flex-col gap-4 mt-0"
          >
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard
                title={t(lb.totalChanges, language)}
                value={dataChanges.length.toString()}
                sub={t(lb.todayLogs, language)}
                icon={DatabaseIcon}
                color="bg-[#4f46e5]"
              />
              <StatCard
                title={t(lb.created, language)}
                value={createCount.toString()}
                icon={PlusIcon}
                color="bg-emerald-600"
              />
              <StatCard
                title={t(lb.updated, language)}
                value={updateCount.toString()}
                icon={EditIcon}
                color="bg-blue-500"
              />
              <StatCard
                title={t(lb.deleted, language)}
                value={deleteCount.toString()}
                icon={TrashIcon}
                color="bg-red-500"
              />
            </div>

            <div
              className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
              data-testid="table-data-changes"
            >
              <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                <select
                  value={dataActionFilter}
                  onChange={(e) => {
                    setDataActionFilter(e.target.value);
                    setDataPage(1);
                  }}
                  className="h-9 px-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#64748b] dark:text-[#94a3b8] focus:outline-none cursor-pointer"
                >
                  <option value="all">{isEn ? "All Actions" : "ທັງໝົດ"}</option>
                  <option value="CREATE">CREATE</option>
                  <option value="UPDATE">UPDATE</option>
                  <option value="DELETE">DELETE</option>
                </select>
                <div className="relative" ref={dataColRef}>
                  <Button
                    variant="outline"
                    className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                    onClick={() => setShowDataCol((p) => !p)}
                  >
                    <SlidersHorizontalIcon className="w-4 h-4" />
                    <span className="hidden sm:inline ">
                      {isEn ? "Columns" : "ຕັ້ງຄ່າຖັນ"}
                    </span>
                  </Button>
                  {showDataCol && (
                    <div className="absolute right-0 top-full mt-2 w-44 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                      {(
                        [
                          "action",
                          "entity",
                          "field",
                          "oldValue",
                          "newValue",
                        ] as const
                      ).map((key) => (
                        <button
                          key={key}
                          onClick={() =>
                            setDataColVis((p) => ({ ...p, [key]: !p[key] }))
                          }
                          className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                        >
                          <span className="text-sm text-[#1e293b] dark:text-white ">
                            {isEn
                              ? {
                                  action: "Action",
                                  entity: "Entity",
                                  field: "Field",
                                  oldValue: "Old Value",
                                  newValue: "New Value",
                                }[key]
                              : {
                                  action: "ການກະທຳ",
                                  entity: "ຂໍ້ມູນ",
                                  field: "ຊ່ອງ",
                                  oldValue: "ຄ່າເດີມ",
                                  newValue: "ຄ່າໃໝ່",
                                }[key]}
                          </span>
                          <div
                            className={`w-4 h-4 rounded border flex items-center justify-center ${dataColVis[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                          >
                            {dataColVis[key] && (
                              <span className="text-white text-[10px] font-bold">
                                ✓
                              </span>
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm ">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f]">
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs w-10">
                        ລຳດັບ
                      </th>
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        {t(lb.timestamp, language)}
                      </th>
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        {t(lb.user, language)}
                      </th>
                      {dataColVis.action && (
                        <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                          {t(lb.action, language)}
                        </th>
                      )}
                      {dataColVis.entity && (
                        <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                          {t(lb.entity, language)}
                        </th>
                      )}
                      {dataColVis.field && (
                        <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                          {t(lb.field, language)}
                        </th>
                      )}
                      {dataColVis.oldValue && (
                        <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                          {t(lb.oldValue, language)}
                        </th>
                      )}
                      {dataColVis.newValue && (
                        <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                          {t(lb.newValue, language)}
                        </th>
                      )}
                      <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        {isEn ? "Actions" : "ຈັດການ"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedData.length === 0 && (
                      <tr>
                        <td
                          colSpan={9}
                          className="py-10 text-center text-sm text-[#94a3b8]"
                        >
                          {isEn ? "No records found" : "ບໍ່ພົບຂໍ້ມູນ"}
                        </td>
                      </tr>
                    )}
                    {pagedData.map((ch, idx) => {
                      const ActionIcon = actionIcons[ch.action];
                      return (
                        <tr
                          key={ch.id}
                          className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                          data-testid={`row-change-${ch.id}`}
                        >
                          <td className="py-2.5 px-3 text-xs text-[#94a3b8]">
                            {(dataPage - 1) * PAGE_SIZE + idx + 1}
                          </td>
                          <td className="py-2.5 px-3 text-xs text-[#64748b] font-mono whitespace-nowrap">
                            {ch.time}
                          </td>
                          <td className="py-2.5 px-3 text-[#1e293b] dark:text-white font-medium text-xs">
                            {ch.user}
                          </td>
                          {dataColVis.action && (
                            <td className="py-2.5 px-3 text-center">
                              <Badge
                                className={`gap-1 text-[10px] border-0 ${actionColors[ch.action]}`}
                              >
                                <ActionIcon className="w-3 h-3" />
                                {ch.action}
                              </Badge>
                            </td>
                          )}
                          {dataColVis.entity && (
                            <td className="py-2.5 px-3">
                              <div className="flex flex-col">
                                <span className="text-xs text-[#1e293b] dark:text-white">
                                  {ch.entity}
                                </span>
                                <span className="text-[10px] text-[#94a3b8] font-mono">
                                  {ch.entityId}
                                </span>
                              </div>
                            </td>
                          )}
                          {dataColVis.field && (
                            <td className="py-2.5 px-3 text-xs text-[#64748b]">
                              {ch.field}
                            </td>
                          )}
                          {dataColVis.oldValue && (
                            <td className="py-2.5 px-3 text-xs">
                              {ch.oldValue !== "-" ? (
                                <span className="text-red-500 line-through">
                                  {ch.oldValue}
                                </span>
                              ) : (
                                <span className="text-[#94a3b8]">-</span>
                              )}
                            </td>
                          )}
                          {dataColVis.newValue && (
                            <td className="py-2.5 px-3 text-xs">
                              {ch.newValue !== "-" ? (
                                <span className="text-emerald-600 font-medium">
                                  {ch.newValue}
                                </span>
                              ) : (
                                <span className="text-[#94a3b8]">-</span>
                              )}
                            </td>
                          )}
                          <td className="py-2.5 px-3">
                            <div className="flex items-center justify-center gap-1">
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                              >
                                <EyeIcon className="w-3 h-3" />
                                <span className="">{isEn ? "View" : "ເບິ່ງ"}</span>
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] dark:hover:bg-red-950/30 rounded-lg text-xs"
                              >
                                <Trash2Icon className="w-3 h-3" />
                                <span className="">{isEn ? "Delete" : "ລຶບ"}</span>
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-sm text-[#64748b]">
                  {isEn
                    ? `Showing ${filteredData.length > 0 ? (dataPage - 1) * PAGE_SIZE + 1 : 0}–${Math.min(dataPage * PAGE_SIZE, filteredData.length)} of ${filteredData.length}`
                    : `ສະແດງ ${filteredData.length > 0 ? (dataPage - 1) * PAGE_SIZE + 1 : 0}–${Math.min(dataPage * PAGE_SIZE, filteredData.length)} ຈາກ ${formatNumber(filteredData.length)} ລາຍການ`}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() => setDataPage((p) => Math.max(1, p - 1))}
                    disabled={dataPage === 1}
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </Button>
                  {buildPageNums(dataTotalPages, dataPage).map((pg, i) =>
                    typeof pg === "string" ? (
                      <span
                        key={`d${i}`}
                        className="px-1 text-[#94a3b8] text-xs"
                      >
                        ...
                      </span>
                    ) : (
                      <Button
                        key={pg}
                        variant={pg === dataPage ? "default" : "outline"}
                        size="icon"
                        className={`size-8 rounded-lg text-xs ${pg === dataPage ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                        onClick={() => setDataPage(pg)}
                      >
                        {pg}
                      </Button>
                    ),
                  )}
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() =>
                      setDataPage((p) => Math.min(dataTotalPages, p + 1))
                    }
                    disabled={dataPage === dataTotalPages}
                  >
                    <ChevronRightIcon className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent
            value="user-activity"
            className="flex flex-col gap-4 mt-0"
          >
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <StatCard
                title={t(lb.activeUsers, language)}
                value={uniqueUsers.toString()}
                icon={UserIcon}
                color="bg-[#4f46e5]"
              />
              <StatCard
                title={t(lb.loginCount, language)}
                value={loginCount.toString()}
                sub={t(lb.todayLogs, language)}
                icon={LogInIcon}
                color="bg-emerald-600"
              />
              <StatCard
                title={t(lb.avgSession, language)}
                value="3h 15m"
                icon={ClockIcon}
                color="bg-[#7c3aed]"
              />
              <StatCard
                title={t(lb.pageViews, language)}
                value="1,247"
                sub={t(lb.todayLogs, language)}
                icon={EyeIcon}
                color="bg-blue-500"
              />
            </div>

            <div
              className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden"
              data-testid="table-user-activity"
            >
              <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                <select
                  value={actActionFilter}
                  onChange={(e) => {
                    setActActionFilter(e.target.value);
                    setActPage(1);
                  }}
                  className="h-9 px-3 rounded-lg bg-[#f8fafc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#64748b] dark:text-[#94a3b8] focus:outline-none cursor-pointer"
                >
                  <option value="all">{isEn ? "All Actions" : "ທັງໝົດ"}</option>
                  {Array.from(new Set(userActivities.map((a) => a.action))).map(
                    (a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ),
                  )}
                </select>
                <div className="relative" ref={actColRef}>
                  <Button
                    variant="outline"
                    className="h-9 gap-1.5 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f1f5f9] text-xs"
                    onClick={() => setShowActCol((p) => !p)}
                  >
                    <SlidersHorizontalIcon className="w-4 h-4" />
                    <span className="hidden sm:inline ">
                      {isEn ? "Columns" : "ຕັ້ງຄ່າຖັນ"}
                    </span>
                  </Button>
                  {showActCol && (
                    <div className="absolute right-0 top-full mt-2 w-44 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                      {(["action", "device", "ip", "duration"] as const).map(
                        (key) => (
                          <button
                            key={key}
                            onClick={() =>
                              setActColVis((p) => ({ ...p, [key]: !p[key] }))
                            }
                            className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                          >
                            <span className="text-sm text-[#1e293b] dark:text-white ">
                              {isEn
                                ? {
                                    action: "Action",
                                    device: "Device",
                                    ip: "IP Address",
                                    duration: "Duration",
                                  }[key]
                                : {
                                    action: "ການກະທຳ",
                                    device: "ອຸປະກອນ",
                                    ip: "IP Address",
                                    duration: "ໄລຍະເວລາ",
                                  }[key]}
                            </span>
                            <div
                              className={`w-4 h-4 rounded border flex items-center justify-center ${actColVis[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                            >
                              {actColVis[key] && (
                                <span className="text-white text-[10px] font-bold">
                                  ✓
                                </span>
                              )}
                            </div>
                          </button>
                        ),
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm ">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f]">
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs w-10">
                        ລຳດັບ
                      </th>
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        {t(lb.timestamp, language)}
                      </th>
                      <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        {t(lb.user, language)}
                      </th>
                      {actColVis.action && (
                        <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                          {t(lb.action, language)}
                        </th>
                      )}
                      {actColVis.device && (
                        <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                          {t(lb.device, language)}
                        </th>
                      )}
                      {actColVis.ip && (
                        <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                          {t(lb.ipAddress, language)}
                        </th>
                      )}
                      {actColVis.duration && (
                        <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                          {t(lb.duration, language)}
                        </th>
                      )}
                      <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                        {isEn ? "Actions" : "ຈັດການ"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedAct.length === 0 && (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-10 text-center text-sm text-[#94a3b8]"
                        >
                          {isEn ? "No records found" : "ບໍ່ພົບຂໍ້ມູນ"}
                        </td>
                      </tr>
                    )}
                    {pagedAct.map((act, idx) => (
                      <tr
                        key={act.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                        data-testid={`row-activity-${act.id}`}
                      >
                        <td className="py-2.5 px-3 text-xs text-[#94a3b8]">
                          {(actPage - 1) * PAGE_SIZE + idx + 1}
                        </td>
                        <td className="py-2.5 px-3 text-xs text-[#64748b] font-mono whitespace-nowrap">
                          {act.time}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex flex-col">
                            <span className="text-[#1e293b] dark:text-white font-medium text-xs">
                              {act.user}
                            </span>
                            <span className="text-[10px] text-[#94a3b8]">
                              {act.role}
                            </span>
                          </div>
                        </td>
                        {actColVis.action && (
                          <td className="py-2.5 px-3">
                            <div className="flex items-center gap-1.5">
                              {act.action === "Login" ? (
                                <LogInIcon className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <ActivityIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                              )}
                              <span className="text-xs text-[#1e293b] dark:text-white">
                                {act.action}
                              </span>
                            </div>
                          </td>
                        )}
                        {actColVis.device && (
                          <td className="py-2.5 px-3 text-xs text-[#64748b]">
                            {act.device}
                          </td>
                        )}
                        {actColVis.ip && (
                          <td className="py-2.5 px-3 text-xs text-[#94a3b8] font-mono">
                            {act.ip}
                          </td>
                        )}
                        {actColVis.duration && (
                          <td className="py-2.5 px-3 text-xs text-[#64748b]">
                            {act.duration}
                          </td>
                        )}
                        <td className="py-2.5 px-3">
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                            >
                              <EyeIcon className="w-3 h-3" />
                              <span className="">{isEn ? "View" : "ເບິ່ງ"}</span>
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] dark:hover:bg-red-950/30 rounded-lg text-xs"
                            >
                              <Trash2Icon className="w-3 h-3" />
                              <span className="">{isEn ? "Delete" : "ລຶບ"}</span>
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
                <span className="text-sm text-[#64748b]">
                  {isEn
                    ? `Showing ${filteredAct.length > 0 ? (actPage - 1) * PAGE_SIZE + 1 : 0}–${Math.min(actPage * PAGE_SIZE, filteredAct.length)} of ${filteredAct.length}`
                    : `ສະແດງ ${filteredAct.length > 0 ? (actPage - 1) * PAGE_SIZE + 1 : 0}–${Math.min(actPage * PAGE_SIZE, filteredAct.length)} ຈາກ ${formatNumber(filteredAct.length)} ລາຍການ`}
                </span>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() => setActPage((p) => Math.max(1, p - 1))}
                    disabled={actPage === 1}
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </Button>
                  {buildPageNums(actTotalPages, actPage).map((pg, i) =>
                    typeof pg === "string" ? (
                      <span
                        key={`d${i}`}
                        className="px-1 text-[#94a3b8] text-xs"
                      >
                        ...
                      </span>
                    ) : (
                      <Button
                        key={pg}
                        variant={pg === actPage ? "default" : "outline"}
                        size="icon"
                        className={`size-8 rounded-lg text-xs ${pg === actPage ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                        onClick={() => setActPage(pg)}
                      >
                        {pg}
                      </Button>
                    ),
                  )}
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() =>
                      setActPage((p) => Math.min(actTotalPages, p + 1))
                    }
                    disabled={actPage === actTotalPages}
                  >
                    <ChevronRightIcon className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
