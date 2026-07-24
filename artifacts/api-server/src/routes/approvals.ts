import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, pool } from "../db";
import { quotaPlansTable, quotaSalesTable } from "../db/schema/quotas";
import { requireAuth } from "../middlewares/require-auth";
import { requireApprover, requireRole } from "../middlewares/require-role";
import { writeAuditLog } from "./audit-logs";
import { isAssignedApprover } from "../lib/approver-gate";
import {
  finalizeCalculationApproval,
  respondQuotaOverflow,
} from "./calculations";
import { issuePermitWithESignature } from "./permits";
import type { ESignatureSnapshot } from "./calculations-workflow";
import { WorkflowsService } from "../services/workflows.service";
import { QuotasDbService } from "../services/quotas-db.service";
import {
  OTP_RESEND_COOLDOWN_MS,
  SignatureValidationError,
  clearUserSignature,
  createChallenge,
  generateOtpCode,
  getApproverContact,
  getLatestChallenge,
  getUserSignature,
  hasEnrolledSignature,
  pickChannel,
  sendOtp,
  upsertUserSignature,
  verifyAndConsumeChallenge,
  type ApprovalDocType,
  type ChallengeBinding,
  type ChallengeCapture,
  type OtpChannel,
} from "../services/approvals.service";
import {
  RESOURCE_CALC_SIGNATURE_STEP_KEYS,
  calcRowToResourceInput,
  computeResourceCalcInputHash,
  type OtpBindingContext,
} from "../services/resource-calculation-workflow.service";

const router: Router = Router();

/**
 * The calc's live hash-binding context for OTP freshness (Task 5.3). The three
 * human signature steps are workflow indices 1/2/3 → stable keys; any other step
 * falls back to a positional key.
 *
 * `inputHash` is RECOMPUTED from the calc's live items (not read from the stored
 * `input_hash` column) so that ANY write path mutating items — including the
 * legacy PATCH /calculations/:id, which never touches input_hash/row_version —
 * is detected as drift and cannot slip a mutated document past an already-issued
 * code. `entityVersion` (row_version) is a secondary guard for amendments.
 */
function calcOtpContext(calcRow: any, stepIndex: number): OtpBindingContext {
  const sigKey = RESOURCE_CALC_SIGNATURE_STEP_KEYS[stepIndex - 1];
  return {
    stepKey: sigKey ?? `step_${stepIndex}`,
    entityVersion: Number(calcRow?.row_version ?? 0),
    inputHash: computeResourceCalcInputHash(calcRowToResourceInput(calcRow)),
  };
}

function envFlagEnabled(value: string | undefined): boolean {
  return ["1", "true", "yes", "on"].includes(String(value ?? "").trim().toLowerCase());
}

function envFlagDisabled(value: string | undefined): boolean {
  return ["0", "false", "no", "off"].includes(String(value ?? "").trim().toLowerCase());
}

function shouldExposeApprovalOtpDevCode(req?: any, requestedByClient = false): boolean {
  const envValue = process.env.APPROVAL_OTP_SHOW_DEV_CODE;
  if (envFlagDisabled(envValue)) return false;
  return (
    process.env.NODE_ENV !== "production" ||
    envFlagEnabled(envValue) ||
    req?.body?.showDevCode === true ||
    requestedByClient
  );
}

function calcIdCandidates(id: string): string[] {
  const withoutHash = id.startsWith("#") ? id.slice(1) : id;
  return [id, `#${withoutHash}`];
}

function parseSteps(value: any): any[] {
  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch {
      return [];
    }
  }
  return Array.isArray(value) ? value : [];
}

// ── Signature enrollment ────────────────────────────────────────────────────

router.get("/me/signature", requireAuth, async (req, res) => {
  try {
    const sig = await getUserSignature(Number(req.user!.id));
    res.json(sig ?? { signatureImage: null, signatureKind: null, stampImage: null, signatureUpdatedAt: null });
  } catch (e: any) {
    res.status(500).json({ error: e?.message ?? "Failed to load signature" });
  }
});

