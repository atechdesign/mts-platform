export type LatLngTuple = [number, number];

const LAOS_CENTER: LatLngTuple = [18.0, 103.5];

function toFiniteNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function isPoint(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number" &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  );
}

export function toLeafletRing(value: unknown): LatLngTuple[] {
  if (Array.isArray(value) && value.every(isPoint)) {
    return value.map(([lat, lng]) => [lat, lng]);
  }

  if (!value || typeof value !== "object") return [];
  const polygon = value as { coordinates?: unknown };
  const rings = polygon.coordinates;
  if (!Array.isArray(rings) || rings.length === 0) return [];
  const ring = rings[0];
  if (!Array.isArray(ring) || ring.length < 3) return [];

  const open =
    isPoint(ring[0]) &&
    isPoint(ring[ring.length - 1]) &&
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1]
      ? ring.slice(0, -1)
      : ring;

  return open
    .map((point): LatLngTuple | null => {
      if (!isPoint(point)) return null;
      const [lng, lat] = point;
      return [lat, lng];
    })
    .filter((point): point is LatLngTuple => point !== null);
}

export function getPolygonCentroid(polygon: LatLngTuple[]): LatLngTuple {
  if (polygon.length === 0) return LAOS_CENTER;
  const lat = polygon.reduce((sum, [value]) => sum + value, 0) / polygon.length;
  const lng = polygon.reduce((sum, [, value]) => sum + value, 0) / polygon.length;
  return [lat, lng];
}

export function getConcessionSpatialSnapshot(project: {
  latitude?: unknown;
  longitude?: unknown;
  polygon?: unknown;
}) {
  const lat = toFiniteNumber(project.latitude);
  const lng = toFiniteNumber(project.longitude);
  const hasCoordinates = lat != null && lng != null && (lat !== 0 || lng !== 0);
  const polygon = toLeafletRing(project.polygon);
  const hasPolygon = polygon.length >= 3;
  const projectLocation: LatLngTuple | null = hasCoordinates ? [lat, lng] : null;
  const center = projectLocation ?? (hasPolygon ? getPolygonCentroid(polygon) : LAOS_CENTER);

  return {
    center,
    hasCoordinates,
    hasPolygon,
    hasSpatialData: hasCoordinates || hasPolygon,
    polygon: hasPolygon ? polygon : [],
    projectLocation,
  };
}
