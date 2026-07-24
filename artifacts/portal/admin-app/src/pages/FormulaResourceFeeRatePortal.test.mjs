import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  getDefaultAdditionalFeeRate,
  getEffectiveResourceRate,
  getMineralRuntimeFormulaConfig,
} from "../lib/formulaConfig.ts";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

function read(relPath) {
  const filePath = join(srcRoot, relPath);
  assert.ok(existsSync(filePath), `${relPath} should exist`);
  return readFileSync(filePath, "utf8");
}

assert.equal(getDefaultAdditionalFeeRate("gold"), 1);
assert.equal(getDefaultAdditionalFeeRate("rare_earth"), 1);
assert.equal(getDefaultAdditionalFeeRate("potash"), 1.5);
assert.equal(getDefaultAdditionalFeeRate("bituminous"), 1.5);
assert.equal(getDefaultAdditionalFeeRate("iron"), 2);
assert.equal(getDefaultAdditionalFeeRate("copper"), 2);
assert.equal(getDefaultAdditionalFeeRate("silver"), 2);
assert.equal(getDefaultAdditionalFeeRate("limestone"), 2);
assert.equal(getDefaultAdditionalFeeRate("lead"), 2);
assert.equal(getDefaultAdditionalFeeRate("tin"), 2);
assert.equal(getDefaultAdditionalFeeRate("diamond"), 3);

assert.equal(
  getMineralRuntimeFormulaConfig({}, "gold").additionalFeeRate,
  1,
  "runtime formula config should auto-apply the image fee mapping",
);

assert.equal(
  getEffectiveResourceRate(
    { gold: { royaltyRate: 9, additionalFeeRate: 1 } },
    "gold",
    12,
  ),
  10,
  "effective resource rate should be royalty rate plus fee rate",
);

assert.equal(
  getEffectiveResourceRate({}, "diamond", 13),
  16,
  "minerals outside the image mapping should use the 3% default fee",
);

const formulaPage = read("pages/FormulaManagementPage.tsx");
const createPage = read("pages/CreateResourceCalculationPage.tsx");

assert.match(
  formulaPage,
  /data-testid="input-additional-fee-rate"/,
  "Portal Formula Management should expose a fee-rate input on the resource tab",
);
assert.match(
  formulaPage,
  /data-testid="text-effective-resource-rate"/,
  "Portal Formula Management should show the total applied rate",
);
assert.match(
  createPage,
  /return getEffectiveResourceRate\(\s*formulaConfig,\s*mineralType,\s*baseRate,\s*\)/,
  "Portal Create Resource Calculation default rate should be royalty plus fee",
);

console.log("Portal formula resource fee-rate guards passed");
