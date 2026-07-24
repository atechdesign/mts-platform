import { Router, Request, Response } from "express";
import { db, systemConfigTable } from "../db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/require-auth";
import { isValidGeoJsonPolygon } from "../lib/concession-project-input";

const router = Router();

function buildPolygonKey(id: string) {
  return `concession_polygon:${id}`;
}

router.get(
  "/concessions/:id/polygon",
  requireAuth,
  async (req: Request, res: Response) => {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  try {
    const rows = await db
      .select({ data: systemConfigTable.data })
      .from(systemConfigTable)
      .where(eq(systemConfigTable.key, buildPolygonKey(id)));
    const polygon =
      rows.length > 0 && isValidGeoJsonPolygon(rows[0].data)
        ? rows[0].data
        : null;
    res.json({ id, polygon });
  } catch (err) {
    console.error("[concession-polygons] GET failed:", err);
    res.status(500).json({ error: "Failed to load polygon" });
  }
  },
);

async function savePolygon(req: Request, res: Response) {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const { polygon } = req.body as { polygon?: unknown };
  if (!isValidGeoJsonPolygon(polygon)) {
    res
      .status(400)
      .json({ error: "polygon must be a valid GeoJSON Polygon object" });
    return;
  }
  try {
    await db
      .insert(systemConfigTable)
      .values({
        key: buildPolygonKey(id),
        data: polygon,
      })
      .onConflictDoUpdate({
        target: systemConfigTable.key,
        set: {
          data: polygon,
          updatedAt: new Date(),
        },
      });
    res.json({ id, polygon, saved: true });
  } catch (err) {
    console.error("[concession-polygons] SAVE failed:", err);
    res.status(500).json({ error: "Failed to save polygon" });
  }
}

router.post("/concessions/:id/polygon", requireAuth, savePolygon);
router.put("/concessions/:id/polygon", requireAuth, savePolygon);

export default router;
