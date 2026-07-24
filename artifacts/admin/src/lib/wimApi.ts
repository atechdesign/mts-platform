/**
 * WIM (Weigh-In-Motion) API client.
 *
 * JSON goes through the MTS backend proxy at `/api/wim/*` (same-origin,
 * cookie-authed — see mts-api-v3/src/routes/wim.ts). Media (images + video)
 * is loaded straight from the WIM origin via `mediaUrl()` so the 122 GB
 * archive never round-trips through our API — `<img>`/`<video>` tags don't
 * need CORS, so cross-origin loading is fine.
 */

const API_BASE = "/api/wim";

// Direct WIM origin for media only. Overridable per-env; defaults to prod.
const MEDIA_BASE = (
  (import.meta.env.VITE_WIM_MEDIA_BASE as string | undefined) ||
  "https://wim.aidctech.net/api/v1/wim"
).replace(/\/+$/, "");

// ─── Types (mirror mts-api-v3 → wim.aidctech.net DTOs) ──────────────────────

export interface WimSite {
  code: string;
  name: string;
  province: string;
  city: string;
  road: string;
  address: string;
  type: number;
  typeLabel: string;
  ip: string;
  hostOnline: boolean;
}

export interface WimDetection {
  detectCode: string;
  time: string;
  plate: string;
  plateColor: string;
  siteCode: string;
  siteName: string;
  road: string;
  totalWeight: number;
  limitWeight: number;
  overWeight: number;
  overloaded: boolean;
  axles: number;
  axleWeight: string;
  speed: number;
  headImage?: string;
  tailImage?: string;
  bodyImage?: string;
  sideImage?: string;
  fullImage?: string;
  plateImage?: string;
  videoFile?: string;
  sampleFile?: string;
}

export interface WimSummary {
  totalSites: number;
  onlineSites: number;
  totalDetections: number;
  overloadCount: number;
}

export interface WimStatPair {
  total: number;
  overrun: number;
  ratio: number;
}

export interface WimMonthStat {
  label: string;
  total: number;
  overrun: number;
  ratio: number;
}

export interface WimStats {
  day: WimStatPair;
  week: WimStatPair;
  month: WimStatPair;
  year: WimMonthStat[];
}

export interface WimSyncRun {
  Kind: string;
  StartedAt: string;
  FinishedAt: string;
  Fetched: number;
  Inserted: number;
  OK: boolean;
  Err: string;
}

export interface WimSyncStatus {
  enabled: boolean;
  ready?: boolean;
  serverNow?: string;
  lastSyncAt?: string | null;
  newestDetectionAt?: string | null;
  runs?: WimSyncRun[];
  reason?: string;
}

export interface WimDetectionsResponse {
  type?: string;
  total: number;
  overCount: number;
  items: WimDetection[];
}

// ─── Detection type filter ──────────────────────────────────────────────────
// "high" = overloaded only (the warehouse-backed default); "detect" = all.
export type WimDetectionType = "high" | "detect";

export interface WimDetectionQuery {
  type?: WimDetectionType;
  page?: number;
  size?: number;
  plate?: string;
  site?: string;
  from?: string;
  to?: string;
  /** Keep only detections with gross weight ≥ this many kg. Filtered server-side. */
  minWeight?: number;
}

// ─── Fetch helpers ──────────────────────────────────────────────────────────

