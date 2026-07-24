import test from "node:test";
import assert from "node:assert/strict";

import {
  allocateShipmentWeight,
  validateTruckWeights,
  type AllocationVehicle,
} from "../transport-manifest-allocation";

const vehicles: AllocationVehicle[] = [
  {
    id: 1,
    plateNumber: "ກກ 1111",
    maxWeightTon: 5,
    isActive: true,
  },
  {
    id: 2,
    plateNumber: "ກກ 2222",
    maxWeightTon: 5,
    isActive: true,
  },
];

test("allocateShipmentWeight splits 10 tons across two 5-ton vehicles", () => {
  assert.deepEqual(allocateShipmentWeight(vehicles, 10), [
    { companyVehicleId: 1, declaredWeight: 5 },
    { companyVehicleId: 2, declaredWeight: 5 },
  ]);
});

test("allocateShipmentWeight fills vehicles by capacity and leaves remaining on larger vehicle", () => {
  const mixedCapacity: AllocationVehicle[] = [
    { id: 1, plateNumber: "ກກ 1111", maxWeightTon: 5, isActive: true },
    { id: 2, plateNumber: "ກກ 2222", maxWeightTon: 8, isActive: true },
  ];

  assert.deepEqual(allocateShipmentWeight(mixedCapacity, 12), [
    { companyVehicleId: 1, declaredWeight: 5 },
    { companyVehicleId: 2, declaredWeight: 7 },
  ]);
});

test("allocateShipmentWeight skips inactive vehicles", () => {
  const withInactive: AllocationVehicle[] = [
    { id: 1, plateNumber: "ກກ 1111", maxWeightTon: 5, isActive: false },
    { id: 2, plateNumber: "ກກ 2222", maxWeightTon: 8, isActive: true },
  ];

  assert.deepEqual(allocateShipmentWeight(withInactive, 6), [
    { companyVehicleId: 2, declaredWeight: 6 },
  ]);
});

test("validateTruckWeights accepts manual 4/6 override when capacity allows it", () => {
  const result = validateTruckWeights({
    shipmentRoundWeight: 10,
    trucks: [
      { companyVehicleId: 1, declaredWeight: 4 },
      { companyVehicleId: 2, declaredWeight: 6 },
    ],
    vehicles: [
      { id: 1, plateNumber: "ກກ 1111", maxWeightTon: 5, isActive: true },
      { id: 2, plateNumber: "ກກ 2222", maxWeightTon: 8, isActive: true },
    ],
  });

  assert.deepEqual(result, { ok: true });
});

test("validateTruckWeights rejects overweight truck rows", () => {
  const result = validateTruckWeights({
    shipmentRoundWeight: 6,
    trucks: [{ companyVehicleId: 1, declaredWeight: 6 }],
    vehicles,
  });

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error, "VEHICLE_CAPACITY_EXCEEDED");
    assert.equal(result.companyVehicleId, 1);
  }
});

test("validateTruckWeights rejects totals that do not match shipment round weight", () => {
  const result = validateTruckWeights({
    shipmentRoundWeight: 10,
    trucks: [
      { companyVehicleId: 1, declaredWeight: 4 },
      { companyVehicleId: 2, declaredWeight: 5 },
    ],
    vehicles,
  });

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error, "SHIPMENT_WEIGHT_MISMATCH");
  }
});
