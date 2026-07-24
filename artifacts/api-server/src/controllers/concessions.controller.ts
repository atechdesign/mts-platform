import { Request, Response } from "express";
import {
  ConcessionProjectsService,
  CONCESSION_PROJECT_SORTABLE,
} from "../services/concession-projects.service";
import { parsePagination } from "../lib/pagination";
import { ok, okPaginated, fail } from "../lib/api-response";
import { resolveCompanyForUser, isGovernmentRole } from "../lib/resolve-company";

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

function isCompanyPortalRole(role: string | undefined | null): boolean {
  return COMPANY_PORTAL_ROLES.has(canonicalRole(role));
}

async function resolveScopedTin(
  req: Request,
  res: Response,
): Promise<string | undefined | null> {
  if (!req.user) return undefined;
  if (!isCompanyPortalRole(req.user.role) && isGovernmentRole(req.user.role)) {
    return undefined;
  }
  const company = await resolveCompanyForUser(req.user.id);
  if (!company || !company.tin) {
    res.status(400).json(fail("User is not linked to a company with TIN"));
    return null;
  }
  return company.tin;
}

async function resolveWriteCompany(
  req: Request,
  res: Response,
): Promise<{ id: number; tin: string | null; nameLao: string } | undefined | null> {
  if (!req.user || !isCompanyPortalRole(req.user.role)) return undefined;
  const company = await resolveCompanyForUser(req.user.id);
  if (!company || !company.tin) {
    res.status(400).json(fail("User is not linked to a company with TIN"));
    return null;
  }
  return company;
}

async function assertWritableOwnProject(
  req: Request,
  res: Response,
  id: number,
): Promise<boolean> {
  const company = await resolveWriteCompany(req, res);
  if (company === null) return false;
  if (company === undefined) return true;

  const data = await ConcessionProjectsService.getById(id);
  if (!data) {
    res.status(404).json(fail("Not found"));
    return false;
  }
  const sameCompanyId =
    data.companyId != null && Number(data.companyId) === Number(company.id);
  const sameTin = Boolean(company.tin && data.tin === company.tin);
  if (!sameCompanyId && !sameTin) {
    res
      .status(403)
      .json(fail("Forbidden — cannot modify another company's concession"));
    return false;
  }
  return true;
}

export class ConcessionProjectsController {
  private static parseId(raw: string | string[]): number {
    const value = Array.isArray(raw) ? raw[0] : raw;
    return parseInt(value ?? "", 10);
  }

  private static parseTin(raw: string | string[]): string {
    return Array.isArray(raw) ? (raw[0] ?? "") : raw;
  }

  static async getAll(req: Request, res: Response) {
    try {
      const params = parsePagination(req, {
        sortable: CONCESSION_PROJECT_SORTABLE,
        defaultSort: "createdAt",
        defaultOrder: "desc",
      });
      const scopedTin = await resolveScopedTin(req, res);
      if (scopedTin === null) return;
      const { data, pagination } =
        await ConcessionProjectsService.list(params, { scopedTin });
      return res.json(okPaginated(data, pagination));
    } catch (err: any) {
      console.error("GET /concession-projects error:", err);
      return res.status(500).json(fail(err.message ?? "Database error"));
    }
  }

  static async getById(req: Request, res: Response) {
    try {
      const id = ConcessionProjectsController.parseId(req.params.id);
      const data = await ConcessionProjectsService.getById(id);
      if (!data) return res.status(404).json(fail("Not found"));

      const scopedTin = await resolveScopedTin(req, res);
      if (scopedTin === null) return;
      if (scopedTin !== undefined && data.tin !== scopedTin) {
        return res
          .status(403)
          .json(fail("Forbidden — cannot view another company's concession"));
      }
      return res.json(ok(data));
    } catch (err: any) {
      return res.status(404).json(fail("Not found"));
    }
  }

  static async getByTin(req: Request, res: Response) {
    try {
      const tin = ConcessionProjectsController.parseTin(req.params.tin);
      const scopedTin = await resolveScopedTin(req, res);
      if (scopedTin === null) return;
      if (scopedTin !== undefined && tin !== scopedTin) {
        return res
          .status(403)
          .json(fail("Forbidden — cannot view another company's concession"));
      }
      const data = await ConcessionProjectsService.getByTin(tin);
      if (!data) return res.status(404).json(fail("Not found"));
      return res.json(ok(data));
    } catch (err: any) {
      // Callers treat this endpoint as "the list, possibly empty", so the empty
      // response shape stays — but a DB/cache failure must not look like "this
      // company has no concessions" in the logs too, or the next outage reads
      // as a data problem.
      console.error("GET /concession-projects/tin/:tin error:", err);
      return res.json(ok([]));
    }
  }

