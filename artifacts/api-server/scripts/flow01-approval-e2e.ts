/**
 * Flow 01 · Stage 3 — QA e2e drive for the full annual-plan approval flow.
 *
 * Drives the real service layer against the live dev DB and asserts each case
 * in AI-328's scope:
 *   - Happy path: create → submit → dept approve → pay (QR) → auto-sign → cert
 *   - Unhappy: reject (terminal check), request-revision→resubmit,
 *     cancel-before-payment, cancel-after-paid guard, QR expiry→reissue,
 *     partial/rejected payment, illegal-transition 409s
 *   - RBAC negative (wrong actor class → 403)
 *   - Fee override + open-QR reissue (Stage 2)
 *   - 4-step workflow tracker reflects real state at each transition
 *
 * Read-only against production data: it creates its own applications on
 * company 5 / concession 5 with throwaway plan years (2095–2100) and hard-deletes
 * everything it created (plus a temporary minister signer patch) on exit.
 *
 * Run: tsx --env-file=.env scripts/flow01-approval-e2e.ts
 */
import { pool } from "../src/db";
import {
  createApplication,
  submitApplication,
  patchDraft,
  reviewApplication,
  resubmitApplication,
  cancelApplication,
  setCustomFeeAmount,
  getApplicationDetail,
  getAuditTrail,
  AnnualPlanConflictError,
  AnnualPlanStaleVersionError,
  AnnualPlanValidationError,
  AnnualPlanNotFoundError,
  type Actor,
} from "../src/services/annual-plan.service";
import { AnnualPlanRbacError } from "../src/lib/annual-plan-rbac";
import {
  createPaymentSession,
  getPayment,
  confirmDevPayment,
} from "../src/services/annual-plan-payment.service";
import { issueAnnualPlanCertificate } from "../src/services/annual-plan-certificate.service";
import { recordProviderEvent } from "../src/services/payment-orders.service";
import { deriveLaneModel } from "../../admin/src/components/annual-plan/annualPlanLaneModel";

// ── fixtures ────────────────────────────────────────────────────────────────
const COMPANY_ID = 5;
const CONCESSION_ID = 5;
const MINISTER_USER_ID = 236; // ທ່ານ ຄຳດີ, role "minister"
const company: Actor = { id: 190, role: "company", companyId: COMPANY_ID };
const dept: Actor = { id: 176, role: "geology_director", companyId: null };

let YEAR = 2095;
const nextYear = () => YEAR++;
const createdApps: string[] = [];

const alloc = (qty = 100) => [
  { mineral: "ເຫຼັກ", unit: "ໂຕນ", periodId: "H1", requestedQuantity: qty },
];

// ── assertion harness ───────────────────────────────────────────────────────
interface Case { id: string; name: string; ok: boolean; detail: string }
const results: Case[] = [];
function record(id: string, name: string, ok: boolean, detail = "") {
  results.push({ id, name, ok, detail });
  const tag = ok ? "PASS" : "FAIL";
  console.log(`[${tag}] ${id} ${name}${detail ? " — " + detail : ""}`);
}
function check(id: string, name: string, cond: boolean, detail = "") {
  record(id, name, cond, detail);
}
async function expectThrow(
  id: string,
  name: string,
  fn: () => Promise<unknown>,
  match: (e: any) => boolean,
  matchDesc: string,
) {
  try {
    await fn();
    record(id, name, false, `expected throw (${matchDesc}) but resolved`);
  } catch (e: any) {
    record(id, name, match(e), match(e) ? `${e.code ?? e.name}` : `got ${e.code ?? e.name}: ${e.message}`);
  }
}

