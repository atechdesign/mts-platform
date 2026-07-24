import { Router } from "express";
import { db } from "../db";
import { attendanceTable, otRequestsTable, kpiDataTable } from "../db";
import { eq, and, desc } from "drizzle-orm";

const router = Router();

// ── Attendance ───────────────────────────────────────────────
router.get("/internal/attendance", async (req, res) => {
  try {
    const { staff_id, month } = req.query as Record<string, string>;
    const conditions = [];
    if (staff_id) conditions.push(eq(attendanceTable.staffId, staff_id));
    if (month) conditions.push(eq(attendanceTable.month, month));

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(attendanceTable)
            .where(and(...conditions))
        : await db.select().from(attendanceTable);

    // Flatten data field into row for backward compatibility
    const result = rows.map((r) => ({
      ...r,
      ...((r.data as Record<string, any>) || {}),
    }));
    res.json(result);
  } catch (e: any) {
    console.error("[internal] GET /internal/attendance failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ── OT Requests ──────────────────────────────────────────────
router.get("/internal/ot-requests", async (req, res) => {
  try {
    const { staff_id, status } = req.query as Record<string, string>;
    const conditions = [];
    if (staff_id) conditions.push(eq(otRequestsTable.staffId, staff_id));
    if (status && status !== "all")
      conditions.push(eq(otRequestsTable.status, status));

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(otRequestsTable)
            .where(and(...conditions))
            .orderBy(desc(otRequestsTable.createdAt))
        : await db
            .select()
            .from(otRequestsTable)
            .orderBy(desc(otRequestsTable.createdAt));

    // Convert to legacy format
    const result = rows.map((r) => ({
      id: `ot_${r.id}`,
      staff_id: r.staffId,
      staff_name: r.staffName,
      date: r.date,
      hours: r.hours,
      reason: r.reason,
      status: r.status,
      approved_by: r.approvedBy,
      created_at: r.createdAt?.toISOString?.() ?? r.createdAt,
    }));
    res.json(result);
  } catch (e: any) {
    console.error("[internal] GET /internal/ot-requests failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.post("/internal/ot-requests", async (req, res) => {
  try {
    const [entry] = await db
      .insert(otRequestsTable)
      .values({
        staffId: req.body.staff_id || "",
        staffName: req.body.staff_name || "",
        date: req.body.date || "",
        hours: req.body.hours ? String(req.body.hours) : "0",
        reason: req.body.reason || "",
        status: "pending",
      })
      .returning();

    res.status(201).json({
      id: `ot_${entry.id}`,
      staff_id: entry.staffId,
      staff_name: entry.staffName,
      date: entry.date,
      hours: entry.hours,
      reason: entry.reason,
      status: entry.status,
      approved_by: entry.approvedBy,
    });
  } catch (e: any) {
    console.error("[internal] POST /internal/ot-requests failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.patch("/internal/ot-requests/:id", async (req, res) => {
  const rawId = req.params.id;
  // Parse numeric ID from legacy format "ot_123" or plain "123"
  const numericId = parseInt(rawId.replace(/^ot_/, ""), 10);
  if (isNaN(numericId)) {
    res.status(400).json({ error: "Invalid ID" });
    return;
  }

  try {
    const updateData: Record<string, any> = {};
    if (req.body.status) updateData.status = req.body.status;
    if (req.body.approved_by) updateData.approvedBy = req.body.approved_by;

    const [updated] = await db
      .update(otRequestsTable)
      .set(updateData)
      .where(eq(otRequestsTable.id, numericId))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    res.json({
      id: `ot_${updated.id}`,
      staff_id: updated.staffId,
      staff_name: updated.staffName,
      date: updated.date,
      hours: updated.hours,
      reason: updated.reason,
      status: updated.status,
      approved_by: updated.approvedBy,
    });
  } catch (e: any) {
    console.error(
      "[internal] PATCH /internal/ot-requests/:id failed:",
      e.message,
    );
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

// ── KPI ───────────────────────────────────────────────────────
router.get("/internal/kpi", async (req, res) => {
  try {
    const { staff_id, quarter } = req.query as Record<string, string>;
    const conditions = [];
    if (staff_id) conditions.push(eq(kpiDataTable.staffId, staff_id));
    if (quarter) conditions.push(eq(kpiDataTable.quarter, quarter));

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(kpiDataTable)
            .where(and(...conditions))
        : await db.select().from(kpiDataTable);

    // Flatten data field into row for backward compatibility
    const result = rows.map((r) => ({
      ...r,
      ...((r.data as Record<string, any>) || {}),
      id: `kpi_${r.id}`,
      staff_id: r.staffId,
      staff_name: r.staffName,
      approved: r.approved === 1,
    }));
    res.json(result);
  } catch (e: any) {
    console.error("[internal] GET /internal/kpi failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.patch("/internal/kpi/:id", async (req, res) => {
  const rawId = req.params.id;
  const numericId = parseInt(rawId.replace(/^kpi_/, ""), 10);
  if (isNaN(numericId)) {
    res.status(400).json({ error: "Invalid ID" });
    return;
  }

  try {
    const updateData: Record<string, any> = {};
    if (req.body.score !== undefined) updateData.score = String(req.body.score);
    if (req.body.target !== undefined)
      updateData.target = String(req.body.target);
    if (req.body.quarter) updateData.quarter = req.body.quarter;
    updateData.approved = 1;
    updateData.approvedAt = new Date().toISOString();

    const [updated] = await db
      .update(kpiDataTable)
      .set(updateData)
      .where(eq(kpiDataTable.id, numericId))
      .returning();

    if (!updated) {
      res.status(404).json({ error: "Not found" });
      return;
    }

    res.json({
      ...updated,
      ...((updated.data as Record<string, any>) || {}),
      id: `kpi_${updated.id}`,
      staff_id: updated.staffId,
      approved: updated.approved === 1,
    });
  } catch (e: any) {
    console.error("[internal] PATCH /internal/kpi/:id failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

export default router;
