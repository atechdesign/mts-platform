import { and, asc, eq, ne, sql } from "drizzle-orm";
import { db } from "../db";
import {
  companyVerificationsTable,
  companyVerificationApprovalsTable,
  companiesTable,
  APPROVAL_STATUS,
  FINAL_SECTION_KEY,
  VERIFICATION_SECTION_KEYS,
  type CompanyVerificationApproval,
  type VerificationSectionKey,
} from "../db/schema";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";
import { emailService } from "./email.service";
import type { Actor } from "./registration-approval.service";
import { writeAuditLog } from "../routes/audit-logs";

async function logAudit(
  actor: Actor,
  action: string,
  verificationId: number,
  sectionKey: string,
  oldValue: string,
  newValue: string,
): Promise<void> {
  try {
    await writeAuditLog(
      {
        userId: String(actor.id),
        userName: actor.name ?? actor.email ?? "unknown",
        action,
        moduleName: "company_verifications",
        moduleLabel: "Company Verification",
        recordId: String(verificationId),
        fieldName: sectionKey,
        oldValue,
        newValue,
      },
      actor.ipAddress ?? "0.0.0.0",
    );
  } catch (e) {
    console.warn("[company-verification-approval] audit log failed:", e);
  }
}

export interface SectionActionResult {
  verification: typeof companyVerificationsTable.$inferSelect;
  approval: CompanyVerificationApproval;
  remainingPending: number;
  allSectionsApproved: boolean;
}

export interface FinalActionResult {
  verification: typeof companyVerificationsTable.$inferSelect;
  finalApproval: CompanyVerificationApproval;
  emailQueued?: { to: string; kind: string; messageId: string };
}

function isValidSectionKey(key: string): key is VerificationSectionKey {
  return (VERIFICATION_SECTION_KEYS as readonly string[]).includes(key);
}

export async function getApprovalHistory(
  verificationId: number,
): Promise<CompanyVerificationApproval[]> {
  return db
    .select()
    .from(companyVerificationApprovalsTable)
    .where(
      eq(companyVerificationApprovalsTable.verificationId, verificationId),
    )
    .orderBy(asc(companyVerificationApprovalsTable.id));
}

async function upsertSectionApproval(
  tx: typeof db,
  args: {
    verificationId: number;
    sectionKey: string;
    status: string;
    actor: Actor;
    comment: string | null;
  },
): Promise<CompanyVerificationApproval> {
  // Try update first; if no row, insert.
  const [updated] = await tx
    .update(companyVerificationApprovalsTable)
    .set({
      status: args.status,
      comment: args.comment,
      actorId: args.actor.id,
      actorName: args.actor.name ?? null,
      actorRole: args.actor.role,
      actedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(
          companyVerificationApprovalsTable.verificationId,
          args.verificationId,
        ),
        eq(companyVerificationApprovalsTable.sectionKey, args.sectionKey),
      ),
    )
    .returning();
  if (updated) return updated;

  const [inserted] = await tx
    .insert(companyVerificationApprovalsTable)
    .values({
      verificationId: args.verificationId,
      sectionKey: args.sectionKey,
      status: args.status,
      comment: args.comment,
      actorId: args.actor.id,
      actorName: args.actor.name ?? null,
      actorRole: args.actor.role,
      actedAt: new Date(),
    })
    .returning();
  return inserted;
}

async function countRemainingPendingSections(
  tx: typeof db,
  verificationId: number,
): Promise<number> {
  const approvedSections = await tx
    .select({ key: companyVerificationApprovalsTable.sectionKey })
    .from(companyVerificationApprovalsTable)
    .where(
      and(
        eq(
          companyVerificationApprovalsTable.verificationId,
          verificationId,
        ),
        eq(companyVerificationApprovalsTable.status, APPROVAL_STATUS.APPROVED),
      ),
    );
  const approvedKeys = new Set(approvedSections.map((r) => r.key));
  const total = VERIFICATION_SECTION_KEYS.length;
  const approvedCount = VERIFICATION_SECTION_KEYS.filter((k) =>
    approvedKeys.has(k),
  ).length;
  return total - approvedCount;
}

function resultRows(result: unknown): unknown[] {
  if (
    result &&
    typeof result === "object" &&
    "rows" in result &&
    Array.isArray((result as { rows?: unknown[] }).rows)
  ) {
    return (result as { rows: unknown[] }).rows;
  }
  return [];
}

