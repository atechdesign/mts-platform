/**
 * prepare-standalone.mjs
 *
 * Copies the public/ folder and .next/static/ into the Next.js standalone
 * output directory so the production server can serve them.
 *
 * Run after `next build` (output: "standalone"):
 *   node artifacts/portal/scripts/prepare-standalone.mjs
 *
 * Called from artifact.toml:
 *   pnpm --filter @workspace/portal run build && node artifacts/portal/scripts/prepare-standalone.mjs
 */

import { cpSync, existsSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Portal root is one directory above scripts/
const portalDir = join(__dirname, "..");
const distDir = process.env.NEXT_DIST_DIR || ".next";
const nextDir = join(portalDir, distDir);
const standaloneDir = join(nextDir, "standalone");

if (!existsSync(standaloneDir)) {
  console.error(`[prepare-standalone] standalone dir not found: ${standaloneDir}`);
  console.error("Did the Next.js build succeed with output: 'standalone'?");
  process.exit(1);
}

// 1. Copy public/ → .next/standalone/public/
const publicSrc = join(portalDir, "public");
const publicDst = join(standaloneDir, "public");
if (existsSync(publicSrc)) {
  cpSync(publicSrc, publicDst, { recursive: true });
  console.log(`[prepare-standalone] Copied public/ → ${publicDst}`);
} else {
  console.log("[prepare-standalone] No public/ directory — skipping.");
}

// 2. Copy .next/static/ → .next/standalone/.next/static/
const staticSrc = join(nextDir, "static");
const staticDst = join(standaloneDir, distDir, "static");
if (existsSync(staticSrc)) {
  cpSync(staticSrc, staticDst, { recursive: true });
  console.log(`[prepare-standalone] Copied .next/static/ → ${staticDst}`);
} else {
  console.error(`[prepare-standalone] .next/static/ not found at ${staticSrc}`);
  process.exit(1);
}

console.log("[prepare-standalone] Done — standalone bundle ready.");
