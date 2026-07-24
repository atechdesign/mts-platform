import type { PoolClient } from "pg";

/**
 * Flow 04 (Task 6.1/6.2) — the ONE source-aware sales-plan capacity primitive.
 *
 * A sales plan (quota_sales row) is consumed through two independent channels
 * that must both count, without double-counting:
 *   • the quality/SD path   — an issued Sales Declaration (sales_declarations row)
 *   • the direct-permit path — a reservation consumed by a direct transport permit
 *     (Flow 04 Scenario 1: NO SD is ever created)
 * plus everything still in flight:
 *   • all active HELD reservations (quality OR transport requests)
 *
 *   available = qty_total − issuedSdQty − directConsumedQty − heldQty
 *
 * Consumed-by-SD reservations are deliberately NOT summed here — the SD row it
 * produced already represents that quantity (summing both would double-count).
 *
 * NOTE: the legacy quality submitRequest() still uses its own leaner check
 * (total − held). Reconciling it to call this service is a later, deliberate
 * slice (it touches a live flow); this primitive is additive for now.
 */

export class SalesPlanNotFoundError extends Error {
  constructor(public readonly salesPlanId: number) {
    super(`Sales plan ${salesPlanId} not found`);
    this.name = "SalesPlanNotFoundError";
  }
}

export interface SalesPlanCapacity {
  salesPlanId: number;
  total: number;
  issuedSdQty: number;
  directConsumedQty: number;
  heldQty: number;
  available: number;
}

/**
 * PURE — the available balance from its component sums. Intentionally NOT
 * clamped at zero: a negative result means the plan is over-committed and the
 * caller must surface that, not silently treat it as "0 available".
 */
export function computeAvailable(parts: {
  total: number;
  issuedSdQty: number;
  directConsumedQty: number;
  heldQty: number;
}): number {
  return parts.total - parts.issuedSdQty - parts.directConsumedQty - parts.heldQty;
}

export interface CapacityOptions {
  /** Exclude this transport request's own held reservation (self top-up on re-submit). */
  excludeTransportRequestId?: string;
  /** Exclude this quality request's own held reservation (self top-up on re-submit). */
  excludeRequestId?: string;
  /** Take a FOR UPDATE row lock on the plan — use inside a reserve transaction. */
  lockPlan?: boolean;
}

/**
 * Reads the four component sums for a sales plan and returns the capacity view.
 * Pass `lockPlan: true` inside the reserve transaction so concurrent holders
 * serialise on the quota_sales row (prevents two requests both seeing capacity).
 */
export async function computeSalesPlanCapacity(
  client: PoolClient,
  salesPlanId: number,
  opts: CapacityOptions = {},
): Promise<SalesPlanCapacity> {
  const planRes = await client.query(
    `SELECT qty_total FROM quota_sales WHERE id=$1 ${opts.lockPlan ? "FOR UPDATE" : ""}`,
    [salesPlanId],
  );
  if (planRes.rowCount === 0) throw new SalesPlanNotFoundError(salesPlanId);
  const total = Number(planRes.rows[0].qty_total ?? 0);

  const sdRes = await client.query(
    `SELECT COALESCE(SUM(volume),0) AS qty FROM sales_declarations
       WHERE sales_plan_id=$1 AND approval_status='approved'`,
    [salesPlanId],
  );
  const issuedSdQty = Number(sdRes.rows[0].qty ?? 0);

  const directRes = await client.query(
    `SELECT COALESCE(SUM(quantity),0) AS qty FROM sales_plan_reservations
       WHERE sales_plan_id=$1 AND status='consumed' AND consumed_by_type='direct_permit'`,
    [salesPlanId],
  );
  const directConsumedQty = Number(directRes.rows[0].qty ?? 0);

  const heldRes = await client.query(
    `SELECT COALESCE(SUM(quantity),0) AS qty FROM sales_plan_reservations
       WHERE sales_plan_id=$1 AND status='held'
         AND ($2::uuid IS NULL OR transport_movement_request_id IS DISTINCT FROM $2::uuid)
         AND ($3::uuid IS NULL OR request_id IS DISTINCT FROM $3::uuid)`,
    [salesPlanId, opts.excludeTransportRequestId ?? null, opts.excludeRequestId ?? null],
  );
  const heldQty = Number(heldRes.rows[0].qty ?? 0);

  return {
    salesPlanId,
    total,
    issuedSdQty,
    directConsumedQty,
    heldQty,
    available: computeAvailable({ total, issuedSdQty, directConsumedQty, heldQty }),
  };
}
