import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const appRoot = join(__dirname, "../..");

const read = (relativePath) => readFileSync(join(appRoot, relativePath), "utf8");

const collectSourceFiles = (relativeDir) => {
  const absoluteDir = join(appRoot, relativeDir);
  const files = [];
  for (const entry of readdirSync(absoluteDir)) {
    const absoluteEntry = join(absoluteDir, entry);
    const relativeEntry = join(relativeDir, entry);
    const stat = statSync(absoluteEntry);
    if (stat.isDirectory()) {
      files.push(...collectSourceFiles(relativeEntry));
      continue;
    }
    if (/\.(ts|tsx)$/.test(entry)) {
      files.push(relativeEntry);
    }
  }
  return files;
};

const colorsPath = join(appRoot, "constants/colors.ts");
const themePath = join(appRoot, "lib/theme-context.tsx");
const cardPath = join(appRoot, "components/GlassCard.tsx");
const tsconfigPath = join(appRoot, "tsconfig.json");

assert.equal(existsSync(colorsPath), true, "mobile color tokens must exist");
assert.equal(existsSync(themePath), true, "mobile theme context must exist");
assert.equal(existsSync(cardPath), true, "mobile GlassCard primitive must exist");
assert.equal(existsSync(tsconfigPath), true, "mobile tsconfig must exist");

const colorsSource = read("constants/colors.ts");
assert.match(
  colorsSource,
  /primary:\s*"#0035BD"/,
  "official MTS mobile primary must be royal blue #0035BD",
);
assert.match(
  colorsSource,
  /admin:\s*\{\s*primary:\s*Colors\.primary/,
  "admin role color must inherit the official primary token",
);
assert.match(
  colorsSource,
  /officer:\s*\{\s*primary:\s*Colors\.primary/,
  "officer role color must inherit the official primary token",
);
assert.match(
  colorsSource,
  /company:\s*\{\s*primary:\s*"#0891b2"/,
  "company role color must use the official cyan token",
);
assert.doesNotMatch(
  colorsSource,
  /company:\s*\{\s*primary:\s*"#8b5cf6"/,
  "company role color must not use the old purple accent",
);

const themeSource = read("lib/theme-context.tsx");
assert.match(
  themeSource,
  /import Colors,\s*\{\s*roleColors\s*\}/,
  "theme context must source semantic colors from constants/colors.ts",
);
assert.match(
  themeSource,
  /primary:\s*Colors\.primary/,
  "theme colors must expose colors.primary for screens",
);
assert.match(
  themeSource,
  /primaryMuted:/,
  "theme colors must expose a muted primary surface token",
);
assert.match(
  themeSource,
  /surfaceElevated:/,
  "theme colors must expose a professional elevated surface token",
);
assert.doesNotMatch(
  themeSource,
  /"#f0ebfa"|"#8b5cf6"/,
  "theme background must not lean on consumer purple accents",
);

const cardSource = read("components/GlassCard.tsx");
assert.match(
  cardSource,
  /variant\?:/,
  "GlassCard must support semantic variants instead of one decorative style",
);
assert.match(
  cardSource,
  /elevation:/,
  "GlassCard must include Android elevation for a stable professional surface",
);
assert.match(
  cardSource,
  /shadowOpacity:/,
  "GlassCard must include iOS shadow opacity for a stable professional surface",
);

const tsconfigSource = read("tsconfig.json");
assert.match(
  tsconfigSource,
  /"exclude"\s*:\s*\[[\s\S]*"attached_assets"/,
  "mobile typecheck must exclude archived attached_assets snapshots",
);

const officerManagementSource = read("components/OfficerManagementView.tsx");
assert.match(
  officerManagementSource,
  /transport:\s*\{/,
  "OfficerManagementView must cover the transport department from OfficerDepartment",
);
assert.match(
  officerManagementSource,
  /"transport"/,
  "OfficerManagementView department list must include transport",
);

const rolePermissionSource = read("components/RolePermissionView.tsx");
assert.doesNotMatch(
  rolePermissionSource,
  /system\s*===\s*"publicwork"/,
  "RolePermissionView must not compare ModuleGroup.system against the client key publicwork",
);
assert.match(
  rolePermissionSource,
  /system\s*===\s*"mts"/,
  "RolePermissionView must filter MTS module groups by the canonical system key",
);

const legacyConsumerPalette =
  /"#4f46e5"|"#4338ca"|"#6366f1"|"#3730a3"|"#5b21b6"|"#7c3aed"|"#8b5cf6"|"#a78bfa"|"#ede9fe"|"#f5f3ff"|rgba\(79,70,229,|rgba\(67,56,202,|rgba\(99,102,241,|rgba\(55,48,163,|rgba\(91,33,182,|rgba\(124,58,237,|rgba\(139,92,246,|rgba\(167,139,250,/;

for (const file of [...collectSourceFiles("app"), ...collectSourceFiles("components")]) {
  const source = read(file);
  assert.doesNotMatch(
    source,
    legacyConsumerPalette,
    `${file} must not keep the old consumer indigo/purple palette`,
  );
}
