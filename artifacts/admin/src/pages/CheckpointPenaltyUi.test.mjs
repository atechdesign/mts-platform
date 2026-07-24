import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(__dirname, "CheckpointOfficerPage.tsx"), "utf8");
const manifests = readFileSync(
  join(__dirname, "../lib/transportManifests.ts"),
  "utf8",
);

assert.match(
  manifests,
  /checkpointPenaltyAmount:\s*number/,
  "TransportManifestView should expose checkpoint penalty amount",
);

assert.match(
  manifests,
  /checkpoint_penalty_amount/,
  "Manifest row mapper should read checkpoint_penalty_amount from the API",
);

assert.match(
  manifests,
  /actualCheckpointAt:\s*new Date\(\)\.toISOString\(\)/,
  "Mark-arrived API should send the actual checkpoint timestamp",
);

assert.match(
  page,
  /data-testid=\{`checkpoint-penalty-\$\{m\.id\}`\}/,
  "Checkpoint officer table should render a penalty cell per manifest",
);

assert.match(
  page,
  /checkpointPenaltyTotal/,
  "Checkpoint officer page should show a daily checkpoint penalty total",
);

console.log("Checkpoint penalty UI source checks passed");
