import { Router } from "express";
import { db, pool } from "../db";
import { quotaPlansTable, quotaSalesTable } from "../db";
import { quotaFinesTable } from "../db/schema";
import { eq, and, ilike, or, sql } from "drizzle-orm";
import { QuotasController } from "../controllers/quotas.controller";
import { QuotasDbService } from "../services/quotas-db.service";
import { ApprovalRecordsService } from "../services/approval-records.service";
import { requireAuth } from "../middlewares/require-auth";
import { requireApprover, requireRole } from "../middlewares/require-role";
import { requireVerifiedCompany } from "../middlewares/require-verified-company";
import { writeAuditLog } from "./audit-logs";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";
import {
  submitQuotaPlanSchema,
  submitQuotaSaleSchema,
  stripServerManagedQuotaFields,
} from "../schemas/quota-requests";
import {
  resolveCompanyForUser,
  isGovernmentRole,
} from "../lib/resolve-company";
import {
  assertQuotaSaleWithinRemaining,
  isActiveQuotaPlanStatus,
  mineralAllowedByConcession,
  normalizeMineralName,
} from "../lib/workflow-policy";
import { createPaymentOrder } from "../services/payment-orders.service";

const router = Router();

// All quota routes require an authenticated caller. Any per-route role
// restriction (e.g. `requireApprover`, `requireRole(["super_admin","admin"])`)
// is applied below where needed.
router.use(requireAuth);

// Legacy JSON endpoint — now DB-backed
router.get("/quotas", QuotasController.getQuotas);
router.post("/quotas/:id/deduct", QuotasController.deductQuota);

// DB-based endpoints
router.get("/quota-plans", QuotasController.getPlans);
// Direct create/update bypasses the approval workflow — restricted to
// admins so portal users cannot route around the approval flow. The
// approved path for company users is POST /quota-requests.
router.post(
  "/quota-plans",
  requireRole(["super_admin", "admin"]),
  QuotasController.createPlan,
);
router.put(
  "/quota-plans/:id",
  requireRole(["super_admin", "admin"]),
  QuotasController.updatePlan,
);
router.delete(
  "/quota-plans/:id",
  requireRole(["super_admin", "admin"]),
  QuotasController.deletePlan,
);

router.get("/quota-summary", QuotasController.getSummary);
router.get("/quota-sales", QuotasController.getSales);
// Same admin-only restriction as direct quota_plans mutations.
router.post(
  "/quota-sales",
  requireRole(["super_admin", "admin"]),
  QuotasController.createSale,
);
router.put(
  "/quota-sales/:id",
  requireRole(["super_admin", "admin"]),
  QuotasController.updateSale,
);
router.delete("/quota-sales/:id", QuotasController.deleteSale);

// ─── Approve / reject a quota plan ───────────────────────────────────────────
// PATCH /api/quota-plans/:id/status — auth + approver-role gated.
// Body: { status: "active" | "cancelled", reason?: string }
// We treat status="active" as "approved" and "cancelled" as "rejected" since
// the existing quota_plans.status enum is (active | exhausted | rolled_over |
// cancelled) — there is no dedicated "rejected" state, so cancelled doubles
// for rejection in the approval workflow.
router.patch(
  "/quota-plans/:id/status",
  requireAuth,
  requireApprover(),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ error: "Invalid id" });
        return;
      }
      const { status, reason } = req.body as { status?: string; reason?: string };
      const allowed = new Set(["active", "cancelled"]);
      if (!status || !allowed.has(status)) {
        res.status(400).json({ error: "status must be 'active' or 'cancelled'" });
        return;
      }

      const [existing] = await db
        .select()
        .from(quotaPlansTable)
        .where(eq(quotaPlansTable.id, id))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: "Quota plan not found" });
        return;
      }

      const [updated] = await db
        .update(quotaPlansTable)
        .set({ status, note: reason ? `[${status}] ${reason}` : existing.note })
        .where(eq(quotaPlansTable.id, id))
        .returning();

      await cache.invalidate(CACHE_TAGS.QUOTAS);

      try {
        await writeAuditLog(
          {
            userId: req.user?.id || "system",
            userName: req.user?.email || "system",
            action: status === "active" ? "APPROVE" : "REJECT",
            moduleName: "QuotaPlans",
            moduleLabel: "Quota Plans",
            recordId: String(id),
            fieldName: "status",
            oldValue: existing.status || "",
            newValue: status,
          },
          req.socket?.remoteAddress || "0.0.0.0",
        );
      } catch (auditErr) {
        console.error(
          "[quotas] audit log for PATCH /quota-plans/:id/status failed:",
          auditErr,
        );
      }

      res.json(updated);
    } catch (e: any) {
      console.error("[quotas] PATCH /quota-plans/:id/status failed:", e.message);
      res.status(500).json({ error: e.message });
    }
  },
);

