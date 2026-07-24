import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const pageSource = readFileSync(
  new URL("./TransportManifestPage.tsx", import.meta.url),
  "utf8",
);

assert.match(
  pageSource,
  /\/api\/transport-manifests\/\$\{encodeURIComponent\(id\)\}\/document-bundle/,
  "manifest detail must load the authenticated document bundle",
);

assert.match(
  pageSource,
  /inspectionHistory/,
  "manifest detail must read checkpoint inspection history from the bundle",
);

assert.match(
  pageSource,
  /Checkpoint Inspection History/,
  "manifest detail must render the checkpoint inspection history section",
);

assert.match(
  pageSource,
  /Failed checklist items/,
  "manifest detail must surface failed checklist items for admin review",
);

assert.match(
  pageSource,
  /async function postManifestInspection\(/,
  "manifest detail should have a helper that submits checkpoint inspection results",
);

assert.match(
  pageSource,
  /\/api\/transport-manifests\/\$\{encodeURIComponent\(id\)\}\/inspections/,
  "manifest detail should submit inspections to the real transport manifest inspection endpoint",
);

assert.match(
  pageSource,
  /data-testid="manifest-inspection-form"/,
  "manifest detail should render an in-page checkpoint inspection form",
);

assert.match(
  pageSource,
  /data-testid="button-submit-inspection-pass"/,
  "manifest detail should expose a pass inspection action",
);

assert.match(
  pageSource,
  /data-testid="button-submit-inspection-hold"/,
  "manifest detail should expose a hold inspection action",
);

assert.match(
  pageSource,
  /data-testid="button-submit-inspection-fail"/,
  "manifest detail should expose a fail inspection action",
);

assert.match(
  pageSource,
  /postManifestInspection\(detail\.id/,
  "manifest detail should submit the open manifest id when recording inspection",
);

assert.match(
  pageSource,
  /queryKey:\s*\["\/api\/transport-manifests", detailId, "document-bundle"\]/,
  "manifest detail should refresh the document bundle after an inspection is submitted",
);

assert.match(
  pageSource,
  /status:\s*inspectionFailed \? "rejected" : inspectionPassed \? "completed" : taxPaid \? "active" : "waiting"/,
  "quality inspection workflow should only become active after tax payment is verified",
);
