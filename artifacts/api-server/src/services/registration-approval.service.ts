import { and, asc, eq, sql } from "drizzle-orm";
import crypto from "node:crypto";
import { db } from "../db";
import {
  registerRequestsTable,
  registrationApprovalsTable,
  workflowStepsTable,
  companiesTable,
  systemUsersTable,
  APPROVAL_STATUS,
  MODULE_IDS,
  type RegistrationApproval,
} from "../db/schema";
import { cache } from "../lib/cache";
import { CACHE_TAGS } from "../lib/cache-tags";
import { hashPassword } from "../lib/auth";
import { workflowTemplateService } from "./workflow-template.service";
import { emailService } from "./email.service";
import { smsService } from "./sms.service";
import { writeAuditLog } from "../routes/audit-logs";

export interface Actor {
  id: number;
  name?: string;
  role: string;
  email?: string;
  ipAddress?: string;
}

export interface ApprovalActionResult {
  registration: typeof registerRequestsTable.$inferSelect;
  approvedStep: RegistrationApproval | null;
  nextStep: RegistrationApproval | null;
  isTerminal: boolean;
  // Populated only on terminal approval.
  company?: typeof companiesTable.$inferSelect;
  adminUser?: {
    id: number;
    email: string;
    temporaryPassword?: string;
  };
  emailQueued?: {
    to: string;
    kind: string;
    messageId: string;
  };
  smsQueued?: {
    to: string;
    kind: string;
    messageId: string;
  };
}

// Build pending approval rows from the default workflow for module
// "registration". Idempotent: no-op if rows already exist.
export async function initApprovals(
  registrationId: number,
): Promise<RegistrationApproval[]> {
  const existing = await db
    .select()
    .from(registrationApprovalsTable)
    .where(eq(registrationApprovalsTable.registrationId, registrationId));
  if (existing.length > 0) return existing;

  const wf = await workflowTemplateService.getDefaultForModule(
    MODULE_IDS.REGISTRATION,
  );
  if (!wf || wf.steps.length === 0) {
    throw new Error(
      `No default workflow for module=${MODULE_IDS.REGISTRATION}. Seed one first.`,
    );
  }

  const rows = await db
    .insert(registrationApprovalsTable)
    .values(
      wf.steps.map((s) => ({
        registrationId,
        workflowStepId: s.id,
        stepOrder: s.stepOrder,
        assignedRole: s.assignedRole,
        status: APPROVAL_STATUS.PENDING,
      })),
    )
    .returning();
  return rows;
}

export async function getApprovalHistory(
  registrationId: number,
): Promise<Array<RegistrationApproval & { stepName: string; isTerminal: boolean }>> {
  const rows = await db
    .select({
      approval: registrationApprovalsTable,
      stepName: workflowStepsTable.stepName,
      isTerminal: workflowStepsTable.isTerminal,
    })
    .from(registrationApprovalsTable)
    .innerJoin(
      workflowStepsTable,
      eq(registrationApprovalsTable.workflowStepId, workflowStepsTable.id),
    )
    .where(eq(registrationApprovalsTable.registrationId, registrationId))
    .orderBy(asc(registrationApprovalsTable.stepOrder));
  return rows.map((r) => ({
    ...r.approval,
    stepName: r.stepName,
    isTerminal: r.isTerminal,
  }));
}

async function findCurrentPending(
  tx: typeof db,
  registrationId: number,
): Promise<{ approval: RegistrationApproval; isTerminal: boolean } | null> {
  const rows = await tx
    .select({
      approval: registrationApprovalsTable,
      isTerminal: workflowStepsTable.isTerminal,
    })
    .from(registrationApprovalsTable)
    .innerJoin(
      workflowStepsTable,
      eq(registrationApprovalsTable.workflowStepId, workflowStepsTable.id),
    )
    .where(
      and(
        eq(registrationApprovalsTable.registrationId, registrationId),
        eq(registrationApprovalsTable.status, APPROVAL_STATUS.PENDING),
      ),
    )
    .orderBy(asc(registrationApprovalsTable.stepOrder))
    .limit(1);
  if (!rows[0]) return null;
  return { approval: rows[0].approval, isTerminal: rows[0].isTerminal };
}

