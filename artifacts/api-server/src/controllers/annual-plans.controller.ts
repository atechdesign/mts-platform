import type { Request, Response } from "express";
import { ok } from "../lib/api-response";
import {
  createApplicationSchema,
  patchApplicationSchema,
  reviewApplicationSchema,
  cancelApplicationSchema,
  setCustomFeeSchema,
} from "../schemas/annual-plan-applications";
import {
  createApplication,
  submitApplication,
  resubmitApplication,
  patchDraft,
  reviewApplication,
  cancelApplication,
  setCustomFeeAmount,
  getApplicationDetail,
  getAuditTrail,
  listMyApplications,
  listInbox,
  listAllApplications,
  type Actor,
} from "../services/annual-plan.service";
import {
  createPaymentSession,
  getPayment,
  confirmDevPayment,
} from "../services/annual-plan-payment.service";
import { getQualityInspectionReadiness } from "../services/annual-plan-readiness.service";
import { listCopySources, copyFromPrior } from "../services/annual-plan-copy.service";
import { z } from "zod";

/**
 * Annual Plan application controller (Task 1.1). Parses + Zod-validates input,
 * resolves the actor from the JWT, calls the service, and maps typed service
 * errors onto the flat `{ error, message }` contract. Success uses the
 * `{ status, data }` envelope.
 */

function actorOf(req: Request): Actor {
  const u = req.user as { id?: unknown; role?: unknown; companyId?: unknown } | undefined;
  return {
    id: u?.id != null ? Number(u.id) : null,
    role: String(u?.role ?? ""),
    companyId: u?.companyId != null ? Number(u.companyId) : null,
  };
}

function respondError(res: Response, err: unknown): void {
  const e = err as { status?: number; code?: string; message?: string };
  if (e && typeof e.status === "number" && e.code) {
    res.status(e.status).json({ error: e.code, message: e.message ?? "Request failed" });
    return;
  }
  res.status(500).json({ error: "INTERNAL_ERROR", message: "Internal server error" });
}

function parsePage(req: Request): { page: number; pageSize: number } {
  const page = Number(req.query.page ?? 1);
  const pageSize = Number(req.query.pageSize ?? 20);
  return {
    page: Number.isFinite(page) ? page : 1,
    pageSize: Number.isFinite(pageSize) ? pageSize : 20,
  };
}

export async function createApplicationHandler(req: Request, res: Response): Promise<void> {
  const parsed = createApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "VALIDATION_ERROR",
      message: "Invalid annual plan payload",
      details: parsed.error.flatten(),
    });
    return;
  }
  try {
    const detail = await createApplication(actorOf(req), parsed.data);
    res.status(201).json(ok(detail));
  } catch (err) {
    respondError(res, err);
  }
}

export async function patchApplicationHandler(req: Request, res: Response): Promise<void> {
  const parsed = patchApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "VALIDATION_ERROR",
      message: "Invalid annual plan patch",
      details: parsed.error.flatten(),
    });
    return;
  }
  try {
    const detail = await patchDraft(actorOf(req), String(req.params.id), parsed.data);
    res.json(ok(detail));
  } catch (err) {
    respondError(res, err);
  }
}

export async function submitApplicationHandler(req: Request, res: Response): Promise<void> {
  const expectedVersion =
    req.body?.expectedVersion != null ? Number(req.body.expectedVersion) : undefined;
  try {
    const detail = await submitApplication(actorOf(req), String(req.params.id), expectedVersion);
    res.json(ok(detail));
  } catch (err) {
    respondError(res, err);
  }
}

export async function getApplicationHandler(req: Request, res: Response): Promise<void> {
  try {
    const detail = await getApplicationDetail(actorOf(req), String(req.params.id));
    res.json(ok(detail));
  } catch (err) {
    respondError(res, err);
  }
}

export async function getAuditTrailHandler(req: Request, res: Response): Promise<void> {
  try {
    const trail = await getAuditTrail(actorOf(req), String(req.params.id));
    res.json(ok(trail));
  } catch (err) {
    respondError(res, err);
  }
}

export async function listMyApplicationsHandler(req: Request, res: Response): Promise<void> {
  const { page, pageSize } = parsePage(req);
  try {
    const result = await listMyApplications(actorOf(req), page, pageSize);
    res.json({ status: "ok", data: result.data, pagination: result.pagination });
  } catch (err) {
    respondError(res, err);
  }
}

export async function listInboxHandler(req: Request, res: Response): Promise<void> {
  const { page, pageSize } = parsePage(req);
  try {
    const result = await listInbox(actorOf(req), page, pageSize);
    res.json({ status: "ok", data: result.data, pagination: result.pagination });
  } catch (err) {
    respondError(res, err);
  }
}

