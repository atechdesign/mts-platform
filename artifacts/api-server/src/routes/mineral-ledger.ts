/**
 * Mineral Ledger API
 * ──────────────────
 *
 * The Mineral Ledger is the immutable, double-entry-style record of every
 * mineral movement in the country. It is NOT a stock manager: it is the
 * "bank account ledger" of national mineral resources. Every quantity in
 * or out MUST carry a verifiable reference (WIM ticket, transport permit,
 * or production report). The ledger is append-only — corrections are made
 * by writing a new adjustment entry that points to the original transaction.
 *
 *   /api/mineral-ledger
 *     GET    list (?companyId=&projectId=&mineralType=&status=&from=&to=&search=&limit=&offset=)
 *     GET    /summary       (?companyId= optional filter; returns the four KPI cards)
 *     GET    /:id           single transaction + reference proof
 *     POST   create         { companyId, mineralType, qtyIn?, qtyOut?, referenceType, referenceDocId, ... }
 *     POST   /:id/adjust    { qtyDelta, reason, referenceDocId } — appends adjustment, original is preserved
 *
 * Auth: requireAuth on every endpoint. The UI is gov-only and gated by
 * role on the sidebar; any authenticated gov officer can read/write.
 *
 * Immutability: PUT and DELETE exist but are superadmin-gated (ADR 0005) for
 * operational corrections. The audited way to correct a transaction is POST
 * /:id/adjust, which writes a new entry whose `originalTransactionId` points
 * back at the row being corrected. All /:id routes key on the `transaction_id`
 * uuid — there is no numeric `id` column.
 *
 * Auto-flagging: a transaction with qtyOut greater than the company's
 * current "Available for Distribution" balance for that mineralType is
 * accepted (we don't block — the gov needs to see the violation) but
 * is set to status='flagged' and the response indicates the overdraft.
 *
 * Schema: migration 0016 is the canonical source. ensureSchema() below
 * creates the table idempotently so the route works in dev DBs that
 * boot from drizzle push without applying migrations.
 */
import { Router } from "express";
import { randomUUID } from "crypto";
import { pool } from "../db";
import { LEDGER_REFERENCE_TYPES } from "../lib/workflow-status";
import { requireAuth } from "../middlewares/require-auth";
import { canonicalRoleId } from "../middlewares/require-role";
import { resolveCompanyForUser, isGovernmentRole } from "../lib/resolve-company";

const router = Router();

// The ledger's primary key is `transaction_id` (a uuid) — there is NO numeric
// `id` column. A path param that isn't a uuid therefore can't match any row, so
// the /:id handlers treat it as not-found instead of letting Postgres throw
// ("invalid input syntax for type uuid" / "column \"id\" does not exist").
const LEDGER_ID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isLedgerTransactionId = (v: string): boolean => LEDGER_ID_RE.test(v);

// ─── Lazy schema bootstrap ────────────────────────────────────────────
// Same pattern as master-data-ref.ts. Runs once on first request, caches
// the resulting Promise so concurrent requests don't race.
let schemaReady: Promise<void> | null = null;

async function ensureLedgerTransactionColumns(): Promise<void> {
  await pool.query(`
    ALTER TABLE mineral_ledger_transactions
      ADD COLUMN IF NOT EXISTS company_id INTEGER,
      ADD COLUMN IF NOT EXISTS company_name VARCHAR(255),
      ADD COLUMN IF NOT EXISTS project_id INTEGER,
      ADD COLUMN IF NOT EXISTS project_name VARCHAR(255),
      ADD COLUMN IF NOT EXISTS mineral_type VARCHAR(120),
      ADD COLUMN IF NOT EXISTS unit VARCHAR(32) DEFAULT 'ໂຕນ',
      ADD COLUMN IF NOT EXISTS qty_in NUMERIC(18, 3) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS qty_out NUMERIC(18, 3) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS net_balance NUMERIC(18, 3) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS reference_type VARCHAR(32),
      ADD COLUMN IF NOT EXISTS reference_doc_id VARCHAR(120),
      ADD COLUMN IF NOT EXISTS reference_url TEXT,
      ADD COLUMN IF NOT EXISTS status VARCHAR(20) DEFAULT 'verified',
      ADD COLUMN IF NOT EXISTS flag_reason TEXT,
      ADD COLUMN IF NOT EXISTS original_transaction_id UUID REFERENCES mineral_ledger_transactions(transaction_id),
      ADD COLUMN IF NOT EXISTS adjustment_reason TEXT,
      ADD COLUMN IF NOT EXISTS notes TEXT,
      ADD COLUMN IF NOT EXISTS created_by VARCHAR(255),
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(16, 2),
      ADD COLUMN IF NOT EXISTS truck_plate TEXT,
      ADD COLUMN IF NOT EXISTS stockyard_id INTEGER,
      ADD COLUMN IF NOT EXISTS zone_id INTEGER
  `);
}

