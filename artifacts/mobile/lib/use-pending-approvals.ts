import { useQuery } from "@tanstack/react-query";
import { useAuth, type User } from "./auth-context";
import { resolveActiveApprovalStep } from "./approval-otp";
import type { ApprovalDomain } from "./use-approve-mutation";

/**
 * One row in the unified approval inbox. Each domain (permit, calculation,
 * quota_plan, movement_request) maps its native shape into this common form
 * so a single FlatList can render them.
 */
export interface ApprovalItem {
  /** Numeric or document ID — used by useApproveMutation. */
  id: string | number;
  /** Domain — drives which endpoint useApproveMutation hits. */
  domain: ApprovalDomain;
  /** Display reference (e.g. permit number, calc ID). */
  ref: string;
  /** Company name. */
  company: string;
  /** Mineral or subject (free text). */
  subject: string;
  /** Amount + unit string (e.g. "1,200 ton"), or "" if not applicable. */
  amountText: string;
  /** Backend status string. */
  status: string;
  /** ISO date string for sorting / display. */
  createdAt: string;
  /** Active workflow step index for e-signature OTP approval. */
  activeStepIndex?: number;
  /** Raw workflow step list when the backend returns it. */
  workflowSteps?: any[];
}

// ─── Domain mappers ─────────────────────────────────────────────────────────

function mapPermit(row: any): ApprovalItem {
  return {
    id: row.id,
    domain: "permit",
    ref: String(row.id || ""),
    company: row.company || row.company_en || "",
    subject: row.mineral || row.mineral_en || "",
    amountText:
      row.qty != null ? `${Number(row.qty).toLocaleString()} ${row.qtyUnit || row.qty_unit || "ton"}` : "",
    status: row.status || "pending_review",
    createdAt: row.createdAt || row.created_at || row.requestDate || "",
    activeStepIndex: 0,
  };
}

