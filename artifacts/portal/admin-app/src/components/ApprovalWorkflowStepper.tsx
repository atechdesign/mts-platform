/**
 * Shared approval-workflow stepper sidebar.
 *
 * The same UI was inlined into CreateResourceCalculationPage and (later)
 * CreateSalesDeclarationForm — extracted here so the same component
 * powers all create/edit forms (annual quota, sales plan, sales
 * declaration, resource calculation) without copy-paste drift.
 *
 * Usage:
 *   <ApprovalWorkflowStepper
 *     module="quota_request"       // matches /api/approval-workflows[].module
 *     currentStepIndex={0}
 *     lo={true}
 *   />
 *
 * The component:
 *   - fetches /api/approval-workflows and picks the active workflow for
 *     the given `module`
 *   - renders an empty state (with link to /approval-workflow) when no
 *     workflow is configured
 *   - renders a vertical stepper with circle indicators, connector lines,
 *     status badges (Done/In progress/Waiting) and color rotation per
 *     step
 *   - toggles a History panel via the ປະຫວັດ button (placeholder text
 *     until a real audit-trail API ships)
 */
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2Icon,
  CheckIcon,
  HistoryIcon,
} from "lucide-react";

export interface ApprovalWorkflowStepperProps {
  /** Module key matching the workflow registry. Common values:
   *  - "resource_calculation"
   *  - "quota_request"           (annual quota AND sales plan use this)
   *  - "mineral_sales_declaration"
   *  - "transport_permit"
   *  - "company_registration" */
  module: string;
  /** 0-based index of the step that's currently in progress. Steps
   *  before this are rendered as Done; steps after are rendered as
   *  Waiting. */
  currentStepIndex?: number;
  /** UI language toggle — true → Lao labels, false → English. */
  lo?: boolean;
  /** Optional title override. Defaults to the per-module label below. */
  title?: string;
  /** Optional subtitle override (small text under the title). */
  subtitle?: string;
  className?: string;
}

// Internal display shape — flattened from the API payload so the
// renderer doesn't have to deal with three different step schemas.
interface WorkflowStepView {
  id: string;
  labelShort: string;
  approver: string;
  approverShort: string;
  role: string;
  type: string;
}

const MODULE_LABELS: Record<string, { lo: string; en: string }> = {
  resource_calculation: {
    lo: "ການຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    en: "Resource Calculation",
  },
  quota_request: {
    lo: "ໂຄຕ້າປະຈຳປີ / ແຜນຈຳໜ່າຍ",
    en: "Annual Quota / Sales Plan",
  },
  mineral_sales_declaration: {
    lo: "ການແຈ້ງຈຳໜ່າຍແຮ່ທາດ",
    en: "Mineral Sales Declaration",
  },
};

