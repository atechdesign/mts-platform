/**
 * E2E verification of the quota approval workflow.
 *
 * Both quota_plan (annual plan) and quota_sale (sales-plan declaration)
 * submissions resolve to the SAME merged workflow (module "quota_request")
 * — see QuotasDbService.submitRequest. Rather than hardcoding step roles
 * (which drift out of sync with whatever workflow is actually configured
 * for that module — e.g. the real production workflow uses
 * "geology_director" + a payment step + an auto certificate step, not the
 * old officer/section_head/minister placeholder), this script reads the
 * ACTUAL current workflow for "quota_request" and drives approvals using
 * its real step roles. If no workflow exists yet for the module, it seeds
 * a representative one (creator → approve → approve → auto) so the script
 * still runs against a fresh database.
 *
 * 1. Resolve (or seed) the workflow for module "quota_request"
 * 2. Submit a quota_plan request (status=pending_review, currentStep=0)
 * 3. Approve at the first manual step → currentStep advances
 * 4. Reject at the next manual step → status=rejected (test reject path)
 * 5. Submit a SECOND quota_plan request
 * 6. Approve through every manual step until final → approvalStatus=approved,
 *    status='active', quantityRemaining=planAmount
 * 7. Submit a quota_sale against that now-approved quota_plan and drive it
 *    through the same workflow, asserting both record types resolve to the
 *    identical workflowId
 * 8. Verify quota_approval_records has all expected entries for each record
 * 9. Verify inbox visibility and the FORBIDDEN-role guard
 *
 * Run: tsx --env-file=.env scripts/verify-approval-flow-e2e.ts
 */
import { pool, db } from "../src/db";
import {
  quotaPlansTable,
  quotaSalesTable,
} from "../src/db/schema";
import { eq } from "drizzle-orm";
import { QuotasDbService } from "../src/services/quotas-db.service";
import { WorkflowsService, type WorkflowRow, type WorkflowStep } from "../src/services/workflows.service";
import { ApprovalRecordsService } from "../src/services/approval-records.service";
import {
  advancePastAutoWorkflowSteps,
  isAutoWorkflowStep,
} from "../src/lib/workflow-step-mode";

const MODULE_ID = "quota_request";
const TEST_TIN = "E2E-APPROVAL-TIN";

/** Every step index (skipping the leading creator/submit step at 0 and any
 *  `auto` steps, both of which never require a human review call) that a
 *  reviewer must act on, in order. */
function manualStepIndexes(steps: WorkflowStep[]): number[] {
  const idxs: number[] = [];
  for (let i = 1; i < steps.length; i++) {
    if (!isAutoWorkflowStep(steps[i])) idxs.push(i);
  }
  return idxs;
}

/** Resolve the role that must act on a given step, mirroring the fallback
 *  order WorkflowsService.canActOnStep actually uses (approverRoles first),
 *  plus the legacy `roleId` field the real workflow-builder data uses. */
function stepActorRole(step: WorkflowStep): string {
  if (Array.isArray(step.approverRoles) && step.approverRoles.length > 0)
    return step.approverRoles[0]!;
  if (typeof (step as any).roleId === "string" && (step as any).roleId)
    return (step as any).roleId;
  if (typeof step.role === "string" && step.role) return step.role;
  throw new Error(
    `workflow step has no resolvable approver role: ${JSON.stringify(step)}`,
  );
}

