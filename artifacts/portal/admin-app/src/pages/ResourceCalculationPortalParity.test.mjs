import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// AI-269 — company-facing contract checks. The requester locked the portal
// company surface to THREE statuses (plus a rejected terminal). This test guards
// the two hard invariants the backend contract enforces (scope isolation + the
// 3-status collapse) so a future edit can't quietly re-leak the internal
// per-department signature steps the government console shows.

const __dirname = dirname(fileURLToPath(import.meta.url));
const pagesDir = __dirname;
const srcDir = join(pagesDir, "..");
const page = readFileSync(join(pagesDir, "ResourceCalculationPage.tsx"), "utf8");
const app = readFileSync(join(srcDir, "App.tsx"), "utf8");

assert.match(
  page,
  /ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່ທາດ/,
  "company resource-calculation should keep the movement-tracking shell copy",
);

// 1. Scope isolation — reads the collapsed company endpoint, never passes a
//    companyId param (backend derives scope from mts_auth).
assert.match(
  page,
  /\/api\/resource-calculations\?scope=company/,
  "company view must call the scoped company endpoint",
);
assert.doesNotMatch(
  page,
  /companyId=|set\(\s*["']companyId["']/,
  "company view must NOT pass companyId from the client — scope comes from auth",
);

// 2. Exactly the 3 company statuses (+ rejected terminal) with the locked Lao
//    labels, and none of the internal per-department signing statuses.
for (const status of [
  "awaiting_calculation",
  "pending_payment",
  "issued",
  "rejected",
]) {
  assert.match(
    page,
    new RegExp(status),
    `company view must expose the ${status} status`,
  );
}
assert.match(page, /ລໍຖ້າຄິດໄລ່ຄ່າຊັບພະຍາກອນ/, "awaiting_calculation label");
assert.match(page, /ລໍຖ້າຊຳລະຄ່າຊັບພະຍາກອນ/, "pending_payment label");
assert.match(
  page,
  /ອອກໃບຢັ້ງຢືນ ແລະ ໜັງສືເຄື່ອນຍ້າຍແລ້ວ/,
  "issued label",
);

for (const leaked of [
  "pending_officer",
  "pending_section_head",
  "pending_director",
  "pending_commitment_approval",
  "pending_permit",
]) {
  assert.doesNotMatch(
    page,
    new RegExp(leaked),
    `company view must NOT leak internal status ${leaked}`,
  );
}

// 3. The pay affordance + QR + the 3-step stepper are present.
assert.match(page, /ສະແກນຈ່າຍ/, "company view must expose the scan-to-pay action");
assert.match(page, /RealQrCode/, "pay flow must render a real QR code");
assert.match(
  page,
  /taxris-payments\/\$\{encodeURIComponent\(token\)\}\/confirm/,
  "pay confirm must hit the backend confirm endpoint (backend gates paid)",
);
assert.match(page, /const STEPS/, "company view must render a 3-step stepper");

// 4. The four company documents surface once issued.
for (const doc of [
  "ໜັງສືຄິດໄລ່",
  "ຫຼັກຖານຊຳລະ TaxRIS",
  "ໃບຢັ້ງຢືນມອບພັນທະ",
  "ໃບຢັ້ງຢືນເຄື່ອນຍ້າຍ",
]) {
  assert.match(page, new RegExp(doc), `issued view must list the ${doc} document`);
}

// Route stays mounted.
assert.match(
  app,
  /path="\/resource-calculation"[\s\S]*component=\{ResourceCalculationPage\}/,
  "portal app must keep the resource-calculation list route mounted",
);

console.log("Resource calculation company-scope parity checks passed");
