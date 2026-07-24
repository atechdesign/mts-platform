import { db, pool } from "../db";
import { tasksTable } from "../db/schema/tasks";
import { and, desc, eq, ilike, inArray, or, sql } from "drizzle-orm";

export type TaskSource = "manual" | "system:approval" | "system:alert";

interface ListScope {
  ownerEmail?: string;
  source?: TaskSource | "all";
  status?: string;
}

let tasksSchemaReady: Promise<void> | null = null;

async function ensureTasksColumns(): Promise<void> {
  await pool.query(`
    ALTER TABLE tasks
      ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT '(no title)',
      ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'open',
      ADD COLUMN IF NOT EXISTS priority VARCHAR(16) NOT NULL DEFAULT 'normal',
      ADD COLUMN IF NOT EXISTS source VARCHAR(32) NOT NULL DEFAULT 'manual',
      ADD COLUMN IF NOT EXISTS project TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS assignee TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS owner_email VARCHAR(255) DEFAULT '',
      ADD COLUMN IF NOT EXISTS due TIMESTAMP,
      ADD COLUMN IF NOT EXISTS tags JSONB DEFAULT '[]'::jsonb,
      ADD COLUMN IF NOT EXISTS target_url TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS target_label TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS source_module VARCHAR(64) DEFAULT '',
      ADD COLUMN IF NOT EXISTS source_ref_id INTEGER,
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP
  `);
}

