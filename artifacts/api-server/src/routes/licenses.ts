import { Router } from "express";
import { db, licensesTable } from "../db";
import { eq, or, isNull, ilike, and, desc } from "drizzle-orm";
import { requireAuth } from "../middlewares/require-auth";
import {
  resolveCompanyForUser,
  shouldForceOwnCompany,
} from "../lib/resolve-company";

const router = Router();

/**
 * The company id a company-portal caller is locked to, or `null` for a
 * government caller who may read any company. `0` when a company role has no
 * resolvable company (matches nothing rather than leaking all).
 */
async function resolveScopedCompanyId(req: {
  user?: { id: string; role: string };
}): Promise<number | null> {
  if (!req.user || !shouldForceOwnCompany(req.user.role)) return null;
  const company = await resolveCompanyForUser(req.user.id);
  return company?.id ?? 0;
}

/** Assert a company caller owns license `id`; returns null when allowed. */
async function assertOwnLicense(
  req: { user?: { id: string; role: string } },
  id: number,
): Promise<{ status: number; error: string } | null> {
  const scopedId = await resolveScopedCompanyId(req);
  if (scopedId === null) return null;
  const [row] = await db
    .select({ companyId: licensesTable.companyId })
    .from(licensesTable)
    .where(eq(licensesTable.id, id));
  if (!row) return { status: 404, error: "Not found" };
  if (row.companyId !== scopedId) return { status: 404, error: "Not found" };
  return null;
}

router.get("/licenses", requireAuth, async (req, res) => {
  try {
    const { type, company, status } = req.query as Record<string, string>;
    const scopedId = await resolveScopedCompanyId(req);

    const filters = [
      or(eq(licensesTable.deleted, false), isNull(licensesTable.deleted)),
    ];
    // Company-portal callers only ever see their OWN company's licenses.
    if (scopedId !== null) filters.push(eq(licensesTable.companyId, scopedId));
    if (type) filters.push(ilike(licensesTable.licenseType, `%${type}%`));
    if (company) filters.push(ilike(licensesTable.companyName, `%${company}%`));
    if (status) filters.push(eq(licensesTable.status, status));

    const rows = await db
      .select()
      .from(licensesTable)
      .where(and(...filters))
      .orderBy(desc(licensesTable.createdAt));
    res.json(rows);
  } catch (err) {
    console.error("[licenses] GET /api/licenses error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/licenses/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    const rows = await db
      .select()
      .from(licensesTable)
      .where(eq(licensesTable.id, id));
    if (!rows.length) return res.status(404).json({ error: "Not found" });
    // Company callers may only read their own company's license.
    const scopedId = await resolveScopedCompanyId(req);
    if (scopedId !== null && rows[0].companyId !== scopedId) {
      return res.status(404).json({ error: "Not found" });
    }
    return res.json(rows[0]);
  } catch (err) {
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/licenses/by-company/:companyId", requireAuth, async (req, res) => {
  try {
    let companyId = parseInt(String(req.params.companyId));
    if (isNaN(companyId))
      return res.status(400).json({ error: "Invalid companyId" });
    // A company caller may only read its own id, regardless of the path param.
    const scopedId = await resolveScopedCompanyId(req);
    if (scopedId !== null) {
      if (scopedId !== companyId) {
        return res.status(403).json({ error: "forbidden" });
      }
      companyId = scopedId;
    }
    const rows = await db
      .select()
      .from(licensesTable)
      .where(
        and(
          eq(licensesTable.companyId, companyId),
          or(eq(licensesTable.deleted, false), isNull(licensesTable.deleted)),
        ),
      )
      .orderBy(desc(licensesTable.createdAt));
    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/licenses", requireAuth, async (req, res) => {
  try {
    const body = req.body;
    if (!body.licenseTitle || !body.licenseType) {
      return res
        .status(400)
        .json({ error: "licenseTitle and licenseType are required" });
    }
    // Force a company caller to create licenses under its OWN company.
    const scopedId = await resolveScopedCompanyId(req);
    const companyId =
      scopedId !== null
        ? scopedId
        : body.companyId
          ? parseInt(body.companyId)
          : null;
    const inserted = await db
      .insert(licensesTable)
      .values({
        companyId,
        companyName: body.companyName,
        licenseTitle: body.licenseTitle,
        licenseType: body.licenseType,
        licenseNo: body.licenseNo,
        issuedDate: body.issuedDate,
        expiryDate: body.expiryDate,
        renewalDate: body.renewalDate,
        issuedBy: body.issuedBy,
        province: body.province,
        minerals: body.minerals,
        area: body.area,
        feeAmountLak: body.feeAmountLak,
        feeAmountUsd: body.feeAmountUsd,
        fileUrl: body.fileUrl,
        note: body.note,
        status: body.status || "active",
        deleted: false,
      })
      .returning();
    return res.status(201).json(inserted[0]);
  } catch (err) {
    console.error("[licenses] POST error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/licenses/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    const denied = await assertOwnLicense(req, id);
    if (denied) return res.status(denied.status).json({ error: denied.error });
    const body = req.body;
    const updated = await db
      .update(licensesTable)
      .set({
        companyId: body.companyId ? parseInt(body.companyId) : undefined,
        companyName: body.companyName,
        licenseTitle: body.licenseTitle,
        licenseType: body.licenseType,
        licenseNo: body.licenseNo,
        issuedDate: body.issuedDate,
        expiryDate: body.expiryDate,
        renewalDate: body.renewalDate,
        issuedBy: body.issuedBy,
        province: body.province,
        minerals: body.minerals,
        area: body.area,
        feeAmountLak: body.feeAmountLak,
        feeAmountUsd: body.feeAmountUsd,
        fileUrl: body.fileUrl,
        note: body.note,
        status: body.status,
        updatedAt: new Date(),
      })
      .where(eq(licensesTable.id, id))
      .returning();
    if (!updated.length) return res.status(404).json({ error: "Not found" });
    return res.json(updated[0]);
  } catch (err) {
    return res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/licenses/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id));
    if (isNaN(id)) return res.status(400).json({ error: "Invalid id" });
    const denied = await assertOwnLicense(req, id);
    if (denied) return res.status(denied.status).json({ error: denied.error });
    await db
      .update(licensesTable)
      .set({ deleted: true, updatedAt: new Date() })
      .where(eq(licensesTable.id, id));
    return res.json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
