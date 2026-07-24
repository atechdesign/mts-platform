import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const panelSource = readFileSync(
  join(__dirname, "AccessManagementPanel.tsx"),
  "utf8",
);
const moduleConfigSource = readFileSync(
  join(__dirname, "../lib/moduleConfig.ts"),
  "utf8",
);

assert.match(
  panelSource,
  /permissionKeys\?: string\[\]/,
  "Stored role rows must preserve permissionKeys from /api/role-permissions",
);
assert.match(
  panelSource,
  /annual_plan\.minister_register\.read/,
  "Access Management must expose annual_plan.minister_register.read",
);
assert.match(
  panelSource,
  /checkpoint\.template\.configure/,
  "Access Management must expose checkpoint.template.configure",
);
assert.match(
  panelSource,
  /permissionKeysByRole/,
  "Access Management must keep permission keys in component state",
);
assert.match(
  panelSource,
  /permissionKeys: r\.permissionKeys/,
  "saving a role must send permissionKeys to the API",
);
assert.match(
  moduleConfigSource,
  /permissionKeys: r\.permissionKeys \?\? \[\]/,
  "forceConfigSync must keep permissionKeys in the local role cache",
);
assert.match(
  moduleConfigSource,
  /permissionKeys: Array\.isArray\(row\?\.permissionKeys\)/,
  "role-permission cache sanitizer must normalize permissionKeys",
);
