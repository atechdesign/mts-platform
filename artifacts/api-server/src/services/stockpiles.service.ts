import { db, pool } from "../db";
import { stockpilesTable, stockpileZonesTable, stockpileTransactionsTable } from "../db/schema";
import { eq } from "drizzle-orm";

let stockpileColumnSyncDone = false;
async function ensureStockpileColumns() {
  if (stockpileColumnSyncDone) return;
  await pool.query(`
    ALTER TABLE stockpiles
    ADD COLUMN IF NOT EXISTS yard_type varchar(50),
    ADD COLUMN IF NOT EXISTS ownership varchar(50),
    ADD COLUMN IF NOT EXISTS map_url varchar(500),
    ADD COLUMN IF NOT EXISTS size_hectare numeric(12,2),
    ADD COLUMN IF NOT EXISTS capacity_tons numeric(15,2)
  `);

  // Idempotent demo seed: insert two yards for AIDC (company_id = 1) only
  // if that company exists AND currently has zero stockpiles. Runs once per
  // cold start; safe in any environment because it's gated on a real-data check.
  const aidc = await pool.query(
    `SELECT id, name_lao FROM companies WHERE id = 1 LIMIT 1`,
  );
  if (aidc.rowCount && aidc.rowCount > 0) {
    const existing = await pool.query(
      `SELECT COUNT(*)::int AS n FROM stockpiles WHERE company_id = 1`,
    );
    const n = existing.rows[0]?.n ?? 0;
    if (n === 0) {
      const aidcName = aidc.rows[0].name_lao;
      await pool.query(
        `INSERT INTO stockpiles
           (name, location, company_id, company_name,
            yard_type, ownership, map_url, size_hectare, capacity_tons)
         VALUES
           ($1, $2, 1, $3, 'ຢູ່ນອກເໝືອງ', 'ລານເຊົ່າ', 'https://www.googlemap.com', 10, 2000),
           ($1, $2, 1, $3, 'ຢູ່ໃນເໝືອງ',  'ລານເຊົ່າ', 'https://www.googlemap.com', 10, 2000)`,
        [
          "ລານພັກແຮ່ທາດທ້ວຍຊາດ",
          "ບ້ານທຸ່ມຫົນ, ເມືອງເລົ່າງາມ, ແຂວງໄຊສົມບູນ",
          aidcName,
        ],
      );
    }
  }

  stockpileColumnSyncDone = true;
}

