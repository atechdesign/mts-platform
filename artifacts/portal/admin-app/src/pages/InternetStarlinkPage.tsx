import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  WifiIcon,
  WifiOffIcon,
  SatelliteIcon,
  MapPinIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ActivityIcon,
  SearchIcon,
  RefreshCwIcon,
} from "lucide-react";
import { useLanguage } from "@admin/lib/useLanguage";
import { normalizeSearchText } from "@admin/lib/searchText";
import { formatNumber } from "@admin/lib/utils";

const lo = (lao: string, en: string) =>
  ({ lo: lao, en })[typeof window !== "undefined" ? "lo" : "lo"] || lao;

interface StarlinkSite {
  id: number;
  nameLo: string;
  nameEn: string;
  ipAddress: string;
  deviceId: string;
  status: "online" | "offline" | "warning";
  downloadMbps: number;
  uploadMbps: number;
  latencyMs: number;
  lat: number;
  lng: number;
  provinceLo: string;
  provinceEn: string;
  lastSeen: string;
}

const SITES: StarlinkSite[] = [
  {
    id: 1,
    nameLo: "ບໍ່ແຮ່ ທອງຄຳ ວັງວຽງ",
    nameEn: "Vang Vieng Gold Mine",
    ipAddress: "192.168.1.10",
    deviceId: "SL-VV-001",
    status: "online",
    downloadMbps: 187,
    uploadMbps: 22,
    latencyMs: 42,
    lat: 18.93,
    lng: 102.45,
    provinceLo: "ວຽງຈັນ",
    provinceEn: "Vientiane",
    lastSeen: "ດຽວນີ້",
  },
  {
    id: 2,
    nameLo: "ດ່ານຊັ່ງ WIM ສາວັນນະເຂດ",
    nameEn: "Savannakhet WIM Station",
    ipAddress: "10.0.2.55",
    deviceId: "SL-SK-002",
    status: "online",
    downloadMbps: 204,
    uploadMbps: 28,
    latencyMs: 38,
    lat: 16.55,
    lng: 104.75,
    provinceLo: "ສາວັນນະເຂດ",
    provinceEn: "Savannakhet",
    lastSeen: "ດຽວນີ້",
  },
  {
    id: 3,
    nameLo: "ບໍ່ທອງແດງ ໄຊຍະບູລີ",
    nameEn: "Xayaboury Copper Mine",
    ipAddress: "172.16.0.8",
    deviceId: "SL-XB-003",
    status: "offline",
    downloadMbps: 0,
    uploadMbps: 0,
    latencyMs: 0,
    lat: 19.25,
    lng: 101.71,
    provinceLo: "ໄຊຍະບູລີ",
    provinceEn: "Xayaboury",
    lastSeen: "2 ຊົ່ວໂມງກ່ອນ",
  },
  {
    id: 4,
    nameLo: "ຈຸດກວດ GPS ຫຼວງພະບາງ",
    nameEn: "Luang Prabang GPS Checkpoint",
    ipAddress: "192.168.10.1",
    deviceId: "SL-LP-004",
    status: "online",
    downloadMbps: 156,
    uploadMbps: 19,
    latencyMs: 55,
    lat: 19.89,
    lng: 102.13,
    provinceLo: "ຫຼວງພະບາງ",
    provinceEn: "Luang Prabang",
    lastSeen: "ດຽວນີ້",
  },
  {
    id: 5,
    nameLo: "ດ່ານຊາຍແດນ ຄຳມ່ວນ",
    nameEn: "Khammuane Border Station",
    ipAddress: "10.10.5.22",
    deviceId: "SL-KM-005",
    status: "warning",
    downloadMbps: 34,
    uploadMbps: 6,
    latencyMs: 210,
    lat: 17.41,
    lng: 104.8,
    provinceLo: "ຄຳມ່ວນ",
    provinceEn: "Khammuane",
    lastSeen: "5 ນາທີກ່ອນ",
  },
  {
    id: 6,
    nameLo: "ບໍ່ຜະລິດ ອັດຕະປື",
    nameEn: "Attapeu Production Site",
    ipAddress: "192.168.50.3",
    deviceId: "SL-AT-006",
    status: "online",
    downloadMbps: 198,
    uploadMbps: 25,
    latencyMs: 44,
    lat: 14.8,
    lng: 106.84,
    provinceLo: "ອັດຕະປື",
    provinceEn: "Attapeu",
    lastSeen: "ດຽວນີ້",
  },
  {
    id: 7,
    nameLo: "ສູນ CCTV ຜົ້ງສາລີ",
    nameEn: "Phongsali CCTV Hub",
    ipAddress: "10.20.1.77",
    deviceId: "SL-PS-007",
    status: "offline",
    downloadMbps: 0,
    uploadMbps: 0,
    latencyMs: 0,
    lat: 21.68,
    lng: 102.11,
    provinceLo: "ຜົ້ງສາລີ",
    provinceEn: "Phongsali",
    lastSeen: "6 ຊົ່ວໂມງກ່ອນ",
  },
  {
    id: 8,
    nameLo: "ໂຄງການຊ່ອງຢ່ວງ ຫຼວງນ້ຳທາ",
    nameEn: "Luang Namtha Project",
    ipAddress: "172.31.0.14",
    deviceId: "SL-LN-008",
    status: "online",
    downloadMbps: 220,
    uploadMbps: 30,
    latencyMs: 36,
    lat: 20.95,
    lng: 101.41,
    provinceLo: "ຫຼວງນ້ຳທາ",
    provinceEn: "Luang Namtha",
    lastSeen: "ດຽວນີ້",
  },
  {
    id: 9,
    nameLo: "ດ່ານ WIM ຈຳປາສັກ",
    nameEn: "Champasak WIM",
    ipAddress: "192.168.20.9",
    deviceId: "SL-CP-009",
    status: "online",
    downloadMbps: 175,
    uploadMbps: 21,
    latencyMs: 48,
    lat: 14.88,
    lng: 105.86,
    provinceLo: "ຈຳປາສັກ",
    provinceEn: "Champasak",
    lastSeen: "ດຽວນີ້",
  },
  {
    id: 10,
    nameLo: "ສະຖານີ IoT ເຊກອງ",
    nameEn: "Sekong IoT Station",
    ipAddress: "10.5.3.101",
    deviceId: "SL-SG-010",
    status: "warning",
    downloadMbps: 58,
    uploadMbps: 9,
    latencyMs: 185,
    lat: 15.55,
    lng: 106.98,
    provinceLo: "ເຊກອງ",
    provinceEn: "Sekong",
    lastSeen: "12 ນາທີກ່ອນ",
  },
];