// ─── Roll over a quota plan to a new year ────────────────────────────────────
// POST /api/quota-plans/:id/rollover
// Body: { targetYear?: number, targetHalf?: 'h1'|'h2'|'full', note?: string,
//         fineAmount?: number, fineType?: string, fineReason?: string }
// Sweeps the parent's quantity_remaining into a NEW child quota_plan,
// writes rollover_out + rollover_in consumption log rows atomically, and
// (optionally) creates a fine record against the parent.
router.post(
  "/quota-plans/:id/rollover",
  requireAuth,
  requireApprover(),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ error: "Invalid id" });
        return;
      }

      const {
        targetYear,
        targetHalf,
        note,
        fineAmount,
        fineType,
        fineReason,
      } = req.body as {
        targetYear?: number;
        targetHalf?: "h1" | "h2" | "full";
        note?: string;
        fineAmount?: number | string;
        fineType?: string;
        fineReason?: string;
      };

      const actorUserId = Number(req.user?.id);

      const result = await QuotasDbService.rolloverPlan(id, {
        targetYear,
        targetHalf,
        note,
        actorUserId: Number.isFinite(actorUserId) ? actorUserId : undefined,
      });

      let fine: any = null;
      if (fineAmount != null && Number(fineAmount) > 0) {
        fine = await QuotasDbService.createFine({
          quotaPlanId: id,
          fineType: fineType || "rollover_penalty",
          fineAmount: Number(fineAmount),
          fineReason: fineReason || `Rollover penalty for plan id=${id}`,
          actorUserId: Number.isFinite(actorUserId) ? actorUserId : undefined,
        });
      }

      try {
        await writeAuditLog(
          {
            userId: req.user?.id || "system",
            userName: req.user?.email || "system",
            action: "ROLLOVER",
            moduleName: "QuotaPlans",
            moduleLabel: "Quota Plans",
            recordId: String(id),
            fieldName: "status",
            oldValue: "active",
            newValue: "rolled_over",
          },
          req.socket?.remoteAddress || "0.0.0.0",
        );
      } catch (auditErr) {
        console.error(
          "[quotas] audit log for POST /quota-plans/:id/rollover failed:",
          auditErr,
        );
      }

      res.json({ status: "ok", ...result, fine });
    } catch (e: any) {
      const status =
        e?.code === "PARENT_NOT_FOUND"
          ? 404
          : ["ALREADY_ROLLED_OVER", "NO_BALANCE", "INVALID_HALF"].includes(
              e?.code,
            )
            ? 409
            : 500;
      console.error("[quotas] POST /quota-plans/:id/rollover failed:", e.message);
      res.status(status).json({ error: e.message, code: e?.code });
    }
  },
);

