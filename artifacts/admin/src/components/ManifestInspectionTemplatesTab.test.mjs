import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const componentSource = readFileSync(
  join(__dirname, "ManifestInspectionTemplatesTab.tsx"),
  "utf8",
);
const clientSource = readFileSync(
  join(__dirname, "../lib/transportManifestInspectionTemplates.ts"),
  "utf8",
);
const masterDataSource = readFileSync(
  join(__dirname, "../pages/MasterDataPage.tsx"),
  "utf8",
);

assert.ok(
  clientSource.includes("/api/checkpoint-inspection/templates"),
  "template client should use the checkpoint inspection template API",
);
assert.ok(
  componentSource.includes("checkpoint.template.configure"),
  "template tab should require the checkpoint.template.configure permission key",
);
assert.ok(
  componentSource.includes("ROLE_PERMS_KEY"),
  "template tab should read the role permission-key cache before showing management UI",
);
assert.ok(
  componentSource.includes("addChecklistItem"),
  "template UI should let admins add checklist items",
);
assert.ok(
  componentSource.includes("removeChecklistItem"),
  "template UI should let admins remove checklist items",
);
assert.ok(
  componentSource.includes("moveChecklistItem"),
  "template UI should let admins reorder checklist items",
);
assert.ok(
  masterDataSource.includes("manifestInspectionTemplates"),
  "MasterDataPage should expose the manifestInspectionTemplates tab slug",
);
assert.ok(
  masterDataSource.includes("<ManifestInspectionTemplatesTab"),
  "MasterDataPage should render the manifest checklist template tab",
);
