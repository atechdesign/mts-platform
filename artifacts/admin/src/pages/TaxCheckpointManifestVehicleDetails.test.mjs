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

const taxPage = read("pages/TaxDeclarationPage.tsx");
const checkpointPage = read("pages/CheckpointOfficerPage.tsx");
const vehicleDetails = read("lib/transportManifestVehicleDetails.ts");

assert.match(
  vehicleDetails,
  /buildTaxDeclarationManifestVehicleIndex/,
  "a shared helper should index transport manifests for tax declarations",
);

assert.match(
  vehicleDetails,
  /getTaxDeclarationManifestVehicles/,
  "a shared helper should resolve tax declaration vehicles by manifestId or permitId",
);

assert.match(
  vehicleDetails,
  /getTransportManifestVehicleTypeLabel/,
  "a shared helper should label manifest vehicles as internal or external",
);

assert.match(
  taxPage,
  /fetchTransportManifestViews/,
  "tax declaration page should fetch live transport manifest vehicles",
);

assert.match(
  taxPage,
  /buildTaxDeclarationManifestVehicleIndex/,
  "tax declaration page should build a manifest vehicle index",
);

assert.match(
  taxPage,
  /getTaxDeclarationManifestVehicles\(d,/,
  "tax declaration rows should resolve vehicles from each declaration",
);

assert.match(
  taxPage,
  /t\("ຂໍ້ມູນພາຫະນະຂົນສົ່ງ", "Transport Vehicle Info"\)/,
  "tax declaration table should use the requested transport-vehicle information label",
);

assert.doesNotMatch(
  taxPage,
  /t\("ທະບຽນລົດ \/ ຄົນຂັບ", "Plate \/ Driver"\)/,
  "tax declaration table should not keep the old plate/driver column label",
);

assert.match(
  taxPage,
  /\{vehicleSummary\.count\}\s*(?:\{" "\}\s*)?\{t\("ຄັນ", "vehicles"\)\}/,
  "tax declaration vehicle cell should show only the vehicle count",
);

assert.doesNotMatch(
  taxPage,
  /vehicleSummary\.plates\.slice\(0,\s*2\)\.map/,
  "tax declaration list cell should not preview plate badges",
);

assert.doesNotMatch(
  taxPage,
  /vehicleSummary\.drivers\.slice\(0,\s*2\)\.join/,
  "tax declaration list cell should not preview driver names",
);

assert.match(
  taxPage,
  /data-testid=\{`tax-decl-vehicle-\$\{d\.id\}`\}/,
  "tax declaration rows should expose a stable vehicle cell test id",
);

assert.match(
  taxPage,
  /selectedTaxDeclarationVehicleDetail/,
  "tax declaration page should keep selected vehicle detail state for the modal",
);

assert.match(
  taxPage,
  /openTaxDeclarationVehicleDetail\(d\)/,
  "clicking the vehicle/driver cell should open vehicle details instead of row detail",
);

assert.match(
  taxPage,
  /data-testid="tax-decl-vehicle-detail-modal"/,
  "tax declaration vehicle details should render in a modal",
);

assert.match(
  taxPage,
  /data-testid=\{`button-tax-decl-vehicle-detail-\$\{d\.id\}`\}/,
  "tax declaration vehicle cell should expose a stable detail button",
);

assert.match(
  taxPage,
  /onClick=\{\(e\) => \{\s*e\.stopPropagation\(\);\s*openTaxDeclarationVehicleDetail\(d\);\s*\}\}/,
  "tax declaration vehicle detail click should stop row navigation",
);

assert.match(
  checkpointPage,
  /getTransportManifestVehicleTypeLabel/,
  "checkpoint officer page should show each manifest vehicle type from manifest data",
);

assert.match(
  checkpointPage,
  /lang === "lo"\s*\?\s*"ຂໍ້ມູນພາຫະນະຂົນສົ່ງ"\s*:\s*"Transport Vehicle Info"/,
  "checkpoint officer table should use the requested transport-vehicle information label",
);

assert.doesNotMatch(
  checkpointPage,
  /lang === "lo" \? "ທະບຽນລົດ" : "Plate",\s*lang === "lo" \? "ນ້ຳໜັກ/,
  "checkpoint officer table should not keep the old plate column label",
);

assert.doesNotMatch(
  checkpointPage,
  /lang === "lo" \? "ຊື່ຄົນຂັບ" : "Driver"/,
  "checkpoint officer table should move driver details behind the detail action",
);

assert.match(
  checkpointPage,
  /data-testid=\{`checkpoint-vehicle-\$\{m\.id\}`\}/,
  "checkpoint officer rows should expose a stable vehicle cell test id",
);

assert.match(
  checkpointPage,
  /data-testid=\{`button-checkpoint-vehicle-detail-\$\{m\.id\}`\}/,
  "checkpoint officer vehicle cells should expose a stable detail button",
);

assert.match(
  checkpointPage,
  /data-testid="checkpoint-vehicle-detail-modal"/,
  "checkpoint officer vehicle details should render in a modal",
);

assert.match(
  checkpointPage,
  /selectedCheckpointVehicleDetail/,
  "checkpoint officer page should keep selected vehicle detail state for the modal",
);

assert.match(
  checkpointPage,
  /selectedCheckpointVehicleDetail\.vehicleCompanyName/,
  "checkpoint officer vehicle modal should display the selected truck owner company when available",
);

console.log("Tax/checkpoint manifest vehicle guards passed");
