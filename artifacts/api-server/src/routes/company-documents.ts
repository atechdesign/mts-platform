import { Router } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { db } from "../db";
import { companyDocumentsTable } from "../db/schema";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/require-auth";
import {
  resolveCompanyForUser,
  shouldForceOwnCompany,
} from "../lib/resolve-company";

const router = Router();

// Company documents include ID-card scans, business-registry PDFs and logos.
// Require an authenticated caller and force company-portal users to their OWN
// company so they cannot read/write/delete another company's documents by
// passing a different companyId / document id.
router.use(requireAuth);

/**
 * The company id a company-portal caller is locked to, or `null` for a
 * government/officer caller who may act on any company. Returns `0` (matches no
 * company) when a company role has no resolvable company.
 */
async function resolveScopedCompanyId(req: {
  user?: { id: string; role: string };
}): Promise<number | null> {
  if (!req.user || !shouldForceOwnCompany(req.user.role)) return null;
  const company = await resolveCompanyForUser(req.user.id);
  return company?.id ?? 0;
}

const uploadDir = path.join(process.cwd(), "public", "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const upload = multer({
  storage,
  // Decode multipart filename param as UTF-8 so non-ASCII names (e.g. Lao) survive intact.
  defParamCharset: "utf8",
  limits: { fileSize: 30 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp",
    ];
    cb(null, allowed.includes(file.mimetype));
  },
});

router.get("/company-documents/:companyId", async (req, res) => {
  try {
    let companyId = parseInt(req.params.companyId);
    if (isNaN(companyId))
      return res.status(400).json({ error: "invalid companyId" });

    // Company callers may only read their own company's documents.
    const scopedId = await resolveScopedCompanyId(req);
    if (scopedId !== null) {
      if (scopedId !== companyId) {
        return res.status(403).json({ error: "forbidden" });
      }
      companyId = scopedId;
    }

    const docs = await db
      .select()
      .from(companyDocumentsTable)
      .where(eq(companyDocumentsTable.companyId, companyId))
      .orderBy(companyDocumentsTable.uploadedAt);
    return res.json(docs);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "failed" });
  }
});

router.post("/company-documents", upload.single("file"), async (req, res) => {
  try {
    const { docType, docName, uploadedBy } = req.body;
    let companyId = req.body.companyId;

    // A company caller can only upload against its own company — override any
    // client-supplied companyId with the JWT-resolved one.
    const scopedId = await resolveScopedCompanyId(req);
    if (scopedId !== null) companyId = scopedId;

    if (!companyId || !docType)
      return res.status(400).json({ error: "companyId and docType required" });

    let fileUrl: string | null = null;
    let fileSize: number | null = null;
    let mimeType: string | null = null;

    if (req.file) {
      fileUrl = `/uploads/${req.file.filename}`;
      fileSize = req.file.size;
      mimeType = req.file.mimetype;
    }

    const [doc] = await db
      .insert(companyDocumentsTable)
      .values({
        companyId: parseInt(companyId),
        docType,
        docName: docName || req.file?.originalname || null,
        fileUrl,
        fileSize,
        mimeType,
        uploadedBy: uploadedBy || null,
      })
      .returning();

    return res.json(doc);
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "upload failed" });
  }
});

router.delete("/company-documents/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ error: "invalid id" });
    const [doc] = await db
      .select()
      .from(companyDocumentsTable)
      .where(eq(companyDocumentsTable.id, id));
    if (!doc) return res.status(404).json({ error: "not found" });

    // A company caller can only delete a document that belongs to its own
    // company.
    const scopedId = await resolveScopedCompanyId(req);
    if (scopedId !== null && doc.companyId !== scopedId) {
      return res.status(403).json({ error: "forbidden" });
    }

    if (doc.fileUrl) {
      const filePath = path.join(process.cwd(), "public", doc.fileUrl);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    await db
      .delete(companyDocumentsTable)
      .where(eq(companyDocumentsTable.id, id));
    return res.json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "delete failed" });
  }
});

export default router;