router.put("/me/signature", requireAuth, async (req, res) => {
  try {
    const sig = await upsertUserSignature(Number(req.user!.id), req.body ?? {});
    res.json(sig);
  } catch (e: any) {
    if (e instanceof SignatureValidationError) {
      res.status(400).json({ error: e.code, message: e.message });
      return;
    }
    res.status(500).json({ error: e?.message ?? "Failed to save signature" });
  }
});

router.delete("/me/signature", requireAuth, async (req, res) => {
  try {
    const target = req.query.target === "stamp" ? "stamp" : "signature";
    const sig = await clearUserSignature(Number(req.user!.id), target);
    res.json(sig);
  } catch (e: any) {
    res.status(500).json({ error: e?.message ?? "Failed to clear signature" });
  }
});

// Admin reads another user's signature/stamp (to preload the user-edit modal).
router.get(
  "/system-users/:id/signature",
  requireAuth,
  requireRole(["admin", "super_admin"]),
  async (req, res) => {
    try {
      const targetId = Number(req.params.id);
      if (!Number.isFinite(targetId) || targetId <= 0) {
        res.status(400).json({ error: "invalid_user_id" });
        return;
      }
      const sig = await getUserSignature(targetId);
      res.json(
        sig ?? {
          signatureImage: null,
          signatureKind: null,
          stampImage: null,
          signatureUpdatedAt: null,
        },
      );
    } catch (e: any) {
      res.status(500).json({ error: e?.message ?? "Failed to load signature" });
    }
  },
);

// Admin sets/updates another user's signature (onboarding help).
router.put(
  "/system-users/:id/signature",
  requireAuth,
  requireRole(["admin", "super_admin"]),
  async (req, res) => {
    try {
      const targetId = Number(req.params.id);
      if (!Number.isFinite(targetId) || targetId <= 0) {
        res.status(400).json({ error: "invalid_user_id" });
        return;
      }
      const sig = await upsertUserSignature(targetId, req.body ?? {});
      res.json(sig);
    } catch (e: any) {
      if (e instanceof SignatureValidationError) {
        res.status(400).json({ error: e.code, message: e.message });
        return;
      }
      res.status(500).json({ error: e?.message ?? "Failed to save signature" });
    }
  },
);

// ── Approval OTP + approve ──────────────────────────────────────────────────

interface StepContext {
  step: any;
  stepIndex: number;
  calcRow?: any;
  permitRow?: any;
  quotaRow?: any;
  quotaType?: "quota_plan" | "quota_sale";
}

/**
 * Resolve the target document + workflow step and assert the caller is the
 * assigned approver for that step. Returns null after sending the appropriate
 * error response.
 */