/** Assert the 4-step tracker matches expected per-step status for the axes. */
async function trackerSays(
  id: string,
  name: string,
  appId: string,
  expected: Partial<Record<"submit" | "review" | "payment" | "certificate", string>>,
) {
  const detail = await getApplicationDetail(company, appId);
  let paymentStatus: string | null = null;
  const pay = await getPayment(company, appId).catch(() => null);
  paymentStatus = pay?.status ?? null;
  const model = deriveLaneModel({
    reviewStatus: detail.application.reviewStatus,
    submittedAt: detail.application.submittedAt as any,
    paymentStatus,
    certificateStatus: detail.certificate?.status ?? null,
  });
  const byKey = Object.fromEntries(model.steps.map((s) => [s.key, s.status]));
  const mism: string[] = [];
  for (const [k, v] of Object.entries(expected)) {
    if (byKey[k] !== v) mism.push(`${k}=${byKey[k]}≠${v}`);
  }
  check(id, name, mism.length === 0, mism.length ? mism.join(", ") : `steps ${JSON.stringify(byKey)}`);
}

const ver = async (appId: string) =>
  (await getApplicationDetail(company, appId)).application.lockVersion as number;

// ── signer fixture (env's configured signer points at a missing user) ────────
let signerBackup: { authRow: any; ministerStamp: string | null } | null = null;
async function installMinisterSigner() {
  const auth = (
    await pool.query(
      `SELECT * FROM document_signing_authorities WHERE scope='annual_plan_certificate' AND active=true ORDER BY valid_from DESC LIMIT 1`,
    )
  ).rows[0];
  const stamp = (await pool.query(`SELECT stamp_image FROM system_users WHERE id=$1`, [MINISTER_USER_ID]))
    .rows[0]?.stamp_image ?? null;
  signerBackup = { authRow: auth, ministerStamp: stamp };
  // Minister 236 has a signature but no stamp → give a dummy stamp for the test.
  await pool.query(`UPDATE system_users SET stamp_image=$2 WHERE id=$1`, [
    MINISTER_USER_ID,
    "data:image/png;base64,QA-TEST-STAMP",
  ]);
  if (auth) {
    await pool.query(`UPDATE document_signing_authorities SET signer_user_id=$2 WHERE id=$1`, [
      auth.id,
      MINISTER_USER_ID,
    ]);
  } else {
    await pool.query(
      `INSERT INTO document_signing_authorities (scope, signer_user_id, active, valid_from)
       VALUES ('annual_plan_certificate',$1,true, now())`,
      [MINISTER_USER_ID],
    );
  }
}
async function restoreMinisterSigner() {
  if (!signerBackup) return;
  await pool.query(`UPDATE system_users SET stamp_image=$2 WHERE id=$1`, [
    MINISTER_USER_ID,
    signerBackup.ministerStamp,
  ]);
  if (signerBackup.authRow) {
    await pool.query(`UPDATE document_signing_authorities SET signer_user_id=$2 WHERE id=$1`, [
      signerBackup.authRow.id,
      signerBackup.authRow.signer_user_id,
    ]);
  } else {
    await pool.query(
      `DELETE FROM document_signing_authorities WHERE scope='annual_plan_certificate' AND signer_user_id=$1`,
      [MINISTER_USER_ID],
    );
  }
}

async function cleanup() {
  for (const id of createdApps) {
    await pool.query(`DELETE FROM quota_plans WHERE annual_plan_application_id=$1`, [id]).catch(() => {});
    await pool
      .query(`DELETE FROM payment_order_events WHERE payment_order_id IN (SELECT id FROM payment_orders WHERE entity_type='annual_plan_application' AND entity_id=$1)`, [id])
      .catch(() => {});
    await pool.query(`DELETE FROM payment_orders WHERE entity_type='annual_plan_application' AND entity_id=$1`, [id]).catch(() => {});
    await pool.query(`DELETE FROM annual_plan_fee_assessments WHERE application_id=$1`, [id]).catch(() => {});
    await pool.query(`DELETE FROM annual_plan_certificates WHERE application_id=$1`, [id]).catch(() => {});
    await pool.query(`DELETE FROM annual_plan_reviews WHERE application_id=$1`, [id]).catch(() => {});
    await pool.query(`DELETE FROM annual_plan_revisions WHERE application_id=$1`, [id]).catch(() => {});
    await pool.query(`DELETE FROM annual_plan_allocations WHERE application_id=$1`, [id]).catch(() => {});
    await pool.query(`DELETE FROM annual_plan_drafts WHERE application_id=$1`, [id]).catch(() => {});
    await pool.query(`DELETE FROM workflow_events WHERE aggregate_type='annual_plan_application' AND aggregate_id=$1`, [id]).catch(() => {});
    await pool.query(`DELETE FROM workflow_outbox WHERE aggregate_type='annual_plan_application' AND aggregate_id=$1`, [id]).catch(() => {});
    await pool.query(`DELETE FROM annual_plan_applications WHERE id=$1`, [id]).catch(() => {});
  }
}

