// Idempotent migration: create the `revoked_refresh_tokens` table + indexes
// that back the refresh-token revocation list. Safe to re-run.
//
// Run:
//   pnpm exec tsx --env-file=.env scripts/migrate-add-revoked-refresh-tokens.ts

import { sql } from "drizzle-orm";
import { db } from "../src/db";

async function main(): Promise<void> {
  console.log("[migrate] creating revoked_refresh_tokens table...");
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS revoked_refresh_tokens (
      jti TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      revoked_at TIMESTAMP NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMP NOT NULL
    );
  `);
  console.log("[migrate]   table OK");

  console.log("[migrate] creating indexes...");
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS revoked_refresh_tokens_expires_at_idx
      ON revoked_refresh_tokens (expires_at);
  `);
  await db.execute(sql`
    CREATE INDEX IF NOT EXISTS revoked_refresh_tokens_user_id_idx
      ON revoked_refresh_tokens (user_id);
  `);
  console.log("[migrate]   indexes OK");

  console.log("[migrate] ✅ done");
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("[migrate] ❌ failed:", err);
    process.exit(1);
  });
