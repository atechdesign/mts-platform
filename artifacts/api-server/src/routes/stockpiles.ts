import { Router } from "express";
import {
  StockpilesController,
  assertOwnYard,
} from "../controllers/stockpiles.controller";
import { requireAuth } from "../middlewares/require-auth";
import { db, pool } from "../db";
import {
  stockpileZonesTable,
  stockpileTransactionsTable,
} from "../db/schema";
import { eq, and, desc } from "drizzle-orm";

const router = Router();

// All stockpile routes require auth (ADR 0005 hardening — yard inventory
// reads were previously public, leaking company stock levels).
router.get("/", requireAuth, StockpilesController.getAll);
router.post("/", requireAuth, StockpilesController.create);
router.put("/:id", requireAuth, StockpilesController.update);
router.delete("/:id", requireAuth, StockpilesController.remove);

/* ─────────────────────────── Zones (Phase 2) ───────────────────────────
   A yard subdivides its capacity into N zones, 1 zone = 1 mineral type.
   Drives the per-mineral KPI tiles on /stockyard + the company-detail
   tab. Schema in db/schema/stockpiles.ts. */

router.get("/:yardId/zones", requireAuth, async (req, res) => {
  try {
    const yardId = parseInt(String(req.params.yardId), 10);
    if (!Number.isFinite(yardId)) {
      return res.status(400).json({ error: "Invalid yardId" });
    }
    {
      const denied = await assertOwnYard(req, yardId);
      if (denied)
        return res.status(denied.status).json({ error: denied.error });
    }
    const rows = await db
      .select()
      .from(stockpileZonesTable)
      .where(eq(stockpileZonesTable.stockpileId, yardId))
      .orderBy(stockpileZonesTable.zoneCode);
    return res.json({ status: "ok", data: rows });
  } catch (err) {
    console.error("GET /stockpiles/:yardId/zones error:", err);
    return res.status(500).json({ status: "error", data: [] });
  }
});

router.post("/:yardId/zones", requireAuth, async (req, res) => {
  try {
    const yardId = parseInt(String(req.params.yardId), 10);
    if (!Number.isFinite(yardId)) {
      return res.status(400).json({ error: "Invalid yardId" });
    }
    {
      const denied = await assertOwnYard(req, yardId);
      if (denied)
        return res.status(denied.status).json({ error: denied.error });
    }
    const { zoneCode, mineralType, grade, capacity, currentAmount, status } =
      req.body ?? {};
    if (!zoneCode || !mineralType || capacity == null) {
      return res
        .status(400)
        .json({ error: "zoneCode, mineralType, capacity are required" });
    }
    const inserted = await db
      .insert(stockpileZonesTable)
      .values({
        stockpileId: yardId,
        zoneCode: String(zoneCode),
        mineralType: String(mineralType),
        grade: grade != null ? String(grade) : null,
        capacity: String(capacity),
        currentAmount: currentAmount != null ? String(currentAmount) : "0",
        status: status || "ປົກກະຕິ",
      })
      .returning();
    return res.json({ status: "ok", data: inserted[0] });
  } catch (err: any) {
    console.error("POST /stockpiles/:yardId/zones error:", err);
    return res.status(500).json({ status: "error", error: err.message });
  }
});

router.put("/:yardId/zones/:zoneId", requireAuth, async (req, res) => {
  try {
    const zoneId = parseInt(String(req.params.zoneId), 10);
    if (!Number.isFinite(zoneId)) {
      return res.status(400).json({ error: "Invalid zoneId" });
    }
    {
      const denied = await assertOwnYard(
        req,
        parseInt(String(req.params.yardId), 10),
      );
      if (denied)
        return res.status(denied.status).json({ error: denied.error });
    }
    const body: any = req.body ?? {};
    const patch: any = { updatedAt: new Date() };
    if (body.zoneCode !== undefined) patch.zoneCode = String(body.zoneCode);
    if (body.mineralType !== undefined)
      patch.mineralType = String(body.mineralType);
    if (body.grade !== undefined)
      patch.grade = body.grade != null ? String(body.grade) : null;
    if (body.capacity !== undefined) patch.capacity = String(body.capacity);
    if (body.currentAmount !== undefined)
      patch.currentAmount = String(body.currentAmount);
    if (body.status !== undefined) patch.status = String(body.status);
    const updated = await db
      .update(stockpileZonesTable)
      .set(patch)
      .where(eq(stockpileZonesTable.id, zoneId))
      .returning();
    if (!updated.length) return res.status(404).json({ error: "Not found" });
    return res.json({ status: "ok", data: updated[0] });
  } catch (err: any) {
    console.error("PUT /stockpiles/:yardId/zones/:zoneId error:", err);
    return res.status(500).json({ status: "error", error: err.message });
  }
});

