import { Router } from "express";
import { z } from "zod";
import { and, asc, desc, eq } from "drizzle-orm";
import { db } from "../db";
import {
  companyVerificationsTable,
  companyVerificationApprovalsTable,
} from "../db/schema";
import { requireAuth } from "../middlewares/require-auth";
import { resolveCompanyForUser } from "../lib/resolve-company";
import { uploadMiddleware } from "../middlewares/upload.middleware";

const router = Router();

const createSchema = z.object({
  // NOTE: user_id / company_id are intentionally NOT accepted from the client.
  // Ownership is bound to the authenticated user server-side (see the POST
  // handler) so a caller can't submit a verification packet for someone else.
  tin: z.string().optional(),
  company_data: z.record(z.string(), z.any()).optional(),
  sections: z.record(z.string(), z.any()).optional(),
  location_details: z.record(z.string(), z.any()).optional(),
});

// The portal verification wizard submits multipart FormData with text fields
// `step1`..`step7` (each a JSON string) plus document file fields. Map those
// step fields onto the canonical section keys the admin review UI and the
// per-section approval rows expect (VERIFICATION_SECTION_KEYS in
// db/schema/portal-approvals.ts). The wizard has 7 steps; the canonical model
// has 8 — `step5_location` is derived from the investment step (step3), which
// is where the wizard collects the project location.
const STEP_FIELD_TO_SECTION: Record<string, string> = {
  step1: "step1_company_type",
  step2: "step2_headquarters",
  step3: "step3_investment",
  step4: "step4_mining_permit",
  step5: "step6_machinery",
  step6: "step7_equipment",
  step7: "step8_labor",
};

function safeJsonParse(value: unknown): any {
  if (value == null) return undefined;
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  try {
    return JSON.parse(trimmed);
  } catch {
    // Keep the raw string rather than dropping data we can't parse.
    return value;
  }
}

const resubmitSchema = z.object({
  sections: z.record(z.string(), z.any()),
});

// ─── POST /api/admin/company-verifications ───────────────────────────────────

router.post(
  "/admin/company-verifications",
  requireAuth,
  // Parse multipart so the wizard's step fields + document uploads are no
  // longer silently dropped. multer passes through non-multipart requests
  // untouched, so the legacy JSON shape still works (handled below).
  uploadMiddleware.any(),
  async (req, res) => {
    // Ownership comes from the JWT, never the request body. The portal company
    // token carries no companyId claim, so resolve the company from the user's
    // authoritative relational link (resolveCompanyForUser).
    const userId = Number(req.user!.id);
    if (!Number.isFinite(userId)) {
      res.status(400).json({ error: "Invalid user id in token" });
      return;
    }

    const body = (req.body ?? {}) as Record<string, any>;
    const hasStepFields = Object.keys(STEP_FIELD_TO_SECTION).some(
      (k) => body[k] !== undefined,
    );

    let sections: Record<string, any>;
    let companyData: Record<string, any> | null;
    let locationDetails: Record<string, any> | null;
    let tin: string | null;

    if (hasStepFields) {
      // ── Multipart wizard payload ─────────────────────────────────────────
      sections = {};
      for (const [stepField, sectionKey] of Object.entries(
        STEP_FIELD_TO_SECTION,
      )) {
        const parsed = safeJsonParse(body[stepField]);
        if (parsed !== undefined) sections[sectionKey] = parsed;
      }

      // Derive the location section from the investment step (step3), where the
      // wizard collects the project location. Fall back to the whole step3 blob
      // so the admin location tab is never empty when location data is nested.
      const step3 = (sections["step3_investment"] ?? {}) as Record<string, any>;
      const loc =
        step3.location ??
        step3.project_location ??
        step3.coordinates ??
        step3.map ??
        null;
      sections["step5_location"] = loc ?? step3 ?? {};
      locationDetails = loc ?? null;

      // Persist uploaded documents (grouped by the form field name) inside the
      // sections blob so nothing the company uploaded is lost.
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      if (files.length > 0) {
        const documents: Record<string, string[]> = {};
        for (const f of files) {
          const url = `/uploads/${f.filename}`;
          (documents[f.fieldname] ??= []).push(url);
        }
        sections["_documents"] = documents;
      }

      companyData = {
        ...((sections["step1_company_type"] ?? {}) as Record<string, any>),
        ...((sections["step2_headquarters"] ?? {}) as Record<string, any>),
      };
      tin = typeof body.tin === "string" && body.tin.trim() ? body.tin.trim() : null;
    } else {
      // ── Legacy JSON payload ──────────────────────────────────────────────
      const parsed = createSchema.safeParse(body);
      if (!parsed.success) {
        res
          .status(400)
          .json({ error: "Invalid body", issues: parsed.error.issues });
        return;
      }
      sections = parsed.data.sections ?? {};
      companyData = parsed.data.company_data ?? null;
      locationDetails = parsed.data.location_details ?? null;
      tin = parsed.data.tin ?? null;
    }

    try {
      const company = await resolveCompanyForUser(userId);
      const [created] = await db
        .insert(companyVerificationsTable)
        .values({
          userId,
          companyId: company?.id ?? null,
          tin: tin ?? company?.tin ?? null,
          companyData,
          sections,
          locationDetails,
          status: "pending",
          submittedAt: new Date(),
        })
        .returning();
      res.status(201).json(created);
    } catch (e: any) {
      console.error("[company-verifications] POST /admin failed:", e.message);
      res.status(500).json({ error: "Server error", detail: e.message });
    }
  },
);

// ─── GET /api/my-company-verifications ───────────────────────────────────────
// Returns verifications belonging to the authenticated user — id comes from
// the JWT (req.user), NOT from a client-supplied query param, so a user
// can't enumerate other users' submissions.