function generateTempPassword(): string {
  return crypto.randomBytes(9).toString("base64url");
}

function pickString(
  source: Record<string, unknown> | null | undefined,
  ...keys: string[]
): string | undefined {
  if (!source) return undefined;
  for (const k of keys) {
    const v = source[k];
    if (typeof v === "string" && v.trim().length > 0) return v.trim();
  }
  return undefined;
}

// Map register_requests.business_data jsonb into a companies INSERT payload.
// The jsonb shape is loose (form-driven); we tolerate missing fields and
// only require nameLao downstream.
function buildCompanyInsert(reg: typeof registerRequestsTable.$inferSelect) {
  const data = (reg.businessData ?? {}) as Record<string, unknown>;
  const business = (data.business ?? {}) as Record<string, unknown>;
  const owner = (data.owner ?? {}) as Record<string, unknown>;

  const nameLao =
    pickString(business, "nameLao", "name_lao", "company_name_la") ||
    pickString(data, "nameLao", "name_lao", "company_name_la") ||
    pickString(business, "name") ||
    "ບໍລິສັດໃໝ່";

  return {
    tin: pickString(business, "tin", "tin_number") ?? reg.businessId ?? null,
    businessRegNo: pickString(
      business,
      "businessRegNo",
      "business_reg_no",
      "enterprise_id",
    ),
    nameLao,
    nameEnglish: pickString(business, "nameEnglish", "name_en", "name_english"),
    address: pickString(business, "address"),
    email: pickString(business, "email") ?? reg.contactEmail ?? undefined,
    phone: pickString(business, "phone") ?? reg.contactPhone ?? undefined,
    director: pickString(business, "director"),
    ownerFirstName: pickString(owner, "firstName", "first_name", "first_name_la"),
    ownerLastName: pickString(owner, "lastName", "last_name", "last_name_la"),
    ownerPhone:
      pickString(owner, "phone", "phone_main") ?? reg.contactPhone ?? undefined,
    ownerAddress: pickString(owner, "address"),
    identityType: pickString(owner, "identityType", "identity_type"),
    identityNo: pickString(owner, "identityNo", "identity_no", "identity_code"),
    identityExpiry: pickString(owner, "identityExpiry", "identity_exp"),
    status: "active",
    statusType: "pending_verification",
    stage: "registered",
    lifecycleStage: "registered",
  };
}

function buildAdminUserInsert(
  reg: typeof registerRequestsTable.$inferSelect,
  passwordHash: string,
  companyName: string,
) {
  const data = (reg.businessData ?? {}) as Record<string, unknown>;
  const admin = (data.admin_user ??
    data.adminUser ??
    {}) as Record<string, unknown>;

  const email =
    pickString(admin, "email") ?? reg.contactEmail ?? `track-${reg.trackId}@local`;
  const firstName = pickString(admin, "firstName", "first_name", "first_name_la");
  const lastName = pickString(admin, "lastName", "last_name", "last_name_la");
  const fullName = [firstName, lastName].filter(Boolean).join(" ").trim();
  const name = fullName || pickString(admin, "name") || "Operator Admin";
  const phone = pickString(admin, "phone") ?? reg.contactPhone ?? undefined;

  return {
    name,
    email: email.toLowerCase(),
    role: "operator_admin",
    department: companyName,
    phone: phone ?? "",
    status: "active",
    category: "operator",
    approvalStatus: "approved",
    companyName,
    passwordHash,
    registeredAt: new Date().toISOString(),
  };
}

