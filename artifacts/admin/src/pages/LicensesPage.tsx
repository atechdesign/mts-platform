import { useState, useMemo, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { NumberInput } from "@/components/NumberInput";
import {
  FileTextIcon,
  SearchIcon,
  PlusIcon,
  XIcon,
  CalendarIcon,
  BuildingIcon,
  GemIcon,
  MapPinIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  FileIcon,
  ExternalLinkIcon,
  ShieldCheckIcon,
  BotIcon,
  WorkflowIcon,
  SparklesIcon,
  TriangleAlertIcon,
  CircleCheckIcon,
  RefreshCwIcon,
  ScanSearchIcon,
  FilterIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";


interface License {
  id: number;
  companyId: number | null;
  companyName: string | null;
  licenseTitle: string;
  licenseType: string;
  licenseNo: string | null;
  issuedDate: string | null;
  expiryDate: string | null;
  renewalDate: string | null;
  issuedBy: string | null;
  province: string | null;
  minerals: string | null;
  area: string | null;
  feeAmountLak: string | null;
  feeAmountUsd: string | null;
  fileUrl: string | null;
  note: string | null;
  status: string;
  deleted: boolean;
  createdAt: string;
}

type LicenseStatus = "active" | "expiring_soon" | "expired" | "suspended";

function getLicenseStatus(expiryDate: string | null): LicenseStatus {
  if (!expiryDate) return "active";
  const today = new Date();
  const expiry = new Date(expiryDate);
  if (expiry < today) return "expired";
  const diffDays = (expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
  if (diffDays <= 60) return "expiring_soon";
  return "active";
}

function getDaysUntilExpiry(expiryDate: string | null): number | null {
  if (!expiryDate) return null;
  const today = new Date();
  const expiry = new Date(expiryDate);
  return Math.round(
    (expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
}

const LICENSE_TYPES_LAO = [
  "ໃບອະນຸຍາດສຳຫຼວດ",
  "ໃບອະນຸຍາດຂຸດຄົ້ນ",
  "ໃບອະນຸຍາດກໍ່ສ້າງ",
  "ໃບອະນຸຍາດສົ່ງອອກ",
  "ໃບອະນຸຍາດນຳເຂົ້າ",
  "ໃບຢັ້ງຢືນທຸລະກິດ",
  "ສັນຍາສຳປະທານ",
  "ໃບອະນຸຍາດດ້ານສິ່ງແວດລ້ອມ",
  "ໃບຢັ້ງຢືນຄຸນນະພາບ",
  "ອື່ນໆ",
];

interface LicenseFormData {
  licenseTitle: string;
  licenseType: string;
  licenseNo: string;
  companyName: string;
  issuedDate: string;
  expiryDate: string;
  renewalDate: string;
  issuedBy: string;
  province: string;
  minerals: string;
  area: string;
  feeAmountLak: string;
  feeAmountUsd: string;
  fileUrl: string;
  note: string;
}

const EMPTY_FORM: LicenseFormData = {
  licenseTitle: "",
  licenseType: "",
  licenseNo: "",
  companyName: "",
  issuedDate: "",
  expiryDate: "",
  renewalDate: "",
  issuedBy: "",
  province: "",
  minerals: "",
  area: "",
  feeAmountLak: "",
  feeAmountUsd: "",
  fileUrl: "",
  note: "",
};

type AuditIssue = { severity: "error" | "warning"; message: string };

function getAiAuditIssues(lic: License, isLo = true): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const status = getLicenseStatus(lic.expiryDate);
  if (status === "expired")
    issues.push({
      severity: "error",
      message: isLo ? "ໃບອະນຸຍາດໝົດອາຍຸແລ້ວ" : "License has expired",
    });
  if (status === "expiring_soon")
    issues.push({
      severity: "warning",
      message: isLo ? "ໃກ້ໝົດອາຍຸ — ຄວນຕໍ່ອາຍຸ" : "Expiring soon — should renew",
    });
  if (!lic.licenseNo)
    issues.push({
      severity: "error",
      message: isLo ? "ຂາດເລກທີໃບອະນຸຍາດ" : "Missing license number",
    });
  if (!lic.issuedBy)
    issues.push({
      severity: "warning",
      message: isLo ? "ບໍ່ລະບຸໜ່ວຍງານຜູ້ອອກ" : "Issuing authority not specified",
    });
  if (!lic.fileUrl)
    issues.push({
      severity: "warning",
      message: isLo ? "ບໍ່ມີໄຟລ໌ເອກະສານ" : "No document file",
    });
  if (!lic.companyName)
    issues.push({
      severity: "error",
      message: isLo ? "ບໍ່ລະບຸຊື່ບໍລິສັດ" : "Company name not specified",
    });
  return issues;
}

const TREND_MOCK: Record<string, string> = {
  total: "+8.2%",
  active: "+4.1%",
  expiring: "+23.5%",
  expired: "-2.0%",
};

function StatusPill({ expiryDate }: { expiryDate: string | null }) {
  const { lo: isLo } = useLanguage();
  const status = getLicenseStatus(expiryDate);
  const days = getDaysUntilExpiry(expiryDate);
  if (status === "expired")
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#ff1744]/10 text-[#ff1744] border border-[#ff1744]/30 dark:bg-[#ff1744]/15">
        <span className="size-1.5 rounded-full bg-[#ff1744] animate-pulse inline-block" />
        {isLo ? "ໝົດອາຍຸ" : "Expired"}
      </span>
    );
  if (status === "expiring_soon")
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#ff9100]/10 text-[#ff9100] border border-[#ff9100]/30 dark:bg-[#ff9100]/15">
        <span className="size-1.5 rounded-full bg-[#ff9100] animate-pulse inline-block" />
        {isLo ? `ໃກ້ໝົດ (${days}ວ)` : `Expiring (${days}d)`}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#00e676]/10 text-[#00b248] border border-[#00e676]/30 dark:text-[#00e676] dark:bg-[#00e676]/10">
      <span className="size-1.5 rounded-full bg-[#00e676] inline-block" />
      {isLo ? "ໃຊ້ງານໄດ້" : "Active"}
    </span>
  );
}

function AiAuditPill({ issues }: { issues: AuditIssue[] }) {
  const { lo: isLo } = useLanguage();
  if (issues.length === 0)
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800">
        <CircleCheckIcon className="size-3" />
        {isLo ? "ຜ່ານ" : "Pass"}
      </span>
    );
  const hasError = issues.some((i) => i.severity === "error");
  if (hasError)
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200 dark:bg-red-900/20 dark:text-red-400 dark:border-red-800">
        <TriangleAlertIcon className="size-3" />
        {issues.length} {isLo ? "ບັນຫາ" : "issues"}
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800">
      <AlertTriangleIcon className="size-3" />
      {issues.length} {isLo ? "ເຕືອນ" : "warnings"}
    </span>
  );
}