function parseWorkflowSteps(value: any): any[] {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeText(value: unknown): string {
  return String(value ?? "").trim().toLowerCase();
}

function canonicalRole(value: unknown): string {
  const role = normalizeText(value).replace(/\s+/g, "_");
  const map: Record<string, string> = {
    superadmin: "super_admin",
    super_admin: "super_admin",
    admin: "admin",
    officer: "officer",
    minister: "minister",
    company: "company_user",
    company_user: "company_user",
    operator: "operator",
    checkpoint_officer: "operator",
    "ຫົວໜ້າກົມ": "director_general",
    "ລັດຖະມົນຕີ": "minister",
  };
  return map[role] || role;
}

function activeWorkflowStep(steps: any[]): { index: number; step: any } | null {
  const index = steps.findIndex((step: any) => {
    const status = normalizeText(step?.statusType ?? step?.status);
    return status === "pending" || status === "active";
  });
  if (index < 0) return null;
  return { index, step: steps[index] };
}

function getStepApproverEmails(step: any): string[] {
  if (Array.isArray(step?.approverEmails) && step.approverEmails.length > 0) {
    return step.approverEmails.map(normalizeText).filter(Boolean);
  }
  if (Array.isArray(step?.approverUsers) && step.approverUsers.length > 0) {
    const emails = step.approverUsers
      .map((u: any) => normalizeText(u?.email))
      .filter(Boolean);
    if (emails.length > 0) return emails;
  }
  const singleEmail = normalizeText(step?.approverEmail);
  return singleEmail ? [singleEmail] : [];
}

function getStepApproverUserIds(step: any): string[] {
  if (Array.isArray(step?.approverUserIds) && step.approverUserIds.length > 0) {
    return step.approverUserIds.map((id: any) => String(id)).filter(Boolean);
  }
  if (Array.isArray(step?.approverUsers) && step.approverUsers.length > 0) {
    const ids = step.approverUsers
      .map((u: any) => (u?.id != null ? String(u.id) : ""))
      .filter(Boolean);
    if (ids.length > 0) return ids;
  }
  return step?.approverUserId ? [String(step.approverUserId)] : [];
}

function isAutomaticCalculationStep(step: any): boolean {
  const stepType = normalizeText(step?.stepType ?? step?.type);
  const action = String(step?.action ?? "");
  const role = String(step?.role ?? "");
  if (stepType === "api" || stepType === "creator") return true;
  return (
    role.toLowerCase().includes("api") ||
    action.includes("TaxRIS") ||
    action.includes("E-Permit") ||
    action.includes("ຊຳລະ")
  );
}

function isStepAssignedToCurrentUser(step: any, user: User | null): boolean {
  if (!user) return false;

  const userId = user.id ? String(user.id) : "";
  const userEmail = normalizeText(user.email);
  const userName = normalizeText([user.firstName, user.lastName].filter(Boolean).join(" "));
  const userRole = canonicalRole(user.backendRole || user.role);
  const isSuperAdmin = userRole === "super_admin";

  if (isSuperAdmin) return true;

  const stepEmails = getStepApproverEmails(step);
  const stepUserIds = getStepApproverUserIds(step);
  const userInEmails = stepEmails.length > 0 && userEmail && stepEmails.includes(userEmail);
  const userInIds = stepUserIds.length > 0 && userId && stepUserIds.includes(userId);
  if (userInEmails || userInIds) return true;

  const hasPinnedApprover = stepEmails.length > 0 || stepUserIds.length > 0;
  if (hasPinnedApprover) return false;

  const stepRole = canonicalRole(step?.role);
  const stepName = normalizeText(step?.name);
  return Boolean(
    (stepRole && userRole && stepRole === userRole) ||
      (stepName && userName && stepName === userName),
  );
}

function isCalculationActionableForCurrentUser(row: any, user: User | null): boolean {
  const status = normalizeText(row?.status);
  const terminal = new Set(["approved", "rejected", "cancelled"]);
  if (terminal.has(status)) return false;

  const workflowSteps = parseWorkflowSteps(row.workflowSteps ?? row.workflow_steps);
  if (workflowSteps.length === 0) return true;

  const active = activeWorkflowStep(workflowSteps);
  if (!active) return false;
  if (isAutomaticCalculationStep(active.step)) return false;
  return isStepAssignedToCurrentUser(active.step, user);
}

function mapCalculation(row: any): ApprovalItem {
  const items = Array.isArray(row.items) ? row.items : [];
  const first = items[0] || {};
  const workflowSteps = parseWorkflowSteps(row.workflowSteps ?? row.workflow_steps);
  return {
    id: row.id,
    domain: "calculation",
    ref: row.document_number || row.documentNumber || String(row.id || ""),
    company: row.company || row.companyName || "",
    subject: first.mineralLabel || row.mineral || "",
    amountText:
      first.quantity != null
        ? `${Number(first.quantity).toLocaleString()} ${first.quantityUnit || "ton"}`
        : "",
    status: row.status || "pending",
    createdAt: row.created_at || row.createdAt || "",
    activeStepIndex: resolveActiveApprovalStep(workflowSteps),
    workflowSteps,
  };
}

function mapQuotaPlan(row: any): ApprovalItem {
  return {
    id: row.id,
    domain: "quota",
    ref: row.certNo || row.agreementNo || `QP-${row.id}`,
    company: row.companyName || row.company_name || "",
    subject: row.mineralType || row.mineral_type || "",
    amountText:
      row.planAmount != null ? `${Number(row.planAmount).toLocaleString()} ${row.unit || ""}` : "",
    status: row.status || "active",
    createdAt: row.createdAt || row.created_at || "",
  };
}

function mapMovementRequest(row: any): ApprovalItem {
  return {
    id: row.id,
    domain: "movement-request",
    ref: row.certNumber || row.cert_number || String(row.id || ""),
    company: row.company || "",
    subject: row.mineral || "",
    amountText:
      row.requestedTons != null
        ? `${Number(row.requestedTons).toLocaleString()} ton`
        : "",
    status: row.status || "draft",
    createdAt: row.createdAt || row.created_at || "",
  };
}

// Company name on register/verify rows lives inside a jsonb blob with no fixed
// key, so we probe the common shapes (form field names vary by portal version).
function pickCompanyName(blob: any): string {
  if (!blob || typeof blob !== "object") return "";
  return (
    blob.companyNameLao ||
    blob.companyName ||
    blob.businessNameLao ||
    blob.businessName ||
    blob.nameLao ||
    blob.name ||
    ""
  );
}

function mapRegistration(row: any): ApprovalItem {
  const bd = row.businessData || row.business_data || {};
  return {
    id: row.id,
    domain: "registration",
    ref: row.trackId || row.track_id || `REG-${row.id}`,
    company: pickCompanyName(bd) || row.contactEmail || row.contact_email || "",
    subject: bd.businessType || bd.mineralType || row.contactPhone || row.contact_phone || "",
    amountText: "",
    status: row.status || "pending",
    createdAt: row.createdAt || row.created_at || "",
  };
}

function mapVerification(row: any): ApprovalItem {
  const cd = row.companyData || row.company_data || {};
  const tin = row.tin ? `TIN ${row.tin}` : "";
  return {
    id: row.id,
    domain: "verification",
    ref: tin || `VR-${row.id}`,
    company: pickCompanyName(cd) || tin,
    subject: cd.businessType || cd.mineralType || "",
    amountText: "",
    status: row.status || "pending",
    createdAt: row.submittedAt || row.submitted_at || row.createdAt || row.created_at || "",
  };
}

function mapSalesDeclaration(row: any): ApprovalItem {
  return {
    id: row.id,
    domain: "sales-declaration",
    ref: row.shipmentId || `SD-${row.id}`,
    company: row.companyName || row.companyNameEn || "",
    subject: row.mineralType || "",
    amountText:
      row.volume != null
        ? `${Number(row.volume).toLocaleString()} ${row.unit || "ton"}`
        : "",
    status: row.approvalStatus || row.status || "pending_review",
    createdAt: row.createdAt || row.submittedAt || "",
  };
}

function mapProductionPlan(row: any): ApprovalItem {
  return {
    id: row.id,
    domain: "production-plan",
    ref: `MP-${row.year ?? ""}-${row.id}`,
    company: row.companyName || row.company_name || "",
    subject: row.mineralType || row.mineral_type || "",
    amountText:
      row.plannedVolume != null
        ? `${Number(row.plannedVolume).toLocaleString()} ${row.unit || "ton"}`
        : "",
    status: row.approvalStatus || row.status || "pending_review",
    createdAt: row.createdAt || row.submittedAt || "",
  };
}

function isPermitAwaitingApproval(row: any): boolean {
  return String(row?.status ?? "").toLowerCase() === "pending_review";
}

// ─── Per-domain hooks ───────────────────────────────────────────────────────

/** Pending permit approval queue: pending_review only. */
export function usePendingPermits() {
  const { user } = useAuth();
  return useQuery<any[], Error, ApprovalItem[]>({
    queryKey: ["/api/permits"],
    refetchInterval: 30_000,
    enabled: !!user,
    select: (raw) => {
      const rows = Array.isArray(raw) ? raw : (raw as any)?.data ?? [];
      return rows
        .filter(isPermitAwaitingApproval)
        .map(mapPermit);
    },
  });
}

/**
 * Pending calculations: only the active human workflow step assigned to the
 * current approver. Automatic steps such as TaxRIS stay out of this approve UI.
 */
export function usePendingCalculations() {
  const { user } = useAuth();
  return useQuery<any[], Error, ApprovalItem[]>({
    queryKey: ["/api/calculations"],
    refetchInterval: 30_000,
    enabled: !!user,
    select: (raw) => {
      const rows = Array.isArray(raw) ? raw : (raw as any)?.data ?? [];
      return rows
        .filter((r: any) => isCalculationActionableForCurrentUser(r, user))
        .map(mapCalculation);
    },
  });
}

/**
 * Quota plans in "active" state are surfaced as approvable. There is no
 * dedicated "pending" state in the schema; in practice plans created via
 * import scripts default to active. Officers can still cancel/reject them.
 */
export function usePendingQuotas() {
  const { user } = useAuth();
  return useQuery<any[], Error, ApprovalItem[]>({
    queryKey: ["/api/quota-plans"],
    refetchInterval: 30_000,
    enabled: !!user,
    select: (raw) => {
      const rows = Array.isArray(raw) ? raw : (raw as any)?.data ?? [];
      return rows
        .filter((r: any) => r.status === "active" || r.status == null)
        .slice(0, 50) // cap — quota list can be huge
        .map(mapQuotaPlan);
    },
  });
}

/** Pending movement requests: draft / pending_payment_verify only. */
export function usePendingMovementRequests() {
  const { user } = useAuth();
  return useQuery<any[], Error, ApprovalItem[]>({
    queryKey: ["/api/movement-requests"],
    refetchInterval: 30_000,
    enabled: !!user,
    select: (raw) => {
      const rows = Array.isArray(raw) ? raw : (raw as any)?.data ?? [];
      return rows
        .filter((r: any) => r.status === "draft" || r.status === "pending_payment_verify")
        .map(mapMovementRequest);
    },
  });
}

/** Pending portal company registrations (status === "pending"). */
export function usePendingRegistrations() {
  const { user } = useAuth();
  return useQuery<any, Error, ApprovalItem[]>({
    queryKey: ["/api/admin/regis-requests"],
    refetchInterval: 30_000,
    enabled: !!user,
    select: (raw) => {
      const rows = Array.isArray(raw) ? raw : (raw as any)?.data ?? [];
      return rows
        .filter((r: any) => (r.status ?? "pending") === "pending")
        .map(mapRegistration);
    },
  });
}

/** Pending business-verification packets (status === "pending"). */
export function usePendingVerifications() {
  const { user } = useAuth();
  return useQuery<any, Error, ApprovalItem[]>({
    queryKey: ["/api/admin/company-verifications"],
    refetchInterval: 30_000,
    enabled: !!user,
    select: (raw) => {
      const rows = Array.isArray(raw) ? raw : (raw as any)?.data ?? [];
      return rows
        .filter((r: any) => (r.status ?? "pending") === "pending")
        .map(mapVerification);
    },
  });
}

/**
 * Pending sales declarations awaiting an officer decision. Uses the flat
 * mapped-rows endpoint (…/sales-declarations/rows), NOT the dashboard-shaped
 * …/sales-declarations. Filters on approvalStatus === "pending_review".
 */
export function usePendingSalesDeclarations() {
  const { user } = useAuth();
  return useQuery<any, Error, ApprovalItem[]>({
    queryKey: ["/api/production/sales-declarations/rows"],
    refetchInterval: 30_000,
    enabled: !!user,
    select: (raw) => {
      const rows = Array.isArray(raw) ? raw : (raw as any)?.data ?? [];
      return rows
        .filter((r: any) => {
          const s = r.approvalStatus ?? r.status ?? "pending_review";
          return s === "pending_review" || s === "pending";
        })
        .map(mapSalesDeclaration);
    },
  });
}

/** Pending annual production / mining plans (approvalStatus === "pending_review"). */
export function usePendingProductionPlans() {
  const { user } = useAuth();
  return useQuery<any, Error, ApprovalItem[]>({
    queryKey: ["/api/production/plans"],
    refetchInterval: 30_000,
    enabled: !!user,
    select: (raw) => {
      const rows = Array.isArray(raw) ? raw : (raw as any)?.data ?? [];
      return rows
        .filter((r: any) => (r.approvalStatus ?? r.status) === "pending_review")
        .map(mapProductionPlan);
    },
  });
}

/** Counts only — for KPI cards / tab badges. */
export function usePendingCounts() {
  const permits = usePendingPermits();
  const calcs = usePendingCalculations();
  const quotas = usePendingQuotas();
  const movements = usePendingMovementRequests();
  const registrations = usePendingRegistrations();
  const verifications = usePendingVerifications();
  const salesDeclarations = usePendingSalesDeclarations();
  const productionPlans = usePendingProductionPlans();

  const len = (q: { data?: ApprovalItem[] }) => q.data?.length ?? 0;

  return {
    permits: len(permits),
    calculations: len(calcs),
    quotas: len(quotas),
    movements: len(movements),
    registrations: len(registrations),
    verifications: len(verifications),
    salesDeclarations: len(salesDeclarations),
    productionPlans: len(productionPlans),
    total:
      len(permits) +
      len(calcs) +
      len(quotas) +
      len(movements) +
      len(registrations) +
      len(verifications) +
      len(salesDeclarations) +
      len(productionPlans),
    isLoading:
      permits.isLoading ||
      calcs.isLoading ||
      quotas.isLoading ||
      movements.isLoading ||
      registrations.isLoading ||
      verifications.isLoading ||
      salesDeclarations.isLoading ||
      productionPlans.isLoading,
  };
}
