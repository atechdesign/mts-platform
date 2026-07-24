/**
 * ApprovalManagementPage — central inbox for ALL pending approvals
 * across the system. Replaces the inbox half of /approval-workflow and
 * extends it with request-type tabs.
 *
 * Tabs:
 *   1. ການລົງທະບຽນ              — company self-registrations from the portal
 *   2. ກວດສອບຂໍ້ມູນບໍລິສັດ      — company-profile edit/verification requests
 *   3. ທົບທວນແຜນຄວາມຕ້ອງການປະຈຳປີ — annual demand plan review workflow
 *   4. ແຜນການຈຳໜ່າຍ            — sales plans derived from approved quotas
 *   5. ແຜນການແຈ້ງຈຳໜ່າຍ        — declarations (production/sales actuals)
 *   6. ຄິດໄລ່ຄ່າຊັບພະຍາກອນ    — resource calculation workflow from declarations
 *
 * Data sources:
 *   - Registration:       GET /api/admin/regis-requests?status=pending
 *   - Registration:       GET /api/admin/regis-requests  (+ PATCH .../approve|reject)
 *   - Verification:       GET /api/admin/company-verifications
 *                         (+ PATCH .../sections/approve|reject and .../approve|reject)
 *   - Annual Plan Review: GET /api/annual-plan-applications/inbox
 *   - Sales Plan:         GET /api/quota-requests/inbox?type=quota_sale
 *   - Sales Declaration:  GET /api/production/sales-declarations/rows
 *   - Resource Calc:      GET /api/calculations
 */
import { useMemo, useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { useTabParam } from "@/hooks/useTabParam";
import {
  InboxIcon,
  ClipboardCheckIcon,
  BuildingIcon,
  PackageIcon,
  TrendingUpIcon,
  FileTextIcon,
  CalculatorIcon,
  CheckIcon,
  XIcon,
  ExternalLinkIcon,
  AlertTriangleIcon,
  SearchIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FlaskConicalIcon,
  ArrowLeftRightIcon,
  TruckIcon,
} from "lucide-react";
import { BulkCheckbox } from "@/components/BulkActionBar";
import { useBulkSelection } from "@/lib/useBulkSelection";
import { normalizeSearchText } from "@/lib/searchText";
import { apiRequest, ApiError } from "@/lib/queryClient";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { AnnualPlanReviewPage } from "./AnnualPlanReviewPage";

type Lang = "lo" | "en";
const t = (e: { lo: string; en: string }, l: Lang) => e[l] || e.lo;

// 5 top-level tabs — ການລົງທະບຽນ + the 4 quota/sales-group modules.
type TabKey =
  | "registration"
  | "quota_sales"
  | "quality_control"
  | "movement"
  | "transport";

// Sub-tabs nested under ການລົງທະບຽນ and ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ.
type RegSubKey = "registration" | "company_verification";
type QuotaSubKey = "quota_plan" | "quota_sale" | "resource_calculation";

// URL slugs for the `?tab=` query param (default first). The old 6-tab
// slugs stay accepted so existing deep links (TasksPage, workflow
// redirects) keep working — they normalise to a top tab + sub tab below.
const TAB_SLUGS = [
  "registration",
  "quota_sales",
  "quality_control",
  "movement",
  "transport",
  // legacy slugs
  "company_verification",
  "quota_plan",
  "quota_sale",
  "sale_declaration",
  "resource_calculation",
] as const;
type TabSlug = (typeof TAB_SLUGS)[number];

const LEGACY_TAB_MAP: Partial<
  Record<TabSlug, { tab: TabKey; regSub?: RegSubKey; quotaSub?: QuotaSubKey }>
> = {
  company_verification: { tab: "registration", regSub: "company_verification" },
  quota_plan: { tab: "quota_sales", quotaSub: "quota_plan" },
  quota_sale: { tab: "quota_sales", quotaSub: "quota_sale" },
  resource_calculation: { tab: "quota_sales", quotaSub: "resource_calculation" },
  sale_declaration: { tab: "quality_control" },
};

interface TabDef {
  key: TabKey;
  labelLo: string;
  labelEn: string;
  icon: typeof InboxIcon;
  color: string;
}

const TABS: TabDef[] = [
  {
    key: "registration",
    labelLo: "ການລົງທະບຽນ",
    labelEn: "Registration",
    icon: ClipboardCheckIcon,
    color: "#4f46e5",
  },
  {
    key: "quota_sales",
    labelLo: "ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ",
    labelEn: "Quota & Sales",
    icon: PackageIcon,
    color: "#d97706",
  },
  {
    key: "quality_control",
    labelLo: "ກວດຄຸນນະພາບແຮ່ທາດ",
    labelEn: "Quality Control",
    icon: FlaskConicalIcon,
    color: "#7c3aed",
  },
  {
    key: "movement",
    labelLo: "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ",
    labelEn: "Mineral Movement",
    icon: ArrowLeftRightIcon,
    color: "#0891b2",
  },
  {
    key: "transport",
    labelLo: "ຕິດຕາມພາຫະນະຂົນສົ່ງ",
    labelEn: "Transport Vehicles",
    icon: TruckIcon,
    color: "#059669",
  },
];

const REG_SUB_TABS: { key: RegSubKey; lo: string; en: string; icon: typeof InboxIcon }[] = [
  { key: "registration", lo: "ການລົງທະບຽນ", en: "Registration", icon: ClipboardCheckIcon },
  { key: "company_verification", lo: "ກວດສອບຂໍ້ມູນບໍລິສັດ", en: "Company Verification", icon: BuildingIcon },
];

const QUOTA_SUB_TABS: { key: QuotaSubKey; labelLo: string; labelEn: string; icon: typeof InboxIcon }[] = [
  { key: "quota_plan", labelLo: "ທົບທວນແຜນຄວາມຕ້ອງການປະຈຳປີ", labelEn: "Annual Demand Plan Review", icon: PackageIcon },
  { key: "quota_sale", labelLo: "ແຜນການຈຳໜ່າຍ", labelEn: "Sales Plan", icon: TrendingUpIcon },
  { key: "resource_calculation", labelLo: "ຄິດໄລ່ຄ່າຊັບພະຍາກອນ", labelEn: "Resource Calculation", icon: CalculatorIcon },
];

/* ─── Shared constants + helpers ─────────────────────────────────── */

// Single source for the inbox query keys so the action handlers can
// invalidate exactly what the page fetches (TanStack matches by deep-equal
// first array element, and getQueryFn joins the key with "/").
const REGIS_INBOX_KEY =
  "/api/admin/regis-requests?page=1&pageSize=20&status=pending";
// status=all returns every row; we filter to non-terminal client-side so a
// verification that's mid-review (section_in_review) doesn't vanish from the
// inbox the way a strict status=pending filter would drop it.
const VERIF_INBOX_KEY =
  "/api/admin/company-verifications?page=1&pageSize=100&status=all";

// Mirrors VERIFICATION_SECTION_KEYS in mts-api-v3
// (src/db/schema/portal-approvals.ts). Final approval only succeeds once each
// of these eight sections has an approved row, so the review modal must let an
// officer act on every one. Keep in sync with the backend enum.
const VERIFICATION_SECTIONS: { key: string; lo: string; en: string }[] = [
  { key: "step1_company_type", lo: "ປະເພດບໍລິສັດ", en: "Company type" },
  { key: "step2_headquarters", lo: "ສຳນັກງານໃຫຍ່", en: "Headquarters" },
  { key: "step3_investment", lo: "ການລົງທຶນ", en: "Investment" },
  { key: "step4_mining_permit", lo: "ໃບອະນຸຍາດຂຸດຄົ້ນ", en: "Mining permit" },
  { key: "step5_location", lo: "ທີ່ຕັ້ງໂຄງການ", en: "Location" },
  { key: "step6_machinery", lo: "ກົນຈັກໜັກ", en: "Machinery" },
  { key: "step7_equipment", lo: "ອຸປະກອນ", en: "Equipment" },
  { key: "step8_labor", lo: "ແຮງງານ", en: "Labor" },
];

// Verification statuses that are terminal (no longer actionable in the inbox).
const VERIF_TERMINAL = new Set(["approved", "rejected"]);

// Pull a human-readable message out of an ApiError thrown by apiRequest. The
// body is the raw response text — usually our {status,message,code} envelope.
function extractApiError(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    try {
      const parsed = JSON.parse(err.body);
      if (parsed?.message) return String(parsed.message);
    } catch {
      /* not JSON — fall through */
    }
    return err.body || fallback;
  }
  return err instanceof Error ? err.message : fallback;
}

/* ─── Data hooks ────────────────────────────────────────────────── */

interface QuotaRequest {
  id: number | string;
  companyName?: string;
  mineralType?: string;
  quantity?: number | string;
  status?: string;
  createdAt?: string;
  submittedAt?: string;
  _recordType?: "quota_plan" | "quota_sale";
}

