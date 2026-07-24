/**
 * Backfill synthetic concession boundaries.
 *
 * For every concession project that has real lat/lng coordinates but NO drawn
 * boundary, generate a regular hexagon centred on its point, sized so its area
 * ≈ the declared `concession_area` (hectares), and persist it as GeoJSON into
 * `concession_projects.polygon` ([lng, lat] order, matching the editor + the
 * /api/concessions/:id/polygon store).
 *
 * Safety:
 *   • Skips rows that already have a column polygon (real, drawn in the editor).
 *   • Skips rows whose boundary lives in system_config (`concession_polygon:<id>`)
 *     so real legacy boundaries are never overwritten.
 *   • Skips rows without usable coordinates (nothing to centre on).
 *   • Tags each generated row in `extras.polygon_generated = true` so synthetic
 *     shapes stay distinguishable from real ones and can be reverted with:
 *         UPDATE concession_projects
 *            SET polygon = NULL,
 *                extras  = extras - 'polygon_generated'
 *                                 - 'polygon_generated_at'
 *                                 - 'polygon_generated_from'
 *          WHERE extras->>'polygon_generated' = 'true';
 *   • Idempotent — re-running only fills rows still missing a polygon.
 *
 * Run:
 *   node --import tsx ./scripts/backfill-generated-polygons.ts --dry-run
 *   node --import tsx ./scripts/backfill-generated-polygons.ts
 */
import "dotenv/config";
import { eq, like } from "drizzle-orm";
import {
  db,
  pool,
  hasDatabase,
  concessionProjectsTable,
  systemConfigTable,
} from "../src/db";
import { cache } from "../src/lib/cache";
import { CACHE_TAGS } from "../src/lib/cache-tags";

const DRY_RUN =
  process.argv.includes("--dry-run") || process.env.DRY_RUN === "1";

// --regenerate first clears previously generated polygons (tagged in extras),
// so changing the shape/size and re-running replaces them instead of skipping
// (the normal run is idempotent and leaves existing polygons untouched).
const REGENERATE =
  process.argv.includes("--regenerate") || process.env.REGENERATE === "1";

// Smallest on-map radius (metres) for a generated boundary. Real concession
// areas are often a few hundred metres across — sub-pixel at the country-level
// default zoom — so small parcels are floored to this radius to stay visible.
// Larger concessions keep their real area. Tune with POLY_MIN_RADIUS_M.
const MIN_RADIUS_M = Number(process.env.POLY_MIN_RADIUS_M) || 2000;

const METERS_PER_DEG_LAT = 111_320;

type GeoJsonPolygon = { type: "Polygon"; coordinates: [number, number][][] };

// Deterministic PRNG (mulberry32) seeded per project, so every project gets a
// distinct-but-stable shape — re-running the backfill reproduces it exactly.
function makeRng(seed: number): () => number {
  let a = (seed >>> 0) + 0x9e3779b9;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Irregular blob (GeoJSON [lng, lat]) centred on (lat, lng), sized so its mean
 * radius ≈ that of a circle with area `areaHa` (floored to MIN_RADIUS_M for
 * visibility). Looks like an organic land parcel rather than a regular polygon:
 * 7–11 vertices, each at a jittered radius (0.6–1.4× base) and slightly jittered
 * angle, with a random rotation. Jitter stays below half the angular step so the
 * ring never self-intersects. `seed` makes the shape deterministic per project.
 * Longitude metres-per-degree shrinks with latitude, so lat/lng scale separately.
 */
function buildIrregularPolygon(
  lat: number,
  lng: number,
  areaHa: number,
  seed: number,
): { polygon: GeoJsonPolygon; baseRadiusM: number; vertices: number } {
  const rng = makeRng(seed);
  const areaM2 = areaHa > 0 ? areaHa * 10_000 : 0;
  const areaRadiusM = areaM2 > 0 ? Math.sqrt(areaM2 / Math.PI) : 0; // equal-area circle
  const baseRadiusM = Math.max(areaRadiusM, MIN_RADIUS_M);

  const latRad = (lat * Math.PI) / 180;
  const dLatPerM = 1 / METERS_PER_DEG_LAT;
  const dLngPerM = 1 / (METERS_PER_DEG_LAT * Math.max(Math.cos(latRad), 1e-6));

  const n = 7 + Math.floor(rng() * 5); // 7..11 vertices
  const rotation = rng() * Math.PI * 2;
  const step = (Math.PI * 2) / n;

  const ring: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const angle = rotation + i * step + (rng() - 0.5) * step * 0.5; // ±¼ step
    const radius = baseRadiusM * (0.6 + rng() * 0.8); // 0.6..1.4×
    const vLng = lng + radius * Math.cos(angle) * dLngPerM;
    const vLat = lat + radius * Math.sin(angle) * dLatPerM;
    ring.push([Number(vLng.toFixed(7)), Number(vLat.toFixed(7))]);
  }
  ring.push(ring[0]); // close the ring
  return {
    polygon: { type: "Polygon", coordinates: [ring] },
    baseRadiusM: Math.round(baseRadiusM),
    vertices: n,
  };
}

