/**
 * One-off migration: harden the `notifications` table.
 *
 *   1. id column must own a sequence so concurrent inserts can't race on
 *      `MAX(id)+1`. If no default exists (or no sequence is wired up via
 *      `pg_get_serial_sequence`), create `notifications_id_seq`, set the
 *      column default to `nextval(...)`, and seed the sequence to
 *      `MAX(id)+1` so subsequent inserts start above any existing row.
 *
 *   2. is_read column must be a real boolean, not text 'true'/'false'.
 *      If it's currently `text`, alter to `boolean USING is_read::boolean`
 *      (Postgres parses 'true' / 'false' correctly), default to false,
 *      and backfill any NULL → false.
 *
 * Idempotent — re-runs are no-ops once the table is in the target shape.
 *
 * Run: tsx --env-file=.env scripts/migrate-notifications-pk-and-bool.ts
 */
import { pool } from "../src/db";

interface ColumnInfo {
  column_name: string;
  data_type: string;
  column_default: string | null;
  is_nullable: string;
}

async function getColumnInfo(
  client: import("pg").PoolClient,
  table: string,
  column: string,
): Promise<ColumnInfo | null> {
  const { rows } = await client.query<ColumnInfo>(
    `SELECT column_name, data_type, column_default, is_nullable
       FROM information_schema.columns
      WHERE table_name = $1 AND column_name = $2
      LIMIT 1`,
    [table, column],
  );
  return rows[0] ?? null;
}

async function getSerialSequence(
  client: import("pg").PoolClient,
  table: string,
  column: string,
): Promise<string | null> {
  const { rows } = await client.query<{ seq: string | null }>(
    `SELECT pg_get_serial_sequence($1, $2) AS seq`,
    [table, column],
  );
  return rows[0]?.seq ?? null;
}

async function tableExists(
  client: import("pg").PoolClient,
  table: string,
): Promise<boolean> {
  const { rows } = await client.query<{ exists: boolean }>(
    `SELECT EXISTS (
       SELECT 1 FROM information_schema.tables
        WHERE table_name = $1
     ) AS "exists"`,
    [table],
  );
  return Boolean(rows[0]?.exists);
}

async function main() {
  const summary: string[] = [];
  const client = await pool.connect();

  try {
    if (!(await tableExists(client, "notifications"))) {
      console.log(
        "[migrate-notifications] notifications table does not exist — nothing to do.",
      );
      return;
    }

    await client.query("BEGIN");

    // ── 1. id column: ensure sequence + default ───────────────────────
    const idCol = await getColumnInfo(client, "notifications", "id");
    if (!idCol) {
      throw new Error("notifications.id column not found");
    }

    const existingSeq = await getSerialSequence(client, "notifications", "id");
    const hasDefault = idCol.column_default != null;

    if (existingSeq && hasDefault) {
      summary.push(
        `id: already auto-assigned via sequence ${existingSeq} (default=${idCol.column_default}) — skipped`,
      );
    } else {
      // Create a dedicated sequence if one isn't already owned by the column.
      // We use IF NOT EXISTS so re-running after a partial failure is safe.
      const seqName = existingSeq ?? "notifications_id_seq";
      if (!existingSeq) {
        await client.query(`CREATE SEQUENCE IF NOT EXISTS ${seqName}`);
        await client.query(
          `ALTER SEQUENCE ${seqName} OWNED BY notifications.id`,
        );
        summary.push(`id: created sequence ${seqName} owned by notifications.id`);
      }

      if (!hasDefault) {
        await client.query(
          `ALTER TABLE notifications
             ALTER COLUMN id SET DEFAULT nextval('${seqName}'::regclass)`,
        );
        summary.push(`id: set default to nextval('${seqName}')`);
      }

      // Reset the sequence to MAX(id)+1 so the next insert won't collide
      // with any existing row (covers the case where rows were inserted
      // historically with explicit ids).
      const { rows: maxRows } = await client.query<{ next_val: string }>(
        `SELECT COALESCE(MAX(id), 0) + 1 AS next_val FROM notifications`,
      );
      const nextVal = Number(maxRows[0]?.next_val ?? 1);
      // setval(..., is_called=false) means the NEXT call to nextval() returns
      // exactly `nextVal`. This is the right behaviour after a bulk import.
      await client.query(`SELECT setval($1, $2, false)`, [seqName, nextVal]);
      summary.push(`id: sequence reset so next nextval() = ${nextVal}`);
    }

    // ── 2. is_read column: ensure boolean ─────────────────────────────
    const isReadCol = await getColumnInfo(client, "notifications", "is_read");
    if (!isReadCol) {
      // If the column is missing entirely, add it as boolean.
      await client.query(
        `ALTER TABLE notifications
           ADD COLUMN is_read boolean NOT NULL DEFAULT false`,
      );
      summary.push("is_read: column was missing — added as boolean DEFAULT false");
    } else if (isReadCol.data_type === "boolean") {
      // Already the right shape. Make sure NULLs don't slip in via stray
      // INSERTs that omit the column — set a default if there isn't one.
      if (isReadCol.column_default == null) {
        await client.query(
          `ALTER TABLE notifications
             ALTER COLUMN is_read SET DEFAULT false`,
        );
        summary.push("is_read: was boolean but had no default — set default false");
      } else {
        summary.push(
          `is_read: already boolean (default=${isReadCol.column_default}) — skipped`,
        );
      }
      // Backfill any NULLs so the column can be safely read as boolean.
      const { rowCount: nulled } = await client.query(
        `UPDATE notifications SET is_read = false WHERE is_read IS NULL`,
      );
      if (nulled && nulled > 0) {
        summary.push(`is_read: backfilled ${nulled} NULL → false`);
      }
    } else {
      // text / varchar → boolean. Postgres' boolean parser accepts
      // 'true'/'false'/'t'/'f'/'yes'/'no'/'1'/'0' so the cast is safe for
      // the values the existing code wrote ('true' / 'false').
      // Backfill NULLs and any garbage values to 'false' before the cast
      // so the column-level change can never abort mid-flight.
      await client.query(
        `UPDATE notifications
            SET is_read = 'false'
          WHERE is_read IS NULL
             OR lower(is_read) NOT IN ('true','false','t','f','yes','no','1','0')`,
      );
      await client.query(
        `ALTER TABLE notifications
           ALTER COLUMN is_read DROP DEFAULT,
           ALTER COLUMN is_read TYPE boolean USING is_read::boolean,
           ALTER COLUMN is_read SET DEFAULT false`,
      );
      summary.push(
        `is_read: altered ${isReadCol.data_type} → boolean (USING is_read::boolean), default false`,
      );
    }

    await client.query("COMMIT");

    console.log("[migrate-notifications-pk-and-bool] OK");
    for (const line of summary) {
      console.log("  -", line);
    }
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error("[migrate-notifications-pk-and-bool] FAILED:", e);
  process.exit(1);
});
