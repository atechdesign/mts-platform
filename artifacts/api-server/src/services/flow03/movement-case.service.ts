import { pool } from "../../db";
import { registerOutboxHandler } from "../../lib/workflow-outbox-worker";
import { appendWorkflowEvent } from "../workflow-events.service";
import { createMovementCase } from "./case-projection.service";

/**
 * Durable Sales-Declaration → calculation → movement-case handoff (Task 5.2,
 * plan steps 1-2). Consumes the single `sales_declaration_calculation` outbox
 * job and, idempotently:
 *   1. creates the real resource calculation `CALC-SD-<id>` by REUSING the
 *      existing forward side effect {@link ensureCalculationForSalesDeclaration}
 *      (idempotent by sales_declaration_id — no second calculation is ever
 *      created and no second job is emitted),
 *   2. backlinks `sales_declarations.calculation_id`,
 *   3. creates the movement case (idempotent) and attaches the calculation id.
 *
 * Retry / replay / backfill returns the SAME calculation + case ids — there is
 * exactly one calc and one case per sales declaration. This does NOT remove the
 * legacy reverse calc→SD path (that stays as a backfill adapter, deferred to a
 * later slice); the two converge on the same `CALC-SD-<id>` row and never
 * double-create because the underlying INSERT is `ON CONFLICT DO NOTHING`.
 */

interface SdCalcRow {
  id: number;
  company_id: number | null;
  mineral_type: string | null;
  volume: string | null;
  total_value: string | null;
  sale_date: Date | null;
  concession_project_id: number | null;
  sales_plan_id: number | null;
  unit: string | null;
  mineral_name_en: string | null;
  hs_code: string | null;
  product_type: string | null;
  grade: string | null;
  size: string | null;
  transport_mode: string | null;
  destination_country: string | null;
  customs_office: string | null;
  contract_no: string | null;
  contract_date: Date | null;
  buyer_name: string | null;
  calculation_id: string | null;
}

export interface SalesDeclarationHandoffResult {
  salesDeclarationId: number;
  calculationId: string | null;
  movementCaseId: string;
  caseCreated: boolean;
}

export async function ensureSalesDeclarationCalculationAndCase(
  salesDeclarationId: number,
): Promise<SalesDeclarationHandoffResult> {
  const sd = (
    await pool.query(
      `SELECT id, company_id, mineral_type, volume, total_value, sale_date,
              concession_project_id, sales_plan_id, unit, mineral_name_en,
              hs_code, product_type, grade, size, transport_mode,
              destination_country, customs_office, contract_no, contract_date,
              buyer_name, calculation_id
         FROM sales_declarations WHERE id=$1`,
      [salesDeclarationId],
    )
  ).rows[0] as SdCalcRow | undefined;
  if (!sd) throw new Error(`sales_declaration ${salesDeclarationId} not found`);

  // 1. Create (or find) the real resource calculation. Idempotent by
  //    sales_declaration_id (deterministic id CALC-SD-<id> + ON CONFLICT DO
  //    NOTHING). Company name/TIN enrichment is deferred — the calc carries
  //    company_id and the officer completes the USD/assay fields on step 0.
  //    Lazy import: the calc subsystem is a heavy graph, imported on first use
  //    (mirrors taxris-payment-scheduler → import("./permits")) so this
  //    boot-registered service stays light and free of import-order coupling.
  const { ensureCalculationForSalesDeclaration } = await import("../../routes/calculations");
  const calculationId = await ensureCalculationForSalesDeclaration({
    id: sd.id,
    companyId: sd.company_id,
    mineralType: sd.mineral_type,
    volume: sd.volume != null ? Number(sd.volume) : null,
    totalValue: sd.total_value != null ? Number(sd.total_value) : null,
    saleDate: sd.sale_date,
    concessionProjectId: sd.concession_project_id,
    salesPlanId: sd.sales_plan_id,
    unit: sd.unit,
    mineralEn: sd.mineral_name_en,
    hsCode: sd.hs_code,
    productType: sd.product_type,
    grade: sd.grade,
    size: sd.size,
    transportMode: sd.transport_mode,
    destinationCountry: sd.destination_country,
    customsOffice: sd.customs_office,
    contractNo: sd.contract_no,
    contractDate: sd.contract_date,
    buyerName: sd.buyer_name,
  });

  // 2. Backlink the SD to its calculation (only when unset), so the movement
  //    case copies it and reads agree with the legacy v1 path.
  if (calculationId && sd.calculation_id == null) {
    await pool.query(
      `UPDATE sales_declarations SET calculation_id=$1 WHERE id=$2 AND calculation_id IS NULL`,
      [calculationId, salesDeclarationId],
    );
  }

  // 3. Create the movement case (idempotent). It is born already-attached when
  //    the backlink above ran first; the UPDATE only bites in the
  //    case-created-before-calc ordering (harmless no-op otherwise). The
  //    calc↔case linkage is recorded exactly once per case — the idempotency
  //    key dedupes replays and covers both orderings uniformly.
  const mc = await createMovementCase(salesDeclarationId);
  if (calculationId) {
    await pool.query(
      `UPDATE movement_cases SET calculation_id=$1, updated_at=now()
         WHERE id=$2 AND calculation_id IS DISTINCT FROM $1`,
      [calculationId, mc.id],
    );
    await appendWorkflowEvent({
      aggregateType: "movement_case",
      aggregateId: mc.id,
      eventType: "calculation_attached",
      actorType: "system",
      metadata: { salesDeclarationId, calculationId },
      idempotencyKey: `mc:${mc.id}:calculation_attached`,
    });
  }

  return {
    salesDeclarationId,
    calculationId,
    movementCaseId: mc.id,
    caseCreated: mc.created,
  };
}

/**
 * Register the durable SD→calc→case handler. Replaces the projection-only
 * handler that previously created just the movement_cases row: the outbox job
 * now also materialises the real calculation.
 */
export function registerSalesDeclarationCalculationHandler(): void {
  registerOutboxHandler("sales_declaration_calculation", async (job) => {
    const payload = job.payload as { salesDeclarationId?: number };
    if (payload?.salesDeclarationId == null) return;
    await ensureSalesDeclarationCalculationAndCase(Number(payload.salesDeclarationId));
  });
}