const STATUS_CONFIG = {
  online: {
    dot: "🟢",
    labelLo: "Online",
    labelEn: "Online",
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800",
  },
  warning: {
    dot: "🟡",
    labelLo: "ສັນຍານອ່ອນ",
    labelEn: "Weak Signal",
    badge:
      "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800",
  },
  offline: {
    dot: "🔴",
    labelLo: "Offline",
    labelEn: "Offline",
    badge:
      "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800",
  },
};

// Raw row from GET /api/starlink/sites (starlink_sites table). Telemetry the
// elaborate UI shows (ip / download / upload / latency / province) isn't a
// first-class column — it rides in the `metadata` jsonb when present.
interface StarlinkSiteRow {
  id: number;
  siteName: string;
  terminalId: string | null;
  status: string | null;
  lastOnlineAt: string | null;
  signalStrength: string | number | null;
  monthlyUsageGb: string | number | null;
  lat: string | number | null;
  lng: string | number | null;
  notes: string | null;
  metadata?: Record<string, unknown> | null;
}

function normalizeStatus(s: string | null | undefined): StarlinkSite["status"] {
  const v = String(s ?? "").toLowerCase();
  if (v === "online") return "online";
  if (v === "warning" || v === "weak") return "warning";
  return "offline";
}

function mapSite(r: StarlinkSiteRow): StarlinkSite {
  const m = (r.metadata ?? {}) as Record<string, unknown>;
  const num = (x: unknown) => Number(x) || 0;
  const str = (x: unknown, fallback = "") =>
    x == null ? fallback : String(x);
  return {
    id: r.id,
    nameLo: r.siteName || "",
    nameEn: str(m.nameEn, r.siteName || ""),
    ipAddress: str(m.ipAddress ?? m.ip, "—"),
    deviceId: r.terminalId || "",
    status: normalizeStatus(r.status),
    downloadMbps: num(m.downloadMbps),
    uploadMbps: num(m.uploadMbps),
    latencyMs: num(m.latencyMs),
    lat: num(r.lat),
    lng: num(r.lng),
    provinceLo: str(m.provinceLo ?? m.province),
    provinceEn: str(m.provinceEn ?? m.province),
    lastSeen: r.lastOnlineAt
      ? new Date(r.lastOnlineAt).toLocaleString()
      : "—",
  };
}