// ─── List carryover relationships ────────────────────────────────────────────
// GET /api/quota-plans/carryover?year=&tin=&companyId=
// Returns child plans (parent_quota_id IS NOT NULL) joined to their parent.
router.get("/quota-plans/carryover", async (req, res) => {
  try {
    const year = req.query.year ? Number(req.query.year) : undefined;
    const tin = typeof req.query.tin === "string" ? req.query.tin : undefined;
    let companyId = req.query.companyId
      ? Number(req.query.companyId)
      : undefined;

    // Force company scoping for non-government callers — they can only
    // see their own company's carryover relationships.
    if (req.user && shouldForceOwnCompany(req.user.role)) {
      const company = await resolveCompanyForUser(req.user.id);
      if (!company) {
        res.status(400).json({
          error: "User is not linked to a company",
          code: "COMPANY_NOT_RESOLVED",
        });
        return;
      }
      companyId = company.id;
    }

    const rows = await QuotasDbService.listCarryover({ year, tin, companyId });
    res.json({ status: "ok", data: rows });
  } catch (e: any) {
    console.error("[quotas] GET /quota-plans/carryover failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// ─── Quota fines ─────────────────────────────────────────────────────────────
// POST /api/quota-fines     create
// GET  /api/quota-fines     list (filter by planId, status, companyId)
// PATCH /api/quota-fines/:id/status   pay / waive / pending
router.post("/quota-fines", requireAuth, requireApprover(), async (req, res) => {
  try {
    const {
      quotaPlanId,
      fineType,
      fineAmount,
      currency,
      fineReason,
    } = req.body as {
      quotaPlanId?: number;
      fineType?: string;
      fineAmount?: number | string;
      currency?: string;
      fineReason?: string;
    };

    if (!quotaPlanId || !fineType || fineAmount == null) {
      res
        .status(400)
        .json({ error: "quotaPlanId, fineType, fineAmount are required" });
      return;
    }

    const actorUserId = Number(req.user?.id);
    const fine = await QuotasDbService.createFine({
      quotaPlanId: Number(quotaPlanId),
      fineType,
      fineAmount: Number(fineAmount),
      currency,
      fineReason,
      actorUserId: Number.isFinite(actorUserId) ? actorUserId : undefined,
    });

    try {
      await writeAuditLog(
        {
          userId: req.user?.id || "system",
          userName: req.user?.email || "system",
          action: "CREATE",
          moduleName: "QuotaFines",
          moduleLabel: "Quota Fines",
          recordId: String(fine.id),
          fieldName: "fine_amount",
          oldValue: "",
          newValue: String(fineAmount),
        },
        req.socket?.remoteAddress || "0.0.0.0",
      );
    } catch (auditErr) {
      console.error("[quotas] audit log for POST /quota-fines failed:", auditErr);
    }

    res.status(201).json({ status: "ok", data: fine });
  } catch (e: any) {
    console.error("[quotas] POST /quota-fines failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

router.get("/quota-fines", async (req, res) => {
  try {
    const quotaPlanId = req.query.quotaPlanId
      ? Number(req.query.quotaPlanId)
      : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let companyId = req.query.companyId
      ? Number(req.query.companyId)
      : undefined;

    // Force company scoping for non-government callers
    if (req.user && shouldForceOwnCompany(req.user.role)) {
      const company = await resolveCompanyForUser(req.user.id);
      if (!company) {
        res.status(400).json({
          error: "User is not linked to a company",
          code: "COMPANY_NOT_RESOLVED",
        });
        return;
      }
      companyId = company.id;
    }

    const fines = await QuotasDbService.listFines({
      quotaPlanId,
      status,
      companyId,
    });
    res.json({ status: "ok", data: fines });
  } catch (e: any) {
    console.error("[quotas] GET /quota-fines failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// ─── Quota submission + review (approval workflow) ──────────────────────────
// Used by the portal (submit) and admin (review). Each route is inline because
// it composes existing service methods directly — no dedicated controller layer.

function toActor(req: any) {
  const userId = Number(req.user?.id);
  return {
    userId: Number.isFinite(userId) ? userId : undefined,
    role: typeof req.user?.role === "string" ? req.user.role : undefined,
    name: typeof req.user?.email === "string" ? req.user.email : undefined,
  };
}

const COMPANY_PORTAL_ROLES = new Set([
  "company_user",
  "company_admin",
  "operator_admin",
  "operator",
]);

function canonicalRole(role: string | undefined | null): string {
  return String(role ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function shouldForceOwnCompany(role: string | undefined | null): boolean {
  return COMPANY_PORTAL_ROLES.has(canonicalRole(role)) || !isGovernmentRole(role);
}

function normalizeMineral(value: unknown): string {
  return normalizeMineralName(value);
}

async function validateApprovedConcessionForQuota(payload: Record<string, any>) {
  const projectId = Number(
    payload.concessionProjectId ?? payload.concession_project_id,
  );
  if (!Number.isFinite(projectId) || projectId <= 0) {
    const err: any = new Error("concessionProjectId is required");
    err.code = "CONCESSION_REQUIRED";
    throw err;
  }

  const { rows } = await pool.query(
    `SELECT id, company_id, tin, approval_status, minerals_allowed
       FROM concession_projects
      WHERE id = $1
      LIMIT 1`,
    [projectId],
  );
  const project = rows[0];
  if (!project) {
    const err: any = new Error(`Concession project ${projectId} not found`);
    err.code = "CONCESSION_INVALID";
    throw err;
  }
  // Fail-closed: a NULL/unknown approval_status is treated as NOT approved
  // (previously defaulted to "approved", which let concessions seeded/edited
  // outside approveProject bypass the verification→concession→quota gate).
  if (String(project.approval_status ?? "") !== "approved") {
    const err: any = new Error("Concession project is not approved");
    err.code = "CONCESSION_NOT_APPROVED";
    throw err;
  }
  const companyId = Number(payload.companyId ?? payload.company_id);
  if (
    Number.isFinite(companyId) &&
    project.company_id != null &&
    Number(project.company_id) !== companyId
  ) {
    const err: any = new Error("Concession project does not belong to company");
    err.code = "CONCESSION_COMPANY_MISMATCH";
    throw err;
  }
  if (
    payload.tin &&
    project.tin &&
    String(project.tin).trim() !== String(payload.tin).trim()
  ) {
    const err: any = new Error("Concession project TIN does not match company");
    err.code = "CONCESSION_COMPANY_MISMATCH";
    throw err;
  }

  const allowed = Array.isArray(project.minerals_allowed)
    ? project.minerals_allowed
    : [];
  const mineral = normalizeMineral(payload.mineralType ?? payload.mineral_type);
  if (!mineralAllowedByConcession(mineral, allowed)) {
    const err: any = new Error(
      `Mineral "${payload.mineralType ?? payload.mineral_type}" is not within this concession project's allowed minerals`,
    );
    err.code = "MINERAL_NOT_ALLOWED";
    throw err;
  }
}

async function inheritAndValidateParentQuotaForSale(payload: Record<string, any>) {
  const planId = Number(payload.quotaPlanId ?? payload.quota_plan_id);
  if (!Number.isFinite(planId) || planId <= 0) {
    const err: any = new Error("quotaPlanId is required");
    err.code = "QUOTA_PLAN_REQUIRED";
    throw err;
  }

  const { rows } = await pool.query(
    `SELECT id, company_id, tin, year, mineral_type, unit, approval_status, status,
            quantity_remaining, plan_amount, concession_project_id
       FROM quota_plans
      WHERE id = $1
      LIMIT 1`,
    [planId],
  );
  const plan = rows[0];
  if (!plan) {
    const err: any = new Error(`Annual quota plan ${planId} not found`);
    err.code = "QUOTA_PLAN_NOT_FOUND";
    throw err;
  }
  if (String(plan.approval_status ?? "") !== "approved") {
    const err: any = new Error("Annual quota plan is not approved");
    err.code = "QUOTA_PLAN_NOT_APPROVED";
    throw err;
  }
  if (!isActiveQuotaPlanStatus(plan.status)) {
    const err: any = new Error("Annual quota plan is not active");
    err.code = "QUOTA_PLAN_NOT_ACTIVE";
    throw err;
  }
  const companyId = Number(payload.companyId ?? payload.company_id);
  if (
    Number.isFinite(companyId) &&
    plan.company_id != null &&
    Number(plan.company_id) !== companyId
  ) {
    const err: any = new Error("Annual quota plan does not belong to company");
    err.code = "QUOTA_PLAN_COMPANY_MISMATCH";
    throw err;
  }
  const wantMineral = normalizeMineral(payload.mineralType ?? payload.mineral_type);
  const planMineral = normalizeMineral(plan.mineral_type);
  if (wantMineral && planMineral && wantMineral !== planMineral) {
    const err: any = new Error("Sales plan mineral does not match annual quota");
    err.code = "MINERAL_NOT_ALLOWED";
    throw err;
  }
  const remaining = Number(plan.quantity_remaining ?? plan.plan_amount ?? 0);
  assertQuotaSaleWithinRemaining(payload, remaining);

  payload.quotaPlanId = planId;
  payload.concessionProjectId =
    payload.concessionProjectId ??
    payload.concession_project_id ??
    plan.concession_project_id ??
    null;
  payload.mineralType = payload.mineralType ?? plan.mineral_type;
  payload.unit = payload.unit ?? plan.unit;
  payload.year = payload.year ?? plan.year;
  await validateApprovedConcessionForQuota({
    ...payload,
    concessionProjectId: payload.concessionProjectId,
  });
}

// Submit a NEW annual-plan request (status=pending_review)
// Gated: company must have an approved business verification (ส່ວນທີ 1B).
router.post("/quota-requests", requireVerifiedCompany, async (req, res) => {
  try {
    // 1. Validate body with a strict whitelist Zod schema. This rejects
    //    server-managed fields (approvedByUserId, approvalStatus, etc.)
    //    even before we get into the service layer.
    const parsed = submitQuotaPlanSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid input",
        details: parsed.error.flatten(),
      });
      return;
    }
    // 2. Strip server-managed fields a second time (defense in depth) and
    //    use a fresh mutable copy of the validated payload.
    const payload: Record<string, any> = stripServerManagedQuotaFields({
      ...parsed.data,
    });

    // 3. Company scoping — force companyId/tin to the caller's own company
    //    UNLESS the caller has a government role, in which case we trust
    //    the body's `companyId` (so officers can submit on behalf).
    if (shouldForceOwnCompany(req.user?.role)) {
      const company = await resolveCompanyForUser(req.user!.id);
      if (!company) {
        res.status(400).json({
          error: "User is not linked to a company",
          code: "COMPANY_NOT_RESOLVED",
        });
        return;
      }
      payload.companyId = company.id;
      if (company.tin) payload.tin = company.tin;
      // Portal form does not send companyName — fill it from the resolved
      // company record so quota-summary can group by company name.
      if (!payload.companyName && company.nameLao) {
        payload.companyName = company.nameLao;
      }
    }
    await validateApprovedConcessionForQuota(payload);

    const result = await QuotasDbService.submitRequest(
      "quota_plan",
      payload,
      toActor(req),
    );
    try {
      await writeAuditLog(
        {
          userId: req.user?.id || "system",
          userName: req.user?.email || "system",
          action: "SUBMIT",
          moduleName: "QuotaPlans",
          moduleLabel: "Quota Plan Requests",
          recordId: String(result.request.id),
          fieldName: "approval_status",
          oldValue: "",
          newValue: "pending_review",
        },
        req.socket?.remoteAddress || "0.0.0.0",
      );
    } catch (auditErr) {
      console.error("[quotas] audit log for POST /quota-requests failed:", auditErr);
    }
    res.status(201).json({ status: "ok", data: result.request, workflow: result.workflow });
  } catch (e: any) {
    console.error("[quotas] POST /quota-requests failed:", e.message);
    const status = [
      "CONCESSION_REQUIRED",
      "CONCESSION_INVALID",
      "CONCESSION_NOT_APPROVED",
      "CONCESSION_COMPANY_MISMATCH",
      "MINERAL_NOT_ALLOWED",
    ].includes(e?.code)
      ? 409
      : 500;
    res.status(status).json({ error: e.message, code: e?.code });
  }
});

// Submit a NEW sales-plan request
// Gated: company must have an approved business verification (ส່ວນທີ 1B).
router.post("/quota-sales-requests", requireVerifiedCompany, async (req, res) => {
  try {
    const parsed = submitQuotaSaleSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid input",
        details: parsed.error.flatten(),
      });
      return;
    }
    const payload: Record<string, any> = stripServerManagedQuotaFields({
      ...parsed.data,
    });

    if (shouldForceOwnCompany(req.user?.role)) {
      const company = await resolveCompanyForUser(req.user!.id);
      if (!company) {
        res.status(400).json({
          error: "User is not linked to a company",
          code: "COMPANY_NOT_RESOLVED",
        });
        return;
      }
      payload.companyId = company.id;
      if (company.tin) payload.tin = company.tin;
      // Portal's sales-request form does not send companyName — fill it
      // from the resolved company record, mirroring the annual-plan route
      // (POST /quota-requests) so submission doesn't 400 on a field the
      // client never collects.
      if (!payload.companyName && company.nameLao) {
        payload.companyName = company.nameLao;
      }
    }
    await inheritAndValidateParentQuotaForSale(payload);

    const result = await QuotasDbService.submitRequest(
      "quota_sale",
      payload,
      toActor(req),
    );
    try {
      await writeAuditLog(
        {
          userId: req.user?.id || "system",
          userName: req.user?.email || "system",
          action: "SUBMIT",
          moduleName: "QuotaSales",
          moduleLabel: "Quota Sales Requests",
          recordId: String(result.request.id),
          fieldName: "approval_status",
          oldValue: "",
          newValue: "pending_review",
        },
        req.socket?.remoteAddress || "0.0.0.0",
      );
    } catch (auditErr) {
      console.error("[quotas] audit log for POST /quota-sales-requests failed:", auditErr);
    }
    res.status(201).json({ status: "ok", data: result.request, workflow: result.workflow });
  } catch (e: any) {
    console.error("[quotas] POST /quota-sales-requests failed:", e.message);
    const status = [
      "QUOTA_PLAN_REQUIRED",
      "QUOTA_PLAN_NOT_FOUND",
      "QUOTA_PLAN_NOT_APPROVED",
      "QUOTA_PLAN_NOT_ACTIVE",
      "QUOTA_PLAN_COMPANY_MISMATCH",
      "QUOTA_AMOUNT_REQUIRED",
      "QUOTA_OVERFLOW",
      "CONCESSION_REQUIRED",
      "CONCESSION_INVALID",
      "CONCESSION_NOT_APPROVED",
      "CONCESSION_COMPANY_MISMATCH",
      "MINERAL_NOT_ALLOWED",
    ].includes(e?.code)
      ? 409
      : 500;
    res
      .status(status)
      .json({ error: e.message, code: e?.code, remaining: e?.remaining });
  }
});

// My requests (submitter view)
router.get("/quota-requests/me", requireAuth, async (req, res) => {
  try {
    const userId = Number(req.user?.id);
    if (!Number.isFinite(userId)) {
      res.status(401).json({ error: "Unauthenticated" });
      return;
    }
    const type = req.query.type as "quota_plan" | "quota_sale" | undefined;
    const rows = await QuotasDbService.listMyRequests(userId, {
      recordType: type,
    });
    res.json({ status: "ok", data: rows });
  } catch (e: any) {
    console.error("[quotas] GET /quota-requests/me failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// Inbox — pending requests this user/role can act on
router.get("/quota-requests/inbox", requireAuth, async (req, res) => {
  try {
    const role = String(req.user?.role || "");
    const type = req.query.type as "quota_plan" | "quota_sale" | undefined;
    const year = req.query.year ? Number(req.query.year) : undefined;
    const rows = await ApprovalRecordsService.inboxForRole(role, {
      recordType: type,
      year,
    });
    res.json({ status: "ok", data: rows });
  } catch (e: any) {
    console.error("[quotas] GET /quota-requests/inbox failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// Get a single request + its approval history (timeline)
router.get("/quota-requests/:id", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const type =
      (req.query.type as "quota_plan" | "quota_sale" | undefined) ?? "quota_plan";
    const tbl = type === "quota_plan" ? quotaPlansTable : quotaSalesTable;
    const [record] = await db
      .select()
      .from(tbl)
      .where(eq((tbl as any).id, id))
      .limit(1);
    if (!record) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const history = await ApprovalRecordsService.listByRecord(type, id);
    res.json({ status: "ok", data: record, history });
  } catch (e: any) {
    console.error("[quotas] GET /quota-requests/:id failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// Review (approve / reject / request_revision)
router.post(
  "/quota-requests/:id/review",
  requireAuth,
  requireApprover(),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "Invalid id" });
        return;
      }
      const { action, comment, type } = req.body as {
        action?: "approve" | "reject" | "request_revision";
        comment?: string;
        type?: "quota_plan" | "quota_sale";
      };
      if (!action || !["approve", "reject", "request_revision"].includes(action)) {
        res
          .status(400)
          .json({ error: "action must be approve | reject | request_revision" });
        return;
      }
      const result = await QuotasDbService.reviewRequest(
        type ?? "quota_plan",
        id,
        action,
        toActor(req),
        comment,
      );
      try {
        await writeAuditLog(
          {
            userId: req.user?.id || "system",
            userName: req.user?.email || "system",
            action: action.toUpperCase(),
            moduleName:
              type === "quota_sale" ? "QuotaSales" : "QuotaPlans",
            moduleLabel: "Quota Request Review",
            recordId: String(id),
            fieldName: "approval_status",
            oldValue: "pending_review",
            newValue: (result.record as any).approvalStatus,
          },
          req.socket?.remoteAddress || "0.0.0.0",
        );
      } catch (auditErr) {
        console.error(
          "[quotas] audit log for POST /quota-requests/:id/review failed:",
          auditErr,
        );
      }
      res.json({ status: "ok", data: result.record, nextStep: result.nextStepIndex });
    } catch (e: any) {
      const status =
        e?.code === "NOT_FOUND"
          ? 404
          : e?.code === "FORBIDDEN"
            ? 403
            : e?.code === "ESIGNATURE_REQUIRED"
              ? 403
              : e?.code === "INVALID_STATE" || e?.code === "WORKFLOW_MISSING"
                ? 409
                : 500;
      console.error("[quotas] POST /quota-requests/:id/review failed:", e.message);
      res.status(status).json({ error: e.message, code: e?.code });
    }
  },
);

// Comment without changing status (any approver can drop a note)
router.post(
  "/quota-requests/:id/comment",
  requireAuth,
  requireApprover(),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id)) {
        res.status(400).json({ error: "Invalid id" });
        return;
      }
      const { comment, type } = req.body as {
        comment?: string;
        type?: "quota_plan" | "quota_sale";
      };
      if (!comment || !comment.trim()) {
        res.status(400).json({ error: "comment required" });
        return;
      }
      const result = await QuotasDbService.reviewRequest(
        type ?? "quota_plan",
        id,
        "comment",
        toActor(req),
        comment,
      );
      res.json({ status: "ok", data: result.record });
    } catch (e: any) {
      const status =
        e?.code === "NOT_FOUND" ? 404 : 500;
      console.error("[quotas] POST /quota-requests/:id/comment failed:", e.message);
      res.status(status).json({ error: e.message, code: e?.code });
    }
  },
);

router.patch(
  "/quota-fines/:id/status",
  requireAuth,
  requireApprover(),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        res.status(400).json({ error: "Invalid id" });
        return;
      }
      const { status } = req.body as {
        status?: "paid" | "waived" | "pending";
      };
      if (!status || !["paid", "waived", "pending"].includes(status)) {
        res
          .status(400)
          .json({ error: "status must be 'paid', 'waived', or 'pending'" });
        return;
      }

      const actorUserId = Number(req.user?.id);

      // Capture the current status BEFORE the update so the audit log
      // records the actual previous value (was hardcoded "pending").
      const [existingFine] = await db
        .select({ status: quotaFinesTable.status })
        .from(quotaFinesTable)
        .where(eq(quotaFinesTable.id, id))
        .limit(1);
      const previousStatus = existingFine?.status ?? "";

      const fine = await QuotasDbService.updateFineStatus(
        id,
        status,
        Number.isFinite(actorUserId) ? actorUserId : undefined,
      );
      if (!fine) {
        res.status(404).json({ error: "Fine not found" });
        return;
      }

      try {
        await writeAuditLog(
          {
            userId: req.user?.id || "system",
            userName: req.user?.email || "system",
            action: status === "paid" ? "PAY" : status === "waived" ? "WAIVE" : "UPDATE",
            moduleName: "QuotaFines",
            moduleLabel: "Quota Fines",
            recordId: String(id),
            fieldName: "status",
            oldValue: previousStatus,
            newValue: status,
          },
          req.socket?.remoteAddress || "0.0.0.0",
        );
      } catch (auditErr) {
        console.error(
          "[quotas] audit log for PATCH /quota-fines/:id/status failed:",
          auditErr,
        );
      }

      res.json({ status: "ok", data: fine });
    } catch (e: any) {
      console.error(
        "[quotas] PATCH /quota-fines/:id/status failed:",
        e.message,
      );
      res.status(500).json({ error: e.message });
    }
  },
);

// ── Quota-request payment session ────────────────────────────────────────────
// GET /quota-requests/:id/payment — return the current open payment order
router.get("/quota-requests/:id/payment", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const type = (req.query.type as string) ?? "quota_plan";
    const result = await pool.query(
      `SELECT id, status, amount, currency, qr_payload, expires_at, paid_at
         FROM payment_orders
        WHERE entity_type = $1 AND entity_id = $2
          AND status IN ('created', 'pending', 'paid')
        ORDER BY created_at DESC
        LIMIT 1`,
      [type, String(id)],
    );
    if (!result.rows[0]) {
      res.status(404).json({ error: "No payment found" });
      return;
    }
    const row = result.rows[0];
    res.json({
      id: row.id,
      status: row.status,
      amount: row.amount,
      currency: row.currency,
      qrPayload: row.qr_payload,
      expiresAt: row.expires_at,
      paidAt: row.paid_at,
    });
  } catch (e: any) {
    req.log?.error("[quotas] GET /quota-requests/:id/payment failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// POST /quota-requests/:id/payment-session — create (or return existing) payment QR
router.post("/quota-requests/:id/payment-session", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const type =
      ((req.query.type ?? req.body?.type) as string | undefined) ?? "quota_plan";
    const tbl = type === "quota_plan" ? quotaPlansTable : quotaSalesTable;
    const [record] = await db
      .select()
      .from(tbl)
      .where(eq((tbl as any).id, id))
      .limit(1);
    if (!record) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    if ((record as any).approvalStatus !== "approved") {
      res.status(409).json({
        error: "Payment session requires an approved request",
        code: "NOT_APPROVED",
      });
      return;
    }

    // Return existing open/paid order if one exists.
    const existingResult = await pool.query(
      `SELECT id, status, amount, currency, qr_payload, expires_at, paid_at
         FROM payment_orders
        WHERE entity_type = $1 AND entity_id = $2
          AND status IN ('created', 'pending', 'paid')
        ORDER BY created_at DESC
        LIMIT 1`,
      [type, String(id)],
    );
    if (existingResult.rows[0]) {
      const row = existingResult.rows[0];
      res.json({
        id: row.id,
        status: row.status,
        amount: row.amount,
        currency: row.currency,
        qrPayload: row.qr_payload,
        expiresAt: row.expires_at,
        paidAt: row.paid_at,
      });
      return;
    }

    // Create a new payment order. Fee placeholder: 1,000,000 LAK.
    const QR_TTL_MS = 24 * 60 * 60 * 1000;
    const { order } = await createPaymentOrder({
      purpose: type === "quota_plan" ? "quota_plan_fee" : "quota_sale_fee",
      entityType: type,
      entityId: String(id),
      companyId: (record as any).companyId ?? null,
      provider: "manual_dev",
      idempotencyKey: `${type}:${id}:payment`,
      amount: "1000000",
      currency: "LAK",
      qrPayload: `MTS-QUOTA-${id}`,
      expiresAt: new Date(Date.now() + QR_TTL_MS),
      createdBy: req.user ? `user:${req.user.id}` : "company",
    });

    await pool.query(
      `UPDATE payment_orders SET status='pending', updated_at=now() WHERE id=$1 AND status='created'`,
      [order.id],
    );

    res.json({
      id: order.id,
      status: "pending",
      amount: order.amount,
      currency: order.currency,
      qrPayload: order.qrPayload,
      expiresAt: order.expiresAt,
      paidAt: null,
    });
  } catch (e: any) {
    req.log?.error("[quotas] POST /quota-requests/:id/payment-session failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

export default router;
