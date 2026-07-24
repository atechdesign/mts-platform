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

const page = read("pages/TransportManifestPage.tsx");

assert.match(
  page,
  /data-testid="transport-manifest-detail-page"/,
  "transport manifest route detail should render as a full page",
);

assert.match(
  page,
  /\{!detailId && \(\s*<>/,
  "transport manifest list content should be hidden while a detail route is active",
);

assert.match(
  page,
  /closeDetailPage[\s\S]*?<ArrowLeftIcon/,
  "detail page should keep a page-style back action to the manifest list",
);

assert.match(
  page,
  /max-w-\[1280px\][\s\S]*?manifest-tax-workflow/,
  "detail page content should use a wide detail layout and include the tax workflow panel",
);

assert.match(
  page,
  /data-testid="transport-manifest-workflow-rail"/,
  "transport manifest detail should include a right-side workflow rail",
);

assert.match(
  page,
  /lg:grid-cols-\[minmax\(0,1fr\)_380px\]/,
  "detail page should use a resource-calculation-like main + right workflow column layout",
);

assert.match(
  page,
  /buildManifestWorkflowSteps\(/,
  "workflow rail should derive steps from the active manifest, tax declaration, and inspection state",
);

for (const label of [
  "Company loads truck",
  "Manifest approval",
  "Customs tax QR",
  "Company payment",
  "Quality inspection",
  "Arrive / close",
]) {
  assert.match(
    page,
    new RegExp(label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
    `workflow rail should include ${label}`,
  );
}

assert.doesNotMatch(
  page,
  /Detail Dialog/,
  "transport manifest detail should no longer be implemented as a dialog",
);

assert.doesNotMatch(
  page,
  /detailId && detail && \(\s*<div\s+className="fixed inset-0/,
  "transport manifest route detail should not render through a fixed modal overlay",
);

console.log("Transport manifest detail page layout guards passed");
