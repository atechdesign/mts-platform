// ── Flow 01 · 3-lane approval board (Company → Department → Ministry) ─────────
//
// Presentational board that renders the annual-plan approval diagram bound to
// GET /api/annual-plan-applications/:id (+ /:id/payment). It shows the three
// actor lanes, the shared 4-step workflow tracker, an On-Click vs Auto legend,
// and version-history + audit-trail panels. All logic lives in the pure
// deriveLaneModel() so this file stays a thin view.

import { useState } from "react";
import {
  ZapIcon,
  MousePointerClickIcon,
  Building2Icon,
  LandmarkIcon,
  ShieldCheckIcon,
  CheckIcon,
  XIcon,
  ClockIcon,
  AlertTriangleIcon,
  ChevronDownIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  deriveLaneModel,
  type LaneAction,
  type LaneStep,
  type LaneStepStatus,
  type ActionTone,
} from "./annualPlanLaneModel";

// Loose structural shapes — the board only reads what it renders, so callers can
// pass the raw GET /:id detail without a shared type import.
export interface LaneBoardRevision {
  id: string;
  revisionNo: number;
  changeSummary: string | null;
  submittedAt: string;
}
export interface LaneBoardEvent {
  id: string;
  eventType: string;
  fromStatus: string | null;
  toStatus: string | null;
  actorRole: string | null;
  comment: string | null;
  occurredAt: string;
}
export interface LaneBoardDetail {
  application: { reviewStatus: string; submittedAt: string | null; currentRevisionNo: number };
  revisions: LaneBoardRevision[];
  events: LaneBoardEvent[];
  certificate?: { status: string } | null;
}
export interface LaneBoardPayment {
  status: string;
}

/** Optional callback for an actor's On-Click action; when omitted the chip is a static indicator. */
export type LaneActionHandlers = Partial<Record<string, () => void>>;

export interface AnnualPlanLaneBoardProps {
  detail: LaneBoardDetail;
  payment?: LaneBoardPayment | null;
  isLo: boolean;
  /** Department On-Click handlers keyed by action key (approve / reject / request_changes). */
  departmentHandlers?: LaneActionHandlers;
  /** Company On-Click handlers keyed by action key (create / submit / cancel / pay). */
  companyHandlers?: LaneActionHandlers;
  actionsDisabled?: boolean;
}

const fmtWhen = (s: string | null): string => (s ? String(s).slice(0, 16).replace("T", " ") : "—");

const tr = (isLo: boolean, lo: string, en: string) => (isLo ? lo : en);

const TONE_CHIP: Record<ActionTone, string> = {
  primary: "border-sky-300 text-sky-700 dark:text-sky-300",
  danger: "border-red-300 text-red-600 dark:text-red-300",
  warning: "border-amber-300 text-amber-700 dark:text-amber-300",
  success: "border-emerald-300 text-emerald-700 dark:text-emerald-300",
  neutral: "border-slate-300 text-slate-600 dark:text-slate-300",
};
const TONE_BTN: Record<ActionTone, string> = {
  primary: "bg-sky-600 hover:bg-sky-700 text-white border-transparent",
  danger: "bg-red-600 hover:bg-red-700 text-white border-transparent",
  warning: "bg-amber-500 hover:bg-amber-600 text-white border-transparent",
  success: "bg-emerald-600 hover:bg-emerald-700 text-white border-transparent",
  neutral: "bg-slate-500 hover:bg-slate-600 text-white border-transparent",
};

const STEP_DOT: Record<LaneStepStatus, string> = {
  done: "bg-emerald-500 border-emerald-500 text-white",
  current: "bg-amber-400 border-amber-400 text-white",
  attention: "bg-orange-500 border-orange-500 text-white",
  rejected: "bg-red-500 border-red-500 text-white",
  waiting: "bg-white dark:bg-[#1a1d2e] border-slate-300 dark:border-[#2d3348] text-slate-400",
};
const STEP_BADGE: Record<LaneStepStatus, string> = {
  done: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
  current: "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
  attention: "bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300",
  rejected: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300",
  waiting: "bg-slate-100 text-slate-500 dark:bg-[#151827] dark:text-slate-400",
};

function StepIcon({ status }: { status: LaneStepStatus }) {
  if (status === "done") return <CheckIcon className="h-3.5 w-3.5" aria-hidden />;
  if (status === "rejected") return <XIcon className="h-3.5 w-3.5" aria-hidden />;
  if (status === "attention") return <AlertTriangleIcon className="h-3.5 w-3.5" aria-hidden />;
  if (status === "current") return <ClockIcon className="h-3.5 w-3.5" aria-hidden />;
  return <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />;
}

