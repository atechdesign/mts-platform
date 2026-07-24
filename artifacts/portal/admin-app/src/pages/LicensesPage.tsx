import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import {
  BotIcon,
  BuildingIcon,
  CalendarIcon,
  CheckCircle2Icon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  ExternalLinkIcon,
  FileIcon,
  FileTextIcon,
  GemIcon,
  MapPinIcon,
  PlusIcon,
  SearchIcon,
  ShieldCheckIcon,
  TriangleAlertIcon,
  WorkflowIcon,
  XIcon,
} from "lucide-react";
import { Button } from "@admin/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@admin/components/ui/dialog";
import { Input } from "@admin/components/ui/input";
import { Label } from "@admin/components/ui/label";
import { Textarea } from "@admin/components/ui/textarea";
import { SearchableDropdown } from "@admin/components/SearchableDropdown";
import { useLanguage } from "@admin/lib/useLanguage";
import { formatNumber } from "@admin/lib/utils";

interface License {
  id: number;
  companyId?: number | null;
  companyName?: string | null;
  licenseTitle?: string;
  licenseType?: string;
  licenseNo?: string | null;
  issuedDate?: string | null;
  expiryDate?: string | null;
  renewalDate?: string | null;
  issuedBy?: string | null;
  province?: string | null;
  minerals?: string | string[] | null;
  area?: string | null;
  feeAmountLak?: string | null;
  feeAmountUsd?: string | null;
  fileUrl?: string | null;
  note?: string | null;
  status?: string | null;
}

type LicenseStatus =
  | "active"
  | "expiring_soon"
  | "expired"
  | "pending"
  | "suspended";
type PageSize = 10 | 30 | 50 | 0;
type AuditIssue = { severity: "error" | "warning"; message: string };

const PAGE_SIZE_OPTIONS: PageSize[] = [10, 30, 50, 0];

const normalizeLicense = (row: any): License => ({
  id: Number(row?.id) || 0,
  companyId:
    row?.companyId ??
    row?.company_id ??
    row?.companyid ??
    row?.companyID ??
    null,
  companyName: row?.companyName ?? row?.company_name ?? null,
  licenseTitle: row?.licenseTitle ?? row?.license_title ?? "—",
  licenseType: row?.licenseType ?? row?.license_type ?? "—",
  licenseNo: row?.licenseNo ?? row?.license_no ?? row?.licenseno ?? null,
  issuedDate:
    row?.issuedDate ?? row?.issued_date ?? row?.issueDate ?? row?.issue_date ?? null,
  expiryDate: row?.expiryDate ?? row?.expiry_date ?? null,
  renewalDate: row?.renewalDate ?? row?.renewal_date ?? null,
  issuedBy: row?.issuedBy ?? row?.issued_by ?? null,
  province: row?.province ?? null,
  minerals:
    row?.minerals ?? row?.mineral ?? row?.mineralType ?? row?.mineral_type ?? null,
  area: row?.area ?? null,
  feeAmountLak: row?.feeAmountLak ?? row?.fee_amount_lak ?? null,
  feeAmountUsd: row?.feeAmountUsd ?? row?.fee_amount_usd ?? null,
  fileUrl: row?.fileUrl ?? row?.file_url ?? null,
  note: row?.note ?? null,
  status: row?.status ?? null,
});

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("en-GB");
}

function formatMinerals(value?: string | string[] | null): string {
  if (Array.isArray(value)) return value.join(", ");
  return value || "—";
}

function getLicenseStatus(
  status?: string | null,
  expiryDate?: string | null,
): LicenseStatus {
  const raw = String(status || "").toLowerCase().trim();
  if (raw === "suspended") return "suspended";
  if (raw === "pending") return "pending";
  if (raw === "expired") return "expired";
  if (raw === "expiring_soon") return "expiring_soon";

  if (!expiryDate) return "active";
  const today = new Date();
  const expiry = new Date(expiryDate);
  if (Number.isNaN(expiry.getTime())) return "active";
  if (expiry < today) return "expired";
  const diffDays = (expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays <= 60) return "expiring_soon";
  return "active";
}

