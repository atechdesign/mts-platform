import { useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  CalendarRangeIcon,
  FileTextIcon,
  PickaxeIcon,
  TrendingUpIcon,
  ListChecksIcon,
  HomeIcon,
  PlaneIcon,
  PrinterIcon,
  DownloadIcon,
  MaximizeIcon,
  SendIcon,
  WorkflowIcon,
  ExternalLinkIcon,
} from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { Button } from "@admin/components/ui/button";
import { formatNumber } from "@admin/lib/utils";
import {
  buildAnnualPlanFromApplicationDetail,
  buildLegacyAnnualPlan,
  normalizeQuotaDetailLookupValue,
  parseAnnualPlanFromRemark,
  selectQuotaDetailRows,
} from "@admin/lib/quotaFullDetailData";
import { useLanguage } from "@admin/lib/useLanguage";
import { fetchAllPages } from "@admin/lib/fetchAllPages";
import { apiRequest } from "@admin/lib/queryClient";
import { formatLaoDateTime } from "@admin/lib/datetime";
import { useToast } from "@admin/hooks/use-toast";
import {
  AnnualQuotaLetter,
  type AnnualQuotaLetterRecord,
  type AnnualQuotaLetterRow,
} from "@admin/components/AnnualQuotaLetter";
import {
  DocumentPreviewPager,
  type DocumentPreviewPage,
} from "@admin/components/DocumentPreviewPager";

/**
 * QuotaFullDetailPage — read-only view for a saved annual quota plan.
 *
 * Redesigned to mirror the create form's structure (CreateAnnualQuotaForm):
 * nine numbered FormSection cards (Project / Budget / Mineral Specs /
 * Mining / Production / Sales / Obligations / Workforce + Salary /
 * Environment). Tab strip and Edit/Delete toolbar buttons are removed
 * per spec — this page is now a clean dossier read of the saved plan.
 *
 * Data: each quota_sales record carries the full plan blob in
 * `remark.annualPlan` (written by CreateAnnualQuotaForm). We pick the
 * first row's annualPlan as the source of truth, since the create form
 * writes the same blob to every row in the plan.
 */

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);
const fmt = (n: number | string | null | undefined) => {
  const x = Number(String(n).replace(/,/g, ""));
  return Number.isFinite(x) && x !== 0
    ? x.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : "—";
};
const toFiniteNumber = (...values: unknown[]) => {
  for (const value of values) {
    const n = Number(String(value ?? "").replace(/,/g, ""));
    if (Number.isFinite(n) && n > 0) return n;
  }
  return 0;
};
const formatApiQuantity = (value: number) =>
  String(Math.round(value * 1000) / 1000);
const NUMERIC_MINERAL_SPEC_KEYS = new Set([
  "estimatedOreVolume",
  "estimatedWasteVolume",
  "waterUsedProcessing",
  "waterReusedAfterTreatment",
  "wastewaterDischarged",
  "tailingsVolume",
  "estimatedExcavationArea",
  "estimatedRehabilitationArea",
]);

function formatMineralSpecValue(
  key: string,
  value: number | string | null | undefined,
) {
  if (value === null || value === undefined || value === "") return "—";
  if (NUMERIC_MINERAL_SPEC_KEYS.has(key)) {
    return formatNumber(value, { fallback: "—" });
  }
  return String(value) || "—";
}

interface QualityInspectionReadiness {
  applicationId: string;
  ready: boolean;
  certificate: { id: string; number: string | null; status: string } | null;
  quotas: Array<{
    id: number;
    mineral: string | null;
    unit: string | null;
    planAmount: string | null;
    consumed: string;
    remaining: string | null;
    status: string | null;
  }>;
  allocations: Array<{
    id: string;
    mineral: string;
    unit: string;
    periodId: string;
    approvedQuantity: string | null;
    quotaPlanId: number | null;
  }>;
}

interface QualityHandoffTarget {
  certificateId: string;
  allocationId: string;
  salesPlanId: number;
  requestedQuantity: string;
}

/* ─── ການຕິດຕາມ Workflow — annual-plan-application approval tracker ─────
   Same visual language as the resource-calculation detail page's right-
   rail tracker (dot timeline, colour-coded step cards, status badges),
   but grounded in the annual-plan-application data model, which is a
   flat review + payment + certificate flow rather than a per-step
   engine: step status is derived from `application` fields and the
   real `workflow_events` audit trail (submitted / review_approve /
   review_reject / review_request_changes / paid / certificate_issued /
   cancelled), matched against the live step definitions configured at
   /approval-workflow for the "quota_request" module. Read-only, mirroring
   this page's own "clean dossier read" scope — no action buttons. ─── */

interface AnnualPlanWorkflowStepDef {
  id: string;
  name: string;
  role: string;
  stepType?: string;
  approverUsers?: { name?: string }[];
}

interface AnnualPlanEvent {
  id: string;
  eventType: string;
  fromStatus: string | null;
  toStatus: string | null;
  actorRole: string | null;
  actorUserId: number | string | null;
  comment: string | null;
  createdAt: string;
}

interface AnnualPlanApplicationAllocation {
  mineralLabel?: string | null;
  mineralNormalized?: string | null;
  unit?: string | null;
  requestedQuantity?: string | number | null;
  active?: boolean;
}

interface ApplicationRevisionSnapshot {
  fullPlan?: {
    project?: Record<string, string>;
    salesPlan?: {
      currency?: string;
      periods?: string[];
      rows?: Array<{
        mineral?: string;
        unit?: string;
        party?: string;
        grade?: string;
        total?: { qty?: number; val?: number };
        byPeriod?: Array<{ period?: string; qty?: string | number; val?: string | number; dest?: string }>;
      }>;
    };
    heavyMachinery?: Array<{
      id?: string;
      machineType?: string;
      brandModel?: string;
      registrationNo?: string;
      capacity?: string;
      quantity?: string | number;
      workSite?: string;
      note?: string;
    }>;
    workforcePlan?: Array<{
      employeeId?: string;
      employeeCode?: string;
      employeeName?: string;
      category?: string;
      nationality?: string;
      position?: string;
      role?: string;
      monthlySalary?: string | number;
      currency?: string;
      note?: string;
    }>;
    relatedDocuments?: Array<{
      id?: string;
      name?: string;
      size?: number;
      type?: string;
      url?: string;
      uploadedAt?: string;
      status?: string;
    }>;
  };
}

interface AnnualPlanApplicationDetail {
  application: {
    id: string;
    reviewStatus: string;
    submittedAt: string | null;
    reviewedAt: string | null;
    currentPaymentOrderId: string | null;
    currentCertificateId: string | null;
    decisionReason: string | null;
  };
  allocations?: AnnualPlanApplicationAllocation[];
  events: AnnualPlanEvent[];
  revisions?: Array<{ snapshot?: ApplicationRevisionSnapshot }>;
}

type QuotaStepStatus = "completed" | "active" | "rejected" | "waiting";

interface QuotaStepView {
  index: number;
  titleLo: string;
  titleEn: string;
  role: string;
  approverName: string;
  status: QuotaStepStatus;
  badgeLo: string;
  badgeEn: string;
  timestamp: string | null;
  actorRole: string | null;
  comment: string | null;
}

function latestEvent(
  events: AnnualPlanEvent[],
  types: string[],
): AnnualPlanEvent | null {
  const matches = events.filter((e) => types.includes(e.eventType));
  if (matches.length === 0) return null;
  return matches.reduce((a, b) =>
    new Date(a.createdAt).getTime() >= new Date(b.createdAt).getTime()
      ? a
      : b,
  );
}

