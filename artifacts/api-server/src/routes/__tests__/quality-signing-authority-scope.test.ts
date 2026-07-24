import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  configurePermissionForSigningScope,
  SIGNING_AUTHORITY_SCOPE_PERMISSIONS,
} from "../../lib/workflow-permission-keys";

/**
 * Task 3.5 — the signing-authority scope→permission allowlist. Annual config may
 * manage only the annual scope; quality config only quality_inspection_result.
 */

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const read = (p: string) => readFileSync(p, "utf8");

test("scope → configure permission is an explicit, fail-closed allowlist", () => {
  assert.deepEqual(SIGNING_AUTHORITY_SCOPE_PERMISSIONS, {
    annual_plan_certificate: "annual_plan.signing_authority.configure",
    quality_inspection_result: "quality_inspection.signing_authority.configure",
    revenue_obligation_certificate: "movement.signing_authority.configure",
    movement_epermit: "movement.signing_authority.configure",
  });
  assert.equal(configurePermissionForSigningScope("annual_plan_certificate"), "annual_plan.signing_authority.configure");
  assert.equal(configurePermissionForSigningScope("quality_inspection_result"), "quality_inspection.signing_authority.configure");
  // Task 5.4 movement issuers share one movement config permission.
  assert.equal(configurePermissionForSigningScope("revenue_obligation_certificate"), "movement.signing_authority.configure");
  assert.equal(configurePermissionForSigningScope("movement_epermit"), "movement.signing_authority.configure");
  // Unknown scope → null (rejected), never a default-granted permission.
  assert.equal(configurePermissionForSigningScope("something_else"), null);
});

test("routes enforce the per-scope permission (either config role reaches, handler gates)", () => {
  const routes = read(join(routesDir, "annual-plan-certificates.ts"));
  assert.match(routes, /requireAnyPermission\(\[/);
  assert.match(routes, /ANNUAL_PLAN_SIGNING_AUTHORITY_CONFIGURE/);
  assert.match(routes, /QUALITY_INSPECTION_SIGNING_AUTHORITY_CONFIGURE/);
  assert.match(routes, /callerCanConfigureScope/);
  // Cross-scope create/read → 403; unknown scope → 400.
  assert.match(routes, /Not permitted to configure scope/);
  assert.match(routes, /Unknown signing scope/);
});
