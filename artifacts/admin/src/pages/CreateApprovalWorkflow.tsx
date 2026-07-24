import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { useLocation, useSearchParams } from "wouter";
import {
  Workflow as WorkflowIcon, ChevronLeft, ChevronDown, Save, Plus, Trash2,
  ArrowUp, ArrowDown, GripVertical, Check, Clock, Users, Search, X, GitBranch, Network,
  Award, FileText, CreditCard, AlertTriangle,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { useTheme } from "@/lib/useTheme";
import {
  saveWorkflowToAPI, getWorkflowFromAPI, mkStep, newId,
  MODULE_OPTIONS, STEP_TYPES, STEP_ACTION_TYPES, DEPT_OPTIONS, ROLE_OPTIONS,
  stepActionTypeOf, stepTypeFromActionType, actionTypeMeta,
  type Workflow, type WFStep, type ConditionRule, type BranchStep, type AssigneeType, type StepActionType,
} from "@/lib/approvalWorkflows";

const CONDITION_FIELD_OPTIONS = [
  { value: "totalArea",      lo: "ເນື້ອທີ່ນຳໃຊ້ທັງໝົດ (ຕ.ມ)", en: "Total Used Area (sqm)" },
  { value: "buildingHeight", lo: "ຄວາມສູງຂອງອາຄານ (ແມັດ)",    en: "Building Height (m)" },
  { value: "numFloors",      lo: "ຈຳນວນຊັ້ນ",               en: "Number of Floors" },
  { value: "estimatedCost",  lo: "ມູນຄ່າໂຄງການ (ກີບ)",       en: "Estimated Cost (LAK)" },
  { value: "landArea",       lo: "ເນື້ອທີ່ດິນ (ຕ.ມ)",        en: "Land / Ground Area (sqm)" },
];
const CONDITION_OP_OPTIONS = [
  { value: "lt",  lo: "ໜ້ອຍກວ່າ",         en: "is less than" },
  { value: "lte", lo: "ໜ້ອຍກວ່າ ຫຼື ເທົ່າ", en: "is at most" },
  { value: "gt",  lo: "ຫຼາຍກວ່າ",          en: "is greater than" },
  { value: "gte", lo: "ຫຼາຍກວ່າ ຫຼື ເທົ່າ", en: "is at least" },
  { value: "eq",  lo: "ເທົ່າກັນ",           en: "equals" },
];

void STEP_TYPES; // retained import for legacy types; builder now drives canonical action types
// Branch sub-steps support the actionable runtime types (no CREATE/CONDITION nesting).
const BRANCH_ACTION_TYPES = STEP_ACTION_TYPES.filter((s) =>
  ["APPROVE", "VERIFY", "CC_RECEIVE", "INTEGRATE_API"].includes(s.value)
);

const PW = "var(--ws-primary,#0035BD)";
function mkBranchStep(): BranchStep {
  return { id: newId(), name: "", stepType: "approve", stepActionType: "APPROVE", slaHours: 24 };
}

// ── Select component ──────────────────────────────────────────────────────────
function Select({ value, onChange, options, isDark, minWidth = 120 }: {
  value: string; onChange: (v: string) => void;
  options: { value: string; label: string; color?: string }[];
  isDark: boolean; minWidth?: number;
}) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ top: number; left: number; width: number } | null>(null);
  const ref = useRef<HTMLButtonElement>(null);
  const cur = options.find((o) => o.value === value);
  const toggle = () => {
    if (open) { setOpen(false); return; }
    const r = ref.current!.getBoundingClientRect();
    // Flip the panel above the button when there isn't room below (e.g. last step near the viewport bottom).
    const estH = Math.min(260, options.length * 38 + 10);
    const spaceBelow = window.innerHeight - r.bottom;
    const flipUp = spaceBelow < estH + 12 && r.top > spaceBelow;
    setAnchor({ top: flipUp ? r.top - estH - 6 : r.bottom + 4, left: r.left, width: Math.max(r.width, minWidth) });
    setOpen(true);
  };
  return (
    <>
      <button ref={ref} type="button" onClick={toggle} style={{ minWidth }}
        className={`inline-flex items-center justify-between gap-2 h-10 px-3 rounded-lg border text-[13px] w-full transition-colors ${open ? "border-[var(--ws-primary,#0035BD)] ring-2 ring-[rgba(var(--ws-primary-rgb,0,53,189),0.15)]" : isDark ? "border-[#30363d] hover:bg-white/5" : "border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8f9fc]"} ${isDark ? "bg-[#0d1117] text-white" : "bg-white dark:bg-[#1a1d2e] text-[#0f172a] dark:text-white"}`}>
        <span className="truncate flex items-center gap-1.5">
          {cur?.color && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: cur.color }} />}
          {cur ? cur.label : "—"}
        </span>
        <ChevronDown size={13} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""} ${isDark ? "text-white/40" : "text-[#94a3b8]"}`} />
      </button>
      {open && anchor && createPortal(
        <>
          <div className="fixed inset-0 z-[9998]" onMouseDown={() => setOpen(false)} />
          <div className={`fixed z-[9999] rounded-xl border shadow-xl py-1 max-h-[260px] overflow-y-auto ${isDark ? "bg-[#161b22] border-[#30363d]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348]"}`}
            style={{ top: anchor.top, left: anchor.left, width: anchor.width }}>
            {options.map((o) => {
              const sel = o.value === value;
              return (
                <button key={o.value} type="button" onClick={() => { onChange(o.value); setOpen(false); }}
                  className={`flex items-center justify-between gap-2 w-full px-3 py-2 text-left text-[13px] transition-colors ${sel ? (isDark ? "bg-[rgba(var(--ws-primary-rgb,0,53,189),0.15)] text-[#7ba4f4] font-medium" : "bg-[var(--ws-primary,#0035BD)]/[0.06] text-[var(--ws-primary,#0035BD)] font-medium") : isDark ? "text-white/80 hover:bg-white/5" : "text-[#0f172a] dark:text-white hover:bg-[#f8f9fc]"}`}>
                  <span className="flex items-center gap-2 truncate">
                    {o.color && <span className="w-2 h-2 rounded-full shrink-0" style={{ background: o.color }} />}
                    {o.label}
                  </span>
                  {sel && <Check size={13} className="shrink-0 text-[var(--ws-primary,#0035BD)]" />}
                </button>
              );
            })}
          </div>
        </>, document.body)}
    </>
  );
}

// ── Compact Select (h-8, text-[11px]) for branch steps ──────────────────────
function SmallSelect({ value, onChange, options, isDark }: {
  value: string; onChange: (v: string) => void;
  options: { value: string; label: string; color?: string }[];
  isDark: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ top: number; left: number; width: number } | null>(null);
  const ref = useRef<HTMLButtonElement>(null);
  const cur = options.find((o) => o.value === value);
  const toggle = () => {
    if (open) { setOpen(false); return; }
    const r = ref.current!.getBoundingClientRect();
    const estH = Math.min(200, options.length * 34 + 10);
    const spaceBelow = window.innerHeight - r.bottom;
    const flipUp = spaceBelow < estH + 12 && r.top > spaceBelow;
    setAnchor({ top: flipUp ? r.top - estH - 6 : r.bottom + 4, left: r.left, width: Math.max(r.width, 120) });
    setOpen(true);
  };
  return (
    <>
      <button ref={ref} type="button" onClick={toggle}
        className={`inline-flex items-center justify-between gap-1.5 h-8 px-2.5 rounded-lg border text-[11px] w-full transition-colors ${open ? "border-[var(--ws-primary,#0035BD)] ring-1 ring-[rgba(var(--ws-primary-rgb,0,53,189),0.15)]" : isDark ? "border-[#30363d] hover:bg-white/5" : "border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8f9fc]"} ${isDark ? "bg-[#0d1117] text-white" : "bg-white dark:bg-[#1a1d2e] text-[#0f172a] dark:text-white"}`}>
        <span className="truncate flex items-center gap-1">
          {cur?.color && <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: cur.color }} />}
          {cur ? cur.label : "—"}
        </span>
        <ChevronDown size={11} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""} ${isDark ? "text-white/40" : "text-[#94a3b8]"}`} />
      </button>
      {open && anchor && createPortal(
        <>
          <div className="fixed inset-0 z-[9998]" onMouseDown={() => setOpen(false)} />
          <div className={`fixed z-[9999] rounded-xl border shadow-xl py-1 max-h-[200px] overflow-y-auto ${isDark ? "bg-[#161b22] border-[#30363d]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348]"}`}
            style={{ top: anchor.top, left: anchor.left, width: anchor.width }}>
            {options.map((o) => {
              const sel = o.value === value;
              return (
                <button key={o.value} type="button" onClick={() => { onChange(o.value); setOpen(false); }}
                  className={`flex items-center gap-2 w-full px-3 py-2 text-left text-[11px] transition-colors ${sel ? (isDark ? "bg-[rgba(var(--ws-primary-rgb,0,53,189),0.15)] text-[#7ba4f4] font-medium" : "bg-[var(--ws-primary,#0035BD)]/[0.06] text-[var(--ws-primary,#0035BD)] font-medium") : isDark ? "text-white/80 hover:bg-white/5" : "text-[#0f172a] dark:text-white hover:bg-[#f8f9fc]"}`}>
                  {o.color && <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: o.color }} />}
                  {o.label}
                </button>
              );
            })}
          </div>
        </>, document.body)}
    </>
  );
}

interface UserOption { id: string; display: string; role: string; initials: string; subtitle?: string; profileImage?: string; }

// ── Hybrid assignee picker — one grouped dropdown: Role Groups OR Individual Staff ──
interface RoleOption { id: string; label: string; }
type AssigneePatch = { assigneeType?: AssigneeType; roleId?: string; assignedUserId?: string };

