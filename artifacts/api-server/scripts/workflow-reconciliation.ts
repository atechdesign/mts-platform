import "dotenv/config";
import { inspect } from "node:util";
import { hasDatabase, pool } from "../src/db";
import { ensureComplianceWorkflowSchema } from "../src/lib/compliance-schema";
import { ensureWorkflowLineageSchema } from "../src/lib/workflow-schema";

type Severity = "error" | "warn" | "info";

type Check = {
  id: string;
  severity: Severity;
  title: string;
  description: string;
  sql: string;
};

type CheckResult = {
  id: string;
  severity: Severity;
  title: string;
  description: string;
  status: "ok" | "issues" | "skipped";
  total: number;
  sample: Record<string, unknown>[];
  error?: string;
};

const checks: Check[] = [
  {
    id: "quota-plan-missing-concession",
    severity: "error",
    title: "Approved annual quota without concession project",
    description: "Annual quota must point to an approved concession project.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total, id, company_id, tin, year, mineral_type, approval_status
        FROM quota_plans
       WHERE COALESCE(approval_status, 'approved') = 'approved'
         AND concession_project_id IS NULL
       ORDER BY created_at DESC NULLS LAST, id DESC
       LIMIT 25
    `,
  },
  {
    id: "quota-plan-bad-concession",
    severity: "error",
    title: "Annual quota points to missing or unapproved concession",
    description: "Quota lineage is invalid if the referenced concession is missing or not approved.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             qp.id, qp.company_id, qp.tin, qp.year, qp.mineral_type,
             qp.concession_project_id, cp.approval_status AS concession_status
        FROM quota_plans qp
        LEFT JOIN concession_projects cp ON cp.id = qp.concession_project_id
       WHERE qp.concession_project_id IS NOT NULL
         AND (cp.id IS NULL OR COALESCE(cp.approval_status, 'approved') <> 'approved')
       ORDER BY qp.created_at DESC NULLS LAST, qp.id DESC
       LIMIT 25
    `,
  },
  {
    id: "quota-plan-mineral-outside-rights",
    severity: "error",
    title: "Annual quota mineral is outside concession mineral rights",
    description: "The annual quota mineral must be one of concession_projects.minerals_allowed when that list is present.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             qp.id, qp.company_id, qp.tin, qp.year, qp.mineral_type,
             qp.concession_project_id, cp.minerals_allowed
        FROM quota_plans qp
        JOIN concession_projects cp ON cp.id = qp.concession_project_id
       WHERE COALESCE(jsonb_array_length(cp.minerals_allowed), 0) > 0
         AND qp.mineral_type IS NOT NULL
         AND NOT EXISTS (
           SELECT 1
             FROM jsonb_array_elements_text(cp.minerals_allowed) AS m(value)
            WHERE lower(trim(m.value)) = lower(trim(qp.mineral_type))
         )
       ORDER BY qp.created_at DESC NULLS LAST, qp.id DESC
       LIMIT 25
    `,
  },
  {
    id: "sales-plan-missing-annual-quota",
    severity: "error",
    title: "Approved sales plan without parent annual quota",
    description: "Sales plans must be derived from an approved annual quota plan.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total, id, company_id, tin, year, mineral_type, approval_status
        FROM quota_sales
       WHERE COALESCE(approval_status, 'approved') = 'approved'
         AND quota_plan_id IS NULL
         AND COALESCE(lineage_status, '') NOT IN ('legacy_manual_review', 'legacy_quarantined')
       ORDER BY created_at DESC NULLS LAST, id DESC
       LIMIT 25
    `,
  },
  {
    id: "sales-plan-bad-parent",
    severity: "error",
    title: "Sales plan points to missing, unapproved, or invalid annual quota",
    description: "Approved sales plans should attach to approved annual quotas. Exhausted parent quotas are valid for legacy rows that already consumed the full balance.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             qs.id, qs.company_id, qs.tin, qs.year, qs.mineral_type, qs.quota_plan_id,
             qp.approval_status AS quota_approval_status, qp.status AS quota_status
        FROM quota_sales qs
        LEFT JOIN quota_plans qp ON qp.id = qs.quota_plan_id
       WHERE qs.quota_plan_id IS NOT NULL
         AND (
           qp.id IS NULL
           OR COALESCE(qp.approval_status, 'approved') <> 'approved'
           OR COALESCE(qp.status, 'active') NOT IN ('active', 'exhausted')
         )
       ORDER BY qs.created_at DESC NULLS LAST, qs.id DESC
       LIMIT 25
    `,
  },
  {
    id: "sales-plan-over-allocated",
    severity: "error",
    title: "Approved sales plans exceed annual quota amount",
    description: "The sum of approved quota_sales.qty_total must not exceed quota_plans.plan_amount.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             qp.id AS quota_plan_id, qp.company_id, qp.tin, qp.year, qp.mineral_type,
             COALESCE(qp.plan_amount::numeric, 0) AS plan_amount,
             COALESCE(SUM(qs.qty_total::numeric), 0) AS approved_sales_total
        FROM quota_plans qp
        JOIN quota_sales qs ON qs.quota_plan_id = qp.id
       WHERE COALESCE(qs.approval_status, 'approved') = 'approved'
       GROUP BY qp.id, qp.company_id, qp.tin, qp.year, qp.mineral_type, qp.plan_amount
      HAVING COALESCE(SUM(qs.qty_total::numeric), 0) > COALESCE(qp.plan_amount::numeric, 0)
       ORDER BY qp.id DESC
       LIMIT 25
    `,
  },
  {
    id: "sales-declaration-missing-sales-plan",
    severity: "warn",
    title: "Sales declaration without approved sales plan lineage",
    description: "New company sales declarations should be created from a sales plan; legacy/manual rows may need backfill.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total, id, company_id, mineral_type, volume, approval_status, shipment_id
        FROM sales_declarations
       WHERE COALESCE(approval_status, 'pending_review') <> 'rejected'
         AND sales_plan_id IS NULL
         AND COALESCE(lineage_status, '') NOT IN ('legacy_manual_review', 'legacy_quarantined')
       ORDER BY created_at DESC NULLS LAST, id DESC
       LIMIT 25
    `,
  },
  {
    id: "sales-declaration-bad-sales-plan",
    severity: "error",
    title: "Sales declaration points to missing or unapproved sales plan",
    description: "A sales declaration derived from a sales plan should keep a valid approved parent.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             sd.id, sd.company_id, sd.mineral_type, sd.volume, sd.sales_plan_id,
             qs.approval_status AS sales_plan_status
        FROM sales_declarations sd
        LEFT JOIN quota_sales qs ON qs.id = sd.sales_plan_id
       WHERE sd.sales_plan_id IS NOT NULL
         AND (qs.id IS NULL OR COALESCE(qs.approval_status, 'approved') <> 'approved')
       ORDER BY sd.created_at DESC NULLS LAST, sd.id DESC
       LIMIT 25
    `,
  },
  {
    id: "sales-declaration-over-declared",
    severity: "error",
    title: "Sales declarations exceed approved sales-plan quantity",
    description: "The sum of non-rejected sales_declarations.volume must not exceed quota_sales.qty_total.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             qs.id AS sales_plan_id, qs.company_id, qs.tin, qs.year, qs.mineral_type,
             COALESCE(qs.qty_total::numeric, 0) AS approved_sales_quantity,
             COALESCE(SUM(sd.volume::numeric), 0) AS declared_quantity
        FROM quota_sales qs
        JOIN sales_declarations sd ON sd.sales_plan_id = qs.id
       WHERE COALESCE(sd.approval_status, 'pending_review') <> 'rejected'
       GROUP BY qs.id, qs.company_id, qs.tin, qs.year, qs.mineral_type, qs.qty_total
      HAVING COALESCE(SUM(sd.volume::numeric), 0) > COALESCE(qs.qty_total::numeric, 0)
       ORDER BY qs.id DESC
       LIMIT 25
    `,
  },
  {
    id: "approved-sales-declaration-missing-calculation",
    severity: "error",
    title: "Approved sales declaration without resource calculation",
    description: "Once a sales declaration is approved, the API should create exactly one calculation.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total, sd.id, sd.company_id, sd.mineral_type, sd.volume, sd.calculation_id
        FROM sales_declarations sd
       WHERE COALESCE(sd.approval_status, '') = 'approved'
         AND sd.calculation_id IS NULL
         AND NOT EXISTS (
           SELECT 1 FROM calculations c WHERE c.sales_declaration_id = sd.id
         )
       ORDER BY sd.created_at DESC NULLS LAST, sd.id DESC
       LIMIT 25
    `,
  },
  {
    id: "permit-missing-calculation",
    severity: "error",
    title: "Permit references a missing calculation",
    description: "E-permit rows must remain tied to the approved resource calculation that created them.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total, pr.id, pr.calculation_id, pr.company_id, pr.concession_project_id
        FROM permit_requests pr
        LEFT JOIN calculations c ON c.id = pr.calculation_id
       WHERE pr.calculation_id IS NOT NULL
         AND c.id IS NULL
       ORDER BY pr.created_at DESC NULLS LAST, pr.id DESC
       LIMIT 25
    `,
  },
  {
    id: "duplicate-active-permit-per-calculation",
    severity: "error",
    title: "Multiple active permit requests for one calculation",
    description: "At most one active e-permit request should exist for a calculation; duplicates block the unique idempotency index.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             calculation_id,
             COUNT(*)::int AS active_permits,
             array_agg(id ORDER BY created_at DESC NULLS LAST, id DESC) AS permit_ids
        FROM permit_requests
       WHERE calculation_id IS NOT NULL
         AND status IN ('pending_review', 'pending_permit', 'in_transit', 'arrived_checkpoint')
       GROUP BY calculation_id
      HAVING COUNT(*) > 1
       ORDER BY active_permits DESC, calculation_id
       LIMIT 25
    `,
  },
  {
    id: "tax-approved-paid-missing-ledger",
    severity: "error",
    title: "Approved and paid tax declaration without ledger transaction",
    description: "Tax approval plus payment is the fiscal movement trigger; it must create one mineral-ledger qty_out row.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total, id, permit_id, company_id, mineral, taxed_qty, ledger_transaction_id
        FROM tax_declarations
       WHERE COALESCE(approval_status, 'approved') = 'approved'
         AND payment_status = 'paid'
         AND ledger_transaction_id IS NULL
       ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC
       LIMIT 25
    `,
  },
  {
    id: "duplicate-tax-per-permit",
    severity: "error",
    title: "Multiple tax declarations for one permit",
    description: "At most one tax declaration should exist for an e-permit; duplicates block the one-tax-per-permit idempotency index.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             permit_id,
             COUNT(*)::int AS tax_declarations,
             array_agg(id ORDER BY created_at DESC NULLS LAST, id DESC) AS tax_ids
        FROM tax_declarations
       WHERE permit_id IS NOT NULL
       GROUP BY permit_id
      HAVING COUNT(*) > 1
       ORDER BY tax_declarations DESC, permit_id
       LIMIT 25
    `,
  },
  {
    id: "manifest-missing-permit",
    severity: "error",
    title: "Transport manifest references a missing permit",
    description: "Transport manifest must be derived from an issued permit.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total, tm.id, tm.permit_id, tm.company_id, tm.approval_status
        FROM transport_manifests tm
        LEFT JOIN permit_requests pr ON pr.id = tm.permit_id
       WHERE tm.permit_id IS NOT NULL
         AND pr.id IS NULL
       ORDER BY tm.created_at DESC NULLS LAST, tm.id DESC
       LIMIT 25
    `,
  },
  {
    id: "stockyard-manifest-missing-transaction",
    severity: "warn",
    title: "Closed/arrived stockyard-routed manifest without stockpile transaction",
    description: "When a manifest route includes a stockyard, arrival/close should post an idempotent stockpile transaction.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             id, permit_id, company_id, origin_type, destination_type, stockyard_id, zone_id,
             stockyard_transaction_id, arrived_at, closed_at
        FROM transport_manifests
       WHERE (arrived_at IS NOT NULL OR closed_at IS NOT NULL)
         AND (origin_type = 'stockyard' OR destination_type = 'stockyard')
         AND stockyard_transaction_id IS NULL
       ORDER BY COALESCE(closed_at, arrived_at) DESC NULLS LAST, id DESC
       LIMIT 25
    `,
  },
  {
    id: "ledger-tax-reference-missing-tax",
    severity: "error",
    title: "Ledger tax reference points to missing tax declaration",
    description: "Fiscal ledger transaction reference_doc_id should resolve back to tax_declarations.id.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total, mlt.transaction_id, mlt.company_id, mlt.reference_type, mlt.reference_doc_id
        FROM mineral_ledger_transactions mlt
        LEFT JOIN tax_declarations td ON td.id = mlt.reference_doc_id
       WHERE mlt.reference_type = 'tax_declaration'
         AND mlt.reference_doc_id IS NOT NULL
         AND td.id IS NULL
       ORDER BY mlt.occurred_at DESC NULLS LAST, mlt.transaction_id DESC
       LIMIT 25
    `,
  },
  {
    id: "stockpile-manifest-reference-missing-manifest",
    severity: "error",
    title: "Stockpile transaction manifest reference is missing",
    description: "Physical stock movement should link back to a real transport manifest.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total, spt.id, spt.manifest_id, spt.permit_id, spt.reference_type, spt.reference_doc_id
        FROM stockpile_transactions spt
        LEFT JOIN transport_manifests tm
          ON tm.id = COALESCE(spt.manifest_id, spt.reference_doc_id)
       WHERE (spt.manifest_id IS NOT NULL OR spt.reference_type = 'transport_manifest')
         AND tm.id IS NULL
       ORDER BY spt.created_at DESC NULLS LAST, spt.id DESC
       LIMIT 25
    `,
  },
  {
    id: "legacy-sales-plan-manual-review",
    severity: "info",
    title: "Legacy approved sales plan held for manual lineage review",
    description: "These imported rows are intentionally excluded from quota consumption until an officer maps or replaces their parent concession/annual-quota lineage.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             id, company_id, tin, year, mineral_type, approval_status, lineage_status, lineage_note
        FROM quota_sales
       WHERE COALESCE(approval_status, 'approved') = 'approved'
         AND quota_plan_id IS NULL
         AND COALESCE(lineage_status, '') IN ('legacy_manual_review', 'legacy_quarantined')
       ORDER BY lineage_reviewed_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC
       LIMIT 25
    `,
  },
  {
    id: "legacy-sales-declaration-manual-review",
    severity: "info",
    title: "Legacy sales declaration held for manual lineage review",
    description: "These legacy/manual declarations are retained for audit but do not consume approved sales-plan quota until business mapping is confirmed.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             id, company_id, mineral_type, volume, approval_status, shipment_id, lineage_status, lineage_note
        FROM sales_declarations
       WHERE COALESCE(approval_status, 'pending_review') <> 'rejected'
         AND sales_plan_id IS NULL
         AND COALESCE(lineage_status, '') IN ('legacy_manual_review', 'legacy_quarantined')
       ORDER BY lineage_reviewed_at DESC NULLS LAST, created_at DESC NULLS LAST, id DESC
       LIMIT 25
    `,
  },
  {
    id: "production-plan-missing-concession",
    severity: "warn",
    title: "Production plan without concession project",
    description: "Phase 11 compliance modules should link production plans to an approved concession project.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             id, company_id, year, mineral_type, planned_volume, approval_status
        FROM production_plans
       WHERE COALESCE(approval_status, 'approved') = 'approved'
         AND concession_project_id IS NULL
       ORDER BY created_at DESC NULLS LAST, id DESC
       LIMIT 25
    `,
  },
  {
    id: "production-actual-missing-lineage",
    severity: "warn",
    title: "Production actual without company or concession lineage",
    description: "Monthly production reports should inherit company/concession lineage from the production plan.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             id, plan_id, company_id, concession_project_id, month, actual_volume, approval_status
        FROM production_actuals
       WHERE COALESCE(approval_status, 'approved') = 'approved'
         AND (company_id IS NULL OR concession_project_id IS NULL)
       ORDER BY recorded_at DESC NULLS LAST, id DESC
       LIMIT 25
    `,
  },
  {
    id: "mineral-quality-missing-concession",
    severity: "warn",
    title: "Mineral quality sample without concession project",
    description: "Mineral quality samples should link to the concession project whose mineral rights and production they verify.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             id, company_id, mineral_type, grade, sample_date, approval_status
        FROM mineral_quality
       WHERE COALESCE(approval_status, 'approved') = 'approved'
         AND concession_project_id IS NULL
       ORDER BY created_at DESC NULLS LAST, id DESC
       LIMIT 25
    `,
  },
  {
    id: "heavy-machinery-missing-concession",
    severity: "warn",
    title: "Heavy machinery asset without concession project",
    description: "Heavy machinery/equipment should link to the concession project where it is declared for use.",
    sql: `
      SELECT COUNT(*) OVER()::int AS total,
             id, company_id, name, asset_type, status, approval_status
        FROM company_machineries
       WHERE COALESCE(approval_status, 'approved') = 'approved'
         AND concession_project_id IS NULL
       ORDER BY created_at DESC NULLS LAST, id DESC
       LIMIT 25
    `,
  },
];

function stripTotal(row: Record<string, unknown>) {
  const { total: _total, ...rest } = row;
  return rest;
}

function formatError(err: unknown): string {
  if (err instanceof Error && err.message.trim()) return err.message;
  return inspect(err, { depth: 3, breakLength: 140 });
}

async function runCheck(check: Check): Promise<CheckResult> {
  try {
    const result = await pool.query(check.sql);
    const total = Number(result.rows[0]?.total ?? 0);
    return {
      id: check.id,
      severity: check.severity,
      title: check.title,
      description: check.description,
      status: total > 0 ? "issues" : "ok",
      total,
      sample: result.rows.map(stripTotal),
    };
  } catch (err) {
    return {
      id: check.id,
      severity: check.severity,
      title: check.title,
      description: check.description,
      status: "skipped",
      total: 0,
      sample: [],
      error: formatError(err),
    };
  }
}

function printText(results: CheckResult[]) {
  const issueCount = results.filter(
    (r) => r.status === "issues" && r.severity !== "info",
  ).length;
  const infoCount = results.filter(
    (r) => r.status === "issues" && r.severity === "info",
  ).length;
  const skippedCount = results.filter((r) => r.status === "skipped").length;
  console.log("# MTS workflow reconciliation");
  console.log(
    `checks=${results.length} actionableIssues=${issueCount} info=${infoCount} skipped=${skippedCount}`,
  );
  console.log("");

  for (const result of results) {
    const marker =
      result.status === "ok" ? "OK" : result.status === "skipped" ? "SKIP" : result.severity.toUpperCase();
    console.log(`## [${marker}] ${result.id}`);
    console.log(result.title);
    console.log(result.description);
    if (result.status === "issues") {
      console.log(`total=${result.total}`);
      console.log(JSON.stringify(result.sample, null, 2));
    }
    if (result.status === "skipped") {
      console.log(`skipped=${result.error}`);
    }
    console.log("");
  }
}

async function main() {
  if (!hasDatabase) {
    console.log("# MTS workflow reconciliation");
    console.log("SKIP: DATABASE_URL is not set, so no live DB can be reconciled.");
    await pool.end();
    return;
  }

  try {
    const client = await pool.connect();
    client.release();
  } catch (err) {
    console.log("# MTS workflow reconciliation");
    console.log("BLOCKED: could not connect to DATABASE_URL, so reconciliation checks did not run.");
    console.log(formatError(err));
    await pool.end();
    process.exitCode = 2;
    return;
  }
  await ensureWorkflowLineageSchema();
  await ensureComplianceWorkflowSchema();

  const json = process.argv.includes("--json");
  const results = await Promise.all(checks.map(runCheck));
  if (json) {
    console.log(JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2));
  } else {
    printText(results);
  }
  await pool.end();

  const allSkipped = results.every((r) => r.status === "skipped");
  const hasErrorIssues = results.some(
    (r) => r.status === "issues" && r.severity === "error",
  );
  process.exitCode = allSkipped ? 2 : hasErrorIssues ? 1 : 0;
}

void main().catch(async (err) => {
  console.error(err);
  await pool.end().catch(() => undefined);
  process.exitCode = 1;
});
