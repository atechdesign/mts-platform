export interface AllocationVehicle {
  id: number;
  plateNumber: string;
  maxWeightTon: number;
  isActive: boolean;
}

export interface AllocatedTruck {
  companyVehicleId: number;
  declaredWeight: number;
}

export type TruckWeightValidationResult =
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

function roundTons(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function isPositiveFinite(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

export function allocateShipmentWeight(
  vehicles: AllocationVehicle[],
  shipmentRoundWeight: number,
): AllocatedTruck[] {
  if (!isPositiveFinite(shipmentRoundWeight)) return [];

  let remaining = roundTons(shipmentRoundWeight);
  const allocated: AllocatedTruck[] = [];

  for (const vehicle of vehicles) {
    if (!vehicle.isActive || !isPositiveFinite(vehicle.maxWeightTon)) continue;
    if (remaining <= 0) break;

    const declaredWeight = roundTons(Math.min(vehicle.maxWeightTon, remaining));
    if (declaredWeight <= 0) continue;

    allocated.push({
      companyVehicleId: vehicle.id,
      declaredWeight,
    });
    remaining = roundTons(remaining - declaredWeight);
  }

  return allocated;
}

export function validateTruckWeights(params: {
  shipmentRoundWeight: number;
  trucks: Array<{ companyVehicleId: number; declaredWeight: number }>;
  vehicles: AllocationVehicle[];
}): TruckWeightValidationResult {
  const shipmentRoundWeight = roundTons(params.shipmentRoundWeight);
  if (!isPositiveFinite(shipmentRoundWeight)) {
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
    if (!isPositiveFinite(declaredWeight)) {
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

    if (!vehicle.isActive) {
      return {
        ok: false,
        error: "VEHICLE_INACTIVE",
        companyVehicleId: truck.companyVehicleId,
      };
    }

    if (declaredWeight > roundTons(vehicle.maxWeightTon)) {
      return {
        ok: false,
        error: "VEHICLE_CAPACITY_EXCEEDED",
        companyVehicleId: truck.companyVehicleId,
        maxWeightTon: vehicle.maxWeightTon,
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