  static async create(req: Request, res: Response) {
    try {
      const company = await resolveWriteCompany(req, res);
      if (company === null) return;
      const body =
        company === undefined
          ? req.body
          : {
              ...req.body,
              companyId: company.id,
              tin: company.tin,
              companyName: company.nameLao,
              approvalStatus: "draft",
            };
      const data = await ConcessionProjectsService.create(body);
      return res.json(ok(data));
    } catch (err: any) {
      if (err?.code === "VALIDATION_ERROR") {
        return res.status(400).json({
          ...fail(err.message ?? "Validation error"),
          code: err.code,
        });
      }
      return res.status(500).json(fail(err.message));
    }
  }

  static async update(req: Request, res: Response) {
    try {
      const id = ConcessionProjectsController.parseId(req.params.id);
      if (isNaN(id)) return res.status(400).json(fail("Invalid ID"));
      if (!(await assertWritableOwnProject(req, res, id))) return;
      const company = await resolveWriteCompany(req, res);
      if (company === null) return;
      const body =
        company === undefined
          ? req.body
          : {
              ...req.body,
              companyId: company.id,
              tin: company.tin,
              companyName: company.nameLao,
            };
      const data = await ConcessionProjectsService.update(id, body);
      if (!data) return res.status(404).json(fail("Not found"));
      return res.json(ok(data));
    } catch (err: any) {
      if (err?.code === "VALIDATION_ERROR") {
        return res.status(400).json({
          ...fail(err.message ?? "Validation error"),
          code: err.code,
        });
      }
      return res.status(500).json(fail(err.message));
    }
  }

  static async remove(req: Request, res: Response) {
    try {
      const id = ConcessionProjectsController.parseId(req.params.id);
      if (isNaN(id)) return res.status(400).json(fail("Invalid ID"));
      if (!(await assertWritableOwnProject(req, res, id))) return;
      const result = await ConcessionProjectsService.remove(id);
      if (!result) return res.status(404).json(fail("Not found"));
      return res.json(ok(result));
    } catch (err: any) {
      // Service throws with `code: "HAS_REFERENCES"` when child rows
      // block the delete. Map to 409 + structured detail so the UI
      // can surface what's blocking instead of a generic 500.
      if (err?.code === "HAS_REFERENCES") {
        return res.status(409).json({
          ...fail(err.message),
          code: "HAS_REFERENCES",
          details: err.details ?? null,
        });
      }
      return res.status(500).json(fail(err.message));
    }
  }

  static async submit(req: Request, res: Response) {
    try {
      const id = ConcessionProjectsController.parseId(req.params.id);
      if (isNaN(id)) return res.status(400).json(fail("Invalid ID"));
      if (!(await assertWritableOwnProject(req, res, id))) return;
      const actorUserId = req.user ? Number(req.user.id) : null;
      const data = await ConcessionProjectsService.submit(id, actorUserId);
      if (!data) return res.status(404).json(fail("Not found"));
      return res.json(ok(data));
    } catch (err: any) {
      if (err?.code === "INVALID_STATE")
        return res.status(409).json({ ...fail(err.message), code: err.code });
      return res.status(500).json(fail(err.message));
    }
  }

  static async review(req: Request, res: Response) {
    try {
      const id = ConcessionProjectsController.parseId(req.params.id);
      if (isNaN(id)) return res.status(400).json(fail("Invalid ID"));
      const decision = String(req.body?.decision ?? "").toLowerCase();
      if (decision !== "approve" && decision !== "reject") {
        return res
          .status(400)
          .json(fail("decision must be 'approve' or 'reject'"));
      }
      const actorUserId = req.user ? Number(req.user.id) : null;
      const data = await ConcessionProjectsService.review(
        id,
        decision as "approve" | "reject",
        actorUserId,
        req.body?.comment,
      );
      if (!data) return res.status(404).json(fail("Not found"));
      return res.json(ok(data));
    } catch (err: any) {
      if (
        err?.code === "BUSINESS_NOT_VERIFIED" ||
        err?.code === "PRECONDITION_FAILED"
      ) {
        return res.status(409).json({ ...fail(err.message), code: err.code });
      }
      return res.status(500).json(fail(err.message));
    }
  }
}
