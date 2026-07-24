import crypto from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "../db";
import { approvalOtpChallengesTable, systemUsersTable } from "../db/schema";
import { sendSms } from "./sms.service";
import { send as sendEmail } from "./email.service";
import {
  isOtpChallengeFresh,
  type OtpBindingContext,
} from "./resource-calculation-workflow.service";

// ── Config ───────────────────────────────────────────────────────────────
export const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
// ~600 KB decoded cap for a stored signature/stamp data URL. These are copied
// into every signed workflow_steps JSONB snapshot, so bloat compounds.
const MAX_IMAGE_BYTES = 600 * 1024;
const DATA_URL_RE = /^data:image\/(png|jpe?g|webp);base64,([A-Za-z0-9+/=]+)$/;

export type OtpChannel = "sms" | "email";
export type ApprovalDocType = "calc" | "permit" | "quota";

// ── Signature enrollment ───────────────────────────────────────────────────
export interface UserSignature {
  signatureImage: string | null;
  signatureKind: string | null;
  stampImage: string | null;
  signatureUpdatedAt: string | null;
}

export async function getUserSignature(userId: number): Promise<UserSignature | null> {
  const [row] = await db
    .select({
      signatureImage: systemUsersTable.signatureImage,
      signatureKind: systemUsersTable.signatureKind,
      stampImage: systemUsersTable.stampImage,
      signatureUpdatedAt: systemUsersTable.signatureUpdatedAt,
    })
    .from(systemUsersTable)
    .where(eq(systemUsersTable.id, userId))
    .limit(1);
  if (!row) return null;
  return {
    signatureImage: row.signatureImage ?? null,
    signatureKind: row.signatureKind ?? null,
    stampImage: row.stampImage ?? null,
    signatureUpdatedAt: row.signatureUpdatedAt
      ? new Date(row.signatureUpdatedAt).toISOString()
      : null,
  };
}

export async function hasEnrolledSignature(userId: number): Promise<boolean> {
  const [row] = await db
    .select({ signatureImage: systemUsersTable.signatureImage })
    .from(systemUsersTable)
    .where(eq(systemUsersTable.id, userId))
    .limit(1);
  return Boolean(row?.signatureImage);
}

export class SignatureValidationError extends Error {
  code = "invalid_image" as const;
}

/** Validate a base64 image data URL: right prefix + within the size cap. */
function assertValidImage(dataUrl: unknown, field: string): void {
  if (typeof dataUrl !== "string" || !DATA_URL_RE.test(dataUrl)) {
    throw new SignatureValidationError(`${field} must be a PNG/JPEG/WebP data URL`);
  }
  const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  // 4 base64 chars encode 3 bytes; padding "=" trims 1-2 bytes.
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  const bytes = Math.floor((base64.length * 3) / 4) - padding;
  if (bytes > MAX_IMAGE_BYTES) {
    throw new SignatureValidationError(
      `${field} exceeds ${Math.round(MAX_IMAGE_BYTES / 1024)} KB`,
    );
  }
}

export interface UpsertSignatureBody {
  signatureImage?: unknown;
  signatureKind?: unknown;
  stampImage?: unknown;
}

/** Upsert a user's signature/stamp. Only provided fields are written. */
export async function upsertUserSignature(
  userId: number,
  body: UpsertSignatureBody,
): Promise<UserSignature> {
  const patch: Record<string, unknown> = { signatureUpdatedAt: new Date() };
  if (body.signatureImage !== undefined) {
    assertValidImage(body.signatureImage, "signatureImage");
    patch.signatureImage = body.signatureImage;
    const kind = body.signatureKind;
    patch.signatureKind = kind === "draw" || kind === "upload" ? kind : "upload";
  }
  if (body.stampImage !== undefined) {
    assertValidImage(body.stampImage, "stampImage");
    patch.stampImage = body.stampImage;
  }
  await db
    .update(systemUsersTable)
    .set(patch)
    .where(eq(systemUsersTable.id, userId));
  return (await getUserSignature(userId)) as UserSignature;
}

