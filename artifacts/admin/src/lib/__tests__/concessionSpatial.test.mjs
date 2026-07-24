import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import ts from "typescript";

const __dirname = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const sourcePath = join(__dirname, "../concessionSpatial.ts");

assert.ok(existsSync(sourcePath), "concessionSpatial helper should exist");

const { outputText } = ts.transpileModule(readFileSync(sourcePath, "utf8"), {
  compilerOptions: {
    esModuleInterop: true,
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
});

const module = { exports: {} };
const run = new Function("module", "exports", "require", outputText);
run(module, module.exports, require);

const { toLeafletRing, getConcessionSpatialSnapshot } = module.exports;

const geoJsonPolygon = {
  type: "Polygon",
  coordinates: [
    [
      [102.9, 18.9],
      [103.1, 18.9],
      [103.1, 19.1],
      [102.9, 18.9],
    ],
  ],
};

assert.deepEqual(
  toLeafletRing(geoJsonPolygon),
  [
    [18.9, 102.9],
    [18.9, 103.1],
    [19.1, 103.1],
  ],
  "GeoJSON [lng,lat] closed ring should become Leaflet [lat,lng] open ring",
);

const polygonOnly = getConcessionSpatialSnapshot({
  id: 163,
  polygon: geoJsonPolygon,
  latitude: null,
  longitude: null,
});

assert.equal(polygonOnly.hasSpatialData, true);
assert.equal(polygonOnly.hasPolygon, true);
assert.equal(polygonOnly.hasCoordinates, false);
assert.deepEqual(polygonOnly.polygon, toLeafletRing(geoJsonPolygon));
assert.deepEqual(
  polygonOnly.center.map((n) => Number(n.toFixed(6))),
  [18.966667, 103.033333],
  "polygon-only projects should still get a usable map center from polygon centroid",
);

const withPinAndPolygon = getConcessionSpatialSnapshot({
  id: 160,
  polygon: geoJsonPolygon,
  latitude: "18.980806",
  longitude: "102.950917",
});

assert.equal(withPinAndPolygon.hasSpatialData, true);
assert.equal(withPinAndPolygon.hasPolygon, true);
assert.equal(withPinAndPolygon.hasCoordinates, true);
assert.deepEqual(withPinAndPolygon.projectLocation, [18.980806, 102.950917]);
assert.deepEqual(
  withPinAndPolygon.polygon,
  toLeafletRing(geoJsonPolygon),
  "map modal should pass real polygon coordinates instead of an empty ring",
);

const pageSource = readFileSync(
  join(__dirname, "../../pages/ConcessionProjectPage.tsx"),
  "utf8",
);

assert.equal(
  pageSource.includes("coordinates={[]}"),
  false,
  "ConcessionProjectPage map modal must not drop polygon coordinates",
);
assert.match(
  pageSource,
  /getConcessionSpatialSnapshot/,
  "ConcessionProjectPage should use the shared spatial resolver for map modal availability",
);

console.log("Concession spatial helpers passed");
