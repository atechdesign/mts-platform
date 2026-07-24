/**
 * Pure validation helpers for quality-inspection evidence uploads (Task 3.3-tail).
 *
 * The bytes / storage / content-hash / tamper-detection all live in the shared
 * `workflow-attachments.service` (register + recompute-on-read). This module is
 * ONLY the pure, unit-testable input validation for the evidence *metadata*:
 * optional GPS capture point + optional capture timestamp + the allow-list of
 * accepted evidence content types. No I/O, no DB.
 */

/** 422 domain error for bad evidence metadata (matches respondError's {status,code}). */
export class EvidenceValidationError extends Error {
  code = "QI_EVIDENCE_INVALID";
  status = 422;
  constructor(message: string) {
    super(message);
    this.name = "EvidenceValidationError";
  }
}

export interface EvidenceGps {
  lat: number;
  lng: number;
  accuracyM?: number;
}

/** Evidence content types accepted (sniffed magic-byte MIME, not client-declared). */
export const EVIDENCE_ALLOWED_MIME = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

/** Storage `kind` segment for inspection evidence (content-addressed key path). */
export const EVIDENCE_KIND = "evidence";

/** Small forward tolerance for clock skew when guarding future capture times. */
export const CAPTURED_AT_FUTURE_SKEW_MS = 5 * 60 * 1000;

/**
 * Validate + normalize optional GPS. Uses the repo-wide `lat`/`lng` degree
 * convention (Flow 03 gps-trip, Flow 05 geo-distance). Returns null when no GPS
 * was supplied; throws EvidenceValidationError on an out-of-range/garbage point.
 */
export function normalizeEvidenceGps(raw: unknown): EvidenceGps | null {
  if (raw == null) return null;
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new EvidenceValidationError("gps must be an object with numeric lat/lng");
  }
  const o = raw as Record<string, unknown>;
  const lat = Number(o.lat);
  const lng = Number(o.lng);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90) {
    throw new EvidenceValidationError("gps.lat must be a number in [-90, 90]");
  }
  if (!Number.isFinite(lng) || lng < -180 || lng > 180) {
    throw new EvidenceValidationError("gps.lng must be a number in [-180, 180]");
  }
  const out: EvidenceGps = { lat, lng };
  if (o.accuracyM != null && o.accuracyM !== "") {
    const acc = Number(o.accuracyM);
    if (!Number.isFinite(acc) || acc < 0) {
      throw new EvidenceValidationError("gps.accuracyM must be a number >= 0");
    }
    out.accuracyM = acc;
  }
  return out;
}

/**
 * Validate + parse an optional capture timestamp. Must be a parseable instant
 * and not in the future beyond a small skew (a photo can't be taken tomorrow).
 * Returns null when absent. `now` is injected for deterministic testing.
 */
export function normalizeCapturedAt(raw: unknown, now: number): Date | null {
  if (raw == null || raw === "") return null;
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) {
    throw new EvidenceValidationError("capturedAt is not a valid timestamp");
  }
  if (d.getTime() > now + CAPTURED_AT_FUTURE_SKEW_MS) {
    throw new EvidenceValidationError("capturedAt cannot be in the future");
  }
  return d;
}