let finalApprovalReconciliation: Promise<void> | null = null;

export async function reconcileFinalApprovedVerificationState(): Promise<void> {
  if (finalApprovalReconciliation) return finalApprovalReconciliation;

  finalApprovalReconciliation = (async () => {
    const result = await db.transaction(async (tx) => {
      const verificationResult = await tx.execute(sql`
        WITH final_approved AS (
          SELECT DISTINCT cv.id
          FROM company_verifications cv
          INNER JOIN company_verification_approvals cva
            ON cva.verification_id = cv.id
          WHERE cva.section_key = ${FINAL_SECTION_KEY}
            AND cva.status = ${APPROVAL_STATUS.APPROVED}
            AND (
              cv.status IS DISTINCT FROM ${APPROVAL_STATUS.APPROVED}
              OR cv.reviewed_at IS NULL
            )
        )
        UPDATE company_verifications cv
        SET
          status = ${APPROVAL_STATUS.APPROVED},
          reviewed_at = COALESCE(cv.reviewed_at, now()),
          reviewer_notes = NULL,
          updated_at = now()
        FROM final_approved fa
        WHERE cv.id = fa.id
        RETURNING cv.id
      `);

      const companyResult = await tx.execute(sql`
        WITH final_approved_companies AS (
          SELECT DISTINCT cv.company_id
          FROM company_verifications cv
          INNER JOIN company_verification_approvals cva
            ON cva.verification_id = cv.id
          WHERE cva.section_key = ${FINAL_SECTION_KEY}
            AND cva.status = ${APPROVAL_STATUS.APPROVED}
            AND cv.company_id IS NOT NULL
        )
        UPDATE companies c
        SET
          status_type = 'verified',
          updated_at = now()
        FROM final_approved_companies fa
        WHERE c.id = fa.company_id
          AND c.status_type IS DISTINCT FROM 'verified'
        RETURNING c.id
      `);

      return {
        verificationCount: resultRows(verificationResult).length,
        companyCount: resultRows(companyResult).length,
      };
    });

    if (result.verificationCount > 0 || result.companyCount > 0) {
      try {
        await cache.invalidate([
          CACHE_TAGS.COMPANIES,
          CACHE_TAGS.COMPANY_VERIFICATIONS,
        ]);
      } catch {}
    }
  })().finally(() => {
    finalApprovalReconciliation = null;
  });

  return finalApprovalReconciliation;
}

export async function approveSection(
  verificationId: number,
  sectionKey: string,
  actor: Actor,
  comment?: string,
): Promise<SectionActionResult> {
  if (!isValidSectionKey(sectionKey)) {
    throw new Error(`INVALID_SECTION_KEY: ${sectionKey}`);
  }
  const result = await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM company_verifications WHERE id = ${verificationId} FOR UPDATE`,
    );
    const approval = await upsertSectionApproval(tx as unknown as typeof db, {
      verificationId,
      sectionKey,
      status: APPROVAL_STATUS.APPROVED,
      actor,
      comment: comment ?? null,
    });
    const remaining = await countRemainingPendingSections(
      tx as unknown as typeof db,
      verificationId,
    );
    const allApproved = remaining === 0;
    const [verification] = await tx
      .update(companyVerificationsTable)
      .set({
        status: allApproved
          ? "all_sections_approved"
          : "section_in_review",
        updatedAt: new Date(),
      })
      .where(eq(companyVerificationsTable.id, verificationId))
      .returning();
    return { verification, approval, remaining, allApproved };
  });

  try {
    await cache.invalidate([CACHE_TAGS.COMPANY_VERIFICATIONS]);
  } catch {}

  await logAudit(
    actor,
    "verification.section_approve",
    verificationId,
    sectionKey,
    "pending",
    "approved",
  );

  return {
    verification: result.verification,
    approval: result.approval,
    remainingPending: result.remaining,
    allSectionsApproved: result.allApproved,
  };
}

export async function rejectSection(
  verificationId: number,
  sectionKey: string,
  actor: Actor,
  reason: string,
): Promise<SectionActionResult> {
  if (!isValidSectionKey(sectionKey)) {
    throw new Error(`INVALID_SECTION_KEY: ${sectionKey}`);
  }
  if (!reason || reason.trim().length < 10) {
    throw new Error("REASON_TOO_SHORT");
  }
  const result = await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM company_verifications WHERE id = ${verificationId} FOR UPDATE`,
    );
    const approval = await upsertSectionApproval(tx as unknown as typeof db, {
      verificationId,
      sectionKey,
      status: APPROVAL_STATUS.REJECTED,
      actor,
      comment: reason,
    });
    const remaining = await countRemainingPendingSections(
      tx as unknown as typeof db,
      verificationId,
    );
    const [verification] = await tx
      .update(companyVerificationsTable)
      .set({
        status: "section_rejected",
        reviewerNotes: reason,
        updatedAt: new Date(),
      })
      .where(eq(companyVerificationsTable.id, verificationId))
      .returning();
    return { verification, approval, remaining };
  });

  try {
    await cache.invalidate([CACHE_TAGS.COMPANY_VERIFICATIONS]);
  } catch {}

  await logAudit(
    actor,
    "verification.section_reject",
    verificationId,
    sectionKey,
    "pending",
    "rejected",
  );

  return {
    verification: result.verification,
    approval: result.approval,
    remainingPending: result.remaining,
    allSectionsApproved: false,
  };
}

