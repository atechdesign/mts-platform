/**
 * Flow 04 (scenario transport) END-TO-END integration harness — Phase 13.
 *
 *   MTS_E2E_SCRATCH_DB_URL=postgresql://postgres@127.0.0.1:5432/mts_wf_verify \
 *     node --import tsx scripts/flow04-e2e.ts
 *
 * Unlike the per-slice live drives, this chains ALL Flow 04 services together and
 * proves they COMPOSE for BOTH scenarios, invoking the exact functions the outbox
 * worker calls (so it is a faithful E2E without a running worker):
 *
 *   Scenario 1 (direct):  draft → submit(scenario=direct) → gov accept
 *                         → direct movement case → assess tax → dev-confirm(paid)
 *                         → SHARED E-Permit issued (tax-gated) → reservation
 *                           consumed as direct_permit, ZERO Sales Declarations
 *   Scenario 2 (quality): draft → submit(scenario=quality) → gov accept
 *                         → ONE quality child sharing the parent reservation
 *                         → child SD issued (passed+paid+signed) → parent backfilled,
 *                           reservation consumed as sales_declaration
 *
 * SAFETY: runs ONLY against an isolated scratch DB; it hard-refuses a prod target
 * (mts_prod_db / :5555). It DROPs + rebuilds the Flow 04 tables each run.
 */

const SCRATCH = process.env.MTS_E2E_SCRATCH_DB_URL ?? "postgresql://postgres@127.0.0.1:5432/mts_wf_verify";
if (/mts_prod_db|:5555/.test(SCRATCH)) {
  console.error("REFUSING to run: the E2E target looks like production. Point MTS_E2E_SCRATCH_DB_URL at a scratch DB.");
  process.exit(2);
}
process.env.DATABASE_URL = SCRATCH;
process.env.MTS_ALLOW_DEV_PAYMENT_CONFIRM = "true";
delete process.env.NODE_ENV;

const { pool } = await import("../src/db");
const { ensureWorkflowRuntimeSchema } = await import("../src/lib/workflow-runtime-schema");
const { ensureWorkflowFormulaSchema } = await import("../src/lib/workflow-formula-schema");
const { ensureFlow03Schema } = await import("../src/lib/flow03-schema");
const { ensureQualityInspectionSchema } = await import("../src/lib/quality-inspection-schema");
const { ensureTransportMovementSchema } = await import("../src/lib/transport-movement-schema");
const tmrSvc = await import("../src/services/flow04/transport-movement-request.service");
const taxSvc = await import("../src/services/flow04/transport-tax.service");
const permSvc = await import("../src/services/flow04/transport-permit.service");
const directSvc = await import("../src/services/flow04/transport-direct-permit.service");
const qChildSvc = await import("../src/services/flow04/transport-quality-orchestration.service");
const sdSvc = await import("../src/services/quality-sales-declaration.service");

let failures = 0;
const check = (cond: boolean, msg: string) => {
  if (cond) console.log("  ✓ " + msg);
  else { console.error("  ✗ " + msg); failures++; }
};

const company = { id: 5, role: "company_admin", companyId: 7 };
const gov = { id: 9, role: "transport_director", companyId: null };

async function reset() {
  for (const t of [
    "transport_movement_requests", "transport_movement_request_revisions", "transport_scenario_rules",
    "sales_plan_reservations", "quota_sales", "sales_declarations", "movement_cases", "movement_epermits",
    "obligation_certificates", "quality_inspection_requests", "quality_inspections", "quality_inspection_request_revisions",
    "workflow_formula_versions", "payment_orders", "payment_order_events", "document_signing_authorities", "system_users",
  ]) {
    await pool.query(`DROP TABLE IF EXISTS ${t} CASCADE`);
  }
  await pool.query(`CREATE TABLE system_users (id serial PRIMARY KEY, name text, role text, signature_image text, stamp_image text)`);
  await pool.query(`CREATE TABLE document_signing_authorities (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), scope text, signer_user_id integer, active boolean, valid_from timestamptz, valid_to timestamptz)`);
  await pool.query(`CREATE TABLE quota_sales (id serial PRIMARY KEY, qty_total numeric)`);
  // sales_declarations is a legacy table (no self-heal owns it) — the capacity
  // primitive + the SD issuer both touch it, so build it with their columns.
  await pool.query(`CREATE TABLE sales_declarations (
    id serial PRIMARY KEY, company_id integer, mineral_type text, volume numeric, unit text,
    buyer_type text, buyer_name text, price numeric, transport_mode text, destination_country text,
    route_from text, sale_date timestamptz, approval_status text, source_type text,
    quality_inspection_request_id uuid, quality_inspection_id uuid, annual_certificate_id uuid,
    annual_allocation_id uuid, sales_plan_id integer, concession_project_id integer, lot_number text,
    document_hash text, shipment_id text)`);
  await ensureWorkflowRuntimeSchema();
  await ensureWorkflowFormulaSchema();
  await ensureQualityInspectionSchema();
  await ensureFlow03Schema();
  await ensureTransportMovementSchema();

  await pool.query(`INSERT INTO quota_sales (id, qty_total) VALUES (1, 100000) ON CONFLICT DO NOTHING`);
  await pool.query(`INSERT INTO transport_scenario_rules (key,version,priority,condition,outcome,status) VALUES
    ('copper_direct',1,10,'{"mineral":["copper"]}'::jsonb,'direct_permit','published'),
    ('gold_quality',1,10,'{"mineral":["gold"]}'::jsonb,'quality_required','published')`);
  await pool.query(`INSERT INTO workflow_formula_versions (module_key, version, expression, variables, status, content_hash, currency, effective_from)
    VALUES ('transport_authorization_tax',1,'quantity * 5','[{"name":"quantity"}]'::jsonb,'published','h','LAK', now()-interval '1 hour')`);
  const uid = (await pool.query(`INSERT INTO system_users (name, role, signature_image, stamp_image) VALUES ('Signer','revenue_director','SIG','STAMP') RETURNING id`)).rows[0].id;
  await pool.query(`INSERT INTO document_signing_authorities (scope, signer_user_id, active, valid_from) VALUES ('movement_epermit', $1, true, now()-interval '1 hour')`, [uid]);
}

