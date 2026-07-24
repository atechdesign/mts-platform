import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildCompanyNav,
  buildMinimizedCompanyNavItems,
} from "./companyNav";

const __dirname = dirname(fileURLToPath(import.meta.url));

const groups = buildCompanyNav(2582);
const expandedRoutes = groups.flatMap((group) =>
  group.items.map((item) => item.to),
);
const minimizedRoutes = buildMinimizedCompanyNavItems(groups).map(
  (item) => item.to,
);

assert.deepEqual(
  minimizedRoutes,
  expandedRoutes,
  "minimized company sidebar must show every route that the expanded sidebar shows, in the same order",
);
assert.ok(
  minimizedRoutes.length > groups.length,
  "minimized company sidebar must not collapse each group down to one icon",
);

for (const route of [
  "/concession-project",
  "/mineral-ledger",
  "/resource-calculation",
  "/machinery-tracking",
]) {
  assert.ok(
    minimizedRoutes.includes(route),
    `minimized company sidebar must include ${route}`,
  );
}

const sidebarSource = readFileSync(join(__dirname, "CompanySidebar.tsx"), "utf8");
assert.match(
  sidebarSource,
  /buildMinimizedCompanyNavItems\(visibleGroups\)/,
  "CompanySidebar minimized branch must use the shared flattened menu list",
);
assert.doesNotMatch(
  sidebarSource,
  /const\s+first\s*=\s*group\.items\[0\]/,
  "CompanySidebar minimized branch must not render only the first item in each group",
);

console.log("Company sidebar minimized menu shows the full company navigation.");
