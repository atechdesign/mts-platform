// CompanyStockyardSection — embedded view of /stockyard design, scoped to
// a single company's stockpiles. Mirrors the standalone StockYardPage chrome
// (KPI strip, search & filter, mineral inventory bar, optional alert banner,
// card view, table view, Movement / Verify / Lock modals), but drops the
// page-level sticky header/breadcrumb so the section fits inside a tab body.
//
// Data source: the existing `companyStockpiles` rows already fetched by the
// parent CompanyDetailPage. Each DB row is mapped into a `StockYard` shape;
// fields missing from the DB are synthesized from the row's name/size/capacity
// (rotating mineral assignment, capacity → capacityTons or sizeHa × 250,
// current → 60 % of capacity, empty movements list, etc.) so the design lights
// up even when the DB doesn't track movement history yet. Mutations
// (movement / verify / lock) stay local for now — wiring them back to the
// /api/stockpiles store can come in a follow-up when that data exists.
//
// Filters dropped vs the standalone page: ແຂວງ (already implied — single
// company), and the page-level "Add Yard" button (CRUD lives in the
// dedicated /stockyard page). Kept: search, mineral filter, status filter,
// card/table view toggle, Export CSV.

import { useMemo, useState } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { NumberInput } from "@/components/NumberInput";
import {
  PlusIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  PackageIcon,
  CalendarIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  SearchIcon,
  FilterIcon,
  DownloadIcon,
  MapPinIcon,
  ShieldCheckIcon,
  LockIcon,
  UnlockIcon,
  LayoutGridIcon,
  TableIcon,
  ChevronDownIcon,
  CheckIcon,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { normalizeSearchText } from "@/lib/searchText";
import { MTSTableFooter, usePagedSlice } from "@/components/MTSTableFooter";

/* ─────────────────────────── Types ─────────────────────────── */
type Mineral = "ທອງຄຳ" | "ທອງແດງ" | "ແຮ່ເຫຼັກ" | "ຖ່ານຫີນ" | "ແຮ່ດີບຸກ";
type MovementType = "in" | "out";

interface Movement {
  id: number;
  type: MovementType;
  amount: number;
  reason: string;
  date: string;
  verified: boolean;
  flagged?: boolean;
}

interface StockYard {
  id: string;
  name: string;
  nameLo: string;
  project: string;
  projectLo: string;
  province: string;
  mineral: Mineral;
  mineralEn: string;
  capacity: number;
  current: number;
  lastUpdated: string;
  movements: Movement[];
  locked: boolean;
  verified: boolean;
  utilTarget: number;
  alertUnauthorized?: boolean;
}

/* ─────────────────────────── Constants ─────────────────────────── */
const MINERAL_COLORS: Record<
  Mineral,
  { bg: string; text: string; glow: string; track: string; hex: string }
> = {
  ທອງຄຳ: { bg: "#fef3c7", text: "#b45309", glow: "#f59e0b", track: "#fbbf24", hex: "#f59e0b" },
  ທອງແດງ: { bg: "#fce7f3", text: "#be185d", glow: "#ec4899", track: "#f472b6", hex: "#ec4899" },
  ແຮ່ເຫຼັກ: { bg: "#fee2e2", text: "#b91c1c", glow: "#ef4444", track: "#f87171", hex: "#ef4444" },
  ຖ່ານຫີນ: { bg: "#f1f5f9", text: "#334155", glow: "#64748b", track: "#94a3b8", hex: "#64748b" },
  ແຮ່ດີບຸກ: { bg: "#ede9fe", text: "#6d28d9", glow: "#8b5cf6", track: "#a78bfa", hex: "#8b5cf6" },
};

const MINERAL_KEYS = Object.keys(MINERAL_COLORS) as Mineral[];

/* ─────────────────────────── Helpers ─────────────────────────── */
function getStatus(
  pct: number,
  locked: boolean,
): { key: string; color: string; icon: any; lo: string } {
  if (locked) return { key: "locked", color: "#6b7280", icon: LockIcon, lo: "ລະງັບໃຊ້" };
  if (pct >= 95) return { key: "critical", color: "#ef4444", icon: AlertTriangleIcon, lo: "ວິກິດ" };
  if (pct >= 80) return { key: "warning", color: "#f59e0b", icon: AlertTriangleIcon, lo: "ໃກ້ເຕັມ" };
  if (pct < 15) return { key: "empty", color: "#64748b", icon: PackageIcon, lo: "ຕ່ຳ" };
  return { key: "normal", color: "#22c55e", icon: CheckCircle2Icon, lo: "ປົກກະຕິ" };
}

function CircularProgress({
  pct,
  color,
  track,
  size = 80,
}: {
  pct: number;
  color: string;
  track: string;
  size?: number;
}) {
  const r = (size / 2) * 0.72;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(100, Math.max(0, pct)) / 100) * circ;
  const cx = size / 2;
  const cy = size / 2;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="rotate-[-90deg]"
    >
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={track} strokeWidth="8" opacity="0.2" />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="8"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        strokeLinecap="round"
        style={{
          transition: "stroke-dashoffset 0.8s ease",
          filter: `drop-shadow(0 0 4px ${color})`,
        }}
      />
    </svg>
  );
}

function fmt(n: number | string | null | undefined) {
  const x = Number(String(n).replace(/,/g, ""));
  return Number.isFinite(x) ? x.toLocaleString("en-US") : "—";
}