async function main() {
  if (!hasDatabase) {
    console.error("✗ No DATABASE_URL configured — aborting.");
    process.exit(1);
  }

  // --regenerate: wipe previously generated (tagged) polygons first so a new
  // shape/size replaces them. Only touches rows we generated — real boundaries
  // (id 2 column, ids 1/8/98 system_config) carry no tag and are untouched.
  if (REGENERATE) {
    if (DRY_RUN) {
      const { rows } = await pool.query(
        `SELECT count(*)::int AS n FROM concession_projects WHERE extras->>'polygon_generated' = 'true'`,
      );
      console.log(`[regenerate] would clear ${rows[0]?.n ?? 0} generated polygons`);
    } else {
      const { rowCount } = await pool.query(
        `UPDATE concession_projects
            SET polygon = NULL,
                extras  = extras - 'polygon_generated' - 'polygon_generated_at' - 'polygon_generated_from'
          WHERE extras->>'polygon_generated' = 'true'`,
      );
      console.log(`[regenerate] cleared ${rowCount} generated polygons`);
    }
  }

  // Boundaries that live in system_config — never overwrite these.
  const legacyRows = await db
    .select({ key: systemConfigTable.key })
    .from(systemConfigTable)
    .where(like(systemConfigTable.key, "concession_polygon:%"));
  const legacyIds = new Set(
    legacyRows
      .map((r) => Number(String(r.key).split(":")[1]))
      .filter((n) => Number.isFinite(n)),
  );

  const projects = await db.select().from(concessionProjectsTable);

  let generated = 0;
  let skippedHasPolygon = 0;
  let skippedLegacy = 0;
  let skippedNoCoords = 0;
  const samples: Array<Record<string, unknown>> = [];

  for (const p of projects) {
    if (p.polygon != null) {
      skippedHasPolygon++;
      continue;
    }
    if (legacyIds.has(Number(p.id))) {
      skippedLegacy++;
      continue;
    }
    const lat = p.latitude == null ? NaN : Number(p.latitude);
    const lng = p.longitude == null ? NaN : Number(p.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      skippedNoCoords++;
      continue;
    }

    const areaHa = p.concessionArea == null ? 0 : Number(p.concessionArea) || 0;
    const { polygon, baseRadiusM, vertices } = buildIrregularPolygon(
      lat,
      lng,
      areaHa,
      Number(p.id),
    );
    const priorExtras =
      p.extras && typeof p.extras === "object" && !Array.isArray(p.extras)
        ? (p.extras as Record<string, unknown>)
        : {};
    const nextExtras = {
      ...priorExtras,
      polygon_generated: true,
      polygon_generated_at: new Date().toISOString(),
      polygon_generated_from: {
        lat,
        lng,
        areaHa,
        shape: "irregular",
        baseRadiusM,
        vertices,
      },
    };

    if (!DRY_RUN) {
      await db
        .update(concessionProjectsTable)
        .set({ polygon, extras: nextExtras })
        .where(eq(concessionProjectsTable.id, p.id));
    }

    generated++;
    if (samples.length < 4) {
      samples.push({
        id: p.id,
        company: p.companyName,
        areaHa,
        baseRadiusM,
        vertices,
        firstVertex: polygon.coordinates[0][0],
      });
    }
  }

  if (!DRY_RUN && generated > 0) {
    await cache.invalidate(CACHE_TAGS.CONCESSIONS);
  }

  console.log(
    JSON.stringify(
      {
        mode: DRY_RUN ? "DRY_RUN (no writes)" : "APPLIED",
        totalProjects: projects.length,
        generated,
        skipped: {
          alreadyHasColumnPolygon: skippedHasPolygon,
          legacySystemConfigPolygon: skippedLegacy,
          noCoordinates: skippedNoCoords,
        },
        samples,
      },
      null,
      2,
    ),
  );

  await pool.end();
  process.exit(0);
}

main().catch(async (err) => {
  console.error("✗ backfill failed:", err);
  try {
    await pool.end();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