interface PostApproveResult {
  company: typeof companiesTable.$inferSelect;
  adminUser: typeof systemUsersTable.$inferSelect;
  temporaryPassword: string;
}

// Side-effects on terminal approval: create company row + admin user row.
// Runs inside the outer approval transaction so any failure rolls back.
async function performPostApproveActions(
  tx: typeof db,
  registrationId: number,
): Promise<PostApproveResult> {
  const [reg] = await tx
    .select()
    .from(registerRequestsTable)
    .where(eq(registerRequestsTable.id, registrationId))
    .limit(1);
  if (!reg) throw new Error(`Registration ${registrationId} disappeared`);

  // Reuse an existing company if TIN matches; otherwise insert.
  const companyData = buildCompanyInsert(reg);
  let company: typeof companiesTable.$inferSelect | undefined;
  if (companyData.tin) {
    const [existing] = await tx
      .select()
      .from(companiesTable)
      .where(eq(companiesTable.tin, companyData.tin))
      .limit(1);
    if (existing) {
      const [updated] = await tx
        .update(companiesTable)
        .set({
          ...companyData,
          updatedAt: new Date(),
        })
        .where(eq(companiesTable.id, existing.id))
        .returning();
      company = updated;
    }
  }
  if (!company) {
    const [inserted] = await tx
      .insert(companiesTable)
      .values(companyData)
      .returning();
    company = inserted;
  }
  if (!company) throw new Error("Failed to upsert company row");

  // Create the admin user — fail loudly on email conflict so the admin can
  // edit and retry.
  const tempPassword = generateTempPassword();
  const passwordHash = hashPassword(tempPassword);
  // Link the admin user to the company via the real FK (company.id), so
  // company-scoped endpoints work without relying on name/email matching.
  const adminInsert = {
    ...buildAdminUserInsert(reg, passwordHash, company.nameLao),
    companyId: company.id,
  };

  const [emailClash] = await tx
    .select({ id: systemUsersTable.id })
    .from(systemUsersTable)
    .where(eq(systemUsersTable.email, adminInsert.email))
    .limit(1);
  if (emailClash) {
    throw new Error(
      `EMAIL_TAKEN: system_users email already exists: ${adminInsert.email}`,
    );
  }

  const [adminUser] = await tx
    .insert(systemUsersTable)
    .values(adminInsert)
    .returning();
  if (!adminUser) throw new Error("Failed to insert admin user");

  return { company, adminUser, temporaryPassword: tempPassword };
}