function AssigneeSelect({ value, onChange, users, roles, isDark, isLo }: {
  value: { assigneeType?: AssigneeType; roleId?: string; assignedUserId?: string };
  onChange: (patch: AssigneePatch) => void;
  users: UserOption[]; roles: RoleOption[]; isDark: boolean; isLo: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [anchor, setAnchor] = useState<{ top: number; left: number; width: number } | null>(null);
  const ref = useRef<HTMLButtonElement>(null);

  // Resolve the current selection (role takes precedence when both somehow present).
  const selRole = value.assigneeType === "ROLE" ? roles.find((r) => r.id === value.roleId) : undefined;
  const selUser = value.assigneeType === "USER" ? users.find((u) => u.id === value.assignedUserId) : undefined;
  const isLineManager = value.assigneeType === "LINE_MANAGER";

  const q = query.trim().toLowerCase();
  const roleMatches = roles.filter((r) => !q || r.label.toLowerCase().includes(q));
  const userMatches = users.filter((u) => !q || u.display.toLowerCase().includes(q) || u.role.toLowerCase().includes(q));

  const toggle = () => {
    if (open) { setOpen(false); setQuery(""); return; }
    const r = ref.current!.getBoundingClientRect();
    // Grouped panel can be tall; flip above when the button sits low in the viewport.
    const estH = 300;
    const spaceBelow = window.innerHeight - r.bottom;
    const flipUp = spaceBelow < estH + 12 && r.top > spaceBelow;
    setAnchor({ top: flipUp ? r.top - estH - 6 : r.bottom + 4, left: r.left, width: Math.max(r.width, 260) });
    setOpen(true);
  };
  const close = () => { setOpen(false); setQuery(""); };
  const pickRole = (id: string) => { onChange({ assigneeType: "ROLE", roleId: id, assignedUserId: undefined }); close(); };
  const pickUser = (id: string) => { onChange({ assigneeType: "USER", assignedUserId: id, roleId: undefined }); close(); };
  const pickLineManager = () => { onChange({ assigneeType: "LINE_MANAGER", roleId: undefined, assignedUserId: undefined }); close(); };
  const clear = () => { onChange({ assigneeType: undefined, roleId: undefined, assignedUserId: undefined }); close(); };

  const sectionHdr = isDark ? "text-[#7d8590]" : "text-[#94a3b8]";

  return (
    <>
      <button ref={ref} type="button" onClick={toggle}
        className={`inline-flex items-center justify-between gap-2 h-10 px-3 rounded-lg border text-[13px] w-full transition-colors ${open ? "border-[var(--ws-primary,#0035BD)] ring-2 ring-[rgba(var(--ws-primary-rgb,0,53,189),0.15)]" : isDark ? "border-[#30363d] hover:bg-white/5" : "border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8f9fc]"} ${isDark ? "bg-[#0d1117] text-white" : "bg-white dark:bg-[#1a1d2e] text-[#0f172a] dark:text-white"}`}>
        {isLineManager ? (
          <span className="flex items-center gap-2 truncate min-w-0">
            <span className="w-5 h-5 rounded-md flex items-center justify-center shrink-0" style={{ background: "rgba(var(--ws-primary-rgb,0,53,189),0.102)" }}>
              <Network size={12} style={{ color: PW }} />
            </span>
            <span className="truncate text-[12px] font-medium">{isLo ? "ຫົວໜ້າສາຍກົງ" : "Line Manager"}</span>
          </span>
        ) : selRole ? (
          <span className="flex items-center gap-2 truncate min-w-0">
            <span className="w-5 h-5 rounded-md flex items-center justify-center shrink-0" style={{ background: "rgba(var(--ws-primary-rgb,0,53,189),0.102)" }}>
              <Users size={12} style={{ color: PW }} />
            </span>
            <span className="truncate text-[12px] font-medium">{selRole.label}</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${isDark ? "bg-white/10 text-[#7d8590]" : "bg-[var(--ws-primary,#0035BD)]/[0.07] text-[var(--ws-primary,#0035BD)]"}`}>{isLo ? "ກຸ່ມ" : "Group"}</span>
          </span>
        ) : selUser ? (
          <span className="flex items-center gap-2 truncate min-w-0">
            {selUser.profileImage
              ? <img src={selUser.profileImage} alt={selUser.display} className="w-5 h-5 rounded-full object-cover shrink-0" />
              : <span className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0" style={{ background: PW }}>{selUser.initials}</span>}
            <span className="truncate text-[12px] font-medium">{selUser.display}</span>
          </span>
        ) : (
          <span className={`truncate text-[12px] ${isDark ? "text-[#484f58]" : "text-[#94a3b8]"}`}>
            {isLo ? "ເລືອກຜູ້ຮັບຜິດຊອບ" : "Assign role or user..."}
          </span>
        )}
        <div className="flex items-center gap-1 shrink-0">
          {(selRole || selUser || isLineManager) && (
            <span onClick={(e) => { e.stopPropagation(); clear(); }}
              className="w-4 h-4 rounded-full flex items-center justify-center text-[#94a3b8] hover:text-red-500 hover:bg-red-100 transition-colors cursor-pointer">
              <X size={10} />
            </span>
          )}
          <ChevronDown size={13} className={`transition-transform ${open ? "rotate-180" : ""} ${isDark ? "text-white/40" : "text-[#94a3b8]"}`} />
        </div>
      </button>
      {open && anchor && createPortal(
        <>
          <div className="fixed inset-0 z-[9998]" onMouseDown={close} />
          <div className={`fixed z-[9999] rounded-xl border shadow-xl overflow-hidden ${isDark ? "bg-[#161b22] border-[#30363d]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348]"}`}
            style={{ top: anchor.top, left: anchor.left, width: anchor.width, fontFamily: '"Noto Sans Lao", Inter, sans-serif' }}>
            {/* Search */}
            <div className={`px-3 py-2 border-b ${isDark ? "border-[#30363d]" : "border-[#f1f5f9]"}`}>
              <div className="flex items-center gap-2">
                <Search size={12} className={isDark ? "text-[#484f58]" : "text-[#94a3b8]"} />
                <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)}
                  placeholder={isLo ? "ຄົ້ນຫາ ບົດບາດ ຫຼື ພະນັກງານ..." : "Search role or staff..."}
                  className={`flex-1 text-[12px] bg-transparent outline-none ${isDark ? "text-white placeholder-[#484f58]" : "text-[#0f172a] dark:text-white placeholder-[#94a3b8]"}`} />
              </div>
            </div>
            <div className="max-h-[260px] overflow-y-auto py-1">
              {/* Special: Submitter's Line Manager — routes dynamically at runtime, no static role/user */}
              <button type="button" onClick={pickLineManager}
                className={`flex items-center justify-between gap-2 w-full px-3 py-2.5 text-left text-[12px] border-b transition-colors ${isDark ? "border-[#30363d]" : "border-[#f1f5f9]"} ${isLineManager ? (isDark ? "bg-[rgba(var(--ws-primary-rgb,0,53,189),0.15)] text-[#7ba4f4]" : "bg-[var(--ws-primary,#0035BD)]/[0.06] text-[var(--ws-primary,#0035BD)]") : isDark ? "text-white/80 hover:bg-white/5" : "text-[#0f172a] dark:text-white hover:bg-[#f8f9fc]"}`}>
                <span className="flex items-center gap-2 truncate min-w-0">
                  <span className="w-6 h-6 rounded-md flex items-center justify-center shrink-0" style={{ background: isLineManager ? PW : isDark ? "rgba(255,255,255,0.08)" : "#eef2ff" }}>
                    <Network size={12} style={{ color: isLineManager ? "#fff" : PW }} />
                  </span>
                  <span className="flex flex-col min-w-0">
                    <span className="truncate font-medium">{isLo ? "ຫົວໜ້າສາຍກົງຂອງຜູ້ຍື່ນ" : "Submitter's Line Manager"}</span>
                    <span className={`truncate text-[10px] ${isDark ? "text-[#7d8590]" : "text-[#94a3b8]"}`}>{isLo ? "Submitter's Line Manager" : "ຫົວໜ້າສາຍກົງຂອງຜູ້ຍື່ນ"}</span>
                  </span>
                </span>
                {isLineManager && <Check size={12} className="shrink-0 text-[var(--ws-primary,#0035BD)]" />}
              </button>

              {/* Clear */}
              {(selRole || selUser || isLineManager) && (
                <button type="button" onClick={clear}
                  className={`flex items-center gap-2 w-full px-3 py-2 text-left text-[12px] transition-colors ${isDark ? "text-[#7d8590] hover:bg-white/5" : "text-[#64748b] hover:bg-[#f8f9fc]"}`}>
                  <X size={12} />{isLo ? "ຍົກເລີກການມອບໝາຍ" : "Clear assignment"}
                </button>
              )}

              {/* Section 1: Role Groups (shared queue) */}
              {roleMatches.length > 0 && (
                <>
                  <div className={`px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wide ${sectionHdr}`}>
                    👥 {isLo ? "ບົດບາດ/ກຸ່ມ" : "Role Groups"}
                  </div>
                  {roleMatches.map((r) => {
                    const sel = value.assigneeType === "ROLE" && r.id === value.roleId;
                    return (
                      <button key={r.id} type="button" onClick={() => pickRole(r.id)}
                        className={`flex items-center justify-between gap-2 w-full px-3 py-2 text-left text-[12px] transition-colors ${sel ? (isDark ? "bg-[rgba(var(--ws-primary-rgb,0,53,189),0.15)] text-[#7ba4f4]" : "bg-[var(--ws-primary,#0035BD)]/[0.06] text-[var(--ws-primary,#0035BD)]") : isDark ? "text-white/80 hover:bg-white/5" : "text-[#0f172a] dark:text-white hover:bg-[#f8f9fc]"}`}>
                        <span className="flex items-center gap-2 truncate min-w-0">
                          <span className="w-6 h-6 rounded-md flex items-center justify-center shrink-0" style={{ background: sel ? PW : isDark ? "rgba(255,255,255,0.08)" : "#eef2ff" }}>
                            <Users size={12} style={{ color: sel ? "#fff" : PW }} />
                          </span>
                          <span className="truncate font-medium">{r.label}</span>
                        </span>
                        {sel && <Check size={12} className="shrink-0 text-[var(--ws-primary,#0035BD)]" />}
                      </button>
                    );
                  })}
                </>
              )}

              {/* Section 2: Individual Staff (private) */}
              {userMatches.length > 0 && (
                <>
                  <div className={`px-3 pt-2 pb-1 text-[10px] font-bold uppercase tracking-wide ${sectionHdr}`}>
                    👤 {isLo ? "ພະນັກງານສ່ວນບຸກຄົນ" : "Individual Staff"}
                  </div>
                  {userMatches.map((u) => {
                    const sel = value.assigneeType === "USER" && u.id === value.assignedUserId;
                    return (
                      <button key={u.id} type="button" onClick={() => pickUser(u.id)}
                        className={`flex items-center justify-between gap-2 w-full px-3 py-2 text-left text-[12px] transition-colors ${sel ? (isDark ? "bg-[rgba(var(--ws-primary-rgb,0,53,189),0.15)] text-[#7ba4f4]" : "bg-[var(--ws-primary,#0035BD)]/[0.06] text-[var(--ws-primary,#0035BD)]") : isDark ? "text-white/80 hover:bg-white/5" : "text-[#0f172a] dark:text-white hover:bg-[#f8f9fc]"}`}>
                        <span className="flex items-center gap-2.5 truncate min-w-0">
                          {u.profileImage
                            ? <img src={u.profileImage} alt={u.display} className="w-8 h-8 rounded-full object-cover shrink-0" />
                            : <span className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0" style={{ background: sel ? PW : "#64748b" }}>{u.initials}</span>}
                          <span className="flex flex-col min-w-0">
                            <span className="flex items-center gap-1.5 min-w-0">
                              <span className="truncate font-medium">{u.display}</span>
                              <span className={`text-[9px] px-1.5 py-px rounded-full shrink-0 font-semibold ${isDark ? "bg-white/10 text-[#7d8590]" : "bg-[var(--ws-primary,#0035BD)]/[0.07] text-[var(--ws-primary,#0035BD)]"}`}>{roles.find((r) => r.id === u.role)?.label || u.role}</span>
                            </span>
                            {u.subtitle && <span className={`truncate text-[10px] ${isDark ? "text-[#7d8590]" : "text-[#94a3b8]"}`}>{u.subtitle}</span>}
                          </span>
                        </span>
                        {sel && <Check size={12} className="shrink-0 text-[var(--ws-primary,#0035BD)]" />}
                      </button>
                    );
                  })}
                </>
              )}

              {roleMatches.length === 0 && userMatches.length === 0 && (
                <p className={`text-center text-[12px] py-3 ${isDark ? "text-[#7d8590]" : "text-[#94a3b8]"}`}>{isLo ? "ບໍ່ພົບ" : "No matches"}</p>
              )}
            </div>
          </div>
        </>, document.body)}
    </>
  );
}

// ── Branch step row — full step with assignee + SLA, like a normal step ─────────
function BranchStepRow({ bs, onUpdate, onRemove, isDark, isLo, users, roles }: {
  bs: BranchStep;
  onUpdate: (patch: Partial<BranchStep>) => void;
  onRemove: () => void;
  isDark: boolean;
  isLo: boolean;
  users: UserOption[];
  roles: RoleOption[];
}) {
  const bsActionType = stepActionTypeOf(bs);
  const meta = actionTypeMeta(bsActionType);
  return (
    <div className={`rounded-lg border p-2 space-y-1.5 ${isDark ? "border-[#30363d] bg-[#0d1117]/60" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"}`}>
      {/* Row 1: indicator + name + type + delete */}
      <div className="flex items-center gap-2">
        <span className="w-5 h-5 rounded-full flex items-center justify-center shrink-0" style={{ background: meta.color }}>
          <span className="text-[9px] font-bold text-white">✓</span>
        </span>
        <input
          value={bs.name}
          onChange={(e) => onUpdate({ name: e.target.value })}
          placeholder={isLo ? "ຊື່ຂັ້ນຕອນ..." : "Step name..."}
          className={`flex-1 h-8 px-2.5 rounded-lg border text-[12px] focus:outline-none focus:ring-1 focus:ring-[rgba(var(--ws-primary-rgb,0,53,189),0.2)] focus:border-[var(--ws-primary,#0035BD)] transition-colors min-w-0 ${isDark ? "bg-[#0d1117] border-[#30363d] text-white placeholder-[#484f58]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#0f172a] dark:text-white placeholder-[#94a3b8]"}`}
        />
        <div className="w-[120px] shrink-0">
          <SmallSelect isDark={isDark} value={bsActionType}
            onChange={(v) => { const at = v as StepActionType; onUpdate({ stepActionType: at, stepType: stepTypeFromActionType(at) }); }}
            options={BRANCH_ACTION_TYPES.map((s) => ({ value: s.value, label: isLo ? s.lo : s.en, color: s.color }))}
          />
        </div>
        <button type="button" onClick={onRemove}
          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-colors ${isDark ? "text-[#7d8590] hover:text-red-400 hover:bg-red-400/10" : "text-[#94a3b8] hover:text-red-500 hover:bg-red-50"}`}>
          <Trash2 size={12} />
        </button>
      </div>
      {/* Row 2: assignee + SLA (indented under the indicator) */}
      <div className="flex items-center gap-2 pl-7">
        <div className="flex-1 min-w-0">
          <AssigneeSelect
            value={{ assigneeType: bs.assigneeType, roleId: bs.roleId, assignedUserId: bs.assignedUserId }}
            onChange={(patch) => onUpdate(patch)}
            users={users} roles={roles} isDark={isDark} isLo={isLo} />
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Clock size={11} className={isDark ? "text-[#7d8590]" : "text-[#94a3b8]"} />
          <input type="number" min={0} value={bs.slaHours}
            onChange={(e) => onUpdate({ slaHours: Number(e.target.value) || 0 })}
            className={`w-14 h-9 px-2 rounded-lg border text-[12px] text-center focus:outline-none focus:ring-1 focus:ring-[rgba(var(--ws-primary-rgb,0,53,189),0.2)] focus:border-[var(--ws-primary,#0035BD)] transition-colors ${isDark ? "bg-[#0d1117] border-[#30363d] text-white" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#0f172a] dark:text-white"}`}
          />
          <span className={`text-[10px] ${isDark ? "text-[#7d8590]" : "text-[#94a3b8]"}`}>{isLo ? "ຊມ" : "h"}</span>
        </div>
      </div>
    </div>
  );
}

// ── Payment Formula Builder ────────────────────────────────────────────────────
const FORMULA_VARS = [
  { token: "[Total_Area]",         lo: "ເນື້ອທີ່ທັງໝົດ",      en: "Total Area",         unit: "ຕ.ມ" },
  { token: "[Rate_Per_Sqm]",       lo: "ອັດຕາຕໍ່ ຕ.ມ",         en: "Rate per Sqm",       unit: "₭" },
  { token: "[Num_Floors]",         lo: "ຈຳນວນຊັ້ນ",            en: "No. of Floors",      unit: "" },
  { token: "[Base_Fee]",           lo: "ຄ່າທຳນຽມພື້ນຖານ",      en: "Base Fee",           unit: "₭" },
  { token: "[Building_Type_Rate]", lo: "ອັດຕາປະເພດອາຄານ",      en: "Building Type Rate", unit: "₭" },
];
const OPS = ["+", "−", "×", "÷", "(", ")", "="];
const OP_MAP: Record<string, string> = { "−": "-", "×": "*", "÷": "/", "=": "=" };

function FormulaBuilder({
  value,
  onChange,
  isDark,
  t,
}: {
  value: string;
  onChange: (v: string) => void;
  isDark: boolean;
  t: (lo: string, en: string) => string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const insert = (text: string) => {
    const el = inputRef.current;
    if (!el) { onChange(value + text); return; }
    el.focus();
    const s = el.selectionStart ?? value.length;
    const e = el.selectionEnd ?? s;
    const next = value.slice(0, s) + text + value.slice(e);
    onChange(next);
    requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = s + text.length; });
  };

  const backspace = () => {
    const el = inputRef.current;
    if (!el) return;
    el.focus();
    const s = el.selectionStart ?? 0;
    const e = el.selectionEnd ?? s;
    if (s !== e) { onChange(value.slice(0, s) + value.slice(e)); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = s; }); }
    else if (s > 0) { onChange(value.slice(0, s - 1) + value.slice(s)); requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = s - 1; }); }
  };

  const varBtn = `group flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-all hover:scale-[1.03] active:scale-100 cursor-pointer select-none ${isDark ? "bg-amber-900/20 border-amber-700/40 text-amber-200 hover:bg-amber-700/35 hover:border-amber-500/60" : "bg-white dark:bg-[#1a1d2e] border-amber-300 text-amber-700 hover:bg-amber-50 hover:border-amber-400 shadow-sm"}`;
  const opBtn = `w-9 h-9 rounded-lg border text-[14px] font-bold transition-all hover:scale-110 active:scale-100 cursor-pointer ${isDark ? "bg-amber-900/20 border-amber-700/40 text-amber-300 hover:bg-amber-700/30" : "bg-white dark:bg-[#1a1d2e] border-amber-300 text-amber-700 hover:bg-amber-100 shadow-sm"}`;
  const labelCls = `text-[10px] font-semibold uppercase tracking-wide mb-1.5 ${isDark ? "text-[#fbbf24]/40" : "text-amber-400"}`;
  const dividerCls = `w-px h-3 ${isDark ? "bg-amber-700/50" : "bg-amber-200"}`;

  return (
    <div className="space-y-3">
      <label className={`text-[11px] font-semibold block ${isDark ? "text-[#fbbf24]/70" : "text-amber-600"}`}>
        {t("ສ້າງສູດຄຳນວນ", "Build Formula")}
      </label>

      {/* Variable chips */}
      <div>
        <p className={labelCls}>{t("ເລືອກຕົວແປ", "Pick a variable — click to insert")}</p>
        <div className="flex flex-wrap gap-1.5">
          {FORMULA_VARS.map((v) => (
            <button key={v.token} type="button" onClick={() => insert(v.token)} title={v.unit ? `${t(v.lo, v.en)} (${v.unit})` : t(v.lo, v.en)} className={varBtn}>
              <span className="font-mono text-[10px] opacity-60">{v.token}</span>
              <span className={dividerCls} />
              <span>{t(v.lo, v.en)}</span>
              {v.unit && <span className={`text-[9px] ${isDark ? "text-amber-500/60" : "text-amber-400"}`}>{v.unit}</span>}
            </button>
          ))}
        </div>
      </div>

      {/* Operators */}
      <div>
        <p className={labelCls}>{t("ເຄື່ອງໝາຍ", "Operators")}</p>
        <div className="flex gap-1.5 flex-wrap items-center">
          {OPS.map((op) => (
            <button key={op} type="button" onClick={() => insert(` ${OP_MAP[op] ?? op} `)} className={opBtn}>{op}</button>
          ))}
          <button type="button" onClick={backspace} title="Backspace"
            className={`w-9 h-9 rounded-lg border text-[13px] transition-all hover:scale-110 active:scale-100 cursor-pointer ${isDark ? "bg-red-900/20 border-red-700/40 text-red-300 hover:bg-red-700/30" : "bg-red-50 border-red-200 text-red-500 hover:bg-red-100"}`}>⌫</button>
          {value && (
            <button type="button" onClick={() => onChange("")} title={t("ລ້າງສູດ", "Clear formula")}
              className={`px-3 h-9 rounded-lg border text-[11px] font-medium transition-all hover:scale-105 active:scale-100 cursor-pointer ${isDark ? "bg-[#161b22] border-[#30363d] text-[#7d8590] hover:text-red-400 hover:border-red-800" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#94a3b8] hover:text-red-500 hover:border-red-300"}`}>
              {t("ລ້າງ", "Clear")}
            </button>
          )}
        </div>
      </div>

      {/* Formula display / editable input */}
      <div className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 transition-colors focus-within:ring-2 focus-within:ring-amber-400/20 ${isDark ? "bg-[#0d1117] border-[#d97706]/30 focus-within:border-amber-500/50" : "bg-white dark:bg-[#1a1d2e] border-amber-300 focus-within:border-amber-400"}`}>
        <span className={`text-[12px] font-bold shrink-0 ${isDark ? "text-amber-500" : "text-amber-400"}`}>=</span>
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("[Total_Area] * [Rate_Per_Sqm] + [Base_Fee]", "[Total_Area] * [Rate_Per_Sqm] + [Base_Fee]")}
          className={`flex-1 bg-transparent text-[13px] font-mono focus:outline-none ${isDark ? "text-amber-100 placeholder-[#d97706]/30" : "text-[#0f172a] dark:text-white placeholder-amber-300"}`}
        />
      </div>
      <p className={`text-[10px] ${isDark ? "text-[#fbbf24]/40" : "text-amber-400"}`}>
        {t("ກົດຕົວແປ ຫຼື ເຄື່ອງໝາຍ ເພື່ອໃສ່ລົງສູດ, ຫຼື ພິມໂດຍກົງໃນຊ່ອງ", "Click a variable or operator to insert, or type directly in the field")}
      </p>
    </div>
  );
}

// ── mts-admin API adapter ─────────────────────────────────────────────────
// The Public-Works page expects /users, /roles, /org-units, /document-templates.
// mts-admin's backend exposes /api/system-users, /api/role-permissions and
// /api/document-templates (mts-admin/src/pages/DocumentTemplatesPage.tsx);
// org-units has no equivalent yet, so that one still degrades to "none".
const api = {
  get: async <T = any,>(path: string): Promise<T> => {
    try {
      if (path.startsWith("/users")) {
        const r = await fetch("/api/system-users", { credentials: "include" });
        const raw = r.ok ? await r.json() : [];
        const list = Array.isArray(raw) ? raw : (raw?.data ?? []);
        return {
          data: list.map((u: any) => ({
            id: String(u.id),
            firstName: u.name ?? "",
            lastName: "",
            username: u.email ?? "",
            role: u.role ?? "",
            email: u.email ?? null,
            phone: u.phone ?? null,
            profileImage: u.profileImage ?? u.profile_image ?? null,
          })),
        } as T;
      }
      if (path.startsWith("/roles")) {
        const r = await fetch("/api/role-permissions", { credentials: "include" });
        const raw = r.ok ? await r.json() : [];
        const list = Array.isArray(raw) ? raw : (raw?.data ?? []);
        return {
          roles: list.map((x: any) => ({
            id: x.roleName ?? x.role_name ?? String(x.id),
            name:
              x.displayNameLao ?? x.display_name_lao ?? x.displayNameEn ??
              x.display_name_en ?? x.roleName ?? x.role_name,
            description: null,
            group: undefined,
          })),
        } as T;
      }
      if (path.startsWith("/org-units")) return [] as unknown as T;
      const r = await fetch("/api" + path, { credentials: "include" });
      return (r.ok ? await r.json() : null) as T;
    } catch {
      if (path.startsWith("/roles")) return { roles: [] } as T;
      if (path.startsWith("/document-templates")) return { data: [] } as T;
      return { data: [] } as T;
    }
  },
};

// ── Main component ────────────────────────────────────────────────────────────
export default function CreateApprovalWorkflow() {
  const { language } = useLanguage();
  const lang = language as "lo" | "en";
  const t = (lo: string, en: string) => (lang === "lo" ? lo : en);
  const { isDark } = useTheme();
  const isLo = lang === "lo";
  const [, navigate] = useLocation();
  const [params] = useSearchParams();
  const editId = params.get("id");

  const [nameLo, setNameLo] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [module, setModule] = useState("construction_permit");
  const [descLo, setDescLo] = useState("");
  const [descEn, setDescEn] = useState("");
  const [status, setStatus] = useState<"active" | "inactive">("active");
  const [steps, setSteps] = useState<WFStep[]>([mkStep()]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [users, setUsers] = useState<UserOption[]>([]);
  const [roleOptions, setRoleOptions] = useState<{ value: string; label: string; group?: string; name?: string }[]>([]);
  const [nodeOptions, setNodeOptions] = useState<{ value: string; label: string }[]>([]);
  // Certificate templates available for this workflow's module (Auto-Generate Certificate).
  const [templates, setTemplates] = useState<{ id: string; templateName: string }[]>([]);

  // ── Drag-and-drop state ──
  const dragIdx = useRef<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);

  useEffect(() => {
    api.get<{ data: { id: string; firstName?: string | null; lastName?: string | null; username?: string | null; role: string; email?: string | null; phone?: string | null; profileImage?: string | null }[] }>("/users?limit=200")
      .then((res) => {
        setUsers((res.data ?? []).map((u) => {
          const display = [u.firstName, u.lastName].filter(Boolean).join(" ") || u.username || u.id;
          const initials = ([u.firstName, u.lastName].filter(Boolean).map((n) => n![0]).join("") || u.username?.slice(0, 2) || "?").toUpperCase();
          return { id: u.id, display, role: u.role, initials, subtitle: u.email || u.phone || (u.username ? "@" + u.username : "") || undefined, profileImage: u.profileImage || undefined };
        }));
      })
      .catch(() => {});
    api.get<{ roles: { id: string; name: string; description?: string | null; group?: string }[] }>("/roles")
      .then((res) => {
        // Label by the actual role name (as set in Roles & Permissions), not the English description.
        const opts = (res.roles ?? []).map((r) => ({ value: r.id, label: r.name, group: r.group, name: r.name }));
        setRoleOptions([{ value: "", label: "— ບໍ່ກຳໜົດ —" }, ...opts]);
      })
      .catch(() => {});
    // Org-hierarchy nodes (department / division / sector) for optional per-step org scoping.
    Promise.all([
      api.get<any[]>("/org-units?tab=department").catch(() => []),
      api.get<any[]>("/org-units?tab=division").catch(() => []),
      api.get<any[]>("/org-units?tab=sector").catch(() => []),
      api.get<any[]>("/org-units?tab=team").catch(() => []),
    ]).then(([deps, divs, secs, teams]) => {
      const tag = (lo: string, en: string) => (isLo ? lo : en);
      const mk = (arr: any[], lo: string, en: string) => (arr ?? []).map((u) => ({ value: u.id, label: `${tag(lo, en)} · ${isLo ? u.nameLo : u.nameEn}` }));
      setNodeOptions([
        { value: "", label: isLo ? "— ທຸກໜ່ວຍງານ —" : "— Any unit —" },
        ...mk(deps, "ກົມ", "Dept"), ...mk(divs, "ພະແນກ", "Division"), ...mk(secs, "ຂະແໜງ", "Sector"), ...mk(teams, "ກຸ່ມວຽກ", "Team"),
      ]);
    });
  }, [isLo]);

  // Load active certificate templates for the selected module (re-fetch on module change).
  useEffect(() => {
    api.get<{ data: { id: string; templateName: string }[] }>(`/document-templates?module=${encodeURIComponent(module)}&active=1`)
      .then((res) => setTemplates((res.data ?? []).map((t) => ({ id: t.id, templateName: t.templateName }))))
      .catch(() => setTemplates([]));
  }, [module]);

  // Snapshot of the last-loaded/last-saved form — the unsaved-changes guard
  // below compares the live fields against this to decide whether leaving
  // the page needs confirmation. Starts as the pristine "new workflow"
  // defaults; the edit-load effect replaces it once the real record arrives.
  const [baseline, setBaseline] = useState(() => ({
    nameLo: "", nameEn: "", module: "construction_permit",
    descLo: "", descEn: "", status: "active" as "active" | "inactive", steps,
  }));

  useEffect(() => {
    if (!editId) return;
    getWorkflowFromAPI(editId).then((wf) => {
      if (wf) {
        setNameLo(wf.nameLo); setNameEn(wf.nameEn); setModule(wf.module);
        setDescLo(wf.descLo); setDescEn(wf.descEn); setStatus(wf.status);
        const loadedSteps = wf.steps.length ? wf.steps : [mkStep()];
        setSteps(loadedSteps);
        setBaseline({
          nameLo: wf.nameLo, nameEn: wf.nameEn, module: wf.module,
          descLo: wf.descLo, descEn: wf.descEn, status: wf.status, steps: loadedSteps,
        });
      }
    });
  }, [editId]);

  // ── Unsaved-changes guard ────────────────────────────────────────────────
  const dirty = useMemo(
    () =>
      JSON.stringify({ nameLo, nameEn, module, descLo, descEn, status, steps }) !==
      JSON.stringify(baseline),
    [nameLo, nameEn, module, descLo, descEn, status, steps, baseline],
  );

  // Pending exit intent — drives the unsaved-changes modal. Set when the
  // user tries to leave a dirty form (back button, breadcrumb, or a sidebar
  // link elsewhere in the app). On confirm we execute the captured intent.
  type PendingExit = { type: "nav"; href: string } | null;
  const [pendingExit, setPendingExit] = useState<PendingExit>(null);

  const guardedNavigate = useCallback(
    (href: string) => {
      if (dirty) { setPendingExit({ type: "nav", href }); return; }
      navigate(href);
    },
    [dirty, navigate],
  );

  // Browser-level beforeunload — only while the form is dirty.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  // In-app nav guard — capture-phase click listener walks up to find an
  // ancestor <a href="/..."> (covers wouter <Link>, e.g. the sidebar) and
  // intercepts navigation while the form is dirty. Stashes the target href
  // in pendingExit so the custom modal can confirm Save / Leave / Cancel.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      let el = e.target as HTMLElement | null;
      while (el && el !== document.body) {
        if (el.tagName === "A") {
          const a = el as HTMLAnchorElement;
          const href = a.getAttribute("href");
          const hrefPath = href?.split(/[?#]/)[0];
          if (href && href.startsWith("/") && hrefPath !== "/approval-workflow/create") {
            e.preventDefault();
            e.stopPropagation();
            setPendingExit({ type: "nav", href });
            return;
          }
        }
        el = el.parentElement;
      }
    };
    document.addEventListener("click", handler, true);
    return () => document.removeEventListener("click", handler, true);
  }, [dirty]);

  const card     = isDark ? "bg-[#161b22] border-[#30363d]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348]";
  const textMain = isDark ? "text-white" : "text-[#0f172a] dark:text-white";
  const textSub  = isDark ? "text-[#7d8590]" : "text-[#64748b]";
  const inputCls = `w-full h-10 px-3 rounded-lg border text-[13px] focus:outline-none focus:ring-2 focus:ring-[rgba(var(--ws-primary-rgb,0,53,189),0.15)] focus:border-[var(--ws-primary,#0035BD)] transition-colors ${isDark ? "bg-[#0d1117] border-[#30363d] text-white placeholder-[#484f58]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#0f172a] dark:text-white placeholder-[#94a3b8]"}`;
  const labelCls = `block text-xs font-semibold mb-1.5 ${textSub}`;
  const divider  = `border-t ${isDark ? "border-[#30363d]" : "border-[#f1f5f9]"}`;

  const totalSla = steps.filter((s) => s.stepType !== "condition").reduce((sum, s) => sum + (s.slaHours || 0), 0);

  // Role groups for the hybrid assignee dropdown — every role defined in
  // Roles & Permissions is selectable here (drop only the "— none —" placeholder).
  const roleGroups: RoleOption[] = roleOptions
    .filter((o) => o.value)
    .map((o) => ({ id: o.value, label: o.label }));
  // Individual-user picker: anyone holding one of those defined roles.
  const allRoleNames = new Set(roleOptions.filter((o) => o.name).map((o) => o.name as string));
  const assigneeUsers = users.filter((u) => allRoleNames.has(u.role));

  // ── Main steps helpers ────────────────────────────────────────────────────
  const updateStep = (id: string, patch: Partial<WFStep>) =>
    setSteps((s) => s.map((st) => (st.id === id ? { ...st, ...patch } : st)));
  const removeStep = (id: string) =>
    setSteps((s) => (s.length > 1 ? s.filter((st) => st.id !== id) : s));
  const addStep = () => setSteps((s) => [...s, mkStep()]);
  const addStepAt = (index: number) =>
    setSteps((s) => { const n = [...s]; n.splice(index, 0, mkStep()); return n; });
  const move = (idx: number, dir: -1 | 1) =>
    setSteps((s) => { const j = idx + dir; if (j < 0 || j >= s.length) return s; const n = [...s]; [n[idx], n[j]] = [n[j], n[idx]]; return n; });

  // ── Drag-and-drop handlers ────────────────────────────────────────────────
  const handleDragStart = (idx: number) => { dragIdx.current = idx; };
  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (dragIdx.current !== null && dragIdx.current !== idx) setDragOver(idx);
  };
  const handleDrop = (idx: number) => {
    if (dragIdx.current === null || dragIdx.current === idx) { setDragOver(null); return; }
    setSteps((s) => {
      const n = [...s];
      const [dragged] = n.splice(dragIdx.current!, 1);
      n.splice(idx, 0, dragged);
      return n;
    });
    dragIdx.current = null;
    setDragOver(null);
  };
  const handleDragEnd = () => { dragIdx.current = null; setDragOver(null); };

  // ── Condition rule helpers ───────────────────────────────────────────────
  const addConditionRule = (stepId: string) => {
    const st = steps.find((s) => s.id === stepId);
    if (!st) return;
    const newRule: ConditionRule = { id: newId(), field: "totalArea", op: "gte", value: "" };
    updateStep(stepId, { conditionRules: [...(st.conditionRules ?? []), newRule] });
  };
  const removeConditionRule = (stepId: string, ruleId: string) => {
    const st = steps.find((s) => s.id === stepId);
    if (!st) return;
    updateStep(stepId, { conditionRules: (st.conditionRules ?? []).filter((r) => r.id !== ruleId) });
  };
  const updateConditionRule = (stepId: string, ruleId: string, patch: Partial<ConditionRule>) => {
    const st = steps.find((s) => s.id === stepId);
    if (!st) return;
    updateStep(stepId, { conditionRules: (st.conditionRules ?? []).map((r) => r.id === ruleId ? { ...r, ...patch } : r) });
  };

  // ── Branch step helpers ──────────────────────────────────────────────────
  const addBranchStep = (stepId: string, branch: "branchA" | "branchB") =>
    setSteps((s) => s.map((st) => st.id !== stepId ? st : {
      ...st,
      [branch]: [...(st[branch] ?? []), mkBranchStep()],
    }));
  const removeBranchStep = (stepId: string, branch: "branchA" | "branchB", bsId: string) =>
    setSteps((s) => s.map((st) => st.id !== stepId ? st : {
      ...st,
      [branch]: (st[branch] ?? []).filter((bs) => bs.id !== bsId),
    }));
  const updateBranchStep = (stepId: string, branch: "branchA" | "branchB", bsId: string, patch: Partial<BranchStep>) =>
    setSteps((s) => s.map((st) => st.id !== stepId ? st : {
      ...st,
      [branch]: (st[branch] ?? []).map((bs) => bs.id === bsId ? { ...bs, ...patch } : bs),
    }));

  const conditionSummary = (st: WFStep) => {
    const rules = st.conditionRules ?? [];
    if (rules.length === 0) return isLo ? "ຍັງບໍ່ທັນຕັ້ງເງື່ອນໄຂ" : "No rules defined";
    return rules.map((r) => {
      const fld = CONDITION_FIELD_OPTIONS.find((f) => f.value === r.field);
      const op  = CONDITION_OP_OPTIONS.find((o) => o.value === r.op);
      return `${isLo ? (fld?.lo ?? r.field) : (fld?.en ?? r.field)} ${isLo ? (op?.lo ?? r.op) : (op?.en ?? r.op)} ${r.value || "—"}`;
    }).join(" & ");
  };

  const moduleName = (v: string) => {
    const m = MODULE_OPTIONS.find((mo) => mo.value === v);
    return m ? (isLo ? m.lo : m.en) : v;
  };

  const save = async (redirectTo: string = "/approval-workflow") => {
    if (!nameLo.trim() && !nameEn.trim()) { setError(t("ກະລຸນາໃສ່ຊື່ Workflow", "Please enter a workflow name")); return; }
    if (steps.some((s) => s.stepType !== "condition" && !s.name.trim())) { setError(t("ກະລຸນາໃສ່ຊື່ທຸກຂັ້ນຕອນ", "Please name every step")); return; }
    setError(""); setSaving(true);
    try {
      const savedSteps = steps;
      const wf: Workflow = {
        id: editId || newId(),
        nameLo: nameLo.trim() || nameEn.trim(),
        nameEn: nameEn.trim() || nameLo.trim(),
        module, descLo: descLo.trim(), descEn: descEn.trim(), status, steps: savedSteps,
        updatedAt: new Date().toISOString(),
      };
      await saveWorkflowToAPI(wf);
      setBaseline({ nameLo: wf.nameLo, nameEn: wf.nameEn, module: wf.module, descLo: wf.descLo, descEn: wf.descEn, status: wf.status, steps: savedSteps });
      navigate(redirectTo);
    } catch {
      setError(t("ບໍ່ສາມາດບັນທຶກໄດ້", "Failed to save"));
    } finally {
      setSaving(false);
    }
  };

  return (
    // pt-[64px] clears the mts-admin fixed app header (64px, z-1010); without it
    // the sticky back-bar renders behind the header and can't be clicked.
    <div className="flex flex-col gap-4 min-w-0 pb-6 pt-[64px] px-4 md:px-6">
      {/* ── Top bar ── */}
      <div className={`sticky top-[64px] z-20 -mx-1 px-1 pt-1 ${isDark ? "bg-[#0d1117]" : "bg-[#f8faff]"}`}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button onClick={() => guardedNavigate("/approval-workflow")}
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border transition-colors ${isDark ? "border-[#30363d] text-white/70 hover:bg-white/5" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] hover:bg-white dark:bg-[#1a1d2e]"}`}>
              <ChevronLeft size={16} />
            </button>
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0" style={{ background: "#dbeafe" }}>
              <WorkflowIcon size={22} style={{ color: PW }} />
            </div>
            <div className="min-w-0">
              <div className={`flex items-center gap-1.5 text-[11px] ${textSub}`}>
                <span>{t("ໜ້າຫຼັກ", "Home")}</span><span>›</span>
                <span className="cursor-pointer hover:underline" onClick={() => guardedNavigate("/approval-workflow")}>{t("Approval Workflow", "Approval Workflow")}</span>
                <span>›</span>
                <span className="font-medium" style={{ color: PW }}>{editId ? t("ແກ້ໄຂ", "Edit") : t("ສ້າງໃໝ່", "New")}</span>
              </div>
              <h1 className={`text-lg font-bold ${textMain}`}>{editId ? t("ແກ້ໄຂ Workflow", "Edit Workflow") : t("ສ້າງ Workflow ໃໝ່", "Create Workflow")}</h1>
            </div>
          </div>
          <button onClick={() => save()} disabled={saving}
            className="flex items-center gap-1.5 h-10 px-5 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-60"
            style={{ background: PW }}>
            <Save size={14} />{saving ? t("ກຳລັງບັນທຶກ...", "Saving...") : t("ບັນທຶກ", "Save")}
          </button>
        </div>
      </div>

      {error && <div className="px-4 py-3 rounded-xl text-sm font-medium" style={{ background: "#fef2f2", color: "#dc2626" }}>{error}</div>}

      {/* ── General Info ── */}
      <section className={`rounded-2xl border p-5 ${card}`}>
        <h2 className={`text-sm font-bold mb-4 ${textMain}`}>{t("ຂໍ້ມູນທົ່ວໄປ", "General Information")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className={labelCls}>{t("ຊື່ (ລາວ)", "Name (Lao)")}</label><input className={inputCls} value={nameLo} onChange={(e) => setNameLo(e.target.value)} placeholder="ຂັ້ນຕອນອະນຸມັດ..." /></div>
          <div><label className={labelCls}>{t("ຊື່ (ອັງກິດ)", "Name (English)")}</label><input className={inputCls} value={nameEn} onChange={(e) => setNameEn(e.target.value)} placeholder="Approval workflow..." /></div>
          <div><label className={labelCls}>{t("ໂມດູນ", "Module")}</label><Select isDark={isDark} value={module} onChange={setModule} options={MODULE_OPTIONS.map((m) => ({ value: m.value, label: isLo ? m.lo : m.en }))} /></div>
          <div><label className={labelCls}>{t("ສະຖານະ", "Status")}</label><Select isDark={isDark} value={status} onChange={(v) => setStatus(v as "active" | "inactive")} options={[{ value: "active", label: t("ໃຊ້ງານ", "Active"), color: "#10b981" }, { value: "inactive", label: t("ປິດ", "Inactive"), color: "#94a3b8" }]} /></div>
          <div className="sm:col-span-2"><label className={labelCls}>{t("ລາຍລະອຽດ", "Description")}</label><input className={inputCls} value={isLo ? descLo : descEn} onChange={(e) => isLo ? setDescLo(e.target.value) : setDescEn(e.target.value)} placeholder={t("ຄຳອະທິບາຍສັ້ນໆ", "Short description")} /></div>
        </div>
      </section>

      {/* ── Steps Section ── */}
      <section className={`rounded-2xl border overflow-hidden ${card}`}>
        {/* Header */}
        <div className={`flex items-center justify-between px-5 py-4 border-b ${isDark ? "border-[#30363d]" : "border-[#e8edf5]"}`}>
          <div className="flex items-center gap-2.5">
            <h2 className={`text-sm font-bold ${textMain}`}>{t("ຂັ້ນຕອນການອະນຸມັດ", "Approval Steps")}</h2>
            <span className={`inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full ${isDark ? "bg-[rgba(var(--ws-primary-rgb,0,53,189),0.15)] text-[#7ba4f4]" : "bg-[#dbeafe] text-[var(--ws-primary,#0035BD)]"}`}>
              {steps.length} {isLo ? "ຂັ້ນ" : "steps"}
            </span>
            {totalSla > 0 && (
              <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${isDark ? "bg-white/5 text-[#7d8590]" : "bg-[#f1f5f9] text-[#64748b]"}`}>
                <Clock size={10} />{totalSla} {isLo ? "ຊົ່ວໂມງ" : "hrs"}
              </span>
            )}
          </div>
          <button onClick={addStep}
            className={`flex items-center gap-1.5 h-9 px-4 rounded-lg text-[12px] font-semibold border transition-colors ${isDark ? "border-[#30363d] text-white/70 hover:bg-white/5" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] hover:bg-[#f8f9fc]"}`}>
            <Plus size={13} />{t("ເພີ່ມຂັ້ນຕອນ", "Add Step")}
          </button>
        </div>

        {/* Steps list */}
        <div className={`px-5 py-5 space-y-0 ${isDark ? "bg-[#0d1117]/40" : "bg-[#f8faff]"}`}>
          {steps.map((st, idx) => {
            const actionType = stepActionTypeOf(st);
            const meta = actionTypeMeta(actionType);
            const isCondition = actionType === "CONDITION";
            const isIntegrateApi = actionType === "INTEGRATE_API";
            const isPayment = actionType === "PAYMENT";
            const isCreator = actionType === "CREATE";
            const isDragging = dragIdx.current === idx;
            const isDropTarget = dragOver === idx;
            const accentBorder = isCondition
              ? (isDark ? "border-[#7c3aed]/40" : "border-[#7c3aed]/25")
              : isPayment
              ? (isDark ? "border-[#d97706]/40" : "border-[#d97706]/25")
              : (isDark ? "border-[#30363d]" : "border-[#e2e8f0] dark:border-[#2d3348]");

            return (
              <div key={st.id}>
                {/* Drop indicator above */}
                {isDropTarget && (
                  <div className="h-1 rounded-full mx-2 mb-1" style={{ background: PW }} />
                )}

                {/* ── Step card ── */}
                <div
                  draggable
                  onDragStart={() => handleDragStart(idx)}
                  onDragOver={(e) => handleDragOver(e, idx)}
                  onDrop={() => handleDrop(idx)}
                  onDragEnd={handleDragEnd}
                  className={`rounded-2xl border overflow-hidden transition-all ${isDark ? "bg-[#161b22]" : "bg-white dark:bg-[#1a1d2e]"} ${accentBorder} ${isDragging ? "opacity-40 scale-[0.99]" : ""} ${isDropTarget ? "ring-2 ring-[rgba(var(--ws-primary-rgb,0,53,189),0.4)]" : ""}`}>

                  {/* Card header row */}
                  <div className="flex items-center gap-2.5 px-4 py-3">
                    <GripVertical size={14} className={`${textSub} cursor-grab active:cursor-grabbing shrink-0`} />

                    {/* Step number badge */}
                    {isCondition ? (
                      <div className="w-8 h-8 rotate-45 rounded-[7px] flex items-center justify-center shrink-0" style={{ background: meta.color }}>
                        <span className="-rotate-45 text-white font-bold text-[12px]">{idx + 1}</span>
                      </div>
                    ) : (
                      <span className="w-8 h-8 rounded-full flex items-center justify-center text-[12px] font-bold text-white shrink-0" style={{ background: meta.color }}>
                        {idx + 1}
                      </span>
                    )}

                    {/* Step action-type dropdown — drives runtime UI + engine behaviour */}
                    <div className="w-[150px] shrink-0">
                      <Select isDark={isDark} value={actionType}
                        onChange={(v) => {
                          const at = v as StepActionType;
                          const patch: Partial<WFStep> = { stepActionType: at, stepType: stepTypeFromActionType(at) };
                          if (at === "CONDITION" && !st.conditionRules) {
                            patch.conditionRules = [{ id: newId(), field: "totalArea", op: "gte", value: "" }];
                          }
                          updateStep(st.id, patch);
                        }}
                        options={STEP_ACTION_TYPES.map((s) => ({ value: s.value, label: isLo ? s.lo : s.en, color: s.color }))}
                        minWidth={150}
                      />
                    </div>

                    {/* Name or condition summary */}
                    {isCondition ? (
                      <div className="flex items-center gap-1.5 flex-1 min-w-0 px-1">
                        <GitBranch size={13} style={{ color: meta.color }} className="shrink-0" />
                        <span className="text-[12px] font-medium truncate" style={{ color: meta.color }}>
                          Condition: {conditionSummary(st)}
                        </span>
                      </div>
                    ) : (
                      <input value={st.name} onChange={(e) => updateStep(st.id, { name: e.target.value })}
                        placeholder={t("ຊື່ຂັ້ນຕອນ...", "Step name...")}
                        className={`flex-1 h-9 px-3 rounded-lg border text-[13px] font-medium focus:outline-none focus:ring-2 focus:ring-[rgba(var(--ws-primary-rgb,0,53,189),0.15)] focus:border-[var(--ws-primary,#0035BD)] transition-colors ${isDark ? "bg-[#0d1117] border-[#30363d] text-white placeholder-[#484f58]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#0f172a] dark:text-white placeholder-[#94a3b8]"}`}
                      />
                    )}

                    {/* Actions */}
                    <div className="flex items-center gap-0.5 shrink-0 ml-auto">
                      {!isCondition && (
                        <>
                          <button onClick={() => move(idx, -1)} disabled={idx === 0}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center disabled:opacity-25 transition-colors ${isDark ? "text-white/40 hover:bg-white/10 hover:text-white" : "text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-[#475569]"}`}>
                            <ArrowUp size={13} />
                          </button>
                          <button onClick={() => move(idx, 1)} disabled={idx === steps.length - 1}
                            className={`w-7 h-7 rounded-lg flex items-center justify-center disabled:opacity-25 transition-colors ${isDark ? "text-white/40 hover:bg-white/10 hover:text-white" : "text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-[#475569]"}`}>
                            <ArrowDown size={13} />
                          </button>
                        </>
                      )}
                      <button onClick={() => removeStep(st.id)} disabled={steps.length === 1}
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-[#dc2626] hover:bg-[#fef2f2] disabled:opacity-25 transition-colors">
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {/* ── Normal step body ── */}
                  {!isCondition && (
                    <>
                      {/* Assignee (+ SLA) — hidden only for PAYMENT (system-driven,
                          no human assignee). CREATE (ຜູ້ສ້າງ) DOES get the
                          user/role picker — it defines who may create/submit —
                          but no SLA/deadline column. */}
                      {!isPayment && (
                        <>
                          <div className={divider} />
                          <div className={`grid ${isCreator ? "grid-cols-1" : "grid-cols-[1fr_auto]"} gap-4 px-4 py-3`} style={{ paddingLeft: "calc(16px + 14px + 10px + 32px + 10px + 140px + 10px)" }}>
                            <div>
                              <label className={`text-[11px] font-semibold flex items-center gap-1 mb-1.5 ${textSub}`}>
                                <Users size={11} />{isCreator ? t("ຜູ້ສ້າງ / ຜູ້ຍື່ນ", "Creator / Submitter") : t("ຜູ້ຮັບຜິດຊອບ", "Assignee")}
                              </label>
                              <AssigneeSelect
                                value={{ assigneeType: st.assigneeType, roleId: st.roleId, assignedUserId: st.assignedUserId }}
                                onChange={(patch) => updateStep(st.id, patch)}
                                users={assigneeUsers} roles={roleGroups} isDark={isDark} isLo={isLo} />
                            </div>
                            {!isCreator && (
                              <div>
                                <label className={`text-[11px] font-semibold flex items-center gap-1 mb-1.5 ${textSub}`}>
                                  <Clock size={11} />{t("ກຳໜົດເວລາອະນຸມັດ", "SLA")}
                                </label>
                                <div className="flex items-center gap-2">
                                  <input type="number" min={0} value={st.slaHours}
                                    onChange={(e) => updateStep(st.id, { slaHours: Number(e.target.value) || 0 })}
                                    className={`w-20 h-10 px-3 rounded-lg border text-[13px] text-center focus:outline-none focus:ring-2 focus:ring-[rgba(var(--ws-primary-rgb,0,53,189),0.15)] focus:border-[var(--ws-primary,#0035BD)] transition-colors ${isDark ? "bg-[#0d1117] border-[#30363d] text-white" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#0f172a] dark:text-white"}`}
                                  />
                                  <span className={`text-[12px] font-medium ${textSub}`}>{isLo ? "ຊົ່ວໂມງ" : "hrs"}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        </>
                      )}

                      {/* ⚙️ Automation Settings — auto-generate a certificate when this step is approved */}
                      {actionType === "APPROVE" && (
                        <div className="px-4 pb-3" style={{ paddingLeft: "calc(16px + 14px + 10px + 32px + 10px + 140px + 10px)" }}>
                          <div className={`rounded-xl border p-3 ${isDark ? "bg-[#0d1117] border-[#30363d]" : "bg-[#f8faff] border-[#e2e8f0] dark:border-[#2d3348]"}`}>
                            <div className={`flex items-center gap-1.5 text-[12px] font-bold mb-2.5 ${textMain}`}>
                              <Award size={13} style={{ color: "var(--ws-primary,#0035BD)" }} />{t("ລະບົບອັດຕະໂນມັດ", "Automation Settings")}
                            </div>
                            <label className="flex items-center justify-between gap-3 cursor-pointer">
                              <span className={`text-[12px] font-medium ${textSub}`}>{t("ອະນຸມັດແບບອັດຕະໂນມັດ", "Auto-Approve")}</span>
                              <button type="button" role="switch" aria-checked={!!st.autoApprove}
                                onClick={() => updateStep(st.id, { autoApprove: !st.autoApprove })}
                                className="relative w-11 h-6 rounded-full transition-colors shrink-0"
                                style={{ background: st.autoApprove ? "var(--ws-primary,#0035BD)" : (isDark ? "#30363d" : "#cbd5e1") }}>
                                <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white dark:bg-[#1a1d2e] shadow transition-transform"
                                  style={{ transform: st.autoApprove ? "translateX(20px)" : "translateX(0)" }} />
                              </button>
                            </label>
                            {st.autoApprove && (
                              <p className={`text-[11px] mt-1.5 ${textSub}`}>
                                {t(
                                  "ຂັ້ນຕອນນີ້ຈະຜ່ານທັນທີໂດຍບໍ່ຕ້ອງລໍຖ້າຜູ້ອະນຸມັດກົດຢືນຢັນ",
                                  "This step advances immediately — no manual approver click is required.",
                                )}
                              </p>
                            )}
                            <div className={`${divider} my-2.5`} />
                            <label className="flex items-center justify-between gap-3 cursor-pointer">
                              <span className={`text-[12px] font-medium ${textSub}`}>{t("ສ້າງໃບອະນຸຍາດອັດຕະໂນມັດ", "Auto-Generate Certificate")}</span>
                              <button type="button" role="switch" aria-checked={!!st.autoGenerateCertificate}
                                onClick={() => updateStep(st.id, st.autoGenerateCertificate
                                  ? { autoGenerateCertificate: false, certificateTemplateId: undefined }
                                  : { autoGenerateCertificate: true })}
                                className="relative w-11 h-6 rounded-full transition-colors shrink-0"
                                style={{ background: st.autoGenerateCertificate ? "var(--ws-primary,#0035BD)" : (isDark ? "#30363d" : "#cbd5e1") }}>
                                <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white dark:bg-[#1a1d2e] shadow transition-transform"
                                  style={{ transform: st.autoGenerateCertificate ? "translateX(20px)" : "translateX(0)" }} />
                              </button>
                            </label>
                            {st.autoGenerateCertificate && (
                              <div className="mt-3">
                                <label className={`text-[11px] font-semibold flex items-center gap-1 mb-1.5 ${textSub}`}>
                                  <FileText size={11} />{t("ເລືອກ ເທັມເພດ ໃບອະນຸຍາດ", "Select Certificate Template")}
                                </label>
                                <div className="max-w-[320px]">
                                  <Select isDark={isDark} value={st.certificateTemplateId ?? ""}
                                    onChange={(v) => updateStep(st.id, { certificateTemplateId: v || undefined })}
                                    options={[{ value: "", label: t("— ເລືອກເທັມເພດ —", "— Select template —") }, ...templates.map((tp) => ({ value: tp.id, label: tp.templateName }))]}
                                    minWidth={260} />
                                </div>
                                {templates.length === 0 && (
                                  <p className={`text-[11px] mt-1.5 ${textSub}`}>
                                    {t("ບໍ່ມີເທັມເພດສຳລັບໂມດູນນີ້ — ສ້າງກ່ອນທີ່ໜ້າ “ຈັດການເທັມເພຼດເອກະສານ”", "No templates for this module yet — create one in Document Templates first.")}
                                  </p>
                                )}
                              </div>
                            )}
                            <div className={`${divider} my-2.5`} />
                            <label className="flex items-center justify-between gap-3 cursor-pointer">
                              <span className={`text-[12px] font-medium ${textSub}`}>{t("ຕ້ອງການລາຍເຊັນເອເລັກໂຕຣນິກ", "Require e-signature")}</span>
                              <button type="button" role="switch" aria-checked={!!st.requiresESignature}
                                onClick={() => updateStep(st.id, { requiresESignature: !st.requiresESignature })}
                                className="relative w-11 h-6 rounded-full transition-colors shrink-0"
                                style={{ background: st.requiresESignature ? "var(--ws-primary,#0035BD)" : (isDark ? "#30363d" : "#cbd5e1") }}>
                                <span className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white dark:bg-[#1a1d2e] shadow transition-transform"
                                  style={{ transform: st.requiresESignature ? "translateX(20px)" : "translateX(0)" }} />
                              </button>
                            </label>
                            {st.requiresESignature && (
                              <p className={`text-[11px] mt-1.5 ${textSub}`}>
                                {t(
                                  "ຜູ້ອະນຸມັດຕ້ອງຢືນຢັນຕົນຕົນດ້ວຍ OTP ແລະ ລາຍເຊັນເອເລັກໂຕຣນິກ ກ່ອນທີ່ການອະນຸມັດຈະຖືກບັນທຶກ",
                                  "The approver must confirm their identity with an OTP and sign before the approval is recorded.",
                                )}
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Org-node scope — narrows a ROLE assignee to one org unit (role ∩ node); not applicable for creator steps */}
                      {st.assigneeType === "ROLE" && !isCreator && (
                        <div className="px-4 pb-3" style={{ paddingLeft: "calc(16px + 14px + 10px + 32px + 10px + 140px + 10px)" }}>
                          <label className={`text-[11px] font-semibold flex items-center gap-1 mb-1.5 ${textSub}`}>
                            <Network size={11} />{t("ຂອບເຂດໜ່ວຍງານ (ທາງເລືອກ)", "Org-unit scope (optional)")}
                          </label>
                          <div className="max-w-[320px]">
                            <Select isDark={isDark} value={st.targetOrgNodeId ?? ""}
                              onChange={(v) => updateStep(st.id, { targetOrgNodeId: v || undefined })}
                              options={nodeOptions} minWidth={260} />
                          </div>
                          <p className={`text-[11px] mt-1.5 ${textSub}`}>
                            {t(
                              "ຖ້າເລືອກ: ສະເພາະຜູ້ໃຊ້ທີ່ມີ ບົດບາດນີ້ ແລະ ສັງກັດໜ່ວຍງານນີ້ ຈຶ່ງຈະເຫັນວຽກ",
                              "If set: only users with this role AND assigned to this unit will receive the task.",
                            )}
                          </p>
                        </div>
                      )}

                      {/* INTEGRATE_API: external endpoint URL the engine POSTs to */}
                      {isIntegrateApi && (
                        <div className="px-4 pb-3" style={{ paddingLeft: "calc(16px + 14px + 10px + 32px + 10px + 140px + 10px)" }}>
                          <label className={`text-[11px] font-semibold flex items-center gap-1 mb-1.5 ${textSub}`}>
                            <GitBranch size={11} />{t("URL ປາຍທາງ API ພາຍນອກ", "External API Endpoint URL")}
                          </label>
                          <input type="url" value={st.apiEndpoint ?? ""}
                            onChange={(e) => updateStep(st.id, { apiEndpoint: e.target.value })}
                            placeholder="https://api.example.com/webhook"
                            className={`w-full h-10 px-3 rounded-lg border text-[13px] focus:outline-none focus:ring-2 focus:ring-[rgba(var(--ws-primary-rgb,0,53,189),0.15)] focus:border-[var(--ws-primary,#0035BD)] transition-colors ${isDark ? "bg-[#0d1117] border-[#30363d] text-white placeholder-[#484f58]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#0f172a] dark:text-white placeholder-[#94a3b8]"}`}
                          />
                          <p className={`text-[11px] mt-1.5 ${textSub}`}>
                            {t(
                              "ລະບົບຈະສົ່ງ POST ໄປ URL ນີ້ ແລ້ວຄ້າງໄວ້ຈົນກວ່າຈະໄດ້ຮັບ callback ກັບມາ",
                              "The engine POSTs to this URL then freezes until it receives a callback.",
                            )}
                          </p>
                        </div>
                      )}

                      {/* Custom Status Label — shown on mobile timeline instead of generic "ກຳລັງດຳເນີນການ" */}
                      {!isCondition && actionType !== "CREATE" && (
                        <div className="px-4 pb-3" style={{ paddingLeft: "calc(16px + 14px + 10px + 32px + 10px + 140px + 10px)" }}>
                          <label className={`text-[11px] font-semibold flex items-center gap-1 mb-1.5 ${textSub}`}>
                            <FileText size={11} />{t("ຊື່ສະຖານະທີ່ກຳລັງດຳເນີນການ (ກຳນົດເອງ)", "Custom In-Progress Label")}
                          </label>
                          <input
                            type="text"
                            value={st.customPendingLabel ?? ""}
                            onChange={(e) => updateStep(st.id, { customPendingLabel: e.target.value || undefined })}
                            placeholder={t("ຕົວຢ່າງ: ກຳລັງກວດສອບ, ກຳລັງດຳເນີນການ...", "e.g. ກຳລັງກວດສອບ, Under Review...")}
                            className={`w-full h-9 px-3 rounded-lg border text-[12px] focus:outline-none focus:ring-2 focus:ring-[rgba(var(--ws-primary-rgb,0,53,189),0.15)] focus:border-[var(--ws-primary,#0035BD)] transition-colors ${isDark ? "bg-[#0d1117] border-[#30363d] text-white placeholder-[#484f58]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#0f172a] dark:text-white placeholder-[#94a3b8]"}`}
                          />
                          <p className={`text-[11px] mt-1 ${textSub}`}>
                            {t("ຖ້າຫວ່າງ: ໃຊ້ຄ່າເລີ່ມຕົ້ນ ´ກຳລັງດຳເນີນການ´", "If blank: falls back to default ´ກຳລັງດຳເນີນການ´")}
                          </p>
                        </div>
                      )}

                      {/* CC_RECEIVE: read-only acknowledgement that auto-advances */}
                      {actionType === "CC_RECEIVE" && (
                        <div className="px-4 pb-3" style={{ paddingLeft: "calc(16px + 14px + 10px + 32px + 10px + 140px + 10px)" }}>
                          <div className={`flex items-start gap-2 px-3 py-2 rounded-lg border text-[11.5px] ${isDark ? "bg-[#0891b2]/[0.08] border-[#0891b2]/25 text-[#67e8f9]" : "bg-cyan-50 border-cyan-200 text-cyan-700"}`}>
                            <Users size={13} className="mt-0.5 shrink-0" />
                            <span>{t(
                              "ຂັ້ນຕອນຮັບຮູ້ (CC): ຜູ້ຮັບຜິດຊອບເຫັນເອກະສານໃນລາຍການວຽກ ແຕ່ກົດດຳເນີນການບໍ່ໄດ້ — ລະບົບຈະຂ້າມໄປຂັ້ນຕໍ່ໄປອັດຕະໂນມັດ",
                              "Acknowledge (CC): assignees see the document in their feed but cannot act — the engine auto-advances to the next step.",
                            )}</span>
                          </div>
                        </div>
                      )}

                      {/* PAYMENT: fee calculation + gateway config */}
                      {isPayment && (
                        <div className="px-4 pb-4" style={{ paddingLeft: "calc(16px + 14px + 10px + 32px + 10px + 140px + 10px)" }}>
                          <div className={`rounded-xl border p-4 space-y-4 ${isDark ? "bg-[#d97706]/[0.06] border-[#d97706]/25" : "bg-amber-50 border-amber-200"}`}>
                            {/* Header */}
                            <div className={`flex items-center gap-1.5 text-[12px] font-bold ${isDark ? "text-[#fbbf24]" : "text-amber-700"}`}>
                              <CreditCard size={13} />
                              {t("ຄ່າທຳນຽມ ແລະ ການຊຳລະ", "Fee & Payment Configuration")}
                            </div>

                            {/* Formula Template */}
                            <div>
                              <label className={`text-[11px] font-semibold mb-1.5 block ${isDark ? "text-[#fbbf24]/70" : "text-amber-600"}`}>
                                {t("ຮູບແບບສູດຄຳນວນ", "Formula Template")}
                              </label>
                              <Select
                                isDark={isDark}
                                value={st.paymentFormulaTemplate ?? "by_area"}
                                onChange={(v) => updateStep(st.id, { paymentFormulaTemplate: v as WFStep["paymentFormulaTemplate"] })}
                                options={[
                                  { value: "by_area", label: t("ຄຳນວນຕາມເນື້ອທີ່ (ຕ.ມ)", "Calculate by Area (sqm)") },
                                  { value: "by_building_type", label: t("ຄຳນວນຕາມປະເພດອາຄານ", "Calculate by Building Type") },
                                  { value: "fixed", label: t("ກຳນົດຈຳນວນຄົງທີ່", "Fixed Amount") },
                                ]}
                                minWidth={240}
                              />
                            </div>

                            {/* Fixed amount OR formula builder */}
                            {(st.paymentFormulaTemplate ?? "by_area") === "fixed" ? (
                              (() => {
                                const CURRENCIES = [
                                  { code: "LAK", symbol: "₭", lo: "ກີບ",    en: "Lao Kip" },
                                  { code: "USD", symbol: "$", lo: "ໂດລາ",   en: "US Dollar" },
                                  { code: "THB", symbol: "฿", lo: "ບາດ",    en: "Thai Baht" },
                                  { code: "CNY", symbol: "¥", lo: "ຢວນ",    en: "Chinese Yuan" },
                                ];
                                const currency = st.paymentCurrency ?? "LAK";
                                const curMeta = CURRENCIES.find(c => c.code === currency) ?? CURRENCIES[0];
                                const raw = st.paymentFixedAmount ?? null;
                                const displayVal = raw !== null ? raw.toLocaleString("en-US") : "";

                                const handleAmountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
                                  const stripped = e.target.value.replace(/,/g, "");
                                  if (stripped === "") { updateStep(st.id, { paymentFixedAmount: null }); return; }
                                  const n = Number(stripped);
                                  if (!isNaN(n)) updateStep(st.id, { paymentFixedAmount: n });
                                };

                                return (
                                  <div>
                                    <label className={`text-[11px] font-semibold mb-2 block ${isDark ? "text-[#fbbf24]/70" : "text-amber-600"}`}>
                                      {t("ຈຳນວນເງິນຄົງທີ່", "Fixed Amount")}
                                    </label>

                                    {/* Currency tabs */}
                                    <div className="flex gap-1.5 mb-2 flex-wrap">
                                      {CURRENCIES.map((c) => (
                                        <button
                                          key={c.code}
                                          type="button"
                                          onClick={() => updateStep(st.id, { paymentCurrency: c.code })}
                                          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-all ${currency === c.code
                                            ? (isDark ? "bg-amber-500 border-amber-500 text-white" : "bg-amber-500 border-amber-500 text-white")
                                            : (isDark ? "bg-amber-900/20 border-amber-700/30 text-amber-300 hover:bg-amber-700/25" : "bg-white dark:bg-[#1a1d2e] border-amber-200 text-amber-600 hover:bg-amber-50")}`}
                                        >
                                          <span>{c.symbol}</span>
                                          <span>{c.code}</span>
                                        </button>
                                      ))}
                                    </div>

                                    {/* Amount input */}
                                    <div className={`flex items-center gap-2 rounded-lg border px-3 py-2.5 transition-colors focus-within:ring-2 focus-within:ring-amber-400/20 ${isDark ? "bg-[#0d1117] border-[#d97706]/30 focus-within:border-amber-500/50" : "bg-white dark:bg-[#1a1d2e] border-amber-300 focus-within:border-amber-400"}`}>
                                      <span className={`text-[14px] font-bold shrink-0 w-5 text-center ${isDark ? "text-amber-400" : "text-amber-500"}`}>{curMeta.symbol}</span>
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        value={displayVal}
                                        onChange={handleAmountChange}
                                        placeholder="0"
                                        className={`flex-1 bg-transparent text-[15px] font-semibold tabular-nums focus:outline-none ${isDark ? "text-amber-100 placeholder-[#d97706]/30" : "text-[#0f172a] dark:text-white placeholder-amber-300"}`}
                                      />
                                      <span className={`text-[11px] font-semibold shrink-0 ${isDark ? "text-amber-500/60" : "text-amber-400"}`}>{currency}</span>
                                    </div>
                                    <p className={`text-[10px] mt-1 ${isDark ? "text-[#fbbf24]/40" : "text-amber-400"}`}>
                                      {t("ລະບົບຈະຮຽກເກັບຈຳນວນນີ້ຄົງທີ່ ບໍ່ຂຶ້ນກັບຂໍ້ມູນໃນຄຳຂໍ", "System charges this exact amount regardless of permit data")}
                                    </p>
                                  </div>
                                );
                              })()
                            ) : (
                              <FormulaBuilder
                                value={st.paymentFormula ?? ""}
                                onChange={(v) => updateStep(st.id, { paymentFormula: v })}
                                isDark={isDark}
                                t={t}
                              />
                            )}

                            {/* Payment Gateways */}
                            <div>
                              <label className={`text-[11px] font-semibold mb-2 block ${isDark ? "text-[#fbbf24]/70" : "text-amber-600"}`}>
                                {t("ຊ່ອງທາງຊຳລະ", "Payment Channels")}
                              </label>
                              <div className="space-y-2">
                                {[
                                  { id: "bcel_qr", lo: "BCEL One QR", en: "BCEL One QR" },
                                  { id: "bank_transfer", lo: "ໂອນເງິນຜ່ານທະນາຄານ", en: "Bank Transfer" },
                                  { id: "cash", lo: "ເງິນສົດ (ຊຳລະທີ່ເຄົ້າເຕີ)", en: "Cash (Counter Payment)" },
                                ].map((gw) => {
                                  const enabled = (st.paymentGateways ?? []).includes(gw.id);
                                  return (
                                    <label key={gw.id} className="flex items-center gap-2.5 cursor-pointer">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const cur = st.paymentGateways ?? [];
                                          updateStep(st.id, {
                                            paymentGateways: enabled
                                              ? cur.filter((g) => g !== gw.id)
                                              : [...cur, gw.id],
                                          });
                                        }}
                                        className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors ${enabled ? "bg-amber-500 border-amber-500" : (isDark ? "border-[#d97706]/40 bg-transparent" : "border-amber-300 bg-white dark:bg-[#1a1d2e]")}`}
                                      >
                                        {enabled && <Check size={10} color="#fff" strokeWidth={3} />}
                                      </button>
                                      <span className={`text-[12px] font-medium ${isDark ? "text-amber-100/80" : "text-amber-700"}`}>
                                        {t(gw.lo, gw.en)}
                                      </span>
                                    </label>
                                  );
                                })}
                              </div>
                            </div>

                            {/* Gatekeeper info */}
                            <div className={`flex items-start gap-2 px-3 py-2 rounded-lg border text-[11px] ${isDark ? "bg-amber-900/20 border-amber-700/30 text-amber-200" : "bg-amber-100 border-amber-300 text-amber-800"}`}>
                              <CreditCard size={13} className="mt-0.5 shrink-0" />
                              <span>{t(
                                "Workflow Lock: ຂັ້ນຕອນນີ້ຈະລັອກ workflow ໄວ້ — ລະບົບຄຳນວນຄ່າທຳນຽມ ແລ້ວສົ່ງ QR ໃຫ້ຜູ້ຂໍ. workflow ຈະດຳເນີນຕໍ່ໄປ ກ່ຕໍ່ເມື່ອ ຊຳລະແລ້ວ (status: PAID) ເທົ່ານັ້ນ.",
                                "Workflow Lock: this step freezes the workflow — the system calculates the fee and sends QR to the applicant. The workflow only advances after payment confirmed (status: PAID)."
                              )}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  )}

                  {/* ── Condition step body ── */}
                  {isCondition && (
                    <>
                      <div className={divider} />
                      <div className="px-4 py-4 space-y-4">
                        {/* Rule Builder */}
                        <div className="flex items-center justify-between">
                          <span className={`text-[12px] font-bold ${textMain}`}>{t("Rule Builder", "Rule Builder")}</span>
                          <span className={`text-[12px] ${textSub}`}>
                            {t("ໂມດູນ", "Module")}:{" "}
                            <span className={`font-semibold ${textMain}`}>{moduleName(module)}</span>
                          </span>
                        </div>

                        {/* Rules */}
                        <div className="space-y-2">
                          {(st.conditionRules ?? []).map((rule) => (
                            <div key={rule.id} className="flex items-center gap-2">
                              <div className="flex-1 min-w-0">
                                <Select isDark={isDark} value={rule.field}
                                  onChange={(v) => updateConditionRule(st.id, rule.id, { field: v })}
                                  options={CONDITION_FIELD_OPTIONS.map((f) => ({ value: f.value, label: isLo ? f.lo : f.en }))}
                                  minWidth={160}
                                />
                              </div>
                              <div className="w-[190px] shrink-0">
                                <Select isDark={isDark} value={rule.op}
                                  onChange={(v) => updateConditionRule(st.id, rule.id, { op: v })}
                                  options={CONDITION_OP_OPTIONS.map((o) => ({ value: o.value, label: isLo ? o.lo : o.en }))}
                                  minWidth={190}
                                />
                              </div>
                              <input type="number" value={rule.value}
                                onChange={(e) => updateConditionRule(st.id, rule.id, { value: e.target.value })}
                                placeholder="0"
                                className={`w-24 h-10 px-3 rounded-lg border text-[13px] text-right focus:outline-none focus:ring-2 focus:ring-[rgba(var(--ws-primary-rgb,0,53,189),0.15)] focus:border-[var(--ws-primary,#0035BD)] transition-colors ${isDark ? "bg-[#0d1117] border-[#30363d] text-white placeholder-[#484f58]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#0f172a] dark:text-white placeholder-[#94a3b8]"}`}
                              />
                              <button onClick={() => removeConditionRule(st.id, rule.id)}
                                className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 transition-colors ${isDark ? "text-[#7d8590] hover:text-red-400 hover:bg-red-400/10" : "text-[#94a3b8] hover:text-red-500 hover:bg-red-50"}`}>
                                <Trash2 size={13} />
                              </button>
                            </div>
                          ))}
                          {(st.conditionRules ?? []).length === 0 && (
                            <p className={`text-[12px] py-1 ${textSub}`}>{t("ຍັງບໍ່ທັນຕັ້ງເງື່ອນໄຂ", "No rules yet.")}</p>
                          )}
                        </div>

                        <button onClick={() => addConditionRule(st.id)}
                          className={`flex items-center gap-1.5 text-[12px] font-semibold transition-colors ${isDark ? "text-[var(--ws-primary,#0035BD)] hover:text-[#4d7ff7]" : "text-[var(--ws-primary,#0035BD)] hover:text-[#0026a0]"}`}>
                          <Plus size={13} />{t("ເພີ່ມເງື່ອນໄຂ", "Add Rule")}
                        </button>

                        <div className={divider} />

                        {/* ── Branch A / B with editable steps ── */}
                        <div className="grid grid-cols-2 gap-3">

                          {/* Branch A — IF MATCH */}
                          <div className={`rounded-xl border p-3 ${isDark ? "border-[rgba(var(--ws-primary-rgb,0,53,189),0.3)] bg-[var(--ws-primary,#0035BD)]/[0.05]" : "border-[rgba(var(--ws-primary-rgb,0,53,189),0.2)] bg-[#eff6ff]"}`}>
                            <div className="flex items-center justify-between mb-2">
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white" style={{ background: PW }}>
                                IF MATCH
                              </span>
                              <span className={`text-[11px] font-semibold ${isDark ? "text-[#7ba4f4]" : "text-[var(--ws-primary,#0035BD)]"}`}>Branch A</span>
                            </div>

                            {/* Branch A steps */}
                            <div className={`space-y-2 ${(st.branchA ?? []).length > 0 ? "mb-2" : ""}`}>
                              {(st.branchA ?? []).map((bs) => (
                                <BranchStepRow
                                  key={bs.id}
                                  bs={bs}
                                  onUpdate={(patch) => updateBranchStep(st.id, "branchA", bs.id, patch)}
                                  onRemove={() => removeBranchStep(st.id, "branchA", bs.id)}
                                  isDark={isDark}
                                  isLo={isLo}
                                  users={assigneeUsers}
                                  roles={roleGroups}
                                />
                              ))}
                            </div>

                            <button type="button" onClick={() => addBranchStep(st.id, "branchA")}
                              className={`flex items-center gap-1 text-[12px] font-medium transition-colors w-full justify-center py-2 rounded-lg border-2 border-dashed ${isDark ? "border-[rgba(var(--ws-primary-rgb,0,53,189),0.3)] text-[#7ba4f4] hover:bg-[rgba(var(--ws-primary-rgb,0,53,189),0.1)]" : "border-[rgba(var(--ws-primary-rgb,0,53,189),0.25)] text-[var(--ws-primary,#0035BD)] hover:bg-[#dbeafe]/60"}`}>
                              <Plus size={13} />{t("ເພີ່ມຂັ້ນຕອນ", "Add Step")}
                            </button>
                          </div>

                          {/* Branch B — IF NO MATCH */}
                          <div className={`rounded-xl border p-3 ${isDark ? "border-[#f59e0b]/30 bg-[#f59e0b]/[0.05]" : "border-[#f59e0b]/25 bg-[#fffbeb]"}`}>
                            <div className="flex items-center justify-between mb-2">
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold text-white" style={{ background: "#f59e0b" }}>
                                IF NO MATCH
                              </span>
                              <span className={`text-[11px] font-semibold ${isDark ? "text-[#fbbf24]" : "text-[#92400e]"}`}>Branch B</span>
                            </div>

                            {/* Branch B steps */}
                            <div className={`space-y-2 ${(st.branchB ?? []).length > 0 ? "mb-2" : ""}`}>
                              {(st.branchB ?? []).map((bs) => (
                                <BranchStepRow
                                  key={bs.id}
                                  bs={bs}
                                  onUpdate={(patch) => updateBranchStep(st.id, "branchB", bs.id, patch)}
                                  onRemove={() => removeBranchStep(st.id, "branchB", bs.id)}
                                  isDark={isDark}
                                  isLo={isLo}
                                  users={assigneeUsers}
                                  roles={roleGroups}
                                />
                              ))}
                            </div>

                            <button type="button" onClick={() => addBranchStep(st.id, "branchB")}
                              className={`flex items-center gap-1 text-[12px] font-medium transition-colors w-full justify-center py-2 rounded-lg border-2 border-dashed ${isDark ? "border-[#f59e0b]/30 text-[#fbbf24] hover:bg-[#f59e0b]/10" : "border-[#f59e0b]/30 text-[#92400e] hover:bg-[#fef3c7]/60"}`}>
                              <Plus size={13} />{t("ເພີ່ມຂັ້ນຕອນ", "Add Step")}
                            </button>
                          </div>

                        </div>
                      </div>
                    </>
                  )}
                </div>

                {/* ── Connector between steps ── */}
                {idx < steps.length - 1 && (
                  <div className="flex flex-col items-center py-1.5">
                    <div className={`w-px h-3 ${isDark ? "bg-[#30363d]" : "bg-[#dde3ee]"}`} />
                    <button onClick={() => addStepAt(idx + 1)}
                      className={`w-8 h-8 rounded-full border-2 border-dashed flex items-center justify-center transition-all group ${isDark ? "border-[#30363d] text-[#484f58] hover:border-[var(--ws-primary,#0035BD)] hover:text-[#7ba4f4] hover:bg-[rgba(var(--ws-primary-rgb,0,53,189),0.1)]" : "border-[#dde3ee] text-[#b0bac8] hover:border-[var(--ws-primary,#0035BD)] hover:text-[var(--ws-primary,#0035BD)] hover:bg-[#eff6ff]"}`}
                      title={t("ໃສ່ຂັ້ນຕອນຢູ່ນີ້", "Insert step here")}>
                      <Plus size={14} />
                    </button>
                    <div className={`w-px h-3 ${isDark ? "bg-[#30363d]" : "bg-[#dde3ee]"}`} />
                  </div>
                )}
              </div>
            );
          })}

          {/* Add step at bottom */}
          <div className="flex flex-col items-center pt-1.5">
            <div className={`w-px h-3 ${isDark ? "bg-[#30363d]" : "bg-[#dde3ee]"}`} />
            <button onClick={addStep}
              className={`flex items-center gap-1.5 h-9 px-4 rounded-xl border-2 border-dashed text-[12px] font-semibold transition-all ${isDark ? "border-[#30363d] text-[#484f58] hover:border-[var(--ws-primary,#0035BD)] hover:text-[#7ba4f4] hover:bg-[rgba(var(--ws-primary-rgb,0,53,189),0.1)]" : "border-[#dde3ee] text-[#94a3b8] hover:border-[var(--ws-primary,#0035BD)] hover:text-[var(--ws-primary,#0035BD)] hover:bg-[#eff6ff]"}`}>
              <Plus size={13} />{t("ເພີ່ມຂັ້ນຕອນ", "Add Step")}
            </button>
          </div>
        </div>
      </section>

      {/* ── Unsaved-changes exit guard — shown when the back button, the
          breadcrumb, or a sidebar link is clicked while the form is dirty ── */}
      {pendingExit && (
        <div
          className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4"
          onClick={() => setPendingExit(null)}
        >
          <div
            className={`w-full max-w-md rounded-2xl border shadow-2xl p-6 ${card}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-center mb-4">
              <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: "#fef3c7" }}>
                <AlertTriangle className="w-7 h-7" style={{ color: "#d97706" }} />
              </div>
            </div>
            <h3 className={`text-center font-bold text-base mb-2 ${textMain}`}>
              {t("ຍັງບໍ່ໄດ້ບັນທຶກ", "Unsaved changes")}
            </h3>
            <p className={`text-center text-sm mb-6 leading-relaxed ${textSub}`}>
              {t(
                "ທ່ານມີການປ່ຽນແປງທີ່ຍັງບໍ່ໄດ້ບັນທຶກ. ຕ້ອງການບັນທຶກກ່ອນອອກ ຫຼື ອອກໂດຍບໍ່ບັນທຶກ?",
                "You have unsaved changes. Save before you leave, or leave without saving?",
              )}
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  const intent = pendingExit;
                  setPendingExit(null);
                  if (!intent) return;
                  void save(intent.href);
                }}
                disabled={saving}
                className="h-10 rounded-xl text-white text-sm font-semibold transition-all hover:opacity-90 disabled:opacity-60"
                style={{ background: PW }}
              >
                {saving ? t("ກຳລັງບັນທຶກ...", "Saving...") : t("ບັນທຶກ ແລະ ອອກ", "Save and leave")}
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPendingExit(null)}
                  className={`flex-1 h-10 rounded-xl border text-sm font-semibold transition-colors ${isDark ? "border-[#30363d] text-white/70 hover:bg-white/5" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] hover:bg-[#f8faff]"}`}
                >
                  {t("ແກ້ໄຂຕໍ່", "Continue editing")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const intent = pendingExit;
                    setPendingExit(null);
                    if (!intent) return;
                    navigate(intent.href);
                  }}
                  className="flex-1 h-10 rounded-xl bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold transition-colors"
                >
                  {t("ອອກໂດຍບໍ່ບັນທຶກ", "Leave without saving")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