export function LicensesPage() {
  const { lo } = useLanguage();
  const { toast } = useToast();
  const qc = useQueryClient();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | LicenseStatus>(
    "all",
  );
  // Pagination — matches /master-data activities table chrome
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeContainerRef = useRef<HTMLDivElement>(null);
  const [selectedLicense, setSelectedLicense] = useState<License | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [form, setForm] = useState<LicenseFormData>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showAiPanel, setShowAiPanel] = useState(false);
  const [showWorkflow, setShowWorkflow] = useState(false);
  const [aiScanning, setAiScanning] = useState(false);
  const [aiScanned, setAiScanned] = useState(false);

  const { data: licenses = [], isLoading } = useQuery<License[]>({
    queryKey: ["/api/licenses"],
    staleTime: 30_000,
  });

  const createMutation = useMutation({
    mutationFn: (data: Partial<LicenseFormData>) =>
      apiRequest("POST", "/api/licenses", data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/licenses"] });
      setShowAddModal(false);
      setForm(EMPTY_FORM);
      setEditingId(null);
      toast({ variant: "success", title: lo ? "ສ້າງໃບອະນຸຍາດສຳເລັດ" : "License created" });
    },
    onError: () =>
      toast({ title: lo ? "ເກີດຂໍ້ຜິດພາດ" : "Error", variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: number;
      data: Partial<LicenseFormData>;
    }) => apiRequest("PUT", `/api/licenses/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/licenses"] });
      setShowAddModal(false);
      setForm(EMPTY_FORM);
      setEditingId(null);
      toast({ variant: "success", title: lo ? "ອັບເດດສຳເລັດ" : "Updated" });
    },
    onError: () =>
      toast({ title: lo ? "ເກີດຂໍ້ຜິດພາດ" : "Error", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest("DELETE", `/api/licenses/${id}`, {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/licenses"] });
      setSelectedLicense(null);
      toast({ variant: "error", title: lo ? "ລຶບສຳເລັດ" : "Deleted" });
    },
  });

  const filtered = useMemo(() => {
    return licenses.filter((lic) => {
      const matchSearch =
        !search ||
        normalizeSearchText(lic.licenseTitle).includes(normalizeSearchText(search)) ||
        normalizeSearchText((lic.companyName || "")).includes(normalizeSearchText(search)) ||
        normalizeSearchText((lic.licenseNo || "")).includes(normalizeSearchText(search));
      const matchType = typeFilter === "all" || lic.licenseType === typeFilter;
      const licStatus = getLicenseStatus(lic.expiryDate);
      const matchStatus =
        statusFilter === "all" ||
        (statusFilter === "suspended"
          ? lic.status === "suspended"
          : licStatus === statusFilter);
      return matchSearch && matchType && matchStatus;
    });
  }, [licenses, search, typeFilter, statusFilter]);

  // ── Pagination — matches activities table chrome ────────────────────
  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(1);
  }, [currentPage, totalPages]);
  useEffect(() => {
    setCurrentPage(1);
  }, [search, typeFilter, statusFilter, pageSize]);

  const paginated = useMemo(() => {
    if (isShowAll) return filtered;
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize, isShowAll]);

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
    search.trim().length > 0 ||
    typeFilter !== "all" ||
    statusFilter !== "all";

  const stats = useMemo(
    () => ({
      total: licenses.length,
      active: licenses.filter(
        (l) => getLicenseStatus(l.expiryDate) === "active",
      ).length,
      expiring: licenses.filter(
        (l) => getLicenseStatus(l.expiryDate) === "expiring_soon",
      ).length,
      expired: licenses.filter(
        (l) => getLicenseStatus(l.expiryDate) === "expired",
      ).length,
    }),
    [licenses],
  );

  const auditedLicenses = useMemo(
    () => licenses.map((l) => ({ ...l, _issues: getAiAuditIssues(l, lo) })),
    [licenses, lo],
  );

  const totalAuditIssues = useMemo(
    () => auditedLicenses.reduce((sum, l) => sum + l._issues.length, 0),
    [auditedLicenses],
  );

  const handleSubmit = () => {
    if (!form.licenseTitle || !form.licenseType) {
      toast({
        title: lo ? "ກະລຸນາໃສ່ຊື່ ແລະ ປະເພດ" : "Fill title and type",
        variant: "destructive",
      });
      return;
    }
    if (editingId !== null)
      updateMutation.mutate({ id: editingId, data: form });
    else createMutation.mutate(form);
  };

  const openEdit = (lic: License) => {
    setForm({
      licenseTitle: lic.licenseTitle || "",
      licenseType: lic.licenseType || "",
      licenseNo: lic.licenseNo || "",
      companyName: lic.companyName || "",
      issuedDate: lic.issuedDate || "",
      expiryDate: lic.expiryDate || "",
      renewalDate: lic.renewalDate || "",
      issuedBy: lic.issuedBy || "",
      province: lic.province || "",
      minerals: lic.minerals || "",
      area: lic.area || "",
      feeAmountLak: lic.feeAmountLak || "",
      feeAmountUsd: lic.feeAmountUsd || "",
      fileUrl: lic.fileUrl || "",
      note: lic.note || "",
    });
    setEditingId(lic.id);
    setShowAddModal(true);
  };

  const handleAiScan = () => {
    setAiScanning(true);
    setShowAiPanel(true);
    setTimeout(() => {
      setAiScanning(false);
      setAiScanned(true);
    }, 2200);
  };

  const kpiCards = [
    {
      key: "total",
      label: lo ? "ທັງໝົດ" : "Total",
      value: stats.total,
      icon: FileTextIcon,
      color: "#4f46e5",
      bg: "#eeedff",
      darkBg: "#1e1b4b",
      filter: "all" as const,
      trend: TREND_MOCK.total,
      trendUp: true,
    },
    {
      key: "active",
      label: lo ? "ໃຊ້ງານໄດ້" : "Active",
      value: stats.active,
      icon: CheckCircle2Icon,
      color: "#00b248",
      bg: "#f0fdf4",
      darkBg: "#052e16",
      filter: "active" as const,
      trend: TREND_MOCK.active,
      trendUp: true,
    },
    {
      key: "expiring",
      label: lo ? "ໃກ້ໝົດອາຍຸ" : "Expiring Soon",
      value: stats.expiring,
      icon: AlertTriangleIcon,
      color: "#ff9100",
      bg: "#fff7ed",
      darkBg: "#2a1500",
      filter: "expiring_soon" as const,
      trend: TREND_MOCK.expiring,
      trendUp: false,
    },
    {
      key: "expired",
      label: lo ? "ໝົດອາຍຸ" : "Expired",
      value: stats.expired,
      icon: XIcon,
      color: "#ff1744",
      bg: "#fff1f2",
      darkBg: "#1f0a0a",
      filter: "expired" as const,
      trend: TREND_MOCK.expired,
      trendUp: false,
    },
  ];

  const workflowSteps = [
    {
      step: 1,
      label: lo ? "ຍື່ນຄຳຮ້ອງ" : "Submit Application",
      status: "done",
    },
    {
      step: 2,
      label: lo ? "ກວດສອບເອກະສານ" : "Document Review",
      status: "done",
    },
    { step: 3, label: lo ? "ການອະນຸມັດ" : "Approval", status: "active" },
    {
      step: 4,
      label: lo ? "ອອກໃບອະນຸຍາດ" : "Issue License",
      status: "pending",
    },
    { step: 5, label: lo ? "ສ່ົງມອບ" : "Delivery", status: "pending" },
  ];

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen font-['Noto_Sans_Lao','Inter',sans-serif]">
      {/* ── Sticky Header Bar ── */}
      <div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8faff]/90 dark:bg-[#0f111a]/90 px-4 sm:px-6 pt-[18px] pb-3 flex flex-col gap-3 w-full">
        {/* Title row + action buttons */}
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
                {lo
                  ? "ຕິດຕາມ, ກວດສອບ ແລະ ຈັດການໃບອະນຸຍາດທຸກປະເພດ"
                  : "Track, audit and manage all licenses & permits"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* AI Audit Button */}
            <button
              onClick={handleAiScan}
              className="h-9 px-3 rounded-[20px] border border-[#4f46e5]/30 bg-[#4f46e5]/10 dark:bg-[#4f46e5]/20 text-[#4f46e5] dark:text-[#818cf8] text-[12px] font-semibold flex items-center gap-1.5 hover:bg-[#4f46e5]/20 transition-colors"
            >
              <BotIcon className="w-3.5 h-3.5" />
              {lo ? "AI ກວດສອບ" : "AI Audit"}
              {totalAuditIssues > 0 && (
                <span className="ml-0.5 bg-[#ff1744] text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                  {formatNumber(totalAuditIssues)}
                </span>
              )}
            </button>
            {/* Workflow Button */}
            <button
              onClick={() => setShowWorkflow(true)}
              className="h-9 px-3 rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#6b7280] dark:text-[#8892b0] text-[12px] font-semibold flex items-center gap-1.5 hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors"
            >
              <WorkflowIcon className="w-3.5 h-3.5" />
              {lo ? "Workflow" : "Workflow"}
            </button>
            {/* Add Button */}
            <button
              onClick={() => {
                setForm(EMPTY_FORM);
                setEditingId(null);
                setShowAddModal(true);
              }}
              className="h-9 px-4 rounded-[20px] bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[12px] font-semibold flex items-center gap-1.5 transition-colors"
            >
              <PlusIcon className="w-3.5 h-3.5" />
              {lo ? "ເພີ່ມໃບອະນຸຍາດ" : "Add License"}
            </button>
          </div>
        </div>

        {/* ── KPI Cards ── */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpiCards.map((card) => (
            <div
              key={card.filter}
              className="rounded-[20px] border p-4 border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
            >
              <div className="flex items-center justify-between mb-2">
                <div
                  className="rounded-xl p-2"
                  style={{ backgroundColor: card.bg }}
                >
                  <card.icon className="size-4" style={{ color: card.color }} />
                </div>
                <span
                  className={`text-[10px] font-bold flex items-center gap-0.5 ${card.trendUp ? "text-emerald-600 dark:text-emerald-400" : "text-red-500 dark:text-red-400"}`}
                >
                  {card.trend}
                </span>
              </div>
              <p
                className="font-['Inter',sans-serif] text-2xl font-black leading-none mt-1"
                style={{ color: card.color }}
              >
                {card.value}
              </p>
              <p className="text-[11px] text-[#6b7280] dark:text-[#8892b0] mt-1">
                {card.label}
              </p>
            </div>
          ))}
        </div>

      </div>

      {/* ── Main Table Card — toolbar + table + footer in one rounded-[20px] card ── */}
      <div className="px-4 sm:px-6 pb-10">
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] overflow-hidden">
          {/* Toolbar — search + status + type filter, matches activities tab */}
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5 flex-wrap flex-1">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                <input
                  className="w-full h-9 pl-9 pr-3 text-xs rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#0f111a] text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
                  placeholder={
                    lo
                      ? "ຄົ້ນຫາຊື່, ເລກທີ, ບໍລິສັດ..."
                      : "Search title, no., company..."
                  }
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
                    {
                      value: "expiring_soon",
                      label: lo ? "ໃກ້ໝົດ" : "Expiring soon",
                    },
                    { value: "expired", label: lo ? "ໝົດ" : "Expired" },
                  ]}
                  placeholder={lo ? "ສະຖານະ" : "Status"}
                />
              </div>
              <div className="w-[200px]">
                <SearchableDropdown
                  value={typeFilter}
                  onChange={(v) => setTypeFilter(v)}
                  options={[
                    { value: "all", label: lo ? "ປະເພດ: ທັງໝົດ" : "Type: All" },
                    ...LICENSE_TYPES_LAO.map((t) => ({ value: t, label: t })),
                  ]}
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
          {isLoading ? (
            <div className="flex items-center justify-center py-20 gap-3">
              <div className="size-5 border-2 border-[#4f46e5] border-t-transparent rounded-full animate-spin" />
              <span className="text-sm text-[#6b7280]">
                {lo ? "ກຳລັງໂຫຼດ..." : "Loading..."}
              </span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 gap-3">
              <div className="size-12 rounded-[16px] bg-[#f1f5f9] dark:bg-[#2d3348] flex items-center justify-center">
                <FileTextIcon className="size-6 text-[#9ca3af]" />
              </div>
              <p className="text-sm text-[#6b7280]">
                {lo ? "ບໍ່ພົບຂໍ້ມູນໃບອະນຸຍາດ" : "No licenses found"}
              </p>
              <button
                onClick={() => {
                  setForm(EMPTY_FORM);
                  setEditingId(null);
                  setShowAddModal(true);
                }}
                className="h-9 px-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#4f46e5] flex items-center gap-1.5 hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
              >
                <PlusIcon className="size-3.5" />
                {lo ? "ເພີ່ມໃໝ່" : "Add first license"}
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#151827]">
                    {[
                      { label: "#", w: "40px" },
                      {
                        label: lo ? "ຊື່ໃບອະນຸຍາດ" : "License Title",
                        w: "220px",
                      },
                      { label: lo ? "ປະເພດ" : "Type", w: "160px" },
                      { label: lo ? "ເລກທີ" : "No.", w: "130px" },
                      { label: lo ? "ບໍລິສັດ" : "Company", w: "160px" },
                      { label: lo ? "ວັນໝົດ" : "Expiry", w: "120px" },
                      { label: lo ? "ສະຖານະ" : "Status", w: "130px" },
                      { label: lo ? "AI ກວດ" : "AI Audit", w: "110px" },
                      { label: lo ? "ຈັດການ" : "Actions", w: "80px" },
                    ].map((h, i) => (
                      <th
                        key={i}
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
                    const licStatus = getLicenseStatus(lic.expiryDate);
                    const isExpired = licStatus === "expired";
                    const isExpiring = licStatus === "expiring_soon";
                    const issues = getAiAuditIssues(lic, lo);
                    return (
                      <tr
                        key={lic.id}
                        className={`border-t border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#faf5ff] dark:hover:bg-[#12141f] cursor-pointer transition-colors ${isExpired ? "bg-[#fff8f8] dark:bg-[#1f0a0a]/30" : isExpiring ? "bg-[#fffcf5] dark:bg-[#1a0f00]/20" : ""}`}
                        onClick={() => setSelectedLicense(lic)}
                      >
                        <td className="px-4 py-3 text-[11px] text-[#9ca3af] font-mono">
                          {isShowAll
                            ? idx + 1
                            : (currentPage - 1) * pageSize + idx + 1}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div
                              className={`size-7 rounded-lg flex items-center justify-center shrink-0 ${isExpired ? "bg-[#fef2f2]" : isExpiring ? "bg-[#fff7ed]" : "bg-[#eeedff]"}`}
                            >
                              <FileTextIcon
                                className={`size-3.5 ${isExpired ? "text-[#ff1744]" : isExpiring ? "text-[#ff9100]" : "text-[#4f46e5]"}`}
                              />
                            </div>
                            <span className="font-medium text-[12px] text-[#1e2235] dark:text-[#e2e8f0] max-w-[180px] truncate">
                              {lic.licenseTitle}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="inline-flex px-2 py-0.5 rounded-lg bg-[#f1f5f9] dark:bg-[#1e293b] text-[#475569] dark:text-[#94a3b8] text-[10px] font-medium">
                            {lic.licenseType}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="font-mono text-[11px] text-[#6b7280]">
                            {lic.licenseNo || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-[12px] text-[#475569] dark:text-[#94a3b8] max-w-[140px] truncate block">
                            {lic.companyName || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-[12px] font-medium ${isExpired ? "text-[#ff1744]" : isExpiring ? "text-[#ff9100]" : "text-[#6b7280]"}`}
                          >
                            {lic.expiryDate || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <StatusPill expiryDate={lic.expiryDate} />
                        </td>
                        <td className="px-4 py-3">
                          <AiAuditPill issues={issues} />
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              openEdit(lic);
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

          {/* Footer — matches activities tab: inline page-size + range + numbered pages */}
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
                                ? lo
                                  ? "ທັງໝົດ"
                                  : "All items"
                                : `${size} ${lo ? "ລາຍການ" : "items"}`}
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
                  {lo ? "ສະແດງ" : "Showing"}{" "}
                  {isShowAll ? 1 : (currentPage - 1) * pageSize + 1} -{" "}
                  {isShowAll
                    ? filtered.length
                    : Math.min(currentPage * pageSize, filtered.length)}{" "}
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
        </div>
      </div>

      {/* ── AI Audit Panel (Slide-over) ── */}
      {showAiPanel && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="flex-1 bg-black/30 backdrop-blur-sm"
            onClick={() => setShowAiPanel(false)}
          />
          <div className="w-full max-w-[420px] bg-white dark:bg-[#1a1d2e] h-full overflow-y-auto flex flex-col">
            <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between bg-gradient-to-r from-[#4f46e5] to-[#7c3aed]">
              <div className="flex items-center gap-2">
                <BotIcon className="size-5 text-white" />
                <div>
                  <h3 className="font-bold text-white text-[13px]">
                    {lo ? "AI ກວດສອບເອກະສານ" : "AI Document Audit"}
                  </h3>
                  <p className="text-[10px] text-[#c4b5fd] mt-0.5">
                    {lo
                      ? "ກວດຈຸດຂາດ, ໝົດອາຍຸ ແລະ ເອກະສານບໍ່ຄົບ"
                      : "Checks missing, expired & incomplete docs"}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowAiPanel(false)}
                className="size-7 rounded-lg flex items-center justify-center bg-white/20 text-white hover:bg-white/30"
              >
                <XIcon className="size-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              {aiScanning ? (
                <div className="flex flex-col items-center justify-center py-12 gap-4">
                  <div className="size-12 rounded-full border-4 border-[#4f46e5]/30 border-t-[#4f46e5] animate-spin" />
                  <div className="text-center">
                    <p className="text-sm font-semibold text-[#1e2235] dark:text-white">
                      {lo ? "AI ກຳລັງສະແກນ..." : "AI Scanning..."}
                    </p>
                    <p className="text-[11px] text-[#6b7280] mt-1">
                      {lo
                        ? "ກວດສອບໃບອະນຸຍາດທັງໝົດ"
                        : "Checking all license records"}
                    </p>
                  </div>
                </div>
              ) : aiScanned ? (
                <>
                  {/* Summary */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      {
                        label: lo ? "ກວດທັງໝົດ" : "Checked",
                        value: licenses.length,
                        color: "#4f46e5",
                      },
                      {
                        label: lo ? "ມີບັນຫາ" : "Issues",
                        value: totalAuditIssues,
                        color: "#ff1744",
                      },
                      {
                        label: lo ? "ຜ່ານ" : "Passed",
                        value: auditedLicenses.filter(
                          (l) => l._issues.length === 0,
                        ).length,
                        color: "#00b248",
                      },
                    ].map((s) => (
                      <div
                        key={s.label}
                        className="rounded-xl p-3 bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-center"
                      >
                        <p
                          className="text-xl font-black"
                          style={{ color: s.color }}
                        >
                          {s.value}
                        </p>
                        <p className="text-[10px] text-[#6b7280] mt-0.5">
                          {s.label}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Flagged items */}
                  <div>
                    <p className="text-[11px] font-bold text-[#6b7280] uppercase tracking-wide mb-2">
                      {lo ? "ລາຍການທີ່ຕ້ອງກວດສອບ" : "Items Requiring Attention"}
                    </p>
                    <div className="flex flex-col gap-2">
                      {auditedLicenses.filter((l) => l._issues.length > 0)
                        .length === 0 ? (
                        <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
                          <CircleCheckIcon className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <p className="text-[12px] text-emerald-700 dark:text-emerald-400 font-semibold">
                            {lo
                              ? "ທຸກໃບອະນຸຍາດຜ່ານການກວດ"
                              : "All licenses passed the audit"}
                          </p>
                        </div>
                      ) : (
                        auditedLicenses
                          .filter((l) => l._issues.length > 0)
                          .map((lic) => (
                            <div
                              key={lic.id}
                              className={`rounded-xl border p-3 ${
                                lic._issues.some((i) => i.severity === "error")
                                  ? "bg-red-50 dark:bg-red-900/10 border-red-200 dark:border-red-800"
                                  : "bg-amber-50 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800"
                              }`}
                            >
                              <div className="flex items-start gap-2 mb-2">
                                <TriangleAlertIcon
                                  className={`size-4 shrink-0 mt-0.5 ${lic._issues.some((i) => i.severity === "error") ? "text-red-600 dark:text-red-400" : "text-amber-600 dark:text-amber-400"}`}
                                />
                                <div className="flex-1 min-w-0">
                                  <p className="text-[12px] font-semibold text-[#1e2235] dark:text-[#e2e8f0] truncate">
                                    {lic.licenseTitle}
                                  </p>
                                  {lic.companyName && (
                                    <p className="text-[10px] text-[#6b7280] truncate">
                                      {lic.companyName}
                                    </p>
                                  )}
                                </div>
                              </div>
                              <div className="flex flex-col gap-1 pl-6">
                                {lic._issues.map((issue, i) => (
                                  <div
                                    key={i}
                                    className="flex items-center gap-1.5"
                                  >
                                    <span
                                      className={`size-1.5 rounded-full shrink-0 ${issue.severity === "error" ? "bg-[#ff1744]" : "bg-[#ff9100]"}`}
                                    />
                                    <p
                                      className={`text-[11px] ${issue.severity === "error" ? "text-red-700 dark:text-red-400" : "text-amber-700 dark:text-amber-400"}`}
                                    >
                                      {issue.message}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))
                      )}
                    </div>
                  </div>

                  <button
                    onClick={handleAiScan}
                    className="h-9 w-full rounded-xl border border-[#4f46e5] text-[#4f46e5] text-sm font-semibold flex items-center justify-center gap-2 hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] transition-colors"
                  >
                    <RefreshCwIcon className="size-3.5" />
                    {lo ? "ສະແກນໃໝ່" : "Re-scan"}
                  </button>
                </>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 gap-4">
                  <div className="size-16 rounded-full bg-[#4f46e5]/10 flex items-center justify-center">
                    <ScanSearchIcon className="size-8 text-[#4f46e5]" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold text-[#1e2235] dark:text-white">
                      {lo
                        ? "ກົດ 'AI ກວດສອບ' ເພື່ອເລີ່ມ"
                        : "Click 'AI Audit' to start"}
                    </p>
                    <p className="text-[11px] text-[#6b7280] mt-1">
                      {lo
                        ? "ລະບົບ AI ຈະກວດສອບໃບອະນຸຍາດທັງໝົດ"
                        : "AI will check all license records"}
                    </p>
                  </div>
                  <button
                    onClick={handleAiScan}
                    className="h-9 px-5 rounded-xl bg-[#4f46e5] text-white text-sm font-semibold flex items-center gap-2 hover:bg-[#4338ca]"
                  >
                    <SparklesIcon className="size-3.5" />
                    {lo ? "ເລີ່ມ AI ກວດ" : "Start AI Audit"}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Workflow Panel ── */}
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
                      className={`size-7 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${step.status === "done" ? "bg-emerald-500 text-white" : step.status === "active" ? "bg-[#4f46e5] text-white ring-4 ring-[#4f46e5]/20" : "bg-[#f1f5f9] dark:bg-[#2d3348] text-[#9ca3af]"}`}
                    >
                      {step.status === "done" ? (
                        <CheckCircle2Icon className="size-3.5" />
                      ) : (
                        step.step
                      )}
                    </div>
                    {i < workflowSteps.length - 1 && (
                      <div
                        className={`w-0.5 h-8 ${step.status === "done" ? "bg-emerald-300" : "bg-[#e2e8f0] dark:bg-[#2d3348]"}`}
                      />
                    )}
                  </div>
                  <div className="pt-1 pb-6">
                    <p
                      className={`text-[12px] font-semibold ${step.status === "active" ? "text-[#4f46e5]" : step.status === "done" ? "text-emerald-600 dark:text-emerald-400" : "text-[#9ca3af]"}`}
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

      {/* ── Detail Slide-over ── */}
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
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    openEdit(selectedLicense);
                    setSelectedLicense(null);
                  }}
                  className="size-7 rounded-lg bg-white/20 text-white hover:bg-white/30 flex items-center justify-center"
                >
                  <FileTextIcon className="size-3.5" />
                </button>
                <button
                  onClick={() => setSelectedLicense(null)}
                  className="size-7 rounded-lg bg-white/20 text-white hover:bg-white/30 flex items-center justify-center"
                >
                  <XIcon className="size-4" />
                </button>
              </div>
            </div>
            <div className="p-5 flex flex-col gap-4 flex-1">
              <div className="flex items-center justify-between p-3 bg-[#f8fafc] dark:bg-[#12141f] rounded-xl">
                <span className="text-[11px] text-[#6b7280]">
                  {lo ? "ສະຖານະ" : "Status"}
                </span>
                <StatusPill expiryDate={selectedLicense.expiryDate} />
              </div>

              {/* AI Audit Result for this license */}
              {(() => {
                const issues = getAiAuditIssues(selectedLicense, lo);
                if (issues.length === 0)
                  return (
                    <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-200 dark:border-emerald-800">
                      <BotIcon className="size-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                        {lo
                          ? "AI: ເອກະສານຄົບຖ້ວນ ✓"
                          : "AI: Document complete ✓"}
                      </p>
                    </div>
                  );
                return (
                  <div className="rounded-xl border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/10 p-3">
                    <div className="flex items-center gap-1.5 mb-2">
                      <BotIcon className="size-4 text-red-600 dark:text-red-400" />
                      <p className="text-[11px] font-bold text-red-700 dark:text-red-400">
                        {lo ? "AI ກວດພົບ" : "AI Found"} {issues.length}{" "}
                        {lo ? "ບັນຫາ" : "issue(s)"}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1">
                      {issues.map((issue, i) => (
                        <div key={i} className="flex items-center gap-1.5">
                          <span
                            className={`size-1.5 rounded-full shrink-0 ${issue.severity === "error" ? "bg-[#ff1744]" : "bg-[#ff9100]"}`}
                          />
                          <p
                            className={`text-[11px] ${issue.severity === "error" ? "text-red-700 dark:text-red-400" : "text-amber-700 dark:text-amber-400"}`}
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
                {
                  icon: FileTextIcon,
                  label: lo ? "ເລກທີ" : "License No.",
                  value: selectedLicense.licenseNo,
                },
                {
                  icon: BuildingIcon,
                  label: lo ? "ບໍລິສັດ" : "Company",
                  value: selectedLicense.companyName,
                },
                {
                  icon: CalendarIcon,
                  label: lo ? "ວັນທີອອກ" : "Issued Date",
                  value: selectedLicense.issuedDate,
                },
                {
                  icon: ClockIcon,
                  label: lo ? "ວັນໝົດ" : "Expiry",
                  value: selectedLicense.expiryDate,
                },
                {
                  icon: ClockIcon,
                  label: lo ? "ວັນຕໍ່ອາຍຸ" : "Renewal",
                  value: selectedLicense.renewalDate,
                },
                {
                  icon: ShieldCheckIcon,
                  label: lo ? "ອອກໂດຍ" : "Issued By",
                  value: selectedLicense.issuedBy,
                },
                {
                  icon: MapPinIcon,
                  label: lo ? "ແຂວງ" : "Province",
                  value: selectedLicense.province,
                },
                {
                  icon: GemIcon,
                  label: lo ? "ແຮ່ທາດ" : "Minerals",
                  value: selectedLicense.minerals,
                },
              ].map((row, i) =>
                row.value ? (
                  <div key={i} className="flex items-start gap-3">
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

              <div className="mt-auto pt-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex gap-2">
                <button
                  onClick={() => {
                    if (confirm(lo ? "ຢືນຢັນລຶບ?" : "Confirm delete?"))
                      deleteMutation.mutate(selectedLicense.id);
                  }}
                  className="flex-1 h-9 rounded-xl border border-[#fecaca] text-[#ef4444] hover:bg-[#fef2f2] text-sm font-semibold transition-colors"
                >
                  {lo ? "ລຶບ" : "Delete"}
                </button>
                <button
                  onClick={() => {
                    openEdit(selectedLicense);
                    setSelectedLicense(null);
                  }}
                  className="flex-1 h-9 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold transition-colors"
                >
                  {lo ? "ແກ້ໄຂ" : "Edit"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Add / Edit Modal ── */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => {
              setShowAddModal(false);
              setEditingId(null);
            }}
          />
          <div className="relative bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] w-full max-w-[560px] max-h-[90vh] overflow-y-auto">
            <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between sticky top-0 bg-white dark:bg-[#1a1d2e] z-10">
              <h3 className="font-bold text-[#1e2235] dark:text-[#e2e8f0] text-[14px]">
                {editingId
                  ? lo
                    ? "ແກ້ໄຂໃບອະນຸຍາດ"
                    : "Edit License"
                  : lo
                    ? "ເພີ່ມໃບອະນຸຍາດໃໝ່"
                    : "Add New License"}
              </h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setEditingId(null);
                }}
                className="size-7 rounded-lg flex items-center justify-center hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348] text-[#9ca3af]"
              >
                <XIcon className="size-4" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#6b7280] mb-1">
                    {lo ? "ຊື່ໃບອະນຸຍາດ *" : "License Title *"}
                  </label>
                  <Input
                    value={form.licenseTitle}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, licenseTitle: e.target.value }))
                    }
                    className="h-9 text-sm rounded-xl"
                    placeholder={
                      lo ? "ໃບອະນຸຍາດຂຸດຄົ້ນ..." : "Mining license..."
                    }
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#6b7280] mb-1">
                    {lo ? "ປະເພດ *" : "Type *"}
                  </label>
                  <select
                    value={form.licenseType}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, licenseType: e.target.value }))
                    }
                    className="w-full h-9 text-sm rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] px-3 bg-white dark:bg-[#1a1d2e] text-[#1e2235] dark:text-[#e2e8f0]"
                  >
                    <option value="">
                      {lo ? "-- ເລືອກປະເພດ --" : "-- Select type --"}
                    </option>
                    {LICENSE_TYPES_LAO.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#6b7280] mb-1">
                    {lo ? "ເລກທີເອກະສານ" : "License No."}
                  </label>
                  <Input
                    value={form.licenseNo}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, licenseNo: e.target.value }))
                    }
                    className="h-9 text-sm rounded-xl"
                    placeholder="MEM-2024-001"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#6b7280] mb-1">
                    {lo ? "ຊື່ບໍລິສັດ" : "Company Name"}
                  </label>
                  <Input
                    value={form.companyName}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, companyName: e.target.value }))
                    }
                    className="h-9 text-sm rounded-xl"
                    placeholder={lo ? "ບໍລິສັດ..." : "Company..."}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-[#6b7280] mb-1">
                    {lo ? "ວັນທີອອກ" : "Issued Date"}
                  </label>
                  <Input
                    type="date"
                    value={form.issuedDate}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, issuedDate: e.target.value }))
                    }
                    className="h-9 text-sm rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#6b7280] mb-1">
                    {lo ? "ວັນໝົດອາຍຸ" : "Expiry Date"}
                  </label>
                  <Input
                    type="date"
                    value={form.expiryDate}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, expiryDate: e.target.value }))
                    }
                    className="h-9 text-sm rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#6b7280] mb-1">
                    {lo ? "ວັນຕໍ່ອາຍຸ" : "Renewal Date"}
                  </label>
                  <Input
                    type="date"
                    value={form.renewalDate}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, renewalDate: e.target.value }))
                    }
                    className="h-9 text-sm rounded-xl"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#6b7280] mb-1">
                    {lo ? "ອອກໂດຍ" : "Issued By"}
                  </label>
                  <Input
                    value={form.issuedBy}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, issuedBy: e.target.value }))
                    }
                    className="h-9 text-sm rounded-xl"
                    placeholder={
                      lo ? "ກົມທໍລະນີວິທະຍາ..." : "Dept of Geology..."
                    }
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#6b7280] mb-1">
                    {lo ? "ແຂວງ" : "Province"}
                  </label>
                  <Input
                    value={form.province}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, province: e.target.value }))
                    }
                    className="h-9 text-sm rounded-xl"
                    placeholder={lo ? "ແຂວງ..." : "Province..."}
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#6b7280] mb-1">
                    {lo ? "ປະເພດແຮ່ທາດ" : "Minerals"}
                  </label>
                  <Input
                    value={form.minerals}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, minerals: e.target.value }))
                    }
                    className="h-9 text-sm rounded-xl"
                    placeholder={lo ? "ທອງ, ທອງແດງ..." : "Gold, Copper..."}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#6b7280] mb-1">
                    {lo ? "ເນື້ອທີ່ (ha)" : "Area (ha)"}
                  </label>
                  <NumberInput
                    value={form.area}
                    onChange={(v) => setForm((f) => ({ ...f, area: v }))}
                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring h-9 text-sm rounded-xl"
                    placeholder="1000"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[#6b7280] mb-1">
                    {lo ? "ຄ່າທຳນຽມ (ກີບ)" : "Fee (LAK)"}
                  </label>
                  <NumberInput
                    value={form.feeAmountLak}
                    onChange={(v) =>
                      setForm((f) => ({ ...f, feeAmountLak: v }))
                    }
                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring h-9 text-sm rounded-xl"
                    placeholder="10000000"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#6b7280] mb-1">
                    {lo ? "ຄ່າທຳນຽມ (ໂດລາ)" : "Fee (USD)"}
                  </label>
                  <NumberInput
                    value={form.feeAmountUsd}
                    onChange={(v) =>
                      setForm((f) => ({ ...f, feeAmountUsd: v }))
                    }
                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring h-9 text-sm rounded-xl"
                    placeholder="500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-[#6b7280] mb-1">
                  {lo ? "URL ເອກະສານ (PDF/ຮູບ)" : "Document URL"}
                </label>
                <Input
                  value={form.fileUrl}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, fileUrl: e.target.value }))
                  }
                  className="h-9 text-sm rounded-xl"
                  placeholder="https://..."
                />
              </div>
              <div>
                <label className="block text-[11px] text-[#6b7280] mb-1">
                  {lo ? "ໝາຍເຫດ" : "Note"}
                </label>
                <textarea
                  value={form.note}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, note: e.target.value }))
                  }
                  rows={3}
                  className="w-full text-sm rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] px-3 py-2 bg-white dark:bg-[#1a1d2e] text-[#1e2235] dark:text-[#e2e8f0] resize-none"
                  placeholder={lo ? "ໝາຍເຫດ..." : "Notes..."}
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => {
                    setShowAddModal(false);
                    setEditingId(null);
                  }}
                  className="flex-1 h-9 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#6b7280] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#151827] transition-colors"
                >
                  {lo ? "ຍົກເລີກ" : "Cancel"}
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={
                    createMutation.isPending || updateMutation.isPending
                  }
                  className="flex-1 h-9 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold disabled:opacity-60 transition-colors"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? lo
                      ? "ກຳລັງບັນທຶກ..."
                      : "Saving..."
                    : editingId
                      ? lo
                        ? "ອັບເດດ"
                        : "Update"
                      : lo
                        ? "ບັນທຶກ"
                        : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
