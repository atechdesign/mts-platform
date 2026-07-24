import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(__dirname, "CheckpointOfficerPage.tsx"), "utf8");

assert.match(
  page,
  /SlidersHorizontalIcon/,
  "Checkpoint officer page should expose queue settings through a settings-style icon button",
);

assert.match(
  page,
  /data-testid="checkpoint-settings-toggle"/,
  "Checkpoint officer page should render a compact toggle for queue settings",
);

assert.match(
  page,
  /data-testid="checkpoint-queue-summary"/,
  "Checkpoint officer page should group read-only daily queue KPIs separately",
);

assert.match(
  page,
  /data-testid="checkpoint-queue-settings-panel"/,
  "Checkpoint officer page should keep editable queue policy controls in a settings panel",
);

const summaryStart = page.indexOf('data-testid="checkpoint-queue-summary"');
const panelStart = page.indexOf('data-testid="checkpoint-queue-settings-panel"');

assert.ok(summaryStart > -1, "Daily queue summary block should exist");
assert.ok(panelStart > summaryStart, "Settings panel should appear after the read-only summary");

const summaryBlock = page.slice(summaryStart, panelStart);
const settingsPanel = page.slice(panelStart);

assert.doesNotMatch(
  summaryBlock,
  /checkpoint-capacity-input|checkpoint-capacity-save|checkpoint-penalty-amount-input|checkpoint-penalty-amount-save/,
  "Read-only summary cards should not contain editable capacity or penalty controls",
);

for (const testId of [
  "checkpoint-capacity-input",
  "checkpoint-capacity-save",
  "checkpoint-penalty-amount-input",
  "checkpoint-penalty-amount-save",
]) {
  assert.match(
    settingsPanel,
    new RegExp(`data-testid="${testId}"`),
    `Settings panel should contain ${testId}`,
  );
}

console.log("Checkpoint officer settings panel UI source checks passed");
