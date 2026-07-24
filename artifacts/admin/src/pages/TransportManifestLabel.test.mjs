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

const requestedLaoLabel = "ຕິດຕາມພາຫະນະຂົນສົ່ງ";
const oldSidebarLabel =
  'language === "lo" ? "ອອກໃບກຳກັບການຂົນສົ່ງ" : "Transport Manifest (QR)"';
const oldPageTitle = 'lo("ອອກໃບກຳກັບການຂົນສົ່ງ", "Transport Manifest")';
const oldIdQrColumn = 'lo("ລຫ / QR", "ID / QR")';
const oldWeightColumn =
  'lo("ນ້ຳໜັກ/ຈຳນວນແຮ່ (ໂຕນ)", "Mineral Weight (Ton)")';

const transportManifestPage = read("pages/TransportManifestPage.tsx");
const sidebarSection = read("pages/sections/MinistryOfFinanceDashboardSection.tsx");
const moduleConfig = read("lib/moduleConfig.ts");

assert.match(
  sidebarSection,
  new RegExp(`language === "lo" \\? "${requestedLaoLabel}" : "Transport Manifest \\(QR\\)"`),
  "the /transport-manifest sidebar menu label should use the requested Lao wording",
);

assert.doesNotMatch(
  sidebarSection,
  new RegExp(oldSidebarLabel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  "the sidebar should not keep the old Lao transport-manifest menu label",
);

assert.match(
  moduleConfig,
  new RegExp(`nameLao: "${requestedLaoLabel}"`),
  "moduleConfig should use the requested Lao wording for /transport-manifest",
);

assert.match(
  transportManifestPage,
  new RegExp(`lo\\("${requestedLaoLabel}", "Transport Manifest"\\)`),
  "the /transport-manifest breadcrumb/title should use the requested Lao wording",
);

assert.doesNotMatch(
  transportManifestPage,
  new RegExp(oldPageTitle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  "the page title should not keep the old Lao transport-manifest wording",
);

assert.match(
  transportManifestPage,
  /ຕິດຕາມພາຫະນະຂົນສົ່ງ · ຊັ່ງ WIM · ສະແກນດ່ານ/,
  "the /transport-manifest subtitle should describe vehicle tracking with the requested Lao wording",
);

assert.match(
  transportManifestPage,
  /lo\("ເລກທີ່ຖ້ຽວ", "Trip No\."\)/,
  "the manifest table ID column should be renamed to the requested trip-number wording",
);

assert.doesNotMatch(
  transportManifestPage,
  new RegExp(oldIdQrColumn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  "the manifest table should not keep the old ID / QR column label",
);

assert.match(
  transportManifestPage,
  /formatManifestTripNumber\(/,
  "the manifest table should render the compact trip number formatter instead of the raw manifest id",
);

assert.match(
  transportManifestPage,
  /lo\("ນໍ້າໜັກໂຕນ", "Weight \(Ton\)"\)/,
  "the manifest table weight column should use the requested ton-weight wording",
);

assert.doesNotMatch(
  transportManifestPage,
  new RegExp(oldWeightColumn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")),
  "the manifest table should not keep the old mineral weight / quantity column label",
);

assert.match(
  transportManifestPage,
  /function ManifestWeightFigures\(/,
  "the manifest table should use a dedicated weight figures renderer",
);

assert.match(
  transportManifestPage,
  /lo\("ແຈ້ງ", "Declared"\)/,
  "the manifest table should display declared tonnage",
);

assert.match(
  transportManifestPage,
  /lo\("ຊັ່ງ WIM", "WIM"\)/,
  "the manifest table should display WIM tonnage when available",
);

assert.match(
  transportManifestPage,
  /lo\("ສ່ວນຕ່າງ", "Difference"\)/,
  "the manifest table should display tonnage difference",
);

assert.match(
  transportManifestPage,
  /vehicleSources: ManifestVehicleSource\[\]/,
  "the manifest create form should allow selecting multiple vehicle sources together",
);

assert.match(
  transportManifestPage,
  /vehicleSources: \["own_company"\]/,
  "the manifest create form should default to mining-company vehicles",
);

assert.match(
  transportManifestPage,
  /handleVehicleSourceToggle/,
  "the vehicle source controls should toggle sources instead of replacing one source with another",
);

assert.match(
  transportManifestPage,
  /lo\("ເລືອກໄດ້ພ້ອມກັນ", "Multiple sources allowed"\)/,
  "the vehicle source helper text should explain that both sources can be selected together",
);

assert.match(
  transportManifestPage,
  /data-testid="button-use-previous-transport-vehicles"/,
  "the create form should expose a button for using previously selected transport vehicles as defaults",
);

assert.match(
  transportManifestPage,
  /const ownCompanyVehicles/,
  "the create form should fetch permit-owner vehicles separately",
);

assert.match(
  transportManifestPage,
  /const transportProviderVehicles/,
  "the create form should fetch selected transport-company vehicles separately",
);

assert.match(
  transportManifestPage,
  /getTransportManifestVehicleTypeLabel/,
  "the transport manifest list should reuse the shared internal/external vehicle type label",
);

assert.match(
  transportManifestPage,
  /lo\("ຂໍ້ມູນພາຫະນະຂົນສົ່ງ", "Transport Vehicle Info"\)/,
  "the transport manifest vehicle column should use the requested transport-vehicle information label",
);

assert.doesNotMatch(
  transportManifestPage,
  /lo\("ລົດ & ຄົນຂັບ", "Vehicle & Driver"\)/,
  "the transport manifest list should not keep the old vehicle and driver column label",
);

assert.match(
  transportManifestPage,
  /1\s*(?:\{" "\}\s*)?\{lo\("ຄັນ", "vehicle"\)\}/,
  "the transport manifest vehicle column should show only the one-vehicle count",
);

assert.match(
  transportManifestPage,
  /const vehicleTypeLabel = getTransportManifestVehicleTypeLabel\(\s*m,\s*lang,\s*\)/,
  "each manifest list row should derive the vehicle type label from manifest ownership data",
);

assert.match(
  transportManifestPage,
  /data-testid=\{`transport-manifest-vehicle-\$\{m\.id\}`\}/,
  "the vehicle and driver column should expose a stable test id",
);

assert.match(
  transportManifestPage,
  /data-testid=\{`button-transport-manifest-vehicle-detail-\$\{m\.id\}`\}/,
  "the transport manifest vehicle column should expose a stable detail button",
);

assert.match(
  transportManifestPage,
  /movementDocumentCompany\?: string/,
  "the create-form permit summary card should carry the movement-document company field separately",
);

assert.match(
  transportManifestPage,
  /movementDocumentCompanyTin\?: string/,
  "the create-form permit summary card should carry the movement-document company TIN separately",
);

assert.match(
  transportManifestPage,
  /movementDocumentMineral\?: string/,
  "the create-form permit summary card should carry the movement-document mineral field separately",
);

assert.match(
  transportManifestPage,
  /movementDocumentOriginMine\?: string/,
  "the create-form permit summary card should carry the movement-document origin field separately",
);

assert.match(
  transportManifestPage,
  /selectedPermit\.movementDocumentCompany \|\| selectedPermit\.company \|\| "-"/,
  "the company card should read company data from the movement permit document before form/company fallbacks",
);

assert.match(
  transportManifestPage,
  /selectedPermit\.movementDocumentCompanyTin \|\| selectedPermit\.companyTin \|\| "-"/,
  "the company card should read company TIN from the movement permit document before form/company fallbacks",
);

assert.match(
  transportManifestPage,
  /selectedPermit\.movementDocumentMineral \|\| selectedPermit\.mineral/,
  "the company card should read mineral from the movement permit document before form fallbacks",
);

assert.match(
  transportManifestPage,
  /selectedPermit\.movementDocumentOriginMine \|\| selectedPermit\.originMine \|\| "-"/,
  "the company card should read origin from the movement permit document before form fallbacks",
);

assert.match(
  transportManifestPage,
  /data-testid="input-shipment-round-weight"/,
  "the round shipment weight input should have a stable test id",
);

assert.match(
  transportManifestPage,
  /data-testid="button-split-shipment-round-weight"/,
  "the round shipment weight block should include a split-weight button",
);

assert.match(
  transportManifestPage,
  /lo\("ແບ່ງນ້ຳໜັກໃຫ້ລົດ", "Split to Trucks"\)/,
  "the split-weight button should use the requested Lao wording",
);

assert.match(
  transportManifestPage,
  /const shipmentRoundWeightExceedsPermit/,
  "the form should compute an immediate over-permit state for the round-weight input",
);

assert.match(
  transportManifestPage,
  /data-testid="message-shipment-round-weight-exceeded"/,
  "the round shipment weight block should show an inline over-permit message",
);

assert.match(
  transportManifestPage,
  /lo\(\s*"ນ້ຳໜັກຮອບນີ້ເກີນຍອດທີ່ຂໍໃນໃບເຄື່ອນຍ້າຍ",\s*"Round weight exceeds the requested permit amount",\s*\)/,
  "the inline over-permit message should explain that the round weight exceeds the requested permit amount",
);

assert.ok(
  transportManifestPage.indexOf("data-testid=\"input-shipment-round-weight\"") >
    transportManifestPage.indexOf('lo("ຍອດອະນຸຍາດໃບເຄື່ອນຍ້າຍ", "Permit Allowance")'),
  "the round shipment weight input should be rendered below the permit allowance card",
);

assert.ok(
  transportManifestPage.indexOf("data-testid=\"button-split-shipment-round-weight\"") >
    transportManifestPage.indexOf("data-testid=\"input-shipment-round-weight\""),
  "the split-weight button should sit in the same round-weight block after the input",
);

console.log("Transport manifest Lao label guards passed");
