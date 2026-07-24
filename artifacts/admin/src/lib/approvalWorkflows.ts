// Approval-workflow DEFINITIONS for the admin console.
// Ported from the Public-Works platform. Persists via the mts-admin
// /api/approval-workflows backend (basic fields + steps JSON); localStorage is
// cache/fallback. Rich step fields (condition/branch/assignee/integrate/payment)
// ride along inside the flexible `steps` JSON column.

export type StepType = "creator" | "acknowledge" | "check" | "approve" | "condition" | "review" | "forward" | "integrate_api";

export type StepKind = "step" | "condition";

// Hybrid assignee model: a step routes to a whole role group OR one specific user.
// ROLE → shared role queue; USER → one named user; LINE_MANAGER → routes at runtime to the
// submitting user's direct line manager (users.line_manager_id), independent of chart layout.
export type AssigneeType = "ROLE" | "USER" | "LINE_MANAGER";

// Canonical step action types — drive runtime UI controls + backend state machine.
export type StepActionType = "CREATE" | "APPROVE" | "VERIFY" | "CC_RECEIVE" | "CONDITION" | "INTEGRATE_API" | "PAYMENT";

export interface ConditionRule {
  id: string;
  field: string;
  op: string;
  value: string;
}

export interface BranchStep {
  id: string;
  name: string;
  stepType: StepType;
  stepActionType?: StepActionType;
  apiEndpoint?: string;
  slaHours: number;
  assignedUserId?: string;
  roleId?: string;
  assigneeType?: AssigneeType;
  targetOrgNodeId?: string;
  autoGenerateCertificate?: boolean;
  certificateTemplateId?: string;
  customPendingLabel?: string | null;
  paymentFormulaTemplate?: "by_area" | "by_building_type" | "fixed";
  paymentFormula?: string;
  paymentFixedAmount?: number | null;
  paymentCurrency?: string;
  paymentGateways?: string[];
}

export interface WFStep {
  id: string;
  kind?: StepKind;
  name: string;
  dept: string;
  role: string;       // human-readable display label
  roleId?: string;    // FK → roles.id — inbox routing binding (when assigneeType = 'ROLE')
  stepType: StepType;
  stepActionType?: StepActionType;   // canonical action type (drives runtime UI + engine)
  apiEndpoint?: string;              // INTEGRATE_API only — external endpoint URL
  slaHours: number;
  assignedUserId?: string;           // FK → users.id (when assigneeType = 'USER')
  assigneeType?: AssigneeType;       // 'ROLE' (shared queue) | 'USER' (specific)
  targetOrgNodeId?: string;          // optional org-unit scope — ROLE steps match role ∩ node
  autoApprove?: boolean;             // APPROVE steps — skip the manual approver click, advance immediately
  autoGenerateCertificate?: boolean; // APPROVE steps — issue a PDF certificate on approval
  certificateTemplateId?: string;    // FK → document_templates.id — layout for the certificate
  requiresESignature?: boolean;      // APPROVE steps — approver must confirm identity (OTP) + sign before the approval is recorded
  customPendingLabel?: string | null;
  paymentFormulaTemplate?: "by_area" | "by_building_type" | "fixed";
  paymentFormula?: string;
  paymentFixedAmount?: number | null;
  paymentCurrency?: string;
  paymentGateways?: string[];
  conditionField?: string;
  conditionOp?: string;
  conditionValue?: string;
  conditionRules?: ConditionRule[];
  branchA?: BranchStep[];
  branchB?: BranchStep[];
}

export interface Workflow {
  id: string;
  nameLo: string;
  nameEn: string;
  module: string;
  descLo: string;
  descEn: string;
  status: "active" | "inactive";
  steps: WFStep[];
  updatedAt: string;
}

// Kept in sync with the MTS module vocabulary in ApprovalWorkflowPage.tsx's
// own MODULE_OPTIONS (different field names: labelLo/labelEn vs lo/en) — both
// lists drive module pickers that must agree on the same set of values so a
// workflow saved here still resolves correctly wherever else moduleId is read
// (e.g. ApprovalWorkflowStepper, ResourceCalculationDetailPage).
export const MODULE_OPTIONS = [
  { value: "resource_calculation", lo: "ການຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ທາດ", en: "Mineral Resource Fee Calculation" },
  { value: "quota_request",        lo: "ໂຄຕ້າປະຈຳປີ / ແຜນຈຳໜ່າຍ", en: "Annual Quota / Sales Plan" },
  { value: "sales_declaration",    lo: "ຄວບຄຸມຄຸນນະພາບ ແລະ ແຈ້ງຈຳໜ່າຍແຮ່ທາດ", en: "Mineral Quality Control / Sales Declaration" },
  { value: "transport_manifest",   lo: "ໃບກຳກັບການຂົນສົ່ງ", en: "Transport Manifest" },
  { value: "concession_fee",       lo: "ການຄິດໄລ່ຄ່າສຳປະທານ", en: "Concession Fee Calculation" },
  { value: "resource_movement",    lo: "ການຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ", en: "Mineral Movement Tracking" },
  { value: "inspection",           lo: "ການກວດກາພາກສະໜາມ", en: "Field Inspection" },
  { value: "custom_module",        lo: "ໂມດູນທົ່ວໄປ", en: "Custom Module" },
];

