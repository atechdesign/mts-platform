import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const service = readFileSync(
  join(__dirname, "../checkpoint-penalty.service.ts"),
  "utf8",
);

assert.match(
  service,
  /resolveCheckpointPenaltyAmountLak/,
  "Checkpoint penalty service should resolve the current policy amount before inserting a fine",
);

assert.doesNotMatch(
  service,
  /VALUES\s*\([^]*TRANSPORT_CHECKPOINT_PENALTY_LAK[^]*paymentRef/,
  "New checkpoint fines should not insert the hard-coded default amount directly",
);

console.log("Checkpoint penalty policy service wiring checks passed");
