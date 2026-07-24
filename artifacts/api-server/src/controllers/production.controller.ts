import { Request, Response } from "express";
import { ProductionService } from "../services/production.service";
import { resolveCompanyForUser, isGovernmentRole } from "../lib/resolve-company";
import { createNotification, notifyApprovers } from "../lib/notify";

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

async function resolveScopedCompanyId(
  req: Request,
  res: Response,
): Promise<number | undefined | null> {
  if (!req.user || !shouldForceOwnCompany(req.user.role)) {
    // Explicit company filter for company-scoped portal reads (auth scope is a
    // no-op while MTS_SCOPE_BY_COMPANY is off).
    const q = Number(req.query.companyId);
    return Number.isFinite(q) && q > 0 ? q : undefined;
  }
  const company = await resolveCompanyForUser(req.user.id);
  if (!company) {
    res.status(400).json({
      status: "error",
      message: "User is not linked to a company",
      code: "COMPANY_NOT_RESOLVED",
    });
    return null;
  }
  return company.id;
}

async function prepareComplianceWriteBody(
  req: Request,
  res: Response,
): Promise<{ body: Record<string, any>; actorUserId: number | null; companyScoped: boolean } | null> {
  const actorUserId =
    req.user?.id != null && Number.isFinite(Number(req.user.id))
      ? Number(req.user.id)
      : null;
  const body = { ...(req.body ?? {}) };
  if (req.user && shouldForceOwnCompany(req.user.role)) {
    const company = await resolveCompanyForUser(req.user.id);
    if (!company) {
      res.status(400).json({
        status: "error",
        message: "User is not linked to a company",
        code: "COMPANY_NOT_RESOLVED",
      });
      return null;
    }
    body.companyId = company.id;
    body.companyName = company.nameLao;
    body.companyTin = company.tin;
    body.tin = company.tin;
    return { body, actorUserId, companyScoped: true };
  }
  return { body, actorUserId, companyScoped: false };
}

function complianceErrorStatus(code: string | undefined, message: string): number {
  if (
    [
      "CONCESSION_REQUIRED",
      "CONCESSION_INVALID",
      "CONCESSION_NOT_APPROVED",
      "CONCESSION_COMPANY_MISMATCH",
      "MINERAL_NOT_ALLOWED",
    ].includes(String(code))
  ) {
    return 409;
  }
  return /not found/i.test(message) ? 404 : 500;
}

