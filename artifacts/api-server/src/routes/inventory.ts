import { Router } from "express";
import { pool } from "../db";
import { requireAuth } from "../middlewares/require-auth";
import {
  isGovernmentRole,
  resolveCompanyForUser,
} from "../lib/resolve-company";

/**
 * Inventory API
 * ──────────────
 *   GET  /inventory                — paginated ledger (company-scoped for
 *                                    non-government users)
 *   POST /inventory                — record an IN / OUT movement
 *   GET  /inventory/summary        — aggregate totals (in / in-transit / out)
 *   GET  /inventory/by-location    — per-stockpile current stock
 *   GET  /inventory/by-mineral     — per-mineral current stock
 *   GET  /company-permissions/:id  — per-company module ceiling
 *   PUT  /company-permissions/:id  — government-only mutation
 *   GET  /workflow-status-map      — read seed table for status translation
 *
 * Auth: requireAuth on every endpoint. Government roles see everything;
 * company users only see their own company's ledger (forced via
 * resolveCompanyForUser). Mutations are recorded in audit_logs.
 */

const router = Router();

let schemaReady: Promise<void> | null = null;

async function ensureInventoryColumns(): Promise<void> {
  await pool.query(`
    ALTER TABLE inventory_ledger
      ADD COLUMN IF NOT EXISTS company_id INTEGER,
      ADD COLUMN IF NOT EXISTS company_name VARCHAR(255),
      ADD COLUMN IF NOT EXISTS mineral_type VARCHAR(100),
      ADD COLUMN IF NOT EXISTS qty NUMERIC(15, 3) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS unit VARCHAR(20) DEFAULT 'ໂຕນ',
      ADD COLUMN IF NOT EXISTS type VARCHAR(10),
      ADD COLUMN IF NOT EXISTS permit_ref VARCHAR(100),
      ADD COLUMN IF NOT EXISTS stockpile_id INTEGER,
      ADD COLUMN IF NOT EXISTS stockpile_name VARCHAR(255),
      ADD COLUMN IF NOT EXISTS occurred_at TIMESTAMP NOT NULL DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'approved',
      ADD COLUMN IF NOT EXISTS note TEXT,
      ADD COLUMN IF NOT EXISTS created_by VARCHAR(100),
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
  `);
  await pool.query(`
    ALTER TABLE company_permissions
      ADD COLUMN IF NOT EXISTS company_id INTEGER,
      ADD COLUMN IF NOT EXISTS module_key VARCHAR(100),
      ADD COLUMN IF NOT EXISTS is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      ADD COLUMN IF NOT EXISTS reason TEXT,
      ADD COLUMN IF NOT EXISTS updated_by VARCHAR(100),
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
  `);
  await pool.query(`
    ALTER TABLE workflow_status_map
      ADD COLUMN IF NOT EXISTS system_status VARCHAR(50),
      ADD COLUMN IF NOT EXISTS display_status_admin_lo VARCHAR(100),
      ADD COLUMN IF NOT EXISTS display_status_admin_en VARCHAR(100),
      ADD COLUMN IF NOT EXISTS display_status_portal_lo VARCHAR(100),
      ADD COLUMN IF NOT EXISTS display_status_portal_en VARCHAR(100),
      ADD COLUMN IF NOT EXISTS color_admin VARCHAR(30),
      ADD COLUMN IF NOT EXISTS color_portal VARCHAR(30),
      ADD COLUMN IF NOT EXISTS sort_order INTEGER DEFAULT 0,
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
  `);
}

