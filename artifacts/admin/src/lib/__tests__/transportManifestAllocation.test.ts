import test from "node:test";
import assert from "node:assert/strict";

import {
  allocateShipmentWeightAcrossSelectedVehicles,
  allocateShipmentWeightForVehicles,
  validateManifestTruckRows,
  type ManifestAllocationVehicle,
} from "../transportManifestAllocation";
import * as allocationModule from "../transportManifestAllocation";

const vehicles: ManifestAllocationVehicle[] = [
  {
    id: 1,
    plate: "ກກ 1111",
    maxWeightTon: 5,
    status: "active",
  },
  {
    id: 2,
    plate: "ກກ 2222",
    maxWeightTon: 8,
    status: "active",
  },
];

test("allocateShipmentWeightForVehicles creates editable rows by capacity", () => {
  assert.deepEqual(allocateShipmentWeightForVehicles(vehicles, 12), [
    { companyVehicleId: 1, declaredWeight: 5 },
    { companyVehicleId: 2, declaredWeight: 7 },
  ]);
});

test("allocateShipmentWeightAcrossSelectedVehicles spreads weight only across selected vehicles", () => {
  assert.deepEqual(
    allocateShipmentWeightAcrossSelectedVehicles(
      [
        { id: 1, plate: "ກກ 1111", maxWeightTon: 5, status: "active" },
        { id: 2, plate: "ກກ 2222", maxWeightTon: 8, status: "active" },
      ],
      12,
    ),
    [
      { companyVehicleId: 1, declaredWeight: 5 },
      { companyVehicleId: 2, declaredWeight: 7 },
    ],
  );

  assert.deepEqual(
    allocateShipmentWeightAcrossSelectedVehicles(
      [
        { id: 10, plate: "A", maxWeightTon: 10, status: "active" },
        { id: 11, plate: "B", maxWeightTon: 10, status: "active" },
        { id: 12, plate: "C", maxWeightTon: 10, status: "active" },
      ],
      12,
    ),
    [
      { companyVehicleId: 10, declaredWeight: 4 },
      { companyVehicleId: 11, declaredWeight: 4 },
      { companyVehicleId: 12, declaredWeight: 4 },
    ],
  );
});

test("allocateShipmentWeightAcrossSelectedVehicles keeps rounded allocations equal to shipment weight", () => {
  assert.deepEqual(
    allocateShipmentWeightAcrossSelectedVehicles(
      [
        { id: 10, plate: "A", maxWeightTon: 10, status: "active" },
        { id: 11, plate: "B", maxWeightTon: 10, status: "active" },
        { id: 12, plate: "C", maxWeightTon: 10, status: "active" },
      ],
      10,
    ),
    [
      { companyVehicleId: 10, declaredWeight: 3.34 },
      { companyVehicleId: 11, declaredWeight: 3.33 },
      { companyVehicleId: 12, declaredWeight: 3.33 },
    ],
  );
});

test("validateManifestTruckRows accepts manual 4/6 split when capacity allows it", () => {
  assert.deepEqual(
    validateManifestTruckRows({
      shipmentRoundWeight: 10,
      vehicles,
      trucks: [
        { companyVehicleId: 1, declaredWeight: 4 },
        { companyVehicleId: 2, declaredWeight: 6 },
      ],
    }),
    { ok: true },
  );
});

test("validateManifestTruckRows reports overweight vehicle rows", () => {
  const result = validateManifestTruckRows({
    shipmentRoundWeight: 6,
    vehicles,
    trucks: [{ companyVehicleId: 1, declaredWeight: 6 }],
  });

  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.error, "VEHICLE_CAPACITY_EXCEEDED");
    assert.equal(result.companyVehicleId, 1);
  }
});

test("buildCheckpointQueueAvailabilityRequests groups draft trucks by checkpoint and service date", () => {
  type QueueRequest = {
    checkpointId: string;
    serviceDate: string;
    truckCount: number;
    totalWeight: number;
    rowIndexes: number[];
  };
  type BuildFn = (
    trucks: Array<{
      checkpointId?: string | null;
      expectedCheckpointAt?: string | null;
      declaredWeight?: string | number | null;
    }>,
  ) => QueueRequest[];
  const buildCheckpointQueueAvailabilityRequests = (
    allocationModule as {
      buildCheckpointQueueAvailabilityRequests?: BuildFn;
    }
  ).buildCheckpointQueueAvailabilityRequests;

  assert.equal(
    typeof buildCheckpointQueueAvailabilityRequests,
    "function",
    "transport manifest create form needs queue availability requests for every checkpoint/date, not only the first truck",
  );

  if (!buildCheckpointQueueAvailabilityRequests) return;

  assert.deepEqual(
    buildCheckpointQueueAvailabilityRequests([
      {
        checkpointId: "CP-SVK",
        expectedCheckpointAt: "2026-07-06T03:04",
        declaredWeight: "5",
      },
      {
        checkpointId: "CP-NPN",
        expectedCheckpointAt: "2026-07-06T03:04",
        declaredWeight: "5",
      },
      {
        checkpointId: "CP-LBW",
        expectedCheckpointAt: "2026-07-06T03:04",
        declaredWeight: "7",
      },
      {
        checkpointId: "CP-SVK",
        expectedCheckpointAt: "2026-07-06T05:30",
        declaredWeight: "3",
      },
      {
        checkpointId: "",
        expectedCheckpointAt: "2026-07-06T03:04",
        declaredWeight: "9",
      },
    ]),
    [
      {
        checkpointId: "CP-SVK",
        serviceDate: "2026-07-06",
        truckCount: 2,
        totalWeight: 8,
        rowIndexes: [0, 3],
      },
      {
        checkpointId: "CP-NPN",
        serviceDate: "2026-07-06",
        truckCount: 1,
        totalWeight: 5,
        rowIndexes: [1],
      },
      {
        checkpointId: "CP-LBW",
        serviceDate: "2026-07-06",
        truckCount: 1,
        totalWeight: 7,
        rowIndexes: [2],
      },
    ],
  );
});
