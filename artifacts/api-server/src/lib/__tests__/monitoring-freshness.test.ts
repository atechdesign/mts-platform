import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  classifyFreshness,
  worstFreshness,
  DEFAULT_FRESHNESS_POLICY,
  type FreshnessPolicy,
} from "../monitoring-freshness";

const policy: FreshnessPolicy = { freshWindowMs: 5 * 60_000, staleCeilingMs: 60 * 60_000 };
const NOW = 1_000_000_000_000;

test("a disabled/unconfigured source is not_configured", () => {
  assert.equal(
    classifyFreshness({ configured: false, lastObservedAtMs: NOW, nowMs: NOW, policy }).status,
    "not_configured",
  );
});

test("configured but never reported is unavailable", () => {
  assert.equal(
    classifyFreshness({ configured: true, lastObservedAtMs: null, nowMs: NOW, policy }).status,
    "unavailable",
  );
});

test("recent observation is live, mid-age is stale, old is unavailable", () => {
  assert.equal(
    classifyFreshness({ configured: true, lastObservedAtMs: NOW - 60_000, nowMs: NOW, policy }).status,
    "live",
  );
  assert.equal(
    classifyFreshness({ configured: true, lastObservedAtMs: NOW - 10 * 60_000, nowMs: NOW, policy }).status,
    "stale",
  );
  assert.equal(
    classifyFreshness({ configured: true, lastObservedAtMs: NOW - 2 * 60 * 60_000, nowMs: NOW, policy }).status,
    "unavailable",
  );
});

test("a future (spoofed/skewed) timestamp cannot masquerade as fresher than live and clamps age to 0", () => {
  const r = classifyFreshness({ configured: true, lastObservedAtMs: NOW + 999_999, nowMs: NOW, policy });
  assert.equal(r.status, "live");
  assert.equal(r.ageMs, 0);
});

test("worstFreshness returns the weakest input; empty is not_configured", () => {
  assert.equal(worstFreshness(["live", "stale", "live"]), "stale");
  assert.equal(worstFreshness(["live", "unavailable"]), "unavailable");
  assert.equal(worstFreshness(["stale", "not_configured"]), "not_configured");
  assert.equal(worstFreshness([]), "not_configured");
});

test("default policy is 5-min fresh / 1-hour offline", () => {
  assert.equal(DEFAULT_FRESHNESS_POLICY.freshWindowMs, 5 * 60_000);
  assert.equal(DEFAULT_FRESHNESS_POLICY.staleCeilingMs, 60 * 60_000);
});

test("schema is wired into boot + barrel", () => {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  const srcDir = dirname(dirname(__dirname));
  const index = readFileSync(join(srcDir, "index.ts"), "utf8");
  assert.match(index, /import \{ ensureMonitoringSchema \} from "\.\/lib\/monitoring-schema"/);
  assert.match(index, /const monitoringReady = ensureMonitoringSchema\(\)/);
  assert.match(index, /await monitoringReady/);
  const barrel = readFileSync(join(srcDir, "db", "schema", "index.ts"), "utf8");
  assert.match(barrel, /export \* from "\.\/monitoring"/);
});
