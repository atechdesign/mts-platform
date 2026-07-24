type GpsStatus = "moving" | "stopped" | "offline" | "maintenance";

type NormalizedCompanyVehicle = {
  companyId: number;
  category: string;
  name: string | null;
  brand: string | null;
  model: string | null;
  plateNumber: string | null;
  registrationNumber: string | null;
  plateCountry: string | null;
  year: number | null;
  capacity: string | null;
  maxWeightTon: string | null;
  status: string;
  lastInspection: string | null;
  nextInspection: string | null;
  driver: string | null;
  driverPhone: string | null;
  driverLicense: string | null;
  driverLicenseExpiry: string | null;
  gpsEnabled: boolean;
  gpsImei: string | null;
  gpsProvider: string | null;
  gpsStatus: GpsStatus;
  currentLat: string | null;
  currentLng: string | null;
  speedKph: string | null;
  lastSeen: Date | null;
  note: string | null;
};

type NormalizedCompanyVehicleDocument = {
  companyVehicleId: number;
  documentType: string;
  documentNumber: string | null;
  issuedDate: string | null;
  expiryDate: string | null;
  fileUrl: string | null;
  status: string;
  notes: string | null;
};

const GPS_STATUSES = new Set<GpsStatus>([
  "moving",
  "stopped",
  "offline",
  "maintenance",
]);

const DOCUMENT_STATUSES = new Set([
  "active",
  "expiring_soon",
  "expired",
  "missing",
  "inactive",
]);

function valueFor(body: Record<string, unknown>, camel: string, snake: string) {
  return body[camel] ?? body[snake];
}

function textOrNull(value: unknown): string | null {
  if (value == null) return null;
  const text = String(value).trim();
  return text.length > 0 ? text : null;
}

/** ISO 3166-1 alpha-2 country code (uppercased) or null for anything malformed. */
function countryCodeOrNull(value: unknown): string | null {
  const text = textOrNull(value);
  if (!text) return null;
  const code = text.toUpperCase();
  return /^[A-Z]{2}$/.test(code) ? code : null;
}

function intOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = Number.parseInt(String(value), 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function numericStringOrNull(value: unknown): string | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? String(parsed) : null;
}

function dateOrNull(value: unknown): Date | null {
  if (value == null || value === "") return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

function dateStringOrNull(value: unknown): string | null {
  const text = textOrNull(value);
  if (!text) return null;
  const date = new Date(`${text}T00:00:00+07:00`);
  if (Number.isNaN(date.getTime())) return null;
  return text.slice(0, 10);
}

function boolOrFalse(value: unknown): boolean {
  if (value === true) return true;
  if (value === false || value == null || value === "") return false;
  const normalized = String(value).trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes";
}

export function normalizeGpsStatus(value: unknown): GpsStatus {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  return GPS_STATUSES.has(normalized as GpsStatus)
    ? (normalized as GpsStatus)
    : "offline";
}

export function normalizeCompanyVehicleInput(
  body: Record<string, unknown>,
  companyId: number,
): NormalizedCompanyVehicle {
  return {
    companyId,
    category: textOrNull(body.category) ?? "truck",
    name: textOrNull(body.name),
    brand: textOrNull(body.brand),
    model: textOrNull(body.model),
    plateNumber: textOrNull(valueFor(body, "plateNumber", "plate_number")),
    registrationNumber: textOrNull(
      valueFor(body, "registrationNumber", "registration_number"),
    ),
    plateCountry: countryCodeOrNull(valueFor(body, "plateCountry", "plate_country")),
    year: intOrNull(body.year),
    capacity: textOrNull(body.capacity),
    maxWeightTon: numericStringOrNull(
      valueFor(body, "maxWeightTon", "max_weight_ton"),
    ),
    status: textOrNull(body.status) ?? "active",
    lastInspection: textOrNull(valueFor(body, "lastInspection", "last_inspection")),
    nextInspection: textOrNull(valueFor(body, "nextInspection", "next_inspection")),
    driver: textOrNull(body.driver),
    driverPhone: textOrNull(valueFor(body, "driverPhone", "driver_phone")),
    driverLicense: textOrNull(valueFor(body, "driverLicense", "driver_license")),
    driverLicenseExpiry: textOrNull(
      valueFor(body, "driverLicenseExpiry", "driver_license_expiry"),
    ),
    gpsEnabled: boolOrFalse(valueFor(body, "gpsEnabled", "gps_enabled")),
    gpsImei: textOrNull(valueFor(body, "gpsImei", "gps_imei")),
    gpsProvider: textOrNull(valueFor(body, "gpsProvider", "gps_provider")),
    gpsStatus: normalizeGpsStatus(valueFor(body, "gpsStatus", "gps_status")),
    currentLat: numericStringOrNull(valueFor(body, "currentLat", "current_lat")),
    currentLng: numericStringOrNull(valueFor(body, "currentLng", "current_lng")),
    speedKph: numericStringOrNull(valueFor(body, "speedKph", "speed_kph")),
    lastSeen: dateOrNull(valueFor(body, "lastSeen", "last_seen")),
    note: textOrNull(body.note),
  };
}

export function normalizeCompanyVehiclePatch(body: Record<string, unknown>) {
  const normalized = normalizeCompanyVehicleInput(body, 0);
  const patch: Partial<NormalizedCompanyVehicle> = {};
  const keys: Array<keyof NormalizedCompanyVehicle> = [
    "category",
    "name",
    "brand",
    "model",
    "plateNumber",
    "registrationNumber",
    "plateCountry",
    "year",
    "capacity",
    "maxWeightTon",
    "status",
    "lastInspection",
    "nextInspection",
    "driver",
    "driverPhone",
    "driverLicense",
    "driverLicenseExpiry",
    "gpsEnabled",
    "gpsImei",
    "gpsProvider",
    "gpsStatus",
    "currentLat",
    "currentLng",
    "speedKph",
    "lastSeen",
    "note",
  ];
  for (const key of keys) {
    const snake = key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
    if (key in body || snake in body) {
      patch[key] = normalized[key] as never;
    }
  }
  return patch;
}

export function normalizeVehicleDocumentStatus(value: unknown): string {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  return DOCUMENT_STATUSES.has(normalized) ? normalized : "active";
}

export function normalizeCompanyVehicleDocumentInput(
  body: Record<string, unknown>,
  companyVehicleId: number,
): NormalizedCompanyVehicleDocument {
  return {
    companyVehicleId,
    documentType:
      textOrNull(valueFor(body, "documentType", "document_type")) ?? "other",
    documentNumber: textOrNull(
      valueFor(body, "documentNumber", "document_number"),
    ),
    issuedDate: dateStringOrNull(valueFor(body, "issuedDate", "issued_date")),
    expiryDate: dateStringOrNull(valueFor(body, "expiryDate", "expiry_date")),
    fileUrl: textOrNull(valueFor(body, "fileUrl", "file_url")),
    status: normalizeVehicleDocumentStatus(body.status),
    notes: textOrNull(body.notes),
  };
}

export function normalizeCompanyVehicleDocumentPatch(
  body: Record<string, unknown>,
) {
  const normalized = normalizeCompanyVehicleDocumentInput(body, 0);
  const patch: Partial<NormalizedCompanyVehicleDocument> = {};
  const keys: Array<keyof NormalizedCompanyVehicleDocument> = [
    "documentType",
    "documentNumber",
    "issuedDate",
    "expiryDate",
    "fileUrl",
    "status",
    "notes",
  ];

  for (const key of keys) {
    const snake = key.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);
    if (key in body || snake in body) {
      patch[key] = normalized[key] as never;
    }
  }

  return patch;
}
