import { useMemo, useState } from "react";
import {
  AlertTriangleIcon,
  BuildingIcon,
  GemIcon,
  LandmarkIcon,
  MapPinIcon,
  ReceiptIcon,
} from "lucide-react";
import { LAO_PROVINCES } from "@/lib/laosMapData";
import { useLanguage } from "@/lib/useLanguage";
import { fmtLAKShort } from "@/lib/currencyFormat";
import { PeriodBadge } from "@/components/DateRangeFilter";
import { SkeletonPanel } from "./DashboardSkeleton";

type ProvinceRevenueItem = {
  province: string;
  taxes: number;
  royalty: number;
  concession: number;
  fees: number;
  fines: number;
  totalLak: number;
  companies: number;
  sharePercentage: number;
};

// Re-export under the local name to keep the existing call-sites stable.
// All numeric display in this section now goes through the canonical
// `fmtLAKShort` so values render with the standard Lao unit suffixes
// (ລ້ານກີບ / ຕື້ກີບ / ພັນຕື້ກີບ / ລ້ານຕື້ກີບ) instead of the English
// M/B/T abbreviations that were diverging from the rest of the dashboard.
const fmtLakShort = (value: number): string => fmtLAKShort(value);

function matchProvince(provinceName: string): string[] {
  const normalized = provinceName.trim();
  const matched: string[] = [];

  for (const prov of LAO_PROVINCES) {
    if (
      normalized === prov.nameLao ||
      normalized.includes(prov.nameLao) ||
      prov.nameLao.includes(normalized) ||
      normalized === prov.nameEn ||
      normalized.toLowerCase().includes(prov.nameEn.toLowerCase())
    ) {
      matched.push(prov.id);
    }
  }

  if (matched.length > 0) return matched;
  if (normalized.includes("ສະຫວັນນະເຂດ") || normalized.includes("ສະຫວັນະເຂດ")) {
    return ["lasv"];
  }
  if (normalized.includes("ຈໍາປາສັກ") || normalized.includes("ຈຳປາສັກ")) {
    return ["lach"];
  }
  if (normalized.includes("ນະຄອນຫຼວງວຽງຈັນ") || normalized.includes("ນະຄອນຫຼວງ")) {
    return ["lavt"];
  }

  return matched;
}

function getTextPosition(d: string): { x: number; y: number } {
  const coords = d.match(/[ML]([\d.-]+),([\d.-]+)/g);
  if (!coords || coords.length === 0) return { x: 0, y: 0 };

  let sumX = 0;
  let sumY = 0;

  coords.forEach((coord) => {
    const matched = coord.match(/([\d.-]+),([\d.-]+)/);
    if (!matched) return;
    sumX += parseFloat(matched[1]);
    sumY += parseFloat(matched[2]);
  });

  return { x: sumX / coords.length, y: sumY / coords.length };
}

function getChoroplethFill(value: number, max: number): string {
  if (value <= 0 || max <= 0) return "#f1f5f9";
  const ratio = value / max;
  if (ratio <= 0.15) return "#dbeafe";
  if (ratio <= 0.3) return "#bfdbfe";
  if (ratio <= 0.5) return "#93c5fd";
  if (ratio <= 0.75) return "#60a5fa";
  return "#2563eb";
}