export default function InternetStarlinkPage() {
  const { language } = useLanguage();
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "online" | "offline" | "warning"
  >("all");

  const t = (lo: string, en: string) => (language === "lo" ? lo : en);

  // Real data from the existing backend endpoint (was a hardcoded `SITES` mock).
  const { data, isLoading, refetch, isFetching } = useQuery<StarlinkSiteRow[]>({
    queryKey: ["/api/starlink/sites"],
  });
  const sites = useMemo(() => (data ?? []).map(mapSite), [data]);

  const total = sites.length;
  const online = sites.filter((s) => s.status === "online").length;
  const offline = sites.filter((s) => s.status === "offline").length;
  const warning = sites.filter((s) => s.status === "warning").length;

  const filtered = sites.filter((s) => {
    const matchSearch =
      search === "" ||
      s.nameLo.includes(search) ||
      normalizeSearchText(s.nameEn).includes(normalizeSearchText(search)) ||
      s.ipAddress.includes(search) ||
      normalizeSearchText(s.deviceId).includes(normalizeSearchText(search)) ||
      s.provinceLo.includes(search);
    const matchStatus = statusFilter === "all" || s.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const handleSiteClick = (site: StarlinkSite) => {
    navigate(
      `/field-maps?lat=${site.lat}&lng=${site.lng}&site=${encodeURIComponent(site.deviceId)}`,
    );
  };

  const summaryCards = [
    {
      label: t("ສະຖານີທັງໝົດ", "Total Stations"),
      value: total,
      icon: SatelliteIcon,
      color: "text-[#4f46e5]",
      bg: "bg-[#4f46e5]/10 dark:bg-[#4f46e5]/20",
      border: "border-[#4f46e5]/20",
    },
    {
      label: t("Online ດຽວນີ້", "Online Now"),
      value: online,
      icon: WifiIcon,
      color: "text-emerald-600 dark:text-emerald-400",
      bg: "bg-emerald-50 dark:bg-emerald-900/20",
      border: "border-emerald-200 dark:border-emerald-800",
    },
    {
      label: t("Offline / ສັນຍານອ່ອນ", "Offline / Warning"),
      value: offline + warning,
      icon: WifiOffIcon,
      color: "text-red-500 dark:text-red-400",
      bg: "bg-red-50 dark:bg-red-900/20",
      border: "border-red-200 dark:border-red-800",
    },
  ];

  const filterTabs: { key: typeof statusFilter; lo: string; en: string }[] = [
    { key: "all", lo: "ທັງໝົດ", en: "All" },
    { key: "online", lo: "Online", en: "Online" },
    { key: "warning", lo: "ສັນຍານອ່ອນ", en: "Warning" },
    { key: "offline", lo: "Offline", en: "Offline" },
  ];

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen font-['Noto_Sans_Lao','Inter',sans-serif]">
      {/* Sticky header bar */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-2 pb-3 px-4 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        {/* Title row */}
        <div className="flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-[#4f46e5]/10 dark:bg-[#4f46e5]/20 border border-[#4f46e5]/20">
            <SatelliteIcon className="w-5 h-5 text-[#4f46e5]" />
          </div>
          <div>
            <h1 className="text-[15px] font-bold text-[#1e2235] dark:text-white leading-tight">
              {t("ອິນເຕີເນັດ & Starlink", "Internet & Starlink")}
            </h1>
            <p className="text-[11px] text-[#6b7280] dark:text-[#8892b0]">
              {t(
                "ຕິດຕາມສະຖານະການເຊື່ອມຕໍ່ Starlink ທົ່ວໄຊ",
                "Monitor Starlink connectivity across all sites",
              )}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="h-8 w-8 flex items-center justify-center rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#6b7280] dark:text-[#8892b0] hover:text-[#4f46e5] transition-colors disabled:opacity-50"
              title={t("ໂຫຼດຂໍ້ມູນໃໝ່", "Refresh")}
            >
              <RefreshCwIcon
                className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* Summary cards */}
        <div className="grid grid-cols-3 gap-3">
          {summaryCards.map((card) => (
            <div
              key={card.label}
              className={`rounded-[20px] border ${card.border} ${card.bg} px-4 py-3 flex items-center gap-3`}
            >
              <div
                className={`flex items-center justify-center w-9 h-9 rounded-xl bg-white/60 dark:bg-black/20`}
              >
                <card.icon className={`w-5 h-5 ${card.color}`} />
              </div>
              <div>
                <div
                  className={`text-[22px] font-bold leading-none ${card.color}`}
                >
                  {formatNumber(card.value)}
                </div>
                <div className="text-[11px] text-[#6b7280] dark:text-[#8892b0] mt-0.5 leading-tight">
                  {card.label}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Search + filter row */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2">
          <div className="relative flex-1 w-full">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#9ca3af]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t(
                "ຄົ້ນຫາ ຊື່ສະຖານີ, IP, Device ID...",
                "Search site, IP, Device ID...",
              )}
              className="w-full h-9 pl-8 pr-3 text-sm rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#1e2235] dark:text-white placeholder:text-[#9ca3af] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
            />
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            {filterTabs.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                className={`h-9 px-3 rounded-xl text-xs font-medium border transition-colors ${
                  statusFilter === tab.key
                    ? "bg-[#4f46e5] text-white border-[#4f46e5]"
                    : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#6b7280] dark:text-[#8892b0] hover:text-[#4f46e5]"
                }`}
              >
                {language === "lo" ? tab.lo : tab.en}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table content */}
      <div className="px-4 sm:px-6 pb-10">
        <div className="rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#151827]">
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#6b7280] dark:text-[#8892b0] uppercase tracking-wide whitespace-nowrap">
                    #
                  </th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#6b7280] dark:text-[#8892b0] uppercase tracking-wide whitespace-nowrap">
                    {t("ຊື່ສະຖານີ", "Site Name")}
                  </th>
                  <th className="text-left px-4 py-3 text-[11px] font-bold text-[#6b7280] dark:text-[#8892b0] uppercase tracking-wide whitespace-nowrap">
                    {t("IP / Device ID", "IP / Device ID")}
                  </th>
                  <th className="text-center px-4 py-3 text-[11px] font-bold text-[#6b7280] dark:text-[#8892b0] uppercase tracking-wide whitespace-nowrap">
                    {t("ສະຖານະ", "Status")}
                  </th>
                  <th className="text-right px-4 py-3 text-[11px] font-bold text-[#6b7280] dark:text-[#8892b0] uppercase tracking-wide whitespace-nowrap">
                    <span className="flex items-center justify-end gap-1">
                      <ArrowDownIcon className="w-3 h-3 text-emerald-500" />
                      {t("ດາວໂຫຼດ", "Download")}
                    </span>
                  </th>
                  <th className="text-right px-4 py-3 text-[11px] font-bold text-[#6b7280] dark:text-[#8892b0] uppercase tracking-wide whitespace-nowrap">
                    <span className="flex items-center justify-end gap-1">
                      <ArrowUpIcon className="w-3 h-3 text-blue-500" />
                      {t("ອັບໂຫຼດ", "Upload")}
                    </span>
                  </th>
                  <th className="text-right px-4 py-3 text-[11px] font-bold text-[#6b7280] dark:text-[#8892b0] uppercase tracking-wide whitespace-nowrap">
                    <span className="flex items-center justify-end gap-1">
                      <ActivityIcon className="w-3 h-3 text-amber-500" />
                      {t("Latency", "Latency")}
                    </span>
                  </th>
                  <th className="text-center px-4 py-3 text-[11px] font-bold text-[#6b7280] dark:text-[#8892b0] uppercase tracking-wide whitespace-nowrap">
                    {t("ແຜນທີ່", "Map")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="text-center py-12 text-[#9ca3af] dark:text-[#6b7280]"
                    >
                      <SatelliteIcon className="w-10 h-10 mx-auto mb-2 opacity-30" />
                      <div className="text-sm">
                        {isLoading
                          ? t("ກຳລັງໂຫຼດ...", "Loading...")
                          : t("ບໍ່ມີຂໍ້ມູນ", "No results found")}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filtered.map((site, idx) => {
                    const cfg = STATUS_CONFIG[site.status];
                    return (
                      <tr
                        key={site.id}
                        className="border-b border-[#f1f5f9] dark:border-[#1e2235] last:border-0 hover:bg-[#f8faff] dark:hover:bg-[#151827] transition-colors"
                      >
                        <td className="px-4 py-3 text-[#9ca3af] dark:text-[#4a5568] text-xs font-mono">
                          {idx + 1}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => handleSiteClick(site)}
                            className="group text-left"
                          >
                            <div className="flex items-center gap-2">
                              <div className="flex items-center justify-center w-7 h-7 rounded-lg bg-[#4f46e5]/10 dark:bg-[#4f46e5]/20 flex-shrink-0">
                                <SatelliteIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                              </div>
                              <div>
                                <div className="font-semibold text-[#4f46e5] dark:text-[#818cf8] group-hover:underline text-[13px] leading-tight">
                                  {language === "lo"
                                    ? site.nameLo
                                    : site.nameEn}
                                </div>
                                <div className="text-[11px] text-[#6b7280] dark:text-[#8892b0]">
                                  {language === "lo"
                                    ? site.provinceLo
                                    : site.provinceEn}
                                </div>
                              </div>
                            </div>
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-mono text-[12px] text-[#1e2235] dark:text-[#cbd5e1]">
                            {site.ipAddress}
                          </div>
                          <div className="font-mono text-[10px] text-[#9ca3af] dark:text-[#4a5568] mt-0.5">
                            {site.deviceId}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${cfg.badge}`}
                          >
                            <span className="text-[10px]">{cfg.dot}</span>
                            {language === "lo" ? cfg.labelLo : cfg.labelEn}
                          </span>
                          {site.status !== "offline" && (
                            <div className="text-[10px] text-[#9ca3af] mt-1">
                              {site.lastSeen}
                            </div>
                          )}
                          {site.status === "offline" && (
                            <div className="text-[10px] text-red-400 mt-1">
                              {site.lastSeen}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {site.status === "offline" ? (
                            <span className="text-[#9ca3af] text-xs">—</span>
                          ) : (
                            <div>
                              <span
                                className={`text-[13px] font-bold ${site.status === "warning" ? "text-amber-500" : "text-emerald-600 dark:text-emerald-400"}`}
                              >
                                {formatNumber(site.downloadMbps)}
                              </span>
                              <span className="text-[10px] text-[#9ca3af] ml-0.5">
                                Mbps
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {site.status === "offline" ? (
                            <span className="text-[#9ca3af] text-xs">—</span>
                          ) : (
                            <div>
                              <span
                                className={`text-[13px] font-bold ${site.status === "warning" ? "text-amber-500" : "text-blue-600 dark:text-blue-400"}`}
                              >
                                {formatNumber(site.uploadMbps)}
                              </span>
                              <span className="text-[10px] text-[#9ca3af] ml-0.5">
                                Mbps
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {site.status === "offline" ? (
                            <span className="text-[#9ca3af] text-xs">—</span>
                          ) : (
                            <div>
                              <span
                                className={`text-[13px] font-bold ${
                                  site.latencyMs > 150
                                    ? "text-red-500"
                                    : site.latencyMs > 80
                                      ? "text-amber-500"
                                      : "text-[#1e2235] dark:text-white"
                                }`}
                              >
                                {formatNumber(site.latencyMs)}
                              </span>
                              <span className="text-[10px] text-[#9ca3af] ml-0.5">
                                ms
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            onClick={() => handleSiteClick(site)}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#151827] text-[11px] text-[#4f46e5] dark:text-[#818cf8] hover:bg-[#4f46e5]/10 transition-colors"
                            title={t("ເບິ່ງໃນແຜນທີ່ GIS", "View on GIS Map")}
                          >
                            <MapPinIcon className="w-3 h-3" />
                            {t("GIS", "GIS")}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Footer */}
          <div className="px-4 py-3 border-t border-[#f1f5f9] dark:border-[#1e2235] flex items-center justify-between">
            <span className="text-[11px] text-[#9ca3af] dark:text-[#6b7280]">
              {t(
                `ສະແດງ ${formatNumber(filtered.length)} / ${formatNumber(total)} ສະຖານີ`,
                `Showing ${formatNumber(filtered.length)} of ${formatNumber(total)} sites`,
              )}
            </span>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-[10px]">🟢</span>
                <span className="text-[11px] text-[#6b7280] dark:text-[#8892b0]">
                  {formatNumber(online)} Online
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px]">🟡</span>
                <span className="text-[11px] text-[#6b7280] dark:text-[#8892b0]">
                  {formatNumber(warning)} {t("ສັນຍານອ່ອນ", "Warning")}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px]">🔴</span>
                <span className="text-[11px] text-[#6b7280] dark:text-[#8892b0]">
                  {formatNumber(offline)} Offline
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
