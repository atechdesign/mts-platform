import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { diffAllocations } from "../../lib/annual-plan-allocations";

// Task 1.2 — pure revision-diff tests + source guards for the review / resubmit
// / cancel transitions. Behavioural coverage is the live-DB drive.

const __dirname = dirname(fileURLToPath(import.meta.url));
const servicesDir = dirname(__dirname);
const srcDir = dirname(servicesDir);
const read = (p: string) => readFileSync(p, "utf8");

test("diffAllocations reports added / removed / changed by mineral+period", () => {
  const prev = [
    { mineral_normalized: "Gold", period_id: "h1", requested_quantity: 100 },
    { mineral_normalized: "Gold", period_id: "h2", requested_quantity: 50 },
  ];
  const next = [
    { mineral_normalized: "Gold", period_id: "h1", requested_quantity: 120 },
    { mineral_normalized: "Copper", period_id: "h1", requested_quantity: 30 },
  ];
  const d = diffAllocations(prev, next);
  assert.deepEqual(d.changed, ["gold::h1"]);
  assert.deepEqual(d.added, ["copper::h1"]);
  assert.deepEqual(d.removed, ["gold::h2"]);
});

test("diffAllocations is empty for identical snapshots", () => {
  const a = [{ mineral_normalized: "Gold", period_id: "h1", requested_quantity: 100 }];
  const d = diffAllocations(a, [
    { mineral_normalized: "Gold", period_id: "h1", requested_quantity: 100 },
  ]);
  assert.deepEqual(d, { added: [], removed: [], changed: [] });
});

test("approve copies requested→approved qty exactly + records immutable review", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  assert.match(svc, /approved_quantity=requested_quantity/);
  assert.match(svc, /INSERT INTO annual_plan_reviews/);
  assert.match(svc, /Cannot review from status/);
});

test("cancel blocks a verified-paid plan with BUSINESS_RULE_VIOLATION", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  assert.match(svc, /BUSINESS_RULE_VIOLATION/);
  assert.match(svc, /status === "paid"/);
});

test("resubmit is allowed from changes_requested or rejected; submit records the changed_fields diff", () => {
  const svc = read(join(servicesDir, "annual-plan.service.ts"));
  // AI-332 Option 1: rejected is recoverable, symmetric to changes_requested.
  assert.match(svc, /Resubmit is only allowed from 'changes_requested' or 'rejected'/);
  assert.match(svc, /EDITABLE = new Set\(\["draft", "changes_requested", "rejected"\]\)/);
  assert.match(svc, /changed_fields/);
  assert.match(svc, /diffAllocations/);
});

test("routes: review is permission-gated; resubmit/cancel exist behind write flag", () => {
  const routes = read(join(srcDir, "routes", "annual-plans.ts"));
  assert.match(routes, /\/review"[\s\S]*ANNUAL_PLAN_REVIEW/);
  assert.match(routes, /\/resubmit"/);
  assert.match(routes, /\/cancel"/);
});