/** A single mode-tagged action: a real button when a handler is wired, else a static chip. */
function ActionChip({
  action,
  isLo,
  onClick,
  disabled,
}: {
  action: LaneAction;
  isLo: boolean;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const label = tr(isLo, action.labelLo, action.labelEn);
  const modeBadge = (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[10px] font-semibold leading-none",
        action.mode === "auto" ? "bg-blue-100 text-blue-700" : "bg-red-100 text-red-700",
      )}
      title={action.mode === "auto" ? tr(isLo, "ອັດຕະໂນມັດ", "Auto") : tr(isLo, "ກົດເອງ", "On-Click")}
    >
      {action.mode === "auto" ? <ZapIcon className="h-2.5 w-2.5" /> : <MousePointerClickIcon className="h-2.5 w-2.5" />}
      {action.mode === "auto" ? "Auto" : "Click"}
    </span>
  );

  const interactive = Boolean(onClick) && action.available && action.mode === "onclick";
  if (interactive) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        data-testid={`lane-action-${action.key}`}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition disabled:opacity-50",
          TONE_BTN[action.tone],
        )}
      >
        <span>{label}</span>
        {modeBadge}
      </button>
    );
  }
  return (
    <div
      data-testid={`lane-action-${action.key}`}
      aria-disabled={!action.available}
      className={cn(
        "flex w-full items-center justify-between gap-2 rounded-lg border bg-white/60 px-3 py-2 text-sm font-medium dark:bg-[#151827]",
        TONE_CHIP[action.tone],
        !action.available && "opacity-45",
      )}
    >
      <span>{label}</span>
      {modeBadge}
    </div>
  );
}

function Lane({
  title,
  subtitle,
  icon,
  accent,
  children,
  testId,
}: {
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  accent: string;
  children: React.ReactNode;
  testId: string;
}) {
  return (
    <section
      data-testid={testId}
      className="flex flex-col rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#151827] overflow-hidden"
    >
      <header className={cn("flex items-center gap-2 px-4 py-3 text-white", accent)}>
        {icon}
        <div>
          <div className="text-sm font-semibold leading-tight">{title}</div>
          {subtitle && <div className="text-[11px] opacity-90 leading-tight">{subtitle}</div>}
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-2 p-3">{children}</div>
    </section>
  );
}

