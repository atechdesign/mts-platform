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

function assertNear(source, needle, pattern, message) {
  const idx = source.indexOf(needle);
  assert.ok(idx >= 0, `${needle} should exist`);
  const nearby = source.slice(Math.max(0, idx - 700), idx + 300);
  assert.match(nearby, pattern, message);
}

const helper = read("lib/vehiclePlateText.ts");
const taxDeclarationPage = read("pages/TaxDeclarationPage.tsx");
const ePermitPage = read("pages/EPermitPage.tsx");
const checkpointOfficerPage = read("pages/CheckpointOfficerPage.tsx");
const checkpointHistory = read("components/CheckpointInspectionHistory.tsx");
const companyLedgerPage = read("pages/CompanyLedgerDetailPage.tsx");
const resourceCalculationDetailPage = read(
  "pages/ResourceCalculationDetailPage.tsx",
);
const iotMonitoringPage = read("pages/IoTMonitoringPage.tsx");

assert.match(
  helper,
  /vehiclePlateTextClassName\s*=\s*"font-\['Noto_Sans_Lao','Inter',sans-serif\]"/,
  "vehicle plate text should use the same Noto Sans Lao stack as the admin UI",
);

[
  taxDeclarationPage,
  ePermitPage,
  checkpointOfficerPage,
  checkpointHistory,
  companyLedgerPage,
  resourceCalculationDetailPage,
  iotMonitoringPage,
].forEach((source) => {
  assert.match(
    source,
    /vehiclePlateTextClassName/,
    "plate renderers should use the shared Noto Sans Lao vehicle plate class",
  );
});

assertNear(
  taxDeclarationPage,
  '{vehicle.plate || "—"}',
  /vehiclePlateTextClassName/,
  "tax declaration vehicle modal plate badge should use Noto Sans Lao",
);

assertNear(
  ePermitPage,
  '{vehicle.plate || "—"}',
  /vehiclePlateTextClassName/,
  "e-permit vehicle modal plate badge should use Noto Sans Lao",
);

assertNear(
  checkpointOfficerPage,
  'value: selectedCheckpointVehicleDetail.plate || "—"',
  /textClassName:\s*vehiclePlateTextClassName/,
  "checkpoint vehicle detail plate value should use Noto Sans Lao",
);

assertNear(
  checkpointHistory,
  '{insp.plate_seen || insp.plate_expected || "—"}',
  /vehiclePlateTextClassName/,
  "checkpoint inspection history plate column should use Noto Sans Lao",
);

assertNear(
  companyLedgerPage,
  '{m.plate || "—"}',
  /vehiclePlateTextClassName/,
  "company ledger manifest plate should use Noto Sans Lao",
);

assertNear(
  companyLedgerPage,
  '{tx.truckPlate || "—"}',
  /vehiclePlateTextClassName/,
  "company ledger truck plate snapshot should use Noto Sans Lao",
);

assertNear(
  resourceCalculationDetailPage,
  "value={permitForm.plate}",
  /vehiclePlateTextClassName/,
  "resource calculation truck plate input should use Noto Sans Lao",
);

assertNear(
  iotMonitoringPage,
  "{d.plate}",
  /vehiclePlateTextClassName/,
  "IoT monitoring detection table plate should use Noto Sans Lao",
);

assertNear(
  iotMonitoringPage,
  "{detection.plate}",
  /vehiclePlateTextClassName/,
  "IoT monitoring detection dialog plate should use Noto Sans Lao",
);

console.log("Vehicle plate font guards passed");
