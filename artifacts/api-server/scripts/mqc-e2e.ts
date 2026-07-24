/**
 * mqc-e2e — end-to-end drive for the `mineral-quality-control` (wf_mqc) flow.
 * Exercises Steps 1→5 against the real DB via the service layer (same idiom as
 * flow04-e2e / qi-offline-drive), asserting each transition — including the
 * MOCKUP simulate-payment. Run: `pnpm exec tsx --env-file=.env scripts/mqc-e2e.ts`
 *
 * Cleans up the rows it creates on success. Read-committed; safe to re-run.
 */
import assert from "node:assert/strict";
import { pool } from "../src/db";
import { ensureMineralQualityControlSchema } from "../src/lib/mineral-quality-control-schema";
import * as Mqc from "../src/services/mineral-quality-control.service";

const COMPANY: Mqc.Actor = { id: 1001, role: "company", companyId: null };
const GOV: Mqc.Actor = { id: 2002, role: "officer", companyId: null };

function tomorrow(): string {
  const d = new Date(Date.now() + 86_400_000);
  return d.toISOString().slice(0, 10);
}

async function main() {
  await ensureMineralQualityControlSchema();

  // Use a real company id so the FK holds.
  const { rows } = await pool.query("select id from companies order by id limit 1");
  assert.ok(rows[0]?.id, "no companies in DB to attach the request to");
  const companyId = Number(rows[0].id);
  const company = { ...COMPANY, companyId };
  console.log(`[mqc-e2e] using company_id=${companyId}`);

  let createdId: number | null = null;
  try {
    // ── Step 1: create ──
    const created = await Mqc.createRequest(company, {
      period: "2026-Q3",
      route: "r-boten",
      vehicle: "v-truck-10",
      borderGate: "g-boten",
      transitCountry: "c-cn",
      destinationCountry: "c-cn",
      buyer: "b-1",
      pitPrice: 1250.5,
      currency: "USD",
      appointmentDate: tomorrow(),
      appointmentTime: "09:30",
      company: "E2E Test Co",
      year: 2026,
      contractFileUrls: ["/uploads/e2e-contract-a.pdf", "/uploads/e2e-contract-b.pdf"],
    });
    createdId = created.id;
    assert.equal(created.status, "pending", "step1: status pending");
    assert.equal(created.currentStep, 1, "step1: currentStep 1");
    assert.equal(created.attachments.length, 2, "step1: 2 contract files persisted");
    assert.equal(created.payment, null, "step1: no payment yet");
    console.log(`[mqc-e2e] ✓ step1 create → id=${created.id} status=${created.status}`);

    // Validation guard: missing required field must be rejected.
    await assert.rejects(
      () => Mqc.createRequest(company, { period: "2026-Q3" }),
      (e: any) => e.code === "MQC_VALIDATION",
      "step1: missing fields → MQC_VALIDATION",
    );

    // Ownership guard: a different company must not see this request.
    await assert.rejects(
      () => Mqc.getDetail({ id: 9, role: "company", companyId: companyId + 99999 }, created.id),
      (e: any) => e.code === "MQC_FORBIDDEN",
      "step1: cross-company read → MQC_FORBIDDEN",
    );

    // ── Step 2: department confirms the appointment ──
    const confirmed = await Mqc.confirmAppointment(GOV, created.id, {
      decision: "confirm",
      appointmentDate: tomorrow(),
      appointmentTime: "10:00",
    });
    assert.equal(confirmed.status, "confirmed", "step2: status confirmed");
    assert.equal(confirmed.currentStep, 2, "step2: currentStep 2");
    console.log(`[mqc-e2e] ✓ step2 confirm → status=${confirmed.status}`);

    // Company role must NOT be able to confirm.
    await assert.rejects(
      () => Mqc.confirmAppointment(company, created.id, { decision: "confirm" }),
      (e: any) => e.code === "MQC_FORBIDDEN",
      "step2: company confirm → MQC_FORBIDDEN",
    );

    // ── Step 3: quality report + QR payment ──
    const reported: any = await Mqc.reportQuality(GOV, created.id, {
      qualityGrade: "99.8%",
      mineralSize: "0-50mm",
      moisture: 8.5,
      feeAmount: 500,
    });
    assert.equal(reported.currentStep, 3, "step3: currentStep 3");
    assert.ok(reported.payment, "step3: payment created");
    assert.equal(reported.payment.status, "pending", "step3: payment pending");
    assert.ok(reported.payment.qrPayload?.includes("MQC|"), "step3: QR payload present");
    assert.equal(Number(reported.payment.amount), 500, "step3: fee amount 500");
    console.log(
      `[mqc-e2e] ✓ step3 report+QR → ref=${reported.payment.reference} qr="${reported.payment.qrPayload}"`,
    );

    // Cannot issue the letter before the fee is paid.
    await assert.rejects(
      () => Mqc.issueDocument(GOV, created.id, {}),
      (e: any) => e.code === "MQC_PAYMENT_REQUIRED",
      "step5-guard: issue before pay → MQC_PAYMENT_REQUIRED",
    );

    // ── Step 4: MOCKUP simulate payment (company scans + pays) ──
    const settled: any = await Mqc.simulatePayment(company, created.id);
    assert.equal(settled.payment.status, "paid", "step4: payment paid");
    assert.ok(settled.payment.paidAt, "step4: paidAt set");
    console.log(`[mqc-e2e] ✓ step4 simulate-pay → payment status=${settled.payment.status}`);

    // Idempotent: re-simulating a paid payment is a no-op success.
    const again: any = await Mqc.simulatePayment(company, created.id);
    assert.equal(again.payment.status, "paid", "step4: replay stays paid");
    const detailAfterPay = await Mqc.getDetail(company, created.id);
    assert.equal(detailAfterPay.currentStep, 4, "step4: currentStep 4");
    console.log(`[mqc-e2e] ✓ step4 idempotent replay ok`);

    // ── Step 5: issue letter + auto-signature ──
    const issued = await Mqc.issueDocument(GOV, created.id, {});
    assert.ok(issued.declarationLetterNo, "step5: letter no generated");
    assert.ok(issued.signedDocumentUrl?.includes(`/mineral-quality-control/${created.id}`), "step5: signed doc url");
    assert.ok(issued.signedAt, "step5: signedAt set");
    assert.equal(issued.currentStep, 5, "step5: currentStep 5");
    console.log(
      `[mqc-e2e] ✓ step5 issue+sign → letter=${issued.declarationLetterNo} signer="${issued.signerName}"`,
    );

    // Idempotent issue.
    const issuedAgain = await Mqc.issueDocument(GOV, created.id, {});
    assert.equal(issuedAgain.declarationLetterNo, issued.declarationLetterNo, "step5: idempotent letter no");

    // Reference data shape matches the modal option contract.
    const ref = Mqc.getReferenceData();
    for (const key of ["routes", "vehicles", "borderGates", "transitCountries", "destinationCountries", "buyers"] as const) {
      assert.ok(Array.isArray(ref[key]) && ref[key].length > 0, `ref: ${key} non-empty`);
      assert.ok(ref[key].every((o) => o.value && o.lo && o.en), `ref: ${key} {value,lo,en}`);
    }
    console.log(`[mqc-e2e] ✓ reference-data shape ok`);

    console.log("\n[mqc-e2e] ALL PASSED ✅");
  } finally {
    // Clean up the rows this drive created.
    if (createdId != null) {
      await pool.query("delete from mqc_payments where request_id = $1", [createdId]);
      await pool.query("delete from mqc_attachments where request_id = $1", [createdId]);
      await pool.query("delete from mqc_requests where id = $1", [createdId]);
      console.log(`[mqc-e2e] cleaned up request id=${createdId}`);
    }
    await pool.end();
  }
}

main().catch((err) => {
  console.error("[mqc-e2e] FAILED ❌", err);
  process.exit(1);
});
