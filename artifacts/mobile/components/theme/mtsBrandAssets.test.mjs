import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, statSync } from "node:fs";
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

function sha256(relPath) {
  return createHash("sha256").update(readFileSync(path.join(root, relPath))).digest("hex");
}

function assertNativeImage(relPath, expectedSize, minBytes, sourceRelPath) {
  if (!existsSync(path.join(root, relPath))) {
    return;
  }

  const nativeSize = pngSize(relPath);
  const nativeStat = statSync(path.join(root, relPath));
  const sourceStat = statSync(path.join(root, sourceRelPath));

  assert.equal(nativeSize.width, expectedSize, `${relPath} width should be ${expectedSize}px`);
  assert.equal(nativeSize.height, expectedSize, `${relPath} height should be ${expectedSize}px`);
  assert.ok(nativeSize.bytes > minBytes, `${relPath} should contain the full current MTS logo artwork`);
  assert.ok(
    nativeStat.mtimeMs >= sourceStat.mtimeMs - 1000,
    `${relPath} is older than ${sourceRelPath}; regenerate native assets before building`,
  );
}

const expectedSizes = new Map([
  ["assets/images/mts-logo.png", 1024],
  ["assets/images/icon.png", 1024],
  ["assets/images/splash-icon.png", 1024],
  ["assets/images/android-icon-foreground.png", 1024],
  ["assets/images/android-icon-monochrome.png", 1024],
  ["assets/images/favicon.png", 256],
]);

for (const [relPath, expectedSize] of expectedSizes) {
  const size = pngSize(relPath);
  assert.equal(size.width, expectedSize, `${relPath} width should be ${expectedSize}px`);
  assert.equal(size.height, expectedSize, `${relPath} height should be ${expectedSize}px`);
  assert.ok(size.bytes > 10_000, `${relPath} should contain the real MTS logo artwork`);
}

const appConfig = JSON.parse(read("app.json")).expo;
assert.equal(appConfig.icon, "./assets/images/icon.png");
assert.equal(appConfig.splash.image, "./assets/images/splash-icon.png");
assert.equal(appConfig.android.adaptiveIcon.foregroundImage, "./assets/images/android-icon-foreground.png");
assert.equal(appConfig.android.adaptiveIcon.monochromeImage, "./assets/images/android-icon-monochrome.png");
assert.equal(appConfig.web.favicon, "./assets/images/favicon.png");

for (const relPath of [
  "app/(auth)/login.tsx",
  "app/(officer)/index.tsx",
  "components/SplashOverlay.tsx",
]) {
  assert.match(read(relPath), /assets\/images\/(?:mts-logo|splash-icon)\.png/, `${relPath} should render the canonical MTS artwork`);
}

const androidNativeImages = [
  ["android/app/src/main/res/mipmap-mdpi/ic_launcher.webp", 48, 1000, "assets/images/icon.png"],
  ["android/app/src/main/res/mipmap-hdpi/ic_launcher.webp", 72, 1000, "assets/images/icon.png"],
  ["android/app/src/main/res/mipmap-xhdpi/ic_launcher.webp", 96, 1000, "assets/images/icon.png"],
  ["android/app/src/main/res/mipmap-xxhdpi/ic_launcher.webp", 144, 1000, "assets/images/icon.png"],
  ["android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.webp", 192, 1000, "assets/images/icon.png"],
  ["android/app/src/main/res/mipmap-mdpi/ic_launcher_foreground.webp", 108, 1000, "assets/images/android-icon-foreground.png"],
  ["android/app/src/main/res/mipmap-hdpi/ic_launcher_foreground.webp", 162, 1000, "assets/images/android-icon-foreground.png"],
  ["android/app/src/main/res/mipmap-xhdpi/ic_launcher_foreground.webp", 216, 1000, "assets/images/android-icon-foreground.png"],
  ["android/app/src/main/res/mipmap-xxhdpi/ic_launcher_foreground.webp", 324, 1000, "assets/images/android-icon-foreground.png"],
  ["android/app/src/main/res/mipmap-xxxhdpi/ic_launcher_foreground.webp", 432, 1000, "assets/images/android-icon-foreground.png"],
  ["android/app/src/main/res/drawable-mdpi/splashscreen_logo.png", 288, 10000, "assets/images/splash-icon.png"],
  ["android/app/src/main/res/drawable-hdpi/splashscreen_logo.png", 432, 10000, "assets/images/splash-icon.png"],
  ["android/app/src/main/res/drawable-xhdpi/splashscreen_logo.png", 576, 10000, "assets/images/splash-icon.png"],
  ["android/app/src/main/res/drawable-xxhdpi/splashscreen_logo.png", 864, 10000, "assets/images/splash-icon.png"],
  ["android/app/src/main/res/drawable-xxxhdpi/splashscreen_logo.png", 1152, 10000, "assets/images/splash-icon.png"],
];

for (const nativeImage of androidNativeImages) {
  assertNativeImage(...nativeImage);
}

if (existsSync(path.join(root, "ios/MTS/Images.xcassets/AppIcon.appiconset/App-Icon-1024x1024@1x.png"))) {
  assert.equal(
    sha256("ios/MTS/Images.xcassets/AppIcon.appiconset/App-Icon-1024x1024@1x.png"),
    sha256("assets/images/icon.png"),
    "iOS app icon should match the canonical MTS app icon",
  );
}

for (const relPath of [
  "ios/MTS/Images.xcassets/SplashScreenLegacy.imageset/image.png",
  "ios/MTS/Images.xcassets/SplashScreenLegacy.imageset/image@2x.png",
  "ios/MTS/Images.xcassets/SplashScreenLegacy.imageset/image@3x.png",
]) {
  assertNativeImage(relPath, 1348, 10000, "assets/images/splash-icon.png");
}

console.log("MTS mobile brand assets are wired to the canonical logo.");
