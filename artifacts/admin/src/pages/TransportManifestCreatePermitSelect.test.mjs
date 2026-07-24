import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const page = readFileSync(join(__dirname, "TransportManifestPage.tsx"), "utf8");

assert.match(
  page,
  /data-testid="select-movement-permit"/,
  "Transport manifest create form should expose the movement permit selector as a select input",
);

assert.match(
  page,
  /<Select[\s\S]*value=\{newForm\.ePermitRef \|\| undefined\}/,
  "Movement permit selection should use the shared Select component with ePermitRef as value",
);

assert.doesNotMatch(
  page,
  /onClick=\{\(\) => setEpermitOpen\(\(v\) => !v\)\}/,
  "Movement permit selection should not use an accordion/toggle button",
);

assert.doesNotMatch(
  page,
  /\{epermitOpen && \(/,
  "Movement permit options should not be hidden behind a custom open panel",
);

assert.match(
  page,
  /useQueries/,
  "Transport manifest create form should fetch checkpoint availability for every selected checkpoint/date group",
);

assert.match(
  page,
  /buildCheckpointQueueAvailabilityRequests\(newForm\.trucks\)/,
  "Transport manifest create form should derive checkpoint availability requests from all truck rows",
);

assert.doesNotMatch(
  page,
  /firstTruckQueueAvailability|firstTruckQueueDate/,
  "Transport manifest create form should not show queue availability for only the first truck",
);

console.log("Transport manifest create source checks passed");