function getDaysUntilExpiry(expiryDate?: string | null): number | null {
  if (!expiryDate) return null;
  const today = new Date();
  const expiry = new Date(expiryDate);
  if (Number.isNaN(expiry.getTime())) return null;
  return Math.round((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function getAuditIssues(lic: License, lo: boolean): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const status = getLicenseStatus(lic.status, lic.expiryDate);

  if (status === "expired") {
    issues.push({
      severity: "error",
      message: lo ? "ໃບອະນຸຍາດໝົດອາຍຸແລ້ວ" : "License has expired",
    });
  }
  if (status === "expiring_soon") {
    issues.push({
      severity: "warning",
      message: lo ? "ໃກ້ໝົດອາຍຸ — ຄວນຕໍ່ອາຍຸ" : "Expiring soon — should renew",
    });
  }
  if (!lic.licenseNo) {
    issues.push({
      severity: "error",
      message: lo ? "ຂາດເລກທີໃບອະນຸຍາດ" : "Missing license number",
    });
  }
  if (!lic.issuedBy) {
    issues.push({
      severity: "warning",
      message: lo ? "ບໍ່ລະບຸໜ່ວຍງານຜູ້ອອກ" : "Issuing authority not specified",
    });
  }
  if (!lic.fileUrl) {
    issues.push({
      severity: "warning",
      message: lo ? "ບໍ່ມີໄຟລ໌ເອກະສານ" : "No document file",
    });
  }

  return issues;
}

function StatusPill({ license }: { license: License }) {
  const { lo } = useLanguage();
  const status = getLicenseStatus(license.status, license.expiryDate);
  const days = getDaysUntilExpiry(license.expiryDate);

  if (status === "suspended") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
        <span className="size-1.5 rounded-full bg-slate-500 inline-block" />
        {lo ? "ຢຸດຊົ່ວຄາວ" : "Suspended"}
      </span>
    );
  }

  if (status === "pending") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#4f46e5]/10 text-[#4f46e5] border border-[#4f46e5]/30 dark:bg-[#4f46e5]/15">
        <span className="size-1.5 rounded-full bg-[#4f46e5] animate-pulse inline-block" />
        {lo ? "ລໍຖ້າ" : "Pending"}
      </span>
    );
  }

  if (status === "expired") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#ff1744]/10 text-[#ff1744] border border-[#ff1744]/30 dark:bg-[#ff1744]/15">
        <span className="size-1.5 rounded-full bg-[#ff1744] animate-pulse inline-block" />
        {lo ? "ໝົດອາຍຸ" : "Expired"}
      </span>
    );
  }

  if (status === "expiring_soon") {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#ff9100]/10 text-[#ff9100] border border-[#ff9100]/30 dark:bg-[#ff9100]/15">
        <span className="size-1.5 rounded-full bg-[#ff9100] animate-pulse inline-block" />
        {lo ? `ໃກ້ໝົດ (${days ?? "-"}ວ)` : `Expiring (${days ?? "-"}d)`}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#00e676]/10 text-[#00b248] border border-[#00e676]/30 dark:text-[#00e676] dark:bg-[#00e676]/10">
      <span className="size-1.5 rounded-full bg-[#00e676] inline-block" />
      {lo ? "ໃຊ້ງານໄດ້" : "Active"}
    </span>
  );
}