async function newSubmitted(): Promise<string> {
  const d = await createApplication(company, {
    concessionProjectId: CONCESSION_ID,
    planYear: nextYear(),
    intent: "submit",
    allocations: alloc(),
    fullPlan: {},
  } as any);
  createdApps.push(d.application.id);
  return d.application.id;
}

async function approveToPending(appId: string) {
  await reviewApplication(dept, appId, {
    expectedVersion: await ver(appId),
    decision: "approve",
  } as any);
}

// ─────────────────────────────────────────────────────────────────────────────
async function main() {
  await installMinisterSigner();

  // ══ SCENARIO 1 — HAPPY PATH ════════════════════════════════════════════════
  {
    const d0 = await createApplication(company, {
      concessionProjectId: CONCESSION_ID,
      planYear: nextYear(),
      intent: "draft",
      allocations: alloc(500),
      fullPlan: {},
    } as any);
    const appId = d0.application.id;
    createdApps.push(appId);
    check("HP-1", "create → draft", d0.application.reviewStatus === "draft", d0.application.reviewStatus);
    await trackerSays("HP-1t", "tracker: draft (submit=waiting, review=waiting)", appId, {
      submit: "waiting",
      review: "waiting",
      payment: "waiting",
      certificate: "waiting",
    });

    const d1 = await submitApplication(company, appId, d0.application.lockVersion as number);
    check("HP-2", "submit → pending_review", d1.application.reviewStatus === "pending_review", d1.application.reviewStatus);
    await trackerSays("HP-2t", "tracker: submitted (submit=done, review=current)", appId, {
      submit: "done",
      review: "current",
      payment: "waiting",
    });

    const d2 = await reviewApplication(dept, appId, {
      expectedVersion: d1.application.lockVersion as number,
      decision: "approve",
    } as any);
    check("HP-3", "dept approve → approved", d2.application.reviewStatus === "approved", d2.application.reviewStatus);
    check(
      "HP-3b",
      "approved qty snapshotted",
      d2.allocations.every((a) => a.approvedQuantity != null),
      d2.allocations.map((a) => a.approvedQuantity).join(","),
    );
    await trackerSays("HP-3t", "tracker: approved (review=done, payment=current)", appId, {
      review: "done",
      payment: "current",
      certificate: "waiting",
    });

    const qr = await createPaymentSession(company, appId);
    check("HP-4", "payment session → QR pending", qr.status === "pending" && !!qr.qrPayload, `${qr.status} ${qr.amount}${qr.currency}`);

    const paid = await confirmDevPayment(qr.id);
    check("HP-5", "confirm dev payment → paid", paid.status === "paid", paid.status);
    await trackerSays("HP-5t", "tracker: paid (payment=done, certificate=current)", appId, {
      payment: "done",
      certificate: "current",
    });

    const cert = await issueAnnualPlanCertificate(appId);
    check("HP-6", "auto-sign → certificate issued", cert.issued === true && !!cert.certificateNumber, cert.certificateNumber ?? cert.reason ?? "");
    const detail = await getApplicationDetail(company, appId);
    check("HP-6b", "certificate row status=issued", detail.certificate?.status === "issued", detail.certificate?.status ?? "none");
    await trackerSays("HP-6t", "tracker: issued (certificate=done)", appId, { certificate: "done" });

    const quotas = await pool.query(`SELECT status, approval_status FROM quota_plans WHERE annual_plan_application_id=$1`, [appId]);
    check(
      "HP-7",
      "quota_plans activated on issuance",
      quotas.rows.length > 0 && quotas.rows.every((r) => r.status === "active" && r.approval_status === "approved"),
      `${quotas.rows.length} quota(s)`,
    );

    const audit = await getAuditTrail(dept, appId);
    const evTypes = audit.entries.map((e) => e.eventType);
    const wanted = ["created", "submitted", "review_approve", "payment_session_created", "paid", "certificate_issued"];
    const missing = wanted.filter((w) => !evTypes.includes(w));
    check("HP-8", "audit trail append-only + complete", missing.length === 0, missing.length ? `missing ${missing.join(",")}` : evTypes.join(">"));
    const signEv = audit.entries.find((e) => e.eventType === "certificate_issued");
    check(
      "HP-8b",
      "sign attributed to minister signer (actorRole+id)",
      !!signEv && signEv.actorRole === "minister" && signEv.actorUserId === MINISTER_USER_ID,
      `role=${signEv?.actorRole} uid=${signEv?.actorUserId}`,
    );

    // cancel-after-paid guard (T8 negative)
    await expectThrow(
      "HP-9",
      "cancel after paid → 422 BUSINESS_RULE_VIOLATION",
      () => cancelApplication(company, appId, { expectedVersion: detail.application.lockVersion as number, reason: "test" } as any),
      (e) => e instanceof AnnualPlanValidationError && e.code === "BUSINESS_RULE_VIOLATION",
      "422 business rule",
    );
    // fee override after paid guard
    await expectThrow(
      "HP-10",
      "fee override after paid → 409 CONFLICT",
      () => setCustomFeeAmount(dept, appId, { amount: 999 } as any),
      (e) => e instanceof AnnualPlanConflictError,
      "409 conflict",
    );
  }

  // ══ SCENARIO 2 — REJECT → recoverable (AI-332 Option 1: rejected is re-armable) ═
  // The RBAC matrix (T3b) and the admin lane model advertise resubmit/cancel from
  // REJECTED; the service now honours that contract. Each case uses a fresh app to
  // avoid state coupling.
  {
    // RJ-2 · resubmit from rejected → new revision, back to pending_review.
    const appId = await newSubmitted();
    const d = await reviewApplication(dept, appId, {
      expectedVersion: await ver(appId),
      decision: "reject",
      reason: "insufficient basis",
    } as any);
    check("RJ-1", "dept reject → rejected", d.application.reviewStatus === "rejected", d.application.reviewStatus);
    await trackerSays("RJ-1t", "tracker: rejected (review=rejected)", appId, { review: "rejected" });
    const r = await resubmitApplication(company, appId, await ver(appId));
    check("RJ-2", "resubmit from rejected → pending_review (T3b)", r.application.reviewStatus === "pending_review", r.application.reviewStatus);
    check("RJ-2b", "resubmit from rejected bumps revision (+1)", (r.application.currentRevisionNo as number) >= 2, `rev=${r.application.currentRevisionNo}`);
  }
  {
    // RJ-3 · edit + submit from rejected also allowed (rejected ∈ EDITABLE).
    const appId = await newSubmitted();
    await reviewApplication(dept, appId, {
      expectedVersion: await ver(appId),
      decision: "reject",
      reason: "insufficient basis",
    } as any);
    await patchDraft(company, appId, { expectedVersion: await ver(appId), allocations: alloc(300) } as any);
    const s = await submitApplication(company, appId, await ver(appId));
    check("RJ-3", "edit + submit from rejected → pending_review", s.application.reviewStatus === "pending_review", s.application.reviewStatus);
  }
  {
    // RJ-4 · cancel from rejected → cancelled (company walks away).
    const appId = await newSubmitted();
    await reviewApplication(dept, appId, {
      expectedVersion: await ver(appId),
      decision: "reject",
      reason: "insufficient basis",
    } as any);
    const c = await cancelApplication(company, appId, { expectedVersion: await ver(appId), reason: "abandon" } as any);
    check("RJ-4", "cancel from rejected → cancelled", c.application.reviewStatus === "cancelled", c.application.reviewStatus);
  }

  // ══ SCENARIO 3 — REQUEST-REVISION → RESUBMIT ═══════════════════════════════
  {
    const appId = await newSubmitted();
    const d = await reviewApplication(dept, appId, {
      expectedVersion: await ver(appId),
      decision: "request_changes",
      reason: "adjust H1 quantity",
    } as any);
    check("RV-1", "dept request_changes → changes_requested", d.application.reviewStatus === "changes_requested", d.application.reviewStatus);
    // changes_requested keeps submittedAt set, so step1 stays "done"; step2 flags attention.
    await trackerSays("RV-1t", "tracker: changes_requested (submit=done, review=attention)", appId, {
      submit: "done",
      review: "attention",
    });
    // edit the draft then resubmit
    await patchDraft(company, appId, { expectedVersion: await ver(appId), allocations: alloc(250) } as any);
    const r = await resubmitApplication(company, appId, await ver(appId));
    check("RV-2", "resubmit → pending_review", r.application.reviewStatus === "pending_review", r.application.reviewStatus);
    check("RV-3", "revision bumped to 2 with diff", (r.application.currentRevisionNo as number) === 2 && r.revisions.length >= 2, `rev=${r.application.currentRevisionNo}`);
    const rev2 = r.revisions.find((x) => x.revisionNo === 2);
    check("RV-4", "revision 2 records changed_fields diff", !!rev2?.changedFields, rev2?.changedFields ? "diff present" : "no diff");
  }

  // ══ SCENARIO 4 — CANCEL BEFORE PAYMENT ═════════════════════════════════════
  {
    // cancel from pending_review
    const a1 = await newSubmitted();
    const c1 = await cancelApplication(company, a1, { expectedVersion: await ver(a1), reason: "no longer needed" } as any);
    check("CX-1", "cancel from pending_review → cancelled", c1.application.reviewStatus === "cancelled", c1.application.reviewStatus);
    // cancel from draft
    const d0 = await createApplication(company, {
      concessionProjectId: CONCESSION_ID,
      planYear: nextYear(),
      intent: "draft",
      allocations: alloc(),
      fullPlan: {},
    } as any);
    createdApps.push(d0.application.id);
    const c2 = await cancelApplication(company, d0.application.id, { expectedVersion: d0.application.lockVersion as number, reason: "abandon draft" } as any);
    check("CX-2", "cancel from draft → cancelled", c2.application.reviewStatus === "cancelled", c2.application.reviewStatus);
  }

  // ══ SCENARIO 5 — QR EXPIRY → REISSUE (T6) ══════════════════════════════════
  {
    const appId = await newSubmitted();
    await approveToPending(appId);
    const qr1 = await createPaymentSession(company, appId);
    // Force-expire the open order (simulate 24h TTL lapse).
    await pool.query(`UPDATE payment_orders SET status='expired', updated_at=now() WHERE id=$1`, [qr1.id]);
    // While the current order is expired (pre-reissue) the tracker flags attention.
    await trackerSays("QR-1t", "tracker: expired QR → payment=attention", appId, { payment: "attention" });
    const qr2 = await createPaymentSession(company, appId);
    check("QR-1", "expired QR → fresh QR reissued", qr2.id !== qr1.id && qr2.status === "pending", `old=${qr1.id.slice(0, 8)} new=${qr2.id.slice(0, 8)}`);
    // reissue is reused while spendable
    const qr3 = await createPaymentSession(company, appId);
    check("QR-2", "spendable pending QR is reused (not re-minted)", qr3.id === qr2.id, `${qr3.id.slice(0, 8)}`);
  }

  // ══ SCENARIO 6 — PARTIAL / UNVERIFIED PAYMENT REJECTION ════════════════════
  {
    const appId = await newSubmitted();
    await approveToPending(appId);
    const qr = await createPaymentSession(company, appId);
    // A rejected/underpaid provider event must NOT mark the order paid.
    const ev = await recordProviderEvent({
      paymentOrderId: qr.id,
      source: "manual_dev",
      providerEventId: `qa-partial:${qr.id}`,
      normalizedStatus: "pending" as any,
      verificationResult: "rejected",
      amount: "1.00",
      rawPayload: { partial: true },
    } as any);
    check("PP-1", "rejected/partial event does not settle order", ev.order.status !== "paid", ev.order.status);
    const cert = await issueAnnualPlanCertificate(appId);
    check("PP-2", "no certificate without verified payment", cert.issued === false && cert.reason === "not_paid", cert.reason ?? "issued?!");
    // NOTE observation: verified PAID event amount is not compared to order amount.
    const amt = (await pool.query(`SELECT amount FROM payment_orders WHERE id=$1`, [qr.id])).rows[0]?.amount;
    const under = await recordProviderEvent({
      paymentOrderId: qr.id,
      source: "manual_dev",
      providerEventId: `qa-under:${qr.id}`,
      normalizedStatus: "paid" as any,
      verificationResult: "verified",
      amount: "0.01",
      rawPayload: { underpaid: true },
    } as any);
    check(
      "PP-3",
      "OBSERVE: verified-paid event amount not validated vs order amount",
      under.order.status === "paid",
      `order ${amt} settled by 0.01 verified event → status=${under.order.status} (amount not enforced)`,
    );
  }

  // ══ SCENARIO 7 — ILLEGAL-TRANSITION 409s ═══════════════════════════════════
  {
    const appId = await newSubmitted();
    // resubmit from pending_review (only changes_requested allowed)
    await expectThrow("IT-1", "resubmit from pending_review → 409", async () => resubmitApplication(company, appId, await ver(appId)), (e) => e instanceof AnnualPlanConflictError, "409");
    // submit from pending_review (already submitted)
    await expectThrow("IT-2", "submit from pending_review → 409", async () => submitApplication(company, appId, await ver(appId)), (e) => e instanceof AnnualPlanConflictError, "409");
    // stale version on a still-pending app (wrong expectedVersion → STALE_VERSION,
    // checked only once the status guard passes — so use a fresh pending app)
    const staleApp = await newSubmitted();
    await expectThrow("IT-4", "stale expectedVersion → 409 STALE_VERSION", () => reviewApplication(dept, staleApp, { expectedVersion: 999, decision: "reject", reason: "x" } as any), (e) => e instanceof AnnualPlanStaleVersionError, "409 stale");
    // approve then review again → 409 (not pending)
    await approveToPending(appId);
    await expectThrow("IT-3", "review from approved → 409", async () => reviewApplication(dept, appId, { expectedVersion: await ver(appId), decision: "approve" } as any), (e) => e instanceof AnnualPlanConflictError, "409");
    // duplicate active application (same company/concession/year). Use a fresh
    // year off the shared counter so it can never collide with an app an earlier
    // scenario already created at a hardcoded year.
    const dupYear = nextYear();
    const first = await createApplication(company, { concessionProjectId: CONCESSION_ID, planYear: dupYear, intent: "draft", allocations: alloc(), fullPlan: {} } as any);
    createdApps.push(first.application.id);
    await expectThrow("IT-5", "duplicate active application → 409 CONFLICT", () => createApplication(company, { concessionProjectId: CONCESSION_ID, planYear: dupYear, intent: "draft", allocations: alloc(), fullPlan: {} } as any), (e) => e instanceof AnnualPlanConflictError, "409 conflict");
  }

  // ══ SCENARIO 8 — RBAC NEGATIVE (service class invariant) ═══════════════════
  {
    const appId = await newSubmitted();
    // company user cannot review its own plan (department action)
    await expectThrow("RB-1", "company → reviewApplication → 403", async () => reviewApplication(company, appId, { expectedVersion: await ver(appId), decision: "approve" } as any), (e) => e instanceof AnnualPlanRbacError && e.status === 403, "403");
    // company user cannot set a fee override (department action)
    await expectThrow("RB-2", "company → fee override → 403", () => setCustomFeeAmount(company, appId, { amount: 500 } as any), (e) => e instanceof AnnualPlanRbacError && e.status === 403, "403");
    // government/department actor cannot submit on a company's behalf (company action)
    await expectThrow("RB-3", "department → submitApplication → 403", async () => submitApplication(dept, appId, await ver(appId)), (e) => e instanceof AnnualPlanRbacError && e.status === 403, "403");
    // government/department actor cannot create (company action)
    await expectThrow("RB-4", "department → createApplication → 403", () => createApplication(dept, { concessionProjectId: CONCESSION_ID, planYear: 2098, intent: "draft", allocations: alloc(), fullPlan: {} } as any), (e) => e instanceof AnnualPlanRbacError && e.status === 403, "403");
    // government/department actor cannot cancel (company action)
    await expectThrow("RB-5", "department → cancelApplication → 403", async () => cancelApplication(dept, appId, { expectedVersion: await ver(appId), reason: "x" } as any), (e) => e instanceof AnnualPlanRbacError && e.status === 403, "403");
    // IDOR: a foreign company cannot read this application (→ 404, not 403)
    const foreign: Actor = { id: 1, role: "company", companyId: 999999 };
    await expectThrow("RB-6", "foreign company read → 404 (IDOR safe)", () => getApplicationDetail(foreign, appId), (e) => e instanceof AnnualPlanNotFoundError, "404");
  }

  // ══ SCENARIO 9 — FEE OVERRIDE + OPEN-QR REISSUE (Stage 2) ══════════════════
  {
    const appId = await newSubmitted();
    await approveToPending(appId);
    const qr1 = await createPaymentSession(company, appId);
    // non-positive override → 422 (validation fires before the UPDATE)
    await expectThrow("FO-1", "non-positive fee override → 422", () => setCustomFeeAmount(dept, appId, { amount: 0 } as any), (e) => e instanceof AnnualPlanValidationError && e.code === "FEE_OVERRIDE_INVALID", "422");
    // valid override → open QR invalidated, GET surfaces effective override
    // BLOCKED by BUG-1: the UPDATE query reuses $2 in `CASE WHEN $2 IS NULL`,
    // which Postgres cannot type-resolve → 42P08. Every set/clear that reaches
    // the UPDATE throws. Guarded so the remaining tally still prints.
    try {
      await setCustomFeeAmount(dept, appId, { amount: 12345, currency: "LAK", reason: "manual assessment" } as any);
      const afterOverride = await pool.query(`SELECT status FROM payment_orders WHERE id=$1`, [qr1.id]);
      check("FO-2", "open QR expired on fee override", afterOverride.rows[0]?.status === "expired", afterOverride.rows[0]?.status ?? "gone");
      const det = await getApplicationDetail(company, appId);
      check("FO-3", "GET surfaces override as effective fee", det.fee.source === "custom_override" && det.fee.effectiveAmount === "12345.00", `${det.fee.source} ${det.fee.effectiveAmount}`);
      const qr2 = await createPaymentSession(company, appId);
      check("FO-4", "reissued QR priced at override amount", qr2.id !== qr1.id && Number(qr2.amount) === 12345, `${qr2.amount}`);
      await setCustomFeeAmount(dept, appId, { amount: null } as any);
      const det2 = await getApplicationDetail(company, appId);
      check("FO-5", "clearing override reverts effective source", det2.fee.source !== "custom_override", det2.fee.source ?? "null");
    } catch (e: any) {
      const blocked = e?.code === "42P08";
      check("FO-2", "set fee override reaches UPDATE without DB error", false, blocked ? "BLOCKED by BUG-1 (42P08 param $2)" : `${e.code}: ${e.message}`);
    }
  }

  // ── report ────────────────────────────────────────────────────────────────
  const pass = results.filter((r) => r.ok).length;
  const fail = results.length - pass;
  console.log("\n════════════════════════════════════════════");
  console.log(`RESULT: ${pass}/${results.length} passed, ${fail} failed`);
  if (fail) {
    console.log("\nFailures:");
    for (const r of results.filter((x) => !x.ok)) console.log(`  ✗ ${r.id} ${r.name} — ${r.detail}`);
  }
  console.log("════════════════════════════════════════════");
}

main()
  .catch((e) => {
    console.error("FATAL:", e);
    record("FATAL", "drive crashed", false, e.message);
  })
  .finally(async () => {
    await cleanup().catch((e) => console.error("cleanup err:", e.message));
    await restoreMinisterSigner().catch((e) => console.error("restore err:", e.message));
    await pool.end();
    const fail = results.filter((r) => !r.ok).length;
    process.exit(fail ? 1 : 0);
  });