export const STEP_TYPES: { value: StepType; lo: string; en: string; color: string }[] = [
  { value: "creator",     lo: "ຜູ້ຍື່ນ",   en: "Creator",     color: "#2563eb" },
  { value: "approve",     lo: "ອະນຸມັດ",   en: "Approve",     color: "#059669" },
  { value: "check",       lo: "ກວດສອບ",    en: "Check",       color: "#d97706" },
  { value: "acknowledge", lo: "ຮັບຮູ້",     en: "Acknowledge", color: "#0891b2" },
  { value: "condition",   lo: "ເງື່ອນໄຂ",  en: "Condition",   color: "#7c3aed" },
  { value: "review",      lo: "ກວດສອບ",    en: "Review",      color: "#d97706" },
  { value: "forward",     lo: "ສົ່ງຕໍ່",    en: "Forward",     color: "#7c3aed" },
];

// The 6 canonical action types shown in the step builder dropdown.
export const STEP_ACTION_TYPES: { value: StepActionType; lo: string; en: string; color: string }[] = [
  { value: "CREATE",        lo: "ຜູ້ສ້າງ",       en: "Creator",       color: "#2563eb" },
  { value: "APPROVE",       lo: "ອະນຸມັດ",       en: "Approve",       color: "#059669" },
  { value: "VERIFY",        lo: "ກວດສອບ",        en: "Verify",        color: "#d97706" },
  { value: "CC_RECEIVE",    lo: "ຮັບຮູ້",         en: "Acknowledge (CC)", color: "#0891b2" },
  { value: "CONDITION",     lo: "ເງື່ອນໄຂ",      en: "Condition",     color: "#7c3aed" },
  { value: "INTEGRATE_API", lo: "ເຊື່ອມຕໍ່ API", en: "Integrate API", color: "#db2777" },
  { value: "PAYMENT", lo: "ຊຳລະເງິນ", en: "Payment", color: "#d97706" },
];