export async function listAllApplicationsHandler(req: Request, res: Response): Promise<void> {
  const { page, pageSize } = parsePage(req);
  try {
    const result = await listAllApplications(actorOf(req), page, pageSize);
    res.json({ status: "ok", data: result.data, pagination: result.pagination });
  } catch (err) {
    respondError(res, err);
  }
}

export async function resubmitApplicationHandler(req: Request, res: Response): Promise<void> {
  const expectedVersion =
    req.body?.expectedVersion != null ? Number(req.body.expectedVersion) : undefined;
  try {
    const detail = await resubmitApplication(actorOf(req), String(req.params.id), expectedVersion);
    res.json(ok(detail));
  } catch (err) {
    respondError(res, err);
  }
}

export async function reviewApplicationHandler(req: Request, res: Response): Promise<void> {
  const parsed = reviewApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "VALIDATION_ERROR",
      message: "Invalid review payload",
      details: parsed.error.flatten(),
    });
    return;
  }
  try {
    const detail = await reviewApplication(actorOf(req), String(req.params.id), parsed.data);
    res.json(ok(detail));
  } catch (err) {
    respondError(res, err);
  }
}

export async function cancelApplicationHandler(req: Request, res: Response): Promise<void> {
  const parsed = cancelApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "VALIDATION_ERROR",
      message: "Invalid cancel payload",
      details: parsed.error.flatten(),
    });
    return;
  }
  try {
    const detail = await cancelApplication(actorOf(req), String(req.params.id), parsed.data);
    res.json(ok(detail));
  } catch (err) {
    respondError(res, err);
  }
}

export async function setFeeOverrideHandler(req: Request, res: Response): Promise<void> {
  const parsed = setCustomFeeSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({
      error: "VALIDATION_ERROR",
      message: "Invalid fee override payload",
      details: parsed.error.flatten(),
    });
    return;
  }
  try {
    const detail = await setCustomFeeAmount(actorOf(req), String(req.params.id), parsed.data);
    res.json(ok(detail));
  } catch (err) {
    respondError(res, err);
  }
}

export async function paymentSessionHandler(req: Request, res: Response): Promise<void> {
  try {
    const view = await createPaymentSession(actorOf(req), String(req.params.id));
    res.status(201).json(ok(view));
  } catch (err) {
    respondError(res, err);
  }
}

export async function getPaymentHandler(req: Request, res: Response): Promise<void> {
  try {
    const view = await getPayment(actorOf(req), String(req.params.id));
    if (!view) {
      res.status(404).json({ error: "NOT_FOUND", message: "No payment for this application" });
      return;
    }
    res.json(ok(view));
  } catch (err) {
    respondError(res, err);
  }
}

export async function devConfirmPaymentHandler(req: Request, res: Response): Promise<void> {
  try {
    const result = await confirmDevPayment(String(req.params.id));
    res.json(ok(result));
  } catch (err) {
    respondError(res, err);
  }
}

export async function readinessHandler(req: Request, res: Response): Promise<void> {
  try {
    const readiness = await getQualityInspectionReadiness(actorOf(req), String(req.params.id));
    if (!readiness) {
      res.status(404).json({ error: "NOT_FOUND", message: "Application not found" });
      return;
    }
    res.json(ok(readiness));
  } catch (err) {
    respondError(res, err);
  }
}

// ── Task 1.6 — copy a prior Form 9 / annual plan into a clean draft ───────────

const copyFromPriorSchema = z.object({
  sourceType: z.enum(["annual_plan_revision", "legacy_quota_plan"]),
  sourceId: z.string().min(1),
  targetProjectId: z.number().int().positive(),
  targetPlanYear: z.number().int().gte(2000).lte(2100),
});

export async function listCopySourcesHandler(req: Request, res: Response): Promise<void> {
  const { page, pageSize } = parsePage(req);
  try {
    const result = await listCopySources(actorOf(req), {
      page: Math.max(1, page),
      pageSize: Math.min(Math.max(1, pageSize), 100),
    });
    res.json({
      status: "ok",
      data: result.items,
      pagination: {
        page: result.page,
        pageSize: result.pageSize,
        total: result.total,
        totalPages: Math.max(1, Math.ceil(result.total / result.pageSize)),
        hasMore: result.page * result.pageSize < result.total,
      },
    });
  } catch (err) {
    respondError(res, err);
  }
}

export async function copyFromPriorHandler(req: Request, res: Response): Promise<void> {
  const parsed = copyFromPriorSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "VALIDATION_ERROR",
      message: "Invalid copy request",
      details: parsed.error.flatten(),
    });
    return;
  }
  try {
    const result = await copyFromPrior(actorOf(req), parsed.data);
    // Always a fresh DRAFT — never auto-submitted.
    res.status(201).json(ok(result));
  } catch (err) {
    respondError(res, err);
  }
}
