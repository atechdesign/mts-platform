/**
 * start-standalone.mjs
 *
 * Launches the Next.js standalone production server.
 *
 * Run command from artifact.toml:
 *   node artifacts/portal/scripts/start-standalone.mjs
 *
 * The standalone server.js must be present at:
 *   artifacts/portal/.next/standalone/server.js
 */

import { join, dirname } from "path";
import { fileURLToPath } from "url";
import { existsSync } from "fs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const portalDir = join(__dirname, "..");
const distDir = process.env.NEXT_DIST_DIR || ".next";
const standaloneDir = join(portalDir, distDir, "standalone");
const serverEntry = join(standaloneDir, "server.js");

if (!existsSync(serverEntry)) {
  console.error(`[start-standalone] Cannot find ${serverEntry}`);
  console.error("Run the build first: pnpm --filter @workspace/portal run build");
  process.exit(1);
}

// Next.js standalone server reads PORT and HOSTNAME from the environment.
// The artifact.toml run.env already sets PORT=25265; we default here as
// a fallback and bind to 0.0.0.0 so the container proxy can reach it.
process.env.PORT = process.env.PORT || "25265";
process.env.HOSTNAME = "0.0.0.0";

// The standalone server.js uses __dirname-relative paths internally, so
// we must cd into its directory before importing it.
process.chdir(standaloneDir);

console.log(
  `[start-standalone] Starting portal on port ${process.env.PORT} (0.0.0.0)`,
);

await import(serverEntry);
