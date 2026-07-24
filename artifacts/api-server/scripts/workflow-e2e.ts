/**
 * Maintained downstream-chain E2E regression harness (ADR 0005 / Phases 7–9).
 *
 *   npm run workflow:e2e
 *
 * The upstream half of the canonical chain (company verify → concession →
 * quota → sales plan → sales declaration → calculation → e-permit) is already
 * browser-proven (record MTS-19596 → permit MM-2026-022, .vibecode/2026-06-26).
 * This script regression-tests the DOWNSTREAM automation that fires off an
 * issued e-permit and that the 2026-06-26 follow-up audit hardened:
 *
 *   1. permit issue → pending tax declaration + pending transport manifest
 *      with a seeded default route (origin=mine, destination=export; P0-3)
 *   2. tax approved + paid → one qty_out mineral-ledger row
 *   3. manifest approved → arrived (with a stockyard route) → stockyard txn
 *   4. RBAC: a company (non-approver) token is 403 on manifest review/close (P0-2)
 *
 * Because ids are deterministic (TAX-<permitId> / MNF-<permitId>) the script
 * operates directly on the auto-created rows — no fragile lookups.
 *
 * It is HTTP-only (no browser, no Playwright) so it stays stable across UI
 * refactors and runs anywhere the API + DB are reachable.
 *
 * Required env (skips with a clear message if absent — never a hard CI fail):
 *   MTS_E2E_BASE_URL    default http://localhost:5001
 *   MTS_E2E_PERMIT_ID   an ALREADY-ISSUED permit id whose downstream rows exist
 *   MTS_E2E_TOKEN       approver/government JWT (Authorization: Bearer)
 * Optional:
 *   MTS_E2E_COMPANY_TOKEN  a company-role JWT, to assert the 403 RBAC gate
 *   MTS_E2E_STOCKYARD_ID   numeric yard id to route the manifest through (else
 *                          the stockyard step asserts the no-yard/no-op path)
 */

const BASE = process.env.MTS_E2E_BASE_URL || "http://localhost:5001";
const PERMIT_ID = process.env.MTS_E2E_PERMIT_ID || "";
const TOKEN = process.env.MTS_E2E_TOKEN || "";
const COMPANY_TOKEN = process.env.MTS_E2E_COMPANY_TOKEN || "";
const STOCKYARD_ID = process.env.MTS_E2E_STOCKYARD_ID || "";

let passed = 0;
let failed = 0;

function ok(label: string, cond: boolean, detail?: unknown) {
  if (cond) {
    passed += 1;
    console.log(`  ✓ ${label}`);
  } else {
    failed += 1;
    console.error(`  ✗ ${label}`, detail !== undefined ? detail : "");
  }
}

async function api(
  method: string,
  path: string,
  opts: { token?: string; body?: unknown } = {},
): Promise<{ status: number; json: any }> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON */
  }
  return { status: res.status, json };
}

const unwrap = (j: any) => (j && j.data !== undefined ? j.data : j);
const asArray = (j: any): any[] => {
  const d = unwrap(j);
  return Array.isArray(d) ? d : Array.isArray(j) ? j : [];
};

