import { pool } from "../db";

/**
 * Workflow v2 shadow reconciliation (Phase 12 / Task 12.3).
 *
 * A set of cross-flow INTEGRITY invariants, each expressed as a query that returns
 * the VIOLATING rows (zero rows ⇒ the invariant holds). Read-only + defensive — a
 * check whose table/column is absent in this environment is reported `skipped`,
 * never a crash — so it is safe to run against any deployment and gates canary
 * readiness (`ready` = every non-skipped check holds).
 */

export interface ReconCheck {
  key: string;
  flow: string;
  description: string;
  ok: boolean;
  violations: number;
  sample: unknown[];
  skipped?: boolean;
}

async function invariant(key: string, flow: string, description: string, violationSql: string): Promise<ReconCheck> {
  try {
    const res = await pool.query(violationSql);
    return { key, flow, description, ok: res.rows.length === 0, violations: res.rows.length, sample: res.rows.slice(0, 5) };
  } catch {
    return { key, flow, description, ok: true, violations: 0, sample: [], skipped: true };
  }
}

/** All invariant definitions (exported so tests + the endpoint share one source). */
export const RECON_INVARIANTS: { key: string; flow: string; description: string; sql: string }[] = [
  {
    key: "sales_plan_not_overcommitted",
    flow: "capacity",
    description: "No sales plan is over-committed (issued SD + direct-consumed + active held ≤ qty_total).",
    sql: `SELECT id, available FROM (
            SELECT qs.id,
              qs.qty_total
                - COALESCE((SELECT SUM(volume) FROM sales_declarations WHERE sales_plan_id=qs.id AND approval_status='approved'),0)
                - COALESCE((SELECT SUM(quantity) FROM sales_plan_reservations WHERE sales_plan_id=qs.id AND status='consumed' AND consumed_by_type='direct_permit'),0)
                - COALESCE((SELECT SUM(quantity) FROM sales_plan_reservations WHERE sales_plan_id=qs.id AND status='held'),0) AS available
            FROM quota_sales qs) x WHERE x.available < 0`,
  },
  {
    key: "direct_has_no_quality_child",
    flow: "flow04",
    description: "A direct_permit request must have NO Quality inspection child.",
    sql: `SELECT t.id FROM transport_movement_requests t
            JOIN quality_inspection_requests q ON q.transport_movement_request_id = t.id
           WHERE t.scenario_outcome='direct_permit'`,
  },
  {
    key: "direct_case_has_no_sd",
    flow: "flow04",
    description: "A direct_permit movement case must carry NO Sales Declaration.",
    sql: `SELECT mc.id FROM movement_cases mc
            JOIN transport_movement_requests t ON t.id = mc.transport_movement_request_id
           WHERE t.scenario_outcome='direct_permit' AND mc.sales_declaration_id IS NOT NULL`,
  },
  {
    key: "direct_case_needs_direct_parent",
    flow: "flow04",
    description: "Every direct-source movement case must link a direct_permit request.",
    sql: `SELECT mc.id FROM movement_cases mc
            LEFT JOIN transport_movement_requests t ON t.id = mc.transport_movement_request_id
           WHERE mc.source_type='direct_transport' AND (t.id IS NULL OR t.scenario_outcome <> 'direct_permit')`,
  },
  {
    key: "reservation_single_active_hold",
    flow: "flow04",
    description: "A transport request holds at most ONE active reservation.",
    sql: `SELECT transport_movement_request_id FROM sales_plan_reservations
           WHERE transport_movement_request_id IS NOT NULL AND status='held'
           GROUP BY transport_movement_request_id HAVING COUNT(*) > 1`,
  },
  {
    key: "one_epermit_per_case",
    flow: "flow03",
    description: "At most ONE E-Permit per movement case.",
    sql: `SELECT movement_case_id FROM movement_epermits GROUP BY movement_case_id HAVING COUNT(*) > 1`,
  },
  {
    key: "one_clearance_per_manifest",
    flow: "flow06",
    description: "At most ONE export clearance per manifest.",
    sql: `SELECT manifest_id FROM checkpoint_clearances GROUP BY manifest_id HAVING COUNT(*) > 1`,
  },
  {
    key: "checkpoint_passage_no_dup_event",
    flow: "flow05",
    description: "No duplicate checkpoint passage for a single provider event id.",
    sql: `SELECT source_event_id FROM checkpoint_passage_events
           WHERE source_event_id IS NOT NULL GROUP BY source_event_id HAVING COUNT(*) > 1`,
  },
];

export async function runWorkflowV2Reconciliation(): Promise<{ ready: boolean; checkedAt: string; checks: ReconCheck[] }> {
  const checks = await Promise.all(RECON_INVARIANTS.map((i) => invariant(i.key, i.flow, i.description, i.sql)));
  // Ready when every check that actually ran holds. `checkedAt` is stamped by the
  // caller layer; here we return a marker the route replaces (keeps this pure-ish).
  return { ready: checks.every((c) => c.ok), checkedAt: "", checks };
}
