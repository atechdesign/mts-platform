import { Router } from "express";
import { pool } from "../db";
import { requireAuth } from "../middlewares/require-auth";
import { canonicalRoleId } from "../middlewares/require-role";
import {
  collapseCompanyCalcStatus,
  companyCalcStatusLabelLao,
} from "../lib/resource-movement-workflow";

/**
 * AI-267 — company-facing read of the resource-calculation / movement-tracking
 * flow (ໂມດູນຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ). The admin portal keeps using the richer
 * `/api/calculations` endpoints; this router is the ONLY calc surface a company
 * user is meant to hit, and it enforces two hard rules the requester locked:
 *
 *   1. Scope is taken from the authenticated `companyId` (mts_auth), NEVER from a
 *      URL/query param — a company can only ever read its own records.
 *   2. Every record is collapsed to the 3 company-facing statuses
 *      (ລໍຖ້າຄິດໄລ່ / ລໍຖ້າຊຳລະ / ອອກໃບຢັ້ງຢືນແລ້ວ). The internal per-department
 *      signature steps are stripped so the portal cannot see which ກົມ is signing.
 *
 * Mounted at /api (see routes/index.ts) → GET /api/resource-calculations.
 */

const router = Router();

const GOV_ROLES = new Set([
  "super_admin",
  "admin",
  "gov",
  "government",
  "minister",
  "vice_minister",
]);

function isGovRole(role: string | undefined | null): boolean {
  return GOV_ROLES.has(canonicalRoleId(role));
}

/** Company-facing projection — deliberately omits workflow_steps + raw status. */
function toCompanyView(row: any) {
  const companyStatus = collapseCompanyCalcStatus(row.status);
  const issued = companyStatus === "issued";
  return {
    id: row.id,
    companyId: row.company_id != null ? Number(row.company_id) : null,
    mineral: row.mineral ?? null,
    quantity: row.quantity ?? null,
    status: companyStatus,
    statusLabel: companyCalcStatusLabelLao(companyStatus),
    createdAt: row.created_at
      ? new Date(row.created_at).toISOString()
      : null,
    // Certificates are only surfaced once the flow reaches "issued".
    calculationDocumentNumber: row.document_number || null,
    commitmentCertificateNumber: issued ? row.cert_doc_number || null : null,
    // A company must be able to act only in the pending_payment bucket.
    payable: companyStatus === "pending_payment",
  };
}

/**
 * GET /api/resource-calculations?scope=company
 * Company user → their own records only. A government user may pass
 * `?companyId=` to inspect one company (kept for admin support tooling), but the
 * default and the `scope=company` contract always bind to the caller's company.
 */
router.get("/resource-calculations", requireAuth, async (req, res) => {
  try {
    const authCompanyId =
      req.user?.companyId != null ? Number(req.user.companyId) : undefined;
    const gov = isGovRole(req.user?.role);

    let companyId: number | undefined = authCompanyId;
    if (companyId === undefined && gov) {
      const q = Number(req.query.companyId);
      if (Number.isFinite(q) && q > 0) companyId = q;
    }

    if (companyId === undefined) {
      res.status(400).json({
        error: "Company scope could not be resolved from the authenticated user",
        code: "COMPANY_SCOPE_REQUIRED",
      });
      return;
    }

    const { rows } = await pool.query(
      `SELECT id, company_id, mineral, quantity, status, created_at,
              document_number, cert_doc_number
         FROM calculations
        WHERE company_id = $1
        ORDER BY created_at DESC NULLS LAST, id DESC`,
      [companyId],
    );
    res.json({ status: "ok", data: rows.map(toCompanyView) });
  } catch (e: any) {
    res.status(500).json({ error: e?.message ?? "Server error" });
  }
});

export default router;
