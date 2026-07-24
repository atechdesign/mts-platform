import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const workflow = readFileSync(join(__dirname, "../calculations-workflow.ts"), "utf8");

assert.doesNotMatch(
  workflow,
  /requiresCommitmentNotice:\s*true/,
  "Backend default workflow should not seed a required TaxRIS notice upload",
);

assert.doesNotMatch(
  workflow,
  /if \(step\?\.requiresCommitmentNotice === true\) return true;/,
  "Backend approval gate should ignore legacy commitment notice flags",
);

assert.match(
  workflow,
  /export function stepRequiresCommitmentNotice[\s\S]*return false;/,
  "Backend commitment notice gate should be disabled for the OTP/e-signature flow",
);

console.log("Calculation workflow commitment notice source checks passed");