export class ProductionController {
  static async getProductionPlans(req: Request, res: Response) {
    try {
      const scopedCompanyId = await resolveScopedCompanyId(req, res);
      if (scopedCompanyId === null) return;
      const rows = await ProductionService.getProductionPlans({
        companyId: scopedCompanyId,
      });
      return res.json({ status: "ok", data: rows });
    } catch (err: any) {
      console.error("[ProductionController.getProductionPlans] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async createProductionPlan(req: Request, res: Response) {
    try {
      const prepared = await prepareComplianceWriteBody(req, res);
      if (!prepared) return;
      const row = await ProductionService.createProductionPlan(prepared.body, {
        userId: prepared.actorUserId,
        requireApprovedConcession: prepared.companyScoped,
      });
      void notifyApprovers({
        type: "production_plan_submitted",
        titleLo: "ມີແຜນຂຸດຄົ້ນໃໝ່ລໍຖ້າອະນຸມັດ",
        titleEn: "New mining plan awaiting approval",
        messageLo: `${(row as any)?.mineralType ?? ""} • ປີ ${(row as any)?.year ?? ""}`,
        messageEn: `${(row as any)?.mineralType ?? ""} • Year ${(row as any)?.year ?? ""}`,
        link: `/production/plans/${(row as any)?.id ?? ""}`,
        entityId: (row as any)?.id,
        actorName: req.user?.email,
      });
      return res.status(201).json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[ProductionController.createProductionPlan] Error:", err);
      return res
        .status(complianceErrorStatus(err?.code, err.message))
        .json({ status: "error", message: err.message, code: err.code });
    }
  }

  static async updateProductionPlan(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ status: "error", message: "Invalid id" });
      }
      const row = await ProductionService.updateProductionPlan(id, req.body);
      return res.json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[ProductionController.updateProductionPlan] Error:", err);
      return res
        .status(complianceErrorStatus(err?.code, err.message))
        .json({ status: "error", message: err.message, code: err.code });
    }
  }

  static async decideProductionPlan(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const decision = String(req.body?.decision || "").toLowerCase();
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ status: "error", message: "Invalid id" });
      }
      if (decision !== "approve" && decision !== "reject") {
        return res.status(400).json({
          status: "error",
          message: "decision must be 'approve' or 'reject'",
        });
      }
      const row = await ProductionService.decideProductionPlan(
        id,
        decision as "approve" | "reject",
        {
          userId: req.user?.id != null ? Number(req.user.id) : null,
          comment: String(req.body?.comment || ""),
        },
      );
      if ((row as any)?.submittedByUserId) {
        void createNotification({
          type: decision === "approve" ? "production_plan_approved" : "production_plan_rejected",
          titleLo: decision === "approve" ? "ແຜນຂຸດຄົ້ນຖືກອະນຸມັດ" : "ແຜນຂຸດຄົ້ນຖືກປະຕິເສດ",
          titleEn: decision === "approve" ? "Mining plan approved" : "Mining plan rejected",
          messageLo: `${(row as any)?.mineralType ?? ""} • ປີ ${(row as any)?.year ?? ""}`,
          messageEn: `${(row as any)?.mineralType ?? ""} • Year ${(row as any)?.year ?? ""}`,
          recipientUserIds: [(row as any).submittedByUserId],
          link: `/production/plans/${(row as any)?.id ?? ""}`,
          entityId: (row as any)?.id,
          actorName: req.user?.email,
        });
      }
      return res.json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[ProductionController.decideProductionPlan] Error:", err);
      return res
        .status(complianceErrorStatus(err?.code, err.message))
        .json({ status: "error", message: err.message, code: err.code });
    }
  }

  static async getProductionActuals(req: Request, res: Response) {
    try {
      const scopedCompanyId = await resolveScopedCompanyId(req, res);
      if (scopedCompanyId === null) return;
      const rows = await ProductionService.getProductionActuals({
        companyId: scopedCompanyId,
      });
      return res.json({ status: "ok", data: rows });
    } catch (err: any) {
      console.error("[ProductionController.getProductionActuals] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async createProductionActual(req: Request, res: Response) {
    try {
      const prepared = await prepareComplianceWriteBody(req, res);
      if (!prepared) return;
      const row = await ProductionService.createProductionActual(prepared.body, {
        userId: prepared.actorUserId,
        requireApprovedConcession: prepared.companyScoped,
      });
      return res.status(201).json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[ProductionController.createProductionActual] Error:", err);
      return res
        .status(complianceErrorStatus(err?.code, err.message))
        .json({ status: "error", message: err.message, code: err.code });
    }
  }

  static async decideProductionActual(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const decision = String(req.body?.decision || "").toLowerCase();
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ status: "error", message: "Invalid id" });
      }
      if (decision !== "approve" && decision !== "reject") {
        return res.status(400).json({
          status: "error",
          message: "decision must be 'approve' or 'reject'",
        });
      }
      const row = await ProductionService.decideProductionActual(
        id,
        decision as "approve" | "reject",
        {
          userId: req.user?.id != null ? Number(req.user.id) : null,
          comment: String(req.body?.comment || ""),
        },
      );
      return res.json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[ProductionController.decideProductionActual] Error:", err);
      return res
        .status(complianceErrorStatus(err?.code, err.message))
        .json({ status: "error", message: err.message, code: err.code });
    }
  }

  static async getMineralQuality(req: Request, res: Response) {
    try {
      const scopedCompanyId = await resolveScopedCompanyId(req, res);
      if (scopedCompanyId === null) return;
      const rows = await ProductionService.getMineralQuality({
        companyId: scopedCompanyId,
      });
      return res.json({ status: "ok", data: rows });
    } catch (err: any) {
      console.error("[ProductionController.getMineralQuality] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async createMineralQuality(req: Request, res: Response) {
    try {
      const prepared = await prepareComplianceWriteBody(req, res);
      if (!prepared) return;
      const row = await ProductionService.createMineralQuality(prepared.body, {
        userId: prepared.actorUserId,
        requireApprovedConcession: prepared.companyScoped,
      });
      return res.status(201).json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[ProductionController.createMineralQuality] Error:", err);
      return res
        .status(complianceErrorStatus(err?.code, err.message))
        .json({ status: "error", message: err.message, code: err.code });
    }
  }

  static async decideMineralQuality(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      const decision = String(req.body?.decision || "").toLowerCase();
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ status: "error", message: "Invalid id" });
      }
      if (decision !== "approve" && decision !== "reject") {
        return res.status(400).json({
          status: "error",
          message: "decision must be 'approve' or 'reject'",
        });
      }
      const row = await ProductionService.decideMineralQuality(
        id,
        decision as "approve" | "reject",
        {
          userId: req.user?.id != null ? Number(req.user.id) : null,
          comment: String(req.body?.comment || ""),
        },
      );
      return res.json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[ProductionController.decideMineralQuality] Error:", err);
      return res
        .status(complianceErrorStatus(err?.code, err.message))
        .json({ status: "error", message: err.message, code: err.code });
    }
  }

  static async getVsPlanSummary(req: Request, res: Response) {
    try {
      const summary = await ProductionService.getVsPlanSummary();
      return res.json({ status: "ok", data: summary });
    } catch (err: any) {
      console.error("[ProductionController.getVsPlanSummary] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async getSalesDeclarations(req: Request, res: Response) {
    try {
      const scopedCompanyId = await resolveScopedCompanyId(req, res);
      if (scopedCompanyId === null) return; // 400 already written
      const summary = await ProductionService.getSalesDeclarations({
        companyId: scopedCompanyId,
      });
      return res.json({ status: "ok", data: summary });
    } catch (err: any) {
      console.error("[ProductionController.getSalesDeclarations] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async getSalesDeclarationRows(req: Request, res: Response) {
    try {
      const scopedCompanyId = await resolveScopedCompanyId(req, res);
      if (scopedCompanyId === null) return;
      const rows = await ProductionService.getSalesDeclarationRows({
        companyId: scopedCompanyId,
      });
      return res.json({ status: "ok", data: rows });
    } catch (err: any) {
      console.error("[ProductionController.getSalesDeclarationRows] Error:", err);
      return res.status(500).json({ status: "error", message: err.message });
    }
  }

  static async createSalesDeclaration(req: Request, res: Response) {
    try {
      const actorUserId =
        req.user?.id != null && Number.isFinite(Number(req.user.id))
          ? Number(req.user.id)
          : null;
      const body = { ...(req.body ?? {}) };
      if (req.user && shouldForceOwnCompany(req.user.role)) {
        const company = await resolveCompanyForUser(req.user.id);
        if (!company) {
          return res.status(400).json({
            status: "error",
            message: "User is not linked to a company",
            code: "COMPANY_NOT_RESOLVED",
          });
        }
        body.companyId = company.id;
        body.companyName = company.nameLao;
        body.companyTin = company.tin;
        body.requireApprovedSalesPlan = true;
      }
      const row = await ProductionService.createSalesDeclaration(
        body,
        actorUserId,
      );
      if (String((row as any)?.approvalStatus ?? "") !== "approved") {
        // Notify approvers that a new sales declaration is awaiting a decision.
        void notifyApprovers({
          type: "sales_declaration_submitted",
          titleLo: "ມີໃບແຈ້ງຈຳໜ່າຍໃໝ່ລໍຖ້າອະນຸມັດ",
          titleEn: "New sales declaration awaiting approval",
          messageLo: `${row?.companyName ?? ""} • ${row?.mineralType ?? ""} ${row?.volume ?? ""}`,
          messageEn: `${row?.companyName ?? ""} • ${row?.mineralType ?? ""} ${row?.volume ?? ""}`,
          link: `/sales-declarations/${row?.id ?? ""}`,
          entityId: row?.id,
          actorName: req.user?.email,
        });
      }
      return res.json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[ProductionController.createSalesDeclaration] Error:", err);
      const status = [
        "SALES_PLAN_REQUIRED",
        "SALES_PLAN_NOT_FOUND",
        "SALES_PLAN_NOT_APPROVED",
        "SALES_PLAN_COMPANY_MISMATCH",
        "SALES_PLAN_ANNUAL_QUOTA_MISMATCH",
        "SALES_PLAN_MINERAL_MISMATCH",
        "SALES_PLAN_OVER_DECLARED",
      ].includes(err?.code)
        ? 409
        : 500;
      return res
        .status(status)
        .json({ status: "error", message: err.message, code: err.code });
    }
  }

  /**
   * Decide (approve / reject) a sales declaration. Body must include
   * `decision: "approve" | "reject"` and optional `comment`.
   * Auth + role enforcement happens inside the service via
   * WorkflowsService.canActOnStep.
   */
  static async decideSalesDeclaration(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return res
          .status(400)
          .json({ status: "error", message: "Invalid id" });
      }
      const decision = String(req.body?.decision || "").toLowerCase();
      if (decision !== "approve" && decision !== "reject") {
        return res.status(400).json({
          status: "error",
          message: "decision must be 'approve' or 'reject'",
        });
      }
      const comment = String(req.body?.comment || "").trim();
      if (decision === "reject" && !comment) {
        return res.status(400).json({
          status: "error",
          message: "Rejection requires a comment",
        });
      }
      if (!req.user) {
        return res
          .status(401)
          .json({ status: "error", message: "Authentication required" });
      }
      const row = await ProductionService.decideSalesDeclaration(
        id,
        decision as "approve" | "reject",
        {
          userId:
            req.user.id != null && Number.isFinite(Number(req.user.id))
              ? Number(req.user.id)
              : null,
          role: req.user.role,
          comment,
        },
      );
      const approvalStatus = String((row as any)?.approvalStatus ?? "").toLowerCase();
      // Tell the submitter only once the declaration reaches a terminal decision.
      if (
        (row as any)?.submittedByUserId &&
        (approvalStatus === "approved" || approvalStatus === "rejected")
      ) {
        const approved = approvalStatus === "approved";
        void createNotification({
          type: approved ? "sales_declaration_approved" : "sales_declaration_rejected",
          titleLo: approved ? "ໃບແຈ້ງຈຳໜ່າຍຖືກອະນຸມັດ" : "ໃບແຈ້ງຈຳໜ່າຍຖືກປະຕິເສດ",
          titleEn: approved ? "Sales declaration approved" : "Sales declaration rejected",
          messageLo: `${(row as any)?.companyName ?? ""} • ${(row as any)?.mineralType ?? ""}`,
          messageEn: `${(row as any)?.companyName ?? ""} • ${(row as any)?.mineralType ?? ""}`,
          recipientUserIds: [(row as any).submittedByUserId],
          link: `/sales-declarations/${(row as any)?.id ?? ""}`,
          entityId: (row as any)?.id,
          actorName: req.user.email,
        });
      }
      return res.json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[ProductionController.decideSalesDeclaration] Error:", err);
      const status = err.code === "ROLE_NOT_PERMITTED" ? 403 : 500;
      return res
        .status(status)
        .json({ status: "error", message: err.message, code: err.code });
    }
  }

  static async updateSalesDeclaration(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return res
          .status(400)
          .json({ status: "error", message: "Invalid id" });
      }
      const scopedCompanyId = await resolveScopedCompanyId(req, res);
      if (scopedCompanyId === null) return; // response already sent
      const row = await ProductionService.updateSalesDeclaration(
        id,
        req.body,
        scopedCompanyId ?? undefined,
      );
      return res.json({ status: "ok", data: row });
    } catch (err: any) {
      console.error("[ProductionController.updateSalesDeclaration] Error:", err);
      const code = /not found/i.test(err.message)
        ? 404
        : [
              "SALES_PLAN_REQUIRED",
              "SALES_PLAN_NOT_FOUND",
              "SALES_PLAN_NOT_APPROVED",
              "SALES_PLAN_COMPANY_MISMATCH",
              "SALES_PLAN_ANNUAL_QUOTA_MISMATCH",
              "SALES_PLAN_MINERAL_MISMATCH",
              "SALES_PLAN_OVER_DECLARED",
            ].includes(err?.code)
          ? 409
          : 500;
      return res
        .status(code)
        .json({ status: "error", message: err.message, code: err.code });
    }
  }

  static async deleteSalesDeclaration(req: Request, res: Response) {
    try {
      const id = Number(req.params.id);
      if (!Number.isFinite(id) || id <= 0) {
        return res
          .status(400)
          .json({ status: "error", message: "Invalid id" });
      }
      const scopedCompanyId = await resolveScopedCompanyId(req, res);
      if (scopedCompanyId === null) return; // response already sent
      const result = await ProductionService.deleteSalesDeclaration(
        id,
        scopedCompanyId ?? undefined,
      );
      return res.json({ status: "ok", data: result });
    } catch (err: any) {
      console.error("[ProductionController.deleteSalesDeclaration] Error:", err);
      const code = /not found/i.test(err.message) ? 404 : 500;
      return res.status(code).json({ status: "error", message: err.message });
    }
  }
}
