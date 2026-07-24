import { normalizeSearchText } from "./searchText";

export type CompanyVehicleGpsStatus =
  | "moving"
  | "stopped"
  | "offline"
  | "maintenance";

export type FleetVehicleStatus =
  | "in_transit"
  | "stopped"
  | "maintenance"
  | "offline";

export type CompanyVehicleRow = {
  id: number | string;
  companyId?: number | null;
  companyName?: string | null;
  companyTin?: string | null;
  category?: string | null;
  name?: string | null;
  brand?: string | null;
  model?: string | null;
  plateNumber?: string | null;
  registrationNumber?: string | null;
  year?: number | string | null;
  capacity?: string | null;
  maxWeightTon?: number | string | null;
  status?: string | null;
  lastInspection?: string | null;
  nextInspection?: string | null;
  driver?: string | null;
  driverPhone?: string | null;
  driverLicense?: string | null;
  driverLicenseExpiry?: string | null;
  gpsEnabled?: boolean | string | null;
  gpsImei?: string | null;
  gpsProvider?: string | null;
  gpsStatus?: CompanyVehicleGpsStatus | string | null;
  currentLat?: number | string | null;
  currentLng?: number | string | null;
  speedKph?: number | string | null;
  lastSeen?: string | null;
  note?: string | null;
  documents?: CompanyVehicleDocumentRow[];
};

export type CompanyVehicleDocumentRow = {
  id: number | string;
  companyVehicleId?: number | string | null;
  documentType?: string | null;
  documentNumber?: string | null;
  issuedDate?: string | null;
  expiryDate?: string | null;
  fileUrl?: string | null;
  status?: string | null;
  notes?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export type FleetVehicle = {
  id: string;
  companyId: number | null;
  companyName: string;
  companyTin: string;
  plate: string;
  type: string;
  category: string;
  maxWeightTon: number | null;
  inspectionExpiry: string;
  status: FleetVehicleStatus;
  driverName: string | null;
  driverPhone: string | null;
  driverLicense: string | null;
  driverLicenseExpiry: string | null;
  gpsEnabled: boolean;
  gpsImei: string | null;
  gpsProvider: string | null;
  gpsStatus: CompanyVehicleGpsStatus;
  lat: number | null;
  lng: number | null;
  speed: number;
  lastSeen: string | null;
  note: string | null;
  raw: CompanyVehicleRow;
};

function text(value: unknown, fallback = ""): string {
  if (value == null) return fallback;
  const out = String(value).trim();
  return out || fallback;
}

function nullableText(value: unknown): string | null {
  const out = text(value);
  return out || null;
}

function numberOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function boolish(value: unknown): boolean {
  if (value === true) return true;
  if (value === false || value == null || value === "") return false;
  const normalized = String(value).trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes";
}

function normalizeGpsStatus(value: unknown): CompanyVehicleGpsStatus {
  const normalized = String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  if (
    normalized === "moving" ||
    normalized === "stopped" ||
    normalized === "offline" ||
    normalized === "maintenance"
  ) {
    return normalized;
  }
  return "offline";
}

function capacityTon(value: unknown): number | null {
  const direct = numberOrNull(value);
  if (direct != null) return direct;
  const match = String(value ?? "").match(/(\d+(?:\.\d+)?)/);
  return match ? numberOrNull(match[1]) : null;
}

function resolveVehicleType(row: CompanyVehicleRow): string {
  const name = text(row.name);
  if (name) return name;
  const brandModel = [row.brand, row.model].map((v) => text(v)).filter(Boolean);
  if (brandModel.length) return brandModel.join(" ");
  return text(row.category, "truck");
}

export function vehicleFleetStatus(
  row: Pick<CompanyVehicleRow, "status" | "gpsEnabled" | "gpsStatus">,
): FleetVehicleStatus {
  const recordStatus = text(row.status).toLowerCase();
  if (recordStatus === "maintenance" || recordStatus.includes("ສ້ອມ")) {
    return "maintenance";
  }
  if (!boolish(row.gpsEnabled)) return "offline";
  const gpsStatus = normalizeGpsStatus(row.gpsStatus);
  if (gpsStatus === "moving") return "in_transit";
  if (gpsStatus === "stopped") return "stopped";
  if (gpsStatus === "maintenance") return "maintenance";
  return "offline";
}

export function toFleetVehicle(row: CompanyVehicleRow): FleetVehicle {
  const gpsEnabled = boolish(row.gpsEnabled);
  const lat = gpsEnabled ? numberOrNull(row.currentLat) : null;
  const lng = gpsEnabled ? numberOrNull(row.currentLng) : null;
  const speed = gpsEnabled ? numberOrNull(row.speedKph) ?? 0 : 0;
  return {
    id: String(row.id),
    companyId: typeof row.companyId === "number" ? row.companyId : numberOrNull(row.companyId),
    companyName: text(row.companyName, "-"),
    companyTin: text(row.companyTin),
    plate: text(row.plateNumber, text(row.registrationNumber, "-")),
    type: resolveVehicleType(row),
    category: text(row.category, "truck"),
    maxWeightTon: capacityTon(row.maxWeightTon) ?? capacityTon(row.capacity),
    inspectionExpiry: text(row.nextInspection, "2099-01-01"),
    status: vehicleFleetStatus(row),
    driverName: nullableText(row.driver),
    driverPhone: nullableText(row.driverPhone),
    driverLicense: nullableText(row.driverLicense),
    driverLicenseExpiry: nullableText(row.driverLicenseExpiry),
    gpsEnabled,
    gpsImei: nullableText(row.gpsImei),
    gpsProvider: nullableText(row.gpsProvider),
    gpsStatus: normalizeGpsStatus(row.gpsStatus),
    lat,
    lng,
    speed,
    lastSeen: nullableText(row.lastSeen),
    note: nullableText(row.note),
    raw: row,
  };
}

export function filterFleetVehicles(
  vehicles: FleetVehicle[],
  query: string,
): FleetVehicle[] {
  const q = normalizeSearchText(query);
  if (!q) return vehicles;
  return vehicles.filter((vehicle) =>
    normalizeSearchText(
      [
        vehicle.plate,
        vehicle.type,
        vehicle.companyName,
        vehicle.companyTin,
        vehicle.driverName,
        vehicle.driverLicense,
        vehicle.gpsImei,
      ]
        .filter(Boolean)
        .join(" "),
    ).includes(q),
  );
}