async function getJSON<T>(path: string): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { credentials: "include" });
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (body?.error) msg = body.error;
    } catch {
      /* ignore */
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

function detectionsQuery(q: WimDetectionQuery): string {
  const params = new URLSearchParams();
  if (q.type) params.set("type", q.type);
  if (q.page) params.set("page", String(q.page));
  if (q.size) params.set("size", String(q.size));
  if (q.plate) params.set("plate", q.plate);
  if (q.site) params.set("site", q.site);
  if (q.from) params.set("from", q.from);
  if (q.to) params.set("to", q.to);
  if (q.minWeight) params.set("minWeight", String(q.minWeight));
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

export const getWimSummary = () => getJSON<WimSummary>("/summary");
export const getWimStats = () => getJSON<WimStats>("/stats");
export const getWimSites = () =>
  getJSON<{ sites: WimSite[] }>("/sites").then((d) => d.sites ?? []);
export const getWimSync = () => getJSON<WimSyncStatus>("/sync");
export const getWimDetections = (q: WimDetectionQuery = {}) =>
  getJSON<WimDetectionsResponse>(`/detections${detectionsQuery(q)}`);

export interface WimMatch {
  matched: boolean;
  detection: WimDetection | null;
}

/**
 * Look up the real WIM weigh-in for a vehicle plate (nearest to `date` if given,
 * else most recent). `matched:false` when the plate never crossed a WIM scale.
 * Backs the "Sync WIM" action on manifests / vehicle tracking / checkpoints.
 */
export const matchWim = (plate: string, date?: string): Promise<WimMatch> => {
  const p = new URLSearchParams({ plate });
  if (date) p.set("date", date);
  return getJSON<WimMatch>(`/match?${p.toString()}`);
};

/** Convert WIM kg → tonnes rounded to 1 decimal (manifests store tonnes). */
export const wimKgToTonnes = (kg: number): number => Math.round((kg / 1000) * 10) / 10;

/** Direct-from-origin URL for a detection image or video (Amond file path). */
export const mediaUrl = (p?: string): string =>
  p ? `${MEDIA_BASE}/image?p=${encodeURIComponent(p)}` : "";

/** Same-origin (authed, proxied) URL for the .xlsx export of a filter. */
export const detectionsExportUrl = (q: WimDetectionQuery = {}): string =>
  `${API_BASE}/detections.xlsx${detectionsQuery(q)}`;

// ─── Small view helpers ─────────────────────────────────────────────────────

export interface DetectionImage {
  key: string;
  path: string;
  labelEn: string;
  labelLo: string;
}

/** All available image angles for a detection, in display order, with labels. */
export const detectionImages = (d: WimDetection): DetectionImage[] => {
  // Vehicle shots first (they make the best lead image); the plate crop — a
  // small ~120px cutout — goes last so it never becomes the main preview.
  const all: Array<{ key: string; path?: string; labelEn: string; labelLo: string }> = [
    { key: "full", path: d.fullImage, labelEn: "Full", labelLo: "ພາບເຕັມ" },
    { key: "head", path: d.headImage, labelEn: "Front", labelLo: "ດ້ານໜ້າ" },
    { key: "side", path: d.sideImage, labelEn: "Side", labelLo: "ດ້ານຂ້າງ" },
    { key: "tail", path: d.tailImage, labelEn: "Rear", labelLo: "ດ້ານຫຼັງ" },
    { key: "body", path: d.bodyImage, labelEn: "Body", labelLo: "ຕົວລົດ" },
    { key: "plate", path: d.plateImage, labelEn: "Plate", labelLo: "ປ້າຍທະບຽນ" },
  ];
  // flatMap narrows `path` to string inside the truthy branch — no cast needed.
  return all.flatMap((img) => (img.path ? [{ ...img, path: img.path }] : []));
};

/**
 * Best single image to feature for a detection — prefer a vehicle shot
 * (front/full/side) over the plate close-up, falling back through what exists.
 */
export const heroImage = (d: WimDetection): string | undefined =>
  d.headImage ||
  d.fullImage ||
  d.sideImage ||
  d.bodyImage ||
  d.tailImage ||
  d.plateImage;

/** Parse Amond's "12798^22319^0^..." axle-weight string into a number[] (kg). */
export const parseAxleWeights = (raw: string): number[] =>
  (raw || "")
    .split("^")
    .map((n) => parseInt(n, 10))
    .filter((n) => Number.isFinite(n) && n > 0);
