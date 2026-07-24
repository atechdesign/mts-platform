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

const shell = read("components/WorkflowAdminPageShell.tsx");
const staffPage = read("pages/StaffManagementPage.tsx");

assert.match(
  staffPage,
  /className="flex flex-col gap-3 p-3 sm:p-6"/,
  "staff-management should remain the content-width reference for workflow admin pages",
);

assert.match(
  shell,
  /bg-\[#f8faff\][\s\S]*dark:bg-\[#0f111a\][\s\S]*pt-\[64px\]/,
  "workflow shell should use the same admin page background and fixed-header offset",
);
assert.match(
  shell,
  /"flex flex-col gap-3 p-3 sm:p-6"/,
  "workflow shell content should use the same full-width spacing wrapper as staff-management",
);
assert.doesNotMatch(
  shell,
  /maxWidth = "max-w-(?:6xl|7xl)"/,
  "workflow shell should not constrain content width narrower than staff-management",
);
assert.match(
  shell,
  /toolbar\?: React\.ReactNode/,
  "workflow shell should support the refresh/action toolbar used by workflow pages",
);

const workflowPages = [
  "pages/AnnualPlanReviewPage.tsx",
  "pages/QualityInspectionReviewPage.tsx",
  "pages/QualityInspectionExecutionPage.tsx",
  "pages/TransportMovementReviewPage.tsx",
  "pages/Flow05MonitoringPage.tsx",
  "pages/Flow06CheckpointClearancePage.tsx",
  "pages/WorkflowV2OpsPage.tsx",
  "pages/WorkflowV2ReadinessPage.tsx",
];

for (const relPath of workflowPages) {
  const page = read(relPath);
  assert.match(
    page,
    /import \{ WorkflowAdminPageShell \} from "@\/components\/WorkflowAdminPageShell";/,
    `${relPath} should import the shared workflow page shell`,
  );
  assert.match(
    page,
    /<WorkflowAdminPageShell[\s\S]*title=/,
    `${relPath} should render inside WorkflowAdminPageShell with a title`,
  );
  assert.doesNotMatch(
    page,
    /maxWidth="max-w-(?:6xl|7xl)"/,
    `${relPath} should not override the shared shell to a constrained max width`,
  );
  assert.doesNotMatch(
    page,
    /<div className="pt-\[64px\] (?:p-4 md:p-6 space-y-6|px-6 pb-10 max-w-5xl mx-auto)">/,
    `${relPath} should not keep the old standalone workflow wrapper`,
  );
}

console.log("workflow admin page shell guards passed");
