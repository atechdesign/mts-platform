import { Router, type IRouter } from "express";
import ExcelJS from "exceljs";
import { requireAuth } from "../middlewares/require-auth";
import { logger } from "../lib/logger";
import { cache } from "../lib/cache";

/**
 * WIM (Weigh-In-Motion) proxy
 * ───────────────────────────
 * Thin, read-only proxy in front of the standalone WIM dashboard service
 * (https://wim.aidctech.net — Go/Gin, pulls per-vehicle overload detections
 * from the Amond vendor system and archives images/videos locally). That
 * service is public + CORS `*`, but the MTS admin fetches everything through
 * `/api/*` (same-origin, cookie-authed), so we re-expose the JSON endpoints
 * here under `/api/wim/*`.
 *
 *   GET /api/wim/summary      — site + detection + overload totals
 *   GET /api/wim/stats        — day / week / month / year aggregates
 *   GET /api/wim/sites        — checkpoint list + online state
 *   GET /api/wim/sync         — warehouse freshness / recent ingest runs
 *   GET /api/wim/detections   — paginated detections (?type,page,size,plate,site,from,to)
 *   GET /api/wim/detections.xlsx — Excel export of the current filter
 *
 * Media (images + video) is intentionally NOT proxied: those bytes (a 122 GB
 * archive) are loaded straight from the WIM origin by the browser via
 * `<img>`/`<video>` tags to avoid pushing every frame through this API. See
 * `mediaUrl()` in the admin's wimApi.ts.
 *
 * Auth: requireAuth on every route — the WIM page is admin/officer-only, and
 * proxying through here adds no new anonymous surface.
 */

const router: IRouter = Router();

// Upstream base, overridable per-environment. Trailing slash is trimmed so we
// can join paths without doubling up.
const WIM_BASE = (
  process.env.WIM_API_BASE || "https://wim.aidctech.net/api/v1/wim"
).replace(/\/+$/, "");

const UPSTREAM_TIMEOUT_MS = 20_000;

// Query params we forward to the upstream detections endpoint. Anything else is
// dropped so we never smuggle unexpected input into the vendor service.
const DETECTION_PARAMS = ["type", "page", "size", "plate", "site", "from", "to"] as const;