export async function finalApprove(
  verificationId: number,
  actor: Actor,
  comment?: string,
): Promise<FinalActionResult> {
  const result = await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM company_verifications WHERE id = ${verificationId} FOR UPDATE`,
    );
    const remaining = await countRemainingPendingSections(
      tx as unknown as typeof db,
      verificationId,
    );
    if (remaining > 0) {
      throw new Error(`SECTIONS_NOT_ALL_APPROVED: ${remaining} pending`);
    }

    const finalApproval = await upsertSectionApproval(
      tx as unknown as typeof db,
      {
        verificationId,
        sectionKey: FINAL_SECTION_KEY,
        status: APPROVAL_STATUS.APPROVED,
        actor,
        comment: comment ?? null,
      },
    );

    const [verification] = await tx
      .update(companyVerificationsTable)
      .set({
        status: APPROVAL_STATUS.APPROVED,
        reviewedAt: new Date(),
        reviewerNotes: null,
        updatedAt: new Date(),
      })
      .where(eq(companyVerificationsTable.id, verificationId))
      .returning();

    // Bump the linked company status to verified.
    if (verification.companyId) {
      await tx
        .update(companiesTable)
        .set({
          statusType: "verified",
          updatedAt: new Date(),
        })
        .where(eq(companiesTable.id, verification.companyId));
    }

    return { verification, finalApproval };
  });

  try {
    await cache.invalidate([
      CACHE_TAGS.COMPANIES,
      CACHE_TAGS.COMPANY_VERIFICATIONS,
    ]);
  } catch {}

  await logAudit(
    actor,
    "verification.final_approve",
    verificationId,
    FINAL_SECTION_KEY,
    "section_in_review",
    "approved",
  );

  return {
    verification: result.verification,
    finalApproval: result.finalApproval,
  };
}

export async function finalReject(
  verificationId: number,
  actor: Actor,
  reason: string,
): Promise<FinalActionResult> {
  if (!reason || reason.trim().length < 10) {
    throw new Error("REASON_TOO_SHORT");
  }
  const result = await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM company_verifications WHERE id = ${verificationId} FOR UPDATE`,
    );
    const finalApproval = await upsertSectionApproval(
      tx as unknown as typeof db,
      {
        verificationId,
        sectionKey: FINAL_SECTION_KEY,
        status: APPROVAL_STATUS.REJECTED,
        actor,
        comment: reason,
      },
    );
    const [verification] = await tx
      .update(companyVerificationsTable)
      .set({
        status: APPROVAL_STATUS.REJECTED,
        reviewerNotes: reason,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(companyVerificationsTable.id, verificationId))
      .returning();
    return { verification, finalApproval };
  });

  try {
    await cache.invalidate([CACHE_TAGS.COMPANY_VERIFICATIONS]);
  } catch {}

  await logAudit(
    actor,
    "verification.final_reject",
    verificationId,
    FINAL_SECTION_KEY,
    "section_in_review",
    "rejected",
  );

  return {
    verification: result.verification,
    finalApproval: result.finalApproval,
  };
}

export const companyVerificationApprovalService = {
  approveSection,
  rejectSection,
  finalApprove,
  finalReject,
  getApprovalHistory,
  reconcileFinalApprovedVerificationState,
};

// Suppress unused-import warnings — `ne` reserved for future filters.
void ne;
