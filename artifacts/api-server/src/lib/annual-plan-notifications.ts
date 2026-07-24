/**
 * Flow 01 · Stage 3 — Configurable notification targets per transition.
 *
 * Stage 3 requires that on each transition the relevant party is notified, and
 * that the notification TARGET is configurable per transition rather than
 * hard-coded at each call site. This module is the single declarative source of
 * truth for "who gets notified when the application enters a given state, and on
 * which channels".
 *
 * `audience` values:
 *   - `company`             → the applicant company's staff (recipientCompanyId)
 *   - `reviewers`           → all holders of the department review role
 *   - `next_step_approvers` → the approver role(s) of the next workflow step
 *                             (resolved dynamically by the caller from the
 *                             workflow definition)
 *   - `none`                → no notification for this transition
 *
 * `channels` documents the delivery surfaces. The unified `createNotification`
 * core always writes the in-app inbox row AND fires the OneSignal push, so the
 * channel list is advisory today; a transition with an empty channel list (or
 * `audience: "none"`) is treated as "do not notify". Keeping channels explicit
 * lets a future per-channel toggle read from one place.
 *
 * Pure + dependency-free so the target policy is unit-testable and can be
 * overridden per deployment without touching the state machine.
 */

export type NotificationAudience =
  | "company"
  | "reviewers"
  | "next_step_approvers"
  | "none";

export type NotificationChannel = "inapp" | "push";

export interface TransitionNotification {
  /** Who is notified when the application enters this transition/state. */
  audience: NotificationAudience;
  /** Delivery surfaces (advisory — see module header). */
  channels: NotificationChannel[];
  /** The `notifications.type` tag persisted on the inbox row. */
  type: string;
}

/**
 * The per-transition notification target map. Keyed by the workflow event type
 * emitted by the state machine (see `appendWorkflowEvent` call sites). A
 * transition absent from this map, or mapped to `audience: "none"`, sends no
 * notification.
 */
export const ANNUAL_PLAN_NOTIFICATION_TARGETS: Record<string, TransitionNotification> = {
  // Company submits / resubmits → the next approver step is alerted.
  submitted: {
    audience: "next_step_approvers",
    channels: ["inapp", "push"],
    type: "annual_plan_submitted",
  },
  // Department approves (final) → the company is told it's approved.
  review_approve: {
    audience: "company",
    channels: ["inapp", "push"],
    type: "annual_plan_approved",
  },
  // Department rejects → the company is told (previously NOT notified).
  review_reject: {
    audience: "company",
    channels: ["inapp", "push"],
    type: "annual_plan_rejected",
  },
  // Department requests a revision → the company is told (previously NOT notified).
  review_changes_requested: {
    audience: "company",
    channels: ["inapp", "push"],
    type: "annual_plan_changes_requested",
  },
  // Intermediate step approved but the next step is a PAYMENT step → the company
  // must pay for the flow to proceed.
  payment_required: {
    audience: "company",
    channels: ["inapp", "push"],
    type: "annual_plan_submitted",
  },
  // Intermediate non-payment step approved → the next step's approvers are alerted.
  step_approved: {
    audience: "next_step_approvers",
    channels: ["inapp", "push"],
    type: "annual_plan_submitted",
  },
  // Company cancels — internal/terminal; no counter-party notification by default.
  cancelled: {
    audience: "none",
    channels: [],
    type: "annual_plan_cancelled",
  },
};

/** The configured notification target for a transition, or null if none. */
export function notificationTargetFor(
  eventType: string,
): TransitionNotification | null {
  const cfg = ANNUAL_PLAN_NOTIFICATION_TARGETS[eventType];
  if (!cfg || cfg.audience === "none" || cfg.channels.length === 0) return null;
  return cfg;
}

/** Whether a transition should notify anyone at all (pure predicate for tests). */
export function shouldNotify(eventType: string): boolean {
  return notificationTargetFor(eventType) !== null;
}
