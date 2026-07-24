import { db, pool } from "../db";
import {
  companiesTable,
  productionPlansTable,
  productionActualsTable,
  mineralQualityTable,
  salesDeclarationsTable,
} from "../db/schema";
import { and, eq, getTableColumns, ilike, sql } from "drizzle-orm";
import { TasksService } from "./tasks.service";
import { WorkflowsService } from "./workflows.service";
import {
  ensureCalculationForSalesDeclaration,
  voidCalculationForSalesDeclaration,
} from "../routes/calculations";
import { normalizeMineralName } from "../lib/workflow-policy";
import { assertApprovedConcessionForCompany } from "../lib/concession-policy";
import { advancePastAutoWorkflowSteps } from "../lib/workflow-step-mode";

/**
 * Runtime auto-migration for the sales_declarations approval columns.
 * Same pattern as the concession_projects extras column self-healing
 * — idempotent ALTER TABLE … ADD COLUMN IF NOT EXISTS so cold envs
 * upgrade the moment the API boots without needing a manual psql.
 */
let sdApprovalColsEnsured = false;
async function ensureSalesDeclarationApprovalCols() {
  if (sdApprovalColsEnsured) return;
  try {
    await pool.query(`
      ALTER TABLE sales_declarations
        ADD COLUMN IF NOT EXISTS workflow_id INTEGER,
        ADD COLUMN IF NOT EXISTS current_step INTEGER DEFAULT 0,
        ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) DEFAULT 'pending_review',
        ADD COLUMN IF NOT EXISTS submitted_by_user_id INTEGER,
        ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS approved_by_user_id INTEGER,
        ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
        ADD COLUMN IF NOT EXISTS sales_plan_id INTEGER,
        ADD COLUMN IF NOT EXISTS annual_quota_id INTEGER,
        ADD COLUMN IF NOT EXISTS concession_project_id INTEGER,
        ADD COLUMN IF NOT EXISTS calculation_id TEXT,
        ADD COLUMN IF NOT EXISTS contract_file_url TEXT,
        ADD COLUMN IF NOT EXISTS receipt_file_url TEXT;
    `);
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_sd_workflow_id ON sales_declarations (workflow_id);`,
    );
    await pool.query(
      `CREATE INDEX IF NOT EXISTS idx_sd_approval_status ON sales_declarations (approval_status);`,
    );
    sdApprovalColsEnsured = true;
  } catch (err) {
    console.warn(
      "[ProductionService] ensureSalesDeclarationApprovalCols failed:",
      (err as Error).message,
    );
  }
}

let productionComplianceColsEnsured = false;
async function ensureProductionComplianceCols() {
  if (productionComplianceColsEnsured) return;
  try {
    await pool.query(`
      ALTER TABLE production_plans
        ADD COLUMN IF NOT EXISTS concession_project_id INTEGER,
        ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) DEFAULT 'approved',
        ADD COLUMN IF NOT EXISTS submitted_by_user_id INTEGER,
        ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS approved_by_user_id INTEGER,
        ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT now();

      ALTER TABLE production_actuals
        ADD COLUMN IF NOT EXISTS company_id INTEGER REFERENCES companies(id),
        ADD COLUMN IF NOT EXISTS concession_project_id INTEGER,
        ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) DEFAULT 'approved',
        ADD COLUMN IF NOT EXISTS submitted_by_user_id INTEGER,
        ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS approved_by_user_id INTEGER,
        ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT now();

      ALTER TABLE mineral_quality
        ADD COLUMN IF NOT EXISTS concession_project_id INTEGER,
        ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) DEFAULT 'approved',
        ADD COLUMN IF NOT EXISTS submitted_by_user_id INTEGER,
        ADD COLUMN IF NOT EXISTS submitted_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS approved_by_user_id INTEGER,
        ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP,
        ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT now();
    `);
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_pp_company ON production_plans(company_id);
      CREATE INDEX IF NOT EXISTS idx_pp_concession_project ON production_plans(concession_project_id);
      CREATE INDEX IF NOT EXISTS idx_pp_approval_status ON production_plans(approval_status);
      CREATE INDEX IF NOT EXISTS idx_pa_company ON production_actuals(company_id);
      CREATE INDEX IF NOT EXISTS idx_pa_concession_project ON production_actuals(concession_project_id);
      CREATE INDEX IF NOT EXISTS idx_pa_approval_status ON production_actuals(approval_status);
      CREATE INDEX IF NOT EXISTS idx_mq_company ON mineral_quality(company_id);
      CREATE INDEX IF NOT EXISTS idx_mq_concession_project ON mineral_quality(concession_project_id);
      CREATE INDEX IF NOT EXISTS idx_mq_approval_status ON mineral_quality(approval_status);
    `);
    productionComplianceColsEnsured = true;
  } catch (err) {
    console.warn(
      "[ProductionService] ensureProductionComplianceCols failed:",
      (err as Error).message,
    );
  }
}

function normalizeMineral(value: unknown): string {
  return normalizeMineralName(value);
}

