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

const page = read("pages/Flow06CheckpointClearancePage.tsx");

assert.match(
  page,
  /data-testid="flow06-assignment-management"/,
  "Flow 06 page should expose an admin assignment-management panel",
);

assert.match(
  page,
  /apiRequest\("GET", "\/api\/checkpoint-officer-assignments\?active=true"\)/,
  "assignment panel should load active assignments from the admin list endpoint",
);

assert.match(
  page,
  /apiRequest\("POST", "\/api\/checkpoint-officer-assignments",/,
  "assignment panel should create officer checkpoint assignments",
);

assert.match(
  page,
  /apiRequest\("POST", `\/api\/checkpoint-officer-assignments\/\$\{[^}]+\}\/end`\)/,
  "assignment panel should end active assignments",
);

assert.match(
  page,
  /evidenceHash/,
  "inspection answers should support an evidenceHash per failed checklist item",
);

assert.match(
  page,
  /notes: a\.notes\.trim\(\) \|\| undefined,[\s\S]*evidenceHash: a\.evidenceHash\.trim\(\) \|\| undefined/,
  "inspection submit payload should include notes and evidenceHash",
);

assert.match(
  page,
  /failsNeedingEvidence/,
  "client gate should require notes or evidence for failed checklist items",
);

assert.match(
  page,
  /data-testid="flow06-reinspection-banner"/,
  "held clearances should show a reinspection banner before the next attempt",
);

console.log("Flow 06 checkpoint admin completion guards passed");
