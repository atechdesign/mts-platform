import { useLanguage } from "@/lib/useLanguage";
import {
  ArrowLeftIcon,
  SearchIcon,
  PlusCircleIcon,
  TrashIcon,
  EyeIcon,
  UploadIcon,
  CalendarIcon,
  ChevronDownIcon,
  RefreshCwIcon,
  CameraIcon,
  CheckCircle2Icon,
  ClockIcon,
  ScanLineIcon,
  LoaderIcon,
  CheckIcon,
  BuildingIcon,
  ZoomInIcon,
  ZoomOutIcon,
  DownloadIcon,
  PrinterIcon,
  XIcon,
  ExternalLinkIcon,
  FileTextIcon,
  HistoryIcon,
  BadgeCheckIcon,
  GlobeIcon,
  BarChart3Icon,
  CalculatorIcon,
  CopyIcon,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { useToast } from "@/hooks/use-toast";
import {
  saveCalculation,
  updateCalculation,
  getCalculationById,
  generateCalculationId,
  cleanCompanyPhone,
  isResourceCalculationWorkflow,
  type SavedCalculation,
  type TransportPrefill,
  type WorkflowStep,
  workflowDefinitionToCalculationSteps,
} from "@/lib/calculationStore";
import { queryClient } from "@/lib/queryClient";
import {
  scanFile,
  scanDocumentApi,
  type OcrExtractedData,
} from "@/lib/ocrScanner";
import { refineOcrWithLlm, mergeOcrResults } from "@/lib/ocrLlmRefiner";
import { parseLaoAddress } from "@/lib/parseLaoAddress";
import { type CompanyData } from "@/lib/companyData";
import { useQuery } from "@tanstack/react-query";
import { fetchAllPages } from "@/lib/fetchAllPages";
import laoEmblemPath from "@assets/Emblem_of_Laos.png.webp";
import {
  isIronMineral,
  fetchIronOrePrice,
  getQualityRangeForIron,
  getIronOreConfig,
  getDefaultIronOreConfig,
  computeIronOreTierPrice,
  getIronOreFormulaSteps,
  IRON_ORE_FALLBACK,
  type IronOreConfig,
  type IronOrePriceResponse,
} from "@/lib/ironOreConfig";
import { notifyCalculationCreated } from "@/lib/notifications";
import { getCalculationDocumentNumbers } from "@/lib/documentNumber";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { NumberInput } from "@/components/NumberInput";
import { UnitInputCluster } from "@/components/UnitInputCluster";
import { getMineralRecord } from "@/lib/useMineralOverrides";
import { compactIncludes, normalizeSearchText } from "@/lib/searchText";
import {
  findBestCompanyMatch,
  getSignificantWords,
  scoreCompanyMatch,
} from "@/lib/companyMatch";
import { type WorkflowStepDisplay } from "@/lib/approvalWorkflowData";
import { useMineralRates } from "@/hooks/useMineralRates";
import {
  DEFAULT_MARKET_PRICES,
  MINERAL_LAO_TO_VALUE,
  MINERAL_TYPE_OPTIONS as STATIC_MINERAL_TYPE_OPTIONS,
  TROY_OZ_TO_GRAM,
  calculateResourceFormula,
  getDefaultUnit,
  getMineralLabel as getSharedMineralLabel,
  getQtyInPricingUnit as getSharedQtyInPricingUnit,
  getRate as getSharedRate,
  getUnitLabel,
  getUnitShort,
  isCustomPricingMineral,
  isGoldMineral,
  isLmeMineral,
  isPotashMineral,
  isPreciousMetal,
  type QuantityUnit,
} from "@/lib/resourceFormula";
import {
  fetchFormulaConfig,
  getEffectiveResourceRate,
  getIronSourceConfig,
  getMineralRuntimeFormulaConfig,
  getOfficialPriceConfig,
  getPriceRange,
  getPriceSelector,
  getPriceSourceUrl,
  getPriceTargetValue,
  type FormulaConfigPayload,
  type IronSourceConfig,
  type OfficialPriceConfig,
} from "@/lib/formulaConfig";

interface UploadedFile {
  id: number;
  name: string;
  // `size` and `file` are optional because pre-existing uploads loaded
  // in edit mode come from the saved record as URLs only — we don't
  // have the original File object or its byte size to display.
  size?: number;
  type: string;
  url: string;
  file?: File;
}

interface HistoryEntry {
  actor: string;
  action: string;
  at: string;
}

// Convert a calc item's cluster-internal (qty, unit) into its
// submission shape, normalizing precious metals from oz (the cluster's
// LBMA-pricing base unit) back to grams — what quota_plans store and
// what sales_declarations.volume aggregates against in
// /quota-management. Without this conversion, the declaration row
// records an oz-magnitude volume against a gram-denominated plan, so
// a 1,000 g entry only deducts ~32 g of quota (see
// mts-api-v3/src/routes/calculations.ts:491 buildDeclarationGroups,
// which drops quantityUnit, and production.ts schema with no `unit`
// column on sales_declarations).
function normalizeQuantityForSubmit(
  mineralType: string,
  quantity: string,
  quantityUnit: QuantityUnit,
): { quantity: string; quantityUnit: QuantityUnit } {
  if (isPreciousMetal(mineralType) && quantityUnit === "oz") {
    const qtyOz = parseFloat(quantity || "0");
    if (Number.isFinite(qtyOz)) {
      return {
        quantity: String(qtyOz * TROY_OZ_TO_GRAM),
        quantityUnit: "gram",
      };
    }
  }
  return { quantity, quantityUnit };
}

// Inverse of normalizeQuantityForSubmit — rehydrate cluster state
// from a saved precious-metal calc whose volume is in grams. Preserves
// the UnitInputCluster's base-unit invariant (oz for gold) during
// edit-mode load so a re-opened submission renders identically to the
// just-created one.
function rehydrateQuantityFromStored(
  mineralType: string,
  quantity: string,
  quantityUnit: QuantityUnit,
): { quantity: string; quantityUnit: QuantityUnit } {
  if (isPreciousMetal(mineralType) && quantityUnit === "gram") {
    const qtyG = parseFloat(quantity || "0");
    if (Number.isFinite(qtyG) && qtyG > 0) {
      return {
        quantity: String(qtyG / TROY_OZ_TO_GRAM),
        quantityUnit: "oz",
      };
    }
  }
  return { quantity, quantityUnit };
}

interface WorkflowStepperProps {
  steps: WorkflowStepDisplay[];
  currentStepIndex: number;
  history: HistoryEntry[];
}

function WorkflowStepper({
  steps,
  currentStepIndex,
  history,
}: WorkflowStepperProps) {
  const [showHistory, setShowHistory] = useState(false);
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl overflow-hidden">
      {/* Header bar — tinted indigo→lavender gradient differentiates
          this sidebar card from the white-headered form cards on the
          left while staying within the same indigo palette. */}
      <div className="rounded-t-xl px-4 sm:px-5 py-3 bg-gradient-to-br from-[#eef2ff] via-[#f0eeff] to-[#f5f3ff] dark:from-[#1e1b4b]/60 dark:via-[#262057]/50 dark:to-[#2d2563]/40 border-b border-[#c7d2fe] dark:border-[#2d3348] flex items-center gap-2.5">
        <div className="size-8 rounded-lg bg-white dark:bg-[#16192a] border border-[#c7d2fe] dark:border-[#2d3348] flex items-center justify-center shrink-0 shadow-sm">
          <CheckCircle2Icon className="size-4 text-[#4f46e5]" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-[#202020] dark:text-white text-sm leading-tight">
            ຂັ້ນຕອນການອະນຸມັດ
          </h3>
          <p className="text-[10px] text-[#64748b] mt-0.5">Approval Workflow</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="bg-white dark:bg-[#16192a] text-[#4f46e5] border border-[#c7d2fe] dark:border-[#312e5f] px-2 py-0.5 rounded-lg text-[10px] font-semibold shrink-0">
            {steps.length} ຂັ້ນ
          </span>
          <button
            type="button"
            onClick={() => setShowHistory((h) => !h)}
            className="flex items-center gap-1 text-[10px] text-[#4f46e5] hover:underline shrink-0"
          >
            <HistoryIcon className="size-3" />
            ປະຫວັດ
          </button>
        </div>
      </div>

      <div className="p-4 sm:p-5">

      {/* Empty state — surfaces when no workflow is configured for
          this module so the user knows where to set it up. */}
      {steps.length === 0 && (
        <div className="rounded-xl border border-dashed border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] p-4 text-center">
          <p className="text-sm font-medium text-[#475569] dark:text-[#94a3b8]">
            ຍັງບໍ່ມີ Workflow ຂັ້ນຕອນອະນຸມັດ
          </p>
          <p className="text-[11px] text-[#94a3b8] mt-1">
            ກະລຸນາສ້າງ Workflow ສຳລັບໂມດູນ "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ" ໃນໜ້າ
            <code className="font-mono mx-1 px-1 rounded bg-white dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348]">
              /approval-workflow
            </code>
            ກ່ອນ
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
            "border-[#c7d2fe] dark:border-[#312e5f]",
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
              {/* Left: step circle + connector line */}
              <div className="flex flex-col items-center">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 font-bold text-xs transition-all
         ${isCompleted ? "bg-[#16a34a] text-white" : isCurrent ? `${stepBgColors[ci]} text-white ring-4 ring-offset-1 ${stepBgColors[ci]}/20` : "bg-[#e2e8f0] text-[#94a3b8]"}`}
                >
                  {isCompleted ? (
                    <CheckIcon className="size-4" />
                  ) : (
                    <span>{idx + 1}</span>
                  )}
                </div>
                {idx < steps.length - 1 && (
                  <div
                    className={`w-0.5 flex-1 my-1 min-h-[28px] transition-colors ${isCompleted ? "bg-[#16a34a]/50" : "bg-[#e2e8f0]"}`}
                  />
                )}
              </div>

              {/* Right: step card */}
              <div
                className={`flex-1 mb-3 rounded-xl border p-3 transition-colors
        ${isCompleted
                    ? "bg-[#f0fdf4] border-[#bbf7d0]"
                    : isCurrent
                      ? `${stepLightBg[ci]} ${stepBorderColors[ci]}`
                      : "bg-[#f8fafc] dark:bg-[#0f111a] border-[#e2e8f0] dark:border-[#2d3348]"
                  }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <p
                    className={`text-[10px] font-bold uppercase tracking-wider
          ${isCompleted ? "text-[#16a34a]" : isCurrent ? stepTextColors[ci] : "text-[#94a3b8]"}`}
                  >
                    ຂັ້ນ {idx + 1}: {step.labelShort}
                  </p>
                  {isCompleted && (
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-[#16a34a] bg-[#dcfce7] px-1.5 py-0.5 rounded-full shrink-0">
                      <CheckCircle2Icon className="size-2.5" /> ສຳເລັດ
                    </span>
                  )}
                  {isCurrent && (
                    <span
                      className={`inline-flex items-center gap-0.5 text-[9px] font-bold ${stepTextColors[ci]} px-1.5 py-0.5 rounded-full shrink-0`}
                      style={{ backgroundColor: "rgba(79,70,229,0.10)" }}
                    >
                      ● ກຳລັງດຳເນີນ
                    </span>
                  )}
                  {!isCompleted && !isCurrent && (
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-bold text-[#94a3b8] bg-[#f1f5f9] px-1.5 py-0.5 rounded-full shrink-0">
                      ○ ລໍຖ້າ
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-white text-[11px] font-bold
          ${isCompleted ? "bg-[#16a34a]" : isCurrent ? stepBgColors[ci] : "bg-[#cbd5e1]"}`}
                  >
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-xs font-semibold truncate leading-tight
           ${!isCompleted && !isCurrent ? "text-[#94a3b8]" : "text-[#1e293b] dark:text-white"}`}
                    >
                      {step.approverShort}
                    </p>
                    <p
                      className={`text-[10px] truncate
           ${!isCompleted && !isCurrent ? "text-[#cbd5e1]" : "text-[#64748b]"}`}
                    >
                      {step.role}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* History panel */}
      {showHistory && (
        <div className="mt-1 pt-3 border-t border-[#e2e8f0] dark:border-[#2d3348]">
          <p className="text-xs font-semibold text-[#64748b] mb-2">
            ປະຫວັດການດຳເນີນງານ
          </p>
          {history.length > 0 ? (
            <div className="flex flex-col gap-2">
              {history.map((entry, idx) => (
                <div key={idx} className="flex items-start gap-3 text-xs">
                  <div className="size-1.5 rounded-full bg-[#4f46e5] mt-1.5 shrink-0" />
                  <div className="flex flex-col">
                    <span className="text-[#202020] dark:text-white font-medium">
                      {entry.action}
                    </span>
                    <span className="text-[#64748b]">
                      {entry.actor} · {entry.at}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#94a3b8]">ຍັງບໍ່ມີປະຫວັດການດຳເນີນງານ</p>
          )}
        </div>
      )}
      </div>
    </div>
  );
}

const mineralLaoToValue = MINERAL_LAO_TO_VALUE;
const defaultMarketPrices = DEFAULT_MARKET_PRICES;

// Color palette rotated across the chips so a company with 7 minerals
// renders 7 distinct chips. Order matches a stable hash of the mineral
// name so the same mineral always gets the same color across renders.
const MINERAL_BADGE_PALETTE: Array<{
  color: string;
  dotColor: string;
}> = [
  { color: "bg-[#fef3c7] text-[#92400e]", dotColor: "bg-[#f59e0b]" },
  { color: "bg-[#dbeafe] text-[#1e40af]", dotColor: "bg-[#3b82f6]" },
  { color: "bg-[#f3e8ff] text-[#6b21a8]", dotColor: "bg-[#8b5cf6]" },
  { color: "bg-[#e0e7ff] text-[#3730a3]", dotColor: "bg-[#6366f1]" },
  { color: "bg-[#f1f5f9] text-[#334155] dark:text-[#cbd5e1]", dotColor: "bg-[#64748b]" },
  { color: "bg-[#dcfce7] text-[#166534]", dotColor: "bg-[#22c55e]" },
  { color: "bg-[#fce7f3] text-[#9f1239]", dotColor: "bg-[#ec4899]" },
  { color: "bg-[#fed7aa] text-[#9a3412]", dotColor: "bg-[#fb923c]" },
];

function pickBadgeColors(name: string, idx: number) {
  // Simple deterministic hash so the same mineral name always lands on
  // the same color slot regardless of the order it appears in the array.
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const slot = name ? hash % MINERAL_BADGE_PALETTE.length : idx % MINERAL_BADGE_PALETTE.length;
  return MINERAL_BADGE_PALETTE[slot];
}

interface ApprovalWorkflowStep {
  id: number;
  order: number;
  actionLao: string;
  actionEn: string;
  roleLao: string;
  roleEn: string;
  assigneeName: string;
  department: string;
  isRequired: boolean;
  status: "active" | "inactive";
  staffId?: string;
}

interface ApprovalWorkflow {
  id: number;
  nameLao: string;
  nameEn: string;
  description: string;
  status: "active" | "inactive";
  steps: ApprovalWorkflowStep[];
}

const DEFAULT_WORKFLOW_STEPS = [
  {
    action: "ເລີ່ມຕົ້ນ",
    name: "ຄຳສະຫວັນ ວິໄລສັກ",
    role: "ວິຊາການ",
    dept: "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
    status: "ກຳລັງດຳເນີນການ",
    statusType: "active" as const,
    avatar: "/figmaAssets/image-37.png",
  },
  {
    action: "ກວດສອບ",
    name: "ນ. ບຸນສະຫວັ່ງ ວິໄລສອນ",
    role: "ຫົວໜ້າພະແນກ",
    dept: "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
    status: "ລໍຖ້າ",
    statusType: "waiting" as const,
    avatar: "/figmaAssets/image-37.png",
  },
  {
    action: "ອະນຸມັດ",
    name: "ຈາມວົງ ບົວພັນ",
    role: "ຫົວໜ້າກົມ",
    dept: "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
    status: "ລໍຖ້າ",
    statusType: "waiting" as const,
    avatar: "/figmaAssets/image-37.png",
  },
  {
    action: "ແຈ້ງຊຳລະ",
    name: "ພະນັກງານການເງິນ",
    role: "ເຈົ້າໜ້າທີ",
    dept: "ກະຊວງການເງິນ",
    status: "ລໍຖ້າ",
    statusType: "waiting" as const,
    avatar: "/figmaAssets/image-37.png",
  },
  {
    action: "ອອກໃບຢັ້ງຢືນ",
    name: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
    role: "ຫົວໜ້າກົມ",
    dept: "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
    status: "ລໍຖ້າ",
    statusType: "waiting" as const,
    avatar: "/figmaAssets/image-37.png",
  },
  // The legacy 6th step "ຍື່ນຂໍ E-Permit / ການເຄື່ອນຍ້າຍແຮ່ທາດ"
  // was removed (Apr 2026): the resource calculation workflow has 5
  // steps. E-Permit issuance happens in its own module after the
  // calculation is approved.
];

type WFStep = {
  action: string;
  name: string;
  role: string;
  dept: string;
  status: string;
  statusType: "completed" | "pending" | "active" | "waiting";
  avatar: string;
};

/**
 * @deprecated Legacy localStorage fallback — always returns [] now that
 * approval workflows are stored in the DB and served via /api/approval-workflows.
 * Kept as a stub so the call site at line ~3660 degrades to the API-first branch.
 */
function getWorkflowsFromStorage(): ApprovalWorkflow[] {
  return [];
}

function workflowToSteps(wf: ApprovalWorkflow): WFStep[] {
  // Workflow steps saved from `/approval-workflow` use the UI Step shape
  // ({ role, approver, ... }). Older / DB-mapped variants may instead carry
  // { roleLao, assigneeName }. Read both shapes so user-configured workflows
  // drive the calculation regardless of which field is populated.
  const sorted = [...wf.steps]
    .filter((s) => (s as any).status !== "inactive")
    .sort((a, b) => ((a as any).order ?? 0) - ((b as any).order ?? 0));
  if (sorted.length === 0) return DEFAULT_WORKFLOW_STEPS;
  return sorted.map((rawStep, idx) => {
    const step = rawStep as unknown as {
      actionLao?: string;
      action?: string;
      name?: string;
      role?: string;
      roleLao?: string;
      approver?: string;
      assigneeName?: string;
      department?: string;
      fromDept?: string;
      toAction?: string;
      approverUser?: { name?: string; positionName?: string };
      approverUsers?: { name?: string; positionName?: string }[];
    };
    const roleText = step.roleLao || step.role || "";
    const multiApproverNames =
      step.approverUsers && step.approverUsers.length > 0
        ? step.approverUsers
          .map((u) => u?.name)
          .filter((n): n is string => Boolean(n))
          .join(" / ")
        : step.approverUser?.name || "";
    const approverName =
      multiApproverNames || step.assigneeName || step.approver || "";
    const actionText =
      step.actionLao || step.action || step.toAction || step.name || "";
    return {
      action: actionText,
      name: approverName || roleText,
      role: roleText || step.department || "",
      dept: step.department || step.fromDept || "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ",
      status: idx === 0 ? "ກຳລັງດຳເນີນການ" : "ລໍຖ້າ",
      statusType: idx === 0 ? ("pending" as const) : ("waiting" as const),
      avatar: "/figmaAssets/image-37.png",
    };
  });
}

/**
 * Resolve the form's per-item uploadedFiles state into stable URL lists.
 * - Already-uploaded entries (have `url`) pass through.
 * - New picks (have `file`) are POSTed to /api/upload in one batch,
 *   then the returned URLs are mapped back to their source item by
 *   tracking the upload order.
 *
 * Returns both the per-item grouping (so each ລາຍການ keeps its own
 * attachments on the saved record) and a flat union (so callers that
 * still read the top-level `uploadedFiles` array — e.g. the salesNotice
 * tab — keep working without a schema migration).
 */
async function resolveUploadedFiles(
  filesByItem: Record<number, UploadedFile[]>,
): Promise<{
  perItem: Map<number, string[]>;
  flat: string[];
  uploadAttempted: boolean;
  uploadSucceeded: boolean;
}> {
  type Slot = { kind: "url"; url: string } | { kind: "file"; file: File };
  const slotsByItem = new Map<number, Slot[]>();
  for (const [key, files] of Object.entries(filesByItem)) {
    const itemId = Number(key);
    const slots: Slot[] = [];
    for (const uf of files) {
      if (uf.file) slots.push({ kind: "file", file: uf.file });
      else if (uf.url) slots.push({ kind: "url", url: uf.url });
    }
    if (slots.length > 0) slotsByItem.set(itemId, slots);
  }

  const filesToUpload: File[] = [];
  for (const slots of slotsByItem.values()) {
    for (const s of slots) {
      if (s.kind === "file") filesToUpload.push(s.file);
    }
  }

  let uploadedUrls: string[] = [];
  let uploadAttempted = false;
  // Vacuously true when no upload is needed (e.g. all entries are
  // already-uploaded URLs from a prior save).
  let uploadSucceeded = true;
  if (filesToUpload.length > 0) {
    uploadAttempted = true;
    uploadSucceeded = false;
    try {
      const formData = new FormData();
      filesToUpload.forEach((f) => formData.append("files", f));
      const res = await fetch("/api/upload", { credentials: "include",
        method: "POST",
        body: formData,
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.urls) && data.urls.length > 0) {
          uploadedUrls = data.urls as string[];
          uploadSucceeded = true;
        }
      }
    } catch (e) {
      console.error("Upload failed", e);
    }
  }

  // Walk slots in the same order we collected files for upload, so the
  // returned URL[i] maps back to the i-th File we sent.
  const perItem = new Map<number, string[]>();
  const flat: string[] = [];
  let uploadIdx = 0;
  for (const [itemId, slots] of slotsByItem.entries()) {
    const itemUrls: string[] = [];
    for (const s of slots) {
      if (s.kind === "url") {
        itemUrls.push(s.url);
        flat.push(s.url);
      } else {
        const u = uploadedUrls[uploadIdx++];
        if (u) {
          itemUrls.push(u);
          flat.push(u);
        }
      }
    }
    perItem.set(itemId, itemUrls);
  }

  return { perItem, flat, uploadAttempted, uploadSucceeded };
}

interface CalculationItem {
  id: number;
  // groupKey identifies which "ປະເພດແຮ່ທາດ" card this item belongs to.
  // Items sharing a groupKey render under the same group and inherit
  // mineralType + customRate from the group's first item. Default value
  // = `g${id}` so each item is its own group until explicitly grouped.
  groupKey: string;
  mineralType: string;
  avgTemp: string;
  quantity: string;
  gramQuantity: string;
  moisture: string;
  marketPrice: string;
  contractNumber: string;
  date: string;
  quantityUnit: QuantityUnit;
  customRate: string;
  // Gold-only: switches the quantity input between direct oz entry
  // ("fresh") and raw-ore entry where oz is derived from tonnes × g/T
  // ("raw"). Other minerals ignore these fields.
  oreType?: "fresh" | "raw";
  gPerTon?: string;
  rawTons?: string;
}

interface SearchCompanyOption {
  id: number;
  nameLao: string;
  nameEn: string;
  concessionName: string;
  director: string;
  province: string;
  licenseNo: string;
  tin: string;
  enterpriseNumber: string;
  phone: string;
  registeredDate: string;
  status: string;
  taxRegistrationDate: string;
  taxStatus: string;
  vatStatus: string;
  address: string;
  minerals: string[];
}

const createDefaultItem = (
  id: number,
  groupKey?: string,
): CalculationItem => ({
  id,
  groupKey: groupKey ?? `g${id}`,
  mineralType: "tin",
  avgTemp: "",
  quantity: "",
  gramQuantity: "",
  moisture: "",
  marketPrice: defaultMarketPrices["tin"]?.toLocaleString("en-US") ?? "",
  contractNumber: "",
  date: "",
  quantityUnit: "ton",
  customRate: "",
  oreType: "fresh",
  gPerTon: "",
  rawTons: "",
});

const formatNumber = (num: number | string | null | undefined): string => {
  const x = Number(String(num).replace(/,/g, ""));
  if (!Number.isFinite(x)) return "0";
  return x.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

// ── Number → Lao words ──────────────────────────────────────────────
// Renders monetary amounts as Lao reading text for the "ຄ່າຊັບພະຍາກອນ
// ຕ້ອງມອບ" summary band. Officials sign documents with this spelling
// so it has to match the digits exactly. Currency label is selectable
// (USD: ໂດລາ / ເຊັນ, LAK: ກີບ / ສະຕາງ).
const LAO_DIGITS = [
  "ສູນ",
  "ໜຶ່ງ",
  "ສອງ",
  "ສາມ",
  "ສີ່",
  "ຫ້າ",
  "ຫົກ",
  "ເຈັດ",
  "ແປດ",
  "ເກົ້າ",
];

function intToLaoWords(num: number): string {
  if (!Number.isFinite(num) || num < 0) return "";
  if (num === 0) return "ສູນ";
  let n = Math.floor(num);
  let result = "";
  // Million (ລ້ານ) and above — recurse so very large amounts read
  // naturally (e.g. 10M = ສິບລ້ານ, 100M = ໜຶ່ງຮ້ອຍລ້ານ).
  if (n >= 1_000_000) {
    const m = Math.floor(n / 1_000_000);
    result += intToLaoWords(m) + "ລ້ານ";
    n %= 1_000_000;
  }
  if (n >= 100_000) {
    const s = Math.floor(n / 100_000);
    result += LAO_DIGITS[s] + "ແສນ";
    n %= 100_000;
  }
  if (n >= 10_000) {
    const m = Math.floor(n / 10_000);
    result += LAO_DIGITS[m] + "ໝື່ນ";
    n %= 10_000;
  }
  if (n >= 1_000) {
    const t = Math.floor(n / 1_000);
    result += LAO_DIGITS[t] + "ພັນ";
    n %= 1_000;
  }
  if (n >= 100) {
    const h = Math.floor(n / 100);
    result += LAO_DIGITS[h] + "ຮ້ອຍ";
    n %= 100;
  }
  if (n >= 20 && n < 30) {
    // 20–29 uses the special word "ຊາວ" — Lao reads 20 as ຊາວ,
    // 21 as ຊາວເອັດ, 22 as ຊາວສອງ… NOT "ສອງສິບ" (that's a Thai-style
    // construction that doesn't exist in spoken Lao).
    result += "ຊາວ";
    n %= 10;
  } else if (n >= 20) {
    const t = Math.floor(n / 10);
    result += LAO_DIGITS[t] + "ສິບ";
    n %= 10;
  } else if (n >= 10) {
    // 10–19: drop the leading "ໜຶ່ງ" — Lao says ສິບ, ສິບເອັດ, ສິບສອງ…
    result += "ສິບ";
    n %= 10;
  }
  if (n > 0) {
    // "ເອັດ" replaces "ໜຶ່ງ" only when 1 follows a tens place
    // (11 = ສິບເອັດ, 21 = ຊາວເອັດ, 31 = ສາມສິບເອັດ). Plain 1 stays "ໜຶ່ງ".
    if (n === 1 && result.length > 0) {
      result += "ເອັດ";
    } else {
      result += LAO_DIGITS[n];
    }
  }
  return result;
}

function numberToLaoText(
  value: number,
  currency: "USD" | "LAK" = "USD",
): string {
  const cleanValue = Number(value);
  if (!Number.isFinite(cleanValue) || cleanValue < 0) return "";
  const intPart = Math.floor(cleanValue);
  const decimalPart = Math.round((cleanValue - intPart) * 100);
  const currencyLabel = currency === "USD" ? "ໂດລາ" : "ກີບ";
  const subUnitLabel = currency === "USD" ? "ເຊັນ" : "ສະຕາງ";
  let result = intToLaoWords(intPart) + currencyLabel;
  if (decimalPart > 0) {
    result += " ແລະ " + intToLaoWords(decimalPart) + subUnitLabel;
  }
  return result;
}

const normalizeCompanySearchValue = (value: unknown): string =>
  normalizeSearchText(String(value ?? "").trim());

const buildMasterCompanySearchOption = (
  company: CompanyData,
): SearchCompanyOption => ({
  id: company.id,
  nameLao: String(company.nameLao || "").trim(),
  nameEn: String(company.nameEn || company.concessionName || "").trim(),
  concessionName: String(
    company.concessionName || company.nameEn || company.nameLao || "",
  ).trim(),
  director: String(company.director || "").trim(),
  province: String(company.province || "").trim(),
  licenseNo: String(company.licenseNo || "").trim(),
  tin: String(company.tin || "").trim(),
  enterpriseNumber: String(
    company.enterpriseNumber ||
    company.businessRegNo ||
    company.licenseNo ||
    company.tin ||
    "",
  ).trim(),
  phone:
    cleanCompanyPhone(company.phone, company.tin) ||
    cleanCompanyPhone(company.phone2, company.tin),
  registeredDate: String(
    company.registeredDate ||
    company.businessRegDate ||
    company.licenseDate ||
    company.contractDate ||
    "",
  ).trim(),
  status: String(company.status || company.stage || "").trim(),
  taxRegistrationDate: String(
    company.taxRegistrationDate ||
    company.taxRegDate ||
    company.contractDate ||
    "",
  ).trim(),
  taxStatus: String(
    company.taxStatus || company.status || company.stage || "",
  ).trim(),
  vatStatus: String(company.vatStatus || company.investCompany || "").trim(),
  address: String(
    company.address ||
    [company.district, company.province].filter(Boolean).join(", "),
  ).trim(),
  minerals: Array.isArray(company.minerals) ? company.minerals : [],
});

// MiniSelect — compact custom dropdown overlay used in place of the
// native <select> for year/period style fields. Keeps focus ring + hover
// states consistent with the rest of the form's inputs (h-10, px-3).
function MiniSelect({
  value,
  onChange,
  options,
  placeholder,
  className = "",
  testId,
}: {
  value: string | number;
  onChange: (val: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  className?: string;
  testId?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);
  const selected = options.find((o) => o.value === String(value));
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={`w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] flex items-center justify-between gap-2 ${className}`}
        data-testid={testId}
      >
        <span className={selected ? "text-[#202020]" : "text-[#94a3b8]"}>
          {selected?.label ?? placeholder ?? ""}
        </span>
        <ChevronDownIcon
          className={`size-4 text-[#94a3b8] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg z-50 max-h-60 overflow-y-auto py-1">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              className={`w-full text-left px-3 py-2 text-sm hover:bg-[#f8faff] dark:hover:bg-[#16192a] transition-colors ${
                String(value) === opt.value
                  ? "text-[#4f46e5] font-semibold bg-[#eef2ff] dark:bg-[#1e1b4b]/40"
                  : "text-[#202020] dark:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// MiniDatePicker — custom calendar dropdown that replaces the native
// <input type="date">. Supports keyboard-free month navigation, click-
// to-pick, and outputs ISO yyyy-mm-dd so callers don't need to change
// their data model. Closes on outside click. Locale labels are Lao.
function MiniDatePicker({
  value,
  onChange,
  className = "",
  testId,
}: {
  value: string;
  onChange: (iso: string) => void;
  className?: string;
  testId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState<Date>(() => {
    if (value) {
      const d = new Date(value);
      if (!isNaN(d.getTime())) return d;
    }
    return new Date();
  });
  const ref = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  // Dropdown is portal-rendered to document.body so it can escape every
  // parent stacking context (the form cards below this picker were
  // visually clipping it). We track the trigger button's screen position
  // via getBoundingClientRect and absolutely place the popup with `fixed`.
  const [coords, setCoords] = useState<{ left: number; top: number } | null>(
    null,
  );
  const updateCoords = useCallback(() => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    setCoords({ left: rect.left, top: rect.bottom + 4 });
  }, []);
  useEffect(() => {
    if (!open) return;
    updateCoords();
    const onScrollOrResize = () => updateCoords();
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [open, updateCoords]);
  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as Node;
      if (ref.current && ref.current.contains(target)) return;
      if (dropdownRef.current && dropdownRef.current.contains(target)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);
  const selectedDate = (() => {
    if (!value) return null;
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  })();
  const formatDisplay = (d: Date | null) => {
    if (!d) return "";
    const dd = String(d.getDate()).padStart(2, "0");
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
  };
  const isoFromDate = (d: Date) => {
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  };
  const monthNamesLao = [
    "ມັງກອນ",
    "ກຸມພາ",
    "ມີນາ",
    "ເມສາ",
    "ພຶດສະພາ",
    "ມິຖຸນາ",
    "ກໍລະກົດ",
    "ສິງຫາ",
    "ກັນຍາ",
    "ຕຸລາ",
    "ພະຈິກ",
    "ທັນວາ",
  ];
  const dayLabels = ["ອາ", "ຈ", "ອ", "ພ", "ພຫ", "ສ", "ສ"];
  const yr = viewDate.getFullYear();
  const mo = viewDate.getMonth();
  const firstDay = new Date(yr, mo, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(yr, mo + 1, 0).getDate();
  const daysGrid: (number | null)[] = [];
  for (let i = 0; i < startWeekday; i++) daysGrid.push(null);
  for (let d = 1; d <= daysInMonth; d++) daysGrid.push(d);
  while (daysGrid.length % 7 !== 0) daysGrid.push(null);
  const todayIso = isoFromDate(new Date());
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className={`w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] flex items-center justify-between gap-2 ${className}`}
        data-testid={testId}
      >
        <span
          className={selectedDate ? "text-[#202020]" : "text-[#94a3b8]"}
        >
          {selectedDate ? formatDisplay(selectedDate) : "dd/mm/yyyy"}
        </span>
        <CalendarIcon className="size-4 text-[#4f46e5]" />
      </button>
      {open && coords &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: "fixed",
              left: coords.left,
              top: coords.top,
              zIndex: 9999,
            }}
            className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg p-3 w-[280px]"
          >
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() =>
                setViewDate(new Date(yr, mo - 1, 1))
              }
              className="size-7 rounded-md flex items-center justify-center text-[#64748b] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:text-[#4f46e5]"
            >
              ‹
            </button>
            <div className="text-sm font-bold text-[#202020] dark:text-white">
              {monthNamesLao[mo]} {yr}
            </div>
            <button
              type="button"
              onClick={() =>
                setViewDate(new Date(yr, mo + 1, 1))
              }
              className="size-7 rounded-md flex items-center justify-center text-[#64748b] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:text-[#4f46e5]"
            >
              ›
            </button>
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {dayLabels.map((d, i) => (
              <div
                key={`h${i}`}
                className="text-[10px] font-bold text-[#94a3b8] text-center py-1"
              >
                {d}
              </div>
            ))}
            {daysGrid.map((d, i) => {
              if (d === null) {
                return <div key={`b${i}`} className="size-8" />;
              }
              const dateObj = new Date(yr, mo, d);
              const iso = isoFromDate(dateObj);
              const isSelected = value === iso;
              const isToday = todayIso === iso;
              return (
                <button
                  key={`d${i}`}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={`size-8 rounded-md text-xs flex items-center justify-center transition-colors ${
                    isSelected
                      ? "bg-[#4f46e5] text-white font-bold"
                      : isToday
                        ? "border border-[#4f46e5] text-[#4f46e5] font-semibold"
                        : "text-[#202020] dark:text-white hover:bg-[#eef2ff] dark:hover:bg-[#1e1b4b]/40"
                  }`}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

export const CreateResourceCalculationPage = (): JSX.Element => {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [, navigate] = useLocation();
  const { toast } = useToast();

  // Active minerals from DB (admin can toggle visibility via /formula-management)
  const { data: activeMinerals } = useMineralRates();
  const mineralTypeOptions = useMemo(
    () =>
      activeMinerals && activeMinerals.length > 0
        ? activeMinerals.map((m) => ({
            value: m.value,
            label: m.labelLo,
            rate: m.rate,
          }))
        : STATIC_MINERAL_TYPE_OPTIONS,
    [activeMinerals],
  );
  const { data: allCompanies = [] } = useQuery<CompanyData[]>({
    queryKey: ["/api/companies"],
    queryFn: async () => {
      const res = await fetch("/api/companies", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load companies");
      return await res.json();
    },
  });
  const { data: formulaConfig = {} } = useQuery<FormulaConfigPayload>({
    queryKey: ["/api/system-config", "formula_config"],
    queryFn: fetchFormulaConfig,
  });
  const [ironConfig, setIronConfig] = useState<IronOreConfig>(
    getDefaultIronOreConfig(),
  );

  useEffect(() => {
    getIronOreConfig().then(setIronConfig);
  }, []);

  useEffect(() => {
    // Skip the mount-time live-price fetch entirely when entering edit
    // mode: the item we'll soon hydrate from the saved calc must keep
    // its submitted marketPrice. If we kicked off this fetch here, the
    // async response would land after hydration and clobber the saved
    // value with the current live rate (matching by item.id=1).
    if (editId) return;
    items.forEach((item) => {
      if (
        isLmeMineral(item.mineralType) ||
        isPotashMineral(item.mineralType) ||
        isCustomPricingMineral(item.mineralType)
      ) {
        fetchMineralPriceFromApi(item.id, item.mineralType);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [editId] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("edit") || null;
  });
  const [editCalc, setEditCalc] = useState<SavedCalculation | null>(null);
  const isEditMode = !!editCalc;

  // Item IDs whose marketPrice (and other auto-fetched fields) were
  // hydrated from a saved calculation and should be preserved across
  // edit sessions. Auto-fetch effects (mount-time LME/Kitco fetch,
  // configured official-price effect) consult this set and skip items
  // listed here, so the user sees exactly the value they originally
  // submitted instead of the current live rate. The set is cleared per
  // item the moment the user explicitly changes that item's mineralType
  // (see updateItem) — at that point a fresh price fetch is expected.
  const preservedPriceIds = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (!editId) return;
    getCalculationById(editId).then((calc) => {
      if (calc) {
        setEditCalc(calc);
      } else {
        toast({
          title: "ບໍ່ພົບຂໍ້ມູນ",
          description: `ບໍ່ພົບຄຳຮ້ອງເຄື່ອນຍ້າຍ ${editId}`,
          variant: "destructive",
        });
        navigate("/resource-calculation");
      }
    });
  }, [editId, navigate, toast]);

  // ── Unsaved-changes guard ──────────────────────────────────────────
  // The form gets dirty as soon as the user types anything, picks a
  // company, or attaches a file. We intercept browser refresh/close
  // (beforeunload) and in-app nav (capture-phase click on any internal
  // <a>) to confirm before discarding unsaved work.
  const [pendingNavHref, setPendingNavHref] = useState<string | null>(null);

  const [tinValue, setTinValue] = useState("");
  const [companyLoaded, setCompanyLoaded] = useState(false);
  const [companyData, setCompanyData] = useState<{
    companyId: number | null;
    tin: string;
    enterpriseNumber: string;
    phone: string;
    nameLao: string;
    nameEn: string;
    registeredDate: string;
    status: string;
    taxRegistrationDate: string;
    taxStatus: string;
    vatStatus: string;
    address: string;
  } | null>(null);
  const [searchError, setSearchError] = useState("");
  const [selectedCompanyMinerals, setSelectedCompanyMinerals] = useState<
    string[]
  >([]);
  const [nextId, setNextId] = useState(2);
  const [items, setItems] = useState<CalculationItem[]>([createDefaultItem(1)]);

  // Rights-to-mine list is driven by the company's actual ແຜນການຈຳໜ່າຍ
  // (sales-plan rows in quota_sales). This is narrower than the legacy
  // companies.minerals field, which mixed permits, calculations, and
  // concession projects — the badge row and the mineral-type dropdown
  // both filter against this list so users can only file calculations
  // for minerals the company actually has a sales plan for.
  const { data: companyQuotaSales = [] } = useQuery<any[]>({
    queryKey: ["/api/quota-sales", "rights-to-mine", companyData?.tin || ""],
    queryFn: () => {
      if (!companyData?.tin) return [];
      // `?limit=1000` was ignored by the API and collapsed to 20 rows, so a
      // company with many sales plans lost minerals from the dropdown. Walk
      // every page for this TIN (tin-scoped, so usually 1 page).
      return fetchAllPages<any>(
        `/api/quota-sales?tin=${encodeURIComponent(companyData.tin)}`,
      );
    },
    enabled: !!companyData?.tin,
  });

  // Tracks the last TIN we auto-filled the first item's mineralType for,
  // so re-renders from the quota-sales query don't keep overwriting the
  // user's manual mineral pick.
  const autoFilledMineralTinRef = useRef<string | null>(null);

  useEffect(() => {
    const tin = companyData?.tin;
    if (!tin) {
      // Functional setState bails out (Object.is(prev, prev) === true) when
      // already empty, so we don't churn state and infinite-loop here. The
      // useQuery default `= []` produces a fresh array reference every
      // render while the query is disabled, which would otherwise re-trigger
      // this effect → setState → re-render → "Maximum update depth".
      setSelectedCompanyMinerals((prev) => (prev.length === 0 ? prev : []));
      autoFilledMineralTinRef.current = null;
      return;
    }
    const distinct = Array.from(
      new Set(
        (companyQuotaSales as any[])
          .map((r) => String(r.mineralType || r.mineral_type || "").trim())
          .filter((m) => m.length > 0),
      ),
    );
    setSelectedCompanyMinerals((prev) =>
      prev.length === distinct.length && prev.every((v, i) => v === distinct[i])
        ? prev
        : distinct,
    );

    // Skip auto-fill in edit mode — items get hydrated from the saved calc.
    if (editId) return;
    if (autoFilledMineralTinRef.current === tin) return;
    if (distinct.length === 0) return;
    autoFilledMineralTinRef.current = tin;
    const firstLao = distinct[0];
    const firstValue =
      mineralLaoToValue[firstLao] ||
      mineralTypeOptions.find((m) => m.label === firstLao)?.value;
    if (firstValue) {
      setItems((prev) =>
        prev.map((item, idx) =>
          idx === 0
            ? {
                ...item,
                mineralType: firstValue,
                marketPrice:
                  defaultMarketPrices[firstValue]?.toLocaleString("en-US") ??
                  item.marketPrice,
              }
            : item,
        ),
      );
    }
  }, [companyData?.tin, companyQuotaSales, editId]);

  // Calculation period — quarter (1-4) and year. Defaults to current period;
  // user can override before saving so the letter title reflects the actual
  // period being calculated, not the date the document was created.
  // ຄັ້ງທີ (period count) — open-ended integer ≥ 0. Was 1-4 (calendar
  // quarter) historically; relaxed to plain count so users can record
  // arbitrary submission rounds. Stored as number so existing
  // submit/edit-mode pipelines (which expect a numeric `quarter`)
  // keep working.
  const [selectedQuarter, setSelectedQuarter] = useState<number>(
    Math.floor(new Date().getMonth() / 3) + 1,
  );
  const [selectedYear, setSelectedYear] = useState<number>(
    new Date().getFullYear(),
  );

  const [priceLoading, setPriceLoading] = useState<Record<number, boolean>>({});
  const [priceLastUpdated, setPriceLastUpdated] = useState<
    Record<number, string>
  >({});
  // OCR-from-screenshot capture state. Keyed by calc item id (number)
  // to mirror priceLoading / mineralPriceSource. Each entry holds the
  // base64 preview image and the list of numeric candidates the OCR
  // pipeline pulled out — so admins can click an alternative number
  // if the headline candidate was wrong.
  const [captureLoading, setCaptureLoading] = useState<
    Record<number, boolean>
  >({});
  const [capturedPreview, setCapturedPreview] = useState<
    Record<
      number,
      {
        image: string;
        candidates: number[];
        primary: number | null;
        ocrText?: string;
        range?: { min: number; max: number } | null;
        inRange?: number[];
        outOfRange?: number[];
        /** True when the configured CSS selector returned 0 candidates
         * and we transparently retried with no selector. Drives the
         * "Selector ບໍ່ພົບ" warning chip in the result panel. */
        selectorFellBack?: boolean;
      }
    >
  >({});
  // Fullscreen lightbox state — set to the data URL of the captured
  // screenshot when the user clicks a preview thumbnail. Cleared by
  // clicking the backdrop or pressing the close button.
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [ironPriceSource, setIronPriceSource] = useState<
    Record<number, { source: string; qualityRange: string; error?: string }>
  >({});
  const [mineralPriceSource, setMineralPriceSource] = useState<
    Record<number, { source: string; unit: string; error?: string }>
  >({});
  const [goldBidAsk, setGoldBidAsk] = useState<{
    bid: number;
    ask: number;
    spot: number;
    source: string;
  } | null>(null);
  const [potashData, setPotashData] = useState<{
    yuanPrice: number;
    cnyUsdRate: number;
    usdPrice: number;
    sourcePrice: string;
    sourceRate: string;
  } | null>(null);
  const [ironSourcePrices, setIronSourcePrices] = useState<
    Record<
      number,
      {
        sourceA: number;
        sourceB: number;
        sourceC: number;
        source62C?: number;
        source58: number;
        source?: string;
      }
    >
  >({});
  const [uploadedFiles, setUploadedFiles] = useState<
    Record<number, UploadedFile[]>
  >({});
  const [fileNextId, setFileNextId] = useState(1);

  const getRuntimeFormulaConfig = useCallback(
    (mineralType: string) =>
      getMineralRuntimeFormulaConfig(formulaConfig, mineralType),
    [formulaConfig],
  );

  const getConfiguredRate = useCallback(
    (mineralType: string): number => {
      const configured = getRuntimeFormulaConfig(mineralType).royaltyRate;
      const baseRate = configured ?? getSharedRate(mineralType);
      return getEffectiveResourceRate(
        formulaConfig,
        mineralType,
        baseRate,
      );
    },
    [formulaConfig, getRuntimeFormulaConfig],
  );

  const getConfiguredMoistureFactor = useCallback(
    (mineralType: string): number => {
      const configured = getRuntimeFormulaConfig(mineralType).moistureFactor;
      return configured ?? 0.5;
    },
    [getRuntimeFormulaConfig],
  );

  const getConfiguredOfficialPrice = useCallback(
    (mineralType: string) => getOfficialPriceConfig(formulaConfig, mineralType),
    [formulaConfig],
  );

  const getConfiguredIronSources = useCallback(
    (mineralType: string) => getIronSourceConfig(formulaConfig, mineralType),
    [formulaConfig],
  );

  const applyOfficialPriceToItem = useCallback(
    (
      itemId: number,
      mineralType: string,
      official: OfficialPriceConfig,
      loading = false,
    ) => {
      // Guard against a misconfigured official price (NaN / null /
      // negative) — fall back to the static defaultMarketPrices table
      // so the field never displays "NaN".
      const candidate =
        typeof official.price === "number" ? official.price : NaN;
      const safePrice =
        Number.isFinite(candidate) && candidate > 0
          ? candidate
          : defaultMarketPrices[mineralType];
      if (!Number.isFinite(safePrice) || safePrice <= 0) {
        // Nothing usable — leave the field as the user last had it
        // rather than overwriting with NaN.
        return;
      }
      setItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? {
              ...item,
              marketPrice: safePrice.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }),
            }
            : item,
        ),
      );
      setMineralPriceSource((prev) => ({
        ...prev,
        [itemId]: {
          source: official.source,
          unit: isPreciousMetal(mineralType) ? "USD/oz" : "USD/mt",
        },
      }));
      const now = new Date();
      setPriceLastUpdated((prev) => ({
        ...prev,
        [itemId]: now.toISOString(),
      }));
      setPriceLoading((prev) => ({ ...prev, [itemId]: loading }));
    },
    [],
  );

  const applyConfiguredIronPriceToItem = useCallback(
    (
      itemId: number,
      quality: number,
      sources: IronSourceConfig,
      loading = false,
    ) => {
      const { price, tierLabel } = computeIronOreTierPrice(
        sources.sourceA,
        sources.sourceB,
        sources.sourceC,
        quality,
        sources.source58,
        sources.source62C,
      );
      setItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? {
              ...item,
              marketPrice: price.toLocaleString("en-US", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              }),
            }
            : item,
        ),
      );
      setIronSourcePrices((prev) => ({
        ...prev,
        [itemId]: {
          sourceA: sources.sourceA,
          sourceB: sources.sourceB,
          sourceC: sources.sourceC,
          source62C: sources.source62C,
          source58: sources.source58,
          source: sources.source,
        },
      }));
      setIronPriceSource((prev) => ({
        ...prev,
        [itemId]: {
          source: sources.source,
          qualityRange: tierLabel,
        },
      }));
      const now = new Date();
      setPriceLastUpdated((prev) => ({
        ...prev,
        [itemId]: now.toISOString(),
      }));
      setPriceLoading((prev) => ({ ...prev, [itemId]: loading }));
      return price;
    },
    [],
  );

  const fileInputRefs = useRef<Record<number, HTMLInputElement | null>>({});
  const [scanningFiles, setScanningFiles] = useState<
    Record<string, "scanning" | "done">
  >({});
  const [lastOcrResult, setLastOcrResult] = useState<
    Record<number, OcrExtractedData>
  >({});
  const [pg1, setPg1] = useState(1);
  const [pg2, setPg2] = useState(1);

  const [isGlobalOcrScanning, setIsGlobalOcrScanning] = useState(false);
  const [globalOcrFieldsFound, setGlobalOcrFieldsFound] = useState(0);
  const [globalOcrDone, setGlobalOcrDone] = useState(false);
  const [transportPrefill, setTransportPrefill] = useState<
    TransportPrefill | undefined
  >(undefined);

  // Top-level cert-form / origin-breakdown fields. These mirror columns
  // already in the `calculations` table and are surfaced as editable
  // inputs in the detail-page OBL re-check modal — we capture them here
  // on the create form so the modal opens prefilled with what OCR pulled
  // off the ໜັງສືແຈ້ງຈຳໜ່າຍ instead of an empty cert.
  const [originVillage, setOriginVillage] = useState("");
  const [originDistrict, setOriginDistrict] = useState("");
  const [originProvince, setOriginProvince] = useState("");
  const [exportCheckpoint, setExportCheckpoint] = useState("");
  const [transitCountry, setTransitCountry] = useState("");
  const [destinationCountry, setDestinationCountry] = useState("");
  // P2 cert/contract fields — also extracted from the same OCR document
  // when present. All editable from the re-check modal later.
  const [buyerName, setBuyerName] = useState("");
  const [contractDate, setContractDate] = useState("");
  const [hsCode, setHsCode] = useState("");
  const [productSize, setProductSize] = useState("");
  const [productType, setProductType] = useState("");
  const [projectName, setProjectName] = useState("");
  const [batchNumber, setBatchNumber] = useState<number | undefined>(undefined);
  const [concessionLicense, setConcessionLicense] = useState("");
  const [concessionLicenseDate, setConcessionLicenseDate] = useState("");

  const getCalculationDetailPath = useCallback((id: string) => {
    const routeId = encodeURIComponent(id.replace(/^#/, ""));
    return `/resource-calculation/${routeId}`;
  }, []);

  const handleGlobalOcrScan = useCallback(
    async (file: File) => {
      setIsGlobalOcrScanning(true);
      setGlobalOcrDone(false);
      setGlobalOcrFieldsFound(0);
      try {
        let result: OcrExtractedData;
        try {
          // Try real MTS backend first (Gemini or Vision per VITE_OCR_ENGINE)
          result = await scanDocumentApi(file);
        } catch {
          // Fallback to local Tesseract.js if API is unreachable
          result = await scanFile(file);
        }

        // ─── DEBUG: log raw OCR result (pre-LLM-refine) ───────────────
        // Remove this block once OCR field extraction is dialled in.
        try {
          /* eslint-disable no-console */
          console.groupCollapsed(
            `%c[OCR] raw result · engine=${result.engine ?? "unknown"} · file=${file.name}`,
            "color:#0a7; font-weight:bold",
          );
          console.log("file:", {
            name: file.name,
            type: file.type,
            size: file.size,
          });
          const { rawText: _rawForGroup, ...structured } = result;
          console.log("structured fields:", structured);
          console.log("JSON (copy me):");
          console.log(JSON.stringify(structured, null, 2));
          console.log(
            `rawText (length=${result.rawText?.length ?? 0}):`,
          );
          console.log(result.rawText);
          console.groupEnd();
          /* eslint-enable no-console */
        } catch {
          // logging must never break OCR flow
        }

        // LLM re-extraction pass — sends rawText to Claude 3.5 Haiku via
        // OpenRouter (in mts-api-v3) and merges with the regex extraction.
        //
        // SMART SKIP: when the OCR engine was Gemini, the response already
        // includes structured fields with high confidence — re-running them
        // through Haiku is redundant + costs ~$0.005/scan + adds 1-2s latency.
        // We only refine for Vision/Tesseract fallback paths where the raw
        // text has no structure attached.
        //
        // Override via env: VITE_OCR_LLM_REFINE = "always" | "never" | "auto"
        //   • auto (default) — run when engine != gemini OR any P2
        //     supplemental field is missing. Gemini's server prompt does
        //     not surface buyerName / hsCode / projectName / etc., so
        //     even a successful Gemini pass needs Haiku to fill the gap.
        //   • always — always run (safety-net mode, ~$0.005 + 1-2s extra)
        //   • never — never run (max savings, no P2 fields ever)
        const refineMode = (
          import.meta.env.VITE_OCR_LLM_REFINE || "auto"
        ).toLowerCase();
        const missingP2Fields =
          !result.buyerName ||
          !result.hsCode ||
          !result.productSize ||
          !result.productType ||
          !result.projectName ||
          !result.batchNumber ||
          !result.concessionLicense ||
          !result.concessionLicenseDate ||
          !result.contractDate;
        const shouldRefine =
          refineMode === "always" ||
          (refineMode !== "never" &&
            (result.engine !== "gemini" || missingP2Fields));
        if (shouldRefine) {
          const llmFields = await refineOcrWithLlm(result.rawText);
          // ─── DEBUG: log LLM-only extraction (before merge) ─────────
          try {
            /* eslint-disable no-console */
            console.groupCollapsed(
              `%c[OCR] LLM refine output (Haiku)`,
              "color:#a06; font-weight:bold",
            );
            console.log("llmFields:", llmFields);
            console.log("JSON (copy me):");
            console.log(JSON.stringify(llmFields, null, 2));
            console.groupEnd();
            /* eslint-enable no-console */
          } catch {
            // logging must never break OCR flow
          }
          result = mergeOcrResults(result, llmFields);
        }

        // ─── DEBUG: log final merged result (what fills the form) ────
        try {
          /* eslint-disable no-console */
          console.groupCollapsed(
            `%c[OCR] final merged result · refineMode=${refineMode} · refined=${shouldRefine}`,
            "color:#06c; font-weight:bold",
          );
          const { rawText: _rawForFinal, ...finalFields } = result;
          console.log("merged fields (used to fill form):", finalFields);
          console.log("JSON (copy me):");
          console.log(JSON.stringify(finalFields, null, 2));
          console.groupEnd();
          /* eslint-enable no-console */
        } catch {
          // logging must never break OCR flow
        }

        let fieldsFound = 0;

        setItems((prev) => {
          const firstId = prev[0]?.id ?? 1;
          // Doc-level fields (contractNumber + date) broadcast to ALL
          // items so the new top-level inputs reflect them and submit
          // serialization stays consistent. Per-row fields (mineralType
          // / quantity / moisture / quality) only land on row 1.
          // The "ເລກທີ່ໜັງສືແຈ້ງ" form input is internally named
          // contractNumber but semantically represents the LETTER number
          // (e.g. "0002/ພບ.ກຄບ6"), so prefer documentNumber when present.
          const inferredNumber = result.documentNumber || result.contractNumber;
          const next = prev.map((item, idx) => {
            const up = { ...item };
            if (inferredNumber) {
              up.contractNumber = inferredNumber;
              if (idx === 0) fieldsFound++;
            }
            if (result.date) {
              up.date = result.date;
              if (idx === 0) fieldsFound++;
            }
            if (item.id === firstId) {
              if (result.mineralType) {
                up.mineralType = result.mineralType;
                const unit = getDefaultUnit(result.mineralType);
                up.quantityUnit = unit;
                fieldsFound++;
              }
              if (result.quantity) {
                up.quantity = result.quantity;
                fieldsFound++;
              }
              if (result.moisture) {
                up.moisture = result.moisture;
                fieldsFound++;
              }
              if (result.quality) {
                up.avgTemp = result.quality;
                fieldsFound++;
              }
            }
            return up;
          });
          return next;
        });

        // Expose the OCR result on the special key 0 so the company-auto-pick
        // useEffect (further down) can match the seller against allCompanies.
        setLastOcrResult((prev) => ({ ...prev, 0: result }));

        // If the user hasn't picked a company yet and OCR found a name, prefill
        // the search box immediately so they see suggestions even before the
        // auto-pick effect runs (or as a fallback when there's no exact match).
        if (result.companyName && !companyLoaded) {
          setTinValue(
            result.companyName.replace(/\n.*/s, "").trim().slice(0, 80),
          );
          setShowSuggestions(true);
          fieldsFound++;
        }

        // ─── Origin / checkpoint / countries ───────────────────────────
        // Split the OCR origin string ("ບ້ານ X, ເມືອງ Y, ແຂວງ Z") into the
        // three columns the calculations table stores separately. The
        // detail-page OBL re-check modal reads originVillage/District/
        // Province individually, so feeding it a single concatenated
        // string here is not enough.
        if (result.origin) {
          const parts = parseLaoAddress(result.origin);
          if (parts.village) {
            setOriginVillage(parts.village);
            fieldsFound++;
          }
          if (parts.district) {
            setOriginDistrict(parts.district);
            fieldsFound++;
          }
          if (parts.province) {
            setOriginProvince(parts.province);
            fieldsFound++;
          }
        }
        if (result.exportCheckpoint) {
          setExportCheckpoint(result.exportCheckpoint);
          fieldsFound++;
        }
        if (result.transitCountry) {
          setTransitCountry(result.transitCountry);
          fieldsFound++;
        }
        if (result.destinationCountry) {
          setDestinationCountry(result.destinationCountry);
          fieldsFound++;
        }
        // ─── P2 supplemental fields (Haiku-extracted) ──────────────────
        // These come from the LLM refine pass (or Gemini when its prompt
        // surfaces them). Only land them in state when present so we don't
        // wipe a user edit on a re-scan.
        if (result.buyerName) {
          setBuyerName(result.buyerName);
          fieldsFound++;
        }
        if (result.contractDate) {
          setContractDate(result.contractDate);
          fieldsFound++;
        }
        if (result.hsCode) {
          setHsCode(result.hsCode);
          fieldsFound++;
        }
        if (result.productSize) {
          setProductSize(result.productSize);
          fieldsFound++;
        }
        if (result.productType) {
          setProductType(result.productType);
          fieldsFound++;
        }
        if (result.projectName) {
          setProjectName(result.projectName);
          fieldsFound++;
        }
        if (typeof result.batchNumber === "number") {
          setBatchNumber(result.batchNumber);
          fieldsFound++;
        }
        if (result.concessionLicense) {
          setConcessionLicense(result.concessionLicense);
          fieldsFound++;
        }
        if (result.concessionLicenseDate) {
          setConcessionLicenseDate(result.concessionLicenseDate);
          fieldsFound++;
        }

        setGlobalOcrFieldsFound(fieldsFound);
        setGlobalOcrDone(true);
        setTransportPrefill((prev) => ({
          ...prev,
          origin: result.origin || prev?.origin,
          destination: result.destination || prev?.destination,
          plate: result.plate || prev?.plate,
          driver: result.driver || prev?.driver,
          driverLicense: result.driverLicense || prev?.driverLicense,
          rawText: result.rawText || prev?.rawText,
        }));
        toast({
          variant: "success",
          title: fieldsFound > 0 ? "ສະແກນສຳເລັດ" : "ສະແກນສຳເລັດ - ບໍ່ພົບຂໍ້ມູນ",
          description:
            fieldsFound > 0
              ? `ພົບ ${fieldsFound} ຂໍ້ມູນ ແລະ ໄດ້ຕື່ມໃສ່ຟອມແລ້ວ`
              : "ບໍ່ສາມາດອ່ານຂໍ້ມູນຈາກໄຟລ໌ນີ້ໄດ້, ກະລຸນາປ້ອນດ້ວຍມື",
        });

        setTimeout(() => {
          setGlobalOcrDone(false);
        }, 5000);
      } catch (err) {
        setGlobalOcrDone(true);
        setGlobalOcrFieldsFound(0);
        toast({
          title: "ສະແກນລົ້ມເຫຼວ",
          description: "ບໍ່ສາມາດອ່ານໄຟລ໌ໄດ້, ກະລຸນາລອງໃໝ່",
          variant: "destructive",
        });
        setTimeout(() => {
          setGlobalOcrDone(false);
        }, 3000);
      } finally {
        setIsGlobalOcrScanning(false);
      }
    },
    [toast, setItems, companyLoaded],
  );

  // Auto-recompute iron ore market price when quality changes (using cached source prices)
  const itemMineralKey = items.map((i) => `${i.id}:${i.mineralType}`).join("|");
  const itemQualityKey = items
    .map((i) => `${i.id}:${i.avgTemp}:${i.mineralType}`)
    .join("|");

  // Defense in depth — if anything upstream wrote a non-finite token
  // into item.marketPrice (legacy bug, bad save, stale state from
  // before NumberInput's NaN filter shipped), clean it on next render
  // so the field is editable again. Without this, an existing "NaN"
  // in state stays in state, and even though NumberInput hides it,
  // user typing fires onChange which re-introduces the cleaned value
  // and the loop continues to show garbage.
  useEffect(() => {
    const dirty = items.some((it) => {
      const s = String(it.marketPrice ?? "");
      return /^(nan|[+-]?infinity)/i.test(s);
    });
    if (!dirty) return;
    setItems((prev) =>
      prev.map((it) => {
        const s = String(it.marketPrice ?? "");
        if (/^(nan|[+-]?infinity)/i.test(s)) {
          const fallback = defaultMarketPrices[it.mineralType];
          return {
            ...it,
            marketPrice:
              Number.isFinite(fallback) && fallback > 0
                ? fallback.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })
                : "",
          };
        }
        return it;
      }),
    );
  }, [items]);

  useEffect(() => {
    items.forEach((item) => {
      if (isIronMineral(item.mineralType)) return;
      // In edit mode, don't auto-overwrite a marketPrice that was
      // hydrated from saved data. The user submitted that value and
      // expects it preserved across edit sessions — they can refresh
      // manually if they want the current live price.
      if (preservedPriceIds.current.has(item.id)) return;
      const official = getConfiguredOfficialPrice(item.mineralType);
      if (!official) return;
      applyOfficialPriceToItem(item.id, item.mineralType, official);
    });
    // Only re-apply when the selected mineral/config profile changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemMineralKey, formulaConfig]);

  useEffect(() => {
    items.forEach((item) => {
      if (!isIronMineral(item.mineralType)) return;
      // Same edit-mode preservation as the non-iron branch above:
      // skip auto-recomputing an iron-ore marketPrice that was
      // hydrated from saved data.
      if (preservedPriceIds.current.has(item.id)) return;
      const quality = parseFloat(item.avgTemp) || 0;
      if (quality <= 0) return;
      const stored = ironSourcePrices[item.id];
      const configured = getConfiguredIronSources(item.mineralType);
      const { sourceA, sourceB, sourceC, source58 } =
        stored || configured || IRON_ORE_FALLBACK;
      const { price: qPrice, tierLabel } = computeIronOreTierPrice(
        sourceA,
        sourceB,
        sourceC,
        quality,
        source58,
        (stored || configured)?.source62C,
      );
      const formatted = qPrice.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      if (formatted !== item.marketPrice) {
        setItems((prev) =>
          prev.map((i) =>
            i.id === item.id ? { ...i, marketPrice: formatted } : i,
          ),
        );
        setIronPriceSource((prev) => ({
          ...prev,
          [item.id]: {
            source: stored?.source || configured?.source || "Default (offline)",
            qualityRange: tierLabel,
            error:
              stored || configured
                ? undefined
                : "ກົດ Refresh ເພື່ອດຶງລາຄາ live ຈາກ API",
          },
        }));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemQualityKey, formulaConfig, ironSourcePrices]);

  // ── Edit-mode init (period + items + transport) ────────────────────
  // These fields hydrate ONCE per loaded calculation. They must NOT
  // depend on `allCompanies` — that list arrives async and re-runs the
  // effect, which would clobber whatever the user just typed.
  const editInitialisedForId = useRef<string | null>(null);
  useEffect(() => {
    if (!editCalc) return;
    if (editInitialisedForId.current === editCalc.id) return;
    editInitialisedForId.current = editCalc.id;
    if (editCalc.quarter) setSelectedQuarter(editCalc.quarter);
    if (editCalc.calculationYear) setSelectedYear(editCalc.calculationYear);
    if (editCalc.items && editCalc.items.length > 0) {
      // Items in saved data may have unique groupKeys per row (legacy)
      // even when they share the same mineralType / mineralLabel. The
      // UI groups by groupKey, so loading raw would show every item as
      // its own "ປະເພດແຮ່ #N" section. Build a label-keyed group map
      // first so items with the same mineralLabel collapse under one
      // shared groupKey on load — same merge behavior as updateItem.
      const groupKeyByLabel = new Map<string, string>();
      const labelOf = (item: typeof editCalc.items[number]) =>
        (item.mineralLabel || item.mineralType || "ແຮ່ທາດ")
          .trim()
          .toLowerCase();
      let nextGroupNum = 1;
      const loadedItems: CalculationItem[] = editCalc.items.map(
        (item, idx) => {
          const lk = labelOf(item);
          let gk = groupKeyByLabel.get(lk);
          if (!gk) {
            gk = (item as any).groupKey || `g${nextGroupNum++}`;
            groupKeyByLabel.set(lk, gk!);
          }
          // Rehydrate cluster state — precious-metal calcs are
          // stored in grams (so quota deduction in /quota-management
          // is honest) but the cluster needs them back in oz to keep
          // its base-unit invariant intact.
          const rehydrated = rehydrateQuantityFromStored(
            item.mineralType || "tin",
            item.quantity || "",
            (item.quantityUnit || "ton") as QuantityUnit,
          );
          return {
            id: idx + 1,
            groupKey: gk!,
            mineralType: item.mineralType || "tin",
            avgTemp: item.quality || "",
            gramQuantity: (item as any).gramQuantity || "",
            quantity: rehydrated.quantity,
            moisture: item.moisture || "",
            marketPrice: item.marketPrice || "",
            contractNumber: item.contractNumber || "",
            date: item.date || "",
            quantityUnit: rehydrated.quantityUnit,
            customRate: (item as any).customRate || "",
            oreType: ((item as any).oreType === "raw" ? "raw" : "fresh") as
              | "fresh"
              | "raw",
            gPerTon: (item as any).gPerTon || "",
            rawTons: (item as any).rawTons || "",
          };
        },
      );
      // Remember which items had a saved marketPrice so the auto-fetch
      // / official-price effects don't overwrite them on hydration.
      preservedPriceIds.current = new Set(
        loadedItems
          .filter((it) => it.marketPrice && it.marketPrice.trim() !== "")
          .map((it) => it.id),
      );
      setItems(loadedItems);
      setNextId(loadedItems.length + 1);
    }
    if (editCalc.transportPrefill) {
      setTransportPrefill(editCalc.transportPrefill);
    }
    // Hydrate cert-form / origin-breakdown fields when re-entering edit
    // mode so the user sees what they (or OCR) previously entered.
    if (editCalc.originVillage) setOriginVillage(editCalc.originVillage);
    if (editCalc.originDistrict) setOriginDistrict(editCalc.originDistrict);
    if (editCalc.originProvince) setOriginProvince(editCalc.originProvince);
    if (editCalc.exportCheckpoint) setExportCheckpoint(editCalc.exportCheckpoint);
    if (editCalc.transitCountry) setTransitCountry(editCalc.transitCountry);
    if (editCalc.destinationCountry)
      setDestinationCountry(editCalc.destinationCountry);
    // P2 supplemental fields
    const ec = editCalc as SavedCalculation & Record<string, unknown>;
    if (typeof ec.buyerName === "string") setBuyerName(ec.buyerName);
    if (typeof ec.contractDate === "string") setContractDate(ec.contractDate);
    if (typeof ec.hsCode === "string") setHsCode(ec.hsCode);
    if (typeof ec.productSize === "string") setProductSize(ec.productSize);
    if (typeof ec.productType === "string") setProductType(ec.productType);
    if (typeof ec.projectName === "string") setProjectName(ec.projectName);
    if (typeof ec.batchNumber === "number") setBatchNumber(ec.batchNumber);
    if (typeof ec.concessionLicense === "string")
      setConcessionLicense(ec.concessionLicense);
    if (typeof ec.concessionLicenseDate === "string")
      setConcessionLicenseDate(ec.concessionLicenseDate);
    // Hydrate previously-uploaded documents so they appear in the form
    // when the user re-enters edit mode.
    //
    // New records (post per-item refactor) store URLs on each item via
    // `item.uploadedFiles`, so we can restore them under the correct
    // bucket (form id = idx + 1, matching the loadedItems mapping above).
    //
    // Legacy records only have the flat top-level `uploadedFiles` array
    // with no per-item attribution — for those, we drop everything into
    // a single bucket (id 0) so nothing is lost. Going forward, the next
    // save from the same record will rewrite with proper per-item info.
    let nextId = 1;
    const buildEntry = (url: string): UploadedFile => {
      const decoded = (() => {
        try {
          return decodeURIComponent(url.split("/").pop() || "");
        } catch {
          return url.split("/").pop() || "";
        }
      })();
      const name = decoded || "ເອກະສານ";
      const lower = name.toLowerCase();
      const type = lower.endsWith(".pdf")
        ? "application/pdf"
        : lower.endsWith(".png")
          ? "image/png"
          : lower.endsWith(".jpg") || lower.endsWith(".jpeg")
            ? "image/jpeg"
            : "application/octet-stream";
      return { id: nextId++, name, type, url };
    };

    const itemHasFiles = (editCalc.items ?? []).some(
      (it) => Array.isArray(it.uploadedFiles) && it.uploadedFiles.length > 0,
    );
    if (itemHasFiles) {
      const buckets: Record<number, UploadedFile[]> = {};
      (editCalc.items ?? []).forEach((it, idx) => {
        const urls = it.uploadedFiles ?? [];
        if (urls.length === 0) return;
        buckets[idx + 1] = urls.map(buildEntry);
      });
      setUploadedFiles(buckets);
      setFileNextId(nextId);
    } else if (editCalc.uploadedFiles && editCalc.uploadedFiles.length > 0) {
      // Legacy fallback — flat list, no per-item info.
      const existing = editCalc.uploadedFiles.map(buildEntry);
      setUploadedFiles({ 0: existing });
      setFileNextId(nextId);
    }
  }, [editCalc]);

  // ── Edit-mode company resolution ────────────────────────────────────
  // Separate effect so it's free to re-run when `allCompanies` finally
  // resolves — but it ONLY touches company-related state, never the
  // user-edited period / items.
  const companyHydratedForId = useRef<string | null>(null);
  useEffect(() => {
    if (!editCalc) return;
    if (companyHydratedForId.current === editCalc.id) return;
    const comp = allCompanies.find(
      (c) => c.nameLao === editCalc.company || c.tin === editCalc.companyTin,
    );
    if (comp) {
      companyHydratedForId.current = editCalc.id;
      setTinValue(comp.tin || editCalc.companyTin);
      setCompanyData({
        companyId: comp.id,
        tin: comp.tin || editCalc.companyTin,
        enterpriseNumber: comp.enterpriseNumber || "",
        phone:
          cleanCompanyPhone(comp.phone, comp.tin || editCalc.companyTin) ||
          cleanCompanyPhone(comp.phone2, comp.tin || editCalc.companyTin) ||
          cleanCompanyPhone(
            editCalc.companyPhone,
            comp.tin || editCalc.companyTin,
          ),
        nameLao: comp.nameLao || editCalc.company,
        nameEn: comp.nameEn || editCalc.companyNameEn,
        registeredDate: comp.registeredDate || "",
        status: comp.status || "",
        taxRegistrationDate: comp.taxRegistrationDate || "",
        taxStatus: comp.taxStatus || "",
        vatStatus: comp.vatStatus || "",
        address: comp.address || editCalc.companyAddress,
      });
      setCompanyLoaded(true);
      // selectedCompanyMinerals is hydrated from quota_sales via the
      // companyQuotaSales effect once companyData.tin is set above.
    } else if (editCalc.companyTin && allCompanies.length === 0) {
      // Fallback: companies list hasn't arrived yet but we still want
      // the form usable. Hydrate from the saved snapshot. This branch
      // is one-shot-guarded too so a later re-render (with companies
      // present) doesn't reset user-edited fields.
      companyHydratedForId.current = editCalc.id;
      setTinValue(editCalc.companyTin);
      setCompanyData({
        companyId: editCalc.companyId ?? null,
        tin: editCalc.companyTin,
        enterpriseNumber: "",
        phone: cleanCompanyPhone(editCalc.companyPhone, editCalc.companyTin),
        nameLao: editCalc.company,
        nameEn: editCalc.companyNameEn,
        registeredDate: "",
        status: "",
        taxRegistrationDate: "",
        taxStatus: "",
        vatStatus: "",
        address: editCalc.companyAddress,
      });
      setCompanyLoaded(true);
    }
  }, [editCalc, allCompanies]);

  const MAX_FILE_SIZE = 30 * 1024 * 1024;
  const ALLOWED_TYPES = [
    "image/png",
    "image/jpeg",
    "image/jpg",
    "application/pdf",
  ];

  const handleFileUpload = useCallback(
    (itemId: number, fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      const newFiles: UploadedFile[] = [];
      let currentFileId = fileNextId;
      for (let i = 0; i < fileList.length; i++) {
        const file = fileList[i];
        if (!ALLOWED_TYPES.includes(file.type)) {
          toast({
            title: "ປະເພດໄຟລ໌ບໍ່ຖືກຕ້ອງ",
            description: `${file.name} - ຮອງຮັບສະເພາະ PNG, JPG, PDF`,
            variant: "destructive",
          });
          continue;
        }
        if (file.size > MAX_FILE_SIZE) {
          toast({
            title: "ໄຟລ໌ໃຫຍ່ເກີນໄປ",
            description: `${file.name} - ຂະໜາດສູງສຸດ 30MB`,
            variant: "destructive",
          });
          continue;
        }
        const url = URL.createObjectURL(file);
        newFiles.push({
          id: currentFileId++,
          name: file.name,
          size: file.size,
          type: file.type,
          url,
          file,
        });
      }
      if (newFiles.length > 0) {
        setFileNextId(currentFileId);
        setUploadedFiles((prev) => ({
          ...prev,
          [itemId]: [...(prev[itemId] || []), ...newFiles],
        }));
        toast({
          variant: "success",
          title: "ອັບໂຫຼດສຳເລັດ",
          description: `${newFiles.length} ໄຟລ໌ຖືກອັບໂຫຼດແລ້ວ`,
        });

        if (itemId === 0 && newFiles[0]?.file) {
          handleGlobalOcrScan(newFiles[0].file);
        }
      }
      if (fileInputRefs.current[itemId]) {
        fileInputRefs.current[itemId]!.value = "";
      }
    },
    [fileNextId, toast, handleGlobalOcrScan],
  );

  const handleDeleteFile = useCallback((itemId: number, fileId: number) => {
    setUploadedFiles((prev) => {
      const files = prev[itemId] || [];
      const file = files.find((f) => f.id === fileId);
      // Only revoke when the URL was created via URL.createObjectURL
      // (i.e. a freshly-picked File). Pre-existing uploads loaded in
      // edit mode have server URLs that must NOT be revoked.
      if (file?.file) URL.revokeObjectURL(file.url);
      return { ...prev, [itemId]: files.filter((f) => f.id !== fileId) };
    });
  }, []);

  const handleViewFile = useCallback((file: UploadedFile) => {
    window.open(file.url, "_blank");
  }, []);

  const formatFileSize = (bytes: number | undefined): string => {
    if (bytes == null || !Number.isFinite(bytes)) return "—";
    if (bytes < 1024) return `${bytes}B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)}KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)}MB`;
  };

  const getFileIcon = (type: string) => {
    if (type === "application/pdf") return "text-[#dc2626]";
    return "text-[#3b82f6]";
  };

  const fetchMineralPriceFromApi = useCallback(
    (itemId: number, mineralType: string) => {
      if (isIronMineral(mineralType)) return;
      const official = getConfiguredOfficialPrice(mineralType);
      if (official) {
        applyOfficialPriceToItem(itemId, mineralType, official);
        return;
      }
      setPriceLoading((p) => ({ ...p, [itemId]: true }));

      if (isGoldMineral(mineralType)) {
        fetch("/api/gold-price", { credentials: "include" })
          .then((res) => res.json())
          .then((data) => {
            // Finite-number guard — see the LME branch comment below.
            const candidate =
              typeof data.ask === "number" && Number.isFinite(data.ask)
                ? data.ask
                : typeof data.spot === "number" && Number.isFinite(data.spot)
                  ? data.spot
                  : defaultMarketPrices["gold"];
            const askPrice: number =
              Number.isFinite(candidate) && candidate > 0
                ? candidate
                : defaultMarketPrices["gold"];
            setGoldBidAsk({
              bid: data.bid ?? askPrice,
              ask: askPrice,
              spot: data.spot ?? askPrice,
              source: data.source ?? "Kitco",
            });
            setItems((prev) =>
              prev.map((item) =>
                item.id === itemId
                  ? {
                    ...item,
                    marketPrice: askPrice.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  }
                  : item,
              ),
            );
            const now = new Date();
            setPriceLastUpdated((p) => ({
              ...p,
              [itemId]: now.toISOString(),
            }));
            setMineralPriceSource((p) => ({
              ...p,
              [itemId]: { source: data.source || "Kitco", unit: "USD/oz" },
            }));
            setPriceLoading((p) => ({ ...p, [itemId]: false }));
          })
          .catch(() => {
            const fallback = defaultMarketPrices["gold"];
            setItems((prev) =>
              prev.map((item) =>
                item.id === itemId
                  ? {
                    ...item,
                    marketPrice: fallback.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  }
                  : item,
              ),
            );
            setMineralPriceSource((p) => ({
              ...p,
              [itemId]: {
                source: "Kitco (offline)",
                unit: "USD/oz",
                error: "ບໍ່ສາມາດດຶງລາຄາ Kitco ໄດ້",
              },
            }));
            setPriceLoading((p) => ({ ...p, [itemId]: false }));
          });
        return;
      }

      if (isLmeMineral(mineralType)) {
        fetch(`/api/lme-price?type=${encodeURIComponent(mineralType)}`, { credentials: "include" })
          .then((res) => res.json())
          .then((data) => {
            // Strict finite-number check — `data.price != null` was
            // letting NaN through (because NaN != null is true), which
            // is how "NaN.00" was leaking into the input field.
            const priceNum =
              typeof data.price === "number" ? data.price : NaN;
            const usePrice =
              Number.isFinite(priceNum) && priceNum > 0
                ? priceNum
                : defaultMarketPrices[mineralType];
            if (Number.isFinite(usePrice) && usePrice > 0) {
              setItems((prev) =>
                prev.map((item) =>
                  item.id === itemId
                    ? {
                      ...item,
                      marketPrice: usePrice.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }),
                    }
                    : item,
                ),
              );
              const now = new Date();
              setPriceLastUpdated((p) => ({
                ...p,
                [itemId]: now.toISOString(),
              }));
              setMineralPriceSource((p) => ({
                ...p,
                [itemId]: {
                  source:
                    data.source ||
                    (Number.isFinite(priceNum)
                      ? "Yahoo Finance"
                      : "LME (fallback)"),
                  unit: data.unit || "USD/mt",
                  error: data.error,
                },
              }));
            }
            setPriceLoading((p) => ({ ...p, [itemId]: false }));
          })
          .catch(() => {
            const fallback = defaultMarketPrices[mineralType];
            if (fallback) {
              setItems((prev) =>
                prev.map((item) =>
                  item.id === itemId
                    ? {
                      ...item,
                      marketPrice: fallback.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }),
                    }
                    : item,
                ),
              );
            }
            setMineralPriceSource((p) => ({
              ...p,
              [itemId]: {
                source: "LME (offline)",
                unit: "USD/mt",
                error: "ບໍ່ສາມາດດຶງລາຄາ LME ໄດ້",
              },
            }));
            setPriceLoading((p) => ({ ...p, [itemId]: false }));
          });
        return;
      }

      if (isPotashMineral(mineralType)) {
        fetch("/api/potash-price", { credentials: "include" })
          .then((res) => res.json())
          .then((data) => {
            const usdPrice: number =
              data.usdPrice ?? defaultMarketPrices["potash"];
            setPotashData({
              yuanPrice: data.yuanPrice ?? 2550,
              cnyUsdRate: data.cnyUsdRate ?? 7.25,
              usdPrice,
              sourcePrice: data.sourcePrice ?? "Sunsirs (fallback)",
              sourceRate: data.sourceRate ?? "fallback",
            });
            setItems((prev) =>
              prev.map((item) =>
                item.id === itemId
                  ? {
                    ...item,
                    marketPrice: usdPrice.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  }
                  : item,
              ),
            );
            const now = new Date();
            setPriceLastUpdated((p) => ({
              ...p,
              [itemId]: now.toISOString(),
            }));
            setMineralPriceSource((p) => ({
              ...p,
              [itemId]: {
                source: data.sourcePrice || "Sunsirs.com",
                unit: "USD/mt (CNY→USD)",
              },
            }));
            setPriceLoading((p) => ({ ...p, [itemId]: false }));
          })
          .catch(() => {
            const fallback = defaultMarketPrices["potash"];
            setItems((prev) =>
              prev.map((item) =>
                item.id === itemId
                  ? {
                    ...item,
                    marketPrice: fallback.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  }
                  : item,
              ),
            );
            setMineralPriceSource((p) => ({
              ...p,
              [itemId]: {
                source: "Sunsirs (offline)",
                unit: "USD/mt",
                error: "ບໍ່ສາມາດດຶງລາຄາ Sunsirs ໄດ້",
              },
            }));
            setPriceLoading((p) => ({ ...p, [itemId]: false }));
          });
        return;
      }

      if (isCustomPricingMineral(mineralType)) {
        fetch(
          `/api/admin-mineral-price?type=${encodeURIComponent(mineralType)}`,
          { credentials: "include" },
        )
          .then((res) => res.json())
          .then((data) => {
            if (data.price != null) {
              setItems((prev) =>
                prev.map((item) =>
                  item.id === itemId
                    ? {
                      ...item,
                      marketPrice: data.price.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      }),
                    }
                    : item,
                ),
              );
              const now = new Date();
              setPriceLastUpdated((p) => ({
                ...p,
                [itemId]: now.toISOString(),
              }));
              setMineralPriceSource((p) => ({
                ...p,
                [itemId]: {
                  source: data.source || "Admin (ລາຄາກຳນົດໂດຍ Admin)",
                  unit: data.unit || "USD/mt",
                },
              }));
            } else {
              const fallback = defaultMarketPrices[mineralType];
              if (fallback) {
                setItems((prev) =>
                  prev.map((item) =>
                    item.id === itemId
                      ? {
                        ...item,
                        marketPrice: fallback.toLocaleString("en-US", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }),
                      }
                      : item,
                  ),
                );
              }
              setMineralPriceSource((p) => ({
                ...p,
                [itemId]: {
                  source: "Admin (ລາຄາກຳນົດໂດຍ Admin)",
                  unit: "USD/mt",
                },
              }));
            }
            setPriceLoading((p) => ({ ...p, [itemId]: false }));
          })
          .catch(() => {
            const fallback = defaultMarketPrices[mineralType] || 0;
            setItems((prev) =>
              prev.map((item) =>
                item.id === itemId
                  ? {
                    ...item,
                    marketPrice: fallback.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  }
                  : item,
              ),
            );
            setMineralPriceSource((p) => ({
              ...p,
              [itemId]: {
                source: "Admin (offline)",
                unit: "USD/mt",
                error: "ບໍ່ສາມາດດຶງລາຄາ Admin ໄດ້",
              },
            }));
            setPriceLoading((p) => ({ ...p, [itemId]: false }));
          });
        return;
      }

      fetch(`/api/admin-mineral-price?type=${encodeURIComponent(mineralType)}`, { credentials: "include" })
        .then((res) => res.json())
        .then((data) => {
          if (data.price != null) {
            setItems((prev) =>
              prev.map((item) =>
                item.id === itemId
                  ? {
                    ...item,
                    marketPrice: data.price.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  }
                  : item,
              ),
            );
            const now = new Date();
            setPriceLastUpdated((p) => ({
              ...p,
              [itemId]: now.toISOString(),
            }));
            setMineralPriceSource((p) => ({
              ...p,
              [itemId]: {
                source: data.source || "Unknown",
                unit: data.unit || "USD/ໂຕນ",
                error: data.error,
              },
            }));
          }
          setPriceLoading((p) => ({ ...p, [itemId]: false }));
        })
        .catch(() => {
          const fallback = defaultMarketPrices[mineralType];
          if (fallback) {
            setItems((prev) =>
              prev.map((item) =>
                item.id === itemId
                  ? {
                    ...item,
                    marketPrice: fallback.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  }
                  : item,
              ),
            );
          }
          setMineralPriceSource((p) => ({
            ...p,
            [itemId]: {
              source: "Default (offline)",
              unit: "USD/ໂຕນ",
              error: "ບໍ່ສາມາດເຊື່ອມຕໍ່ API ໄດ້",
            },
          }));
          setPriceLoading((p) => ({ ...p, [itemId]: false }));
        });
    },
    [applyOfficialPriceToItem, getConfiguredOfficialPrice],
  );

  const updateItem = useCallback(
    (id: number, field: keyof CalculationItem, value: string) => {
      setItems((prev) => {
        // Find the item we're editing — needed for both the normal
        // path and the same-mineral-merge path below.
        const target = prev.find((it) => it.id === id);
        if (!target) return prev;

        // Special handling when the user changes a group's mineral
        // type. Every item that shares this group's groupKey moves to
        // the new mineral. If another group already uses the new
        // mineralType, we merge — the edited group's items get
        // re-keyed to the existing group's groupKey so the form
        // collapses back to a single ປະເພດແຮ່ section instead of
        // showing two cards with the same mineral.
        if (field === "mineralType") {
          // User opted to change the mineral — release the "preserved"
          // hold on this item's marketPrice so a fresh price for the
          // new mineral can be fetched (and existing auto-price effects
          // can apply). Without this, switching to a different mineral
          // would keep the old saved price stuck in the field.
          preservedPriceIds.current.delete(id);
          const official = getConfiguredOfficialPrice(value);
          const fallbackPrice =
            official?.price ?? defaultMarketPrices[value];
          const newUnit = getDefaultUnit(value);
          // Does another (different) group already use this mineral?
          const existingGroup = prev.find(
            (it) =>
              it.groupKey !== target.groupKey &&
              it.mineralType === value,
          );
          const targetGroupKey = target.groupKey;
          const destGroupKey = existingGroup?.groupKey ?? targetGroupKey;
          return prev.map((it) => {
            // Items in the group being edited get the new mineral
            // (and merged into destGroupKey if a duplicate existed).
            if (it.groupKey === targetGroupKey) {
              const updated: CalculationItem = {
                ...it,
                mineralType: value,
                quantityUnit: newUnit,
                customRate: "",
                groupKey: destGroupKey,
              };
              if (fallbackPrice && !updated.marketPrice) {
                updated.marketPrice = fallbackPrice.toLocaleString("en-US");
              }
              return updated;
            }
            return it;
          });
        }

        return prev.map((item) =>
          item.id === id ? { ...item, [field]: value } : item,
        );
      });
      if (field === "mineralType" && !isIronMineral(value)) {
        fetchMineralPriceFromApi(id, value);
      }
    },
    [fetchMineralPriceFromApi, getConfiguredOfficialPrice],
  );

  // Document-level fields (contractNumber + date) live ONCE per
  // declaration even though the data model still tracks them per item.
  // updateAllItems broadcasts the value across every row so the existing
  // serialization on submit stays correct without changing the schema.
  const updateAllItems = useCallback(
    (field: keyof CalculationItem, value: string) => {
      setItems((prev) =>
        prev.map((item) => ({ ...item, [field]: value })),
      );
    },
    [],
  );

  // Has the user actually entered anything? Compares current state to
  // the known-empty defaults. Edit mode is intentionally excluded —
  // existing records always look "dirty" relative to a fresh form.
  const isDirty = useMemo(() => {
    if (isEditMode) return false;
    if (tinValue.trim().length > 0) return true;
    if (companyLoaded) return true;
    if (items.length !== 1) return true;
    const it = items[0];
    if (
      it.quantity ||
      it.gramQuantity ||
      it.avgTemp ||
      it.moisture ||
      it.contractNumber ||
      it.date
    )
      return true;
    // Default mineral is "tin" — anything else means the user picked.
    if (it.mineralType !== "tin") return true;
    if (it.customRate) return true;
    if (
      Object.values(uploadedFiles).some(
        (arr) => Array.isArray(arr) && arr.length > 0,
      )
    )
      return true;
    return false;
  }, [isEditMode, tinValue, companyLoaded, items, uploadedFiles]);

  // Browser-level guard — prompts the native "leave site?" dialog on
  // refresh, tab close, or hard-redirect. Only attached when dirty so
  // we don't nag users on a pristine form.
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [isDirty]);

  // In-app nav guard — capture-phase click listener that walks up to
  // find any ancestor <a href="/..."> (which covers wouter <Link>) and
  // intercepts navigation when the form is dirty. We stash the target
  // href in pendingNavHref and surface a confirm dialog.
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: MouseEvent) => {
      // Skip modified clicks (cmd/ctrl/shift) — let the user open in
      // a new tab without interruption.
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      let el = e.target as HTMLElement | null;
      while (el && el !== document.body) {
        if (el.tagName === "A") {
          const a = el as HTMLAnchorElement;
          const href = a.getAttribute("href");
          if (
            href &&
            href.startsWith("/") &&
            !href.startsWith("/resource-calculation/create")
          ) {
            // Don't intercept the user's own "back to list" link if
            // it's already on the create flow's escape path.
            e.preventDefault();
            e.stopPropagation();
            setPendingNavHref(href);
            return;
          }
        }
        el = el.parentElement;
      }
    };
    document.addEventListener("click", handler, true);
    return () => document.removeEventListener("click", handler, true);
  }, [isDirty]);

  const handleScanFile = useCallback(
    async (itemId: number, uploadedFile: UploadedFile) => {
      // Pre-existing uploads (edit mode) have no in-memory File, so
      // there's nothing to feed the OCR. The UI hides the scan button
      // for those — this guard is a belt-and-braces fallback.
      if (!uploadedFile.file) return;
      const scanKey = `${itemId}-${uploadedFile.id}`;
      setScanningFiles((prev) => ({ ...prev, [scanKey]: "scanning" }));
      try {
        const result = await scanFile(uploadedFile.file);
        setLastOcrResult((prev) => ({ ...prev, [itemId]: result }));

        let fieldsFound = 0;
        const targetItemId = itemId === 0 ? (items[0]?.id ?? 1) : itemId;

        // Per-row scan uses local Tesseract (scanFile, no API), so the result
        // doesn't have documentNumber — fall back to contractNumber.
        const inferredNumber = result.documentNumber || result.contractNumber;
        if (inferredNumber) {
          updateItem(targetItemId, "contractNumber", inferredNumber);
          fieldsFound++;
        }
        if (result.date) {
          updateItem(targetItemId, "date", result.date);
          fieldsFound++;
        }
        if (result.mineralType) {
          updateItem(targetItemId, "mineralType", result.mineralType);
          fieldsFound++;
        }
        if (result.quantity) {
          updateItem(targetItemId, "quantity", result.quantity);
          fieldsFound++;
        }
        if (result.moisture) {
          updateItem(targetItemId, "moisture", result.moisture);
          fieldsFound++;
        }
        if (result.quality) {
          updateItem(targetItemId, "avgTemp", result.quality);
          fieldsFound++;
        }

        setScanningFiles((prev) => ({ ...prev, [scanKey]: "done" }));
        toast({
          variant: "success",
          title: fieldsFound > 0 ? "ສະແກນສຳເລັດ" : "ສະແກນສຳເລັດ - ບໍ່ພົບຂໍ້ມູນ",
          description:
            fieldsFound > 0
              ? `ພົບ ${fieldsFound} ຂໍ້ມູນ ແລະ ໄດ້ຕື່ມໃສ່ຟອມແລ້ວ`
              : "ບໍ່ສາມາດອ່ານຂໍ້ມູນຈາກໄຟລ໌ນີ້ໄດ້, ກະລຸນາປ້ອນດ້ວຍມື",
        });

        setTimeout(() => {
          setScanningFiles((prev) => {
            const next = { ...prev };
            delete next[scanKey];
            return next;
          });
        }, 3000);
      } catch (err) {
        setScanningFiles((prev) => {
          const next = { ...prev };
          delete next[`${itemId}-${uploadedFile.id}`];
          return next;
        });
        toast({
          title: "ສະແກນລົ້ມເຫຼວ",
          description: "ບໍ່ສາມາດອ່ານໄຟລ໌ໄດ້, ກະລຸນາລອງໃໝ່",
          variant: "destructive",
        });
      }
    },
    [updateItem, toast, items],
  );

  const handleRefreshPrice = useCallback(
    (itemId: number, mineralType: string) => {
      setPriceLoading((p) => ({ ...p, [itemId]: true }));

      if (isIronMineral(mineralType)) {
        const currentItem = items.find((i) => i.id === itemId);
        const quality = parseFloat(currentItem?.avgTemp || "0");
        if (quality <= 0) {
          setPriceLoading((p) => ({ ...p, [itemId]: false }));
          toast({
            title: "ຄຸນະພາບຕ່ຳ",
            description: "ກະລຸນາປ້ອນຄຸນະພາບ(%) ສຳລັບເຫຼັກ",
            variant: "destructive",
          });
          return;
        }
        const configured = getConfiguredIronSources(mineralType);
        if (configured) {
          const price = applyConfiguredIronPriceToItem(
            itemId,
            quality,
            configured,
          );
          toast({
            title: "ໃຊ້ລາຄາທາງການ",
            description: `ເຫຼັກ — $${price.toFixed(2)} (${configured.source})`,
            variant: "default",
          });
          return;
        }
        fetchIronOrePrice(quality).then((result: IronOrePriceResponse) => {
          setItems((prev) =>
            prev.map((item) =>
              item.id === itemId
                ? {
                  ...item,
                  marketPrice: result.price.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }),
                }
                : item,
            ),
          );
          // Cache source prices for auto-update on quality change
          setIronSourcePrices((p) => ({
            ...p,
            [itemId]: {
              sourceA: result.sourceA,
              sourceB: result.sourceB,
              sourceC: result.sourceC,
              source58: result.source58,
              source: result.source,
            },
          }));
          const now = new Date();
          setPriceLastUpdated((p) => ({
            ...p,
            [itemId]: now.toISOString(),
          }));
          setIronPriceSource((p) => ({
            ...p,
            [itemId]: {
              source: result.source,
              qualityRange: result.qualityRange,
              error: result.error,
            },
          }));
          setPriceLoading((p) => ({ ...p, [itemId]: false }));
          toast({
            title: result.error ? "ໃຊ້ລາຄາສຳຮອງ" : "ອັບເດດລາຄາສຳເລັດ",
            description: `ເຫຼັກ ${result.qualityRange} — $${result.price.toFixed(2)} (${result.source})`,
            variant: result.error ? "destructive" : "default",
          });
        });
        return;
      }

      const official = getConfiguredOfficialPrice(mineralType);
      if (official) {
        applyOfficialPriceToItem(itemId, mineralType, official);
        toast({
          title: "ໃຊ້ລາຄາທາງການ",
          description: `${getMineralLabel(mineralType)} — $${official.price.toFixed(2)} (${official.source})`,
          variant: "default",
        });
        return;
      }

      fetch(`/api/admin-mineral-price?type=${encodeURIComponent(mineralType)}`, { credentials: "include" })
        .then((res) => res.json())
        .then((data) => {
          if (data.price != null) {
            setItems((prev) =>
              prev.map((item) =>
                item.id === itemId
                  ? {
                    ...item,
                    marketPrice: data.price.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  }
                  : item,
              ),
            );
            const now = new Date();
            setPriceLastUpdated((p) => ({
              ...p,
              [itemId]: now.toISOString(),
            }));
            setMineralPriceSource((p) => ({
              ...p,
              [itemId]: {
                source: data.source || "Unknown",
                unit: data.unit || "USD/ໂຕນ",
                error: data.error,
              },
            }));
            toast({
              title: data.error ? "ໃຊ້ລາຄາສຳຮອງ" : "ອັບເດດລາຄາສຳເລັດ",
              description: `${getMineralLabel(mineralType)} — $${data.price.toFixed(2)} (${data.source})`,
              variant: data.error ? "destructive" : "default",
            });
          } else {
            toast({
              title: "ບໍ່ພົບລາຄາ",
              description: `ບໍ່ສາມາດດຶງລາຄາ ${getMineralLabel(mineralType)} ໄດ້`,
              variant: "destructive",
            });
          }
          setPriceLoading((p) => ({ ...p, [itemId]: false }));
        })
        .catch(() => {
          const fallback = defaultMarketPrices[mineralType] || 0;
          if (fallback > 0) {
            setItems((prev) =>
              prev.map((item) =>
                item.id === itemId
                  ? {
                    ...item,
                    marketPrice: fallback.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    }),
                  }
                  : item,
              ),
            );
          }
          setMineralPriceSource((p) => ({
            ...p,
            [itemId]: {
              source: "Default (offline)",
              unit: "USD/ໂຕນ",
              error: "ບໍ່ສາມາດເຊື່ອມຕໍ່ API ໄດ້",
            },
          }));
          setPriceLoading((p) => ({ ...p, [itemId]: false }));
          toast({
            title: "ເກີດຂໍ້ຜິດພາດ",
            description: `ໃຊ້ລາຄາສຳຮອງສຳລັບ ${getMineralLabel(mineralType)}`,
            variant: "destructive",
          });
        });
    },
    [
      applyConfiguredIronPriceToItem,
      applyOfficialPriceToItem,
      getConfiguredIronSources,
      getConfiguredOfficialPrice,
      toast,
      items,
    ],
  );

  // Capture & OCR — companion to handleRefreshPrice for minerals
  // without a live API integration. Loads the mineral's priceSourceUrl
  // (configured per-mineral in /formula-management), screenshots it
  // via the mts-ocr-api Playwright service, runs Google Vision OCR on
  // the result, then auto-fills marketPrice with the headline numeric
  // candidate. The image + candidate list are stored in
  // capturedPreview so the admin can verify the screenshot or pick a
  // different number when OCR picked the wrong one.
  const handleCaptureAndOcr = useCallback(
    async (itemId: number, mineralType: string) => {
      const url = getPriceSourceUrl(formulaConfig, mineralType);
      if (!url) {
        toast({
          title: "ບໍ່ມີ URL ແຫຼ່ງລາຄາ",
          description:
            "ກະລຸນາຕັ້ງຄ່າ URL ແຫຼ່ງລາຄາສຳລັບແຮ່ນີ້ທີ່ /formula-management ກ່ອນ",
          variant: "destructive",
        });
        return;
      }
      const selector = getPriceSelector(formulaConfig, mineralType);
      setCaptureLoading((s) => ({ ...s, [itemId]: true }));
      try {
        type OcrResponse = {
          ok?: boolean;
          error?: string;
          ocrText?: string;
          candidates?: number[];
          primary?: number | null;
          imageBase64?: string;
        };
        const fetchOcr = async (
          useSelector: string | undefined,
        ): Promise<OcrResponse> => {
          const res = await fetch(`/api/ocr-screenshot`, {
            credentials: "include",
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              url,
              selector: useSelector || undefined,
              lang: "en",
              // Capture the full device viewport (1440×900) instead of a
              // tiny element crop or the entire scrolling page. The
              // selector (when set) is used server-side only to scroll the
              // price on-screen before the shot — see screenshot.py
              // shot_url(mode="viewport"). The /formula-management price
              // picker omits `mode`, so it keeps the original behaviour.
              mode: "viewport",
            }),
          });
          const json = (await res.json()) as OcrResponse;
          if (!json?.ok) {
            throw new Error(json?.error ?? "OCR request failed");
          }
          return json;
        };
        // Upstream's selector engine only supports exact class names —
        // attribute selectors and stale hashed class names (kitco's
        // CSS-Module suffix changes on every deploy) either silently
        // return 0 candidates OR throw "Element is not attached to the
        // DOM" when the matched node gets re-rendered during Playwright's
        // font-load → scroll → stability wait. Auto-retry without the
        // selector so the user gets a usable result; the pinned target
        // value + range filter (configured in /formula-management) still
        // picks the right candidate out of the full-page OCR list.
        const hasSelector = !!(selector && selector.trim());
        let selectorFellBack = false;
        let data: OcrResponse;
        try {
          data = await fetchOcr(selector ?? undefined);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          const isSelectorIssue =
            hasSelector &&
            /Element is not |not attached to the DOM|waiting for element|waiting for selector|screenshot failed/i.test(
              msg,
            );
          if (!isSelectorIssue) throw err;
          data = await fetchOcr(undefined);
          selectorFellBack = true;
        }
        const isEmpty =
          !Array.isArray(data.candidates) || data.candidates.length === 0;
        if (hasSelector && isEmpty && !selectorFellBack) {
          data = await fetchOcr(undefined);
          selectorFellBack = true;
        }
        const rawCandidates = Array.isArray(data.candidates)
          ? data.candidates.filter((n): n is number => typeof n === "number")
          : [];
        const upstreamPrimary =
          typeof data.primary === "number" ? data.primary : null;
        // Range-aware primary pick — see formulaConfig.getPriceRange.
        // The external OCR service often picks a misread like "9325"
        // for Gold spot when the page also shows banners, sidebars,
        // and other widgets with numbers. We trust the candidates list
        // but re-pick the headline from the in-range slice so the
        // marketPrice field gets a plausible value.
        const range = getPriceRange(formulaConfig, mineralType);
        const inRange = range
          ? rawCandidates.filter((n) => n >= range.min && n <= range.max)
          : rawCandidates;
        const outOfRange = range
          ? rawCandidates.filter((n) => n < range.min || n > range.max)
          : [];
        // Tie-breaker: if the admin pinned a target value in
        // /formula-management via the visual picker, prefer the
        // in-range candidate closest to it. This survives daily price
        // drift because the closest match almost always still maps
        // to the same intended row on the source page (always the
        // "Bid" cell, never the Rhodium ad above). Falls back to the
        // upstream primary (when in-range) or first-in-range otherwise.
        const targetValue = getPriceTargetValue(formulaConfig, mineralType);
        const closestToTarget =
          targetValue != null && inRange.length > 0
            ? inRange.reduce((best, n) =>
                Math.abs(n - targetValue) < Math.abs(best - targetValue)
                  ? n
                  : best,
              )
            : null;
        const primary =
          closestToTarget != null
            ? closestToTarget
            : upstreamPrimary != null && inRange.includes(upstreamPrimary)
              ? upstreamPrimary
              : inRange[0] ?? upstreamPrimary;
        if (primary == null) {
          throw new Error("OCR ບໍ່ພົບເລກລາຄາໃນຮູບ");
        }
        updateItem(itemId, "marketPrice", String(primary));
        const imageDataUrl = data.imageBase64 ?? "";
        setCapturedPreview((s) => ({
          ...s,
          [itemId]: {
            image: imageDataUrl,
            candidates: rawCandidates,
            primary,
            ocrText: typeof data.ocrText === "string" ? data.ocrText : "",
            range,
            inRange,
            outOfRange,
            selectorFellBack,
          },
        }));
        setPriceLastUpdated((p) => ({
          ...p,
          [itemId]: new Date().toISOString(),
        }));
        // Attach the screenshot to ເອກະສານລາຄາຕະຫຼາດ so it serves as
        // an audit trail of where the price came from. Each capture
        // creates a new file (previous captures stay) so admins can
        // see the history of attempts when reviewing the calc.
        if (imageDataUrl.startsWith("data:image/")) {
          try {
            const [header, b64] = imageDataUrl.split(",");
            const mimeMatch = /data:([^;]+);base64/.exec(header);
            const mime = mimeMatch?.[1] ?? "image/png";
            const bin = atob(b64);
            const len = bin.length;
            const bytes = new Uint8Array(len);
            for (let i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
            const blob = new Blob([bytes], { type: mime });
            const ext = mime === "image/jpeg" ? "jpg" : "png";
            const ts = new Date()
              .toISOString()
              .replace(/[:.]/g, "-")
              .slice(0, 19);
            const file = new File(
              [blob],
              `kitco-capture-${ts}.${ext}`,
              { type: mime },
            );
            const url = URL.createObjectURL(file);
            setFileNextId((nextId) => {
              setUploadedFiles((prev) => ({
                ...prev,
                [itemId]: [
                  ...(prev[itemId] || []),
                  {
                    id: nextId,
                    name: file.name,
                    size: file.size,
                    type: file.type,
                    url,
                    file,
                  },
                ],
              }));
              return nextId + 1;
            });
          } catch (attachErr) {
            console.warn(
              "[capture] failed to attach screenshot as file:",
              attachErr,
            );
          }
        }
        toast({
          variant: "success",
          title: "ດຶງລາຄາສຳເລັດ",
          description: `ລາຄາ: ${primary.toLocaleString()}`,
        });
      } catch (err) {
        toast({
          title: "ດຶງລາຄາບໍ່ສຳເລັດ",
          description:
            err instanceof Error ? err.message : "ບໍ່ສາມາດເຊື່ອມຕໍ່ OCR API",
          variant: "destructive",
        });
      } finally {
        setCaptureLoading((s) => ({ ...s, [itemId]: false }));
      }
    },
    [formulaConfig, toast, updateItem],
  );

  // Add a brand-new mineral-type group — each click creates a fresh
  // groupKey + a single item under it. The group's mineralType / rate
  // come from this item until the user picks a different mineral.
  const addItem = useCallback(() => {
    setItems((prev) => [
      ...prev,
      createDefaultItem(nextId, `g${nextId}`),
    ]);
    setNextId((prev) => prev + 1);
  }, [nextId]);

  // Add a NEW transaction inside an existing group — copies the
  // group's mineralType + rate so the new row already inherits the
  // group context. quantity / quality / moisture / marketPrice stay
  // empty so the user fills in this transaction's specifics.
  const addItemToGroup = useCallback(
    (groupKey: string) => {
      setItems((prev) => {
        const groupHead = prev.find((it) => it.groupKey === groupKey);
        const newItem = createDefaultItem(nextId, groupKey);
        if (groupHead) {
          newItem.mineralType = groupHead.mineralType;
          newItem.customRate = groupHead.customRate;
          newItem.contractNumber = groupHead.contractNumber;
          newItem.date = groupHead.date;
          newItem.quantityUnit = groupHead.quantityUnit;
          newItem.marketPrice = groupHead.marketPrice;
        }
        // Insert immediately after the last item in this group so the
        // new row visually appears at the bottom of its group.
        const lastIndexInGroup = (() => {
          let last = -1;
          prev.forEach((it, idx) => {
            if (it.groupKey === groupKey) last = idx;
          });
          return last;
        })();
        if (lastIndexInGroup === -1) return [...prev, newItem];
        const next = [...prev];
        next.splice(lastIndexInGroup + 1, 0, newItem);
        return next;
      });
      setNextId((prev) => prev + 1);
    },
    [nextId],
  );

  const removeItem = useCallback((id: number) => {
    setItems((prev) =>
      prev.length > 1 ? prev.filter((item) => item.id !== id) : prev,
    );
  }, []);

  // Clone an existing item — copies every field then assigns a new id
  // and inserts the copy directly after the source so the user sees
  // the duplicate land where they expect. groupKey is preserved so
  // the duplicate stays under the same mineral-type group.
  const duplicateItem = useCallback(
    (id: number) => {
      setItems((prev) => {
        const idx = prev.findIndex((it) => it.id === id);
        if (idx < 0) return prev;
        const source = prev[idx];
        const clone: CalculationItem = { ...source, id: nextId };
        const next = [...prev];
        next.splice(idx + 1, 0, clone);
        return next;
      });
      setNextId((prev) => prev + 1);
    },
    [nextId],
  );

  // Remove an entire mineral-type group + all its child items.
  // Guarded the same way as removeItem — never let the form drop
  // below one row.
  const removeGroup = useCallback((groupKey: string) => {
    setItems((prev) => {
      const remaining = prev.filter((item) => item.groupKey !== groupKey);
      return remaining.length > 0 ? remaining : prev;
    });
  }, []);

  // Update a field on EVERY item that shares a given groupKey — used
  // when the user changes mineralType or customRate on a group, since
  // those values are conceptually group-level.
  const updateGroup = useCallback(
    (groupKey: string, field: keyof CalculationItem, value: string) => {
      setItems((prev) =>
        prev.map((item) => {
          if (item.groupKey !== groupKey) return item;
          const updated = { ...item, [field]: value };
          if (field === "mineralType") {
            const official = getConfiguredOfficialPrice(value);
            const price = official?.price ?? defaultMarketPrices[value];
            if (price) {
              updated.marketPrice = price.toLocaleString("en-US");
            }
            updated.quantityUnit = getDefaultUnit(value);
            updated.customRate = "";
          }
          return updated;
        }),
      );
    },
    [getConfiguredOfficialPrice],
  );

  const getRate = (mineralType: string) => {
    return getConfiguredRate(mineralType);
  };

  const getEffectiveRate = (item: CalculationItem) => {
    const override = parseFloat((item.customRate ?? "").replace(/,/g, ""));
    if (!isNaN(override) && override >= 0) return override;
    return getRate(item.mineralType);
  };

  const getMineralLabel = (mineralType: string) => {
    return getSharedMineralLabel(mineralType);
  };

  // Resolve each raw quota_sales mineral string (e.g. "ແຮ່ເຫຼັກ") to its
  // master-list option. Single source of truth for both the dropdown
  // and the badge chips so they cannot diverge — anything that fails to
  // map drops out of both lists.
  const resolvedCompanyMinerals = useMemo(() => {
    const mapped = selectedCompanyMinerals
      .map((laoName) => {
        const value = mineralLaoToValue[laoName];
        if (value) {
          const opt = mineralTypeOptions.find((m) => m.value === value);
          if (opt) return opt;
        }
        const directMatch = mineralTypeOptions.find((m) => m.label === laoName);
        if (directMatch) return directMatch;
        return null;
      })
      .filter((opt): opt is (typeof mineralTypeOptions)[0] => opt !== null);
    return Array.from(new Map(mapped.map((o) => [o.value, o])).values());
  }, [selectedCompanyMinerals, mineralTypeOptions]);

  const companyMineralOptions = useMemo(() => {
    if (selectedCompanyMinerals.length === 0) return mineralTypeOptions;
    return resolvedCompanyMinerals.length > 0
      ? resolvedCompanyMinerals
      : mineralTypeOptions;
  }, [selectedCompanyMinerals, resolvedCompanyMinerals, mineralTypeOptions]);

  // Mineral chips inside the company info card. Renders ONLY the minerals
  // actually attached to the selected company — never the master fallback
  // — so the chip row is an honest reflection of the company's licenses.
  // Derived from the same resolved set as the dropdown so badges and the
  // dropdown options always match.
  const mineralBadges = useMemo(
    () =>
      resolvedCompanyMinerals.map((opt, idx) => ({
        name: opt.label,
        ...pickBadgeColors(opt.label, idx),
      })),
    [resolvedCompanyMinerals],
  );

  const calculateMoistureAdj = (moisture: string, mineralType: string) => {
    const m = parseFloat(moisture);
    if (isNaN(m)) return 0;
    return m * getConfiguredMoistureFactor(mineralType);
  };

  const calculateNetQuantity = (item: CalculationItem) => {
    const qty = parseFloat(item.quantity);
    if (isNaN(qty)) return 0;
    const moistureAdj = calculateMoistureAdj(item.moisture, item.mineralType);
    return qty * (1 - moistureAdj / 100);
  };

  const calculateMarketPricePerTon = (marketPrice: string, avgTemp: string) => {
    const price = parseFloat(marketPrice.replace(/,/g, ""));
    const temp = parseFloat(avgTemp);
    if (isNaN(price) || isNaN(temp)) return 0;
    return price * (temp / 100);
  };

  const calculateFormulaResult = (item: CalculationItem) => {
    const price = parseFloat(item.marketPrice.replace(/,/g, "")) || 0;
    const quality = parseFloat(item.avgTemp) || 0;
    const moisture = parseFloat(item.moisture) || 0;
    const customRateNum = parseFloat((item.customRate ?? "").replace(/,/g, ""));
    const effectiveRate =
      !isNaN(customRateNum) && customRateNum >= 0
        ? customRateNum
        : getConfiguredRate(item.mineralType);
    return calculateResourceFormula({
      mineralType: item.mineralType,
      marketPrice: price,
      quality,
      moisture,
      quantity: parseFloat(item.quantity) || 0,
      quantityUnit: item.quantityUnit,
      rateOverride: effectiveRate,
      moistureFactor: getConfiguredMoistureFactor(item.mineralType),
    });
  };

  const calculateTotalValue = (item: CalculationItem) => {
    return calculateFormulaResult(item).unitPrice;
  };

  const getQtyInPricingUnit = (item: CalculationItem): number => {
    return getSharedQtyInPricingUnit(
      item.mineralType,
      parseFloat(item.quantity) || 0,
      item.quantityUnit,
    );
  };

  const calculateSalesValue = (item: CalculationItem) => {
    return calculateFormulaResult(item).salesValue;
  };

  const calculateResourceFee = (item: CalculationItem) => {
    return calculateFormulaResult(item).resourceFee;
  };

  const grandTotal = items.reduce(
    (sum, item) => sum + calculateResourceFee(item),
    0,
  );

  // Group items by groupKey for the nested ປະເພດແຮ່ທາດ → ລາຍການ render.
  // Preserves insertion order of groups (first item's index decides the
  // group's position) and children-within-group order.
  const groupedItems = useMemo(() => {
    const groups = new Map<string, { key: string; items: CalculationItem[] }>();
    items.forEach((item) => {
      const key = item.groupKey || `g${item.id}`;
      if (!groups.has(key)) groups.set(key, { key, items: [] });
      groups.get(key)!.items.push(item);
    });
    return Array.from(groups.values());
  }, [items]);

  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const companySearchOptions = useMemo(() => {
    return allCompanies
      .map(buildMasterCompanySearchOption)
      .filter((company) => Boolean(company.nameLao));
  }, [allCompanies]);

  const companySuggestions = useMemo(() => {
    const q = normalizeSearchText(tinValue.trim());
    // Trigger from the first keystroke. 191 master-companies × single-char
    // substring is still cheap (single linear scan, capped at 10 visible
    // results below), and 2-char minimum was a friction users complained
    // about. Empty input still short-circuits to keep the dropdown closed
    // by default.
    if (!q) return [];

    // Strategy 1: traditional substring match — fast and exact.
    const direct = companySearchOptions.filter(
      (c) =>
        normalizeSearchText(c.nameLao).includes(q) ||
        normalizeSearchText(c.nameEn).includes(q) ||
        normalizeSearchText(c.concessionName).includes(q) ||
        normalizeSearchText(c.director).includes(q) ||
        normalizeSearchText(c.province).includes(q) ||
        normalizeSearchText(String(c.licenseNo)).includes(q) ||
        normalizeSearchText(String(c.tin)).includes(q) ||
        normalizeSearchText(String(c.enterpriseNumber)).includes(q) ||
        normalizeSearchText(c.address).includes(q),
    );
    if (direct.length > 0) return direct.slice(0, 10);

    // Strategy 1.5: compact match — strips whitespace/hyphens/dots so
    // operational-data variants ("ບໍ່ຄຳຄຳເກີດ-ແສນອຸດົມ ຈຳກັດຜູ້ດຽວ") match the
    // master row ("ບໍ່ຄຳ ຄຳເກີດແສນອຸດົມ ຈຳກັດ") and vice versa. This is the
    // common case when a user copies a company name from /quota-management
    // (which renders quota_sales.company_name) into this search box.
    const compact = companySearchOptions.filter(
      (c) =>
        compactIncludes(c.nameLao, tinValue) ||
        compactIncludes(c.nameEn, tinValue) ||
        compactIncludes(c.concessionName, tinValue),
    );
    if (compact.length > 0) return compact.slice(0, 10);

    // Strategy 2: when the user (or OCR) pastes a full company name and no
    // direct substring matches, fall back to significant-word scoring so we
    // still surface plausible candidates ranked by overlap.
    const sigWords = getSignificantWords(tinValue);
    if (sigWords.length === 0) return [];
    return companySearchOptions
      .map((c) => ({ company: c, match: scoreCompanyMatch(tinValue, c) }))
      .filter((x) => x.match.score > 0)
      .sort((a, b) => b.match.score - a.match.score)
      .slice(0, 10)
      .map((x) => x.company);
  }, [companySearchOptions, tinValue]);

  const applySelectedCompany = useCallback(
    (company: SearchCompanyOption, options?: { notify?: boolean }) => {
      setCompanyData({
        companyId: company.id,
        tin: String(company.tin || ""),
        enterpriseNumber: String(
          company.enterpriseNumber || company.tin || company.licenseNo || "",
        ),
        phone: cleanCompanyPhone(company.phone, company.tin),
        nameLao: company.nameLao,
        nameEn: company.nameEn || company.concessionName,
        registeredDate: company.registeredDate || "",
        status: company.status || "ກຳລັງດຳເນີນ",
        taxRegistrationDate: company.taxRegistrationDate || "",
        taxStatus: company.taxStatus || company.status || "",
        vatStatus: company.vatStatus || "",
        address: company.address || company.concessionName || "",
      });
      // selectedCompanyMinerals + items[0] auto-fill are handled by the
      // companyQuotaSales effect, which derives the rights-to-mine list
      // from quota_sales (ແຜນການຈຳໜ່າຍ) for the newly-set TIN.
      setCompanyLoaded(true);
      setShowSuggestions(false);
      setSearchError("");
      setTinValue(company.nameLao);
      // Toast is opt-in — callers that pick a company on behalf of the
      // user (OCR auto-pick, edit-mode hydration) pass notify:true so the
      // user sees what was selected. Manual clicks on a suggestion don't
      // need a confirmation toast — the user just performed the action.
      if (options?.notify) {
        toast({
          title: "ພົບຂໍ້ມູນບໍລິສັດ",
          description: company.nameLao,
        });
      }
    },
    [toast],
  );

  const selectCompanyFromData = useCallback(
    (company: CompanyData) => {
      applySelectedCompany(buildMasterCompanySearchOption(company), {
        notify: true,
      });
    },
    [applySelectedCompany],
  );

  // Auto-pick the company in the DB that matches the OCR-extracted seller.
  //
  // Earlier versions of this effect tried "any word ≥4 chars matches" which
  // wrongly matched the first company that contained generic words like
  // ບໍລິສັດ / ຈຳກັດ / ການຄ້າ. We now use scored matching that filters out
  // those stop words (see lib/companyMatch.ts), so distinctive proper nouns
  // — ເຊວ, ພີຈິເຈມ, ໂກເອໂກ — drive the match instead.
  //
  // If no candidate clears the minimum score, we just prefill the search box
  // and let the user pick from the suggestions dropdown manually.
  //
  // We auto-pick AT MOST ONCE per OCR result. Without this guard, the effect
  // would re-fire every time `companyLoaded` flips false (e.g. when the user
  // types in the search box to switch companies), instantly reverting the
  // user's manual selection back to the OCR-detected company.
  const autoPickedFromOcrRef = useRef<unknown>(null);
  useEffect(() => {
    const globalOcr = lastOcrResult[0];
    if (!globalOcr) {
      autoPickedFromOcrRef.current = null;
      return;
    }
    if (autoPickedFromOcrRef.current === globalOcr) return;
    autoPickedFromOcrRef.current = globalOcr;

    if (companyLoaded) return;
    const ocrName = globalOcr.companyName ?? "";
    if (!ocrName) return;

    const found = findBestCompanyMatch(ocrName, allCompanies, 6);
    if (found) {
      selectCompanyFromData(found);
    } else {
      setTinValue(ocrName.replace(/\n.*/s, "").trim().slice(0, 80));
      setShowSuggestions(true);
    }
  }, [allCompanies, lastOcrResult, companyLoaded, selectCompanyFromData]);

  const handleSearchCompany = useCallback(() => {
    setSearchError("");
    if (!tinValue.trim()) {
      setSearchError("ກະລຸນາປ້ອນຊື່ບໍລິສັດ ຫຼື ເລກທີໃບອະນຸຍາດ");
      setCompanyLoaded(false);
      setCompanyData(null);
      return;
    }
    const q = normalizeSearchText(tinValue.trim());
    let found = companySearchOptions.find(
      (c) =>
        normalizeSearchText(c.nameLao).includes(q) ||
        normalizeSearchText(c.nameEn).includes(q) ||
        normalizeSearchText(c.concessionName).includes(q) ||
        normalizeSearchText(c.province).includes(q) ||
        normalizeSearchText(String(c.licenseNo)) === q ||
        normalizeSearchText(String(c.tin)) === q ||
        normalizeSearchText(String(c.enterpriseNumber)) === q,
    );
    let foundViaCompactFallback = false;
    // Compact fallback — same company name often has whitespace/hyphen/suffix
    // variations across tables (e.g. master companies.name_lao vs operational
    // quota_sales.company_name displayed on /quota-management). If exactly one
    // candidate matches under the relaxed form, pick it. If multiple do, open
    // the suggestions dropdown instead of guessing.
    if (!found) {
      const compactMatches = companySearchOptions.filter(
        (c) =>
          compactIncludes(c.nameLao, tinValue) ||
          compactIncludes(c.nameEn, tinValue) ||
          compactIncludes(c.concessionName, tinValue),
      );
      if (compactMatches.length === 1) {
        found = compactMatches[0];
        foundViaCompactFallback = true;
      } else if (compactMatches.length > 1) {
        setCompanyLoaded(false);
        setCompanyData(null);
        setShowSuggestions(true);
        setSearchError(
          "ພົບຫຼາຍບໍລິສັດທີ່ຄ້າຍຄືກັນ. ກະລຸນາເລືອກຈາກລາຍການແນະນຳ",
        );
        return;
      }
    }
    if (found) {
      // Notify only when the match came from the relaxed compact fallback —
      // the user typed something that didn't exactly match the master row, so
      // they need a small confirmation that we picked the right company on
      // their behalf. Strict matches are self-evident from the form filling in.
      applySelectedCompany(found, { notify: foundViaCompactFallback });
    } else {
      setCompanyLoaded(false);
      setCompanyData(null);
      setSearchError(
        "ບໍ່ພົບຂໍ້ມູນບໍລິສັດ. ກະລຸນາກວດສອບຊື່ ຫຼື ເລກທີໃບອະນຸຍາດອີກຄັ້ງ",
      );
      toast({
        title: "ບໍ່ພົບຂໍ້ມູນ",
        description: "ບໍ່ພົບບໍລິສັດໃນລະບົບ",
        variant: "destructive",
      });
    }
    setShowSuggestions(false);
  }, [applySelectedCompany, companySearchOptions, tinValue, toast]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [previewCalc, setPreviewCalc] = useState<SavedCalculation | null>(null);
  const [previewZoom, setPreviewZoom] = useState(100);

  const [workflowCurrentStep, setWorkflowCurrentStep] = useState(0);
  const [workflowHistory, setWorkflowHistory] = useState<HistoryEntry[]>([]);

  /* Live workflow steps — read from the same /api/approval-workflows
     query the list page uses, so the stepper here always reflects
     whatever's been edited in the Approval Workflow admin module.
     Falls back to the static RC_WORKFLOW_STEPS constant when no
     live workflow has been configured yet. */
  const { data: liveWorkflows = [] } = useQuery<any[]>({
    queryKey: ["/api/approval-workflows"],
    queryFn: async () => {
      try {
        const res = await fetch("/api/approval-workflows", {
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

  /**
   * Stepper data — pulled exclusively from the live workflow whose
   * module key is `resource_calculation`. No hardcoded fallback: if
   * the workflow hasn't been configured (or has zero steps) the
   * stepper renders empty so the user knows to configure it in
   * /approval-workflow first.
   */
  const rcSteps: WorkflowStepDisplay[] = useMemo(() => {
    const wf = liveWorkflows.find(isResourceCalculationWorkflow);
    if (!wf || !Array.isArray(wf.steps) || wf.steps.length === 0) {
      return [];
    }
    return wf.steps.map((s: any, idx: number) => {
      const labelShort = String(s.name || s.labelShort || `ຂັ້ນ ${idx + 1}`);
      // Prefer the new approverUsers[] (multi-approver any-of); fall back
      // to single approverUser snapshot, then the legacy `approver` string.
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
        id: String(s.id || `rc_s${idx + 1}`),
        labelShort,
        labelFull: String(s.labelFull || s.name || labelShort),
        approver,
        approverShort,
        role: String(s.approverUser?.positionName || s.role || ""),
        type: String(s.stepType || s.type || "approve"),
        deadlineHours: Number(s.deadlineHours) || 0,
      };
    });
  }, [liveWorkflows]);

  const resourceWorkflow = useMemo(
    () => liveWorkflows.find(isResourceCalculationWorkflow),
    [liveWorkflows],
  );

  const [activityLog, setActivityLog] = useState<WFStep[]>(
    DEFAULT_WORKFLOW_STEPS,
  );
  const [availableWorkflows, setAvailableWorkflows] = useState<
    ApprovalWorkflow[]
  >([]);
  const [selectedWorkflowId, setSelectedWorkflowId] = useState<number | null>(
    null,
  );
  const [showWfDropdown, setShowWfDropdown] = useState(false);

  useEffect(() => {
    // Source workflows from the live API query (preferred), falling back
    // to the localStorage helper only if the API has nothing active yet.
    const fromApi = (liveWorkflows as ApprovalWorkflow[]).filter(
      (w) => w?.status === "active",
    );
    const wfs = fromApi.length > 0 ? fromApi : getWorkflowsFromStorage();
    setAvailableWorkflows(wfs);
    if (wfs.length > 0) {
      const mineral = wfs.find(
        (w) =>
          w.nameLao?.includes("ຊັບພະຍາກອນ") || w.nameEn?.includes("Mineral"),
      );
      const first = mineral || wfs[0];
      setSelectedWorkflowId(first.id);
      setActivityLog(workflowToSteps(first));
    }
  }, [liveWorkflows]);

  useEffect(() => {
    if (showPreview) {
      document.body.style.overflow = "hidden";
      const handleEsc = (e: KeyboardEvent) => {
        if (e.key === "Escape") setShowPreview(false);
      };
      window.addEventListener("keydown", handleEsc);
      return () => {
        document.body.style.overflow = "";
        window.removeEventListener("keydown", handleEsc);
      };
    }
    return;
  }, [showPreview]);

  const handleSubmit = useCallback(async () => {
    if (!companyLoaded || !companyData) {
      toast({
        title: "ກະລຸນາເລືອກບໍລິສັດ",
        description: "ຄົ້ນຫາ ແລະ ເລືອກບໍລິສັດກ່ອນສົ່ງ",
        variant: "destructive",
      });
      return;
    }
    const hasEmptyFields = items.some(
      (item) =>
        !item.mineralType ||
        !item.quantity ||
        !item.marketPrice ||
        !item.avgTemp,
    );
    if (hasEmptyFields) {
      toast({
        title: "ຂໍ້ມູນບໍ່ຄົບຖ້ວນ",
        description: "ກະລຸນາປ້ອນຂໍ້ມູນໃຫ້ຄົບທຸກລາຍການກ່ອນບັນທຶກ",
        variant: "destructive",
      });
      return;
    }
    if (grandTotal <= 0) {
      toast({
        title: "ມູນຄ່າບໍ່ຖືກຕ້ອງ",
        description: "ລວມມູນຄ່າຕ້ອງຫຼາຍກວ່າ 0",
        variant: "destructive",
      });
      return;
    }
    // In edit mode previously-uploaded files are now hydrated into
    // uploadedFiles[0], so a single check against local state covers
    // both create and edit flows.
    const localSalesNoticeUploads = uploadedFiles[0] || [];
    if (localSalesNoticeUploads.length === 0) {
      toast({
        title: "ຕ້ອງມີເອກະສານແຈ້ງການຈຳໜ່າຍ",
        description: "ກະລຸນາອັບໂຫຼດເອກະສານແຈ້ງການກ່ອນສົ່ງຄຳຮ້ອງ",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    const totalQty = items.reduce(
      (s, item) => s + (parseFloat(item.quantity) || 0),
      0,
    );
    const firstMineral = getMineralLabel(items[0].mineralType);
    const now = new Date();
    const dueDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    // ISO 8601 format (YYYY-MM-DD) is required by the PostgreSQL date column
    const formatDate = (d: Date) =>
      `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}-${d.getDate().toString().padStart(2, "0")}`;

    const calcId = isEditMode ? editCalc!.id : generateCalculationId();
    const docNum = isEditMode ? editCalc!.documentNumber : "";

    // Resolve files BEFORE building mappedItems so we can attach per-
    // item URL lists to each row. The helper preserves per-item grouping
    // (each ລາຍການ keeps its own attachments) AND returns a flat union
    // for the top-level `uploadedFiles` field that the salesNotice tab
    // and legacy readers still consume.
    const filesResolved = await resolveUploadedFiles(uploadedFiles);
    if (filesResolved.uploadAttempted && !filesResolved.uploadSucceeded) {
      setIsSubmitting(false);
      toast({
        title: "ອັບໂຫຼດເອກະສານບໍ່ສຳເລັດ",
        description: "ບໍ່ສາມາດບັນທຶກລາຍການໄດ້ ເນື່ອງຈາກອັບໂຫຼດໄຟລ໌ບໍ່ສຳເລັດ",
        variant: "destructive",
      });
      return;
    }
    const uploadedUrls = filesResolved.flat;

    const mappedItems = items.map((item) => {
      // Normalize precious-metal quantities from oz (cluster base)
      // back to grams before persisting. /quota-management aggregates
      // sales_declarations.volume against gram-denominated plans, and
      // the backend strips quantityUnit when building declarations,
      // so the only place this conversion can live correctly is here
      // at the submit boundary.
      const submitted = normalizeQuantityForSubmit(
        item.mineralType,
        item.quantity,
        item.quantityUnit,
      );
      return {
        mineralType: item.mineralType,
        mineralLabel: getMineralLabel(item.mineralType),
        quantity: submitted.quantity,
        quantityUnit: submitted.quantityUnit,
        moisture: item.moisture,
        quality: item.avgTemp,
        marketPrice: item.marketPrice,
        contractNumber: item.contractNumber,
        date: item.date,
        priceDate: priceLastUpdated[item.id] || "",
        totalValue: calculateResourceFee(item),
        unitPrice: calculateTotalValue(item),
        salesValue: calculateSalesValue(item),
        rate: getEffectiveRate(item),
        customRate: item.customRate,
        oreType: item.oreType ?? "fresh",
        gPerTon: item.gPerTon ?? "",
        rawTons: item.rawTons ?? "",
        uploadedFiles: filesResolved.perItem.get(item.id) ?? [],
      };
    });

    // Origin breakdown + cert / contract / mineral-spec fields harvested
    // by OCR on this same page. These mirror columns already in the
    // calculations table and feed the detail-page OBL re-check modal so
    // it opens prefilled instead of empty. Field-by-field rather than
    // {...spread} on purpose: we only want to write what the user
    // actually has, not undefined entries that would clobber existing
    // data on edit.
    const ocrExtras = {
      originVillage: originVillage || undefined,
      originDistrict: originDistrict || undefined,
      originProvince: originProvince || undefined,
      exportCheckpoint: exportCheckpoint || undefined,
      transitCountry: transitCountry || undefined,
      destinationCountry: destinationCountry || undefined,
      buyerName: buyerName || undefined,
      contractDate: contractDate || undefined,
      hsCode: hsCode || undefined,
      productSize: productSize || undefined,
      productType: productType || undefined,
      projectName: projectName || undefined,
      batchNumber: typeof batchNumber === "number" ? batchNumber : undefined,
      concessionLicense: concessionLicense || undefined,
      concessionLicenseDate: concessionLicenseDate || undefined,
    };

    if (isEditMode) {
      const updated: SavedCalculation = {
        ...editCalc!,
        companyId: companyData.companyId ?? null,
        company: companyData.nameLao,
        companyTin: companyData.tin,
        companyAddress: companyData.address || "",
        companyPhone: cleanCompanyPhone(companyData.phone, companyData.tin),
        companyNameEn: companyData.nameEn || "",
        // Persist a clean single-mineral label. Multi-mineral calcs used
        // to encode "<first> +N" here, which leaked into quota_sales,
        // HS-code lookups, and printed certificates. The "+N more" hint
        // is now computed at render time from items.length in list views.
        mineral: firstMineral,
        quantity: `${formatNumber(totalQty)} ${getUnitShort(items[0].quantityUnit)}`,
        totalValue: `$${formatNumber(grandTotal)}`,
        grandTotalNumeric: grandTotal,
        items: mappedItems,
        quarter: selectedQuarter,
        calculationYear: selectedYear,
        uploadedFiles: uploadedUrls,
        transportPrefill,
        ...ocrExtras,
      };
      updateCalculation(updated).then(() => {
        queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
        // Bust the per-id cache too so the detail page re-fetches the
        // updated row instead of showing the stale snapshot.
        queryClient.invalidateQueries({
          queryKey: ["/api/calculations", calcId],
        });
        setIsSubmitting(false);
        toast({
          variant: "success",
          title: "ແກ້ໄຂສຳເລັດແລ້ວ",
          description: `ຄຳຮ້ອງ ${calcId} ໄດ້ຖືກອັບເດດແລ້ວ`,
        });
        // Edit flow: return to the detail page the user came from.
        // Create flow stays on the list page.
        const detailPath = `/resource-calculation/${encodeURIComponent(
          String(calcId).replace(/^#/, ""),
        )}`;
        navigate(detailPath);
      });
    } else {
      const nowFormatted = `${now.getDate().toString().padStart(2, "0")}/${(now.getMonth() + 1).toString().padStart(2, "0")}/${now.getFullYear()}, ${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
      const _currentAuth = (() => {
        try {
          return JSON.parse(localStorage.getItem("mts_auth") || "{}"); // allowed: auth session state — must be local
        } catch {
          return {};
        }
      })();
      const workflowSteps: WorkflowStep[] =
        workflowDefinitionToCalculationSteps(resourceWorkflow?.steps, {
          completedCount: 1,
          pendingIndex: 1,
          completedAt: nowFormatted,
        });

      const saved: SavedCalculation = {
        id: calcId,
        companyId: companyData.companyId ?? null,
        company: companyData.nameLao,
        companyTin: companyData.tin,
        companyAddress: companyData.address || "",
        companyPhone: cleanCompanyPhone(companyData.phone, companyData.tin),
        companyNameEn: companyData.nameEn || "",
        // See note in the edit branch above — persist clean mineral
        // label only; "+N more" is computed at render time from items.
        mineral: firstMineral,
        quantity: `${formatNumber(totalQty)} ${getUnitShort(items[0].quantityUnit)}`,
        totalValue: `$${formatNumber(grandTotal)}`,
        grandTotalNumeric: grandTotal,
        dueDate: formatDate(dueDate),
        status: "pending",
        statusLabel: "ລໍຖ້າອະນຸມັດ",
        risk: "Low Risk",
        riskColor: "text-[#047857]",
        riskBg: "bg-[#d1fae5]",
        riskBorder: "border-[#a7f3d0]",
        riskDot: "bg-[#10b981]",
        createdAt: now.toISOString(),
        createdBy: _currentAuth.email || _currentAuth.name || "system",
        submittedByName: _currentAuth.name || "ຜູ້ໃຊ້",
        documentNumber: docNum,
        items: mappedItems,
        quarter: selectedQuarter,
        calculationYear: selectedYear,
        workflowSteps,
        currentStepIndex: 1,
        uploadedFiles: uploadedUrls,
        transportPrefill,
        ...ocrExtras,
      };

      saveCalculation(saved).then((createdCalc) => {
        queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
        setIsSubmitting(false);
        const createdId = createdCalc.id || saved.id || calcId;
        toast({
          variant: "success",
          title: "ບັນທຶກສຳເລັດ — ເອກະສານລໍຖ້າການກວດສອບ",
          description: `ຄຳຮ້ອງ ${createdId} ໄດ້ຖືກສ້າງ ແລະ ສົ່ງໄປຕາມຂັ້ນຕອນ Workflow ແລ້ວ`,
        });
        try {
          const auth = JSON.parse(localStorage.getItem("mts_auth") || "{}"); // allowed: auth session state — must be local
          notifyCalculationCreated(createdId, auth.name || "ຜູ້ໃຊ້", createdId);
        } catch (err) {
          console.warn("[Ignored Error]", err);
        }
        navigate(getCalculationDetailPath(createdId));
      });
    }
  }, [
    items,
    toast,
    navigate,
    companyLoaded,
    companyData,
    grandTotal,
    resourceWorkflow,
    isEditMode,
    editCalc,
    uploadedFiles,
    getCalculationDetailPath,
    formulaConfig,
    transportPrefill,
    // The handler reads the period inputs to attach `quarter` +
    // `calculationYear` to the saved payload. Without these in deps the
    // callback closes over the initial render values (default = today's
    // calendar quarter / year), so anything the user typed in the form
    // gets dropped silently.
    selectedQuarter,
    selectedYear,
    // P1 origin breakdown + P2 supplemental OCR fields. Captured via the
    // `ocrExtras` literal in this handler — without these deps, the
    // callback would close over the initial empty values and silently
    // drop whatever OCR populated. Caught during the "no bugs left?"
    // audit on 2026-05-27.
    originVillage,
    originDistrict,
    originProvince,
    exportCheckpoint,
    transitCountry,
    destinationCountry,
    buyerName,
    contractDate,
    hsCode,
    productSize,
    productType,
    projectName,
    batchNumber,
    concessionLicense,
    concessionLicenseDate,
  ]);

  const handleSaveDraft = useCallback(() => {
    if (!companyLoaded || !companyData) {
      toast({
        title: "ກະລຸນາເລືອກບໍລິສັດ",
        description: "ຄົ້ນຫາ ແລະ ເລືອກບໍລິສັດກ່ອນບັນທຶກຮ່າງ",
        variant: "destructive",
      });
      return;
    }
    const now = new Date();
    // ISO 8601 format (YYYY-MM-DD) is required by the PostgreSQL date column
    const formatDate = (d: Date) =>
      `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}-${d.getDate().toString().padStart(2, "0")}`;
    const totalQty = items.reduce(
      (s, item) => s + (parseFloat(item.quantity) || 0),
      0,
    );
    const firstMineral = getMineralLabel(items[0].mineralType);
    const calcId = isEditMode ? editCalc!.id : generateCalculationId();
    const docNum = isEditMode ? editCalc!.documentNumber : "";
    const dueDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    const mappedItems = items.map((item) => ({
      mineralType: item.mineralType,
      mineralLabel: getMineralLabel(item.mineralType),
      quantity: item.quantity,
      quantityUnit: item.quantityUnit,
      moisture: item.moisture,
      quality: item.avgTemp,
      marketPrice: item.marketPrice,
      contractNumber: item.contractNumber,
      date: item.date,
      priceDate: priceLastUpdated[item.id] || "",
      totalValue: calculateResourceFee(item),
      unitPrice: calculateTotalValue(item),
      salesValue: calculateSalesValue(item),
      rate: getEffectiveRate(item),
      customRate: item.customRate,
      oreType: item.oreType ?? "fresh",
      gPerTon: item.gPerTon ?? "",
      rawTons: item.rawTons ?? "",
      // Filled in below once we've resolved the upload state. Stays
      // empty here so the type-checker is happy and the per-item field
      // exists on every record we write.
      uploadedFiles: [] as string[],
    }));
    const draft: SavedCalculation = {
      id: calcId,
      companyId: companyData.companyId ?? null,
      company: companyData.nameLao,
      companyTin: companyData.tin,
      companyAddress: companyData.address || "",
      companyPhone: cleanCompanyPhone(companyData.phone, companyData.tin),
      companyNameEn: companyData.nameEn || "",
      mineral:
        items.length === 1
          ? firstMineral
          : `${firstMineral} +${items.length - 1}`,
      quantity: `${formatNumber(totalQty)} ${getUnitShort(items[0].quantityUnit)}`,
      totalValue: `$${formatNumber(grandTotal)}`,
      grandTotalNumeric: grandTotal,
      dueDate: formatDate(dueDate),
      status: "draft",
      statusLabel: "ຮ່າງ",
      risk: "Low Risk",
      riskColor: "text-[#047857]",
      riskBg: "bg-[#d1fae5]",
      riskBorder: "border-[#a7f3d0]",
      riskDot: "bg-[#10b981]",
      createdAt: now.toISOString(),
      documentNumber: docNum,
      items: mappedItems,
      quarter: selectedQuarter,
      calculationYear: selectedYear,
      transportPrefill,
      // Same OCR-extras spread used in handleSubmit — drafts also benefit
      // from carrying these forward so a re-opened draft pre-populates
      // the create form instead of going back to a blank slate.
      originVillage: originVillage || undefined,
      originDistrict: originDistrict || undefined,
      originProvince: originProvince || undefined,
      exportCheckpoint: exportCheckpoint || undefined,
      transitCountry: transitCountry || undefined,
      destinationCountry: destinationCountry || undefined,
      ...(buyerName && { buyerName }),
      ...(contractDate && { contractDate }),
      ...(hsCode && { hsCode }),
      ...(productSize && { productSize }),
      ...(productType && { productType }),
      ...(projectName && { projectName }),
      ...(typeof batchNumber === "number" && { batchNumber }),
      ...(concessionLicense && { concessionLicense }),
      ...(concessionLicenseDate && { concessionLicenseDate }),
    };
    const persistDraft = async () => {
      // Mirror the submit flow's helper so drafts also attribute files
      // back to the source ລາຍການ — without this, a draft re-loaded for
      // editing would collapse every file back into bucket 0.
      const filesResolved = await resolveUploadedFiles(uploadedFiles);
      const itemsWithFiles = mappedItems.map((mi, idx) => {
        const sourceItem = items[idx];
        return {
          ...mi,
          uploadedFiles: sourceItem
            ? (filesResolved.perItem.get(sourceItem.id) ?? [])
            : [],
        };
      });

      const finalDraft: SavedCalculation = {
        ...draft,
        items: itemsWithFiles,
        uploadedFiles: filesResolved.flat,
      };
      const fn = isEditMode
        ? updateCalculation(finalDraft)
        : saveCalculation(finalDraft);
      await fn;
      queryClient.invalidateQueries({ queryKey: ["/api/calculations"] });
      if (isEditMode) {
        queryClient.invalidateQueries({
          queryKey: ["/api/calculations", calcId],
        });
      }
      toast({
        variant: "success",
        title: "ບັນທຶກຮ່າງສຳເລັດ",
        description: `ຄຳຮ້ອງ ${calcId} ໄດ້ຖືກບັນທຶກເປັນຮ່າງແລ້ວ`,
      });
      // After editing, send the user back to the detail page so they
      // see their updated values immediately. New drafts continue to
      // land on the list.
      if (isEditMode) {
        navigate(
          `/resource-calculation/${encodeURIComponent(String(calcId).replace(/^#/, ""))}`,
        );
      } else {
        navigate("/resource-calculation");
      }
    };

    void persistDraft();
  }, [
    companyLoaded,
    companyData,
    items,
    grandTotal,
    toast,
    navigate,
    isEditMode,
    editCalc,
    uploadedFiles,
    queryClient,
    transportPrefill,
    formulaConfig,
    // Same closure-staleness fix as handleSubmit — see the comment
    // there. Without these deps the draft saves the default period
    // even when the user edited it in the form.
    selectedQuarter,
    selectedYear,
    // P1 origin breakdown + P2 supplemental OCR fields — same reasoning
    // as handleSubmit's deps list above.
    originVillage,
    originDistrict,
    originProvince,
    exportCheckpoint,
    transitCountry,
    destinationCountry,
    buyerName,
    contractDate,
    hsCode,
    productSize,
    productType,
    projectName,
    batchNumber,
    concessionLicense,
    concessionLicenseDate,
  ]);

  const handleCancel = useCallback(() => {
    navigate("/resource-calculation");
  }, [navigate]);

  return (
    <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
      <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex flex-col items-start gap-1.5 w-full mt-[16px] mb-[16px]">
          <nav className="flex items-center w-full">
            <div className="inline-flex items-center gap-1.5 flex-wrap">
              <span className=" text-[#616161] text-xs sm:text-[16px] leading-[1.5]">
                ການດຳເນີນງານ
              </span>
              <ChevronDownIcon className="size-4 text-[#616161] -rotate-90" />
              <Link to="/resource-calculation">
                <span className=" text-[#616161] text-xs sm:text-[16px] leading-[1.5] hover:underline cursor-pointer">
                  ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ
                </span>
              </Link>
              <ChevronDownIcon className="size-4 text-[#616161] -rotate-90" />
              <span className=" text-[#4f46e5] text-xs sm:text-[16px] leading-[1.5]">
                {isEditMode ? "ແກ້ໄຂຄຳຮ້ອງເຄື່ອນຍ້າຍ" : "ສ້າງຄຳຮ້ອງເຄື່ອນຍ້າຍ"}
              </span>
            </div>
          </nav>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
            <Link to="/resource-calculation">
              <Button
                variant="ghost"
                size="icon"
                className="size-8 rounded-lg bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] dark:bg-[rgba(165,180,252,0.08)] dark:hover:bg-[rgba(165,180,252,0.15)] dark:border-[rgba(165,180,252,0.2)] transition-colors"
                data-testid="button-back"
              >
                <ArrowLeftIcon className="size-5 text-[#4f46e5] dark:text-[#a5b4fc]" />
              </Button>
            </Link>
            <h1 className="flex items-center flex-1 min-w-0  font-semibold text-[#202020] text-base sm:text-[24px] leading-[1.334]">
              {isEditMode
                ? isLo
                  ? "ແກ້ໄຂຄຳຮ້ອງເຄື່ອນຍ້າຍແຮ່ທາດ"
                  : "Edit Mineral Movement Request"
                : isLo
                  ? "ສ້າງຄຳຮ້ອງເຄື່ອນຍ້າຍແຮ່ທາດ"
                  : "Create Mineral Movement Request"}
            </h1>
            <div className="flex items-center gap-2 ml-auto shrink-0">
              {/* ໄຕມາດ selector removed — ຄັ້ງທີ + ປະຈຳປີ inputs now
                  live at the top of the "ຂໍ້ມູນສຳລັບການຄຳນວນ" card. */}
              {isEditMode ? (
                /* In edit mode the secondary button becomes a cancel
                   action that bails back to the detail page without
                   saving. We confirm only when the form is dirty so a
                   pristine bail is friction-free. */
                <button
                  className="h-9 px-4 gap-2 rounded-xl border border-[#fecaca] bg-white dark:bg-[#1a1d2e] hover:bg-[#fef2f2] text-sm font-semibold text-[#dc2626] flex items-center justify-center transition-colors"
                  data-testid="button-cancel-edit"
                  onClick={() => {
                    if (
                      isDirty &&
                      !window.confirm(
                        "ຍັງມີການແກ້ໄຂທີ່ຍັງບໍ່ໄດ້ບັນທຶກ — ທ່ານຕ້ອງການອອກໂດຍບໍ່ບັນທຶກບໍ?",
                      )
                    ) {
                      return;
                    }
                    const id = editCalc?.id || "";
                    navigate(
                      `/resource-calculation/${encodeURIComponent(String(id).replace(/^#/, ""))}`,
                    );
                  }}
                >
                  <XIcon className="size-4 shrink-0" />
                  <span className="hidden sm:inline">ຍົກເລີກ</span>
                </button>
              ) : (
                <button
                  className="h-9 px-4 gap-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-sm font-semibold text-[#334155] dark:text-[#cbd5e1] flex items-center justify-center transition-colors"
                  data-testid="button-save-draft"
                  onClick={handleSaveDraft}
                >
                  <svg
                    className="size-4 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                    <polyline points="17 21 17 13 7 13 7 21" />
                    <polyline points="7 3 7 8 15 8" />
                  </svg>
                  <span className="hidden sm:inline">ບັນທຶກສະບັບຮ່າງ</span>
                </button>
              )}
              <button
                className={`h-9 px-4 gap-2 rounded-xl text-white text-sm font-bold flex items-center justify-center transition-opacity ${isSubmitting ? "opacity-70 pointer-events-none" : ""}`}
                style={{
                  background:
                    "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
                }}
                data-testid="button-submit-calculation"
                onClick={handleSubmit}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <svg
                      className="animate-spin size-4 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    <span className="hidden sm:inline">ກຳລັງສົ່ງ...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2Icon className="size-4 shrink-0" />
                    <span className="hidden sm:inline">
                      {isEditMode
                        ? "ບັນທຶກການແກ້ໄຂ"
                        : "ຢືນຢັນຄຳຮ້ອງ ແລະ ສົ່ງເຂົ້າ Workflow"}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-col lg:flex-row gap-6 p-3 sm:p-6">
        <div className="flex-1 flex flex-col gap-6 min-w-0">
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl">
            {/* Document section — soft sky-blue tint signals the
                document/upload nature of this card. */}
            <div className="rounded-t-xl px-4 sm:px-6 py-3 bg-gradient-to-br from-[#eff6ff] via-[#eef4ff] to-[#f0f7ff] dark:from-[#1e3a8a]/30 dark:via-[#1e2b6b]/30 dark:to-[#1e1b4b]/30 border-b border-[#bfdbfe] dark:border-[#2d3348] flex items-center gap-2.5">
              <div className="size-8 rounded-lg bg-white dark:bg-[#16192a] border border-[#bfdbfe] dark:border-[#2d3348] flex items-center justify-center shrink-0 shadow-sm">
                <FileTextIcon className="size-4 text-[#2563eb]" />
              </div>
              <h3 className="font-bold text-[#202020] dark:text-white text-base">
                ເອກະສານແຈ້ງການຈຳໜ່າຍ
              </h3>
            </div>
            <div className="p-4 sm:p-6">

            <div className="mb-4">
              <label className=" block mb-1.5 text-[16px] text-[#0611cf] font-semibold">
                ເອກະສານໜັງສືແຈ້ງການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ
              </label>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.pdf"
                multiple
                className="hidden"
                ref={(el) => {
                  fileInputRefs.current[0] = el;
                }}
                onChange={(e) => handleFileUpload(0, e.target.files)}
                data-testid="input-global-file-upload"
              />
              <div
                className={`relative border-2 border-dashed ${isGlobalOcrScanning ? "border-[#4f46e5] bg-[#f8faff]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-[#fafbfc]"} rounded-lg p-6 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-[#4f46e5] hover:bg-[#f8faff] transition-colors overflow-hidden`}
                onClick={() =>
                  !isGlobalOcrScanning && fileInputRefs.current[0]?.click()
                }
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.classList.add(
                    "border-[#4f46e5]",
                    "bg-[#f8faff]",
                  );
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.classList.remove(
                    "border-[#4f46e5]",
                    "bg-[#f8faff]",
                  );
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  e.currentTarget.classList.remove(
                    "border-[#4f46e5]",
                    "bg-[#f8faff]",
                  );
                  handleFileUpload(0, e.dataTransfer.files);
                }}
                data-testid="dropzone-global-file"
              >
                {isGlobalOcrScanning && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/80 rounded-lg backdrop-blur-[1px]">
                    <div className="w-8 h-8 border-4 border-[#4f46e5] border-t-transparent rounded-full animate-spin mb-2" />
                    <p className="text-sm font-semibold text-[#4f46e5]">
                      ກຳລັງອ່ານເອກະສານດ້ວຍ OCR...
                    </p>
                    <p className="text-[10px] text-[#64748b] mt-1">
                      ໃຊ້ເວລາປະມານ 3-5 ວິນາທີ
                    </p>
                  </div>
                )}
                <UploadIcon
                  className={`size-8 ${isGlobalOcrScanning ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                />
                <p className=" text-sm text-[#64748b]">
                  ອັບໂຫຼດໄຟລ໌ເອກະສານແຈ້ງການ
                </p>
                <p className=" text-xs text-[#94a3b8]">
                  Supported files : PNG, JPG, PDF | Maximum size : 30MB
                </p>

                {globalOcrDone ? (
                  globalOcrFieldsFound > 0 ? (
                    <div className="flex items-center gap-1.5 mt-1 px-3 py-1 rounded-full bg-[#ecfdf5] border border-[#a7f3d0]">
                      <CheckCircle2Icon className="size-3.5 text-[#10b981]" />
                      <span className=" text-xs text-[#059669] font-medium">
                        OCR ສຳເລັດ: ອ່ານຂໍ້ມູນໄດ້ {globalOcrFieldsFound} ຊ່ອງ
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 mt-1 px-3 py-1 rounded-full bg-[#fffbeb] border border-[#fde68a]">
                      <XIcon className="size-3.5 text-[#d97706]" />
                      <span className=" text-xs text-[#d97706] font-medium">
                        OCR: ບໍ່ພົບຂໍ້ມູນແຮ່ທາດໃນເອກະສານ
                      </span>
                    </div>
                  )
                ) : (
                  <div className="flex items-center gap-1.5 mt-1 px-3 py-1 rounded-full bg-[#eeedff]">
                    <ScanLineIcon className="size-3.5 text-[#4f46e5]" />
                    <span className=" text-xs text-[#4f46e5]">
                      ຮອງຮັບ Scan/OCR ອ່ານຂໍ້ມູນອັດຕະໂນມັດ
                    </span>
                  </div>
                )}
              </div>
            </div>

            {(uploadedFiles[0] || []).length > 0 && (
              <div className="flex flex-col gap-2 mb-4">
                {(uploadedFiles[0] || []).map((file) => (
                  <div
                    key={file.id}
                    className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`${file.type === "application/pdf" ? "bg-[#fef2f2]" : "bg-[#eff6ff]"} rounded-lg p-2 shrink-0`}
                        >
                          <svg
                            className={`size-6 ${getFileIcon(file.type)}`}
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                          >
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                          </svg>
                        </div>
                        <div className="min-w-0">
                          <p className=" text-sm text-[#202020] font-medium truncate">
                            {file.name}
                          </p>
                          <p className=" text-xs text-[#94a3b8]">
                            {formatFileSize(file.size)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {/* Scan/OCR button is hidden for pre-existing
                           uploads (edit mode) — there's no in-memory
                           File to feed the scanner, and the document
                           has already been through the create flow. */}
                        {file.file &&
                          (scanningFiles[`0-${file.id}`] === "scanning" ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 pointer-events-none"
                            >
                              <LoaderIcon className="size-4 text-[#4f46e5] animate-spin" />
                            </Button>
                          ) : scanningFiles[`0-${file.id}`] === "done" ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 pointer-events-none"
                            >
                              <CheckIcon className="size-4 text-[#22c55e]" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-8 hover:bg-[#eeedff]"
                              onClick={() => handleScanFile(0, file)}
                              title="Scan/OCR ອ່ານຂໍ້ມູນ"
                              data-testid={`button-scan-global-${file.id}`}
                            >
                              <ScanLineIcon className="size-4 text-[#4f46e5]" />
                            </Button>
                          ))}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 hover:bg-[#f8faff]"
                          onClick={() => handleViewFile(file)}
                          data-testid={`button-view-global-${file.id}`}
                        >
                          <EyeIcon className="size-4 text-[#4f46e5]" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 hover:bg-[#fef2f2]"
                          onClick={() => handleDeleteFile(0, file.id)}
                          data-testid={`button-delete-global-${file.id}`}
                        >
                          <TrashIcon className="size-4 text-[#dc2626]" />
                        </Button>
                      </div>
                    </div>
                    {scanningFiles[`0-${file.id}`] === "scanning" && (
                      <div className="mt-2 flex items-center gap-2 px-2 py-1.5 bg-[#f8faff] rounded-lg">
                        <LoaderIcon className="size-3.5 text-[#4f46e5] animate-spin" />
                        <span className=" text-xs text-[#4f46e5]">
                          ກຳລັງສະແກນ OCR ອ່ານຂໍ້ມູນ...
                        </span>
                      </div>
                    )}
                  </div>
                ))}

                {lastOcrResult[0] && (
                  <div
                    className="border border-[#deddff] rounded-lg p-3 bg-[#f8faff]"
                    data-testid="ocr-result-global"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <ScanLineIcon className="size-4 text-[#4f46e5]" />
                      <span className=" text-xs font-bold text-[#4f46e5]">
                        ຜົນ OCR Scan — ດຶງຂໍ້ມູນອັດຕະໂນມັດ
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1.5">
                      {lastOcrResult[0].companyName && (
                        <div className="col-span-2 sm:col-span-3">
                          <span className=" text-[10px] text-[#94a3b8]">
                            ຊື່ບໍລິສັດ (Auto-fill)
                          </span>
                          <p className=" text-xs text-[#4f46e5] font-medium truncate">
                            {lastOcrResult[0].companyName}
                          </p>
                        </div>
                      )}
                      {(lastOcrResult[0].documentNumber ||
                        lastOcrResult[0].contractNumber) && (
                        <div>
                          <span className=" text-[10px] text-[#94a3b8]">
                            ເລກທີ
                          </span>
                          <p className=" text-xs text-[#202020] font-medium">
                            {lastOcrResult[0].documentNumber ||
                              lastOcrResult[0].contractNumber}
                          </p>
                        </div>
                      )}
                      {lastOcrResult[0].date && (
                        <div>
                          <span className=" text-[10px] text-[#94a3b8]">
                            ວັນທີ
                          </span>
                          <p className=" text-xs text-[#202020] font-medium">
                            {lastOcrResult[0].date}
                          </p>
                        </div>
                      )}
                      {lastOcrResult[0].mineralType && (
                        <div>
                          <span className=" text-[10px] text-[#94a3b8]">
                            ປະເພດແຮ່ທາດ
                          </span>
                          <p className=" text-xs text-[#202020] font-medium">
                            {getMineralLabel(lastOcrResult[0].mineralType) ||
                              lastOcrResult[0].mineralType}
                          </p>
                        </div>
                      )}
                      {lastOcrResult[0].quality && (
                        <div>
                          <span className=" text-[10px] text-[#94a3b8]">
                            ຄຸນນະພາບ (%)
                          </span>
                          <p className=" text-xs text-[#202020] font-medium">
                            {lastOcrResult[0].quality}%
                          </p>
                        </div>
                      )}
                      {lastOcrResult[0].quantity && (
                        <div>
                          <span className=" text-[10px] text-[#94a3b8]">
                            ຈຳນວນ (ໂຕນ)
                          </span>
                          <p className=" text-xs text-[#202020] font-medium">
                            {formatNumber(parseFloat(lastOcrResult[0].quantity))}{" "}
                            {items[0]
                              ? getUnitShort(items[0].quantityUnit)
                              : "ໂຕນ"}
                          </p>
                        </div>
                      )}
                      {lastOcrResult[0].moisture && (
                        <div>
                          <span className=" text-[10px] text-[#94a3b8]">
                            ຄວາມຊຸ່ມ
                          </span>
                          <p className=" text-xs text-[#202020] font-medium">
                            {lastOcrResult[0].moisture}%
                          </p>
                        </div>
                      )}
                    </div>
                    {!lastOcrResult[0].companyName &&
                      !lastOcrResult[0].contractNumber &&
                      !lastOcrResult[0].date &&
                      !lastOcrResult[0].mineralType &&
                      !lastOcrResult[0].quantity && (
                        <p className=" text-xs text-[#94a3b8]">
                          ບໍ່ພົບຂໍ້ມູນທີ່ສາມາດອ່ານໄດ້, ກະລຸນາປ້ອນດ້ວຍມື
                        </p>
                      )}
                  </div>
                )}
              </div>
            )}

            {/* Document number + date — one declaration has one ref
                number + date, so these fields live in the upload card.
                updateAllItems mirrors the value across every row to
                keep the existing per-item serialization correct. */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mt-6">
              <div>
                <label className="text-xs text-[#64748b] block mb-1.5">
                  ເລກທີ່ຫນັງສືແຈ້ງຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ
                </label>
                <input
                  type="text"
                  value={items[0]?.contractNumber ?? ""}
                  onChange={(e) =>
                    updateAllItems("contractNumber", e.target.value)
                  }
                  placeholder="4642/ພບ.ກຄບ"
                  className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                  data-testid="input-doc-number"
                />
              </div>
              <div>
                <label className="text-xs text-[#64748b] block mb-1.5">
                  ລົງວັນທີ
                </label>
                <MiniDatePicker
                  value={items[0]?.date ?? ""}
                  onChange={(iso) => updateAllItems("date", iso)}
                  testId="input-doc-date"
                />
              </div>
            </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl">
            {/* Company section — soft indigo/lavender tint anchors the
                company profile to the system's primary palette. */}
            <div className="rounded-t-xl px-4 sm:px-6 py-3 bg-gradient-to-br from-[#eef2ff] via-[#f0eeff] to-[#f5f3ff] dark:from-[#1e1b4b]/40 dark:via-[#262057]/35 dark:to-[#2d2563]/30 border-b border-[#c7d2fe] dark:border-[#2d3348] flex items-center gap-2.5">
              <div className="size-8 rounded-lg bg-white dark:bg-[#16192a] border border-[#c7d2fe] dark:border-[#2d3348] flex items-center justify-center shrink-0 shadow-sm">
                <BuildingIcon className="size-4 text-[#4f46e5]" />
              </div>
              <h3 className="font-bold text-[#202020] dark:text-white text-base">
                ຂໍ້ມູນບໍລິສັດ
              </h3>
            </div>
            <div className="p-4 sm:p-6">

            <div className="mb-4" ref={searchContainerRef}>
              <label className=" text-xs text-[#64748b] block mb-1.5">
                ຄົ້ນຫາບໍລິສັດ (ຊື່ບໍລິສັດ, ເລກທີໃບອະນຸຍາດ, ແຂວງ) *
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={tinValue}
                    onChange={(e) => {
                      setTinValue(e.target.value);
                      if (searchError) setSearchError("");
                      setShowSuggestions(true);
                      if (companyLoaded) {
                        setCompanyLoaded(false);
                        setCompanyData(null);
                      }
                    }}
                    onFocus={() => {
                      // Always reopen the suggestions list on focus when the
                      // user already has typed a query. Previously this was
                      // gated on `!companyLoaded`, which meant after OCR
                      // (or a previous pick) auto-selected a company, the
                      // user couldn't reopen the dropdown to switch to a
                      // different one without backspacing first — a
                      // confusing UX when the OCR picked wrong.
                      if (tinValue.trim().length >= 1)
                        setShowSuggestions(true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleSearchCompany();
                    }}
                    placeholder="ພີມຊື່ບໍລິສັດ ເພື່ອຄົ້ນຫາ..."
                    className="w-full h-10 pl-10 pr-10 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]  text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                    data-testid="input-tin"
                  />
                  <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                  {tinValue.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setTinValue("");
                        setCompanyLoaded(false);
                        setCompanyData(null);
                        setSearchError("");
                        setShowSuggestions(false);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 size-6 flex items-center justify-center rounded-md text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-[#475569] dark:hover:bg-[#2d3348] transition-colors"
                      aria-label="ລ້າງຄ່າຄົ້ນຫາ"
                      data-testid="button-clear-tin"
                    >
                      <XIcon className="size-4" />
                    </button>
                  )}
                  {showSuggestions && companySuggestions.length > 0 && (
                      <div className="absolute z-50 left-0 right-0 top-full mt-1 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl max-h-[320px] overflow-y-auto">
                        {companySuggestions.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            className="w-full px-4 py-3 flex items-start gap-3 hover:bg-[#f8faff] transition-colors text-left border-b border-[#f1f5f9] last:border-b-0"
                            onClick={() => applySelectedCompany(c)}
                            data-testid={`suggestion-company-${c.id}`}
                          >
                            <div className="bg-[#eeedff] rounded-lg p-1.5 shrink-0 mt-0.5">
                              <BuildingIcon className="size-4 text-[#4f46e5]" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className=" text-sm text-[#202020] font-medium truncate">
                                {c.nameLao}
                              </p>
                              <p className=" text-xs text-[#64748b] truncate">
                                {c.concessionName}
                              </p>
                              <div className="flex items-center gap-3 mt-1">
                                <span className=" text-[10px] text-[#94a3b8]">
                                  {c.province}
                                </span>
                                {c.minerals.length > 0 && (
                                  <span className=" text-[10px] text-[#4f46e5]">
                                    {c.minerals.slice(0, 2).join(", ")}
                                  </span>
                                )}
                                <span className=" text-[10px] text-[#94a3b8]">
                                  {c.licenseNo || c.tin || "—"}
                                </span>
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                </div>
                <Button
                  className="h-10 gap-2 px-4 rounded-lg bg-[#4f46e5] hover:bg-[#3f38b7] text-white shrink-0"
                  data-testid="button-search-company"
                  onClick={handleSearchCompany}
                >
                  <SearchIcon className="size-4" />
                  <span className=" text-sm">ຄົ້ນຫາ</span>
                </Button>
              </div>
              {searchError && (
                <p
                  className=" text-xs text-[#dc2626] mt-1.5"
                  data-testid="text-search-error"
                >
                  {searchError}
                </p>
              )}
              {!companyLoaded && !searchError && tinValue.trim().length < 1 && (
                <p className=" text-xs text-[#94a3b8] mt-1.5">
                  ພີມຕົວອັກສອນເພື່ອເລີ່ມຄົ້ນຫາ (ມີບໍລິສັດ{" "}
                  {companySearchOptions.length.toLocaleString("en-US")} ລາຍການ)
                </p>
              )}
            </div>

            {companyLoaded && companyData && (
              <>
                <div className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg overflow-x-auto">
                  <table className="w-full text-sm min-w-[500px]">
                    <thead>
                      <tr className="bg-[#f8fafc] dark:bg-[#0f111a]">
                        <th className="px-4 py-3 text-left  font-normal text-[#64748b] text-xs">
                          ເລກທະບຽນວິສາຫະກິດ
                          <br />
                          <span className="">Enterprise Number</span>
                        </th>
                        <th className="px-4 py-3 text-left  font-normal text-[#64748b] text-xs">
                          ຊື່ບໍລິສັດ
                          <br />
                          <span className="">Company Name</span>
                        </th>
                        <th className="px-4 py-3 text-left  font-normal text-[#64748b] text-xs">
                          ວັນທີຂຶ້ນທະບຽນວິສາຫະກິດ
                          <br />
                          <span className="">Registered Date</span>
                        </th>
                        <th className="px-4 py-3 text-left  font-normal text-[#64748b] text-xs">
                          ສະຖານະການລົງທະບຽນວິສາຫະກິດ
                          <br />
                          <span className="">Status</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-t border-[#e2e8f0] dark:border-[#2d3348]">
                        <td
                          className="px-4 py-3  text-[#202020] font-semibold text-sm"
                          data-testid="text-enterprise-number"
                        >
                          {companyData.enterpriseNumber}
                        </td>
                        <td
                          className="px-4 py-3  text-[#202020] text-sm"
                          data-testid="text-company-name"
                        >
                          {companyData.nameLao}
                          <br />
                          <span className=" text-xs text-[#64748b]">
                            {companyData.nameEn}
                          </span>
                        </td>
                        <td
                          className="px-4 py-3  text-[#202020] text-sm"
                          data-testid="text-registered-date"
                        >
                          {companyData.registeredDate}
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            className="bg-[#fff3e1] hover:bg-[#fff3e1] text-[#f90] px-3 py-1 rounded-lg  text-sm font-normal"
                            data-testid="badge-status"
                          >
                            {companyData.status}
                          </Badge>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4 mt-4">
                  <div>
                    <p className=" text-xs text-[#64748b]">
                      ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ (Tax Information Number)
                    </p>
                    <p
                      className=" text-sm text-[#202020] font-semibold mt-1"
                      data-testid="text-tin-display"
                    >
                      {companyData.tin}
                    </p>
                  </div>
                  <div>
                    <p className=" text-xs text-[#64748b]">
                      ວັນທີຂຶ້ນທະບຽນອາກອນ (Tax Registration Date)
                    </p>
                    <p
                      className=" text-sm text-[#202020] font-semibold mt-1"
                      data-testid="text-tax-reg-date"
                    >
                      {companyData.taxRegistrationDate}
                    </p>
                  </div>
                  <div>
                    <p className=" text-xs text-[#64748b]">
                      ສະຖານະຜູ້ເສຍອາກອນ (Tax Status)
                    </p>
                    <p
                      className=" text-sm text-[#202020] font-semibold mt-1"
                      data-testid="text-tax-status"
                    >
                      {companyData.taxStatus}
                    </p>
                  </div>
                  <div>
                    <p className=" text-xs text-[#64748b]">
                      ສະຖານະການລົງທະບຽນອາກອນ (VAT Status)
                    </p>
                    <p
                      className=" text-sm text-[#202020] font-semibold mt-1"
                      data-testid="text-vat-status"
                    >
                      {companyData.vatStatus}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <p className=" text-xs text-[#64748b]">
                    ທີ່ຢູ່ສຳນັກງານ (Address)
                  </p>
                  <p
                    className=" text-sm text-[#202020] font-semibold mt-1"
                    data-testid="text-address"
                  >
                    {companyData.address}
                  </p>
                </div>

                {/* Mineral rights — separate sub-card below the tax
                    block so the user can scan the company profile and
                    its mineral list at a glance. Light grey background
                    differentiates it from the lavender tax block above
                    while staying within the company section. */}
                <div className="mt-5 border border-[#e2e8f0] dark:border-[#2d3348] bg-[#fafbfc] dark:bg-[#0f1218] rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <BadgeCheckIcon className="size-5 text-[#4f46e5]" />
                    <h4 className="font-bold text-[#202020] dark:text-white text-sm">
                      ລາຍການແຮ່ທາດທີ່ມີສິດຂຸດຄົ້ນ
                    </h4>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {mineralBadges.length > 0 ? (
                      mineralBadges.map((mineral, index) => (
                        <span
                          key={index}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#202020] dark:text-white font-normal"
                          data-testid={`badge-mineral-${index}`}
                        >
                          <span
                            className={`size-2 rounded-full ${mineral.dotColor}`}
                          />
                          {mineral.name}
                        </span>
                      ))
                    ) : (
                      <p className="text-xs text-[#94a3b8] italic">
                        ບໍລິສັດນີ້ຍັງບໍ່ມີລາຍການແຮ່ທາດໃນບັນຊີຫຼັກ —
                        ກະລຸນາເພີ່ມຢູ່ໜ້າຂໍ້ມູນບໍລິສັດກ່ອນຄິດໄລ່
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
            </div>
          </div>

          <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl">
            {/* Calculation input section — soft emerald tint represents
                the data-entry / measurement step in the workflow. */}
            <div className="rounded-t-xl px-4 sm:px-6 py-3 bg-gradient-to-br from-[#ecfdf5] via-[#eef9f3] to-[#f0fdf4] dark:from-[#064e3b]/30 dark:via-[#123543]/30 dark:to-[#1e1b4b]/30 border-b border-[#a7f3d0] dark:border-[#2d3348] flex items-center gap-2.5">
              <div className="size-8 rounded-lg bg-white dark:bg-[#16192a] border border-[#a7f3d0] dark:border-[#2d3348] flex items-center justify-center shrink-0 shadow-sm">
                <BarChart3Icon className="size-4 text-[#059669]" />
              </div>
              <h3 className="font-bold text-[#202020] dark:text-white text-base">
                ຂໍ້ມູນສຳລັບການຄຳນວນ
              </h3>
            </div>
            <div className="p-4 sm:p-6">

            {/* Period header (ຄັ້ງທີ + ປະຈຳປີ) — replaces the
                ໄຕມາດ selector that previously lived in the page header.
                ຄັ້ງທີ is a free-text number input (still bound to the
                quarter state for serialization, clamped to 1–4 on
                blur). ປະຈຳປີ uses a custom dropdown overlay. */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
              <div>
                <label className="text-xs text-[#64748b] block mb-1.5">
                  ຄັ້ງທີ
                </label>
                {/* Uncontrolled input + inline +/− stepper. Open-ended
                    integer ≥ 0 — no upper cap. Decrement disabled at
                    0. The `key` remounts the input when stepper or
                    edit-mode load changes the canonical state. */}
                <div className="relative">
                  <input
                    key={`quarter-${selectedQuarter}`}
                    type="text"
                    inputMode="numeric"
                    defaultValue={String(selectedQuarter)}
                    onBlur={(e) => {
                      const raw = e.target.value.replace(/[^0-9]/g, "");
                      const n = Number(raw);
                      const final =
                        !Number.isFinite(n) || n < 0 ? 0 : Math.floor(n);
                      setSelectedQuarter(final);
                      e.target.value = String(final);
                    }}
                    placeholder="0"
                    className="w-full h-10 pl-3 pr-16 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                    data-testid="input-period-number"
                  />
                  <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                    <button
                      type="button"
                      className="size-7 rounded-md flex items-center justify-center text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#4f46e5] disabled:opacity-40 disabled:pointer-events-none"
                      onClick={() => {
                        if (selectedQuarter > 0) {
                          setSelectedQuarter(selectedQuarter - 1);
                        }
                      }}
                      disabled={selectedQuarter <= 0}
                      data-testid="button-quarter-dec"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      className="size-7 rounded-md flex items-center justify-center text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#4f46e5]"
                      onClick={() => {
                        setSelectedQuarter(selectedQuarter + 1);
                      }}
                      data-testid="button-quarter-inc"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
              <div>
                <label className="text-xs text-[#64748b] block mb-1.5">
                  ປະຈຳປີ
                </label>
                <MiniSelect
                  value={selectedYear}
                  onChange={(v) => setSelectedYear(Number(v))}
                  options={[
                    new Date().getFullYear() - 1,
                    new Date().getFullYear(),
                    new Date().getFullYear() + 1,
                  ].map((y) => ({ value: String(y), label: String(y) }))}
                  testId="input-period-year"
                />
              </div>
            </div>

            <div className="flex items-center justify-between mb-4">
              <h4 className=" font-bold text-[#202020] text-base">
                ລາຍການຄິດໄລ່ຄ່າຊັບພະຍາກອນ
              </h4>
              <Button
                variant="outline"
                className="h-9 gap-2 px-3 rounded-lg border-[#deddff] text-[#4f46e5] hover:bg-[#f8faff] text-sm"
                data-testid="button-add-item"
                onClick={addItem}
              >
                <PlusCircleIcon className="size-4" />
                <span className="">ເພີ່ມລາຍການປະເພດແຮ່ທາດ</span>
              </Button>
            </div>

            <div className="flex flex-col gap-4">
              {groupedItems.map((group, gIdx) => {
                const firstItem = group.items[0];
                return (
                  <div
                    key={group.key}
                    className="border-2 border-[#deddff] bg-[#fafbff] dark:bg-[#0f1218] rounded-xl p-4 sm:p-5"
                  >
                    {/* Group header — ປະເພດແຮ່ທາດ #N + delete-group */}
                    <div className="flex items-center justify-between mb-4">
                      <h5 className="font-bold text-[#202020] dark:text-white text-sm">
                        ປະເພດແຮ່ທາດ #{gIdx + 1}
                      </h5>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-[#dc2626] hover:bg-[#fef2f2]"
                        data-testid={`button-delete-group-${group.key}`}
                        onClick={() => removeGroup(group.key)}
                        disabled={groupedItems.length === 1}
                      >
                        <TrashIcon className="size-4" />
                      </Button>
                    </div>

                    {/* Group-level mineralType + rate — applies to every
                        item in the group via updateGroup */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                      <div>
                        <label className="text-xs text-[#64748b] block mb-1.5">
                          ປະເພດແຮ່ (Mineral Type)
                        </label>
                        <SearchableDropdown
                          options={companyMineralOptions}
                          value={firstItem.mineralType}
                          onChange={(val) =>
                            updateGroup(group.key, "mineralType", val)
                          }
                          data-testid={`select-mineral-type-${group.key}`}
                        />
                        {selectedCompanyMinerals.length > 0 && (
                          <p className="text-[10px] text-[#94a3b8] mt-1">
                            ສະແດງສະເພາະແຮ່ທາດທີ່ບໍລິສັດມີສິດຂຸດຄົ້ນ
                          </p>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-1.5 gap-2 flex-wrap">
                          <label className="text-xs text-[#64748b]">
                            ອັດຕາຄິດໄລ່ຄ່າຊັບພະຍາກອນ (%)
                          </label>
                          {firstItem.customRate.trim() !== "" &&
                            parseFloat(firstItem.customRate) !==
                              getRate(firstItem.mineralType) && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateGroup(group.key, "customRate", "")
                                }
                                className="text-[10px] text-[#4f46e5] hover:underline"
                                data-testid={`button-reset-rate-${group.key}`}
                              >
                                ↺ ໃຊ້ຄ່າເລີ່ມຕົ້ນ (
                                {getRate(firstItem.mineralType)}%)
                              </button>
                            )}
                        </div>
                        {/* Free-text rate input — bound directly to
                            customRate (string, empty allowed). When
                            empty, placeholder shows the mineral's
                            default rate as a hint; the actual calc
                            falls back to that default via
                            getEffectiveRate so leaving this blank
                            still produces correct numbers.
                            type="text" (not number) avoids the native
                            spinner that was confusing the user. */}
                        <div className="relative">
                          <input
                            type="text"
                            inputMode="decimal"
                            value={firstItem.customRate ?? ""}
                            onChange={(e) => {
                              // Strip anything that isn't a digit or
                              // decimal point. Multiple dots collapse
                              // to one.
                              const cleaned = e.target.value.replace(
                                /[^0-9.]/g,
                                "",
                              );
                              const parts = cleaned.split(".");
                              const normalized =
                                parts.length > 2
                                  ? `${parts[0]}.${parts.slice(1).join("")}`
                                  : cleaned;
                              const n = parseFloat(normalized);
                              const next =
                                normalized !== "" && !Number.isNaN(n) && n > 100
                                  ? "100"
                                  : normalized;
                              updateGroup(group.key, "customRate", next);
                            }}
                            placeholder={String(
                              getRate(firstItem.mineralType),
                            )}
                            className="w-full h-10 pl-3 pr-10 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                            data-testid={`input-custom-rate-${group.key}`}
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[#64748b] pointer-events-none">
                            %
                          </span>
                        </div>
                        <p className="text-[10px] text-[#94a3b8] mt-1">
                          ຄ່າເລີ່ມຕົ້ນຈາກສູດການຕັ້ງຄ່າ (ລວມ fee):{" "}
                          {getRate(firstItem.mineralType)}% · ສາມາດປັບແກ້ໄດ້
                        </p>
                      </div>
                    </div>

                    {/* Nested items section — header + add button */}
                    <div className="flex items-center justify-between mb-3 mt-4">
                      <h6 className="font-bold text-[#202020] dark:text-white text-sm">
                        ລາຍການຂໍ້ມູນແຮ່ທາດ
                      </h6>
                      <Button
                        variant="outline"
                        className="h-8 gap-1.5 px-3 rounded-lg border-[#deddff] text-[#4f46e5] hover:bg-[#f8faff] text-xs"
                        data-testid={`button-add-item-${group.key}`}
                        onClick={() => addItemToGroup(group.key)}
                      >
                        <PlusCircleIcon className="size-3.5" />
                        <span>ເພີ່ມຂໍ້ມູນແຮ່ທາດ</span>
                      </Button>
                    </div>

                    <div className="flex flex-col gap-3">
                      {group.items.map((item, iIdx) => {
                        const idx = iIdx;
                        return (
                <div
                  key={item.id}
                  className="border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between mb-4 gap-2 flex-wrap">
                    <h5 className=" font-bold text-[#202020] dark:text-white text-sm">
                      ລາຍການ #{iIdx + 1}
                    </h5>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        className="h-8 gap-1.5 px-3 rounded-lg border border-[#deddff] text-[#4f46e5] hover:bg-[#f8faff] hover:border-[#4f46e5] text-xs font-semibold"
                        data-testid={`button-duplicate-item-${item.id}`}
                        onClick={() => duplicateItem(item.id)}
                      >
                        <CopyIcon className="size-3.5" />
                        <span>ສຳເນົາ</span>
                      </Button>
                      <Button
                        variant="outline"
                        className="h-8 gap-1.5 px-3 rounded-lg border border-[#fecaca] text-[#dc2626] hover:bg-[#fef2f2] hover:border-[#dc2626] text-xs font-semibold disabled:opacity-50"
                        data-testid={`button-delete-item-${item.id}`}
                        onClick={() => removeItem(item.id)}
                        disabled={items.length === 1}
                      >
                        <TrashIcon className="size-3.5" />
                        <span>ລຶບ</span>
                      </Button>
                    </div>
                  </div>

                  {/* mineralType + rate moved to GROUP level above —
                      no per-item duplicate. */}

                  {/* 4-input row laid out as nested grids: outer 2-col
                      with 24px gap separates the [Quality+Quantity]
                      pair from the [Moisture+Adjusted-Moisture] pair.
                      Inner 2-col grids use 12px gap within each pair. */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-6">
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <div className="flex items-center mb-1.5 min-h-[22px]">
                        <label className="text-xs text-[#64748b]">
                          ຄຸນະພາບ (%)
                        </label>
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          max={100}
                          value={item.avgTemp}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === "") {
                              updateItem(item.id, "avgTemp", "");
                              return;
                            }
                            const n = parseFloat(raw);
                            if (Number.isNaN(n)) return;
                            const clamped = Math.min(100, Math.max(0, n));
                            updateItem(
                              item.id,
                              "avgTemp",
                              clamped === n ? raw : String(clamped),
                            );
                          }}
                          placeholder="0.00"
                          className="w-full h-10 pl-3 pr-10 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                          data-testid={`input-avg-temp-${item.id}`}
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[#64748b] pointer-events-none">
                          %
                        </span>
                      </div>
                    </div>
                    {(() => {
                      // Master-data driven cluster — if the admin has
                      // configured `allowedUnits` (length ≥ 1) and a
                      // `baseUnit` for this mineral, render the
                      // generalized N-unit converter. Falls through to
                      // the legacy single-unit path otherwise so
                      // un-configured minerals keep their old chrome.
                      const rec = getMineralRecord(item.mineralType);
                      const allowed = rec?.allowedUnits ?? [];
                      const baseUnit =
                        rec?.baseUnit ?? rec?.unit ?? "";
                      return (
                        allowed.length >= 1 &&
                        baseUnit !== "" &&
                        allowed.includes(baseUnit)
                      );
                    })() ? (
                      <div>
                        <div className="flex items-center justify-between gap-1.5 mb-1.5 min-h-[22px]">
                          <div className="flex items-center gap-1.5">
                            <label className=" text-xs text-[#64748b]">
                              ປະລິມານ
                            </label>
                            <span className="text-[10px]  px-1.5 py-0.5 rounded bg-[#fef3c7] text-[#92400e] border border-[#fde68a]">
                              ⚖ Smart Converter
                            </span>
                          </div>
                          {isGoldMineral(item.mineralType) && (
                            <div className="flex rounded-md border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
                              <button
                                type="button"
                                className={`px-2.5 h-6 text-[11px] font-semibold transition-colors ${
                                  (item.oreType ?? "fresh") === "fresh"
                                    ? "bg-[#4f46e5] text-white"
                                    : "bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                                }`}
                                onClick={() =>
                                  setItems((prev) =>
                                    prev.map((i) =>
                                      i.id === item.id
                                        ? { ...i, oreType: "fresh" }
                                        : i,
                                    ),
                                  )
                                }
                                data-testid={`button-oretype-fresh-${item.id}`}
                              >
                                ແຮ່ສົດ
                              </button>
                              <button
                                type="button"
                                className={`px-2.5 h-6 text-[11px] font-semibold border-l border-[#e2e8f0] dark:border-[#2d3348] transition-colors ${
                                  item.oreType === "raw"
                                    ? "bg-[#4f46e5] text-white"
                                    : "bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                                }`}
                                onClick={() =>
                                  setItems((prev) =>
                                    prev.map((i) => {
                                      if (i.id !== item.id) return i;
                                      const t =
                                        parseFloat(i.rawTons ?? "") || 0;
                                      const g =
                                        parseFloat(i.gPerTon ?? "") || 0;
                                      const oz =
                                        t > 0 && g > 0
                                          ? (t * g) / TROY_OZ_TO_GRAM
                                          : parseFloat(i.quantity) || 0;
                                      return {
                                        ...i,
                                        oreType: "raw",
                                        quantityUnit: "oz" as QuantityUnit,
                                        quantity:
                                          t > 0 && g > 0
                                            ? oz.toString()
                                            : i.quantity,
                                      };
                                    }),
                                  )
                                }
                                data-testid={`button-oretype-raw-${item.id}`}
                              >
                                ແຮ່ດິບ
                              </button>
                            </div>
                          )}
                        </div>
                        {isGoldMineral(item.mineralType) &&
                        item.oreType === "raw" ? (
                          <div className="space-y-2">
                            <div className="grid grid-cols-2 gap-2">
                              <div className="relative">
                                <NumberInput
                                  value={item.rawTons ?? ""}
                                  onChange={(v) =>
                                    setItems((prev) =>
                                      prev.map((i) => {
                                        if (i.id !== item.id) return i;
                                        const t = parseFloat(v) || 0;
                                        const g =
                                          parseFloat(i.gPerTon ?? "") || 0;
                                        const oz =
                                          t > 0 && g > 0
                                            ? (t * g) / TROY_OZ_TO_GRAM
                                            : 0;
                                        return {
                                          ...i,
                                          rawTons: v,
                                          quantity:
                                            oz > 0 ? oz.toString() : "",
                                          quantityUnit: "oz" as QuantityUnit,
                                        };
                                      }),
                                    )
                                  }
                                  allowDecimals
                                  placeholder="0"
                                  className="w-full h-9 pl-2.5 pr-11 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                                  data-testid={`input-raw-tons-${item.id}`}
                                />
                                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[#94a3b8] pointer-events-none">
                                  ໂຕນ
                                </span>
                              </div>
                              <div className="relative">
                                <NumberInput
                                  value={item.gPerTon ?? ""}
                                  onChange={(v) =>
                                    setItems((prev) =>
                                      prev.map((i) => {
                                        if (i.id !== item.id) return i;
                                        const t =
                                          parseFloat(i.rawTons ?? "") || 0;
                                        const g = parseFloat(v) || 0;
                                        const oz =
                                          t > 0 && g > 0
                                            ? (t * g) / TROY_OZ_TO_GRAM
                                            : 0;
                                        return {
                                          ...i,
                                          gPerTon: v,
                                          quantity:
                                            oz > 0 ? oz.toString() : "",
                                          quantityUnit: "oz" as QuantityUnit,
                                        };
                                      }),
                                    )
                                  }
                                  allowDecimals
                                  placeholder="0"
                                  className="w-full h-9 pl-2.5 pr-10 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                                  data-testid={`input-gpt-${item.id}`}
                                />
                                <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[#94a3b8] pointer-events-none">
                                  g/T
                                </span>
                              </div>
                            </div>
                            {(() => {
                              const t = parseFloat(item.rawTons ?? "") || 0;
                              const g = parseFloat(item.gPerTon ?? "") || 0;
                              const grams = t > 0 && g > 0 ? t * g : 0;
                              const oz =
                                grams > 0 ? grams / TROY_OZ_TO_GRAM : 0;
                              const hasResult = grams > 0;
                              return (
                                <div
                                  className={`rounded-md border px-2.5 py-2 ${
                                    hasResult
                                      ? "bg-[#f8fafc] dark:bg-[#0f1117] border-[#e2e8f0] dark:border-[#2d3348]"
                                      : "bg-[#fafafa] dark:bg-[#0f1117] border-dashed border-[#e2e8f0] dark:border-[#2d3348]"
                                  }`}
                                  data-testid={`raw-ore-result-${item.id}`}
                                >
                                  <div className="grid grid-cols-2 gap-2">
                                    <div className="flex flex-col">
                                      <span className="text-[9px] uppercase tracking-wide text-[#94a3b8]">
                                        ປະລິມານ (ກຣາມ)
                                      </span>
                                      <span className="text-sm font-semibold text-[#202020] dark:text-white tabular-nums">
                                        {hasResult ? formatNumber(grams) : "—"}
                                      </span>
                                    </div>
                                    <div className="flex flex-col border-l border-[#e2e8f0] dark:border-[#2d3348] pl-2">
                                      <span className="text-[9px] uppercase tracking-wide text-[#94a3b8]">
                                        ຈຳນວນ (ອອນ)
                                      </span>
                                      <span className="text-sm font-semibold text-[#4f46e5] tabular-nums">
                                        {hasResult ? formatNumber(oz) : "—"}
                                      </span>
                                    </div>
                                  </div>
                                  {hasResult && (
                                    <p className="text-[9px] text-[#94a3b8] mt-1 tabular-nums">
                                      {formatNumber(t)} × {formatNumber(g)} ÷{" "}
                                      {TROY_OZ_TO_GRAM}
                                    </p>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        ) : (
                          (() => {
                            const rec = getMineralRecord(item.mineralType);
                            const allowed = rec?.allowedUnits ?? [];
                            const baseUnit =
                              rec?.baseUnit ?? rec?.unit ?? "t";
                            // Gold ແຮ່ສົດ is entered per the LBMA
                            // convention (troy oz / grams). The ton
                            // input was redundant for fresh gold ore —
                            // drop it so the cluster only shows oz and
                            // g. Other minerals keep their full unit
                            // list from master data.
                            const clusterAllowed = isGoldMineral(
                              item.mineralType,
                            )
                              ? allowed.filter(
                                  (u) => u !== "t" && u !== "ton",
                                )
                              : allowed;
                            return (
                              <UnitInputCluster
                                baseValue={item.quantity}
                                baseUnit={baseUnit}
                                allowedUnits={clusterAllowed}
                                onChange={(nextBase) => {
                                  setItems((prev) =>
                                    prev.map((i) =>
                                      i.id === item.id
                                        ? {
                                            ...i,
                                            quantity: nextBase,
                                            // quantityUnit always tracks
                                            // the base unit so downstream
                                            // pricing reads from a
                                            // consistent unit.
                                            quantityUnit:
                                              baseUnit as QuantityUnit,
                                          }
                                        : i,
                                    ),
                                  );
                                }}
                                testIdPrefix={`input-quantity-${item.id}`}
                              />
                            );
                          })()
                        )}
                      </div>
                    ) : (
                      <div>
                        <div className="flex items-center mb-1.5 min-h-[22px]">
                          <label className="text-xs text-[#64748b]">
                            ປະລິມານ ({getUnitLabel(item.quantityUnit)})
                          </label>
                        </div>
                        {isPreciousMetal(item.mineralType) ? (
                          <div className="flex items-center gap-2">
                            <NumberInput
                              value={item.quantity}
                              onChange={(v) =>
                                updateItem(item.id, "quantity", v)
                              }
                              allowDecimals={item.quantityUnit !== "ton"}
                              placeholder="0"
                              className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                              data-testid={`input-quantity-${item.id}`}
                            />
                            <div className="flex rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden shrink-0">
                              <button
                                className={`px-2.5 h-10 text-xs font-semibold transition-colors ${item.quantityUnit === "gram" ? "bg-[#4f46e5] text-white" : "bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
                                onClick={() =>
                                  setItems((prev) =>
                                    prev.map((i) =>
                                      i.id === item.id
                                        ? {
                                            ...i,
                                            quantityUnit:
                                              "gram" as QuantityUnit,
                                          }
                                        : i,
                                    ),
                                  )
                                }
                                data-testid={`button-unit-gram-${item.id}`}
                              >
                                g
                              </button>
                              <button
                                className={`px-2.5 h-10 text-xs font-semibold border-l border-[#e2e8f0] dark:border-[#2d3348] transition-colors ${item.quantityUnit === "oz" ? "bg-[#4f46e5] text-white" : "bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
                                onClick={() =>
                                  setItems((prev) =>
                                    prev.map((i) =>
                                      i.id === item.id
                                        ? {
                                            ...i,
                                            quantityUnit:
                                              "oz" as QuantityUnit,
                                          }
                                        : i,
                                    ),
                                  )
                                }
                                data-testid={`button-unit-oz-${item.id}`}
                              >
                                oz
                              </button>
                            </div>
                          </div>
                        ) : (
                          /* Inline +/− stepper — buttons live INSIDE
                             the input, anchored right, with pr-16 on
                             the input so the digits don't overlap. */
                          <div className="relative">
                            <NumberInput
                              value={item.quantity}
                              onChange={(v) =>
                                updateItem(item.id, "quantity", v)
                              }
                              allowDecimals={item.quantityUnit !== "ton"}
                              placeholder="0"
                              className="w-full h-10 pl-3 pr-16 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                              data-testid={`input-quantity-${item.id}`}
                            />
                            <div className="absolute right-1 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
                              <button
                                type="button"
                                className="size-7 rounded-md flex items-center justify-center text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#4f46e5]"
                                onClick={() => {
                                  const cur = parseFloat(item.quantity) || 0;
                                  if (cur > 0)
                                    updateItem(
                                      item.id,
                                      "quantity",
                                      String(cur - 1),
                                    );
                                }}
                                data-testid={`button-quantity-dec-${item.id}`}
                              >
                                −
                              </button>
                              <button
                                type="button"
                                className="size-7 rounded-md flex items-center justify-center text-[#64748b] hover:bg-[#f1f5f9] hover:text-[#4f46e5]"
                                onClick={() => {
                                  const cur = parseFloat(item.quantity) || 0;
                                  updateItem(
                                    item.id,
                                    "quantity",
                                    String(cur + 1),
                                  );
                                }}
                                data-testid={`button-quantity-inc-${item.id}`}
                              >
                                +
                              </button>
                            </div>
                          </div>
                        )}
                        {isPreciousMetal(item.mineralType) &&
                          parseFloat(item.quantity) > 0 && (
                            <p className=" text-[10px] text-[#94a3b8] mt-1">
                              ≈{" "}
                              {item.quantityUnit === "gram"
                                ? `${formatNumber(parseFloat(item.quantity) / TROY_OZ_TO_GRAM)} oz`
                                : `${formatNumber(parseFloat(item.quantity) * TROY_OZ_TO_GRAM)} g`}
                            </p>
                          )}
                      </div>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <div className="flex items-center mb-1.5 min-h-[22px]">
                        <label className="text-xs text-[#64748b]">
                          ຄວາມຊຸ່ມ (%)
                        </label>
                      </div>
                      <div className="relative">
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          max={100}
                          value={item.moisture}
                          onChange={(e) => {
                            const raw = e.target.value;
                            if (raw === "") {
                              updateItem(item.id, "moisture", "");
                              return;
                            }
                            const n = parseFloat(raw);
                            if (Number.isNaN(n)) return;
                            const clamped = Math.min(100, Math.max(0, n));
                            updateItem(
                              item.id,
                              "moisture",
                              clamped === n ? raw : String(clamped),
                            );
                          }}
                          placeholder="0"
                          className="w-full h-10 pl-3 pr-10 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                          data-testid={`input-moisture-${item.id}`}
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[#64748b] pointer-events-none">
                          %
                        </span>
                      </div>
                    </div>
                    <div>
                      <div className="flex items-center mb-1.5 min-h-[22px]">
                        <label className="text-xs text-[#64748b]">
                          ຄວາມຊຸ່ມ (
                          {(
                            getConfiguredMoistureFactor(item.mineralType) * 100
                          ).toLocaleString("en-US", {
                            maximumFractionDigits: 2,
                          })}
                          %)
                        </label>
                      </div>
                      <div className="relative">
                        <div className="w-full h-10 pl-3 pr-10 rounded-lg border border-[#4f46e5] bg-[#f8faff] flex items-center">
                          <span className="text-sm text-[#4f46e5] font-semibold">
                            {formatNumber(
                              calculateMoistureAdj(
                                item.moisture,
                                item.mineralType,
                              ),
                            )}
                          </span>
                        </div>
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[#64748b] pointer-events-none">
                          %
                        </span>
                      </div>
                    </div>
                  </div>
                  </div>

                  <Separator className="my-4" />

                  {/* Price section — 2-col grid: market price (left)
                      vs. calculated price (right). Source line + Open
                      Website stay under the market column so the
                      attribution is anchored to the input it describes.
                      File upload zone follows full-width below.
                      Spacing rules: 24px between row groups (gap-6),
                      12px between adjacent columns (gap-3). */}
                  <div className="flex flex-col gap-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                      <div>
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap min-h-[24px]">
                          <label className="text-xs text-[#64748b]">
                            ລາຄາຕະຫຼາດ
                          </label>
                          <Badge className="bg-[#dcfce7] hover:bg-[#dcfce7] text-[#16a34a] px-2 py-0.5 rounded text-xs font-normal">
                            ● Live Rate
                          </Badge>
                          <button
                            type="button"
                            className={`flex items-center gap-1 text-[#4f46e5] text-xs hover:underline ${priceLoading[item.id] ? "opacity-50 pointer-events-none" : ""}`}
                            onClick={() =>
                              handleRefreshPrice(item.id, item.mineralType)
                            }
                            data-testid={`button-refresh-price-${item.id}`}
                          >
                            <RefreshCwIcon
                              className={`size-3 ${priceLoading[item.id] ? "animate-spin" : ""}`}
                            />
                            <span>
                              {priceLoading[item.id]
                                ? "ກຳລັງດຶງ..."
                                : "Refresh"}
                            </span>
                          </button>
                          <button
                            type="button"
                            className={`flex items-center gap-1 text-[#0284c7] text-xs hover:underline ${captureLoading[item.id] ? "opacity-50 pointer-events-none" : ""}`}
                            onClick={() =>
                              handleCaptureAndOcr(item.id, item.mineralType)
                            }
                            data-testid={`button-capture-ocr-${item.id}`}
                          >
                            <CameraIcon
                              className={`size-3 ${captureLoading[item.id] ? "animate-pulse" : ""}`}
                            />
                            <span>
                              {captureLoading[item.id]
                                ? "ກຳລັງ capture..."
                                : "Capture & OCR"}
                            </span>
                          </button>
                        </div>
                        <div className="relative">
                          {/* NumberInput formats raw digits with
                             thousand separators (3000 → 3,000) while
                             storing the unformatted string. Decimals
                             allowed for fractional prices. */}
                          <NumberInput
                            value={item.marketPrice}
                            onChange={(raw) =>
                              updateItem(item.id, "marketPrice", raw)
                            }
                            allowDecimals
                            decimalPlaces={2}
                            placeholder="0.00"
                            className="w-full h-10 pl-3 pr-14 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#202020] font-semibold focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                            data-testid={`input-market-price-${item.id}`}
                          />
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[#64748b] font-medium pointer-events-none">
                            USD
                          </span>
                        </div>
                        {capturedPreview[item.id] && (() => {
                          const preview = capturedPreview[item.id];
                          const candidateCount = preview.candidates.length;
                          const range = preview.range ?? null;
                          const inRange = preview.inRange ?? preview.candidates;
                          const outOfRange = preview.outOfRange ?? [];
                          const rangeTip = range
                            ? `ນອກຊ່ວງລາຄາ ${range.min.toLocaleString()}–${range.max.toLocaleString()} — ນ່າຈະ OCR ຜິດ`
                            : "";
                          const pinnedTarget = getPriceTargetValue(
                            formulaConfig,
                            item.mineralType,
                          );
                          const renderChip = (
                            n: number,
                            idx: number,
                            isOutOfRange: boolean,
                          ) => {
                            const active = String(n) === item.marketPrice;
                            const isPrimary = n === preview.primary;
                            const isPinned =
                              pinnedTarget != null &&
                              Math.abs(pinnedTarget - n) < 0.001;
                            const baseClass = isOutOfRange
                              ? active
                                ? "bg-[#dc2626] text-white shadow-sm ring-2 ring-[#dc2626]/30"
                                : "bg-[#f8fafc] dark:bg-[#1a1d2e]/40 text-[#94a3b8] dark:text-[#64748b] border border-dashed border-[#cbd5e1] dark:border-[#2d3348] hover:border-[#dc2626] hover:text-[#dc2626] line-through decoration-1"
                              : active
                                ? "bg-[#4f46e5] text-white shadow-sm ring-2 ring-[#4f46e5]/30"
                                : "bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-white border border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#1e1b4b]/40";
                            return (
                              <button
                                type="button"
                                key={`${isOutOfRange ? "o" : "i"}-${n}-${idx}`}
                                onClick={() =>
                                  updateItem(
                                    item.id,
                                    "marketPrice",
                                    String(n),
                                  )
                                }
                                title={isOutOfRange ? rangeTip : undefined}
                                className={`group inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold tabular-nums transition-all ${baseClass}`}
                                data-testid={`candidate-${item.id}-${n}`}
                              >
                                {isPinned && (
                                  <span
                                    aria-label="pinned target"
                                    title="ຄ່າເປົ້າໝາຍທີ່ປັກໝຸດໄວ້ໃນ /formula-management"
                                  >
                                    📌
                                  </span>
                                )}
                                {isPrimary && !isPinned && (
                                  <span
                                    className={
                                      active
                                        ? "text-yellow-200"
                                        : "text-amber-400"
                                    }
                                    aria-label="best match"
                                  >
                                    ★
                                  </span>
                                )}
                                <span>{n.toLocaleString()}</span>
                                {active && (
                                  <CheckIcon className="size-3 ml-0.5" />
                                )}
                              </button>
                            );
                          };
                          return (
                            <div
                              className="mt-2.5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-gradient-to-br from-white to-[#f8fafc] dark:from-[#161a2c] dark:to-[#0f1117] shadow-sm overflow-hidden"
                              data-testid={`captured-card-${item.id}`}
                            >
                              {/* Header bar */}
                              <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#e2e8f0] dark:border-[#2d3348] bg-white/60 dark:bg-[#0f1117]/60">
                                <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                                  <CameraIcon className="size-3.5 text-[#0284c7] shrink-0" />
                                  <span className="text-[11px] font-semibold text-[#1e293b] dark:text-white">
                                    ຜົນ Capture & OCR
                                  </span>
                                  <span className="text-[10px] text-[#94a3b8] tabular-nums">
                                    · {formatNumber(candidateCount)} ຕົວເລືອກ
                                  </span>
                                  {range && (
                                    <span
                                      className="text-[10px] text-[#0284c7] tabular-nums inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#e0f2fe] dark:bg-[#0c4a6e]/30"
                                      title={`ຊ່ວງລາຄາທີ່ຄາດໄວ້ ${range.min.toLocaleString()}–${range.max.toLocaleString()}`}
                                    >
                                      <span>ຊ່ວງ:</span>
                                      <span className="font-semibold">
                                        {range.min.toLocaleString()}–
                                        {range.max.toLocaleString()}
                                      </span>
                                    </span>
                                  )}
                                  {preview.selectorFellBack && (
                                    <span
                                      className="text-[10px] text-amber-700 dark:text-amber-400 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/30"
                                      title="Selector ທີ່ຕັ້ງໄວ້ບໍ່ພົບ element — ສະແກນໜ້າເຕັມແທນ"
                                    >
                                      <span aria-hidden="true">⚠</span>
                                      <span>selector fallback</span>
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setCapturedPreview((s) => {
                                      const next = { ...s };
                                      delete next[item.id];
                                      return next;
                                    })
                                  }
                                  className="text-[#94a3b8] hover:text-[#dc2626] transition-colors"
                                  aria-label="Dismiss preview"
                                  data-testid={`dismiss-preview-${item.id}`}
                                >
                                  <XIcon className="size-3.5" />
                                </button>
                              </div>

                              {/* Body: thumbnail + chips */}
                              <div className="flex items-stretch gap-3 p-3">
                                {preview.image ? (
                                  <div
                                    className="group relative shrink-0 cursor-zoom-in flex items-center justify-center w-40 h-28 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] overflow-hidden"
                                    onClick={() =>
                                      setLightboxImage(preview.image)
                                    }
                                    data-testid={`captured-preview-${item.id}`}
                                  >
                                    <img
                                      src={preview.image}
                                      alt="captured price source"
                                      className="max-w-full max-h-full object-contain"
                                    />
                                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center">
                                      <ZoomInIcon className="size-5 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow" />
                                    </div>
                                  </div>
                                ) : null}

                                <div className="flex-1 min-w-0 flex flex-col gap-2">
                                  {candidateCount === 0 && (
                                    <span className="text-[10px] text-[#94a3b8] italic">
                                      OCR ບໍ່ພົບເລກລາຄາໃນຮູບ
                                    </span>
                                  )}
                                  {inRange.length > 0 && (
                                    <div>
                                      <p
                                        className={`text-[10px] font-semibold mb-1 flex items-center gap-1 ${range ? "text-emerald-700 dark:text-emerald-400" : "text-[#64748b] dark:text-[#94a3b8]"}`}
                                      >
                                        {range ? (
                                          <>
                                            <CheckIcon className="size-3" />
                                            ໃນຊ່ວງລາຄາ ({inRange.length})
                                          </>
                                        ) : (
                                          <>
                                            ກົດເລືອກຄ່າທີ່ຖືກຕ້ອງ — ★ = ຄ່າແນະນຳ
                                          </>
                                        )}
                                      </p>
                                      <div className="flex flex-wrap gap-1.5">
                                        {inRange
                                          .slice(0, 6)
                                          .map((n, idx) =>
                                            renderChip(n, idx, false),
                                          )}
                                        {inRange.length > 6 && (
                                          <span className="text-[10px] text-[#94a3b8] self-center">
                                            + {inRange.length - 6} ເພີ່ມເຕີມ
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                  {outOfRange.length > 0 && (
                                    <div>
                                      <p className="text-[10px] font-semibold mb-1 flex items-center gap-1 text-amber-700 dark:text-amber-400">
                                        <span aria-hidden="true">⚠</span>
                                        ນອກຊ່ວງລາຄາ ({outOfRange.length}) —
                                        ນ່າຈະ OCR ຜິດ
                                      </p>
                                      <div className="flex flex-wrap gap-1.5">
                                        {outOfRange
                                          .slice(0, 6)
                                          .map((n, idx) =>
                                            renderChip(n, idx, true),
                                          )}
                                        {outOfRange.length > 6 && (
                                          <span className="text-[10px] text-[#94a3b8] self-center">
                                            + {outOfRange.length - 6} ເພີ່ມເຕີມ
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                  <p className="text-[10px] text-[#16a34a] flex items-center gap-1 mt-auto">
                                    <CheckIcon className="size-3 shrink-0" />
                                    ບັນທຶກຮູບໃນ ເອກະສານລາຄາຕະຫຼາດ ແລ້ວ
                                  </p>
                                </div>
                              </div>

                              {/* Raw OCR text — collapsed by default; lets
                                  admins debug why a value was misread. */}
                              {preview.ocrText && (
                                <details className="border-t border-[#e2e8f0] dark:border-[#2d3348] px-3 py-1.5 bg-white/40 dark:bg-[#0f1117]/40 group">
                                  <summary className="text-[10px] text-[#64748b] dark:text-[#94a3b8] cursor-pointer select-none flex items-center gap-1 hover:text-[#4f46e5]">
                                    <ChevronDownIcon className="size-3 transition-transform group-open:rotate-180" />
                                    ດູ OCR raw text
                                  </summary>
                                  <pre
                                    className="mt-1.5 max-h-32 overflow-auto text-[10px] font-mono whitespace-pre-wrap text-[#475569] dark:text-[#cbd5e1] bg-[#f8fafc] dark:bg-[#0f1117] rounded p-2 border border-[#e2e8f0] dark:border-[#2d3348]"
                                    data-testid={`ocr-raw-${item.id}`}
                                  >
                                    {preview.ocrText}
                                  </pre>
                                </details>
                              )}
                            </div>
                          );
                        })()}
                        <div className="flex items-center justify-between gap-2 mt-1.5 flex-wrap">
                          <p className="text-xs text-[#94a3b8]">
                            {(() => {
                              const sourceName = isIronMineral(
                                item.mineralType,
                              )
                                ? ironPriceSource[item.id]?.source ||
                                  "Iron Ore Market"
                                : isPotashMineral(item.mineralType)
                                  ? mineralPriceSource[item.id]?.source ||
                                    "Sunsirs.com (KCl)"
                                  : isCustomPricingMineral(item.mineralType)
                                    ? mineralPriceSource[item.id]?.source ||
                                      "Admin"
                                    : mineralPriceSource[item.id]?.source ||
                                      (isPreciousMetal(item.mineralType)
                                        ? "Kitco"
                                        : "LME / metal.com");
                              const updated =
                                priceLastUpdated[item.id] &&
                                new Date(
                                  priceLastUpdated[item.id],
                                ).toLocaleTimeString("en-GB", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                });
                              return (
                                <>
                                  ແຫຼ່ງຂໍ້ມູນ:{" "}
                                  <span className="text-[#4f46e5]">
                                    {sourceName}
                                  </span>
                                  {updated && (
                                    <>
                                      {" "}
                                      <span className="text-[#16a34a]">
                                        ● ອັບເດດຫຼ້າສຸດ: {updated}
                                      </span>
                                    </>
                                  )}
                                </>
                              );
                            })()}
                          </p>
                          {(() => {
                            // Prefer the admin-configured `priceSourceUrl`
                            // from /formula-management — that's the URL the
                            // mineral's officer set per-mineral. Falls back
                            // to the category-based hardcoded URL only when
                            // no per-mineral URL is configured, so existing
                            // behaviour is preserved.
                            const configuredUrl = getPriceSourceUrl(
                              formulaConfig,
                              item.mineralType,
                            );
                            const fallbackUrl =
                              isGoldMineral(item.mineralType) ||
                              isPreciousMetal(item.mineralType)
                                ? "https://www.kitco.com"
                                : isIronMineral(item.mineralType)
                                  ? "https://www.metal.com"
                                  : isPotashMineral(item.mineralType)
                                    ? "https://www.sunsirs.com"
                                    : "https://www.lme.com";
                            const url = configuredUrl ?? fallbackUrl;
                            let host = "";
                            try {
                              host = new URL(url).hostname.replace(
                                /^www\./,
                                "",
                              );
                            } catch {
                              host = "";
                            }
                            return (
                              <button
                                type="button"
                                onClick={() =>
                                  window.open(
                                    url,
                                    "_blank",
                                    "noopener,noreferrer",
                                  )
                                }
                                className="flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#deddff] bg-white dark:bg-[#1a1d2e] text-[#4f46e5] hover:bg-[#f8faff] text-xs font-semibold"
                                data-testid={`button-open-market-${item.id}`}
                                title={url}
                              >
                                <GlobeIcon className="size-3.5" />
                                <span>
                                  {configuredUrl
                                    ? `ດູລາຄາລ່າສຸດ${host ? ` · ${host}` : ""}`
                                    : "Open Website"}
                                </span>
                              </button>
                            );
                          })()}
                        </div>
                      </div>

                      {/* Calculated price (read-only) — sits to the
                          right of market price so the user reads
                          "input → output" left-to-right. min-h on the
                          label row matches the market column's
                          badge+refresh row so the two inputs align. */}
                      <div>
                        <div className="flex items-center mb-1.5 min-h-[24px]">
                          <label className="text-xs text-[#64748b]">
                            ລາຄາຄຳນວນຕົວຈິງ (ໂດລາ)
                          </label>
                        </div>
                        <div className="relative">
                          <div className="w-full h-10 pl-3 pr-14 rounded-lg border border-[#4f46e5] bg-[#f8faff] flex items-center">
                            <span className="text-sm text-[#4f46e5] font-bold">
                              {formatNumber(calculateTotalValue(item))}
                            </span>
                          </div>
                          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-[#64748b] font-medium pointer-events-none">
                            USD
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Market price reference document upload zone.
                        File state is keyed by item.id so each ລາຍການ
                        keeps its own attachment without bleeding across. */}
                    <div>
                      <label className="text-xs text-[#64748b] block mb-1.5">
                        ເອກະສານລາຄາຕະຫຼາດ
                      </label>
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.pdf"
                        multiple
                        className="hidden"
                        ref={(el) => {
                          fileInputRefs.current[item.id] = el;
                        }}
                        onChange={(e) =>
                          handleFileUpload(item.id, e.target.files)
                        }
                        data-testid={`input-market-file-${item.id}`}
                      />
                      <div
                        className="border-2 border-dashed border-[#e2e8f0] dark:border-[#2d3348] bg-[#fafbfc] rounded-lg px-4 py-6 flex flex-col items-center justify-center gap-1.5 cursor-pointer hover:border-[#4f46e5] hover:bg-[#f8faff] transition-colors"
                        onClick={() =>
                          fileInputRefs.current[item.id]?.click()
                        }
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          handleFileUpload(item.id, e.dataTransfer.files);
                        }}
                        data-testid={`dropzone-market-${item.id}`}
                      >
                        <UploadIcon className="size-6 text-[#94a3b8]" />
                        <p className="text-sm text-[#64748b]">ອັບໂຫລດໄຟລ໌</p>
                        <p className="text-xs text-[#94a3b8]">
                          Supported files : PNG, JPG, PDF (Maximum size :
                          30MB)
                        </p>
                      </div>
                      {(uploadedFiles[item.id] || []).length > 0 && (
                        <div className="flex flex-col gap-2 mt-3">
                          {(uploadedFiles[item.id] || []).map((file) => (
                            <div
                              key={file.id}
                              className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-3 flex items-center justify-between"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div
                                  className={`${file.type === "application/pdf" ? "bg-[#fef2f2]" : "bg-[#eff6ff]"} rounded-lg p-2 shrink-0`}
                                >
                                  <svg
                                    className={`size-5 ${getFileIcon(file.type)}`}
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                  >
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                    <polyline points="14 2 14 8 20 8" />
                                  </svg>
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm text-[#202020] dark:text-white font-medium truncate">
                                    {file.name}
                                  </p>
                                  <p className="text-xs text-[#94a3b8]">
                                    {formatFileSize(file.size)}
                                  </p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-8 hover:bg-[#f8faff]"
                                  onClick={() => handleViewFile(file)}
                                  data-testid={`button-view-market-${item.id}-${file.id}`}
                                >
                                  <EyeIcon className="size-4 text-[#4f46e5]" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="size-8 hover:bg-[#fef2f2]"
                                  onClick={() =>
                                    handleDeleteFile(item.id, file.id)
                                  }
                                  data-testid={`button-delete-market-${item.id}-${file.id}`}
                                >
                                  <TrashIcon className="size-4 text-[#dc2626]" />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl">
            {/* Auto-calc section — soft amber tint signals the
                computed/output stage of the workflow. */}
            <div className="rounded-t-xl px-4 sm:px-6 py-3 bg-gradient-to-br from-[#fef3c7] via-[#fef5d3] to-[#fffbeb] dark:from-[#451a03]/40 dark:via-[#321727]/35 dark:to-[#1e1b4b]/30 border-b border-[#fde68a] dark:border-[#2d3348] flex items-center gap-2.5">
              <div className="size-8 rounded-lg bg-white dark:bg-[#16192a] border border-[#fde68a] dark:border-[#2d3348] flex items-center justify-center shrink-0 shadow-sm">
                <CalculatorIcon className="size-4 text-[#d97706]" />
              </div>
              <h3 className="font-bold text-[#202020] dark:text-white text-base">
                ການຄຳນວນອັດຕະໂນມັດ (Read-only)
              </h3>
            </div>
            <div className="p-4 sm:p-6">

            <p className="font-bold text-[#202020] dark:text-white text-sm mb-3">
              ຕາຕະລາງຄິດໄລ່
            </p>

            {/* One table per mineral-type group — matches the data
                structure where each group has its own mineralType +
                rate. Each table shows the group's items as rows + a
                ລວມ sum row + a "ຄ່າຊັບພະຍາກອນ ຕ້ອງມອບ" summary band
                with the spelled-out total. */}
            <div className="flex flex-col gap-5">
              {groupedItems.map((group) => {
                const sumQty = group.items.reduce(
                  (s, i) => s + (parseFloat(i.quantity) || 0),
                  0,
                );
                const sumTotalVal = group.items.reduce(
                  (s, i) => s + calculateTotalValue(i),
                  0,
                );
                const sumSalesVal = group.items.reduce(
                  (s, i) => s + calculateSalesValue(i),
                  0,
                );
                const sumResourceFee = group.items.reduce(
                  (s, i) => s + calculateResourceFee(i),
                  0,
                );
                const firstItem = group.items[0];
                const unitLabel = isPreciousMetal(firstItem.mineralType)
                  ? "ກຣາມ/ອອນ"
                  : "ໂຕນ";
                return (
                  <div
                    key={group.key}
                    className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg overflow-hidden"
                  >
                    <div className="overflow-x-auto">
                      <table
                        className="w-full text-sm min-w-[1000px]"
                        data-summary-ignore
                      >
                        <thead>
                          <tr className="bg-[#eef2ff] dark:bg-[#1e1b4b]/40 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                            <th className="px-3 py-3 text-left font-normal text-[#64748b] text-xs">
                              ລ/ດ
                            </th>
                            <th className="px-3 py-3 text-left font-normal text-[#64748b] text-xs">
                              ປະເພດແຮ່ທາດ
                            </th>
                            <th className="px-3 py-3 text-center font-normal text-[#64748b] text-xs">
                              ອັດຕາຄິດໄລ່ ຄ່າຊັບພະຍາກອນ
                              <br />
                              (%)
                            </th>
                            <th className="px-3 py-3 text-center font-normal text-[#64748b] text-xs">
                              ປະລິມານແຮ່ທາດ
                              <br />({unitLabel})
                            </th>
                            <th className="px-3 py-3 text-center font-normal text-[#64748b] text-xs">
                              ລາຄາຄຳນວນຕົວຈິງ
                              <br />
                              (ໂດລາ)
                            </th>
                            <th className="px-3 py-3 text-center font-normal text-[#64748b] text-xs">
                              ມູນຄ່າຈຳໜ່າຍ
                              <br />
                              (ໂດລາ)
                            </th>
                            <th className="px-3 py-3 text-center font-normal text-[#64748b] text-xs">
                              ຄ່າຊັບພະຍາກອນຕ້ອງມອບ
                              <br />
                              (ໂດລາ)
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          {group.items.map((item, idx) => {
                            const totalVal = calculateTotalValue(item);
                            const salesVal = calculateSalesValue(item);
                            const resourceFee = calculateResourceFee(item);
                            return (
                              <tr
                                key={item.id}
                                className="border-b border-[#e2e8f0] dark:border-[#2d3348]"
                              >
                                <td className="px-3 py-3 text-[#202020] dark:text-[#e2e8f0]">
                                  {idx + 1}
                                </td>
                                <td className="px-3 py-3 text-[#202020] dark:text-white">
                                  {getMineralLabel(item.mineralType)}
                                </td>
                                <td className="px-3 py-3 text-center font-semibold text-[#202020] dark:text-white">
                                  {getEffectiveRate(item) > 0
                                    ? `${getEffectiveRate(item)}%`
                                    : "-"}
                                </td>
                                <td className="px-3 py-3 text-center font-semibold text-[#202020] dark:text-white">
                                  {parseFloat(item.quantity) > 0
                                    ? `${formatNumber(parseFloat(item.quantity))}`
                                    : "-"}
                                </td>
                                <td className="px-3 py-3 text-center font-semibold text-[#202020] dark:text-white">
                                  {totalVal > 0
                                    ? `$${formatNumber(totalVal)}`
                                    : "-"}
                                </td>
                                <td className="px-3 py-3 text-center font-semibold text-[#202020] dark:text-white">
                                  {totalVal > 0 &&
                                  parseFloat(item.quantity) > 0
                                    ? `$${formatNumber(salesVal)}`
                                    : "-"}
                                </td>
                                <td className="px-3 py-3 text-center font-bold text-[#202020] dark:text-white">
                                  {resourceFee > 0
                                    ? `$${formatNumber(resourceFee)}`
                                    : "-"}
                                </td>
                              </tr>
                            );
                          })}
                          {/* ລວມ row — subtle audit/cross-check row.
                              Visual weight intentionally lower than
                              the banner below (gray bg, medium-weight
                              text) so the banner stays the primary
                              focus while officials can still verify
                              column subtotals on the printed letter. */}
                          <tr className="bg-[#f8fafc] dark:bg-[#10141f]/40">
                            <td
                              className="px-3 py-2.5 text-right font-medium text-[#94a3b8] text-xs"
                              colSpan={3}
                            >
                              ລວມ
                            </td>
                            <td className="px-3 py-2.5 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                              {sumQty > 0 ? formatNumber(sumQty) : "-"}
                            </td>
                            <td className="px-3 py-2.5 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                              {sumTotalVal > 0
                                ? `$${formatNumber(sumTotalVal)}`
                                : "-"}
                            </td>
                            <td className="px-3 py-2.5 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                              {sumSalesVal > 0
                                ? `$${formatNumber(sumSalesVal)}`
                                : "-"}
                            </td>
                            <td className="px-3 py-2.5 text-center font-medium text-[#64748b] dark:text-[#94a3b8] text-xs">
                              {sumResourceFee > 0
                                ? `$${formatNumber(sumResourceFee)}`
                                : "-"}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* Total banner — label + amount cluster on the
                        right (gap-6) so the eye reads them together
                        instead of one on each edge. The big amount is
                        the only number kept indigo to draw focus. */}
                    <div className="bg-[#eef2ff] dark:bg-[#1e1b4b]/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-end gap-3 sm:gap-6 border-t border-[#e2e8f0] dark:border-[#2d3348]">
                      <p className="font-bold text-[#4f46e5] text-sm sm:text-base">
                        ຄ່າຊັບພະຍາກອນ ຕ້ອງມອບ
                      </p>
                      <div className="sm:text-right">
                        <p
                          className="font-bold text-[#4f46e5] text-lg sm:text-2xl"
                          data-testid={`text-group-total-${group.key}`}
                        >
                          ${formatNumber(sumResourceFee)}
                        </p>
                        {sumResourceFee > 0 && (
                          <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                            ({numberToLaoText(sumResourceFee, "USD")})
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            </div>
          </div>
        </div>

        <div className="w-full lg:w-[320px] flex flex-col gap-6">
          <WorkflowStepper
            steps={rcSteps}
            currentStepIndex={workflowCurrentStep}
            history={workflowHistory}
          />

        </div>
      </div>
      {/* Unsaved-changes confirmation — shown when the user clicks an
          internal link while the form is dirty. Confirm proceeds with
          the original navigation; cancel keeps the user on the form. */}
      {pendingNavHref && (
        <div
          className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4"
          onClick={() => setPendingNavHref(null)}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full bg-[#fef3c7] flex items-center justify-center">
                <ClockIcon className="w-7 h-7 text-[#d97706]" />
              </div>
            </div>
            <h3 className="text-center font-bold text-[#1e293b] dark:text-white text-base mb-2">
              ອອກຈາກໜ້ານີ້?
            </h3>
            <p className="text-center text-sm text-[#64748b] dark:text-[#94a3b8] mb-6 leading-relaxed">
              ທ່ານມີຂໍ້ມູນທີ່ຍັງບໍ່ທັນບັນທຶກ.
              ຖ້າອອກຈາກໜ້ານີ້ ຂໍ້ມູນຈະຫາຍ.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setPendingNavHref(null)}
                className="flex-1 h-10 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] text-sm font-semibold hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                data-testid="button-cancel-nav"
              >
                ແກ້ໄຂຕໍ່
              </button>
              <button
                type="button"
                onClick={() => {
                  const href = pendingNavHref;
                  setPendingNavHref(null);
                  if (href) navigate(href);
                }}
                className="flex-1 h-10 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold transition-colors"
                data-testid="button-confirm-nav"
              >
                ອອກໂດຍບໍ່ບັນທຶກ
              </button>
            </div>
          </div>
        </div>
      )}
      {showPreview &&
        previewCalc &&
        (() => {
          const pc = previewCalc;
          const previewDocNumber =
            getCalculationDocumentNumbers(pc).calculationNumber || "—";
          const fmtN = (num: number | string): string => {
            const x = Number(String(num).replace(/,/g, ""));
            if (!Number.isFinite(x) || x === 0) return "0";
            return x.toLocaleString("en-US", {
              minimumFractionDigits: x % 1 !== 0 ? 2 : 0,
              maximumFractionDigits: 2,
            });
          };
          const pTotalQty = pc.items.reduce(
            (s, item) => s + (parseFloat(item.quantity) || 0),
            0,
          );
          const pGrandTotal =
            pc.grandTotalNumeric ||
            pc.items.reduce((s, item) => s + (item.totalValue || 0), 0);
          const pCreatedDate = (() => {
            if (pc.createdAt) {
              const parts = pc.createdAt.split("/");
              if (parts.length === 3)
                return new Date(
                  parseInt(parts[2]),
                  parseInt(parts[1]) - 1,
                  parseInt(parts[0]),
                );
              const d = new Date(pc.createdAt);
              if (!isNaN(d.getTime())) return d;
            }
            return new Date();
          })();
          const engMonths = [
            "JAN",
            "FEB",
            "MAR",
            "APR",
            "MAY",
            "JUN",
            "JUL",
            "AUG",
            "SEP",
            "OCT",
            "NOV",
            "DEC",
          ];
          const pDateDisplay = `${pCreatedDate.getDate().toString().padStart(2, "0")} ${engMonths[pCreatedDate.getMonth()]} ${pCreatedDate.getFullYear()}`;
          // DD-MM-YYYY จาก calendar เดียวกับ pDateDisplay (pCreatedDate อาจถูกสร้างจาก local parts
          // ของ legacy "DD/MM/YYYY" — ใช้ local getters เพื่อไม่ให้ tz ทำวันเพี้ยนและให้ตรงกับ pDateDisplay บนเอกสารใบเดียวกัน)
          const pDateNumeric = `${pCreatedDate.getDate().toString().padStart(2, "0")}-${(pCreatedDate.getMonth() + 1).toString().padStart(2, "0")}-${pCreatedDate.getFullYear()}`;
          const pFirstItem = pc.items[0];
          const pHasPreciousUnit = pc.items.some(
            (i) => i.quantityUnit === "gram" || i.quantityUnit === "oz",
          );
          const pQtyUnitShort =
            pFirstItem?.quantityUnit === "gram"
              ? "ກຣາມ"
              : pFirstItem?.quantityUnit === "oz"
                ? "ອອນ"
                : "ໂຕນ";
          const pFirstQuality = parseFloat(pFirstItem?.quality || "0");
          const pFirstMoisture = parseFloat(pFirstItem?.moisture || "0");
          const pFirstMoistureAdj = pFirstMoisture * 0.5;
          const pFirstMarketPrice = parseFloat(
            (pFirstItem?.marketPrice || "0").replace(/,/g, ""),
          );
          const pFirstUnitPrice = pFirstItem?.unitPrice || 0;

          return (
            <div
              className="fixed inset-0 z-50 flex flex-col bg-[#e8e8e8]/95"
              data-testid="preview-modal"
            >
              <div className="bg-white dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2d3348] shrink-0 print:hidden">
                <div className="flex items-center justify-between px-3 sm:px-6 py-2.5">
                  <div className="flex items-center gap-3">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-9 rounded-lg hover:bg-[#f1f5f9]"
                      onClick={() => setShowPreview(false)}
                      data-testid="button-close-preview"
                    >
                      <XIcon className="size-5 text-[#475569]" />
                    </Button>
                    <div className="flex items-center gap-2">
                      <FileTextIcon className="size-5 text-[#4f46e5]" />
                      <span className=" text-sm font-medium text-[#202020] dark:text-[#e2e8f0]">
                        ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ — {pc.id}
                      </span>
                    </div>
                    <Badge className="bg-[#dcfce7] text-[#16a34a] hover:bg-[#dcfce7] text-xs">
                      ສ້າງສຳເລັດ
                    </Badge>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="hidden sm:flex items-center gap-1 bg-[#f1f5f9] rounded-lg px-1.5 py-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 rounded hover:bg-white dark:bg-[#1a1d2e]"
                        onClick={() =>
                          setPreviewZoom((z) => Math.max(z - 25, 50))
                        }
                        data-testid="button-preview-zoom-out"
                      >
                        <ZoomOutIcon className="size-4 text-[#475569]" />
                      </Button>
                      <span className=" text-xs text-[#475569] w-10 text-center">
                        {previewZoom}%
                      </span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="size-7 rounded hover:bg-white dark:bg-[#1a1d2e]"
                        onClick={() =>
                          setPreviewZoom((z) => Math.min(z + 25, 200))
                        }
                        data-testid="button-preview-zoom-in"
                      >
                        <ZoomInIcon className="size-4 text-[#475569]" />
                      </Button>
                    </div>

                    <Button
                      className="h-9 gap-2 rounded-lg bg-[#4f46e5] hover:bg-[#3f38b7] text-white px-4"
                      onClick={() => window.print()}
                      data-testid="button-preview-pdf"
                    >
                      <DownloadIcon className="size-4" />
                      <span className=" text-sm hidden sm:inline">PDF</span>
                    </Button>
                    <Button
                      className="h-9 gap-2 rounded-lg bg-[#10b981] hover:bg-[#059669] text-white px-4"
                      onClick={() => window.print()}
                      data-testid="button-preview-print"
                    >
                      <PrinterIcon className="size-4" />
                      <span className=" text-sm hidden sm:inline">ພິມ</span>
                    </Button>
                    <Button
                      variant="outline"
                      className="h-9 gap-2 rounded-lg px-4 border-[#e2e8f0] dark:border-[#2d3348]"
                      onClick={() => {
                        setShowPreview(false);
                        const encodedId = encodeURIComponent(pc.id);
                        navigate(`/resource-calculation/${encodedId}/document`);
                      }}
                      data-testid="button-preview-fullpage"
                    >
                      <ExternalLinkIcon className="size-4" />
                      <span className=" text-sm hidden sm:inline">
                        ເປີດໜ້າເຕັມ
                      </span>
                    </Button>
                  </div>
                </div>
              </div>
              <div className="flex-1 overflow-auto">
                <div className="flex justify-center py-6 sm:py-10 px-3">
                  <div
                    className="bg-white dark:bg-[#1a1d2e] rounded-sm w-full print:shadow-none"
                    style={{
                      maxWidth: `${((210 * previewZoom) / 100) * 3.2}px`,
                      minHeight: `${((297 * previewZoom) / 100) * 3.2}px`,
                    }}
                  >
                    <div
                      className="px-8 sm:px-14 py-8 sm:py-12"
                      style={{
                        fontSize: `${previewZoom <= 75 ? 10 : previewZoom <= 100 ? 12.5 : 14}px`,
                      }}
                    >
                      <div className="text-center mb-1">
                        <div className="flex justify-center mb-2">
                          <div className="w-[60px] h-[60px] flex items-center justify-center">
                            <img
                              src={laoEmblemPath}
                              alt="ກາໝາຍແຫ່ງຊາດ"
                              className="w-[56px] h-[56px] object-contain"
                            />
                          </div>
                        </div>
                        <p
                          className="font-bold leading-relaxed"
                          style={{ fontSize: "1.05em" }}
                        >
                          ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
                        </p>
                        <p
                          className="font-bold leading-relaxed"
                          style={{ fontSize: "0.95em" }}
                        >
                          ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ອັດທະນະຖາວອນ
                        </p>
                      </div>

                      <div className="flex justify-between items-start mt-3 mb-1">
                        <div className="text-left">
                          <p
                            style={{ fontSize: "0.9em" }}
                            className="leading-relaxed"
                          >
                            ກະຊວງການເງິນ
                          </p>
                          <p
                            style={{ fontSize: "0.9em" }}
                            className="leading-relaxed"
                          >
                            ກົມສ່ວຍສາອາກອນ
                          </p>
                        </div>
                        <div className="text-right">
                          <p
                            style={{ fontSize: "0.9em" }}
                            className="leading-relaxed"
                          >
                            &nbsp;
                          </p>
                        </div>
                      </div>

                      <div className="flex justify-between items-center mt-4 mb-5">
                        <div />
                        <div className="text-right">
                          <div className="flex items-center gap-2">
                            <span style={{ fontSize: "0.85em" }}>ເລກທີ:</span>
                            <span
                              className="font-bold tracking-wider"
                              style={{
                                fontSize: "1.8em",
                                color: "#c00",
                              }}
                            >
                              {previewDocNumber}
                            </span>
                          </div>
                          <p style={{ fontSize: "0.85em" }} className="mt-0.5">
                            ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ:{" "}
                            <span className="font-bold" style={{}}>
                              {pDateDisplay}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="text-center mb-5">
                        <h2
                          className="font-bold leading-relaxed"
                          style={{ fontSize: "1.15em" }}
                        >
                          ໜັງສືຄິດໄລ່
                        </h2>
                        <h3
                          className="font-bold leading-relaxed"
                          style={{ fontSize: "1em" }}
                        >
                          ຄ່າຊັບພະຍາກອນແຮ່{pc.items[0]?.mineralLabel || "ທາດ"}{" "}
                          ປະຈຳປີ {pCreatedDate.getFullYear()}
                        </h3>
                      </div>

                      <div
                        className="mb-5 leading-[2.2]"
                        style={{ fontSize: "0.88em" }}
                      >
                        <p className="mb-1.5">
                          - ອີງຕາມກົດໝາຍວ່າດ້ວຍພະບົບມີນທີ ກະຊວງການເງິນ
                          ອ້າງອີງການຈັດຕັ້ງ ແລະ
                          ການເຫັນດີເຫັນນອກຂອງກົມສ່ວຍສາອາກອນ ສະບັບເລກທີ 2999/ກງ,
                          ລົງວັນທີ 22 ສິງຫາ 2024;
                        </p>
                        <p className="mb-1.5">
                          - ອີງຕາມ ລັດຖະບັນຍັດຂອງປະທານປະເທດສະບັບເລກທີ 002/ປປທ,
                          ລົງວັນທີ 28 ກັນຍາ 2023;
                        </p>
                        <p className="mb-1.5">
                          - ອີງຕາມໜັງສືແຈ້ງເຂົ້າມາຄະລິດຕະພັນແຮ່ທາດ ຂອງກົມບໍ່ແຮ່
                          ສະບັບເລກທີ 4642/ພນ.ກຄນ6, ລົງ ວັນທີ {pDateNumeric};
                        </p>
                      </div>

                      <div
                        className="mb-5 leading-[2.2]"
                        style={{ fontSize: "0.88em" }}
                      >
                        <p>
                          ກົມສ່ວຍສາອາກອນ ເຫັນດີໃຫ້ {pc.company}{" "}
                          {pc.companyNameEn ? `(${pc.companyNameEn})` : ""}{" "}
                          ເລກປະຈຳຕົວເສຍ ອາກອນ: {pc.companyTin || "—"};{" "}
                          {cleanCompanyPhone(pc.companyPhone, pc.companyTin)
                            ? `ເບີໂທ: ${cleanCompanyPhone(pc.companyPhone, pc.companyTin)}`
                            : ""}{" "}
                          ມອບຄ່າຊັບພະຍາກອນແຮ່
                          {pc.items[0]?.mineralLabel || "ທາດ"} ລະອຽດດັ່ງນີ້:
                        </p>
                      </div>

                      {pc.items.length > 0 && (
                        <div className="mb-5">
                          <table
                            className="w-full border-collapse text-center"
                            style={{ fontSize: "0.88em" }}
                          >
                            <thead>
                              <tr>
                                <th
                                  className="border border-[#333] px-2 py-1.5 font-semibold bg-[#f8f8f8]"
                                  style={{ width: "40px" }}
                                >
                                  ລ/ດ
                                </th>
                                <th className="border border-[#333] px-2 py-1.5 font-semibold text-left bg-[#f8f8f8]">
                                  ຝົ່ງຄ່າທຳນຽມຄິດໄລ່
                                </th>
                                <th className="border border-[#333] px-2 py-1.5 font-semibold bg-[#f8f8f8]">
                                  ຄວາມຊຸ່ມ50%
                                </th>
                                <th className="border border-[#333] px-2 py-1.5 font-semibold bg-[#f8f8f8]">
                                  ລາຄາຕົວຈິງ
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr>
                                <td className="border border-[#333] px-2 py-1.5">
                                  1
                                </td>
                                <td className="border border-[#333] px-2 py-1.5 text-left">
                                  ຄຸນະພາບ
                                </td>
                                <td className="border border-[#333] px-2 py-1.5">
                                  {pFirstQuality.toFixed(2)}%
                                </td>
                                <td className="border border-[#333] px-2 py-1.5"></td>
                              </tr>
                              <tr>
                                <td className="border border-[#333] px-2 py-1.5">
                                  2
                                </td>
                                <td className="border border-[#333] px-2 py-1.5 text-left">
                                  ຄວາມຊຸ່ມ
                                </td>
                                <td className="border border-[#333] px-2 py-1.5">
                                  {pFirstMoisture.toFixed(2)}%
                                </td>
                                <td className="border border-[#333] px-2 py-1.5">
                                  {pFirstMoistureAdj.toFixed(2)}%
                                </td>
                              </tr>
                              <tr>
                                <td className="border border-[#333] px-2 py-1.5">
                                  3
                                </td>
                                <td className="border border-[#333] px-2 py-1.5 text-left">
                                  ຈຳນວນ(
                                  {pHasPreciousUnit ? pQtyUnitShort : "ໂຕນ"})
                                </td>
                                <td className="border border-[#333] px-2 py-1.5">
                                  {fmtN(pTotalQty)}
                                </td>
                                <td className="border border-[#333] px-2 py-1.5"></td>
                              </tr>
                              <tr>
                                <td className="border border-[#333] px-2 py-1.5">
                                  4
                                </td>
                                <td className="border border-[#333] px-2 py-1.5 text-left">
                                  ລາຄາແຮ່(ໂດລາ)
                                </td>
                                <td className="border border-[#333] px-2 py-1.5">
                                  {fmtN(pFirstMarketPrice)}
                                </td>
                                <td className="border border-[#333] px-2 py-1.5">
                                  {fmtN(pFirstUnitPrice)}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      )}

                      <div className="mb-4">
                        <p
                          className="font-bold mb-2 underline"
                          style={{ fontSize: "0.9em" }}
                        >
                          ຕາຕະລາງຄິດໄລ່
                        </p>
                        <div className="overflow-x-auto">
                          <table
                            className="w-full border-collapse text-center"
                            style={{ fontSize: "0.85em" }}
                          >
                            <thead>
                              <tr className="bg-[#f8f8f8]">
                                <th
                                  className="border border-[#333] px-1.5 py-1.5 font-semibold"
                                  rowSpan={2}
                                  style={{ width: "30px" }}
                                >
                                  ລ/ດ
                                </th>
                                <th
                                  className="border border-[#333] px-1.5 py-1.5 font-semibold"
                                  rowSpan={2}
                                >
                                  ປະເພດແຮ່ທາດ
                                </th>
                                <th className="border border-[#333] px-1.5 py-1.5 font-semibold">
                                  ຈຳນວນ
                                </th>
                                <th className="border border-[#333] px-1.5 py-1.5 font-semibold">
                                  ລາຄາ
                                </th>
                                <th className="border border-[#333] px-1.5 py-1.5 font-semibold">
                                  ມູນຄ່າ
                                </th>
                                <th className="border border-[#333] px-1.5 py-1.5 font-semibold">
                                  ອັດຕາຄິດໄລ່
                                </th>
                                <th className="border border-[#333] px-1.5 py-1.5 font-semibold">
                                  ຄ່າຊັບພະຍາກອນ
                                </th>
                                <th
                                  className="border border-[#333] px-1.5 py-1.5 font-semibold"
                                  rowSpan={2}
                                >
                                  ໝາຍເຫດ
                                </th>
                              </tr>
                              <tr className="bg-[#f8f8f8]">
                                <th
                                  className="border border-[#333] px-1.5 py-1 font-normal"
                                  style={{ fontSize: "0.85em" }}
                                >
                                  ({pHasPreciousUnit ? pQtyUnitShort : "ໂຕນ"})
                                  <br />1
                                </th>
                                <th
                                  className="border border-[#333] px-1.5 py-1 font-normal"
                                  style={{ fontSize: "0.85em" }}
                                >
                                  (ໂດລາ/
                                  {pHasPreciousUnit ? pQtyUnitShort : "ໂຕນ"})
                                  <br />2
                                </th>
                                <th
                                  className="border border-[#333] px-1.5 py-1 font-normal"
                                  style={{ fontSize: "0.85em" }}
                                >
                                  ຈ່າຍພາສີ
                                  <br />
                                  3=1*2
                                </th>
                                <th
                                  className="border border-[#333] px-1.5 py-1 font-normal"
                                  style={{ fontSize: "0.85em" }}
                                >
                                  ຊັບພະຍາກອນ
                                  <br />4
                                </th>
                                <th
                                  className="border border-[#333] px-1.5 py-1 font-normal"
                                  style={{ fontSize: "0.85em" }}
                                >
                                  (ໂດລາ)
                                  <br />
                                  5=3*4
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {pc.items
                                .slice((pg2 - 1) * 10, pg2 * 10)
                                .map((item, idx) => {
                                  const qty = parseFloat(item.quantity) || 0;
                                  const unitP = item.unitPrice || 0;
                                  const salesV = item.salesValue || 0;
                                  const rate = item.rate || 0;
                                  const resourceFee = item.totalValue || 0;
                                  return (
                                    <tr key={idx}>
                                      <td className="border border-[#333] px-1.5 py-1.5">
                                        {idx + 1}
                                      </td>
                                      <td className="border border-[#333] px-1.5 py-1.5 text-left">
                                        {item.mineralLabel}
                                      </td>
                                      <td className="border border-[#333] px-1.5 py-1.5">
                                        {fmtN(qty)}
                                      </td>
                                      <td className="border border-[#333] px-1.5 py-1.5 text-right">
                                        {fmtN(unitP)}
                                      </td>
                                      <td className="border border-[#333] px-1.5 py-1.5 text-right">
                                        {fmtN(salesV)}
                                      </td>
                                      <td className="border border-[#333] px-1.5 py-1.5">
                                        {rate}%
                                      </td>
                                      <td className="border border-[#333] px-1.5 py-1.5 text-right">
                                        {fmtN(resourceFee)}
                                      </td>
                                      <td className="border border-[#333] px-1.5 py-1.5"></td>
                                    </tr>
                                  );
                                })}
                              <tr className="font-semibold bg-[#fafafa]">
                                <td
                                  className="border border-[#333] px-1.5 py-1.5 text-center"
                                  colSpan={6}
                                >
                                  ຈຳນວນເງິນທັງໝົດ(ໂດລາ): ({fmtN(pGrandTotal)}{" "}
                                  ໂດລາສະຫະລັດ)
                                </td>
                                <td className="border border-[#333] px-1.5 py-1.5 text-right">
                                  {fmtN(pGrandTotal)}
                                </td>
                                <td className="border border-[#333] px-1.5 py-1.5"></td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div
                        className="mb-6 leading-[2.2]"
                        style={{ fontSize: "0.85em" }}
                      >
                        <p className="font-bold mb-1 underline">ໝາຍເຫດ:-</p>
                        <p>
                          - ລາຄາແຮ່{pc.items[0]?.mineralLabel || "ທາດ"} ສະເລ່ຍ{" "}
                          {fmtN(pFirstUnitPrice)} ໂດລາ/
                          {pHasPreciousUnit ? pQtyUnitShort : "ໂຕນ"}{" "}
                          ເປັນກໍ່ກຳນົດລາຄາ ຕາມເວັບໄຊ:{" "}
                          {getPriceSourceUrl(
                            formulaConfig,
                            pc.items[0]?.mineralType || "",
                          ) ?? "ລັດຖະບັນຍັດວ່າດ້ວຍອັດຕາຄ່າຊັບພະຍາກອນທຳມະຊາດ"}
                        </p>
                        <p className="ml-4">ຮັງວັນທີ {pDateNumeric};</p>
                        <p>
                          - ອັດຕາຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່
                          {pc.items[0]?.mineralLabel || "ທາດ"}{" "}
                          {pc.items[0]?.rate || 0}%
                          ຄວາມູນຄ່າຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ ແມ່ນອີງຕາມ
                          ລັດຖະບັນຍັດຂອງປະທານປະເທດ ສະບັບເລກທີ 002/ປປທ, ລົງວັນທີ
                          28 ກັນຍາ 2023;
                        </p>
                        <p>
                          - ພາຍຫຼັງອອກໜັງສືຄິດໄລ່ແລ້ວ ຕ້ອງອອກໃບແຈ້ງມອບ ແລະ
                          ສົ່ງໃຫ້ກັບປະມານແຜ່ງລັດ ພາຍໃນ 15 ວັນ.
                        </p>
                      </div>

                      <div className="mt-14" style={{ fontSize: "0.85em" }}>
                        <div className="flex justify-between">
                          <div
                            className="text-center"
                            style={{ minWidth: "140px" }}
                          >
                            <p className="font-bold mb-1 underline">
                              ຫົວໜ້າກົມ
                            </p>
                            <div className="h-20 flex items-center justify-center">
                              <div className="relative">
                                <div className="w-16 h-16 rounded-full border-2 border-[#c00] flex items-center justify-center opacity-25">
                                  <span
                                    style={{ fontSize: "0.6em" }}
                                    className="text-[#c00] text-center leading-tight"
                                  >
                                    ກົມສ່ວຍ
                                    <br />
                                    ສາອາກອນ
                                  </span>
                                </div>
                              </div>
                            </div>
                            <p className="italic text-[#888] mt-1">ລາຍເຊັນ</p>
                          </div>
                          <div
                            className="text-center"
                            style={{ minWidth: "140px" }}
                          >
                            <p className="font-bold mb-1 underline">
                              ຫົວໜ້າພະແນກ
                            </p>
                            <div className="h-20 flex items-center justify-center">
                              <div className="relative">
                                <div className="w-16 h-16 rounded-full border-2 border-[#c00] flex items-center justify-center opacity-25">
                                  <span
                                    style={{ fontSize: "0.6em" }}
                                    className="text-[#c00] text-center leading-tight"
                                  >
                                    ກະຊວງ
                                    <br />
                                    ການເງິນ
                                  </span>
                                </div>
                              </div>
                            </div>
                            <p className="italic text-[#888] mt-1">
                              ຫົວໜ້າພະແນກ
                            </p>
                          </div>
                          <div
                            className="text-center"
                            style={{ minWidth: "140px" }}
                          >
                            <p className="font-bold mb-1 underline">
                              ຜູ້ຄິດໄລ່ຄ່າຊັບພະຍາກອນ
                            </p>
                            <div className="h-20 flex items-center justify-center">
                              <div className="flex flex-col items-center gap-1">
                                <div className="border border-[#4f46e5]/50 rounded-md px-3 py-2 bg-[#eef2ff]/70 min-w-[110px] text-center">
                                  <p
                                    style={{ fontSize: "0.85em" }}
                                    className="text-[#6366f1] font-semibold"
                                  >
                                    ✓ e-Signature
                                  </p>
                                </div>
                                <p
                                  style={{ fontSize: "0.6em" }}
                                  className="text-[#94a3b8]"
                                >
                                  {pDateNumeric}
                                </p>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="mt-8 pt-3 border-t border-[#ccc]">
                          <p
                            style={{ fontSize: "0.8em" }}
                            className="text-[#999]"
                          >
                            ສະບັບນີ້ ເປັນເອກະສານທາງລັດຖະການ — ລະບົບ MTS (Mineral
                            Tracking System)
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      {/* Lightbox for captured screenshots — opens when the user clicks
          a preview thumbnail. Click backdrop or Esc/close-button to
          dismiss. Uses a plain fixed overlay so data: URLs render
          reliably (window.open is blocked for large data URLs in
          some browsers). */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-[9999] bg-black/85 flex items-center justify-center p-6"
          onClick={() => setLightboxImage(null)}
          data-testid="captured-lightbox"
        >
          <button
            type="button"
            className="absolute top-4 right-6 text-white text-3xl leading-none hover:opacity-70"
            onClick={() => setLightboxImage(null)}
            aria-label="Close"
          >
            ×
          </button>
          <img
            src={lightboxImage}
            alt="captured price source — full size"
            className="max-w-full max-h-full object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
