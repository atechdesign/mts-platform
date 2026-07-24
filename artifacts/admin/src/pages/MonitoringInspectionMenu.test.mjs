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

const route = "/monitoring-inspection";
const menuLabel = "ການຕິດຕາມ ແລະ ກວດກາ";
const pageName = "MonitoringInspectionPage";

const sidebar = read("pages/sections/MinistryOfFinanceDashboardSection.tsx");
const moduleConfig = read("lib/moduleConfig.ts");
const app = read("App.tsx");
const page = read("pages/MonitoringInspectionPage.tsx");

const logisticsBlock = sidebar.match(
  /const logisticsItems: MenuItem\[\] = \[([\s\S]*?)\n  \];/,
);
assert.ok(logisticsBlock, "logisticsItems should parse");

const transportManifestIndex = logisticsBlock[1].indexOf('to: "/transport-manifest"');
const monitoringIndex = logisticsBlock[1].indexOf(`to: "${route}"`);
assert.ok(transportManifestIndex >= 0, "transport manifest menu item should exist");
assert.ok(monitoringIndex >= 0, "monitoring inspection menu item should exist");
assert.ok(
  monitoringIndex > transportManifestIndex,
  "monitoring inspection menu item should be placed after transport manifest",
);
assert.match(
  logisticsBlock[1],
  new RegExp(`\\?\\s*"${menuLabel}"\\s*:\\s*"Monitoring & Inspection"`, "u"),
  "sidebar should use the requested Lao label and concise English label",
);

assert.match(
  moduleConfig,
  new RegExp(`route: "${route}"[\\s\\S]*?nameLao: "${menuLabel}"`),
  "moduleConfig should register the new menu route with the requested Lao label",
);
assert.match(
  moduleConfig,
  new RegExp(`route: "${route}"[\\s\\S]*?moduleId: "logistics"`),
  "new monitoring route should stay inside the logistics permission module",
);

assert.match(
  app,
  new RegExp(`import ${pageName} from "@/pages/${pageName}"`),
  "App.tsx should import the monitoring inspection page",
);
assert.match(
  app,
  new RegExp(`<Route path="${route}" component=\\{${pageName}\\}`),
  "App.tsx should register the monitoring inspection route",
);

for (const mainTabLabel of [
  "ຕິດຕາມບໍລິເວນບໍ່",
  "ຕິດຕາມລະຫວ່າງທາງ",
  "ຕິດຕາມໜ້າດ່ານ",
]) {
  assert.match(page, new RegExp(mainTabLabel, "u"), `page should render main tab: ${mainTabLabel}`);
}

for (const contentLabel of [
  "ຕິດຕາມການຂຸດຄົ້ນດ້ວຍ Drone",
  "ກ້ອງວົງຈອນປິດ",
  "ຄຸ້ມຄອງພາຫະນະ",
  "ຕິດຕາມນ້ຳໜັກ",
  "ຕິດຕາມເສັ້ນທາງການຂົນສົ່ງ",
  "ສູນຄວບຄຸມດ່ານຊັ່ງ WIM",
]) {
  assert.match(page, new RegExp(contentLabel, "u"), `page should render content option: ${contentLabel}`);
}

