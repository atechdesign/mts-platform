import "dotenv/config";
import { inspect } from "node:util";
import { hasDatabase, pool } from "../src/db";
import { ensureWorkflowLineageSchema } from "../src/lib/workflow-schema";

type StepResult = {
  step: string;
  changed: number;
  note?: string;
};

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

function formatError(err: unknown): string {
  if (err instanceof Error && err.message.trim()) return err.message;
  return inspect(err, { depth: 3, breakLength: 140 });
}

async function count(client: Awaited<ReturnType<typeof pool.connect>>, sql: string) {
  const { rows } = await client.query(sql);
  return Number(rows[0]?.count ?? 0);
}

async function main() {
  const apply = hasFlag("--apply");
  const json = hasFlag("--json");
  const createMissingAnnual = hasFlag("--create-missing-annual");
  const linkSalesDeclarations = hasFlag("--link-sales-declarations");
  const quarantineUnmatchedLegacy = hasFlag("--quarantine-unmatched-legacy");

  if (!hasDatabase) {
    console.log("SKIP: DATABASE_URL is not set.");
    return;
  }

  let client: Awaited<ReturnType<typeof pool.connect>>;
  try {
    client = await pool.connect();
  } catch (err) {
    console.log("BLOCKED: could not connect to DATABASE_URL.");
    console.log(formatError(err));
    process.exitCode = 2;
    return;
  }

  const results: StepResult[] = [];
  try {
    await ensureWorkflowLineageSchema();
    await client.query("BEGIN");

    const planUpdate = await client.query(`
      UPDATE quota_plans
         SET source_year = COALESCE(source_year, year),
             half = COALESCE(half, 'full'),
             quantity_consumed = COALESCE(quantity_consumed, 0),
             quantity_remaining = COALESCE(quantity_remaining, plan_amount),
             status = COALESCE(status, 'active')
       WHERE source_year IS NULL
          OR half IS NULL
          OR quantity_consumed IS NULL
          OR quantity_remaining IS NULL
          OR status IS NULL
    `);
    results.push({
      step: "quota_plans_baseline_lineage",
      changed: planUpdate.rowCount ?? 0,
    });

    const linkSales = await client.query(`
      WITH candidate AS (
        SELECT DISTINCT ON (qs.id)
               qs.id AS sale_id,
               qp.id AS plan_id,
               qp.concession_project_id
          FROM quota_sales qs
          JOIN quota_plans qp
            ON qp.tin = qs.tin
           AND qp.year = qs.year
           AND lower(trim(COALESCE(qp.mineral_type, ''))) =
               lower(trim(COALESCE(qs.mineral_type, '')))
         WHERE qs.quota_plan_id IS NULL
           AND COALESCE(qs.approval_status, 'approved') = 'approved'
           AND COALESCE(qp.approval_status, 'approved') = 'approved'
           AND COALESCE(qp.status, 'active') IN ('active', 'exhausted')
         ORDER BY qs.id, qp.id
      )
      UPDATE quota_sales qs
         SET quota_plan_id = candidate.plan_id,
             concession_project_id = COALESCE(qs.concession_project_id, candidate.concession_project_id)
        FROM candidate
       WHERE qs.id = candidate.sale_id
       RETURNING qs.id, qs.quota_plan_id
    `);
    results.push({
      step: "quota_sales_link_to_annual_quota",
      changed: linkSales.rowCount ?? 0,
      note: "Matches by tin + year + exact normalized mineral name, approved active/exhausted parent only.",
    });

    const missingAnnualGroups = await client.query(`
      WITH missing_sales AS (
        SELECT qs.id AS sale_id,
               qs.company_id,
               qs.tin,
               qs.company_name,
               qs.year,
               qs.mineral_type,
               qs.unit,
               COALESCE(qs.qty_total::numeric, 0) AS qty_total
          FROM quota_sales qs
         WHERE qs.quota_plan_id IS NULL
           AND COALESCE(qs.approval_status, 'approved') = 'approved'
      ),
      concession_candidates AS (
        SELECT ms.sale_id,
               cp.id AS concession_project_id
          FROM missing_sales ms
          JOIN concession_projects cp
            ON (cp.company_id = ms.company_id OR cp.tin = ms.tin)
           AND COALESCE(cp.approval_status, 'approved') = 'approved'
         WHERE lower(trim(COALESCE(cp.mineral_type, ''))) =
               lower(trim(COALESCE(ms.mineral_type, '')))
            OR EXISTS (
              SELECT 1
                FROM jsonb_array_elements_text(COALESCE(cp.minerals_allowed, '[]'::jsonb)) AS m(value)
               WHERE lower(trim(m.value)) = lower(trim(COALESCE(ms.mineral_type, '')))
            )
      ),
      unique_concession AS (
        SELECT sale_id,
               MIN(concession_project_id) AS concession_project_id,
               COUNT(*)::int AS candidate_count
          FROM concession_candidates
         GROUP BY sale_id
      )
      SELECT ms.company_id,
             ms.tin,
             ms.company_name,
             ms.year,
             ms.mineral_type,
             COALESCE(ms.unit, 'ກຼາມ') AS unit,
             uc.concession_project_id,
             SUM(ms.qty_total) AS plan_amount,
             ARRAY_AGG(ms.sale_id ORDER BY ms.sale_id) AS sale_ids
        FROM missing_sales ms
        JOIN unique_concession uc ON uc.sale_id = ms.sale_id
       WHERE uc.candidate_count = 1
       GROUP BY ms.company_id, ms.tin, ms.company_name, ms.year, ms.mineral_type, COALESCE(ms.unit, 'ກຼາມ'), uc.concession_project_id
       ORDER BY ms.year, ms.tin, ms.mineral_type
    `);
    results.push({
      step: "missing_annual_quota_parent_groups",
      changed: missingAnnualGroups.rowCount ?? 0,
      note: createMissingAnnual
        ? "Will create approved exhausted parent annual quotas for these exact concession matches."
        : "Dry-run only. Add --create-missing-annual --apply to write these legacy parents.",
    });

    let createdAnnualQuotaCount = 0;
    let linkedCreatedAnnualSalesCount = 0;
    if (createMissingAnnual) {
      for (const group of missingAnnualGroups.rows) {
        const saleIds = Array.isArray(group.sale_ids)
          ? group.sale_ids.map((id: unknown) => Number(id)).filter(Number.isFinite)
          : [];
        if (saleIds.length === 0) continue;

        const inserted = await client.query(
          `
          INSERT INTO quota_plans
            (company_id, tin, company_name, year, mineral_type, unit,
             plan_amount, concession_project_id, source_year, half,
             quantity_consumed, quantity_remaining, status, approval_status, note)
          VALUES
            ($1, $2, $3, $4, $5, $6,
             $7, $8, $4, 'full',
             $7, 0, 'exhausted', 'approved',
             'Backfilled parent annual quota from legacy approved sales plan(s)')
          RETURNING id
          `,
          [
            group.company_id,
            group.tin,
            group.company_name,
            group.year,
            group.mineral_type,
            group.unit,
            group.plan_amount,
            group.concession_project_id,
          ],
        );
        const quotaPlanId = Number(inserted.rows[0]?.id);
        if (!Number.isFinite(quotaPlanId)) continue;

        const linked = await client.query(
          `
          UPDATE quota_sales
             SET quota_plan_id = $1,
                 concession_project_id = COALESCE(concession_project_id, $2)
           WHERE id = ANY($3::int[])
             AND quota_plan_id IS NULL
          `,
          [quotaPlanId, group.concession_project_id, saleIds],
        );
        createdAnnualQuotaCount += 1;
        linkedCreatedAnnualSalesCount += linked.rowCount ?? 0;
      }
    }
    results.push({
      step: "created_missing_annual_quota_parents",
      changed: createdAnnualQuotaCount,
      note: createMissingAnnual
        ? `Linked ${linkedCreatedAnnualSalesCount} approved legacy sales plan(s).`
        : "Skipped. Requires --create-missing-annual.",
    });

    const balanceUpdate = await client.query(`
      WITH consumed AS (
        SELECT quota_plan_id,
               COALESCE(SUM(qty_total::numeric), 0) AS total
          FROM quota_sales
         WHERE quota_plan_id IS NOT NULL
           AND COALESCE(approval_status, 'approved') = 'approved'
         GROUP BY quota_plan_id
      )
      UPDATE quota_plans qp
         SET quantity_consumed = COALESCE(consumed.total, 0),
             quantity_remaining = (
               COALESCE(qp.plan_amount::numeric, 0) - COALESCE(consumed.total, 0)
             ),
             status = CASE
               WHEN COALESCE(qp.plan_amount::numeric, 0) > 0
                AND COALESCE(consumed.total, 0) >= COALESCE(qp.plan_amount::numeric, 0)
               THEN 'exhausted'
               WHEN COALESCE(qp.status, 'active') = 'exhausted'
                AND COALESCE(consumed.total, 0) < COALESCE(qp.plan_amount::numeric, 0)
               THEN 'active'
               ELSE COALESCE(qp.status, 'active')
             END
        FROM consumed
       WHERE qp.id = consumed.quota_plan_id
    `);
    results.push({
      step: "quota_plan_recompute_approved_sales_balance",
      changed: balanceUpdate.rowCount ?? 0,
      note: "Uses approved quota_sales only.",
    });

    const remainingSalesPlans = await count(
      client,
      `
        SELECT COUNT(*)::int AS count
          FROM quota_sales
         WHERE COALESCE(approval_status, 'approved') = 'approved'
           AND quota_plan_id IS NULL
           AND COALESCE(lineage_status, '') NOT IN ('legacy_manual_review', 'legacy_quarantined')
      `,
    );
    results.push({
      step: "remaining_approved_sales_plans_without_parent",
      changed: remainingSalesPlans,
      note: "Unreviewed rows left here need manual mapping because no exact approved annual-quota match exists.",
    });

    const unmatchedSales = await client.query(`
      SELECT qs.id,
             qs.company_id,
             qs.tin,
             qs.company_name,
             qs.year,
             qs.mineral_type,
             COUNT(cp.id)::int AS approved_company_concessions,
             json_agg(
               json_build_object(
                 'id', cp.id,
                 'mineral_type', cp.mineral_type,
                 'minerals_allowed', cp.minerals_allowed
               )
             ) FILTER (WHERE cp.id IS NOT NULL) AS concessions
        FROM quota_sales qs
        LEFT JOIN concession_projects cp
          ON (cp.company_id = qs.company_id OR cp.tin = qs.tin)
         AND COALESCE(cp.approval_status, 'approved') = 'approved'
       WHERE COALESCE(qs.approval_status, 'approved') = 'approved'
         AND qs.quota_plan_id IS NULL
       GROUP BY qs.id, qs.company_id, qs.tin, qs.company_name, qs.year, qs.mineral_type
      ORDER BY qs.id DESC
      LIMIT 25
    `);

    let quarantinedSalesPlanCount = 0;
    if (quarantineUnmatchedLegacy) {
      const quarantined = await client.query(`
        UPDATE quota_sales
           SET lineage_status = 'legacy_manual_review',
               lineage_note = COALESCE(
                 NULLIF(lineage_note, ''),
                 'Legacy approved sales plan retained for audit; no exact approved concession/annual-quota parent was found. Map manually before consuming quota.'
               ),
               lineage_reviewed_at = now()
         WHERE COALESCE(approval_status, 'approved') = 'approved'
           AND quota_plan_id IS NULL
           AND COALESCE(lineage_status, '') NOT IN ('legacy_manual_review', 'legacy_quarantined')
      `);
      quarantinedSalesPlanCount = quarantined.rowCount ?? 0;
    }
    results.push({
      step: "marked_unmatched_sales_plans_for_manual_review",
      changed: quarantinedSalesPlanCount,
      note: quarantineUnmatchedLegacy
        ? "Marked remaining unmatched legacy sales plans as manual-review only; no quota lineage was fabricated."
        : "Skipped. Requires --quarantine-unmatched-legacy.",
    });

    const sdCandidates = await client.query(`
      WITH matches AS (
        SELECT sd.id AS sales_declaration_id,
               sd.company_id,
               sd.mineral_type,
               sd.volume::numeric AS volume,
               sd.shipment_id,
               qs.id AS sales_plan_id,
               qs.quota_plan_id,
               qs.concession_project_id,
               qs.qty_total::numeric AS sales_plan_qty,
               COUNT(qs.id) OVER (PARTITION BY sd.id)::int AS matching_sales_plans
          FROM sales_declarations sd
          JOIN quota_sales qs
            ON qs.company_id = sd.company_id
           AND lower(trim(COALESCE(qs.mineral_type, ''))) =
               lower(trim(COALESCE(sd.mineral_type, '')))
           AND COALESCE(qs.approval_status, 'approved') = 'approved'
           AND qs.quota_plan_id IS NOT NULL
           AND qs.year = EXTRACT(YEAR FROM COALESCE(sd.sale_date, sd.created_at))::int
         WHERE COALESCE(sd.approval_status, 'pending_review') <> 'rejected'
           AND sd.sales_plan_id IS NULL
      ),
      usage AS (
        SELECT sales_plan_id,
               COALESCE(SUM(volume::numeric), 0) AS used
          FROM sales_declarations
         WHERE sales_plan_id IS NOT NULL
           AND COALESCE(approval_status, 'pending_review') <> 'rejected'
         GROUP BY sales_plan_id
      )
      SELECT m.*,
             COALESCE(u.used, 0) AS already_declared,
             (m.sales_plan_qty - COALESCE(u.used, 0)) AS remaining_before_link
        FROM matches m
        LEFT JOIN usage u ON u.sales_plan_id = m.sales_plan_id
       WHERE m.matching_sales_plans = 1
         AND COALESCE(u.used, 0) + m.volume <= m.sales_plan_qty
       ORDER BY m.sales_declaration_id DESC
       LIMIT 50
    `);
    results.push({
      step: "sales_declaration_manual_link_candidates",
      changed: sdCandidates.rowCount ?? 0,
      note: linkSalesDeclarations
        ? "Will link unambiguous declarations to their single approved sales plan when capacity allows."
        : "Dry-run only. Add --link-sales-declarations --apply to write these links.",
    });

    let linkedSalesDeclarationCount = 0;
    if (linkSalesDeclarations) {
      for (const row of sdCandidates.rows) {
        const updated = await client.query(
          `
          UPDATE sales_declarations
             SET sales_plan_id = $1,
                 annual_quota_id = $2,
                 concession_project_id = $3
           WHERE id = $4
             AND sales_plan_id IS NULL
          `,
          [
            row.sales_plan_id,
            row.quota_plan_id,
            row.concession_project_id,
            row.sales_declaration_id,
          ],
        );
        linkedSalesDeclarationCount += updated.rowCount ?? 0;
      }
    }
    results.push({
      step: "linked_unambiguous_sales_declarations",
      changed: linkedSalesDeclarationCount,
      note: linkSalesDeclarations
        ? "Linked only records with exactly one approved sales-plan match and enough remaining capacity."
        : "Skipped. Requires --link-sales-declarations.",
    });

    let quarantinedSalesDeclarationCount = 0;
    if (quarantineUnmatchedLegacy) {
      const quarantined = await client.query(`
        UPDATE sales_declarations
           SET lineage_status = 'legacy_manual_review',
               lineage_note = COALESCE(
                 NULLIF(lineage_note, ''),
                 'Legacy/manual sales declaration retained for audit; not linked to a sales plan until business confirms the intended parent.'
               ),
               lineage_reviewed_at = now()
         WHERE COALESCE(approval_status, 'pending_review') <> 'rejected'
           AND sales_plan_id IS NULL
           AND COALESCE(lineage_status, '') NOT IN ('legacy_manual_review', 'legacy_quarantined')
      `);
      quarantinedSalesDeclarationCount = quarantined.rowCount ?? 0;
    }
    results.push({
      step: "marked_unmatched_sales_declarations_for_manual_review",
      changed: quarantinedSalesDeclarationCount,
      note: quarantineUnmatchedLegacy
        ? "Marked remaining legacy/manual declarations as manual-review only; no sales-plan quota was consumed."
        : "Skipped. Requires --quarantine-unmatched-legacy.",
    });

    if (apply) {
      await client.query("COMMIT");
    } else {
      await client.query("ROLLBACK");
    }

    const output = {
      mode: apply ? "apply" : "dry-run",
      createMissingAnnual,
      linkSalesDeclarations,
      quarantineUnmatchedLegacy,
      generatedAt: new Date().toISOString(),
      results,
      missingAnnualQuotaParentGroups: missingAnnualGroups.rows,
      remainingUnmatchedSalesPlans: unmatchedSales.rows,
      salesDeclarationCandidates: sdCandidates.rows,
    };

    if (json) {
      console.log(JSON.stringify(output, null, 2));
    } else {
      console.log(`# Workflow lineage backfill (${output.mode})`);
      for (const result of results) {
        console.log(`- ${result.step}: ${result.changed}${result.note ? ` — ${result.note}` : ""}`);
      }
      if (missingAnnualGroups.rows.length > 0) {
        console.log("\nMissing annual quota parent groups (exact approved concession match):");
        console.log(JSON.stringify(missingAnnualGroups.rows, null, 2));
      }
      if (unmatchedSales.rows.length > 0) {
        console.log("\nRemaining unmatched approved sales plans (manual mapping required):");
        console.log(JSON.stringify(unmatchedSales.rows, null, 2));
      }
      if (sdCandidates.rows.length > 0) {
        console.log("\nSales declaration candidates (manual review only):");
        console.log(JSON.stringify(sdCandidates.rows, null, 2));
      }
      if (!apply) {
        console.log("\nNo data was changed. Re-run with --apply to write the selected lineage/backfill actions.");
      }
    }
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    console.error("FAILED:", formatError(err));
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

void main();