async function scenarioDirect() {
  console.log("\n━━ Scenario 1: DIRECT permit (copper) ━━");
  const draft = await tmrSvc.createDraft(company, { salesPlanId: 1, quantity: 100, mineral: "copper", checkpointId: "CP1" });
  const sub = await tmrSvc.submitRequest(company, draft.id, 0);
  check(sub.scenario_outcome === "direct_permit", "submit resolves scenario = direct_permit");
  await tmrSvc.reviewRequest(gov, draft.id, "accept");
  const dc = await directSvc.ensureDirectMovementCase(draft.id); // worker would do this
  check(dc.created === true, "direct movement case created (awaiting_transport_authorization)");
  const tax = await taxSvc.assessTransportTax(draft.id, company);
  check(tax.created === true && tax.amount === "500.00", "transport tax assessed (100*5)");
  const early = await permSvc.issueDirectTransportPermit(draft.id);
  check(early.issued === false && early.reason === "transport_tax_not_verified", "no permit before tax paid");
  const paid = await permSvc.confirmTransportTaxDev(draft.id, company);
  check(paid.paid === true, "transport tax dev-confirmed paid");
  const issued = await permSvc.issueDirectTransportPermit(draft.id); // worker would do this
  check(issued.issued === true && !!issued.permitId, "SHARED E-Permit issued (tax-gated)");
  const mc = (await pool.query(`SELECT legal_status, physical_status FROM movement_cases WHERE transport_movement_request_id=$1`, [draft.id])).rows[0];
  check(mc.legal_status === "epermit_issued" && mc.physical_status === "planned", "legal=epermit_issued, physical=planned (issued≠departed)");
  const resv = (await pool.query(`SELECT status, consumed_by_type FROM sales_plan_reservations WHERE transport_movement_request_id=$1`, [draft.id])).rows[0];
  check(resv.status === "consumed" && resv.consumed_by_type === "direct_permit", "reservation consumed as direct_permit");
  const sdCount = (await pool.query(`SELECT COUNT(*) c FROM sales_declarations`)).rows[0].c;
  check(Number(sdCount) === 0, "ZERO Sales Declarations on the direct path");
}

async function scenarioQuality() {
  console.log("\n━━ Scenario 2: QUALITY-required (gold) ━━");
  const draft = await tmrSvc.createDraft(company, { salesPlanId: 1, quantity: 200, mineral: "gold", checkpointId: "CP1" });
  const sub = await tmrSvc.submitRequest(company, draft.id, 0);
  check(sub.scenario_outcome === "quality_required", "submit resolves scenario = quality_required");
  await tmrSvc.reviewRequest(gov, draft.id, "accept");
  const child = await qChildSvc.ensureTransportQualityChild(draft.id); // worker would do this
  check(child.created === true, "ONE quality child created (source_type=transport_scenario)");
  const childId = (child as any).childRequestId;
  const shared = (await pool.query(`SELECT request_id, transport_movement_request_id FROM sales_plan_reservations WHERE transport_movement_request_id=$1`, [draft.id])).rows;
  check(shared.length === 1 && shared[0].request_id === childId, "shared single reservation re-pointed to the child (no 2nd hold)");

  // Make the child SD-issuable: passed inspection + paid fee + signed result.
  const po = (await pool.query(`INSERT INTO payment_orders (purpose, entity_type, entity_id, provider, idempotency_key, amount, currency, status) VALUES ('quality_inspection_fee','q','e','manual_dev','k-'||gen_random_uuid()::text,100,'LAK','paid') RETURNING id`)).rows[0].id;
  await pool.query(`UPDATE quality_inspection_requests SET result_outcome='passed', quality_payment_order_id=$2 WHERE id=$1`, [childId, po]);
  await pool.query(`INSERT INTO quality_inspections (request_id, overall_outcome, signature_status, voided) VALUES ($1,'passed','signed', false)`, [childId]);

  const sd = await sdSvc.issueSalesDeclarationFromRequest(childId); // worker would do this
  check(sd.created === true, "child Sales Declaration issued (passed+paid+signed)");
  const parent = (await pool.query(`SELECT sales_declaration_id FROM transport_movement_requests WHERE id=$1`, [draft.id])).rows[0];
  check(Number(parent.sales_declaration_id) === Number(sd.salesDeclarationId), "parent request backfilled with the child SD (6.3 tail)");
  const resv = (await pool.query(`SELECT status, consumed_by_type FROM sales_plan_reservations WHERE transport_movement_request_id=$1`, [draft.id])).rows[0];
  check(resv.status === "consumed" && resv.consumed_by_type === "sales_declaration", "shared reservation consumed as sales_declaration");
}

// One setup for both scenarios (self-heals memoise, so a second reset can't rebuild
// dropped tables). They use separate requests; direct asserts "0 SDs" before the
// quality path creates one, so order is significant: direct first, then quality.
await reset();
await scenarioDirect();
await scenarioQuality();

console.log(failures === 0 ? "\n✅ Flow 04 E2E PASSED (both scenarios compose end-to-end)" : `\n❌ Flow 04 E2E FAILED (${failures} checks)`);
process.exit(failures === 0 ? 0 : 1);