export class StockpilesService {
  /**
   * Insert a new stockpile row. Only the fields the UI form captures
   * are accepted; the controller is responsible for ownership scoping
   * (which company the row belongs to). Returns the inserted row.
   */
  static async create(input: {
    name: string;
    location?: string | null;
    companyId?: number | null;
    companyName?: string | null;
    yardType?: string | null;
    ownership?: string | null;
    mapUrl?: string | null;
    sizeHectare?: number | null;
    capacityTons?: number | null;
  }) {
    await ensureStockpileColumns();
    const r = await pool.query(
      `INSERT INTO stockpiles
         (name, location, company_id, company_name,
          yard_type, ownership, map_url, size_hectare, capacity_tons)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        input.name,
        input.location ?? null,
        input.companyId ?? null,
        input.companyName ?? null,
        input.yardType ?? null,
        input.ownership ?? null,
        input.mapUrl ?? null,
        input.sizeHectare ?? null,
        input.capacityTons ?? null,
      ],
    );
    return r.rows[0];
  }

  /**
   * Partial update — undefined fields are left alone, null fields are
   * cleared. The id parameter is validated as an integer before the
   * query runs.
   */
  static async update(
    id: number,
    patch: Partial<{
      name: string;
      location: string | null;
      yardType: string | null;
      ownership: string | null;
      mapUrl: string | null;
      sizeHectare: number | null;
      capacityTons: number | null;
    }>,
  ) {
    await ensureStockpileColumns();
    const sets: string[] = [];
    const vals: any[] = [];
    let i = 1;
    const map: Record<string, string> = {
      name: "name",
      location: "location",
      yardType: "yard_type",
      ownership: "ownership",
      mapUrl: "map_url",
      sizeHectare: "size_hectare",
      capacityTons: "capacity_tons",
    };
    for (const [k, col] of Object.entries(map)) {
      const v = (patch as any)[k];
      if (v === undefined) continue;
      sets.push(`${col} = $${i++}`);
      vals.push(v);
    }
    if (sets.length === 0) {
      // No-op patch; just return the existing row.
      const cur = await pool.query(
        `SELECT * FROM stockpiles WHERE id = $1`,
        [id],
      );
      return cur.rows[0] ?? null;
    }
    vals.push(id);
    const r = await pool.query(
      `UPDATE stockpiles SET ${sets.join(", ")} WHERE id = $${i} RETURNING *`,
      vals,
    );
    return r.rows[0] ?? null;
  }

  /**
   * Hard delete. Also clears dependent rows in stockpile_zones +
   * stockpile_transactions so the FK constraints don't trip.
   */
  static async remove(id: number) {
    await ensureStockpileColumns();
    await pool.query(
      `DELETE FROM stockpile_transactions WHERE stockpile_id = $1`,
      [id],
    );
    await pool.query(
      `DELETE FROM stockpile_zones WHERE stockpile_id = $1`,
      [id],
    );
    const r = await pool.query(
      `DELETE FROM stockpiles WHERE id = $1 RETURNING id`,
      [id],
    );
    return (r.rowCount ?? 0) > 0;
  }

  static async getAll(companyId?: number) {
    await ensureStockpileColumns();
    const allStockpiles = await db.select().from(stockpilesTable);
    const stockpiles = companyId
      ? allStockpiles.filter((s) => s.companyId === companyId)
      : allStockpiles;

    // Fetch zones and transactions to assemble the data structure
    const allZones = await db.select().from(stockpileZonesTable);
    const allTransactions = await db.select().from(stockpileTransactionsTable);
    const unassignedLedgerByYard = new Map<
      number,
      { current: number; mineral: string | null }
    >();
    try {
      const ledgerRows = await pool.query(
        `SELECT stockyard_id,
                COALESCE(SUM(qty_in) - SUM(qty_out), 0) AS current,
                (ARRAY_AGG(mineral_type ORDER BY created_at DESC))[1] AS mineral
           FROM mineral_ledger_transactions
          WHERE stockyard_id IS NOT NULL
            AND zone_id IS NULL
            AND status <> 'void'
          GROUP BY stockyard_id`,
      );
      for (const row of ledgerRows.rows) {
        unassignedLedgerByYard.set(Number(row.stockyard_id), {
          current: Number(row.current ?? 0),
          mineral: row.mineral ?? null,
        });
      }
    } catch {
      // Older dev databases may not have the ledger table yet. Stockyard
      // reads should still work; they will just omit legacy unassigned rows.
    }

    // Assemble nested structure
    return stockpiles.map(sp => {
      const unassignedLedger = unassignedLedgerByYard.get(sp.id);
      return {
        id: sp.id.toString(), // UI expects string id like "sp-1"
        name: sp.name,
        location: sp.location,
        alert: sp.alert,
        staff: sp.staff,
        cctvId: sp.cctvId,
        company: sp.companyName,
        // Fields used by company detail page
        companyId: sp.companyId ?? null,
        companyName: sp.companyName ?? null,
        yardType: (sp as any).yardType ?? null,
        ownership: (sp as any).ownership ?? null,
        mapUrl: (sp as any).mapUrl ?? null,
        sizeHectare: (sp as any).sizeHectare != null ? Number((sp as any).sizeHectare) : null,
        capacityTons: (sp as any).capacityTons != null ? Number((sp as any).capacityTons) : null,
        unassignedLedgerCurrent: unassignedLedger?.current ?? 0,
        unassignedLedgerMineral: unassignedLedger?.mineral ?? null,
        zones: allZones
          .filter(z => z.stockpileId === sp.id)
          .map(z => ({
            id: z.zoneCode,
            mineral: z.mineralType,
            grade: Number(z.grade),
            capacity: Number(z.capacity),
            current: Number(z.currentAmount),
            status: z.status
          })),
        trucks: allTransactions
          .filter(t => t.stockpileId === sp.id)
          .slice(0, 10) // Limit to recent 10 for dashboard
          .map(t => {
            const zone = allZones.find(z => z.id === t.zoneId);
            return {
              id: t.id.toString(),
              plate: t.truckPlate,
              zone: zone?.zoneCode || "",
              qty: Number(t.quantity),
              time: t.transactionTime.toISOString().split("T")[1].substring(0, 5),
              action: t.action
            }
          })
      };
    });
  }
}