async function main() {
  if (!PERMIT_ID || !TOKEN) {
    console.log(
      "[workflow:e2e] SKIPPED — set MTS_E2E_PERMIT_ID + MTS_E2E_TOKEN " +
        "(an issued permit id and an approver JWT) to run the downstream chain.",
    );
    return;
  }
  const taxId = `TAX-${PERMIT_ID}`;
  const manifestId = `MNF-${PERMIT_ID}`;
  console.log(`[workflow:e2e] base=${BASE} permit=${PERMIT_ID}`);

  // ── 1. permit issue side-effects: tax + manifest exist, pending, routed ──
  console.log("\n1) permit issue → pending tax + manifest");
  const taxes = asArray((await api("GET", "/api/tax-declarations", { token: TOKEN })).json);
  const tax = taxes.find((t) => String(t.id) === taxId);
  ok(`tax declaration ${taxId} auto-created`, !!tax, tax ? undefined : "not found");
  if (tax)
    ok(
      "tax starts pending_review",
      String(tax.approvalStatus ?? tax.approval_status) === "pending_review",
      tax.approvalStatus ?? tax.approval_status,
    );

  const manifests = asArray(
    (await api("GET", "/api/transport-manifests", { token: TOKEN })).json,
  );
  const manifest = manifests.find((m) => String(m.id) === manifestId);
  ok(`manifest ${manifestId} auto-created`, !!manifest, manifest ? undefined : "not found");
  if (manifest) {
    ok(
      "manifest starts pending_review",
      String(manifest.approval_status ?? manifest.approvalStatus) === "pending_review",
      manifest.approval_status ?? manifest.approvalStatus,
    );
    ok(
      "manifest seeded default route mine→export (P0-3)",
      String(manifest.origin_type) === "mine" &&
        String(manifest.destination_type) === "export",
      `${manifest.origin_type}->${manifest.destination_type}`,
    );
  }

  // ── 2. tax approved + paid → one qty_out ledger row ──────────────────────
  console.log("\n2) tax approved + paid → mineral-ledger qty_out");
  await api("POST", `/api/tax-declarations/${taxId}/review`, {
    token: TOKEN,
    body: { decision: "approve" },
  });
  const pay = await api("POST", `/api/tax-declarations/${taxId}/verify-payment`, {
    token: TOKEN,
  });
  const paidRow = unwrap(pay.json);
  ok(
    "verify-payment backlinks ledger_transaction_id",
    !!(paidRow && (paidRow.ledgerTransactionId || paidRow.ledger_transaction_id)),
    paidRow,
  );
  const ledger = asArray((await api("GET", "/api/mineral-ledger", { token: TOKEN })).json);
  const ledgerRow = ledger.find(
    (l) =>
      String(l.referenceType ?? l.reference_type) === "tax_declaration" &&
      String(l.referenceDocId ?? l.reference_doc_id) === taxId,
  );
  ok("ledger qty_out row for tax declaration", !!ledgerRow, ledgerRow ? undefined : "not found");
  if (ledgerRow)
    ok(
      "ledger row is a qty_out (out > 0, in = 0)",
      Number(ledgerRow.qtyOut ?? ledgerRow.qty_out) > 0 &&
        Number(ledgerRow.qtyIn ?? ledgerRow.qty_in) === 0,
      ledgerRow,
    );
  // idempotency: paying again must not add a second ledger row
  await api("POST", `/api/tax-declarations/${taxId}/verify-payment`, { token: TOKEN });
  const ledger2 = asArray((await api("GET", "/api/mineral-ledger", { token: TOKEN })).json);
  const dupCount = ledger2.filter(
    (l) => String(l.referenceDocId ?? l.reference_doc_id) === taxId,
  ).length;
  ok("ledger posting is idempotent (exactly 1 row)", dupCount === 1, `count=${dupCount}`);

  // ── 3. manifest approved → arrived → stockyard txn ───────────────────────
  console.log("\n3) manifest approved → arrived → stockyard");
  await api("POST", `/api/transport-manifests/${manifestId}/review`, {
    token: TOKEN,
    body: { decision: "approve" },
  });
  const arriveBody: Record<string, unknown> = {};
  if (STOCKYARD_ID) {
    arriveBody.destinationType = "stockyard";
    arriveBody.stockyardId = Number(STOCKYARD_ID);
  }
  const arrived = await api("POST", `/api/transport-manifests/${manifestId}/mark-arrived`, {
    token: TOKEN,
    body: arriveBody,
  });
  const arrivedRow = unwrap(arrived.json);
  if (STOCKYARD_ID) {
    const stocked =
      !!arrivedRow?.stockyard_transaction_id ||
      arrived.json?.stockyard?.posted === true ||
      arrived.json?.stockyard?.reason === "pending_stockyard_assignment";
    ok("stockyard movement posted (or held for zone assignment)", stocked, arrived.json?.stockyard);
  } else {
    ok(
      "mine→export direct posts NO stockyard movement (correct)",
      arrived.json?.stockyard?.posted === false,
      arrived.json?.stockyard,
    );
  }

  // ── 4. RBAC: company (non-approver) token is 403 on lifecycle (P0-2) ──────
  console.log("\n4) RBAC — non-approver blocked on manifest lifecycle");
  if (COMPANY_TOKEN) {
    const r = await api("POST", `/api/transport-manifests/${manifestId}/review`, {
      token: COMPANY_TOKEN,
      body: { decision: "approve" },
    });
    ok("company token → 403 on manifest review", r.status === 403, `status=${r.status}`);
    const c = await api("POST", `/api/transport-manifests/${manifestId}/close`, {
      token: COMPANY_TOKEN,
    });
    ok("company token → 403 on manifest close", c.status === 403, `status=${c.status}`);
  } else {
    console.log("  (skipped — set MTS_E2E_COMPANY_TOKEN to assert the 403 gate)");
  }

  console.log(`\n[workflow:e2e] passed=${passed} failed=${failed}`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error("[workflow:e2e] fatal", err);
  process.exitCode = 1;
});
