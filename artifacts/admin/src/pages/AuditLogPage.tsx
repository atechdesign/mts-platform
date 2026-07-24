import { useState, useEffect, useCallback } from "react";
import { useLanguage } from "@/lib/useLanguage";
import {
  ScrollTextIcon,
  SearchIcon,
  FilterIcon,
  RefreshCwIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  DownloadIcon,
  ShieldCheckIcon,
  UserIcon,
  CalendarIcon,
  DatabaseIcon,
  ActivityIcon,
  XCircleIcon,
} from "lucide-react";

interface AuditLog {
  id: string;
  user_id: string;
  user_name: string;
  action: string;
  module_name: string;
  module_label: string;
  record_id: string;
  field_name: string;
  old_value: string;
  new_value: string;
  ip_address: string;
  timestamp: string;
}

interface AuditStats {
  total: number;
  today: number;
  by_action: Record<string, number>;
  by_module: Record<string, number>;
}

interface ApiResponse {
  items: AuditLog[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  stats: AuditStats;
}

const ACTION_CFG: Record<string, { lo: string; cls: string }> = {
  CREATE: {
    lo: "ສ້າງໃໝ່",
    cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
  },
  UPDATE: {
    lo: "ແກ້ໄຂ",
    cls: "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400",
  },
  DELETE: {
    lo: "ລົບ",
    cls: "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400",
  },
  APPROVE: {
    lo: "ອະນຸມັດ",
    cls: "bg-indigo-100 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-400",
  },
  REJECT: {
    lo: "ປະຕິເສດ",
    cls: "bg-rose-100 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
  },
  VIEW: {
    lo: "ເບິ່ງ",
    cls: "bg-gray-100 text-gray-600 dark:bg-gray-800/50 dark:text-gray-400",
  },
  LOGIN: {
    lo: "ເຂົ້າລະບົບ",
    cls: "bg-cyan-100 text-cyan-700 dark:bg-cyan-950/40 dark:text-cyan-400",
  },
  LOGOUT: {
    lo: "ອອກລະບົບ",
    cls: "bg-slate-100 text-slate-600 dark:bg-slate-800/50 dark:text-slate-400",
  },
};

const MODULE_OPTIONS = [
  { value: "all", lo: "ທຸກໂມດູນ", en: "All Modules" },
  { value: "quota", lo: "ໂຄຕ້າ", en: "Quota" },
  {
    value: "mineral_sales_declaration",
    lo: "ແຈ້ງຈຳໜ່າຍ",
    en: "Mineral Sales Declaration",
  },
  {
    value: "resource_calculation",
    lo: "ຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    en: "Resource Calculation",
  },
  { value: "company", lo: "ບໍລິສັດ", en: "Company" },
  { value: "organization", lo: "ຈັດການອົງກອນ", en: "Organization" },
  { value: "user", lo: "ຜູ້ໃຊ້", en: "User" },
];

const ACTION_OPTIONS = [
  { value: "all", lo: "ທຸກການກະທຳ", en: "All Actions" },
  { value: "CREATE", lo: "ສ້າງໃໝ່", en: "Create" },
  { value: "UPDATE", lo: "ແກ້ໄຂ", en: "Update" },
  { value: "DELETE", lo: "ລົບ", en: "Delete" },
  { value: "APPROVE", lo: "ອະນຸມັດ", en: "Approve" },
  { value: "REJECT", lo: "ປະຕິເສດ", en: "Reject" },
];

function ActionBadge({ action }: { action: string }) {
  const cfg = ACTION_CFG[action] ?? {
    lo: action,
    cls: "bg-gray-100 text-gray-600",
  };
  return (
    <span
      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide ${cfg.cls}`}
    >
      {cfg.lo}
    </span>
  );
}

function formatTs(ts: string) {
  try {
    const d = new Date(ts);
    const date = d.toLocaleDateString("lo-LA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const time = d.toLocaleTimeString("lo-LA", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    return { date, time };
  } catch {
    return { date: ts.slice(0, 10), time: ts.slice(11, 19) };
  }
}

function truncate(v: string, n = 30) {
  if (!v || v === "-") return <span className="text-[#cbd5e1]">—</span>;
  if (v.length <= n) return <span>{v}</span>;
  return <span title={v}>{v.slice(0, n)}…</span>;
}

const PAGE_SIZES = [10, 20, 50];

export function AuditLogPage() {
  const { language } = useLanguage();
  const lang = language as "lo" | "en";

  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [filterUser, setFilterUser] = useState("");
  const [filterModule, setFilterModule] = useState("all");
  const [filterAction, setFilterAction] = useState("all");
  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const fetchData = useCallback(
    async (pg = page) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(pg),
          limit: String(pageSize),
          ...(filterUser.trim() ? { user_name: filterUser.trim() } : {}),
          ...(filterModule !== "all" ? { module_name: filterModule } : {}),
          ...(filterAction !== "all" ? { action: filterAction } : {}),
          ...(filterDateFrom ? { date_from: filterDateFrom } : {}),
          ...(filterDateTo ? { date_to: filterDateTo } : {}),
        });
        const res = await fetch(`/api/audit-logs?${params}`, {
          credentials: "include",
        });
        if (res.ok) setData(await res.json());
      } catch (err) { console.warn("[Ignored Error]", err); }
      setLoading(false);
    },
    [
      page,
      pageSize,
      filterUser,
      filterModule,
      filterAction,
      filterDateFrom,
      filterDateTo,
    ],
  );

  useEffect(() => {
    fetchData(page);
  }, [page, pageSize]);

  const applyFilters = () => {
    setPage(1);
    fetchData(1);
  };

  const clearFilters = () => {
    setFilterUser("");
    setFilterModule("all");
    setFilterAction("all");
    setFilterDateFrom("");
    setFilterDateTo("");
    setPage(1);
    fetchData(1);
  };

  const exportCsv = () => {
    if (!data?.items) return;
    const cols = [
      "timestamp",
      "user_name",
      "action",
      "module_label",
      "record_id",
      "field_name",
      "old_value",
      "new_value",
      "ip_address",
    ];
    const rows = data.items.map((l) =>
      cols.map((c) => `"${(l as any)[c] ?? ""}"`).join(","),
    );
    const blob = new Blob([cols.join(",") + "\n" + rows.join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit_log_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  const hasFilter =
    filterUser ||
    filterModule !== "all" ||
    filterAction !== "all" ||
    filterDateFrom ||
    filterDateTo;
  const stats = data?.stats;

  const statCards = [
    {
      label: { lo: "ບັນທຶກທັງໝົດ", en: "Total Logs" },
      val: stats?.total ?? 0,
      color: "#4f46e5",
      icon: ScrollTextIcon,
    },
    {
      label: { lo: "ມື້ນີ້", en: "Today" },
      val: stats?.today ?? 0,
      color: "#0891b2",
      icon: CalendarIcon,
    },
    {
      label: { lo: "ສ້າງໃໝ່", en: "Create" },
      val: stats?.by_action?.["CREATE"] ?? 0,
      color: "#059669",
      icon: DatabaseIcon,
    },
    {
      label: { lo: "ແກ້ໄຂ", en: "Update" },
      val: stats?.by_action?.["UPDATE"] ?? 0,
      color: "#3b82f6",
      icon: ActivityIcon,
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0d0f1c] px-4 sm:px-6 py-6 pt-[80px]">
      {/* ── Header ── */}
      <div className="mb-6">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-xl bg-[#eef2ff] dark:bg-[#312e5f] flex items-center justify-center">
                <ScrollTextIcon className="w-4.5 h-4.5 text-[#4f46e5]" />
              </div>
              <h1 className="text-[22px] font-bold text-[#1e293b] dark:text-white ">
                {lang === "lo" ? "Audit Log" : "Audit Log"}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#fef2f2] text-red-600 border border-red-200 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800">
                {lang === "lo" ? "ອ່ານໄດ້ຢ່າງດຽວ" : "READ ONLY"}
              </span>
            </div>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] ">
              {lang === "lo"
                ? "ຕິດຕາມ ແລະ ກວດສອບການເຄື່ອນໄຫວທັງໝົດໃນລະບົບ — ສະເພາະ Admin ເບິ່ງໄດ້"
                : "Track and audit all system activities — Admin view only"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setPage(1);
                fetchData(1);
              }}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors "
            >
              <RefreshCwIcon
                className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              />
              {lang === "lo" ? "ໂຫຼດໃໝ່" : "Refresh"}
            </button>
            <button
              onClick={exportCsv}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors "
            >
              <DownloadIcon className="w-3.5 h-3.5" />
              {lang === "lo" ? "ສົ່ງອອກ CSV" : "Export CSV"}
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          {statCards.map((s, i) => (
            <div
              key={i}
              className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl px-4 py-3 flex items-center gap-3"
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ background: s.color + "18" }}
              >
                <s.icon className="w-4 h-4" style={{ color: s.color }} />
              </div>
              <div>
                <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] ">
                  {lang === "lo" ? s.label.lo : s.label.en}
                </p>
                <p className="text-xl font-bold" style={{ color: s.color }}>
                  {s.val.toLocaleString()}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Filter Bar ── */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 mb-4">
        <div className="flex items-center gap-3 flex-wrap">
          {/* User search */}
          <div className="relative flex-1 min-w-[180px]">
            <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
            <input
              value={filterUser}
              onChange={(e) => setFilterUser(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyFilters()}
              placeholder={
                lang === "lo" ? "ຄົ້ນຫາຊື່ຜູ້ໃຊ້..." : "Search by user name..."
              }
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8f9fc] dark:bg-[#16192a] text-sm text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5] "
            />
          </div>

          {/* Date from */}
          <div className="relative">
            <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
            <input
              type="date"
              value={filterDateFrom}
              onChange={(e) => setFilterDateFrom(e.target.value)}
              className="pl-9 pr-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8f9fc] dark:bg-[#16192a] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:border-[#4f46e5] "
            />
          </div>
          <span className="text-[#94a3b8] text-sm">—</span>
          <div className="relative">
            <CalendarIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
            <input
              type="date"
              value={filterDateTo}
              onChange={(e) => setFilterDateTo(e.target.value)}
              className="pl-9 pr-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8f9fc] dark:bg-[#16192a] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:border-[#4f46e5] "
            />
          </div>

          {/* Module filter */}
          <select
            value={filterModule}
            onChange={(e) => setFilterModule(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8f9fc] dark:bg-[#16192a] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:border-[#4f46e5] "
          >
            {MODULE_OPTIONS.map((m) => (
              <option key={m.value} value={m.value}>
                {lang === "lo" ? m.lo : m.en}
              </option>
            ))}
          </select>

          {/* Action filter */}
          <select
            value={filterAction}
            onChange={(e) => setFilterAction(e.target.value)}
            className="px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8f9fc] dark:bg-[#16192a] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:border-[#4f46e5] "
          >
            {ACTION_OPTIONS.map((a) => (
              <option key={a.value} value={a.value}>
                {lang === "lo" ? a.lo : a.en}
              </option>
            ))}
          </select>

          <button
            onClick={applyFilters}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold transition-colors "
          >
            <SearchIcon className="w-3.5 h-3.5" />
            {lang === "lo" ? "ຄົ້ນຫາ" : "Search"}
          </button>

          {hasFilter && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1 px-3 py-2 rounded-xl border border-[#fca5a5] text-red-500 text-sm hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors "
            >
              <XCircleIcon className="w-3.5 h-3.5" />
              {lang === "lo" ? "ລ້າງ" : "Clear"}
            </button>
          )}
        </div>

        {hasFilter && (
          <div className="mt-2.5 flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] text-[#94a3b8] ">
              {lang === "lo" ? "ກໍາລັງກັ່ນຕອງ:" : "Filtering:"}
            </span>
            {filterUser && (
              <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] text-[11px] font-medium">
                👤 {filterUser}
              </span>
            )}
            {filterModule !== "all" && (
              <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] text-[11px] font-medium">
                📦{" "}
                {
                  MODULE_OPTIONS.find((m) => m.value === filterModule)?.[
                    lang === "lo" ? "lo" : "en"
                  ]
                }
              </span>
            )}
            {filterAction !== "all" && (
              <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] text-[11px] font-medium">
                ⚡ {filterAction}
              </span>
            )}
            {filterDateFrom && (
              <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] text-[11px] font-medium">
                📅 {filterDateFrom}
              </span>
            )}
            {filterDateTo && (
              <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] text-[11px] font-medium">
                → {filterDateTo}
              </span>
            )}
          </div>
        )}
      </div>

      {/* ── Table ── */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
        {/* table header row */}
        <div className="px-5 py-3 border-b border-[#f1f5f9] dark:border-[#1e2235] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheckIcon className="w-4 h-4 text-[#4f46e5]" />
            <span className="text-sm font-bold text-[#1e293b] dark:text-white ">
              {lang === "lo" ? "ລາຍການ Audit Log" : "Audit Log Records"}
            </span>
            {data && (
              <span className="px-2 py-0.5 rounded-full bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] text-[11px] font-semibold">
                {data.total.toLocaleString()}{" "}
                {lang === "lo" ? "ລາຍການ" : "records"}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#94a3b8] ">
              {lang === "lo" ? "ສະແດງ" : "Show"}
            </span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="px-2 py-1 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8f9fc] dark:bg-[#16192a] text-xs text-[#1e293b] dark:text-white focus:outline-none focus:border-[#4f46e5]"
            >
              {PAGE_SIZES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <RefreshCwIcon className="w-6 h-6 text-[#4f46e5] animate-spin" />
            </div>
          ) : !data?.items?.length ? (
            <div className="flex flex-col items-center justify-center py-20 text-[#94a3b8]">
              <ScrollTextIcon className="w-10 h-10 mb-3 text-[#c7d2fe]" />
              <p className="font-semibold ">
                {lang === "lo" ? "ບໍ່ພົບຂໍ້ມູນ" : "No records found"}
              </p>
              <p className="text-sm mt-1 ">
                {lang === "lo"
                  ? "ລອງປ່ຽນ Filter ແລ້ວຄົ້ນຫາໃໝ່"
                  : "Try adjusting your filters"}
              </p>
            </div>
          ) : (
            <table className="w-full text-[12.5px] ">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8f9fc] dark:bg-[#16192a]">
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">
                    {lang === "lo" ? "ວັນທີ / ເວລາ" : "Timestamp"}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">
                    {lang === "lo" ? "ຜູ້ໃຊ້" : "User"}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                    {lang === "lo" ? "ການກະທຳ" : "Action"}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8]">
                    {lang === "lo" ? "ໂມດູນ" : "Module"}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden md:table-cell">
                    {lang === "lo" ? "ລະຫັດ" : "Record ID"}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden lg:table-cell">
                    {lang === "lo" ? "ຊ່ອງ" : "Field"}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden lg:table-cell">
                    {lang === "lo" ? "ຄ່າເກົ່າ" : "Old Value"}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden lg:table-cell">
                    {lang === "lo" ? "ຄ່າໃໝ່" : "New Value"}
                  </th>
                  <th className="text-left py-3 px-4 font-semibold text-[#64748b] dark:text-[#94a3b8] hidden xl:table-cell">
                    IP Address
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((log, idx) => {
                  const { date, time } = formatTs(log.timestamp);
                  return (
                    <tr
                      key={log.id}
                      className={`border-b border-[#f1f5f9] dark:border-[#1e2235] transition-colors hover:bg-[#fafbff] dark:hover:bg-[#1e2235] ${idx % 2 === 0 ? "" : "bg-[#fbfcff] dark:bg-[#1a1d2e]/50"}`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <p className="font-medium text-[#1e293b] dark:text-white">
                          {date}
                        </p>
                        <p className="text-[11px] text-[#94a3b8]">{time}</p>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[#eef2ff] dark:bg-[#312e5f] flex items-center justify-center shrink-0">
                            <UserIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                          </div>
                          <div>
                            <p className="font-medium text-[#1e293b] dark:text-white leading-tight">
                              {log.user_name}
                            </p>
                            <p className="text-[10px] text-[#94a3b8] leading-tight">
                              {log.user_id}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <ActionBadge action={log.action} />
                      </td>

                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded-lg bg-[#f1f5f9] dark:bg-[#232640] text-[#64748b] dark:text-[#94a3b8] text-[11px] font-medium ">
                          {log.module_label || log.module_name}
                        </span>
                      </td>

                      <td className="py-3 px-4 hidden md:table-cell">
                        <span className="font-mono text-[11px] text-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f] px-1.5 py-0.5 rounded">
                          {log.record_id}
                        </span>
                      </td>

                      <td className="py-3 px-4 hidden lg:table-cell text-[#64748b] dark:text-[#94a3b8]">
                        {truncate(log.field_name, 20)}
                      </td>

                      <td className="py-3 px-4 hidden lg:table-cell">
                        <span className="text-red-500 dark:text-red-400">
                          {truncate(log.old_value, 25)}
                        </span>
                      </td>

                      <td className="py-3 px-4 hidden lg:table-cell">
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {truncate(log.new_value, 25)}
                        </span>
                      </td>

                      <td className="py-3 px-4 hidden xl:table-cell">
                        <span className="font-mono text-[11px] text-[#94a3b8]">
                          {log.ip_address}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="px-5 py-3 border-t border-[#f1f5f9] dark:border-[#1e2235] flex items-center justify-between flex-wrap gap-2">
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] ">
              {lang === "lo"
                ? `ກຳລັງສະແດງ ${(data.page - 1) * data.pageSize + 1}–${Math.min(data.page * data.pageSize, data.total)} ຈາກ ${data.total.toLocaleString()} ລາຍການ`
                : `Showing ${(data.page - 1) * data.pageSize + 1}–${Math.min(data.page * data.pageSize, data.total)} of ${data.total.toLocaleString()} records`}
            </p>
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  const p = Math.max(1, page - 1);
                  setPage(p);
                  fetchData(p);
                }}
                disabled={page === 1}
                className="w-8 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#232640] disabled:opacity-30 transition-colors"
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </button>
              {Array.from({ length: Math.min(data.totalPages, 7) }, (_, i) => {
                let pg = i + 1;
                if (data.totalPages > 7) {
                  if (page <= 4) pg = i + 1;
                  else if (page >= data.totalPages - 3)
                    pg = data.totalPages - 6 + i;
                  else pg = page - 3 + i;
                }
                return (
                  <button
                    key={pg}
                    onClick={() => {
                      setPage(pg);
                      fetchData(pg);
                    }}
                    className={`w-8 h-8 rounded-lg border text-xs font-semibold transition-colors
           ${
             pg === page
               ? "bg-[#4f46e5] border-[#4f46e5] text-white"
               : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#232640]"
           }`}
                  >
                    {pg}
                  </button>
                );
              })}
              <button
                onClick={() => {
                  const p = Math.min(data.totalPages, page + 1);
                  setPage(p);
                  fetchData(p);
                }}
                disabled={page === data.totalPages}
                className="w-8 h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#232640] disabled:opacity-30 transition-colors"
              >
                <ChevronRightIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Read-only notice */}
      <div className="mt-4 flex items-center gap-2 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800">
        <ShieldCheckIcon className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
        <p className="text-xs text-amber-700 dark:text-amber-400 ">
          {lang === "lo"
            ? "ຂໍ້ມູນ Audit Log ເປັນຂໍ້ມູນ Read-only — ຫ້າມລຶບ ຫຼື ແກ້ໄຂໂດຍເດັດຂາດ ເພື່ອຄວາມໜ້າເຊື່ອຖືຂອງລະບົບ"
            : "Audit Log data is strictly read-only. Deletion or modification is prohibited to maintain system integrity."}
        </p>
      </div>
    </div>
  );
}
