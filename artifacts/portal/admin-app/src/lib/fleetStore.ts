import {
  emitSystemConfigChange,
  fetchSystemConfig,
  saveSystemConfig,
} from "./systemConfig";

export const FLEET_STORE_KEY = "business.fleet";

export type VehicleStatus = "in_transit" | "stopped" | "maintenance";
export type DriverStatus = "active" | "off_duty" | "on_leave";

export type Vehicle = {
  id: string;
  plate: string;
  type: string;
  maxWeightTon: number;
  inspectionExpiry: string;
  status: VehicleStatus;
  driverId: string | null;
  lat: number;
  lng: number;
  speed: number;
  manifestId: string | null;
};

export type Driver = {
  id: string;
  name: string;
  phone: string;
  license: string;
  licenseExpiry: string;
  status: DriverStatus;
  vehicleId: string | null;
};

const SEED_VEHICLES: Vehicle[] = [
  {
    id: "V1",
    plate: "1ກ 8801",
    type: "ລົດຕ່ວງ Container",
    maxWeightTon: 30,
    inspectionExpiry: "2026-09-15",
    status: "in_transit",
    driverId: "D1",
    lat: 17.97,
    lng: 102.63,
    speed: 65,
    manifestId: "QTM-2026-001",
  },
  {
    id: "V2",
    plate: "2ກ 3312",
    type: "ລົດບັນທຸກ 30 ໂຕນ",
    maxWeightTon: 30,
    inspectionExpiry: "2026-03-10",
    status: "stopped",
    driverId: "D2",
    lat: 19.89,
    lng: 102.14,
    speed: 0,
    manifestId: null,
  },
  {
    id: "V3",
    plate: "3ກ 5567",
    type: "ລົດຕ່ວງ",
    maxWeightTon: 20,
    inspectionExpiry: "2026-11-20",
    status: "in_transit",
    driverId: "D3",
    lat: 16.54,
    lng: 104.75,
    speed: 72,
    manifestId: "QTM-2026-002",
  },
  {
    id: "V4",
    plate: "4ກ 1122",
    type: "ລົດບັນທຸກ 20 ໂຕນ",
    maxWeightTon: 20,
    inspectionExpiry: "2026-01-05",
    status: "maintenance",
    driverId: null,
    lat: 15.12,
    lng: 105.8,
    speed: 0,
    manifestId: null,
  },
];

const SEED_DRIVERS: Driver[] = [
  {
    id: "D1",
    name: "ທ. ບຸນມີ ດວງດີ",
    phone: "020-5511-2233",
    license: "LIC-2021-001",
    licenseExpiry: "2027-05-01",
    status: "active",
    vehicleId: "V1",
  },
  {
    id: "D2",
    name: "ທ. ສົມສັກ ພົມມະ",
    phone: "020-2244-5566",
    license: "LIC-2020-002",
    licenseExpiry: "2026-03-15",
    status: "active",
    vehicleId: "V2",
  },
  {
    id: "D3",
    name: "ທ. ຄຳແສງ ສີດາ",
    phone: "020-7788-9900",
    license: "LIC-2022-003",
    licenseExpiry: "2028-01-20",
    status: "active",
    vehicleId: "V3",
  },
  {
    id: "D4",
    name: "ທ. ສຸລິໄຊ ພັດທະນາ",
    phone: "020-3344-7788",
    license: "LIC-2019-004",
    licenseExpiry: "2025-12-01",
    status: "off_duty",
    vehicleId: null,
  },
];

type FleetState = {
  vehicles: Vehicle[];
  drivers: Driver[];
};

let vehicleCache = [...SEED_VEHICLES];
let driverCache = [...SEED_DRIVERS];
let hydrated = false;

function logFleetStoreError(action: "hydrate" | "persist", error: unknown) {
  console.warn(`[fleetStore] Failed to ${action} ${FLEET_STORE_KEY}`, error);
}

async function persist() {
  hydrated = true;
  try {
    await saveSystemConfig(FLEET_STORE_KEY, {
      vehicles: vehicleCache,
      drivers: driverCache,
    });
  } catch (error) {
    logFleetStoreError("persist", error);
  }
  emitSystemConfigChange(FLEET_STORE_KEY);
}

export async function hydrateFleetStore(): Promise<FleetState> {
  if (hydrated) {
    return { vehicles: vehicleCache, drivers: driverCache };
  }
  try {
    const state = await fetchSystemConfig<FleetState>(FLEET_STORE_KEY);
    if (state?.vehicles && state?.drivers) {
      vehicleCache = state.vehicles;
      driverCache = state.drivers;
    } else {
      await persist();
      return { vehicles: vehicleCache, drivers: driverCache };
    }
  } catch (error) {
    logFleetStoreError("hydrate", error);
  }
  hydrated = true;
  emitSystemConfigChange(FLEET_STORE_KEY);
  return { vehicles: vehicleCache, drivers: driverCache };
}

export function loadVehicles(): Vehicle[] {
  return vehicleCache;
}

export function saveVehicles(vehicles: Vehicle[]): void {
  vehicleCache = vehicles;
  void persist();
}

export function loadDrivers(): Driver[] {
  return driverCache;
}

export function saveDrivers(drivers: Driver[]): void {
  driverCache = drivers;
  void persist();
}

export type DocStatus = "expired" | "expiring_soon" | "ok";

export function docStatus(expiryDate: string): DocStatus {
  const today = new Date();
  const expiry = new Date(expiryDate);
  const daysLeft = Math.floor((expiry.getTime() - today.getTime()) / 86400000);
  if (daysLeft < 0) return "expired";
  if (daysLeft <= 60) return "expiring_soon";
  return "ok";
}

export function getVehicleDocStatus(plate: string): DocStatus {
  const vehicle = vehicleCache.find((entry) => entry.plate === plate);
  if (!vehicle) return "ok";
  const vehicleStatus = docStatus(vehicle.inspectionExpiry);
  if (vehicleStatus === "expired") return "expired";
  const driver = vehicle.driverId
    ? driverCache.find((entry) => entry.id === vehicle.driverId)
    : null;
  if (driver) {
    const driverStatus = docStatus(driver.licenseExpiry);
    if (driverStatus === "expired") return "expired";
    if (driverStatus === "expiring_soon" || vehicleStatus === "expiring_soon") {
      return "expiring_soon";
    }
  }
  return vehicleStatus;
}
