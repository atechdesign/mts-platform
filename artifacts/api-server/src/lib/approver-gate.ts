import { canonicalRoleId } from "../middlewares/require-role";

/**
 * Server-side "can this user approve this step?" gate.
 *
 * Ports the multi-approver any-of logic the admin UI uses
 * (mts-admin-v3/src/lib/calculation-workflow.ts getApproverUserIds/getApproverEmails
 * + the detail page's currentStepForUser gate) so the OTP/approve endpoints
 * enforce the SAME rule the client shows — never trusting the client's own
 * eligibility check. Pure (no DB / express) so it stays unit-testable.
 */

export interface ApproverStepLike {
  role?: string;
  name?: string;
  approverUserId?: string;
  approverUserIds?: string[];
  approverEmail?: string;
  approverEmails?: string[];
  approverUsers?: Array<{ id?: string; email?: string } | null | undefined>;
}

export interface ApproverUserLike {
  id: string;
  email: string;
  role: string;
}

/** Approver user ids assigned to a step (array-first, legacy single fallback). */
export function getStepApproverUserIds(step: ApproverStepLike | undefined): string[] {
  if (!step) return [];
  if (Array.isArray(step.approverUserIds) && step.approverUserIds.length > 0) {
    return step.approverUserIds.filter((id): id is string => Boolean(id)).map(String);
  }
  if (Array.isArray(step.approverUsers) && step.approverUsers.length > 0) {
    const ids = step.approverUsers
      .map((u) => (u?.id != null ? String(u.id) : ""))
      .filter(Boolean);
    if (ids.length > 0) return ids;
  }
  return step.approverUserId ? [String(step.approverUserId)] : [];
}

/** Approver emails assigned to a step (lower-cased; array-first + legacy). */
export function getStepApproverEmails(step: ApproverStepLike | undefined): string[] {
  if (!step) return [];
  const norm = (e: string) => e.toLowerCase();
  if (Array.isArray(step.approverEmails) && step.approverEmails.length > 0) {
    return step.approverEmails.filter((e): e is string => Boolean(e)).map(norm);
  }
  if (Array.isArray(step.approverUsers) && step.approverUsers.length > 0) {
    const emails = step.approverUsers
      .map((u) => u?.email)
      .filter((e): e is string => Boolean(e))
      .map(norm);
    if (emails.length > 0) return emails;
  }
  return step.approverEmail ? [norm(step.approverEmail)] : [];
}

/**
 * True if `user` may approve `step`. Matches the client gate:
 *  - super_admin is always allowed (emergency override);
 *  - if the step pins specific approver accounts (by id or email), the user
 *    must be one of them;
 *  - otherwise fall back to a role match (canonical id equality).
 */
export function isAssignedApprover(
  user: ApproverUserLike,
  step: ApproverStepLike | undefined,
): boolean {
  if (!user) return false;
  const userCanonical = canonicalRoleId(user.role);
  if (user.role === "Super Admin" || userCanonical === "super_admin") return true;
  if (!step) return false;

  const stepEmails = getStepApproverEmails(step);
  const stepUserIds = getStepApproverUserIds(step);
  const userEmail = (user.email || "").toLowerCase();
  const userId = user.id ? String(user.id) : "";

  const userInEmails = stepEmails.length > 0 && !!userEmail && stepEmails.includes(userEmail);
  const userInIds = stepUserIds.length > 0 && !!userId && stepUserIds.includes(userId);
  if (userInEmails || userInIds) return true;

  // If the step is pinned to specific accounts and the user isn't one of them,
  // a mere role match is not enough (mirrors the client's `hasPinned` guard).
  const hasPinned = stepEmails.length > 0 || stepUserIds.length > 0;
  if (hasPinned) return false;

  const stepCanonical = canonicalRoleId(step.role);
  return Boolean(stepCanonical && userCanonical && stepCanonical === userCanonical);
}
