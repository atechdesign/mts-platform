import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(__dirname, "CheckpointOfficerPage.tsx"), "utf8");

assert.match(
  page,
  /CHECKPOINT_PENALTY_POLICY_KEY/,
  "Checkpoint officer page should use the shared checkpoint penalty policy key",
);

assert.match(
  page,
  /data-testid="checkpoint-penalty-amount-input"/,
  "Checkpoint officer page should render an editable penalty amount input",
);

assert.match(
  page,
  /data-testid="checkpoint-penalty-amount-save"/,
  "Checkpoint officer page should render a save button for the penalty amount",
);

assert.doesNotMatch(
  page,
  /\|\|\s*500000/,
  "Checkpoint officer no-show toast should not fall back to a hard-coded 500000 amount",
);

console.log("Checkpoint penalty policy UI source checks passed");
