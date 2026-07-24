import { Router } from "express";
import { pool } from "../db";

const router = Router();

let notificationSchemaReady: Promise<void> | null = null;
async function ensureNotificationSchema(): Promise<void> {
  if (!notificationSchemaReady) {
    notificationSchemaReady = (async () => {
      // Idempotent — these run once per process boot and on later requests
      // are no-ops because of IF NOT EXISTS.
      await pool.query(
        `ALTER TABLE calculations
           ADD COLUMN IF NOT EXISTS is_read boolean DEFAULT false`,
      );
      await pool.query(
        `ALTER TABLE permit_requests
           ADD COLUMN IF NOT EXISTS is_read boolean DEFAULT false`,
      );
      await pool.query(
        `ALTER TABLE permit_requests
           ADD COLUMN IF NOT EXISTS created_at timestamp DEFAULT now()`,
      );
    })().catch((err) => {
      notificationSchemaReady = null;
      throw err;
    });
  }
  return notificationSchemaReady;
}

/**
 * GET /api/notifications/unread-counts
 * Returns the number of unread rows in each module the sidebar surfaces.
 * Used by the FE to render the red badge counts.
 */
router.get("/unread-counts", async (_req, res) => {
  try {
    await ensureNotificationSchema();

    const [calcRes, permitRes] = await Promise.all([
      pool.query(
        `SELECT COUNT(*)::int AS n
           FROM calculations
          WHERE is_read IS NOT TRUE`,
      ),
      pool.query(
        `SELECT COUNT(*)::int AS n
           FROM permit_requests
          WHERE is_read IS NOT TRUE`,
      ),
    ]);

    res.json({
      status: "ok",
      data: {
        calculations: calcRes.rows[0]?.n ?? 0,
        permits: permitRes.rows[0]?.n ?? 0,
      },
    });
  } catch (err) {
    console.error("GET /notifications/unread-counts error:", err);
    res.json({ status: "ok", data: { calculations: 0, permits: 0 } });
  }
});

/**
 * POST /api/notifications/calculations/:id/mark-read
 * Marks a single calculation as read. Idempotent.
 */
router.post("/calculations/:id/mark-read", async (req, res) => {
  try {
    await ensureNotificationSchema();
    const id = req.params.id;
    const result = await pool.query(
      `UPDATE calculations SET is_read = true WHERE id = $1 RETURNING id`,
      [id],
    );
    if (!result.rowCount) {
      res.status(404).json({ status: "error", error: "Calculation not found" });
      return;
    }
    res.json({ status: "ok", data: { id: result.rows[0].id, is_read: true } });
  } catch (err: any) {
    console.error("POST /notifications/calculations/:id/mark-read error:", err);
    res.status(500).json({ status: "error", error: err.message });
  }
});

/**
 * POST /api/notifications/permits/:id/mark-read
 * Marks a single permit_request (mineral movement) as read. Idempotent.
 */
router.post("/permits/:id/mark-read", async (req, res) => {
  try {
    await ensureNotificationSchema();
    const id = Number(req.params.id);
    if (!Number.isFinite(id)) {
      res.status(400).json({ status: "error", error: "Invalid id" });
      return;
    }
    const result = await pool.query(
      `UPDATE permit_requests SET is_read = true WHERE id = $1 RETURNING id`,
      [id],
    );
    if (!result.rowCount) {
      res.status(404).json({ status: "error", error: "Permit not found" });
      return;
    }
    res.json({ status: "ok", data: { id: result.rows[0].id, is_read: true } });
  } catch (err: any) {
    console.error("POST /notifications/permits/:id/mark-read error:", err);
    res.status(500).json({ status: "error", error: err.message });
  }
});

export { router as notificationsSyncRouter };