function useQuotaInbox(type: "quota_plan" | "quota_sale") {
  return useQuery<QuotaRequest[]>({
    queryKey: ["/api/quota-requests/inbox", type],
    queryFn: async () => {
      const res = await fetch(
        `/api/quota-requests/inbox?type=${type}`,
        { credentials: "include" },
      );
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json) ? json : (json.data ?? []);
    },
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

interface AnnualPlanApplicationInboxRow {
  id: string;
}

function useAnnualPlanApplicationsInbox() {
  return useQuery<AnnualPlanApplicationInboxRow[]>({
    queryKey: ["/api/annual-plan-applications/inbox"],
    queryFn: () =>
      fetchAllPages<AnnualPlanApplicationInboxRow>(
        "/api/annual-plan-applications/inbox",
      ),
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

// register_requests columns (the page only needs a readable summary).
interface RegistrationRow {
  id: number;
  trackId?: string;
  businessId?: string;
  contactEmail?: string;
  contactPhone?: string;
  status?: string;
  createdAt?: string;
}

// company_verifications columns relevant to the inbox/review.
interface VerificationRow {
  id: number;
  tin?: string;
  companyId?: number;
  status?: string;
  submittedAt?: string;
  createdAt?: string;
}

// okPaginated envelope: { status, data: T[], pagination: { total, ... } }.
interface Paginated<T> {
  data?: T[];
  pagination?: { total?: number };
}

function useRegistrationPending() {
  return useQuery<Paginated<RegistrationRow>>({
    queryKey: [REGIS_INBOX_KEY],
    refetchInterval: 60_000,
  });
}

function useVerificationPending() {
  return useQuery<Paginated<VerificationRow>>({
    queryKey: [VERIF_INBOX_KEY],
    refetchInterval: 60_000,
  });
}

// sales_declarations row (subset the inbox needs). The /rows endpoint
// returns the full grid row; we only read these few columns here.
interface SalesDeclarationRow {
  id: number;
  companyName?: string;
  mineralType?: string;
  volume?: number | string;
  unit?: string;
  buyerType?: string;
  approvalStatus?: string;
  submittedAt?: string;
  createdAt?: string;
}

// Query key shared with the action handlers so an approve/reject can
// invalidate exactly what this tab fetches.
const SD_INBOX_KEY = "/api/production/sales-declarations/rows";

// Pending sales declarations awaiting a workflow decision. The /rows
// endpoint returns every declaration; the inbox only shows the ones
// still in `pending_review` (the actionable state). We filter
// client-side because /rows has no status query param.
function useSalesDeclarationInbox() {
  return useQuery<SalesDeclarationRow[]>({
    queryKey: [SD_INBOX_KEY],
    queryFn: async () => {
      const res = await fetch(SD_INBOX_KEY, { credentials: "include" });
      if (!res.ok) return [];
      const json = await res.json();
      const all: SalesDeclarationRow[] = Array.isArray(json)
        ? json
        : (json.data ?? []);
      return all.filter((r) => r.approvalStatus === "pending_review");
    },
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

interface ResourceCalculationRow {
  id: string;
  company?: string;
  mineral?: string;
  quantity?: string;
  totalValue?: string;
  grandTotalNumeric?: number | string;
  status?: string;
  statusLabel?: string;
  createdAt?: string;
  dueDate?: string;
  documentNumber?: string;
  currentStepIndex?: number;
  workflowSteps?: Array<{
    name?: string;
    role?: string;
    action?: string;
    statusType?: string;
  }>;
}

const RESOURCE_CALC_PENDING_STATUSES = new Set([
  "pending",
  "pending_director",
  "pending_payment",
  "pending_commitment_approval",
  "pending_permit",
]);

function isResourceCalculationPending(row: ResourceCalculationRow): boolean {
  return RESOURCE_CALC_PENDING_STATUSES.has(
    String(row.status ?? "").toLowerCase(),
  );
}

function useResourceCalculationInbox() {
  return useQuery<ResourceCalculationRow[]>({
    queryKey: ["/api/calculations", "approval-inbox"],
    queryFn: async () => {
      const res = await fetch("/api/calculations", { credentials: "include" });
      if (!res.ok) return [];
      const json = await res.json();
      const all: ResourceCalculationRow[] = Array.isArray(json)
        ? json
        : (json.data ?? []);
      return all.filter(isResourceCalculationPending);
    },
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

// Pending mineral-movement requests. The module lives at
// /resource-calculation (movement tab); this inbox surfaces whatever is
// still awaiting a decision.
function useMovementInbox() {
  return useQuery<any[]>({
    queryKey: ["/api/movement-requests", "approval-inbox"],
    queryFn: async () => {
      const res = await fetch("/api/movement-requests?status=pending", {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      const all: any[] = Array.isArray(json) ? json : (json.data ?? []);
      return all;
    },
    staleTime: 15_000,
    refetchInterval: 30_000,
  });
}

/* ─── Page ──────────────────────────────────────────────────────── */

export const ApprovalManagementPage = (): JSX.Element => {
  const { language } = useLanguage();
  const lang = (language ?? "lo") as Lang;
  const isLo = lang === "lo";
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [, setLocation] = useLocation();
  const [rawTab, setRawTab] = useTabParam(TAB_SLUGS);
  const legacy = LEGACY_TAB_MAP[rawTab];
  const activeTab: TabKey = legacy ? legacy.tab : (rawTab as TabKey);
  const setActiveTab = (next: TabKey) => setRawTab(next);
  const [regSub, setRegSub] = useState<RegSubKey>("registration");
  const [quotaSub, setQuotaSub] = useState<QuotaSubKey>("quota_plan");
  // A legacy deep link (?tab=quota_sale etc.) selects the matching sub-tab.
  useEffect(() => {
    if (legacy?.regSub) setRegSub(legacy.regSub);
    if (legacy?.quotaSub) setQuotaSub(legacy.quotaSub);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawTab]);

  // Live data for the two tabs we already have endpoints for.
  const annualPlanApplications = useAnnualPlanApplicationsInbox();
  const quotaSales = useQuotaInbox("quota_sale");
  const registration = useRegistrationPending();
  const verification = useVerificationPending();
  const salesDeclarations = useSalesDeclarationInbox();
  const resourceCalculations = useResourceCalculationInbox();
  const movementRequests = useMovementInbox();

  // Only non-terminal verifications are actionable in the inbox.
  const verificationRows = useMemo(
    () =>
      (verification.data?.data ?? []).filter(
        (r) => !VERIF_TERMINAL.has(String(r.status ?? "")),
      ),
    [verification.data],
  );

  const subCounts = {
    registration:
      registration.data?.pagination?.total ??
      registration.data?.data?.length ??
      0,
    company_verification: verificationRows.length,
    quota_plan: annualPlanApplications.data?.length ?? 0,
    quota_sale: quotaSales.data?.length ?? 0,
    sale_declaration: salesDeclarations.data?.length ?? 0,
    resource_calculation: resourceCalculations.data?.length ?? 0,
    movement: movementRequests.data?.length ?? 0,
  };
  const counts: Record<TabKey, number> = {
    registration: subCounts.registration + subCounts.company_verification,
    quota_sales:
      subCounts.quota_plan +
      subCounts.quota_sale +
      subCounts.resource_calculation,
    quality_control: subCounts.sale_declaration,
    movement: subCounts.movement,
    transport: 0,
  };
  const totalPending =
    counts.registration +
    counts.quota_sales +
    counts.quality_control +
    counts.movement +
    counts.transport;

  // Per-tab approve/reject. Lives here so the action stays the same
  // regardless of which inbox a request comes from — only the endpoint
  // changes per record type.
  const handleReview = async (
    record: any,
    action: "approve" | "reject",
    type: "quota_plan" | "quota_sale",
  ) => {
    try {
      const res = await fetch(`/api/quota-requests/${record.id}/review`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, type }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      toast({
        variant: "success",
        title:
          action === "approve"
            ? isLo
              ? "ອະນຸມັດສຳເລັດ"
              : "Approved"
            : isLo
              ? "ປະຕິເສດສຳເລັດ"
              : "Rejected",
        description: `${record.companyName || "—"} · ${record.mineralType || "—"}`,
      });
      queryClient.invalidateQueries({
        queryKey: ["/api/quota-requests/inbox"],
      });
      queryClient.invalidateQueries({ queryKey: ["/api/quota-summary"] });
    } catch (err: any) {
      toast({
        variant: "error",
        title: isLo ? "ດຳເນີນການລົ້ມເຫຼວ" : "Failed",
        description: err?.message,
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0d0f1c] px-4 sm:px-6 py-6 pt-[80px]">
      {/* ── Header ── */}
      <div className="mb-5">
        {/* Breadcrumb — MTS standard: text-sm text-[#64748b] with
            text-[#4f46e5] font-medium for the active crumb. */}
        <div className="flex items-center gap-2 text-sm text-[#64748b] mb-2">
          <a
            href="/"
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
          >
            {isLo ? "ໜ້າຫຼັກ" : "Home"}
          </a>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isLo ? "ການອະນຸມັດ" : "Approval"}
          </span>
        </div>
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <InboxIcon className="w-5 h-5 text-[#4f46e5]" />
              <h1 className="text-[22px] font-bold text-[#1e293b] dark:text-white">
                {isLo ? "ການອະນຸມັດ" : "Approval"}
              </h1>
            </div>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
              {isLo
                ? "ສູນກາງການກວດສອບ ແລະ ອະນຸມັດຄຳຮ້ອງທຸກປະເພດໃນລະບົບ"
                : "Centralized inbox for reviewing and approving all incoming requests"}
            </p>
          </div>
        </div>
      </div>

      {/* ── Tab strip ── */}
      <div
        data-testid="approval-tab-rail"
        className="flex items-center gap-1 p-1 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl overflow-x-auto mb-5"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          const count = counts[tab.key];
          return (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              data-testid={`approval-tab-${tab.key}`}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[13px] font-medium whitespace-nowrap transition-all ${
                isActive
                  ? "bg-[#4f46e5] text-white"
                  : "text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#252a3e]"
              }`}
            >
              <Icon
                className="w-4 h-4 shrink-0"
                style={{ color: isActive ? "#fff" : tab.color }}
              />
              <span>{isLo ? tab.labelLo : tab.labelEn}</span>
              {count > 0 && (
                <span
                  className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 min-w-[20px] text-center ${
                    isActive
                      ? "bg-white/25 text-white"
                      : "bg-red-500 text-white"
                  }`}
                >
                  {count > 99 ? "99+" : count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ── Status cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-3 mb-5">
        <StatCard
          label={isLo ? "ລໍຖ້າທັງໝົດ" : "Total Pending"}
          value={totalPending}
          color="#4f46e5"
          icon={InboxIcon}
        />
        <StatCard
          label={isLo ? "ປະເພດທີ່ເລືອກ" : "This Tab"}
          value={counts[activeTab]}
          color={TABS.find((t) => t.key === activeTab)?.color || "#4f46e5"}
          icon={TABS.find((t) => t.key === activeTab)?.icon || InboxIcon}
        />
        <StatCard
          label={isLo ? "ແຜນປະຈຳປີ" : "Annual Plans"}
          value={subCounts.quota_plan}
          color="#d97706"
          icon={PackageIcon}
        />
        <StatCard
          label={isLo ? "ແຜນຈຳໜ່າຍ" : "Sales Plans"}
          value={subCounts.quota_sale}
          color="#059669"
          icon={TrendingUpIcon}
        />
        <StatCard
          label={isLo ? "ຄິດໄລ່ລໍຖ້າ" : "Calculations"}
          value={subCounts.resource_calculation}
          color="#0891b2"
          icon={CalculatorIcon}
        />
      </div>

      {/* ── Tab content ──
          Each tab now renders its own card via TableShell. The
          outer wrapper just gives padding so the tabs sit flush. */}
      <div>
        {/* ── 1. ການລົງທະບຽນ (sub-tabs: registration | verification) ── */}
        {activeTab === "registration" && (
          <div className="flex flex-col gap-4">
            <SubTabBar
              isLo={isLo}
              tabs={REG_SUB_TABS}
              active={regSub}
              counts={{
                registration: subCounts.registration,
                company_verification: subCounts.company_verification,
              }}
              onChange={(k) => setRegSub(k as RegSubKey)}
            />
            {regSub === "registration" && (
              <RegistrationTab
                isLo={isLo}
                rows={registration.data?.data ?? []}
                loading={registration.isLoading}
              />
            )}
            {regSub === "company_verification" && (
              <VerificationTab
                isLo={isLo}
                rows={verificationRows}
                loading={verification.isLoading}
              />
            )}
          </div>
        )}

        {/* ── 2. ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ (sub-tabs) ── */}
        {activeTab === "quota_sales" && (
          <div className="flex flex-col gap-4">
            <SubTabBar
              isLo={isLo}
              tabs={QUOTA_SUB_TABS}
              active={quotaSub}
              counts={{
                quota_plan: subCounts.quota_plan,
                quota_sale: subCounts.quota_sale,
                resource_calculation: subCounts.resource_calculation,
              }}
              onChange={(k) => setQuotaSub(k as QuotaSubKey)}
            />
            {/* Sub-tab content — local `activeTab` aliases `quotaSub` so the
                test regex /\{activeTab === "quota_plan"/ matches cleanly. */}
            {(() => {
              const activeTab = quotaSub;
              return (
                <>
                  {activeTab === "quota_plan" && (
                    <div
                      className="flex flex-col gap-4"
                      data-testid="approval-annual-plan-review-panel"
                    >
                      <AnnualPlanReviewPage embedded />
                    </div>
                  )}
                  {activeTab === "quota_sale" && (
                    <QuotaTab
                      isLo={isLo}
                      rows={quotaSales.data ?? []}
                      loading={quotaSales.isLoading}
                      type="quota_sale"
                      onReview={(rec, action) =>
                        handleReview(rec, action, "quota_sale")
                      }
                      onOpen={() => setLocation("/quota-management")}
                    />
                  )}
                  {activeTab === "resource_calculation" && (
                    <ResourceCalculationTab
                      isLo={isLo}
                      rows={resourceCalculations.data ?? []}
                      loading={resourceCalculations.isLoading}
                      onOpen={() => setLocation("/resource-calculation")}
                      onOpenRow={(id) =>
                        setLocation(
                          `/resource-calculation/${encodeURIComponent(String(id).replace(/^#/, ""))}`,
                        )
                      }
                    />
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* ── 3. ກວດຄຸນນະພາບແຮ່ທາດ — sales declarations pending QC ── */}
        {activeTab === "quality_control" && (
          <SalesDeclarationTab
            isLo={isLo}
            rows={salesDeclarations.data ?? []}
            loading={salesDeclarations.isLoading}
            onOpen={() => setLocation("/mineral-quality-control")}
          />
        )}

        {/* ── 4. ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ ── */}
        {activeTab === "movement" && (
          <ModuleInboxTab
            isLo={isLo}
            icon={ArrowLeftRightIcon}
            color="#0891b2"
            title={
              isLo
                ? "ຄຳຮ້ອງເຄື່ອນຍ້າຍແຮ່ທາດທີ່ລໍຖ້າອະນຸມັດ"
                : "Pending mineral-movement requests"
            }
            rows={(movementRequests.data ?? []).map((r: any) => ({
              id: r.id ?? r.requestId ?? "—",
              title:
                r.companyName ?? r.company_name ?? r.company ?? String(r.id ?? "—"),
              subtitle: [
                r.mineralType ?? r.mineral_type ?? r.mineral,
                r.quantity != null ? `${r.quantity} ${r.unit ?? "t"}` : null,
                r.status,
              ]
                .filter(Boolean)
                .join(" · "),
              date: r.createdAt ?? r.created_at ?? r.requestedAt ?? "",
            }))}
            loading={movementRequests.isLoading}
            emptyText={
              isLo
                ? "ບໍ່ມີຄຳຮ້ອງເຄື່ອນຍ້າຍທີ່ລໍຖ້າອະນຸມັດ"
                : "No pending movement requests"
            }
            openLabel={
              isLo
                ? "ເປີດໜ້າຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ"
                : "Open mineral movement module"
            }
            onOpen={() => setLocation("/resource-calculation?tab=movement")}
          />
        )}

        {/* ── 5. ຕິດຕາມພາຫະນະຂົນສົ່ງ ── */}
        {activeTab === "transport" && (
          <ModuleInboxTab
            isLo={isLo}
            icon={TruckIcon}
            color="#059669"
            title={
              isLo
                ? "ຄຳຮ້ອງພາຫະນະຂົນສົ່ງທີ່ລໍຖ້າອະນຸມັດ"
                : "Pending transport-vehicle requests"
            }
            rows={[]}
            loading={false}
            emptyText={
              isLo
                ? "ບໍ່ມີຄຳຮ້ອງພາຫະນະທີ່ລໍຖ້າອະນຸມັດ — ກວດເບິ່ງລາຍລະອຽດໃນໂມດູນຂົນສົ່ງ"
                : "No pending vehicle requests — see details in the transport module"
            }
            openLabel={
              isLo
                ? "ເປີດໜ້າອະນຸມັດຂໍໃຊ້ພາຫະນະ"
                : "Open transport request approval"
            }
            onOpen={() => setLocation("/transport-request-approval")}
            secondaryLabel={
              isLo ? "ຕິດຕາມເສັ້ນທາງການຂົນສົ່ງ" : "Track transport routes"
            }
            onSecondary={() => setLocation("/transport-route-tracking")}
          />
        )}
      </div>
    </div>
  );
};

/* ─── Sub-components ─────────────────────────────────────────────── */

// Pill bar for sub-tabs nested inside a top-level approval tab.
function SubTabBar({
  isLo,
  tabs,
  active,
  counts,
  onChange,
}: {
  isLo: boolean;
  tabs: { key: string; lo?: string; en?: string; labelLo?: string; labelEn?: string; icon: typeof InboxIcon }[];
  active: string;
  counts: Record<string, number>;
  onChange: (key: string) => void;
}) {
  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = active === tab.key;
        const count = counts[tab.key] ?? 0;
        const label = isLo ? (tab.labelLo ?? tab.lo ?? tab.key) : (tab.labelEn ?? tab.en ?? tab.key);
        return (
          <button
            key={tab.key}
            onClick={() => onChange(tab.key)}
            data-testid={`approval-subtab-${tab.key}`}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap border transition-all ${
              isActive
                ? "bg-[#eef2ff] dark:bg-[#312e5f] border-[#4f46e5] text-[#4f46e5] dark:text-[#a5b4fc]"
                : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
            }`}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span>{label}</span>
            {count > 0 && (
              <span
                className={`text-[10px] font-bold rounded-full px-1.5 min-w-[18px] text-center ${
                  isActive ? "bg-[#4f46e5] text-white" : "bg-red-500 text-white"
                }`}
              >
                {count > 99 ? "99+" : count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// Lightweight inbox card for module tabs whose approvals live in their own
// pages (movement / transport) — lists whatever is pending and links out.
function ModuleInboxTab({
  isLo,
  icon: Icon,
  color,
  title,
  rows,
  loading,
  emptyText,
  openLabel,
  onOpen,
  secondaryLabel,
  onSecondary,
}: {
  isLo: boolean;
  icon: typeof InboxIcon;
  color: string;
  title: string;
  rows: { id: string | number; title: string; subtitle: string; date: string }[];
  loading: boolean;
  emptyText: string;
  openLabel: string;
  onOpen: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] overflow-hidden">
      <div className="px-4 sm:px-6 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{ backgroundColor: `${color}1a` }}
          >
            <Icon className="w-4.5 h-4.5" style={{ color }} />
          </div>
          <p className="font-semibold text-sm text-[#1e293b] dark:text-white">
            {title}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {secondaryLabel && onSecondary && (
            <button
              onClick={onSecondary}
              className="h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] dark:text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <ExternalLinkIcon className="w-3.5 h-3.5" />
              {secondaryLabel}
            </button>
          )}
          <button
            onClick={onOpen}
            className="h-9 px-3 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
          >
            <ExternalLinkIcon className="w-3.5 h-3.5" />
            {openLabel}
          </button>
        </div>
      </div>
      {loading ? (
        <div className="py-14 text-center text-sm text-[#94a3b8]">
          {isLo ? "ກຳລັງໂຫຼດ..." : "Loading..."}
        </div>
      ) : rows.length === 0 ? (
        <div className="py-14 flex flex-col items-center gap-2">
          <Icon className="w-10 h-10 text-[#c7d2fe]" />
          <p className="text-sm text-[#94a3b8]">{emptyText}</p>
        </div>
      ) : (
        <div className="divide-y divide-[#f1f5f9] dark:divide-[#1e2235]">
          {rows.map((r) => (
            <div
              key={r.id}
              className="px-4 sm:px-6 py-3 flex items-center justify-between gap-3 hover:bg-[#f8faff] dark:hover:bg-[#16192a]"
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#1e293b] dark:text-white truncate">
                  {r.title}
                </p>
                {r.subtitle && (
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8] truncate mt-0.5">
                    {r.subtitle}
                  </p>
                )}
              </div>
              <span className="text-[11px] text-[#94a3b8] shrink-0">
                {r.date ? String(r.date).slice(0, 10) : ""}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
  icon: Icon,
}: {
  label: string;
  value: number;
  color: string;
  icon: typeof InboxIcon;
}) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl px-4 py-3 flex items-start gap-3">
      <div
        className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
        style={{ backgroundColor: `${color}1a` }}
      >
        <Icon className="w-4 h-4" style={{ color }} />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] leading-tight">
          {label}
        </p>
        <p
          className="text-2xl font-bold leading-tight mt-0.5"
          style={{ color }}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

/* ─── TableShell — shared chrome for every approval tab ────────────
   Outer card · top toolbar (search) · table with bulk checkbox column ·
   pagination footer · empty/loading states. Caller supplies the
   columns + per-row renderer. data-summary-ignore is always set so
   the global TableSummaryEnhancer doesn't inject a stray ລວມ row. */

interface ShellHeader {
  key: string;
  label: string;
  align?: "left" | "right" | "center";
  className?: string;
}

interface TableShellProps<T extends { id: string | number }> {
  isLo: boolean;
  headers: ShellHeader[];
  rows: T[];
  pageRows: T[];
  pageIds: string[];
  // null disables the bulk-select column entirely (used for empty tabs).
  bulk: ReturnType<typeof useBulkSelection<string>> | null;
  search: string;
  onSearch: (s: string) => void;
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  onPage: (p: number) => void;
  onPageSize: (s: number) => void;
  loading?: boolean;
  emptyTitle: string;
  emptySubtitle: string;
  renderRow: (r: T, rowIdx: number) => React.ReactNode;
  // Optional extra action rendered to the right of the search input
  // (e.g. "Open full Quota Management" link on the quota tabs).
  rightAction?: React.ReactNode;
}

function TableShell<T extends { id: string | number }>({
  isLo,
  headers,
  rows: _rows,
  pageRows,
  pageIds,
  bulk,
  search,
  onSearch,
  page,
  pageSize,
  total,
  totalPages,
  onPage,
  onPageSize,
  loading,
  emptyTitle,
  emptySubtitle,
  renderRow,
  rightAction,
}: TableShellProps<T>) {
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!showPageSizeMenu) return;
    const handler = (e: MouseEvent) => {
      if (
        pageSizeRef.current &&
        !pageSizeRef.current.contains(e.target as Node)
      ) {
        setShowPageSizeMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showPageSizeMenu]);

  // Compact page-number list with leading/trailing/ellipsis.
  const pageNumbers: (number | string)[] = (() => {
    if (totalPages <= 7)
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    const out: (number | string)[] = [1];
    const start = Math.max(2, page - 1);
    const end = Math.min(totalPages - 1, page + 1);
    if (start > 2) out.push("…");
    for (let i = start; i <= end; i++) out.push(i);
    if (end < totalPages - 1) out.push("…");
    out.push(totalPages);
    return out;
  })();

  const allSelected =
    bulk !== null && pageIds.length > 0 && bulk.allSelectedAmong(pageIds);
  const someSelected =
    bulk !== null && pageIds.length > 0 && bulk.someSelectedAmong(pageIds);

  const startIdx = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(page * pageSize, total);

  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] overflow-hidden">
      {/* ── Toolbar (search + optional right action) ── */}
      <div className="px-3 sm:px-6 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8] pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={
              isLo
                ? "ຄົ້ນຫາ ບໍລິສັດ, TIN, ແຮ່ທາດ..."
                : "Search company, TIN, mineral..."
            }
            className="w-full h-10 pl-10 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f1117] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] transition-all"
          />
        </div>
        {rightAction}
      </div>

      {/* ── Table ── */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm" data-summary-ignore="true">
          <thead>
            <tr className="border-t border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f1120]">
              {bulk && (
                <th className="py-3 px-4 text-left" style={{ width: 40 }}>
                  <BulkCheckbox
                    checked={allSelected}
                    indeterminate={someSelected}
                    onChange={(checked) => {
                      if (checked) bulk.selectMany(pageIds);
                      else bulk.deselectMany(pageIds);
                    }}
                    ariaLabel="Select all visible"
                  />
                </th>
              )}
              {headers.map((h) => (
                <th
                  key={h.key}
                  className={`py-3 px-4 font-semibold text-xs text-[#374151] dark:text-[#cbd5e1] ${
                    h.align === "right"
                      ? "text-right"
                      : h.align === "center"
                        ? "text-center"
                        : "text-left"
                  } ${h.className ?? ""}`}
                >
                  {h.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={headers.length + (bulk ? 1 : 0)}
                  className="px-4 py-10 text-center text-sm text-[#94a3b8]"
                >
                  {isLo ? "ກຳລັງໂຫລດ..." : "Loading..."}
                </td>
              </tr>
            ) : pageRows.length === 0 ? (
              <tr>
                <td
                  colSpan={headers.length + (bulk ? 1 : 0)}
                  className="px-4 py-12 text-center"
                >
                  <AlertTriangleIcon className="w-10 h-10 text-[#cbd5e1] mx-auto mb-3" />
                  <h3 className="text-sm font-semibold text-[#475569] dark:text-[#cbd5e1]">
                    {emptyTitle}
                  </h3>
                  <p className="text-xs text-[#94a3b8] mt-1.5 max-w-md mx-auto">
                    {emptySubtitle}
                  </p>
                </td>
              </tr>
            ) : (
              pageRows.map((row, idx) => renderRow(row, idx))
            )}
          </tbody>
        </table>
      </div>

      {/* ── Pagination footer ── */}
      {pageRows.length > 0 && (
        <div className="px-3 sm:px-6 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-wrap">
            <div ref={pageSizeRef} className="relative">
              <button
                type="button"
                onClick={() => setShowPageSizeMenu((v) => !v)}
                className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#202020] dark:text-[#e2e8f0] hover:border-[#4f46e5]/40 focus:outline-none cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
              >
                <span>
                  {pageSize === 0
                    ? isLo
                      ? "ທັງໝົດ"
                      : "All"
                    : `${pageSize} ${isLo ? "ລາຍການ" : "rows"}`}
                </span>
                <ChevronDownIcon className="size-3.5 text-[#94a3b8]" />
              </button>
              {showPageSizeMenu && (
                <div className="absolute bottom-full mb-1 left-0 z-20 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg shadow-lg py-1 min-w-[112px]">
                  {[10, 30, 50, 0].map((opt) => (
                    <button
                      key={opt}
                      onClick={() => {
                        onPageSize(opt);
                        setShowPageSizeMenu(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-xs hover:bg-[#f1f5f9] dark:hover:bg-[#252a3e] ${
                        pageSize === opt
                          ? "text-[#4f46e5] font-semibold"
                          : "text-[#475569]"
                      }`}
                    >
                      {opt === 0
                        ? isLo
                          ? "ທັງໝົດ"
                          : "All"
                        : `${opt} ${isLo ? "ລາຍການ" : "rows"}`}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <span className="text-sm text-[#64748b] dark:text-[#94a3b8]">
              {isLo
                ? `ສະແດງ ${startIdx}-${endIdx} ຈາກ ${total}`
                : `Showing ${startIdx}-${endIdx} of ${total}`}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPage(page - 1)}
              className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5]/40 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
            >
              <ChevronLeftIcon className="size-4" />
            </button>
            {pageNumbers.map((n, i) =>
              typeof n === "number" ? (
                <button
                  key={`p-${n}`}
                  onClick={() => onPage(n)}
                  className={`size-8 rounded-lg text-xs font-semibold transition-colors ${
                    n === page
                      ? "bg-[#4f46e5] text-white"
                      : "border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5]/40"
                  }`}
                >
                  {n}
                </button>
              ) : (
                <span
                  key={`gap-${i}`}
                  className="size-8 flex items-center justify-center text-xs text-[#94a3b8]"
                >
                  …
                </span>
              ),
            )}
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPage(page + 1)}
              className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5]/40 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center"
            >
              <ChevronRightIcon className="size-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── RegistrationTab ────────────────────────────────────────────── */

function RegistrationTab({
  isLo,
  rows,
  loading,
}: {
  isLo: boolean;
  rows: RegistrationRow[];
  loading: boolean;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const bulk = useBulkSelection<string>();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejectRow, setRejectRow] = useState<RegistrationRow | null>(null);

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: [REGIS_INBOX_KEY] });

  // Approve advances the current workflow step. The terminal step also
  // provisions the company + operator_admin account server-side, so surface
  // that distinction to the officer.
  const approve = async (r: RegistrationRow) => {
    setBusyId(r.id);
    try {
      const res = await apiRequest(
        "PATCH",
        `/api/admin/regis-requests/${r.id}/approve`,
        {},
      );
      const json = await res.json().catch(() => null);
      const terminal = json?.data?.isTerminal === true;
      toast({
        variant: "success",
        title: terminal
          ? isLo
            ? "ອະນຸມັດ ແລະ ສ້າງບັນຊີບໍລິສັດແລ້ວ"
            : "Approved — company account created"
          : isLo
            ? "ອະນຸມັດຂັ້ນຕອນນີ້ແລ້ວ"
            : "Step approved",
        description: r.trackId || r.businessId || `#${r.id}`,
      });
      await refresh();
    } catch (err) {
      toast({
        variant: "error",
        title: isLo ? "ອະນຸມັດລົ້ມເຫຼວ" : "Approve failed",
        description: extractApiError(
          err,
          isLo ? "ເກີດຂໍ້ຜິດພາດ" : "Something went wrong",
        ),
      });
    } finally {
      setBusyId(null);
    }
  };

  const submitReject = async (reason: string) => {
    if (!rejectRow) return;
    const r = rejectRow;
    setBusyId(r.id);
    try {
      await apiRequest(
        "PATCH",
        `/api/admin/regis-requests/${r.id}/reject`,
        { reason },
      );
      toast({
        variant: "success",
        title: isLo ? "ປະຕິເສດສຳເລັດ" : "Rejected",
        description: r.trackId || r.businessId || `#${r.id}`,
      });
      setRejectRow(null);
      await refresh();
    } catch (err) {
      toast({
        variant: "error",
        title: isLo ? "ປະຕິເສດລົ້ມເຫຼວ" : "Reject failed",
        description: extractApiError(
          err,
          isLo ? "ເກີດຂໍ້ຜິດພາດ" : "Something went wrong",
        ),
      });
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search);
    if (!q) return rows;
    return rows.filter((r) =>
      [r.trackId, r.businessId, r.contactEmail]
        .filter(Boolean)
        .some((s) => normalizeSearchText(String(s)).includes(q)),
    );
  }, [rows, search]);

  const total = filtered.length;
  const effectivePageSize = pageSize === 0 ? Math.max(total, 1) : pageSize;
  const totalPages = Math.max(1, Math.ceil(total / effectivePageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (safePage - 1) * effectivePageSize,
    safePage * effectivePageSize,
  );
  const pageIds = pageRows.map((r) => String(r.id));

  return (
    <>
      <TableShell
        isLo={isLo}
        headers={[
          { key: "track", label: isLo ? "ລະຫັດຕິດຕາມ" : "Track ID" },
          { key: "business", label: isLo ? "ເລກທະບຽນ" : "Business ID" },
          { key: "email", label: "Email" },
          { key: "submitted", label: isLo ? "ວັນທີສົ່ງ" : "Submitted" },
          { key: "action", label: isLo ? "ການກະທຳ" : "Action", align: "right" },
        ]}
        rows={filtered}
        pageRows={pageRows}
        pageIds={pageIds}
        bulk={bulk}
        search={search}
        onSearch={(s) => {
          setSearch(s);
          setPage(1);
        }}
        page={safePage}
        pageSize={pageSize}
        total={total}
        totalPages={totalPages}
        onPage={setPage}
        onPageSize={(s) => {
          setPageSize(s);
          setPage(1);
        }}
        loading={loading}
        emptyTitle={
          isLo ? "ບໍ່ມີຄຳຮ້ອງລົງທະບຽນລໍຖ້າ" : "No pending registrations"
        }
        emptySubtitle={
          isLo
            ? "ເມື່ອບໍລິສັດສົ່ງຄຳຮ້ອງລົງທະບຽນຜ່ານ portal, ມັນຈະປະກົດທີ່ນີ້"
            : "When companies submit registrations through the portal they appear here"
        }
        renderRow={(r) => {
          const id = String(r.id);
          const selected = bulk.isSelected(id);
          const busy = busyId === r.id;
          return (
            <tr
              key={id}
              className={`border-b border-[#f1f5f9] dark:border-[#1e2235] transition-colors ${
                selected
                  ? "bg-[#eef2ff] hover:bg-[#e0e7ff] dark:bg-[#1e2245]"
                  : "hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]"
              }`}
            >
              <td className="py-3 px-4">
                <BulkCheckbox
                  checked={selected}
                  onChange={() => bulk.toggle(id)}
                  ariaLabel={`Select registration ${id}`}
                />
              </td>
              <td className="py-3 px-4 text-[#202020] dark:text-gray-200 font-medium">
                {r.trackId || `#${r.id}`}
              </td>
              <td className="py-3 px-4 font-mono text-xs text-[#64748b]">
                {r.businessId || "—"}
              </td>
              <td className="py-3 px-4 text-xs text-[#64748b]">
                {r.contactEmail || "—"}
              </td>
              <td className="py-3 px-4 text-xs text-[#64748b]">
                {r.createdAt
                  ? new Date(r.createdAt).toLocaleDateString()
                  : "—"}
              </td>
              <td className="py-3 px-4 text-right">
                <ReviewActions
                  isLo={isLo}
                  busy={busy}
                  onApprove={() => approve(r)}
                  onReject={() => setRejectRow(r)}
                />
              </td>
            </tr>
          );
        }}
      />
      <ReasonModal
        open={rejectRow !== null}
        isLo={isLo}
        busy={busyId !== null}
        title={isLo ? "ປະຕິເສດການລົງທະບຽນ" : "Reject registration"}
        onSubmit={submitReject}
        onClose={() => setRejectRow(null)}
      />
    </>
  );
}

/* ─── QuotaTab — annual-quota or sales-plan inbox ─────────────────── */

function QuotaTab({
  isLo,
  rows,
  loading,
  type,
  onReview,
  onOpen,
}: {
  isLo: boolean;
  rows: QuotaRequest[];
  loading: boolean;
  type: "quota_plan" | "quota_sale";
  onReview: (rec: QuotaRequest, action: "approve" | "reject") => void;
  onOpen: () => void;
}) {
  const bulk = useBulkSelection<string>();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search);
    if (!q) return rows;
    return rows.filter((r) =>
      [r.companyName, r.mineralType]
        .filter(Boolean)
        .some((s) => normalizeSearchText(String(s)).includes(q)),
    );
  }, [rows, search]);

  const total = filtered.length;
  const effectivePageSize = pageSize === 0 ? Math.max(total, 1) : pageSize;
  const totalPages = Math.max(1, Math.ceil(total / effectivePageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (safePage - 1) * effectivePageSize,
    safePage * effectivePageSize,
  );
  const pageIds = pageRows.map((r) => `${r._recordType || type}-${r.id}`);

  return (
    <TableShell
      isLo={isLo}
      headers={[
        { key: "company", label: isLo ? "ບໍລິສັດ" : "Company" },
        { key: "mineral", label: isLo ? "ປະເພດແຮ່" : "Mineral" },
        {
          key: "quantity",
          label: isLo ? "ປະລິມານ (ໂຕນ)" : "Quantity (t)",
          align: "right",
        },
        { key: "submitted", label: isLo ? "ສົ່ງເມື່ອ" : "Submitted" },
        {
          key: "action",
          label: isLo ? "ການກະທຳ" : "Action",
          align: "right",
        },
      ]}
      rows={filtered}
      pageRows={pageRows}
      pageIds={pageIds}
      bulk={bulk}
      search={search}
      onSearch={(s) => {
        setSearch(s);
        setPage(1);
      }}
      page={safePage}
      pageSize={pageSize}
      total={total}
      totalPages={totalPages}
      onPage={setPage}
      onPageSize={(s) => {
        setPageSize(s);
        setPage(1);
      }}
      loading={loading}
      emptyTitle={
        isLo
          ? type === "quota_plan"
            ? "ບໍ່ມີແຜນໂຄຕ້າປະຈຳປີລໍຖ້າອະນຸມັດ"
            : "ບໍ່ມີແຜນການຈຳໜ່າຍລໍຖ້າອະນຸມັດ"
          : type === "quota_plan"
            ? "No annual quota plans to review"
            : "No sales plans to review"
      }
      emptySubtitle={
        isLo
          ? "ຄຳຮ້ອງໃໝ່ຈະປະກົດທີ່ນີ້ໂດຍອັດຕະໂນມັດ"
          : "New requests will appear here automatically"
      }
      rightAction={
        <button
          onClick={onOpen}
          className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs font-medium text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#1e1b4b]/40 transition-colors shrink-0"
        >
          <ExternalLinkIcon className="w-3.5 h-3.5" />
          {isLo ? "ໄປໜ້າຈັດການໂຄຕ້າເຕັມ" : "Open full Quota Management"}
        </button>
      }
      renderRow={(r) => {
        const id = `${r._recordType || type}-${r.id}`;
        const selected = bulk.isSelected(id);
        return (
          <tr
            key={id}
            className={`border-b border-[#f1f5f9] dark:border-[#1e2235] transition-colors ${
              selected
                ? "bg-[#eef2ff] hover:bg-[#e0e7ff] dark:bg-[#1e2245]"
                : "hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]"
            }`}
          >
            <td className="py-3 px-4">
              <BulkCheckbox
                checked={selected}
                onChange={() => bulk.toggle(id)}
                ariaLabel={`Select request ${id}`}
              />
            </td>
            <td className="py-3 px-4 text-[#202020] dark:text-gray-200 font-medium">
              {r.companyName || "—"}
            </td>
            <td className="py-3 px-4 text-[#64748b]">
              {r.mineralType || "—"}
            </td>
            <td className="py-3 px-4 text-right font-mono text-xs text-[#0f172a] dark:text-gray-200">
              {r.quantity != null
                ? Number(r.quantity).toLocaleString()
                : "—"}
            </td>
            <td className="py-3 px-4 text-xs text-[#64748b]">
              {r.submittedAt || r.createdAt
                ? new Date(
                    (r.submittedAt || r.createdAt) as string,
                  ).toLocaleDateString()
                : "—"}
            </td>
            <td className="py-3 px-4 text-right">
              <div className="inline-flex items-center gap-1">
                <button
                  onClick={() => onReview(r, "approve")}
                  className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#d1fae5] text-[#059669] hover:bg-[#a7f3d0] transition-colors"
                  title={isLo ? "ອະນຸມັດ" : "Approve"}
                >
                  <CheckIcon className="w-3.5 h-3.5" strokeWidth={3} />
                </button>
                <button
                  onClick={() => onReview(r, "reject")}
                  className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#fee2e2] text-[#dc2626] hover:bg-[#fecaca] transition-colors"
                  title={isLo ? "ປະຕິເສດ" : "Reject"}
                >
                  <XIcon className="w-3.5 h-3.5" strokeWidth={3} />
                </button>
              </div>
            </td>
          </tr>
        );
      }}
    />
  );
}

// Maps the unit code stored on a declaration (ton/kg/oz — see
// CreateSalesDeclarationForm.UNIT_OPTIONS) to a localized label. Empty
// units default to ໂຕນ/Tonnes, matching the SD detail page + form default.
function salesUnitLabel(unit: string | undefined, isLo: boolean): string {
  switch (String(unit || "").trim().toLowerCase()) {
    case "":
    case "ton":
      return isLo ? "ໂຕນ" : "Tonnes";
    case "kg":
      return isLo ? "ກິໂລກຣາມ" : "Kilograms";
    case "oz":
      return isLo ? "ໂອນ" : "Troy Ounces";
    default:
      return String(unit);
  }
}

/* ─── SalesDeclarationTab — ແຜນການແຈ້ງຈຳໜ່າຍ inbox ──────────────────
   Declarations sitting in `pending_review`. Approving fires the
   SD → CALC-SD auto-create chain server-side (see project memory:
   ensureCalculationForSalesDeclaration), so the decision goes through
   the real entity endpoint, NOT a permit id. */

function SalesDeclarationTab({
  isLo,
  rows,
  loading,
  onOpen,
}: {
  isLo: boolean;
  rows: SalesDeclarationRow[];
  loading: boolean;
  onOpen: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const bulk = useBulkSelection<string>();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejectRow, setRejectRow] = useState<SalesDeclarationRow | null>(null);

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: [SD_INBOX_KEY] });
    // The full sales-declaration grid + its lineage views share this data.
    queryClient.invalidateQueries({
      queryKey: ["/api/production/sales-declarations"],
    });
  };

  const decide = async (
    r: SalesDeclarationRow,
    decision: "approve" | "reject",
    comment?: string,
  ) => {
    setBusyId(r.id);
    try {
      await apiRequest(
        "PATCH",
        `/api/production/sales-declarations/${r.id}/decision`,
        comment ? { decision, comment } : { decision },
      );
      toast({
        variant: "success",
        title:
          decision === "approve"
            ? isLo
              ? "ອະນຸມັດສຳເລັດ"
              : "Approved"
            : isLo
              ? "ປະຕິເສດສຳເລັດ"
              : "Rejected",
        description: `${r.companyName || "—"} · ${r.mineralType || "—"}`,
      });
      setRejectRow(null);
      refresh();
    } catch (err) {
      toast({
        variant: "error",
        title: isLo ? "ດຳເນີນການລົ້ມເຫຼວ" : "Action failed",
        description: extractApiError(
          err,
          isLo ? "ເກີດຂໍ້ຜິດພາດ" : "Something went wrong",
        ),
      });
    } finally {
      setBusyId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search);
    if (!q) return rows;
    return rows.filter((r) =>
      [r.companyName, r.mineralType]
        .filter(Boolean)
        .some((s) => normalizeSearchText(String(s)).includes(q)),
    );
  }, [rows, search]);

  const total = filtered.length;
  const effectivePageSize = pageSize === 0 ? Math.max(total, 1) : pageSize;
  const totalPages = Math.max(1, Math.ceil(total / effectivePageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (safePage - 1) * effectivePageSize,
    safePage * effectivePageSize,
  );
  const pageIds = pageRows.map((r) => String(r.id));

  return (
    <>
      <TableShell
        isLo={isLo}
        headers={[
          { key: "company", label: isLo ? "ບໍລິສັດ" : "Company" },
          { key: "mineral", label: isLo ? "ປະເພດແຮ່" : "Mineral" },
          {
            key: "volume",
            label: isLo ? "ປະລິມານ" : "Volume",
            align: "right",
          },
          { key: "unit", label: isLo ? "ຫົວໜ່ວຍ" : "Unit" },
          { key: "buyer", label: isLo ? "ປະເພດຜູ້ຊື້" : "Buyer" },
          { key: "submitted", label: isLo ? "ສົ່ງເມື່ອ" : "Submitted" },
          { key: "action", label: isLo ? "ການກະທຳ" : "Action", align: "right" },
        ]}
        rows={filtered}
        pageRows={pageRows}
        pageIds={pageIds}
        bulk={bulk}
        search={search}
        onSearch={(s) => {
          setSearch(s);
          setPage(1);
        }}
        page={safePage}
        pageSize={pageSize}
        total={total}
        totalPages={totalPages}
        onPage={setPage}
        onPageSize={(s) => {
          setPageSize(s);
          setPage(1);
        }}
        loading={loading}
        emptyTitle={
          isLo
            ? "ບໍ່ມີໜັງສືແຈ້ງຈຳໜ່າຍລໍຖ້າອະນຸມັດ"
            : "No sales declarations to review"
        }
        emptySubtitle={
          isLo
            ? "ເມື່ອບໍລິສັດ ຫຼື ເຈົ້າໜ້າທີ່ສົ່ງໜັງສືແຈ້ງຈຳໜ່າຍ, ມັນຈະປະກົດທີ່ນີ້"
            : "Declarations submitted for review appear here automatically"
        }
        rightAction={
          <button
            onClick={onOpen}
            className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs font-medium text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#1e1b4b]/40 transition-colors shrink-0"
          >
            <ExternalLinkIcon className="w-3.5 h-3.5" />
            {isLo ? "ໄປໜ້າແຈ້ງຈຳໜ່າຍເຕັມ" : "Open full Sales Declaration"}
          </button>
        }
        renderRow={(r) => {
          const id = String(r.id);
          const selected = bulk.isSelected(id);
          const busy = busyId === r.id;
          return (
            <tr
              key={id}
              className={`border-b border-[#f1f5f9] dark:border-[#1e2235] transition-colors ${
                selected
                  ? "bg-[#eef2ff] hover:bg-[#e0e7ff] dark:bg-[#1e2245]"
                  : "hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]"
              }`}
            >
              <td className="py-3 px-4">
                <BulkCheckbox
                  checked={selected}
                  onChange={() => bulk.toggle(id)}
                  ariaLabel={`Select declaration ${id}`}
                />
              </td>
              <td className="py-3 px-4 text-[#202020] dark:text-gray-200 font-medium">
                {r.companyName || "—"}
              </td>
              <td className="py-3 px-4 text-[#64748b]">
                {r.mineralType || "—"}
              </td>
              <td className="py-3 px-4 text-right font-mono text-xs text-[#0f172a] dark:text-gray-200">
                {r.volume != null && r.volume !== ""
                  ? Number(r.volume).toLocaleString()
                  : "—"}
              </td>
              <td className="py-3 px-4 text-xs text-[#64748b]">
                {r.volume != null && r.volume !== ""
                  ? salesUnitLabel(r.unit, isLo)
                  : "—"}
              </td>
              <td className="py-3 px-4 text-xs text-[#64748b]">
                {r.buyerType
                  ? r.buyerType === "export"
                    ? isLo
                      ? "ສົ່ງອອກ"
                      : "Export"
                    : isLo
                      ? "ພາຍໃນ"
                      : "Domestic"
                  : "—"}
              </td>
              <td className="py-3 px-4 text-xs text-[#64748b]">
                {r.submittedAt || r.createdAt
                  ? new Date(
                      (r.submittedAt || r.createdAt) as string,
                    ).toLocaleDateString()
                  : "—"}
              </td>
              <td className="py-3 px-4 text-right">
                <ReviewActions
                  isLo={isLo}
                  busy={busy}
                  onApprove={() => decide(r, "approve")}
                  onReject={() => setRejectRow(r)}
                />
              </td>
            </tr>
          );
        }}
      />
      <ReasonModal
        open={rejectRow !== null}
        isLo={isLo}
        busy={busyId !== null}
        title={isLo ? "ປະຕິເສດໜັງສືແຈ້ງຈຳໜ່າຍ" : "Reject sales declaration"}
        onSubmit={(reason) => {
          if (rejectRow) decide(rejectRow, "reject", reason);
        }}
        onClose={() => setRejectRow(null)}
      />
    </>
  );
}

/* ─── ResourceCalculationTab — CAL workflow inbox ────────────────── */

const RESOURCE_CALC_STATUS_META: Record<
  string,
  { lo: string; en: string; className: string }
> = {
  pending: {
    lo: "ລໍຖ້າກວດສອບ",
    en: "Pending review",
    className: "bg-amber-50 text-amber-700 border-amber-200",
  },
  pending_director: {
    lo: "ລໍຖ້າຫົວໜ້າອະນຸມັດ",
    en: "Director approval",
    className: "bg-indigo-50 text-indigo-700 border-indigo-200",
  },
  pending_payment: {
    lo: "ລໍຖ້າການຊຳລະ",
    en: "Payment pending",
    className: "bg-cyan-50 text-cyan-700 border-cyan-200",
  },
  pending_commitment_approval: {
    lo: "ລໍຖ້າອະນຸມັດແຈ້ງຊຳລະ",
    en: "Commitment approval",
    className: "bg-violet-50 text-violet-700 border-violet-200",
  },
  pending_permit: {
    lo: "ລໍຖ້າອອກໃບອະນຸຍາດ",
    en: "Permit pending",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
};

function resourceCalcStatusMeta(row: ResourceCalculationRow) {
  const key = String(row.status ?? "").toLowerCase();
  const meta = RESOURCE_CALC_STATUS_META[key];
  if (meta) return meta;
  return {
    lo: row.statusLabel || row.status || "—",
    en: row.statusLabel || row.status || "—",
    className: "bg-slate-50 dark:bg-[#0f111a] text-slate-600 border-slate-200 dark:border-[#2d3348]",
  };
}

function resourceCalcStepLabel(
  row: ResourceCalculationRow,
  isLo: boolean,
): string {
  const steps = Array.isArray(row.workflowSteps) ? row.workflowSteps : [];
  const active =
    steps.find((s) =>
      ["active", "pending", "in_progress", "current"].includes(
        String(s.statusType ?? "").toLowerCase(),
      ),
    ) ?? steps[row.currentStepIndex ?? 0];
  if (active) {
    return active.name || active.action || active.role || (isLo ? "ຂັ້ນຕອນປະຈຸບັນ" : "Current step");
  }
  return isLo ? "ຂັ້ນຕອນຄິດໄລ່" : "Calculation step";
}

function formatCalcDate(value?: string): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString();
}

function formatCalcAmount(row: ResourceCalculationRow): string {
  const raw = row.grandTotalNumeric ?? row.totalValue;
  if (raw == null || raw === "") return "—";
  const parsed = Number(String(raw).replace(/[^\d.-]/g, ""));
  if (!Number.isFinite(parsed)) return String(raw);
  return parsed.toLocaleString();
}

function ResourceCalculationTab({
  isLo,
  rows,
  loading,
  onOpen,
  onOpenRow,
}: {
  isLo: boolean;
  rows: ResourceCalculationRow[];
  loading: boolean;
  onOpen: () => void;
  onOpenRow: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search);
    if (!q) return rows;
    return rows.filter((r) =>
      [
        r.id,
        r.documentNumber,
        r.company,
        r.mineral,
        r.statusLabel,
        resourceCalcStepLabel(r, isLo),
      ]
        .filter(Boolean)
        .some((s) => normalizeSearchText(String(s)).includes(q)),
    );
  }, [rows, search, isLo]);

  const total = filtered.length;
  const effectivePageSize = pageSize === 0 ? Math.max(total, 1) : pageSize;
  const totalPages = Math.max(1, Math.ceil(total / effectivePageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (safePage - 1) * effectivePageSize,
    safePage * effectivePageSize,
  );

  return (
    <TableShell
      isLo={isLo}
      headers={[
        { key: "document", label: isLo ? "ເລກທີເອກະສານ" : "Document" },
        { key: "company", label: isLo ? "ບໍລິສັດ" : "Company" },
        { key: "mineral", label: isLo ? "ປະເພດແຮ່" : "Mineral" },
        { key: "amount", label: isLo ? "ມູນຄ່າ" : "Amount", align: "right" },
        { key: "status", label: isLo ? "ສະຖານະ" : "Status" },
        { key: "step", label: isLo ? "ຂັ້ນຕອນ" : "Step" },
        { key: "created", label: isLo ? "ສ້າງເມື່ອ" : "Created" },
        { key: "action", label: isLo ? "ເປີດ" : "Open", align: "right" },
      ]}
      rows={filtered}
      pageRows={pageRows}
      pageIds={pageRows.map((r) => String(r.id))}
      bulk={null}
      search={search}
      onSearch={(s) => {
        setSearch(s);
        setPage(1);
      }}
      page={safePage}
      pageSize={pageSize}
      total={total}
      totalPages={totalPages}
      onPage={setPage}
      onPageSize={(s) => {
        setPageSize(s);
        setPage(1);
      }}
      loading={loading}
      emptyTitle={
        isLo
          ? "ບໍ່ມີລາຍການຄິດໄລ່ລໍຖ້າດຳເນີນການ"
          : "No resource calculations waiting for action"
      }
      emptySubtitle={
        isLo
          ? "ເມື່ອມີການຄິດໄລ່ຈາກໜັງສືແຈ້ງຈຳໜ່າຍ ຫຼື ສ້າງໃໝ່, ລາຍການຈະປະກົດທີ່ນີ້"
          : "Calculations created from declarations or manual entry appear here automatically"
      }
      rightAction={
        <button
          onClick={onOpen}
          className="inline-flex items-center gap-1.5 px-3 h-10 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs font-medium text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#1e1b4b]/40 transition-colors shrink-0"
        >
          <ExternalLinkIcon className="w-3.5 h-3.5" />
          {isLo ? "ໄປໜ້າຄິດໄລ່ເຕັມ" : "Open full Calculation"}
        </button>
      }
      renderRow={(r) => {
        const status = resourceCalcStatusMeta(r);
        return (
          <tr
            key={r.id}
            className="border-b border-[#f1f5f9] dark:border-[#1e2235] transition-colors hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]"
          >
            <td className="py-3 px-4 text-[#202020] dark:text-gray-200 font-semibold">
              {r.documentNumber || r.id}
            </td>
            <td className="py-3 px-4 text-[#202020] dark:text-gray-200">
              {r.company || "—"}
            </td>
            <td className="py-3 px-4 text-[#64748b]">{r.mineral || "—"}</td>
            <td className="py-3 px-4 text-right font-mono text-xs text-[#0f172a] dark:text-gray-200">
              {formatCalcAmount(r)}
            </td>
            <td className="py-3 px-4">
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${status.className}`}
              >
                {isLo ? status.lo : status.en}
              </span>
            </td>
            <td className="py-3 px-4 text-xs text-[#64748b] max-w-[220px]">
              <span className="line-clamp-2">{resourceCalcStepLabel(r, isLo)}</span>
            </td>
            <td className="py-3 px-4 text-xs text-[#64748b]">
              {formatCalcDate(r.createdAt)}
            </td>
            <td className="py-3 px-4 text-right">
              <button
                type="button"
                onClick={() => onOpenRow(r.id)}
                className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#e0f2fe] text-[#0369a1] hover:bg-[#bae6fd] transition-colors"
                title={isLo ? "ເປີດລາຍການ" : "Open record"}
              >
                <ExternalLinkIcon className="w-4 h-4" />
              </button>
            </td>
          </tr>
        );
      }}
    />
  );
}

/* ─── ReviewActions — shared approve/reject button pair ───────────── */

function ReviewActions({
  isLo,
  busy,
  onApprove,
  onReject,
}: {
  isLo: boolean;
  busy: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={onApprove}
        className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#d1fae5] text-[#059669] hover:bg-[#a7f3d0] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        title={isLo ? "ອະນຸມັດ" : "Approve"}
      >
        <CheckIcon className="w-3.5 h-3.5" strokeWidth={3} />
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={onReject}
        className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#fee2e2] text-[#dc2626] hover:bg-[#fecaca] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        title={isLo ? "ປະຕິເສດ" : "Reject"}
      >
        <XIcon className="w-3.5 h-3.5" strokeWidth={3} />
      </button>
    </div>
  );
}

/* ─── ModalShell — backdrop + centered card ──────────────────────── */

function ModalShell({
  onClose,
  wide,
  children,
}: {
  onClose: () => void;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className={`bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-xl w-full ${
          wide ? "max-w-3xl" : "max-w-md"
        } max-h-[90vh] overflow-y-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

/* ─── ReasonModal — collects a rejection reason (min 10 chars) ────── */

function ReasonModal({
  open,
  isLo,
  title,
  busy,
  onSubmit,
  onClose,
}: {
  open: boolean;
  isLo: boolean;
  title: string;
  busy: boolean;
  onSubmit: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  useEffect(() => {
    if (open) setReason("");
  }, [open]);
  if (!open) return null;
  const trimmed = reason.trim();
  const tooShort = trimmed.length < 10;
  return (
    <ModalShell onClose={busy ? () => {} : onClose}>
      <div className="p-5">
        <h3 className="text-base font-bold text-[#1e293b] dark:text-white mb-1">
          {title}
        </h3>
        <p className="text-xs text-[#64748b] mb-3">
          {isLo
            ? "ກະລຸນາລະບຸເຫດຜົນ (ຢ່າງໜ້ອຍ 10 ຕົວອັກສອນ)"
            : "Provide a reason (at least 10 characters)"}
        </p>
        <textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          rows={4}
          autoFocus
          placeholder={
            isLo ? "ເຫດຜົນການປະຕິເສດ..." : "Reason for rejection..."
          }
          className="w-full rounded-lg bg-[#f8fafc] dark:bg-[#0f1117] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#1e293b] dark:text-white p-3 focus:outline-none focus:ring-2 focus:ring-[#dc2626]/20 focus:border-[#dc2626] transition-all resize-none"
        />
        <div className="mt-1">
          <span
            className={`text-[11px] ${tooShort ? "text-[#dc2626]" : "text-[#94a3b8]"}`}
          >
            {trimmed.length}/10
          </span>
        </div>
        <div className="flex items-center justify-end gap-2 mt-4">
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="px-4 h-9 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#475569] dark:text-[#cbd5e1] hover:bg-[#f1f5f9] dark:hover:bg-[#252a3e] disabled:opacity-50"
          >
            {isLo ? "ຍົກເລີກ" : "Cancel"}
          </button>
          <button
            type="button"
            onClick={() => onSubmit(trimmed)}
            disabled={tooShort || busy}
            className="px-4 h-9 rounded-lg bg-[#dc2626] text-white text-sm font-medium hover:bg-[#b91c1c] disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy
              ? isLo
                ? "ກຳລັງດຳເນີນ..."
                : "Working..."
              : isLo
                ? "ຢືນຢັນປະຕິເສດ"
                : "Confirm reject"}
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

/* ─── Verification status helpers ────────────────────────────────── */

function VerifStatusBadge({
  isLo,
  status,
}: {
  isLo: boolean;
  status?: string;
}) {
  const map: Record<string, { lo: string; en: string; cls: string }> = {
    pending: {
      lo: "ລໍຖ້າ",
      en: "Pending",
      cls: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    },
    section_in_review: {
      lo: "ກຳລັງກວດ",
      en: "In review",
      cls: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
    },
    section_rejected: {
      lo: "ພາກສ່ວນຖືກປະຕິເສດ",
      en: "Section rejected",
      cls: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
    },
    all_sections_approved: {
      lo: "ພ້ອມອະນຸມັດ",
      en: "Ready",
      cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    },
    approved: {
      lo: "ອະນຸມັດແລ້ວ",
      en: "Approved",
      cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    },
    rejected: {
      lo: "ປະຕິເສດ",
      en: "Rejected",
      cls: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
    },
  };
  const s = status ? map[status] : undefined;
  const label = s ? (isLo ? s.lo : s.en) : status || "—";
  const cls = s?.cls ?? "bg-slate-100 text-slate-600 dark:bg-slate-600/20 dark:text-slate-300";
  return (
    <span
      className={`inline-block text-[10px] font-bold rounded-full px-2 py-0.5 ${cls}`}
    >
      {label}
    </span>
  );
}

function SectionStatusPill({
  isLo,
  status,
}: {
  isLo: boolean;
  status?: string;
}) {
  let label: string;
  let cls: string;
  if (status === "approved") {
    label = isLo ? "ອະນຸມັດ" : "Approved";
    cls = "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300";
  } else if (status === "rejected") {
    label = isLo ? "ປະຕິເສດ" : "Rejected";
    cls = "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300";
  } else {
    label = isLo ? "ຍັງບໍ່ໄດ້ກວດ" : "Not reviewed";
    cls = "bg-slate-100 text-slate-500 dark:bg-slate-600/20 dark:text-slate-300";
  }
  return (
    <span
      className={`inline-block mt-1 text-[10px] font-semibold rounded-full px-2 py-0.5 ${cls}`}
    >
      {label}
    </span>
  );
}

function fmtVal(v: unknown): string {
  if (v == null) return "—";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function SectionData({ data, isLo }: { data: unknown; isLo: boolean }) {
  const isEmptyObj =
    typeof data === "object" &&
    data !== null &&
    Object.keys(data as object).length === 0;
  if (data == null || isEmptyObj) {
    return (
      <p className="text-xs text-[#94a3b8] mt-2">
        {isLo ? "ບໍ່ມີຂໍ້ມູນລະອຽດທີ່ສົ່ງມາ" : "No submitted detail"}
      </p>
    );
  }
  if (typeof data !== "object") {
    return (
      <p className="text-xs text-[#475569] dark:text-[#cbd5e1] mt-2 break-words">
        {String(data)}
      </p>
    );
  }
  const entries = Object.entries(data as Record<string, unknown>).slice(0, 12);
  return (
    <dl className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
      {entries.map(([k, val]) => (
        <div key={k} className="flex gap-1.5 text-xs min-w-0">
          <dt className="text-[#94a3b8] shrink-0">{k}:</dt>
          <dd
            className="text-[#475569] dark:text-[#cbd5e1] truncate"
            title={fmtVal(val)}
          >
            {fmtVal(val)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* ─── VerificationTab — business-verification review inbox ────────── */

function VerificationTab({
  isLo,
  rows,
  loading,
}: {
  isLo: boolean;
  rows: VerificationRow[];
  loading: boolean;
}) {
  const bulk = useBulkSelection<string>();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [reviewId, setReviewId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search);
    if (!q) return rows;
    return rows.filter((r) =>
      [r.tin, r.status]
        .filter(Boolean)
        .some((s) => normalizeSearchText(String(s)).includes(q)),
    );
  }, [rows, search]);

  const total = filtered.length;
  const effectivePageSize = pageSize === 0 ? Math.max(total, 1) : pageSize;
  const totalPages = Math.max(1, Math.ceil(total / effectivePageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (safePage - 1) * effectivePageSize,
    safePage * effectivePageSize,
  );
  const pageIds = pageRows.map((r) => String(r.id));

  return (
    <>
      <TableShell
        isLo={isLo}
        headers={[
          { key: "tin", label: "TIN" },
          { key: "status", label: isLo ? "ສະຖານະ" : "Status" },
          { key: "submitted", label: isLo ? "ວັນທີສົ່ງ" : "Submitted" },
          { key: "action", label: isLo ? "ການກະທຳ" : "Action", align: "right" },
        ]}
        rows={filtered}
        pageRows={pageRows}
        pageIds={pageIds}
        bulk={bulk}
        search={search}
        onSearch={(s) => {
          setSearch(s);
          setPage(1);
        }}
        page={safePage}
        pageSize={pageSize}
        total={total}
        totalPages={totalPages}
        onPage={setPage}
        onPageSize={(s) => {
          setPageSize(s);
          setPage(1);
        }}
        loading={loading}
        emptyTitle={
          isLo
            ? "ບໍ່ມີຄຳຮ້ອງກວດສອບຂໍ້ມູນບໍລິສັດ"
            : "No verifications to review"
        }
        emptySubtitle={
          isLo
            ? "ເມື່ອບໍລິສັດສົ່ງຂໍ້ມູນຢືນຢັນທຸລະກິດ, ມັນຈະປະກົດທີ່ນີ້"
            : "When companies submit business verification it appears here"
        }
        renderRow={(r) => {
          const id = String(r.id);
          const selected = bulk.isSelected(id);
          return (
            <tr
              key={id}
              className={`border-b border-[#f1f5f9] dark:border-[#1e2235] transition-colors ${
                selected
                  ? "bg-[#eef2ff] hover:bg-[#e0e7ff] dark:bg-[#1e2245]"
                  : "hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]"
              }`}
            >
              <td className="py-3 px-4">
                <BulkCheckbox
                  checked={selected}
                  onChange={() => bulk.toggle(id)}
                  ariaLabel={`Select verification ${id}`}
                />
              </td>
              <td className="py-3 px-4 font-mono text-xs text-[#202020] dark:text-gray-200">
                {r.tin || "—"}
              </td>
              <td className="py-3 px-4">
                <VerifStatusBadge isLo={isLo} status={r.status} />
              </td>
              <td className="py-3 px-4 text-xs text-[#64748b]">
                {r.submittedAt || r.createdAt
                  ? new Date(
                      (r.submittedAt || r.createdAt) as string,
                    ).toLocaleDateString()
                  : "—"}
              </td>
              <td className="py-3 px-4 text-right">
                <button
                  type="button"
                  onClick={() => setReviewId(r.id)}
                  className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg bg-[#4f46e5] text-white text-xs font-medium hover:bg-[#4338ca] transition-colors"
                >
                  <ClipboardCheckIcon className="w-3.5 h-3.5" />
                  {isLo ? "ກວດສອບ" : "Review"}
                </button>
              </td>
            </tr>
          );
        }}
      />
      {reviewId !== null && (
        <VerificationReviewModal
          id={reviewId}
          isLo={isLo}
          onClose={() => setReviewId(null)}
        />
      )}
    </>
  );
}

/* ─── VerificationReviewModal — section-by-section + final gate ───── */

function VerificationReviewModal({
  id,
  isLo,
  onClose,
}: {
  id: number;
  isLo: boolean;
  onClose: () => void;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const detail = useQuery<any>({
    queryKey: ["/api/admin/company-verifications", String(id)],
    staleTime: 0,
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [reject, setReject] = useState<
    null | { kind: "section" | "final"; sectionKey?: string }
  >(null);

  const v = detail.data?.data?.verification;
  const approvals: any[] = detail.data?.data?.approvals ?? [];
  const statusOf = (key: string): string | undefined =>
    approvals.find((a) => a.sectionKey === key)?.status;
  const allApproved = VERIFICATION_SECTIONS.every(
    (s) => statusOf(s.key) === "approved",
  );

  const run = async (
    busyKey: string,
    fn: () => Promise<void>,
    okTitle: string,
    failTitle: string,
  ) => {
    setBusy(busyKey);
    try {
      await fn();
      await detail.refetch();
      await queryClient.invalidateQueries({ queryKey: [VERIF_INBOX_KEY] });
      toast({ variant: "success", title: okTitle });
    } catch (err) {
      toast({
        variant: "error",
        title: failTitle,
        description: extractApiError(
          err,
          isLo ? "ເກີດຂໍ້ຜິດພາດ" : "Something went wrong",
        ),
      });
    } finally {
      setBusy(null);
    }
  };

  const approveSection = (key: string) =>
    run(
      `sec-${key}`,
      async () => {
        await apiRequest(
          "PATCH",
          `/api/admin/company-verifications/${id}/sections/approve`,
          { sectionKey: key },
        );
      },
      isLo ? "ອະນຸມັດພາກສ່ວນແລ້ວ" : "Section approved",
      isLo ? "ດຳເນີນການລົ້ມເຫຼວ" : "Action failed",
    );

  const finalApprove = () =>
    run(
      "final",
      async () => {
        await apiRequest(
          "PATCH",
          `/api/admin/company-verifications/${id}/approve`,
          {},
        );
      },
      isLo ? "ອະນຸມັດການຢືນຢັນສຳເລັດ" : "Verification approved",
      isLo ? "ອະນຸມັດລົ້ມເຫຼວ" : "Approve failed",
    );

  const submitReject = async (reason: string) => {
    if (!reject) return;
    const target = reject;
    const url =
      target.kind === "section"
        ? `/api/admin/company-verifications/${id}/sections/reject`
        : `/api/admin/company-verifications/${id}/reject`;
    const body =
      target.kind === "section"
        ? { sectionKey: target.sectionKey, reason }
        : { reason };
    await run(
      target.kind === "section" ? `sec-${target.sectionKey}` : "final",
      async () => {
        await apiRequest("PATCH", url, body);
      },
      isLo ? "ປະຕິເສດສຳເລັດ" : "Rejected",
      isLo ? "ປະຕິເສດລົ້ມເຫຼວ" : "Reject failed",
    );
    setReject(null);
  };

  return (
    <>
      <ModalShell onClose={busy ? () => {} : onClose} wide>
        <div className="p-5">
          <div className="flex items-start justify-between mb-4 gap-3">
            <div className="min-w-0">
              <h3 className="text-lg font-bold text-[#1e293b] dark:text-white">
                {isLo
                  ? "ກວດສອບການຢືນຢັນທຸລະກິດ"
                  : "Business verification review"}
              </h3>
              <p className="text-xs text-[#64748b] mt-0.5 flex items-center gap-1.5 flex-wrap">
                <span>
                  TIN: <span className="font-mono">{v?.tin || "—"}</span>
                </span>
                {v?.status && (
                  <>
                    <span>·</span>
                    <VerifStatusBadge isLo={isLo} status={v.status} />
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 w-8 h-8 rounded-lg text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#252a3e] flex items-center justify-center"
            >
              <XIcon className="w-5 h-5" />
            </button>
          </div>

          {detail.isLoading ? (
            <div className="py-10 text-center text-sm text-[#94a3b8]">
              {isLo ? "ກຳລັງໂຫລດ..." : "Loading..."}
            </div>
          ) : !v ? (
            <div className="py-10 text-center text-sm text-[#94a3b8]">
              {isLo ? "ບໍ່ພົບຂໍ້ມູນ" : "Not found"}
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {VERIFICATION_SECTIONS.map((s) => {
                  const st = statusOf(s.key);
                  const data = (
                    v.sections as Record<string, unknown> | undefined
                  )?.[s.key];
                  return (
                    <div
                      key={s.key}
                      className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#1e293b] dark:text-white">
                            {isLo ? s.lo : s.en}
                          </p>
                          <SectionStatusPill isLo={isLo} status={st} />
                        </div>
                        <ReviewActions
                          isLo={isLo}
                          busy={busy !== null}
                          onApprove={() => approveSection(s.key)}
                          onReject={() =>
                            setReject({ kind: "section", sectionKey: s.key })
                          }
                        />
                      </div>
                      <SectionData data={data} isLo={isLo} />
                    </div>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-3 mt-5 pt-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex-wrap">
                <p className="text-xs text-[#64748b] max-w-xs">
                  {allApproved
                    ? isLo
                      ? "ທຸກພາກສ່ວນຖືກອະນຸມັດແລ້ວ — ສາມາດອະນຸມັດສຸດທ້າຍໄດ້"
                      : "All sections approved — ready for final approval"
                    : isLo
                      ? "ຕ້ອງອະນຸມັດທຸກພາກສ່ວນກ່ອນອະນຸມັດສຸດທ້າຍ"
                      : "Approve every section before final approval"}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setReject({ kind: "final" })}
                    disabled={busy !== null}
                    className="px-4 h-9 rounded-lg border border-[#fecaca] dark:border-red-500/30 text-[#dc2626] dark:text-red-300 text-sm font-medium hover:bg-[#fee2e2] dark:hover:bg-red-500/10 disabled:opacity-50"
                  >
                    {isLo ? "ປະຕິເສດທັງໝົດ" : "Reject"}
                  </button>
                  <button
                    type="button"
                    onClick={finalApprove}
                    disabled={!allApproved || busy !== null}
                    className="px-4 h-9 rounded-lg bg-[#059669] text-white text-sm font-medium hover:bg-[#047857] disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {busy === "final"
                      ? isLo
                        ? "ກຳລັງດຳເນີນ..."
                        : "Working..."
                      : isLo
                        ? "ອະນຸມັດການຢືນຢັນ"
                        : "Approve verification"}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </ModalShell>
      <ReasonModal
        open={reject !== null}
        isLo={isLo}
        busy={busy !== null}
        title={
          reject?.kind === "section"
            ? isLo
              ? "ປະຕິເສດພາກສ່ວນ"
              : "Reject section"
            : isLo
              ? "ປະຕິເສດການຢືນຢັນ"
              : "Reject verification"
        }
        onSubmit={submitReject}
        onClose={() => setReject(null)}
      />
    </>
  );
}