export function AnnualPlanLaneBoard({
  detail,
  payment,
  isLo,
  departmentHandlers,
  companyHandlers,
  actionsDisabled,
}: AnnualPlanLaneBoardProps) {
  const [showHistory, setShowHistory] = useState(false);
  const model = deriveLaneModel({
    reviewStatus: detail.application.reviewStatus,
    submittedAt: detail.application.submittedAt,
    paymentStatus: payment?.status ?? null,
    certificateStatus: detail.certificate?.status ?? null,
  });

  const companyStatusTone: Record<ActionTone, string> = TONE_CHIP;

  return (
    <div className="space-y-4" data-testid="annual-plan-lane-board">
      {/* On-Click vs Auto legend */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span className="font-medium">{tr(isLo, "ຄຳອະທິບາຍ", "Legend")}:</span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-white">
            <MousePointerClickIcon className="h-2.5 w-2.5" />
          </span>
          {tr(isLo, "ກົດເອງ (On-Click)", "On-Click")}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-blue-500 text-white">
            <ZapIcon className="h-2.5 w-2.5" />
          </span>
          {tr(isLo, "ອັດຕະໂນມັດ (Auto)", "Auto")}
        </span>
      </div>

      {/* Three lanes */}
      <div className="grid gap-3 md:grid-cols-3">
        <Lane
          testId="lane-company"
          title={tr(isLo, "ບໍລິສัด", "Company")}
          subtitle="บริษัท"
          icon={<Building2Icon className="h-5 w-5" />}
          accent="bg-slate-600"
        >
          <div
            className={cn(
              "mb-1 self-start rounded-full border px-2.5 py-1 text-xs font-medium",
              companyStatusTone[model.company.pill.tone],
            )}
            data-testid="lane-company-status"
          >
            {tr(isLo, model.company.pill.labelLo, model.company.pill.labelEn)}
          </div>
          {model.company.actions.map((a) => (
            <ActionChip
              key={a.key}
              action={a}
              isLo={isLo}
              onClick={companyHandlers?.[a.key]}
              disabled={actionsDisabled}
            />
          ))}
        </Lane>

        <Lane
          testId="lane-department"
          title={tr(isLo, "ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່", "Dept. of Geology & Mines")}
          subtitle="กรมธรณีศาสตร์และบ่อแร่"
          icon={<LandmarkIcon className="h-5 w-5" />}
          accent="bg-sky-600"
        >
          <p className="mb-1 text-xs text-muted-foreground">
            {tr(isLo, "ອະນຸມັດ / ແຈ້ງແກ້ໄຂ / ປະຕິເສດ", "Approve / request revision / reject")}
          </p>
          {model.department.actions.map((a) => (
            <ActionChip
              key={a.key}
              action={a}
              isLo={isLo}
              onClick={departmentHandlers?.[a.key]}
              disabled={actionsDisabled}
            />
          ))}
        </Lane>

        <Lane
          testId="lane-ministry"
          title={tr(isLo, "ກະຊວງອຸດສາຫะກຳ ແລະ ການຄ້າ", "Ministry of Industry & Commerce")}
          subtitle="กระทรวงอุตสาหกรรมและการค้า"
          icon={<ShieldCheckIcon className="h-5 w-5" />}
          accent="bg-amber-600"
        >
          <p className="mb-1 text-xs text-muted-foreground">
            {tr(isLo, "ລົງລາຍເຊັນ ແລະ ອອກໃບຢັ້ງຢືນ ໂດຍລະບົບ", "System-driven signature & certificate")}
          </p>
          {model.ministry.actions.map((a) => (
            <ActionChip key={a.key} action={a} isLo={isLo} disabled={actionsDisabled} />
          ))}
        </Lane>
      </div>

      {/* 4-step workflow tracker */}
      <div
        className="rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-4"
        data-testid="lane-tracker"
      >
        <div className="mb-3 text-sm font-semibold">{tr(isLo, "ຂັ້ນຕອນວຽກ (4 ຂັ້ນຕອນ)", "Workflow tracker (4 steps)")}</div>
        <ol className="space-y-0">
          {model.steps.map((step: LaneStep, i) => (
            <li key={step.key} className="flex gap-3" data-testid={`lane-step-${step.key}`}>
              <div className="flex flex-col items-center">
                <span
                  className={cn(
                    "flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold",
                    STEP_DOT[step.status],
                  )}
                  data-status={step.status}
                >
                  <StepIcon status={step.status} />
                </span>
                {i < model.steps.length - 1 && (
                  <span
                    className={cn(
                      "w-px flex-1 min-h-[1.25rem]",
                      step.status === "done" ? "bg-emerald-400" : "bg-slate-200 dark:bg-[#2d3348]",
                    )}
                  />
                )}
              </div>
              <div className="flex flex-1 flex-wrap items-center justify-between gap-2 pb-4">
                <div>
                  <div className="text-sm font-medium">
                    {tr(isLo, `ຂັ້ນຕອນ ${step.no}`, `Step ${step.no}`)} · {tr(isLo, step.labelLo, step.labelEn)}
                  </div>
                  {step.auto && (
                    <span className="mt-0.5 inline-flex items-center gap-1 rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                      <ZapIcon className="h-2.5 w-2.5" /> Auto
                    </span>
                  )}
                </div>
                <span
                  className={cn("rounded-full px-2.5 py-1 text-xs font-medium", STEP_BADGE[step.status])}
                  data-testid={`lane-step-status-${step.key}`}
                >
                  {tr(isLo, step.statusLo, step.statusEn)}
                </span>
              </div>
            </li>
          ))}
        </ol>
      </div>

      {/* Version history + audit trail */}
      <div className="rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          className="flex w-full items-center justify-between px-4 py-3 text-sm font-semibold"
          aria-expanded={showHistory}
          data-testid="lane-history-toggle"
        >
          <span>
            {tr(isLo, "ປະຫວັດສະບັບ ແລະ ບັນທຶກການກວດສອບ", "Version history & audit trail")}
            <span className="ml-2 text-xs font-normal text-muted-foreground">
              ({detail.revisions.length} / {detail.events.length})
            </span>
          </span>
          <ChevronDownIcon className={cn("h-4 w-4 transition-transform", showHistory && "rotate-180")} />
        </button>
        {showHistory && (
          <div className="grid gap-4 border-t border-[#e2e8f0] dark:border-[#2d3348] p-4 md:grid-cols-2">
            {/* Version history */}
            <div data-testid="lane-version-history">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {tr(isLo, "ປະຫວັດສະບັບ", "Version history")}
              </div>
              {detail.revisions.length === 0 ? (
                <p className="text-xs text-muted-foreground">—</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {detail.revisions.map((r) => (
                    <li key={r.id} className="flex items-start gap-2" data-testid={`lane-revision-${r.revisionNo}`}>
                      <span className="mt-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded bg-slate-100 px-1 font-semibold tabular-nums dark:bg-[#151827]">
                        v{r.revisionNo}
                      </span>
                      <span className="flex-1">
                        <span className="text-muted-foreground tabular-nums">{fmtWhen(r.submittedAt)}</span>
                        {r.changeSummary && <span className="block text-foreground">{r.changeSummary}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {/* Audit trail */}
            <div data-testid="lane-audit-trail">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {tr(isLo, "ບັນທຶກການກວດສอบ", "Audit trail")}
              </div>
              {detail.events.length === 0 ? (
                <p className="text-xs text-muted-foreground">—</p>
              ) : (
                <ul className="space-y-1.5 text-xs">
                  {detail.events.map((e) => (
                    <li key={e.id} className="flex flex-wrap items-baseline gap-x-2" data-testid={`lane-event-${e.id}`}>
                      <span className="text-muted-foreground tabular-nums">{fmtWhen(e.occurredAt)}</span>
                      <span className="font-mono text-foreground">{e.eventType}</span>
                      {e.fromStatus && e.toStatus && (
                        <span className="text-muted-foreground">
                          {e.fromStatus} → {e.toStatus}
                        </span>
                      )}
                      {e.actorRole && <span className="rounded bg-slate-100 px-1 dark:bg-[#151827]">{e.actorRole}</span>}
                      {e.comment && <span className="w-full text-muted-foreground">· {e.comment}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AnnualPlanLaneBoard;