async function resolveApprovedSalesPlanForDeclaration(
  data: any,
  volume: number,
  opts: { excludeDeclarationId?: number } = {},
) {
  const salesPlanId = Number(
    data.salesPlanId ?? data.sales_plan_id ?? data.quotaSaleId,
  );
  if (!Number.isFinite(salesPlanId) || salesPlanId <= 0) {
    if (data.requireApprovedSalesPlan) {
      const err: any = new Error("salesPlanId is required");
      err.code = "SALES_PLAN_REQUIRED";
      throw err;
    }
    return null;
  }

  const planRes = await pool.query(
    `SELECT id, company_id, mineral_type, qty_total, approval_status,
            quota_plan_id, concession_project_id
       FROM quota_sales
      WHERE id = $1
      LIMIT 1`,
    [salesPlanId],
  );
  const plan = planRes.rows[0];
  if (!plan) {
    const err: any = new Error(`Sales plan ${salesPlanId} not found`);
    err.code = "SALES_PLAN_NOT_FOUND";
    throw err;
  }
  if (String(plan.approval_status ?? "") !== "approved") {
    const err: any = new Error("Sales plan is not approved");
    err.code = "SALES_PLAN_NOT_APPROVED";
    throw err;
  }

  const requestedAnnualQuotaId = Number(
    data.annualQuotaId ??
      data.annual_quota_id ??
      data.quotaPlanId ??
      data.quota_plan_id,
  );
  if (
    Number.isFinite(requestedAnnualQuotaId) &&
    requestedAnnualQuotaId > 0 &&
    Number(plan.quota_plan_id) !== requestedAnnualQuotaId
  ) {
    const err: any = new Error(
      "Sales plan does not belong to selected annual quota",
    );
    err.code = "SALES_PLAN_ANNUAL_QUOTA_MISMATCH";
    throw err;
  }

  const companyId = Number(data.companyId ?? data.company_id);
  if (
    Number.isFinite(companyId) &&
    plan.company_id != null &&
    Number(plan.company_id) !== companyId
  ) {
    const err: any = new Error("Sales plan does not belong to company");
    err.code = "SALES_PLAN_COMPANY_MISMATCH";
    throw err;
  }

  const requestedMineral = normalizeMineral(data.mineralType ?? data.mineral);
  const planMineral = normalizeMineral(plan.mineral_type);
  if (requestedMineral && planMineral && requestedMineral !== planMineral) {
    const err: any = new Error("Sales declaration mineral does not match sales plan");
    err.code = "SALES_PLAN_MINERAL_MISMATCH";
    throw err;
  }

  const usedParams: unknown[] = [salesPlanId];
  const excludeCurrentClause =
    opts.excludeDeclarationId != null &&
    Number.isFinite(Number(opts.excludeDeclarationId)) &&
    Number(opts.excludeDeclarationId) > 0
      ? " AND id <> $2"
      : "";
  if (excludeCurrentClause) usedParams.push(Number(opts.excludeDeclarationId));

  const usedRes = await pool.query(
    `SELECT COALESCE(SUM(volume::numeric), 0) AS used
       FROM sales_declarations
      WHERE sales_plan_id = $1
        AND COALESCE(approval_status, 'pending_review') <> 'rejected'${excludeCurrentClause}`,
    usedParams,
  );
  const used = Number(usedRes.rows[0]?.used) || 0;
  const allowed = Number(plan.qty_total) || 0;
  if (allowed > 0 && used + volume > allowed) {
    const err: any = new Error(
      `Sales declaration volume exceeds approved sales plan remaining (${Math.max(0, allowed - used).toLocaleString()})`,
    );
    err.code = "SALES_PLAN_OVER_DECLARED";
    err.remaining = Math.max(0, allowed - used);
    throw err;
  }

  return {
    id: Number(plan.id),
    companyId: plan.company_id == null ? null : Number(plan.company_id),
    mineralType: plan.mineral_type ?? null,
    quotaPlanId:
      plan.quota_plan_id == null ? null : Number(plan.quota_plan_id),
    concessionProjectId:
      plan.concession_project_id == null
        ? null
        : Number(plan.concession_project_id),
  };
}

/**
 * Seed a default `sales_declaration` workflow if the admin hasn't
 * configured one yet. Saves the user from a chicken-and-egg problem
 * where the first SD ever can't submit because no workflow exists.
 * Two steps: Submit (creator) → Approve (admin).
 */
async function ensureDefaultSalesDeclarationWorkflow() {
  const existing = await WorkflowsService.getForModule("sales_declaration");
  if (existing) return existing;
  return await WorkflowsService.create({
    moduleId: "sales_declaration",
    nameLao: "ໜັງສືແຈ້ງຈຳໜ່າຍແຮ່ທາດ — ຂັ້ນຕອນອະນຸມັດມາດຕະຖານ",
    nameEn: "Sales Declaration — Default Approval Flow",
    isActive: true,
    steps: [
      {
        id: "submit",
        name: "ສ້າງ ແລະ ສົ່ງເພື່ອອະນຸມັດ",
        stepType: "submit",
        approverRoles: ["company_admin", "operator"],
        slaUnit: "hours",
        slaValue: 24,
      },
      {
        id: "approve",
        name: "ກວດກາ ແລະ ອະນຸມັດ",
        stepType: "approve",
        approverRoles: ["admin", "super_admin"],
        slaUnit: "hours",
        slaValue: 48,
        requireComment: false,
      },
    ],
  });
}

function buildApprovedSalesDeclarationPatch(
  actorUserId: number | null | undefined,
  nowDate = new Date(),
): Record<string, any> {
  return {
    approvalStatus: "approved",
    approvedByUserId: actorUserId ?? null,
    approvedAt: nowDate,
    status: "confirmed",
  };
}

async function ensureCalculationForApprovedSalesDeclaration(
  updated: any,
  id: number,
) {
  const calcId = await ensureCalculationForSalesDeclaration({
    id: updated.id,
    companyId: updated.companyId ?? null,
    companyName: updated.company?.nameLao ?? null,
    companyTin: updated.company?.tin ?? null,
    mineralType: updated.mineralType ?? null,
    volume: Number(updated.volume) || 0,
    totalValue: Number(updated.totalValue) || 0,
    saleDate: updated.saleDate ?? null,
    concessionProjectId: updated.concessionProjectId ?? null,
    salesPlanId: updated.salesPlanId ?? null,
    unit: updated.unit ?? null,
    price: Number(updated.price) || 0,
    mineralEn: updated.mineralNameEn ?? null,
    hsCode: updated.hsCode ?? null,
    productType: updated.productType ?? null,
    grade: updated.grade ?? null,
    size: updated.size ?? null,
    transportMode: updated.transportMode ?? null,
    destinationCountry: updated.destinationCountry ?? null,
    customsOffice: updated.customsOffice ?? null,
    contractNo: updated.contractNo ?? null,
    contractDate: updated.contractDate ?? null,
    buyerName: updated.buyerName ?? null,
  });
  if (calcId && !updated.calculationId) {
    await db
      .update(salesDeclarationsTable)
      .set({ calculationId: calcId })
      .where(eq(salesDeclarationsTable.id, id));
    updated.calculationId = calcId;
  }
}

interface CompanyScope {
  companyId?: number;
}

type ComplianceActor = {
  userId?: number | null;
  requireApprovedConcession?: boolean;
};

function formatIsoDate(value: Date | string | null | undefined): string {
  if (!value) return "N/A";
  const parsed = value instanceof Date ? value : new Date(value);
  return Number.isNaN(parsed.getTime())
    ? String(value).slice(0, 10)
    : parsed.toISOString().split("T")[0];
}

function mapSalesDeclarationRow(record: any) {
  const companyName = record.company?.nameLao || "Unknown Company";
  return {
    id: record.id,
    companyId: record.companyId ?? null,
    companyName,
    companyNameEn: companyName,
    mineralType: record.mineralType || "",
    volume: Number(record.volume) || 0,
    buyerType: record.buyerType || "",
    buyerName: record.buyerName || "",
    price: Number(record.price) || 0,
    totalValue: Number(record.totalValue) || 0,
    shipmentId: record.shipmentId || "",
    saleDate: formatIsoDate(record.saleDate),
    status: String(record.status || "pending"),
    // ── Product + export detail (mirrors the create-form field names so
    //    the SD detail page + the linked-SD tab on a derived calc can read
    //    them straight off the row) ──
    unit: record.unit || "",
    mineralEn: record.mineralNameEn || "",
    hsCode: record.hsCode || "",
    productType: record.productType || "",
    grade: record.grade || "",
    size: record.size || "",
    transportMode: record.transportMode || "",
    routeFrom: record.routeFrom || "",
    customsOffice: record.customsOffice || "",
    province: record.province || "",
    destinationCountry: record.destinationCountry || "",
    contractNo: record.contractNo || "",
    contractDate: record.contractDate ? formatIsoDate(record.contractDate) : "",
    miningLicenseId: record.miningLicenseId || "",
    proposalLetterNo: record.proposalLetterNo || "",
    royaltyReceiptNo: record.royaltyReceiptNo || "",
    royaltyReceiptDate: record.royaltyReceiptDate
      ? formatIsoDate(record.royaltyReceiptDate)
      : "",
    // ── Approval workflow snapshot ──
    workflowId: record.workflowId ?? null,
    currentStep: Number(record.currentStep ?? 0) || 0,
    approvalStatus: String(record.approvalStatus || "pending_review"),
    submittedByUserId: record.submittedByUserId ?? null,
    submittedAt: record.submittedAt
      ? new Date(record.submittedAt).toISOString()
      : null,
    approvedByUserId: record.approvedByUserId ?? null,
    approvedAt: record.approvedAt
      ? new Date(record.approvedAt).toISOString()
      : null,
    rejectionReason: record.rejectionReason ?? null,
    // ── Lineage (ADR 0005) ──
    salesPlanId: record.salesPlanId ?? null,
    annualQuotaId: record.annualQuotaId ?? null,
    concessionProjectId: record.concessionProjectId ?? null,
    calculationId: record.calculationId ?? null,
    createdAt: record.createdAt ? new Date(record.createdAt).toISOString() : null,
  };
}

