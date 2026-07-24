import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@admin/lib/useLanguage";
import { Card } from "@admin/components/ui/card";
import { Badge } from "@admin/components/ui/badge";
import { Input } from "@admin/components/ui/input";
import { Button } from "@admin/components/ui/button";
import { SearchableDropdown } from "@admin/components/SearchableDropdown";
import { formatNumber } from "@admin/lib/utils";
import { useBulkSelection } from "@admin/lib/useBulkSelection";
import { RowActionsMenu, getIsAdmin } from "@admin/components/RowActionsMenu";
import {
  BulkActionBar,
  BulkCheckbox,
} from "@admin/components/BulkActionBar";
import { useToast } from "@admin/hooks/use-toast";
import {
  UsersIcon,
  UserCheckIcon,
  GlobeIcon,
  BuildingIcon,
  SearchIcon,
  FilterIcon,
  PlusIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CheckIcon,
  Trash2Icon,
  AlertTriangleIcon,
  BotIcon,
  GitBranchIcon,
  DownloadIcon,
  CheckCircleIcon,
  ClockIcon,
  XIcon,
  ShieldAlertIcon,
  MapPinIcon,
  TruckIcon,
} from "lucide-react";
import { useLaborManagementData } from "@admin/hooks/api/useHRData";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { isCompanyView } from "@admin/lib/activeRole";
import { LaborRecord, CompanyProfile, Currency, LaborCategory, VerifyStatus } from "@admin/types/hr";
import { normalizeSearchText } from "@admin/lib/searchText";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";




type RiskLevel = "high" | "medium" | "ok";

interface CompanyRisk {
  company: string;
  workerCount: number;
  areaHa: number;
  transportTons: number;
  densityPer1000Ha: number;
  tonsPerWorker: number;
  riskLevel: RiskLevel;
  riskReason: string;
  aiSummaryLo: string;
  aiSummaryEn: string;
}

function buildRiskMap(laborList: LaborRecord[], companyProfiles: CompanyProfile[]): Map<string, CompanyRisk> {
  const map = new Map<string, CompanyRisk>();
  for (const profile of companyProfiles) {
    const workers = laborList.filter((r) => r.company === profile.name);
    const count = workers.length;
    const density = count / (profile.areaHa / 1000);
    const tpw = count > 0 ? profile.transportTons / count : profile.transportTons;

    let riskLevel: RiskLevel = "ok";
    let riskReason = "";

    if (density < 1.0 && tpw > 30) {
      riskLevel = "high";
      riskReason = "ແຮງງານໜ້ອຍເກີນໄປ ແຕ່ສົ່ງອອກຫຼາຍ";
    } else if (density < 1.5 && tpw > 20) {
      riskLevel = "medium";
      riskReason = "ອັດຕາຜູ້ອອກແຮງງານຕໍ່ເນື້ອທີ່ຕ່ຳ";
    }

    const aiSummaryLo =
      riskLevel === "high"
        ? `ບໍລິສັດ ${profile.name} ມີແຮງງານພຽງ ${formatNumber(count)} ຄົນ ຕໍ່ເນື້ອທີ່ ${profile.areaHa.toLocaleString()} ha ແຕ່ ສົ່ງອອກ ${formatNumber(profile.transportTons)} ໂຕນ (${tpw.toFixed(1)} ໂຕນ/ຄົນ). ອັດຕານີ້ສູງຜິດປົກກະຕິ — ແນະນຳໃຫ້ Admin ກວດສອບຄວາມຖືກຕ້ອງຂອງຂໍ້ມູນ ແລະ ຢືນຢັນວ່າໄດ້ລາຍງານແຮງງານຄົບຖ້ວນ.`
        : riskLevel === "medium"
          ? `ບໍລິສັດ ${profile.name} ມີອັດຕາຄວາມໜາແໜ້ນຂອງແຮງງານ ${density.toFixed(2)} ຄົນ/1,000 ha ຊຶ່ງຕ່ຳກວ່າມາດຕະຖານ. ແນະນຳກວດສອບເພີ່ມເຕີມ ເພື່ອໃຫ້ໝັ້ນໃຈວ່າຂໍ້ມູນຖືກຕ້ອງ.`
          : `ບໍລິສັດ ${profile.name} ມີອັດຕາຄວາມໜາແໜ້ນແຮງງານ ${density.toFixed(2)} ຄົນ/1,000 ha ແລະ ຜະລິດຕະພາບ ${tpw.toFixed(1)} ໂຕນ/ຄົນ ຊຶ່ງຢູ່ໃນລະດັບປົກກະຕິ. ບໍ່ຈຳເປັນຕ້ອງກວດສອບຮີບດ່ວນ.`;

    const aiSummaryEn =
      riskLevel === "high"
        ? `${profile.name} has only ${formatNumber(count)} workers for ${profile.areaHa.toLocaleString()} ha but ships ${formatNumber(profile.transportTons)} t (${tpw.toFixed(1)} t/worker). This ratio is abnormally high — Admin should verify data accuracy and confirm all workers are reported.`
        : riskLevel === "medium"
          ? `${profile.name} has a labor density of ${density.toFixed(2)} workers/1,000 ha, below the benchmark. Recommend additional verification.`
          : `${profile.name} labor density ${density.toFixed(2)}/1,000 ha and productivity ${tpw.toFixed(1)} t/worker are within normal range. No urgent review needed.`;

    map.set(profile.name, {
      company: profile.name,
      workerCount: count,
      areaHa: profile.areaHa,
      transportTons: profile.transportTons,
      densityPer1000Ha: density,
      tonsPerWorker: tpw,
      riskLevel,
      riskReason,
      aiSummaryLo,
      aiSummaryEn,
    });
  }
  return map;
}




// ─── Helper components ────────────────────────────────────────────────────────
function VerifyBadge({ status, lang }: { status: VerifyStatus; lang: string }) {
  if (status === "verified") {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#f0fdf4] text-[#16a34a] border border-[#bbf7d0]">
        <CheckCircleIcon className="w-3 h-3" />
        {lang === "lo" ? "ກວດສອບແລ້ວ" : "Verified"}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#fff7ed] text-[#d97706] border border-[#fed7aa]">
      <ClockIcon className="w-3 h-3" />
      {lang === "lo" ? "ລໍຖ້າກວດສອບ" : "Pending"}
    </span>
  );
}

