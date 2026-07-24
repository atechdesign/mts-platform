import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const sidebar = readFileSync(
  join(__dirname, "../pages/sections/MinistryOfFinanceDashboardSection.tsx"),
  "utf8",
);
const badges = readFileSync(join(__dirname, "useMenuBadgeCounts.ts"), "utf8");

const sidebarItemBlock = sidebar.match(
  /function SidebarItem\([\s\S]*?\n}\n\nfunction SubItem/,
);
assert.ok(sidebarItemBlock, "SidebarItem block should parse");
assert.doesNotMatch(
  sidebarItemBlock[0],
  /useMenuBadgeCounts\(\)/,
  "SidebarItem should not subscribe to menu badge counts for every row",
);
assert.match(
  sidebarItemBlock[0],
  /badgeCounts:\s*MenuBadgeMap/,
  "SidebarItem should receive the already-loaded badge map from the parent sidebar",
);

const topLevelHookCalls = sidebar.match(/useMenuBadgeCounts\(\)/g) ?? [];
assert.equal(
  topLevelHookCalls.length,
  1,
  "MinistryOfFinanceDashboardSection should call useMenuBadgeCounts once",
);

const badgeQueryBlock = badges.match(
  /useQuery<MenuBadgeMap>\(\{[\s\S]*?refetchOnWindowFocus:/,
);
assert.ok(badgeQueryBlock, "menu badge query block should parse");
assert.match(
  badgeQueryBlock[0],
  /enabled:\s*badgeQueryEnabled/,
  "menu badge counts should be deferred instead of fetching during initial page load",
);
assert.match(
  badgeQueryBlock[0],
  /refetchInterval:\s*badgeQueryEnabled\s*\?\s*120_000\s*:\s*false/,
  "menu badge polling should stay off until the deferred query starts",
);

console.log("Menu badge load guard passed");
