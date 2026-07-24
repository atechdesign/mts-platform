// Stub types for @shared/schema - replaces the server-side drizzle schema

export type GpsDevice = {
  id: number;
  deviceId: string;
  deviceName: string;
  vehicleId: string | null;
  vehiclePlate: string | null;
  vehicleType: string | null;
  status: string;
  latitude: number | null;
  longitude: number | null;
  speed: number | null;
  heading: number | null;
  altitude: number | null;
  accuracy: number | null;
  satellites: number | null;
  batteryLevel: number | null;
  signalStrength: number | null;
  lastUpdate: Date | null;
  isOnline: boolean;
  geofenceEnabled: boolean;
  speedLimitEnabled: boolean;
  speedLimit: number | null;
  companyId: number | null;
  concessionId: number | null;
  createdAt: Date | null;
  updatedAt: Date | null;
};

export type InsertGpsDevice = Omit<GpsDevice, "id">;

export type GpsAlert = {
  id: number;
  deviceId: string;
  alertType: string;
  severity: string;
  message: string;
  latitude: number | null;
  longitude: number | null;
  speed: number | null;
  isResolved: boolean;
  resolvedAt: Date | null;
  resolvedBy: string | null;
  createdAt: Date | null;
};

export type InsertGpsAlert = Omit<GpsAlert, "id">;