// Legacy stepType → canonical action type (for workflows saved before this field existed).
export function actionTypeFromStepType(stepType: string): StepActionType {
  switch (stepType) {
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
}

// Canonical action type → stepType, kept in sync so condition-detection and legacy paths keep working.
export function stepTypeFromActionType(at: StepActionType): StepType {
  switch (at) {
    case "CREATE":        return "creator";
    case "APPROVE":       return "approve";
    case "VERIFY":        return "check";
    case "CC_RECEIVE":    return "acknowledge";
    case "CONDITION":     return "condition";
    case "INTEGRATE_API": return "integrate_api";
    case "PAYMENT":       return "check";
  }
}

export function stepActionTypeOf(step: { stepActionType?: StepActionType; stepType?: string }): StepActionType {
  return step.stepActionType ?? actionTypeFromStepType(step.stepType ?? "approve");
}

export function actionTypeMeta(at: StepActionType) {
  return STEP_ACTION_TYPES.find((s) => s.value === at) ?? STEP_ACTION_TYPES[1];
}

export const DEPT_OPTIONS = [
  "ກົມໂຍທາທິການ",
  "ພະແນກວິຊາການ",
  "ພະແນກໂຍທາ",
  "ພະແນກແຜນການ",
  "ກົມຂົນສົ່ງ",
  "ຫ້ອງການອຳນວຍການ",
  "ຫ້ອງການລັດຖະມົນຕີ",
];

export const ROLE_OPTIONS = [
  { lo: "ພະນັກງານ", en: "Officer" },
  { lo: "ວິຊາການ", en: "Technician" },
  { lo: "ຫົວໜ້າພະແນກ", en: "Section Head" },
  { lo: "ຮອງຫົວໜ້າກົມ", en: "Deputy Director" },
  { lo: "ຫົວໜ້າກົມ", en: "Director General" },
  { lo: "ຜູ້ອຳນວຍການ", en: "Director" },
];

export function stepTypeMeta(v: string) {
  return STEP_TYPES.find((s) => s.value === v) ?? { value: v as StepType, lo: v, en: v, color: "#64748b" };
}
export function moduleMeta(v: string) {
  return MODULE_OPTIONS.find((m) => m.value === v) ?? { value: v, lo: v, en: v };
}
export function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
export function mkStep(): WFStep {
  return { id: newId(), name: "", dept: DEPT_OPTIONS[0], role: ROLE_OPTIONS[0].lo, stepType: "approve", stepActionType: "APPROVE", slaHours: 24, assignedUserId: undefined };
}

const STORE_KEY = "wa_approval_workflows_v1";

const SEED: Workflow[] = [
  {
    id: "wf_building_permit", nameLo: "ຂັ້ນຕອນອະນຸມັດໃບອະນຸຍາດປຸກສ້າງ", nameEn: "Building Permit Approval",
    module: "construction_permit", descLo: "ຂະບວນການອະນຸມັດໃບອະນຸຍາດກໍ່ສ້າງ 6 ຂັ້ນຕອນ", descEn: "6-step construction permit approval", status: "active", updatedAt: new Date().toISOString(),
    steps: [
      { id: newId(), name: "ຮັບເອກະສານ", dept: "ຫ້ອງການອຳນວຍການ", role: "ພະນັກງານ", stepType: "creator", slaHours: 24 },
      { id: newId(), name: "ຫົວໜ້າພະແນກກວດ", dept: "ພະແນກວິຊາການ", role: "ຫົວໜ້າພະແນກ", stepType: "review", slaHours: 24 },
      { id: newId(), name: "ກວດສອບພາກສະໜາມ", dept: "ພະແນກໂຍທາ", role: "ວິຊາການ", stepType: "review", slaHours: 48 },
      { id: newId(), name: "ຮອງຫົວໜ້າກົມທົບທວນ", dept: "ກົມໂຍທາທິການ", role: "ຮອງຫົວໜ້າກົມ", stepType: "approve", slaHours: 24 },
      { id: newId(), name: "ຫົວໜ້າກົມອະນຸມັດ", dept: "ກົມໂຍທາທິການ", role: "ຫົວໜ້າກົມ", stepType: "approve", slaHours: 24 },
      { id: newId(), name: "ຜູ້ອຳນວຍການອອກໃບ", dept: "ຫ້ອງການລັດຖະມົນຕີ", role: "ຜູ້ອຳນວຍການ", stepType: "approve", slaHours: 16 },
    ],
  },
  {
    id: "wf_budget", nameLo: "ຂັ້ນຕອນອະນຸມັດງົບປະມານ", nameEn: "Budget Approval",
    module: "budget_approval", descLo: "ຂະບວນການອະນຸມັດງົບປະມານ", descEn: "Budget allocation approval", status: "active", updatedAt: new Date().toISOString(),
    steps: [
      { id: newId(), name: "ຮ່າງງົບປະມານ", dept: "ພະແນກແຜນການ", role: "ພະນັກງານ", stepType: "creator", slaHours: 48 },
      { id: newId(), name: "ກວດສອບງົບປະມານ", dept: "ພະແນກແຜນການ", role: "ຫົວໜ້າພະແນກ", stepType: "review", slaHours: 48 },
      { id: newId(), name: "ອະນຸມັດສຸດທ້າຍ", dept: "ກົມໂຍທາທິການ", role: "ຫົວໜ້າກົມ", stepType: "approve", slaHours: 72 },
    ],
  },
  {
    id: "wf_procurement", nameLo: "ຂັ້ນຕອນຈັດຊື້ຈັດຈ້າງ", nameEn: "Procurement",
    module: "procurement", descLo: "ຂະບວນການຈັດຊື້ ແລະ ຈັດຈ້າງ", descEn: "Procurement and contracting", status: "inactive", updatedAt: new Date().toISOString(),
    steps: [
      { id: newId(), name: "ສ້າງ TOR", dept: "ພະແນກວິຊາການ", role: "ພະນັກງານ", stepType: "creator", slaHours: 168 },
      { id: newId(), name: "ກວດ TOR", dept: "ພະແນກວິຊາການ", role: "ຫົວໜ້າພະແນກ", stepType: "review", slaHours: 120 },
      { id: newId(), name: "ອະນຸມັດຈັດຊື້", dept: "ກົມໂຍທາທິການ", role: "ຜູ້ອຳນວຍການ", stepType: "approve", slaHours: 120 },
    ],
  },
];

// ── localStorage helpers (cache / fallback) ────────────────────────────────
export function loadWorkflows(): Workflow[] {
  try { const raw = localStorage.getItem(STORE_KEY); if (raw) return JSON.parse(raw) as Workflow[]; } catch { /* ignore */ }
  localStorage.setItem(STORE_KEY, JSON.stringify(SEED));
  return SEED;
}
export function saveWorkflows(list: Workflow[]) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch { /* ignore */ }
}
export function getWorkflow(id: string): Workflow | undefined {
  return loadWorkflows().find((w) => w.id === id);
}
export function upsertWorkflow(wf: Workflow): Workflow[] {
  const list = loadWorkflows();
  const idx = list.findIndex((w) => w.id === wf.id);
  const next = { ...wf, updatedAt: new Date().toISOString() };
  if (idx >= 0) list[idx] = next; else list.push(next);
  saveWorkflows(list);
  return list;
}
export function deleteWorkflow(id: string): Workflow[] {
  const list = loadWorkflows().filter((w) => w.id !== id);
  saveWorkflows(list);
  return list;
}