function RiskTooltip({ risk, lang }: { risk: CompanyRisk; lang: string }) {
  const [show, setShow] = useState(false);
  if (risk.riskLevel === "ok") return null;

  const isHigh = risk.riskLevel === "high";
  const color = isHigh
    ? "bg-[#fef2f2] text-[#dc2626] border-[#fecaca]"
    : "bg-[#fff7ed] text-[#d97706] border-[#fed7aa]";
  const tip =
    lang === "lo"
      ? `ຄວາມສ່ຽງ: ແຮງງານບໍ່ພຽງພໍກັບຂະໜາດໂຄງການ\n${risk.riskReason}\n(${risk.tonsPerWorker.toFixed(1)} ໂຕນ/ຄົນ)`
      : `Risk: Insufficient labor for project scale\n${risk.tonsPerWorker.toFixed(1)} t/worker`;

  return (
    <div
      className="relative inline-flex items-center"
      data-testid={`risk-badge-${risk.company}`}
    >
      <span
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium border cursor-help ${color}`}
      >
        <ShieldAlertIcon className="w-3 h-3" />
        {isHigh
          ? lang === "lo"
            ? "ສ່ຽງສູງ"
            : "High Risk"
          : lang === "lo"
            ? "ສ່ຽງ"
            : "Risk"}
      </span>
      {show && (
        <div className="absolute bottom-full left-0 mb-2 z-50 w-[260px] bg-[#1e293b] text-white text-[11px] rounded-xl px-3 py-2.5 shadow-2xl pointer-events-none leading-relaxed whitespace-pre-line">
          {tip}
          <div className="absolute top-full left-4 w-0 h-0 border-l-4 border-r-4 border-t-4 border-l-transparent border-r-transparent border-t-[#1e293b]" />
        </div>
      )}
    </div>
  );
}

// ─── Detail Modal ──────────────────────────────────────────────────────────────
function DetailModal({
  row,
  risk,
  lang,
  onClose,
}: {
  row: LaborRecord;
  risk: CompanyRisk | undefined;
  lang: string;
  onClose: () => void;
}) {
  const riskColor =
    !risk || risk.riskLevel === "ok"
      ? "bg-[#f0fdf4] border-[#bbf7d0] text-[#16a34a]"
      : risk.riskLevel === "high"
        ? "bg-[#fef2f2] border-[#fecaca] text-[#dc2626]"
        : "bg-[#fff7ed] border-[#fed7aa] text-[#d97706]";

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
      data-testid="detail-modal"
    >
      <div className="bg-white dark:bg-[#1e2235] rounded-2xl shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#1e3a5f]">
          <div className="flex items-center gap-2">
            <BotIcon className="w-4 h-4 text-white/80" />
            <p className="font-semibold text-sm text-white">
              {lang === "lo" ? "AI ວິເຄາະ — ລາຍລະອຽດ" : "AI Analysis — Detail"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-white/70 hover:text-white transition-colors"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-[#eef2ff] flex items-center justify-center shrink-0">
              <UsersIcon className="w-5 h-5 text-[#4f46e5]" />
            </div>
            <div>
              <p className="font-semibold text-[#1e293b] dark:text-[#e2e8f0]">
                {row.name}
              </p>
              <p className="text-sm text-[#64748b]">
                {row.position} · {row.company}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {[
              {
                icon: MapPinIcon,
                label: lang === "lo" ? "ເນື້ອທີ່ (ha)" : "Area (ha)",
                value: risk ? risk.areaHa.toLocaleString() : "—",
                color: "text-[#4f46e5]",
              },
              {
                icon: TruckIcon,
                label: lang === "lo" ? "ບໍລິມາດຂົນສົ່ງ" : "Transport Vol",
                value: risk ? `${formatNumber(risk.transportTons)} ໂຕນ` : "—",
                color: "text-[#0284c7]",
              },
              {
                icon: UsersIcon,
                label: lang === "lo" ? "ແຮງງານລວມ" : "Total Workers",
                value: risk ? formatNumber(risk.workerCount) : "—",
                color: "text-[#16a34a]",
              },
            ].map((m, i) => (
              <div
                key={i}
                className="bg-[#f8faff] dark:bg-[#0f111a] rounded-xl p-3 text-center"
              >
                <m.icon className={`w-4 h-4 mx-auto mb-1 ${m.color}`} />
                <p className="text-xs text-[#64748b]">{m.label}</p>
                <p className="font-semibold text-sm text-[#1e293b] dark:text-[#e2e8f0]">
                  {m.value}
                </p>
              </div>
            ))}
          </div>

          {risk && (
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[#f8faff] dark:bg-[#0f111a] rounded-xl p-3">
                <p className="text-[10px] text-[#94a3b8] uppercase font-semibold mb-0.5">
                  {lang === "lo" ? "ຄວາມໜາແໜ້ນ" : "Labor Density"}
                </p>
                <p className="font-bold text-[#4f46e5]">
                  {risk.densityPer1000Ha.toFixed(2)}
                </p>
                <p className="text-[10px] text-[#94a3b8]">
                  {lang === "lo" ? "ຄົນ / 1,000 ha" : "workers / 1,000 ha"}
                </p>
              </div>
              <div className="bg-[#f8faff] dark:bg-[#0f111a] rounded-xl p-3">
                <p className="text-[10px] text-[#94a3b8] uppercase font-semibold mb-0.5">
                  {lang === "lo" ? "ຜະລິດຕະພາບ" : "Productivity"}
                </p>
                <p
                  className={`font-bold ${risk.tonsPerWorker > 30 ? "text-[#dc2626]" : risk.tonsPerWorker > 20 ? "text-[#d97706]" : "text-[#16a34a]"}`}
                >
                  {risk.tonsPerWorker.toFixed(1)}
                </p>
                <p className="text-[10px] text-[#94a3b8]">
                  {lang === "lo" ? "ໂຕນ / ຄົນ" : "tons / worker"}
                </p>
              </div>
            </div>
          )}

          <div className={`rounded-xl border p-4 ${riskColor}`}>
            <div className="flex items-center gap-2 mb-2">
              <BotIcon className="w-4 h-4" />
              <p className="text-[12px] font-semibold">
                {lang === "lo"
                  ? "ການວິເຄາະຂ້າມໂມດູນໂດຍ AI"
                  : "AI Cross-Module Analysis"}
              </p>
            </div>
            <p className="text-[12px] leading-relaxed">
              {risk
                ? lang === "lo"
                  ? risk.aiSummaryLo
                  : risk.aiSummaryEn
                : lang === "lo"
                  ? "ບໍ່ມີຂໍ້ມູນໂຄງການ"
                  : "No project data available"}
            </p>
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={onClose}
              className="h-9 px-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8faff] transition-colors"
            >
              {lang === "lo" ? "ປິດ" : "Close"}
            </button>
            {risk && risk.riskLevel !== "ok" && (
              <button className="h-9 px-4 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm transition-colors flex items-center gap-1.5">
                <ShieldAlertIcon className="w-3.5 h-3.5" />
                {lang === "lo" ? "ສ້າງລາຍງານກວດສອບ" : "Create Audit Report"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ──────────────────────────────────────────────────────────────
export function LaborManagementPage() {
  const { data: hrResponse, isLoading, isError } = useLaborManagementData();

  // PORTAL-ONLY company scope: /api/hr/labor-management is the aggregate
  // admin dataset (every company), so a company login must be filtered
  // client-side to its own workforce. Matches by company name (the row's
  // `company` field) resolved from the session via useMyCompany.
  const myCompany = useMyCompany();
  const scopeToCompany = isCompanyView() && !!myCompany.companyName;
  const COMPANY_PROFILES_DB: any[] = useMemo(() => {
    const all: any[] = hrResponse?.data?.COMPANY_PROFILES || [];
    if (!scopeToCompany) return all;
    return all.filter((p: any) => p?.name === myCompany.companyName);
  }, [hrResponse, scopeToCompany, myCompany.companyName]);
  const LABOR_LIST_DB: any[] = useMemo(() => {
    const all: any[] = hrResponse?.data?.LABOR_LIST || [];
    if (!scopeToCompany) return all;
    return all.filter((r: any) => r?.company === myCompany.companyName);
  }, [hrResponse, scopeToCompany, myCompany.companyName]);


  const { language } = useLanguage();
  const lang = language as "lo" | "en";

  const [aiOpen, setAiOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [detailRow, setDetailRow] = useState<LaborRecord | null>(null);
  const isAdmin = getIsAdmin();

  // Phase 1 CRUD — full-page form routes + delete/verify mutations.
  // The Add and Edit buttons navigate to /labor-management/create
  // and /labor-management/edit/:id instead of opening a modal. The
  // Verify toggle hits a separate POST endpoint that flips verifyStatus.
  const queryClient = useQueryClient();
  const { toast: hrToast } = useToast();
  const [, navigateLabor] = useLocation();

  const deleteEmpMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`/api/hr/employees/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error(`DELETE failed: ${res.status}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/hr/employees"] });
      queryClient.invalidateQueries({ queryKey: ["/api/hr/labor-management"] });
      hrToast({ variant: "success" as any, title: "ລຶບສຳເລັດ" });
    },
    onError: (err: any) => {
      hrToast({
        title: "ລຶບບໍ່ສຳເລັດ",
        description: err?.message || String(err),
        variant: "destructive" as any,
      });
    },
  });
  function handleDeleteEmp(row: any) {
    if (
      typeof window !== "undefined" &&
      !window.confirm(`ຢືນຢັນລຶບພະນັກງານ "${row.name || row.firstName + " " + row.lastName}"?`)
    )
      return;
    deleteEmpMutation.mutate(Number(row.id));
  }

  const verifyEmpMutation = useMutation({
    mutationFn: async (payload: { id: number; verifyStatus: string }) => {
      const res = await fetch(
        `/api/hr/employees/${payload.id}/verify`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ verifyStatus: payload.verifyStatus }),
        },
      );
      if (!res.ok) throw new Error(`Verify failed: ${res.status}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/hr/employees"] });
      queryClient.invalidateQueries({ queryKey: ["/api/hr/labor-management"] });
      hrToast({ variant: "success" as any, title: "ອັບເດດສຳເລັດ" });
    },
  });

  const RISK_MAP = useMemo(() => buildRiskMap(LABOR_LIST_DB, COMPANY_PROFILES_DB), [LABOR_LIST_DB, COMPANY_PROFILES_DB]);

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<"all" | LaborCategory>("all");
  const [verifyFilter, setVerifyFilter] = useState<"all" | VerifyStatus>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeContainerRef = useRef<HTMLDivElement>(null);
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const { toast } = useToast();

  const totalLao = LABOR_LIST_DB.filter((r) => r.category === "lao").length;
  const totalForeign = LABOR_LIST_DB.filter(
    (r) => r.category === "foreign",
  ).length;
  const totalAll = LABOR_LIST_DB.length;

  const highRiskCount = Array.from(RISK_MAP.values()).filter(
    (r) => r.riskLevel === "high",
  ).length;
  const medRiskCount = Array.from(RISK_MAP.values()).filter(
    (r) => r.riskLevel === "medium",
  ).length;

  const kpiCards = [
    {
      id: "total",
      icon: UsersIcon,
      label: lang === "lo" ? "ແຮງງານທັງໝົດ" : "Total Workers",
      value: totalAll.toLocaleString(),
      sub: lang === "lo" ? "ຄົນ" : "persons",
      color: "bg-[#eef2ff]",
      iconColor: "text-[#4f46e5]",
    },
    {
      id: "lao",
      icon: UserCheckIcon,
      label: lang === "lo" ? "ແຮງງານລາວ" : "Lao Workers",
      value: totalLao.toLocaleString(),
      sub: `${((totalLao / totalAll) * 100).toFixed(1)}%`,
      color: "bg-[#f0fdf4]",
      iconColor: "text-[#16a34a]",
    },
    {
      id: "foreign",
      icon: GlobeIcon,
      label: lang === "lo" ? "ແຮງງານຕ່າງປະເທດ" : "Foreign Workers",
      value: totalForeign.toLocaleString(),
      sub: `${((totalForeign / totalAll) * 100).toFixed(1)}%`,
      color: "bg-[#fff7ed]",
      iconColor: "text-[#d97706]",
    },
    {
      id: "companies",
      icon: BuildingIcon,
      label: lang === "lo" ? "ບໍລິສັດ / ໂຄງການ" : "Companies / Projects",
      value: "5",
      sub: lang === "lo" ? "ໂຄງການ" : "projects",
      color: "bg-[#f0f9ff]",
      iconColor: "text-[#0284c7]",
    },
  ];

  const filtered = useMemo(() => {
    return LABOR_LIST_DB.filter((r) => {
      if (search.trim()) {
        const q = normalizeSearchText(search);
        if (
          !normalizeSearchText(r.name).includes(q) &&
          !normalizeSearchText(r.company).includes(q) &&
          !normalizeSearchText(r.position).includes(q)
        )
          return false;
      }
      if (catFilter !== "all" && r.category !== catFilter) return false;
      if (verifyFilter !== "all" && r.verifyStatus !== verifyFilter) return false;
      return true;
    });
    // LABOR_LIST_DB MUST be a dependency — the first render happens while the
    // query is still loading (LABOR_LIST_DB = []), so without it this memo
    // caches an empty result and never recomputes when the data arrives,
    // leaving the table stuck on "no records" even though the KPI cards
    // (computed inline, un-memoized) show the real counts.
  }, [LABOR_LIST_DB, search, catFilter, verifyFilter]);

  // MTS standard pagination
  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(1);
  }, [currentPage, totalPages]);
  useEffect(() => {
    setCurrentPage(1);
  }, [search, catFilter, verifyFilter, pageSize]);

  const paginated = useMemo(() => {
    if (isShowAll) return filtered;
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize, isShowAll]);

  const paginatedIds = useMemo(() => paginated.map((r) => r.id), [paginated]);

  const bulkSel = useBulkSelection<string>();
  const allVisibleSelected =
    paginatedIds.length > 0 &&
    paginatedIds.every((id) => bulkSel.selected.has(id));
  const someVisibleSelected =
    paginatedIds.some((id) => bulkSel.selected.has(id)) && !allVisibleSelected;

  const pageNumbers = useMemo(() => {
    const out: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) out.push(i);
      return out;
    }
    out.push(1);
    if (currentPage > 4) out.push("...");
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) out.push(i);
    if (currentPage < totalPages - 3) out.push("...");
    out.push(totalPages);
    return out;
  }, [currentPage, totalPages]);

  const hasActiveFilters =
    search.trim().length > 0 || catFilter !== "all" || verifyFilter !== "all";

  if (isLoading) {
    return (
      <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] p-6">
        <div className="h-8 w-64 bg-gray-200 dark:bg-gray-800 rounded animate-pulse mb-6"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[1, 2, 3, 4].map(i => <div key={i} className="h-24 bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse"></div>)}
        </div>
        <div className="h-96 bg-gray-200 dark:bg-gray-800 rounded-xl animate-pulse"></div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] p-6 flex items-center justify-center">
        <div className="bg-red-50 text-red-600 p-4 rounded-xl flex items-center gap-3">
          <AlertTriangleIcon className="w-6 h-6" />
          <div>
            <p className="font-bold">{lang === "lo" ? "ເກີດຂໍ້ຜິດພາດ!" : "Error Loading Data!"}</p>
            <p className="text-sm">{lang === "lo" ? "ບໍ່ສາມາດດຶງຂໍ້ມູນແຮງງານໄດ້, ກະລຸນາລອງໃໝ່ພາຍຫຼັງ." : "Could not fetch labor data, please try again later."}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="labor-management-page"
    >
      {detailRow && (
        <DetailModal
          row={detailRow}
          risk={RISK_MAP.get(detailRow.company)}
          lang={lang}
          onClose={() => setDetailRow(null)}
        />
      )}

      {/* ── Toolbar ─────────────────────────────────────────────────── */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav
          className="flex items-center gap-2 text-sm text-[#64748b]"
          data-testid="breadcrumb-labor"
        >
          <span>{lang === "lo" ? "ໜ້າຫຼັກ" : "Home"}</span>
          <span className="mx-1 select-none">&gt;</span>
          <span>
            {lang === "lo"
              ? "ບໍລິສັດ ແລະ ໂຄງການສຳປະທານ"
              : "Company & Concession"}
          </span>
          <span className="mx-1 select-none">&gt;</span>
          <span className="text-[#4f46e5] font-medium">
            {lang === "lo" ? "ຈັດການແຮງງານ" : "Labor Management"}
          </span>
        </nav>

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1
              className="text-2xl font-bold text-[#1e293b] dark:text-[#e2e8f0]"
              data-testid="text-page-title"
            >
              {lang === "lo" ? "ຈັດການແຮງງານ" : "Labor Management"}
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5">
              {lang === "lo"
                ? "ຄຸ້ມຄອງ ແລະ ກວດສອບຂໍ້ມູນແຮງງານລາວ ແລະ ຕ່າງປະເທດ ໃນໂຄງການຂຸດຄົ້ນ"
                : "Manage and verify Lao and foreign labor data in mining concession projects"}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* ── AI ກວດສອບ (cross-module) ── */}
            <div className="relative">
              <button
                data-testid="btn-ai-checker"
                onClick={() => {
                  setAiOpen((v) => !v);
                  setIssueOpen(false);
                }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors ${aiOpen ? "border-[#7c3aed] bg-[#f5f3ff] text-[#7c3aed]" : "border-[#e2e8f0] bg-white hover:bg-[#f5f3ff] text-[#1e293b] dark:bg-[#1a1d2e] dark:border-[#2d3348] dark:text-white"}`}
              >
                <BotIcon className="w-4 h-4 text-[#7c3aed]" />
                <span>{lang === "lo" ? "AI ກວດສອບ" : "AI Checker"}</span>
                {highRiskCount > 0 && (
                  <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1">
                    {highRiskCount + medRiskCount}
                  </span>
                )}
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${aiOpen ? "rotate-180" : ""}`}
                />
              </button>

              {aiOpen && (
                <div className="absolute right-0 top-full mt-2 w-[380px] z-30 bg-white dark:bg-[#1e2235] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-2 bg-[#1e3a5f]">
                    <BotIcon className="w-4 h-4 text-white/80" />
                    <p className="font-semibold text-sm text-white">
                      {lang === "lo"
                        ? "AI ວິເຄາະຂ້າມໂມດູນ"
                        : "AI Cross-Module Analysis"}
                    </p>
                  </div>

                  <div className="p-3 flex flex-col gap-2">
                    <p className="text-[10px] text-[#94a3b8] uppercase font-semibold px-1">
                      {lang === "lo" ? "ຂໍ້ມູນທີ່ດຶງມາ" : "Data Sources"}
                    </p>
                    <div className="grid grid-cols-2 gap-2 mb-1">
                      <div className="bg-[#eff6ff] dark:bg-[#1e3a5f]/40 rounded-xl px-3 py-2 flex items-center gap-2">
                        <MapPinIcon className="w-3.5 h-3.5 text-[#4f46e5] shrink-0" />
                        <div>
                          <p className="text-[11px] font-medium text-[#1e293b] dark:text-white">
                            {lang === "lo" ? "ໂຄງການສຳປະທານ" : "Concession"}
                          </p>
                          <p className="text-[10px] text-[#64748b]">
                            {lang === "lo" ? "ເນື້ອທີ່ (ha)" : "Area (ha)"}
                          </p>
                        </div>
                      </div>
                      <div className="bg-[#f0fdf4] dark:bg-[#14532d]/30 rounded-xl px-3 py-2 flex items-center gap-2">
                        <TruckIcon className="w-3.5 h-3.5 text-[#16a34a] shrink-0" />
                        <div>
                          <p className="text-[11px] font-medium text-[#1e293b] dark:text-white">
                            {lang === "lo" ? "ການເຄື່ອນຍ້າຍ" : "E-Permit"}
                          </p>
                          <p className="text-[10px] text-[#64748b]">
                            {lang === "lo" ? "ບໍລິມາດຂົນສົ່ງ" : "Transport Vol"}
                          </p>
                        </div>
                      </div>
                    </div>

                    <p className="text-[10px] text-[#94a3b8] uppercase font-semibold px-1 mt-1">
                      {lang === "lo" ? "ຜົນການວິເຄາະ" : "Analysis Results"}
                    </p>

                    {Array.from(RISK_MAP.values()).map((r) => (
                      <div
                        key={r.company}
                        className={`rounded-xl px-3 py-2.5 flex items-start gap-3 ${
                          r.riskLevel === "high"
                            ? "bg-[#fef2f2] dark:bg-[#450a0a]/30"
                            : r.riskLevel === "medium"
                              ? "bg-[#fff7ed] dark:bg-[#451a03]/30"
                              : "bg-[#f0fdf4] dark:bg-[#052e16]/30"
                        }`}
                        data-testid={`ai-result-${r.company}`}
                      >
                        <span className="text-base mt-0.5">
                          {r.riskLevel === "high"
                            ? "🔴"
                            : r.riskLevel === "medium"
                              ? "🟡"
                              : "🟢"}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-[12px] font-semibold text-[#1e293b] dark:text-white truncate">
                            {r.company}
                          </p>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <span className="text-[10px] text-[#64748b]">
                              {r.areaHa.toLocaleString()} ha
                            </span>
                            <span className="text-[10px] text-[#64748b]">
                              ·
                            </span>
                            <span className="text-[10px] text-[#64748b]">
                              {formatNumber(r.transportTons)} {lang === "lo" ? "ໂຕນ" : "t"}
                            </span>
                            <span className="text-[10px] text-[#64748b]">
                              ·
                            </span>
                            <span className="text-[10px] text-[#64748b]">
                              {formatNumber(r.workerCount)} {lang === "lo" ? "ຄົນ" : "ppl"}
                            </span>
                          </div>
                          {r.riskLevel !== "ok" && (
                            <p
                              className={`text-[10px] mt-0.5 font-medium ${r.riskLevel === "high" ? "text-[#dc2626]" : "text-[#d97706]"}`}
                            >
                              {lang === "lo"
                                ? r.riskReason
                                : `${r.tonsPerWorker.toFixed(1)} t/worker`}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <p
                            className={`text-[11px] font-bold ${r.riskLevel === "high" ? "text-[#dc2626]" : r.riskLevel === "medium" ? "text-[#d97706]" : "text-[#16a34a]"}`}
                          >
                            {r.tonsPerWorker.toFixed(1)}
                          </p>
                          <p className="text-[9px] text-[#94a3b8]">
                            {lang === "lo" ? "ໂຕນ/ຄົນ" : "t/worker"}
                          </p>
                        </div>
                      </div>
                    ))}

                    {highRiskCount > 0 && (
                      <div className="mt-1 px-3 py-2 bg-[#fef2f2] border border-[#fecaca] rounded-xl flex items-center gap-2">
                        <AlertTriangleIcon className="w-3.5 h-3.5 text-[#dc2626] shrink-0" />
                        <p className="text-[11px] text-[#dc2626] font-medium">
                          {lang === "lo"
                            ? `ພົບ ${formatNumber(highRiskCount)} ໂຄງການທີ່ມີຄວາມສ່ຽງສູງ — ຄລິກ "ເບິ່ງ" ໃນຕາຕະລາງເພື່ອອ່ານການວິເຄາະ`
                            : `${formatNumber(highRiskCount)} high-risk project(s) found — click "View" in table for full analysis`}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <button className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] text-sm text-[#1e293b] dark:text-white transition-colors">
              <GitBranchIcon className="w-4 h-4 text-[#4f46e5]" />
              <span>Workflow</span>
            </button>

            <button
              data-testid="button-add-labor"
              onClick={() => navigateLabor("/labor-management/create")}
              className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm transition-colors"
            >
              <PlusIcon className="w-4 h-4" />
              <span>{lang === "lo" ? "ເພີ່ມພະນັກງານ" : "+ Add Labor"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── Body ─────────────────────────────────────────────────────── */}
      <div className="flex flex-col gap-4 px-6 pb-6">
        {/* KPI Cards — sales-declaration style: white bg, icon-on-right (p-2 rounded-lg) */}
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          data-testid="kpi-cards"
        >
          {kpiCards.map((card) => (
            <Card
              key={card.id}
              className="p-4 shadow-none bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
              data-testid={`card-kpi-${card.id}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] text-[#94a3b8] truncate">
                    {card.label}
                  </p>
                  <p className="text-lg font-bold text-[#1e293b] dark:text-white mt-0.5 truncate">
                    {card.value}
                  </p>
                  <p className="text-[10px] text-[#94a3b8] mt-0.5 truncate">
                    {card.sub}
                  </p>
                </div>
                <div className={`p-2 rounded-lg ${card.color} shrink-0`}>
                  <card.icon className={`w-5 h-5 ${card.iconColor}`} />
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* AI Risk Summary Bar */}
        {(highRiskCount > 0 || medRiskCount > 0) && (
          <div
            className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#fef2f2] border border-[#fecaca]"
            data-testid="ai-risk-bar"
          >
            <ShieldAlertIcon className="w-4 h-4 text-[#dc2626] shrink-0" />
            <p className="text-sm text-[#dc2626] flex-1">
              {lang === "lo"
                ? `AI ກວດພົບ ${formatNumber(highRiskCount)} ໂຄງການສ່ຽງສູງ ແລະ ${formatNumber(medRiskCount)} ໂຄງການສ່ຽງປານກາງ — ແຮງງານບໍ່ພຽງພໍກັບຂະໜາດໂຄງການ`
                : `AI detected ${formatNumber(highRiskCount)} high-risk and ${formatNumber(medRiskCount)} medium-risk projects — insufficient labor for project scale`}
            </p>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-medium text-[#dc2626] bg-white dark:bg-[#1a1d2e] border border-[#fecaca] px-2 py-0.5 rounded-full">
                {lang === "lo" ? "ຄລິກ AI ກວດສອບ ↑" : "Click AI Checker ↑"}
              </span>
            </div>
          </div>
        )}

        {/* ── Labor List Table ───────────────────────────────────────── */}
        <Card
          className="rounded-[20px] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-4"
          data-testid="card-labor-list"
        >
          {bulkSel.selected.size > 0 ? (
            <div className="mb-4">
              <BulkActionBar
                count={bulkSel.selected.size}
                onCancel={() => bulkSel.clear()}
                onDelete={() => setShowBulkDeleteConfirm(true)}
              />
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
              <div className="flex items-center gap-3 flex-wrap flex-1">
                <div className="relative flex-1 min-w-[200px] max-w-md">
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                  <Input
                    placeholder={
                      lang === "lo"
                        ? "ຄົ້ນຫາຊື່, ບໍລິສັດ, ຕຳແໜ່ງ..."
                        : "Search name, company, position..."
                    }
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="pl-9 bg-[#f8faff] dark:bg-[#0f111a] border-[#e2e8f0] dark:border-[#2e2e3e] text-sm"
                    data-testid="input-search-labor"
                  />
                </div>
                <SearchableDropdown
                  value={catFilter}
                  onChange={(v) => setCatFilter(v as typeof catFilter)}
                  options={[
                    { value: "all", label: lang === "lo" ? "ທຸກໝວດ" : "All Categories" },
                    { value: "lao", label: lang === "lo" ? "ແຮງງານລາວ" : "Lao Workers" },
                    { value: "foreign", label: lang === "lo" ? "ແຮງງານຕ່າງປະເທດ" : "Foreign Workers" },
                  ]}
                  placeholder={lang === "lo" ? "ໝວດ" : "Category"}
                  className="min-w-[180px]"
                />
                <SearchableDropdown
                  value={verifyFilter}
                  onChange={(v) => setVerifyFilter(v as typeof verifyFilter)}
                  options={[
                    { value: "all", label: lang === "lo" ? "ທຸກສະຖານະ" : "All Status" },
                    { value: "verified", label: lang === "lo" ? "ກວດສອບແລ້ວ" : "Verified" },
                    { value: "pending", label: lang === "lo" ? "ລໍຖ້າກວດສອບ" : "Pending" },
                  ]}
                  placeholder={lang === "lo" ? "ສະຖານະ" : "Status"}
                  className="min-w-[180px]"
                />
                {hasActiveFilters && (
                  <button
                    onClick={() => {
                      setSearch("");
                      setCatFilter("all");
                      setVerifyFilter("all");
                    }}
                    className="flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#e2e8f0] text-[#64748b] hover:bg-[#fef2f2] hover:text-[#dc2626] hover:border-[#fecaca] text-xs transition-colors"
                  >
                    <XIcon className="size-3.5" />
                    <span>{lang === "lo" ? "ລ້າງຕົວກອງ" : "Clear filters"}</span>
                  </button>
                )}
              </div>
              <button
                onClick={() => {
                  const headers = ["#", lang === "lo" ? "ຊື່" : "Name"];
                  const csv = headers.join(",") + "\n";
                  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement("a");
                  a.href = url;
                  a.download = "labor_records.csv";
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                }}
                className="flex items-center gap-2 h-9 px-3 rounded-lg border border-[#e2e8f0] text-[#64748b] hover:bg-[#f0fdf4] hover:text-[#059669] hover:border-[#059669] text-xs transition-colors"
                data-testid="button-download-csv"
              >
                <DownloadIcon className="size-4" />
                <span>{lang === "lo" ? "ດາວໂຫຼດ" : "Download"}</span>
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table
              className="w-full text-sm"
              data-testid="table-labor-list"
              data-summary-ignore="true"
            >
              <thead>
                <tr className="border-t border-[#e2e8f0] dark:border-[#2e2e3e] bg-[#f8fafc] dark:bg-[#12141f] divide-x divide-[#e2e8f0] dark:divide-[#2e2e3e]">
                  <th className="w-10 py-2 px-3">
                    <BulkCheckbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      ariaLabel={lang === "lo" ? "ເລືອກທັງໝົດ" : "Select all"}
                      onChange={() => {
                        if (allVisibleSelected) {
                          paginatedIds.forEach((id) => bulkSel.toggle(id));
                        } else {
                          paginatedIds.forEach((id) => {
                            if (!bulkSel.selected.has(id)) bulkSel.toggle(id);
                          });
                        }
                      }}
                    />
                  </th>
                  {[
                    "#",
                    lang === "lo" ? "ຊື່" : "Name",
                    lang === "lo" ? "ສັນຊາດ" : "Nationality",
                    lang === "lo" ? "ໝວດ" : "Category",
                    lang === "lo" ? "ປະເພດ" : "Sub-Type",
                    lang === "lo" ? "ຕຳແໜ່ງ" : "Position",
                    lang === "lo" ? "ບໍລິສັດ" : "Company",
                    lang === "lo" ? "ເງິນເດືອນ" : "Salary",
                    lang === "lo" ? "ການກວດສອບ" : "Verification",
                    lang === "lo" ? "AI ຄວາມສ່ຽງ" : "AI Risk",
                  ].map((h, i) => (
                    <th
                      key={i}
                      className="text-left py-2 px-3 text-[#64748b] dark:text-[#94a3b8] font-medium text-xs whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                  {/* Action column pinned to the right edge — stays visible
                      while the wide table scrolls horizontally, same
                      pattern as /company-management. */}
                  <th
                    className="sticky right-0 z-20 bg-[#f8fafc] dark:bg-[#12141f] py-2 px-3 text-center shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2e2e3e]"
                    style={{ width: "72px" }}
                  >
                    <span className="text-[#64748b] dark:text-[#94a3b8] font-medium text-xs whitespace-nowrap">
                      {lang === "lo" ? "ດຳເນີນການ" : "Actions"}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginated.length === 0 ? (
                  <tr>
                    <td
                      colSpan={12}
                      className="text-center py-10 text-[#94a3b8]"
                    >
                      {lang === "lo" ? "ບໍ່ພົບຂໍ້ມູນ" : "No records found"}
                    </td>
                  </tr>
                ) : (
                  paginated.map((row, idx) => {
                    const risk = RISK_MAP.get(row.company);
                    const rowHighlight =
                      risk?.riskLevel === "high"
                        ? "bg-[#fff8f8] dark:bg-[#1a0a0a]"
                        : risk?.riskLevel === "medium"
                          ? "bg-[#fffbf0] dark:bg-[#1a1200]"
                          : "";
                    return (
                      <tr
                        key={row.id}
                        className={`border-t border-[#e2e8f0] dark:border-[#2e2e3e] divide-x divide-[#e2e8f0] dark:divide-[#2e2e3e] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors ${rowHighlight || "bg-white dark:bg-[#1a1d2e]"}`}
                        data-testid={`row-labor-${row.id}`}
                      >
                        <td className="py-2.5 px-3 w-10">
                          <BulkCheckbox
                            checked={bulkSel.selected.has(row.id)}
                            onChange={() => bulkSel.toggle(row.id)}
                            ariaLabel={`Select ${row.name}`}
                          />
                        </td>
                        <td className="py-2.5 px-3 text-[#94a3b8] font-mono text-xs">
                          {isShowAll
                            ? idx + 1
                            : (currentPage - 1) * pageSize + idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-[#1e293b] dark:text-[#e2e8f0] whitespace-nowrap">
                          {row.name}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-block whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-medium ${row.nationality === "ລາວ" ? "bg-[#eef2ff] text-[#4f46e5]" : "bg-[#fff7ed] text-[#d97706]"}`}
                          >
                            {row.nationality}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {/* whitespace-nowrap here (and on the badge) is the
                              actual fix for rows visually wrapping onto a
                              second line — "ແຮງງານລາວ" used to break after
                              "ແຮງງານ" inside the pill, making every row look
                              two lines tall. */}
                          <span
                            className={`inline-block whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-medium ${row.category === "lao" ? "bg-[#f0fdf4] text-[#16a34a]" : "bg-[#fff7ed] text-[#d97706]"}`}
                          >
                            {row.category === "lao"
                              ? lang === "lo"
                                ? "ແຮງງານລາວ"
                                : "Lao"
                              : lang === "lo"
                                ? "ຕ່າງປະເທດ"
                                : "Foreign"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-[#64748b] dark:text-[#94a3b8] text-xs whitespace-nowrap">
                          {row.subType}
                        </td>
                        <td className="py-2.5 px-3 text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">
                          {row.position}
                        </td>
                        <td className="py-2.5 px-3 text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">
                          {row.company}
                        </td>
                        <td className="py-2.5 px-3 text-[#1e293b] dark:text-[#e2e8f0] whitespace-nowrap font-mono text-xs">
                          {row.salaryAmount.toLocaleString()}{" "}
                          <span className="text-[#94a3b8]">{row.currency}</span>
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <VerifyBadge status={row.verifyStatus} lang={lang} />
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          {risk && <RiskTooltip risk={risk} lang={lang} />}
                        </td>
                        {/* Sticky-right Action cell — single kebab menu
                            (View / Edit / Verify / Delete) instead of four
                            separate buttons, matching /company-management.
                            bg-inherit picks up the row's current highlight
                            (risk-red/amber or default white) so the pinned
                            column matches the row underneath. */}
                        <td
                          className="sticky right-0 z-10 bg-inherit py-2.5 px-3 shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2e2e3e]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex justify-center">
                            <RowActionsMenu
                              isAdmin={isAdmin}
                              onView={() => setDetailRow(row)}
                              onEdit={() =>
                                navigateLabor(`/labor-management/edit/${row.id}`)
                              }
                              onDelete={() => handleDeleteEmp(row)}
                              extraItems={[
                                {
                                  label:
                                    row.verifyStatus === "verified"
                                      ? lang === "lo"
                                        ? "ຍົກເລີກການຢືນຢັນ"
                                        : "Unverify"
                                      : lang === "lo"
                                        ? "ຢືນຢັນ"
                                        : "Verify",
                                  icon: <CheckIcon className="w-3.5 h-3.5" />,
                                  tone: "success",
                                  onClick: () =>
                                    verifyEmpMutation.mutate({
                                      id: Number(row.id),
                                      verifyStatus:
                                        row.verifyStatus === "verified"
                                          ? "pending"
                                          : "verified",
                                    }),
                                  testId: `btn-verify-${row.id}`,
                                },
                              ]}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Sales-declaration style footer — inline page-size + range + Buttons */}
          {filtered.length > 0 && (
            <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3 -mx-4 -mb-4 mt-4">
              <div className="flex items-center gap-3 flex-wrap">
                <div ref={pageSizeContainerRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setShowPageSizeMenu((v) => !v)}
                    className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#202020] dark:text-[#e2e8f0] hover:border-[#4f46e5]/40 focus:outline-none cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
                  >
                    <span>
                      {isShowAll
                        ? lang === "lo"
                          ? "ທັງໝົດ"
                          : "All items"
                        : `${pageSize} ${lang === "lo" ? "ລາຍການ" : "items"}`}
                    </span>
                    <ChevronDownIcon
                      className={`size-3.5 text-[#94a3b8] transition-transform ${showPageSizeMenu ? "rotate-180" : ""}`}
                    />
                  </button>
                  {showPageSizeMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowPageSizeMenu(false)}
                      />
                      <div className="absolute z-40 bottom-full mb-1 left-0 w-[112px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg shadow-md overflow-hidden">
                        {[10, 30, 50, 0].map((size) => (
                          <button
                            key={size}
                            type="button"
                            onClick={() => {
                              setPageSize(size);
                              setShowPageSizeMenu(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 text-xs text-left hover:bg-[#f8faff] dark:hover:bg-[#1e2235] ${
                              pageSize === size
                                ? "text-[#4f46e5] font-medium bg-[#eef2ff]"
                                : "text-[#1e293b] dark:text-[#e2e8f0]"
                            }`}
                          >
                            <span>
                              {size === 0
                                ? lang === "lo"
                                  ? "ທັງໝົດ"
                                  : "All items"
                                : `${size} ${lang === "lo" ? "ລາຍການ" : "items"}`}
                            </span>
                            {pageSize === size && (
                              <CheckIcon className="size-3.5" />
                            )}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                <span className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                  {lang === "lo" ? "ສະແດງ" : "Showing"}{" "}
                  {isShowAll ? 1 : (currentPage - 1) * pageSize + 1} -{" "}
                  {isShowAll
                    ? filtered.length
                    : Math.min(currentPage * pageSize, filtered.length)}{" "}
                  {lang === "lo" ? "ຈາກ" : "of"} {filtered.length}
                </span>
              </div>

              {!isShowAll && totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </Button>
                  {pageNumbers.map((p, i) =>
                    p === "..." ? (
                      <span
                        key={`e${i}`}
                        className="px-1 text-[#94a3b8] text-xs"
                      >
                        …
                      </span>
                    ) : (
                      <Button
                        key={p}
                        variant={p === currentPage ? "default" : "outline"}
                        size="icon"
                        className={`size-8 rounded-lg text-xs ${
                          p === currentPage
                            ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white"
                            : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                        }`}
                        onClick={() => setCurrentPage(p)}
                      >
                        {p}
                      </Button>
                    ),
                  )}
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() =>
                      setCurrentPage((p) => Math.min(totalPages, p + 1))
                    }
                    disabled={currentPage === totalPages}
                  >
                    <ChevronRightIcon className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Bulk delete confirm (mock — no DELETE endpoint yet) */}
      {showBulkDeleteConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40"
          onClick={() => setShowBulkDeleteConfirm(false)}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-xl p-6 w-full max-w-md mx-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 mb-4">
              <div className="size-10 rounded-full bg-[#fef2f2] flex items-center justify-center shrink-0">
                <Trash2Icon className="size-5 text-[#dc2626]" />
              </div>
              <div>
                <h3 className="font-semibold text-[#1e293b] dark:text-[#e2e8f0] mb-1">
                  {lang === "lo" ? "ຢືນຢັນການລົບ" : "Confirm delete"}
                </h3>
                <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                  {lang === "lo"
                    ? `ລົບ ${formatNumber(bulkSel.selected.size)} ລາຍການແຮງງານ?`
                    : `Delete ${formatNumber(bulkSel.selected.size)} labor record(s)?`}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setShowBulkDeleteConfirm(false)}
              >
                {lang === "lo" ? "ຍົກເລີກ" : "Cancel"}
              </Button>
              <Button
                className="bg-[#dc2626] hover:bg-[#b91c1c] text-white"
                onClick={() => {
                  // TODO: wire real DELETE mutation when endpoint exists
                  toast({
                    title: lang === "lo" ? "ລົບແລ້ວ (mock)" : "Deleted (mock)",
                    description:
                      lang === "lo"
                        ? `${formatNumber(bulkSel.selected.size)} ລາຍການ`
                        : `${formatNumber(bulkSel.selected.size)} record(s)`,
                  });
                  bulkSel.clear();
                  setShowBulkDeleteConfirm(false);
                }}
              >
                {lang === "lo" ? "ລົບ" : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal removed — Add / Edit now navigate to the full-page form
          at /labor-management/create + /labor-management/edit/:id. The
          embedded company tab still uses EmployeeFormModal for inline
          quick edit. */}
    </div>
  );
}
