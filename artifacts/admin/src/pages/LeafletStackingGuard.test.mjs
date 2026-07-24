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

const indexCss = read("index.css");

const leafletConsumers = [
  "pages/DroneMonitoringPage.tsx",
  "pages/CCTVCenterPage.tsx",
  "pages/FleetManagementPage.tsx",
  "pages/CompanyDetailPage.tsx",
  "pages/ConcessionProjectPage.tsx",
  "pages/FieldGpsPage.tsx",
  "pages/FieldMapsPage.tsx",
  "pages/DigitalMapPage.tsx",
  "pages/ConcessionMapPage.tsx",
  "pages/ConcessionProjectDetailPage.tsx",
  "pages/MineMapPage.tsx",
  "pages/TransportRoutesPage.tsx",
  "pages/TransportationTrackingPage.tsx",
  "components/PolygonDrawMap.tsx",
  "components/LocationPickerMap.tsx",
];

for (const relPath of leafletConsumers) {
  const source = read(relPath);
  assert.match(
    source,
    /MapContainer|leaflet|react-leaflet/,
    `${relPath} should remain covered by the global Leaflet stacking guard`,
  );
}

assert.match(
  indexCss,
  /Leaflet panes and controls use high internal z-index values/,
  "global CSS should document why Leaflet needs its own stacking context",
);
assert.match(
  indexCss,
  /\.leaflet-container\s*\{[\s\S]*?position:\s*relative;[\s\S]*?z-index:\s*0;[\s\S]*?isolation:\s*isolate;[\s\S]*?\}/,
  "Leaflet containers should create a low stacking context under sticky admin headers",
);
assert.doesNotMatch(
  indexCss,
  /\.leaflet-container\s*\{[\s\S]*?z-index:\s*(?:[1-9]\d+|auto)\s*;/,
  "Leaflet containers should not be globally raised above sticky page chrome",
);

console.log("LeafletStackingGuard: all assertions passed");