function AuditPill({ issues }: { issues: AuditIssue[] }) {
  const { lo } = useLanguage();
  if (issues.length === 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800">
        <CheckCircle2Icon className="size-3" />
        {lo ? "ຜ່ານ" : "Pass"}
      </span>
    );
  }

  const hasError = issues.some((i) => i.severity === "error");
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
        hasError
          ? "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800"
          : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800"
      }`}
    >
      <TriangleAlertIcon className="size-3" />
      {issues.length} {hasError ? (lo ? "ບັນຫາ" : "issues") : lo ? "ເຕືອນ" : "warnings"}
    </span>
  );
}

export function LicensesPage() {
  const { lo } = useLanguage();
  const { isCompanyUser, companyId, companyName, isLoading: companyLoading } =
    useMyCompany();
  const shouldUseCompanyEndpoint = isCompanyUser && companyId != null;
  const endpoint = shouldUseCompanyEndpoint
    ? `/api/licenses/by-company/${companyId}`
    : "/api/licenses";

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | LicenseStatus>("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<PageSize>(10);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const [selectedLicense, setSelectedLicense] = useState<License | null>(null);
  const [showWorkflow, setShowWorkflow] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createForm, setCreateForm] = useState({
    licenseTitle: "",
    licenseType: "",
    licenseNo: "",
    issuedDate: "",
    expiryDate: "",
    issuedBy: "",
    province: "",
    minerals: "",
    note: "",
  });
  const pageSizeContainerRef = useRef<HTMLDivElement>(null);

  const {
    data: licenses = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<License[]>({
    queryKey: [endpoint],
    queryFn: async () => {
      const res = await fetch(endpoint, { credentials: "include" });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
      }
      const json = await res.json();
      const rows = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.items)
          ? json.items
          : Array.isArray(json)
            ? json
            : [];
      return rows.map(normalizeLicense);
    },
    enabled: !companyLoading,
    retry: false,
  });

  const typeOptions = useMemo(() => {
    const types = Array.from(
      new Set(
        licenses
          .map((lic) => (lic.licenseType || "").trim())
          .filter(Boolean),
      ),
    );
    return [
      { value: "all", label: lo ? "ປະເພດ: ທັງໝົດ" : "Type: All" },
      ...types.map((type) => ({ value: type, label: type })),
    ];
  }, [licenses, lo]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return licenses
      .filter((lic) => {
        const matchSearch =
          !q ||
          (lic.licenseTitle || "").toLowerCase().includes(q) ||
          (lic.companyName || "").toLowerCase().includes(q) ||
          (lic.licenseNo || "").toLowerCase().includes(q) ||
          (lic.licenseType || "").toLowerCase().includes(q) ||
          formatMinerals(lic.minerals).toLowerCase().includes(q);
        const matchType = typeFilter === "all" || lic.licenseType === typeFilter;
        const licStatus = getLicenseStatus(lic.status, lic.expiryDate);
        const matchStatus = statusFilter === "all" || licStatus === statusFilter;
        return matchSearch && matchType && matchStatus;
      })
      .sort((a, b) => b.id - a.id);
  }, [licenses, search, typeFilter, statusFilter]);

  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = useMemo(
    () =>
      isShowAll
        ? filtered
        : filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, isShowAll, pageSize, safePage],
  );

  useEffect(() => {
    if (currentPage !== safePage) setCurrentPage(safePage);
  }, [currentPage, safePage]);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, typeFilter, statusFilter, pageSize]);

  const pageNumbers = useMemo(() => {
    if (isShowAll) return [] as (number | "...")[];
    const pages: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }

    pages.push(1);
    if (safePage > 4) pages.push("...");
    const start = Math.max(2, safePage - 1);
    const end = Math.min(totalPages - 1, safePage + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (safePage < totalPages - 3) pages.push("...");
    pages.push(totalPages);
    return pages;
  }, [isShowAll, safePage, totalPages]);

  const counts = useMemo(
    () => ({
      total: licenses.length,
      active: licenses.filter((l) => getLicenseStatus(l.status, l.expiryDate) === "active").length,
      expiring: licenses.filter((l) => getLicenseStatus(l.status, l.expiryDate) === "expiring_soon").length,
      expired: licenses.filter((l) => getLicenseStatus(l.status, l.expiryDate) === "expired").length,
    }),
    [licenses],
  );

  const kpiCards = [
    {
      label: lo ? "ໃບອະນຸຍາດທັງໝົດ" : "Total Licenses",
      value: counts.total,
      icon: FileTextIcon,
      color: "#4f46e5",
      bg: "#eeedff",
      filter: "all" as const,
    },
    {
      label: lo ? "ໃຊ້ງານໄດ້" : "Active",
      value: counts.active,
      icon: CheckCircle2Icon,
      color: "#00b248",
      bg: "#ecfdf5",
      filter: "active" as const,
    },
    {
      label: lo ? "ໃກ້ໝົດອາຍຸ" : "Expiring Soon",
      value: counts.expiring,
      icon: ClockIcon,
      color: "#ff9100",
      bg: "#fff7ed",
      filter: "expiring_soon" as const,
    },
    {
      label: lo ? "ໝົດອາຍຸ" : "Expired",
      value: counts.expired,
      icon: XIcon,
      color: "#ff1744",
      bg: "#fff1f2",
      filter: "expired" as const,
    },
  ];

  const workflowSteps = [
    { step: 1, label: lo ? "ຍື່ນຄຳຮ້ອງ" : "Submit Application", status: "done" },
    { step: 2, label: lo ? "ກວດສອບເອກະສານ" : "Document Review", status: "done" },
    { step: 3, label: lo ? "ການອະນຸມັດ" : "Approval", status: "active" },
    { step: 4, label: lo ? "ອອກໃບອະນຸຍາດ" : "Issue License", status: "pending" },
    { step: 5, label: lo ? "ສົ່ງມອບ" : "Delivery", status: "pending" },
  ];

  const hasActiveFilters =
    search.trim().length > 0 || typeFilter !== "all" || statusFilter !== "all";

  const resetCreateForm = () =>
    setCreateForm({
      licenseTitle: "",
      licenseType: "",
      licenseNo: "",
      issuedDate: "",
      expiryDate: "",
      issuedBy: "",
      province: "",
      minerals: "",
      note: "",
    });

  const handleCreateLicense = async () => {
    if (!createForm.licenseTitle.trim() || !createForm.licenseType.trim()) {
      setCreateError(
        lo
          ? "ກະລຸນາປ້ອນຊື່ ແລະ ປະເພດໃບອະນຸຍາດ"
          : "License title and type are required",
      );
      return;
    }
    setCreating(true);
    setCreateError(null);
    try {
      // companyId is intentionally omitted — the API forces it from the JWT.
      const res = await fetch("/api/licenses", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          licenseTitle: createForm.licenseTitle.trim(),
          licenseType: createForm.licenseType.trim(),
          licenseNo: createForm.licenseNo.trim() || null,
          issuedDate: createForm.issuedDate || null,
          expiryDate: createForm.expiryDate || null,
          issuedBy: createForm.issuedBy.trim() || null,
          province: createForm.province.trim() || null,
          minerals: createForm.minerals.trim() || null,
          note: createForm.note.trim() || null,
        }),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`HTTP ${res.status}: ${text || res.statusText}`);
      }
      await refetch();
      resetCreateForm();
      setShowCreate(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen font-['Noto_Sans_Lao','Inter',sans-serif]">
      <div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8faff]/90 dark:bg-[#0f111a]/90 px-4 sm:px-6 pt-[18px] pb-3 flex flex-col gap-3 w-full">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#4f46e5] flex items-center justify-center shrink-0">
              <FileTextIcon className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <h1 className="text-[15px] font-bold text-[#1e2235] dark:text-white leading-tight">
                {lo ? "ໃບອະນຸຍາດ (Licenses & Permits)" : "Licenses & Permits"}
              </h1>
              <p className="text-[11px] text-[#6b7280] dark:text-[#8892b0]">
                {shouldUseCompanyEndpoint
                  ? companyName || (lo ? "ຕິດຕາມໃບອະນຸຍາດຂອງບໍລິສັດ" : "Track your company licenses")
                  : lo
                    ? "ຕິດຕາມ, ກວດສອບ ແລະ ຈັດການໃບອະນຸຍາດທຸກປະເພດ"
                    : "Track, audit and manage all licenses & permits"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowWorkflow(true)}
              className="h-9 px-3 rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#6b7280] dark:text-[#8892b0] text-[12px] font-semibold flex items-center gap-1.5 hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors"
            >
              <WorkflowIcon className="w-3.5 h-3.5" />
              Workflow
            </button>
            <button
              onClick={() => {
                setCreateError(null);
                setShowCreate(true);
              }}
              className="h-9 px-4 rounded-[20px] bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[12px] font-semibold flex items-center gap-1.5 transition-colors"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              {lo ? "ເພີ່ມໃບອະນຸຍາດ" : "Add License"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpiCards.map((card) => (
            <button
              type="button"
              key={card.filter}
              onClick={() => setStatusFilter(card.filter)}
              className="rounded-[20px] border p-4 border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-left"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="rounded-xl p-2" style={{ backgroundColor: card.bg }}>
                  <card.icon className="size-4" style={{ color: card.color }} />
                </div>
              </div>
              <p
                className="font-['Inter',sans-serif] text-2xl font-black leading-none mt-1"
                style={{ color: card.color }}
              >
                {formatNumber(card.value)}
              </p>
              <p className="text-[11px] text-[#6b7280] dark:text-[#8892b0] mt-1">
                {card.label}
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 sm:px-6 pb-10">
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5 flex-wrap flex-1">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                <input
                  className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
                  placeholder={lo ? "ຄົ້ນຫາຊື່, ເລກທີ, ບໍລິສັດ..." : "Search title, no., company..."}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="w-[160px]">
                <SearchableDropdown
                  value={statusFilter}
                  onChange={(v) => setStatusFilter(v as typeof statusFilter)}
                  options={[
                    { value: "all", label: lo ? "ສະຖານະ: ທັງໝົດ" : "Status: All" },
                    { value: "active", label: lo ? "ໃຊ້ງານ" : "Active" },
                    { value: "expiring_soon", label: lo ? "ໃກ້ໝົດ" : "Expiring soon" },
                    { value: "expired", label: lo ? "ໝົດ" : "Expired" },
                    { value: "pending", label: lo ? "ລໍຖ້າ" : "Pending" },
                    { value: "suspended", label: lo ? "ຢຸດຊົ່ວຄາວ" : "Suspended" },
                  ]}
                  placeholder={lo ? "ສະຖານະ" : "Status"}
                />
              </div>
              <div className="w-[200px]">
                <SearchableDropdown
                  value={typeFilter}
                  onChange={setTypeFilter}
                  options={typeOptions}
                  placeholder={lo ? "ປະເພດໃບອະນຸຍາດ" : "License type"}
                />
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("all");
                    setTypeFilter("all");
                  }}
                  className="flex items-center gap-1.5 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#fef2f2] hover:text-[#dc2626] hover:border-[#fecaca] text-xs transition-colors"
                >
                  <XIcon className="w-3.5 h-3.5" />
                  {lo ? "ລ້າງຕົວກອງ" : "Clear"}
                </button>
              )}
            </div>
            <span className="text-[11px] text-[#9ca3af] shrink-0">
              {filtered.length} / {licenses.length} {lo ? "ລາຍການ" : "records"}
            </span>
          </div>

          {isLoading || companyLoading ? (
            <div className="flex items-center justify-center py-20 gap-3">
              <div className="size-5 border-2 border-[#4f46e5] border-t-transparent rounded-full animate-spin" />
              <span className="text-sm text-[#6b7280]">
                {lo ? "ກຳລັງໂຫຼດ..." : "Loading..."}
              </span>
            </div>
          ) : isError ? (
            <div className="mx-4 my-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-900/20 dark:text-red-300">
              {lo ? "ໂຫຼດໃບອະນຸຍາດບໍ່ສຳເລັດ: " : "Failed to load licenses: "}
              {error instanceof Error ? error.message : "Unknown error"}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <div className="size-12 rounded-[16px] bg-[#f1f5f9] dark:bg-[#2d3348] flex items-center justify-center">
                <FileTextIcon className="size-6 text-[#9ca3af]" />
              </div>
              <p className="text-sm text-[#6b7280]">
                {lo ? "ບໍ່ພົບຂໍ້ມູນໃບອະນຸຍາດ" : "No licenses found"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#151827]">
                    {[
                      { label: "#", w: "40px" },
                      { label: lo ? "ຊື່ໃບອະນຸຍາດ" : "License Title", w: "220px" },
                      { label: lo ? "ປະເພດ" : "Type", w: "160px" },
                      { label: lo ? "ເລກທີ" : "No.", w: "130px" },
                      { label: lo ? "ບໍລິສັດ" : "Company", w: "160px" },
                      { label: lo ? "ວັນໝົດ" : "Expiry", w: "120px" },
                      { label: lo ? "ສະຖານະ" : "Status", w: "130px" },
                      { label: lo ? "AI ກວດ" : "AI Audit", w: "110px" },
                      { label: lo ? "ຈັດການ" : "Actions", w: "80px" },
                    ].map((h) => (
                      <th
                        key={h.label}
                        className="px-4 py-3 text-left text-xs font-semibold text-[#374151] dark:text-[#94a3b8] whitespace-nowrap"
                        style={{ width: h.w }}
                      >
                        {h.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((lic, idx) => {
                    const licStatus = getLicenseStatus(lic.status, lic.expiryDate);
                    const isExpired = licStatus === "expired";
                    const isExpiring = licStatus === "expiring_soon";
                    const issues = getAuditIssues(lic, lo);
                    return (
                      <tr
                        key={lic.id || `${lic.licenseNo}-${idx}`}
                        className={`border-t border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#faf5ff] dark:hover:bg-[#12141f] cursor-pointer transition-colors ${
                          isExpired
                            ? "bg-[#fff8f8] dark:bg-[#1f0a0a]/30"
                            : isExpiring
                              ? "bg-[#fffcf5] dark:bg-[#1a0f00]/20"
                              : ""
                        }`}
                        onClick={() => setSelectedLicense(lic)}
                      >
                        <td className="px-4 py-3 text-[11px] text-[#9ca3af] font-mono">
                          {isShowAll ? idx + 1 : (safePage - 1) * pageSize + idx + 1}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div
                              className={`size-7 rounded-lg flex items-center justify-center shrink-0 ${
                                isExpired
                                  ? "bg-[#fef2f2]"
                                  : isExpiring
                                    ? "bg-[#fff7ed]"
                                    : "bg-[#eeedff]"
                              }`}
                            >
                              <FileTextIcon
                                className={`size-3.5 ${
                                  isExpired
                                    ? "text-[#ff1744]"
                                    : isExpiring
                                      ? "text-[#ff9100]"
                                      : "text-[#4f46e5]"
                                }`}
                              />
                            </div>
                            <span className="font-medium text-[12px] text-[#1e2235] dark:text-[#e2e8f0] max-w-[180px] truncate">
                              {lic.licenseTitle || "—"}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex px-2 py-0.5 rounded-lg bg-[#f1f5f9] dark:bg-[#1e293b] text-[#475569] dark:text-[#94a3b8] text-[10px] font-medium">
                            {lic.licenseType || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-[11px] text-[#6b7280]">
                            {lic.licenseNo || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-[12px] text-[#475569] dark:text-[#94a3b8] max-w-[140px] truncate block">
                            {lic.companyName || companyName || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-[12px] font-medium ${
                              isExpired
                                ? "text-[#ff1744]"
                                : isExpiring
                                  ? "text-[#ff9100]"
                                  : "text-[#6b7280]"
                            }`}
                          >
                            {formatDate(lic.expiryDate)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill license={lic} />
                        </td>
                        <td className="px-4 py-3">
                          <AuditPill issues={issues} />
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedLicense(lic);
                            }}
                            className="h-7 w-7 flex items-center justify-center rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#151827] text-[#9ca3af] hover:text-[#4f46e5] hover:border-[#4f46e5] transition-colors"
                          >
                            <FileTextIcon className="size-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {filtered.length > 0 && (
            <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3 flex-wrap">
                <div ref={pageSizeContainerRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setShowPageSizeMenu((v) => !v)}
                    className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#202020] dark:text-[#e2e8f0] hover:border-[#4f46e5]/40 focus:outline-none cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
                  >
                    <span>
                      {isShowAll
                        ? lo
                          ? "ທັງໝົດ"
                          : "All items"
                        : `${pageSize} ${lo ? "ລາຍການ" : "items"}`}
                    </span>
                    <ChevronDownIcon
                      className={`size-3.5 text-[#94a3b8] transition-transform ${
                        showPageSizeMenu ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {showPageSizeMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-30"
                        onClick={() => setShowPageSizeMenu(false)}
                      />
                      <div className="absolute z-40 bottom-full mb-1 left-0 w-[112px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg shadow-md overflow-hidden">
                        {PAGE_SIZE_OPTIONS.map((size) => (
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
                                ? lo
                                  ? "ທັງໝົດ"
                                  : "All items"
                                : `${size} ${lo ? "ລາຍການ" : "items"}`}
                            </span>
                            {pageSize === size && <CheckIcon className="size-3.5" />}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                <span className="text-sm text-[#64748b] dark:text-[#94a3b8]">
                  {lo ? "ສະແດງ" : "Showing"}{" "}
                  {filtered.length === 0 ? 0 : isShowAll ? 1 : (safePage - 1) * pageSize + 1} -{" "}
                  {isShowAll ? filtered.length : Math.min(safePage * pageSize, filtered.length)}{" "}
                  {lo ? "ຈາກ" : "of"} {filtered.length}
                </span>
              </div>

              {!isShowAll && totalPages > 1 && (
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safePage === 1}
                  >
                    <ChevronLeftIcon className="w-4 h-4" />
                  </Button>
                  {pageNumbers.map((p, i) =>
                    p === "..." ? (
                      <span key={`e${i}`} className="px-1 text-[#94a3b8] text-xs">
                        …
                      </span>
                    ) : (
                      <Button
                        key={p}
                        variant={p === safePage ? "default" : "outline"}
                        size="icon"
                        className={`size-8 rounded-lg text-xs ${
                          p === safePage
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
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage === totalPages}
                  >
                    <ChevronRightIcon className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <Dialog
        open={showCreate}
        onOpenChange={(open) => {
          setShowCreate(open);
          if (!open) setCreateError(null);
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{lo ? "ເພີ່ມໃບອະນຸຍາດ" : "Add License"}</DialogTitle>
            <DialogDescription>
              {lo
                ? "ປ້ອນຂໍ້ມູນໃບອະນຸຍາດ. ຊ່ອງທີ່ມີ * ຈຳເປັນຕ້ອງປ້ອນ."
                : "Enter license details. Fields marked * are required."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="lic-title">
                {lo ? "ຊື່ໃບອະນຸຍາດ" : "License Title"}{" "}
                <span className="text-[#ff1744]">*</span>
              </Label>
              <Input
                id="lic-title"
                value={createForm.licenseTitle}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, licenseTitle: e.target.value }))
                }
                placeholder={
                  lo ? "ຕົວຢ່າງ: ໃບອະນຸຍາດຂຸດຄົ້ນແຮ່" : "e.g. Mining exploration permit"
                }
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="lic-type">
                {lo ? "ປະເພດ" : "License Type"}{" "}
                <span className="text-[#ff1744]">*</span>
              </Label>
              <Input
                id="lic-type"
                value={createForm.licenseType}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, licenseType: e.target.value }))
                }
                placeholder={lo ? "ຕົວຢ່າງ: ຂຸດຄົ້ນ" : "e.g. Exploration"}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="lic-no">{lo ? "ເລກທີ" : "License No."}</Label>
              <Input
                id="lic-no"
                value={createForm.licenseNo}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, licenseNo: e.target.value }))
                }
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="lic-issued">{lo ? "ວັນທີອອກ" : "Issued Date"}</Label>
              <Input
                id="lic-issued"
                type="date"
                value={createForm.issuedDate}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, issuedDate: e.target.value }))
                }
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="lic-expiry">
                {lo ? "ວັນໝົດອາຍຸ" : "Expiry Date"}
              </Label>
              <Input
                id="lic-expiry"
                type="date"
                value={createForm.expiryDate}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, expiryDate: e.target.value }))
                }
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="lic-issuedby">{lo ? "ອອກໂດຍ" : "Issued By"}</Label>
              <Input
                id="lic-issuedby"
                value={createForm.issuedBy}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, issuedBy: e.target.value }))
                }
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="lic-province">{lo ? "ແຂວງ" : "Province"}</Label>
              <Input
                id="lic-province"
                value={createForm.province}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, province: e.target.value }))
                }
              />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="lic-minerals">{lo ? "ແຮ່ທາດ" : "Minerals"}</Label>
              <Input
                id="lic-minerals"
                value={createForm.minerals}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, minerals: e.target.value }))
                }
                placeholder={lo ? "ຄັ່ນດ້ວຍ , (ຈຸດ)" : "Comma-separated"}
              />
            </div>
            <div className="flex flex-col gap-1.5 sm:col-span-2">
              <Label htmlFor="lic-note">{lo ? "ໝາຍເຫດ" : "Note"}</Label>
              <Textarea
                id="lic-note"
                value={createForm.note}
                onChange={(e) =>
                  setCreateForm((f) => ({ ...f, note: e.target.value }))
                }
                rows={3}
              />
            </div>
          </div>

          {createError && (
            <p className="text-[12px] font-medium text-red-600 dark:text-red-400">
              {createError}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowCreate(false)}
              disabled={creating}
            >
              {lo ? "ຍົກເລີກ" : "Cancel"}
            </Button>
            <Button
              type="button"
              onClick={handleCreateLicense}
              disabled={creating}
              className="gap-1.5"
            >
              <PlusIcon className="h-4 w-4" />
              {creating
                ? lo
                  ? "ກຳລັງບັນທຶກ..."
                  : "Saving..."
                : lo
                  ? "ບັນທຶກໃບອະນຸຍາດ"
                  : "Save License"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {showWorkflow && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => setShowWorkflow(false)}
          />
          <div className="relative bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] w-full max-w-[400px] p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <WorkflowIcon className="size-4 text-[#4f46e5]" />
                <h3 className="font-bold text-[#1e2235] dark:text-white text-[14px]">
                  {lo ? "ຂັ້ນຕອນການອະນຸມັດ" : "Approval Workflow"}
                </h3>
              </div>
              <button
                onClick={() => setShowWorkflow(false)}
                className="size-7 rounded-lg flex items-center justify-center hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348] text-[#9ca3af]"
              >
                <XIcon className="size-4" />
              </button>
            </div>
            <div className="flex flex-col gap-0">
              {workflowSteps.map((step, i) => (
                <div key={step.step} className="flex items-start gap-3">
                  <div className="flex flex-col items-center">
                    <div
                      className={`size-7 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                        step.status === "done"
                          ? "bg-emerald-500 text-white"
                          : step.status === "active"
                            ? "bg-[#4f46e5] text-white ring-4 ring-[#4f46e5]/20"
                            : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#9ca3af]"
                      }`}
                    >
                      {step.status === "done" ? <CheckCircle2Icon className="size-3.5" /> : step.step}
                    </div>
                    {i < workflowSteps.length - 1 && (
                      <div
                        className={`w-0.5 h-8 ${
                          step.status === "done"
                            ? "bg-emerald-300"
                            : "bg-[#e2e8f0] dark:bg-[#2d3348]"
                        }`}
                      />
                    )}
                  </div>
                  <div className="pt-1 pb-6">
                    <p
                      className={`text-[12px] font-semibold ${
                        step.status === "active"
                          ? "text-[#4f46e5]"
                          : step.status === "done"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-[#9ca3af]"
                      }`}
                    >
                      {step.label}
                    </p>
                    {step.status === "active" && (
                      <p className="text-[10px] text-[#6b7280] mt-0.5">
                        {lo ? "ລໍຖ້າຜູ້ອະນຸມັດ..." : "Awaiting approver..."}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {selectedLicense && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="flex-1 bg-black/30 backdrop-blur-sm"
            onClick={() => setSelectedLicense(null)}
          />
          <div className="w-full max-w-[440px] bg-white dark:bg-[#1a1d2e] h-full overflow-y-auto flex flex-col">
            <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-start justify-between bg-gradient-to-r from-[#4f46e5] to-[#6366f1]">
              <div>
                <h3 className="font-bold text-white text-[13px]">
                  {selectedLicense.licenseTitle}
                </h3>
                <p className="text-[11px] text-[#c7d2fe] mt-0.5">
                  {selectedLicense.licenseType}
                </p>
              </div>
              <button
                onClick={() => setSelectedLicense(null)}
                className="size-7 rounded-lg bg-white/20 text-white hover:bg-white/30 flex items-center justify-center"
              >
                <XIcon className="size-4" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-4 flex-1">
              <div className="flex items-center justify-between p-3 bg-[#f8fafc] dark:bg-[#12141f] rounded-xl">
                <span className="text-[11px] text-[#6b7280]">
                  {lo ? "ສະຖານະ" : "Status"}
                </span>
                <StatusPill license={selectedLicense} />
              </div>

              {(() => {
                const issues = getAuditIssues(selectedLicense, lo);
                if (issues.length === 0) {
                  return (
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
                      <BotIcon className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                        {lo ? "AI: ເອກະສານຄົບຖ້ວນ ✓" : "AI: Document complete ✓"}
                      </p>
                    </div>
                  );
                }
                return (
                  <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/10 p-3">
                    <div className="flex items-center gap-1.5 mb-2">
                      <BotIcon className="size-4 text-red-600 dark:text-red-400" />
                      <p className="text-[11px] font-bold text-red-700 dark:text-red-400">
                        {lo ? "AI ກວດພົບ" : "AI Found"} {issues.length} {lo ? "ບັນຫາ" : "issue(s)"}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1">
                      {issues.map((issue, i) => (
                        <div key={i} className="flex items-center gap-1.5">
                          <span
                            className={`size-1.5 rounded-full shrink-0 ${
                              issue.severity === "error" ? "bg-[#ff1744]" : "bg-[#ff9100]"
                            }`}
                          />
                          <p
                            className={`text-[11px] ${
                              issue.severity === "error"
                                ? "text-red-700 dark:text-red-400"
                                : "text-amber-700 dark:text-amber-400"
                            }`}
                          >
                            {issue.message}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {[
                { icon: FileTextIcon, label: lo ? "ເລກທີ" : "License No.", value: selectedLicense.licenseNo },
                { icon: BuildingIcon, label: lo ? "ບໍລິສັດ" : "Company", value: selectedLicense.companyName || companyName },
                { icon: CalendarIcon, label: lo ? "ວັນທີອອກ" : "Issued Date", value: formatDate(selectedLicense.issuedDate) },
                { icon: ClockIcon, label: lo ? "ວັນໝົດ" : "Expiry", value: formatDate(selectedLicense.expiryDate) },
                { icon: ClockIcon, label: lo ? "ວັນຕໍ່ອາຍຸ" : "Renewal", value: formatDate(selectedLicense.renewalDate) },
                { icon: ShieldCheckIcon, label: lo ? "ອອກໂດຍ" : "Issued By", value: selectedLicense.issuedBy },
                { icon: MapPinIcon, label: lo ? "ແຂວງ" : "Province", value: selectedLicense.province },
                { icon: GemIcon, label: lo ? "ແຮ່ທາດ" : "Minerals", value: formatMinerals(selectedLicense.minerals) },
              ].map((row) =>
                row.value && row.value !== "—" ? (
                  <div key={row.label} className="flex items-start gap-3">
                    <div className="size-7 rounded-lg bg-[#eeedff] dark:bg-[#312e5f] flex items-center justify-center shrink-0 mt-0.5">
                      <row.icon className="size-3.5 text-[#4f46e5]" />
                    </div>
                    <div>
                      <p className="text-[10px] text-[#9ca3af] uppercase tracking-wide">
                        {row.label}
                      </p>
                      <p className="text-[13px] text-[#1e2235] dark:text-[#e2e8f0] mt-0.5">
                        {row.value}
                      </p>
                    </div>
                  </div>
                ) : null,
              )}

              {selectedLicense.fileUrl && (
                <a
                  href={selectedLicense.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 p-3 bg-[#f8fafc] dark:bg-[#12141f] rounded-xl hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235] transition-colors"
                >
                  <FileIcon className="size-4 text-[#4f46e5]" />
                  <span className="text-[13px] text-[#4f46e5] flex-1 truncate">
                    {lo ? "ເບິ່ງເອກະສານ" : "View Document"}
                  </span>
                  <ExternalLinkIcon className="size-3.5 text-[#9ca3af]" />
                </a>
              )}

              <div className="mt-auto pt-3 border-t border-[#e2e8f0] dark:border-[#2d3348]">
                <button
                  onClick={() => setSelectedLicense(null)}
                  className="w-full h-9 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold transition-colors"
                >
                  {lo ? "ປິດ" : "Close"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default LicensesPage;