export async function approveCurrentStep(
  registrationId: number,
  actor: Actor,
  comment?: string,
): Promise<ApprovalActionResult> {
  return await db.transaction(async (tx) => {
    // Lock the registration row to serialize concurrent approvals.
    await tx.execute(
      sql`SELECT id FROM register_requests WHERE id = ${registrationId} FOR UPDATE`,
    );

    const pending = await findCurrentPending(tx as unknown as typeof db, registrationId);
    if (!pending) {
      throw new Error("NO_PENDING_STEP");
    }

    const [updatedApproval] = await tx
      .update(registrationApprovalsTable)
      .set({
        status: APPROVAL_STATUS.APPROVED,
        comment: comment ?? null,
        actorId: actor.id,
        actorName: actor.name ?? null,
        actorRole: actor.role,
        actedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(registrationApprovalsTable.id, pending.approval.id))
      .returning();

    let registration: typeof registerRequestsTable.$inferSelect;
    let postApprove: PostApproveResult | undefined;

    if (pending.isTerminal) {
      postApprove = await performPostApproveActions(
        tx as unknown as typeof db,
        registrationId,
      );
      const [reg] = await tx
        .update(registerRequestsTable)
        .set({
          status: APPROVAL_STATUS.APPROVED,
          reviewerNotes: null,
          updatedAt: new Date(),
        })
        .where(eq(registerRequestsTable.id, registrationId))
        .returning();
      registration = reg;
    } else {
      const [reg] = await tx
        .update(registerRequestsTable)
        .set({ updatedAt: new Date() })
        .where(eq(registerRequestsTable.id, registrationId))
        .returning();
      registration = reg;
    }

    // Find the next pending step (after this approval).
    const nextPending = await findCurrentPending(
      tx as unknown as typeof db,
      registrationId,
    );

    const result: ApprovalActionResult = {
      registration,
      approvedStep: updatedApproval ?? null,
      nextStep: nextPending?.approval ?? null,
      isTerminal: pending.isTerminal,
    };

    if (postApprove) {
      result.company = postApprove.company;
      result.adminUser = {
        id: postApprove.adminUser.id,
        email: postApprove.adminUser.email,
        temporaryPassword:
          process.env.NODE_ENV === "production"
            ? undefined
            : postApprove.temporaryPassword,
      };
    }

    return result;
  })
    .then(async (result) => {
      // Post-commit side effects (best-effort — failure doesn't undo approval).
      try {
        await cache.invalidate([
          CACHE_TAGS.COMPANIES,
          CACHE_TAGS.REGISTRATIONS,
        ]);
      } catch (e) {
        console.warn("[registration-approval] cache invalidate failed:", e);
      }

      // Append to audit log so admin can trace who approved what + when.
      try {
        await writeAuditLog(
          {
            userId: String(actor.id),
            userName: actor.name ?? actor.email ?? "unknown",
            action: result.isTerminal
              ? "registration.final_approve"
              : "registration.advance_step",
            moduleName: "register_requests",
            moduleLabel: "Company Registration",
            recordId: String(registrationId),
            fieldName: "status",
            oldValue: "pending",
            newValue: result.isTerminal ? "approved" : "pending",
          },
          actor.ipAddress ?? "0.0.0.0",
        );
      } catch (e) {
        console.warn("[registration-approval] audit log failed:", e);
      }

      if (result.isTerminal && result.adminUser) {
        try {
          const email = await emailService.send({
            to: result.adminUser.email,
            kind: "registration_approved",
            variables: {
              trackId: result.registration.trackId,
              companyName: result.company?.nameLao,
              loginEmail: result.adminUser.email,
              temporaryPassword: result.adminUser.temporaryPassword,
            },
          });
          result.emailQueued = {
            to: email.to,
            kind: email.kind,
            messageId: email.messageId,
          };
        } catch (e) {
          console.warn("[registration-approval] email send failed:", e);
        }

        // Also deliver the credentials by SMS to the registered phone, per
        // final-workflow §1.3 ("Gmail ຫຼື ເບີໂທ"). Provider is stub by default
        // (logs only); set SMS_PROVIDER=http + SMS_GATEWAY_URL to deliver for
        // real. Best-effort — never throws out of the committed approval.
        const phone = String(
          (result.registration as any)?.contactPhone ?? "",
        ).trim();
        const tempPw = result.adminUser.temporaryPassword;
        if (phone && tempPw) {
          try {
            const sms = await smsService.send({
              to: phone,
              kind: "registration_credentials",
              message:
                `MTS: ບໍລິສັດໄດ້ຮັບການອະນຸມັດ. ເຂົ້າສູ່ລະບົບ ${result.adminUser.email} ` +
                `ລະຫັດຜ່ານ ${tempPw} (Track ${result.registration.trackId})`,
            });
            result.smsQueued = {
              to: sms.to,
              kind: sms.kind,
              messageId: sms.messageId,
            };
          } catch (e) {
            console.warn("[registration-approval] sms send failed:", e);
          }
        }
      }

      return result;
    });
}

export async function rejectAtCurrentStep(
  registrationId: number,
  actor: Actor,
  reason: string,
  notifyApplicant = true,
): Promise<ApprovalActionResult> {
  if (!reason || reason.trim().length < 10) {
    throw new Error("REASON_TOO_SHORT");
  }

  const result = await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT id FROM register_requests WHERE id = ${registrationId} FOR UPDATE`,
    );

    const pending = await findCurrentPending(
      tx as unknown as typeof db,
      registrationId,
    );
    if (!pending) {
      throw new Error("NO_PENDING_STEP");
    }

    const [rejectedApproval] = await tx
      .update(registrationApprovalsTable)
      .set({
        status: APPROVAL_STATUS.REJECTED,
        comment: reason,
        actorId: actor.id,
        actorName: actor.name ?? null,
        actorRole: actor.role,
        actedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(registrationApprovalsTable.id, pending.approval.id))
      .returning();

    const [registration] = await tx
      .update(registerRequestsTable)
      .set({
        status: APPROVAL_STATUS.REJECTED,
        reviewerNotes: reason,
        updatedAt: new Date(),
      })
      .where(eq(registerRequestsTable.id, registrationId))
      .returning();

    return {
      registration,
      approvedStep: null,
      nextStep: null,
      isTerminal: pending.isTerminal,
      rejectedApproval,
    };
  });

  // Post-commit side effects.
  try {
    await cache.invalidate([CACHE_TAGS.REGISTRATIONS]);
  } catch (e) {
    console.warn("[registration-approval] cache invalidate failed:", e);
  }

  try {
    await writeAuditLog(
      {
        userId: String(actor.id),
        userName: actor.name ?? actor.email ?? "unknown",
        action: "registration.reject",
        moduleName: "register_requests",
        moduleLabel: "Company Registration",
        recordId: String(registrationId),
        fieldName: "status",
        oldValue: "pending",
        newValue: "rejected",
      },
      actor.ipAddress ?? "0.0.0.0",
    );
  } catch (e) {
    console.warn("[registration-approval] audit log failed:", e);
  }

  const ret: ApprovalActionResult = {
    registration: result.registration,
    approvedStep: null,
    nextStep: null,
    isTerminal: result.isTerminal,
  };

  if (notifyApplicant && result.registration.contactEmail) {
    try {
      const email = await emailService.send({
        to: result.registration.contactEmail,
        kind: "registration_rejected",
        variables: {
          trackId: result.registration.trackId,
          reason,
        },
      });
      ret.emailQueued = {
        to: email.to,
        kind: email.kind,
        messageId: email.messageId,
      };
    } catch (e) {
      console.warn("[registration-approval] email send failed:", e);
    }
  }

  return ret;
}

// Reuse the original register_requests row (preserves trackId). Mark all
// existing approval rows superseded and rebuild a fresh pending chain.
export async function resubmit(
  registrationId: number,
  updatedBusinessData?: Record<string, unknown>,
): Promise<typeof registerRequestsTable.$inferSelect> {
  const result = await db.transaction(async (tx) => {
    await tx
      .update(registrationApprovalsTable)
      .set({
        status: APPROVAL_STATUS.SUPERSEDED,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(registrationApprovalsTable.registrationId, registrationId),
          eq(registrationApprovalsTable.status, APPROVAL_STATUS.REJECTED),
        ),
      );

    const updateSet: Record<string, unknown> = {
      status: APPROVAL_STATUS.PENDING,
      reviewerNotes: null,
      updatedAt: new Date(),
    };
    if (updatedBusinessData) updateSet.businessData = updatedBusinessData;

    const [reg] = await tx
      .update(registerRequestsTable)
      .set(updateSet)
      .where(eq(registerRequestsTable.id, registrationId))
      .returning();
    return reg;
  });

  // Build fresh approval chain outside the tx for simplicity.
  await initApprovals(registrationId);
  try {
    await cache.invalidate([CACHE_TAGS.REGISTRATIONS]);
  } catch {}
  return result;
}

export const registrationApprovalService = {
  initApprovals,
  approveCurrentStep,
  rejectAtCurrentStep,
  resubmit,
  getApprovalHistory,
};
