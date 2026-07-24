import type { Request, Response } from "express";
import { ok } from "../lib/api-response";
import * as MqcService from "../services/mineral-quality-control.service";

/**
 * Controller for the `mineral-quality-control` (ກວດຄຸນນະພາບແຮ່ທາດ) module —
 * AI-265. Thin: resolves the actor from req.user, delegates to the service,
 * and maps typed ServiceError → { status, message, code }.
 */

function actorOf(req: Request): MqcService.Actor {
  const u = req.user;
  return {
    id: u?.id != null && Number.isFinite(Number(u.id)) ? Number(u.id) : null,
    role: String(u?.role ?? ""),
    companyId: u?.companyId != null ? Number(u.companyId) : null,
  };
}

function respondError(res: Response, err: unknown): void {
  const e = err as { status?: number; code?: string; message?: string };
  if (e && typeof e.status === "number" && e.code) {
    res.status(e.status).json({ status: "error", message: e.message ?? "Request failed", code: e.code });
    return;
  }
  console.error("[MqcController] Error:", err);
  res.status(500).json({ status: "error", message: "Internal server error", code: "INTERNAL_ERROR" });
}

function idOf(req: Request, res: Response): number | null {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) {
    res.status(400).json({ status: "error", message: "Invalid id", code: "MQC_VALIDATION" });
    return null;
  }
  return id;
}

export const MqcController = {
  async create(req: Request, res: Response) {
    try {
      res.status(201).json(ok(await MqcService.createRequest(actorOf(req), req.body ?? {})));
    } catch (err) {
      respondError(res, err);
    }
  },

  async list(req: Request, res: Response) {
    try {
      const scope = req.query.scope === "me" ? "me" : undefined;
      res.json(ok(await MqcService.listRequests(actorOf(req), { scope })));
    } catch (err) {
      respondError(res, err);
    }
  },

  async detail(req: Request, res: Response) {
    const id = idOf(req, res);
    if (id == null) return;
    try {
      res.json(ok(await MqcService.getDetail(actorOf(req), id)));
    } catch (err) {
      respondError(res, err);
    }
  },

  async confirmAppointment(req: Request, res: Response) {
    const id = idOf(req, res);
    if (id == null) return;
    try {
      res.json(ok(await MqcService.confirmAppointment(actorOf(req), id, req.body ?? {})));
    } catch (err) {
      respondError(res, err);
    }
  },

  async reportQuality(req: Request, res: Response) {
    const id = idOf(req, res);
    if (id == null) return;
    try {
      res.json(ok(await MqcService.reportQuality(actorOf(req), id, req.body ?? {})));
    } catch (err) {
      respondError(res, err);
    }
  },

  async getPayment(req: Request, res: Response) {
    const id = idOf(req, res);
    if (id == null) return;
    try {
      res.json(ok(await MqcService.getPayment(actorOf(req), id)));
    } catch (err) {
      respondError(res, err);
    }
  },

  // MOCKUP simulate-pay (Step 4, dev/test). Marks the latest pending payment
  // paid — stands in for the gateway callback so the flow is drivable without
  // real QR infra. Route guards production out.
  async simulatePayment(req: Request, res: Response) {
    const id = idOf(req, res);
    if (id == null) return;
    try {
      res.json(ok(await MqcService.simulatePayment(actorOf(req), id)));
    } catch (err) {
      respondError(res, err);
    }
  },

  // Payment gateway callback (Step 4). No JWT — the caller is the provider.
  // Guarded by a shared-secret header; see route wiring.
  async paymentCallback(req: Request, res: Response) {
    try {
      res.json(ok(await MqcService.settlePayment(req.body ?? {})));
    } catch (err) {
      respondError(res, err);
    }
  },

  async issueDocument(req: Request, res: Response) {
    const id = idOf(req, res);
    if (id == null) return;
    try {
      res.json(ok(await MqcService.issueDocument(actorOf(req), id, req.body ?? {})));
    } catch (err) {
      respondError(res, err);
    }
  },

  async referenceData(_req: Request, res: Response) {
    try {
      res.json(ok(MqcService.getReferenceData()));
    } catch (err) {
      respondError(res, err);
    }
  },
};