function deriveQuotaStepViews(
  steps: AnnualPlanWorkflowStepDef[],
  detail: AnnualPlanApplicationDetail | null,
): QuotaStepView[] {
  // No application loaded yet — still show the step outline in "waiting" state
  // so the company can see the process before data arrives.
  if (!detail) {
    return steps.map((step, idx) => ({
      index: idx + 1,
      titleLo: step.name,
      titleEn: step.name,
      role: step.role,
      approverName: step.approverUsers?.[0]?.name || "",
      status: "waiting" as QuotaStepStatus,
      badgeLo: "ລໍຖ້າ",
      badgeEn: "Pending",
      timestamp: null,
      actorRole: null,
      comment: null,
    }));
  }
  const { application: app, events } = detail;
  const cancelledEvt = latestEvent(events, ["cancelled"]);

  return steps.map((step, idx): QuotaStepView => {
    const approverName = step.approverUsers?.[0]?.name || "";
    const base = {
      index: idx + 1,
      titleLo: step.name,
      titleEn: step.name,
      role: step.role,
      approverName,
    };

    // Step 1 — creator submits the plan.
    if (step.stepType === "creator") {
      const evt = latestEvent(events, ["submitted", "created"]);
      const done = Boolean(app.submittedAt || evt);
      return {
        ...base,
        status: done ? "completed" : "waiting",
        badgeLo: done ? "ສຳເລັດ" : "ລໍຖ້າ",
        badgeEn: done ? "Done" : "Pending",
        timestamp: app.submittedAt || evt?.createdAt || null,
        actorRole: evt?.actorRole ?? "ບໍລິສັດ",
        comment: null,
      };
    }

    // Step 2 — department approve / reject / request-changes.
    if (step.stepType === "approve") {
      if (app.reviewStatus === "rejected") {
        const evt = latestEvent(events, ["review_reject"]);
        return {
          ...base,
          status: "rejected",
          badgeLo: "ປະຕິເສດ",
          badgeEn: "Rejected",
          timestamp: app.reviewedAt || evt?.createdAt || null,
          actorRole: evt?.actorRole ?? base.role,
          comment: app.decisionReason || evt?.comment || null,
        };
      }
      if (app.reviewStatus === "changes_requested") {
        const evt = latestEvent(events, ["review_request_changes"]);
        return {
          ...base,
          status: "rejected",
          badgeLo: "ຂໍໃຫ້ແກ້ໄຂ",
          badgeEn: "Changes requested",
          timestamp: evt?.createdAt || null,
          actorRole: evt?.actorRole ?? base.role,
          comment: evt?.comment || null,
        };
      }
      const approvedAlready =
        app.reviewStatus === "approved" ||
        Boolean(app.currentPaymentOrderId) ||
        Boolean(app.currentCertificateId);
      if (approvedAlready) {
        const evt = latestEvent(events, ["review_approve"]);
        return {
          ...base,
          status: "completed",
          badgeLo: "ສຳເລັດ",
          badgeEn: "Done",
          timestamp: app.reviewedAt || evt?.createdAt || null,
          actorRole: evt?.actorRole ?? base.role,
          comment: evt?.comment || null,
        };
      }
      // Not yet reviewed — active only once the plan has been submitted.
      return {
        ...base,
        status: app.submittedAt ? "active" : "waiting",
        badgeLo: app.submittedAt ? "ກຳລັງດຳເນີນ" : "ລໍຖ້າ",
        badgeEn: app.submittedAt ? "In progress" : "Pending",
        timestamp: null,
        actorRole: null,
        comment: null,
      };
    }

    // Step 3 — MTS QR / fee payment (auto/api step).
    if (step.stepType === "api" || step.role.includes("QR")) {
      const paidEvt = latestEvent(events, ["paid"]);
      const sessionEvt = latestEvent(events, ["payment_session_created"]);
      const approved =
        app.reviewStatus === "approved" ||
        Boolean(app.currentPaymentOrderId) ||
        Boolean(app.currentCertificateId);
      if (paidEvt) {
        return {
          ...base,
          status: "completed",
          badgeLo: "ສຳເລັດ",
          badgeEn: "Done",
          timestamp: paidEvt.createdAt,
          actorRole: null,
          comment: null,
        };
      }
      return {
        ...base,
        status: approved ? "active" : "waiting",
        badgeLo: approved
          ? sessionEvt
            ? "ລໍຖ້າຊຳລະເງິນ"
            : "ກຳລັງດຳເນີນ"
          : "ລໍຖ້າ",
        badgeEn: approved
          ? sessionEvt
            ? "Awaiting payment"
            : "In progress"
          : "Pending",
        timestamp: sessionEvt?.createdAt || null,
        actorRole: null,
        comment: null,
      };
    }

    // Step 4 — auto-issued certificate.
    const certEvt = latestEvent(events, ["certificate_issued"]);
    const paidDone = Boolean(latestEvent(events, ["paid"]));
    if (certEvt || app.currentCertificateId) {
      return {
        ...base,
        status: "completed",
        badgeLo: "ສຳເລັດ",
        badgeEn: "Done",
        timestamp: certEvt?.createdAt || null,
        actorRole: base.role,
        comment: null,
      };
    }
    return {
      ...base,
      status: paidDone ? "active" : "waiting",
      badgeLo: paidDone ? "ກຳລັງດຳເນີນ" : "ລໍຖ້າ",
      badgeEn: paidDone ? "In progress" : "Pending",
      timestamp: null,
      actorRole: null,
      comment: null,
    };
  }).map((view, idx, arr) => {
    // A cancellation overrides whichever step was in-flight when it fired.
    if (!cancelledEvt) return view;
    const lastActiveIdx = arr.findLastIndex(
      (v) => v.status === "active" || v.status === "waiting",
    );
    if (idx !== lastActiveIdx && idx !== arr.length - 1) return view;
    if (view.status === "completed" || view.status === "rejected") return view;
    return {
      ...view,
      status: "rejected" as QuotaStepStatus,
      badgeLo: "ຍົກເລີກ",
      badgeEn: "Cancelled",
      timestamp: cancelledEvt.createdAt,
      actorRole: cancelledEvt.actorRole,
      comment: cancelledEvt.comment,
    };
  });
}

function QuotaStepInitials({ name, role }: { name: string; role: string }) {
  const source = (name || role || "?").trim();
  const parts = source.split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? (parts[0][0] || "") + (parts[1][0] || "")
      : source.slice(0, 2);
  return (
    <div className="size-9 rounded-xl bg-[#eef2ff] flex items-center justify-center shrink-0">
      <span className="text-[11px] font-bold text-[#4f46e5]">
        {initials.toUpperCase()}
      </span>
    </div>
  );
}