export function ApprovalWorkflowStepper({
  module,
  currentStepIndex = 0,
  lo = true,
  title,
  subtitle,
  className = "",
}: ApprovalWorkflowStepperProps) {
  const [showHistory, setShowHistory] = useState(false);

  const { data: liveWorkflows = [] } = useQuery<any[]>({
    queryKey: ["/assets/api/approval-workflows"],
    queryFn: async () => {
      try {
        const res = await fetch("/assets/api/approval-workflows", {
          credentials: "include",
        });
        if (!res.ok) return [];
        const json = await res.json();
        return Array.isArray(json)
          ? json
          : Array.isArray(json?.data)
            ? json.data
            : [];
      } catch {
        return [];
      }
    },
    staleTime: 30_000,
  });

  // Pick the first active workflow that matches the requested module.
  // The API exposes the module key under either `moduleId` or `module`
  // depending on the workflow's age, so we read both.
  const steps: WorkflowStepView[] = useMemo(() => {
    const wf = liveWorkflows.find((w: any) => {
      const mid = w?.moduleId || w?.module;
      return (
        mid === module && w?.status !== "inactive" && w?.isActive !== false
      );
    });
    if (!wf || !Array.isArray(wf.steps) || wf.steps.length === 0) return [];
    return wf.steps.map((s: any, idx: number) => {
      const labelShort = String(s.name || s.labelShort || `ຂັ້ນ ${idx + 1}`);
      const approverNames: string[] = Array.isArray(s.approverUsers)
        ? s.approverUsers.map((u: any) => u?.name).filter(Boolean)
        : s.approverUser?.name
          ? [s.approverUser.name]
          : s.approver
            ? [String(s.approver)]
            : [];
      const approver = approverNames.join(" / ");
      const approverShort =
        approverNames.length > 1
          ? approverNames
              .map((n) => n.split(/\s+/).filter(Boolean).slice(0, 1).join(""))
              .join(" / ")
          : approver.split(/\s+/).filter(Boolean).slice(0, 2).join("") ||
            approver;
      return {
        id: String(s.id || `${module}_s${idx + 1}`),
        labelShort,
        approver,
        approverShort,
        role: String(s.approverUser?.positionName || s.role || ""),
        type: String(s.stepType || s.type || "approve"),
      };
    });
  }, [liveWorkflows, module]);

  // Reset history toggle when module changes (e.g. user navigates
  // between create pages) — avoids carrying open state across modules.
  useEffect(() => {
    setShowHistory(false);
  }, [module]);

  const moduleLabel =
    MODULE_LABELS[module] ??
    ({ lo: module, en: module } as { lo: string; en: string });
  const resolvedSubtitle =
    subtitle ?? (lo ? moduleLabel.lo : moduleLabel.en);
  const resolvedTitle = title ?? (lo ? "ຂັ້ນຕອນການອະນຸມັດ" : "Approval Workflow");

  return (
    <div
      className={`bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl overflow-hidden ${className}`}
    >
      {/* Header bar — tinted indigo→lavender gradient, mirrors the
          resource-calc / sales-declaration sidebar chrome. */}
      <div className="rounded-t-xl px-4 sm:px-5 py-3 bg-gradient-to-br from-[#eef2ff] via-[#f0eeff] to-[#f5f3ff] dark:from-[#1e1b4b]/60 dark:via-[#262057]/50 dark:to-[#2d2563]/40 border-b border-[#c7d2fe] dark:border-[#2d3348] flex items-center gap-2.5">
        <div className="size-8 rounded-lg bg-white dark:bg-[#16192a] border border-[#c7d2fe] dark:border-[#2d3348] flex items-center justify-center shrink-0 shadow-sm">
          <CheckCircle2Icon className="size-4 text-[#4f46e5]" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-[#202020] dark:text-white text-sm leading-tight">
            {resolvedTitle}
          </h3>
          <p className="text-[10px] text-[#64748b] mt-0.5 truncate">
            {resolvedSubtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="bg-white dark:bg-[#16192a] text-[#4f46e5] border border-[#c7d2fe] px-2 py-0.5 rounded-lg text-[10px] font-semibold shrink-0">
            {steps.length} {lo ? "ຂັ້ນ" : "steps"}
          </span>
          <button
            type="button"
            onClick={() => setShowHistory((h) => !h)}
            className="flex items-center gap-1 text-[10px] text-[#4f46e5] hover:underline shrink-0"
            data-testid="btn-workflow-history-toggle"
          >
            <HistoryIcon className="size-3" />
            {lo ? "ປະຫວັດ" : "History"}
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        {steps.length === 0 && (
          <div className="rounded-xl border border-dashed border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] p-4 text-center">
            <p className="text-sm font-medium text-[#475569] dark:text-[#94a3b8]">
              {lo
                ? "ຍັງບໍ່ມີ Workflow ຂັ້ນຕອນອະນຸມັດ"
                : "No approval workflow configured yet"}
            </p>
            <p className="text-[11px] text-[#94a3b8] mt-1">
              {lo
                ? `ກະລຸນາສ້າງ Workflow ສຳລັບໂມດູນ "${moduleLabel.lo}" ໃນໜ້າ`
                : `Please set up the workflow for module "${moduleLabel.en}" at`}
              <code className="font-mono mx-1 px-1 rounded bg-white dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348]">
                /approval-workflow
              </code>
            </p>
          </div>
        )}

        {/* Vertical steps */}
        <div className="flex flex-col space-y-0">
          {steps.map((step, idx) => {
            const isCompleted = idx < currentStepIndex;
            const isCurrent = idx === currentStepIndex;
            const stepBgColors = [
              "bg-[#4f46e5]",
              "bg-[#0891b2]",
              "bg-[#16a34a]",
              "bg-[#d97706]",
              "bg-[#7c3aed]",
            ];
            const stepTextColors = [
              "text-[#4f46e5]",
              "text-[#0891b2]",
              "text-[#16a34a]",
              "text-[#d97706]",
              "text-[#7c3aed]",
            ];
            const stepLightBg = [
              "bg-[#eef2ff]",
              "bg-[#ecfeff]",
              "bg-[#f0fdf4]",
              "bg-[#fffbeb]",
              "bg-[#f5f3ff]",
            ];
            const stepBorderColors = [
              "border-[#c7d2fe]",
              "border-[#a5f3fc]",
              "border-[#bbf7d0]",
              "border-[#fde68a]",
              "border-[#ddd6fe]",
            ];
            const ci = idx % 5;
            const initials =
              step.approverShort
                .split(" ")
                .map((w) => w[0])
                .filter(Boolean)
                .slice(0, 2)
                .join("")
                .toUpperCase() || (idx + 1).toString();
            return (
              <div key={step.id} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold text-xs transition-all ${
                      isCompleted
                        ? "bg-[#16a34a] text-white"
                        : isCurrent
                          ? `${stepBgColors[ci]} text-white ring-4 ring-offset-1 ${stepBgColors[ci]}/20`
                          : "bg-[#e2e8f0] text-[#94a3b8]"
                    }`}
                  >
                    {isCompleted ? (
                      <CheckIcon className="size-4" />
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                  </div>
                  {idx < steps.length - 1 && (
                    <div
                      className={`w-0.5 flex-1 my-1 min-h-[28px] transition-colors ${
                        isCompleted ? "bg-[#16a34a]/50" : "bg-[#e2e8f0]"
                      }`}
                    />
                  )}
                </div>

                <div
                  className={`flex-1 mb-3 rounded-xl border p-3 transition-colors ${
                    isCompleted
                      ? "bg-[#f0fdf4] border-[#bbf7d0]"
                      : isCurrent
                        ? `${stepLightBg[ci]} ${stepBorderColors[ci]}`
                        : "bg-[#f8fafc] border-[#e2e8f0]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <p
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        isCompleted
                          ? "text-[#16a34a]"
                          : isCurrent
                            ? stepTextColors[ci]
                            : "text-[#94a3b8]"
                      }`}
                    >
                      {lo ? "ຂັ້ນ" : "Step"} {idx + 1}: {step.labelShort}
                    </p>
                    {isCompleted && (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-[#16a34a] bg-[#dcfce7] px-1.5 py-0.5 rounded-full shrink-0">
                        <CheckCircle2Icon className="size-2.5" />{" "}
                        {lo ? "ສຳເລັດ" : "Done"}
                      </span>
                    )}
                    {isCurrent && (
                      <span
                        className={`inline-flex items-center gap-0.5 text-[9px] font-bold ${stepTextColors[ci]} px-1.5 py-0.5 rounded-full shrink-0`}
                        style={{ backgroundColor: "rgba(79,70,229,0.10)" }}
                      >
                        ● {lo ? "ກຳລັງດຳເນີນ" : "In progress"}
                      </span>
                    )}
                    {!isCompleted && !isCurrent && (
                      <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-[#94a3b8] bg-[#f1f5f9] px-1.5 py-0.5 rounded-full shrink-0">
                        ○ {lo ? "ລໍຖ້າ" : "Waiting"}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white text-[11px] font-bold ${
                        isCompleted
                          ? "bg-[#16a34a]"
                          : isCurrent
                            ? stepBgColors[ci]
                            : "bg-[#cbd5e1]"
                      }`}
                    >
                      {initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-xs font-semibold truncate leading-tight ${
                          !isCompleted && !isCurrent
                            ? "text-[#94a3b8]"
                            : "text-[#1e293b] dark:text-white"
                        }`}
                      >
                        {step.approverShort ||
                          (lo ? "ບໍ່ມີຜູ້ອະນຸມັດ" : "Unassigned")}
                      </p>
                      <p
                        className={`text-[10px] truncate ${
                          !isCompleted && !isCurrent
                            ? "text-[#cbd5e1]"
                            : "text-[#64748b]"
                        }`}
                      >
                        {step.role || step.type}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {showHistory && (
          <div className="mt-1 pt-3 border-t border-[#e2e8f0] dark:border-[#2d3348]">
            <p className="text-xs font-semibold text-[#64748b] mb-2">
              {lo ? "ປະຫວັດການດຳເນີນງານ" : "Activity history"}
            </p>
            <p className="text-xs text-[#94a3b8]">
              {lo
                ? "ຍັງບໍ່ມີປະຫວັດການດຳເນີນງານ — ກົດສົ່ງເພື່ອເລີ່ມ"
                : "No activity yet — submit the form to start."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
