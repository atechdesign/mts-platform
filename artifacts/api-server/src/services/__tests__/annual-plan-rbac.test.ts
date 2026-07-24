import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  ANNUAL_PLAN_ROLE_MATRIX,
  authorizeAnnualPlanTransition,
  classifyAnnualPlanActor,
  reviewTransition,
  AnnualPlanRbacError,
  type AnnualPlanTransition,
} from "../../lib/annual-plan-rbac";
import { WORKFLOW_PERMISSION_KEYS } from "../../lib/workflow-permission-keys";

// Flow 01 · Stage 3 — RBAC role-matrix: the documented + enforced contract.

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const read = (p: string) => readFileSync(p, "utf8");

const company = { id: 5, role: "company_admin", companyId: 42 };
const department = { id: 9, role: "geology_director", companyId: null };

test("classifyAnnualPlanActor keys off the company claim", () => {
  assert.equal(classifyAnnualPlanActor(company), "company");
  assert.equal(classifyAnnualPlanActor(department), "department");
  assert.equal(classifyAnnualPlanActor({ role: "gov" }), "department");
});

test("company lane: company user allowed, department user 403", () => {
  for (const t of ["create", "edit", "submit", "resubmit", "cancel", "pay"] as AnnualPlanTransition[]) {
    assert.doesNotThrow(() => authorizeAnnualPlanTransition(company, t), `company may ${t}`);
    assert.throws(
      () => authorizeAnnualPlanTransition(department, t),
      (e: unknown) => e instanceof AnnualPlanRbacError && (e as any).status === 403,
      `department must be 403 on ${t}`,
    );
  }
});

test("department lane: reviewer allowed, company user 403", () => {
  const reviewTransitions: AnnualPlanTransition[] = [
    "review.approve",
    "review.reject",
    "review.request_changes",
    "fee_override",
  ];
  for (const t of reviewTransitions) {
    assert.doesNotThrow(() => authorizeAnnualPlanTransition(department, t), `dept may ${t}`);
    assert.throws(
      () => authorizeAnnualPlanTransition(company, t),
      (e: unknown) => e instanceof AnnualPlanRbacError && (e as any).status === 403,
      `company must be 403 on ${t}`,
    );
  }
});

test("ministry sign is a system transition — never a live user actor", () => {
  assert.throws(
    () => authorizeAnnualPlanTransition(department, "sign"),
    (e: unknown) => e instanceof AnnualPlanRbacError,
  );
  assert.throws(
    () => authorizeAnnualPlanTransition(company, "sign"),
    (e: unknown) => e instanceof AnnualPlanRbacError,
  );
});

test("reviewTransition maps each decision to its matrix key", () => {
  assert.equal(reviewTransition("approve"), "review.approve");
  assert.equal(reviewTransition("reject"), "review.reject");
  assert.equal(reviewTransition("request_changes"), "review.request_changes");
});

test("review transitions carry the annual_plan.review permission key", () => {
  for (const t of ["review.approve", "review.reject", "review.request_changes", "fee_override"] as const) {
    assert.equal(
      ANNUAL_PLAN_ROLE_MATRIX[t].permissionKey,
      WORKFLOW_PERMISSION_KEYS.ANNUAL_PLAN_REVIEW,
    );
  }
  // Company lane is ownership-authorised — no permission key.
  for (const t of ["create", "submit", "cancel", "pay"] as const) {
    assert.equal(ANNUAL_PLAN_ROLE_MATRIX[t].permissionKey, null);
  }
});

test("service wires the matrix guard into every governed transition", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  for (const t of ["create", "edit", "submit", "resubmit", "cancel", "fee_override"]) {
    assert.match(
      svc,
      new RegExp(`authorizeAnnualPlanTransition\\(actor, "${t}"\\)`),
      `service must guard '${t}'`,
    );
  }
  // Review uses the decision-derived transition.
  assert.match(svc, /authorizeAnnualPlanTransition\(actor, reviewTransition\(body\.decision\)\)/);
});

test("routes keep the department review + fee-override permission gate", () => {
  const routes = read(join(srcDir, "routes", "annual-plans.ts"));
  assert.match(routes, /\/review"[\s\S]*ANNUAL_PLAN_REVIEW/);
  assert.match(routes, /\/fee-override"[\s\S]*ANNUAL_PLAN_REVIEW/);
});