function QuotaWorkflowTrackingPanel({
  lang,
  steps,
  detail,
  loading,
}: {
  lang: Lang;
  steps: AnnualPlanWorkflowStepDef[];
  detail: AnnualPlanApplicationDetail | null;
  loading: boolean;
}) {
  const views = useMemo(
    () => deriveQuotaStepViews(steps, detail),
    [steps, detail],
  );

  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-[#e2e8f0] bg-[#f8faff]">
        <div className="flex items-center gap-2">
          <WorkflowIcon className="size-5 text-[#4f46e5]" />
          <h3 className="font-bold text-[#202020] text-base">
            {t("ການຕິດຕາມ Workflow", "Workflow Tracking", lang)}
          </h3>
        </div>
      </div>

      <div className="px-5 py-4 flex flex-col gap-0">
        {loading ? (
          <div className="py-8 text-center text-xs text-[#94a3b8]">
            {t("ກຳລັງໂຫຼດ...", "Loading...", lang)}
          </div>
        ) : views.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#94a3b8]">
            {t(
              "ບໍ່ພົບ Workflow ສຳລັບໂຄງການນີ້",
              "No workflow found for this application",
              lang,
            )}
          </div>
        ) : (
          views.map((view, idx) => {
            const isLast = idx === views.length - 1;
            const dotBg =
              view.status === "rejected"
                ? "#ef4444"
                : view.status === "completed"
                  ? "#22c55e"
                  : view.status === "active"
                    ? "#4f46e5"
                    : "#e2e8f0";
            const lineBg = view.status === "completed" ? "#22c55e" : "#e2e8f0";
            const cardBg =
              view.status === "rejected"
                ? "#fff8f8"
                : view.status === "completed"
                  ? "#f0fdf4"
                  : view.status === "active"
                    ? "#f5f3ff"
                    : "#f8fafc";
            const cardBorder =
              view.status === "rejected"
                ? "#fecaca"
                : view.status === "completed"
                  ? "#bbf7d0"
                  : view.status === "active"
                    ? "#c7d2fe"
                    : "#e2e8f0";
            const badgeBg =
              view.status === "rejected"
                ? "#fef2f2"
                : view.status === "completed"
                  ? "#dcfce7"
                  : view.status === "active"
                    ? "#eef2ff"
                    : "#f1f5f9";
            const badgeCol =
              view.status === "rejected"
                ? "#dc2626"
                : view.status === "completed"
                  ? "#16a34a"
                  : view.status === "active"
                    ? "#4f46e5"
                    : "#94a3b8";

            return (
              <div key={view.index} className="flex gap-3">
                {/* Timeline spine */}
                <div
                  className="flex flex-col items-center shrink-0"
                  style={{ paddingTop: "10px" }}
                >
                  <div
                    className="size-7 rounded-full flex items-center justify-center border-2 z-10 shrink-0"
                    style={{ background: dotBg, borderColor: dotBg }}
                  >
                    {view.status === "rejected" && (
                      <svg
                        className="size-3.5 text-white"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                      >
                        <line x1="18" y1="6" x2="6" y2="18" />
                        <line x1="6" y1="6" x2="18" y2="18" />
                      </svg>
                    )}
                    {view.status === "completed" && (
                      <svg
                        className="size-3.5 text-white"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                    {view.status === "active" && (
                      <div className="size-2.5 rounded-full bg-white dark:bg-[#1a1d2e]" />
                    )}
                    {view.status === "waiting" && (
                      <span className="text-[9px] font-bold text-[#94a3b8]">
                        {view.index}
                      </span>
                    )}
                  </div>
                  {!isLast && (
                    <div
                      className="w-0.5 flex-1 min-h-[16px] mt-1"
                      style={{ background: lineBg }}
                    />
                  )}
                </div>

                {/* Step card */}
                <div className="flex-1 pb-4 min-w-0">
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className="text-[10px] font-bold text-[#94a3b8]">
                      {t("ຂັ້ນຕອນ", "Step", lang)} {view.index}
                    </span>
                    <span className="text-sm font-bold text-[#1e293b] dark:text-white">
                      {view.titleLo}
                    </span>
                    <span
                      className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{ background: badgeBg, color: badgeCol }}
                    >
                      {t(view.badgeLo, view.badgeEn, lang)}
                    </span>
                  </div>

                  <div
                    className="rounded-xl border p-3 mb-1"
                    style={{ background: cardBg, borderColor: cardBorder }}
                  >
                    <div className="flex items-center gap-2">
                      <QuotaStepInitials
                        name={view.approverName}
                        role={view.role}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#1e293b] dark:text-white truncate">
                          {view.approverName || view.role}
                        </p>
                        <p className="text-[10px] text-[#64748b] truncate">
                          {view.role}
                        </p>
                      </div>
                    </div>
                    {view.comment && (
                      <p className="mt-2 text-[11px] text-[#475569] bg-white/70 rounded-lg px-2.5 py-1.5 border border-[#e2e8f0]">
                        {view.comment}
                      </p>
                    )}
                    {view.timestamp && (
                      <p className="mt-2 text-[10px] text-[#94a3b8]">
                        {formatLaoDateTime(view.timestamp)}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

/* ── Hardcoded company-facing workflow steps (fallback when admin has not
   yet configured a live quota_request approval-workflow in the system).
   stepType values match the branch logic inside deriveQuotaStepViews so
   the correct event-driven status is derived automatically. ── */
const COMPANY_WORKFLOW_FALLBACK_STEPS: AnnualPlanWorkflowStepDef[] = [
  {
    id: "fallback-approve",
    name: "ລໍຖ້າອະນຸມັດແຜນໂຄຕ້າ ແລະ ແຜນຈຳໜ່າຍ",
    role: "ກົມທໍລະນີ ແລະ ແຮ່ທາດ",
    stepType: "approve",
  },
  {
    id: "fallback-payment",
    name: "ຊຳລະຄ່າແຜນປະຈຳປີ",
    role: "ລະບົບ MTS QR",
    stepType: "api",
  },
  {
    id: "fallback-certificate",
    name: "ລໍຖ້າອອກໃບຢັ້ງຢືນແຜນປະຈຳປີ",
    role: "ລະບົບ MTS",
    stepType: "certificate",
  },
];

export default function QuotaFullDetailPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const isLo = lang === "lo";
  const [, setLoc] = useLocation();
  const { toast } = useToast();

  const params = useMemo(
    () =>
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams(),
    [],
  );
  const company = params.get("company") || "";
  const year = params.get("year") || "";
  const tin = params.get("tin") || "";
  const applicationIdFromUrl = params.get("applicationId") || "";

  const back = () => setLoc("/quota-management?tab=annualQuota");

  // ── Data ───────────────────────────────────────────────────────────
  const { data: companies = [] } = useQuery<any[]>({
    queryKey: ["/api/companies", "quota-detail"],
    queryFn: async () => {
      // No pagination params → full company list as a bare array (cached).
      // `?pageSize=500` would be clamped to 100 and drop most companies.
      const res = await fetch("/api/companies", {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json) ? json : (json?.data ?? []);
    },
  });
  const companyRec = useMemo(
    () =>
      companies.find((c) => String(c.tin || "").trim() === tin.trim()) ||
      companies.find(
        (c) =>
          normalizeQuotaDetailLookupValue(
            c.nameLao || c.name_lao || c.nameEnglish,
          ) === normalizeQuotaDetailLookupValue(company),
      ),
    [companies, company, tin],
  );

  const { data: salesRows = [], isLoading: salesLoading } = useQuery<any[]>({
    queryKey: ["/api/quota-sales", "quota-detail", company, tin, year],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (tin) qs.set("tin", tin);
      if (year) qs.set("year", year);
      const query = qs.toString();
      const all = await fetchAllPages<any>(
        `/api/quota-sales${query ? `?${query}` : ""}`,
      );
      return selectQuotaDetailRows(all, { tin, company, year });
    },
  });

  const { data: planRows = [], isLoading: plansLoading } = useQuery<any[]>({
    queryKey: ["/api/quota-plans", "quota-detail", company, tin, year],
    queryFn: async () => {
      const qs = new URLSearchParams();
      if (tin) qs.set("tin", tin);
      if (year) qs.set("year", year);
      const query = qs.toString();
      const all = await fetchAllPages<any>(
        `/api/quota-plans${query ? `?${query}` : ""}`,
      );
      return selectQuotaDetailRows(all, { tin, company, year });
    },
  });

  const readinessApplicationId = useMemo(() => {
    // The URL's applicationId (set by the list page's row-click link) is the
    // authoritative source — trust it first. quota_plans/quota_sales rows are
    // a legacy fallback for links that predate that param, and don't exist at
    // all for applications created purely through the newer annual-plan-
    // applications flow (no synced quota_plans row), which would otherwise
    // leave this permanently null and the whole detail page blank.
    if (applicationIdFromUrl) return applicationIdFromUrl;
    const rows = [...planRows, ...salesRows];
    for (const row of rows) {
      const id = row?.annualPlanApplicationId ?? row?.annual_plan_application_id;
      if (id) return String(id);
    }
    return null;
  }, [applicationIdFromUrl, planRows, salesRows]);

  const { data: qualityReadiness = null } =
    useQuery<QualityInspectionReadiness | null>({
      queryKey: ["/api/annual-plan-applications", readinessApplicationId, "quality-inspection-readiness"],
      enabled: Boolean(readinessApplicationId),
      queryFn: async () => {
        const res = await apiRequest(
          "GET",
          `/api/annual-plan-applications/${readinessApplicationId}/quality-inspection-readiness`,
        );
        const json = await res.json();
        return (json?.data ?? json) as QualityInspectionReadiness;
      },
    });

  // ── ການຕິດຕາມ Workflow — step definitions (live from /approval-workflow's
  //    quota_request module) + this application's actual review/payment/
  //    certificate progress (from its real audit-event trail). ──────────
  const { data: quotaWorkflowSteps = [], isLoading: quotaWorkflowStepsLoading } =
    useQuery<AnnualPlanWorkflowStepDef[]>({
      queryKey: ["/api/approval-workflows", "quota_request"],
      queryFn: async () => {
        const res = await apiRequest(
          "GET",
          "/api/approval-workflows?moduleId=quota_request",
        );
        const json = await res.json();
        const rows = Array.isArray(json?.data) ? json.data : [];
        const active = rows.find((w: any) => w.isActive) ?? rows[0];
        return (active?.steps ?? []) as AnnualPlanWorkflowStepDef[];
      },
    });

  const {
    data: quotaApplicationDetail = null,
    isLoading: quotaApplicationDetailLoading,
  } = useQuery<AnnualPlanApplicationDetail | null>({
    queryKey: ["/api/annual-plan-applications", readinessApplicationId, "detail"],
    enabled: Boolean(readinessApplicationId),
    queryFn: async () => {
      const res = await apiRequest(
        "GET",
        `/api/annual-plan-applications/${readinessApplicationId}`,
      );
      const json = await res.json();
      return (json?.data ?? json) as AnnualPlanApplicationDetail;
    },
  });

  const qualityHandoffTarget = useMemo<QualityHandoffTarget | null>(() => {
    if (!qualityReadiness?.ready || !qualityReadiness.certificate?.id) {
      return null;
    }

    for (const allocation of qualityReadiness.allocations || []) {
      const quotaPlanId = Number(allocation.quotaPlanId);
      if (!Number.isFinite(quotaPlanId) || quotaPlanId <= 0) continue;
      const sale = salesRows.find((row: any) => {
        const status = String(
          row.approvalStatus ?? row.approval_status ?? "",
        ).toLowerCase();
        const rowQuotaPlanId = Number(row.quotaPlanId ?? row.quota_plan_id);
        return (
          status === "approved" &&
          Number.isFinite(rowQuotaPlanId) &&
          rowQuotaPlanId === quotaPlanId
        );
      });
      const salesPlanId = Number(sale?.id);
      if (!sale || !Number.isFinite(salesPlanId) || salesPlanId <= 0) continue;
      const requestedQuantity = toFiniteNumber(
        allocation.approvedQuantity,
        sale.qtyTotal,
        sale.qty_total,
        sale.qtyExport,
        sale.qty_export,
        sale.qtyDomestic,
        sale.qty_domestic,
      );
      if (requestedQuantity <= 0) continue;
      return {
        certificateId: qualityReadiness.certificate.id,
        allocationId: allocation.id,
        salesPlanId,
        requestedQuantity: formatApiQuantity(requestedQuantity),
      };
    }

    return null;
  }, [qualityReadiness, salesRows]);

  const createQualityInspection = useMutation({
    mutationFn: async (target: QualityHandoffTarget) => {
      const res = await apiRequest("POST", "/api/quality-inspection-requests", {
        certificateId: target.certificateId,
        allocationId: target.allocationId,
        salesPlanId: target.salesPlanId,
        requestedQuantity: target.requestedQuantity,
      });
      const json = await res.json().catch(() => null);
      return json?.data ?? json;
    },
    onSuccess: (data: any) => {
      const createdId =
        data?.request?.id ?? data?.id ?? data?.requestId ?? data?.request_id;
      toast({
        variant: "success",
        description: t(
          "ສ້າງຄຳຮ້ອງກວດຄຸນນະພາບແລ້ວ",
          "Quality inspection request created.",
          lang,
        ),
      });
      if (createdId) {
        setLoc(`/mineral-quality-control?requestId=${encodeURIComponent(createdId)}`);
      } else {
        setLoc("/mineral-quality-control");
      }
    },
    onError: (error: unknown) => {
      toast({
        variant: "destructive",
        description:
          error instanceof Error
            ? error.message
            : t(
                "ບໍ່ສາມາດສ້າງຄຳຮ້ອງກວດຄຸນນະພາບໄດ້",
                "Could not create the quality inspection request.",
                lang,
              ),
      });
    },
  });

  // Extract the full annualPlan blob from any row's remark. The create
  // form writes the same blob to every record in the plan, so the first
  // hit is fine.
  const fullAnnualPlan = useMemo<any>(
    () => parseAnnualPlanFromRemark(salesRows),
    [salesRows],
  );

  const displayName =
    companyRec?.nameLao || companyRec?.nameEnglish || company || "—";
  const displayTin = tin || companyRec?.tin || "";

  const legacyAnnualPlan = useMemo<any>(() => {
    if (fullAnnualPlan) return null;
    return buildLegacyAnnualPlan({
      plans: planRows,
      salesRows,
      companyName: displayName,
      companyTin: displayTin,
      year,
    });
  }, [displayName, displayTin, fullAnnualPlan, planRows, salesRows, year]);

  // Third-tier fallback: applications submitted through the newer
  // annual-plan-applications flow never write a mirrored quota_plans/
  // quota_sales row, so fullAnnualPlan and legacyAnnualPlan both come back
  // empty even though the application (and its allocations) are real. Build
  // the dossier straight from the application detail's own allocations.
  const applicationDetailPlan = useMemo<any>(() => {
    if (fullAnnualPlan || legacyAnnualPlan) return null;
    if (!quotaApplicationDetail?.allocations?.length) return null;
    return buildAnnualPlanFromApplicationDetail({
      allocations: quotaApplicationDetail.allocations,
      companyName: displayName,
      companyTin: displayTin,
      year,
    });
  }, [displayName, displayTin, fullAnnualPlan, legacyAnnualPlan, quotaApplicationDetail, year]);

  const detailPlan = fullAnnualPlan || legacyAnnualPlan || applicationDetailPlan;
  const isLegacyDetailPlan = !fullAnnualPlan && !!legacyAnnualPlan;
  const isApplicationDetailPlan =
    !fullAnnualPlan && !legacyAnnualPlan && !!applicationDetailPlan;
  const annualPlan = fullAnnualPlan;
  // While quota_plans/quota_sales come back empty, keep showing the loading
  // state (instead of a premature "not found") until the application-detail
  // fallback has had a chance to resolve too.
  const dossierLoading =
    salesLoading ||
    plansLoading ||
    (!fullAnnualPlan &&
      !legacyAnnualPlan &&
      Boolean(readinessApplicationId) &&
      quotaApplicationDetailLoading);

  // ── Certificate-issued helpers ──────────────────────────────────────
  const isCertIssued =
    Boolean(quotaApplicationDetail?.application?.currentCertificateId) ||
    qualityReadiness?.certificate?.status === "issued";
  const certNumber =
    qualityReadiness?.certificate?.number ??
    (quotaApplicationDetail?.application?.currentCertificateId ? "—" : null);
  const certIssuedAt = quotaApplicationDetail
    ? latestEvent(quotaApplicationDetail.events, ["certificate_issued"])?.createdAt ?? null
    : null;

  // Effective workflow steps: prefer live steps configured in admin; fall back
  // to the hardcoded company-facing 3-step definition when none are configured.
  const effectiveWorkflowSteps =
    quotaWorkflowSteps.length > 0
      ? quotaWorkflowSteps
      : COMPANY_WORKFLOW_FALLBACK_STEPS;

  // ── Convenience accessors over detailPlan (all default-safe) ───────
  const project = detailPlan?.project || {};
  const budget = detailPlan?.budget || {};
  const mining = detailPlan?.mining || null;
  const production = detailPlan?.production || null;
  const domesticPlan = detailPlan?.sales?.domestic || null;
  const exportPlan = detailPlan?.sales?.export || null;
  const obligations = detailPlan?.obligations || {};
  const staff = detailPlan?.staff || {};
  const salary = detailPlan?.salary || {};

  // ── New-form fullPlan (from annual_plan_revisions.snapshot.fullPlan) ──
  // Applications submitted via CreateAnnualQuotaForm write the complete
  // dossier blob into the revisions snapshot. This is distinct from the
  // legacy remark-based blob and carries salesPlan, heavyMachinery,
  // workforcePlan, and relatedDocuments.
  const newFormFullPlan =
    quotaApplicationDetail?.revisions?.[0]?.snapshot?.fullPlan ?? null;
  const newSalesPlan = newFormFullPlan?.salesPlan ?? null;
  const newHeavyMachinery = newFormFullPlan?.heavyMachinery ?? null;
  const newWorkforcePlan = newFormFullPlan?.workforcePlan ?? null;
  const newRelatedDocuments = newFormFullPlan?.relatedDocuments ?? null;

  // ── Official letter (ໜັງສືອະນຸມັດແຜນໂຄຕ້າ) ──────────────────────────
  //   Merge the domestic + export sub-plans into one per-mineral row so
  //   the letter reads as a single quota table (domestic | export |
  //   total | value), mirroring how SalesDeclarationLetter summarises a
  //   declaration.
  const letterRef = useRef<HTMLDivElement | null>(null);
  const [downloading, setDownloading] = useState(false);

  const letterRows = useMemo<AnnualQuotaLetterRow[]>(() => {
    const map = new Map<string, AnnualQuotaLetterRow>();
    const add = (
      planRows: any[] | undefined,
      kind: "domestic" | "export",
    ) => {
      for (const row of planRows || []) {
        const mineral = row.mineral || "—";
        const unit = row.unit || "";
        const grade = row.grade || "";
        const key = `${mineral}|${unit}|${grade}`;
        const qty = Number(row.total?.qty) || 0;
        const val = Number(row.total?.val) || 0;
        const existing =
          map.get(key) ||
          ({
            mineral,
            unit,
            grade,
            domesticQty: 0,
            exportQty: 0,
            totalQty: 0,
            totalValue: 0,
          } as AnnualQuotaLetterRow);
        if (kind === "domestic")
          existing.domesticQty = (existing.domesticQty || 0) + qty;
        else existing.exportQty = (existing.exportQty || 0) + qty;
        existing.totalQty = (existing.totalQty || 0) + qty;
        existing.totalValue = (existing.totalValue || 0) + val;
        map.set(key, existing);
      }
    };
    add(domesticPlan?.rows, "domestic");
    add(exportPlan?.rows, "export");
    return Array.from(map.values());
  }, [domesticPlan, exportPlan]);

  const letterRecord = useMemo<AnnualQuotaLetterRecord>(() => {
    const minId = salesRows.reduce(
      (m: number, r: any) =>
        Number.isFinite(Number(r.id)) ? Math.min(m, Number(r.id)) : m,
      Number.POSITIVE_INFINITY,
    );
    const docNumber = Number.isFinite(minId)
      ? `QP-${year || project.year || "----"}-${String(minId).padStart(4, "0")}`
      : `QP-${year || project.year || "----"}`;
    const issueDate =
      salesRows
        .map((r: any) => r.createdAt || r.decisionDate)
        .filter(Boolean)
        .sort()[0] || null;
    return {
      docNumber,
      issueDate,
      companyName: displayName,
      companyTin: displayTin || null,
      projectName: project.projectName || null,
      location: project.location || null,
      year: project.year || year || null,
      budgetTotal: budget.total ?? null,
      currency: domesticPlan?.currency || exportPlan?.currency || "LAK",
      annualPlan,
      rows: letterRows,
      totalDomesticQty: letterRows.reduce(
        (s, r) => s + (r.domesticQty || 0),
        0,
      ),
      totalExportQty: letterRows.reduce((s, r) => s + (r.exportQty || 0), 0),
      totalQty: letterRows.reduce((s, r) => s + (r.totalQty || 0), 0),
      totalValue: letterRows.reduce((s, r) => s + (r.totalValue || 0), 0),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salesRows, letterRows, displayName, displayTin, year]);

  const quotaPreviewPages = useMemo<DocumentPreviewPage[]>(
    () => [
      {
        id: "main",
        label: t("ໜ້າຫຼັກ", "Main letter", lang),
        content: (
          <AnnualQuotaLetter record={letterRecord} previewPage="main" />
        ),
      },
      {
        id: "appendix-project",
        label: t("ພາກທີ 1-3", "Sections 1-3", lang),
        content: (
          <AnnualQuotaLetter
            record={letterRecord}
            previewPage="appendixProject"
          />
        ),
      },
      {
        id: "appendix-plan",
        label: t("ພາກທີ 4-6", "Sections 4-6", lang),
        content: (
          <AnnualQuotaLetter
            record={letterRecord}
            previewPage="appendixPlan"
          />
        ),
      },
      {
        id: "appendix-compliance",
        label: t("ພາກທີ 7-9", "Sections 7-9", lang),
        content: (
          <AnnualQuotaLetter
            record={letterRecord}
            previewPage="appendixCompliance"
          />
        ),
      },
    ],
    [lang, letterRecord],
  );

  const handleDownload = async () => {
    const target = letterRef.current;
    if (!target) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(target, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
      });
      const img = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const w = pageW - margin * 2;
      const h = (canvas.height * w) / canvas.width;
      if (h <= pageH - margin * 2) {
        pdf.addImage(img, "PNG", margin, margin, w, h);
      } else {
        const sliceH = ((pageH - margin * 2) * canvas.width) / w;
        let consumed = 0;
        while (consumed < canvas.height) {
          const slice = document.createElement("canvas");
          slice.width = canvas.width;
          slice.height = Math.min(sliceH, canvas.height - consumed);
          const ctx = slice.getContext("2d");
          if (!ctx) break;
          ctx.drawImage(
            canvas,
            0,
            consumed,
            canvas.width,
            slice.height,
            0,
            0,
            canvas.width,
            slice.height,
          );
          const pieceImg = slice.toDataURL("image/png");
          const pieceH = (slice.height * w) / canvas.width;
          if (consumed > 0) pdf.addPage();
          pdf.addImage(pieceImg, "PNG", margin, margin, w, pieceH);
          consumed += slice.height;
        }
      }
      pdf.save(`${letterRecord.docNumber || "annual-quota"}.pdf`);
    } catch (err) {
      console.warn("[QuotaFullDetailPage] download failed", err);
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    const target = letterRef.current;
    if (!target) return;
    const popup = window.open("", "_blank", "width=900,height=1100");
    if (!popup) return;
    let stylesHtml = "";
    for (const styleSheet of Array.from(document.styleSheets)) {
      try {
        if (styleSheet.href) {
          stylesHtml += `<link rel="stylesheet" href="${styleSheet.href}">`;
        } else {
          stylesHtml += "<style>";
          for (const rule of Array.from(styleSheet.cssRules)) {
            stylesHtml += rule.cssText;
          }
          stylesHtml += "</style>";
        }
      } catch {
        if (styleSheet.href) {
          stylesHtml += `<link rel="stylesheet" href="${styleSheet.href}">`;
        }
      }
    }
    popup.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8">
      <title>${letterRecord.docNumber || ""}</title>
      ${stylesHtml}
      <style>@page { size: A4; margin: 10mm; } body { background: #fff; margin: 0; } .mts-printable-doc { width: 190mm !important; max-width: 190mm !important; margin: 0 auto !important; box-shadow: none !important; } .mts-doc-page-break { break-before: page; page-break-before: always; } table, tr, td, th { break-inside: avoid; page-break-inside: avoid; }</style>
    </head><body>${target.outerHTML}</body></html>`);
    popup.document.close();
    setTimeout(() => popup.print(), 300);
  };

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      {/* Sticky header (no Edit/Delete buttons, no tab strip) */}
      <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span className="cursor-pointer hover:text-[#4f46e5]" onClick={back}>
            {t("ໜ້າຫຼັກ", "Home", lang)}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="cursor-pointer hover:text-[#4f46e5]" onClick={back}>
            {t("ໂຄຕ້າປະຈຳປີ", "Annual Quota", lang)}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {t("ລາຍລະອຽດໂຄຕ້າ", "Quota Detail", lang)}
          </span>
        </nav>
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={back}
            className="size-9 shrink-0 rounded-lg border border-[#e2e8f0] bg-white flex items-center justify-center hover:bg-[#f8fafc] text-[#475569] transition-colors"
            aria-label={t("ກັບຄືນ", "Back", lang)}
          >
            <ChevronLeftIcon className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-[#1e293b] truncate">
              {displayName}
            </h1>
            <div className="text-xs text-[#64748b] flex items-center gap-2 flex-wrap">
              {displayTin && (
                <span className="font-mono">TIN: {displayTin}</span>
              )}
              {year && (
                <span className="inline-flex items-center gap-1">
                  <CalendarRangeIcon className="w-3.5 h-3.5" /> {year}
                </span>
              )}
            </div>
          </div>
          {/* Document actions — Print + Download the official
              ໜັງສືອະນຸມັດແຜນໂຄຕ້າ letter (only once the plan loaded). */}
          {fullAnnualPlan && (
            <div className="ml-auto flex items-center gap-2 shrink-0">
              <button
                onClick={handlePrint}
                className="h-9 gap-2 inline-flex items-center px-3 rounded-lg border border-[#e2e8f0] text-[#64748b] bg-white hover:bg-[#f8fafc] hover:text-[#4f46e5] hover:border-[#4f46e5] text-xs font-medium transition-colors"
                data-testid="btn-quota-print"
              >
                <PrinterIcon className="size-4" />
                {t("ພິມ", "Print", lang)}
              </button>
              <button
                onClick={handleDownload}
                disabled={downloading}
                className="h-9 gap-2 inline-flex items-center px-3 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-medium shadow-sm disabled:opacity-60"
                data-testid="btn-quota-download"
              >
                <DownloadIcon className="size-4" />
                {downloading
                  ? t("ກຳລັງດາວໂຫລດ...", "Downloading...", lang)
                  : t("ດາວໂຫລດ PDF", "Download PDF", lang)}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Body — 9 read-only FormSection cards mirroring CreateAnnualQuotaForm */}
      <div className="px-6 py-5 w-full">
      <div className="flex flex-col lg:flex-row gap-6 items-start">
      <div className="flex-1 min-w-0 space-y-5">
        {dossierLoading ? (
          <div className="py-16 text-center text-sm text-[#94a3b8]">
            {t("ກຳລັງໂຫຼດ...", "Loading...", lang)}
          </div>
        ) : !detailPlan ? (
          <div className="py-16 text-center text-sm text-[#94a3b8] rounded-2xl border border-dashed border-[#e2e8f0] bg-white">
            {t(
              "ບໍ່ພົບແຜນປະຈຳປີຂອງບໍລິສັດນີ້ສຳລັບປີ " + year,
              "No annual plan found for this company in " + year,
              lang,
            )}
          </div>
        ) : (
          <>
            {/* ── Official letter (ໜັງສືອະນຸມັດແຜນໂຄຕ້າ) preview ──
                Sits above the dossier sections, mirroring the
                /sales-declaration/:id layout (document on top, input-data
                summary below). Wrapped in a ref for PDF / print capture. */}
            {fullAnnualPlan && (
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-2xl overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center shrink-0">
                      <FileTextIcon className="size-4 text-[#4f46e5]" />
                    </span>
                    <h3 className="font-bold text-[#202020] dark:text-white text-base truncate">
                      {t(
                        "ໜັງສືອະນຸມັດແຜນໂຄຕ້າການຈຳໜ່າຍແຮ່ທາດ",
                        "Annual Mineral Quota Approval",
                        lang,
                      )}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {qualityHandoffTarget && (
                      <Button
                        type="button"
                        size="sm"
                        data-testid="button-send-quality-inspection"
                        className="h-8 gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                        disabled={createQualityInspection.isPending}
                        onClick={() =>
                          createQualityInspection.mutate(qualityHandoffTarget)
                        }
                      >
                        <SendIcon className="size-3.5" />
                        {t(
                          "ສົ່ງກວດຄຸນນະພາບ",
                          "Send for quality inspection",
                          lang,
                        )}
                      </Button>
                    )}
                    <button
                      onClick={handlePrint}
                      className="size-8 inline-flex items-center justify-center rounded-lg border border-[#e2e8f0] text-[#64748b] hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors"
                      title={t("ເປີດໜ້າເຕັມ", "Open full page", lang)}
                    >
                      <MaximizeIcon className="size-4" />
                    </button>
                  </div>
                </div>
                <div className="relative px-4 sm:px-8 py-6 bg-[#f1f5f9] dark:bg-[#0f111a]">
                  <div
                    aria-hidden="true"
                    className="fixed left-[-10000px] top-0 pointer-events-none bg-white"
                  >
                    <div ref={letterRef} className="bg-white">
                      <AnnualQuotaLetter record={letterRecord} />
                    </div>
                  </div>
                  <DocumentPreviewPager
                    pages={quotaPreviewPages}
                    pageLabel={t("ໜ້າ", "Page", lang)}
                    previousLabel={t("ກ່ອນໜ້າ", "Previous", lang)}
                    nextLabel={t("ຖັດໄປ", "Next", lang)}
                  />
                </div>
              </div>
            )}

            {isLegacyDetailPlan && (
              <div
                className="rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-xs text-[#92400e]"
                data-testid="quota-detail-legacy-fallback"
              >
                {t(
                  "ພົບຂໍ້ມູນໂຄຕ້າເກົ່າຂອງບໍລິສັດນີ້ ແຕ່ບໍ່ມີແບບຟອມ annualPlan ເຕັມ; ລະບົບຈຶ່ງສະແດງຂໍ້ມູນໂຄຕ້າຫຼັກຈາກ quota records.",
                  "Legacy quota records were found for this company, but the full annualPlan form blob is missing; this page is showing the available quota record details.",
                  lang,
                )}
              </div>
            )}

            {isApplicationDetailPlan && (
              <div
                className="rounded-xl border border-[#bfdbfe] bg-[#eff6ff] px-4 py-3 text-xs text-[#1e40af]"
                data-testid="quota-detail-application-fallback"
              >
                {t(
                  "ແຜນນີ້ຖືກສ້າງຜ່ານແບບຟອມຂໍໂຄຕ້າແບບຫຍໍ້ (ບໍ່ມີແບບຟອມລາຍລະອຽດເຕັມ); ລະບົບຈຶ່ງສະແດງສະເພາະຂໍ້ມູນແຮ່ທາດ ແລະ ປະລິມານທີ່ຂໍ.",
                  "This plan was submitted through the lightweight quota request form (no full dossier form); only the requested mineral and quantity are shown.",
                  lang,
                )}
              </div>
            )}

            {/* ── ເອກະສານໃບຢັ້ງຢືນ — appears above §1 when certificate is issued ── */}
            {isCertIssued && (
              <div className="rounded-2xl border border-[#a7f3d0] bg-[#f0fdf4] p-5">
                <div className="flex items-center gap-3 mb-3">
                  <div className="size-9 rounded-xl bg-[#dcfce7] flex items-center justify-center shrink-0">
                    <svg
                      className="size-5 text-[#059669]"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="8" r="6" />
                      <path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-[#065f46] text-sm">
                      {t("ໃບຢັ້ງຢືນໂຄຕ້າ — ອອກແລ້ວ", "Quota Certificate — Issued", lang)}
                    </h3>
                    <p className="text-[11px] text-[#059669] mt-0.5">
                      {t(
                        "ແຜນໂຄຕ້າປະຈຳປີໄດ້ຮັບການອະນຸມັດ ແລະ ໃບຢັ້ງຢືນໄດ້ຖືກອອກແລ້ວ",
                        "Annual quota plan approved and certificate issued",
                        lang,
                      )}
                    </p>
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#dcfce7] text-[#16a34a] shrink-0">
                    {t("ອອກແລ້ວ", "Issued", lang)}
                  </span>
                </div>
                {(certNumber || certIssuedAt) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#a7f3d0]">
                    {certNumber && (
                      <div>
                        <div className="text-[10px] text-[#059669] font-medium mb-0.5">
                          {t("ເລກທີໃບຢັ້ງຢືນ", "Certificate No.", lang)}
                        </div>
                        <div className="text-sm font-bold text-[#065f46] font-mono">
                          {certNumber}
                        </div>
                      </div>
                    )}
                    {certIssuedAt && (
                      <div>
                        <div className="text-[10px] text-[#059669] font-medium mb-0.5">
                          {t("ວັນທີອອກ", "Issued on", lang)}
                        </div>
                        <div className="text-xs font-semibold text-[#065f46]">
                          {formatLaoDateTime(certIssuedAt)}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* §1 Project Details */}
            <FormSection
              tone="indigo"
              icon={FileTextIcon}
              title={t("ພາກທີ 1: ລາຍລະອຽດໂຄງການ", "§1 Project Details", lang)}
              subtitle={t(
                "ໂຄງການສຳປະທານ ແລະ ບໍລິສັດເຈົ້າຂອງ",
                "Concession project and owner",
                lang,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={t("ບໍລິສັດ", "Company", lang)}>
                  {project.company || displayName}
                </Field>
                <Field label={t("ໂຄງການ", "Project", lang)}>
                  {project.projectName || "—"}
                </Field>
                <Field label={t("ສະຖານທີ່", "Location", lang)}>
                  {project.location || "—"}
                </Field>
                <Field label={t("ເນື້ອທີ່", "Area", lang)}>
                  {project.area ? fmt(Number(project.area)) : "—"}
                </Field>
                <Field label={t("ປະເພດວິສາຫະກິດ", "Enterprise type", lang)}>
                  {project.enterpriseType || "—"}
                </Field>
                <Field label={t("ສ່ວນແບ່ງ (%)", "Share (%)", lang)}>
                  {project.sharePercent || "—"}
                </Field>
                <Field label={t("ປະເທດ", "Country", lang)}>
                  {project.country || "—"}
                </Field>
                <Field
                  label={t("ມູນຄ່າການລົງທຶນ", "Investment cost", lang)}
                >
                  {project.investmentCost
                    ? fmt(Number(project.investmentCost))
                    : "—"}
                </Field>
              </div>
            </FormSection>

            {/* §2 Sales Plan */}
            <FormSection
              tone="sky"
              icon={TrendingUpIcon}
              title={t("ພາກທີ 2: ແຜນການຈຳໜ່າຍ", "§2 Sales Plan", lang)}
              subtitle={t(
                "ແຜນຈຳໜ່າຍແຮ່ທາດປະຈຳປີ ແຍກຕາມງວດ",
                "Annual mineral sales plan broken down by period",
                lang,
              )}
            >
              {newSalesPlan ? (
                <NewSalesPlanTable plan={newSalesPlan} lang={lang} />
              ) : (
                <div className="space-y-5">
                  <div>
                    <div className="flex items-center gap-1.5 mb-3 text-[#0284c7] font-semibold text-xs">
                      <HomeIcon className="w-4 h-4" />
                      {t("ແຜນຂາຍພາຍໃນ", "Domestic Plan", lang)}
                    </div>
                    <PlanMatrix
                      plan={domesticPlan}
                      lang={lang}
                      isLo={isLo}
                      partyLabel={t("ຈຳໜ່າຍໃຫ້ບໍລິສັດ", "Sell to company", lang)}
                    />
                  </div>
                  <div className="border-t border-dashed border-[#e2e8f0] pt-5">
                    <div className="flex items-center gap-1.5 mb-3 text-[#d97706] font-semibold text-xs">
                      <PlaneIcon className="w-4 h-4" />
                      {t("ແຜນສົ່ງອອກ", "Export Plan", lang)}
                    </div>
                    <PlanMatrix
                      plan={exportPlan}
                      lang={lang}
                      isLo={isLo}
                      partyLabel={t("ສົ່ງອອກໄປປະເທດ", "Export to country", lang)}
                    />
                  </div>
                </div>
              )}
            </FormSection>

            {/* §3 Heavy Machinery */}
            <FormSection
              tone="amber"
              icon={PickaxeIcon}
              title={t(
                "ພາກທີ 3: ເຄື່ອງຈັກໜັກ",
                "§3 Heavy Machinery",
                lang,
              )}
              subtitle={t(
                "ລາຍການເຄື່ອງຈັກ ແລະ ອຸປະກອນທີ່ໃຊ້ໃນການຂຸດຄົ້ນ",
                "Machinery and equipment used in mining operations",
                lang,
              )}
            >
              <HeavyMachineryTable rows={newHeavyMachinery} lang={lang} />
            </FormSection>

            {/* §4 Workforce Plan */}
            <FormSection
              tone="slate"
              icon={ListChecksIcon}
              title={t(
                "ພາກທີ 4: ແຜນການໃຊ້ແຮງງານ",
                "§4 Workforce Plan",
                lang,
              )}
              subtitle={t(
                "ລາຍລະອຽດພະນັກງານ ແລະ ຄ່າຈ້າງ",
                "Employee details and salary information",
                lang,
              )}
            >
              <WorkforcePlanTable rows={newWorkforcePlan} lang={lang} />
            </FormSection>

            {/* §5 Related Documents */}
            <FormSection
              tone="indigo"
              icon={FileTextIcon}
              title={t(
                "ພາກທີ 5: ເອກະສານທີ່ກ່ຽວຂ້ອງ",
                "§5 Related Documents",
                lang,
              )}
              subtitle={t(
                "ໄຟລ໌ເອກະສານທີ່ຊ່ວຍໃນການຂໍໂຄຕ້າ",
                "Supporting documents submitted with the application",
                lang,
              )}
            >
              <RelatedDocumentsList docs={newRelatedDocuments} lang={lang} />
            </FormSection>
          </>
        )}
      </div>

      {/* ── ການຕິດຕາມ Workflow — right rail, only once there's a plan
          to show approval progress for. ── */}
      {!dossierLoading && detailPlan && (
        <div className="w-full lg:w-[380px] shrink-0 lg:sticky lg:top-[170px]">
          <QuotaWorkflowTrackingPanel
            lang={lang}
            steps={effectiveWorkflowSteps}
            detail={quotaApplicationDetail}
            loading={
              quotaWorkflowStepsLoading ||
              (Boolean(readinessApplicationId) && quotaApplicationDetailLoading)
            }
          />
        </div>
      )}
      </div>
      </div>
    </div>
  );
}

/* ─── FormSection card (mirrors CreateAnnualQuotaForm) ───────────────── */

type SectionTone =
  | "indigo"
  | "emerald"
  | "amber"
  | "violet"
  | "cyan"
  | "sky"
  | "rose"
  | "slate";

const SECTION_TONES: Record<
  SectionTone,
  { bg: string; border: string; icon: string }
> = {
  indigo: { bg: "bg-[#eef2ff]", border: "border-[#deddff]", icon: "text-[#4f46e5]" },
  emerald: { bg: "bg-[#ecfdf5]", border: "border-[#a7f3d0]", icon: "text-[#059669]" },
  amber: { bg: "bg-[#fffbeb]", border: "border-[#fde68a]", icon: "text-[#d97706]" },
  violet: { bg: "bg-[#f5f3ff]", border: "border-[#ddd6fe]", icon: "text-[#7c3aed]" },
  cyan: { bg: "bg-[#ecfeff]", border: "border-[#a5f3fc]", icon: "text-[#0891b2]" },
  sky: { bg: "bg-[#eff6ff]", border: "border-[#bfdbfe]", icon: "text-[#2563eb]" },
  rose: { bg: "bg-[#fff1f2]", border: "border-[#fecdd3]", icon: "text-[#e11d48]" },
  slate: { bg: "bg-[#f1f5f9]", border: "border-[#cbd5e1]", icon: "text-[#475569]" },
};

function FormSection({
  icon: Icon,
  title,
  subtitle,
  tone = "indigo",
  children,
}: {
  icon: any;
  title: string;
  subtitle?: string;
  tone?: SectionTone;
  children: React.ReactNode;
}) {
  const palette = SECTION_TONES[tone];
  return (
    <section
      className={`bg-white rounded-2xl border ${palette.border} p-5 sm:p-6`}
    >
      <header className="flex items-start gap-3 mb-4">
        <div
          className={`size-9 rounded-xl ${palette.bg} flex items-center justify-center shrink-0`}
        >
          <Icon className={`size-5 ${palette.icon}`} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold text-[#1e293b]">{title}</h2>
          {subtitle && (
            <p className="text-[11px] text-[#94a3b8] mt-0.5">{subtitle}</p>
          )}
        </div>
      </header>
      {children}
    </section>
  );
}

/* ─── Read-only field ──────────────────────────────────────────────── */

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const isEmpty =
    children === "—" || children === "" || children == null;
  return (
    <div>
      <p className="text-xs font-semibold text-[#64748b] mb-1">{label}</p>
      <div
        className={`min-h-[40px] w-full px-3 py-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] text-sm tabular-nums ${
          isEmpty ? "text-[#cbd5e1]" : "text-[#1e293b]"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

function EmptyHint({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] py-8 text-center text-xs text-[#94a3b8]">
      {text}
    </div>
  );
}

/* ─── PlanMatrix (read-only) ───────────────────────────────────────── */

const CCY_SHORT: Record<string, string> = {
  LAK: "ກີບ",
  THB: "ບາດ",
  USD: "USD",
  CNY: "ຢວນ",
};

interface PlanShape {
  currency?: string;
  periods?: string[];
  rows?: Array<{
    mineral?: string;
    unit?: string;
    party?: string;
    grade?: string;
    total?: { qty?: number; val?: number };
    byPeriod?: Array<{ period?: string; qty?: string; val?: string }>;
  }>;
}

function PlanMatrix({
  plan,
  lang,
  isLo: _isLo,
  partyLabel,
}: {
  plan: PlanShape | null;
  lang: Lang;
  isLo: boolean;
  partyLabel?: string;
}) {
  if (!plan || !Array.isArray(plan.rows) || plan.rows.length === 0) {
    return (
      <EmptyHint text={t("ບໍ່ມີຂໍ້ມູນແຜນ", "No plan data", lang)} />
    );
  }
  const periods = plan.periods || [];
  const ccyLabel = CCY_SHORT[plan.currency || "LAK"] || plan.currency || "";
  const showParty = !!partyLabel;
  return (
    <div className="overflow-x-auto rounded-xl border border-[#e2e8f0]">
      <table className="border-collapse text-xs min-w-max w-full">
        <thead>
          <tr className="bg-[#fafbfd]">
            <th
              rowSpan={2}
              className="sticky left-0 z-10 bg-[#fafbfd] px-3 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b] text-left min-w-[160px]"
            >
              {t("ຊະນິດແຮ່", "Mineral", lang)}
            </th>
            <th
              rowSpan={2}
              className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]"
            >
              {t("ໜ່ວຍ", "Unit", lang)}
            </th>
            {showParty && (
              <th
                rowSpan={2}
                className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]"
              >
                {partyLabel}
              </th>
            )}
            <th
              rowSpan={2}
              className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]"
            >
              {t("ຄຸນນະພາບ", "Grade", lang)}
            </th>
            <th
              colSpan={2}
              className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold bg-[#eef2ff] text-[#4f46e5]"
            >
              {t("ລວມ / Total", "Total", lang)}
            </th>
            {periods.map((p, i) => (
              <th
                key={`${p}-${i}`}
                colSpan={2}
                className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]"
              >
                {p}
              </th>
            ))}
          </tr>
          <tr className="bg-[#fafbfd] text-[11px] text-[#64748b]">
            <th className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium bg-[#eef2ff]">
              {t("ຈຳນວນ", "Qty", lang)}
            </th>
            <th className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium bg-[#eef2ff]">
              {t("ມູນຄ່າ", "Value", lang)} ({ccyLabel})
            </th>
            {periods.flatMap((p, i) => [
              <th
                key={`qty-${p}-${i}`}
                className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium"
              >
                {t("ຈຳນວນ", "Qty", lang)}
              </th>,
              <th
                key={`val-${p}-${i}`}
                className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium"
              >
                {t("ມູນຄ່າ", "Value", lang)} ({ccyLabel})
              </th>,
            ])}
          </tr>
        </thead>
        <tbody>
          {plan.rows.map((row, i) => {
            const byPeriod = Array.isArray(row.byPeriod) ? row.byPeriod : [];
            return (
              <tr key={i} className={i % 2 === 1 ? "bg-[#f8fafc]/50" : ""}>
                <td className="sticky left-0 bg-inherit px-3 py-2 border-b border-r border-[#eef0f5] text-[#1e293b] font-medium">
                  {row.mineral || "—"}
                </td>
                <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-[#1e293b]">
                  {row.unit || "—"}
                </td>
                {showParty && (
                  <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-[#1e293b]">
                    {row.party || "—"}
                  </td>
                )}
                <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-[#1e293b]">
                  {row.grade || "—"}
                </td>
                <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-right tabular-nums font-semibold text-[#4f46e5] bg-[#eef2ff]/40">
                  {fmt(Number(row.total?.qty) || 0)}
                </td>
                <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-right tabular-nums font-semibold text-[#4f46e5] bg-[#eef2ff]/40">
                  {fmt(Number(row.total?.val) || 0)}
                </td>
                {periods.flatMap((_p, pi) => {
                  const cell = byPeriod[pi] || { qty: "", val: "" };
                  return [
                    <td
                      key={`cqty-${i}-${pi}`}
                      className="px-2 py-2 border-b border-r border-[#eef0f5] text-right tabular-nums text-[#1e293b]"
                    >
                      {cell.qty ? fmt(Number(cell.qty)) : "—"}
                    </td>,
                    <td
                      key={`cval-${i}-${pi}`}
                      className="px-2 py-2 border-b border-r border-[#eef0f5] text-right tabular-nums text-[#1e293b]"
                    >
                      {cell.val ? fmt(Number(cell.val)) : "—"}
                    </td>,
                  ];
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ─── New-form sub-components ───────────────────────────────────────── */

/* NewSalesPlanTable — reads salesPlan from the revision snapshot */
function NewSalesPlanTable({
  plan,
  lang,
}: {
  plan: NonNullable<NonNullable<ApplicationRevisionSnapshot["fullPlan"]>["salesPlan"]>;
  lang: Lang;
}) {
  const rows = plan.rows ?? [];
  const periods = plan.periods ?? [];
  const ccyLabel = CCY_SHORT[plan.currency ?? "LAK"] ?? plan.currency ?? "";
  if (rows.length === 0) {
    return <EmptyHint text={t("ບໍ່ມີຂໍ້ມູນແຜນຈຳໜ່າຍ", "No sales plan data", lang)} />;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-[#e2e8f0]">
      <table className="border-collapse text-xs min-w-max w-full">
        <thead>
          <tr className="bg-[#fafbfd]">
            <th rowSpan={2} className="sticky left-0 z-10 bg-[#fafbfd] px-3 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b] text-left min-w-[160px]">
              {t("ຊະນິດແຮ່", "Mineral", lang)}
            </th>
            <th rowSpan={2} className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]">
              {t("ໜ່ວຍ", "Unit", lang)}
            </th>
            <th rowSpan={2} className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]">
              {t("ປາຍທາງ", "Dest.", lang)}
            </th>
            <th colSpan={2} className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold bg-[#eef2ff] text-[#4f46e5]">
              {t("ລວມ / Total", "Total", lang)}
            </th>
            {periods.map((p, i) => (
              <th key={`${p}-${i}`} colSpan={2} className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]">
                {p}
              </th>
            ))}
          </tr>
          <tr className="bg-[#fafbfd] text-[11px] text-[#64748b]">
            <th className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium bg-[#eef2ff]">
              {t("ຈຳນວນ", "Qty", lang)}
            </th>
            <th className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium bg-[#eef2ff]">
              {t("ມູນຄ່າ", "Value", lang)} ({ccyLabel})
            </th>
            {periods.flatMap((p, i) => [
              <th key={`qty-${p}-${i}`} className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium">
                {t("ຈຳນວນ", "Qty", lang)}
              </th>,
              <th key={`val-${p}-${i}`} className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium">
                {t("ມູນຄ່າ", "Value", lang)} ({ccyLabel})
              </th>,
            ])}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const byPeriod = Array.isArray(row.byPeriod) ? row.byPeriod : [];
            return (
              <tr key={i} className={i % 2 === 1 ? "bg-[#f8fafc]/50" : ""}>
                <td className="sticky left-0 bg-inherit px-3 py-2 border-b border-r border-[#eef0f5] text-[#1e293b] font-medium">
                  {row.mineral || "—"}
                </td>
                <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-[#1e293b]">
                  {row.unit || "—"}
                </td>
                <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-[#475569]">
                  {(byPeriod[0] as any)?.dest || row.party || "—"}
                </td>
                <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-right tabular-nums font-semibold text-[#4f46e5] bg-[#eef2ff]/40">
                  {fmt(Number(row.total?.qty) || 0)}
                </td>
                <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-right tabular-nums font-semibold text-[#4f46e5] bg-[#eef2ff]/40">
                  {fmt(Number(row.total?.val) || 0)}
                </td>
                {periods.flatMap((_p, pi) => {
                  const cell = byPeriod[pi] || { qty: "", val: "" };
                  return [
                    <td key={`cqty-${i}-${pi}`} className="px-2 py-2 border-b border-r border-[#eef0f5] text-right tabular-nums text-[#1e293b]">
                      {cell.qty ? fmt(Number(cell.qty)) : "—"}
                    </td>,
                    <td key={`cval-${i}-${pi}`} className="px-2 py-2 border-b border-r border-[#eef0f5] text-right tabular-nums text-[#1e293b]">
                      {cell.val ? fmt(Number(cell.val)) : "—"}
                    </td>,
                  ];
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* HeavyMachineryTable — reads heavyMachinery from the revision snapshot */
function HeavyMachineryTable({
  rows,
  lang,
}: {
  rows: NonNullable<NonNullable<ApplicationRevisionSnapshot["fullPlan"]>["heavyMachinery"]> | null;
  lang: Lang;
}) {
  if (!rows || rows.length === 0) {
    return <EmptyHint text={t("ບໍ່ມີຂໍ້ມູນເຄື່ອງຈັກ", "No machinery data", lang)} />;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-[#e2e8f0]">
      <table className="w-full text-xs">
        <thead className="bg-[#fafbfd]">
          <tr>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium w-8">#</th>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium">{t("ປະເພດເຄື່ອງຈັກ", "Machine Type", lang)}</th>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium">{t("ຍີ່ຫໍ້ / ຮຸ່ນ", "Brand / Model", lang)}</th>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium">{t("ທະບຽນ", "Reg. No.", lang)}</th>
            <th className="text-right py-2 px-3 text-[#64748b] font-medium">{t("ກຳລັງ", "Capacity", lang)}</th>
            <th className="text-right py-2 px-3 text-[#64748b] font-medium">{t("ຈຳນວນ", "Qty", lang)}</th>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium">{t("ສະຖານທີ່ປະຕິບັດງານ", "Work Site", lang)}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id ?? i} className={`border-t border-[#f1f5f9] ${i % 2 === 1 ? "bg-[#f8fafc]/50" : ""}`}>
              <td className="py-1.5 px-3 text-[#94a3b8]">{i + 1}</td>
              <td className="py-1.5 px-3 text-[#1e293b] font-medium">{row.machineType || "—"}</td>
              <td className="py-1.5 px-3 text-[#1e293b]">{row.brandModel || "—"}</td>
              <td className="py-1.5 px-3 font-mono text-[#475569]">{row.registrationNo || "—"}</td>
              <td className="py-1.5 px-3 text-right tabular-nums text-[#1e293b]">{row.capacity || "—"}</td>
              <td className="py-1.5 px-3 text-right tabular-nums text-[#1e293b]">{row.quantity != null ? String(row.quantity) : "—"}</td>
              <td className="py-1.5 px-3 text-[#475569]">{row.workSite || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* WorkforcePlanTable — reads workforcePlan from the revision snapshot */
function WorkforcePlanTable({
  rows,
  lang,
}: {
  rows: NonNullable<NonNullable<ApplicationRevisionSnapshot["fullPlan"]>["workforcePlan"]> | null;
  lang: Lang;
}) {
  if (!rows || rows.length === 0) {
    return <EmptyHint text={t("ບໍ່ມີຂໍ້ມູນແຮງງານ", "No workforce data", lang)} />;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-[#e2e8f0]">
      <table className="w-full text-xs">
        <thead className="bg-[#fafbfd]">
          <tr>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium w-8">#</th>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium">{t("ລະຫັດ", "Code", lang)}</th>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium">{t("ຊື່ພະນັກງານ", "Name", lang)}</th>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium">{t("ໝວດ", "Category", lang)}</th>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium">{t("ສັນຊາດ", "Nationality", lang)}</th>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium">{t("ຕຳແໜ່ງ", "Position", lang)}</th>
            <th className="text-right py-2 px-3 text-[#64748b] font-medium">{t("ເງິນເດືອນ", "Salary", lang)}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.employeeId ?? i} className={`border-t border-[#f1f5f9] ${i % 2 === 1 ? "bg-[#f8fafc]/50" : ""}`}>
              <td className="py-1.5 px-3 text-[#94a3b8]">{i + 1}</td>
              <td className="py-1.5 px-3 font-mono text-[#475569]">{row.employeeCode || "—"}</td>
              <td className="py-1.5 px-3 text-[#1e293b] font-medium">{row.employeeName || "—"}</td>
              <td className="py-1.5 px-3 text-[#475569]">{row.category || "—"}</td>
              <td className="py-1.5 px-3 text-[#475569]">{row.nationality || "—"}</td>
              <td className="py-1.5 px-3 text-[#1e293b]">{row.position || row.role || "—"}</td>
              <td className="py-1.5 px-3 text-right tabular-nums text-[#1e293b]">
                {row.monthlySalary != null
                  ? `${fmt(Number(row.monthlySalary))} ${row.currency || "LAK"}`
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* RelatedDocumentsList — read-only file list (keeps the original document-list style) */
function RelatedDocumentsList({
  docs,
  lang,
}: {
  docs: NonNullable<NonNullable<ApplicationRevisionSnapshot["fullPlan"]>["relatedDocuments"]> | null;
  lang: Lang;
}) {
  if (!docs || docs.length === 0) {
    return <EmptyHint text={t("ບໍ່ມີເອກະສານຄັດຕິດ", "No documents attached", lang)} />;
  }
  const fmtSize = (bytes?: number) => {
    if (!bytes) return "";
    if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`;
    if (bytes >= 1_024) return `${(bytes / 1_024).toFixed(0)} KB`;
    return `${bytes} B`;
  };
  return (
    <div className="space-y-2">
      {docs.map((doc, i) => (
        <div
          key={doc.id ?? i}
          className="flex items-center gap-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] px-4 py-3"
        >
          <FileTextIcon className="size-4 text-[#4f46e5] shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-[#1e293b] truncate">
              {doc.name || `Document ${i + 1}`}
            </p>
            {doc.size && (
              <p className="text-[11px] text-[#94a3b8]">{fmtSize(doc.size)}</p>
            )}
          </div>
          {doc.url && (
            <a
              href={doc.url}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center gap-1 text-[11px] text-[#4f46e5] hover:text-[#4338ca] font-medium"
            >
              {t("ເປີດ", "Open", lang)}
              <ExternalLinkIcon className="size-3" />
            </a>
          )}
        </div>
      ))}
    </div>
  );
}

/* ─── (legacy) Obligations table — kept for reference only ─────────── */

const OBLIGATION_ROWS: { key: string; lo: string; en: string }[] = [
  { key: "landRent", lo: "ຄ່າເຊົ່າທີ່ດິນ", en: "Land rent" },
  { key: "royalty", lo: "ຄ່າຊັບພະຍາກອນ", en: "Royalty" },
  { key: "vat", lo: "ອາກອນມູນຄ່າເພີ່ມ", en: "VAT" },
  { key: "corpTax", lo: "ອາກອນກຳໄລນິຕິບຸກຄົນ", en: "Corporate tax" },
  { key: "personTax", lo: "ອາກອນລາຍໄດ້ຈາກເງິນເດືອນ", en: "Personnel income tax" },
  { key: "dividend", lo: "ເງິນປັນຜົນ", en: "Dividend" },
  { key: "dividendTax", lo: "ອາກອນເງິນປັນຜົນ", en: "Dividend Tax" },
  { key: "profitTax", lo: "ອາກອນກຳໄລ", en: "Profit tax" },
  { key: "vatExploit", lo: "ຄ່າອາກອນມູນຄ່າເພີ່ມຂອງຂຸດຄົ້ນ", en: "VAT on Exploitation" },
  { key: "transportTax", lo: "ອາກອນຂົນສົ່ງ", en: "Transport tax" },
  { key: "exportDuty", lo: "ພາສີສົ່ງອອກ", en: "Export duty" },
  { key: "contractTax", lo: "ອັນຕະໂມງເໝົາ", en: "Contract tax" },
  { key: "other", lo: "ການໃຊ້ຈ່າຍອື່ນໆ", en: "Other expenses" },
  { key: "trainingFund", lo: "ກອງທຶນຝຶກອົບຮົມ", en: "Training Fund" },
  { key: "pmFund", lo: "ກອງທຶນຄຸ້ມຄອງໂຄງການ", en: "Project Management Fund" },
  { key: "socialFund", lo: "ກອງທຶນພັດທະນາສັງຄົມ", en: "Social Development Fund" },
  { key: "envFund", lo: "ກອງທຶນປົກປັກຮັກສາສິ່ງແວດລ້ອມ", en: "Environment Protection Fund" },
  { key: "communityFund", lo: "ກອງທຶນພັດທະນາຊຸມຊົນ", en: "Community Development Fund" },
];

function ObligationsTable({
  obligations,
  lang,
}: {
  obligations: Record<string, { amount?: string; currency?: string; rateToLak?: number }>;
  lang: Lang;
}) {
  const hasAny = OBLIGATION_ROWS.some(
    (o) => obligations?.[o.key]?.amount,
  );
  if (!hasAny) {
    return <EmptyHint text={t("ບໍ່ມີຂໍ້ມູນພັນທະ", "No obligations data", lang)} />;
  }
  let grandTotal = 0;
  return (
    <div className="overflow-x-auto rounded-xl border border-[#e2e8f0]">
      <table className="w-full text-xs">
        <thead className="bg-[#f8fafc]">
          <tr>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium">
              {t("ປະເພດພັນທະ", "Item", lang)}
            </th>
            <th className="text-right py-2 px-3 text-[#64748b] font-medium">
              {t("ຈຳນວນເງິນ", "Amount", lang)}
            </th>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium w-[100px]">
              {t("ສະກຸນເງິນ", "Currency", lang)}
            </th>
            <th className="text-right py-2 px-3 text-[#64748b] font-medium">
              {t("ເທົ່າກັບ (LAK)", "Equivalent (LAK)", lang)}
            </th>
          </tr>
        </thead>
        <tbody>
          {OBLIGATION_ROWS.map((o, i) => {
            const cell = obligations?.[o.key];
            const amount = Number(cell?.amount || 0);
            const rate = Number(cell?.rateToLak || 1);
            const lakEq = amount * rate;
            grandTotal += lakEq;
            return (
              <tr
                key={o.key}
                className={`border-t border-[#f1f5f9] ${i % 2 === 1 ? "bg-[#f8fafc]/50" : ""}`}
              >
                <td className="py-1.5 px-3 text-[#1e293b]">
                  {t(o.lo, o.en, lang)}
                </td>
                <td className="py-1.5 px-3 text-right tabular-nums text-[#1e293b]">
                  {cell?.amount ? fmt(amount) : "—"}
                </td>
                <td className="py-1.5 px-3 text-[#475569]">
                  {cell?.currency || "—"}
                </td>
                <td className="py-1.5 px-3 text-right tabular-nums text-[10px] text-[#64748b]">
                  {cell?.amount && lakEq > 0 ? (
                    <>
                      ≈{" "}
                      <span className="font-semibold text-[#4f46e5]">
                        {lakEq.toLocaleString("en-US", {
                          maximumFractionDigits: 0,
                        })}
                      </span>{" "}
                      LAK
                    </>
                  ) : (
                    <span className="text-[#cbd5e1]">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-[#e2e8f0] bg-[#f8fafc] font-semibold">
            <td className="py-2 px-3" colSpan={3}>
              {t("ລວມທັງໝົດ (LAK)", "Total (LAK)", lang)}
            </td>
            <td className="py-2 px-3 text-right tabular-nums text-[#4f46e5]">
              {grandTotal.toLocaleString("en-US", { maximumFractionDigits: 0 })}{" "}
              LAK
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/* ─── Workforce + Salary cards (read-only) ─────────────────────────── */

const STAFF_ROWS = [
  { key: "management", lo: "ພະນັກງານຄຸ້ມຄອງ ແລະ ບໍລິຫານ", en: "Management & Administration Staff" },
  { key: "technical", lo: "ພະນັກງານວິຊາການ", en: "Technical & Professional Staff" },
  { key: "workers", lo: "ກຳມະກອນ", en: "Workers" },
  { key: "daily", lo: "ກຳມະກອນລາຍວັນ", en: "Daily Workers" },
];

function WorkforceCards({
  staff,
  salary,
  lang,
}: {
  staff: Record<string, Record<string, string>>;
  salary: Record<string, Record<string, string>>;
  lang: Lang;
}) {
  const hasAny = STAFF_ROWS.some((r) => {
    const s = staff?.[r.key];
    const sal = salary?.[r.key];
    return (
      Object.values(s || {}).some((v) => v && String(v).trim()) ||
      Object.values(sal || {}).some(
        (v) => v && String(v).trim() && !String(v).includes("LAK"),
      )
    );
  });
  if (!hasAny) {
    return <EmptyHint text={t("ບໍ່ມີຂໍ້ມູນແຮງງານ", "No workforce data", lang)} />;
  }
  return (
    <div className="space-y-5">
      {STAFF_ROWS.map((r, idx) => {
        const s = staff?.[r.key] || {};
        const sal = salary?.[r.key] || {};
        const fmtSalary = (amtKey: string, ccyKey: string) => {
          const a = sal[amtKey];
          const c = sal[ccyKey] || "LAK";
          return a ? `${fmt(Number(a))} ${c}` : "—";
        };
        return (
          <div
            key={r.key}
            className="rounded-2xl border border-[#e2e8f0] bg-[#fafbfd]/40 p-4 sm:p-5"
          >
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[#4f46e5] font-bold text-sm tabular-nums">
                {idx + 1}.
              </span>
              <h3 className="text-sm font-semibold text-[#1e293b]">
                {t(r.lo, r.en, lang)}
              </h3>
            </div>

            {/* Lao */}
            <div className="bg-white rounded-xl border border-[#e2e8f0] p-4 mb-3">
              <p className="text-xs font-semibold text-[#1e293b] mb-2">
                {t("ຄົນລາວ", "Lao Nationality", lang)}
              </p>
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] text-[#64748b] mb-1.5">
                    {t(
                      "ຄົນລາວ (ນະຄອນເມືອງ ທີ່ແຂວງທີ່ໂຄງການຕັ້ງຢູ່)",
                      "Lao — same province as project site",
                      lang,
                    )}
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t("ຈຳນວນຜູ້ຍິງ", "Women", lang)}>
                      {s.laoLocalF || "—"}
                    </Field>
                    <Field label={t("ຈຳນວນຜູ້ຊາຍ", "Men", lang)}>
                      {s.laoLocalM || "—"}
                    </Field>
                  </div>
                </div>
                <div>
                  <p className="text-[11px] text-[#64748b] mb-1.5">
                    {t(
                      "ຄົນລາວ (ນະຄອນເມືອງ ທີ່ແຂວງອື່ນ)",
                      "Lao — other provinces",
                      lang,
                    )}
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t("ຈຳນວນຜູ້ຍິງ", "Women", lang)}>
                      {s.laoOtherF || "—"}
                    </Field>
                    <Field label={t("ຈຳນວນຜູ້ຊາຍ", "Men", lang)}>
                      {s.laoOtherM || "—"}
                    </Field>
                  </div>
                </div>
                <div>
                  <p className="text-[11px] text-[#64748b] mb-1.5">
                    {t("ການຈ່າຍເງິນເດືອນ", "Monthly salary", lang)}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label={t("ເງິນເດືອນຕ່ຳສຸດ", "Minimum", lang)}>
                      {fmtSalary("laoMin", "laoMinCcy")}
                    </Field>
                    <Field label={t("ເງິນເດືອນສູງສຸດ", "Maximum", lang)}>
                      {fmtSalary("laoMax", "laoMaxCcy")}
                    </Field>
                    <Field label={t("ເງິນເດືອນສະເລ່ຍ", "Average", lang)}>
                      {fmtSalary("laoAvg", "laoAvgCcy")}
                    </Field>
                  </div>
                </div>
              </div>
            </div>

            {/* Foreign */}
            <div className="bg-white rounded-xl border border-[#e2e8f0] p-4">
              <p className="text-xs font-semibold text-[#1e293b] mb-2">
                {t("ຄົນຕ່າງປະເທດ", "Expatriates", lang)}
              </p>
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] text-[#64748b] mb-1.5">
                    {t("ຈຳນວນຄົນຕ່າງປະເທດ", "Expatriate count", lang)}
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t("ຈຳນວນຜູ້ຊາຍ", "Men", lang)}>
                      {s.expatM || "—"}
                    </Field>
                    <Field label={t("ຈຳນວນຜູ້ຍິງ", "Women", lang)}>
                      {s.expatF || "—"}
                    </Field>
                  </div>
                </div>
                <div>
                  <p className="text-[11px] text-[#64748b] mb-1.5">
                    {t("ການຈ່າຍເງິນເດືອນ", "Monthly salary", lang)}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label={t("ເງິນເດືອນຕ່ຳສຸດ", "Minimum", lang)}>
                      {fmtSalary("expatMin", "expatMinCcy")}
                    </Field>
                    <Field label={t("ເງິນເດືອນສູງສຸດ", "Maximum", lang)}>
                      {fmtSalary("expatMax", "expatMaxCcy")}
                    </Field>
                    <Field label={t("ເງິນເດືອນສະເລ່ຍ", "Average", lang)}>
                      {fmtSalary("expatAvg", "expatAvgCcy")}
                    </Field>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
