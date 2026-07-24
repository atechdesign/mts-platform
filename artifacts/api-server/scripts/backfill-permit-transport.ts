/**
 * Backfill origin/destination on existing permit_requests rows from the route
 * captured on their linked calculation (transport_prefill + dedicated columns).
 *
 * Idempotent and non-destructive: only fills fields that are currently empty;
 * never overwrites an existing value. Plate/driver are not touched (a sales
 * notice does not carry them).
 *
 * Run:  tsx --env-file=.env scripts/backfill-permit-transport.ts [--dry-run]
 */
import { pool } from "../src/db";
import { deriveTransportFromCalc } from "../src/routes/permits-transport";

async function main() {
  const dryRun = process.argv.includes("--dry-run");

  // permit rows with an empty route, joined to their calculation (the `#`
  // prefix is stripped on both sides to match the route's candidate logic).
  const { rows } = await pool.query(
    `SELECT p.id                AS permit_id,
            p.origin            AS permit_origin,
            p.destination       AS permit_destination,
            c.id                AS calc_id,
            c.transport_prefill,
            c.origin_village,
            c.origin_district,
            c.origin_province,
            c.destination_country,
            c.export_checkpoint
       FROM permit_requests p
       JOIN calculations c
         ON replace(p.calculation_id, '#', '') = replace(c.id, '#', '')
      WHERE btrim(coalesce(p.origin, '')) = ''
         OR btrim(coalesce(p.destination, '')) = ''`,
  );

  let updated = 0;
  for (const row of rows) {
    const derived = deriveTransportFromCalc(row);
    const curOrigin = String(row.permit_origin ?? "").trim();
    const curDestination = String(row.permit_destination ?? "").trim();
    const newOrigin = curOrigin || derived.origin;
    const newDestination = curDestination || derived.destination;

    if (newOrigin === curOrigin && newDestination === curDestination) {
      continue; // calculation had no route data to fill — skip
    }

    console.log(
      `permit ${row.permit_id} ← calc ${row.calc_id}: ` +
        `origin="${newOrigin}", destination="${newDestination}"`,
    );
    if (!dryRun) {
      await pool.query(
        `UPDATE permit_requests SET origin = $2, destination = $3 WHERE id = $1`,
        [row.permit_id, newOrigin, newDestination],
      );
    }
    updated++;
  }

  console.log(
    `${dryRun ? "[dry-run] would update" : "updated"} ${updated} permit(s) ` +
      `of ${rows.length} candidate(s).`,
  );
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
