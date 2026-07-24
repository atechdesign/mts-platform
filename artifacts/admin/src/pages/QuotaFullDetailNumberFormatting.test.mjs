import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

function read(relPath) {
  const filePath = join(srcRoot, relPath);
  assert.ok(existsSync(filePath), `${relPath} should exist`);
  return readFileSync(filePath, "utf8");
}

const quotaDetailPage = read("pages/QuotaFullDetailPage.tsx");

assert.match(
  quotaDetailPage,
  /import \{ formatNumber \} from "@\/lib\/utils";/,
  "QuotaFullDetailPage should use the shared number formatter",
);

assert.match(
  quotaDetailPage,
  /const NUMERIC_MINERAL_SPEC_KEYS = new Set\(/,
  "QuotaFullDetailPage should explicitly list numeric mineral specification fields",
);

[
  "estimatedOreVolume",
  "estimatedWasteVolume",
  "waterUsedProcessing",
  "waterReusedAfterTreatment",
  "wastewaterDischarged",
  "tailingsVolume",
  "estimatedExcavationArea",
  "estimatedRehabilitationArea",
].forEach((key) => {
  assert.match(
    quotaDetailPage,
    new RegExp(`"${key}"`),
    `QuotaFullDetailPage should format ${key} with thousand separators`,
  );
});

assert.match(
  quotaDetailPage,
  /function formatMineralSpecValue\(/,
  "QuotaFullDetailPage should centralize mineral specification display formatting",
);

assert.match(
  quotaDetailPage,
  /formatNumber\(value, \{ fallback: "—" \}\)/,
  "Numeric mineral specification values should be formatted through formatNumber",
);

assert.match(
  quotaDetailPage,
  /\{formatMineralSpecValue\(s\.k, project\[s\.k\]\)\}/,
  "Mineral specification fields should render through formatMineralSpecValue",
);

assert.doesNotMatch(
  quotaDetailPage,
  /\{project\[s\.k\] \|\| "—"\}/,
  "Mineral specification fields should not render raw saved values",
);

console.log("Quota detail number formatting guards passed");
