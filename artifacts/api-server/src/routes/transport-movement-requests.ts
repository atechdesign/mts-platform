import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middlewares/require-auth";
import { requirePermission } from "../middlewares/require-permission";
import { WORKFLOW_PERMISSION_KEYS } from "../lib/workflow-permission-keys";
import { WORKFLOW_FLAGS, isFlagEnabled } from "../lib/workflow-feature-flags";
import {
  createDraft,
  reviseRequest,
  submitRequest,
  reviewRequest,
  cancelRequest,
  getRequest,
  listForReview,
  listMine,
  type Actor,
  type ReviewDecision,
} from "../services/flow04/transport-movement-request.service";
import { assessTransportTax } from "../services/flow04/transport-tax.service";
import { confirmTransportTaxDev, devPaymentConfirmEnabled } from "../services/flow04/transport-permit.service";

/**
 * Flow 04 (Task 6.2) — scoped transport movement request APIs.
 *
 * Company endpoints (own-company scope enforced in the service) and a government
 * review endpoint. All writes gate on TRANSPORT_SCENARIO_V2_WRITE (OFF by
 * default) so nothing is reachable until staged rollout. Service errors carry a
 * `.status`/`.code`; anything else is a 500.
 */
const router: Router = Router();

function actorOf(req: Request): Actor {
  const u = req.user as { id?: number; role?: string; companyId?: number } | undefined;
  return { id: u?.id ?? null, role: u?.role ?? "", companyId: u?.companyId ?? null };
}

async function requireScenarioWrite(req: Request, res: Response): Promise<boolean> {
  const companyId = (req.user as { companyId?: number } | undefined)?.companyId;
  if (!(await isFlagEnabled(WORKFLOW_FLAGS.TRANSPORT_SCENARIO_V2_WRITE, { companyId }))) {
    res.status(404).json({ error: "transport_scenario_v2_not_enabled" });
    return false;
  }
  return true;
}

async function requireScenarioRead(req: Request, res: Response): Promise<boolean> {
  const companyId = (req.user as { companyId?: number } | undefined)?.companyId;
  if (!(await isFlagEnabled(WORKFLOW_FLAGS.TRANSPORT_SCENARIO_V2_READ, { companyId }))) {
    res.status(404).json({ error: "transport_scenario_v2_not_enabled" });
    return false;
  }
  return true;
}

function fail(res: Response, e: any): void {
  const status = typeof e?.status === "number" ? e.status : 500;
  res.status(status).json({ error: e?.code ?? "internal_error", message: e?.message });
}

// ── Company ──────────────────────────────────────────────────────────────
router.post(
  "/transport-movement-requests",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.TRANSPORT_MOVEMENT_COMPANY),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireScenarioWrite(req, res))) return;
      res.status(201).json({ request: await createDraft(actorOf(req), req.body ?? {}) });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

// Edit a company's OWN draft/changes_requested request before (re)submitting.
router.patch(
  "/transport-movement-requests/:id",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.TRANSPORT_MOVEMENT_COMPANY),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireScenarioWrite(req, res))) return;
      const { expectedVersion, ...patch } = req.body ?? {};
      res.json({ request: await reviseRequest(actorOf(req), String(req.params.id), patch, expectedVersion) });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

router.post(
  "/transport-movement-requests/:id/submit",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.TRANSPORT_MOVEMENT_COMPANY),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireScenarioWrite(req, res))) return;
      const expected = req.body?.expectedVersion;
      res.json({ request: await submitRequest(actorOf(req), String(req.params.id), expected) });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

router.post(
  "/transport-movement-requests/:id/cancel",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.TRANSPORT_MOVEMENT_COMPANY),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireScenarioWrite(req, res))) return;
      const expected = req.body?.expectedVersion;
      res.json({ request: await cancelRequest(actorOf(req), String(req.params.id), expected) });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

// Assess the transport authorization tax (formula-plane driven) once accepted.
router.post(
  "/transport-movement-requests/:id/assess-tax",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.TRANSPORT_MOVEMENT_COMPANY),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireScenarioWrite(req, res))) return;
      const result = await assessTransportTax(String(req.params.id), actorOf(req));
      res.json({
        order: result.order,
        amount: result.amount,
        currency: result.currency,
        created: result.created,
      });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

// DEV-ONLY: confirm the transport tax as paid → durable direct-permit issuance.
// (Production requires a provider-authenticated callback per the plan.)
router.post(
  "/transport-movement-requests/:id/tax/dev-confirm",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.TRANSPORT_MOVEMENT_COMPANY),
  async (req: Request, res: Response) => {
    try {
      // Fail-closed: 404 unless the dev-confirm is explicitly opted in AND not prod
      // (the deployed config runs NODE_ENV=development, so a positive opt-in — not a
      // NODE_ENV check — is the only safe gate). Don't leak the endpoint's existence.
      if (!devPaymentConfirmEnabled()) {
        res.status(404).json({ error: "not_found" });
        return;
      }
      if (!(await requireScenarioWrite(req, res))) return;
      const result = await confirmTransportTaxDev(String(req.params.id), actorOf(req));
      if (!result.paid) {
        const status = result.reason === "forbidden" ? 403 : result.reason === "request_not_found" ? 404 : 409;
        res.status(status).json({ error: result.reason ?? "not_payable" });
        return;
      }
      res.json({ ok: true });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

// ── Government review ────────────────────────────────────────────────────
const REVIEW_DECISIONS = new Set(["accept", "reject", "request_changes"]);

router.post(
  "/transport-movement-requests/:id/review",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.TRANSPORT_MOVEMENT_REVIEW),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireScenarioWrite(req, res))) return;
      const decision = String(req.body?.decision ?? "");
      if (!REVIEW_DECISIONS.has(decision)) {
        res.status(422).json({ error: "TMR_INVALID_DECISION", message: "decision must be accept|reject|request_changes" });
        return;
      }
      const result = await reviewRequest(
        actorOf(req),
        String(req.params.id),
        decision as ReviewDecision,
        req.body?.note,
        req.body?.expectedVersion,
      );
      res.json({ request: result });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

// ── Company's own requests (Phase 7 UX) — list all statuses, scoped to the JWT company ──
router.get(
  "/transport-movement-requests",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.TRANSPORT_MOVEMENT_COMPANY),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireScenarioRead(req, res))) return;
      const rows = await listMine(actorOf(req));
      res.json({ status: "ok", data: rows, pagination: { page: 1, pageSize: rows.length, total: rows.length, totalPages: 1 } });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

// ── Gov review inbox (Phase 7 UX) — declared BEFORE /:id so "inbox" isn't an id ──
router.get(
  "/transport-movement-requests/inbox",
  requireAuth,
  requirePermission(WORKFLOW_PERMISSION_KEYS.TRANSPORT_MOVEMENT_REVIEW),
  async (req: Request, res: Response) => {
    try {
      if (!(await requireScenarioRead(req, res))) return;
      const rows = await listForReview(actorOf(req));
      res.json({ status: "ok", data: rows, pagination: { page: 1, pageSize: rows.length, total: rows.length, totalPages: 1 } });
    } catch (e: any) {
      fail(res, e);
    }
  },
);

// ── Read (own company, or any for gov reviewers) ──────────────────────────
router.get(
  "/transport-movement-requests/:id",
  requireAuth,
  async (req: Request, res: Response) => {
    try {
      res.json(await getRequest(actorOf(req), String(req.params.id)));
    } catch (e: any) {
      fail(res, e);
    }
  },
);

export default router;