/* ──────────────────── Map DB stockpile → StockYard shape ──────────────────── */
function pickMineral(raw: any, idx: number): Mineral {
  const candidates = [raw?.mineral, raw?.mineralName, raw?.mineralNameLao]
    .filter(Boolean)
    .map((s: any) => String(s));
  for (const c of candidates) {
    for (const k of MINERAL_KEYS) {
      if (c.includes(k)) return k;
    }
  }
  return MINERAL_KEYS[idx % MINERAL_KEYS.length];
}

function toYards(
  rows: any[],
  fallbackProvince: string,
  fallbackProject: string,
): StockYard[] {
  return (rows || []).map((sp: any, idx: number) => {
    const sizeHa = Number(sp?.sizeHectare ?? sp?.size ?? 0);
    const capacityFromDb = Number(sp?.capacityTons ?? sp?.capacity ?? 0);
    const capacity =
      capacityFromDb > 0
        ? capacityFromDb
        : sizeHa > 0
          ? Math.round(sizeHa * 250)
          : 5000;
    const currentFromDb = Number(sp?.currentTons ?? sp?.current ?? NaN);
    const current = Number.isFinite(currentFromDb)
      ? Math.max(0, Math.min(capacity, currentFromDb))
      : Math.round(capacity * 0.6);
    const mineral = pickMineral(sp, idx);
    const name = sp?.name || `Yard ${String(idx + 1).padStart(2, "0")}`;
    const province = sp?.province || fallbackProvince || "—";
    return {
      id: `Y${String(sp?.id ?? idx + 1).padStart(2, "0")}`,
      name,
      nameLo: name,
      project: sp?.projectName || fallbackProject || "—",
      projectLo: sp?.projectName || fallbackProject || "—",
      province,
      mineral,
      mineralEn: mineral,
      capacity,
      current,
      lastUpdated:
        sp?.updatedAt?.toString().slice(0, 10) ||
        sp?.createdAt?.toString().slice(0, 10) ||
        new Date().toISOString().slice(0, 10),
      movements: [],
      locked: Boolean(sp?.locked ?? false),
      verified: Boolean(sp?.verified ?? false),
      utilTarget: Number(sp?.utilTarget ?? 70),
      alertUnauthorized: Boolean(sp?.alertUnauthorized ?? false),
    };
  });
}

/* ═══════════════════════════ MAIN ═══════════════════════════ */
export interface CompanyStockyardSectionProps {
  companyStockpiles: any[];
  fallbackProvince?: string;
  fallbackProject?: string;
}