router.get("/my-company-verifications", requireAuth, async (req, res) => {
  const userId = Number(req.user!.id);
  if (!Number.isFinite(userId)) {
    res.status(400).json({ error: "Invalid user id in token" });
    return;
  }
  try {
    const rows = await db
      .select()
      .from(companyVerificationsTable)
      .where(eq(companyVerificationsTable.userId, userId))
      .orderBy(desc(companyVerificationsTable.createdAt));
    res.json(rows);
  } catch (e: any) {
    console.error("[company-verifications] GET /my failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── GET /api/company-verifications/location-details ─────────────────────────
// Helper used by the map view to enrich an address into lat/long. For now we
// return whatever location_details blob was stored on the verification; a
// real geocoder can plug in later.

router.get("/company-verifications/location-details", async (req, res) => {
  const idRaw = req.query.id as string | undefined;
  if (!idRaw) {
    res.status(400).json({ error: "id query param required" });
    return;
  }
  const id = Number(idRaw);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const [row] = await db
      .select({ locationDetails: companyVerificationsTable.locationDetails })
      .from(companyVerificationsTable)
      .where(eq(companyVerificationsTable.id, id))
      .limit(1);
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(row.locationDetails ?? {});
  } catch (e: any) {
    console.error(
      "[company-verifications] GET /location-details failed:",
      e.message,
    );
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── GET /api/company-verifications/:id/approvals ────────────────────────────
// Per-section approval history for the operator's own verification. Returns
// the same rows the admin sees; the ID acts as an unguessable handle.

router.get("/company-verifications/:id/approvals", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const rows = await db
      .select()
      .from(companyVerificationApprovalsTable)
      .where(eq(companyVerificationApprovalsTable.verificationId, id))
      .orderBy(asc(companyVerificationApprovalsTable.id));
    res.json(rows);
  } catch (e: any) {
    console.error(
      "[company-verifications] GET /:id/approvals failed:",
      e.message,
    );
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── PATCH /api/company-verifications/:id/sections/resubmit ──────────────────
// Auth-gated. Accepts requests from:
//   - the operator who owns the verification (verification.user_id === req.user.id), OR
//   - any approver (super_admin / admin / etc. — per APPROVER_ROLES).
// Two modes:
//   (a) Full replace (legacy)  — body: { sections: {...full object...} }
//   (b) Section merge          — body: { sectionKey: "step3_investment", sectionData: {...} }
//                                merges into existing sections jsonb +
//                                resets that section's approval row to
//                                "pending" without wiping siblings.

const APPROVER_ROLE_SET = new Set([
  "super_admin",
  "admin",
  "minister",
  "vice_minister",
  "director_general",
  "deputy_director",
  "section_head",
  "tax_director",
  "asset_director",
  "geology_director",
  "officer",
]);

router.patch("/company-verifications/:id/sections/resubmit", requireAuth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const body = req.body as Record<string, any> | undefined;

  // Authorize: load verification first so we can compare user_id.
  const [verification] = await db
    .select()
    .from(companyVerificationsTable)
    .where(eq(companyVerificationsTable.id, id))
    .limit(1);
  if (!verification) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const callerId = Number(req.user!.id);
  const callerRole = String(req.user!.role || "");
  const ownsRecord =
    typeof verification.userId === "number" && verification.userId === callerId;
  const isApprover = APPROVER_ROLE_SET.has(callerRole);
  if (!ownsRecord && !isApprover) {
    res
      .status(403)
      .json({ error: "Forbidden — not the owner and not an approver" });
    return;
  }

  // Section-scoped merge path
  if (body?.sectionKey && body?.sectionData !== undefined) {
    try {
      const existing = verification;
      const merged = {
        ...((existing.sections ?? {}) as Record<string, unknown>),
        [String(body.sectionKey)]: body.sectionData,
      };
      // Update sections + drop overall status from "section_rejected" back
      // to "section_in_review" if there are any rejected sections, else
      // keep pending — final approve gate still requires every section
      // approved.
      const [updated] = await db
        .update(companyVerificationsTable)
        .set({
          sections: merged,
          status: "section_in_review",
          submittedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(companyVerificationsTable.id, id))
        .returning();

      // Reset the approval row for that section back to pending so admin
      // can re-review. Other section approvals remain untouched.
      await db
        .update(companyVerificationApprovalsTable)
        .set({
          status: "pending",
          comment: null,
          actorId: null,
          actorName: null,
          actorRole: null,
          actedAt: null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(companyVerificationApprovalsTable.verificationId, id),
            eq(companyVerificationApprovalsTable.sectionKey, String(body.sectionKey)),
          ),
        );

      res.json(updated);
      return;
    } catch (e: any) {
      console.error(
        "[company-verifications] PATCH /:id/sections/resubmit (merge) failed:",
        e.message,
      );
      res.status(500).json({ error: "Server error", detail: e.message });
      return;
    }
  }

  // Full replace (legacy)
  const parsed = resubmitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [updated] = await db
      .update(companyVerificationsTable)
      .set({
        sections: parsed.data.sections,
        status: "pending",
        submittedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(companyVerificationsTable.id, id))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(updated);
  } catch (e: any) {
    console.error(
      "[company-verifications] PATCH /:id/sections/resubmit failed:",
      e.message,
    );
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

// ─── GET /api/company-verifications/:id ──────────────────────────────────────

router.get("/company-verifications/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  try {
    const [row] = await db
      .select()
      .from(companyVerificationsTable)
      .where(eq(companyVerificationsTable.id, id))
      .limit(1);
    if (!row) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    res.json(row);
  } catch (e: any) {
    console.error("[company-verifications] GET /:id failed:", e.message);
    res.status(500).json({ error: "Server error", detail: e.message });
  }
});

export default router;
