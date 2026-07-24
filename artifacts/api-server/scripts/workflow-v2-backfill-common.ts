import "dotenv/config";
import { randomUUID } from "node:crypto";
import { inspect } from "node:util";
import { hasDatabase, pool } from "../src/db";
import { ensureWorkflowRuntimeSchema } from "../src/lib/workflow-runtime-schema";

type ColumnRequirement = {
  table: string;
  column: string;
};

export type BackfillCheck = {
  id: string;
  title: string;
  description: string;
  requiredTables?: string[];
  requiredColumns?: ColumnRequirement[];
  countSql: string;
  sampleSql?: string;
  applySql?: string;
  applyNote?: string;
};

export type BackfillConfig = {
  flow: string;
  title: string;
  warnings?: string[];
  checks: BackfillCheck[];
};

type CheckResult = {
  id: string;
  title: string;
  description: string;
  status: "ok" | "issues" | "skipped";
  count: number;
  sample: Record<string, unknown>[];
  applied: number;
  skippedReason?: string;
  applyNote?: string;
};

function hasFlag(flag: string): boolean {
  return process.argv.includes(flag);
}

function argValue(prefix: string): string | null {
  const item = process.argv.find((arg) => arg.startsWith(prefix));
  return item ? item.slice(prefix.length) : null;
}

function formatError(err: unknown): string {
  if (err instanceof Error && err.message.trim()) return err.message;
  return inspect(err, { depth: 3, breakLength: 140 });
}

async function tableExists(client: Awaited<ReturnType<typeof pool.connect>>, table: string): Promise<boolean> {
  const { rows } = await client.query(`SELECT to_regclass($1) IS NOT NULL AS exists`, [`public.${table}`]);
  return Boolean(rows[0]?.exists);
}

async function columnExists(
  client: Awaited<ReturnType<typeof pool.connect>>,
  requirement: ColumnRequirement,
): Promise<boolean> {
  const { rows } = await client.query(
    `SELECT EXISTS (
       SELECT 1
         FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = $1
          AND column_name = $2
     ) AS exists`,
    [requirement.table, requirement.column],
  );
  return Boolean(rows[0]?.exists);
}

async function missingRequirement(
  client: Awaited<ReturnType<typeof pool.connect>>,
  check: BackfillCheck,
): Promise<string | null> {
  for (const table of check.requiredTables ?? []) {
    if (!(await tableExists(client, table))) return `missing table ${table}`;
  }
  for (const requirement of check.requiredColumns ?? []) {
    if (!(await columnExists(client, requirement))) {
      return `missing column ${requirement.table}.${requirement.column}`;
    }
  }
  return null;
}

async function queryCount(client: Awaited<ReturnType<typeof pool.connect>>, sql: string): Promise<number> {
  const { rows } = await client.query(sql);
  const first = rows[0] ?? {};
  return Number(first.count ?? first.total ?? 0);
}

async function querySample(
  client: Awaited<ReturnType<typeof pool.connect>>,
  sql: string | undefined,
): Promise<Record<string, unknown>[]> {
  if (!sql) return [];
  const { rows } = await client.query(sql);
  return rows;
}

async function writeCheckpoint(
  runId: string,
  config: BackfillConfig,
  mode: "dry-run" | "apply",
  results: CheckResult[],
): Promise<void> {
  await ensureWorkflowRuntimeSchema();
  await pool.query(
    `INSERT INTO workflow_events
       (aggregate_type, aggregate_id, event_type, actor_type, actor_role, comment, metadata, idempotency_key)
     VALUES
       ('workflow_v2_backfill', $1, $2, 'script', 'workflow_v2_backfill',
        $3, $4::jsonb, $5)
     ON CONFLICT (idempotency_key) DO NOTHING`,
    [
      runId,
      `workflow_v2_backfill.${config.flow}.${mode}`,
      `${config.title} ${mode}`,
      JSON.stringify({
        flow: config.flow,
        mode,
        generatedAt: new Date().toISOString(),
        counts: results.map((result) => ({
          id: result.id,
          status: result.status,
          count: result.count,
          applied: result.applied,
          skippedReason: result.skippedReason,
        })),
      }),
      `workflow-v2-backfill:${config.flow}:${mode}:${runId}`,
    ],
  );
}

export async function runBackfill(config: BackfillConfig): Promise<void> {
  const apply = hasFlag("--apply");
  const json = hasFlag("--json");
  const runId = argValue("--run-id=") ?? randomUUID();
  const mode = apply ? "apply" : "dry-run";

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

  const results: CheckResult[] = [];
  try {
    await client.query("BEGIN");
    for (const check of config.checks) {
      const skippedReason = await missingRequirement(client, check);
      if (skippedReason) {
        results.push({
          id: check.id,
          title: check.title,
          description: check.description,
          status: "skipped",
          count: 0,
          sample: [],
          applied: 0,
          skippedReason,
          applyNote: check.applyNote,
        });
        continue;
      }

      const count = await queryCount(client, check.countSql);
      const sample = await querySample(client, check.sampleSql);
      let applied = 0;
      if (apply && check.applySql) {
        const result = await client.query(check.applySql);
        applied = Array.isArray(result)
          ? result.reduce((sum, item) => sum + (item.rowCount ?? 0), 0)
          : result.rowCount ?? 0;
      }
      results.push({
        id: check.id,
        title: check.title,
        description: check.description,
        status: count > 0 ? "issues" : "ok",
        count,
        sample,
        applied,
        applyNote: check.applyNote,
      });
    }

    if (apply) {
      await writeCheckpoint(runId, config, mode, results);
      await client.query("COMMIT");
    } else {
      await client.query("ROLLBACK");
    }

    const output = {
      runId,
      mode,
      flow: config.flow,
      title: config.title,
      generatedAt: new Date().toISOString(),
      warnings: config.warnings ?? [],
      results,
    };

    if (json) {
      console.log(JSON.stringify(output, null, 2));
    } else {
      console.log(`# ${config.title} (${mode})`);
      console.log(`run_id: ${runId}`);
      for (const warning of config.warnings ?? []) console.log(`WARNING: ${warning}`);
      for (const result of results) {
        const status = result.status === "skipped" ? "SKIP" : result.count > 0 ? "REVIEW" : "OK";
        const applied = apply ? `, applied=${result.applied}` : "";
        const reason = result.skippedReason ? ` — ${result.skippedReason}` : "";
        console.log(`- [${status}] ${result.id}: count=${result.count}${applied}${reason}`);
        if (result.applyNote) console.log(`  apply: ${result.applyNote}`);
        if (result.sample.length > 0) console.log(`  sample: ${JSON.stringify(result.sample)}`);
      }
      if (!apply) console.log("No data was changed. Re-run with --apply to write checkpoint/apply actions.");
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