export async function clearUserSignature(
  userId: number,
  target: "signature" | "stamp",
): Promise<UserSignature> {
  const patch: Record<string, unknown> = { signatureUpdatedAt: new Date() };
  if (target === "signature") {
    patch.signatureImage = null;
    patch.signatureKind = null;
  } else {
    patch.stampImage = null;
  }
  await db
    .update(systemUsersTable)
    .set(patch)
    .where(eq(systemUsersTable.id, userId));
  return (await getUserSignature(userId)) as UserSignature;
}

// ── OTP challenge lifecycle ─────────────────────────────────────────────────
export interface ApproverContact {
  name: string;
  email: string;
  phone: string;
}

export async function getApproverContact(userId: number): Promise<ApproverContact | null> {
  const [row] = await db
    .select({
      name: systemUsersTable.name,
      email: systemUsersTable.email,
      phone: systemUsersTable.phone,
    })
    .from(systemUsersTable)
    .where(eq(systemUsersTable.id, userId))
    .limit(1);
  if (!row) return null;
  return {
    name: row.name || "",
    email: row.email || "",
    phone: (row.phone || "").trim(),
  };
}

export interface ChannelChoice {
  channel: OtpChannel;
  contact: string; // real destination (used to send)
  contactMasked: string; // stored + shown to the UI
}

function smsChoice(contact: ApproverContact): ChannelChoice | null {
  if (!contact.phone) return null;
  return {
    channel: "sms",
    contact: contact.phone,
    contactMasked: maskPhone(contact.phone),
  };
}

function emailChoice(contact: ApproverContact): ChannelChoice | null {
  if (!contact.email) return null;
  return {
    channel: "email",
    contact: contact.email,
    contactMasked: maskEmail(contact.email),
  };
}

/** Honors the requested channel when provided; otherwise SMS remains default. */
export function pickChannel(
  contact: ApproverContact,
  requestedChannel?: OtpChannel,
): ChannelChoice | null {
  if (requestedChannel === "sms") {
    return smsChoice(contact);
  }
  if (requestedChannel === "email") {
    return emailChoice(contact);
  }
  return smsChoice(contact) ?? emailChoice(contact);
}

function maskPhone(phone: string): string {
  const d = phone.replace(/\s+/g, "");
  if (d.length <= 4) return "****";
  return `${d.slice(0, 3)}****${d.slice(-2)}`;
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "****";
  const head = local.slice(0, 1);
  return `${head}${"*".repeat(Math.max(1, local.length - 1))}@${domain}`;
}

export function generateOtpCode(): string {
  return String(crypto.randomInt(100000, 1000000));
}

function hashCode(code: string): string {
  return crypto.createHash("sha256").update(code).digest("hex");
}

export interface ChallengeBinding {
  approverUserId: number;
  docType: ApprovalDocType;
  entityId: string;
  stepIndex: number;
}

/**
 * Optional hash-binding captured at OTP issue (Task 5.3). Persisted onto the
 * challenge and re-checked at verify time so a code cannot sign a calc that was
 * edited/amended after the code was sent. All-null (legacy / permit) → the
 * verify freshness check is a no-op.
 */
export interface ChallengeCapture {
  stepKey?: string | null;
  expectedEntityVersion?: number | null;
  inputHash?: string | null;
}

function bindingWhere(b: ChallengeBinding) {
  return and(
    eq(approvalOtpChallengesTable.approverUserId, b.approverUserId),
    eq(approvalOtpChallengesTable.docType, b.docType),
    eq(approvalOtpChallengesTable.entityId, b.entityId),
    eq(approvalOtpChallengesTable.stepIndex, b.stepIndex),
  );
}

/** Latest challenge for a binding (any state) — used for resend cooldown. */
export async function getLatestChallenge(b: ChallengeBinding) {
  const [row] = await db
    .select()
    .from(approvalOtpChallengesTable)
    .where(bindingWhere(b))
    .orderBy(desc(approvalOtpChallengesTable.createdAt))
    .limit(1);
  return row ?? null;
}

