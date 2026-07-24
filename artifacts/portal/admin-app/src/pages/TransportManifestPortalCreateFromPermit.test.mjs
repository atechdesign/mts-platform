import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(__dirname, "..");

function read(relativePath) {
  const filePath = join(srcRoot, relativePath);
  assert.ok(existsSync(filePath), `${relativePath} should exist`);
  return readFileSync(filePath, "utf8");
}

const appSource = read("App.tsx");
const manifestListSource = read("pages/TransportManifestPage.tsx");
const manifestCreateSource = read("pages/TransportManifestCreatePage.tsx");
const ePermitSource = read("pages/EPermitPageGov.tsx");

assert.match(
  appSource,
  /path="\/transport-manifest\/create"[\s\S]*?component=\{TransportManifestCreatePage\}[\s\S]*?path="\/transport-manifest"/,
  "portal route table should keep /transport-manifest/create before the list route",
);

assert.match(
  ePermitSource,
  /`\/transport-manifest\/create\?createFromPermit=\$\{encodeURIComponent\(mr\.id\)\}`/,
  "e-permit list should link approved permits into transport manifest creation",
);

assert.match(
  ePermitSource,
  /`\/transport-manifest\/create\?createFromPermit=\$\{encodeURIComponent\(detailPermit\.id\)\}`/,
  "e-permit detail should link the current permit into transport manifest creation",
);

assert.match(
  manifestListSource,
  /const \[location, navigate\] = useLocation\(\)/,
  "transport manifest list should read the current location before redirecting createFromPermit",
);

assert.match(
  manifestListSource,
  /new URLSearchParams\(window\.location\.search\)[\s\S]*?get\("createFromPermit"\)/,
  "transport manifest list should read createFromPermit from the query string",
);

assert.match(
  manifestListSource,
  /navigate\(`\/transport-manifest\/create\?createFromPermit=\$\{encodeURIComponent\(linkedPermitId\)\}`,\s*\{\s*replace:\s*true\s*\}\)/,
  "transport manifest list should forward createFromPermit into the create page",
);

assert.match(
  manifestCreateSource,
  /const \[location, navigate\] = useLocation\(\)/,
  "transport manifest create page should read the current location for query-driven prefill",
);

assert.match(
  manifestCreateSource,
  /const linkedPermitId = useMemo\(/,
  "transport manifest create page should derive a stable linked permit id from the query string",
);

assert.match(
  manifestCreateSource,
  /new URLSearchParams\(window\.location\.search\)[\s\S]*?get\("createFromPermit"\)/,
  "transport manifest create page should parse createFromPermit from the query string",
);

assert.match(
  manifestCreateSource,
  /permits\.find\(\(p\) => p\.id === linkedPermitId\)/,
  "transport manifest create page should only preselect a linked permit after the permit exists in the loaded options",
);

assert.match(
  manifestCreateSource,
  /setPermitId\(linkedPermitId\)/,
  "transport manifest create page should preselect the linked movement permit",
);

assert.match(
  manifestCreateSource,
  /navigate\("\/transport-manifest\/create",\s*\{\s*replace:\s*true\s*\}\)/,
  "transport manifest create page should strip the query after applying the linked permit",
);

assert.match(
  manifestCreateSource,
  /data-testid="transport-manifest-linked-permit"/,
  "transport manifest create page should show that a linked permit was applied",
);

console.log("Transport manifest portal createFromPermit guards passed");