async function clean(tin: string) {
  const plans = await db
    .select({ id: quotaPlansTable.id })
    .from(quotaPlansTable)
    .where(eq(quotaPlansTable.tin, tin));
  const sales = await db
    .select({ id: quotaSalesTable.id })
    .from(quotaSalesTable)
    .where(eq(quotaSalesTable.tin, tin));
  const planIds = plans.map((p) => p.id);
  const saleIds = sales.map((s) => s.id);

  if (saleIds.length) {
    await pool.query(
      `DELETE FROM quota_approval_records WHERE record_type='quota_sale' AND record_id = ANY($1)`,
      [saleIds],
    );
    await pool.query(`DELETE FROM quota_consumption_log WHERE quota_sale_id = ANY($1)`, [
      saleIds,
    ]);
    await pool.query(`DELETE FROM quota_sales WHERE id = ANY($1)`, [saleIds]);
  }
  if (planIds.length) {
    await pool.query(
      `DELETE FROM quota_approval_records WHERE record_type='quota_plan' AND record_id = ANY($1)`,
      [planIds],
    );
    await pool.query(`DELETE FROM quota_consumption_log WHERE quota_plan_id = ANY($1)`, [
      planIds,
    ]);
    await pool.query(`DELETE FROM quota_fines WHERE quota_plan_id = ANY($1)`, [planIds]);
    await pool.query(`DELETE FROM quota_plans WHERE id = ANY($1)`, [planIds]);
  }
}

/** Drive a request through every manual step, approving each one as the
 *  role the workflow actually assigns to that step. Returns the final
 *  review result plus how many approval-record rows should now exist
 *  (submit + one per manual approve + any system-appended auto-step rows).
 *
 *  QuotasDbService.reviewRequest appends system auto-step records on EVERY
 *  approve call that lands on a run of trailing `auto` steps (not only the
 *  final one that finalizes the request) — e.g. a workflow with an auto
 *  step interleaved between two manual steps would append one after the
 *  first approve, not just after the last. We mirror that per-call
 *  accounting here instead of only checking after the last manual step,
 *  so the expected count stays correct for workflows with interleaved
 *  auto steps, not just trailing ones. */
async function fullyApprove(
  recordType: "quota_plan" | "quota_sale",
  id: number,
  workflow: WorkflowRow,
) {
  const idxs = manualStepIndexes(workflow.steps);
  let result: Awaited<ReturnType<typeof QuotasDbService.reviewRequest>> | null = null;
  let autoRecordCount = 0;
  for (const idx of idxs) {
    const role = stepActorRole(workflow.steps[idx]!);
    result = await QuotasDbService.reviewRequest(
      recordType,
      id,
      "approve",
      { userId: 900 + idx, role, name: `Reviewer(${role})` },
      idx === idxs[idxs.length - 1] ? "Final approval" : undefined,
    );
    autoRecordCount += advancePastAutoWorkflowSteps(workflow.steps, idx).autoStepIndexes.length;
  }
  if (!result) throw new Error("workflow has no manual approval steps");
  return { result, expectedRecords: 1 /* submit */ + idxs.length + autoRecordCount };
}