async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      // The migration 0011_add_inventory_module.sql is the canonical source
      // for these tables; the IF NOT EXISTS guards below are a safety net so
      // the routes still work in environments where migrations haven't been
      // applied yet (dev databases that boot from drizzle push).
      await pool.query(`
        CREATE TABLE IF NOT EXISTS inventory_ledger (
          id            SERIAL PRIMARY KEY,
          company_id    INTEGER NOT NULL,
          company_name  VARCHAR(255),
          mineral_type  VARCHAR(100) NOT NULL,
          qty           NUMERIC(15, 3) NOT NULL,
          unit          VARCHAR(20) DEFAULT 'ໂຕນ',
          type          VARCHAR(10) NOT NULL,
          permit_ref    VARCHAR(100),
          stockpile_id  INTEGER,
          stockpile_name VARCHAR(255),
          occurred_at   TIMESTAMP NOT NULL DEFAULT NOW(),
          status        VARCHAR(30) DEFAULT 'approved',
          note          TEXT,
          created_by    VARCHAR(100),
          created_at    TIMESTAMP DEFAULT NOW(),
          updated_at    TIMESTAMP DEFAULT NOW()
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS company_permissions (
          id          SERIAL PRIMARY KEY,
          company_id  INTEGER NOT NULL,
          module_key  VARCHAR(100) NOT NULL,
          is_enabled  BOOLEAN NOT NULL DEFAULT TRUE,
          reason      TEXT,
          updated_by  VARCHAR(100),
          created_at  TIMESTAMP DEFAULT NOW(),
          updated_at  TIMESTAMP DEFAULT NOW(),
          UNIQUE (company_id, module_key)
        )
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS workflow_status_map (
          id                          SERIAL PRIMARY KEY,
          system_status               VARCHAR(50) NOT NULL UNIQUE,
          display_status_admin_lo     VARCHAR(100),
          display_status_admin_en     VARCHAR(100),
          display_status_portal_lo    VARCHAR(100),
          display_status_portal_en    VARCHAR(100),
          color_admin                 VARCHAR(30),
          color_portal                VARCHAR(30),
          sort_order                  INTEGER DEFAULT 0,
          created_at                  TIMESTAMP DEFAULT NOW(),
          updated_at                  TIMESTAMP DEFAULT NOW()
        )
      `);
      await ensureInventoryColumns();
      // Idempotent seed of the canonical workflow stages.
      const seed: Array<[string, string, string, string, string, string, string, number]> = [
        ["draft",             "ຮ່າງ",              "Draft",              "ກຳລັງດຳເນີນການ", "In Progress", "#94a3b8", "#0ea5e9", 10],
        ["submitted",         "ສົ່ງແລ້ວ",          "Submitted",          "ກຳລັງດຳເນີນການ", "In Progress", "#0ea5e9", "#0ea5e9", 20],
        ["manager_review",    "ຫົວໜ້າກວດສອບ",      "Manager Review",     "ກຳລັງດຳເນີນການ", "In Progress", "#f59e0b", "#0ea5e9", 30],
        ["director_approval", "ຫົວໜ້າກົມອະນຸມັດ",   "Director Approval",  "ກຳລັງດຳເນີນການ", "In Progress", "#f59e0b", "#0ea5e9", 40],
        ["approved",          "ອະນຸມັດແລ້ວ",       "Approved",           "ອະນຸມັດແລ້ວ",     "Approved",    "#16a34a", "#16a34a", 50],
        ["rejected",          "ຖືກປະຕິເສດ",        "Rejected",           "ຖືກປະຕິເສດ",       "Rejected",   "#dc2626", "#dc2626", 60],
      ];
      for (const r of seed) {
        await pool.query(
          `INSERT INTO workflow_status_map
             (system_status, display_status_admin_lo, display_status_admin_en,
              display_status_portal_lo, display_status_portal_en,
              color_admin, color_portal, sort_order)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
           ON CONFLICT (system_status) DO NOTHING`,
          r,
        );
      }
    })().catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  await schemaReady;
}

// Resolve scope: government users may pass ?companyId=N to focus on a single
// company (or omit it for all-companies view); company users are ALWAYS
// pinned to their own company regardless of query string.
async function resolveScope(req: any): Promise<{
  governmentMode: boolean;
  companyId: number | null;
  companyName: string;
}> {
  if (!req.user) return { governmentMode: false, companyId: null, companyName: "" };
  const isGov = isGovernmentRole(req.user.role);
  if (isGov) {
    const qId = req.query?.companyId ? Number(req.query.companyId) : NaN;
    return {
      governmentMode: true,
      companyId: Number.isFinite(qId) && qId > 0 ? qId : null,
      companyName: "",
    };
  }
  const resolved = await resolveCompanyForUser(req.user.id);
  if (!resolved) {
    return { governmentMode: false, companyId: null, companyName: "" };
  }
  return {
    governmentMode: false,
    companyId: resolved.id,
    companyName: resolved.nameLao,
  };
}