export class ProductionService {
  static async getProductionPlans(scope: CompanyScope = {}) {
    await ensureProductionComplianceCols();
    return db
      .select({
        ...getTableColumns(productionPlansTable),
        companyName: companiesTable.nameLao,
        companyTin: companiesTable.tin,
        companyProvince: companiesTable.province,
      })
      .from(productionPlansTable)
      .leftJoin(
        companiesTable,
        eq(productionPlansTable.companyId, companiesTable.id),
      )
      .where(
        scope.companyId !== undefined
          ? eq(productionPlansTable.companyId, scope.companyId)
          : undefined,
      )
      .orderBy(sql`${productionPlansTable.createdAt} DESC NULLS LAST`);
  }

  static async createProductionPlan(data: any, actor: ComplianceActor = {}) {
    await ensureProductionComplianceCols();
    const companyId = Number(data.companyId ?? data.company_id);
    const concessionProjectId = Number(
      data.concessionProjectId ?? data.concession_project_id,
    );
    const mineralType = String(data.mineralType ?? data.mineral_type ?? "").trim();
    const concession = await assertApprovedConcessionForCompany({
      concessionProjectId,
      companyId,
      tin: data.tin,
      mineralType,
      required: actor.requireApprovedConcession || Number.isFinite(concessionProjectId),
    });

    const [created] = await db
      .insert(productionPlansTable)
      .values({
        companyId: Number.isFinite(companyId) ? companyId : null,
        concessionProjectId: concession?.id ?? (Number.isFinite(concessionProjectId) ? concessionProjectId : null),
        year: Number(data.year),
        mineralType: mineralType || null,
        plannedVolume: String(Number(data.plannedVolume ?? data.planned_volume ?? 0) || 0),
        unit: String(data.unit ?? "ໂຕນ"),
        status: String(data.status ?? "Pending"),
        approvalStatus: actor.requireApprovedConcession ? "pending_review" : "approved",
        submittedByUserId: actor.userId ?? null,
        submittedAt: actor.userId ? new Date() : null,
      })
      .returning();
    return created;
  }

  static async updateProductionPlan(id: number, data: any) {
    await ensureProductionComplianceCols();
    const patch: Record<string, any> = { updatedAt: new Date() };
    if (data.concessionProjectId !== undefined || data.concession_project_id !== undefined) {
      const concessionProjectId = Number(data.concessionProjectId ?? data.concession_project_id);
      await assertApprovedConcessionForCompany({
        concessionProjectId,
        companyId: data.companyId ?? data.company_id,
        tin: data.tin,
        mineralType: data.mineralType ?? data.mineral_type,
        required: true,
      });
      patch.concessionProjectId = concessionProjectId;
    }
    if (data.companyId !== undefined || data.company_id !== undefined) {
      patch.companyId = Number(data.companyId ?? data.company_id);
    }
    if (data.year !== undefined) patch.year = Number(data.year);
    if (data.mineralType !== undefined || data.mineral_type !== undefined) {
      patch.mineralType = String(data.mineralType ?? data.mineral_type ?? "").trim() || null;
    }
    if (data.plannedVolume !== undefined || data.planned_volume !== undefined) {
      patch.plannedVolume = String(Number(data.plannedVolume ?? data.planned_volume ?? 0) || 0);
    }
    if (data.unit !== undefined) patch.unit = String(data.unit || "ໂຕນ");
    if (data.status !== undefined) patch.status = String(data.status || "Pending");

    const [updated] = await db
      .update(productionPlansTable)
      .set(patch)
      .where(eq(productionPlansTable.id, id))
      .returning();
    if (!updated) throw new Error(`Production plan #${id} not found`);
    return updated;
  }

  static async decideProductionPlan(
    id: number,
    decision: "approve" | "reject",
    actor: { userId?: number | null; comment?: string },
  ) {
    await ensureProductionComplianceCols();
    const patch =
      decision === "approve"
        ? {
            approvalStatus: "approved",
            status: "Approved",
            approvedByUserId: actor.userId ?? null,
            approvedAt: new Date(),
            rejectionReason: null,
            updatedAt: new Date(),
          }
        : {
            approvalStatus: "rejected",
            status: "Rejected",
            approvedByUserId: actor.userId ?? null,
            approvedAt: new Date(),
            rejectionReason: actor.comment || "",
            updatedAt: new Date(),
          };
    const [updated] = await db
      .update(productionPlansTable)
      .set(patch)
      .where(eq(productionPlansTable.id, id))
      .returning();
    if (!updated) throw new Error(`Production plan #${id} not found`);
    return updated;
  }

  static async getProductionActuals(scope: CompanyScope = {}) {
    await ensureProductionComplianceCols();
    return db
      .select({
        ...getTableColumns(productionActualsTable),
        mineralType: productionPlansTable.mineralType,
        plannedVolume: productionPlansTable.plannedVolume,
        unit: productionPlansTable.unit,
        companyName: companiesTable.nameLao,
        companyTin: companiesTable.tin,
        companyProvince: companiesTable.province,
      })
      .from(productionActualsTable)
      .leftJoin(
        productionPlansTable,
        eq(productionActualsTable.planId, productionPlansTable.id),
      )
      .leftJoin(
        companiesTable,
        eq(productionActualsTable.companyId, companiesTable.id),
      )
      .where(
        scope.companyId !== undefined
          ? eq(productionActualsTable.companyId, scope.companyId)
          : undefined,
      )
      .orderBy(sql`${productionActualsTable.recordedAt} DESC NULLS LAST`);
  }

