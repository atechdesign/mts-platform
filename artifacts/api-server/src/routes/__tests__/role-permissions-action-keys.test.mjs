import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const routesDir = dirname(__dirname);
const dbAdminSource = readFileSync(join(routesDir, "db-admin.ts"), "utf8");

assert.match(
  dbAdminSource,
  /permission_keys as "permissionKeys"/,
  "GET /role-permissions must expose role_permissions.permission_keys",
);
assert.match(
  dbAdminSource,
  /INSERT INTO role_permissions[\s\S]*permission_keys/,
  "PUT /role-permissions must write permission_keys",
);
assert.match(
  dbAdminSource,
  /normalizeGrantedKeys\(b\.permissionKeys \?\? b\.permission_keys \?\? \[\]\)/,
  "PUT /role-permissions must normalize camelCase/snake_case permission keys",
);
assert.match(
  dbAdminSource,
  /clearPermissionCache\(\)/,
  "role-permissions writes must clear requirePermission cache",
);