async function ensureTasksSchema(): Promise<void> {
  if (!tasksSchemaReady) {
    tasksSchemaReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS tasks (
          id            SERIAL PRIMARY KEY,
          title         TEXT NOT NULL,
          description   TEXT DEFAULT '',
          status        VARCHAR(32) NOT NULL DEFAULT 'open',
          priority      VARCHAR(16) NOT NULL DEFAULT 'normal',
          source        VARCHAR(32) NOT NULL DEFAULT 'manual',
          project       TEXT DEFAULT '',
          assignee      TEXT DEFAULT '',
          owner_email   VARCHAR(255) DEFAULT '',
          due           TIMESTAMP,
          tags          JSONB DEFAULT '[]'::jsonb,
          target_url    TEXT DEFAULT '',
          target_label  TEXT DEFAULT '',
          source_module VARCHAR(64) DEFAULT '',
          source_ref_id INTEGER,
          created_at    TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at    TIMESTAMP NOT NULL DEFAULT NOW(),
          completed_at  TIMESTAMP
        )
      `);
      await ensureTasksColumns();
      await pool.query(
        `CREATE INDEX IF NOT EXISTS idx_tasks_owner ON tasks (owner_email)`,
      );
      await pool.query(
        `CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks (status)`,
      );
      await pool.query(
        `CREATE INDEX IF NOT EXISTS idx_tasks_source ON tasks (source)`,
      );
      await pool.query(`
        CREATE INDEX IF NOT EXISTS idx_tasks_source_ref
          ON tasks (source_module, source_ref_id)
      `);
    })().catch((error) => {
      tasksSchemaReady = null;
      throw error;
    });
  }
  await tasksSchemaReady;
}

function mapRow(r: any) {
  return {
    id: r.id,
    title: r.title || "",
    description: r.description || "",
    status: r.status || "open",
    priority: r.priority || "normal",
    source: r.source || "manual",
    project: r.project || "",
    assignee: r.assignee || "",
    ownerEmail: r.ownerEmail || r.owner_email || "",
    due: r.due ? new Date(r.due).toISOString() : null,
    tags: Array.isArray(r.tags) ? r.tags : [],
    targetUrl: r.targetUrl || r.target_url || "",
    targetLabel: r.targetLabel || r.target_label || "",
    sourceModule: r.sourceModule || r.source_module || "",
    sourceRefId: r.sourceRefId ?? r.source_ref_id ?? null,
    createdAt: r.createdAt ? new Date(r.createdAt).toISOString() : null,
    updatedAt: r.updatedAt ? new Date(r.updatedAt).toISOString() : null,
    completedAt: r.completedAt ? new Date(r.completedAt).toISOString() : null,
  };
}

function pickDate(value: unknown): Date | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  const d = new Date(value as any);
  return Number.isNaN(d.getTime()) ? null : d;
}

export class TasksService {
  static async list(scope: ListScope = {}) {
    await ensureTasksSchema();
    const conds: any[] = [];
    // Owner scoping: when an ownerEmail is supplied, return rows where
    // the user is the owner, OR system-generated rows that aren't
    // claimed by anyone (broadcast). Manual tasks created by other
    // users stay private.
    if (scope.ownerEmail) {
      conds.push(
        or(
          eq(tasksTable.ownerEmail, scope.ownerEmail),
          and(
            eq(tasksTable.ownerEmail, ""),
            inArray(tasksTable.source, ["system:approval", "system:alert"]),
          ),
        ),
      );
    }
    if (scope.source && scope.source !== "all") {
      conds.push(eq(tasksTable.source, scope.source));
    }
    if (scope.status) {
      conds.push(eq(tasksTable.status, scope.status));
    }
    const rows = await db
      .select()
      .from(tasksTable)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(desc(tasksTable.updatedAt));
    return rows.map(mapRow);
  }

  static async create(data: any, ownerEmail?: string) {
    await ensureTasksSchema();
    const due = pickDate(data.due);
    const [created] = await db
      .insert(tasksTable)
      .values({
        title: String(data.title || "").trim() || "(no title)",
        description: String(data.description || ""),
        status: String(data.status || "open"),
        priority: String(data.priority || "normal"),
        source: (data.source as TaskSource) || "manual",
        project: String(data.project || ""),
        assignee: String(data.assignee || ""),
        ownerEmail:
          String(data.ownerEmail || ownerEmail || "")
            .trim()
            .toLowerCase() || "",
        due: due === undefined ? null : due,
        tags: Array.isArray(data.tags) ? data.tags : [],
        targetUrl: String(data.targetUrl || ""),
        targetLabel: String(data.targetLabel || ""),
        sourceModule: String(data.sourceModule || ""),
        sourceRefId:
          typeof data.sourceRefId === "number" ? data.sourceRefId : null,
      })
      .returning();
    return mapRow(created);
  }

  static async update(id: number, data: any) {
    await ensureTasksSchema();
    const existing = await db
      .select()
      .from(tasksTable)
      .where(eq(tasksTable.id, id))
      .limit(1);
    if (!existing.length) {
      throw new Error(`Task #${id} not found`);
    }
    const patch: Record<string, any> = { updatedAt: new Date() };
    if (data.title !== undefined) patch.title = String(data.title);
    if (data.description !== undefined)
      patch.description = String(data.description);
    if (data.status !== undefined) {
      patch.status = String(data.status);
      patch.completedAt = patch.status === "done" ? new Date() : null;
    }
    if (data.priority !== undefined) patch.priority = String(data.priority);
    if (data.source !== undefined) patch.source = String(data.source);
    if (data.project !== undefined) patch.project = String(data.project);
    if (data.assignee !== undefined) patch.assignee = String(data.assignee);
    if (data.ownerEmail !== undefined)
      patch.ownerEmail = String(data.ownerEmail).trim().toLowerCase();
    if (data.due !== undefined) patch.due = pickDate(data.due);
    if (data.tags !== undefined)
      patch.tags = Array.isArray(data.tags) ? data.tags : [];
    if (data.targetUrl !== undefined)
      patch.targetUrl = String(data.targetUrl);
    if (data.targetLabel !== undefined)
      patch.targetLabel = String(data.targetLabel);
    if (data.sourceModule !== undefined)
      patch.sourceModule = String(data.sourceModule);
    if (data.sourceRefId !== undefined)
      patch.sourceRefId =
        typeof data.sourceRefId === "number" ? data.sourceRefId : null;

    await db.update(tasksTable).set(patch).where(eq(tasksTable.id, id));
    const [updated] = await db
      .select()
      .from(tasksTable)
      .where(eq(tasksTable.id, id))
      .limit(1);
    return mapRow(updated);
  }

  static async remove(id: number) {
    await ensureTasksSchema();
    const existing = await db
      .select()
      .from(tasksTable)
      .where(eq(tasksTable.id, id))
      .limit(1);
    if (!existing.length) {
      throw new Error(`Task #${id} not found`);
    }
    await db.delete(tasksTable).where(eq(tasksTable.id, id));
    return { id };
  }

  /**
   * Close auto-tasks that reference the given source record. Called by
   * the SD approval/delete hooks. Idempotent — already-closed tasks
   * stay closed.
   */
  static async closeBySource(sourceModule: string, sourceRefId: number) {
    await ensureTasksSchema();
    const rows = await db
      .select()
      .from(tasksTable)
      .where(
        and(
          eq(tasksTable.sourceModule, sourceModule),
          eq(tasksTable.sourceRefId, sourceRefId),
        ),
      );
    if (!rows.length) return { closed: 0 };
    await db
      .update(tasksTable)
      .set({
        status: "done",
        completedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(tasksTable.sourceModule, sourceModule),
          eq(tasksTable.sourceRefId, sourceRefId),
        ),
      );
    return { closed: rows.length };
  }

  /**
   * Delete tasks tied to a source record. Used when the source row
   * itself is hard-deleted (e.g. SD delete) — there's no longer
   * anything to action so the inbox entry should disappear too.
   */
  static async deleteBySource(sourceModule: string, sourceRefId: number) {
    await ensureTasksSchema();
    await db
      .delete(tasksTable)
      .where(
        and(
          eq(tasksTable.sourceModule, sourceModule),
          eq(tasksTable.sourceRefId, sourceRefId),
        ),
      );
    return { ok: true };
  }
}