export const RevenueSummaryWrapperSection = ({
  dashboardData,
  isLoading,
  periodLabel,
}: {
  dashboardData: any;
  isLoading: boolean;
  periodLabel?: string;
}): JSX.Element => {
  const [selectedProvince, setSelectedProvince] = useState<string | null>(null);
  const [hoveredProvince, setHoveredProvince] = useState<string | null>(null);
  const { lo } = useLanguage();

  const provinceRows: ProvinceRevenueItem[] =
    dashboardData?.province_revenue_breakdown || [];

  const provinceStats = useMemo(() => {
    const stats = new Map<
      string,
      {
        totalLak: number;
        companies: number;
        taxes: number;
        royalty: number;
        concession: number;
        fees: number;
        fines: number;
      }
    >();

    LAO_PROVINCES.forEach((province) => {
      stats.set(province.id, {
        totalLak: 0,
        companies: 0,
        taxes: 0,
        royalty: 0,
        concession: 0,
        fees: 0,
        fines: 0,
      });
    });

    provinceRows.forEach((row) => {
      const matchedIds = matchProvince(row.province);
      matchedIds.forEach((provinceId) => {
        const current = stats.get(provinceId);
        if (!current) return;
        current.totalLak += row.totalLak;
        current.companies += row.companies;
        current.taxes += row.taxes;
        current.royalty += row.royalty;
        current.concession += row.concession;
        current.fees += row.fees;
        current.fines += row.fines;
      });
    });

    return stats;
  }, [provinceRows]);

  const grandTotal = useMemo(() => {
    return provinceRows.reduce((sum, row) => sum + row.totalLak, 0);
  }, [provinceRows]);

  const totalCompanies = useMemo(() => {
    return provinceRows.reduce((sum, row) => sum + row.companies, 0);
  }, [provinceRows]);

  const activeProvinceCount = useMemo(() => {
    return Array.from(provinceStats.values()).filter((row) => row.totalLak > 0).length;
  }, [provinceStats]);

  const maxProvinceTotal = useMemo(() => {
    return Array.from(provinceStats.values()).reduce(
      (max, row) => Math.max(max, row.totalLak),
      0,
    );
  }, [provinceStats]);

  const topProvinces = useMemo(() => {
    return LAO_PROVINCES.map((province) => ({
      ...province,
      ...(provinceStats.get(province.id) ?? {}),
    }))
      .filter((province) => (province.totalLak ?? 0) > 0)
      .sort((left, right) => (right.totalLak ?? 0) - (left.totalLak ?? 0))
      .slice(0, 6);
  }, [provinceStats]);

  const focusedProvinceId = selectedProvince || topProvinces[0]?.id || null;

  const selectedData = useMemo(() => {
    if (!focusedProvinceId) return null;
    const province = LAO_PROVINCES.find((item) => item.id === focusedProvinceId);
    const stats = provinceStats.get(focusedProvinceId);
    if (!province || !stats) return null;
    return { ...province, ...stats };
  }, [focusedProvinceId, provinceStats]);

  if (isLoading) {
    return (
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <SkeletonPanel className="h-[520px] min-w-0 rounded-[24px]" />
        <SkeletonPanel className="h-[520px] min-w-0 rounded-[24px]" />
      </div>
    );
  }

  return (
    <section
      className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]"
      data-testid="section-province-revenue-map"
    >
      <div className="min-w-0 rounded-[24px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-9 h-9 rounded-xl bg-[#dbeafe] dark:bg-[#172554] flex items-center justify-center">
                <MapPinIcon className="w-4.5 h-4.5 text-[#2563eb]" />
              </div>
              <h2 className="text-base font-bold text-[#1e293b] dark:text-white leading-tight">
                {lo ? "ແຜນທີ່ລາຍຮັບຕາມແຂວງ" : "Province Revenue Map"}
              </h2>
            </div>
            <p className="text-xs leading-relaxed text-[#64748b] dark:text-[#94a3b8]">
              {lo
                ? "ລວມຂໍ້ມູນຈາກອາກອນ, ຄ່າຊັບພະຍາກອນ, ຄ່າສຳປະທານ, ຄ່າທຳນຽມ ແລະ ຄ່າປັບໃໝ"
                : "Combined from tax, royalty, concession, fees and fines modules"}
            </p>
            <PeriodBadge label={periodLabel} className="mt-2" />
          </div>

          {/* Stat strip — keeps four metrics compact on wide screens, then
              wraps inside the card instead of forcing page-level overflow. */}
          <div className="grid w-full min-w-0 grid-cols-2 gap-2 xl:w-auto xl:grid-cols-4">
            <div className="min-w-0 rounded-2xl border border-[#dbeafe] bg-[#eff6ff] px-3 py-2">
              <p className="text-[10px] font-semibold leading-tight text-[#64748b] uppercase tracking-wide">
                {lo ? "ລາຍຮັບລວມ (ປະລິມານ)" : "Total Revenue (Quantity)"}
              </p>
              <p className="text-sm font-extrabold text-[#2563eb] mt-1 break-words">
                {fmtLakShort(grandTotal)}
              </p>
            </div>
            <div className="min-w-0 rounded-2xl border border-[#ede9fe] bg-[#f5f3ff] px-3 py-2">
              <p className="text-[10px] font-semibold leading-tight text-[#64748b] uppercase tracking-wide">
                {lo ? "ແຂວງທີ່ມີລາຍຮັບ" : "Active Provinces"}
              </p>
              <p className="text-sm font-extrabold text-[#7c3aed] mt-1">
                {activeProvinceCount}
              </p>
            </div>
            <div className="min-w-0 rounded-2xl border border-[#dcfce7] bg-[#f0fdf4] px-3 py-2">
              <p className="text-[10px] font-semibold leading-tight text-[#64748b] uppercase tracking-wide">
                {lo ? "ຈຳນວນບໍລິສັດ" : "Companies"}
              </p>
              <p className="text-sm font-extrabold text-[#059669] mt-1">
                {totalCompanies.toLocaleString()}
              </p>
            </div>
            <div className="min-w-0 rounded-2xl border border-[#fee2e2] bg-[#fef2f2] px-3 py-2">
              <p className="text-[10px] font-semibold leading-tight text-[#64748b] uppercase tracking-wide">
                {lo ? "ອັນດັບນຳ" : "Top Province"}
              </p>
              <p className="text-sm font-extrabold text-[#dc2626] mt-1 truncate">
                {topProvinces[0]?.nameLao || "-"}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-[22px] border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fbff] dark:bg-[#101524] p-3 sm:p-4">
          <div className="w-full min-w-0 overflow-hidden">
            <svg
              viewBox="0 0 1000 1000"
              className="mx-auto block h-auto w-full max-w-[720px]"
              role="img"
              aria-label="Lao province revenue map"
            >
              {LAO_PROVINCES.map((province) => {
                const stats = provinceStats.get(province.id);
                const totalLak = stats?.totalLak ?? 0;
                const isFocused = focusedProvinceId === province.id;
                const isHovered = hoveredProvince === province.id;
                const fill = isFocused
                  ? "#1d4ed8"
                  : isHovered
                    ? "#3b82f6"
                    : getChoroplethFill(totalLak, maxProvinceTotal);
                const textPos = getTextPosition(province.d);

                return (
                  <g key={province.id}>
                    <path
                      d={province.d}
                      fill={fill}
                      stroke="#ffffff"
                      strokeWidth={1.5}
                      className="cursor-pointer transition-colors duration-150"
                      onClick={() => setSelectedProvince(province.id)}
                      onMouseEnter={() => setHoveredProvince(province.id)}
                      onMouseLeave={() => setHoveredProvince(null)}
                    />
                    <text
                      x={textPos.x}
                      y={textPos.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={10}
                      fontWeight={700}
                      fill={isFocused || isHovered || totalLak > maxProvinceTotal * 0.45 ? "#ffffff" : "#1e293b"}
                      className="pointer-events-none select-none"
                    >
                      {province.nameLao}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="flex flex-wrap items-center gap-3 mt-4 text-[11px] text-[#64748b] dark:text-[#94a3b8]">
            <span>{lo ? "ລາຍຮັບ" : "Revenue"}</span>
            {[
              { label: lo ? "ຕ່ຳ" : "Low", color: "#dbeafe" },
              { label: lo ? "ກາງ" : "Medium", color: "#93c5fd" },
              { label: lo ? "ສູງ" : "High", color: "#2563eb" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-1.5">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="min-w-0 space-y-4">
        <div className="min-w-0 rounded-[24px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-4 sm:p-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="min-w-0">
              <h3 className="text-base font-bold text-[#1e293b] dark:text-white truncate">
                {selectedData
                  ? selectedData.nameLao
                  : lo
                    ? "ລາຍລະອຽດແຂວງ"
                    : "Province Details"}
              </h3>
              <p className="text-xs text-[#94a3b8]">
                {selectedData
                  ? (lo ? "ລາຍຮັບຈາກ 5 ໂມດູນຫຼັກ" : "Revenue from 5 core modules")
                  : "-"}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
              <PeriodBadge label={periodLabel} />
              {selectedData && (
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#eff6ff] text-[#2563eb]">
                  {selectedData.companies.toLocaleString()} {lo ? "ບໍລິສັດ" : "companies"}
                </span>
              )}
            </div>
          </div>

          {selectedData ? (
            <div className="space-y-3">
              <div className="rounded-2xl border border-[#dbeafe] dark:border-[#2d3348] bg-gradient-to-br from-[#eff6ff] to-[#f5f3ff] dark:from-[#101524] dark:to-[#1a0f3a] p-4">
                <p className="text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wide">
                  {lo ? "ລາຍຮັບລວມ (ປະລິມານ)" : "Total Revenue (Quantity)"}
                </p>
                <p
                  className="text-2xl font-extrabold text-[#2563eb] mt-2 break-words"
                  title={selectedData.totalLak.toLocaleString() + " ກີບ"}
                >
                  {fmtLakShort(selectedData.totalLak)}
                </p>
              </div>

              {[
                {
                  label: lo ? "ອາກອນ" : "Taxes",
                  value: selectedData.taxes,
                  icon: LandmarkIcon,
                  color: "#4f46e5",
                },
                {
                  label: lo ? "ຄ່າຊັບພະຍາກອນ" : "Royalty",
                  value: selectedData.royalty,
                  icon: GemIcon,
                  color: "#059669",
                },
                {
                  label: lo ? "ຄ່າສຳປະທານ" : "Concession",
                  value: selectedData.concession,
                  icon: BuildingIcon,
                  color: "#7c3aed",
                },
                {
                  label: lo ? "ຄ່າທຳນຽມ + ຄ່າປັບໃໝ" : "Fees + Fines",
                  value: selectedData.fees + selectedData.fines,
                  icon: ReceiptIcon,
                  color: "#d97706",
                },
              ].map((item) => {
                const Icon = item.icon;
                const share =
                  selectedData.totalLak > 0
                    ? (item.value / selectedData.totalLak) * 100
                    : 0;
                const isEmpty = item.value === 0;
                // Floor the bar to 2% so a non-zero contribution is still
                // visible even if it's a fraction of a percent of the total.
                const width = isEmpty ? 0 : Math.max(2, share);

                return (
                  <div
                    key={item.label}
                    className={`rounded-2xl border p-3 transition-colors ${
                      isEmpty
                        ? "border-dashed border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a]"
                        : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${isEmpty ? "opacity-40" : ""}`}
                          style={{ backgroundColor: `${item.color}18` }}
                        >
                          <Icon className="w-4 h-4" style={{ color: item.color }} />
                        </div>
                        <span
                          className={`text-sm font-semibold truncate ${isEmpty ? "text-[#94a3b8]" : "text-[#1e293b] dark:text-white"}`}
                        >
                          {item.label}
                        </span>
                        {!isEmpty && share > 0 && (
                          <span className="text-[10px] font-medium text-[#94a3b8] tabular-nums shrink-0">
                            {share.toFixed(1)}%
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-sm font-bold tabular-nums shrink-0 ${
                          isEmpty ? "text-[#cbd5e1]" : ""
                        }`}
                        style={isEmpty ? undefined : { color: item.color }}
                        title={item.value.toLocaleString() + " ກີບ"}
                      >
                        {isEmpty ? "—" : fmtLakShort(item.value)}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#f1f5f9] dark:bg-[#0f111a] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${width}%`,
                          backgroundColor: item.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-[#94a3b8]">
              {lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data available"}
            </p>
          )}
        </div>

        <div className="min-w-0 rounded-[24px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-4 sm:p-6">
          <div className="mb-4 flex items-start justify-between gap-3">
            <h3 className="text-base font-bold text-[#1e293b] dark:text-white">
              {lo ? "ແຂວງລາຍຮັບສູງສຸດ (ປະລິມານ)" : "Top Revenue Provinces (Quantity)"}
            </h3>
            <PeriodBadge label={periodLabel} />
          </div>
          <div className="space-y-3">
            {topProvinces.map((province, index) => {
              const percentage =
                maxProvinceTotal > 0
                  ? (Number(province.totalLak || 0) / maxProvinceTotal) * 100
                  : 0;

              return (
                <button
                  key={province.id}
                  type="button"
                  onClick={() => setSelectedProvince(province.id)}
                  className="w-full text-left"
                >
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-6 text-xs font-bold text-[#94a3b8]">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="truncate text-sm font-semibold text-[#1e293b] dark:text-white">
                        {province.nameLao}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-[#2563eb] whitespace-nowrap">
                      {fmtLakShort(Number(province.totalLak || 0))}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#60a5fa] to-[#2563eb]"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-4 border-t border-[#e2e8f0] dark:border-[#2d3348]">
            <div className="flex items-center gap-2 text-xs text-[#64748b] dark:text-[#94a3b8]">
              <AlertTriangleIcon className="w-3.5 h-3.5 text-[#d97706]" />
              <span>
                {lo
                  ? "Customs module ບໍ່ຖືກລວມໃນແຜນທີ່ນີ້ ເນື່ອງຈາກບໍ່ມີ province field"
                  : "Customs is excluded here because the source rows do not carry province data"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
