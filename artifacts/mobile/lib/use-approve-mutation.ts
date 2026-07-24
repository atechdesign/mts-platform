import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "./query-client";

export type ApprovalDomain =
  | "permit"
  | "calculation"
  | "quota"
  | "movement-request"
  | "registration"
  | "verification"
  | "sales-declaration"
  | "production-plan";
export type ApprovalAction = "approve" | "reject";

interface ApprovePayload {
  id: string | number;
  action: ApprovalAction;
  /** Reason / note. Required for reject; optional for approve. */
  reason?: string;
  /** Display name of the approver (server uses this to record approvedBy). */
  approverName?: string;
}

interface DomainSpec {
  /**
   * Path for the action (relative to API base, starting with /api). Receives
   * the action so domains with separate approve/reject endpoints (registration,
   * verification) can branch; single-endpoint domains ignore it.
   */
  path: (id: string, action: ApprovalAction) => string;
  /**
   * HTTP method for the action. A function so domains whose approve/reject hit
   * different endpoints (e.g. calculation: POST /complete to approve vs PATCH
   * /calculations/:id to reject) can vary the verb per action.
   */
  method: (action: ApprovalAction) => "PATCH" | "POST";
  /** Build the request body for approve/reject. */
  body: (input: { action: ApprovalAction; reason?: string; approverName?: string }) => Record<string, unknown>;
  /** queryKeys to invalidate on success — also invalidates dashboard summary. */
  invalidateKeys: readonly (readonly string[])[];
}

const DOMAIN_SPEC: Record<ApprovalDomain, DomainSpec> = {
  permit: {
    path: (id) => `/api/permits/${encodeURIComponent(id)}/status`,
    method: () => "PATCH",
    // mts-api-v3 expects {status: "pending_permit"} to approve (then /issue
    // moves to in_transit) or {status: "rejected"} to reject. We follow that.
    body: ({ action, approverName }) => ({
      status: action === "approve" ? "pending_permit" : "rejected",
      approvedBy: approverName,
    }),
    invalidateKeys: [["/api/permits"], ["/api/dashboard-v2/summary"], ["/api/audit-logs"]],
  },
  calculation: {
    // Approve and reject hit DIFFERENT endpoints. POST /calculations/:id/complete
    // is approval-ONLY server-side — it ignores the request `action` and always
    // sets status='approved' (also firing the sales-declaration auto-create). So
    // a reject must instead PATCH /calculations/:id with status='rejected' (the
    // same path the web admin uses), which flips the calc to rejected and
    // retracts any auto-recorded declaration. Routing reject through /complete
    // would silently APPROVE the calculation.
    path: (id, action) =>
      action === "approve"
        ? `/api/calculations/${encodeURIComponent(id)}/complete`
        : `/api/calculations/${encodeURIComponent(id)}`,
    method: (action) => (action === "approve" ? "POST" : "PATCH"),
    body: ({ action, reason }) =>
      action === "approve"
        ? { action, comment: reason }
        : { status: "rejected", statusLabel: "ປະຕິເສດ", rejectionReason: reason },
    invalidateKeys: [["/api/calculations"], ["/api/dashboard-v2/summary"]],
  },
  quota: {
    // quota_plans.status enum has no dedicated "rejected" state — we use
    // "active" for approve and "cancelled" for reject. Backend wires the
    // reason text into the plan's note field on reject.
    path: (id) => `/api/quota-plans/${encodeURIComponent(id)}/status`,
    method: () => "PATCH",
    body: ({ action, reason }) => ({
      status: action === "approve" ? "active" : "cancelled",
      reason,
    }),
    invalidateKeys: [["/api/quota-plans"], ["/api/dashboard-v2/summary"]],
  },
  "movement-request": {
    path: (id) => `/api/movement-requests/${encodeURIComponent(id)}`,
    method: () => "PATCH",
    body: ({ action, reason }) => ({
      status: action === "approve" ? "approved" : "rejected",
      rejectionReason: reason,
    }),
    invalidateKeys: [["/api/movement-requests"], ["/api/dashboard-v2/summary"]],
  },
  // Portal company self-registration. Approve and reject are SEPARATE
  // endpoints with different bodies: approve takes {comment?}, reject takes
  // {reason} (server requires reason ≥ 10 chars).
  registration: {
    path: (id, action) =>
      `/api/admin/regis-requests/${encodeURIComponent(id)}/${action === "approve" ? "approve" : "reject"}`,
    method: () => "PATCH",
    body: ({ action, reason }) =>
      action === "approve" ? { comment: reason ?? "" } : { reason: reason ?? "" },
    invalidateKeys: [["/api/admin/regis-requests"], ["/api/dashboard-v2/summary"]],
  },
  // Business verification packet (financial docs etc). Same split-endpoint
  // shape as registration.
  verification: {
    path: (id, action) =>
      `/api/admin/company-verifications/${encodeURIComponent(id)}/${action === "approve" ? "approve" : "reject"}`,
    method: () => "PATCH",
    body: ({ action, reason }) =>
      action === "approve" ? { comment: reason ?? "" } : { reason: reason ?? "" },
    invalidateKeys: [["/api/admin/company-verifications"], ["/api/dashboard-v2/summary"]],
  },
  // Sales declaration decision. Approving fires the SD → CALC-SD auto-create
  // chain server-side (production.service.decideSalesDeclaration), so we also
  // invalidate the calculations list. Body is {decision, comment}.
  "sales-declaration": {
    path: (id) => `/api/production/sales-declarations/${encodeURIComponent(id)}/decision`,
    method: () => "PATCH",
    body: ({ action, reason }) => ({ decision: action, comment: reason ?? "" }),
    invalidateKeys: [
      ["/api/production/sales-declarations/rows"],
      ["/api/production/sales-declarations"],
      ["/api/calculations"],
      ["/api/dashboard-v2/summary"],
    ],
  },
  // Annual production / mining plan decision. Body is {decision, comment}.
  "production-plan": {
    path: (id) => `/api/production/plans/${encodeURIComponent(id)}/decision`,
    method: () => "PATCH",
    body: ({ action, reason }) => ({ decision: action, comment: reason ?? "" }),
    invalidateKeys: [["/api/production/plans"], ["/api/dashboard-v2/summary"]],
  },
};

export function useApproveMutation(domain: ApprovalDomain) {
  const qc = useQueryClient();
  const spec = DOMAIN_SPEC[domain];

  const invalidate = () => {
    for (const key of spec.invalidateKeys) {
      qc.invalidateQueries({ queryKey: key });
    }
  };

  return useMutation({
    mutationFn: async ({ id, action, reason, approverName }: ApprovePayload) => {
      if (action === "reject" && !reason?.trim()) {
        throw new Error("Reject requires a reason");
      }
      const path = spec.path(String(id), action);
      const res = await apiRequest(spec.method(action), path, spec.body({ action, reason, approverName }));
      return res.json();
    },
    onSuccess: invalidate,
    onError: invalidate,
  });
}
