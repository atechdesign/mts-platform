import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pageSource = readFileSync(join(__dirname, "[token]/page.tsx"), "utf8");
const searchSource = readFileSync(
  join(__dirname, "../../features/landing/components/DocumentVerifySearch.tsx"),
  "utf8",
);

assert.ok(
  pageSource.includes('"manifest"'),
  "verify page should include manifest as a supported docType",
);
assert.ok(
  pageSource.includes('"transport_manifest"'),
  "verify page should include transport_manifest as a supported kind",
);
assert.ok(
  pageSource.includes("function ManifestBody"),
  "verify page should render a manifest-specific body",
);
assert.ok(
  pageSource.includes('docType === "manifest"'),
  "ValidDocument should route manifest results to ManifestBody",
);
assert.ok(
  searchSource.includes("QTM-2026-001"),
  "landing document search placeholder should include a transport manifest example",
);
assert.equal(
  pageSource.includes("inspectionHistory"),
  false,
  "public verify page must not render authenticated inspection history",
);
