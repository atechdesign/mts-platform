import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

function read(relativePath) {
  const filePath = join(srcRoot, relativePath);
  assert.equal(existsSync(filePath), true, `${relativePath} should exist`);
  return readFileSync(filePath, "utf8");
}

const component = read("components/checkpoint/CompanyCheckpointStatus.tsx");
const manifestPage = read("pages/TransportManifestPage.tsx");
const trackingPage = read("pages/CompanyTrackingPage.tsx");

assert.match(
  component,
  /\/api\/checkpoint-clearances\/company-status\/\$\{encodeURIComponent\(manifestId\)\}/,
  "CompanyCheckpointStatus must call the company-scoped checkpoint status endpoint",
);

assert.match(
  component,
  /canCompanyAct/,
  "CompanyCheckpointStatus must consume the explicit read-only affordance flag",
);

assert.match(
  component,
  /nextInstruction/,
  "CompanyCheckpointStatus must render the safe next instruction",
);

assert.match(
  component,
  /held[\s\S]*export_cleared[\s\S]*export_exited/,
  "CompanyCheckpointStatus must cover held, export-cleared, and export-exited states",
);

assert.doesNotMatch(
  component,
  /apiRequest\("POST"|method:\s*"POST"|acknowledge|resolve|release|override|recordExit|submitInspection/,
  "CompanyCheckpointStatus must stay read-only and avoid mutation controls",
);

assert.match(
  manifestPage,
  /import \{ CompanyCheckpointStatus \} from "@admin\/components\/checkpoint\/CompanyCheckpointStatus"/,
  "TransportManifestPage must import CompanyCheckpointStatus",
);

assert.match(
  manifestPage,
  /<CompanyCheckpointStatus\s+manifestId=\{detail\.id\}/,
  "manifest detail dialog must render the checkpoint status for the selected manifest",
);

assert.match(
  trackingPage,
  /import \{ CompanyCheckpointStatus \} from "@admin\/components\/checkpoint\/CompanyCheckpointStatus"/,
  "CompanyTrackingPage must import CompanyCheckpointStatus",
);

assert.match(
  trackingPage,
  /label:\s*L\("ດ່ານກວດ",\s*"Checkpoint"\)[\s\S]*<CompanyCheckpointStatus\s+manifestId=\{r\.id\}/,
  "CompanyTrackingPage manifest tab must expose read-only checkpoint status per manifest",
);

console.log("Company checkpoint status portal guards passed");
