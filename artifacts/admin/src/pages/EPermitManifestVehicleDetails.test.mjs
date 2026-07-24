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

const ePermitPage = read("pages/EPermitPage.tsx");
const transportManifestHelper = read("lib/transportManifests.ts");
const ePermitVehicleHelper = read("lib/ePermitTransportDetails.ts");

assert.match(
  transportManifestHelper,
  /taxPaymentStatus/,
  "transport manifest helper should expose per-manifest tax payment status",
);

assert.match(
  transportManifestHelper,
  /vehicleCompanyId/,
  "transport manifest helper should expose the selected vehicle owner's company id",
);

assert.match(
  ePermitVehicleHelper,
  /buildEPermitManifestVehicleIndex/,
  "e-permit should have a helper that groups transport manifests by e-permit id",
);

assert.match(
  ePermitVehicleHelper,
  /getEPermitVehicleSummary/,
  "e-permit should have a helper that prefers manifest vehicles for the table summary",
);

assert.match(
  ePermitVehicleHelper,
  /getEPermitManifestVehicleTypeLabel/,
  "e-permit should label manifest vehicles as internal or external",
);

assert.match(
  ePermitVehicleHelper,
  /getEPermitManifestTaxPaymentLabel/,
  "e-permit should label whether each manifest vehicle has paid tax",
);

assert.doesNotMatch(
  ePermitVehicleHelper,
  /\?\? text\([^)]*\) \|\|/,
  "e-permit manifest helper should not mix ?? and || without explicit parentheses",
);

assert.match(
  ePermitPage,
  /fetchTransportManifestViews/,
  "e-permit page should fetch the same transport manifest data used by /transport-manifest",
);

assert.match(
  ePermitPage,
  /manifestVehiclesByPermitId/,
  "e-permit page should build a manifest-vehicles-by-permit index",
);

assert.match(
  ePermitPage,
  /getEPermitVehicleSummary\(\s*mr,\s*manifestVehiclesByPermitId\.get\(mr\.id\) \?\? \[\],?\s*\)/,
  "the vehicle/driver table column should render the manifest-derived summary for each permit",
);

assert.match(
  ePermitPage,
  /ຂໍ້ມູນພາຫະນະຂົນສົ່ງ/,
  "the e-permit vehicle column should use the requested transport-vehicle information label",
);

assert.doesNotMatch(
  ePermitPage,
  /ທະບຽນລົດ \/ ຄົນຂັບ/,
  "the e-permit list should not keep the old plate/driver column label",
);

assert.match(
  ePermitPage,
  /\{formatNumber\(vehicleSummary\.count\)\}\s*(?:\{" "\}\s*)?\{lang === "lo" \? "ຄັນ" : "vehicles"\}/,
  "the e-permit vehicle column should show only the vehicle count in the list cell",
);

assert.doesNotMatch(
  ePermitPage,
  /vehicleSummary\.plates\.slice\(0,\s*2\)\.map/,
  "the e-permit list cell should not preview plate badges after moving details behind the detail action",
);

assert.doesNotMatch(
  ePermitPage,
  /vehicleSummary\.drivers\.slice\(0,\s*2\)\.join/,
  "the e-permit list cell should not preview driver names after moving details behind the detail action",
);

assert.match(
  ePermitPage,
  /data-testid=\{`button-e-permit-vehicle-detail-\$\{mr\.id\}`\}/,
  "the e-permit vehicle column should expose a detail button for the transport vehicle modal",
);

assert.match(
  ePermitPage,
  /data-testid="e-permit-transport-detail-modal"/,
  "clicking the vehicle column on e-permit should open a transport detail modal",
);

assert.match(
  ePermitPage,
  /openMovementDetail\(mr\)/,
  "e-permit row click should open the movement detail view",
);

assert.match(
  ePermitPage,
  /onView=\{\(\) =>\s*openMovementDetail\(mr\)\s*\}/,
  "e-permit row action view should open the movement detail view",
);

assert.match(
  ePermitPage,
  /data-testid=\{`e-permit-vehicle-detail-\$\{mr\.id\}`\}/,
  "the e-permit vehicle/driver cell should expose a stable transport detail target",
);

assert.match(
  ePermitPage,
  /onClick=\{\(e\) => \{\s*e\.stopPropagation\(\);\s*openTransportDetailModal\(mr\);\s*\}\}/,
  "only the e-permit vehicle/driver cell should stop row navigation and open the transport modal",
);

assert.match(
  ePermitPage,
  /ລົດພາຍໃນ/,
  "modal should show the internal vehicle label",
);

assert.match(
  ePermitPage,
  /ລົດຕ່າງປະເທດ/,
  "modal should show the external vehicle label requested by the user",
);

assert.match(
  ePermitPage,
  /ຊຳລະພາສີແລ້ວ/,
  "modal should show paid-tax wording for each vehicle",
);

console.log("E-permit manifest vehicle detail guards passed");