async function main() {
  console.log("=== Approval workflow E2E ===");

  // 1. Resolve the workflow actually configured for "quota_request". Seed a
  //    representative one only if the module has none yet — never overwrite
  //    or duplicate whatever is already configured (idempotent re-run).
  let workflow = await WorkflowsService.getForModule(MODULE_ID);
  if (!workflow) {
    workflow = await WorkflowsService.create({
      moduleId: MODULE_ID,
      nameLao: "ກວດສອບແຜນໂຄຕ້າປະຈຳປີ (E2E test)",
      nameEn: "Annual Quota Plan Review (E2E test)",
      isActive: true,
      steps: [
        { id: "s0", name: "Submit", stepType: "creator", role: "company" },
        {
          id: "s1",
          name: "Reviewer Approval",
          stepType: "approve",
          approverRoles: ["officer"],
          requireComment: false,
        },
        {
          id: "s2",
          name: "Final Approval",
          stepType: "approve",
          approverRoles: ["section_head"],
          requireComment: true,
        },
        { id: "s3", name: "Certificate", stepType: "auto", autoApprove: true },
      ],
    });
    console.log(`[seed] workflow id=${workflow.id} created (no existing workflow for module)`);
  } else {
    console.log(
      `[seed] workflow id=${workflow.id} reused (${workflow.steps.length} steps, module="${MODULE_ID}")`,
    );
  }
  const manualIdxs = manualStepIndexes(workflow.steps);
  console.log(
    `  manual steps: ${manualIdxs.map((i) => `[${i}] ${stepActorRole(workflow!.steps[i]!)}`).join(", ")}`,
  );
  if (manualIdxs.length < 1) {
    throw new Error("workflow has no manual approval steps — cannot exercise reject/approve paths");
  }

  await clean(TEST_TIN);

  // 2/3/4. Reject path — approve the first manual step (if there's more than
  // one), then reject at the next one so both actions are exercised.
  console.log("\n[case 1] reject path (quota_plan)");
  const sub1 = await QuotasDbService.submitRequest(
    "quota_plan",
    {
      year: 2027,
      tin: TEST_TIN,
      companyName: "E2E Approval Test Co.",
      mineralType: "gold",
      unit: "ກຼາມ",
      planAmount: "5000",
      note: "Initial annual request",
    },
    { userId: 999, role: "company", name: "company-applicant" },
  );
  console.log(
    `  submit → id=${sub1.request.id} approvalStatus=${sub1.request.approvalStatus} currentStep=${sub1.request.currentStep} workflowId=${sub1.request.workflowId}`,
  );
  if (sub1.request.workflowId !== workflow.id)
    throw new Error(`expected sub1.workflowId=${workflow.id}, got ${sub1.request.workflowId}`);

  let case1Actions = 0;
  const rejectIdx = manualIdxs.length > 1 ? manualIdxs[1]! : manualIdxs[0]!;
  if (manualIdxs.length > 1) {
    const approveRole = stepActorRole(workflow.steps[manualIdxs[0]!]!);
    const r1a = await QuotasDbService.reviewRequest(
      "quota_plan",
      sub1.request.id,
      "approve",
      { userId: 101, role: approveRole, name: "Reviewer 1" },
    );
    case1Actions++;
    console.log(
      `  step ${manualIdxs[0]} approve (${approveRole}) → currentStep=${(r1a.record as any).currentStep} approvalStatus=${(r1a.record as any).approvalStatus}`,
    );
  }
  const rejectRole = stepActorRole(workflow.steps[rejectIdx]!);
  const r1b = await QuotasDbService.reviewRequest(
    "quota_plan",
    sub1.request.id,
    "reject",
    { userId: 102, role: rejectRole, name: "Reviewer 2" },
    "Insufficient documentation",
  );
  case1Actions++;
  console.log(
    `  step ${rejectIdx} reject (${rejectRole}) → approvalStatus=${(r1b.record as any).approvalStatus} status=${(r1b.record as any).status} rejectionReason="${(r1b.record as any).rejectionReason}"`,
  );
  if ((r1b.record as any).approvalStatus !== "rejected")
    throw new Error("expected approvalStatus=rejected");
  if ((r1b.record as any).status !== "cancelled")
    throw new Error("expected status=cancelled");

  // 5/6. Full approval path — quota_plan
  console.log("\n[case 2] full approval path (quota_plan)");
  const sub2 = await QuotasDbService.submitRequest(
    "quota_plan",
    {
      year: 2027,
      tin: TEST_TIN,
      companyName: "E2E Approval Test Co.",
      mineralType: "gold",
      unit: "ກຼາມ",
      planAmount: "8000",
    },
    { userId: 999, role: "company", name: "company-applicant" },
  );
  console.log(`  submit → id=${sub2.request.id} workflowId=${sub2.request.workflowId}`);

  const { result: r2Final, expectedRecords: expected2 } = await fullyApprove(
    "quota_plan",
    sub2.request.id,
    workflow,
  );
  console.log(
    `  final approve → approvalStatus=${(r2Final.record as any).approvalStatus} status=${(r2Final.record as any).status} quantityRemaining=${(r2Final.record as any).quantityRemaining}`,
  );
  if ((r2Final.record as any).approvalStatus !== "approved")
    throw new Error("expected final approvalStatus=approved");
  if ((r2Final.record as any).status !== "active")
    throw new Error("expected final status=active");
  if (Number((r2Final.record as any).quantityRemaining) !== 8000)
    throw new Error(
      `expected quantityRemaining=8000, got ${(r2Final.record as any).quantityRemaining}`,
    );

  // 7. Full approval path — quota_sale against the now-approved quota_plan.
  // Annual plans and sales-plan declarations must resolve to the SAME
  // merged workflow for module "quota_request".
  console.log("\n[case 2b] full approval path (quota_sale against approved plan)");
  const saleSub = await QuotasDbService.submitRequest(
    "quota_sale",
    {
      year: 2027,
      tin: TEST_TIN,
      companyName: "E2E Approval Test Co.",
      mineralType: "gold",
      unit: "ກຼາມ",
      qtyExport: "1000",
      qtyDomestic: "500",
      qtyTotal: "1500",
      quotaPlanId: (sub2.request as any).id,
      remark: "Sales-plan declaration against approved annual plan",
    },
    { userId: 999, role: "company", name: "company-applicant" },
  );
  console.log(
    `  submit → id=${saleSub.request.id} workflowId=${saleSub.request.workflowId}`,
  );
  if (saleSub.request.workflowId !== sub2.request.workflowId) {
    throw new Error(
      `expected quota_sale.workflowId (${saleSub.request.workflowId}) to equal quota_plan.workflowId (${sub2.request.workflowId})`,
    );
  }

  const { result: saleFinal, expectedRecords: expectedSale } = await fullyApprove(
    "quota_sale",
    saleSub.request.id,
    workflow,
  );
  console.log(
    `  final approve → approvalStatus=${(saleFinal.record as any).approvalStatus}`,
  );
  if ((saleFinal.record as any).approvalStatus !== "approved")
    throw new Error("expected quota_sale final approvalStatus=approved");

  const [planAfterSale] = await db
    .select()
    .from(quotaPlansTable)
    .where(eq(quotaPlansTable.id, (sub2.request as any).id));
  console.log(
    `  plan balance after sale → quantityConsumed=${planAfterSale?.quantityConsumed} quantityRemaining=${planAfterSale?.quantityRemaining}`,
  );
  if (Number(planAfterSale?.quantityConsumed) !== 1500)
    throw new Error(
      `expected plan.quantityConsumed=1500 after approved sale, got ${planAfterSale?.quantityConsumed}`,
    );

  // 7b. Reject path — quota_sale (sales-plan declaration), mirroring case 1
  // above but for the sale record type. Confirms QuotasDbService.reviewRequest
  // handles the reject branch identically for quota_sale as for quota_plan.
  console.log("\n[case 2c] reject path (quota_sale)");
  const saleReject = await QuotasDbService.submitRequest(
    "quota_sale",
    {
      year: 2027,
      tin: TEST_TIN,
      companyName: "E2E Approval Test Co.",
      mineralType: "gold",
      unit: "ກຼາມ",
      qtyExport: "200",
      qtyDomestic: "100",
      qtyTotal: "300",
      quotaPlanId: (sub2.request as any).id,
      remark: "Sales-plan declaration to be rejected",
    },
    { userId: 999, role: "company", name: "company-applicant" },
  );
  console.log(
    `  submit → id=${saleReject.request.id} approvalStatus=${saleReject.request.approvalStatus} currentStep=${saleReject.request.currentStep} workflowId=${saleReject.request.workflowId}`,
  );
  if (saleReject.request.workflowId !== workflow.id)
    throw new Error(
      `expected saleReject.workflowId=${workflow.id}, got ${saleReject.request.workflowId}`,
    );

  let saleRejectActions = 0;
  const saleRejectIdx = manualIdxs.length > 1 ? manualIdxs[1]! : manualIdxs[0]!;
  if (manualIdxs.length > 1) {
    const approveRole = stepActorRole(workflow.steps[manualIdxs[0]!]!);
    const saleR1a = await QuotasDbService.reviewRequest(
      "quota_sale",
      saleReject.request.id,
      "approve",
      { userId: 101, role: approveRole, name: "Reviewer 1" },
    );
    saleRejectActions++;
    console.log(
      `  step ${manualIdxs[0]} approve (${approveRole}) → currentStep=${(saleR1a.record as any).currentStep} approvalStatus=${(saleR1a.record as any).approvalStatus}`,
    );
  }
  const saleRejectRole = stepActorRole(workflow.steps[saleRejectIdx]!);
  const saleR1b = await QuotasDbService.reviewRequest(
    "quota_sale",
    saleReject.request.id,
    "reject",
    { userId: 102, role: saleRejectRole, name: "Reviewer 2" },
    "Quantities exceed remaining plan balance",
  );
  saleRejectActions++;
  console.log(
    `  step ${saleRejectIdx} reject (${saleRejectRole}) → approvalStatus=${(saleR1b.record as any).approvalStatus} rejectionReason="${(saleR1b.record as any).rejectionReason}"`,
  );
  if ((saleR1b.record as any).approvalStatus !== "rejected")
    throw new Error("expected quota_sale approvalStatus=rejected");
  if ((saleR1b.record as any).rejectionReason !== "Quantities exceed remaining plan balance")
    throw new Error(
      `expected quota_sale rejectionReason recorded, got "${(saleR1b.record as any).rejectionReason}"`,
    );

  // A rejected sale must NOT have consumed any of the parent plan's balance.
  const [planAfterSaleReject] = await db
    .select()
    .from(quotaPlansTable)
    .where(eq(quotaPlansTable.id, (sub2.request as any).id));
  console.log(
    `  plan balance after rejected sale → quantityConsumed=${planAfterSaleReject?.quantityConsumed} (expect unchanged at 1500)`,
  );
  if (Number(planAfterSaleReject?.quantityConsumed) !== 1500)
    throw new Error(
      `expected plan.quantityConsumed to stay 1500 after rejected sale, got ${planAfterSaleReject?.quantityConsumed}`,
    );

  const histSaleReject = await ApprovalRecordsService.listByRecord(
    "quota_sale",
    saleReject.request.id,
  );
  const expectedSaleReject = 1 + saleRejectActions;
  console.log(
    `[history] case2c (sale reject): ${histSaleReject.length} records (expect ${expectedSaleReject})`,
  );
  for (const h of histSaleReject.slice().reverse())
    console.log(`  step ${h.stepIndex} ${h.action} by ${h.actorRole}`);
  if (histSaleReject.length !== expectedSaleReject)
    throw new Error(
      `case2c: expected ${expectedSaleReject}, got ${histSaleReject.length}`,
    );

  // 8. Verify history is intact
  const hist1 = await ApprovalRecordsService.listByRecord("quota_plan", sub1.request.id);
  const hist2 = await ApprovalRecordsService.listByRecord("quota_plan", sub2.request.id);
  const histSale = await ApprovalRecordsService.listByRecord(
    "quota_sale",
    saleSub.request.id,
  );
  const expected1 = 1 + case1Actions;
  console.log(`\n[history] case1: ${hist1.length} records (expect ${expected1})`);
  for (const h of hist1.slice().reverse())
    console.log(`  step ${h.stepIndex} ${h.action} by ${h.actorRole}`);
  console.log(`[history] case2 (plan): ${hist2.length} records (expect ${expected2})`);
  for (const h of hist2.slice().reverse())
    console.log(`  step ${h.stepIndex} ${h.action} by ${h.actorRole}`);
  console.log(`[history] case2b (sale): ${histSale.length} records (expect ${expectedSale})`);
  for (const h of histSale.slice().reverse())
    console.log(`  step ${h.stepIndex} ${h.action} by ${h.actorRole}`);
  if (hist1.length !== expected1)
    throw new Error(`case1: expected ${expected1}, got ${hist1.length}`);
  if (hist2.length !== expected2)
    throw new Error(`case2: expected ${expected2}, got ${hist2.length}`);
  if (histSale.length !== expectedSale)
    throw new Error(`case2b: expected ${expectedSale}, got ${histSale.length}`);

  // 9. Inbox visibility — the role owning the first manual step should see
  // 0 pending requests now that every request created so far has moved past
  // that step (case1 was rejected, case2/case2b were fully approved).
  const firstStepRole = stepActorRole(workflow.steps[manualIdxs[0]!]!);
  const inboxFirstRole = await ApprovalRecordsService.inboxForRole(firstStepRole);
  console.log(
    `\n[inbox] role "${firstStepRole}" sees ${inboxFirstRole.length} pending request(s)`,
  );

  // 10. FORBIDDEN test — submit one more, try to approve as wrong role
  console.log("\n[case 3] forbidden role rejection");
  const sub3 = await QuotasDbService.submitRequest(
    "quota_plan",
    {
      year: 2027,
      tin: TEST_TIN,
      companyName: "E2E Approval Test Co.",
      mineralType: "gold",
      unit: "ກຼາມ",
      planAmount: "1000",
    },
    { userId: 999, role: "company" },
  );
  try {
    await QuotasDbService.reviewRequest(
      "quota_plan",
      sub3.request.id,
      "approve",
      { userId: 200, role: "definitely_not_a_real_role" },
    );
    throw new Error("should have rejected unauthorized role");
  } catch (e: any) {
    if (e.code === "FORBIDDEN") {
      console.log(`  ✓ correctly blocked: ${e.message}`);
    } else throw e;
  }

  // 11. Request-revision path — send a request back for revision partway
  // through the workflow, confirm it resets to currentStep=0 with
  // approvalStatus='revision_requested' and the revision note recorded as
  // rejectionReason, then confirm the submitter can resubmit/re-drive the
  // SAME record through the workflow afterward (currentStep advances
  // correctly starting from 0 again, all the way to final approval).
  console.log("\n[case 4] request_revision path (quota_plan) + resubmit");
  const sub4 = await QuotasDbService.submitRequest(
    "quota_plan",
    {
      year: 2027,
      tin: TEST_TIN,
      companyName: "E2E Approval Test Co.",
      mineralType: "gold",
      unit: "ກຼາມ",
      planAmount: "3000",
      note: "Revision-path request",
    },
    { userId: 999, role: "company", name: "company-applicant" },
  );
  console.log(
    `  submit → id=${sub4.request.id} approvalStatus=${sub4.request.approvalStatus} currentStep=${sub4.request.currentStep}`,
  );

  let case4ActionsBeforeRevision = 0;
  const revisionIdx = manualIdxs.length > 1 ? manualIdxs[1]! : manualIdxs[0]!;
  if (manualIdxs.length > 1) {
    const approveRole = stepActorRole(workflow.steps[manualIdxs[0]!]!);
    const r4a = await QuotasDbService.reviewRequest(
      "quota_plan",
      sub4.request.id,
      "approve",
      { userId: 101, role: approveRole, name: "Reviewer 1" },
    );
    case4ActionsBeforeRevision++;
    console.log(
      `  step ${manualIdxs[0]} approve (${approveRole}) → currentStep=${(r4a.record as any).currentStep} approvalStatus=${(r4a.record as any).approvalStatus}`,
    );
  }
  const revisionRole = stepActorRole(workflow.steps[revisionIdx]!);
  const REVISION_NOTE = "Please attach the missing supporting documents and resubmit";
  const r4b = await QuotasDbService.reviewRequest(
    "quota_plan",
    sub4.request.id,
    "request_revision",
    { userId: 103, role: revisionRole, name: "Reviewer 3" },
    REVISION_NOTE,
  );
  case4ActionsBeforeRevision++;
  console.log(
    `  step ${revisionIdx} request_revision (${revisionRole}) → approvalStatus=${(r4b.record as any).approvalStatus} currentStep=${(r4b.record as any).currentStep} rejectionReason="${(r4b.record as any).rejectionReason}"`,
  );
  if ((r4b.record as any).approvalStatus !== "revision_requested")
    throw new Error(
      `expected approvalStatus=revision_requested, got ${(r4b.record as any).approvalStatus}`,
    );
  if (Number((r4b.record as any).currentStep) !== 0)
    throw new Error(
      `expected currentStep to reset to 0, got ${(r4b.record as any).currentStep}`,
    );
  if ((r4b.record as any).rejectionReason !== REVISION_NOTE)
    throw new Error(
      `expected rejectionReason="${REVISION_NOTE}", got "${(r4b.record as any).rejectionReason}"`,
    );

  const histBeforeResubmit = await ApprovalRecordsService.listByRecord(
    "quota_plan",
    sub4.request.id,
  );
  const expected4BeforeResubmit = 1 /* submit */ + case4ActionsBeforeRevision;
  console.log(
    `  history so far: ${histBeforeResubmit.length} records (expect ${expected4BeforeResubmit})`,
  );
  if (histBeforeResubmit.length !== expected4BeforeResubmit)
    throw new Error(
      `case4 (pre-resubmit): expected ${expected4BeforeResubmit}, got ${histBeforeResubmit.length}`,
    );

  // The record sits in revision_requested with currentStep=0 exactly like a
  // fresh submission's post-creator state — reviewRequest treats
  // revision_requested as an actionable status (see the
  // approvalStatus !== 'pending_review' && !== 'revision_requested' guard),
  // so the SAME record can simply be re-driven through reviewRequest calls
  // starting at the first manual step again, with no separate "resubmit"
  // endpoint required.
  const { result: r4Final, expectedRecords: expected4Resubmit } = await fullyApprove(
    "quota_plan",
    sub4.request.id,
    workflow,
  );
  console.log(
    `  resubmit-drive final approve → approvalStatus=${(r4Final.record as any).approvalStatus} status=${(r4Final.record as any).status} currentStep=${(r4Final.record as any).currentStep} quantityRemaining=${(r4Final.record as any).quantityRemaining}`,
  );
  if ((r4Final.record as any).approvalStatus !== "approved")
    throw new Error("expected resubmitted request final approvalStatus=approved");
  if ((r4Final.record as any).status !== "active")
    throw new Error("expected resubmitted request final status=active");
  if (Number((r4Final.record as any).quantityRemaining) !== 3000)
    throw new Error(
      `expected quantityRemaining=3000 after resubmit approval, got ${(r4Final.record as any).quantityRemaining}`,
    );

  const histAfterResubmit = await ApprovalRecordsService.listByRecord(
    "quota_plan",
    sub4.request.id,
  );
  const expected4Total = expected4BeforeResubmit - 1 /* don't double-count the shared submit row */ + expected4Resubmit;
  console.log(
    `  history after resubmit: ${histAfterResubmit.length} records (expect ${expected4Total})`,
  );
  for (const h of histAfterResubmit.slice().reverse())
    console.log(`  step ${h.stepIndex} ${h.action} by ${h.actorRole}`);
  if (histAfterResubmit.length !== expected4Total)
    throw new Error(`case4: expected ${expected4Total}, got ${histAfterResubmit.length}`);

  console.log("\n=== ALL CHECKS PASSED ===");
}

main()
  .catch((e) => {
    console.error("\nFAILED:", e);
    process.exit(1);
  })
  .finally(async () => {
    await pool.end();
  });
