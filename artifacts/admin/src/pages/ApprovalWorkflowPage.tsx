import { useState, useEffect, useRef, useMemo } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import {
  getRequiredPermissionsForWorkflow,
  diffMenuAccessAgainstRequired,
  type MissingPermission,
} from "@/lib/workflowPermissions";
import { forceConfigSync } from "@/lib/moduleConfig";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";
import {
  GitBranchIcon,
  PlusIcon,
  Trash2Icon,
  PencilIcon,
  XIcon,
  ArrowRightIcon,
  SaveIcon,
  FileTextIcon,
  CopyIcon,
  ChevronDownIcon,
  SearchIcon,
  CheckIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  InboxIcon,
  Settings2Icon,
  ClockIcon,
  BanIcon,
  MessageSquareIcon,
  AlertTriangleIcon,
  PackageIcon,
  TrendingUpIcon,
  UserIcon,
} from "lucide-react";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useApprovalSignoff } from "@/hooks/useApprovalSignoff";
import { ApprovalOtpDialog } from "@/components/approval/ApprovalOtpDialog";

/* ─── Searchable Select ─────────────────────────────────────────── */
const SearchableSelect = ({
  options,
  value,
  onChange,
  placeholder = "ເລືອກ...",
  searchable = true,
  size = "sm",
}: {
  options: { value: string; label: string; color?: string }[];
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  searchable?: boolean;
  size?: "sm" | "md";
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const filtered = options.filter((o) =>
    normalizeSearchText(o.label).includes(normalizeSearchText(query)),
  );
  const selected = options.find((o) => o.value === value);
  const isMd = size === "md";

  return (
    <div ref={ref} className="relative w-full">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          setQuery("");
        }}
        className={`w-full flex items-center justify-between gap-2 text-left border bg-[#f8f9fc] dark:bg-[#16192a] text-[#1e293b] dark:text-white focus:outline-none transition-colors
   ${isMd ? "px-3 pr-2.5 py-2 rounded-xl text-sm" : "px-2.5 pr-2 py-1.5 rounded-lg text-sm"}
   ${open ? "border-[#4f46e5] ring-2 ring-[#4f46e5]/15" : "border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#c7d2fe] dark:border-[#312e5f] dark:hover:border-[#4f46e5]/50"}`}
      >
        <span className="truncate flex-1 min-w-0">
          {selected ? (
            <span className="flex items-center gap-1.5">
              {selected.color && (
                <span
                  className="shrink-0 w-2 h-2 rounded-full inline-block"
                  style={{ background: selected.color }}
                />
              )}
              {selected.label}
            </span>
          ) : (
            <span className="text-[#94a3b8]">{placeholder}</span>
          )}
        </span>
        <ChevronDownIcon
          className={`shrink-0 w-3.5 h-3.5 text-[#94a3b8] mr-0.5 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute z-[60] mt-1 left-0 right-0 bg-white dark:bg-[#0f111a] rounded-xl border border-[#deddff] dark:border-[#2d3348] shadow-xl shadow-[#4f46e5]/10 overflow-hidden">
          {searchable && (
            <div className="p-2 border-b border-[#f1f5f9] dark:border-[#1e2235]">
              <div className="relative">
                <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-[#94a3b8]" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  className="w-full pl-7 pr-2.5 py-1.5 rounded-lg bg-[#f8f9fc] dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5]"
                  placeholder="ຄົ້ນຫາ..."
                />
              </div>
            </div>
          )}
          <div className="max-h-[200px] overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="text-xs text-[#94a3b8] text-center py-3 ">ບໍ່ພົບ</p>
            ) : (
              filtered.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left transition-colors
     ${
       o.value === value
         ? "text-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f]"
         : "text-[#1e293b] dark:text-white hover:bg-[#f8f9fc] dark:hover:bg-[#16192a]"
     }`}
                >
                  {o.color && (
                    <span
                      className="shrink-0 w-2 h-2 rounded-full"
                      style={{ background: o.color }}
                    />
                  )}
                  <span className="flex-1 truncate">{o.label}</span>
                  {o.value === value && (
                    <CheckIcon className="w-3.5 h-3.5 shrink-0 text-[#4f46e5]" />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ─── Staff Select ─────────────────────────────────────────────── */
const StaffSelect = ({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string; sub: string }[];
  value: string;
  onChange: (v: string, label: string, sub: string) => void;
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const filtered = options.filter(
    (o) =>
      normalizeSearchText(o.label).includes(normalizeSearchText(query)) ||
      normalizeSearchText(o.sub).includes(normalizeSearchText(query)),
  );
  const selected = options.find((o) => o.value === value);

  return (
    <div ref={ref} className="relative w-full">
      <button
        type="button"
        onClick={() => {
          setOpen((o) => !o);
          setQuery("");
        }}
        className={`w-full flex items-center justify-between gap-2 text-left border bg-white dark:bg-[#0f111a] text-[#1e293b] dark:text-white focus:outline-none transition-colors px-2.5 pr-2 py-1.5 rounded-lg text-sm
   ${open ? "border-[#4f46e5] ring-2 ring-[#4f46e5]/15" : "border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#c7d2fe] dark:border-[#312e5f] dark:hover:border-[#4f46e5]/50"}`}
      >
        <span className="truncate flex-1 min-w-0">
          {selected && selected.value !== "" ? (
            <span className="flex flex-col leading-tight text-left">
              <span className="text-sm text-[#1e293b] dark:text-white truncate">
                {selected.label}
              </span>
              <span className="text-[10px] text-[#94a3b8] truncate">
                {selected.sub}
              </span>
            </span>
          ) : (
            <span className="text-[#94a3b8] text-sm">ເລືອກພະນັກງານ...</span>
          )}
        </span>
        <ChevronDownIcon
          className={`shrink-0 w-3.5 h-3.5 text-[#94a3b8] mr-0.5 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          className="absolute z-[60] mt-1 left-0 right-0 bg-white dark:bg-[#0f111a] rounded-xl border border-[#deddff] dark:border-[#2d3348] shadow-xl shadow-[#4f46e5]/10 overflow-hidden"
          style={{ minWidth: 220 }}
        >
          <div className="p-2 border-b border-[#f1f5f9] dark:border-[#1e2235]">
            <div className="relative">
              <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3 h-3 text-[#94a3b8]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-7 pr-2.5 py-1.5 rounded-lg bg-[#f8f9fc] dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5]"
                placeholder="ຄົ້ນຫາຊື່ / ຕຳແໜ່ງ..."
              />
            </div>
          </div>
          <div className="max-h-[220px] overflow-y-auto py-1">
            {/* blank option */}
            <button
              type="button"
              onClick={() => {
                onChange("", "", "");
                setOpen(false);
                setQuery("");
              }}
              className={`w-full flex items-center gap-2 px-3 py-1.5 text-sm text-left transition-colors ${value === "" ? "text-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f]" : "text-[#94a3b8] hover:bg-[#f8f9fc] dark:hover:bg-[#16192a]"}`}
            >
              <span className="italic text-xs">— ໃສ່ຊື່ດ້ວຍຕົນເອງ —</span>
              {value === "" && (
                <CheckIcon className="w-3.5 h-3.5 shrink-0 text-[#4f46e5] ml-auto" />
              )}
            </button>
            {filtered.length === 0 ? (
              <p className="text-xs text-[#94a3b8] text-center py-3 ">ບໍ່ພົບ</p>
            ) : (
              filtered.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  onClick={() => {
                    onChange(o.value, o.label, o.sub);
                    setOpen(false);
                    setQuery("");
                  }}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left transition-colors
     ${o.value === value ? "text-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f]" : "text-[#1e293b] dark:text-white hover:bg-[#f8f9fc] dark:hover:bg-[#16192a]"}`}
                >
                  <div className="w-6 h-6 rounded-full bg-[#eef2ff] dark:bg-[#312e5f] flex items-center justify-center text-[10px] font-bold text-[#4f46e5] shrink-0">
                    {o.label.slice(
                      o.label.lastIndexOf(" ") + 1,
                      o.label.lastIndexOf(" ") + 2,
                    ) || o.label[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm truncate leading-tight">{o.label}</p>
                    <p className="text-[10px] text-[#94a3b8] truncate leading-tight">
                      {o.sub}
                    </p>
                  </div>
                  {o.value === value && (
                    <CheckIcon className="w-3.5 h-3.5 shrink-0 text-[#4f46e5]" />
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const t = (e: { lo: string; en: string }, l: "lo" | "en") => e[l];

// Exported so the ຈັດການເທັມເພຼດເອກະສານ page (DocumentTemplatesPage) can tie a
// document layout to the same module vocabulary as an approval workflow.
export const MODULE_OPTIONS = [
  {
    value: "resource_calculation",
    labelLo: "ການຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
    labelEn: "Mineral Resource Fee Calculation",
  },
  {
    value: "quota_request",
    labelLo: "ການຂໍໂຄຕ້າໃໝ່",
    labelEn: "New Quota Request",
  },
  {
    value: "concession_fee",
    labelLo: "ການຄິດໄລ່ຄ່າສຳປະທານ",
    labelEn: "Concession Fee Calculation",
  },
  {
    value: "export_permit",
    labelLo: "ການຂໍໃບອະນຸຍາດສົ່ງອອກ",
    labelEn: "Export Permit",
  },
  {
    value: "royalty_calc",
    labelLo: "ການຄິດໄລ່ຄ່າພາກຫຼວງ",
    labelEn: "Royalty Calculation",
  },
  {
    value: "mining_plan",
    labelLo: "ການສົ່ງແຜນການຂຸດຄົ້ນ",
    labelEn: "Mining Plan Submission",
  },
  {
    value: "inspection",
    labelLo: "ການກວດກາພາກສະໜາມ",
    labelEn: "Field Inspection",
  },
  {
    value: "labor_permit",
    labelLo: "ການຂໍໃບອະນຸຍາດແຮງງານ",
    labelEn: "Labour Permit",
  },
  {
    value: "sales_declaration",
    labelLo: "ໜັງສືແຈ້ງຈຳໜ່າຍແຮ່ທາດ",
    labelEn: "Sales Declaration",
  },
  {
    value: "resource_movement",
    labelLo: "ການຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ",
    labelEn: "Mineral Movement Tracking",
  },
  {
    value: "transport_manifest",
    labelLo: "ໃບກຳກັບການຂົນສົ່ງ",
    labelEn: "Transport Manifest",
  },
  { value: "custom_module", labelLo: "ໂມດູນທົ່ວໄປ", labelEn: "Custom Module" },
];

/**
 * Step-type swatches for the StepTag component on the workflow list
 * preview. Covers both the canonical stepActionType values saved by
 * CreateApprovalWorkflow (APPROVE / VERIFY / CC_RECEIVE / INTEGRATE_API /
 * CONDITION / PAYMENT / CREATE) and the legacy stepType strings
 * (approve / check / acknowledge / integrate_api / condition / review /
 * forward / auto) so tags render correctly regardless of save format.
 */

/** Canonical stepActionType → display meta (matches CreateApprovalWorkflow editor). */
const STEP_ACTION_TYPE_META: Record<
  string,
  { labelLo: string; labelEn: string; color: string }
> = {
  CREATE:        { labelLo: "ຜູ້ຍື່ນ",        labelEn: "Creator",        color: "#2563eb" },
  APPROVE:       { labelLo: "ອະນຸມັດ",        labelEn: "Approve",        color: "#059669" },
  VERIFY:        { labelLo: "ກວດສອບ",         labelEn: "Verify",         color: "#d97706" },
  CC_RECEIVE:    { labelLo: "ຮັບຮູ້",          labelEn: "Acknowledge",    color: "#0891b2" },
  CONDITION:     { labelLo: "ເງື່ອນໄຂ",       labelEn: "Condition",      color: "#7c3aed" },
  INTEGRATE_API: { labelLo: "ເຊື່ອມຕໍ່ API",  labelEn: "Integrate API",  color: "#db2777" },
  PAYMENT:       { labelLo: "ຊຳລະເງິນ",      labelEn: "Payment",        color: "#f59e0b" },
};

const STEP_TYPES = [
  // New stepType values (WFStep.stepType from CreateApprovalWorkflow).
  { value: "creator",       labelLo: "ຜູ້ຍື່ນ",        labelEn: "Creator",        color: "#2563eb" },
  { value: "approve",       labelLo: "ອະນຸມັດ",        labelEn: "Approve",        color: "#059669" },
  { value: "check",         labelLo: "ກວດສອບ",         labelEn: "Verify",         color: "#d97706" },
  { value: "acknowledge",   labelLo: "ຮັບຮູ້",          labelEn: "Acknowledge",    color: "#0891b2" },
  { value: "condition",     labelLo: "ເງື່ອນໄຂ",       labelEn: "Condition",      color: "#7c3aed" },
  { value: "integrate_api", labelLo: "ເຊື່ອມຕໍ່ API",  labelEn: "Integrate API",  color: "#db2777" },
  { value: "payment",       labelLo: "ຊຳລະເງິນ",      labelEn: "Payment",        color: "#f59e0b" },
  { value: "api",           labelLo: "ເຊື່ອມຕໍ່ API",  labelEn: "API",            color: "#d97706" },
  { value: "submit_approve",labelLo: "Submit & Approve",labelEn: "Submit & Approve",color: "#7c3aed" },
  // Legacy values — older seed workflows still render a tag.
  { value: "review",        labelLo: "ກວດສອບ",         labelEn: "Review",         color: "#0891b2" },
  { value: "forward",       labelLo: "ສົ່ງຕໍ່",         labelEn: "Forward",        color: "#7c3aed" },
  { value: "auto",          labelLo: "ອັດຕະໂນມັດ",     labelEn: "Auto",           color: "#d97706" },
];

const DEPT_OPTIONS = [
  "ກົມທໍລະນີ ແລະ ແຮ່ທາດ",
  "ພະແນກຄ່າຊັບພະຍາກອນ",
  "ກະຊວງການເງິນ",
  "TaxRIS (API)",
  "ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ",
  "ກົມລຸ້ມສື",
  "ກົມກວດກາ",
  "ພະແນກວິຊາທຳ",
  "ຫ້ອງການລັດຖະມົນຕີ",
];

const ROLE_OPTIONS = [
  { lo: "ວິຊາການຄິດໄລ່", en: "Technical Analyst" },
  { lo: "ຫົວໜ້າພະແນກ", en: "Section Head" },
  { lo: "ຮອງຫົວໜ້າກົມ", en: "Deputy Director" },
  { lo: "ຫົວໜ້າກົມ", en: "Director General" },
  { lo: "ຮອງລັດຖະມົນຕີ", en: "Vice Minister" },
  { lo: "ລັດຖະມົນຕີ", en: "Minister" },
  { lo: "ວິຊາການ", en: "Technician" },
  { lo: "ເຈົ້າໜ້າທີ", en: "Officer" },
  { lo: "API (TaxRIS)", en: "API (TaxRIS)" },
];

/**
 * Step snapshot of the approving user. Denormalised so detail pages
 * can render `name + position + department` without re-joining
 * /api/system-users on every render.
 */
interface ApproverUserSnapshot {
  name: string;
  email?: string;
  positionName?: string;
  deptName?: string;
  divName?: string;
  ministryName?: string;
}

interface Step {
  id: string;
  name: string;
  /** Legacy fields — older workflows + the resource-calculation stepper
   *  consumer still read these, so keep them optional and mirror new
   *  values into them on save. */
  fromDept?: string;
  toAction?: string;
  approver?: string;
  role?: string;
  /** Legacy step type: kept as "review" / "approve" for back-compat
   *  with code that hasn't been refactored to read `stepType`. */
  type?: string;
  /** Legacy combined deadline in hours. We compute this from
   *  `slaValue * (slaUnit === "day" ? 24 : 1)` on save. */
  deadlineHours?: number;
  staffId?: string;
  /** ── New fields (Apr 2026) ────────────────────────────────── */
  /** system_users.id (string) of the primary approver. Mirrored from
   *  approverUserIds[0] on save for back-compat. */
  approverUserId?: string;
  /** Denormalised snapshot of the primary approver. Mirrored from
   *  approverUsers[0] on save for back-compat. */
  approverUser?: ApproverUserSnapshot;
  /** Multi-approver any-of: any one of these users can approve. */
  approverUserIds?: string[];
  approverUsers?: ApproverUserSnapshot[];
  /**
   * Step kind — drives the editor's secondary fields and the
   * downstream module's runtime behaviour.
   *
   *   acknowledge    → view-only, auto-forwards to next step.
   *   approve        → can approve / reject; SLA timer applies.
   *   api            → server-side step that calls an external HTTP
   *                    endpoint to send / receive data and resolves
   *                    the step automatically with the response.
   *   submit_approve → creator submits and the step resolves as
   *                    approved in one shot (auto-self-approve flow).
   *   creator        → drafts the document; pushes it into the next
   *                    approval step on send.
   */
  stepType?:
    | "acknowledge"
    | "approve"
    | "api"
    | "submit_approve"
    | "creator"
    // System-driven step that completes automatically (e.g. the post-payment
    // OBL certificate + E-Permit movement letter).
    | "auto";
  /** SLA — only meaningful when stepType === "approve". */
  slaUnit?: "hour" | "day";
  slaValue?: number;
  /** ── API-step config (only when stepType === "api") ───────── */
  apiEndpoint?: string;
  apiMethod?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Free-form Authorization header value, e.g. "Bearer xxx". */
  apiAuthHeader?: string;
  /**
   * If true, the approver must apply an OTP-verified e-signature to the
   * generated document before this step can be marked completed.
   */
  requiresSignedDocument?: boolean;
  /**
   * Legacy TaxRIS notice upload flag. Kept only so older workflow definitions
   * can still be read; the active approval flow ignores it.
   */
  requiresCommitmentNotice?: boolean;
}

interface Workflow {
  id: string;
  name: string;
  module: string;
  /**
   * Workflow lifecycle simplified to two states (Apr 2026):
   *   active   → ໃຊ້ງານຢູ່
   *   inactive → ປິດໃຊ້ງານ
   *
   * The legacy "draft" state was removed because the DB only persists
   * a boolean `isActive` — round-tripping a third state lost user
   * intent (active workflows would re-appear as "draft" on reload).
   */
  status: "active" | "inactive";
  steps: Step[];
  updatedAt: string;
}

const mkStep = (): Step => ({
  id: `s_${Date.now()}_${Math.random().toString(36).slice(2)}`,
  name: "",
  // New defaults: approve-style step, 1-day SLA. The legacy mirrors
  // (fromDept / role / type / deadlineHours) are filled on save.
  stepType: "approve",
  slaUnit: "day",
  slaValue: 1,
  approver: "",
  role: ROLE_OPTIONS[0].lo,
  type: "approve",
  deadlineHours: 24,
  fromDept: DEPT_OPTIONS[0],
  toAction: "",
});

const INITIAL: Workflow[] = [
  {
    id: "wf_msd",
    name: "ການແຈ້ງຈຳໜ່າຍແຮ່ທາດ — ຂັ້ນຕອນອະນຸມັດ",
    module: "mineral_sales_declaration",
    status: "active",
    updatedAt: "2026-03-18",
    steps: [
      {
        id: "msd_s1",
        name: "ຮ້ອງຂໍໜັງສືແຈ້ງຈຳໜ່າຍ",
        fromDept: "ບໍລິສັດ (ຜູ້ຮ້ອງຂໍ)",
        toAction: "ສົ່ງຂໍ້ມູນເຂົ້າລະບົບ",
        approver: "ຕາງໜ້າບໍລິສັດ",
        role: "ຜູ້ຍື່ນຄຳຮ້ອງ",
        type: "review",
        deadlineHours: 24,
      },
      {
        id: "msd_s2",
        name: "ຕອບຮັບໜັງສືຮ້ອງຂໍ",
        fromDept: "ຂາເຂົ້າ-ຂາອອກ ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
        toAction: "ຮັບ ແລະ ບັນທຶກໜັງສື",
        approver: "ນ. ດາວວັນ ສຸດທິວົງ",
        role: "ຫົວໜ້າຂາເຂົ້າ-ຂາອອກ",
        type: "review",
        deadlineHours: 8,
      },
      {
        id: "msd_s3",
        name: "ຄົ້ນຄວ້າ ແລະ ກວດສອບ",
        fromDept: "ພະແນກສຳປະທານ ແລະ ຄຸ້ມຄອງສັນຍາ",
        toAction: "ກວດສອບ ແລະ ສົ່ງຕໍ່ອະນຸມັດ",
        approver: "ທ. ສົມພອນ ພົມມາ",
        role: "ຫົວໜ້າພະແນກ",
        type: "review",
        deadlineHours: 24,
      },
      {
        id: "msd_s4",
        name: "ອະນຸມັດ ແລະ ອອກໜັງສືແຈ້ງຈຳໜ່າຍ",
        fromDept: "ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
        toAction: "ອອກໜັງສືແຈ້ງຈຳໜ່າຍ",
        approver: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
        role: "ຫົວໜ້າກົມ",
        type: "approve",
        deadlineHours: 16,
      },
    ],
  },
  {
    id: "wf_rc",
    name: "ການຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ — ຂັ້ນຕອນອະນຸມັດ",
    module: "resource_calculation",
    status: "active",
    updatedAt: "2026-05-11",
    steps: [
      // Step 1 — Creator submits the calculation; the submit generates the
      // ໜັງສືຄິດໄລ່ document.
      {
        id: "rc_s1",
        name: "ສ້າງໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
        fromDept: "ບໍລິສັດ (ຜູ້ຮ້ອງຂໍ)",
        toAction: "ສ້າງໜັງສືຄິດໄລ່ ແລະ ສົ່ງເຂົ້າລະບົບ",
        approver: "ຕາງໜ້າບໍລິສັດ",
        role: "ຜູ້ຍື່ນຄຳຮ້ອງ",
        type: "review",
        stepType: "creator",
        deadlineHours: 24,
      },
      // Steps 2-4 — the ໜັງສືຄິດໄລ່ is OTP e-signed by THREE officials in
      // ascending authority, each filling a distinct signature+stamp column.
      {
        id: "rc_s2",
        name: "ວິຊາການຄິດໄລ່ ເຊັນ OTP ໜັງສືຄິດໄລ່",
        fromDept: "ພະແນກຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
        toAction: "ວິຊາການ ເຊັນ OTP ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
        approver: "ວິຊາການຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
        role: "ວິຊາການຄິດໄລ່",
        type: "approve",
        stepType: "approve",
        requiresSignedDocument: true,
        deadlineHours: 16,
      },
      {
        id: "rc_s3",
        name: "ຫົວໜ້າພະແນກ ກວດສອບ ແລະ ເຊັນ OTP",
        fromDept: "ພະແນກຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
        toAction: "ຫົວໜ້າພະແນກ ກວດສອບ ໜັງສືຄິດໄລ່ ແລະ ເຊັນ OTP",
        approver: "ຫົວໜ້າພະແນກຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
        role: "ຫົວໜ້າພະແນກ",
        type: "approve",
        stepType: "approve",
        requiresSignedDocument: true,
        deadlineHours: 16,
      },
      {
        id: "rc_s4",
        name: "ຫົວໜ້າກົມ ອອກ ໜັງສືຄິດໄລ່ (ເຊັນ OTP)",
        fromDept: "ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ",
        toAction: "ອອກໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ",
        approver: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
        role: "ຫົວໜ້າກົມ",
        type: "approve",
        stepType: "approve",
        requiresSignedDocument: true,
        deadlineHours: 16,
      },
      // Step 5 — TaxRIS QR payment. Auto-advances once paid.
      {
        id: "rc_s5",
        name: "ອອກ QR Code ແຈ້ງມອບ ແລະ ຊຳລະ",
        fromDept: "ກົມສ່ວຍສາອາກອນ (TaxRIS)",
        toAction: "ອອກ QR Code ແຈ້ງມອບ ແລະ ຊຳລະ",
        approver: "TaxRIS API",
        role: "API (TaxRIS)",
        type: "auto",
        stepType: "api",
        deadlineHours: 24,
      },
      // Steps 6-7 — after payment, the OBL certificate and E-Permit movement
      // letter auto-approve (director's e-signature applied automatically).
      {
        id: "rc_s6",
        name: "ໃບຢັ້ງຢືນການມອບພັນທະ (ອັດຕະໂນມັດ)",
        fromDept: "ລະບົບ MTS",
        toAction: "ໃບຢັ້ງຢືນການມອບພັນທະ",
        approver: "ລະບົບ MTS",
        role: "ລະບົບ (ອັດຕະໂນມັດ)",
        type: "auto",
        stepType: "auto",
        deadlineHours: 1,
      },
      {
        id: "rc_s7",
        name: "ອອກໜັງສືເຄື່ອນຍ້າຍແຮ່ທາດ (ອັດຕະໂນມັດ)",
        fromDept: "ລະບົບ MTS",
        toAction: "ອອກໜັງສືເຄື່ອນຍ້າຍແຮ່ທາດ",
        approver: "ລະບົບ MTS",
        role: "ລະບົບ (ອັດຕະໂນມັດ)",
        type: "auto",
        stepType: "auto",
        deadlineHours: 1,
      },
    ],
  },
  {
    id: "wf_1",
    name: "ໂຄຕ້າສົ່ງອອກ — ຂັ້ນຕອນອະນຸມັດ",
    module: "quota_request",
    status: "active",
    updatedAt: "2026-03-10",
    steps: [
      {
        id: "s1",
        name: "ຮັບເອກະສານ",
        fromDept: "ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ",
        toAction: "ພະແນກຮັບເອກະສານ",
        approver: "ທ. ສົມພອນ ແທ້ວ ມະ",
        role: "ຫົວໜ້າພະແນກ",
        type: "review",
        deadlineHours: 8,
      },
      {
        id: "s2",
        name: "ກວດວິຊາທຳ",
        fromDept: "ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ",
        toAction: "ພະແນກວິຊາທຳ",
        approver: "ທ. ບຸນ ມີ ພຳ",
        role: "ວິດຸ",
        type: "review",
        deadlineHours: 24,
      },
      {
        id: "s3",
        name: "ອະນຸມັດຊັ້ນກົມ",
        fromDept: "ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ",
        toAction: "ຫົວໜ້າກົມ",
        approver: "ທ. ດ. ວິໄລ ສີ",
        role: "ຫົວໜ້າກົມ",
        type: "approve",
        deadlineHours: 16,
      },
      {
        id: "s4",
        name: "ກວດກາກົມລຸ້ມ",
        fromDept: "ກະຊວງການງິນ",
        toAction: "ກົມລຸ້ມສື",
        approver: "ທ. ຖ. ສຸ",
        role: "ຮອງຫົວໜ້າກົມ",
        type: "review",
        deadlineHours: 24,
      },
      {
        id: "s5",
        name: "ຮອງລັດຖະມົນຕີ",
        fromDept: "ກະຊວງການງິນ",
        toAction: "ຮອງລັດຖະມົນຕີ",
        approver: "",
        role: "ຮອງລັດຖະມົນຕີ",
        type: "approve",
        deadlineHours: 48,
      },
      {
        id: "s6",
        name: "ອອກໃບ",
        fromDept: "ກະຊວງການງິນ",
        toAction: "ອານຸມັດ & ອອກໃບ",
        approver: "",
        role: "ລັດຖະມົນຕີ",
        type: "approve",
        deadlineHours: 24,
      },
    ],
  },
  {
    id: "wf_2",
    name: "ຄ່າພາກຫຼວງ — ອະນຸມັດ",
    module: "royalty_calc",
    status: "active",
    updatedAt: "2026-03-01",
    steps: [
      {
        id: "s7",
        name: "ກວດສອບການຄຳນວນ",
        fromDept: "ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ",
        toAction: "ພະແນກການງິນ",
        approver: "",
        role: "ຫົວໜ້າພະແນກ",
        type: "review",
        deadlineHours: 24,
      },
      {
        id: "s8",
        name: "ອະນຸມັດ",
        fromDept: "ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ",
        toAction: "ຫົວໜ້າກົມ",
        approver: "",
        role: "ຫົວໜ້າກົມ",
        type: "approve",
        deadlineHours: 16,
      },
    ],
  },
  {
    id: "wf_3",
    name: "ແຜນການຂຸດຄົ້ນ — ກວດສອບ",
    module: "mining_plan",
    status: "inactive",
    updatedAt: "2026-02-20",
    steps: [
      {
        id: "s9",
        name: "ຮັບເອກະສານ",
        fromDept: "ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ",
        toAction: "ພະແນກຮັບ",
        approver: "",
        role: "ຫົວໜ້າພະແນກ",
        type: "review",
        deadlineHours: 8,
      },
      {
        id: "s10",
        name: "ກວດວິຊາທຳ",
        fromDept: "ກົມທໍ່ຮ່ວງ ແລະ ຊຸ່ດຊ",
        toAction: "ພະແນກວິຊາທຳ",
        approver: "",
        role: "ວິດຸ",
        type: "review",
        deadlineHours: 48,
      },
    ],
  },
  {
    // AI-264 — 5-step mineral quality-inspection flow. Company files a
    // request + appointment (Step 1) → Dept. of Geology & Mines confirms
    // the appointment (Step 2) → files the quality report which generates
    // a payment QR (Step 3) → company pays via QR (Step 4) → the dept
    // issues ໜັງສືແຈ້ງຈຳໜ່າຍ with an auto e-signature (Step 5).
    id: "wf_mqc",
    name: "ຂັ້ນຕອນການກວດຄຸນນະພາບແຮ່ທາດ",
    module: "mineral_quality_control",
    status: "active",
    updatedAt: "2026-07-14",
    steps: [
      {
        id: "mqc_s1",
        name: "ບໍລິສັດ ຂໍກວດຄຸນນະພາບ ແລະ ນັດໝາຍ",
        fromDept: "ບໍລິສັດ (ຜູ້ຮ້ອງຂໍ)",
        toAction: "ສ້າງຄຳຂໍກວດຄຸນນະພາບ ແລະ ສົ່ງຫາ ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່",
        approver: "ຕາງໜ້າບໍລິສັດ",
        role: "ຜູ້ຍື່ນຄຳຮ້ອງ",
        type: "review",
        stepType: "creator",
        deadlineHours: 24,
      },
      {
        id: "mqc_s2",
        name: "ຕອບຮັບການນັດໝາຍ",
        fromDept: "ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່",
        toAction: "ຕອບຮັບ / ປະຕິເສດ / ຂໍປ່ຽນເວລານັດໝາຍ ແລ້ວລົງກວດຕົວຈິງ",
        approver: "ພະນັກງານກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່",
        role: "ຜູ້ຮັບຜິດຊອບການກວດ",
        type: "approve",
        stepType: "approve",
        slaUnit: "day",
        slaValue: 2,
        deadlineHours: 48,
      },
      {
        id: "mqc_s3",
        name: "ສົ່ງຂໍ້ມູນລາຍງານຄຸນນະພາບແຮ່ທາດ ແລະ ອອກ QR ຊຳລະ",
        fromDept: "ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່",
        toAction: "ບັນທຶກ ຄຸນນະພາບ / ຂະໜາດ / ຄວາມຊຸ່ມ ແລ້ວລະບົບອອກ QR Code ຊຳລະເງິນ",
        approver: "ພະນັກງານກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່",
        role: "ຜູ້ບັນທຶກຜົນກວດ",
        type: "approve",
        stepType: "approve",
        slaUnit: "day",
        slaValue: 1,
        deadlineHours: 24,
      },
      {
        id: "mqc_s4",
        name: "ບໍລິສັດ ສະແກນ QR ຊຳລະຄ່າກວດຄຸນນະພາບ",
        fromDept: "ບໍລິສັດ (ຜູ້ຮ້ອງຂໍ)",
        toAction: "ສະແກນ QR Code ຊຳລະເງິນ — ຜົນຊຳລະສົ່ງກັບຫາ ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່",
        approver: "TaxRIS / Payment Gateway",
        role: "API (ຊຳລະເງິນ)",
        type: "auto",
        stepType: "api",
        deadlineHours: 24,
      },
      {
        id: "mqc_s5",
        name: "ອອກ ໜັງສືແຈ້ງຈຳໜ່າຍ ແລະ ລົງລາຍເຊັນອັດຕະໂນມັດ",
        fromDept: "ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່",
        toAction: "ອອກ ໜັງສືແຈ້ງຈຳໜ່າຍແຮ່ທາດ ພ້ອມລົງລາຍເຊັນ OTP ອັດຕະໂນມັດ",
        approver: "ຫົວໜ້າກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່",
        role: "ຫົວໜ້າກົມ",
        type: "approve",
        stepType: "approve",
        requiresSignedDocument: true,
        slaUnit: "day",
        slaValue: 1,
        deadlineHours: 24,
      },
    ],
  },
];

function StepTag({
  type,
  actionType,
  lang,
}: {
  type?: string;
  actionType?: string;
  lang: "lo" | "en";
}) {
  // Prefer stepActionType (canonical, set by CreateApprovalWorkflow editor),
  // then fall back to stepType / legacy type string.
  const opt =
    (actionType ? STEP_ACTION_TYPE_META[actionType] : undefined) ??
    STEP_TYPES.find((s) => s.value === type) ??
    STEP_TYPES[0];
  return (
    <span
      className="px-2 py-0.5 rounded-full text-[10px] font-bold"
      style={{ background: opt.color + "20", color: opt.color }}
    >
      {lang === "lo" ? opt.labelLo : opt.labelEn}
    </span>
  );
}

function WFStatus({
  status,
  lang,
}: {
  status: Workflow["status"];
  lang: "lo" | "en";
}) {
  const map: Record<
    Workflow["status"],
    { lo: string; en: string; cls: string }
  > = {
    active: {
      lo: "ໃຊ້ງານຢູ່",
      en: "Active",
      cls: "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800",
    },
    inactive: {
      lo: "ປິດໃຊ້ງານ",
      en: "Inactive",
      cls: "bg-gray-50 dark:bg-gray-800/40 text-gray-500 dark:text-gray-400 border-gray-200 dark:border-gray-700",
    },
  };
  // Defensive — DB can return statuses outside the typed union (e.g.
  // legacy "draft" rows). Fall back to "inactive" instead of crashing.
  const m = map[status] ?? map.inactive;
  return (
    <span
      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${m.cls}`}
    >
      {lang === "lo" ? m.lo : m.en}
    </span>
  );
}

/* ─── DB ↔ Frontend shape mapping ──────────────────────────────────────── */
// DB stores: { id (serial), moduleId, nameLao, nameEn, steps, isActive, updatedAt }
// Frontend uses: { id (string "wf_<n>"), name, module, status, steps, updatedAt }
function dbRowToWorkflow(r: any): Workflow {
  return {
    id: `wf_${r.id}`,
    name: r.nameLao || r.nameEn || "",
    module: r.moduleId || "custom_module",
    status: r.isActive ? "active" : "inactive",
    steps: Array.isArray(r.steps) ? r.steps : [],
    updatedAt: ((r.updatedAt || r.createdAt) ?? "").toString().slice(0, 10),
  };
}
function workflowToDbRow(wf: Partial<Workflow>) {
  return {
    moduleId: wf.module || "custom_module",
    nameLao: wf.name || "",
    nameEn: wf.name || "",
    steps: wf.steps ?? [],
    isActive: wf.status === "active",
  };
}
function extractDbId(workflowId: string): number | null {
  const m = /^wf_(\d+)$/.exec(workflowId);
  return m ? Number(m[1]) : null;
}

/** Sync report shape returned by the API */
interface PermissionSyncIssue {
  stepIndex: number;
  stepId?: string;
  staffId: string | null;
  approverName: string | null;
  roleName: string | null;
  missing: { route: string; missingActions: string[] }[];
}
interface PermissionSyncReport {
  workflowId: number;
  moduleId: string;
  required: { route: string; actions: string[] }[];
  issues: PermissionSyncIssue[];
  rolesPatched: string[];
  granted: boolean;
}

export function ApprovalWorkflowPage() {
  const { language } = useLanguage();
  const lang = language as "lo" | "en";
  const queryClient = useQueryClient();

  /* ─── API state ──────────────────────────────────────────────────────── */
  const {
    data: workflows = [],
    isLoading: workflowsLoading,
    error: workflowsError,
  } = useQuery<Workflow[]>({
    queryKey: ["/api/approval-workflows"],
    queryFn: async () => {
      // No try/catch wrapper around the outer fetch: let TanStack Query mark
      // the query as `error` on network/HTTP failure so consumers can surface
      // a banner instead of silently overwriting real data with INITIAL.
      const res = await fetch("/api/approval-workflows", {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      // API returns { status, data } — unwrap to the array (tolerate a bare
      // array too, in case the shape changes).
      const json = await res.json();
      const dbRows: any[] = Array.isArray(json) ? json : (json?.data ?? []);
      const mapped = dbRows.map(dbRowToWorkflow);

      // One-shot migration: API empty + localStorage data → push it up.
      // The migration "success" flag is set ONLY when every POST resolves.
      // Any rejection leaves the flag unset so the next page load retries.
      if (
        mapped.length === 0 &&
        !localStorage.getItem("mts_approval_workflows_migrated") // allowed: one-time legacy cleanup — migration flag
      ) {
        const local = localStorage.getItem("mts_approval_workflows"); // allowed: one-time legacy cleanup
        if (local) {
          try {
            const localData = JSON.parse(local) as Workflow[];
            if (Array.isArray(localData) && localData.length > 0) {
              const settled = await Promise.allSettled(
                localData.map((wf) =>
                  fetch("/api/approval-workflows", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    credentials: "include",
                    body: JSON.stringify(workflowToDbRow(wf)),
                  }).then((r) => {
                    if (!r.ok) throw new Error(`HTTP ${r.status}`);
                    return r;
                  }),
                ),
              );
              const rejected = settled.filter(
                (s) => s.status === "rejected",
              );
              if (rejected.length === 0) {
                localStorage.setItem( // allowed: one-time legacy cleanup — migration flag for approval workflows
                  "mts_approval_workflows_migrated",
                  "1",
                );
              } else {
                console.warn(
                  "[ApprovalWorkflow] migration: some workflows failed to upload — will retry on next load",
                  rejected.map((r) =>
                    r.status === "rejected" ? r.reason : null,
                  ),
                );
              }
              const res2 = await fetch("/api/approval-workflows", {
                credentials: "include",
              });
              if (res2.ok) {
                const json2 = await res2.json();
                const refetched: any[] = Array.isArray(json2)
                  ? json2
                  : (json2?.data ?? []);
                return refetched.map(dbRowToWorkflow);
              }
            }
          } catch (err) {
            console.warn(
              "[ApprovalWorkflow] migration from localStorage failed",
              err,
            );
          }
        }
      }
      return mapped;
    },
    staleTime: 30_000,
  });

  /* ─── Role permissions cache (for inline warnings) ────────────────────── */
  const { data: rolePermissions = [] } = useQuery<any[]>({
    queryKey: ["/api/role-permissions"],
    queryFn: async () => {
      const res = await fetch("/api/role-permissions", {
        credentials: "include",
      });
      if (!res.ok) return [];
      return res.json();
    },
    staleTime: 30_000,
  });

  /* ─── Lookup: system_users for staffId → role mapping ─────────────────── */
  const { data: systemUsers = [] } = useQuery<any[]>({
    queryKey: ["/api/system-users"],
    queryFn: async () => {
      const res = await fetch("/api/system-users", { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    staleTime: 30_000,
  });

  /* ─── Mutations ──────────────────────────────────────────────────────── */
  const upsertMutation = useMutation<
    any,
    Error,
    { wf: Workflow; isEdit: boolean; autoGrant: boolean }
  >({
    mutationFn: async ({ wf, isEdit, autoGrant }) => {
      const dbId = isEdit ? extractDbId(wf.id) : null;
      const body: any = {
        ...workflowToDbRow(wf),
        autoGrantPermissions: autoGrant,
      };
      const res = await fetch(
        dbId !== null
          ? `/api/approval-workflows/${dbId}`
          : `/api/approval-workflows`,
        {
          method: dbId !== null ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(body),
        },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/approval-workflows"],
      });
      queryClient.invalidateQueries({ queryKey: ["/api/role-permissions"] });
    },
  });

  const deleteMutation = useMutation<void, Error, string>({
    mutationFn: async (workflowId: string) => {
      const dbId = extractDbId(workflowId);
      if (dbId === null) return; // local-only id, nothing to delete in DB
      const res = await fetch(`/api/approval-workflows/${dbId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/approval-workflows"],
      });
    },
  });

  const grantSyncMutation = useMutation<
    PermissionSyncReport,
    Error,
    number
  >({
    mutationFn: async (dbId: number) => {
      const res = await fetch(
        `/api/approval-workflows/${dbId}/sync-permissions`,
        {
          method: "POST",
          credentials: "include",
        },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["/api/role-permissions"] });
      // Sync the cached permissions in localStorage so guards update live
      await forceConfigSync().catch(() => {});
    },
  });

  const [orgData, setOrgData] = useState<{
    staff: any[];
    positions: any[];
    departments: any[];
    divisions: any[];
    ministries: any[];
  }>({
    staff: [],
    positions: [],
    departments: [],
    divisions: [],
    ministries: [],
  });

  useEffect(() => {
    let cancelled = false;
    fetch("/api/organization", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        setOrgData({
          staff: d.staff ?? [],
          positions: d.positions ?? [],
          departments: d.departments ?? [],
          divisions: d.divisions ?? [],
          ministries: d.ministries ?? [],
        });
      })
      .catch((err) => {
        if (cancelled) return;
        console.error("Failed to load organization data", err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const staffOptions = useMemo(
    () =>
      orgData.staff.map((stf) => {
        const pos = orgData.positions.find((p) => p.id === stf.positionId);
        const dept = orgData.departments.find((d) => d.id === stf.departmentId);
        const div = orgData.divisions.find((d) => d.id === stf.divisionId);
        return {
          value: stf.id,
          label: `${stf.firstName} ${stf.lastName}`,
          sub: `${pos?.nameLao ?? ""}${dept ? " | " + dept.nameLao : ""}${div ? " | " + div.nameLao : ""}`,
          positionName: pos?.nameLao ?? "",
          deptName: dept?.nameLao ?? "",
        };
      }),
    [orgData],
  );

  /* ─── System-users picker source ─────────────────────────────────
   * Reuses the existing `systemUsers` query (declared above for the
   * staff→role mapping). Each option joins the system-user back to
   * orgData.staff via `staff_id` so we can show position + department
   * in the readout below the picker. */

  /** Picker rows for the approver search box: one row per system user.
   *  Each row carries everything we need to denormalise into the step
   *  snapshot when the user clicks it. */
  const userOptions = useMemo(() => {
    return systemUsers
      .map((u: any) => {
        const staffId = u.staff_id ?? u.staffId ?? null;
        const stf = staffId
          ? orgData.staff.find((s) => s.id === staffId)
          : null;
        const pos = stf
          ? orgData.positions.find((p) => p.id === stf.positionId)
          : null;
        const dept = stf
          ? orgData.departments.find(
              (d) =>
                d.id === (stf.orgDepartmentId || stf.departmentId),
            )
          : null;
        const div = stf
          ? orgData.divisions.find(
              (d) => d.id === (stf.orgDivisionId || stf.divisionId),
            )
          : null;
        const min =
          stf && stf.orgMinistryId
            ? orgData.ministries.find((m) => m.id === stf.orgMinistryId)
            : null;
        const displayName: string =
          u.name ||
          u.staff_name ||
          u.employee_name ||
          u.email ||
          "Unnamed user";
        const subParts = [
          pos?.nameLao,
          dept?.nameLao,
          div?.nameLao,
        ].filter(Boolean);
        return {
          value: String(u.id),
          label: displayName,
          sub: subParts.length
            ? subParts.join(" · ")
            : u.email || "—",
          email: u.email || "",
          positionName: pos?.nameLao ?? "",
          deptName: dept?.nameLao ?? "",
          divName: div?.nameLao ?? "",
          ministryName: min?.nameLao ?? "",
        };
      })
      .filter((o) => !!o.label);
  }, [systemUsers, orgData]);

  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [form, setForm] = useState<Partial<Workflow>>({});
  const [syncReport, setSyncReport] = useState<PermissionSyncReport | null>(
    null,
  );

  // ── Inbox mode state ─────────────────────────────────────────────────
  // Inbox lives on /approval-management now — this page is the workflow
  // template editor. Default to templates; the "ກວດສອບຄຳຮ້ອງ" button
  // navigates to the dedicated approval inbox instead of toggling.
  const [pageMode, setPageMode] = useState<"inbox" | "templates">(
    "templates",
  );
  const [, setLocation] = useLocation();
  const [inboxFilter, setInboxFilter] = useState<
    "all" | "quota_plan" | "quota_sale"
  >("all");
  const [reviewTarget, setReviewTarget] = useState<{
    request: any;
    history: any[];
  } | null>(null);
  const [reviewComment, setReviewComment] = useState<string>("");
  const [reviewBusy, setReviewBusy] = useState<boolean>(false);
  // Abort controller for the in-flight review request. ESC during the
  // request used to close the drawer but leave the fetch running; the
  // toast then fired against a stale drawer. The controller lets us
  // cancel the fetch on unmount and ignore stale responses.
  const reviewAbortRef = useRef<AbortController | null>(null);
  useEffect(() => {
    return () => {
      reviewAbortRef.current?.abort();
    };
  }, []);
  const { toast } = useToast();

  // Success path shared by the plain (no e-signature) approve/reject/revision
  // flow AND the OTP-gated flow — the latter's POST /api/approvals/approve
  // already performed the review server-side, so onApproved just needs to
  // do the same UI cleanup submitReview does after a successful call.
  const finishReviewSuccess = (action: "approve" | "reject" | "request_revision") => {
    const req = reviewTarget?.request;
    toast({
      variant: "success",
      title:
        action === "approve"
          ? lang === "lo"
            ? "ອະນຸມັດສຳເລັດ"
            : "Approved"
          : action === "reject"
            ? lang === "lo"
              ? "ປະຕິເສດສຳເລັດ"
              : "Rejected"
            : lang === "lo"
              ? "ສົ່ງກັບແກ້ໄຂ"
              : "Sent back for revision",
      description: `${req?.companyName || "—"} · ${req?.mineralType || "—"}`,
    });
    queryClient.invalidateQueries({ queryKey: ["/api/quota-requests/inbox"] });
    queryClient.invalidateQueries({ queryKey: ["/api/quota-summary"] });
    queryClient.invalidateQueries({ queryKey: ["/api/approval-workflows"] });
    queryClient.invalidateQueries({ queryKey: ["/api/role-permissions"] });
    setReviewTarget(null);
    setReviewComment("");
  };

  const { openOtp, otpDialogProps } = useApprovalSignoff(() => {
    finishReviewSuccess("approve");
  });

  const {
    data: inboxRequests = [],
    isLoading: inboxLoading,
    error: inboxError,
  } = useQuery<any[]>({
    queryKey: ["/api/quota-requests/inbox", inboxFilter],
    queryFn: async () => {
      const q = inboxFilter === "all" ? "" : `?type=${inboxFilter}`;
      const res = await fetch(`/api/quota-requests/inbox${q}`, {
        credentials: "include",
      });
      // Throw on !ok so an outage surfaces as a query error instead of
      // looking like a legitimately empty inbox.
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      return Array.isArray(json) ? json : (json.data ?? []);
    },
    staleTime: 15_000,
    refetchInterval: 30_000,
  });

  const submitReview = async (
    action: "approve" | "reject" | "request_revision",
  ) => {
    if (!reviewTarget?.request) return;
    // Cancel any previous in-flight review (defensive — buttons are
    // disabled while busy, but unmount mid-request still hits here).
    reviewAbortRef.current?.abort();
    const ctrl = new AbortController();
    reviewAbortRef.current = ctrl;
    setReviewBusy(true);
    try {
      const req = reviewTarget.request;
      const res = await fetch(`/api/quota-requests/${req.id}/review`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          comment: reviewComment.trim() || undefined,
          type: req._recordType || "quota_plan",
        }),
        signal: ctrl.signal,
      });
      if (ctrl.signal.aborted) return;
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || `HTTP ${res.status}`);
      }
      finishReviewSuccess(action);
    } catch (e: any) {
      if (e?.name === "AbortError" || ctrl.signal.aborted) return;
      toast({
        variant: "error",
        title: lang === "lo" ? "ດຳເນີນການລົ້ມເຫຼວ" : "Failed",
        description: e?.message,
      });
    } finally {
      if (!ctrl.signal.aborted) setReviewBusy(false);
    }
  };

  // Fetch detail + history when a request is selected for review.
  // We always refetch when id OR record type changes — different record
  // types can share the same id, and short-circuiting on existing history
  // means a re-opened review never sees fresh data.
  useEffect(() => {
    if (!reviewTarget?.request?.id) return;
    const id = reviewTarget.request.id;
    const type = reviewTarget.request._recordType || "quota_plan";
    fetch(`/api/quota-requests/${id}?type=${type}`, {
      credentials: "include",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j) return;
        setReviewTarget((cur) => {
          if (!cur) return cur;
          // Preserve _recordType + _workflow on the refetched record
          // (the raw DB row doesn't have those — they're inbox-only).
          const merged = j.data
            ? {
                ...j.data,
                _recordType: cur.request._recordType,
                _workflow: cur.request._workflow,
              }
            : cur.request;
          return { request: merged, history: j.history ?? [] };
        });
      })
      .catch(() => {});
  }, [reviewTarget?.request?.id, reviewTarget?.request?._recordType]);
  const [savingState, setSavingState] = useState<
    "idle" | "saving" | "granting"
  >("idle");

  /* ─── Per-step missing-permissions live check ───────────────────────── */
  const stepMissingByIdx = useMemo(() => {
    const out: Record<number, MissingPermission[]> = {};
    const required = getRequiredPermissionsForWorkflow(form.module ?? "");
    if (required.length === 0 || !form.steps) return out;

    form.steps.forEach((step, idx) => {
      // Resolve every approver's role (multi-approver any-of) and report a
      // step as missing access if ANY approver's role lacks the permission.
      const approverIds =
        step.approverUserIds && step.approverUserIds.length > 0
          ? step.approverUserIds
          : step.approverUserId
            ? [step.approverUserId]
            : [];

      const roleKeys = new Set<string>();
      for (const id of approverIds) {
        const u = systemUsers.find((su: any) => String(su.id) === id);
        if (u?.role) roleKeys.add(String(u.role));
      }
      if (roleKeys.size === 0 && step.staffId) {
        const u = systemUsers.find(
          (su: any) => String(su.staff_id) === step.staffId,
        );
        if (u?.role) roleKeys.add(String(u.role));
      }
      if (roleKeys.size === 0 && step.role) roleKeys.add(step.role);
      if (roleKeys.size === 0) return;

      // Aggregate missing actions across every distinct role on this step.
      const aggregated = new Map<string, Set<MissingPermission["missingActions"][number]>>();
      for (const roleKey of roleKeys) {
        const role = rolePermissions.find(
          (r: any) =>
            r.roleName === roleKey ||
            r.displayNameLao === roleKey ||
            r.displayNameEn === roleKey,
        );
        const menuAccess = role?.menuAccess ?? null;
        const missing = diffMenuAccessAgainstRequired(menuAccess, required);
        for (const m of missing) {
          if (!aggregated.has(m.route)) aggregated.set(m.route, new Set());
          for (const a of m.missingActions) aggregated.get(m.route)!.add(a);
        }
      }

      const merged: MissingPermission[] = [];
      for (const [route, actions] of aggregated) {
        merged.push({ route, missingActions: Array.from(actions) });
      }
      if (merged.length > 0) out[idx] = merged;
    });
    return out;
  }, [form.steps, form.module, systemUsers, rolePermissions]);

  const moduleLabel = (val: string) => {
    const m = MODULE_OPTIONS.find((o) => o.value === val);
    return m ? (lang === "lo" ? m.labelLo : m.labelEn) : val;
  };

  const openCreate = () => {
    setEditId(null);
    setForm({
      name: "",
      module: "quota_request",
      // Default new workflows to "active" — the user's intent on
      // create is almost always "this should run now". They can flip
      // to inactive explicitly in the picker.
      status: "active",
      steps: [mkStep()],
    });
    setShowForm(true);
  };

  const openEdit = (wf: Workflow) => {
    // Edit opens the full-page builder (ported Public-Works design) so create
    // and edit share one rich page.
    setLocation(`/approval-workflow/create?id=${encodeURIComponent(wf.id)}`);
  };

  const openDuplicate = (wf: Workflow) => {
    setEditId(null);
    setForm({
      ...wf,
      id: undefined,
      name: wf.name + (lang === "lo" ? " (ສຳເນົາ)" : " (Copy)"),
      // Duplicates start inactive — the original is presumably already
      // running and we don't want two live workflows on the same
      // module at the same time.
      status: "inactive",
      steps: wf.steps.map((s) => ({ ...s, id: mkStep().id })),
    });
    setShowForm(true);
  };

  const saveForm = async () => {
    if (!form.name?.trim() || !form.module) return;
    setSavingState("saving");
    try {
      const wf: Workflow = {
        id: editId ?? `local_${Date.now()}`,
        name: form.name!,
        module: form.module!,
        status: (form.status ?? "active") as Workflow["status"],
        steps: form.steps ?? [],
        updatedAt: new Date().toISOString().slice(0, 10),
      };
      const result = await upsertMutation.mutateAsync({
        wf,
        isEdit: Boolean(editId),
        autoGrant: false,
      });

      // The API response includes `permissionSync` — surface it if there are issues
      const sync: PermissionSyncReport | null = result?.permissionSync ?? null;
      if (sync && sync.issues && sync.issues.length > 0) {
        // Patch in the resulting db id so granting works for newly created flows
        setSyncReport({ ...sync, workflowId: result.id });
        setShowForm(false);
      } else {
        setShowForm(false);
      }
    } catch (err: any) {
      console.error("Save failed", err);
      toast({
        variant: "error",
        title:
          lang === "lo"
            ? "ບັນທຶກບໍ່ສຳເລັດ"
            : "Save failed",
        description:
          err?.message ||
          (lang === "lo"
            ? "ກວດສອບການເຊື່ອມຕໍ່"
            : "Check connection"),
      });
    } finally {
      setSavingState("idle");
    }
  };

  const handleGrantAll = async () => {
    if (!syncReport) return;
    setSavingState("granting");
    try {
      await grantSyncMutation.mutateAsync(syncReport.workflowId);
      setSyncReport(null);
    } catch (err: any) {
      console.error("Grant failed", err);
      toast({
        variant: "error",
        title:
          lang === "lo"
            ? "ການມອບສິດບໍ່ສຳເລັດ"
            : "Failed to grant permissions",
        description: err?.message,
      });
    } finally {
      setSavingState("idle");
    }
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteMutation.mutateAsync(deleteId);
    } catch (err) {
      console.error("Delete failed", err);
    }
    setDeleteId(null);
  };

  const updateStep = (idx: number, key: keyof Step, val: string | number) =>
    setForm((p) => ({
      ...p,
      steps: (p.steps ?? []).map((s, i) =>
        i === idx ? { ...s, [key]: val } : s,
      ),
    }));

  const moveStep = (from: number, to: number) => {
    const steps = [...(form.steps ?? [])];
    const [m] = steps.splice(from, 1);
    steps.splice(to, 0, m);
    setForm((p) => ({ ...p, steps }));
  };

  // Per-card collapse — cards start expanded; clicking the chevron (or the
  // header) folds the steps preview away.
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(new Set());
  const toggleCollapsed = (id: string) =>
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const filtered = workflows.filter(
    (w) =>
      normalizeSearchText(w.name).includes(normalizeSearchText(search)) ||
      normalizeSearchText(moduleLabel(w.module)).includes(normalizeSearchText(search)),
  );

  const stats = [
    {
      label: { lo: "Workflow ທັງໝົດ", en: "Total Workflows" },
      val: workflows.length,
      color: "#4f46e5",
    },
    {
      label: { lo: "ໃຊ້ງານຢູ່", en: "Active" },
      val: workflows.filter((w) => w.status === "active").length,
      color: "#059669",
    },
    {
      label: { lo: "ປິດໃຊ້ງານ", en: "Inactive" },
      val: workflows.filter((w) => w.status !== "active").length,
      color: "#64748b",
    },
  ];

  // Inbox pending counts (split by record type)
  const inboxPlanCount = inboxRequests.filter(
    (r: any) => r._recordType === "quota_plan",
  ).length;
  const inboxSaleCount = inboxRequests.filter(
    (r: any) => r._recordType === "quota_sale",
  ).length;
  const inboxVisible =
    inboxFilter === "all"
      ? inboxRequests
      : inboxRequests.filter((r: any) => r._recordType === inboxFilter);

  return (
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0d0f1c] px-4 sm:px-6 py-6 pt-[80px]">
      {/* ── Header ── */}
      <div className="mb-6">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <GitBranchIcon className="w-5 h-5 text-[#4f46e5]" />
              <h1 className="text-[22px] font-bold text-[#1e293b] dark:text-white ">
                {lang === "lo"
                  ? "ຈັດການ Approval Workflow"
                  : "Approval Workflow Management"}
              </h1>
            </div>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] ">
              {lang === "lo"
                ? "ກວດສອບຄຳຮ້ອງທີ່ລໍຖ້າ ແລະ ຈັດການຂັ້ນຕອນການອະນຸມັດ"
                : "Review pending requests and configure approval steps"}
            </p>
          </div>
          {pageMode === "templates" && (
            <button
              onClick={() => setLocation("/approval-workflow/create")}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold transition-colors shadow-sm"
            >
              <PlusIcon className="w-4 h-4" />
              {lang === "lo" ? "ສ້າງ Workflow ໃໝ່" : "New Workflow"}
            </button>
          )}
        </div>

        {/* Stats — only in template mode */}
        {pageMode === "templates" && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5">
            {stats.map((s, i) => (
              <div
                key={i}
                className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl px-4 py-3"
              >
                <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] ">
                  {t(s.label, lang)}
                </p>
                <p
                  className="text-2xl font-bold mt-0.5"
                  style={{ color: s.color }}
                >
                  {s.val}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Stats — inbox mode */}
        {pageMode === "inbox" && (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-5">
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl px-4 py-3">
              <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                {lang === "lo" ? "ລໍຖ້າທັງໝົດ" : "Total Pending"}
              </p>
              <p className="text-2xl font-bold mt-0.5 text-[#4f46e5]">
                {inboxRequests.length}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl px-4 py-3">
              <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] flex items-center gap-1">
                <PackageIcon className="w-3 h-3" />
                {lang === "lo" ? "ແຜນປະຈຳປີ" : "Annual Plans"}
              </p>
              <p className="text-2xl font-bold mt-0.5 text-amber-500">
                {formatNumber(inboxPlanCount)}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl px-4 py-3">
              <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] flex items-center gap-1">
                <TrendingUpIcon className="w-3 h-3" />
                {lang === "lo" ? "ແຜນຈຳໜ່າຍ" : "Sales Plans"}
              </p>
              <p className="text-2xl font-bold mt-0.5 text-emerald-600">
                {formatNumber(inboxSaleCount)}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ───── INBOX MODE ───── */}
      {pageMode === "inbox" && (
        <div className="mb-6">
          {/* Filter tabs */}
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            {(
              ["all", "quota_plan", "quota_sale"] as const
            ).map((f) => (
              <button
                key={f}
                onClick={() => setInboxFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  inboxFilter === f
                    ? "bg-[#4f46e5] text-white"
                    : "bg-white dark:bg-[#1a1d2e] text-[#64748b] border border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f1f5f9] dark:hover:bg-[#232640]"
                }`}
              >
                {f === "all"
                  ? lang === "lo"
                    ? "ທັງໝົດ"
                    : "All"
                  : f === "quota_plan"
                    ? lang === "lo"
                      ? "ແຜນປະຈຳປີ"
                      : "Annual Plans"
                    : lang === "lo"
                      ? "ແຜນຈຳໜ່າຍ"
                      : "Sales Plans"}
              </button>
            ))}
          </div>

          {/* Inbox table */}
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#12141f]">
                    <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                      {lang === "lo" ? "ປະເພດ" : "Type"}
                    </th>
                    <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                      {lang === "lo" ? "ບໍລິສັດ" : "Company"}
                    </th>
                    <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                      {lang === "lo" ? "ແຮ່ທາດ" : "Mineral"}
                    </th>
                    <th className="text-right py-2.5 px-3 text-[#64748b] font-medium text-xs">
                      {lang === "lo" ? "ປະລິມານ" : "Amount"}
                    </th>
                    <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                      {lang === "lo" ? "ປີ" : "Year"}
                    </th>
                    <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                      {lang === "lo" ? "ຂັ້ນຕອນປັດຈຸບັນ" : "Current Step"}
                    </th>
                    <th className="text-left py-2.5 px-3 text-[#64748b] font-medium text-xs">
                      {lang === "lo" ? "ສົ່ງເມື່ອ" : "Submitted"}
                    </th>
                    <th className="text-center py-2.5 px-3 text-[#64748b] font-medium text-xs">
                      {lang === "lo" ? "ຈັດການ" : "Actions"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {inboxLoading && inboxVisible.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-10 text-center text-sm text-[#94a3b8]"
                      >
                        {lang === "lo" ? "ກຳລັງໂຫຼດ..." : "Loading..."}
                      </td>
                    </tr>
                  )}
                  {!inboxLoading && inboxError && (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-10 text-center text-sm"
                      >
                        <AlertTriangleIcon className="w-10 h-10 mx-auto text-red-400 mb-2" />
                        <div className="text-red-600 dark:text-red-400 font-semibold">
                          {lang === "lo"
                            ? "ໂຫຼດກ່ອງຂາເຂົ້າບໍ່ສຳເລັດ"
                            : "Failed to load inbox"}
                        </div>
                        <div className="text-xs text-[#94a3b8] mt-1">
                          {(inboxError as Error)?.message}
                        </div>
                      </td>
                    </tr>
                  )}
                  {!inboxLoading &&
                    !inboxError &&
                    inboxVisible.length === 0 && (
                      <tr>
                        <td
                          colSpan={8}
                          className="py-10 text-center text-sm text-[#94a3b8]"
                        >
                          <InboxIcon className="w-10 h-10 mx-auto text-[#cbd5e1] mb-2" />
                          {lang === "lo"
                            ? "ບໍ່ມີຄຳຮ້ອງລໍຖ້າອະນຸມັດ"
                            : "No pending approval requests"}
                        </td>
                      </tr>
                    )}
                  {inboxVisible.map((r: any) => {
                    const wf = r._workflow;
                    const stepIdx = Number(r.currentStep ?? 0);
                    const step = wf?.steps?.[stepIdx];
                    const totalSteps = wf?.steps?.length ?? 1;
                    return (
                      <tr
                        key={`${r._recordType}-${r.id}`}
                        className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                        data-testid={`inbox-row-${r._recordType}-${r.id}`}
                      >
                        <td className="py-3 px-3">
                          <Badge
                            className={`border-0 text-[10px] ${r._recordType === "quota_plan" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}
                          >
                            {r._recordType === "quota_plan"
                              ? lang === "lo"
                                ? "ປະຈຳປີ"
                                : "Annual"
                              : lang === "lo"
                                ? "ຈຳໜ່າຍ"
                                : "Sales"}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 font-medium text-[#1e293b] dark:text-white">
                          {r.companyName || "—"}
                        </td>
                        <td className="py-3 px-3 text-[#64748b]">
                          {r.mineralType || "—"}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums font-semibold">
                          {Number(
                            r.planAmount ?? r.qtyTotal ?? 0,
                          ).toLocaleString()}{" "}
                          <span className="text-[10px] text-[#94a3b8]">
                            {r.unit || ""}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-[#64748b]">
                          {r.year ?? "—"}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-[#64748b] tabular-nums">
                              {stepIdx + 1}/{totalSteps}
                            </span>
                            <Badge className="bg-indigo-100 text-indigo-700 border-0 text-[10px]">
                              {step?.name || `Step ${stepIdx + 1}`}
                            </Badge>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#94a3b8] text-xs">
                          {r.submittedAt
                            ? new Date(r.submittedAt).toLocaleDateString()
                            : "—"}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <Button
                            size="sm"
                            className="h-7 px-3 text-xs bg-[#4f46e5] hover:bg-[#4338ca] text-white"
                            onClick={() =>
                              setReviewTarget({ request: r, history: [] })
                            }
                            data-testid={`btn-review-${r._recordType}-${r.id}`}
                          >
                            {lang === "lo" ? "ກວດສອບ" : "Review"}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Fetch error banner ── */}
      {pageMode === "templates" && workflowsError && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-3 py-2.5">
          <AlertTriangleIcon className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold text-red-700 dark:text-red-300">
              {lang === "lo"
                ? "ໂຫຼດ Workflow ບໍ່ສຳເລັດ"
                : "Failed to load workflows"}
            </div>
            <div className="text-xs text-red-600 dark:text-red-400 mt-0.5">
              {(workflowsError as Error)?.message ||
                (lang === "lo"
                  ? "ກວດສອບການເຊື່ອມຕໍ່ ແລະ ລອງໃໝ່"
                  : "Check your connection and try again")}
            </div>
          </div>
          <Button
            variant="outline"
            onClick={() =>
              queryClient.invalidateQueries({
                queryKey: ["/api/approval-workflows"],
              })
            }
          >
            {lang === "lo" ? "ລອງໃໝ່" : "Retry"}
          </Button>
        </div>
      )}

      {/* ── Search ── */}
      {pageMode === "templates" && (
      <div className="mb-4">
        <div className="relative w-full max-w-xs">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              lang === "lo" ? "ຄົ້ນຫາ Workflow..." : "Search workflows..."
            }
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5] "
          />
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
        </div>
      </div>
      )}

      {/* ── Workflow List ── */}
      {pageMode === "templates" && (filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-14 flex flex-col items-center">
          <GitBranchIcon className="w-10 h-10 text-[#c7d2fe] mb-3" />
          <p className="font-semibold text-[#64748b] dark:text-[#94a3b8] ">
            {lang === "lo" ? "ຍັງບໍ່ມີ Workflow" : "No workflows yet"}
          </p>
          <p className="text-sm text-[#94a3b8] mt-1 ">
            {lang === "lo"
              ? "ກົດ 'ສ້າງ Workflow ໃໝ່' ເພື່ອເລີ່ມຕົ້ນ"
              : "Click 'New Workflow' to get started"}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((wf) => (
            <div
              key={wf.id}
              className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
            >
              {/* Card header */}
              <div className={`px-5 py-4 flex items-start justify-between gap-4 flex-wrap ${collapsedIds.has(wf.id) ? "" : "border-b border-[#f1f5f9] dark:border-[#1e293b]"}`}>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap mb-1.5">
                    <h3 className="font-bold text-[#1e293b] dark:text-white text-[15px] ">
                      {wf.name}
                    </h3>
                    <WFStatus status={wf.status} lang={lang} />
                  </div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="flex items-center gap-1 text-xs text-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f] px-2 py-0.5 rounded-lg ">
                      <FileTextIcon className="w-3 h-3" />{" "}
                      {moduleLabel(wf.module)}
                    </span>
                    <span className="text-xs text-[#94a3b8] ">
                      {wf.steps.length} {lang === "lo" ? "ຂັ້ນຕອນ" : "steps"}
                    </span>
                    <span className="text-xs text-[#94a3b8]">
                      {lang === "lo" ? "ອັບເດດ" : "Updated"}: {wf.updatedAt}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => toggleCollapsed(wf.id)}
                    aria-label={collapsedIds.has(wf.id) ? "expand" : "collapse"}
                    className="h-8 w-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] flex items-center justify-center transition-colors"
                  >
                    <ChevronDownIcon
                      className={`w-4 h-4 transition-transform duration-200 ${collapsedIds.has(wf.id) ? "-rotate-90" : ""}`}
                    />
                  </button>
                  <button
                    onClick={() => openDuplicate(wf)}
                    className="h-8 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-xs flex items-center gap-1 transition-colors "
                  >
                    <CopyIcon className="w-3.5 h-3.5" />{" "}
                    {lang === "lo" ? "ສຳເນົາ" : "Copy"}
                  </button>
                  <button
                    onClick={() => openEdit(wf)}
                    className="h-8 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-xs flex items-center gap-1 transition-colors "
                  >
                    <PencilIcon className="w-3.5 h-3.5" />{" "}
                    {lang === "lo" ? "ແກ້ໄຂ" : "Edit"}
                  </button>
                  <button
                    onClick={() => setDeleteId(wf.id)}
                    className="h-8 px-2.5 rounded-lg border border-[#fca5a5] dark:border-[#7f1d1d] text-red-500 hover:bg-red-50 dark:hover:bg-red-950/20 text-xs flex items-center gap-1 transition-colors"
                  >
                    <Trash2Icon className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Steps flow preview — pulls real configured data:
                  step name, approver display name, and the step-type
                  tag that matches whatever was picked in the editor
                  (new stepType union, with legacy `type` as fallback). */}
              {!collapsedIds.has(wf.id) && (
              <div className="px-5 py-4 overflow-x-auto">
                <div className="flex items-center gap-0">
                  {wf.steps.map((step, idx) => {
                    // Resolve tag — stepActionType is authoritative (saved by
                    // CreateApprovalWorkflow editor). When absent, derive from
                    // stepType using the same mapping the editor uses so the
                    // displayed tag matches what the editor shows (e.g. stepType
                    // "api" with autoApprove → APPROVE, not INTEGRATE_API).
                    const tagType = step.stepType ?? (step as any).type ?? "review";
                    const tagActionType = (step as any).stepActionType as string | undefined;
                    const derivedActionType: string = tagActionType ?? (() => {
                      switch (tagType) {
                        case "creator":       return "CREATE";
                        case "approve":       return "APPROVE";
                        case "check":
                        case "review":        return "VERIFY";
                        case "acknowledge":
                        case "forward":       return "CC_RECEIVE";
                        case "condition":     return "CONDITION";
                        case "integrate_api": return "INTEGRATE_API";
                        case "payment":       return "PAYMENT";
                        default:              return "APPROVE";
                      }
                    })();

                    // Resolve badge colour from actionType for the step-number circle.
                    const badgeMeta =
                      STEP_ACTION_TYPE_META[derivedActionType] ??
                      STEP_TYPES.find((s) => s.value === tagType) ??
                      STEP_TYPES[0];

                    // Approver display — supports both formats:
                    //  • Legacy Step: approverUsers[] / approverUser snapshot
                    //  • WFStep (CreateApprovalWorkflow): role label + dept strings
                    //
                    // NOTE: legacy step.approver is intentionally NOT used as
                    // the primary label — it can hold stale data (e.g. the
                    // creator's label copied onto an approve step) and does not
                    // match what the CreateApprovalWorkflow editor shows.
                    // step.role is the canonical display label saved by the editor.
                    const stepUsers =
                      step.approverUsers && step.approverUsers.length > 0
                        ? step.approverUsers
                        : step.approverUser
                          ? [step.approverUser]
                          : [];
                    // Role label from WFStep — canonical primary display.
                    const roleLabel = (step.role as string | undefined) || "";
                    // User name from snapshot — used when no role label.
                    const approverNameFromUsers =
                      stepUsers.map((u: any) => u?.name).filter(Boolean).join(" / ");
                    // Dept: deptName from snapshot → WFStep.dept field
                    const approverDept =
                      (stepUsers[0] as any)?.deptName ||
                      ((step as any).dept as string | undefined) ||
                      "";

                    // Primary: role label first (matches editor), then user name.
                    // Secondary: dept (WFStep) or positionName (user-snapshot).
                    const primaryLine = roleLabel || approverNameFromUsers;
                    const secondaryLine = roleLabel
                      ? (approverDept || (approverNameFromUsers && approverNameFromUsers !== roleLabel ? approverNameFromUsers : ""))
                      : ((stepUsers[0] as any)?.positionName || approverDept);

                    // CONDITION steps show branch indicator instead of assignee
                    const isCondition = derivedActionType === "CONDITION" || tagType === "condition";

                    return (
                      <div
                        key={step.id}
                        className="flex items-center gap-0 shrink-0"
                      >
                        <div className="bg-[#f8f9fc] dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl px-3 py-2.5 flex items-start gap-2 min-w-[160px] max-w-[220px]">
                          {/* Step number badge — coloured to match the step type */}
                          {isCondition ? (
                            <div
                              className="w-6 h-6 rotate-45 rounded-[5px] flex items-center justify-center shrink-0 mt-0.5"
                              style={{ background: badgeMeta.color }}
                            >
                              <span className="-rotate-45 text-white text-[10px] font-bold">
                                {idx + 1}
                              </span>
                            </div>
                          ) : (
                            <div
                              className="w-6 h-6 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5"
                              style={{ background: badgeMeta.color }}
                            >
                              {idx + 1}
                            </div>
                          )}
                          <div className="min-w-0 flex flex-col gap-0.5">
                            {/* Step name */}
                            <p className="text-[11px] font-semibold text-[#1e293b] dark:text-white truncate">
                              {step.name || (step as any).toAction || `Step ${idx + 1}`}
                            </p>
                            {/* Assignee — role label / user name */}
                            {primaryLine && (
                              <p className="text-[10.5px] text-[#475569] dark:text-[#cbd5e1] truncate">
                                {primaryLine}
                              </p>
                            )}
                            {/* Secondary — dept or position */}
                            {secondaryLine && secondaryLine !== primaryLine && (
                              <p className="text-[10px] text-[#94a3b8] truncate">
                                {secondaryLine}
                              </p>
                            )}
                            <StepTag
                              type={tagType}
                              actionType={derivedActionType}
                              lang={lang}
                            />
                          </div>
                        </div>
                        {idx < wf.steps.length - 1 && (
                          <ArrowRightIcon className="w-4 h-4 text-[#c7d2fe] dark:text-[#3f3b7a] mx-1.5 shrink-0" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              )}
            </div>
          ))}
        </div>
      ))}

      {/* ═══ Create / Edit Form Dialog ═══
          Same overlay treatment as the Company "ເພີ່ມບໍລິສັດໃໝ່" modal:
          full-viewport black-tinted backdrop with blur, centered card
          with scroll inside. */}
      {showForm && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          onClick={() => setShowForm(false)}
        >
          <div
            className="bg-white dark:bg-[#0f111a] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl my-auto overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <GitBranchIcon className="w-5 h-5 text-[#4f46e5]" />
                <span className="font-bold text-[#1e293b] dark:text-white ">
                  {editId
                    ? lang === "lo"
                      ? "ແກ້ໄຂ Workflow"
                      : "Edit Workflow"
                    : lang === "lo"
                      ? "ສ້າງ Workflow"
                      : "Create Workflow"}
                </span>
              </div>
              <button
                onClick={() => setShowForm(false)}
                className="text-[#94a3b8] hover:text-[#64748b]"
              >
                <XIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Body */}
            <div className="overflow-y-auto flex-1 p-6 flex flex-col gap-5">
              {/* ── Meta fields ── */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] ">
                    {lang === "lo" ? "ຊື່ Workflow" : "Workflow Name"} *
                  </label>
                  <input
                    value={form.name ?? ""}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, name: e.target.value }))
                    }
                    className="px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8f9fc] dark:bg-[#16192a] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:border-[#4f46e5]"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] ">
                    {lang === "lo" ? "ສະຖານະ" : "Status"}
                  </label>
                  <SearchableSelect
                    size="md"
                    searchable={false}
                    value={form.status ?? "active"}
                    onChange={(v) =>
                      setForm((p) => ({
                        ...p,
                        status: v as Workflow["status"],
                      }))
                    }
                    options={[
                      {
                        value: "active",
                        label: lang === "lo" ? "ໃຊ້ງານຢູ່" : "Active",
                      },
                      {
                        value: "inactive",
                        label: lang === "lo" ? "ປິດໃຊ້ງານ" : "Inactive",
                      },
                    ]}
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] ">
                  {lang === "lo" ? "ໂມດູນ" : "Module"} *
                </label>
                <SearchableSelect
                  size="md"
                  value={form.module ?? "quota_request"}
                  onChange={(v) => setForm((p) => ({ ...p, module: v }))}
                  options={MODULE_OPTIONS.map((m) => ({
                    value: m.value,
                    label: lang === "lo" ? m.labelLo : m.labelEn,
                  }))}
                />
              </div>

              {/* ── Steps ── */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-sm font-bold text-[#1e293b] dark:text-white ">
                    {lang === "lo" ? "ຂັ້ນຕອນການອະນຸມັດ" : "Approval Steps"} (
                    {(form.steps ?? []).length})
                  </p>
                  <button
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        steps: [...(p.steps ?? []), mkStep()],
                      }))
                    }
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] text-xs font-semibold hover:bg-[#e0e7ff] transition-colors"
                  >
                    <PlusIcon className="w-3.5 h-3.5" />{" "}
                    {lang === "lo" ? "ເພີ່ມຂັ້ນຕອນ" : "Add Step"}
                  </button>
                </div>

                {(form.steps ?? []).length === 0 ? (
                  <div className="border-2 border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-8 text-center text-sm text-[#94a3b8] ">
                    {lang === "lo"
                      ? "ກົດ 'ເພີ່ມຂັ້ນຕອນ' ເພື່ອເລີ່ມ"
                      : "Click 'Add Step' to begin"}
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {(form.steps ?? []).map((step, idx) => (
                      <div
                        key={step.id}
                        className="bg-[#f8f9fc] dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-4 flex gap-3"
                      >
                        {/* Number + move */}
                        <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                          <div className="w-6 h-6 rounded-full bg-[#4f46e5] text-white text-[11px] font-bold flex items-center justify-center">
                            {idx + 1}
                          </div>
                          <button
                            onClick={() => idx > 0 && moveStep(idx, idx - 1)}
                            disabled={idx === 0}
                            className="w-6 h-6 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center text-[#94a3b8] hover:bg-white dark:bg-[#1a1d2e] dark:hover:bg-[#232640] disabled:opacity-30 transition-colors"
                          >
                            <svg
                              className="w-3 h-3"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              viewBox="0 0 24 24"
                            >
                              <path d="M18 15l-6-6-6 6" />
                            </svg>
                          </button>
                          <button
                            onClick={() =>
                              idx < (form.steps?.length ?? 0) - 1 &&
                              moveStep(idx, idx + 1)
                            }
                            disabled={idx === (form.steps?.length ?? 0) - 1}
                            className="w-6 h-6 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center text-[#94a3b8] hover:bg-white dark:bg-[#1a1d2e] dark:hover:bg-[#232640] disabled:opacity-30 transition-colors"
                          >
                            <svg
                              className="w-3 h-3"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              viewBox="0 0 24 24"
                            >
                              <path d="M6 9l6 6 6-6" />
                            </svg>
                          </button>
                          <button
                            onClick={() =>
                              setForm((p) => ({
                                ...p,
                                steps: (p.steps ?? []).filter(
                                  (_, i) => i !== idx,
                                ),
                              }))
                            }
                            className="w-6 h-6 rounded-lg border border-[#fca5a5] dark:border-[#7f1d1d] flex items-center justify-center text-red-400 hover:bg-red-50 dark:hover:bg-red-950/20 transition-colors"
                          >
                            <Trash2Icon className="w-3 h-3" />
                          </button>
                        </div>

                        {/* Fields — new layout (Apr 2026):
                            (1) Step name
                            (2) Approver picker pulled from /api/system-users
                                with name + position + dept readout
                            (3) Step type segmented (Acknowledge / Approve)
                            (4) SLA timer — only when stepType = approve */}
                        <div className="flex-1 flex flex-col gap-3">
                          {/* Approval mode — the primary auto-vs-manual choice
                              the user cares about. Sets stepType approve↔auto.
                              Structural steps (creator/api) show a locked note
                              since auto-vs-manual doesn't apply to them. */}
                          {(() => {
                            const t = String(step.stepType ?? "approve");
                            if (t === "creator" || t === "api") {
                              return (
                                <div className="rounded-xl px-3 py-2.5 border border-dashed border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-[11px] text-[#94a3b8]">
                                  {lang === "lo"
                                    ? "ຂັ້ນຕອນລະບົບ — ບໍ່ຕ້ອງຕັ້ງວິທີອະນຸມັດ"
                                    : "System step — no approval mode to set"}
                                </div>
                              );
                            }
                            const isAuto = t === "auto";
                            const setMode = (mode: "approve" | "auto") =>
                              setForm((p) => ({
                                ...p,
                                steps: (p.steps ?? []).map((s, i) =>
                                  i === idx
                                    ? {
                                        ...s,
                                        stepType: mode,
                                        type: mode === "auto" ? "auto" : "approve",
                                        ...(mode === "auto"
                                          ? { slaValue: undefined, slaUnit: undefined }
                                          : {}),
                                      }
                                    : s,
                                ),
                              }));
                            return (
                              <div className="flex flex-col gap-1.5">
                                <label className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide">
                                  {lang === "lo"
                                    ? "ວິທີອະນຸມັດຂັ້ນຕອນນີ້"
                                    : "How this step is approved"}
                                </label>
                                <div className="grid grid-cols-2 gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setMode("approve")}
                                    className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 border text-[12px] font-bold transition-colors ${
                                      !isAuto
                                        ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] dark:text-[#a5b4fc]"
                                        : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                                    }`}
                                  >
                                    <UserIcon className="w-4 h-4 shrink-0" />
                                    {lang === "lo" ? "ໃຫ້ຄົນອະນຸມັດ" : "Person approves"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setMode("auto")}
                                    className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 border text-[12px] font-bold transition-colors ${
                                      isAuto
                                        ? "border-green-500 bg-green-50 dark:bg-green-950/30 text-green-700 dark:text-green-400"
                                        : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                                    }`}
                                  >
                                    <span className="text-[14px] leading-none">⚡</span>
                                    {lang === "lo" ? "ອັດຕະໂນມັດ" : "Automatic"}
                                  </button>
                                </div>
                                <p className="text-[10.5px] text-[#64748b] dark:text-[#94a3b8] leading-relaxed">
                                  {isAuto
                                    ? lang === "lo"
                                      ? "⚡ ລະບົບອະນຸມັດ ແລະ ອອກເອກະສານໃຫ້ເລີຍ — ບໍ່ຕ້ອງມີຄົນ"
                                      : "System approves and issues the document automatically"
                                    : lang === "lo"
                                      ? "👤 ຕ້ອງມີຄົນກົດອະນຸມັດກ່ອນ ລະບົບຈຶ່ງອອກເອກະສານ"
                                      : "A person must approve before the document is issued"}
                                </p>
                              </div>
                            );
                          })()}

                          {/* (1) Step name */}
                          <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide">
                              {lang === "lo" ? "ຊື່ຂັ້ນຕອນ" : "Step Name"}
                            </label>
                            <input
                              value={step.name}
                              onChange={(e) =>
                                updateStep(idx, "name", e.target.value)
                              }
                              placeholder={
                                lang === "lo"
                                  ? "ເຊັ່ນ: ກວດສອບ ແລະ ສົ່ງຕໍ່ອະນຸມັດ"
                                  : "e.g. Review and forward"
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:border-[#4f46e5]"
                            />
                          </div>

                          {/* (2) Approver picker — system-users source */}
                          <div className="flex flex-col gap-1.5">
                            <label className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide flex items-center gap-1.5 flex-wrap">
                              {lang === "lo"
                                ? "ເລືອກພະນັກງານ"
                                : "Select staff"}
                              {userOptions.length > 0 && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] normal-case font-medium">
                                  {userOptions.length}{" "}
                                  {lang === "lo" ? "ຜູ້ໃຊ້" : "users"}
                                </span>
                              )}
                              {stepMissingByIdx[idx] && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 normal-case font-medium flex items-center gap-1">
                                  <ShieldAlertIcon className="w-2.5 h-2.5" />
                                  {lang === "lo"
                                    ? "ຂາດສິດ"
                                    : "Missing access"}
                                </span>
                              )}
                            </label>
                            {stepMissingByIdx[idx] && (
                              <div className="bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-900/40 rounded-lg px-2.5 py-1.5 text-[10px] text-amber-800 dark:text-amber-300 leading-relaxed">
                                {lang === "lo"
                                  ? "ຜູ້ອະນຸມັດທີ່ເລືອກບໍ່ມີສິດເຂົ້າເບິ່ງເມນູທີ່ກ່ຽວຂ້ອງ:"
                                  : "Approver lacks access to required menus:"}
                                <ul className="mt-1 space-y-0.5">
                                  {stepMissingByIdx[idx].map((m) => (
                                    <li key={m.route}>
                                      • <code className="font-mono">{m.route}</code>{" "}
                                      <span className="opacity-70">
                                        ({m.missingActions.join(", ")})
                                      </span>
                                    </li>
                                  ))}
                                </ul>
                                <p className="mt-1 italic opacity-80">
                                  {lang === "lo"
                                    ? "→ ລະບົບຈະຖາມໃຫ້ມອບສິດອັດຕະໂນມັດເມື່ອບັນທຶກ"
                                    : "→ You'll be prompted to auto-grant on save"}
                                </p>
                              </div>
                            )}
                            {(() => {
                              // Multi-approver any-of: any 1-of-N can approve.
                              // approverUserIds[] is canonical; approverUserId
                              // mirrors the first item for back-compat.
                              const approverIds =
                                step.approverUserIds && step.approverUserIds.length > 0
                                  ? step.approverUserIds
                                  : step.approverUserId
                                    ? [step.approverUserId]
                                    : [];
                              const approverUsers =
                                step.approverUsers && step.approverUsers.length > 0
                                  ? step.approverUsers
                                  : step.approverUser
                                    ? [step.approverUser]
                                    : [];
                              const availableOptions = userOptions.filter(
                                (o) => !approverIds.includes(o.value),
                              );

                              const setApprovers = (
                                ids: string[],
                                users: ApproverUserSnapshot[],
                              ) =>
                                setForm((p) => ({
                                  ...p,
                                  steps: (p.steps ?? []).map((s, i) =>
                                    i === idx
                                      ? {
                                          ...s,
                                          approverUserIds:
                                            ids.length > 0 ? ids : undefined,
                                          approverUsers:
                                            users.length > 0 ? users : undefined,
                                          approverUserId: ids[0] || undefined,
                                          approverUser: users[0] || undefined,
                                          // Mirror legacy fields from the first
                                          // approver so older consumers still work.
                                          approver: users[0]?.name || "",
                                          role:
                                            users[0]?.positionName ||
                                            s.role ||
                                            "",
                                        }
                                      : s,
                                  ),
                                }));

                              const addApprover = (userId: string) => {
                                if (!userId || approverIds.includes(userId))
                                  return;
                                const picked = userOptions.find(
                                  (o) => o.value === userId,
                                );
                                if (!picked) return;
                                setApprovers(
                                  [...approverIds, userId],
                                  [
                                    ...approverUsers,
                                    {
                                      name: picked.label,
                                      email: picked.email,
                                      positionName: picked.positionName,
                                      deptName: picked.deptName,
                                      divName: picked.divName,
                                      ministryName: picked.ministryName,
                                    },
                                  ],
                                );
                              };

                              const removeApprover = (userId: string) => {
                                const removeIdx = approverIds.indexOf(userId);
                                if (removeIdx < 0) return;
                                const nextIds = approverIds.filter(
                                  (id) => id !== userId,
                                );
                                const nextUsers = approverUsers.filter(
                                  (_, i) => i !== removeIdx,
                                );
                                setApprovers(nextIds, nextUsers);
                              };

                              return (
                                <>
                                  <StaffSelect
                                    value=""
                                    options={availableOptions}
                                    onChange={(userId) => addApprover(userId)}
                                  />

                                  {approverIds.length > 0 && (
                                    <div className="flex flex-col gap-1.5">
                                      {approverIds.map((id, ai) => {
                                        const u = approverUsers[ai] || {};
                                        return (
                                          <div
                                            key={id}
                                            className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#16192a] px-3 py-2 flex items-start gap-2"
                                          >
                                            <div className="flex-1 flex flex-col gap-0.5 min-w-0">
                                              <span className="text-[12.5px] font-semibold text-[#1e293b] dark:text-white truncate">
                                                {ai === 0 && approverIds.length > 1 && (
                                                  <span className="text-[9px] mr-1.5 px-1.5 py-0.5 rounded-full bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5] font-medium align-middle">
                                                    {lang === "lo"
                                                      ? "ຫຼັກ"
                                                      : "Primary"}
                                                  </span>
                                                )}
                                                {u.name || id}
                                              </span>
                                              <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] truncate">
                                                {[
                                                  u.positionName,
                                                  u.deptName,
                                                  u.divName,
                                                ]
                                                  .filter(Boolean)
                                                  .join(" · ") ||
                                                  (lang === "lo"
                                                    ? "ບໍ່ໄດ້ກຳນົດສັງກັດ"
                                                    : "No unit assigned")}
                                              </span>
                                              {u.ministryName && (
                                                <span className="text-[10.5px] text-[#94a3b8] truncate">
                                                  {u.ministryName}
                                                </span>
                                              )}
                                            </div>
                                            <button
                                              type="button"
                                              onClick={() => removeApprover(id)}
                                              aria-label={
                                                lang === "lo"
                                                  ? "ລົບຜູ້ອະນຸມັດ"
                                                  : "Remove approver"
                                              }
                                              className="shrink-0 w-6 h-6 rounded-md flex items-center justify-center text-[#94a3b8] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors"
                                            >
                                              ×
                                            </button>
                                          </div>
                                        );
                                      })}
                                      {approverIds.length > 1 && (
                                        <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8] italic px-1">
                                          {lang === "lo"
                                            ? `ຜູ້ອະນຸມັດ ${formatNumber(approverIds.length)} ຄົນ — ໃຜກໍໄດ້ໃນລາຍຊື່ສາມາດອະນຸມັດໄດ້ (any-of)`
                                            : `${approverIds.length} approvers — any one of them can approve (any-of)`}
                                        </p>
                                      )}
                                    </div>
                                  )}

                                  {approverIds.length === 0 && (
                                    <input
                                      value={step.approver ?? ""}
                                      onChange={(e) =>
                                        updateStep(idx, "approver", e.target.value)
                                      }
                                      placeholder={
                                        lang === "lo"
                                          ? "ຫຼືໃສ່ຊື່ດ້ວຍຕົນເອງ..."
                                          : "Or type a name manually..."
                                      }
                                      className="px-2.5 py-1.5 rounded-lg border border-dashed border-[#c7d2fe] dark:border-[#3f3b7a] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5]"
                                    />
                                  )}
                                </>
                              );
                            })()}
                          </div>

                          {/* (3) Step type — single dropdown. Same five
                              options the segmented control had; each
                              picks a different downstream behaviour and
                              reveals its own secondary fields below.
                              The active option's description renders
                              under the picker so the meaning isn't
                              lost vs the previous grid layout. */}
                          {(() => {
                            const STEP_TYPE_OPTIONS = [
                              {
                                value: "acknowledge" as const,
                                titleLo: "Acknowledge",
                                titleEn: "Acknowledge",
                                descLo: "ເຫັນ ແລະ ສົ່ງຕໍ່ອັດຕະໂນມັດ",
                                descEn: "View only · auto-forwards",
                              },
                              {
                                value: "approve" as const,
                                titleLo: "ໃຫ້ຄົນອະນຸມັດ",
                                titleEn: "Person approves",
                                descLo: "ຕ້ອງມີຄົນກົດອະນຸມັດກ່ອນ ຈຶ່ງອອກເອກະສານ",
                                descEn: "A person must approve before issuing",
                              },
                              {
                                value: "auto" as const,
                                titleLo: "ອັດຕະໂນມັດ",
                                titleEn: "Automatic",
                                descLo: "ລະບົບອະນຸມັດ ແລະ ອອກເອກະສານໃຫ້ເລີຍ",
                                descEn: "System approves & issues automatically",
                              },
                              {
                                value: "api" as const,
                                titleLo: "ເຊື່ອມຕໍ່ API",
                                titleEn: "API Integration",
                                descLo: "ສົ່ງ / ຮັບຂໍ້ມູນຜ່ານ API",
                                descEn: "Send / receive via HTTP",
                              },
                              {
                                value: "submit_approve" as const,
                                titleLo: "Submit & Approve",
                                titleEn: "Submit & Approve",
                                descLo: "ສ້າງ ແລະ ອະນຸມັດອັດຕະໂນມັດ",
                                descEn: "Auto-submit and approve",
                              },
                              {
                                value: "creator" as const,
                                titleLo: "Creator",
                                titleEn: "Creator",
                                descLo: "ສ້າງເອກະສານ ແລະ ສົ່ງຂໍ້ມູນ",
                                descEn: "Drafts and submits",
                              },
                            ];
                            const currentValue =
                              step.stepType ?? "approve";
                            const currentOpt =
                              STEP_TYPE_OPTIONS.find(
                                (o) => o.value === currentValue,
                              ) ?? STEP_TYPE_OPTIONS[1];
                            return (
                              <div className="flex flex-col gap-1.5">
                                <label className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide">
                                  {lang === "lo"
                                    ? "ປະເພດຂອງຂັ້ນຕອນ"
                                    : "Step Type"}
                                </label>
                                <SearchableSelect
                                  searchable={false}
                                  size="md"
                                  value={currentValue}
                                  onChange={(v) => {
                                    const nextValue =
                                      v as Step["stepType"];
                                    setForm((p) => ({
                                      ...p,
                                      steps: (p.steps ?? []).map((s, i) =>
                                        i === idx
                                          ? {
                                              ...s,
                                              stepType: nextValue,
                                              // Mirror to legacy `type`
                                              // for back-compat with
                                              // older consumers.
                                              type:
                                                nextValue === "approve" ||
                                                nextValue === "submit_approve"
                                                  ? "approve"
                                                  : nextValue === "api" ||
                                                      nextValue === "auto"
                                                    ? "auto"
                                                    : "review",
                                              // Drop SLA when not approve
                                              ...(nextValue !== "approve"
                                                ? {
                                                    slaValue: undefined,
                                                    slaUnit: undefined,
                                                  }
                                                : {}),
                                              // Drop API config when not api
                                              ...(nextValue !== "api"
                                                ? {
                                                    apiEndpoint: undefined,
                                                    apiMethod: undefined,
                                                    apiAuthHeader: undefined,
                                                  }
                                                : {
                                                    apiMethod:
                                                      s.apiMethod || "POST",
                                                  }),
                                            }
                                          : s,
                                      ),
                                    }));
                                  }}
                                  options={STEP_TYPE_OPTIONS.map((o) => ({
                                    value: o.value,
                                    label:
                                      lang === "lo" ? o.titleLo : o.titleEn,
                                  }))}
                                />
                                {/* Inline description for the picked
                                    type — keeps the meaning visible
                                    without needing to expand the
                                    dropdown. */}
                                <p className="text-[10.5px] text-[#64748b] dark:text-[#94a3b8] leading-relaxed">
                                  {lang === "lo"
                                    ? currentOpt.descLo
                                    : currentOpt.descEn}
                                </p>
                              </div>
                            );
                          })()}

                          {/* (3a) API config — only when stepType === api.
                              Three inputs: endpoint URL, HTTP method,
                              optional Authorization header value. Server-
                              side runtime that actually fires the call is
                              a separate piece of work. */}
                          {step.stepType === "api" && (
                            <div className="flex flex-col gap-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#fafbff] dark:bg-[#16192a] p-3">
                              <p className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide">
                                {lang === "lo"
                                  ? "ການຕັ້ງຄ່າ API"
                                  : "API configuration"}
                              </p>
                              <div className="flex gap-2">
                                <div className="w-28 shrink-0">
                                  <SearchableSelect
                                    searchable={false}
                                    size="sm"
                                    value={step.apiMethod ?? "POST"}
                                    onChange={(v) =>
                                      updateStep(
                                        idx,
                                        "apiMethod",
                                        v as Step["apiMethod"] as string,
                                      )
                                    }
                                    options={[
                                      { value: "GET", label: "GET" },
                                      { value: "POST", label: "POST" },
                                      { value: "PUT", label: "PUT" },
                                      { value: "PATCH", label: "PATCH" },
                                      { value: "DELETE", label: "DELETE" },
                                    ]}
                                  />
                                </div>
                                <input
                                  value={step.apiEndpoint ?? ""}
                                  onChange={(e) =>
                                    updateStep(
                                      idx,
                                      "apiEndpoint",
                                      e.target.value,
                                    )
                                  }
                                  placeholder="https://api.example.com/v1/..."
                                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5]"
                                />
                              </div>
                              <input
                                value={step.apiAuthHeader ?? ""}
                                onChange={(e) =>
                                  updateStep(
                                    idx,
                                    "apiAuthHeader",
                                    e.target.value,
                                  )
                                }
                                placeholder={
                                  lang === "lo"
                                    ? "Authorization (ຖ້າມີ) ເຊັ່ນ Bearer ..."
                                    : "Authorization header (optional)"
                                }
                                className="px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5]"
                              />
                              <p className="text-[10.5px] text-[#94a3b8] leading-relaxed">
                                {lang === "lo"
                                  ? "ຂັ້ນຕອນນີ້ຈະຖືກປະມວນໂດຍລະບົບ — ສົ່ງ payload ຂອງເອກະສານໄປຍັງ endpoint ແລະ ລໍຖ້າຄຳຕອບກ່ອນສົ່ງຕໍ່."
                                  : "System-side step — sends the document payload to the endpoint and waits for a response before forwarding."}
                              </p>
                            </div>
                          )}

                          {/* Wet-signed-document gate — only meaningful for
                              approval-style steps. When checked, the approver
                              must upload a signed/stamped scan before the
                              step can be approved. Used for CAL/OBL today;
                              becomes a no-op once e-signature ships. */}
                          {(step.stepType ?? "approve") === "approve" && (
                            <label
                              className="flex items-start gap-2 px-2.5 py-2 rounded-lg border border-[#fde68a] bg-[#fffbeb] dark:bg-[#332b15] cursor-pointer hover:bg-[#fef3c7] transition-colors"
                              data-testid={`step-${idx}-requires-signed-doc`}
                            >
                              <input
                                type="checkbox"
                                className="mt-0.5 size-4 accent-[#d97706]"
                                checked={step.requiresSignedDocument === true}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setForm((p) => ({
                                    ...p,
                                    steps: (p.steps ?? []).map((s, i) =>
                                      i === idx
                                        ? { ...s, requiresSignedDocument: checked }
                                        : s,
                                    ),
                                  }));
                                }}
                              />
                              <div>
                                <p className="text-xs font-bold text-[#92400e]">
                                  {lang === "lo"
                                    ? "ຕ້ອງເຊັນ OTP ແລະ ປະທັບຕາອັດຕະໂນມັດ ກ່ອນຈຶ່ງອະນຸມັດ"
                                    : "Require OTP e-signature before approval"}
                                </p>
                                <p className="text-[10.5px] text-[#a16207] mt-0.5 leading-relaxed">
                                  {lang === "lo"
                                    ? "ໃຊ້ສຳລັບຂັ້ນຕອນທີ່ຕ້ອງອອກໜັງສືທາງການ ເຊັ່ນ: ໜັງສືແຈ້ງຈຳໜ່າຍ, ໃບຢັ້ງຢືນ"
                                    : "For steps that issue official documents (CAL letter, obligation certificate)"}
                                </p>
                              </div>
                            </label>
                          )}

                          {/* (4) SLA — only when stepType === approve */}
                          {(step.stepType ?? "approve") === "approve" && (
                            <div className="flex flex-col gap-1.5">
                              <label className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide">
                                {lang === "lo"
                                  ? "ກຳນົດເວລາການອະນຸມັດ"
                                  : "Approval Time Limit"}
                              </label>
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  min={1}
                                  value={step.slaValue ?? 1}
                                  onChange={(e) => {
                                    const v = Math.max(
                                      1,
                                      Number(e.target.value) || 1,
                                    );
                                    setForm((p) => ({
                                      ...p,
                                      steps: (p.steps ?? []).map((s, i) =>
                                        i === idx
                                          ? {
                                              ...s,
                                              slaValue: v,
                                              // Keep legacy deadlineHours in sync
                                              deadlineHours:
                                                (s.slaUnit ?? "day") === "day"
                                                  ? v * 24
                                                  : v,
                                            }
                                          : s,
                                      ),
                                    }));
                                  }}
                                  className="w-24 px-2.5 py-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white focus:outline-none focus:border-[#4f46e5]"
                                />
                                <SearchableSelect
                                  searchable={false}
                                  size="sm"
                                  value={step.slaUnit ?? "day"}
                                  onChange={(v) => {
                                    setForm((p) => ({
                                      ...p,
                                      steps: (p.steps ?? []).map((s, i) =>
                                        i === idx
                                          ? {
                                              ...s,
                                              slaUnit: v as "hour" | "day",
                                              deadlineHours:
                                                (s.slaValue ?? 1) *
                                                (v === "day" ? 24 : 1),
                                            }
                                          : s,
                                      ),
                                    }));
                                  }}
                                  options={[
                                    {
                                      value: "hour",
                                      label:
                                        lang === "lo" ? "ຊົ່ວໂມງ" : "Hours",
                                    },
                                    {
                                      value: "day",
                                      label: lang === "lo" ? "ມື້" : "Days",
                                    },
                                  ]}
                                />
                                <span className="text-[11px] text-[#94a3b8] ml-1">
                                  {lang === "lo"
                                    ? "ຖ້າເກີນ → ແຈ້ງເຕືອນ"
                                    : "Past due → notify"}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex justify-end items-center gap-2 shrink-0">
              {Object.keys(stepMissingByIdx).length > 0 && (
                <span className="text-[11px] text-amber-700 dark:text-amber-400 mr-auto flex items-center gap-1.5">
                  <ShieldAlertIcon className="w-3.5 h-3.5" />
                  {lang === "lo"
                    ? `${Object.keys(stepMissingByIdx).length} ຂັ້ນຕອນ ຂາດສິດ`
                    : `${Object.keys(stepMissingByIdx).length} step(s) missing access`}
                </span>
              )}
              <button
                onClick={() => setShowForm(false)}
                disabled={savingState !== "idle"}
                className="px-4 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors disabled:opacity-50"
              >
                {lang === "lo" ? "ຍົກເລີກ" : "Cancel"}
              </button>
              <button
                onClick={saveForm}
                disabled={savingState !== "idle"}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
              >
                <SaveIcon className="w-4 h-4" />
                {savingState === "saving"
                  ? lang === "lo"
                    ? "ກຳລັງບັນທຶກ..."
                    : "Saving..."
                  : lang === "lo"
                    ? "ບັນທຶກ"
                    : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Delete Confirm ═══ */}
      {deleteId && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#0f111a] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-6 w-full max-w-sm shadow-2xl">
            <p className="font-bold text-[#1e293b] dark:text-white mb-2">
              {lang === "lo" ? "ລຶບ Workflow" : "Delete Workflow"}
            </p>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mb-5">
              {lang === "lo"
                ? "ທ່ານຕ້ອງການລຶບ Workflow ນີ້ບໍ? ການດຳເນີນການນີ້ບໍ່ສາມາດຍ້ອນຄືນໄດ້."
                : "Delete this workflow? This action cannot be undone."}
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setDeleteId(null)}
                className="px-4 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] "
              >
                {lang === "lo" ? "ຍົກເລີກ" : "Cancel"}
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold "
              >
                {lang === "lo" ? "ລຶບ" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Permission Sync Dialog ═══ */}
      {syncReport && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-[#0f111a] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] w-full max-w-xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-2.5 shrink-0">
              <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 flex items-center justify-center">
                <ShieldAlertIcon className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-bold text-[#1e293b] dark:text-white">
                  {lang === "lo"
                    ? "ກວດພົບຜູ້ອະນຸມັດທີ່ບໍ່ມີສິດ"
                    : "Approver permissions missing"}
                </p>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                  {lang === "lo"
                    ? "ບັນທຶກ Workflow ສຳເລັດແລ້ວ — ແຕ່ບາງຜູ້ອະນຸມັດຍັງເຂົ້າເບິ່ງເມນູທີ່ກ່ຽວຂ້ອງບໍ່ໄດ້"
                    : "Workflow saved — but some approvers can't access the related menus yet"}
                </p>
              </div>
            </div>

            <div className="overflow-y-auto flex-1 p-5 flex flex-col gap-3">
              <div className="bg-[#f8f9fc] dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-3 text-xs">
                <p className="font-semibold text-[#64748b] dark:text-[#94a3b8] mb-1.5">
                  {lang === "lo"
                    ? "ສິດທີ່ Workflow ນີ້ຕ້ອງການ:"
                    : "Permissions this workflow requires:"}
                </p>
                <ul className="space-y-0.5 text-[#1e293b] dark:text-white">
                  {syncReport.required.map((r) => (
                    <li key={r.route}>
                      <code className="font-mono text-[11px]">{r.route}</code>
                      <span className="opacity-60 ml-1">
                        ({r.actions.join(", ")})
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5">
                {syncReport.issues.map((issue, i) => (
                  <div
                    key={i}
                    className="bg-amber-50/50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-900/40 rounded-xl p-3"
                  >
                    <div className="flex items-center gap-2 flex-wrap mb-1.5">
                      <span className="w-5 h-5 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center">
                        {issue.stepIndex + 1}
                      </span>
                      <span className="font-semibold text-[#1e293b] dark:text-white text-sm">
                        {issue.approverName ||
                          (lang === "lo" ? "(ບໍ່ມີຊື່)" : "(unnamed)")}
                      </span>
                      {issue.roleName && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5]">
                          {issue.roleName}
                        </span>
                      )}
                    </div>
                    <ul className="text-xs text-amber-800 dark:text-amber-300 space-y-0.5 ml-7">
                      {issue.missing.map((m) => (
                        <li key={m.route}>
                          •{" "}
                          <code className="font-mono">{m.route}</code>
                          <span className="opacity-70 ml-1">
                            ← {m.missingActions.join(", ")}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="bg-[#eef2ff] dark:bg-[#1e1b4b] border border-[#c7d2fe] dark:border-[#3f3b7a] rounded-xl p-3 text-xs text-[#4f46e5] dark:text-[#a5b4fc] flex items-start gap-2">
                <ShieldCheckIcon className="w-4 h-4 mt-0.5 shrink-0" />
                <span>
                  {lang === "lo"
                    ? "ກົດ 'ມອບສິດອັດຕະໂນມັດ' ເພື່ອເພີ່ມສິດເຂົ້າເບິ່ງ ແລະ ອະນຸມັດໃຫ້ກັບ role ຂ້າງເທິງ — ສິດທີ່ມີຢູ່ແລ້ວຈະບໍ່ຖືກລົບ"
                    : "Click 'Auto-Grant' to add view + approve access for the roles above — existing permissions are preserved."}
                </span>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex justify-end gap-2 shrink-0">
              <button
                onClick={() => setSyncReport(null)}
                disabled={savingState !== "idle"}
                className="px-4 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] disabled:opacity-50"
              >
                {lang === "lo" ? "ບໍ່ດຽວນີ້" : "Skip"}
              </button>
              <button
                onClick={handleGrantAll}
                disabled={savingState !== "idle"}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-50 text-white text-sm font-semibold transition-colors"
              >
                <ShieldCheckIcon className="w-4 h-4" />
                {savingState === "granting"
                  ? lang === "lo"
                    ? "ກຳລັງມອບສິດ..."
                    : "Granting..."
                  : lang === "lo"
                    ? "ມອບສິດອັດຕະໂນມັດ"
                    : "Auto-Grant"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ═══ Review Request Drawer ═══ */}
      <Dialog
        open={reviewTarget !== null}
        onOpenChange={(open) => {
          // Block close (ESC, outside click, X button) while a review
          // request is in flight — otherwise the toast fires against a
          // stale drawer after the user has already moved on.
          if (!open && !reviewBusy) {
            setReviewTarget(null);
            setReviewComment("");
          }
        }}
      >
        <DialogContent className="sm:max-w-[720px] max-h-[90vh] overflow-y-auto rounded-3xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
              <FileTextIcon className="w-5 h-5 text-[#4f46e5]" />
              {lang === "lo" ? "ກວດສອບຄຳຮ້ອງ" : "Review Request"}
            </DialogTitle>
          </DialogHeader>
          {reviewTarget?.request && (
            <div className="flex flex-col gap-4 pt-2">
              {/* Request details */}
              <div className="rounded-2xl bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Badge
                    className={`border-0 text-[10px] ${reviewTarget.request._recordType === "quota_plan" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}
                  >
                    {reviewTarget.request._recordType === "quota_plan"
                      ? lang === "lo"
                        ? "ແຜນປະຈຳປີ"
                        : "Annual Plan"
                      : lang === "lo"
                        ? "ແຜນຈຳໜ່າຍ"
                        : "Sales Plan"}
                  </Badge>
                  <Badge className="bg-blue-100 text-blue-700 border-0 text-[10px]">
                    {lang === "lo" ? "ລໍຖ້າທົບທວນ" : "Pending Review"}
                  </Badge>
                </div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-[11px] text-[#64748b] mb-0.5">
                      {lang === "lo" ? "ບໍລິສັດ" : "Company"}
                    </div>
                    <div className="font-semibold text-[#1e293b] dark:text-white">
                      {reviewTarget.request.companyName || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b] mb-0.5">
                      {lang === "lo" ? "TIN" : "TIN"}
                    </div>
                    <div className="text-[#1e293b] dark:text-white">
                      {reviewTarget.request.tin || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b] mb-0.5">
                      {lang === "lo" ? "ແຮ່ທາດ" : "Mineral"}
                    </div>
                    <div className="text-[#1e293b] dark:text-white">
                      {reviewTarget.request.mineralType || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b] mb-0.5">
                      {lang === "lo" ? "ປີ" : "Year"}
                    </div>
                    <div className="text-[#1e293b] dark:text-white">
                      {reviewTarget.request.year || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b] mb-0.5">
                      {lang === "lo" ? "ປະລິມານ" : "Requested Amount"}
                    </div>
                    <div className="text-base font-bold text-[#4f46e5] tabular-nums">
                      {Number(
                        reviewTarget.request.planAmount ??
                          reviewTarget.request.qtyTotal ??
                          0,
                      ).toLocaleString()}{" "}
                      <span className="text-xs text-[#94a3b8]">
                        {reviewTarget.request.unit || ""}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[#64748b] mb-0.5">
                      {lang === "lo" ? "ສົ່ງເມື່ອ" : "Submitted At"}
                    </div>
                    <div className="text-[#1e293b] dark:text-white text-xs">
                      {reviewTarget.request.submittedAt
                        ? new Date(reviewTarget.request.submittedAt).toLocaleString()
                        : "—"}
                    </div>
                  </div>
                </div>
                {reviewTarget.request.note && (
                  <div className="mt-3 p-3 rounded-xl bg-white dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348]">
                    <div className="text-[11px] text-[#64748b] mb-1">
                      {lang === "lo" ? "ໝາຍເຫດຈາກຜູ້ສົ່ງ" : "Submitter Note"}
                    </div>
                    <div className="text-xs text-[#1e293b] dark:text-white whitespace-pre-wrap">
                      {reviewTarget.request.note}
                    </div>
                  </div>
                )}
              </div>

              {/* Approval timeline */}
              <div>
                <h3 className="text-sm font-bold text-[#1e293b] dark:text-white mb-2 flex items-center gap-2">
                  <ClockIcon className="w-4 h-4 text-[#4f46e5]" />
                  {lang === "lo" ? "ປະຫວັດການອະນຸມັດ" : "Approval Timeline"}
                </h3>
                <div className="flex flex-col gap-2">
                  {reviewTarget.history.length === 0 && (
                    <div className="text-center py-4 text-xs text-[#94a3b8]">
                      {lang === "lo" ? "ກຳລັງໂຫຼດ..." : "Loading history..."}
                    </div>
                  )}
                  {reviewTarget.history
                    .slice()
                    .reverse()
                    .map((h: any) => (
                      <div
                        key={h.id}
                        className="flex gap-3 p-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]"
                      >
                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            h.action === "approve"
                              ? "bg-emerald-100 text-emerald-700"
                              : h.action === "reject"
                                ? "bg-red-100 text-red-700"
                                : h.action === "request_revision"
                                  ? "bg-blue-100 text-blue-700"
                                  : h.action === "submit"
                                    ? "bg-indigo-100 text-indigo-700"
                                    : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {h.action === "approve" ? (
                            <CheckIcon className="w-4 h-4" />
                          ) : h.action === "reject" ? (
                            <XIcon className="w-4 h-4" />
                          ) : h.action === "request_revision" ? (
                            <ArrowRightIcon className="w-4 h-4" />
                          ) : (
                            <MessageSquareIcon className="w-4 h-4" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[#1e293b] dark:text-white">
                              {h.stepName ||
                                (typeof h.stepIndex === "number"
                                  ? `Step ${h.stepIndex + 1}`
                                  : "—")}
                              {" · "}
                              {h.action}
                            </span>
                            <span className="text-[10px] text-[#94a3b8]">
                              {h.createdAt
                                ? new Date(h.createdAt).toLocaleString()
                                : "—"}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#64748b]">
                            <UserIcon className="inline w-3 h-3 mr-0.5" />
                            {h.actorName || h.actorRole || "system"}{" "}
                            {h.actorRole && (
                              <span className="text-[#94a3b8]">
                                ({h.actorRole})
                              </span>
                            )}
                          </div>
                          {h.comment && (
                            <div className="mt-1.5 text-xs text-[#475569] dark:text-[#cbd5e1] italic">
                              "{h.comment}"
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* Action area */}
              <div className="border-t border-[#e2e8f0] dark:border-[#2d3348] pt-4">
                <label className="text-xs font-semibold text-[#64748b] mb-1.5 block">
                  {lang === "lo" ? "ໝາຍເຫດ (ບໍ່ບັງຄັບ)" : "Comment (optional)"}
                </label>
                <textarea
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder={
                    lang === "lo"
                      ? "ໝາຍເຫດ/ເຫດຜົນ ສຳລັບການຕັດສິນໃຈ"
                      : "Reason / context for your decision"
                  }
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5]"
                />
                <div className="flex justify-end gap-2 mt-3 flex-wrap">
                  <Button
                    variant="outline"
                    onClick={() => setReviewTarget(null)}
                    disabled={reviewBusy}
                  >
                    {lang === "lo" ? "ປິດ" : "Close"}
                  </Button>
                  <Button
                    variant="outline"
                    className="border-blue-400 text-blue-600 hover:bg-blue-50"
                    onClick={() => submitReview("request_revision")}
                    disabled={reviewBusy}
                    data-testid="btn-request-revision"
                  >
                    <ArrowRightIcon className="w-4 h-4 mr-1" />
                    {lang === "lo" ? "ສົ່ງກັບແກ້ໄຂ" : "Request Revision"}
                  </Button>
                  <Button
                    className="bg-red-500 hover:bg-red-600 text-white"
                    onClick={() => submitReview("reject")}
                    disabled={reviewBusy}
                    data-testid="btn-reject"
                  >
                    <XIcon className="w-4 h-4 mr-1" />
                    {lang === "lo" ? "ປະຕິເສດ" : "Reject"}
                  </Button>
                  <Button
                    className="bg-emerald-600 hover:bg-emerald-700 text-white"
                    onClick={() => {
                      const req = reviewTarget.request;
                      const wf = req._workflow;
                      const pendingStep = Number(req.currentStep ?? 0) + 1;
                      const activeStep = wf?.steps?.[pendingStep];
                      if (activeStep?.requiresESignature) {
                        openOtp({
                          docType: "quota",
                          entityId: String(req.id),
                          stepIndex: pendingStep,
                          quotaType: req._recordType || "quota_plan",
                          comment: reviewComment.trim() || undefined,
                        });
                        return;
                      }
                      submitReview("approve");
                    }}
                    disabled={reviewBusy}
                    data-testid="btn-approve"
                  >
                    {reviewBusy ? (
                      <span className="flex items-center gap-2">
                        <ClockIcon className="w-4 h-4 animate-spin" />
                        {lang === "lo" ? "ກຳລັງດຳເນີນ..." : "Processing..."}
                      </span>
                    ) : (
                      <>
                        <CheckIcon className="w-4 h-4 mr-1" />
                        {lang === "lo" ? "ອະນຸມັດ" : "Approve"}
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}

          <ApprovalOtpDialog {...otpDialogProps} />
        </DialogContent>
      </Dialog>

      {/* ═══ Loading state ═══ */}
      {workflowsLoading && workflows.length === 0 && (
        <div className="fixed bottom-4 right-4 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl px-3 py-2 text-xs text-[#64748b] dark:text-[#94a3b8] shadow-lg flex items-center gap-2">
          <div className="w-3 h-3 border-2 border-[#4f46e5]/30 border-t-[#4f46e5] rounded-full animate-spin" />
          {lang === "lo" ? "ກຳລັງໂຫຼດ..." : "Loading..."}
        </div>
      )}
    </div>
  );
}
