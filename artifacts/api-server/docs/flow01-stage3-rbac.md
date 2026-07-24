# Flow 01 · Stage 3 — RBAC, audit trail & notifications

Backend: `artifacts/api-server`. Stage 3 builds on the Stage 1/2 annual-plan
aggregate (ADR 0006), not the literal `plan/plan_version` spec. The single
source of truth for the role matrix is `src/lib/annual-plan-rbac.ts`; the
per-transition notification targets live in `src/lib/annual-plan-notifications.ts`.

## Role matrix

Three actor classes drive the flow. Every transition endpoint is enforced, and
an actor outside the permitted class is rejected with **403**.

| Transition | T-code | Endpoint | Actor class | Enforcement |
|---|---|---|---|---|
| Create draft | — | `POST /annual-plan-applications` | company | ownership (`companyId` claim) + matrix guard |
| Edit draft | — | `PATCH /annual-plan-applications/:id` | company | ownership + matrix guard |
| Submit | T1 | `POST …/:id/submit` | company | ownership + matrix guard |
| Resubmit | T3a/T3b | `POST …/:id/resubmit` | company | ownership + matrix guard |
| Cancel | T8 | `POST …/:id/cancel` | company | ownership + matrix guard |
| Pay | T4/T5 | `POST …/:id/payment-session` | company | ownership (payment-session flag) |
| Approve | T2a | `POST …/:id/review` (`approve`) | department | route `annual_plan.review` + matrix guard + workflow step role |
| Reject | T2c | `POST …/:id/review` (`reject`) | department | route `annual_plan.review` + matrix guard |
| Request revision | T2b | `POST …/:id/review` (`request_changes`) | department | route `annual_plan.review` + matrix guard |
| Fee override | — | `POST …/:id/fee-override` | department | route `annual_plan.review` + matrix guard |
| Sign / issue cert | T7 | payment→certificate pipeline | ministry | system transition (auto-sign after verified payment) |

**Company lane** is authorised by ownership: the actor must carry a `companyId`
claim, and the service verifies the application belongs to that company
(`lockOwnApplication`). No permission key is used for the company lane.

**Department lane** (review + fee override) is gated at the route by the
`annual_plan.review` permission key (`requirePermission`) and additionally guarded
in the service by `authorizeAnnualPlanTransition` (a company-scoped actor can
never review). Workflow-assigned applications also check the step's approver role
via `WorkflowsService.canActOnStep`.

**Ministry lane** (certificate signing) is an automated transition executed by the
system after payment is verified; it is never invoked by a live user request. The
active ministry signer is resolved from `document_signing_authorities` and must be
the configured minister authority.

Defence-in-depth: `authorizeAnnualPlanTransition(actor, transition)` enforces the
class invariant inside the service so a transition can never be driven by the wrong
class even if a route guard were misconfigured.

## Audit trail

Every state change and every signature is recorded as an immutable
`workflow_events` row carrying `actor_type`, `actor_user_id`, `actor_role`,
`from_status`, `to_status`, `comment`, `metadata` and `occurred_at` (timestamp).
The certificate signing event attributes the signature to the resolved ministry
signer (`actorUserId` + `actorRole`), so "who signed" is captured even though the
transition itself is system-driven.

Query endpoint: **`GET /annual-plan-applications/:id/audit`** returns the full
history in occurrence order as an append-only log (`getAuditTrail`). It is a
projection of immutable rows — it exposes no mutation, so history cannot be
rewritten. Authorised like the detail read: a company sees only its own
application; a government reviewer (route-gated) sees any.

## Notifications

Targets are configurable per transition in
`ANNUAL_PLAN_NOTIFICATION_TARGETS` (audience + channels + type tag). The state
machine consults this map instead of hard-coding recipients at each call site.

| Transition | Audience |
|---|---|
| Submitted / resubmitted | next workflow step's approver role(s) |
| Approved (final) | company |
| Rejected | company *(new in Stage 3 — previously silent)* |
| Revision requested | company *(new in Stage 3 — previously silent)* |
| Intermediate step → payment step | company (payment required) |
| Intermediate step → next approver | next step's approver role(s) |
| Cancelled | none |

All notifications flow through the unified `createNotification` core, which writes
the in-app inbox row and fires the OneSignal push best-effort; notification failure
never blocks or breaks the underlying transition.

## Tests

- `src/services/__tests__/annual-plan-rbac.test.ts` — matrix classification,
  per-lane 403 enforcement, service wiring, route permission gate.
- `src/services/__tests__/annual-plan-audit-notify.test.ts` — per-transition
  notification targets, reject/revision company notification, audit projection,
  audit endpoint mount, certificate-signer audit attribution.