export function CompanyStockyardSection({
  companyStockpiles,
  fallbackProvince = "",
  fallbackProject = "",
}: CompanyStockyardSectionProps) {
  const { language } = useLanguage();
  const isLo = language === "lo";

  // Initial yards derived from DB rows — keep as state so the local
  // mutations (movement / verify / lock) feel responsive even when not
  // persisted back to the API yet.
  const initial = useMemo(
    () => toYards(companyStockpiles, fallbackProvince, fallbackProject),
    [companyStockpiles, fallbackProvince, fallbackProject],
  );
  const [yards, setYards] = useState<StockYard[]>(initial);

  // Re-seed when the company stockpiles change (e.g. parent refetched).
  useMemoSync(initial, setYards);

  const [viewMode, setViewMode] = useState<"card" | "table">("card");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("ທັງໝົດ");
  const [filterMineral, setFilterMineral] = useState("ທັງໝົດ");

  /* movement modal */
  const [modalYard, setModalYard] = useState<StockYard | null>(null);
  const [movType, setMovType] = useState<MovementType>("in");
  const [movAmount, setMovAmount] = useState("");
  const [movReason, setMovReason] = useState("");

  /* verify confirm modal */
  const [verifyYard, setVerifyYard] = useState<StockYard | null>(null);
  const [lockYard, setLockYard] = useState<StockYard | null>(null);

  /* analytics */
  const totalCapacity = yards.reduce((s, y) => s + y.capacity, 0);
  const totalCurrent = yards.reduce((s, y) => s + y.current, 0);
  const avgUsed =
    totalCapacity > 0 ? Math.round((totalCurrent / totalCapacity) * 100) : 0;
  const alertCount = yards.filter((y) => y.alertUnauthorized).length;
  const lockedCount = yards.filter((y) => y.locked).length;

  const mineralSummary = useMemo(() => {
    const map: Record<string, { volume: number; color: string }> = {};
    yards.forEach((y) => {
      if (!map[y.mineral])
        map[y.mineral] = { volume: 0, color: MINERAL_COLORS[y.mineral]?.hex };
      map[y.mineral].volume += y.current;
    });
    return Object.entries(map).map(([name, v]) => ({ name, ...v }));
  }, [yards]);

  const projectCount = useMemo(
    () => new Set(yards.map((y) => y.project).filter((s) => s && s !== "—")).size,
    [yards],
  );
  const provinceCount = useMemo(
    () =>
      new Set(yards.map((y) => y.province).filter((s) => s && s !== "—")).size,
    [yards],
  );

  /* filtered yards */
  const filtered = useMemo(() => {
    return yards.filter((y) => {
      const pct = y.capacity > 0 ? Math.round((y.current / y.capacity) * 100) : 0;
      const st = getStatus(pct, y.locked);
      const matchSearch =
        !search ||
        y.nameLo.includes(search) ||
        normalizeSearchText(y.name).includes(normalizeSearchText(search)) ||
        y.projectLo.includes(search) ||
        normalizeSearchText(y.project).includes(normalizeSearchText(search));
      const matchMineral =
        filterMineral === "ທັງໝົດ" || y.mineral === filterMineral;
      const matchStatus =
        filterStatus === "ທັງໝົດ" ||
        (filterStatus === "critical" &&
          (st.key === "critical" || st.key === "warning")) ||
        (filterStatus === "empty" && st.key === "empty") ||
        (filterStatus === "locked" && y.locked) ||
        (filterStatus === "alert" && y.alertUnauthorized);
      return matchSearch && matchMineral && matchStatus;
    });
  }, [yards, search, filterMineral, filterStatus]);

  // Page-window the table view. Card view stays unpaginated since the
  // user is already grouping/grokking visually.
  const {
    sliced: pagedYards,
    page: yardsPage,
    setPage: setYardsPage,
    pageSize: yardsPageSize,
    setPageSize: setYardsPageSize,
  } = usePagedSlice(filtered, 10);

  /* actions */
  function handleSaveMovement() {
    if (
      !modalYard ||
      !movAmount ||
      isNaN(Number(movAmount)) ||
      Number(movAmount) <= 0
    )
      return;
    const delta = movType === "in" ? Number(movAmount) : -Number(movAmount);
    setYards((prev) =>
      prev.map((y) => {
        if (y.id !== modalYard.id) return y;
        const newCurrent = Math.max(0, Math.min(y.capacity, y.current + delta));
        const mov: Movement = {
          id: Date.now(),
          type: movType,
          amount: Number(movAmount),
          reason: movReason || (movType === "in" ? "Inflow" : "Outflow"),
          date: new Date().toISOString().slice(0, 10),
          verified: false,
        };
        return {
          ...y,
          current: newCurrent,
          lastUpdated: new Date().toISOString().slice(0, 10),
          movements: [mov, ...y.movements],
        };
      }),
    );
    setModalYard(null);
    setMovAmount("");
    setMovReason("");
    setMovType("in");
  }

  function handleVerify(id: string) {
    setYards((prev) =>
      prev.map((y) =>
        y.id === id ? { ...y, verified: true, alertUnauthorized: false } : y,
      ),
    );
    setVerifyYard(null);
  }

  function handleToggleLock(id: string) {
    setYards((prev) =>
      prev.map((y) => (y.id === id ? { ...y, locked: !y.locked } : y)),
    );
    setLockYard(null);
  }

  function handleExportCSV() {
    const rows = [
      ["ID", "ລານ", "ແຂວງ", "ໂຄງການ", "ແຮ່ທາດ", "ຄວາມຈຸ (T)", "ມີໃນລານ (T)", "% ນຳໃຊ້", "ສະຖານະ"],
      ...filtered.map((y) => {
        const pct = y.capacity > 0 ? Math.round((y.current / y.capacity) * 100) : 0;
        const st = getStatus(pct, y.locked);
        return [
          y.id,
          y.nameLo,
          y.province,
          y.projectLo,
          y.mineral,
          y.capacity,
          y.current,
          pct + "%",
          st.lo,
        ];
      }),
    ]
      .map((r) => r.join(","))
      .join("\n");
    const blob = new Blob(["﻿" + rows], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ລານພັກແຮ່ທາດ.csv";
    a.click();
  }

  /* ── Empty state — when the company has zero stockpile rows in the DB ── */
  if (!yards || yards.length === 0) {
    return (
      <div className="space-y-5">
        <h2 className="font-bold text-[#1e293b] dark:text-white text-lg">ຂໍ້ມູນລານພັກແຮ່ທາດ</h2>
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5 sm:p-6">
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="bg-[#f1f5f9] rounded-full p-4 mb-3">
              <PackageIcon className="size-8 text-[#94a3b8]" />
            </div>
            <p className="text-sm text-[#94a3b8] mb-1">
              ຍັງບໍ່ມີຂໍ້ມູນລານພັກແຮ່ທາດສຳລັບບໍລິສັດນີ້
            </p>
            <p className="text-xs text-[#c0c7d1]">
              ເພີ່ມລານພັກແຮ່ທາດເພື່ອເລີ່ມການຈັດການ
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Section header — replaces the standalone page's sticky header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold text-[#1e293b] dark:text-white text-lg">ຂໍ້ມູນລານພັກແຮ່ທາດ</h2>
        <button
          onClick={handleExportCSV}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] text-xs font-medium hover:bg-[#f1f5f9]"
        >
          <DownloadIcon className="w-3.5 h-3.5" />
          Export CSV
        </button>
      </div>

      {/* ── KPI cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-4">
          <p className="text-xs text-[#64748b] mb-1">ລານທັງໝົດ</p>
          <p className="text-2xl font-bold text-[#4f46e5]">{yards.length}</p>
          <p className="text-[10px] text-[#94a3b8] mt-0.5">
            {fmt(projectCount)} ໂຄງການ · {fmt(provinceCount)} ແຂວງ
          </p>
        </div>
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-4">
          <p className="text-xs text-[#64748b] mb-1">ບໍລິມາດລວມໃນສາງ</p>
          <p className="text-2xl font-bold text-[#059669]">{fmt(totalCurrent)}</p>
          <p className="text-[10px] text-[#94a3b8] mt-0.5">
            / {fmt(totalCapacity)} T · {formatNumber(avgUsed)}% ໃຊ້ງານ
          </p>
        </div>
        <div
          className={`bg-white dark:bg-[#1a1d2e] rounded-2xl border p-4 ${alertCount > 0 ? "border-[#fca5a5]" : "border-[#e2e8f0] dark:border-[#2d3348]"}`}
        >
          <p className="text-xs text-[#64748b] mb-1">ການແຈ້ງເຕືອນ</p>
          <p
            className={`text-2xl font-bold ${alertCount > 0 ? "text-[#ef4444]" : "text-[#64748b]"}`}
          >
            {formatNumber(alertCount)}
          </p>
          <p className="text-[10px] text-[#94a3b8] mt-0.5">
            {alertCount > 0
              ? "⚠ ລານມີການເຄື່ອນໄຫວຜິດປົກກະຕິ"
              : "ບໍ່ມີເຫດຜິດປົກກະຕິ"}
          </p>
        </div>
        <div
          className={`bg-white dark:bg-[#1a1d2e] rounded-2xl border p-4 ${lockedCount > 0 ? "border-[#fde68a]" : "border-[#e2e8f0] dark:border-[#2d3348]"}`}
        >
          <p className="text-xs text-[#64748b] mb-1">ລານທີ່ລະງັບໃຊ້</p>
          <p
            className={`text-2xl font-bold ${lockedCount > 0 ? "text-[#d97706]" : "text-[#64748b]"}`}
          >
            {formatNumber(lockedCount)}
          </p>
          <p className="text-[10px] text-[#94a3b8] mt-0.5">
            {lockedCount > 0
              ? `${lockedCount} ລານ ຢຸດດຳເນີນການ`
              : "ທຸກລານດຳເນີນປົກກະຕິ"}
          </p>
        </div>
      </div>

      {/* ── Search & filter ── */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] px-4 py-3.5">
        <div className="flex items-center gap-1.5 mb-2.5">
          <SearchIcon className="w-3.5 h-3.5 text-[#4f46e5] shrink-0" />
          <span className="text-xs font-semibold text-[#4f46e5]">ຄົ້ນຫາ</span>
          <span className="text-[11px] text-[#94a3b8] hidden sm:inline">
            ຄົ້ນຫາ ຊື່ລານ, ໂຄງການ, ຫຼື ປະເພດແຮ່ທາດ
          </span>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <SearchIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isLo ? "ຄົ້ນຫາ ຊື່ລານ, ໂຄງການ..." : "Search yard, project..."}
              className="w-full h-9 pl-9 pr-3 rounded-xl bg-[#f8faff] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/10"
            />
          </div>
          {/* Mineral filter */}
          <div className="relative">
            <FilterIcon className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#94a3b8]" />
            <select
              value={filterMineral}
              onChange={(e) => setFilterMineral(e.target.value)}
              className={`h-9 pl-8 pr-7 rounded-xl border text-xs outline-none focus:border-[#4f46e5] appearance-none transition-colors ${
                filterMineral !== "ທັງໝົດ"
                  ? "bg-[#eef2ff] border-[#4f46e5] text-[#4f46e5]"
                  : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#475569]"
              }`}
            >
              <option value="ທັງໝົດ">ປະເພດແຮ່ທາດ ທັງໝົດ</option>
              {MINERAL_KEYS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <ChevronDownIcon className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-[#94a3b8] pointer-events-none" />
          </div>
          {/* Status filter */}
          <div className="relative">
            <LayoutGridIcon className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#94a3b8]" />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className={`h-9 pl-8 pr-7 rounded-xl border text-xs outline-none focus:border-[#4f46e5] appearance-none transition-colors ${
                filterStatus !== "ທັງໝົດ"
                  ? "bg-[#eef2ff] border-[#4f46e5] text-[#4f46e5]"
                  : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#475569]"
              }`}
            >
              <option value="ທັງໝົດ">ສະຖານະ ທັງໝົດ</option>
              <option value="critical">ໃກ້ເຕັມ / ວິກິດ</option>
              <option value="empty">ລະດັບຕ່ຳ</option>
              <option value="locked">ລະງັບໃຊ້</option>
              <option value="alert">ແຈ້ງເຕືອນ</option>
            </select>
            <ChevronDownIcon className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-[#94a3b8] pointer-events-none" />
          </div>
          <div className="w-px h-6 bg-[#e2e8f0]" />
          <div className="flex items-center bg-[#f8faff] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-0.5">
            <button
              onClick={() => setViewMode("card")}
              className={`flex items-center gap-1 h-7 px-3 rounded-lg text-xs font-semibold transition-all ${
                viewMode === "card"
                  ? "bg-[#4f46e5] text-white"
                  : "text-[#94a3b8] hover:text-[#475569]"
              }`}
            >
              <LayoutGridIcon className="w-3.5 h-3.5" /> Cards
            </button>
            <button
              onClick={() => setViewMode("table")}
              className={`flex items-center gap-1 h-7 px-3 rounded-lg text-xs font-semibold transition-all ${
                viewMode === "table"
                  ? "bg-[#4f46e5] text-white"
                  : "text-[#94a3b8] hover:text-[#475569]"
              }`}
            >
              <TableIcon className="w-3.5 h-3.5" /> ຕາຕະລາງ
            </button>
          </div>
          <span className="text-xs text-[#94a3b8]">
            {filtered.length}/{yards.length} ລານ
          </span>
        </div>
      </div>

      {/* ── Mineral inventory bar ── */}
      {totalCurrent > 0 && (
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-bold text-[#1e293b] dark:text-white">
              ສາງແຮ່ທາດລວມ ແຍກຕາມປະເພດ
            </p>
            <span className="text-xs text-[#94a3b8]">Company Ore Inventory</span>
          </div>
          <div className="flex flex-wrap gap-3">
            {mineralSummary.map((m) => (
              <div
                key={m.name}
                className="flex items-center gap-2 bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl px-3 py-2 min-w-[160px]"
              >
                <div
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: m.color }}
                />
                <div>
                  <p className="text-xs font-semibold text-[#1e293b] dark:text-white">{m.name}</p>
                  <p className="text-[11px] text-[#64748b]">{fmt(m.volume)} T</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-3 h-3 rounded-full overflow-hidden flex bg-[#f1f5f9]">
            {mineralSummary.map((m) => (
              <div
                key={m.name}
                className="h-full transition-all"
                title={m.name}
                style={{
                  width: `${((m.volume / totalCurrent) * 100).toFixed(1)}%`,
                  backgroundColor: m.color,
                }}
              />
            ))}
          </div>
          <div className="flex gap-3 mt-1.5 flex-wrap">
            {mineralSummary.map((m) => (
              <span key={m.name} className="text-[10px] text-[#64748b]">
                <span style={{ color: m.color }}>■</span> {m.name}{" "}
                {((m.volume / totalCurrent) * 100).toFixed(0)}%
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Alert banner ── */}
      {alertCount > 0 && (
        <div className="bg-[#fef2f2] border border-[#fca5a5] rounded-2xl p-3.5 flex items-start gap-3">
          <AlertTriangleIcon className="w-5 h-5 text-[#ef4444] shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-bold text-[#b91c1c]">
              ⚠ ພົບການເຄື່ອນໄຫວແຮ່ທາດ ທີ່ບໍ່ໄດ້ລາຍງານໃນລະບົບ
            </p>
            <p className="text-xs text-[#dc2626] mt-0.5">
              {yards.filter((y) => y.alertUnauthorized).map((y) => y.nameLo).join(", ")}
              {" "}— ກ່ຽວກັບ Outflow ທີ່ບໍ່ໄດ້ຮັບອະນຸຍາດ. ກະລຸນາຢັ້ງຢືນ ຫຼື ສືບສວນ.
            </p>
          </div>
        </div>
      )}

      {/* ── Card view ── */}
      {viewMode === "card" && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((yard) => {
            const pct = yard.capacity > 0
              ? Math.round((yard.current / yard.capacity) * 100)
              : 0;
            const colors = MINERAL_COLORS[yard.mineral];
            const status = getStatus(pct, yard.locked);
            const StatusIcon = status.icon;
            const vsTarget = pct - yard.utilTarget;
            return (
              <div
                key={yard.id}
                className={`bg-white dark:bg-[#1a1d2e] rounded-2xl border flex flex-col gap-3.5 p-4 transition-all
                  ${yard.locked ? "border-[#d1d5db] opacity-75" : yard.alertUnauthorized ? "border-[#fca5a5]" : "border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#c7d2fe] dark:border-[#312e5f]"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold"
                        style={{ backgroundColor: colors.bg, color: colors.text }}
                      >
                        <PackageIcon className="w-2.5 h-2.5" />
                        {yard.mineral}
                      </span>
                      {yard.alertUnauthorized && (
                        <span className="text-[9px] font-bold text-[#ef4444] bg-[#fef2f2] px-1.5 py-0.5 rounded-full border border-[#fca5a5]">
                          ⚠ Alert
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-bold text-[#1e293b] dark:text-white truncate">
                      {yard.nameLo}
                    </p>
                    <p className="text-[10px] text-[#64748b] truncate">
                      {yard.projectLo}
                    </p>
                    <p className="text-[10px] text-[#94a3b8] flex items-center gap-0.5 mt-0.5">
                      <MapPinIcon className="w-2.5 h-2.5" /> {yard.province}
                    </p>
                  </div>
                  <span
                    className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: status.color + "20",
                      color: status.color,
                    }}
                  >
                    <StatusIcon className="w-3 h-3" />
                    {status.lo}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <div className="relative shrink-0 w-[72px] h-[72px]">
                    <CircularProgress
                      pct={pct}
                      color={yard.locked ? "#9ca3af" : colors.glow}
                      track={colors.track}
                      size={72}
                    />
                    <div className="absolute inset-0 flex items-center justify-center flex-col">
                      <span
                        className="text-sm font-bold"
                        style={{ color: yard.locked ? "#9ca3af" : colors.glow }}
                      >
                        {pct}%
                      </span>
                      <span className="text-[8px] text-[#94a3b8]">ໃຊ້ງານ</span>
                    </div>
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div>
                      <p className="text-[9px] text-[#64748b]">ມີໃນລານ</p>
                      <p className="text-base font-bold text-[#1e293b] dark:text-white">
                        {fmt(yard.current)}
                        <span className="text-xs text-[#94a3b8] ml-1">T</span>
                      </p>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[#f1f5f9] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-700"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: yard.locked ? "#9ca3af" : colors.glow,
                        }}
                      />
                    </div>
                    <p className="text-[9px] text-[#94a3b8]">
                      ຄວາມຈຸ: {fmt(yard.capacity)} T
                    </p>
                    <p
                      className={`text-[9px] font-semibold ${
                        vsTarget > 0
                          ? "text-[#059669]"
                          : vsTarget < -20
                            ? "text-[#ef4444]"
                            : "text-[#f59e0b]"
                      }`}
                    >
                      {vsTarget > 0 ? "+" : ""}
                      {vsTarget}% vs ແຜນ ({yard.utilTarget}%)
                    </p>
                  </div>
                </div>

                <div className="bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl p-2">
                  <p className="text-[9px] text-[#64748b] uppercase font-semibold mb-1">
                    ປະຫວັດລ່າສຸດ
                  </p>
                  <div className="space-y-0.5">
                    {yard.movements.slice(0, 2).map((mov) => (
                      <div
                        key={mov.id}
                        className="flex items-center gap-1.5 text-[10px]"
                      >
                        {mov.type === "in" ? (
                          <TrendingUpIcon className="w-3 h-3 text-[#22c55e] shrink-0" />
                        ) : (
                          <TrendingDownIcon className="w-3 h-3 text-[#f43f5e] shrink-0" />
                        )}
                        <span
                          className={`font-semibold ${
                            mov.type === "in" ? "text-[#22c55e]" : "text-[#f43f5e]"
                          }`}
                        >
                          {mov.type === "in" ? "+" : "-"}
                          {fmt(mov.amount)} T
                        </span>
                        <span className="text-[#94a3b8] truncate flex-1">
                          {mov.reason}
                        </span>
                        <span className="text-[#cbd5e1] shrink-0">
                          {mov.date.slice(5)}
                        </span>
                      </div>
                    ))}
                    {yard.movements.length === 0 && (
                      <p className="text-[10px] text-[#94a3b8] italic">
                        ຍັງບໍ່ມີການເຄື່ອນໄຫວ
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-0.5 border-t border-[#f1f5f9]">
                  {!yard.locked && (
                    <button
                      onClick={() => {
                        setModalYard(yard);
                        setMovType("in");
                        setMovAmount("");
                        setMovReason("");
                      }}
                      className="flex-1 flex items-center justify-center gap-1 h-7 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[10px] font-semibold transition-colors"
                    >
                      <PlusIcon className="w-3 h-3" /> ບັນທຶກ
                    </button>
                  )}
                  {!yard.verified ? (
                    <button
                      onClick={() => setVerifyYard(yard)}
                      className="flex-1 flex items-center justify-center gap-1 h-7 rounded-lg bg-[#dcfce7] hover:bg-[#bbf7d0] text-[#16a34a] text-[10px] font-semibold transition-colors border border-[#86efac]"
                    >
                      <ShieldCheckIcon className="w-3 h-3" /> ຢັ້ງຢືນ
                    </button>
                  ) : (
                    <span className="flex items-center gap-1 text-[10px] text-[#16a34a] font-semibold px-2">
                      <CheckCircle2Icon className="w-3.5 h-3.5" /> Verified
                    </span>
                  )}
                  <button
                    onClick={() => setLockYard(yard)}
                    className={`h-7 w-7 flex items-center justify-center rounded-lg transition-colors shrink-0
                      ${yard.locked ? "bg-[#fef9c3] hover:bg-[#fde68a] text-[#d97706] border border-[#fde68a]" : "bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#64748b]"}`}
                    title={yard.locked ? "ຍົກເລີກລະງັບ" : "ລະງັບການໃຊ້ງານ"}
                  >
                    {yard.locked ? (
                      <UnlockIcon className="w-3.5 h-3.5" />
                    ) : (
                      <LockIcon className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                <div className="flex items-center gap-1 text-[9px] text-[#cbd5e1] -mt-2">
                  <CalendarIcon className="w-2.5 h-2.5" />
                  <span>ອັບເດດ {yard.lastUpdated}</span>
                  {yard.verified && (
                    <span className="ml-auto text-[#22c55e]">✓ Verified</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── Table view ── */}
      {viewMode === "table" && (
        <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] w-full overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <p className="text-sm font-bold text-[#1e293b] dark:text-white">
              ລາຍການລານພັກທັງໝົດ
            </p>
            <button
              onClick={handleExportCSV}
              className="flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-[#475569] text-xs font-semibold transition-colors"
            >
              <DownloadIcon className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#f8fafc] dark:bg-[#0f111a] border-t border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0]">
                  {[
                    "ID",
                    "ລານ",
                    "ແຂວງ",
                    "ໂຄງການ",
                    "ແຮ່ທາດ",
                    "ຢູ່ໃນລານ (T)",
                    "% ໃຊ້ງານ",
                    "vs ແຜນ",
                    "ສະຖານະ",
                    "ດຳເນີນການ",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-3 py-3 text-left text-xs font-semibold text-[#374151] whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pagedYards.map((yard) => {
                  const pct = yard.capacity > 0
                    ? Math.round((yard.current / yard.capacity) * 100)
                    : 0;
                  const status = getStatus(pct, yard.locked);
                  const StatusIcon = status.icon;
                  const colors = MINERAL_COLORS[yard.mineral];
                  const vsTarget = pct - yard.utilTarget;
                  return (
                    <tr
                      key={yard.id}
                      className="border-b border-[#f8fafc] hover:bg-[#fafbff] transition-colors"
                    >
                      <td className="px-4 py-3 text-xs font-mono text-[#94a3b8]">
                        {yard.id}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          {yard.alertUnauthorized && (
                            <span className="text-[#ef4444] text-xs">⚠</span>
                          )}
                          <span className="text-xs font-semibold text-[#1e293b] dark:text-white">
                            {yard.nameLo}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#64748b]">
                        {yard.province}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#475569] max-w-[160px] truncate">
                        {yard.projectLo}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: colors.bg, color: colors.text }}
                        >
                          {yard.mineral}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs font-bold text-[#1e293b] dark:text-white">
                        {fmt(yard.current)}
                        <span className="text-[#94a3b8] font-normal ml-0.5">
                          /{fmt(yard.capacity)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 rounded-full bg-[#f1f5f9] overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${pct}%`,
                                backgroundColor: yard.locked ? "#9ca3af" : colors.glow,
                              }}
                            />
                          </div>
                          <span
                            className="text-xs font-semibold"
                            style={{ color: yard.locked ? "#9ca3af" : colors.glow }}
                          >
                            {pct}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-bold ${
                            vsTarget > 0
                              ? "text-[#059669]"
                              : vsTarget < -20
                                ? "text-[#ef4444]"
                                : "text-[#f59e0b]"
                          }`}
                        >
                          {vsTarget > 0 ? "+" : ""}
                          {vsTarget}%
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full w-fit"
                          style={{
                            backgroundColor: status.color + "20",
                            color: status.color,
                          }}
                        >
                          <StatusIcon className="w-3 h-3" />
                          {status.lo}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {!yard.locked && (
                            <button
                              onClick={() => {
                                setModalYard(yard);
                                setMovType("in");
                                setMovAmount("");
                                setMovReason("");
                              }}
                              className="h-6 px-2 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[10px] font-semibold transition-colors"
                            >
                              + ບັນທຶກ
                            </button>
                          )}
                          {!yard.verified && (
                            <button
                              onClick={() => setVerifyYard(yard)}
                              className="h-6 px-2 rounded-lg bg-[#dcfce7] border border-[#86efac] text-[#16a34a] text-[10px] font-semibold transition-colors hover:bg-[#bbf7d0]"
                            >
                              ຢັ້ງຢືນ
                            </button>
                          )}
                          <button
                            onClick={() => setLockYard(yard)}
                            className={`h-6 w-6 flex items-center justify-center rounded-lg transition-colors
                              ${yard.locked ? "bg-[#fef9c3] text-[#d97706]" : "bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#64748b]"}`}
                          >
                            {yard.locked ? (
                              <UnlockIcon className="w-3.5 h-3.5" />
                            ) : (
                              <LockIcon className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <div className="py-12 text-center text-[#94a3b8] text-sm">
                ບໍ່ພົບລານທີ່ຕ້ອງການ
              </div>
            )}
          </div>
          <MTSTableFooter
            total={filtered.length}
            page={yardsPage}
            pageSize={yardsPageSize}
            onPageChange={setYardsPage}
            onPageSizeChange={setYardsPageSize}
          />
        </div>
      )}

      {/* ════════════ Movement Modal ════════════ */}
      <Dialog
        open={!!modalYard}
        onOpenChange={(open) => {
          if (!open) setModalYard(null);
        }}
      >
        <DialogContent className="max-w-sm bg-white dark:bg-[#1a1d2e] rounded-3xl border-0 shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-5 pt-5 pb-0">
            <DialogTitle className="text-base font-bold text-[#1e293b] dark:text-white">
              ບັນທຶກການເຄື່ອນໄຫວແຮ່ທາດ
            </DialogTitle>
            {modalYard && (
              <p className="text-xs text-[#64748b] mt-0.5">
                {modalYard.nameLo} — {modalYard.province}
              </p>
            )}
          </DialogHeader>
          <div className="px-5 pt-4 pb-5 space-y-4">
            <div className="flex gap-2">
              {(["in", "out"] as const).map((typ) => (
                <button
                  key={typ}
                  onClick={() => setMovType(typ)}
                  className={`flex-1 flex items-center justify-center gap-1.5 h-10 rounded-xl text-sm font-semibold transition-all border ${
                    movType === typ
                      ? typ === "in"
                        ? "bg-[#dcfce7] border-[#86efac] text-[#059669]"
                        : "bg-[#fee2e2] border-[#fca5a5] text-[#dc2626]"
                      : "bg-[#f8fafc] dark:bg-[#0f111a] border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                  }`}
                >
                  {typ === "in" ? (
                    <TrendingUpIcon className="w-4 h-4" />
                  ) : (
                    <TrendingDownIcon className="w-4 h-4" />
                  )}
                  {typ === "in" ? "ຮັບເຂົ້າ" : "ສົ່ງອອກ"}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#64748b] mb-1">
                ປະລິມານ (T)
              </label>
              <NumberInput
                value={movAmount}
                onChange={(v) => setMovAmount(v)}
                placeholder="0"
                className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
              />
              {modalYard &&
                movType === "out" &&
                Number(movAmount) > modalYard.current && (
                  <p className="text-xs text-[#dc2626] mt-1">ຈຳນວນເກີນກວ່າທີ່ມີ!</p>
                )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#64748b] mb-1">
                ເຫດຜົນ / ໝາຍເຫດ
              </label>
              <input
                type="text"
                value={movReason}
                onChange={(e) => setMovReason(e.target.value)}
                placeholder={isLo ? "ເຫດຜົນ…" : "Reason…"}
                className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setModalYard(null)}
                className="flex-1 h-10 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
              >
                ຍົກເລີກ
              </button>
              <button
                onClick={handleSaveMovement}
                disabled={
                  !movAmount ||
                  isNaN(Number(movAmount)) ||
                  Number(movAmount) <= 0
                }
                className="flex-1 h-10 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
              >
                ບັນທຶກ
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ════════════ Verify Modal ════════════ */}
      <Dialog
        open={!!verifyYard}
        onOpenChange={(open) => {
          if (!open) setVerifyYard(null);
        }}
      >
        <DialogContent className="max-w-sm bg-white dark:bg-[#1a1d2e] rounded-3xl border-0 shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-5 pt-5 pb-3 bg-gradient-to-r from-[#f0fdf4] to-white dark:from-[#064e3b]/30 dark:to-[#1a1d2e] border-b border-[#dcfce7] dark:border-[#064e3b]/50">
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-[#15803d]">
              <ShieldCheckIcon className="w-5 h-5" /> ຢັ້ງຢືນ (Verify) ລານພັກ
            </DialogTitle>
          </DialogHeader>
          <div className="px-5 py-5 space-y-4">
            {verifyYard && (
              <>
                <div className="bg-[#f0fdf4] rounded-xl p-3.5 border border-[#bbf7d0]">
                  <p className="text-sm font-bold text-[#1e293b] dark:text-white">
                    {verifyYard.nameLo}
                  </p>
                  <p className="text-xs text-[#64748b] mt-0.5">
                    {verifyYard.projectLo} · {verifyYard.province}
                  </p>
                  <div className="flex items-center gap-4 mt-2">
                    <div>
                      <p className="text-[10px] text-[#64748b]">ມີໃນລານ</p>
                      <p className="text-base font-bold text-[#059669]">
                        {fmt(verifyYard.current)} T
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#64748b]">% ນຳໃຊ້</p>
                      <p className="text-base font-bold text-[#1e293b] dark:text-white">
                        {verifyYard.capacity > 0
                          ? Math.round(
                              (verifyYard.current / verifyYard.capacity) * 100,
                            )
                          : 0}
                        %
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-[#64748b]">
                  ເຈົ້າໜ້າທີ່ກ່ຽວຂ້ອງໄດ້ລົງກວດສອບ ບໍລິມາດແຮ່ທາດ
                  ໃນລານພັກດ້ວຍຕົນເອງ ແລ້ວຢັ້ງຢືນຄວາມຖືກຕ້ອງ.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setVerifyYard(null)}
                    className="flex-1 h-10 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                  >
                    ຍົກເລີກ
                  </button>
                  <button
                    onClick={() => handleVerify(verifyYard.id)}
                    className="flex-1 h-10 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2"
                  >
                    <CheckIcon className="w-4 h-4" /> ຢັ້ງຢືນແລ້ວ
                  </button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ════════════ Lock/Unlock Modal ════════════ */}
      <Dialog
        open={!!lockYard}
        onOpenChange={(open) => {
          if (!open) setLockYard(null);
        }}
      >
        <DialogContent className="max-w-sm bg-white dark:bg-[#1a1d2e] rounded-3xl border-0 shadow-2xl p-0 overflow-hidden">
          <DialogHeader
            className={`px-5 pt-5 pb-3 border-b ${
              lockYard?.locked
                ? "bg-gradient-to-r from-[#fefce8] to-white dark:from-[#451a03]/30 dark:to-[#1a1d2e] border-[#fde68a] dark:border-[#451a03]/50"
                : "bg-gradient-to-r from-[#fef2f2] to-white dark:from-[#450a0a]/30 dark:to-[#1a1d2e] border-[#fecaca] dark:border-[#450a0a]/50"
            }`}
          >
            <DialogTitle
              className={`flex items-center gap-2 text-base font-bold ${
                lockYard?.locked ? "text-[#d97706]" : "text-[#dc2626]"
              }`}
            >
              {lockYard?.locked ? (
                <UnlockIcon className="w-5 h-5" />
              ) : (
                <LockIcon className="w-5 h-5" />
              )}
              {lockYard?.locked ? "ຍົກເລີກການລະງັບລານ" : "ສັ່ງລະງັບການໃຊ້ລານ"}
            </DialogTitle>
          </DialogHeader>
          <div className="px-5 py-5 space-y-4">
            {lockYard && (
              <>
                <div
                  className={`rounded-xl p-3.5 border ${
                    lockYard.locked
                      ? "bg-[#fefce8] border-[#fde68a]"
                      : "bg-[#fef2f2] border-[#fecaca]"
                  }`}
                >
                  <p className="text-sm font-bold text-[#1e293b] dark:text-white">
                    {lockYard.nameLo}
                  </p>
                  <p className="text-xs text-[#64748b] mt-0.5">
                    {lockYard.projectLo} · {lockYard.province}
                  </p>
                </div>
                <p className="text-xs text-[#64748b]">
                  {lockYard.locked
                    ? "ຢືນຢັນການ ຍົກເລີກລະງັບ ລານດັ່ງກ່າວ ເພື່ອໃຫ້ສາມາດດຳເນີນການໄດ້ຄືນ."
                    : "ການລະງັບລານ ຈະຢຸດການນຳໃຊ້ ແລະ ບັນທຶກໃດໆ ໃນລານດັ່ງກ່າວຊົ່ວຄາວ ຕາມຄຳສັ່ງກວດກາ."}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setLockYard(null)}
                    className="flex-1 h-10 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                  >
                    ຍົກເລີກ
                  </button>
                  <button
                    onClick={() => handleToggleLock(lockYard.id)}
                    className={`flex-1 h-10 rounded-xl text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2
                      ${lockYard.locked ? "bg-[#d97706] hover:bg-[#b45309]" : "bg-[#dc2626] hover:bg-[#b91c1c]"}`}
                  >
                    {lockYard.locked ? (
                      <>
                        <UnlockIcon className="w-4 h-4" /> ຍົກເລີກລະງັບ
                      </>
                    ) : (
                      <>
                        <LockIcon className="w-4 h-4" /> ສັ່ງລະງັບ
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ─── tiny helper: re-seed yards when the derived array reference flips ─── */
import { useEffect } from "react";
import { formatNumber } from "@/lib/utils";

function useMemoSync(derived: StockYard[], setYards: (y: StockYard[]) => void) {
  useEffect(() => {
    setYards(derived);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [derived]);
}
