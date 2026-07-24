import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

const moduleConfig = readFileSync(join(srcRoot, "lib/moduleConfig.ts"), "utf8");
const sidebar = readFileSync(
  join(srcRoot, "pages/sections/MinistryOfFinanceDashboardSection.tsx"),
  "utf8",
);
const app = readFileSync(join(srcRoot, "App.tsx"), "utf8");

assert.match(
  app,
  /<Route path="\/checkpoint-clearance">[\s\S]*?<RedirectToExistingWorkflowPage to="\/checkpoint-officer" \/>[\s\S]*?<\/Route>/,
  "checkpoint clearance alias should redirect to the existing checkpoint-officer UI",
);

const allMenuBlock = moduleConfig.match(/export const ALL_MENU_ITEMS[\s\S]*?\n\];/)?.[0] ?? "";
assert.ok(allMenuBlock, "ALL_MENU_ITEMS block should parse");
assert.doesNotMatch(
  allMenuBlock,
  /route:\s*"\/checkpoint-clearance"[\s\S]*?nameEn:\s*"Checkpoint Clearance"[\s\S]*?groupId:\s*"logistics"/,
  "checkpoint clearance must not be a standalone ALL_MENU_ITEMS entry",
);

const superOnlyBlock =
  sidebar.match(/const superAdminOnlyNavRoutes = new Set\(\[[\s\S]*?\]\);/)?.[0] ?? "";
assert.ok(superOnlyBlock, "superAdminOnlyNavRoutes block should parse");
assert.doesNotMatch(
  superOnlyBlock,
  /"\/checkpoint-clearance"/,
  "checkpoint clearance must no longer be super-admin-only; assignment + permission gates decide access",
);

assert.match(
  sidebar,
  /const canShowNav = \(route: string\) =>\s*showMenu\(route\)/,
  "sidebar nav gating should delegate ordinary routes to showMenu",
);
assert.match(
  sidebar,
  /to:\s*"\/checkpoint-officer"[\s\S]*?isActive\("\/checkpoint-clearance"\)/,
  "checkpoint-officer sidebar item should cover the checkpoint-clearance alias",
);

console.log("checkpoint clearance consolidation guards passed");
