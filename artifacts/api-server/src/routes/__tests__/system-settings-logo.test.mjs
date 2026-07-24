import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const configPath = resolve("data/config_system_settings.json");
const canonicalLogoPath = resolve("../mts-admin-v3/src/assets/mts-logo.png");

const config = JSON.parse(readFileSync(configPath, "utf8"));
const logoBase64 = config.logoBase64;

assert.equal(typeof logoBase64, "string", "system_settings logoBase64 should be a string");
assert.match(
  logoBase64,
  /^data:image\/png;base64,/,
  "system_settings logoBase64 should be a PNG data URL",
);

const configuredLogo = Buffer.from(
  logoBase64.replace(/^data:image\/png;base64,/, ""),
  "base64",
);
const canonicalLogo = readFileSync(canonicalLogoPath);

const hash = (buffer) => createHash("sha256").update(buffer).digest("hex");

assert.equal(
  hash(configuredLogo),
  hash(canonicalLogo),
  "system_settings logoBase64 should match the canonical MTS logo asset",
);

console.log("MTS system settings logo matches canonical brand asset.");