// Audit-log helper. Conforms to the existing `audit_logs` schema (see
// db/schema/audit-logs.ts). Records the action, who performed it, which
// company the change affected, the new-value blob, and the source IP. The
// `module_name` is fixed to "inventory" / "company-permissions" so the
// existing audit log viewer (filterable by module) picks them up cleanly.
//
// Best-effort: a failure to insert here never breaks the user-facing
// mutation, because audit logging is a side-channel.
async function writeAudit(
  req: any,
  action: string,
  moduleName: string,
  recordId: string | number | null,
  detail: Record<string, unknown>,
): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO audit_logs
         (user_id, user_name, action, module_name, module_label,
          record_id, field_name, old_value, new_value, ip_address, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())`,
      [
        String(req.user?.id ?? "system"),
        String(req.user?.email ?? req.user?.id ?? "system"),
        action,
        moduleName,
        moduleName === "inventory" ? "Mineral Inventory" : "Company Permissions",
        recordId != null ? String(recordId) : "",
        "",
        "",
        JSON.stringify(detail),
        String(
          req.ip ||
            req.headers?.["x-forwarded-for"] ||
            req.socket?.remoteAddress ||
            "0.0.0.0",
        ),
      ],
    );
  } catch {
    // audit_logs table may not exist on bare-bones dev DBs — swallow
  }
}

router.use(requireAuth);

// ─── LEDGER LIST ───────────────────────────────────────────────────────────
router.get("/inventory", async (req: any, res) => {
  try {
    await ensureSchema();
    const scope = await resolveScope(req);
    // Company users without a resolved company get an empty list (rather
    // than seeing everyone's data).
    if (!scope.governmentMode && scope.companyId == null) {
      res.json({ data: [], pagination: { page: 1, pageSize: 0, total: 0 } });
      return;
    }
    const page = Math.max(1, Number(req.query?.page) || 1);
    const pageSize = Math.min(500, Math.max(1, Number(req.query?.pageSize) || 50));
    const offset = (page - 1) * pageSize;

    const where: string[] = [];
    const params: unknown[] = [];
    if (scope.companyId != null) {
      params.push(scope.companyId);
      where.push(`company_id = $${params.length}`);
    }
    if (req.query?.mineralType) {
      params.push(String(req.query.mineralType));
      where.push(`mineral_type = $${params.length}`);
    }
    if (req.query?.type) {
      params.push(String(req.query.type).toUpperCase());
      where.push(`type = $${params.length}`);
    }
    if (req.query?.stockpileId) {
      params.push(Number(req.query.stockpileId));
      where.push(`stockpile_id = $${params.length}`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const { rows: countRows } = await pool.query(
      `SELECT COUNT(*)::int AS n FROM inventory_ledger ${whereSql}`,
      params,
    );
    const total = countRows[0]?.n ?? 0;

    params.push(pageSize, offset);
    const { rows } = await pool.query(
      `SELECT * FROM inventory_ledger
         ${whereSql}
         ORDER BY occurred_at DESC, id DESC
         LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );

    res.json({
      data: rows,
      pagination: {
        page,
        pageSize,
        total,
        hasMore: offset + rows.length < total,
      },
    });
  } catch (e: any) {
    console.error("[inventory] GET failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── RECORD MOVEMENT ───────────────────────────────────────────────────────
router.post("/inventory", async (req: any, res) => {
  try {
    await ensureSchema();
    const scope = await resolveScope(req);

    const b = req.body || {};
    const type = String(b.type || "").toUpperCase();
    if (type !== "IN" && type !== "OUT") {
      res.status(400).json({ error: "type must be 'IN' or 'OUT'" });
      return;
    }
    const qty = Number(b.qty);
    if (!Number.isFinite(qty) || qty <= 0) {
      res.status(400).json({ error: "qty must be a positive number" });
      return;
    }
    const mineralType = String(b.mineralType || "").trim();
    if (!mineralType) {
      res.status(400).json({ error: "mineralType is required" });
      return;
    }

    // Force company scope on non-gov callers; gov callers may set companyId.
    const companyId = scope.governmentMode
      ? Number(b.companyId)
      : scope.companyId;
    if (!Number.isFinite(companyId) || companyId == null) {
      res.status(400).json({ error: "companyId is required" });
      return;
    }

    // Snapshot companyName + stockpileName so the row stays readable if the
    // upstream record is later renamed/deleted.
    let companyName = String(b.companyName || "");
    if (!companyName) {
      const { rows: cRows } = await pool.query(
        `SELECT name_lao FROM companies WHERE id = $1 LIMIT 1`,
        [companyId],
      );
      companyName = cRows[0]?.name_lao || scope.companyName || "";
    }
    const stockpileId =
      b.stockpileId != null && Number.isFinite(Number(b.stockpileId))
        ? Number(b.stockpileId)
        : null;
    let stockpileName = String(b.stockpileName || "");
    if (!stockpileName && stockpileId != null) {
      const { rows: sRows } = await pool.query(
        `SELECT name FROM stockpiles WHERE id = $1 LIMIT 1`,
        [stockpileId],
      );
      stockpileName = sRows[0]?.name || "";
    }

    const { rows } = await pool.query(
      `INSERT INTO inventory_ledger
         (company_id, company_name, mineral_type, qty, unit, type, permit_ref,
          stockpile_id, stockpile_name, occurred_at, status, note, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, COALESCE($10::timestamp, NOW()), $11, $12, $13)
       RETURNING *`,
      [
        companyId,
        companyName,
        mineralType,
        qty,
        b.unit || "ໂຕນ",
        type,
        b.permitRef || null,
        stockpileId,
        stockpileName,
        b.occurredAt || null,
        b.status || "approved",
        b.note || null,
        req.user?.email || req.user?.id || null,
      ],
    );

    await writeAudit(
      req,
      "inventory.movement.create",
      "inventory",
      rows[0]?.id ?? null,
      {
        ledgerId: rows[0]?.id,
        companyId,
        mineralType,
        type,
        qty,
        permitRef: b.permitRef || null,
        stockpileId,
        stockpileName,
      },
    );

    res.status(201).json(rows[0]);
  } catch (e: any) {
    console.error("[inventory] POST failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── SUMMARY (headline cards) ──────────────────────────────────────────────
// Returns aggregates suitable for the dashboard cards on the Inventory page:
//   - totalIn       — sum of IN movements (lifetime; status approved)
//   - totalOut      — sum of OUT movements (lifetime; status approved)
//   - currentStock  — totalIn − totalOut, never negative
//   - inTransit     — sum of OUT movements with status ∈ ('submitted',
//                     'manager_review', 'director_approval') i.e. moved out
//                     of the yard but not yet officially closed.
//   - mineralCount  — distinct mineral types seen
router.get("/inventory/summary", async (req: any, res) => {
  try {
    await ensureSchema();
    const scope = await resolveScope(req);
    if (!scope.governmentMode && scope.companyId == null) {
      res.json({
        totalIn: 0,
        totalOut: 0,
        currentStock: 0,
        inTransit: 0,
        mineralCount: 0,
      });
      return;
    }
    const where: string[] = [];
    const params: unknown[] = [];
    if (scope.companyId != null) {
      params.push(scope.companyId);
      where.push(`company_id = $${params.length}`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const { rows } = await pool.query(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'IN'  AND status = 'approved' THEN qty END), 0)::float8 AS total_in,
         COALESCE(SUM(CASE WHEN type = 'OUT' AND status = 'approved' THEN qty END), 0)::float8 AS total_out,
         COALESCE(SUM(CASE WHEN type = 'OUT' AND status IN ('submitted','manager_review','director_approval') THEN qty END), 0)::float8 AS in_transit,
         COUNT(DISTINCT mineral_type)::int AS mineral_count
       FROM inventory_ledger
       ${whereSql}`,
      params,
    );
    const r = rows[0] || {};
    const totalIn = Number(r.total_in) || 0;
    const totalOut = Number(r.total_out) || 0;
    res.json({
      totalIn,
      totalOut,
      currentStock: Math.max(0, totalIn - totalOut),
      inTransit: Number(r.in_transit) || 0,
      mineralCount: Number(r.mineral_count) || 0,
    });
  } catch (e: any) {
    console.error("[inventory] GET /summary failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── BY LOCATION (per-stockpile breakdown) ────────────────────────────────
router.get("/inventory/by-location", async (req: any, res) => {
  try {
    await ensureSchema();
    const scope = await resolveScope(req);
    if (!scope.governmentMode && scope.companyId == null) {
      res.json({ data: [] });
      return;
    }
    const where: string[] = [];
    const params: unknown[] = [];
    if (scope.companyId != null) {
      params.push(scope.companyId);
      where.push(`il.company_id = $${params.length}`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const { rows } = await pool.query(
      `SELECT
         il.stockpile_id,
         COALESCE(il.stockpile_name, sp.name, '—') AS stockpile_name,
         sp.location,
         il.mineral_type,
         SUM(CASE WHEN il.type = 'IN'  AND il.status = 'approved' THEN il.qty ELSE 0 END)::float8 AS total_in,
         SUM(CASE WHEN il.type = 'OUT' AND il.status = 'approved' THEN il.qty ELSE 0 END)::float8 AS total_out,
         GREATEST(
           0,
           SUM(CASE WHEN il.type = 'IN'  AND il.status = 'approved' THEN il.qty ELSE 0 END)
         - SUM(CASE WHEN il.type = 'OUT' AND il.status = 'approved' THEN il.qty ELSE 0 END)
         )::float8 AS current_stock
       FROM inventory_ledger il
       LEFT JOIN stockpiles sp ON sp.id = il.stockpile_id
       ${whereSql}
       GROUP BY il.stockpile_id, COALESCE(il.stockpile_name, sp.name, '—'), sp.location, il.mineral_type
       ORDER BY stockpile_name, il.mineral_type`,
      params,
    );
    res.json({ data: rows });
  } catch (e: any) {
    console.error("[inventory] GET /by-location failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── BY MINERAL (per-mineral breakdown across all yards) ──────────────────
router.get("/inventory/by-mineral", async (req: any, res) => {
  try {
    await ensureSchema();
    const scope = await resolveScope(req);
    if (!scope.governmentMode && scope.companyId == null) {
      res.json({ data: [] });
      return;
    }
    const where: string[] = [];
    const params: unknown[] = [];
    if (scope.companyId != null) {
      params.push(scope.companyId);
      where.push(`company_id = $${params.length}`);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const { rows } = await pool.query(
      `SELECT
         mineral_type,
         SUM(CASE WHEN type = 'IN'  AND status = 'approved' THEN qty ELSE 0 END)::float8 AS total_in,
         SUM(CASE WHEN type = 'OUT' AND status = 'approved' THEN qty ELSE 0 END)::float8 AS total_out,
         GREATEST(
           0,
           SUM(CASE WHEN type = 'IN'  AND status = 'approved' THEN qty ELSE 0 END)
         - SUM(CASE WHEN type = 'OUT' AND status = 'approved' THEN qty ELSE 0 END)
         )::float8 AS current_stock
       FROM inventory_ledger
       ${whereSql}
       GROUP BY mineral_type
       ORDER BY mineral_type`,
      params,
    );
    res.json({ data: rows });
  } catch (e: any) {
    console.error("[inventory] GET /by-mineral failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── COMPANY PERMISSIONS (per-company module ceiling) ─────────────────────
router.get("/company-permissions/:companyId", async (req, res) => {
  try {
    await ensureSchema();
    const companyId = Number(req.params.companyId);
    if (!Number.isFinite(companyId)) {
      res.status(400).json({ error: "companyId must be a number" });
      return;
    }
    const { rows } = await pool.query(
      `SELECT module_key, is_enabled, reason, updated_by, updated_at
         FROM company_permissions
        WHERE company_id = $1
        ORDER BY module_key`,
      [companyId],
    );
    res.json({ companyId, modules: rows });
  } catch (e: any) {
    console.error("[inventory] GET company-permissions failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.put("/company-permissions/:companyId", async (req: any, res) => {
  try {
    await ensureSchema();
    if (!isGovernmentRole(req.user?.role)) {
      res
        .status(403)
        .json({ error: "Only government roles can modify company permissions" });
      return;
    }
    const companyId = Number(req.params.companyId);
    if (!Number.isFinite(companyId)) {
      res.status(400).json({ error: "companyId must be a number" });
      return;
    }
    const modules = Array.isArray(req.body?.modules) ? req.body.modules : [];
    const updatedBy = req.user?.email || req.user?.id || "system";
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const m of modules) {
        const key = String(m.moduleKey || "").trim();
        if (!key) continue;
        await client.query(
          `INSERT INTO company_permissions
             (company_id, module_key, is_enabled, reason, updated_by, updated_at)
           VALUES ($1, $2, $3, $4, $5, NOW())
           ON CONFLICT (company_id, module_key)
           DO UPDATE SET
             is_enabled = EXCLUDED.is_enabled,
             reason = EXCLUDED.reason,
             updated_by = EXCLUDED.updated_by,
             updated_at = NOW()`,
          [companyId, key, Boolean(m.isEnabled), m.reason || null, updatedBy],
        );
      }
      await client.query("COMMIT");
    } catch (txErr) {
      await client.query("ROLLBACK");
      throw txErr;
    } finally {
      client.release();
    }

    await writeAudit(
      req,
      "company-permissions.update",
      "company-permissions",
      companyId,
      { companyId, modules },
    );

    const { rows } = await pool.query(
      `SELECT module_key, is_enabled, reason, updated_by, updated_at
         FROM company_permissions
        WHERE company_id = $1
        ORDER BY module_key`,
      [companyId],
    );
    res.json({ companyId, modules: rows });
  } catch (e: any) {
    console.error("[inventory] PUT company-permissions failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ─── WORKFLOW STATUS MAP (read-only for now) ──────────────────────────────
router.get("/workflow-status-map", async (_req, res) => {
  try {
    await ensureSchema();
    const { rows } = await pool.query(
      `SELECT * FROM workflow_status_map ORDER BY sort_order ASC, id ASC`,
    );
    res.json({ data: rows });
  } catch (e: any) {
    console.error("[inventory] GET workflow-status-map failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

export default router;
