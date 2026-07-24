import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const sourcePath = join(__dirname, "transportManifestTripNumber.ts");

assert.ok(existsSync(sourcePath), "transportManifestTripNumber helper should exist");

const source = readFileSync(sourcePath, "utf8");

assert.match(
  source,
  /export function formatManifestTripNumber\(/,
  "helper should export formatManifestTripNumber",
);

assert.match(
  source,
  /QTM-\$\{yy\}\$\{mm\}\$\{dd\}-\$\{sequence\}/,
  "helper should emit compact QTM-YYMMDD-0001 style trip numbers",
);

assert.match(
  source,
  /\.padStart\(4, "0"\)/,
  "helper should use a 4-digit daily sequence",
);

assert.match(
  source,
  /toManifestTripDateKey\(/,
  "helper should group daily sequence by the manifest createdAt date",
);

console.log("Transport manifest trip-number formatter source guards passed");
