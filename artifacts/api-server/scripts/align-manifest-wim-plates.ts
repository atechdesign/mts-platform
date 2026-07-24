/**
 * Align a handful of demo transport manifests to REAL WIM vehicle plates so the
 * WIM ↔ manifest integration shows genuine weigh-in data on `/transport-manifest`.
 *
 * Why: the WIM system only sees trucks that physically cross the NR13S KM228
 * scale. None of the seeded demo manifests use those plates, so a real
 * plate-match returns nothing. This maps a few manifests onto plates that DO
 * exist in the live WIM feed, then pre-fills their weigh-in from the real
 * detection (weight → tonnes, flagged when variance > 5%).
 *
 * Safe + reproducible:
 *   - Idempotent — re-running re-fetches the current real weigh-in and re-applies.
 *   - Prints OLD values before each UPDATE so the change is reversible.
 *   - Only touches the specific manifest ids listed in MAPPING.
 *
 * Run: pnpm tsx --env-file=.env scripts/align-manifest-wim-plates.ts
 */
import { Pool } from "pg";

const WIM_BASE = process.env.WIM_API_BASE || "https://wim.aidctech.net/api/v1/wim";
const VARIANCE_THRESHOLD = 5.0; // % — matches WIM_VARIANCE_THRESHOLD in the UI

// manifest id → real WIM plate + a plausible declared weight (tonnes). Declared
// values are chosen so most land within tolerance and two intentionally flag.
const MAPPING: Array<{ id: string; plate: string; declaredWeight: number }> = [
  { id: "QTM-20260707072805-3cf8f83b", plate: "ບຜ9988", declaredWeight: 17.0 },
  { id: "QTM-20260705161206-22bfd5f1", plate: "ບຄ3255", declaredWeight: 37.5 },
  { id: "QTM-20260705161205-7b3298b6", plate: "ບບ7999", declaredWeight: 33.0 },
  { id: "QTM-20260705055750-b07169bb", plate: "ບກ0231", declaredWeight: 20.0 },
  { id: "QTM-20260705055750-b43db58c", plate: "ບຄ2843", declaredWeight: 23.0 },
  { id: "QTM-20260705055750-2d9043f8", plate: "ບບ1234", declaredWeight: 25.0 },
  { id: "QTM-20260707072805-7f04fd7b", plate: "75H06907", declaredWeight: 26.0 }, // real overload → flagged
  { id: "QTM-20260705161206-f7e01f9f", plate: "ຄຫ3699", declaredWeight: 3.5 },
];

async function realWim(plate: string): Promise<{ totalWeight: number; time: string; site: string } | null> {
  const qs = new URLSearchParams({ type: "detect", plate, size: "1" }).toString();
  const res = await fetch(`${WIM_BASE}/detections?${qs}`);
  if (!res.ok) return null;
  const data = (await res.json()) as { items?: Array<{ totalWeight: number; time: string; siteName: string }> };
  const it = data.items?.[0];
  return it ? { totalWeight: it.totalWeight, time: it.time, site: it.siteName } : null;
}

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL not set");
  const pool = new Pool({ connectionString: url });
  let applied = 0;
  let skipped = 0;
  try {
    for (const m of MAPPING) {
      const wim = await realWim(m.plate);
      if (!wim) {
        console.log(`SKIP  ${m.id} — no live WIM data for plate ${m.plate}`);
        skipped++;
        continue;
      }
      const actual = Math.round((wim.totalWeight / 1000) * 10) / 10; // kg → tonnes
      const pct = m.declaredWeight > 0 ? ((actual - m.declaredWeight) / m.declaredWeight) * 100 : 0;
      const flagged = Math.abs(pct) > VARIANCE_THRESHOLD;
      const status = flagged ? "flagged" : "approved";

      const before = await pool.query(
        "select plate, declared_weight, actual_weight, status from transport_manifests where id = $1",
        [m.id],
      );
      if (before.rowCount === 0) {
        console.log(`SKIP  ${m.id} — manifest not found`);
        skipped++;
        continue;
      }
      const b = before.rows[0];
      const res = await pool.query(
        `update transport_manifests
            set plate = $2, declared_weight = $3, actual_weight = $4, status = $5
          where id = $1`,
        [m.id, m.plate, m.declaredWeight, actual, status],
      );
      applied += res.rowCount ?? 0;
      console.log(
        `OK    ${m.id}\n` +
          `        OLD plate=${b.plate} declared=${b.declared_weight} actual=${b.actual_weight} status=${b.status}\n` +
          `        NEW plate=${m.plate} declared=${m.declaredWeight}T WIM=${actual}T (${pct >= 0 ? "+" : ""}${pct.toFixed(1)}%) status=${status} @ ${wim.site}`,
      );
    }
    console.log(`\nDone. Applied ${applied}, skipped ${skipped}.`);
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