async function resolveStepContext(
  req: any,
  res: any,
  docType: ApprovalDocType,
  entityId: string,
  stepIndex: number,
): Promise<StepContext | null> {
  if (docType === "quota") {
    const quotaType: "quota_plan" | "quota_sale" =
      req.body?.quotaType === "quota_sale" ? "quota_sale" : "quota_plan";
    const id = Number(entityId);
    if (!Number.isFinite(id)) {
      res.status(400).json({ error: "invalid_entity_id" });
      return null;
    }
    const table = quotaType === "quota_plan" ? quotaPlansTable : quotaSalesTable;
    const [row] = await db
      .select()
      .from(table)
      .where(eq((table as any).id, id))
      .limit(1);
    if (!row) {
      res.status(404).json({ error: "not_found" });
      return null;
    }
    if (!["pending_review", "revision_requested"].includes(String(row.approvalStatus))) {
      res.status(409).json({ error: "step_already_completed" });
      return null;
    }
    const workflow = row.workflowId
      ? await WorkflowsService.getById(row.workflowId)
      : null;
    if (!workflow) {
      res.status(409).json({ error: "step_not_active" });
      return null;
    }
    // Same "pendingStep = currentStep + 1" contract as QuotasDbService.reviewRequest —
    // currentStep stores the LAST COMPLETED step, not the active one.
    const pendingStep = Number(row.currentStep ?? 0) + 1;
    const step = workflow.steps?.[pendingStep];
    if (!step) {
      res.status(409).json({ error: "step_not_active" });
      return null;
    }
    if (!WorkflowsService.canActOnStep(workflow, pendingStep, req.user?.role ?? "")) {
      res.status(403).json({ error: "not_assigned_approver" });
      return null;
    }
    return { step, stepIndex: pendingStep, quotaRow: row, quotaType };
  }

  if (docType === "calc") {
    const { rows } = await pool.query(
      `SELECT * FROM calculations WHERE id = ANY($1::text[])`,
      [calcIdCandidates(entityId)],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: "not_found" });
      return null;
    }
    const calcRow = rows[0];
    const steps = parseSteps(calcRow.workflow_steps);
    const step = steps[stepIndex];
    if (!step) {
      res.status(409).json({ error: "step_not_active" });
      return null;
    }
    if (step.statusType === "completed") {
      res.status(409).json({ error: "step_already_completed" });
      return null;
    }
    // The step must be the one currently awaiting approval — approvals are
    // strictly in order, so an OTP is only issued for the active step.
    const pendingIdx = steps.findIndex(
      (s: any) => s.statusType === "pending" || s.statusType === "active",
    );
    if (pendingIdx !== stepIndex) {
      res.status(409).json({ error: "step_not_active" });
      return null;
    }
    if (!isAssignedApprover(req.user, step)) {
      res.status(403).json({ error: "not_assigned_approver" });
      return null;
    }
    return { step, stepIndex, calcRow };
  }

  // docType === "permit" — the E-Permit has no per-step workflow; it's a
  // single-row status machine. The route middleware (requireApprover) already
  // enforces the approver role, and permits carry no per-step approver list.
  const { rows } = await pool.query(
    `SELECT * FROM permit_requests WHERE id = $1`,
    [entityId],
  );
  if (rows.length === 0) {
    res.status(404).json({ error: "not_found" });
    return null;
  }
  const permitRow = rows[0];
  if (permitRow.status === "in_transit") {
    res.status(409).json({ error: "step_already_completed" });
    return null;
  }
  if (!["pending_review", "pending_permit"].includes(permitRow.status)) {
    res.status(409).json({ error: "step_not_active" });
    return null;
  }
  return { step: null, stepIndex, permitRow };
}

router.post("/approvals/otp", requireAuth, requireApprover(), async (req, res) => {
  try {
    const docType = req.body?.docType as ApprovalDocType;
    const entityId = String(req.body?.entityId ?? "");
    const stepIndex = Number(req.body?.stepIndex ?? 0);
    const rawChannel = req.body?.channel;
    const showDevCode = req.body?.showDevCode === true;
    const requestedChannel: OtpChannel | undefined =
      rawChannel === "sms" || rawChannel === "email" ? rawChannel : undefined;
    if (docType !== "calc" && docType !== "permit" && docType !== "quota") {
      res.status(400).json({ error: "invalid_doc_type" });
      return;
    }
    if (rawChannel !== undefined && !requestedChannel) {
      res.status(400).json({ error: "invalid_channel" });
      return;
    }
    if (!entityId) {
      res.status(400).json({ error: "missing_entity_id" });
      return;
    }

    const ctx = await resolveStepContext(req, res, docType, entityId, stepIndex);
    if (!ctx) return;

    const approverUserId = Number(req.user!.id);
    if (!(await hasEnrolledSignature(approverUserId))) {
      res.status(409).json({ error: "signature_not_enrolled" });
      return;
    }

    const contact = await getApproverContact(approverUserId);
    const choice = contact ? pickChannel(contact, requestedChannel) : null;
    if (!choice) {
      res.status(409).json({ error: "no_delivery_channel" });
      return;
    }

    // For quota steps, the entity's own currentStep drives the pending step —
    // the caller-supplied stepIndex is ignored (see resolveStepContext).
    const bindingStepIndex = docType === "quota" ? ctx.stepIndex : stepIndex;
    // Namespace the entityId for quota to prevent an OTP issued for
    // quota_plan:N being replayed against quota_sale:N (overlapping numeric IDs
    // come from different tables). Format: "quota_plan:123" / "quota_sale:123".
    const bindingEntityId =
      docType === "quota" ? `${ctx.quotaType ?? "quota_plan"}:${entityId}` : entityId;
    const binding: ChallengeBinding = {
      approverUserId,
      docType,
      entityId: bindingEntityId,
      stepIndex: bindingStepIndex,
    };

    // Resend cooldown — reject a rapid re-request while the prior code is fresh.
    const latest = await getLatestChallenge(binding);
    if (
      latest &&
      !latest.consumedAt &&
      Date.now() - new Date(latest.createdAt).getTime() < OTP_RESEND_COOLDOWN_MS
    ) {
      const retryAfterSec = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (Date.now() - new Date(latest.createdAt).getTime())) /
          1000,
      );
      res.status(429).json({ error: "otp_cooldown", retryAfterSec });
      return;
    }

    const code = generateOtpCode();
    // Task 5.3 — freeze the calc's step/version/input-hash into the challenge so
    // a code can't later sign a mutated calc.
    let capture: ChallengeCapture | undefined;
    if (docType === "calc" && ctx.calcRow) {
      const c = calcOtpContext(ctx.calcRow, stepIndex);
      capture = {
        stepKey: c.stepKey,
        expectedEntityVersion: c.entityVersion,
        inputHash: c.inputHash,
      };
    }
    await createChallenge(binding, choice, code, capture);
    const delivery = await sendOtp(choice, code);

    res.json({
      channel: choice.channel,
      contact: choice.contact,
      contactMasked: choice.contactMasked,
      expiresInSec: 300,
      delivered: delivery.ok,
      // Demo/trial convenience so stub providers surface the code. Keep the
      // production flag off once real SMS/email delivery is in use.
      ...(shouldExposeApprovalOtpDevCode(req, showDevCode) ? { devCode: code } : {}),
    });
  } catch (e: any) {
    res.status(500).json({ error: e?.message ?? "Failed to send OTP" });
  }
});