assert.match(
  page,
  /type MonitoringMainTabId = "mine-area" \| "in-transit" \| "checkpoint";/,
  "page should model the three requested main tabs",
);
assert.match(
  page,
  /type MonitoringContentId = "drone" \| "cctv" \| "vehicle" \| "weight" \| "shipment" \| "wim";/,
  "page should model the requested nested content choices",
);
assert.match(
  page,
  /data-testid="monitoring-tab-rail"/,
  "page should render the monitoring tab rail",
);
assert.match(
  page,
  /data-testid="monitoring-control-bar"/,
  "page should render monitoring controls as a top control bar above the content",
);
assert.match(
  page,
  /data-testid="monitoring-control-bar"[\s\S]*?className="[^"]*\bz-30\b/,
  "monitoring control bar should stack above embedded map surfaces",
);
assert.match(
  page,
  /data-testid="monitoring-main-tab-list"/,
  "main monitoring tabs should live in a horizontal tab list",
);
assert.match(
  page,
  /data-testid="monitoring-tab-rail"[\s\S]*?className="[^"]*rounded-xl[^"]*border[^"]*bg-white[^"]*p-1[^"]*w-fit/,
  "main monitoring tabs should use the same segmented rail chrome as website management",
);
assert.match(
  page,
  /data-\[state=active\]:bg-\[\#4f46e5\][\s\S]*data-\[state=active\]:text-white[\s\S]*data-\[state=active\]:shadow-sm/,
  "active monitoring main tab should use the website management purple filled style",
);
assert.match(
  page,
  /hover:bg-\[\#f8fafc\][\s\S]*hover:text-\[\#1e293b\]/,
  "inactive monitoring main tabs should use the website management subtle hover style",
);
assert.doesNotMatch(
  page,
  /min-w-\[190px\]/,
  "main monitoring tabs should not keep the old wide separated card sizing",
);
assert.match(
  page,
  /data-testid="monitoring-content-tab-list"/,
  "nested content choices should live in a horizontal control row",
);
assert.match(
  page,
  /data-testid=\{`monitoring-main-tab-\$\{tab\.id\}`\}/,
  "page should render stable ids for the three main tabs",
);
assert.match(
  page,
  /data-testid=\{`monitoring-content-option-\$\{option\.id\}`\}/,
  "page should render stable ids for nested content options",
);
assert.match(
  page,
  /data-testid="monitoring-active-content"/,
  "page should render the selected page content inside the monitoring page",
);
assert.match(
  page,
  /data-testid="monitoring-active-content"[\s\S]*?className=\{cn\("[^"]*relative[^"]*z-0[^"]*isolate/,
  "embedded monitoring content should create its own stacking context so Leaflet maps cannot cover the page header",
);
assert.match(
  page,
  /new URLSearchParams\(window\.location\.search\)/,
  "page should read the active tab from the URL query string",
);
assert.match(
  page,
  /searchParams\.set\("tab", nextTabId\)/,
  "page should persist tab clicks to the URL query string",
);
assert.match(
  page,
  /searchParams\.set\("content", nextContentId\)/,
  "page should persist nested content clicks to the URL query string",
);
assert.match(
  page,
  /useState\(readMonitoringSelection\)/,
  "page should keep monitoring tab/content in local state so query-only changes re-render the content",
);
assert.match(
  page,
  /setActiveMainTabId\(nextTabId\)/,
  "main tab clicks should update local active tab state before writing the URL",
);
assert.match(
  page,
  /setActiveContentId\(nextContentId\)/,
  "nested content clicks should update local active content state before writing the URL",
);
assert.match(
  page,
  /window\.addEventListener\("popstate", handlePopState\)/,
  "page should resync local tab/content state when browser back or forward changes the URL",
);
assert.match(
  page,
  /<Tabs\s+value=\{activeMainTabId\}/,
  "page should control the shadcn Tabs value from active state",
);

assert.match(page, /<Tabs\b/, "page should use the shadcn Tabs primitive");
assert.match(page, /<TabsList\b/, "page should render a tabs list");
assert.match(page, /<TabsTrigger\b/, "page should render tab triggers");
assert.match(page, /monitoringTabs\.map\(\(tab\) =>/, "page should render tabs from one config");
for (const importedPage of [
  'import { IoTMonitoringPage } from "@/pages/IoTMonitoringPage"',
  'import { CCTVCenterPage } from "@/pages/CCTVCenterPage"',
  'import DroneMonitoringPage from "@/pages/DroneMonitoringPage"',
  'import FleetManagementPage from "@/pages/FleetManagementPage"',
  'import ShipmentTrackingPage from "@/pages/ShipmentTrackingPage"',
]) {
  assert.match(page, new RegExp(importedPage.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), `page should import embedded content: ${importedPage}`);
}
assert.doesNotMatch(
  page,
  /CheckpointOfficerPage/,
  "monitoring tabs should not import unused checkpoint officer content for the latest three-group spec",
);
assert.match(
  page,
  /const droneContent:[\s\S]*component:\s*DroneMonitoringPage[\s\S]*const cctvContent:[\s\S]*component:\s*CCTVCenterPage[\s\S]*const vehicleContent:[\s\S]*component:\s*FleetManagementPage[\s\S]*const weightContent:[\s\S]*component:\s*IoTMonitoringPage[\s\S]*const shipmentContent:[\s\S]*component:\s*ShipmentTrackingPage[\s\S]*const wimContent:[\s\S]*component:\s*IoTMonitoringPage/,
  "nested content options should map to the real existing page components",
);
assert.match(
  page,
  /id:\s*"mine-area"[\s\S]*content:\s*\[droneContent,\s*cctvContent,\s*vehicleContent,\s*weightContent\][\s\S]*id:\s*"in-transit"[\s\S]*content:\s*\[shipmentContent,\s*wimContent\][\s\S]*id:\s*"checkpoint"[\s\S]*content:\s*\[cctvContent,\s*weightContent\]/,
  "main tabs should include the requested nested content options",
);
assert.match(
  page,
  /const ActiveContent = activeContent\.component;/,
  "selected nested content should choose the page component to render",
);
assert.match(
  page,
  /<ActiveContent \/>/,
  "monitoring page should embed the selected existing page content",
);
assert.match(
  page,
  /contentOnlyClassName/,
  "embedded page wrapper should strip page title/header/subheader chrome",
);
assert.doesNotMatch(
  page,
  /lg:grid-cols-\[360px_minmax\(0,1fr\)\]/,
  "monitoring controls should not use a wide left column that squeezes embedded page content",
);
assert.doesNotMatch(
  page,
  /overflow-hidden rounded-lg border bg-background shadow-sm/,
  "embedded page content should not be wrapped in a clipped bordered card",
);
assert.doesNotMatch(
  page,
  /<Link\s+to=\{activeTab\.route\}/,
  "monitoring page should not be a link-only hub to the selected page",
);
assert.doesNotMatch(
  page,
  /<MonitoringActivePanel\b/,
  "monitoring page should not render the previous summary/action panel",
);
assert.doesNotMatch(
  page,
  /<TabsContent\b/,
  "page should not render all tab panels; only the active embedded page should change",
);

console.log("MonitoringInspectionMenu: all assertions passed");