router.delete("/:yardId/zones/:zoneId", requireAuth, async (req, res) => {
  try {
    const zoneId = parseInt(String(req.params.zoneId), 10);
    if (!Number.isFinite(zoneId)) {
      return res.status(400).json({ error: "Invalid zoneId" });
    }
    {
      const denied = await assertOwnYard(
        req,
        parseInt(String(req.params.yardId), 10),
      );
      if (denied)
        return res.status(denied.status).json({ error: denied.error });
    }
    // Clear dependent transactions first so the FK constraint doesn't trip.
    await pool.query(
      `DELETE FROM stockpile_transactions WHERE zone_id = $1`,
      [zoneId],
    );
    await db
      .delete(stockpileZonesTable)
      .where(eq(stockpileZonesTable.id, zoneId));
    return res.status(204).send();
  } catch (err: any) {
    console.error("DELETE /stockpiles/:yardId/zones/:zoneId error:", err);
    return res.status(500).json({ status: "error", error: err.message });
  }
});

/* ─────────────── Transactions / Movements (Phase 3) ──────────────
   Inflow / outflow ledger. POST atomically adjusts the parent zone's
   currentAmount and rejects out-flows that would drive it negative. */

router.get("/:yardId/transactions", requireAuth, async (req, res) => {
  try {
    const yardId = parseInt(String(req.params.yardId), 10);
    if (!Number.isFinite(yardId)) {
      return res.status(400).json({ error: "Invalid yardId" });
    }
    {
      const denied = await assertOwnYard(req, yardId);
      if (denied)
        return res.status(denied.status).json({ error: denied.error });
    }
    const zoneId = req.query.zoneId
      ? parseInt(String(req.query.zoneId), 10)
      : null;
    const baseWhere = zoneId
      ? and(
          eq(stockpileTransactionsTable.stockpileId, yardId),
          eq(stockpileTransactionsTable.zoneId, zoneId),
        )
      : eq(stockpileTransactionsTable.stockpileId, yardId);
    const rows = await db
      .select()
      .from(stockpileTransactionsTable)
      .where(baseWhere)
      .orderBy(desc(stockpileTransactionsTable.transactionTime))
      .limit(500);
    return res.json({ status: "ok", data: rows });
  } catch (err) {
    console.error("GET /stockpiles/:yardId/transactions error:", err);
    return res.status(500).json({ status: "error", data: [] });
  }
});

router.post(
  "/:yardId/zones/:zoneId/transactions",
  requireAuth,
  async (req, res) => {
    const yardId = parseInt(String(req.params.yardId), 10);
    const zoneId = parseInt(String(req.params.zoneId), 10);
    if (!Number.isFinite(yardId) || !Number.isFinite(zoneId)) {
      return res.status(400).json({ error: "Invalid yardId or zoneId" });
    }
    {
      const denied = await assertOwnYard(req, yardId);
      if (denied)
        return res.status(denied.status).json({ error: denied.error });
    }
    const { action, quantity, truckPlate, driverName, notes } = req.body ?? {};
    const qty = Number(quantity);
    if (!action || !["ເຂົ້າ", "ອອກ", "in", "out"].includes(String(action))) {
      return res
        .status(400)
        .json({ error: "action must be ເຂົ້າ/ອອກ (or in/out)" });
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ error: "quantity must be > 0" });
    }
    const normalizedAction =
      String(action) === "out" || String(action) === "ອອກ" ? "ອອກ" : "ເຂົ້າ";
    const sign = normalizedAction === "ເຂົ້າ" ? 1 : -1;
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      // Lock the zone row so a concurrent transaction can't double-spend.
      const zoneRes = await client.query(
        `SELECT id, current_amount, capacity FROM stockpile_zones WHERE id = $1 FOR UPDATE`,
        [zoneId],
      );
      if (zoneRes.rowCount === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ error: "Zone not found" });
      }
      const z = zoneRes.rows[0];
      const current = Number(z.current_amount ?? 0);
      const capacity = Number(z.capacity ?? 0);
      const next = current + sign * qty;
      if (next < 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: "Out-flow exceeds current amount",
          current,
          requested: qty,
        });
      }
      if (capacity > 0 && next > capacity) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          error: "In-flow would exceed zone capacity",
          capacity,
          current,
          incoming: qty,
        });
      }
      // 1) Insert the ledger entry
      const insertRes = await client.query(
        `INSERT INTO stockpile_transactions
           (stockpile_id, zone_id, truck_plate, action, quantity, driver_name, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          yardId,
          zoneId,
          truckPlate || null,
          normalizedAction,
          qty,
          driverName || null,
          notes || null,
        ],
      );
      // 2) Update zone.currentAmount + status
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
        [next, nextStatus, zoneId],
      );
      // 3) Touch parent yard
      await client.query(
        `UPDATE stockpiles SET updated_at = now() WHERE id = $1`,
        [yardId],
      );
      await client.query("COMMIT");
      return res.json({
        status: "ok",
        data: insertRes.rows[0],
        zone: { id: zoneId, currentAmount: next, status: nextStatus },
      });
    } catch (err: any) {
      try {
        await client.query("ROLLBACK");
      } catch {
        /* ignore */
      }
      console.error(
        "POST /stockpiles/:yardId/zones/:zoneId/transactions error:",
        err,
      );
      return res.status(500).json({ status: "error", error: err.message });
    } finally {
      client.release();
    }
  },
);

export { router as stockpilesRouter };