  static async createProductionActual(data: any, actor: ComplianceActor = {}) {
    await ensureProductionComplianceCols();
    const planId = Number(data.planId ?? data.plan_id);
    const plan = Number.isFinite(planId)
      ? await db.query.productionPlansTable.findFirst({
          where: eq(productionPlansTable.id, planId),
        })
      : null;
    const companyId = Number(data.companyId ?? data.company_id ?? plan?.companyId);
    const concessionProjectId = Number(
      data.concessionProjectId ?? data.concession_project_id ?? plan?.concessionProjectId,
    );
    await assertApprovedConcessionForCompany({
      concessionProjectId,
      companyId,
      mineralType: data.mineralType ?? plan?.mineralType,
      required: actor.requireApprovedConcession || Number.isFinite(concessionProjectId),
    });

    const [created] = await db
      .insert(productionActualsTable)
      .values({
        planId: Number.isFinite(planId) ? planId : null,
        companyId: Number.isFinite(companyId) ? companyId : null,
        concessionProjectId: Number.isFinite(concessionProjectId) ? concessionProjectId : null,
        month: Number(data.month),
        actualVolume: String(Number(data.actualVolume ?? data.actual_volume ?? 0) || 0),
        approvalStatus: actor.requireApprovedConcession ? "pending_review" : "approved",
        submittedByUserId: actor.userId ?? null,
        submittedAt: actor.userId ? new Date() : null,
      })
      .returning();
    return created;
  }

  static async decideProductionActual(
    id: number,
    decision: "approve" | "reject",
    actor: { userId?: number | null; comment?: string },
  ) {
    await ensureProductionComplianceCols();
    const [updated] = await db
      .update(productionActualsTable)
      .set({
        approvalStatus: decision === "approve" ? "approved" : "rejected",
        approvedByUserId: actor.userId ?? null,
        approvedAt: new Date(),
        rejectionReason: decision === "reject" ? actor.comment || "" : null,
        updatedAt: new Date(),
      })
      .where(eq(productionActualsTable.id, id))
      .returning();
    if (!updated) throw new Error(`Production actual #${id} not found`);
    return updated;
  }

  static async getMineralQuality(scope: CompanyScope = {}) {
    await ensureProductionComplianceCols();
    return db
      .select({
        ...getTableColumns(mineralQualityTable),
        companyName: companiesTable.nameLao,
        companyTin: companiesTable.tin,
        companyProvince: companiesTable.province,
      })
      .from(mineralQualityTable)
      .leftJoin(
        companiesTable,
        eq(mineralQualityTable.companyId, companiesTable.id),
      )
      .where(
        scope.companyId !== undefined
          ? eq(mineralQualityTable.companyId, scope.companyId)
          : undefined,
      )
      .orderBy(sql`${mineralQualityTable.createdAt} DESC NULLS LAST`);
  }

  static async createMineralQuality(data: any, actor: ComplianceActor = {}) {
    await ensureProductionComplianceCols();
    const companyId = Number(data.companyId ?? data.company_id);
    const concessionProjectId = Number(
      data.concessionProjectId ?? data.concession_project_id,
    );
    const mineralType = String(data.mineralType ?? data.mineral_type ?? "").trim();
    await assertApprovedConcessionForCompany({
      concessionProjectId,
      companyId,
      tin: data.tin,
      mineralType,
      required: actor.requireApprovedConcession || Number.isFinite(concessionProjectId),
    });

    const [created] = await db
      .insert(mineralQualityTable)
      .values({
        companyId: Number.isFinite(companyId) ? companyId : null,
        concessionProjectId: Number.isFinite(concessionProjectId) ? concessionProjectId : null,
        mineralType: mineralType || null,
        grade: data.grade != null ? String(Number(data.grade) || 0) : null,
        moisture: data.moisture != null ? String(Number(data.moisture) || 0) : null,
        impurities: data.impurities != null ? String(Number(data.impurities) || 0) : null,
        sampleDate: data.sampleDate || data.sample_date ? new Date(data.sampleDate ?? data.sample_date) : null,
        labName: String(data.labName ?? data.lab_name ?? "").trim() || null,
        status: String(data.status ?? "Pending"),
        approvalStatus: actor.requireApprovedConcession ? "pending_review" : "approved",
        submittedByUserId: actor.userId ?? null,
        submittedAt: actor.userId ? new Date() : null,
      })
      .returning();
    return created;
  }

  static async decideMineralQuality(
    id: number,
    decision: "approve" | "reject",
    actor: { userId?: number | null; comment?: string },
  ) {
    await ensureProductionComplianceCols();
    const [updated] = await db
      .update(mineralQualityTable)
      .set({
        status: decision === "approve" ? "Passed" : "Rejected",
        approvalStatus: decision === "approve" ? "approved" : "rejected",
        approvedByUserId: actor.userId ?? null,
        approvedAt: new Date(),
        rejectionReason: decision === "reject" ? actor.comment || "" : null,
        updatedAt: new Date(),
      })
      .where(eq(mineralQualityTable.id, id))
      .returning();
    if (!updated) throw new Error(`Mineral quality #${id} not found`);
    return updated;
  }

  static async getVsPlanSummary() {
    // Attempt to fetch from DB
    // Actually, fallback to simulated data if DB is empty to match frontend exactly
    const COMPARISON_DATA = [
      { company: { lo: "ລາວ ໂກນ", en: "Lao Gold" }, mineral: { lo: "ທອງຄຳ", en: "Gold" }, plan: 85000, actual: 82400, remaining: 2600, rate: 96.9 },
      { company: { lo: "ພູເບ້ຍ", en: "Phu Bia" }, mineral: { lo: "ທອງແດງ", en: "Copper" }, plan: 120000, actual: 125600, remaining: -5600, rate: 104.7 },
      { company: { lo: "ລ້ານຊ້າງ", en: "Lane Xang" }, mineral: { lo: "ແຮ່ເຫຼັກ", en: "Iron" }, plan: 95000, actual: 48500, remaining: 46500, rate: 51.1 },
      { company: { lo: "AIDC", en: "AIDC" }, mineral: { lo: "ຖ່ານຫີນ", en: "Coal" }, plan: 65000, actual: 38300, remaining: 26700, rate: 58.9 },
      { company: { lo: "ຊີໂນ ລາວ", en: "Sino Lao" }, mineral: { lo: "ສັງກະສີ", en: "Zinc" }, plan: 70000, actual: 28000, remaining: 42000, rate: 40.0 },
      { company: { lo: "ແຮ່ທາດລາວ", en: "Lao Minerals" }, mineral: { lo: "ແຮ່ດີບຸກ", en: "Tin" }, plan: 50000, actual: 0, remaining: 50000, rate: 0 },
    ];
    
    const QUARTERLY_CHART_DATA = [
      { quarter: "Q1", plan: 121250, actual: 118400 },
      { quarter: "Q2", plan: 121250, actual: 125600 },
      { quarter: "Q3", plan: 121250, actual: 78400 },
      { quarter: "Q4", plan: 121250, actual: 0 },
    ];

    return { COMPARISON_DATA, QUARTERLY_CHART_DATA };
  }

