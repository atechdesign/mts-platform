import { Request, Response, NextFunction } from "express";
import { and, eq } from "drizzle-orm";
import { db } from "../db";
import { companiesTable } from "../db/schema/companies";
import {
  APPROVAL_STATUS,
  FINAL_SECTION_KEY,
  companyVerificationApprovalsTable,
  companyVerificationsTable,
} from "../db/schema";
import { resolveCompanyForUser, isGovernmentRole } from "../lib/resolve-company";
import { companyVerificationApprovalService } from "../services/company-verification-approval.service";

/**
 * Business-verification gate (final-workflow ส่วນ​ที่ 1B).
 *
 * The spec says a company must have its business verification APPROVED before
 * it can request quotas or file sales declarations. This middleware enforces
 * that for company-side callers; government/officer roles bypass (they act on
 * behalf of any company).
 *
 * ⚠️ Enforcement is OPT-IN via env `MTS_ENFORCE_VERIFICATION_GATE`. It defaults
 * to OFF because the live dataset currently has *no* verified companies — hard-
 * blocking would lock every existing company out of quota/declaration. While
 * off, the gate is "advisory": it resolves the verification state, stamps
 * `req.companyVerified` (so handlers/telemetry can read it) and logs a warning,
 * but still calls next(). Flip the env to `true`/`1` once the data is migrated.
 */
export function verificationGateEnforced(): boolean {
  const v = String(process.env.MTS_ENFORCE_VERIFICATION_GATE ?? "").toLowerCase();
  return v === "true" || v === "1" || v === "yes";
}

async function isCompanyVerified(
  company: { id: number } | null,
): Promise<boolean> {
  if (!company) return false;

  // 1. companies.status_type === 'verified' (set by the final-approval path).
  const [c] = await db
    .select({ statusType: companiesTable.statusType })
    .from(companiesTable)
    .where(eq(companiesTable.id, company.id))
    .limit(1);
  if (c && String(c.statusType).toLowerCase() === "verified") return true;

  // 2. Fallback: an approved company_verifications row for this company.
  const [v] = await db
    .select({ id: companyVerificationsTable.id })
    .from(companyVerificationsTable)
    .where(
      and(
        eq(companyVerificationsTable.companyId, company.id),
        eq(companyVerificationsTable.status, "approved"),
      ),
    )
    .limit(1);
  if (v) return true;

  // 3. Legacy/self-heal fallback: older records may have the final approval
  // row written but the denormalized main status/company status left stale.
  const [finalApproval] = await db
    .select({ id: companyVerificationsTable.id })
    .from(companyVerificationsTable)
    .innerJoin(
      companyVerificationApprovalsTable,
      and(
        eq(
          companyVerificationApprovalsTable.verificationId,
          companyVerificationsTable.id,
        ),
        eq(companyVerificationApprovalsTable.sectionKey, FINAL_SECTION_KEY),
        eq(companyVerificationApprovalsTable.status, APPROVAL_STATUS.APPROVED),
      ),
    )
    .where(eq(companyVerificationsTable.companyId, company.id))
    .limit(1);

  if (!finalApproval) return false;
  await companyVerificationApprovalService.reconcileFinalApprovedVerificationState();
  return true;
}

export async function requireVerifiedCompany(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  // Government/officer roles act on behalf of any company — never gated.
  if (!req.user || isGovernmentRole(req.user.role)) {
    next();
    return;
  }

  try {
    const company = await resolveCompanyForUser(req.user.id);
    const verified = await isCompanyVerified(company);
    (req as Request & { companyVerified?: boolean }).companyVerified = verified;

    if (verified) {
      next();
      return;
    }

    if (!verificationGateEnforced()) {
      console.warn(
        `[verify-gate] advisory: company ${company?.id ?? "?"} (user ${req.user.id}) ` +
          `is not verified — allowing because MTS_ENFORCE_VERIFICATION_GATE is off`,
      );
      next();
      return;
    }

    res.status(403).json({
      error: "ບໍລິສັດຍັງບໍ່ໄດ້ຮັບການຢັ້ງຢືນທຸລະກິດ (business verification required)",
      code: "COMPANY_NOT_VERIFIED",
    });
  } catch (e: any) {
    // Fail-open on infra error: a DB hiccup in the gate shouldn't block a
    // legitimate request. The hard block only happens on a confirmed
    // not-verified result above.
    console.error("[verify-gate] check failed (allowing):", e?.message);
    next();
  }
}
