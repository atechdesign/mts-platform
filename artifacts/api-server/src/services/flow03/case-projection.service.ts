import { pool } from "../../db";
import { appendWorkflowEvent } from "../workflow-events.service";

/**
 * Movement Case creation + legal/fiscal/physical projection (ADR 0006 E5, Task
 * 5.1). The case is the single per-Sales-Declaration record a client reads to
 * see the three independent lanes; the projection reads authoritative tables and
 * NEVER fabricates a static fallback. Additive — does not change any existing
 * Flow 03 behaviour.
 */

const AGG = "movement_case";

export async function createMovementCase(
  salesDeclarationId: number,
): Promise<{ id: string; created: boolean }> {
  const sd = (
    await pool.query(
      `SELECT id, company_id, concession_project_id, sales_plan_id,
              quality_inspection_request_id, annual_certificate_id, annual_allocation_id, calculation_id
         FROM sales_declarations WHERE id=$1`,
      [salesDeclarationId],
    )
  ).rows[0];
  if (!sd) throw new Error(`sales_declaration ${salesDeclarationId} not found`);

  const ins = await pool.query(
    `INSERT INTO movement_cases
       (sales_declaration_id, company_id, concession_project_id, sales_plan_id,
        quality_inspection_request_id, calculation_id)
     VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (sales_declaration_id) DO NOTHING
     RETURNING id`,
    [salesDeclarationId, sd.company_id, sd.concession_project_id, sd.sales_plan_id, sd.quality_inspection_request_id, sd.calculation_id],
  );
  if (ins.rows[0]?.id) {
    await appendWorkflowEvent({
      aggregateType: AGG,
      aggregateId: ins.rows[0].id,
      eventType: "movement_case_created",
      actorType: "system",
      metadata: { salesDeclarationId },
      idempotencyKey: `sd:${salesDeclarationId}:movement_case`,
    });
    return { id: ins.rows[0].id as string, created: true };
  }
  const existing = (await pool.query(`SELECT id FROM movement_cases WHERE sales_declaration_id=$1`, [salesDeclarationId])).rows[0];
  return { id: existing.id as string, created: false };
}

export interface CaseProjection {
  salesDeclarationId: number;
  movementCaseId: string | null;
  lineage: {
    companyId: number | null;
    concessionProjectId: number | null;
    salesPlanId: number | null;
    qualityInspectionRequestId: string | null;
    calculationId: string | null;
    permitId: string | null;
  };
  legal: string;
  fiscal: string;
  physical: string;
  allowedActions: string[];
  warnings: string[];
}

/** Scoped case projection: own company, or government (no companyId). */
export async function getMovementCaseProjection(
  actor: { companyId?: number | null },
  salesDeclarationId: number,
): Promise<CaseProjection | null> {
  const sd = (await pool.query(`SELECT id, company_id FROM sales_declarations WHERE id=$1`, [salesDeclarationId])).rows[0];
  if (!sd) return null;
  if (actor.companyId != null && sd.company_id !== actor.companyId) return null;

  const mc = (await pool.query(`SELECT * FROM movement_cases WHERE sales_declaration_id=$1`, [salesDeclarationId])).rows[0] ?? null;
  const legal = mc?.legal_status ?? "awaiting_calculation";
  const fiscal = mc?.fiscal_status ?? "not_assessed";
  const physical = mc?.physical_status ?? "planned";
  return {
    salesDeclarationId,
    movementCaseId: mc?.id ?? null,
    lineage: {
      companyId: sd.company_id ?? null,
      concessionProjectId: mc?.concession_project_id ?? null,
      salesPlanId: mc?.sales_plan_id ?? null,
      qualityInspectionRequestId: mc?.quality_inspection_request_id ?? null,
      calculationId: mc?.calculation_id ?? null,
      permitId: mc?.permit_id ?? null,
    },
    legal,
    fiscal,
    physical,
    allowedActions: deriveAllowedActions(legal, fiscal, physical),
    warnings: deriveWarnings(legal, fiscal, physical),
  };
}

/**
 * Pure: which operational actions the case permits, from the three lanes.
 * Legal issuance ≠ physical movement: a truck may depart only once the E-Permit
 * is issued AND the per-truck tax is cleared AND it hasn't departed yet.
 */
export function deriveAllowedActions(legal: string, fiscal: string, physical: string): string[] {
  const actions: string[] = [];
  if (legal === "epermit_issued" && physical === "planned") actions.push("plan_manifest");
  if (legal === "epermit_issued" && physical === "approved" && fiscal === "paid") actions.push("depart");
  if (physical === "in_transit" || physical === "departed") actions.push("checkpoint_arrival");
  if (physical === "checkpoint_arrived") actions.push("checkpoint_clearance");
  if (physical === "cleared") actions.push("destination_arrival");
  if (physical === "destination_arrived") actions.push("close");
  return actions;
}

/** Pure: reconciliation warnings a client should surface. */
export function deriveWarnings(legal: string, fiscal: string, physical: string): string[] {
  const warnings: string[] = [];
  // E-Permit issued but the truck is treated as moving — legal ≠ physical.
  if (legal === "epermit_issued" && (physical === "in_transit" || physical === "departed")) {
    // fine — departed after issue
  }
  if (physical === "destination_arrived" && fiscal !== "ledger_posted" && fiscal !== "paid") {
    warnings.push("arrived_without_fiscal_settlement");
  }
  if (legal === "revoked" && physical !== "closed" && physical !== "cancelled") {
    warnings.push("permit_revoked_but_movement_open");
  }
  return warnings;
}

// The `sales_declaration_calculation` outbox handler now lives in
// ./movement-case.service (registerSalesDeclarationCalculationHandler): it
// materialises the real calculation and attaches it to the case, not just the
// projection row. createMovementCase above stays the shared idempotent primitive.