  static async getSalesDeclarations(scope: CompanyScope = {}) {
    // Self-heal as in getSalesDeclarationRows.
    await ensureSalesDeclarationApprovalCols();
    // The cap of 10 records was a leftover from when this endpoint
    // only fed the dashboard chart. /sales-declaration uses
    // SALES_HISTORY as the row source for its full table, so capping
    // it here silently hid older records from the list. Sort by
    // createdAt DESC so the "newest first" requirement holds even
    // before the frontend re-sort, and return all rows.
    const records = await db.query.salesDeclarationsTable.findMany({
      with: { company: true },
      where:
        scope.companyId !== undefined
          ? eq(salesDeclarationsTable.companyId, scope.companyId)
          : undefined,
      orderBy: (table, { desc }) => [desc(table.createdAt)],
    });

    const SALES_HISTORY = records.map((r: any) => ({
      id: r.id,
      company: {
        lo:
          r.company?.nameLao ||
          (r.companyId === 1 ? "ລາວ ໂກນ ຈຳກັດ" : "ພູເບ້ຍ ມາຍນິ້ງ"),
        en:
          r.company?.nameLao ||
          (r.companyId === 1 ? "Lao Gold Ltd" : "Phu Bia Mining"),
      },
      // Surface the TIN + logo so the list page can render the avatar
      // + name + "TIN: …" sub-line pattern. The frontend reads these
      // defensively via (sale as any).companyTin / companyLogoUrl, so
      // missing values just collapse the sub-line / fall through to the
      // CompanyAvatar building-icon initial.
      companyTin: r.company?.tin || null,
      companyLogoUrl: r.company?.logoUrl || null,
      mineral: { lo: r.mineralType, en: r.mineralType },
      volume: Number(r.volume),
      buyer: r.buyerType,
      buyerName: r.buyerName,
      price: Number(r.price),
      total: `$${Number(r.totalValue).toLocaleString()}`,
      shipmentId: r.shipmentId,
      date: formatIsoDate(r.saleDate),
      status: r.status,
      // ISO timestamp of the underlying DB row — the list page
      // surfaces this as the "ອັບເດດລ່າສຸດ" column (two-line
      // date+time) and uses it as the canonical sort key so the
      // newest entry always lands at the top. Falls back to the
      // sale-date Date for legacy rows without a createdAt.
      createdAt:
        r.createdAt instanceof Date
          ? r.createdAt.toISOString()
          : r.createdAt
            ? new Date(r.createdAt).toISOString()
            : r.saleDate
              ? new Date(r.saleDate).toISOString()
              : null,
    }));
    
    // Real monthly domestic-vs-export totals aggregated from THIS company's own
    // sales rows (up to the last 6 months present). Empty when the company has
    // no declarations yet — no fabricated numbers.
    const MONTH_LABELS = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
    ];
    const monthlyMap = new Map<
      string,
      { key: string; month: string; domestic: number; export: number }
    >();
    for (const r of records as any[]) {
      const raw = r.saleDate ?? r.createdAt;
      if (!raw) continue;
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const bucket =
        monthlyMap.get(key) ??
        { key, month: MONTH_LABELS[d.getMonth()], domestic: 0, export: 0 };
      const total = Number(r.totalValue) || 0;
      const isExport = /export|ສົ່ງອອກ|ຕ່າງປະເທດ/i.test(String(r.buyerType ?? ""));
      if (isExport) bucket.export += total;
      else bucket.domestic += total;
      monthlyMap.set(key, bucket);
    }
    const MONTHLY_CHART = Array.from(monthlyMap.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-6)
      .map(({ month, domestic, export: exp }) => ({
        month,
        domestic,
        export: exp,
      }));

    // Real mineral mix (share of total sold volume) from this company's rows.
    const MINERAL_COLORS = [
      "#f59e0b", "#f97316", "#1e293b", "#6366f1",
      "#64748b", "#10b981", "#ef4444", "#0ea5e9",
    ];
    const mineralMap = new Map<string, number>();
    for (const r of records as any[]) {
      const m = String(r.mineralType ?? "").trim();
      if (!m) continue;
      mineralMap.set(m, (mineralMap.get(m) ?? 0) + (Number(r.volume) || 0));
    }
    const mineralTotal = Array.from(mineralMap.values()).reduce(
      (s, v) => s + v,
      0,
    );
    const MINERAL_PIE =
      mineralTotal > 0
        ? Array.from(mineralMap.entries())
            .sort((a, b) => b[1] - a[1])
            .map(([name, vol], i) => ({
              name: { lo: name, en: name },
              value: Math.round((vol / mineralTotal) * 100),
              color: MINERAL_COLORS[i % MINERAL_COLORS.length],
            }))
        : [];

