import test from "node:test";
import assert from "node:assert/strict";

import {
  filterFleetVehicles,
  toFleetVehicle,
  vehicleFleetStatus,
} from "../companyVehicleFleet";

test("toFleetVehicle maps a company vehicle with driver and GPS into the fleet board shape", () => {
  const row = toFleetVehicle({
    id: 12,
    companyId: 2581,
    companyName: "ບໍລິສັດ AIDC ການຄ້າແຮ່ ຈຳກັດ",
    companyTin: "9990000002",
    category: "truck",
    name: "ລົດຂົນສົ່ງ",
    brand: "Hino",
    model: "500",
    plateNumber: "ກກ 1234",
    registrationNumber: "TRK-001",
    maxWeightTon: "25.5",
    status: "active",
    nextInspection: "2026-12-31",
    driver: "ທ້າວ ສົມຈິດ",
    driverPhone: "020-5555-0000",
    driverLicense: "LIC-123",
    driverLicenseExpiry: "2027-01-31",
    gpsEnabled: true,
    gpsImei: "8675309",
    gpsProvider: "Teltonika",
    gpsStatus: "moving",
    currentLat: "17.9757",
    currentLng: "102.6331",
    speedKph: "54.7",
    lastSeen: "2026-07-05T10:30:00+07:00",
  });

  assert.equal(row.id, "12");
  assert.equal(row.companyId, 2581);
  assert.equal(row.companyName, "ບໍລິສັດ AIDC ການຄ້າແຮ່ ຈຳກັດ");
  assert.equal(row.plate, "ກກ 1234");
  assert.equal(row.type, "ລົດຂົນສົ່ງ");
  assert.equal(row.maxWeightTon, 25.5);
  assert.equal(row.status, "in_transit");
  assert.equal(row.driverName, "ທ້າວ ສົມຈິດ");
  assert.equal(row.driverLicense, "LIC-123");
  assert.equal(row.gpsEnabled, true);
  assert.equal(row.gpsImei, "8675309");
  assert.equal(row.lat, 17.9757);
  assert.equal(row.lng, 102.6331);
  assert.equal(row.speed, 54.7);
  assert.equal(row.lastSeen, "2026-07-05T10:30:00+07:00");
});

test("toFleetVehicle leaves map coordinates empty when no GPS point is available", () => {
  const row = toFleetVehicle({
    id: 13,
    companyId: 2581,
    category: "truck",
    plateNumber: "ກກ 5678",
    gpsEnabled: false,
    gpsStatus: "offline",
    status: "active",
  });

  assert.equal(row.status, "offline");
  assert.equal(row.lat, null);
  assert.equal(row.lng, null);
  assert.equal(row.speed, 0);
});

test("filterFleetVehicles searches plate, company, driver and GPS IMEI", () => {
  const rows = [
    toFleetVehicle({
      id: 1,
      companyId: 2581,
      companyName: "AIDC Minerals",
      plateNumber: "ກກ 1234",
      driver: "Sin Driver",
      gpsImei: "IMEI-001",
    }),
    toFleetVehicle({
      id: 2,
      companyId: 2582,
      companyName: "Other",
      plateNumber: "ຂຂ 5678",
      driver: "Other Driver",
      gpsImei: "IMEI-002",
    }),
  ];

  assert.deepEqual(
    filterFleetVehicles(rows, "sin").map((row) => row.id),
    ["1"],
  );
  assert.deepEqual(
    filterFleetVehicles(rows, "imei-002").map((row) => row.id),
    ["2"],
  );
});

test("vehicleFleetStatus prioritizes maintenance then GPS movement state", () => {
  assert.equal(vehicleFleetStatus({ status: "maintenance" }), "maintenance");
  assert.equal(
    vehicleFleetStatus({ status: "active", gpsEnabled: true, gpsStatus: "moving" }),
    "in_transit",
  );
  assert.equal(
    vehicleFleetStatus({ status: "active", gpsEnabled: true, gpsStatus: "stopped" }),
    "stopped",
  );
  assert.equal(
    vehicleFleetStatus({ status: "active", gpsEnabled: false, gpsStatus: "moving" }),
    "offline",
  );
});
