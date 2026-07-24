/**
 * Flow 01 · Stage 3 — Annual-plan RBAC role matrix (single source of truth).
 *
 * The annual-plan approval flow separates three actor classes; each transition
 * endpoint may only be driven by the class listed below, and unauthorized calls
 * are rejected with 403. This module is the AUTHORITATIVE, testable encoding of
 * that matrix. It is defence-in-depth ON TOP of the existing gates:
 *
 *   - Company self-service (create/submit/resubmit/edit/cancel/pay) is
 *     authorised by company OWNERSHIP — the actor must carry a `companyId`
 *     claim, and the service additionally checks the application belongs to that
 *     company (see `lockOwnApplication`). No permission key is used for the
 *     company lane (a company user simply is a company user).
 *   - Department review (approve/reject/request-revision) and the fee override
 *     are gated at the route by the `annual_plan.review` permission key
 *     (`requirePermission`), which only DGM reviewer roles hold. A government
 *     reviewer never carries a `companyId`.
 *   - Ministry signing (certificate issue) is an AUTOMATED transition performed
 *     by the payment→certificate pipeline under a `system` actor once payment is
 *     verified; it is never invoked directly by a human request.
 *
 * `authorizeAnnualPlanTransition` enforces the class invariant inside the
 * service so an endpoint can never drive a transition its class is not allowed
 * to — even if a route guard were misconfigured. The permission-key check for
 * the government lane stays at the route (this module documents which key).
 *
 * Pure + dependency-light so the matrix is unit-testable in isolation.
 */

import { WORKFLOW_PERMISSION_KEYS } from "./workflow-permission-keys";

/** The three actor classes in the annual-plan flow. */
export type AnnualPlanActorClass = "company" | "department" | "ministry";

/** Minimal actor shape the matrix reasons about (matches service `Actor`). */
export interface RbacActor {
  id?: number | null;
  role: string;
  companyId?: number | null;
}

/** Every governed transition, keyed by a stable transition id. */
export type AnnualPlanTransition =
  | "create"
  | "edit"
  | "submit"
  | "resubmit"
  | "cancel"
  | "review.approve"
  | "review.reject"
  | "review.request_changes"
  | "fee_override"
  | "pay"
  | "sign";

export interface TransitionAuthz {
  /** T-code from the Stage-1 state machine (documentation cross-reference). */
  tcode: string;
  /** The actor class permitted to drive this transition. */
  actorClass: AnnualPlanActorClass;
  /**
   * The permission key enforced at the route for the government lane, if any.
   * The company lane is ownership-authorised (no key); the ministry lane is a
   * system transition (no user key).
   */
  permissionKey: string | null;
  /** Human-readable description of who may act. */
  description: string;
}

/**
 * THE role matrix. This is the documented + enforced contract referenced by the
 * Stage-3 definition of done. Keep it in sync with the route guards.
 */
export const ANNUAL_PLAN_ROLE_MATRIX: Record<AnnualPlanTransition, TransitionAuthz> = {
  create: {
    tcode: "—",
    actorClass: "company",
    permissionKey: null,
    description: "Company creates a DRAFT for a concession it owns",
  },
  edit: {
    tcode: "—",
    actorClass: "company",
    permissionKey: null,
    description: "Company edits its own draft / applies a requested revision",
  },
  submit: {
    tcode: "T1",
    actorClass: "company",
    permissionKey: null,
    description: "Company submits DRAFT → PENDING_DEPT_APPROVAL",
  },
  resubmit: {
    tcode: "T3a/T3b",
    actorClass: "company",
    permissionKey: null,
    description: "Company resubmits from REVISION_REQUESTED/REJECTED (version +1)",
  },
  cancel: {
    tcode: "T8",
    actorClass: "company",
    permissionKey: null,
    description: "Company cancels a pre-paid application",
  },
  "review.approve": {
    tcode: "T2a",
    actorClass: "department",
    permissionKey: WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_REVIEW,
    description: "Department approves → APPROVED_AWAITING_PAYMENT",
  },
  "review.reject": {
    tcode: "T2c",
    actorClass: "department",
    permissionKey: WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_REVIEW,
    description: "Department rejects (reason required)",
  },
  "review.request_changes": {
    tcode: "T2b",
    actorClass: "department",
    permissionKey: WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_REVIEW,
    description: "Department requests a revision (reason/items required)",
  },
  fee_override: {
    tcode: "—",
    actorClass: "department",
    permissionKey: WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_REVIEW,
    description: "Authorised reviewer sets/clears a manual fee override",
  },
  pay: {
    tcode: "T4/T5",
    actorClass: "company",
    permissionKey: null,
    description: "Company pays the assessed fee (QR session)",
  },
  sign: {
    tcode: "T7",
    actorClass: "ministry",
    permissionKey: null,
    description: "Ministry auto-sign — system transition after verified payment",
  },
};

/** The transition id for a review decision value (approve|reject|request_changes). */
export function reviewTransition(
  decision: "approve" | "reject" | "request_changes",
): AnnualPlanTransition {
  return `review.${decision}` as AnnualPlanTransition;
}

/**
 * Classify an actor into an annual-plan role class. A `companyId` claim marks
 * the company lane; a government actor (no company) is the department reviewer
 * lane (the route's permission key already distinguishes an authorised reviewer
 * from any other government user). The ministry lane is never a live user actor.
 */
export function classifyAnnualPlanActor(actor: RbacActor): "company" | "department" {
  return actor.companyId != null ? "company" : "department";
}

/** 403 raised when an actor drives a transition its class is not allowed to. */
export class AnnualPlanRbacError extends Error {
  code = "FORBIDDEN";
  status = 403;
  constructor(message: string) {
    super(message);
    this.name = "AnnualPlanRbacError";
  }
}

/**
 * Enforce the class invariant for a transition. Throws `AnnualPlanRbacError`
 * (403) when the actor's class is not the one the matrix permits:
 *
 *   - company transitions require a `companyId` claim (a government reviewer
 *     cannot submit/cancel on a company's behalf),
 *   - department transitions require the ABSENCE of a `companyId` claim (a
 *     company user can never review its own plan) — the reviewer permission key
 *     is enforced separately at the route,
 *   - ministry (sign) is a system transition and is never authorised for a
 *     live user actor here.
 */
export function authorizeAnnualPlanTransition(
  actor: RbacActor,
  transition: AnnualPlanTransition,
): void {
  const rule = ANNUAL_PLAN_ROLE_MATRIX[transition];
  if (!rule) {
    throw new AnnualPlanRbacError(`Unknown annual-plan transition '${transition}'`);
  }
  const isCompany = actor.companyId != null;
  switch (rule.actorClass) {
    case "company":
      if (!isCompany) {
        throw new AnnualPlanRbacError(
          `Transition '${transition}' is for company users only`,
        );
      }
      return;
    case "department":
      if (isCompany) {
        throw new AnnualPlanRbacError(
          `Transition '${transition}' is a department review action; a company user cannot perform it`,
        );
      }
      return;
    case "ministry":
      throw new AnnualPlanRbacError(
        `Transition '${transition}' is an automated ministry action and cannot be driven by a user request`,
      );
  }
}
