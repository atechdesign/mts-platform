import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const moduleConfigSource = readFileSync(
  join(__dirname, "../moduleConfig.ts"),
  "utf8",
);

test("moduleConfig keeps WIM role mapped, with the WIM page under monitoring-inspection", () => {
  // Role identity mapping is unchanged.
  assert.match(moduleConfigSource, /"WIM Officer":\s*"wim_officer"/);
  assert.match(moduleConfigSource, /"ພະນັກງານ WIM":\s*"wim_officer"/);
  assert.match(moduleConfigSource, /"wim_officer"/);

  // The WIM page moved out of its own /iot-monitoring control centre and now
  // lives inside /monitoring-inspection (?tab=in-transit&content=wim), so the
  // WIM Officer's module access is logistics and that menu must exist.
  assert.match(moduleConfigSource, /wim_officer:\s*\["logistics"\]/);
  assert.match(moduleConfigSource, /route:\s*"\/monitoring-inspection"/);

  // The old standalone WIM control-center menu must be gone.
  assert.doesNotMatch(moduleConfigSource, /route:\s*"\/iot-monitoring"/);
  assert.doesNotMatch(
    moduleConfigSource,
    /nameLao:\s*"ສູນຄວບຄຸມດ່ານຊັ່ງ WIM"/,
  );
});
