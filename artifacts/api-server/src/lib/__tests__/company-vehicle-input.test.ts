import test from "node:test";
import assert from "node:assert/strict";

import {
  normalizeCompanyVehicleInput,
  normalizeGpsStatus,
  normalizeCompanyVehicleDocumentInput,
  normalizeCompanyVehicleDocumentPatch,
} from "../company-vehicle-input";

test("normalizeCompanyVehicleInput keeps company vehicle, driver and GPS fields DB-ready", () => {
  const input = normalizeCompanyVehicleInput(
    {
      category: "truck",
      name: "  ລົດຂົນສົ່ງ  ",
      brand: "Hino",
      model: "500",
      plateNumber: " ກກ 1234 ",
      registrationNumber: "TRK-001",
      year: "2025",
      capacity: "25 ໂຕນ",
      maxWeightTon: "25.5",
      status: "active",
      lastInspection: "2026-01-01",
      nextInspection: "2026-12-31",
      driver: " ທ້າວ ສົມຈິດ ",
      driverPhone: "020-5555-0000",
      driverLicense: "LIC-123",
      driverLicenseExpiry: "2027-01-31",
      gpsEnabled: "true",
      gpsImei: "  8675309  ",
      gpsProvider: "Teltonika",
      gpsStatus: "moving",
      currentLat: "17.9757",
      currentLng: "102.6331",
      speedKph: "54.7",
      lastSeen: "2026-07-05T10:30:00+07:00",
      note: "ready",
    },
    2581,
  );

  assert.equal(input.companyId, 2581);
  assert.equal(input.category, "truck");
  assert.equal(input.name, "ລົດຂົນສົ່ງ");
  assert.equal(input.plateNumber, "ກກ 1234");
  assert.equal(input.maxWeightTon, "25.5");
  assert.equal(input.driver, "ທ້າວ ສົມຈິດ");
  assert.equal(input.driverPhone, "020-5555-0000");
  assert.equal(input.driverLicense, "LIC-123");
  assert.equal(input.driverLicenseExpiry, "2027-01-31");
  assert.equal(input.gpsEnabled, true);
  assert.equal(input.gpsImei, "8675309");
  assert.equal(input.gpsProvider, "Teltonika");
  assert.equal(input.gpsStatus, "moving");
  assert.equal(input.currentLat, "17.9757");
  assert.equal(input.currentLng, "102.6331");
  assert.equal(input.speedKph, "54.7");
  assert.equal(input.lastSeen?.toISOString(), "2026-07-05T03:30:00.000Z");
});

test("normalizeCompanyVehicleInput clamps bad numeric and GPS values to safe null/defaults", () => {
  const input = normalizeCompanyVehicleInput(
    {
      category: "",
      year: "not-a-year",
      maxWeightTon: "heavy",
      gpsEnabled: false,
      gpsStatus: "flying",
      currentLat: "north",
      currentLng: "",
      speedKph: "-",
      lastSeen: "not-a-date",
    },
    2581,
  );

  assert.equal(input.category, "truck");
  assert.equal(input.year, null);
  assert.equal(input.maxWeightTon, null);
  assert.equal(input.gpsEnabled, false);
  assert.equal(input.gpsStatus, "offline");
  assert.equal(input.currentLat, null);
  assert.equal(input.currentLng, null);
  assert.equal(input.speedKph, null);
  assert.equal(input.lastSeen, null);
});

test("normalizeGpsStatus accepts operational GPS statuses only", () => {
  assert.equal(normalizeGpsStatus("moving"), "moving");
  assert.equal(normalizeGpsStatus("stopped"), "stopped");
  assert.equal(normalizeGpsStatus("offline"), "offline");
  assert.equal(normalizeGpsStatus("maintenance"), "maintenance");
  assert.equal(normalizeGpsStatus("unknown"), "offline");
});

test("normalizeCompanyVehicleDocumentInput trims vehicle document fields", () => {
  const input = normalizeCompanyVehicleDocumentInput(
    {
      documentType: " registration ",
      documentNumber: " DOC-001 ",
      issuedDate: "2026-01-01",
      expiryDate: "2027-01-01",
      fileUrl: " /uploads/doc.pdf ",
      status: " expiring_soon ",
      notes: " checked ",
    },
    11,
  );

  assert.deepEqual(input, {
    companyVehicleId: 11,
    documentType: "registration",
    documentNumber: "DOC-001",
    issuedDate: "2026-01-01",
    expiryDate: "2027-01-01",
    fileUrl: "/uploads/doc.pdf",
    status: "expiring_soon",
    notes: "checked",
  });
});

test("normalizeCompanyVehicleDocumentPatch only includes provided document keys", () => {
  assert.deepEqual(
    normalizeCompanyVehicleDocumentPatch({
      document_number: "NEW-002",
      expiry_date: "",
      status: "expired",
    }),
    {
      documentNumber: "NEW-002",
      expiryDate: null,
      status: "expired",
    },
  );
});
