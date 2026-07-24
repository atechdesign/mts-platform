import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { canDepartManifest } from "../../services/flow03/manifest-lifecycle.service";

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const srcDir = dirname(routesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("canDepartManifest: per-truck fiscal + permit-issued + approved gate (issued ≠ departed)", () => {
  const base = {
    manifestStatus: "approved",
    manifestApprovalStatus: "approved",
    permitIssued: true,
    taxPaymentStatus: "paid",
  };
  assert.deepEqual(canDepartManifest(base), { ok: true });
  // The per-truck fiscal gate — an issued permit alone is not enough.
  assert.equal(canDepartManifest({ ...base, taxPaymentStatus: "pending" }).reason, "per_truck_tax_not_paid");
  assert.equal(canDepartManifest({ ...base, taxPaymentStatus: null }).reason, "per_truck_tax_not_paid");
  assert.equal(canDepartManifest({ ...base, permitIssued: false }).reason, "permit_not_issued");
  assert.equal(canDepartManifest({ ...base, manifestApprovalStatus: "pending_review" }).reason, "manifest_not_approved");
  assert.equal(canDepartManifest({ ...base, manifestStatus: "cancelled" }).reason, "manifest_terminal");
  assert.equal(canDepartManifest({ ...base, manifestStatus: "closed" }).reason, "manifest_terminal");
  // A manifest that already arrived on the legacy path can't newly depart.
  assert.equal(canDepartManifest({ ...base, manifestStatus: "arrived" }).reason, "manifest_terminal");
});

test("service drives the v2 physical columns, version-checked, additively", () => {
  const svc = read(join(srcDir, "services", "flow03", "manifest-lifecycle.service.ts"));
  // Writes the previously-dead flow03 columns (not the legacy status).
  assert.match(svc, /SET movement_status=\$2, movement_version=COALESCE\(movement_version,0\)\+1/);
  assert.match(svc, /departed_at=now\(\)/);
  // Optimistic lock + FOR UPDATE + event.
  assert.match(svc, /COALESCE\(movement_version,0\)=\$3/);
  assert.match(svc, /FOR UPDATE/);
  assert.match(svc, /aggregateType: "transport_manifest"/);
  // Depart reads the backing permit + the per-truck tax_declarations row.
  assert.match(svc, /FROM permit_requests WHERE id=\$1/);
  assert.match(svc, /FROM tax_declarations WHERE manifest_id=\$1/);
  // Ownership: a company caller may only dispatch its own manifest.
  assert.match(svc, /reason: "not_owner"/);
  assert.match(svc, /Number\(m\.company_id\) !== Number\(actor\.companyId\)/);
  // Does NOT touch the legacy status lifecycle or import/call the stockyard poster.
  assert.doesNotMatch(svc, /import .*ensureStockyardTransactionForManifest/);
  assert.doesNotMatch(svc, /SET status=/);
});

test("routes are flag-gated + permission-gated + mounted before transport-data", () => {
  const routes = read(join(routesDir, "transport-manifest-lifecycle.ts"));
  assert.match(routes, /WORKFLOW_FLAGS\.MOVEMENT_PHYSICAL/);
  assert.match(routes, /movement_physical_not_enabled/);
  assert.match(routes, /requirePermission\(WORKFLOW_PERMISSION_KEYS\.TRANSPORT_DISPATCH\)/);
  assert.match(routes, /transport-manifests\/:id\/depart/);
  assert.match(routes, /transport-manifests\/:id\/checkpoint-arrival/);
  const index = read(join(routesDir, "index.ts"));
  assert.match(index, /router\.use\(transportManifestLifecycleRouter\)/);
  assert.match(index, /router\.use\(transportDataRouter\)/);
});
