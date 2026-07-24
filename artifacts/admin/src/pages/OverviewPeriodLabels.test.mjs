import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

const readSource = (relativePath) =>
  readFileSync(join(srcRoot, relativePath), "utf8");

const overview = readSource("pages/OverviewPage.tsx");

const components = [
  {
    name: "GovernmentRevenueSummarySection",
    path: "features/dashboard/components/GovernmentRevenueSummarySection.tsx",
    overviewPattern:
      /<GovernmentRevenueSummarySection[\s\S]*periodLabel=\{periodLabel\}/,
  },
  {
    name: "RevenueSummaryWrapperSection",
    path: "features/dashboard/components/RevenueSummaryWrapperSection.tsx",
    overviewPattern:
      /<RevenueSummaryWrapperSection[\s\S]*periodLabel=\{periodLabel\}/,
  },
  {
    name: "TopObligationPayersChart",
    path: "features/dashboard/components/TopObligationPayersChart.tsx",
    overviewPattern:
      /<TopObligationPayersChart[\s\S]*periodLabel=\{periodLabel\}/,
  },
  {
    name: "SalesSummaryGroup",
    path: "features/dashboard/components/SalesSummaryGroup.tsx",
    overviewPattern: /<SalesSummaryGroup[\s\S]*periodLabel=\{periodLabel\}/,
  },
  {
    name: "SalesCharts",
    path: "features/dashboard/components/SalesCharts.tsx",
    overviewPattern: /<SalesCharts[\s\S]*periodLabel=\{periodLabel\}/,
  },
  {
    name: "TopExportProduct",
    path: "features/dashboard/components/TopExportProduct.tsx",
    overviewPattern: /<TopExportProduct[\s\S]*periodLabel=\{periodLabel\}/,
  },
  {
    name: "TopExporterGroup",
    path: "features/dashboard/components/TopExporterGroup.tsx",
    overviewPattern: /<TopExporterGroup[\s\S]*periodLabel=\{periodLabel\}/,
  },
  {
    name: "MineralsGroup",
    path: "features/dashboard/components/MineralsGroup.tsx",
    overviewPattern: /<MineralsGroup[\s\S]*periodLabel=\{periodLabel\}/,
    forwardsOnly: true,
  },
  {
    name: "ViolationsGroup",
    path: "features/dashboard/components/ViolationsGroup.tsx",
    overviewPattern: /<ViolationsGroup[\s\S]*periodLabel=\{periodLabel\}/,
  },
];

assert.match(
  overview,
  /const periodLabel = formatPeriodLabel\(dateRange, lo\);/,
  "OverviewPage should derive the active period label from the page date filter.",
);

for (const component of components) {
  assert.match(
    overview,
    component.overviewPattern,
    `OverviewPage should pass periodLabel to ${component.name}.`,
  );

  const source = readSource(component.path);
  assert.match(
    source,
    /periodLabel\?: string;/,
    `${component.name} should accept periodLabel as an optional prop.`,
  );
  if (component.forwardsOnly) {
    assert.match(
      source,
      /<MineralMovementCard[\s\S]*periodLabel=\{periodLabel\}/,
      `${component.name} should forward periodLabel to MineralMovementCard.`,
    );
  } else {
    assert.match(
      source,
      /PeriodBadge/,
      `${component.name} should render the shared period badge inside its card UI.`,
    );
    assert.match(
      source,
      /label=\{periodLabel\}/,
      `${component.name} should bind the badge to the current filter period.`,
    );
  }
}

const governmentRevenue = readSource(
  "features/dashboard/components/GovernmentRevenueSummarySection.tsx",
);
const governmentBadgeCount = (
  governmentRevenue.match(/label=\{periodLabel\}/g) ?? []
).length;
assert.ok(
  governmentBadgeCount >= 3,
  "GovernmentRevenueSummarySection should stamp the total card, category cards, and chart cards.",
);

const salesSummary = readSource(
  "features/dashboard/components/SalesSummaryGroup.tsx",
);
assert.match(
  salesSummary,
  /periodLabel=\{periodLabel\}/,
  "SalesSummaryGroup should pass the active period into each trade summary card.",
);

const mineralMovement = readSource(
  "features/dashboard/components/MineralMovementCard.tsx",
);
assert.match(
  mineralMovement,
  /periodLabel\?: string;/,
  "MineralMovementCard should accept the active period from MineralsGroup.",
);
assert.match(
  mineralMovement,
  /PeriodBadge/,
  "MineralMovementCard should render the shared period badge inside its card UI.",
);
assert.match(
  mineralMovement,
  /label=\{periodLabel\}/,
  "MineralMovementCard should bind the badge to the current filter period.",
);