router.post("/approvals/approve", requireAuth, requireApprover(), async (req, res) => {
  try {
    const docType = req.body?.docType as ApprovalDocType;
    const entityId = String(req.body?.entityId ?? "");
    const stepIndex = Number(req.body?.stepIndex ?? 0);
    const otp = String(req.body?.otp ?? "");
    const comment = req.body?.comment ? String(req.body.comment) : undefined;
    if (docType !== "calc" && docType !== "permit" && docType !== "quota") {
      res.status(400).json({ error: "invalid_doc_type" });
      return;
    }
    if (!entityId || !otp) {
      res.status(400).json({ error: "missing_fields" });
      return;
    }

    const ctx = await resolveStepContext(req, res, docType, entityId, stepIndex);
    if (!ctx) return;

    const approverUserId = Number(req.user!.id);
    const bindingStepIndex = docType === "quota" ? ctx.stepIndex : stepIndex;
    // Same namespace as OTP issuance — must match exactly to verify the challenge.
    const bindingEntityId =
      docType === "quota" ? `${ctx.quotaType ?? "quota_plan"}:${entityId}` : entityId;
    const binding: ChallengeBinding = {
      approverUserId,
      docType,
      entityId: bindingEntityId,
      stepIndex: bindingStepIndex,
    };

    const current = docType === "calc" && ctx.calcRow
      ? calcOtpContext(ctx.calcRow, stepIndex)
      : undefined;
    const verified = await verifyAndConsumeChallenge(binding, otp, current);
    if (!verified.ok) {
      const map: Record<string, number> = {
        no_challenge: 400,
        expired: 400,
        already_consumed: 409,
        too_many_attempts: 429,
        invalid: 400,
        stale: 409,
      };
      res.status(map[verified.reason] ?? 400).json({
        error: `otp_${verified.reason}`,
        ...(verified.attemptsLeft !== undefined
          ? { attemptsLeft: verified.attemptsLeft }
          : {}),
      });
      return;
    }

    const enrolled = await getUserSignature(approverUserId);
    if (!enrolled?.signatureImage) {
      res.status(409).json({ error: "signature_not_enrolled" });
      return;
    }
    const contact = await getApproverContact(approverUserId);
    const eSignature: ESignatureSnapshot = {
      approverUserId: String(approverUserId),
      approverName: contact?.name || req.user!.email,
      approverRole: req.user!.role,
      signatureImage: enrolled.signatureImage,
      ...(enrolled.stampImage ? { stampImage: enrolled.stampImage } : {}),
      signedAt: new Date().toISOString(),
      otpChannel: verified.channel,
      otpContactMasked: verified.contactMasked,
      // Record the frozen input hash this signature attests to (Task 5.3).
      ...(current?.inputHash ? { inputHash: current.inputHash } : {}),
    };

    if (docType === "calc") {
      let result;
      try {
        result = await finalizeCalculationApproval(ctx.calcRow, {
          stepIndex,
          eSignature,
          comment,
          // Optimistic lock: reject if the calc's input version changed between
          // OTP issue and this approval (an amendment landed).
          expectedRowVersion: current?.entityVersion,
          approver: {
            id: String(approverUserId),
            email: req.user!.email,
            name: contact?.name || req.user!.email,
          },
        });
      } catch (err) {
        if (respondQuotaOverflow(err, res)) return;
        throw err;
      }
      if (!result.ok) {
        res.status(409).json({ error: result.code });
        return;
      }
      void writeAuditLog(
        {
          action: "esign_approve",
          moduleName: "Approvals",
          moduleLabel: "ອະນຸມັດ ແລະ ເຊັນ",
          recordId: entityId,
          userId: req.user!.id,
          userName: req.user!.email,
          fieldName: "eSignature",
          oldValue: "",
          newValue: `step ${stepIndex} via ${verified.channel}`,
        },
        req.socket?.remoteAddress || (req as any).ip || "",
      );
      res.json({ success: true, calc: result.calc, approved: result.approved });
      return;
    }

    if (docType === "quota") {
      const quotaType = ctx.quotaType ?? "quota_plan";
      let result;
      try {
        result = await QuotasDbService.reviewRequest(
          quotaType,
          Number(entityId),
          "approve",
          {
            userId: approverUserId,
            role: req.user!.role,
            name: contact?.name || req.user!.email,
          },
          comment,
          { eSignature },
        );
      } catch (err: any) {
        const map: Record<string, number> = {
          NOT_FOUND: 404,
          FORBIDDEN: 403,
          INVALID_STATE: 409,
          WORKFLOW_MISSING: 409,
        };
        const errorCode =
          err?.code === "FORBIDDEN"
            ? "not_assigned_approver"
            : err?.code === "NOT_FOUND"
              ? "not_found"
              : "step_not_active";
        res.status(map[err?.code] ?? 500).json({ error: errorCode });
        return;
      }
      void writeAuditLog(
        {
          action: "esign_approve",
          moduleName: "Approvals",
          moduleLabel: "ອະນຸມັດ ແລະ ເຊັນ",
          recordId: entityId,
          userId: req.user!.id,
          userName: req.user!.email,
          fieldName: "eSignature",
          oldValue: "",
          newValue: `${quotaType} step ${ctx.stepIndex} via ${verified.channel}`,
        },
        req.socket?.remoteAddress || (req as any).ip || "",
      );
      res.json({
        success: true,
        quota: result.record,
        recordType: quotaType,
        approved: true,
        nextStepIndex: result.nextStepIndex,
      });
      return;
    }

    // docType === "permit"
    const permitResult = await issuePermitWithESignature(ctx.permitRow, {
      eSignature,
      approvedBy: req.user!.email,
    });
    if (!permitResult.ok) {
      const map: Record<string, number> = {
        not_awaiting: 409,
        taxris_unpaid: 409,
        not_found: 404,
      };
      res.status(map[permitResult.code] ?? 409).json({ error: permitResult.code });
      return;
    }
    void writeAuditLog(
      {
        action: "esign_approve",
        moduleName: "Approvals",
        moduleLabel: "ອະນຸມັດ ແລະ ເຊັນ",
        recordId: entityId,
        userId: req.user!.id,
        userName: req.user!.email,
        fieldName: "eSignature",
        oldValue: "",
        newValue: `permit issued via ${verified.channel}`,
      },
      req.socket?.remoteAddress || (req as any).ip || "",
    );
    res.json({ success: true, permit: permitResult.permit, approved: true });
  } catch (e: any) {
    res.status(500).json({ error: e?.message ?? "Approval failed" });
  }
});

export default router;
