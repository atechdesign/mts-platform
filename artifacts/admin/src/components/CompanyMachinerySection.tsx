// CompanyMachinerySection — embedded view of /heavy-machinery design,
// scoped to one company's owned assets. Mirrors the standalone page's
// 4-card KPI strip, 4-button asset-type tab strip
// ([ທັງໝົດ / ກົນຈັກໜັກ / ລົດບັນທຸກ / ອຸປະກອນ]), search bar, and table.
//
// Differences vs the standalone page (per PM scope):
//   - No "Add Machinery" button (CRUD lives on /heavy-machinery itself).
//   - No sticky Action column or row-level kebab.
//   - No Export CSV.
//   - Rows are NOT clickable — this is a read-only ownership snapshot.
//
// Data source: the parent CompanyDetailPage already fetched
// `companyMachineries` from `/api/company-machineries?companyId=N`.
// We just present it through the asset-type lens.

import { useMemo, useState } from "react";
import {
  PackageIcon,
  TruckIcon,
  WrenchIcon,
  SearchIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  ClipboardListIcon,
} from "lucide-react";
import { normalizeSearchText } from "@/lib/searchText";
import {
  formatMachineryContractPeriod,
  getMachineryContractBadgeClass,
  getMachineryContractStatusLabel,
  resolveMachineryContractStatus,
  type MachineryContractView,
} from "@/lib/machineryContracts";
import { MTSTableFooter, usePagedSlice } from "@/components/MTSTableFooter";
import { formatNumber } from "@/lib/utils";


/* ─────────────────────────── Types ─────────────────────────── */
// Mirrors HeavyMachineryPage's AssetCategory + CATEGORY_CONFIG so the
// tab strip + table column label/colours stay in sync across pages.
type AssetCategory = "equipment" | "truck" | "tool";

const CATEGORY_CONFIG: Record<
  AssetCategory,
  { lo: string; en: string; cls: string; icon: string }
> = {
  equipment: {
    lo: "ກົນຈັກໜັກ",
    en: "Machinery",
    cls: "bg-violet-50 text-violet-700 border-violet-200",
    icon: "🚜",
  },
  truck: {
    lo: "ລົດບັນທຸກ",
    en: "Truck",
    cls: "bg-sky-50 text-sky-700 border-sky-200",
    icon: "🚛",
  },
  tool: {
    lo: "ອຸປະກອນ",
    en: "Equipment",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
    icon: "🧰",
  },
};

type OpStatus = "active" | "maintenance" | "sold" | "idle";
const OP_STATUS_CONFIG: Record<
  OpStatus,
  { lo: string; en: string; cls: string }
