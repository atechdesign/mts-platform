import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(relPath) {
  return readFileSync(path.join(root, relPath), "utf8");
}

function pngSize(relPath) {
  const filePath = path.join(root, relPath);
  const buffer = readFileSync(filePath);
  assert.equal(buffer.toString("ascii", 1, 4), "PNG", `${relPath} must be a PNG`);
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20),
    bytes: statSync(filePath).size,
  };
}

for (const relPath of [
  "public/mts-logo.png",
  "public/favicon.png",
  "src/assets/icons/mts-logo.png",
  "admin-app/src/assets/mts-logo.png",
  "admin-app/public/mts-logo.png",
  "admin-app/public/favicon.png",
]) {
  const size = pngSize(relPath);
  assert.equal(size.width, size.height, `${relPath} must be square`);
  assert.ok(size.width >= 192, `${relPath} must be large enough for retina displays`);
  assert.ok(size.bytes > 10_000, `${relPath} should contain the real MTS logo artwork`);
}

const publicLogoImport = /import Logo from "@\/assets\/icons\/mts-logo\.png";/;
for (const relPath of [
  "src/features/landing/components/Navbar.tsx",
  "src/features/landing/components/Footer.tsx",
  "src/app/login/page.tsx",
  "src/shared/components/backoffice/BackofficeHeader.tsx",
  "src/shared/components/backoffice/BackofficeSidebar.tsx",
]) {
  assert.match(read(relPath), publicLogoImport, `${relPath} should import the canonical MTS PNG`);
}

const layoutSource = read("src/app/layout.tsx");
assert.match(layoutSource, /href="\/mts-logo\.png"/, "Root layout should use the PNG favicon");
assert.doesNotMatch(layoutSource, /mts-logo\.svg/, "Root layout should not prefer the old SVG logo");

for (const relPath of [
  "src/app/taxris-payment/[token]/page.tsx",
  "src/app/verify/[token]/page.tsx",
]) {
  const source = read(relPath);
  assert.match(source, /src="\/mts-logo\.png"/, `${relPath} should render the canonical MTS PNG`);
  assert.doesNotMatch(source, /mts-logo\.svg/, `${relPath} should not render the old SVG logo`);
}

const manifest = JSON.parse(read("public/site.webmanifest"));
assert.equal(manifest.icons[0].src, "/mts-logo.png", "Web manifest primary icon should be the canonical MTS PNG");

for (const relPath of [
  "admin-app/src/lib/useDynamicLogo.ts",
  "admin-app/src/pages/SystemSettingsPage.tsx",
]) {
  const source = read(relPath);
  assert.match(source, /@admin\/assets\/mts-logo\.png/, `${relPath} should use the canonical admin-app PNG`);
  assert.doesNotMatch(source, /MTS_Logo_01_1772623689895|mts-logo\.svg/, `${relPath} should not use legacy MTS logo assets`);
}

for (const relPath of [
  "admin-app/src/pages/sections/MinistryOfFinanceDashboardSection.tsx",
  "admin-app/src/company/CompanySidebar.tsx",
]) {
  const source = read(relPath);
  assert.match(
    source,
    /w-\[92px\] h-\[92px\] rounded-\[22px\] object-contain/,
    `${relPath} should show the full MTS logo large enough in the expanded sidebar`,
  );
  assert.match(
    source,
    /w-12 h-12 rounded-xl object-contain/,
    `${relPath} should keep the full MTS logo visible in the minimized sidebar`,
  );
}

console.log("MTS portal brand assets are wired to the canonical logo.");
