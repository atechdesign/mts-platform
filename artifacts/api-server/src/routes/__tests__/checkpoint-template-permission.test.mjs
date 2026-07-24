import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const routeSource = readFileSync(join(__dirname, "../transport-data.ts"), "utf8");
const seedSource = readFileSync(
  join(__dirname, "../../../scripts/seed-flow06-checkpoint-clearance.sql"),
  "utf8",
);

assert.match(
  routeSource,
  /requirePermission/,
  "transport-data route should import the granular permission middleware",
);
assert.match(
  routeSource,
  /WORKFLOW_PERMISSION_KEYS\.CHECKPOINT_TEMPLATE_CONFIGURE/,
  "checkpoint template management must use CHECKPOINT_TEMPLATE_CONFIGURE",
);
assert.match(
  routeSource,
  /const checkpointTemplateConfigurePerm = requirePermission\(\s*WORKFLOW_PERMISSION_KEYS\.CHECKPOINT_TEMPLATE_CONFIGURE,\s*\)/s,
  "checkpoint template permission middleware should be created once",
);
assert.match(
  routeSource,
  /router\.get\("\/checkpoint-inspection\/templates", checkpointTemplateConfigurePerm,/,
  "template list is a management surface and must be permission-gated",
);
assert.match(
  routeSource,
  /router\.post\("\/checkpoint-inspection\/templates", checkpointTemplateConfigurePerm,/,
  "template create must be permission-gated",
);
assert.match(
  routeSource,
  /router\.patch\("\/checkpoint-inspection\/templates\/:id", checkpointTemplateConfigurePerm,/,
  "template update must be permission-gated",
);
assert.doesNotMatch(
  routeSource,
  /canManageCheckpointTemplates/,
  "template management must not fall back to admin/super_admin role hardcode",
);
assert.match(
  seedSource,
  /checkpoint\.template\.configure/,
  "Flow 06 dev seed should explicitly grant checkpoint.template.configure",
);
