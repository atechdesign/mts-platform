/**
 * Flow 05 (Task 8.2) — PURE geodesic distance helpers for route-deviation.
 *
 * Distances are in METRES. For route-deviation at checkpoint/highway scale we use
 * a local equirectangular projection about a reference latitude (planar point-to-
 * segment maths on the projected plane) — accurate to well under a metre over the
 * few-km spans that matter here, and fully deterministic (no external geolib).
 *
 * Coordinate conventions:
 *   - a point is { lat, lng } in degrees
 *   - a polyline is an array of [lng, lat] pairs (GeoJSON order)
 */

const M_PER_DEG_LAT = 111_320; // metres per degree of latitude (mean)

export interface GeoPoint {
  lat: number;
  lng: number;
}

function toRad(d: number): number {
  return (d * Math.PI) / 180;
}

/** Great-circle distance between two points, in metres (haversine). */
export function haversineMeters(a: GeoPoint, b: GeoPoint): number {
  const R = 6_371_000;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Project a point to local metres about a reference latitude. */
function project(p: GeoPoint, refLat: number): { x: number; y: number } {
  return {
    x: p.lng * M_PER_DEG_LAT * Math.cos(toRad(refLat)),
    y: p.lat * M_PER_DEG_LAT,
  };
}

/** Perpendicular distance (metres) from a point to a segment [a,b], clamped to the segment. */
function pointToSegmentMeters(p: GeoPoint, a: GeoPoint, b: GeoPoint): number {
  const refLat = p.lat;
  const P = project(p, refLat);
  const A = project(a, refLat);
  const B = project(b, refLat);
  const abx = B.x - A.x;
  const aby = B.y - A.y;
  const lenSq = abx * abx + aby * aby;
  if (lenSq === 0) return Math.hypot(P.x - A.x, P.y - A.y); // degenerate: a==b
  let t = ((P.x - A.x) * abx + (P.y - A.y) * aby) / lenSq;
  t = Math.max(0, Math.min(1, t)); // clamp to the segment
  const cx = A.x + t * abx;
  const cy = A.y + t * aby;
  return Math.hypot(P.x - cx, P.y - cy);
}

/**
 * Minimum distance (metres) from a point to a polyline (its nearest segment).
 * A single-vertex polyline degrades to point distance; an empty polyline → Infinity.
 */
export function pointToPolylineMeters(point: GeoPoint, polyline: [number, number][]): number {
  if (!polyline || polyline.length === 0) return Infinity;
  const pts: GeoPoint[] = polyline.map(([lng, lat]) => ({ lat, lng }));
  if (pts.length === 1) return haversineMeters(point, pts[0]);
  let min = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const d = pointToSegmentMeters(point, pts[i], pts[i + 1]);
    if (d < min) min = d;
  }
  return min;
}
