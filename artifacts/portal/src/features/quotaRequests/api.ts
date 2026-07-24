/**
 * Thin client wrappers for the quota approval-workflow endpoints.
 * The portal proxies /api/* → mts-api-v3 (see src/app/api/[...path]/route.ts).
 */
import type {
  ApprovalHistoryItem,
  MyRequest,
  QuotaPlanRequestForm,
  QuotaSalesRequestForm,
} from "./types";

/** Error thrown by `asJson` for non-2xx responses. Preserves the backend
 *  error code (e.g. `QUOTA_OVERFLOW`, `COMPANY_NOT_RESOLVED`) and HTTP
 *  status so callers can branch on them without re-parsing strings. */
export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;
  constructor(
    message: string,
    opts: { status: number; code?: string; details?: unknown },
  ) {
    super(message);
    this.name = "ApiError";
    this.status = opts.status;
    this.code = opts.code;
    this.details = opts.details;
  }
}

async function asJson(res: Response) {
  const text = await res.text();
  let body: any = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { error: text };
  }
  if (!res.ok) {
    throw new ApiError(body?.error || `HTTP ${res.status}`, {
      status: res.status,
      code: body?.code,
      details: body?.details,
    });
  }
  return body;
}

export async function submitAnnualPlanRequest(form: QuotaPlanRequestForm) {
  const res = await fetch("/api/quota-requests", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(form),
  });
  return await asJson(res);
}

export async function submitSalesPlanRequest(form: QuotaSalesRequestForm) {
  const qtyTotal =
    (Number(form.qtyExport) || 0) + (Number(form.qtyDomestic) || 0);
  const res = await fetch("/api/quota-sales-requests", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...form, qtyTotal: String(qtyTotal) }),
  });
  return await asJson(res);
}

export async function listMyRequests(): Promise<MyRequest[]> {
  const res = await fetch("/api/quota-requests/me", { credentials: "include" });
  const j = await asJson(res);
  return Array.isArray(j) ? j : (j.data ?? []);
}

export async function getRequestDetail(
  id: number,
  recordType: "quota_plan" | "quota_sale",
): Promise<{ data: MyRequest; history: ApprovalHistoryItem[] }> {
  const res = await fetch(
    `/api/quota-requests/${id}?type=${recordType}`,
    { credentials: "include" },
  );
  return await asJson(res);
}

export async function createQuotaPaymentSession(
  id: number,
  recordType: "quota_plan" | "quota_sale",
) {
  const res = await fetch(
    `/api/quota-requests/${id}/payment-session?type=${recordType}`,
    { method: "POST", credentials: "include" },
  );
  return await asJson(res);
}

export async function getQuotaPayment(
  id: number,
  recordType: "quota_plan" | "quota_sale",
) {
  const res = await fetch(
    `/api/quota-requests/${id}/payment?type=${recordType}`,
    { credentials: "include" },
  );
  if (res.status === 404) return null;
  return await asJson(res);
}

/**
 * Own-company reads used by the "ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ" full-detail
 * dossier page (quota-management/quota-detail). All three endpoints
 * already auto-scope to the caller's own company on the backend for
 * non-government sessions (see getPlans/getSales in
 * quotas.controller.ts and shouldForceOwnCompany), so we never pass a
 * companyId/tin here — that scoping happens server-side from the auth
 * cookie, which also means a company user can never see another
 * company's data by tampering with the URL's query params.
 */
export async function listMyCompanyQuotaPlans(params: {
  year?: string;
}): Promise<any[]> {
  const qs = new URLSearchParams();
  if (params.year) qs.set("year", params.year);
  qs.set("pageSize", "100");
  const res = await fetch(`/api/quota-plans?${qs.toString()}`, {
    credentials: "include",
  });
  const j = await asJson(res);
  return Array.isArray(j) ? j : (j.data ?? []);
}

export async function listMyCompanyQuotaSales(params: {
  year?: string;
}): Promise<any[]> {
  const qs = new URLSearchParams();
  if (params.year) qs.set("year", params.year);
  qs.set("pageSize", "100");
  const res = await fetch(`/api/quota-sales?${qs.toString()}`, {
    credentials: "include",
  });
  const j = await asJson(res);
  return Array.isArray(j) ? j : (j.data ?? []);
}

export async function getApprovalWorkflowSteps(moduleId: string) {
  const res = await fetch(
    `/api/approval-workflows?moduleId=${encodeURIComponent(moduleId)}`,
    { credentials: "include" },
  );
  const j = await asJson(res);
  const rows = Array.isArray(j?.data) ? j.data : [];
  const active = rows.find((w: any) => w.isActive) ?? rows[0];
  return (active?.steps ?? []) as Array<{
    id?: string;
    name?: string;
    role?: string;
    approverRoles?: string[];
  }>;
}

export async function getAnnualPlanApplicationDetail(id: string) {
  const res = await fetch(`/api/annual-plan-applications/${id}`, {
    credentials: "include",
  });
  const j = await asJson(res);
  return j?.data ?? j;
}

export async function cancelAnnualPlanApplication(
  id: string,
  payload: { expectedVersion: number; reason: string },
) {
  const res = await fetch(`/api/annual-plan-applications/${id}/cancel`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(payload),
  });
  const j = await asJson(res);
  return j?.data ?? j;
}

export async function listApprovedAnnualPlans() {
  // Used by the sales-plan form to let the company pick which approved
  // annual quota the sales plan should consume from.
  let companyId: string | null = null;
  try {
    const auth = JSON.parse(localStorage.getItem("mts_auth") || "{}");
    if (auth?.companyId != null) companyId = String(auth.companyId);
  } catch {
    companyId = null;
  }
  const params = new URLSearchParams({
    approvalStatus: "approved",
    pageSize: "100",
  });
  if (companyId) params.set("companyId", companyId);
  const res = await fetch(
    `/api/quota-plans?${params.toString()}`,
    { credentials: "include" },
  );
  const j = await asJson(res);
  return Array.isArray(j) ? j : (j.data ?? []);
}
