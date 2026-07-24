import { Request, Response } from "express";
import { StockpilesService } from "../services/stockpiles.service";
import { pool } from "../db";
import {
  resolveCompanyForUser,
  shouldForceOwnCompany,
} from "../lib/resolve-company";

/**
 * The company id a company-portal caller is locked to, or `null` for a
 * government caller (may read/act on any company). `0` when a company role has
 * no resolvable company (matches nothing rather than leaking all yards).
 */
export async function resolveStockpileScope(req: Request): Promise<number | null> {
  if (!req.user || !shouldForceOwnCompany(req.user.role)) return null;
  const company = await resolveCompanyForUser(req.user.id);
  return company?.id ?? 0;
}

/**
 * Assert a company caller owns stockyard `yardId`. Government roles pass.
 * Returns null when allowed, or `{status,error}` to send. Shared with the
 * zone/transaction routes so a company user can't mutate another company's
 * yard by guessing a yardId.
 */
export async function assertOwnYard(
  req: Request,
  yardId: number,
): Promise<{ status: number; error: string } | null> {
  const scoped = await resolveStockpileScope(req);
  if (scoped === null) return null;
  const { rows } = await pool.query(
    `SELECT company_id FROM stockpiles WHERE id = $1`,
    [yardId],
  );
  if (rows.length === 0) return { status: 404, error: "not found" };
  if (Number(rows[0].company_id) !== scoped) {
    return { status: 404, error: "not found" };
  }
  return null;
}

/**
 * Coerce form values to the shape the service expects. Empty strings
 * become null (matches "user cleared the field"), numeric strings get
 * parseFloat'd. Whatever the form sends, we normalise here so the
 * service signature stays clean.
 */
function normalizeStockpileInput(body: any) {
  const num = (v: any) => {
    if (v === "" || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const str = (v: any) =>
    v === "" || v === null || v === undefined ? null : String(v);
  return {
    name: String(body?.name ?? "").trim(),
    // `stockpiles.location` is NOT NULL in the DB — coerce a blank/omitted
    // location to "" so a create with no location doesn't 500 (the form field
    // is optional). Update only forwards `location` when the caller sends it.
    location: str(body?.location) ?? "",
    companyId:
      body?.companyId != null && body?.companyId !== ""
        ? Number(body.companyId)
        : null,
    companyName: str(body?.companyName),
    yardType: str(body?.yardType),
    ownership: str(body?.ownership),
    mapUrl: str(body?.mapUrl),
    sizeHectare: num(body?.sizeHectare),
    capacityTons: num(body?.capacityTons),
  };
}

export class StockpilesController {
  static async getAll(req: Request, res: Response) {
    try {
      // Company-portal callers only ever see their OWN yards — ignore the
      // spoofable ?companyId. Government roles may pass ?companyId (or all).
      const scoped = await resolveStockpileScope(req);
      let companyId: number | undefined;
      if (scoped !== null) {
        companyId = scoped;
      } else {
        const q = Number(req.query.companyId);
        companyId = Number.isFinite(q) && q > 0 ? q : undefined;
      }
      const stockpiles = await StockpilesService.getAll(companyId);
      return res.json({ status: "ok", data: stockpiles });
    } catch (err: any) {
      console.error("[StockpilesController.getAll] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const input = normalizeStockpileInput(req.body);
      if (!input.name) {
        return res
          .status(400)
          .json({ status: "error", message: "name is required" });
      }
      // Force a company caller to create yards under its OWN company.
      const scoped = await resolveStockpileScope(req);
      if (scoped !== null) input.companyId = scoped;
      const row = await StockpilesService.create(input);
      return res.status(201).json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[StockpilesController.create] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res
          .status(400)
          .json({ status: "error", message: "invalid id" });
      }
      const denied = await assertOwnYard(req, id);
      if (denied)
        return res
          .status(denied.status)
          .json({ status: "error", message: denied.error });
      const norm = normalizeStockpileInput(req.body);
      // Only forward fields that were actually present on the body so
      // PATCH-style partial updates work as expected.
      const patch: any = {};
      for (const k of [
        "name",
        "location",
        "yardType",
        "ownership",
        "mapUrl",
        "sizeHectare",
        "capacityTons",
      ]) {
        if (k in req.body) patch[k] = (norm as any)[k];
      }
      const row = await StockpilesService.update(id, patch);
      if (!row) {
        return res
          .status(404)
          .json({ status: "error", message: "not found" });
      }
      return res.json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[StockpilesController.update] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async remove(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        return res
          .status(400)
          .json({ status: "error", message: "invalid id" });
      }
      const denied = await assertOwnYard(req, id);
      if (denied)
        return res
          .status(denied.status)
          .json({ status: "error", message: denied.error });
      const ok = await StockpilesService.remove(id);
      if (!ok) {
        return res
          .status(404)
          .json({ status: "error", message: "not found" });
      }
      return res.json({ status: "ok" });
    } catch (err: any) {
      console.error("[StockpilesController.remove] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }
}