> = {
  active: {
    lo: "ກຳລັງນຳໃຊ້",
    en: "Active",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  maintenance: {
    lo: "ສ້ອມແປງ",
    en: "Maintenance",
    cls: "bg-amber-50 text-amber-700 border-amber-200",
  },
  sold: {
    lo: "ຂາຍແລ້ວ",
    en: "Sold",
    cls: "bg-slate-100 text-slate-600 border-slate-200 dark:border-[#2d3348]",
  },
  idle: {
    lo: "ລໍຖ້າ",
    en: "Idle",
    cls: "bg-slate-50 dark:bg-[#0f111a] text-slate-600 border-slate-200 dark:border-[#2d3348]",
  },
};

/* ──────── Row → display shape resolver ──────── */
function resolveCategory(m: any): AssetCategory {
  // DB column or legacy extra blob — either source can specify.
  const raw =
    m?.assetType || m?.asset_type || m?.extra?.assetType || m?.extra?.category;
  if (raw === "equipment" || raw === "truck" || raw === "tool") return raw;
  return "equipment";
}

function resolveOpStatus(m: any): OpStatus {
  const raw =
    (m?.extra?.opStatus || m?.opStatus || m?.status || "").toString().toLowerCase();
  if (raw.includes("active") || raw.includes("ນຳໃຊ້")) return "active";
  if (raw.includes("maintenance") || raw.includes("ສ້ອມ")) return "maintenance";
  if (raw.includes("sold") || raw.includes("ຂາຍ")) return "sold";
  return "idle";
}

function getCurrentContract(m: any): MachineryContractView | null {
  return m?.currentContract ?? m?.extra?.currentContract ?? null;
}

/* ═══════════════════════════ MAIN ═══════════════════════════ */
export interface CompanyMachinerySectionProps {
  companyMachineries: any[];
}

export function CompanyMachinerySection({
  companyMachineries,
}: CompanyMachinerySectionProps) {
  const [categoryFilter, setCategoryFilter] = useState<
    AssetCategory | "all"
  >("all");
  const [search, setSearch] = useState("");

  /* analytics — feed the 4-card KPI strip */
  const stats = useMemo(() => {
    const total = companyMachineries.length;
    const active = companyMachineries.filter(
      (m) => resolveOpStatus(m) === "active",
    ).length;
    const maintenance = companyMachineries.filter(
      (m) => resolveOpStatus(m) === "maintenance",
    ).length;
    const sold = companyMachineries.filter(
      (m) => resolveOpStatus(m) === "sold",
    ).length;
    return { total, active, maintenance, sold };
  }, [companyMachineries]);

  /* per-category counts for the tab strip badges */
  const categoryCounts = useMemo(() => {
    const counts: Record<AssetCategory | "all", number> = {
      all: companyMachineries.length,
      equipment: 0,
      truck: 0,
      tool: 0,
    };
    companyMachineries.forEach((m) => {
      const c = resolveCategory(m);
      counts[c] = (counts[c] || 0) + 1;
    });
    return counts;
  }, [companyMachineries]);

  /* filtered rows */
  const filtered = useMemo(() => {
    const needle = normalizeSearchText(search.trim());
    return companyMachineries.filter((m) => {
      const cat = resolveCategory(m);
      if (categoryFilter !== "all" && cat !== categoryFilter) return false;
      if (!needle) return true;
      const contract = getCurrentContract(m);
      const hay = normalizeSearchText(
        `${m?.name || ""} ${m?.brand || ""} ${m?.model || ""} ${m?.serialNo || ""} ${contract?.contractNumber || ""} ${contract?.startDate || ""} ${contract?.endDate || ""}`,
      );
      return hay.includes(needle);
    });
  }, [companyMachineries, search, categoryFilter]);

  // Page-window the filtered rows for the MTS pagination footer.
  const {
    sliced: pagedMachineries,
    page: machPage,
    setPage: setMachPage,
    pageSize: machPageSize,
    setPageSize: setMachPageSize,
  } = usePagedSlice(filtered, 10);

  /* ───────────────────────── Empty state ───────────────────────── */
  if (!companyMachineries || companyMachineries.length === 0) {
    return (
      <div className="space-y-5">
        <h2 className="font-bold text-[#1e293b] dark:text-white text-lg">
          ຄຸ້ມຄອງຊັບສິນ ແລະ ກົນຈັກໜັກ
        </h2>
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-5 sm:p-6">
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <div className="bg-[#f1f5f9] rounded-full p-4 mb-3">
              <WrenchIcon className="size-8 text-[#94a3b8]" />
            </div>
            <p className="text-sm text-[#94a3b8] mb-1">
              ຍັງບໍ່ມີຂໍ້ມູນຊັບສິນ ແລະ ກົນຈັກໜັກ ສຳລັບບໍລິສັດນີ້
            </p>
            <p className="text-xs text-[#c0c7d1]">
              ເພີ່ມຊັບສິນຜ່ານໜ້າ /heavy-machinery ເພື່ອເລີ່ມຕິດຕາມ
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="font-bold text-[#1e293b] dark:text-white text-lg">
        ຄຸ້ມຄອງຊັບສິນ ແລະ ກົນຈັກໜັກ
      </h2>

      {/* ── 4 stat cards — mirrors /heavy-machinery KPI strip ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-4">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs text-[#64748b]">ທັງໝົດ</p>
            <ClipboardListIcon className="size-4 text-[#4f46e5]" />
          </div>
          <p className="text-2xl font-bold text-[#4f46e5]">{formatNumber(stats.total)}</p>
          <p className="text-[10px] text-[#94a3b8] mt-0.5">
            ຊັບສິນທີ່ບໍລິສັດເປັນເຈົ້າຂອງ
          </p>
        </div>
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-4">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs text-[#64748b]">ກຳລັງນຳໃຊ້</p>
            <CheckCircle2Icon className="size-4 text-[#059669]" />
          </div>
          <p className="text-2xl font-bold text-[#059669]">{stats.active}</p>
          <p className="text-[10px] text-[#94a3b8] mt-0.5">
            ດຳເນີນງານ ໃນປະຈຸບັນ
          </p>
        </div>
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-4">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs text-[#64748b]">ສ້ອມແປງ</p>
            <AlertTriangleIcon className="size-4 text-[#f59e0b]" />
          </div>
          <p className="text-2xl font-bold text-[#f59e0b]">
            {stats.maintenance}
          </p>
          <p className="text-[10px] text-[#94a3b8] mt-0.5">
            ກຳລັງສ້ອມແປງ / ບຳລຸງຮັກສາ
          </p>
        </div>
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-4">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs text-[#64748b]">ຂາຍແລ້ວ</p>
            <PackageIcon className="size-4 text-[#64748b]" />
          </div>
          <p className="text-2xl font-bold text-[#64748b]">{stats.sold}</p>
          <p className="text-[10px] text-[#94a3b8] mt-0.5">
            ປົດອອກຈາກລາຍການແລ້ວ
          </p>
        </div>
      </div>

      {/* ── 4-button asset-type tab strip — mirrors the strip on
          /heavy-machinery (added in the recent rebuild). Per-tab count
          surfaces on the right of each pill. ── */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl px-3 sm:px-4 py-2.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { key: "all", lo: "ທັງໝົດ", icon: "📋" },
              {
                key: "equipment",
                lo: CATEGORY_CONFIG.equipment.lo,
                icon: CATEGORY_CONFIG.equipment.icon,
              },
              {
                key: "truck",
                lo: CATEGORY_CONFIG.truck.lo,
                icon: CATEGORY_CONFIG.truck.icon,
              },
              {
                key: "tool",
                lo: CATEGORY_CONFIG.tool.lo,
                icon: CATEGORY_CONFIG.tool.icon,
              },
            ] as const
          ).map((t) => {
            const active = categoryFilter === t.key;
            const count = categoryCounts[t.key as keyof typeof categoryCounts];
            return (
              <button
                key={t.key}
                type="button"
                onClick={() =>
                  setCategoryFilter(t.key as AssetCategory | "all")
                }
                className={`inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#4f46e5] text-white shadow-sm"
                    : "bg-[#f1f5f9] text-[#475569] hover:bg-[#e2e8f0]"
                }`}
              >
                <span className="text-sm leading-none">{t.icon}</span>
                <span>{t.lo}</span>
                <span
                  className={`inline-flex items-center justify-center min-w-[20px] h-[18px] rounded-full px-1.5 text-[10px] font-bold ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-white dark:bg-[#1a1d2e] text-[#64748b]"
                  }`}
                >
                  {formatNumber(count)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Search + table card — single rounded container matching
          /heavy-machinery + /company-management table chrome ── */}
      <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] w-full overflow-hidden">
        <div className="px-3 sm:px-4 py-3 border-b border-[#f1f5f9]">
          <div className="relative flex-1 max-w-md">
            <SearchIcon className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ຄົ້ນຫາ ຊື່, ຍີ່ຫໍ້, ລຸ້ນ, Serial..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0] whitespace-nowrap">
                {[
                  "ປະເພດ",
                  "ຊື່ຊັບສິນ",
                  "ຍີ່ຫໍ້",
                  "ລຸ້ນ",
	                  "ປີ",
	                  "Serial",
	                  "ໄລຍະສັນຍາ",
	                  "ສະຖານະ",
	                ].map((h) => (
                  <th
                    key={h}
                    className="px-3 py-2.5 text-left text-xs text-[#374151] font-semibold whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td
	                    colSpan={8}
                    className="px-4 py-10 text-center text-[#94a3b8] text-sm"
                  >
                    ບໍ່ພົບຂໍ້ມູນ
                  </td>
                </tr>
              ) : (
                pagedMachineries.map((m: any, idx: number) => {
                  const cat = resolveCategory(m);
	                  const catCfg = CATEGORY_CONFIG[cat];
	                  const opKey = resolveOpStatus(m);
	                  const opCfg = OP_STATUS_CONFIG[opKey];
	                  const currentContract = getCurrentContract(m);
	                  const contractStatus =
	                    resolveMachineryContractStatus(currentContract);
	                  return (
                    <tr
                      key={m?.id ?? idx}
                      className="border-t border-[#f1f5f9] divide-x divide-[#f1f5f9] whitespace-nowrap align-middle bg-white dark:bg-[#1a1d2e] hover:bg-[#fafbff] transition-colors"
                    >
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${catCfg.cls}`}
                        >
                          <span className="text-xs leading-none">
                            {catCfg.icon}
                          </span>
                          {catCfg.lo}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-sm text-[#202020] font-medium">
                        {m?.name || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-sm text-[#475569]">
                        {m?.brand || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-sm text-[#475569]">
                        {m?.model || "—"}
                      </td>
                      <td className="px-3 py-2.5 text-sm text-[#475569] tabular-nums">
                        {m?.year ?? "—"}
                      </td>
	                      <td className="px-3 py-2.5 text-xs text-[#64748b] font-mono">
	                        {m?.serialNo || "—"}
	                      </td>
	                      <td className="px-3 py-2.5">
	                        <div className="flex flex-col gap-1">
	                          <span className="text-xs font-semibold text-[#202020]">
	                            {formatMachineryContractPeriod(currentContract, "lo")}
	                          </span>
	                          <span
	                            className={`w-fit inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${getMachineryContractBadgeClass(contractStatus)}`}
	                          >
	                            {getMachineryContractStatusLabel(contractStatus, "lo")}
	                          </span>
	                        </div>
	                      </td>
	                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${opCfg.cls}`}
                        >
                          {opCfg.lo}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <MTSTableFooter
          total={filtered.length}
          page={machPage}
          pageSize={machPageSize}
          onPageChange={setMachPage}
          onPageSizeChange={setMachPageSize}
        />
      </div>
    </div>
  );
}
