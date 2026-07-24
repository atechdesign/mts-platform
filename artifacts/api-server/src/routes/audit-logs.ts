import { Router } from "express";
import { db, pool } from "../db";
import { auditLogsTable } from "../db";
import { eq, and, gte, lte, desc, sql } from "drizzle-orm";
import { requireAuth } from "../middlewares/require-auth";
import { requireRole } from "../middlewares/require-role";
import { cache } from "../lib/cache";

const router = Router();

// Cache key + TTL for the audit-log stats aggregation. The stats query
// runs four SQL aggregates against audit_logs (total / today /
// by_action / by_module) and is invalidated by writeAuditLog() on
// every insert, so a 60s TTL only matters as a backstop against missed
// invalidations.
const AUDIT_STATS_CACHE_KEY = "audit-logs:stats:v1";
const AUDIT_STATS_CACHE_TAG = "audit-logs-stats";
const AUDIT_STATS_TTL_SECONDS = 60;

type AuditStats = {
  total: number;
  today: number;
  by_action: Record<string, number>;
  by_module: Record<string, number>;
};

async function computeAuditStats(): Promise<AuditStats> {
  // Four cheap aggregates against audit_logs — replace the previous
  // "SELECT * LIMIT 5000 + JS reduce" which transferred 5k rows per
  // request and capped accuracy at 5k events.
  const [totalRes, todayRes, byActionRes, byModuleRes] = await Promise.all([
    pool.query<{ count: string }>(
      `SELECT COUNT(*)::bigint AS count FROM audit_logs`,
    ),
    pool.query<{ count: string }>(
      `SELECT COUNT(*)::bigint AS count
         FROM audit_logs
        WHERE created_at::date = CURRENT_DATE`,
    ),
    pool.query<{ action: string; count: string }>(
      `SELECT action, COUNT(*)::bigint AS count
         FROM audit_logs
        GROUP BY action`,
    ),
    pool.query<{ module_name: string; count: string }>(
      `SELECT module_name, COUNT(*)::bigint AS count
         FROM audit_logs
        WHERE module_name IS NOT NULL AND module_name <> ''
        GROUP BY module_name`,
    ),
  ]);

  const by_action: Record<string, number> = {};
  for (const r of byActionRes.rows) by_action[r.action] = Number(r.count);
  const by_module: Record<string, number> = {};
  for (const r of byModuleRes.rows)
    by_module[r.module_name] = Number(r.count);

  return {
    total: Number(totalRes.rows[0]?.count ?? 0),
    today: Number(todayRes.rows[0]?.count ?? 0),
    by_action,
    by_module,
  };
}

async function getAuditStats(): Promise<AuditStats> {
  return cache.getOrSet(AUDIT_STATS_CACHE_KEY, computeAuditStats, {
    tags: [AUDIT_STATS_CACHE_TAG],
    ttl: AUDIT_STATS_TTL_SECONDS,
  });
}

// Audit log endpoints apply requireAuth + requireRole(["super_admin",
// "admin"]) inline per-route (NOT via router.use). Inline gating is
// required because this router is mounted without a path prefix in
// routes/index.ts — a router-level gate would 403 unrelated downstream
// endpoints that fall through to this point in the chain. Writing audit
// entries from outside is no longer allowed — internal callers must use
// `writeAuditLog()` directly.

export interface AuditLogEntry {
  id: number;
  userId: string;
  userName: string;
  action: string;
  moduleName: string;
  moduleLabel: string;
  recordId: string;
  fieldName: string;
  oldValue: string;
  newValue: string;
  ipAddress: string;
  createdAt: Date;
}