function pickQuery(query: Record<string, unknown>, allowed: readonly string[]): string {
  const params = new URLSearchParams();
  for (const key of allowed) {
    const value = query[key];
    if (typeof value === "string" && value !== "") params.set(key, value);
  }
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

/** GET the upstream path and relay its JSON + status, with a hard timeout. */
async function proxyJson(res: import("express").Response, path: string): Promise<void> {
  const url = `${WIM_BASE}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const upstream = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    const body = await upstream.text();
    res
      .status(upstream.status)
      .type(upstream.headers.get("content-type") || "application/json")
      .send(body);
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    logger.error({ err, url }, "WIM proxy upstream failed");
    res
      .status(aborted ? 504 : 502)
      .json({ error: aborted ? "WIM service timed out" : "WIM service unavailable" });
  } finally {
    clearTimeout(timer);
  }
}

/** Fetch an upstream WIM path and return parsed JSON (throws on non-2xx/timeout). */
async function fetchUpstreamJson<T = any>(path: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const upstream = await fetch(`${WIM_BASE}${path}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!upstream.ok) throw new Error(`upstream ${upstream.status}`);
    return (await upstream.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

// ─── Gross-weight filter (backend-side) ──────────────────────────────────────
// The upstream vendor has no min-weight parameter, but it will return the full
// result set in one shot. So when the client asks for `minWeight` we fetch the
// server-filtered set once (cached), keep only rows at/above the threshold, and
// paginate here — the client stays light and the total count stays correct.
const WEIGHT_FILTER_TIMEOUT_MS = 45_000; // full set is ~70 MB; give it headroom
const WEIGHT_FILTER_MAX_ROWS = 200_000; // safety ceiling on the upstream page size
const WEIGHT_FILTER_TTL_S = 120; // detections are append-only → short cache is fine
// Everything except page/size is pushed upstream; we need the whole set to filter.
const WEIGHT_UPSTREAM_PARAMS = ["type", "plate", "site", "from", "to"] as const;

interface FilteredDetections {
  items: any[];
  total: number;
  overCount: number;
}

/** Fetch the full server-filtered set from upstream and keep rows ≥ minWeight. */
async function fetchWeightFiltered(
  query: Record<string, unknown>,
  minWeight: number,
): Promise<FilteredDetections> {
  const upstreamQs = pickQuery(query, WEIGHT_UPSTREAM_PARAMS);
  const sep = upstreamQs ? "&" : "?";
  const path = `/detections${upstreamQs}${sep}size=${WEIGHT_FILTER_MAX_ROWS}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), WEIGHT_FILTER_TIMEOUT_MS);
  try {
    const upstream = await fetch(`${WIM_BASE}${path}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    if (!upstream.ok) throw new Error(`upstream ${upstream.status}`);
    const data = (await upstream.json()) as { items?: any[] };
    const all = Array.isArray(data.items) ? data.items : [];
    const items = all.filter((d) => Number(d?.totalWeight) >= minWeight);
    const overCount = items.reduce((n, d) => (d?.overloaded ? n + 1 : n), 0);
    return { items, total: items.length, overCount };
  } finally {
    clearTimeout(timer);
  }
}

/** Parse a positive integer `minWeight` from the query, or null when absent/invalid. */
function parseMinWeight(query: Record<string, unknown>): number | null {
  const n = Number.parseInt(String(query.minWeight ?? ""), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** Cache key for a weight-filtered fetch — page/size excluded (they slice the result). */
function weightCacheKey(query: Record<string, unknown>, minWeight: number): string {
  return `wim:detections:min:${cache.hashKey({
    minWeight,
    type: query.type ?? "",
    plate: query.plate ?? "",
    site: query.site ?? "",
    from: query.from ?? "",
    to: query.to ?? "",
  })}`;
}

router.use(requireAuth);

router.get("/wim/summary", (_req, res) => proxyJson(res, "/summary"));
router.get("/wim/stats", (_req, res) => proxyJson(res, "/stats"));
router.get("/wim/sites", (_req, res) => proxyJson(res, "/sites"));
router.get("/wim/sync", (_req, res) => proxyJson(res, "/sync"));

router.get("/wim/detections", async (req, res) => {
  const query = req.query as Record<string, unknown>;
  const minWeight = parseMinWeight(query);
  // No weight filter → thin passthrough; the vendor paginates for us.
  if (minWeight === null) {
    await proxyJson(res, `/detections${pickQuery(query, DETECTION_PARAMS)}`);
    return;
  }
  // Weight filter → fetch (cached) full set, filter, paginate here.
  const page = Math.max(1, Number.parseInt(String(query.page ?? "1"), 10) || 1);
  const size = Math.min(500, Math.max(1, Number.parseInt(String(query.size ?? "25"), 10) || 25));
  try {
    const filtered = await cache.getOrSet(
      weightCacheKey(query, minWeight),
      () => fetchWeightFiltered(query, minWeight),
      { ttl: WEIGHT_FILTER_TTL_S, tags: ["wim"] },
    );
    const start = (page - 1) * size;
    res.json({
      type: (query.type as string) || "detect",
      total: filtered.total,
      overCount: filtered.overCount,
      items: filtered.items.slice(start, start + size),
    });
  } catch (err) {
    const aborted = err instanceof Error && err.name === "AbortError";
    logger.error({ err, minWeight }, "WIM weight-filtered detections failed");
    res
      .status(aborted ? 504 : 502)
      .json({ error: aborted ? "WIM service timed out" : "WIM service unavailable" });
  }
});

// Match a single vehicle plate against the WIM detection history so other MTS
// screens (transport manifests, vehicle tracking, checkpoints) can show the real
// weigh-in for a truck. Returns the best detection — nearest to ?date= if given,
// else the most recent. { matched:false } when the plate never crossed a WIM scale.
router.get("/wim/match", async (req, res) => {
  const plate = String((req.query.plate as string) || "").trim();
  if (!plate) {
    res.status(400).json({ error: "plate required" });
    return;
  }
  const date = String((req.query.date as string) || "").trim();
  // Wide window so a truck's earlier crossing still matches (WIM history starts 2026).
  const from = "2026-01-01 00:00:00";
  const to = `${new Date().toISOString().slice(0, 10)} 23:59:59`;
  const qs = new URLSearchParams({ type: "detect", plate, from, to, size: "100" }).toString();
  try {
    const data = await fetchUpstreamJson<{ items?: any[] }>(`/detections?${qs}`);
    const items = Array.isArray(data.items) ? data.items : [];
    if (items.length === 0) {
      res.json({ matched: false, detection: null });
      return;
    }
    // Upstream returns newest-first; pick nearest to the requested date if any.
    let best = items[0];
    if (date) {
      const target = new Date(date).getTime();
      if (Number.isFinite(target)) {
        best = items.reduce((a, b) => {
          const da = Math.abs(new Date(a.time).getTime() - target);
          const db = Math.abs(new Date(b.time).getTime() - target);
          return db < da ? b : a;
        }, items[0]);
      }
    }
    res.json({ matched: true, detection: best });
  } catch (err) {
    logger.error({ err, plate }, "WIM match failed");
    res.status(502).json({ error: "WIM service unavailable" });
  }
});

// Excel export — stream the binary through so the download stays same-origin.
router.get("/wim/detections.xlsx", async (req, res) => {
  const query = req.query as Record<string, unknown>;
  const minWeight = parseMinWeight(query);
  // Weight filter active → the vendor's xlsx can't honour it, so build the sheet
  // here from the same filtered set the table shows (keeps export == view).
  if (minWeight !== null) {
    try {
      const filtered = await cache.getOrSet(
        weightCacheKey(query, minWeight),
        () => fetchWeightFiltered(query, minWeight),
        { ttl: WEIGHT_FILTER_TTL_S, tags: ["wim"] },
      );
      const rows = filtered.items.map((d) => ({
        Time: d.time,
        Plate: d.plate,
        "Plate color": d.plateColor,
        Site: d.siteName,
        Road: d.road,
        "Weight (kg)": d.totalWeight,
        "Limit (kg)": d.limitWeight,
        "Over (kg)": d.overWeight,
        Overloaded: d.overloaded ? "Y" : "N",
        Axles: d.axles,
        "Speed (km/h)": d.speed,
        "Detect code": d.detectCode,
      }));
      const workbook = new ExcelJS.Workbook();
      const ws = workbook.addWorksheet("WIM detections");
      if (rows.length > 0) {
        ws.columns = Object.keys(rows[0]).map((h) => ({ header: h, key: h, width: 18 }));
        ws.addRows(rows);
      }
      const buf = Buffer.from(await workbook.xlsx.writeBuffer());
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="wim_detections_min${minWeight}.xlsx"`,
      );
      res.status(200).send(buf);
    } catch (err) {
      logger.error({ err, minWeight }, "WIM weight-filtered export failed");
      res.status(502).json({ error: "WIM export unavailable" });
    }
    return;
  }
  const url = `${WIM_BASE}/detections.xlsx${pickQuery(query, DETECTION_PARAMS)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS * 3); // exports are heavier
  try {
    const upstream = await fetch(url, { signal: controller.signal });
    if (!upstream.ok || !upstream.body) {
      res.status(502).json({ error: "WIM export unavailable" });
      return;
    }
    res.status(200);
    res.setHeader(
      "Content-Type",
      upstream.headers.get("content-type") ||
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    res.setHeader(
      "Content-Disposition",
      upstream.headers.get("content-disposition") ||
        `attachment; filename="wim_detections.xlsx"`,
    );
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch (err) {
    logger.error({ err, url }, "WIM export proxy failed");
    res.status(502).json({ error: "WIM export unavailable" });
  } finally {
    clearTimeout(timer);
  }
});

export default router;