export async function createChallenge(
  b: ChallengeBinding,
  choice: ChannelChoice,
  code: string,
  capture?: ChallengeCapture,
): Promise<void> {
  await db.insert(approvalOtpChallengesTable).values({
    approverUserId: b.approverUserId,
    docType: b.docType,
    entityId: b.entityId,
    stepIndex: b.stepIndex,
    channel: choice.channel,
    contact: choice.contactMasked,
    codeHash: hashCode(code),
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
    attempts: 0,
    stepKey: capture?.stepKey ?? null,
    expectedEntityVersion: capture?.expectedEntityVersion ?? null,
    inputHash: capture?.inputHash ?? null,
  });
}

export async function sendOtp(
  choice: ChannelChoice,
  code: string,
): Promise<{ ok: boolean; error?: string }> {
  if (choice.channel === "sms") {
    const r = await sendSms({
      to: choice.contact,
      kind: "otp",
      message: `MTS: ລະຫັດຢືນຢັນການອະນຸມັດຂອງທ່ານແມ່ນ ${code} (ໝົດອາຍຸໃນ 5 ນາທີ).`,
    });
    return { ok: r.ok, error: r.error };
  }
  const r = await sendEmail({
    to: choice.contact,
    kind: "otp",
    variables: { code, minutes: 5 },
  });
  return { ok: r.ok, error: r.error };
}

export type VerifyResult =
  | { ok: true; channel: OtpChannel; contactMasked: string }
  | {
      ok: false;
      reason:
        | "no_challenge"
        | "expired"
        | "already_consumed"
        | "too_many_attempts"
        | "invalid"
        | "stale";
      attemptsLeft?: number;
    };

/**
 * Verify + single-use consume of the latest challenge for a binding. When
 * `current` is supplied (Task 5.3 — the calc's live stepKey/input-version/input
 * hash at approve time), a code that matches but whose calc drifted since issue
 * is rejected as `stale` and NOT consumed, so the approver can re-request a code
 * against the current document. Legacy challenges without a captured binding are
 * always considered fresh (backward compatible).
 */
export async function verifyAndConsumeChallenge(
  b: ChallengeBinding,
  code: string,
  current?: OtpBindingContext,
): Promise<VerifyResult> {
  const challenge = await getLatestChallenge(b);
  if (!challenge) return { ok: false, reason: "no_challenge" };
  if (challenge.consumedAt) return { ok: false, reason: "already_consumed" };
  if (new Date(challenge.expiresAt).getTime() < Date.now()) {
    return { ok: false, reason: "expired" };
  }
  if (challenge.attempts >= OTP_MAX_ATTEMPTS) {
    return { ok: false, reason: "too_many_attempts" };
  }
  if (hashCode(String(code)) !== challenge.codeHash) {
    const attempts = challenge.attempts + 1;
    await db
      .update(approvalOtpChallengesTable)
      .set({ attempts })
      .where(eq(approvalOtpChallengesTable.id, challenge.id));
    return {
      ok: false,
      reason: "invalid",
      attemptsLeft: Math.max(0, OTP_MAX_ATTEMPTS - attempts),
    };
  }
  // Hash-binding freshness (Task 5.3): the code is correct, but if the calc's
  // step / input-version / input-hash drifted since issue, refuse without
  // consuming — the document changed under the approver. No-op for legacy /
  // permit challenges that captured no binding.
  if (
    current &&
    !isOtpChallengeFresh(
      {
        stepKey: challenge.stepKey ?? undefined,
        entityVersion: challenge.expectedEntityVersion ?? undefined,
        inputHash: challenge.inputHash ?? undefined,
      },
      current,
    )
  ) {
    return { ok: false, reason: "stale" };
  }
  // Atomic single-use consume — guards against concurrent double-approve.
  const consumed = await db
    .update(approvalOtpChallengesTable)
    .set({ consumedAt: new Date() })
    .where(
      and(
        eq(approvalOtpChallengesTable.id, challenge.id),
        isNull(approvalOtpChallengesTable.consumedAt),
      ),
    )
    .returning({ id: approvalOtpChallengesTable.id });
  if (consumed.length === 0) return { ok: false, reason: "already_consumed" };
  return {
    ok: true,
    channel: challenge.channel as OtpChannel,
    contactMasked: challenge.contact,
  };
}
