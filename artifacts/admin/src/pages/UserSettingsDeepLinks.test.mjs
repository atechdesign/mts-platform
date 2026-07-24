import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(__dirname, "UserSettingsPage.tsx"), "utf8");
const sidebar = readFileSync(
  join(__dirname, "sections/MinistryOfFinanceDashboardSection.tsx"),
  "utf8",
);

assert.match(
  page,
  /normalizeUserSettingsUserGroup/,
  "User settings page should derive the user-group tab from the URL query",
);

assert.match(
  page,
  /normalizeUserSettingsRoleScope/,
  "User settings page should derive the permission scope tab from the URL query",
);

assert.match(
  page,
  /handleUserGroupChange[\s\S]*tab:\s*"users"[\s\S]*group/,
  "User group tab clicks should write ?tab=users&group=<group> to the URL",
);

assert.match(
  page,
  /handleRoleScopeChange[\s\S]*tab:\s*"permissions"[\s\S]*scope/,
  "Permission scope tab clicks should write ?tab=permissions&scope=<scope> to the URL",
);

assert.match(
  page,
  /onRoleScopeChange=\{handleRoleScopeChange\}/,
  "AccessManagementPanel scope changes should keep the URL in sync",
);

assert.doesNotMatch(
  page,
  /useState<"internal" \| "portal">\("internal"\)/,
  "Role scope should not be a URL-unsynced local-only state",
);

assert.doesNotMatch(
  page,
  /useState<UserGroupKey>\("admin"\)/,
  "User group should not be a URL-unsynced local-only state",
);

assert.match(
  sidebar,
  /buildUserSettingsHref/,
  "Sidebar user-settings entries should generate complete tab URLs",
);

console.log("User settings deep-link source checks passed");
