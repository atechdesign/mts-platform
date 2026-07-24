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

function assertNear(source, needle, pattern, message) {
  const idx = source.indexOf(needle);
  assert.ok(idx >= 0, `${needle} should exist`);
  const nearby = source.slice(Math.max(0, idx - 400), idx + 400);
  assert.match(nearby, pattern, message);
}

// ── shared registry + resolver ──────────────────────────────────────────────
const registry = read("lib/plateCountries.ts");
for (const code of ["LA", "TH", "VN", "CN", "KH", "MM"]) {
  assert.match(
    registry,
    new RegExp(`code:\\s*"${code}"`),
    `plate country registry should include ${code}`,
  );
}
assert.match(
  registry,
  /export function resolvePlateCountryCode/,
  "registry should export resolvePlateCountryCode",
);
assert.match(
  registry,
  /export function looksLikeLaoPlate/,
  "registry should export the Lao-script heuristic",
);
// explicit code wins over the heuristic (order matters in the resolver)
assert.ok(
  registry.indexOf("getPlateCountry(opts.explicit)") <
    registry.indexOf("looksLikeLaoPlate(opts.plate)"),
  "explicit code must be resolved before the Lao-script heuristic",
);

// ── flag component ──────────────────────────────────────────────────────────
const flag = read("components/PlateCountryFlag.tsx");
assert.match(flag, /export function PlateCountryFlag/, "must export PlateCountryFlag");
assert.match(flag, /export function FleetPlateFlag/, "must export FleetPlateFlag");
assert.match(flag, /viewBox="0 0 30 20"/, "flags should be inline 3:2 SVG (Windows/offline safe)");
assert.doesNotMatch(
  flag,
  /flagcdn\.com|https?:\/\//,
  "flags must not fetch external images",
);
assert.doesNotMatch(
  flag,
  /[\u{1F1E6}-\u{1F1FF}]/u,
  "flags must not use emoji regional-indicator glyphs (they tofu on Windows)",
);

// ── fleet lookup hook ───────────────────────────────────────────────────────
const hook = read("hooks/usePlateCountryLookup.ts");
assert.match(hook, /\/api\/company-vehicles/, "lookup hook should read the cross-company fleet");
assert.match(hook, /plate-country-lookup/, "lookup hook should use a stable, shared query key");

// ── capture: the vehicle form + machinery-tab table ─────────────────────────
const companyDetail = read("pages/CompanyDetailPage.tsx");
assert.match(
  companyDetail,
  /data-testid="select-vehicle-plate-country"/,
  "vehicle form should expose a plate-country selector",
);
assertNear(
  companyDetail,
  "code={vehicle.plateCountry}",
  /PlateCountryFlag/,
  "machinery-tab vehicles table should show the plate-country flag",
);

// ── display: manifest details + per-truck rows + checkpoint ─────────────────
assertNear(
  read("pages/TransportManifestPage.tsx"),
  "{detail.plate}",
  /FleetPlateFlag plate=\{detail\.plate\}/,
  "Manifest details drawer should show the plate-country flag",
);
assertNear(
  read("pages/EPermitPage.tsx"),
  '{vehicle.plate || "—"}',
  /FleetPlateFlag plate=\{vehicle\.plate\}/,
  "e-permit per-truck row should show the plate-country flag",
);
assertNear(
  read("pages/TaxDeclarationPage.tsx"),
  '{vehicle.plate || "—"}',
  /FleetPlateFlag plate=\{vehicle\.plate\}/,
  "tax declaration per-truck row should show the plate-country flag",
);
assertNear(
  read("components/CheckpointInspectionDialog.tsx"),
  "{manifest.plate || \"—\"}",
  /FleetPlateFlag plate=\{manifest\.plate\}/,
  "checkpoint inspection dialog should show the plate-country flag",
);

console.log("Plate country flag guards passed");
