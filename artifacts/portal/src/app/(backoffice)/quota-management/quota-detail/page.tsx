"use client";
/**
 * ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ — the company-portal "dossier" view of a saved
 * annual quota plan.
 *
 * Layout (desktop):
 *   [Left: sticky section navigator]  [Centre: 9 sections]  [Right: sticky workflow panel]
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Box,
  Chip,
  CircularProgress,
  Alert,
} from "@mui/material";
import { HomeOutlined, NavigateNext, ArrowBack, Print } from "@mui/icons-material";
import {
  FileTextIcon,
  CalendarIcon,
  CalendarRangeIcon,
  LayersIcon,
  PickaxeIcon,
  FactoryIcon,
  TrendingUpIcon,
  ClipboardCheckIcon,
  UsersIcon,
  HomeIcon as HomeIconLucide,
  PlaneIcon,
  WorkflowIcon,
  CheckIcon,
  XIcon,
  TreesIcon,
  AwardIcon,
  ShieldCheckIcon,
} from "lucide-react";
import {
  listMyCompanyQuotaPlans,
  listMyCompanyQuotaSales,
  getApprovalWorkflowSteps,
  getAnnualPlanApplicationDetail,
  cancelAnnualPlanApplication,
} from "@/features/quotaRequests/api";
import {
  parseAnnualPlanFromRemark,
  buildLegacyAnnualPlan,
  buildAnnualPlanFromApplicationDetail,
} from "@/features/quotaRequests/quotaFullDetailData";
import {
  FormSection,
  Field,
  EmptyHint,
  PlanMatrix,
  ObligationsTable,
  WorkforceCards,
  fmt,
  formatMineralSpecValue,
} from "@/features/quotaRequests/quotaDetailComponents";

/* ─── Section manifest ───────────────────────────────────────────────────── */
type SectionTone =
  | "indigo" | "emerald" | "amber" | "cyan"
  | "violet" | "sky" | "rose" | "slate";

const SECTION_TONES: Record<SectionTone, { bg: string; border: string; icon: string; dot: string }> = {
  indigo:  { bg: "bg-[#eef2ff]", border: "border-[#deddff]", icon: "text-[#4f46e5]", dot: "bg-[#4f46e5]" },
  emerald: { bg: "bg-[#ecfdf5]", border: "border-[#a7f3d0]", icon: "text-[#059669]", dot: "bg-[#059669]" },
  amber:   { bg: "bg-[#fffbeb]", border: "border-[#fde68a]", icon: "text-[#d97706]", dot: "bg-[#d97706]" },
  cyan:    { bg: "bg-[#ecfeff]", border: "border-[#a5f3fc]", icon: "text-[#0891b2]", dot: "bg-[#0891b2]" },
  violet:  { bg: "bg-[#f5f3ff]", border: "border-[#ddd6fe]", icon: "text-[#7c3aed]", dot: "bg-[#7c3aed]" },
  sky:     { bg: "bg-[#eff6ff]", border: "border-[#bfdbfe]", icon: "text-[#2563eb]", dot: "bg-[#2563eb]" },
  rose:    { bg: "bg-[#fff1f2]", border: "border-[#fecdd3]", icon: "text-[#e11d48]", dot: "bg-[#e11d48]" },
  slate:   { bg: "bg-[#f1f5f9]", border: "border-[#cbd5e1]", icon: "text-[#475569]", dot: "bg-[#475569]" },
};

const SECTIONS = [
  { id: "sec-1", num: "01", short: "ລາຍລະອຽດໂຄງການ",     icon: FileTextIcon,    tone: "indigo"  as SectionTone },
  { id: "sec-2", num: "02", short: "ແຜນງົບປະມານ",          icon: CalendarIcon,    tone: "emerald" as SectionTone },
  { id: "sec-3", num: "03", short: "ປະເພດບໍ່ແຮ່",           icon: LayersIcon,      tone: "amber"   as SectionTone },
  { id: "sec-4", num: "04", short: "ແຜນຂຸດຄົ້ນ",            icon: PickaxeIcon,     tone: "cyan"    as SectionTone },
  { id: "sec-5", num: "05", short: "ແຜນຜະລິດ",              icon: FactoryIcon,     tone: "violet"  as SectionTone },
  { id: "sec-6", num: "06", short: "ແຜນຈຳໜ່າຍ",             icon: TrendingUpIcon,  tone: "sky"     as SectionTone },
  { id: "sec-7", num: "07", short: "ພັນທະຕໍ່ລັດ",           icon: ClipboardCheckIcon, tone: "rose" as SectionTone },
  { id: "sec-8", num: "08", short: "ແຮງງານ & ເງິນເດືອນ",   icon: UsersIcon,       tone: "slate"   as SectionTone },
  { id: "sec-9", num: "09", short: "ສິ່ງແວດລ້ອມ & ສັງຄົມ", icon: TreesIcon,       tone: "cyan"    as SectionTone },
] as const;