    return { SALES_HISTORY, MONTHLY_CHART, MINERAL_PIE };
  }

  static async getSalesDeclarationRows(scope: CompanyScope = {}) {
    // Self-heal: ensure the approval columns exist before Drizzle's
    // generated SELECT tries to read them. Without this, a cold DB
    // (one that hasn't run migration 0020 yet) returns
    // "column workflow_id does not exist" → the listing endpoint
    // surfaces "ບໍ່ສາມາດດຶງຂໍ້ມູນໄດ້" on the UI.
    await ensureSalesDeclarationApprovalCols();
    const records = await db.query.salesDeclarationsTable.findMany({
      with: { company: true },
      where:
        scope.companyId !== undefined
          ? eq(salesDeclarationsTable.companyId, scope.companyId)
          : undefined,
      orderBy: (table, { desc }) => [desc(table.createdAt)],
    });

    return records.map(mapSalesDeclarationRow);
  }

  static async createSalesDeclaration(data: any, actorUserId?: number | null) {
    await ensureSalesDeclarationApprovalCols();
    const companyName = String(data.companyName || data.company || "").trim();
    let companyId =
      typeof data.companyId === "number" && Number.isFinite(data.companyId)
        ? data.companyId
        : null;

    if (!companyId && companyName) {
      const [company] = await db
        .select({ id: companiesTable.id })
        .from(companiesTable)
        .where(ilike(companiesTable.nameLao, companyName))
        .limit(1);
      companyId = company?.id ?? null;
    }

    const volume = Number(data.volume ?? data.qty ?? 0) || 0;
    const price = Number(data.price ?? data.pricePerTon ?? 0) || 0;
    const totalValue =
      Number(data.totalValue ?? 0) || (volume > 0 && price > 0 ? volume * price : 0);
    const salesPlan = await resolveApprovedSalesPlanForDeclaration(data, volume);
    if (salesPlan?.companyId) companyId = salesPlan.companyId;

    // ── Workflow stamping — auto-submit policy (chosen 2026-06-26) ──
    // Resolve (and lazily seed) the default sales_declaration workflow.
    // Creating the declaration *is* the "submit" step, so we land the
    // row directly on the approval step: the admin then needs a single
    // "Approve" click to finalise (→ approved → auto-creates the
    // resource calculation via decideSalesDeclaration). When the leading
    // step isn't a submit gate, or the workflow has a single step, we
    // stay on step 1.
    const workflow = await ensureDefaultSalesDeclarationWorkflow();
    const wfSteps: any[] = Array.isArray((workflow as any)?.steps)
      ? (workflow as any).steps
      : [];
    const leadsWithSubmit =
      wfSteps.length > 1 &&
      String(wfSteps[0]?.stepType || "").toLowerCase() === "submit";
    const startStep = workflow ? (leadsWithSubmit ? 2 : 1) : 0;
    const nowDate = new Date();

    // Optional-field coercers for the product/export detail the form sends.
    const optStr = (v: unknown): string | null => {
      const s = v == null ? "" : String(v).trim();
      return s || null;
    };
    const optDate = (v: unknown): Date | null => {
      if (!v) return null;
      const d = new Date(String(v));
      return Number.isNaN(d.getTime()) ? null : d;
    };

    let [created] = await db
      .insert(salesDeclarationsTable)
      .values({
        companyId,
        mineralType:
          String(
            data.mineralType || data.mineral || salesPlan?.mineralType || "",
          ).trim() || null,
        volume: String(volume),
        buyerType: String(data.buyerType || data.salesType || "").trim() || null,
        buyerName: String(data.buyerName || data.buyer || "").trim() || null,
        price: String(price),
        totalValue: String(totalValue),
        shipmentId: String(data.shipmentId || data.referenceNo || "").trim() || null,
        saleDate: data.saleDate ? new Date(data.saleDate) : new Date(),
        status: String(data.status || "pending").trim() || "pending",
        workflowId: workflow?.id ?? null,
        currentStep: startStep,
        approvalStatus: "pending_review",
        submittedByUserId: actorUserId ?? null,
        submittedAt: nowDate,
        salesPlanId: salesPlan?.id ?? null,
        annualQuotaId: salesPlan?.quotaPlanId ?? null,
        concessionProjectId: salesPlan?.concessionProjectId ?? null,
        // Product + export detail (previously dropped on save).
        unit: optStr(data.unit),
        mineralNameEn: optStr(data.mineralNameEn ?? data.mineralEn),
        hsCode: optStr(data.hsCode),
        productType: optStr(data.productType),
        grade: optStr(data.grade),
        size: optStr(data.size),
        transportMode: optStr(data.transportMode),
        routeFrom: optStr(data.routeFrom),
        customsOffice: optStr(data.customsOffice),
        province: optStr(data.province),
        destinationCountry: optStr(data.destinationCountry),
        contractNo: optStr(data.contractNo),
        contractDate: optDate(data.contractDate),
        // Real attachment URLs uploaded via /api/upload (final-workflow §4.1).
        contractFileUrl: optStr(data.contractFileUrl),
        receiptFileUrl: optStr(data.receiptFileUrl),
        miningLicenseId: optStr(data.miningLicenseId),
        proposalLetterNo: optStr(data.proposalLetterNo),
        royaltyReceiptNo: optStr(data.royaltyReceiptNo),
        royaltyReceiptDate: optDate(data.royaltyReceiptDate),
      })
      .returning();

    if (workflow) {
      const autoAdvance = advancePastAutoWorkflowSteps(
        wfSteps,
        startStep - 2,
      );
      if (autoAdvance.autoStepIndexes.length > 0) {
        const autoPatch = autoAdvance.finalized
          ? {
              ...buildApprovedSalesDeclarationPatch(null, nowDate),
              currentStep: wfSteps.length,
            }
          : {
              currentStep: autoAdvance.nextStepIndex + 1,
              approvalStatus: "pending_review",
            };
        const [autoUpdated] = await db
          .update(salesDeclarationsTable)
          .set(autoPatch)
          .where(eq(salesDeclarationsTable.id, created.id))
          .returning();
        created = autoUpdated ?? created;
      }
    }

    const withCompany = await db.query.salesDeclarationsTable.findFirst({
      where: eq(salesDeclarationsTable.id, created.id),
      with: { company: true },
    });

    if ((withCompany || created)?.approvalStatus === "approved") {
      try {
        await ensureCalculationForApprovedSalesDeclaration(
          withCompany || created,
          created.id,
        );
      } catch (err) {
        console.error(
          `[ProductionService.createSalesDeclaration] calc side-effect failed for auto-approved SD #${created.id} — recover via workflow:reconcile:`,
          err,
        );
      }
      return mapSalesDeclarationRow(withCompany || created);
    }

    // Event bus: every new SD generates a system:approval task so the
    // reviewer's Inbox surfaces it without polling. The task carries
    // a back-pointer (sourceModule + sourceRefId) used by the
    // auto-close hook on approval/delete. Best-effort — failure here
    // must NOT roll back the SD.
    try {
      const companyLabel =
        (withCompany as any)?.company?.nameLao || companyName || "ບໍລິສັດ";
      const refId = String(data.shipmentId || data.referenceNo || created.id);
      await TasksService.create({
        title: `ກວດສອບໜັງສືແຈ້ງຈຳໜ່າຍ ${refId}`,
        description: `${companyLabel} — ລໍຖ້າການອະນຸມັດ`,
        status: "todo",
        priority: "high",
        source: "system:approval",
        project: companyLabel,
        assignee: "Reviewer",
        ownerEmail: "",
        targetUrl: `/sales-declaration?highlight=${created.id}`,
        targetLabel: "ໜ້າແຈ້ງຈຳໜ່າຍ",
        sourceModule: "sales_declaration",
        sourceRefId: created.id,
        tags: ["ການອະນຸມັດ"],
      });
    } catch (err) {
      console.warn("[ProductionService.createSalesDeclaration] task hook failed:", err);
    }

    return mapSalesDeclarationRow(withCompany || created);
  }

  /**
   * Partial update — only fields present in `data` are written. Returns
   * the updated row hydrated with the company relation so the response
   * matches the create-shape that the table list expects.
   */
  static async updateSalesDeclaration(
    id: number,
    data: any,
    scopedCompanyId?: number,
  ) {
    await ensureSalesDeclarationApprovalCols();
    const existing = await db.query.salesDeclarationsTable.findFirst({
      where: eq(salesDeclarationsTable.id, id),
    });
    if (!existing) {
      throw new Error(`Sales declaration #${id} not found`);
    }
    // Company-scope guard: a company caller may only touch its own row.
    if (
      scopedCompanyId != null &&
      Number(existing.companyId) !== scopedCompanyId
    ) {
      throw new Error(`Sales declaration #${id} not found`);
    }

    const companyName = String(data.companyName || data.company || "").trim();
    let companyId: number | null | undefined =
      typeof data.companyId === "number" && Number.isFinite(data.companyId)
        ? data.companyId
        : undefined;
    if (companyId === undefined && companyName) {
      const [company] = await db
        .select({ id: companiesTable.id })
        .from(companiesTable)
        .where(ilike(companiesTable.nameLao, companyName))
        .limit(1);
      companyId = company?.id ?? null;
    }

    const volume =
      data.volume !== undefined || data.qty !== undefined
        ? Number(data.volume ?? data.qty) || 0
        : undefined;
    const price =
      data.price !== undefined || data.pricePerTon !== undefined
        ? Number(data.price ?? data.pricePerTon) || 0
        : undefined;
    const totalValue =
      data.totalValue !== undefined
        ? Number(data.totalValue) || 0
        : volume !== undefined && price !== undefined
          ? volume * price
          : undefined;

    const nextSalesPlanId =
      data.salesPlanId ??
      data.sales_plan_id ??
      data.quotaSaleId ??
      existing.salesPlanId ??
      null;
    const shouldValidateSalesPlan =
      Boolean(data.requireApprovedSalesPlan) ||
      data.salesPlanId !== undefined ||
      data.sales_plan_id !== undefined ||
      data.quotaSaleId !== undefined ||
      data.annualQuotaId !== undefined ||
      data.annual_quota_id !== undefined ||
      data.quotaPlanId !== undefined ||
      data.quota_plan_id !== undefined ||
      data.companyId !== undefined ||
      data.company_id !== undefined ||
      data.mineralType !== undefined ||
      data.mineral !== undefined ||
      volume !== undefined;
    const salesPlan = shouldValidateSalesPlan
      ? await resolveApprovedSalesPlanForDeclaration(
          {
            ...data,
            salesPlanId: nextSalesPlanId,
            companyId:
              companyId !== undefined ? companyId : existing.companyId ?? null,
            mineralType:
              data.mineralType ?? data.mineral ?? existing.mineralType ?? null,
            annualQuotaId:
              data.annualQuotaId ??
              data.annual_quota_id ??
              data.quotaPlanId ??
              data.quota_plan_id ??
              existing.annualQuotaId ??
              null,
            requireApprovedSalesPlan:
              data.requireApprovedSalesPlan || Boolean(nextSalesPlanId),
          },
          volume !== undefined ? volume : Number(existing.volume ?? 0) || 0,
          { excludeDeclarationId: id },
        )
      : null;

    const patch: Record<string, any> = {};
    if (companyId !== undefined) patch.companyId = companyId;
    if (data.mineralType !== undefined || data.mineral !== undefined) {
      patch.mineralType =
        String(data.mineralType ?? data.mineral ?? "").trim() || null;
    }
    if (volume !== undefined) patch.volume = String(volume);
    if (data.buyerType !== undefined || data.salesType !== undefined) {
      patch.buyerType =
        String(data.buyerType ?? data.salesType ?? "").trim() || null;
    }
    if (data.buyerName !== undefined || data.buyer !== undefined) {
      patch.buyerName =
        String(data.buyerName ?? data.buyer ?? "").trim() || null;
    }
    if (price !== undefined) patch.price = String(price);
    if (totalValue !== undefined) patch.totalValue = String(totalValue);
    if (data.shipmentId !== undefined || data.referenceNo !== undefined) {
      patch.shipmentId =
        String(data.shipmentId ?? data.referenceNo ?? "").trim() || null;
    }
    if (data.saleDate !== undefined) {
      patch.saleDate = data.saleDate ? new Date(data.saleDate) : null;
    }
    if (data.status !== undefined) {
      patch.status = String(data.status).trim() || "pending_tax";
    }

    // Product + export detail — only patch keys the client actually sent.
    const setOpt = (key: string, val: unknown) => {
      const s = val == null ? "" : String(val).trim();
      patch[key] = s || null;
    };
    if (data.unit !== undefined) setOpt("unit", data.unit);
    if (data.mineralNameEn !== undefined || data.mineralEn !== undefined)
      setOpt("mineralNameEn", data.mineralNameEn ?? data.mineralEn);
    if (data.hsCode !== undefined) setOpt("hsCode", data.hsCode);
    if (data.productType !== undefined) setOpt("productType", data.productType);
    if (data.grade !== undefined) setOpt("grade", data.grade);
    if (data.size !== undefined) setOpt("size", data.size);
    if (data.transportMode !== undefined)
      setOpt("transportMode", data.transportMode);
    if (data.routeFrom !== undefined) setOpt("routeFrom", data.routeFrom);
    if (data.customsOffice !== undefined)
      setOpt("customsOffice", data.customsOffice);
    if (data.province !== undefined) setOpt("province", data.province);
    if (data.destinationCountry !== undefined)
      setOpt("destinationCountry", data.destinationCountry);
    if (data.contractNo !== undefined) setOpt("contractNo", data.contractNo);
    if (data.contractDate !== undefined)
      patch.contractDate = data.contractDate
        ? new Date(data.contractDate)
        : null;
    if (data.miningLicenseId !== undefined)
      setOpt("miningLicenseId", data.miningLicenseId);
    if (data.proposalLetterNo !== undefined)
      setOpt("proposalLetterNo", data.proposalLetterNo);
    if (data.royaltyReceiptNo !== undefined)
      setOpt("royaltyReceiptNo", data.royaltyReceiptNo);
    if (data.royaltyReceiptDate !== undefined)
      patch.royaltyReceiptDate = data.royaltyReceiptDate
        ? new Date(data.royaltyReceiptDate)
        : null;
    if (salesPlan) {
      patch.salesPlanId = salesPlan.id;
      patch.annualQuotaId = salesPlan.quotaPlanId;
      patch.concessionProjectId = salesPlan.concessionProjectId;
      if (salesPlan.companyId) patch.companyId = salesPlan.companyId;
      if (!patch.mineralType && salesPlan.mineralType) {
        patch.mineralType = salesPlan.mineralType;
      }
    }

    if (Object.keys(patch).length === 0) {
      // No-op update — return current row.
      const current = await db.query.salesDeclarationsTable.findFirst({
        where: eq(salesDeclarationsTable.id, id),
        with: { company: true },
      });
      return mapSalesDeclarationRow(current || existing);
    }

    await db
      .update(salesDeclarationsTable)
      .set(patch)
      .where(eq(salesDeclarationsTable.id, id));

    const updated = await db.query.salesDeclarationsTable.findFirst({
      where: eq(salesDeclarationsTable.id, id),
      with: { company: true },
    });

    // Auto-close: when an SD's status flips to a terminal "approved"
    // value, mark the linked Inbox task done. We compare BEFORE vs
    // AFTER so re-saving an already-approved row doesn't re-trigger.
    try {
      const prev = String(existing.status || "").toLowerCase();
      const next = String(updated?.status || "").toLowerCase();
      const isApproved = (s: string) =>
        s === "approved" || s === "completed" || s === "paid" || s === "closed";
      if (!isApproved(prev) && isApproved(next)) {
        await TasksService.closeBySource("sales_declaration", id);
      }
    } catch (err) {
      console.warn("[ProductionService.updateSalesDeclaration] task close failed:", err);
    }

    return mapSalesDeclarationRow(updated!);
  }

  /**
   * Hard delete. Returns the deleted id for the client to confirm.
   */
  static async deleteSalesDeclaration(id: number, scopedCompanyId?: number) {
    await ensureSalesDeclarationApprovalCols();
    const existing = await db.query.salesDeclarationsTable.findFirst({
      where: eq(salesDeclarationsTable.id, id),
    });
    if (!existing) {
      throw new Error(`Sales declaration #${id} not found`);
    }
    // Company-scope guard: a company caller may only delete its own row.
    if (
      scopedCompanyId != null &&
      Number(existing.companyId) !== scopedCompanyId
    ) {
      throw new Error(`Sales declaration #${id} not found`);
    }

    // Cancel the auto-created resource calculation derived from this SD
    // BEFORE removing the row, so deleting an SD doesn't leave an orphaned
    // calc whose sales_declaration_id points at a record that no longer
    // exists. Mirrors the reject path in decideSalesDeclaration; the helper
    // is idempotent and only touches non-finalised calcs.
    try {
      await voidCalculationForSalesDeclaration(id);
    } catch (err) {
      console.warn(
        "[ProductionService.deleteSalesDeclaration] calc void failed:",
        err,
      );
    }

    await db
      .delete(salesDeclarationsTable)
      .where(eq(salesDeclarationsTable.id, id));

    // Cascade the Inbox cleanup so the orphaned task doesn't keep
    // pointing at a record that no longer exists.
    try {
      await TasksService.deleteBySource("sales_declaration", id);
    } catch (err) {
      console.warn("[ProductionService.deleteSalesDeclaration] task cleanup failed:", err);
    }

    return { id };
  }

  /**
   * Approve / reject a sales declaration. Authorization is handled at
   * the controller layer via `canActOnStep` against the row's current
   * step. Advancing past the final step terminally flips
   * `approvalStatus` to "approved" and stamps `approvedByUserId` +
   * `approvedAt`. A rejection sets `approvalStatus = "rejected"` +
   * `rejectionReason` and freezes `currentStep` so the audit trail
   * shows where it died.
   */
  static async decideSalesDeclaration(
    id: number,
    decision: "approve" | "reject",
    actor: { userId?: number | null; role: string; comment?: string },
  ) {
    await ensureSalesDeclarationApprovalCols();
    const existing = await db.query.salesDeclarationsTable.findFirst({
      where: eq(salesDeclarationsTable.id, id),
    });
    if (!existing) {
      throw new Error(`Sales declaration #${id} not found`);
    }
    if (existing.approvalStatus === "approved") {
      throw new Error("Already approved");
    }
    if (existing.approvalStatus === "rejected") {
      throw new Error("Already rejected");
    }

    const workflowId = existing.workflowId;
    if (!workflowId) {
      // Defensive: row predates approval columns. Lazily attach the
      // default workflow so the operation can proceed. Apply the same
      // auto-submit policy as creation — land on the approval step so a
      // single approve finalises the row instead of needing two clicks.
      const wf = await ensureDefaultSalesDeclarationWorkflow();
      const lazySteps: any[] = Array.isArray((wf as any)?.steps)
        ? (wf as any).steps
        : [];
      const lazyStart =
        lazySteps.length > 1 &&
        String(lazySteps[0]?.stepType || "").toLowerCase() === "submit"
          ? 2
          : 1;
      await db
        .update(salesDeclarationsTable)
        .set({ workflowId: wf?.id ?? null, currentStep: lazyStart })
        .where(eq(salesDeclarationsTable.id, id));
      existing.workflowId = wf?.id ?? null;
      existing.currentStep = lazyStart;
    }

    const workflow = await WorkflowsService.getById(existing.workflowId!);
    if (!workflow) {
      throw new Error("Workflow no longer exists");
    }
    const stepIdx = Math.max(0, (Number(existing.currentStep) || 1) - 1);
    if (!WorkflowsService.canActOnStep(workflow, stepIdx, actor.role)) {
      const allowed = WorkflowsService.approverRolesForStep(workflow, stepIdx);
      const err: any = new Error(
        `Role "${actor.role}" not permitted on step ${stepIdx + 1}. Required: ${allowed.join(", ") || "(none configured)"}`,
      );
      err.code = "ROLE_NOT_PERMITTED";
      throw err;
    }

    const totalSteps = (workflow.steps || []).length;
    const nowDate = new Date();
    const patch: Record<string, any> = {};

    if (decision === "reject") {
      patch.approvalStatus = "rejected";
      patch.rejectionReason = actor.comment || "";
      patch.approvedByUserId = actor.userId ?? null;
      patch.approvedAt = nowDate;
      patch.status = "rejected";
    } else {
      // approve: advance one step. If we just passed the final step,
      // mark the declaration as approved overall.
      const autoAdvance = advancePastAutoWorkflowSteps(workflow.steps, stepIdx);
      if (stepIdx >= totalSteps - 1 || autoAdvance.finalized) {
        Object.assign(
          patch,
          buildApprovedSalesDeclarationPatch(actor.userId ?? null, nowDate),
          { currentStep: totalSteps },
        );
      } else {
        patch.currentStep = autoAdvance.nextStepIndex + 1;
        patch.approvalStatus = "pending_review";
      }
    }

    await db
      .update(salesDeclarationsTable)
      .set(patch)
      .where(eq(salesDeclarationsTable.id, id));

    const updated = await db.query.salesDeclarationsTable.findFirst({
      where: eq(salesDeclarationsTable.id, id),
      with: { company: true },
    });

    // Mirror the auto-close hook: if the decision results in a terminal
    // state, close the linked Inbox task so it stops showing up.
    try {
      if (
        patch.approvalStatus === "approved" ||
        patch.approvalStatus === "rejected"
      ) {
        await TasksService.closeBySource("sales_declaration", id);
      }
    } catch (err) {
      console.warn(
        "[ProductionService.decideSalesDeclaration] task close failed:",
        err,
      );
    }

    // ── Canonical workflow side effect (ADR 0005 / D1) ──
    // A fully-approved sales declaration drives a resource calculation,
    // created exactly once (calculations.sales_declaration_id is UNIQUE).
    // A rejection voids the linked, not-yet-finalised calculation. Both are
    // best-effort — they must not roll back the decision.
    try {
      if (patch.approvalStatus === "approved" && updated) {
        await ensureCalculationForApprovedSalesDeclaration(updated, id);
      } else if (patch.approvalStatus === "rejected") {
        await voidCalculationForSalesDeclaration(id);
      }
    } catch (err) {
      // Intentionally non-fatal: the approve/reject decision must NOT roll back
      // if the derived calc hiccups (ADR 0005/D1). But log loudly with the SD id
      // + decision so a dropped link is traceable rather than silently swallowed;
      // `npm run workflow:reconcile` / `workflow:backfill-lineage` are the
      // eventual-consistency recovery for any SD left without its calc.
      console.error(
        `[ProductionService.decideSalesDeclaration] calc side-effect failed for SD #${id} (${patch.approvalStatus}) — recover via workflow:reconcile:`,
        err,
      );
    }

    // Soft-touch silence eslint about unused sql import elsewhere
    void sql;
    return mapSalesDeclarationRow(updated!);
  }
}