function fromDb(row: Record<string, any>): Record<string, any> {
  // `db.select().from(auditLogsTable)` returns rows keyed by Drizzle's
  // TypeScript field names (camelCase), not the underlying snake_case
  // column names. Read camelCase here; emit snake_case + an explicit
  // `timestamp` field to match what the admin-v3 frontend expects.
  const createdAt = row.createdAt;
  const ts =
    createdAt instanceof Date
      ? createdAt.toISOString()
      : typeof createdAt === "string"
        ? createdAt
        : null;
  return {
    id: row.id,
    user_id: row.userId,
    user_name: row.userName,
    action: row.action,
    module_name: row.moduleName,
    module_label: row.moduleLabel,
    record_id: row.recordId,
    field_name: row.fieldName,
    old_value: row.oldValue,
    new_value: row.newValue,
    ip_address: row.ipAddress,
    timestamp: ts,
    createdAt: ts,
  };
}

export async function writeAuditLog(
  entry: Omit<AuditLogEntry, "id" | "createdAt" | "ipAddress"> & {
    ipAddress?: string;
  },
  ip: string,
): Promise<void> {
  try {
    await db.insert(auditLogsTable).values({
      userId: entry.userId,
      userName: entry.userName,
      action: entry.action,
      moduleName: entry.moduleName,
      moduleLabel: entry.moduleLabel || "",
      recordId: entry.recordId || "",
      fieldName: entry.fieldName || "",
      oldValue: entry.oldValue || "",
      newValue: entry.newValue || "",
      ipAddress: ip || entry.ipAddress || "0.0.0.0",
    });
    // Invalidate the cached stats so the next GET sees this row in the
    // aggregates. Fire-and-forget — never let cache failure block the
    // calling write path.
    void cache.invalidate(AUDIT_STATS_CACHE_TAG).catch(() => {});
  } catch (err) {
    console.warn("[audit-logs] writeAuditLog failed:", err);
  }
}

router.get("/audit-logs", requireAuth, requireRole(["super_admin", "admin"]), async (req, res) => {
  try {
    const {
      user_name,
      date_from,
      date_to,
      module_name,
      action,
      page = "1",
      limit = "20",
    } = req.query as Record<string, string>;

    // Build WHERE conditions
    const conditions = [];
    if (user_name?.trim()) {
      const q = `%${user_name.trim().toLowerCase()}%`;
      conditions.push(
        sql`LOWER(${auditLogsTable.userName}) LIKE ${q} OR LOWER(${auditLogsTable.userId}) LIKE ${q}`,
      );
    }
    if (module_name?.trim() && module_name !== "all") {
      conditions.push(eq(auditLogsTable.moduleName, module_name.trim()));
    }
    if (action?.trim() && action !== "all") {
      conditions.push(eq(auditLogsTable.action, action.trim()));
    }
    if (date_from?.trim()) {
      conditions.push(
        gte(auditLogsTable.createdAt, new Date(date_from.trim())),
      );
    }
    if (date_to?.trim()) {
      const endDate =
        date_to.trim().length === 10
          ? new Date(date_to.trim() + "T23:59:59Z")
          : new Date(date_to.trim());
      conditions.push(lte(auditLogsTable.createdAt, endDate));
    }

    const pageNum = Math.max(1, parseInt(page) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(limit) || 20));
    const offset = (pageNum - 1) * pageSize;

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    // Get paginated items
    const items = await db
      .select()
      .from(auditLogsTable)
      .where(whereClause)
      .orderBy(desc(auditLogsTable.createdAt))
      .limit(pageSize)
      .offset(offset);

    // Get total count (still scoped to the caller's WHERE clause —
    // this is the count of items matching the current filter, not the
    // global total which lives in `stats.total`).
    const countResult = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(auditLogsTable)
      .where(whereClause);
    const total = countResult[0]?.count ?? 0;

    // Global stats — cheap SQL aggregates, cached for 60s and invalidated
    // by writeAuditLog() on every insert. Previously this transferred the
    // most recent 5000 rows on every request and computed counts in JS.
    const stats = await getAuditStats();

    res.json({
      items: items.map(fromDb),
      total,
      page: pageNum,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
      stats,
    });
  } catch (e: any) {
    console.error("[audit-logs] GET /audit-logs failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// NOTE: `POST /audit-logs` used to exist but allowed unauthenticated
// clients to forge audit entries. It has been removed — internal callers
// must use the `writeAuditLog()` helper above instead.

export default router;