// ── mts-admin /api/approval-workflows adapter ───────────────────────────────
// The mts-admin backend row is { id, moduleId, nameLao, nameEn, steps (JSON),
// isActive, updatedAt }. `steps` is a flexible JSON array, so the rich WFStep
// shape (assignee/condition/branch/integrate/payment) is preserved verbatim.
// Bilingual workflow name maps to nameLao/nameEn; description has no column and
// is kept in the localStorage cache only.
function extractDbId(id: string): number | null {
  const m = /^wf_(\d+)$/.exec(id ?? "");
  return m ? Number(m[1]) : null;
}
function toDbRow(wf: Workflow) {
  return {
    moduleId: wf.module || "custom_module",
    nameLao: wf.nameLo || wf.nameEn || "",
    nameEn: wf.nameEn || wf.nameLo || "",
    descLo: wf.descLo || "",
    descEn: wf.descEn || "",
    steps: wf.steps ?? [],
    isActive: wf.status === "active",
  };
}
function fromDbRow(r: any): Workflow {
  return {
    id: `wf_${r.id}`,
    nameLo: r.nameLao || r.nameEn || "",
    nameEn: r.nameEn || r.nameLao || "",
    module: r.moduleId || "custom_module",
    descLo: r.descLo || "",
    descEn: r.descEn || "",
    status: r.isActive ? "active" : "inactive",
    steps: Array.isArray(r.steps) ? r.steps : [],
    updatedAt: ((r.updatedAt || r.createdAt) ?? "").toString().slice(0, 10),
  };
}
async function apiJson(path: string, init?: RequestInit): Promise<any> {
  const res = await fetch(path, { credentials: "include", ...init });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.status === 204 ? null : res.json();
}

export async function loadWorkflowsFromAPI(): Promise<Workflow[]> {
  try {
    const json = await apiJson("/api/approval-workflows");
    const rows = Array.isArray(json) ? json : (json?.data ?? []);
    const list = rows.map(fromDbRow);
    // Merge description back from the local cache (backend has no desc column).
    const cache = loadWorkflows();
    const merged = list.map((w: Workflow) => {
      const c = cache.find((x) => x.id === w.id);
      return c ? { ...w, descLo: w.descLo || c.descLo, descEn: w.descEn || c.descEn } : w;
    });
    if (merged.length > 0) saveWorkflows(merged);
    return merged.length > 0 ? merged : loadWorkflows();
  } catch {
    return loadWorkflows();
  }
}

export async function getWorkflowFromAPI(id: string): Promise<Workflow | undefined> {
  try {
    const list = await loadWorkflowsFromAPI();
    return list.find((w) => w.id === id) ?? getWorkflow(id);
  } catch {
    return getWorkflow(id);
  }
}

export async function deleteWorkflowFromAPI(id: string): Promise<void> {
  try {
    const dbId = extractDbId(id);
    if (dbId !== null) await apiJson(`/api/approval-workflows/${dbId}`, { method: "DELETE" });
  } catch {
    // fallback: remove from local cache only
  }
  deleteWorkflow(id);
}

export async function saveWorkflowToAPI(wf: Workflow): Promise<Workflow> {
  const dbId = extractDbId(wf.id);
  try {
    const json = await apiJson(
      dbId !== null ? `/api/approval-workflows/${dbId}` : "/api/approval-workflows",
      {
        method: dbId !== null ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toDbRow(wf)),
      },
    );
    const row = json?.data ?? json;
    const saved = row && row.id != null ? { ...fromDbRow(row), descLo: wf.descLo, descEn: wf.descEn } : wf;
    upsertWorkflow(saved); // update local cache (keeps description)
    return saved;
  } catch {
    upsertWorkflow(wf);
    return wf;
  }
}