async function ensureLedgerReservationColumns(): Promise<void> {
  await pool.query(`
    ALTER TABLE mineral_ledger_reservations
      ADD COLUMN IF NOT EXISTS company_id INTEGER,
      ADD COLUMN IF NOT EXISTS mineral_type VARCHAR(120),
      ADD COLUMN IF NOT EXISTS qty_reserved NUMERIC(18, 3) DEFAULT 0,
      ADD COLUMN IF NOT EXISTS reference_doc_id VARCHAR(120),
      ADD COLUMN IF NOT EXISTS notes TEXT,
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  `);
}

async function ensureSchema(): Promise<void> {
  if (schemaReady) return schemaReady;
  schemaReady = (async () => {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS mineral_ledger_transactions (
        transaction_id          UUID PRIMARY KEY,
        company_id              INTEGER NOT NULL,
        company_name            VARCHAR(255),
        project_id              INTEGER,
        project_name            VARCHAR(255),
        mineral_type            VARCHAR(120) NOT NULL,
        unit                    VARCHAR(32) NOT NULL DEFAULT 'ໂຕນ',
        qty_in                  NUMERIC(18, 3) NOT NULL DEFAULT 0,
        qty_out                 NUMERIC(18, 3) NOT NULL DEFAULT 0,
        net_balance             NUMERIC(18, 3) NOT NULL DEFAULT 0,
        reference_type          VARCHAR(32) NOT NULL,
        reference_doc_id        VARCHAR(120) NOT NULL,
        reference_url           TEXT,
        status                  VARCHAR(20) NOT NULL DEFAULT 'verified',
        flag_reason             TEXT,
        original_transaction_id UUID REFERENCES mineral_ledger_transactions(transaction_id),
        adjustment_reason       TEXT,
        notes                   TEXT,
        created_by              VARCHAR(255),
        created_at              TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        occurred_at             TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await ensureLedgerTransactionColumns();

    // Helpful indexes for the global filter + drill-down queries.
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_mlt_company         ON mineral_ledger_transactions(company_id);
      CREATE INDEX IF NOT EXISTS idx_mlt_project         ON mineral_ledger_transactions(project_id);
      CREATE INDEX IF NOT EXISTS idx_mlt_mineral         ON mineral_ledger_transactions(mineral_type);
      CREATE INDEX IF NOT EXISTS idx_mlt_status          ON mineral_ledger_transactions(status);
      CREATE INDEX IF NOT EXISTS idx_mlt_occurred_at     ON mineral_ledger_transactions(occurred_at);
      CREATE INDEX IF NOT EXISTS idx_mlt_reference_doc   ON mineral_ledger_transactions(reference_doc_id);
    `);

    // Reserved-stock table — quantities earmarked for an active sale or
    // transport permit. Subtracted from current_stock to give
    // "Available for Distribution". Optional: not used by core ledger,
    // but the summary endpoint reads from it.
    await pool.query(`
      CREATE TABLE IF NOT EXISTS mineral_ledger_reservations (
        id            SERIAL PRIMARY KEY,
        company_id    INTEGER NOT NULL,
        mineral_type  VARCHAR(120) NOT NULL,
        qty_reserved  NUMERIC(18, 3) NOT NULL DEFAULT 0,
        reference_doc_id VARCHAR(120),
        notes         TEXT,
        created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    await ensureLedgerReservationColumns();
  })().catch((error) => {
    schemaReady = null;
    throw error;
  });
  return schemaReady;
}

// ─── Constants ────────────────────────────────────────────────────────

// Canonical reference-type vocabulary, incl. 'tax_declaration' (ADR 0005 / D2).
// Sourced from src/lib/workflow-status.ts so the list can't drift.
const VALID_REFERENCE_TYPES = new Set(LEDGER_REFERENCE_TYPES);

const VALID_STATUSES = new Set([
  "verified",
  "flagged",
  "under_audit",
  "void", // only original transactions superseded by adjustment
]);

// ─── Helpers ──────────────────────────────────────────────────────────

/**
 * Current available balance for a (company, mineralType) pair, defined as:
 *   SUM(qty_in - qty_out) WHERE status IN ('verified', 'under_audit')
 *   minus any active reservations.
 *
 * Used by the overdraft auto-flag check and by the summary endpoint.
 */
async function getAvailableBalance(
  companyId: number,
  mineralType: string,
): Promise<{ stock: number; reserved: number; available: number }> {
  const stockRow = await pool.query(
    `SELECT COALESCE(SUM(qty_in) - SUM(qty_out), 0) AS stock
       FROM mineral_ledger_transactions
      WHERE company_id = $1
        AND mineral_type = $2
        AND status IN ('verified', 'under_audit')`,
    [companyId, mineralType],
  );
  const reservedRow = await pool.query(
    `SELECT COALESCE(SUM(qty_reserved), 0) AS reserved
       FROM mineral_ledger_reservations
      WHERE company_id = $1 AND mineral_type = $2`,
    [companyId, mineralType],
  );
  const stock = Number(stockRow.rows[0]?.stock ?? 0);
  const reserved = Number(reservedRow.rows[0]?.reserved ?? 0);
  return { stock, reserved, available: stock - reserved };
}

const parseOptionalInt = (value: unknown): number | null => {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isInteger(n) ? n : NaN;
};

async function applyStockyardMovement(
  client: any,
  input: {
    stockyardId: number;
    zoneId: number;
    direction: "in" | "out";
    quantity: number;
    referenceDocId: string;
    notes?: string | null;
  },
) {
  const zoneRes = await client.query(
    `SELECT id, current_amount, capacity
       FROM stockpile_zones
      WHERE id = $1 AND stockpile_id = $2
      FOR UPDATE`,
    [input.zoneId, input.stockyardId],
  );
  if (zoneRes.rowCount === 0) {
    const err = new Error("Zone not found for selected stockyard") as Error & {
      statusCode?: number;
    };
    err.statusCode = 404;
    throw err;
  }

  const zone = zoneRes.rows[0];
  const current = Number(zone.current_amount ?? 0);
  const capacity = Number(zone.capacity ?? 0);
  const sign = input.direction === "in" ? 1 : -1;
  const next = current + sign * input.quantity;

  if (next < 0) {
    const err = new Error("Out-flow exceeds current zone amount") as Error & {
      statusCode?: number;
      details?: Record<string, number>;
    };
    err.statusCode = 400;
    err.details = { current, requested: input.quantity };
    throw err;
  }
  if (capacity > 0 && next > capacity) {
    const err = new Error("In-flow would exceed zone capacity") as Error & {
      statusCode?: number;
      details?: Record<string, number>;
    };
    err.statusCode = 400;
    err.details = { capacity, current, incoming: input.quantity };
    throw err;
  }

  const action = input.direction === "in" ? "ເຂົ້າ" : "ອອກ";
  await client.query(
    `INSERT INTO stockpile_transactions
       (stockpile_id, zone_id, truck_plate, action, quantity, driver_name, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      input.stockyardId,
      input.zoneId,
      null,
      action,
      input.quantity,
      null,
      input.notes || `Mineral ledger: ${input.referenceDocId}`,
    ],
  );

  const nextStatus =
    capacity > 0 && next / capacity >= 0.95
      ? "ເຕັມ"
      : capacity > 0 && next / capacity < 0.15
        ? "ຕ່ຳ"
        : "ປົກກະຕິ";
  await client.query(
    `UPDATE stockpile_zones
       SET current_amount = $1, status = $2, updated_at = now()
     WHERE id = $3`,
    [next, nextStatus, input.zoneId],
  );
  await client.query(`UPDATE stockpiles SET updated_at = now() WHERE id = $1`, [
    input.stockyardId,
  ]);
}

// ─── Routes ───────────────────────────────────────────────────────────

router.use(requireAuth);

/**
 * GET /api/mineral-ledger
 * Global filter list. Pagination via limit/offset (defaults 50/0).
 *
 * Filters: companyId, projectId, mineralType, status, from, to, search.
 * `search` matches transaction_id, reference_doc_id, company_name,
 * project_name (case-insensitive).
 */
router.get("/", async (req, res) => {
  await ensureSchema();
  try {
    const {
      companyId,
      projectId,
      mineralType,
      status,
      from,
      to,
      search,
      limit = "50",
      offset = "0",
    } = req.query as Record<string, string | undefined>;

    // Company roles are locked to their own company — ignore any client-supplied
    // companyId so a company user can't read another company's ledger.
    let effectiveCompanyId = companyId;
    if (req.user && !isGovernmentRole(req.user.role)) {
      const company = await resolveCompanyForUser(req.user.id);
      if (!company) {
        res.status(400).json({
          error: "User is not linked to a company",
          code: "COMPANY_NOT_RESOLVED",
        });
        return;
      }
      effectiveCompanyId = String(company.id);
    }

    const where: string[] = [];
    const params: any[] = [];
    let i = 1;
    if (effectiveCompanyId) {
      where.push(`company_id = $${i++}`);
      params.push(Number(effectiveCompanyId));
    }
    if (projectId) {
      where.push(`project_id = $${i++}`);
      params.push(Number(projectId));
    }
    if (mineralType) {
      where.push(`mineral_type = $${i++}`);
      params.push(mineralType);
    }
    if (status) {
      where.push(`status = $${i++}`);
      params.push(status);
    }
    if (from) {
      where.push(`occurred_at >= $${i++}`);
      params.push(from);
    }
    if (to) {
      where.push(`occurred_at <= $${i++}`);
      params.push(to);
    }
    if (search) {
      where.push(
        `(transaction_id::text ILIKE $${i} OR reference_doc_id ILIKE $${i} OR company_name ILIKE $${i} OR project_name ILIKE $${i})`,
      );
      params.push(`%${search}%`);
      i++;
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const total = await pool.query(
      `SELECT COUNT(*)::int AS count FROM mineral_ledger_transactions ${whereSql}`,
      params,
    );

    const rows = await pool.query(
      `SELECT * FROM mineral_ledger_transactions
        ${whereSql}
        ORDER BY occurred_at DESC, created_at DESC
        LIMIT $${i++} OFFSET $${i++}`,
      [...params, Number(limit), Number(offset)],
    );

    res.json({
      success: true,
      data: rows.rows.map(serializeRow),
      total: total.rows[0].count,
    });
  } catch (err: any) {
    console.error("[mineral-ledger] GET / failed:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/mineral-ledger/summary
 * Returns the four headline KPIs:
 *   - totalStockVerified: sum of (qty_in - qty_out) for status='verified'
 *   - inTransit: sum of qty_out for status='verified' AND
 *                reference_type IN ('transport_permit')
 *                MINUS sum of qty_in that closes a transport_permit cycle
 *                (we approximate as open permits since closed ones produce
 *                 a balancing IN entry)
 *   - quotaBalance: SUM(plan_amount - quantity_consumed) from quota_plans
 *                   for the active year
 *   - availableForDistribution: totalStockVerified - active reservations
 *
 * Filterable by companyId. When companyId is omitted, returns nation-wide
 * totals (the multi-company oversight view).
 */
router.get("/summary", async (req, res) => {
  await ensureSchema();
  try {
    const { companyId: qCompanyId, mineralType, from, to } = req.query as Record<
      string,
      string | undefined
    >;
    // Company-portal callers are force-scoped to their own company id; the
    // spoofable ?companyId is honored only for government roles.
    let companyId = qCompanyId;
    if (req.user && !isGovernmentRole(req.user.role)) {
      const company = await resolveCompanyForUser(req.user.id);
      companyId = company ? String(company.id) : "0";
    }
    const where: string[] = [];
    const params: any[] = [];
    let i = 1;
    if (companyId) {
      where.push(`company_id = $${i++}`);
      params.push(Number(companyId));
    }
    if (mineralType) {
      where.push(`mineral_type = $${i++}`);
      params.push(mineralType);
    }
    if (from) {
      where.push(`occurred_at >= $${i++}`);
      params.push(from);
    }
    if (to) {
      where.push(`occurred_at <= $${i++}`);
      params.push(to);
    }
    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const stockRow = await pool.query(
      `SELECT COALESCE(SUM(qty_in) - SUM(qty_out), 0) AS total
         FROM mineral_ledger_transactions
         ${whereSql ? whereSql + " AND status = 'verified'" : "WHERE status = 'verified'"}`,
      params,
    );
    const inTransitRow = await pool.query(
      `SELECT COALESCE(SUM(qty_out), 0) AS total
         FROM mineral_ledger_transactions
         ${whereSql ? whereSql + " AND status = 'verified' AND reference_type = 'transport_permit'" : "WHERE status = 'verified' AND reference_type = 'transport_permit'"}`,
      params,
    );
    const flaggedRow = await pool.query(
      `SELECT COUNT(*)::int AS count
         FROM mineral_ledger_transactions
         ${whereSql ? whereSql + " AND status = 'flagged'" : "WHERE status = 'flagged'"}`,
      params,
    );

    // Quota balance — best effort. Joins quota_plans on companyId +
    // mineralType + current year. Returns 0 if the quota tables aren't
    // present (e.g. in a freshly-bootstrapped dev DB).
    let quotaBalance = 0;
    try {
      const yearWhere: string[] = ["year = EXTRACT(YEAR FROM NOW())::int"];
      const yearParams: any[] = [];
      let qi = 1;
      if (companyId) {
        yearWhere.push(`company_id = $${qi++}`);
        yearParams.push(Number(companyId));
      }
      if (mineralType) {
        yearWhere.push(`mineral_type = $${qi++}`);
        yearParams.push(mineralType);
      }
      const qres = await pool.query(
        `SELECT COALESCE(SUM(plan_amount - quantity_consumed), 0) AS balance
           FROM quota_plans
          WHERE ${yearWhere.join(" AND ")} AND status = 'active'`,
        yearParams,
      );
      quotaBalance = Number(qres.rows[0]?.balance ?? 0);
    } catch {
      // quota_plans table not present — leave as 0 silently.
    }

    // Reserved stock = active reservations.
    const reservedRow = await pool.query(
      `SELECT COALESCE(SUM(qty_reserved), 0) AS total
         FROM mineral_ledger_reservations
         ${
           companyId && mineralType
             ? "WHERE company_id = $1 AND mineral_type = $2"
             : companyId
               ? "WHERE company_id = $1"
               : mineralType
                 ? "WHERE mineral_type = $1"
                 : ""
         }`,
      [companyId, mineralType].filter(Boolean) as any[],
    );

    const totalStockVerified = Number(stockRow.rows[0]?.total ?? 0);
    const inTransit = Number(inTransitRow.rows[0]?.total ?? 0);
    const reserved = Number(reservedRow.rows[0]?.total ?? 0);
    const availableForDistribution = Math.max(0, totalStockVerified - reserved);
    const flaggedCount = Number(flaggedRow.rows[0]?.count ?? 0);

    // Per-mineral breakdown for chart use on the page.
    const byMineral = await pool.query(
      `SELECT mineral_type,
              COALESCE(SUM(qty_in), 0)  AS qty_in,
              COALESCE(SUM(qty_out), 0) AS qty_out,
              COALESCE(SUM(qty_in) - SUM(qty_out), 0) AS stock
         FROM mineral_ledger_transactions
         ${whereSql ? whereSql + " AND status = 'verified'" : "WHERE status = 'verified'"}
        GROUP BY mineral_type
        ORDER BY stock DESC
        LIMIT 20`,
      params,
    );

    res.json({
      success: true,
      data: {
        totalStockVerified,
        inTransit,
        quotaBalance,
        availableForDistribution,
        flaggedCount,
        byMineral: byMineral.rows.map((r) => ({
          mineralType: r.mineral_type,
          qtyIn: Number(r.qty_in),
          qtyOut: Number(r.qty_out),
          stock: Number(r.stock),
        })),
      },
    });
  } catch (err: any) {
    console.error("[mineral-ledger] GET /summary failed:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * GET /api/mineral-ledger/:id
 * Single transaction including its proof bundle (reference metadata) and
 * its adjustment chain (any adjustments that reference it).
 */
router.get("/:id", async (req, res) => {
  await ensureSchema();
  try {
    const { id } = req.params;
    if (!isLedgerTransactionId(String(id))) {
      res.status(404).json({ success: false, error: "Not found" });
      return;
    }
    const row = await pool.query(
      `SELECT * FROM mineral_ledger_transactions WHERE transaction_id = $1`,
      [id],
    );
    if (row.rowCount === 0) {
      res.status(404).json({ success: false, error: "Not found" });
      return;
    }
    const adjustments = await pool.query(
      `SELECT * FROM mineral_ledger_transactions
        WHERE original_transaction_id = $1
        ORDER BY created_at ASC`,
      [id],
    );
    res.json({
      success: true,
      data: {
        ...serializeRow(row.rows[0]),
        adjustments: adjustments.rows.map(serializeRow),
      },
    });
  } catch (err: any) {
    console.error("[mineral-ledger] GET /:id failed:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/mineral-ledger
 * Append a new transaction. Either qtyIn OR qtyOut must be > 0 (not both,
 * not neither). referenceType + referenceDocId are REQUIRED — no anonymous
 * movements are allowed in the ledger.
 *
 * Auto-flag rule: if qtyOut > available balance for the (company, mineral)
 * pair, the transaction is still written but status='flagged' with
 * flag_reason populated. The caller does not need to handle a 400 — the
 * row is created, and the response indicates the violation in `flagged`.
 */
router.post("/", async (req, res) => {
  await ensureSchema();
  try {
    const {
      companyId: bodyCompanyId,
      companyName,
      projectId,
      projectName,
      mineralType,
      unit,
      qtyIn = 0,
      qtyOut = 0,
      referenceType,
      referenceDocId,
      referenceUrl,
      occurredAt,
      notes,
      // Stockyard / zone attribution (final-workflow §6.6): which ລານพักແຮ່
      // (yard) + zone A/B this inbound landed in. Previously dropped silently.
      stockyardId,
      zoneId,
    } = req.body ?? {};

    // A company-portal caller can only write a ledger row against its OWN
    // company — never trust the client-supplied companyId. Government roles may
    // attribute to the requested company.
    let companyId = bodyCompanyId;
    if (req.user && !isGovernmentRole(req.user.role)) {
      const own = await resolveCompanyForUser(req.user.id);
      if (!own) {
        res
          .status(400)
          .json({ success: false, error: "COMPANY_NOT_RESOLVED" });
        return;
      }
      companyId = own.id;
    }

    if (!companyId || !mineralType) {
      res
        .status(400)
        .json({ success: false, error: "companyId and mineralType are required" });
      return;
    }
    if (!referenceType || !referenceDocId) {
      res.status(400).json({
        success: false,
        error: "referenceType and referenceDocId are required (every ledger entry must cite a verifiable source)",
      });
      return;
    }
    if (!VALID_REFERENCE_TYPES.has(referenceType)) {
      res.status(400).json({
        success: false,
        error: `Invalid referenceType. Allowed: ${Array.from(VALID_REFERENCE_TYPES).join(", ")}`,
      });
      return;
    }
    const qIn = Number(qtyIn) || 0;
    const qOut = Number(qtyOut) || 0;
    if (qIn <= 0 && qOut <= 0) {
      res
        .status(400)
        .json({ success: false, error: "Either qtyIn or qtyOut must be > 0" });
      return;
    }
    if (qIn > 0 && qOut > 0) {
      res.status(400).json({
        success: false,
        error: "Only one of qtyIn / qtyOut may be > 0 per transaction. Split into two entries.",
      });
      return;
    }
    const parsedStockyardId = parseOptionalInt(stockyardId);
    const parsedZoneId = parseOptionalInt(zoneId);
    if (Number.isNaN(parsedStockyardId) || Number.isNaN(parsedZoneId)) {
      res.status(400).json({
        success: false,
        error: "stockyardId and zoneId must be integer values when provided",
      });
      return;
    }

    // Overdraft auto-flag check.
    let status = "verified";
    let flagReason: string | null = null;
    if (qOut > 0) {
      const { available } = await getAvailableBalance(
        Number(companyId),
        mineralType,
      );
      if (qOut > available) {
        status = "flagged";
        flagReason = `Overdraft: requested ${qOut} ${unit ?? "ໂຕນ"} exceeds available ${available.toFixed(3)}`;
      }
    }

    const transactionId = randomUUID();
    const netBalance = qIn - qOut;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `INSERT INTO mineral_ledger_transactions
           (transaction_id, company_id, company_name, project_id, project_name,
            mineral_type, unit, qty_in, qty_out, net_balance,
            reference_type, reference_doc_id, reference_url,
            status, flag_reason, notes, created_by, stockyard_id, zone_id, occurred_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,COALESCE($20, NOW()))
         RETURNING *`,
        [
          transactionId,
          Number(companyId),
          companyName ?? null,
          projectId ? Number(projectId) : null,
          projectName ?? null,
          mineralType,
          unit ?? "ໂຕນ",
          qIn,
          qOut,
          netBalance,
          referenceType,
          referenceDocId,
          referenceUrl ?? null,
          status,
          flagReason,
          notes ?? null,
          (req as any).user?.email ?? "system",
          parsedStockyardId,
          parsedZoneId,
          occurredAt ?? null,
        ],
      );

      if (parsedStockyardId != null && parsedZoneId != null) {
        await applyStockyardMovement(client, {
          stockyardId: parsedStockyardId,
          zoneId: parsedZoneId,
          direction: qIn > 0 ? "in" : "out",
          quantity: qIn > 0 ? qIn : qOut,
          referenceDocId,
          notes,
        });
      }

      await client.query("COMMIT");
      res.status(201).json({
        success: true,
        data: serializeRow(result.rows[0]),
        flagged: status === "flagged",
        flagReason,
      });
    } catch (err: any) {
      try {
        await client.query("ROLLBACK");
      } catch {
        /* ignore rollback errors */
      }
      const statusCode = Number(err?.statusCode) || 500;
      if (statusCode >= 500) {
        console.error("[mineral-ledger] POST / failed:", err);
      }
      res.status(statusCode).json({
        success: false,
        error: err?.message || "Failed",
        details: err?.details,
      });
    } finally {
      client.release();
    }
    return;
  } catch (err: any) {
    console.error("[mineral-ledger] POST / failed:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * POST /api/mineral-ledger/:id/adjust
 * Append an adjustment entry that supersedes (but does NOT modify) the
 * original transaction. The original row is marked status='void' so it
 * no longer counts toward stock totals, but it remains visible in the
 * audit trail. The new entry's `original_transaction_id` points back.
 *
 * Body: { qtyIn?, qtyOut?, referenceType, referenceDocId, reason }
 */
router.post("/:id/adjust", async (req, res) => {
  await ensureSchema();
  try {
    const { id } = req.params;
    if (!isLedgerTransactionId(String(id))) {
      res.status(404).json({ success: false, error: "Original transaction not found" });
      return;
    }
    const {
      qtyIn = 0,
      qtyOut = 0,
      referenceType,
      referenceDocId,
      referenceUrl,
      reason,
    } = req.body ?? {};

    if (!reason) {
      res
        .status(400)
        .json({ success: false, error: "reason is required for adjustments" });
      return;
    }
    if (!referenceType || !referenceDocId) {
      res.status(400).json({
        success: false,
        error: "referenceType and referenceDocId are required",
      });
      return;
    }

    const orig = await pool.query(
      `SELECT * FROM mineral_ledger_transactions WHERE transaction_id = $1`,
      [id],
    );
    if (orig.rowCount === 0) {
      res
        .status(404)
        .json({ success: false, error: "Original transaction not found" });
      return;
    }
    const o = orig.rows[0];

    const qIn = Number(qtyIn) || 0;
    const qOut = Number(qtyOut) || 0;
    const netBalance = qIn - qOut;
    const transactionId = randomUUID();

    // Append adjustment + void the original in one transaction.
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const inserted = await client.query(
        `INSERT INTO mineral_ledger_transactions
           (transaction_id, company_id, company_name, project_id, project_name,
            mineral_type, unit, qty_in, qty_out, net_balance,
            reference_type, reference_doc_id, reference_url,
            status, original_transaction_id, adjustment_reason,
            created_by, occurred_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'under_audit',$14,$15,$16,NOW())
         RETURNING *`,
        [
          transactionId,
          o.company_id,
          o.company_name,
          o.project_id,
          o.project_name,
          o.mineral_type,
          o.unit,
          qIn,
          qOut,
          netBalance,
          referenceType,
          referenceDocId,
          referenceUrl ?? null,
          id,
          reason,
          (req as any).user?.email ?? "system",
        ],
      );
      await client.query(
        `UPDATE mineral_ledger_transactions
            SET status = 'void',
                flag_reason = COALESCE(flag_reason, '') || ' [superseded by ' || $1 || ']'
          WHERE transaction_id = $2`,
        [transactionId, id],
      );
      await client.query("COMMIT");
      res.status(201).json({ success: true, data: serializeRow(inserted.rows[0]) });
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  } catch (err: any) {
    console.error("[mineral-ledger] POST /:id/adjust failed:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * PUT /api/mineral-ledger/:id
 * Edit a transaction's mutable fields. The id is the immutable
 * `transaction_id` UUID (there is no numeric primary key).
 * Allowed fields: mineralType, unit, qtyIn, qtyOut, referenceType,
 * referenceDocId, referenceUrl, notes, occurredAt. Direction-flip
 * (toggling qtyIn ↔ qtyOut) is allowed; both > 0 is not.
 *
 * NOTE: this is an in-place edit and breaks strict ledger immutability.
 * Use POST /:id/adjust when an audit trail is required. The UI's
 * action menu exposes this for operational corrections only.
 */
router.put("/:id", async (req, res) => {
  await ensureSchema();
  // Append-only guard (ADR 0005): in-place edits break ledger immutability.
  // Restrict to superadmin (or an explicit dev/migration override); everyone
  // else must use the audited POST /:id/adjust.
  const role = String((req as any).user?.role || "");
  // canonicalRoleId normalizes "Super Admin"/labels → "super_admin"; the raw
  // string compare against "superadmin" (no underscore) matched NO real role,
  // so the intended superadmin override never worked.
  if (canonicalRoleId(role) !== "super_admin" && process.env.MTS_ALLOW_LEDGER_MUTATION !== "true") {
    res.status(403).json({
      success: false,
      error:
        "Ledger is append-only — use POST /:id/adjust. Direct edit is restricted to superadmin.",
    });
    return;
  }
  try {
    const idParam = String(req.params.id);
    if (!isLedgerTransactionId(idParam)) {
      res.status(404).json({ success: false, error: "Not found" });
      return;
    }
    const find = await pool.query(
      `SELECT * FROM mineral_ledger_transactions WHERE transaction_id = $1`,
      [idParam],
    );
    if (find.rowCount === 0) {
      res.status(404).json({ success: false, error: "Not found" });
      return;
    }
    const existing = find.rows[0];

    const {
      mineralType,
      unit,
      qtyIn,
      qtyOut,
      referenceType,
      referenceDocId,
      referenceUrl,
      notes,
      occurredAt,
    } = req.body ?? {};

    const newQtyIn = qtyIn !== undefined ? Number(qtyIn) || 0 : Number(existing.qty_in) || 0;
    const newQtyOut = qtyOut !== undefined ? Number(qtyOut) || 0 : Number(existing.qty_out) || 0;
    if (newQtyIn <= 0 && newQtyOut <= 0) {
      res
        .status(400)
        .json({ success: false, error: "Either qtyIn or qtyOut must be > 0" });
      return;
    }
    if (newQtyIn > 0 && newQtyOut > 0) {
      res.status(400).json({
        success: false,
        error: "Only one of qtyIn / qtyOut may be > 0 per transaction.",
      });
      return;
    }
    if (referenceType && !VALID_REFERENCE_TYPES.has(referenceType)) {
      res.status(400).json({
        success: false,
        error: `Invalid referenceType. Allowed: ${Array.from(VALID_REFERENCE_TYPES).join(", ")}`,
      });
      return;
    }

    const newMineral = mineralType ?? existing.mineral_type;
    const newUnit = unit ?? existing.unit;
    const newRefType = referenceType ?? existing.reference_type;
    const newRefDocId = referenceDocId ?? existing.reference_doc_id;
    const newRefUrl = referenceUrl !== undefined ? referenceUrl : existing.reference_url;
    const newNotes = notes !== undefined ? notes : existing.notes;
    const newOccurredAt = occurredAt !== undefined ? occurredAt : existing.occurred_at;
    const newNetBalance = newQtyIn - newQtyOut;

    const result = await pool.query(
      `UPDATE mineral_ledger_transactions
          SET mineral_type = $1,
              unit = $2,
              qty_in = $3,
              qty_out = $4,
              net_balance = $5,
              reference_type = $6,
              reference_doc_id = $7,
              reference_url = $8,
              notes = $9,
              occurred_at = COALESCE($10, occurred_at)
        WHERE transaction_id = $11
       RETURNING *`,
      [
        newMineral,
        newUnit,
        newQtyIn,
        newQtyOut,
        newNetBalance,
        newRefType,
        newRefDocId,
        newRefUrl,
        newNotes,
        newOccurredAt,
        existing.transaction_id,
      ],
    );
    res.json({ success: true, data: serializeRow(result.rows[0]) });
  } catch (err: any) {
    console.error("[mineral-ledger] PUT /:id failed:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

/**
 * DELETE /api/mineral-ledger/:id
 * Hard-delete a transaction. Same id resolver as PUT — the immutable
 * `transaction_id` UUID. Like the edit handler this
 * breaks strict immutability; use the adjust endpoint for an audited
 * supersede instead. Returns { deletedId } on success.
 */
router.delete("/:id", async (req, res) => {
  await ensureSchema();
  // Append-only guard (ADR 0005): hard delete breaks ledger immutability.
  // Restrict to superadmin (or an explicit dev/migration override); everyone
  // else must use the audited POST /:id/adjust to supersede a row.
  const role = String((req as any).user?.role || "");
  // canonicalRoleId normalizes "Super Admin"/labels → "super_admin"; the raw
  // string compare against "superadmin" (no underscore) matched NO real role,
  // so the intended superadmin override never worked.
  if (canonicalRoleId(role) !== "super_admin" && process.env.MTS_ALLOW_LEDGER_MUTATION !== "true") {
    res.status(403).json({
      success: false,
      error:
        "Ledger is append-only — use POST /:id/adjust. Direct delete is restricted to superadmin.",
    });
    return;
  }
  try {
    const idParam = String(req.params.id);
    if (!isLedgerTransactionId(idParam)) {
      res.status(404).json({ success: false, error: "Not found" });
      return;
    }
    const result = await pool.query(
      `DELETE FROM mineral_ledger_transactions WHERE transaction_id = $1 RETURNING transaction_id`,
      [idParam],
    );
    if (result.rowCount === 0) {
      res.status(404).json({ success: false, error: "Not found" });
      return;
    }
    res.json({
      success: true,
      data: {
        transactionId: result.rows[0].transaction_id,
      },
    });
  } catch (err: any) {
    console.error("[mineral-ledger] DELETE /:id failed:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// ─── Serializer ───────────────────────────────────────────────────────

function serializeRow(r: any) {
  return {
    transactionId: r.transaction_id,
    companyId: r.company_id,
    companyName: r.company_name,
    projectId: r.project_id,
    projectName: r.project_name,
    mineralType: r.mineral_type,
    unit: r.unit,
    qtyIn: Number(r.qty_in),
    qtyOut: Number(r.qty_out),
    netBalance: Number(r.net_balance),
    referenceType: r.reference_type,
    referenceDocId: r.reference_doc_id,
    referenceUrl: r.reference_url,
    status: r.status,
    flagReason: r.flag_reason,
    originalTransactionId: r.original_transaction_id,
    adjustmentReason: r.adjustment_reason,
    notes: r.notes,
    createdBy: r.created_by,
    createdAt: r.created_at,
    occurredAt: r.occurred_at,
    // Per-truck attribution (final-workflow §6): which truck paid how much tax.
    taxAmount: r.tax_amount != null ? Number(r.tax_amount) : null,
    truckPlate: r.truck_plate ?? null,
    stockyardId: r.stockyard_id ?? null,
    zoneId: r.zone_id ?? null,
  };
}

export default router;
