export type ManifestAllocationVehicle = {
  id: number;
  plate: string;
  maxWeightTon: number | string | null;
  status?: string | null;
};

export type ManifestTruckAllocation = {
  companyVehicleId: number;
  declaredWeight: number;
};

export type ManifestTruckValidationResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "INVALID_SHIPMENT_WEIGHT"
        | "INVALID_TRUCK_WEIGHT"
        | "VEHICLE_NOT_FOUND"
        | "VEHICLE_INACTIVE"
        | "VEHICLE_CAPACITY_EXCEEDED"
        | "SHIPMENT_WEIGHT_MISMATCH";
      companyVehicleId?: number;
      maxWeightTon?: number;
      declaredWeight?: number;
      assignedTotal?: number;
      shipmentRoundWeight?: number;
    };

export type ManifestCheckpointQueueDraftTruck = {
  checkpointId?: string | null;
  expectedCheckpointAt?: string | null;
  declaredWeight?: string | number | null;
};

export type ManifestCheckpointQueueAvailabilityRequest = {
  checkpointId: string;
  serviceDate: string;
  truckCount: number;
  totalWeight: number;
  rowIndexes: number[];
};

function roundTons(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function numberOrZero(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function isActiveVehicle(vehicle: ManifestAllocationVehicle): boolean {
  const status = String(vehicle.status ?? "active").trim().toLowerCase();
  return ![
    "inactive",
    "disabled",
    "maintenance",
    "repair",
    "deleted",
    "ສ້ອມແປງ",
  ].includes(status);
}

export function allocateShipmentWeightForVehicles(
  vehicles: ManifestAllocationVehicle[],
  shipmentRoundWeight: number,
): ManifestTruckAllocation[] {
  if (!Number.isFinite(shipmentRoundWeight) || shipmentRoundWeight <= 0) return [];

  let remaining = roundTons(shipmentRoundWeight);
  const allocations: ManifestTruckAllocation[] = [];

  for (const vehicle of vehicles) {
    const maxWeightTon = numberOrZero(vehicle.maxWeightTon);
    if (!isActiveVehicle(vehicle) || maxWeightTon <= 0) continue;
    if (remaining <= 0) break;

    const declaredWeight = roundTons(Math.min(maxWeightTon, remaining));
    if (declaredWeight <= 0) continue;
    allocations.push({ companyVehicleId: vehicle.id, declaredWeight });
    remaining = roundTons(remaining - declaredWeight);
  }

  return allocations;
}

export function allocateShipmentWeightAcrossSelectedVehicles(
  vehicles: ManifestAllocationVehicle[],
  shipmentRoundWeight: number,
): ManifestTruckAllocation[] {
  if (!Number.isFinite(shipmentRoundWeight) || shipmentRoundWeight <= 0) return [];

  const activeVehicles = vehicles
    .map((vehicle) => ({
      vehicle,
      maxWeightCents: Math.round(roundTons(numberOrZero(vehicle.maxWeightTon)) * 100),
      assignedWeightCents: 0,
    }))
    .filter(
      ({ vehicle, maxWeightCents }) =>
        isActiveVehicle(vehicle) && maxWeightCents > 0,
    );

  if (activeVehicles.length === 0) return [];

  let remainingCents = Math.round(roundTons(shipmentRoundWeight) * 100);
  let openVehicles = activeVehicles;

  while (remainingCents > 0 && openVehicles.length > 0) {
    const baseShareCents = Math.floor(remainingCents / openVehicles.length);
    const extraCentCount = remainingCents % openVehicles.length;
    let allocatedThisPassCents = 0;

    openVehicles.forEach((item, index) => {
      const spareCapacityCents = item.maxWeightCents - item.assignedWeightCents;
      if (spareCapacityCents <= 0) return;

      const requestedShareCents = baseShareCents + (index < extraCentCount ? 1 : 0);
      const nextWeightCents = Math.min(
        spareCapacityCents,
        requestedShareCents,
        remainingCents,
      );
      if (nextWeightCents <= 0) return;

      item.assignedWeightCents += nextWeightCents;
      remainingCents -= nextWeightCents;
      allocatedThisPassCents += nextWeightCents;
    });

    if (allocatedThisPassCents <= 0) break;

    openVehicles = openVehicles.filter(
      (item) => item.maxWeightCents - item.assignedWeightCents > 0,
    );
  }

  return activeVehicles
    .filter((item) => item.assignedWeightCents > 0)
    .map((item) => ({
      companyVehicleId: item.vehicle.id,
      declaredWeight: roundTons(item.assignedWeightCents / 100),
    }));
}

function serviceDateFromExpectedCheckpointAt(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";

  const directDate = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (directDate) return directDate[1];

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return "";

  const offsetMs = parsed.getTimezoneOffset() * 60_000;
  return new Date(parsed.getTime() - offsetMs).toISOString().slice(0, 10);
}

export function buildCheckpointQueueAvailabilityRequests(
  trucks: ManifestCheckpointQueueDraftTruck[],
): ManifestCheckpointQueueAvailabilityRequest[] {
  const groups = new Map<string, ManifestCheckpointQueueAvailabilityRequest>();

  trucks.forEach((truck, index) => {
    const checkpointId = String(truck.checkpointId ?? "").trim();
    const serviceDate = serviceDateFromExpectedCheckpointAt(
      truck.expectedCheckpointAt,
    );
    if (!checkpointId || !serviceDate) return;

    const key = `${checkpointId}:${serviceDate}`;
    const existing =
      groups.get(key) ??
      ({
        checkpointId,
        serviceDate,
        truckCount: 0,
        totalWeight: 0,
        rowIndexes: [],
      } satisfies ManifestCheckpointQueueAvailabilityRequest);

    existing.truckCount += 1;
    existing.totalWeight = roundTons(
      existing.totalWeight + Math.max(0, numberOrZero(truck.declaredWeight)),
    );
    existing.rowIndexes.push(index);
    groups.set(key, existing);
  });

  return Array.from(groups.values());
}

export function validateManifestTruckRows(params: {
  shipmentRoundWeight: number;
  vehicles: ManifestAllocationVehicle[];
  trucks: ManifestTruckAllocation[];
}): ManifestTruckValidationResult {
  const shipmentRoundWeight = roundTons(params.shipmentRoundWeight);
  if (!Number.isFinite(shipmentRoundWeight) || shipmentRoundWeight <= 0) {
    return {
      ok: false,
      error: "INVALID_SHIPMENT_WEIGHT",
      shipmentRoundWeight: params.shipmentRoundWeight,
    };
  }

  const vehiclesById = new Map(params.vehicles.map((vehicle) => [vehicle.id, vehicle]));
  let assignedTotal = 0;

  for (const truck of params.trucks) {
    const declaredWeight = roundTons(truck.declaredWeight);
    if (!Number.isFinite(declaredWeight) || declaredWeight <= 0) {
      return {
        ok: false,
        error: "INVALID_TRUCK_WEIGHT",
        companyVehicleId: truck.companyVehicleId,
        declaredWeight: truck.declaredWeight,
      };
    }

    const vehicle = vehiclesById.get(truck.companyVehicleId);
    if (!vehicle) {
      return {
        ok: false,
        error: "VEHICLE_NOT_FOUND",
        companyVehicleId: truck.companyVehicleId,
      };
    }

    if (!isActiveVehicle(vehicle)) {
      return {
        ok: false,
        error: "VEHICLE_INACTIVE",
        companyVehicleId: truck.companyVehicleId,
      };
    }

    const maxWeightTon = roundTons(numberOrZero(vehicle.maxWeightTon));
    if (declaredWeight > maxWeightTon) {
      return {
        ok: false,
        error: "VEHICLE_CAPACITY_EXCEEDED",
        companyVehicleId: truck.companyVehicleId,
        maxWeightTon,
        declaredWeight,
      };
    }

    assignedTotal = roundTons(assignedTotal + declaredWeight);
  }

  if (assignedTotal !== shipmentRoundWeight) {
    return {
      ok: false,
      error: "SHIPMENT_WEIGHT_MISMATCH",
      assignedTotal,
      shipmentRoundWeight,
    };
  }

  return { ok: true };
}
