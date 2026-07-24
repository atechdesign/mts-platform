/**
 * One-off: clear stale cover_image values in portal_news so the landing page
 * falls through to /placeholder-image.jpg until real images are uploaded.
 *
 * Run with: npx tsx --env-file=.env scripts/clear-news-covers.ts
 */
import pg from "pg";

const { Pool } = pg;

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL not set — abort.");
    process.exit(1);
  }
  const pool = new Pool({ connectionString: url });
  const r = await pool.query(
    "UPDATE portal_news SET cover_image = '' RETURNING id",
  );
  console.log("[clear-news-covers] updated", r.rowCount, "rows");
  await pool.end();
}

main().catch((err) => {
  console.error("[clear-news-covers] FAILED:", err);
  process.exit(1);
});
