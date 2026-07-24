import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(relPath) {
  return readFileSync(path.join(root, relPath), "utf8");
}

function pngSize(relPath) {
  const filePath = path.join(root, relPath);
  const buffer = readFileSync(filePath);
  assert.equal(buffer.toString("ascii", 1, 4), "PNG", `${relPath} must be a PNG`);
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    bytes: statSync(filePath).size,
  };
}

for (const relPath of [
  "src/assets/mts-logo.png",
  "public/mts-logo.png",
  "public/favicon.png",
]) {
  const size = pngSize(relPath);
  assert.equal(size.width, size.height, `${relPath} must be square`);
  assert.ok(size.width >= 192, `${relPath} must be large enough for retina displays`);
  assert.ok(size.bytes > 10_000, `${relPath} should contain the real MTS logo artwork`);
}

const dynamicLogoSource = read("src/lib/useDynamicLogo.ts");
assert.match(
  dynamicLogoSource,
  /import mtsLogoPath from "@assets\/mts-logo\.png";/,
  "useDynamicLogo should use the canonical MTS PNG fallback",
);
assert.doesNotMatch(
  dynamicLogoSource,
  /MTS_Logo_01_1772623689895/,
  "useDynamicLogo should not use the legacy 60px logo asset",
);

const settingsSource = read("src/pages/SystemSettingsPage.tsx");
assert.match(
  settingsSource,
  /import mtsLogoPath from "@assets\/mts-logo\.png";/,
  "SystemSettingsPage should preview the canonical MTS PNG fallback",
);

const indexHtml = read("index.html");
assert.match(indexHtml, /href="\/mts-logo\.png"/, "index.html should expose the new MTS logo as the browser icon");

const ministrySidebarSource = read("src/pages/sections/MinistryOfFinanceDashboardSection.tsx");
assert.match(
  ministrySidebarSource,
  /className="w-\[92px\] h-\[92px\] rounded-\[22px\] object-contain"/,
  "expanded admin sidebar should show the full MTS logo large enough to be recognizable",
);
assert.match(
  ministrySidebarSource,
  /className="w-12 h-12 rounded-xl object-contain"/,
  "minimized admin sidebar should keep the full MTS logo visible with object-contain",
);

console.log("MTS admin brand assets are wired to the canonical logo.");