/* ─── Section navigator (left sidebar) ─────────────────────────────────── */
function SectionNav({ activeId }: { activeId: string }) {
  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <nav className="space-y-0.5">
      {SECTIONS.map((s) => {
        const pal = SECTION_TONES[s.tone];
        const active = activeId === s.id;
        const Icon = s.icon;
        return (
          <button
            key={s.id}
            onClick={() => scrollTo(s.id)}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-left transition-all group
              ${active
                ? `${pal.bg} ${pal.border.replace("border-", "ring-1 ring-")} shadow-sm`
                : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
              }`}
          >
            <div
              className={`size-6 rounded-lg flex items-center justify-center shrink-0
                ${active ? pal.bg : "bg-slate-100 dark:bg-slate-800"}`}
            >
              <Icon
                className={`size-3.5 ${active ? pal.icon : "text-slate-400 group-hover:text-slate-600"}`}
              />
            </div>
            <div className="flex-1 min-w-0">
              <span
                className={`block text-[11px] font-semibold leading-tight truncate
                  ${active ? pal.icon : "text-slate-600 dark:text-slate-300"}`}
              >
                {s.short}
              </span>
              <span className={`block text-[10px] ${active ? "text-slate-400" : "text-slate-400"}`}>
                ພາກທີ {s.num}
              </span>
            </div>
            {active && (
              <div className={`w-1.5 h-1.5 rounded-full shrink-0 ${pal.dot}`} />
            )}
          </button>
        );
      })}
    </nav>
  );
}

/* ─── Workflow tracking panel ────────────────────────────────────────────── */
type WorkflowStepDef = {
  id?: string;
  name?: string;
  role?: string;
  approverRoles?: string[];
};
type StepStatus = "done" | "active" | "waiting" | "rejected";

function WorkflowTrackingPanel({
  steps,
  currentStep,
  approvalStatus,
  loading,
}: {
  steps: WorkflowStepDef[];
  currentStep: number;
  approvalStatus: string | null;
  loading: boolean;
}) {
  const views = useMemo(() => {
    return steps.map((step, idx) => {
      let status: StepStatus = "waiting";
      if (approvalStatus === "approved") {
        // All steps are complete when fully approved
        status = "done";
      } else if (approvalStatus === "rejected" && idx === currentStep) {
        status = "rejected";
      } else if (idx < currentStep) {
        status = "done";
      } else if (idx === currentStep) {
        status = "active";
      }
      return {
        index: idx + 1,
        label: step.name || step.id || `ຂັ້ນຕອນ ${idx + 1}`,
        role:
          step.role ||
          (Array.isArray(step.approverRoles)
            ? step.approverRoles.join(", ")
            : "") ||
          "—",
        status,
      };
    });
  }, [steps, currentStep, approvalStatus]);

  const badgeBg   = (s: StepStatus) => s === "rejected" ? "#fef2f2" : s === "done" ? "#dcfce7" : s === "active" ? "#eef2ff" : "#ffedd5";
  const badgeCol  = (s: StepStatus) => s === "rejected" ? "#dc2626" : s === "done" ? "#16a34a" : s === "active" ? "#4f46e5" : "#ea580c";
  const circleBg  = (s: StepStatus) => s === "rejected" ? "#ef4444" : s === "done" ? "#22c55e" : s === "active" ? "#4f46e5" : "#f97316";
  const lineBg    = (s: StepStatus) => s === "done" ? "#22c55e" : s === "rejected" ? "#fca5a5" : "#e2e8f0";
  const badgeLbl  = (s: StepStatus) => s === "rejected" ? "ຍົກເລີກ/ປະຕິເສດ" : s === "done" ? "ສຳເລັດ" : s === "active" ? "ກຳລັງດຳເນີນ" : "ລໍຖ້າ";

  return (
    <div className="bg-white dark:bg-slate-800 border border-[#deddff] rounded-2xl overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3.5 border-b border-[#e2e8f0] bg-[#f8faff] dark:bg-slate-700">
        <WorkflowIcon className="size-4 text-[#4f46e5]" />
        <h3 className="font-bold text-[#202020] dark:text-slate-100 text-sm">
          ສະຖານະຂອງເອກະສານ
        </h3>
      </div>
      <div className="px-4 py-4">
        {loading ? (
          <div className="py-8 text-center text-xs text-[#94a3b8]">ກຳລັງໂຫຼດ...</div>
        ) : views.length === 0 ? (
          <div className="py-8 text-center text-xs text-[#94a3b8]">ບໍ່ພົບຂັ້ນຕອນອະນຸມັດ</div>
        ) : (
          views.map((view, idx) => {
            const isLast = idx === views.length - 1;
            return (
              <div key={view.index} className="flex items-start gap-3">
                <div className="flex flex-col items-center shrink-0">
                  <div
                    className="size-7 rounded-full flex items-center justify-center text-white shrink-0"
                    style={{ background: circleBg(view.status) }}
                  >
                    {view.status === "rejected" ? (
                      <XIcon className="size-3.5" />
                    ) : view.status === "done" ? (
                      <CheckIcon className="size-3.5" />
                    ) : (
                      <span className="text-[9px] font-bold">{view.index}</span>
                    )}
                  </div>
                  {!isLast && (
                    <div
                      className="w-0.5 flex-1 min-h-[24px] mt-1"
                      style={{ background: lineBg(view.status) }}
                    />
                  )}
                </div>
                <div className="flex-1 pb-4 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-[10px] font-bold text-[#94a3b8]">ຂັ້ນຕອນ {view.index}</span>
                    <span className="text-sm font-bold text-[#1e293b]">{view.label}</span>
                    <span
                      className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full"
                      style={{ background: badgeBg(view.status), color: badgeCol(view.status) }}
                    >
                      {badgeLbl(view.status)}
                    </span>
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

/* ─── Certificate panel ──────────────────────────────────────────────────── */
function CertificatePanel({ certificate }: { certificate: any }) {
  const issuedAt = certificate.issuedAt
    ? new Date(certificate.issuedAt).toLocaleDateString("lo-LA", {
        day: "2-digit", month: "long", year: "numeric",
      })
    : null;

  return (
    <div className="bg-white dark:bg-slate-800 border border-[#a7f3d0] rounded-2xl overflow-hidden">
      <div className="flex items-center gap-2 px-4 py-3.5 border-b border-[#d1fae5] bg-[#f0fdf4] dark:bg-slate-700">
        <AwardIcon className="size-4 text-[#059669]" />
        <h3 className="font-bold text-[#065f46] dark:text-emerald-300 text-sm">
          ໃບຢັ້ງຢືນໂຄຕ້າ
        </h3>
        <span className="ml-auto text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#16a34a]">
          ອອກແລ້ວ
        </span>
      </div>
      <div className="px-4 py-4 space-y-3">
        <div className="flex items-center gap-2">
          <ShieldCheckIcon className="size-4 text-[#059669] shrink-0" />
          <div>
            <div className="text-[10px] text-slate-400 font-medium">ເລກທີໃບຢັ້ງຢືນ</div>
            <div className="text-sm font-bold text-[#1e293b] dark:text-white font-mono">
              {certificate.certificateNumber ?? "—"}
            </div>
          </div>
        </div>
        {issuedAt && (
          <div className="flex items-center gap-2">
            <CalendarIcon className="size-4 text-slate-400 shrink-0" />
            <div>
              <div className="text-[10px] text-slate-400 font-medium">ວັນທີອອກ</div>
              <div className="text-xs text-[#1e293b] dark:text-white">{issuedAt}</div>
            </div>
          </div>
        )}
        {certificate.signerName && (
          <div className="pt-2 border-t border-[#e2e8f0]">
            <div className="text-[10px] text-slate-400 font-medium mb-0.5">ລົງນາມໂດຍ</div>
            <div className="text-xs font-semibold text-[#1e293b] dark:text-white">
              {certificate.signerName}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── helpers ─────────────────────────────────────────────────────────── */
function getMyCompany(): { id: string | null; name: string | null } {
  if (typeof window === "undefined") return { id: null, name: null };
  try {
    const auth = JSON.parse(localStorage.getItem("mts_auth") || "{}");
    return {
      id: auth?.companyId != null ? String(auth.companyId) : null,
      name: auth?.companyName ?? null,
    };
  } catch {
    return { id: null, name: null };
  }
}

/* ─── Page ─────────────────────────────────────────────────────────────── */
export default function QuotaFullDetailPage() {
  const router = useRouter();
  const search = useSearchParams();
  const year = search?.get("year") || "";
  const mineral = search?.get("mineral") || "";
  const applicationIdFromUrl = search?.get("applicationId") || "";

  const back = () => router.push("/quota/my-requests");

  const [company] = useState(getMyCompany);
  const [planRows, setPlanRows] = useState<any[]>([]);
  const [salesRows, setSalesRows] = useState<any[]>([]);
  const [workflowSteps, setWorkflowSteps] = useState<WorkflowStepDef[]>([]);
  const [applicationDetail, setApplicationDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [stepsLoading, setStepsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState(SECTIONS[0].id);

  /* ─ cancel state ─ */
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  /* ─ data fetching ─ */
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      listMyCompanyQuotaPlans({ year }),
      listMyCompanyQuotaSales({ year }),
    ])
      .then(([plans, sales]) => {
        if (cancelled) return;
        const filterMineral = (rows: any[]) =>
          mineral
            ? rows.filter((r) => String(r.mineralType || r.mineral_type || "") === mineral)
            : rows;
        setPlanRows(filterMineral(plans));
        setSalesRows(filterMineral(sales));
      })
      .catch((e) => !cancelled && setError(e?.message || "ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ"))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [year, mineral]);

  useEffect(() => {
    let cancelled = false;
    setStepsLoading(true);
    getApprovalWorkflowSteps("annual_plan_application")
      .then((steps) => !cancelled && setWorkflowSteps(steps))
      .catch(() => !cancelled && setWorkflowSteps([]))
      .finally(() => !cancelled && setStepsLoading(false));
    return () => { cancelled = true; };
  }, []);

  const readinessApplicationId = useMemo(() => {
    if (applicationIdFromUrl) return applicationIdFromUrl;
    for (const row of [...planRows, ...salesRows]) {
      const id = row?.annualPlanApplicationId ?? row?.annual_plan_application_id;
      if (id) return String(id);
    }
    return null;
  }, [applicationIdFromUrl, planRows, salesRows]);

  useEffect(() => {
    if (!readinessApplicationId) { setApplicationDetail(null); return; }
    let cancelled = false;
    getAnnualPlanApplicationDetail(readinessApplicationId)
      .then((d) => !cancelled && setApplicationDetail(d))
      .catch(() => !cancelled && setApplicationDetail(null));
    return () => { cancelled = true; };
  }, [readinessApplicationId]);

  /* ─ IntersectionObserver for active section ─ */
  const observerRef = useRef<IntersectionObserver | null>(null);
  useEffect(() => {
    observerRef.current?.disconnect();
    const observer = new IntersectionObserver(
      (entries) => {
        // Pick the topmost visible section
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible.length > 0) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-10% 0px -60% 0px", threshold: 0 },
    );
    SECTIONS.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) observer.observe(el);
    });
    observerRef.current = observer;
    return () => observer.disconnect();
  }, [loading]); // re-register after content loads

  /* ─ derived data ─ */
  const displayName = company.name || "ບໍລິສັດຂອງທ່ານ";
  const primaryRow = planRows[0] || salesRows[0] || null;
  const displayTin = primaryRow?.tin || "";

  const fullAnnualPlan = useMemo(() => parseAnnualPlanFromRemark(salesRows), [salesRows]);
  const legacyAnnualPlan = useMemo(() => {
    if (fullAnnualPlan) return null;
    return buildLegacyAnnualPlan({ plans: planRows, salesRows, companyName: displayName, companyTin: displayTin, year });
  }, [displayName, displayTin, fullAnnualPlan, planRows, salesRows, year]);

  const applicationDetailPlan = useMemo(() => {
    if (fullAnnualPlan || legacyAnnualPlan) return null;
    if (!applicationDetail?.allocations?.length) return null;
    return buildAnnualPlanFromApplicationDetail({ allocations: applicationDetail.allocations, companyName: displayName, companyTin: displayTin, year });
  }, [applicationDetail, displayName, displayTin, fullAnnualPlan, legacyAnnualPlan, year]);

  const detailPlan = fullAnnualPlan || legacyAnnualPlan || applicationDetailPlan;
  const isLegacyDetailPlan = !fullAnnualPlan && !!legacyAnnualPlan;
  const isApplicationDetailPlan = !fullAnnualPlan && !legacyAnnualPlan && !!applicationDetailPlan;

  const project     = detailPlan?.project     || {};
  const budget      = detailPlan?.budget      || {};
  const mining      = detailPlan?.mining      || null;
  const production  = detailPlan?.production  || null;
  const domesticPlan = detailPlan?.sales?.domestic || null;
  const exportPlan  = detailPlan?.sales?.export    || null;
  const obligations = detailPlan?.obligations || {};
  const staff       = detailPlan?.staff       || {};
  const salary      = detailPlan?.salary      || {};

  // Prefer currentStep from application detail (more accurate than quota_plans row)
  const currentStep = Number(
    applicationDetail?.application?.currentStep ??
    primaryRow?.currentStep ?? 0
  ) || 0;
  const approvalStatus = primaryRow?.approvalStatus ?? null;

  // Use reviewStatus from the application detail when available (more accurate)
  const effectiveStatus: string | null =
    applicationDetail?.application?.reviewStatus ?? approvalStatus;

  const certificate = (applicationDetail as any)?.certificate ?? null;

  /* ─ cancel eligibility ─ */
  const TERMINAL_STATUSES = ["approved", "cancelled", "rejected"];
  const canCancel =
    !!readinessApplicationId &&
    !!applicationDetail?.application &&
    !TERMINAL_STATUSES.includes(effectiveStatus ?? "");

  const handleCancelConfirm = async () => {
    if (!readinessApplicationId || !cancelReason.trim()) return;
    setCancelling(true);
    setCancelError(null);
    try {
      const lockVersion = Number(applicationDetail?.application?.lockVersion ?? 0);
      await cancelAnnualPlanApplication(readinessApplicationId, {
        expectedVersion: lockVersion,
        reason: cancelReason.trim(),
      });
      // Refresh the page after cancellation
      router.refresh();
      setCancelOpen(false);
      setCancelReason("");
      // Reload application detail
      const updated = await getAnnualPlanApplicationDetail(readinessApplicationId);
      setApplicationDetail(updated);
    } catch (e: any) {
      setCancelError(e?.message || "ຍົກເລີກບໍ່ສຳເລັດ");
    } finally {
      setCancelling(false);
    }
  };

  /* ─ approval status helpers ─ */
  const statusLabel =
    effectiveStatus === "approved" ? "ອະນຸມັດແລ້ວ" :
    effectiveStatus === "cancelled" ? "ຍົກເລີກແລ້ວ" :
    effectiveStatus === "rejected" ? "ປະຕິເສດ" :
    effectiveStatus === "revision_requested" || effectiveStatus === "changes_requested" ? "ສົ່ງກັບແກ້ໄຂ" :
    effectiveStatus === "pending_review" ? "ລໍຖ້າທົບທວນ" :
    effectiveStatus === "draft" ? "ຮ່າງ" :
    effectiveStatus ? effectiveStatus : null;

  const statusColor =
    effectiveStatus === "approved" ? "success" :
    effectiveStatus === "cancelled" ? "default" :
    effectiveStatus === "rejected" ? "error" :
    effectiveStatus === "revision_requested" || effectiveStatus === "changes_requested" ? "info" : "warning";

  return (
    <section className="bg-[#f8faff] dark:bg-slate-900 min-h-screen">
      {/* ── Breadcrumb ── */}
      <div className="bg-[#F1F0FFFC] py-2 print:hidden border-b border-[#ebe9ff]">
        <div className="container max-w-screen-xl mx-auto px-4">
          <ul className="flex items-center gap-2 text-sm">
            <li className="text-primary flex items-center gap-1.5">
              <HomeOutlined fontSize="small" /> ໜ້າຫຼັກ
            </li>
            <li><NavigateNext fontSize="small" /></li>
            <li className="text-[#616161] dark:text-slate-300">ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ</li>
            <li><NavigateNext fontSize="small" /></li>
            <li className="text-[#4f46e5] font-medium">ລາຍລະອຽດແຜນ</li>
          </ul>
        </div>
      </div>

      {/* ── Sticky page header ── */}
      <div className="sticky top-[64px] z-30 backdrop-blur-sm bg-[#f8faff]/90 dark:bg-slate-900/90 border-b border-[#e2e8f0] print:static print:bg-transparent">
        <div className="container max-w-screen-xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={back}
            className="size-8 rounded-lg bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] flex items-center justify-center transition-colors print:hidden"
            aria-label="ກັບຄືນ"
          >
            <ArrowBack fontSize="small" className="text-[#4f46e5]" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-semibold text-[#202020] dark:text-white text-base sm:text-lg leading-tight truncate">
              {displayName}
            </h1>
            <div className="flex items-center gap-3 flex-wrap mt-0.5">
              {displayTin && (
                <span className="text-xs text-slate-400 font-mono">TIN: {displayTin}</span>
              )}
              {year && (
                <span className="text-xs text-slate-400 flex items-center gap-1">
                  <CalendarRangeIcon className="size-3.5" /> ປີ {year}
                </span>
              )}
              {statusLabel && (
                <Chip
                  size="small"
                  label={statusLabel}
                  color={statusColor as any}
                  sx={{ fontSize: "0.7rem", height: 22 }}
                />
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 print:hidden">
            {canCancel && (
              <button
                onClick={() => { setCancelOpen(true); setCancelError(null); setCancelReason(""); }}
                className="h-8 px-3 gap-1.5 rounded-xl border border-[#fecdd3] bg-[#fff1f2] hover:bg-[#ffe4e6] text-xs font-semibold text-[#e11d48] flex items-center transition-colors"
              >
                <XIcon className="size-3.5" /> ຍົກເລີກແຜນ
              </button>
            )}
            {detailPlan && (
              <button
                onClick={() => window.print()}
                className="h-8 px-3 gap-1.5 rounded-xl border border-[#e2e8f0] bg-white hover:bg-[#f8fafc] text-xs font-semibold text-[#334155] flex items-center transition-colors"
              >
                <Print fontSize="small" /> ພິມ
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="container max-w-screen-xl mx-auto px-4 py-6">
        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>{error}</Alert>
        )}

        <div className="flex gap-5 items-start">

          {/* LEFT: section navigator */}
          {!loading && detailPlan && (
            <aside className="hidden xl:block w-[210px] shrink-0 sticky top-[130px] print:hidden">
              <div className="bg-white dark:bg-slate-800 border border-[#e2e8f0] rounded-2xl p-3 shadow-sm">
                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider px-2 pb-2 border-b border-slate-100 dark:border-slate-700 mb-2">
                  ສ່ວນຂໍ້ມູນ
                </p>
                <SectionNav activeId={activeSection} />
              </div>
            </aside>
          )}

          {/* CENTRE: sections */}
          <div className="flex-1 min-w-0">
            {loading ? (
              <Box display="flex" justifyContent="center" py={8}>
                <CircularProgress />
              </Box>
            ) : !detailPlan ? (
              <div className="py-16 text-center text-sm text-[#94a3b8] rounded-2xl border border-dashed border-[#e2e8f0] bg-white dark:bg-slate-800">
                ບໍ່ພົບແຜນປະຈຳປີ{year ? ` ສຳລັບປີ ${year}` : ""}
              </div>
            ) : (
              <div className="space-y-5">
                {isLegacyDetailPlan && (
                  <div className="rounded-xl border border-[#fde68a] bg-[#fffbeb] px-4 py-3 text-xs text-[#92400e]">
                    ພົບຂໍ້ມູນໂຄຕ້າເກົ່າຂອງບໍລິສັດນີ້ ແຕ່ບໍ່ມີແບບຟອມ annualPlan
                    ເຕັມ; ລະບົບຈຶ່ງສະແດງຂໍ້ມູນໂຄຕ້າຫຼັກຈາກ quota records.
                  </div>
                )}
                {/* §1 */}
                <FormSection
                  id="sec-1"
                  tone="indigo"
                  icon={FileTextIcon}
                  title="ພາກທີ 1: ລາຍລະອຽດໂຄງການ"
                  subtitle="ໂຄງການສຳປະທານ ແລະ ບໍລິສັດເຈົ້າຂອງ"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="ບໍລິສັດ">{project.company || displayName}</Field>
                    <Field label="ໂຄງການ">{project.projectName || "—"}</Field>
                    <Field label="ສະຖານທີ່">{project.location || "—"}</Field>
                    <Field label="ເນື້ອທີ່">{project.area ? fmt(Number(project.area)) : "—"}</Field>
                    <Field label="ປະເພດວິສາຫະກິດ">{project.enterpriseType || "—"}</Field>
                    <Field label="ສ່ວນແບ່ງ (%)">{project.sharePercent || "—"}</Field>
                    <Field label="ປະເທດ">{project.country || "—"}</Field>
                    <Field label="ມູນຄ່າການລົງທຶນ">
                      {project.investmentCost ? fmt(Number(project.investmentCost)) : "—"}
                    </Field>
                  </div>
                </FormSection>

                {/* §2 */}
                <FormSection
                  id="sec-2"
                  tone="emerald"
                  icon={CalendarIcon}
                  title="ພາກທີ 2: ແຜນງົບປະມານ"
                  subtitle="ປີ ແລະ ງົບປະມານແຍກຕາມງວດ"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                    <Field label="ແຜນປະຈຳປີ">{project.year || year || "—"}</Field>
                    <Field label="ງົບປະມານທັງໝົດ (LAK)">
                      {budget.total ? fmt(Number(budget.total)) : "—"}
                    </Field>
                  </div>
                  {Array.isArray(budget.q) && budget.q.some((v: any) => v) ? (
                    <div className="overflow-x-auto rounded-xl border border-[#e2e8f0]">
                      <table className="w-full text-xs">
                        <thead className="bg-[#f8fafc] dark:bg-slate-800">
                          <tr>
                            <th className="text-left py-2 px-3 text-[#64748b] font-medium w-[60px]">#</th>
                            <th className="text-left py-2 px-3 text-[#64748b] font-medium">ງວດ</th>
                            <th className="text-right py-2 px-3 text-[#64748b] font-medium">ງົບປະມານ (LAK)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {budget.q.map((amt: any, idx: number) => (
                            <tr key={idx} className="border-t border-[#f1f5f9]">
                              <td className="py-2 px-3 text-[#475569]">{idx + 1}</td>
                              <td className="py-2 px-3 text-[#1e293b]">ງວດ {idx + 1}</td>
                              <td className="py-2 px-3 text-right tabular-nums text-[#1e293b]">
                                {amt ? fmt(Number(amt)) : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyHint text="ບໍ່ມີຂໍ້ມູນງົບປະມານ" />
                  )}
                </FormSection>

                {/* §3 */}
                <FormSection
                  id="sec-3"
                  tone="amber"
                  icon={LayersIcon}
                  title="ພາກທີ 3: ປະເພດບໍ່ແຮ່ ແລະ ການປຸງແຕ່ງ"
                  subtitle="ປະລິມານ, ຄຸນນະພາບ, ນໍ້າທີ່ໃຊ້ ແລະ ເນື້ອທີ່ຂຸດຄົ້ນ"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      { k: "estimatedOreVolume",        lo: "ຄາດຄະເນບໍລິມາດແຮ່ທີ່ຈະຂຸດຄົ້ນ (ໂຕນ/ປີ)" },
                      { k: "estimatedWasteVolume",       lo: "ຄາດຄະເນປະລິມານດິນເຟືອຍ (ມ3/ປີ)" },
                      { k: "soilOreRatio",               lo: "ອັດຕາສ່ວນດິນ ແຮ່ ແລະ ດິນເຟືອຍ (ມ3/ໂຕນ)" },
                      { k: "preProcessingQuality",       lo: "ຄຸນນະພາບຂອງແຮ່ ກ່ອນປຸງແຕ່ງ (%, ກຣາມ/ໂຕນ)" },
                      { k: "postProcessingQuality",      lo: "ຄຸນນະພາບຂອງແຮ່ຫລັງປຸງແຕ່ງ (%, ກຣາມ/ໂຕນ)" },
                      { k: "waterUsedProcessing",        lo: "ບໍລິມາດນໍ້າທີ່ໃຊ້ເຂົ້າໃນການປຸງແຕ່ງ (ມ3/ປີ)" },
                      { k: "waterReusedAfterTreatment",  lo: "ບໍລິມາດນໍ້າທີ່ຈະໃຊ້ພາຍຫຼັງການບໍາບັດຄືນ (ມ3/ປີ)" },
                      { k: "wastewaterDischarged",       lo: "ບໍລິມາດນໍ້າເສຍທີ່ຈະປ່ອຍອອກໂຮງງານ (ມ3/ປີ)" },
                      { k: "tailingsVolume",             lo: "ບໍລິມາດຂອງສິ່ງເສດເຫລືອ ຫາງແຮ່ (ໂຕນ/ປີ)" },
                      { k: "estimatedExcavationArea",    lo: "ຄາດຄະເນເນື້ອທີ່ ທີ່ຈະຂຸດຄົ້ນ (ມ2/ປີ)" },
                      { k: "estimatedRehabilitationArea",lo: "ຄາດຄະເນແຜນການຈະປົວແປງເນື້ອທີ່ຂຸດຄົ້ນ (ມ2/ປີ)" },
                    ].map((s) => (
                      <Field key={s.k} label={s.lo}>
                        {formatMineralSpecValue(s.k, project[s.k])}
                      </Field>
                    ))}
                  </div>
                </FormSection>

                {/* §4 */}
                <FormSection
                  id="sec-4"
                  tone="cyan"
                  icon={PickaxeIcon}
                  title="ພາກທີ 4: ແຜນການຂຸດຄົ້ນ"
                  subtitle="ປະລິມານທີ່ຈະຂຸດຄົ້ນແຍກຕາມຊະນິດແຮ່ ແລະ ງວດ"
                >
                  <PlanMatrix plan={mining} />
                </FormSection>

                {/* §5 */}
                <FormSection
                  id="sec-5"
                  tone="violet"
                  icon={FactoryIcon}
                  title="ພາກທີ 5: ແຜນການຜະລິດ"
                  subtitle="ປະລິມານທີ່ຈະຜະລິດ (ຫຼັງປຸງແຕ່ງ) ຕາມງວດ"
                >
                  <PlanMatrix plan={production} />
                </FormSection>

                {/* §6 */}
                <FormSection
                  id="sec-6"
                  tone="sky"
                  icon={TrendingUpIcon}
                  title="ພາກທີ 6: ແຜນການຈຳໜ່າຍ"
                  subtitle="ແຜນຂາຍພາຍໃນ ແລະ ສົ່ງອອກໄປຕ່າງປະເທດ"
                >
                  <div className="space-y-5">
                    <div>
                      <div className="flex items-center gap-1.5 mb-3 text-[#0284c7] font-semibold text-xs">
                        <HomeIconLucide className="w-4 h-4" />
                        ແຜນຂາຍພາຍໃນ
                      </div>
                      <PlanMatrix plan={domesticPlan} partyLabel="ຈຳໜ່າຍໃຫ້ບໍລິສັດ" />
                    </div>
                    <div className="border-t border-dashed border-[#e2e8f0] pt-5">
                      <div className="flex items-center gap-1.5 mb-3 text-[#d97706] font-semibold text-xs">
                        <PlaneIcon className="w-4 h-4" />
                        ແຜນສົ່ງອອກ
                      </div>
                      <PlanMatrix plan={exportPlan} partyLabel="ສົ່ງອອກໄປປະເທດ" />
                    </div>
                  </div>
                </FormSection>

                {/* §7 */}
                <FormSection
                  id="sec-7"
                  tone="rose"
                  icon={ClipboardCheckIcon}
                  title="ພາກທີ 7: ແຜນປະຕິບັດພັນທະຕໍ່ລັດ"
                  subtitle="ພາສີ, ຄ່າພາກຫຼວງ ແລະ ພັນທະອື່ນໆ"
                >
                  <ObligationsTable obligations={obligations} />
                </FormSection>

                {/* §8 */}
                <FormSection
                  id="sec-8"
                  tone="slate"
                  icon={UsersIcon}
                  title="ພາກທີ 8: ແຜນການໃຊ້ແຮງງານ ແລະ ການໃຊ້ຈ່າຍຄ່າແຮງງານ"
                  subtitle="ຈຳນວນແຮງງານແຍກຕາມສັນຊາດ, ສະຖານທີ່ ແລະ ຄ່າຈ້າງ"
                >
                  <WorkforceCards staff={staff} salary={salary} />
                </FormSection>

                {/* §9 */}
                <FormSection
                  id="sec-9"
                  tone="cyan"
                  icon={TreesIcon}
                  title="ພາກທີ 9: ແຜນປົກປັກສິ່ງແວດລ້ອມ ແລະ ສັງຄົມ"
                  subtitle="ຄຳໝັ້ນສັນຍາດ້ານສິ່ງແວດລ້ອມ, ຄວາມປອດໄພ ແລະ ສັງຄົມ"
                >
                  <div className="space-y-3">
                    {[
                      { k: "environment", lo: "ສິ່ງແວດລ້ອມ" },
                      { k: "safety",      lo: "ຄວາມປອດໄພ ແລະ ສຸຂະພາບ" },
                      { k: "otherPlans",  lo: "ແຜນການອື່ນໆ (ຖ້າມີ)" },
                    ].map((s) => (
                      <div key={s.k}>
                        <p className="text-xs font-semibold text-[#64748b] mb-1">{s.lo}</p>
                        <div className="w-full min-h-[64px] px-3 py-2 rounded-md border border-[#e2e8f0] bg-[#f8fafc] dark:bg-slate-800 text-xs text-[#1e293b] whitespace-pre-wrap">
                          {project[s.k] || <span className="text-[#cbd5e1]">—</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </FormSection>
              </div>
            )}
          </div>

          {/* RIGHT: workflow panel */}
          {!loading && detailPlan && (
            <aside className="hidden lg:block w-[300px] shrink-0 sticky top-[130px] print:hidden space-y-4">
              <WorkflowTrackingPanel
                steps={workflowSteps}
                currentStep={currentStep}
                approvalStatus={effectiveStatus}
                loading={stepsLoading}
              />
              {certificate && certificate.status === "issued" && (
                <CertificatePanel certificate={certificate} />
              )}
            </aside>
          )}
        </div>

        {/* Mobile: workflow panel at bottom */}
        {!loading && detailPlan && (
          <div className="lg:hidden mt-5 print:hidden space-y-4">
            <WorkflowTrackingPanel
              steps={workflowSteps}
              currentStep={currentStep}
              approvalStatus={effectiveStatus}
              loading={stepsLoading}
            />
            {certificate && certificate.status === "issued" && (
              <CertificatePanel certificate={certificate} />
            )}
          </div>
        )}
      </div>

      {/* ── Cancel confirmation modal ── */}
      {cancelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 print:hidden">
          {/* backdrop */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            onClick={() => !cancelling && setCancelOpen(false)}
          />
          {/* dialog */}
          <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-[#e2e8f0] w-full max-w-md p-6 flex flex-col gap-4">
            {/* header */}
            <div className="flex items-start gap-3">
              <div className="size-10 rounded-xl bg-[#fff1f2] border border-[#fecdd3] flex items-center justify-center shrink-0">
                <XIcon className="size-5 text-[#e11d48]" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
                  ຍົກເລີກແຜນໂຄຕ້າ
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  ຫຼັງຈາກຍົກເລີກ ບໍ່ສາມາດດຳເນີນການຕໍ່ໄດ້ — ຕ້ອງສ້າງຄຳຮ້ອງໃໝ່
                </p>
              </div>
            </div>

            {/* reason input */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-[#475569]">
                ເຫດຜົນ <span className="text-[#e11d48]">*</span>
              </label>
              <textarea
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                disabled={cancelling}
                rows={3}
                placeholder="ລະບຸເຫດຜົນໃນການຍົກເລີກ..."
                className="w-full rounded-xl border border-[#e2e8f0] bg-[#f8faff] px-3 py-2 text-sm text-[#1e293b] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] resize-none disabled:opacity-50 dark:bg-slate-700 dark:text-white dark:border-slate-600"
              />
            </div>

            {/* error */}
            {cancelError && (
              <div className="rounded-xl border border-[#fecdd3] bg-[#fff1f2] px-3 py-2 text-xs text-[#e11d48]">
                {cancelError}
              </div>
            )}

            {/* actions */}
            <div className="flex gap-2 justify-end pt-1">
              <button
                onClick={() => setCancelOpen(false)}
                disabled={cancelling}
                className="h-9 px-4 rounded-xl border border-[#e2e8f0] bg-white hover:bg-slate-50 text-sm font-semibold text-[#475569] transition-colors disabled:opacity-50"
              >
                ຍົກເລີກ
              </button>
              <button
                onClick={handleCancelConfirm}
                disabled={cancelling || !cancelReason.trim()}
                className="h-9 px-4 rounded-xl bg-[#e11d48] hover:bg-[#be123c] text-white text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {cancelling && (
                  <svg className="animate-spin size-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                )}
                ຢືນຢັນຍົກເລີກ
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
