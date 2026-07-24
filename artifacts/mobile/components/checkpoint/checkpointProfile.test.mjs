import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));
const helperPath = join(__dirname, "../../lib/checkpoint-profile.ts");
const helperSource = readFileSync(helperPath, "utf8");

const { outputText } = ts.transpileModule(helperSource, {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});

const module = { exports: {} };
const run = new Function("module", "exports", outputText);
run(module, module.exports);

const {
  checkpointCode,
  checkpointDisplayName,
  checkpointStatusLabel,
  isCheckpointOfficerProfile,
  resolveCheckpointForUser,
  unwrapCheckpointRecords,
} = module.exports;

const checkpoints = unwrapCheckpointRecords({
  data: [
    { id: 1, code: "R2C50", nameLao: "ດ່ານນ້ຳກັ່ນ", nameEn: "Nam Kan", isActive: true },
    { id: 2, code: "R5C10", nameLao: "ດ່ານຂົວ 1", nameEn: "Friendship Bridge 1", isActive: true },
  ],
});

assert.equal(isCheckpointOfficerProfile({ backendRole: "checkpoint_officer", role: "operator" }), true);
assert.equal(isCheckpointOfficerProfile({ role: "operator", category: "transport" }), false);
assert.equal(isCheckpointOfficerProfile({ role: "operator", category: "checkpoint" }), true);

const assigned = resolveCheckpointForUser({ department: "R5C10" }, checkpoints);
assert.equal(checkpointCode(assigned), "R5C10");
assert.equal(checkpointDisplayName(assigned, "en"), "Friendship Bridge 1");
assert.equal(checkpointStatusLabel(assigned, "lo"), "ເປີດໃຊ້ງານ");

const fallback = resolveCheckpointForUser({ department: "Checkpoint Operations" }, checkpoints);
assert.equal(checkpointCode(fallback), "R2C50");

const profileSource = readFileSync(
  join(__dirname, "../../app/(operator)/profile.tsx"),
  "utf8",
);

assert.match(
  profileSource,
  /\/api\/master-data\/checkpoints/,
  "checkpoint officer profile must read the checkpoint master-data registry edited by admin",
);

assert.match(
  profileSource,
  /isCheckpointOfficer[\s\S]*ຂໍ້ມູນດ່ານ/,
  "checkpoint officer profile must render a checkpoint info section",
);

assert.match(
  profileSource,
  /!isCheckpointOfficer &&/,
  "company-only team/service provider sections must not render for checkpoint officers",
);
