const APPROVAL_CONTROL_FIELDS = [
  "approvedAt",
  "approvedByUserId",
  "rejectedAt",
  "rejectionReason",
  "submittedAt",
  "submittedByUserId",
  "businessVerificationId",
] as const;

export class ConcessionProjectInputError extends Error {
  code = "VALIDATION_ERROR" as const;

  constructor(message: string) {
    super(message);
    this.name = "ConcessionProjectInputError";
  }
}

function isCoordinatePair(value: unknown): value is [number, number] {
  return (
    Array.isArray(value) &&
    value.length >= 2 &&
    typeof value[0] === "number" &&
    typeof value[1] === "number" &&
    Number.isFinite(value[0]) &&
    Number.isFinite(value[1])
  );
}

export function isValidGeoJsonPolygon(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const polygon = value as Record<string, unknown>;
  if (polygon.type !== "Polygon") return false;
  if (!Array.isArray(polygon.coordinates) || polygon.coordinates.length === 0) {
    return false;
  }

  const ring = polygon.coordinates[0];
  if (!Array.isArray(ring) || ring.length < 4) return false;
  if (!ring.every(isCoordinatePair)) return false;

  const first = ring[0];
  const last = ring[ring.length - 1];
  return first[0] === last[0] && first[1] === last[1];
}

export function sanitizeConcessionProjectInput(
  data: any,
  opts: { allowSubmitterStatus: boolean },
): any {
  const safe: Record<string, any> = { ...(data ?? {}) };
  for (const k of APPROVAL_CONTROL_FIELDS) delete safe[k];
  if ("approvalStatus" in safe) {
    const allowed =
      opts.allowSubmitterStatus &&
      (safe.approvalStatus === "draft" || safe.approvalStatus === "submitted");
    if (!allowed) delete safe.approvalStatus;
  }

  if (
    Object.prototype.hasOwnProperty.call(safe, "polygon") &&
    safe.polygon != null &&
    !isValidGeoJsonPolygon(safe.polygon)
  ) {
    throw new ConcessionProjectInputError(
      "polygon must be a closed GeoJSON Polygon object",
    );
  }

  return safe;
}
