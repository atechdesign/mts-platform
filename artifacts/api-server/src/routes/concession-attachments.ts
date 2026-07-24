import { Router, Request, Response } from "express";
import { db, systemConfigTable } from "../db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/require-auth";

// Stores the four attachment lists (license docs, work permits, equipment,
// machinery) for a concession project. We piggyback on system_config (the same
// generic key/value store used by concession-polygons) so we don't need to
// add four new tables for what is, today, simple per-project metadata.
//
// Storage key: concession_attachments:<projectId>
// Stored shape: { licenses, workPermits, equipment, machinery }

const router = Router();

type AttachmentLists = {
  licenses: any[];
  workPermits: any[];
  equipment: any[];
  machinery: any[];
};

const EMPTY_LISTS: AttachmentLists = {
  licenses: [],
  workPermits: [],
  equipment: [],
  machinery: [],
};

function buildKey(id: string) {
  return `concession_attachments:${id}`;
}

function asArray(value: unknown): any[] {
  return Array.isArray(value) ? value : [];
}

function normalizeLists(value: unknown): AttachmentLists {
  if (!value || typeof value !== "object") return { ...EMPTY_LISTS };
  const v = value as Record<string, unknown>;
  return {
    licenses: asArray(v.licenses),
    workPermits: asArray(v.workPermits),
    equipment: asArray(v.equipment),
    machinery: asArray(v.machinery),
  };
}

router.get(
  "/concessions/:id/attachments",
  async (req: Request, res: Response) => {
    const id = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;
    try {
      const rows = await db
        .select({ data: systemConfigTable.data })
        .from(systemConfigTable)
        .where(eq(systemConfigTable.key, buildKey(id)));
      const lists =
        rows.length > 0 ? normalizeLists(rows[0].data) : { ...EMPTY_LISTS };
      res.json({ id, ...lists });
    } catch (err) {
      console.error("[concession-attachments] GET failed:", err);
      res.status(500).json({ error: "Failed to load attachments" });
    }
  },
);

async function saveAttachments(req: Request, res: Response) {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const lists = normalizeLists(req.body);
  try {
    await db
      .insert(systemConfigTable)
      .values({ key: buildKey(id), data: lists })
      .onConflictDoUpdate({
        target: systemConfigTable.key,
        set: { data: lists, updatedAt: new Date() },
      });
    res.json({ id, ...lists, saved: true });
  } catch (err) {
    console.error("[concession-attachments] SAVE failed:", err);
    res.status(500).json({ error: "Failed to save attachments" });
  }
}

router.post("/concessions/:id/attachments", requireAuth, saveAttachments);
router.put("/concessions/:id/attachments", requireAuth, saveAttachments);

export default router;
