import test from "node:test";
import assert from "node:assert/strict";

import {
  computeRemainingSlots,
  isQuotaCountingBookingStatus,
  toCheckpointBookingDate,
} from "../checkpoint-booking";

test("toCheckpointBookingDate keeps the local Asia/Vientiane checkpoint date", () => {
  assert.equal(
    toCheckpointBookingDate("2026-07-05T23:30:00+07:00"),
    "2026-07-05",
  );
});

test("toCheckpointBookingDate normalizes UTC time into Asia/Vientiane date", () => {
  assert.equal(
    toCheckpointBookingDate("2026-07-05T18:30:00Z"),
    "2026-07-06",
  );
});

test("toCheckpointBookingDate rejects invalid dates", () => {
  assert.throws(
    () => toCheckpointBookingDate("not-a-date"),
    /expectedCheckpointAt must be a valid date/,
  );
});

test("computeRemainingSlots never returns a negative number", () => {
  assert.equal(computeRemainingSlots({ capacity: 30, bookedCount: 1 }), 29);
  assert.equal(computeRemainingSlots({ capacity: 30, bookedCount: 31 }), 0);
});

test("isQuotaCountingBookingStatus counts active and completed bookings only", () => {
  assert.equal(isQuotaCountingBookingStatus("booked"), true);
  assert.equal(isQuotaCountingBookingStatus("arrived"), true);
  assert.equal(isQuotaCountingBookingStatus("closed"), true);
  assert.equal(isQuotaCountingBookingStatus("completed"), true);
  assert.equal(isQuotaCountingBookingStatus("exported"), true);
  assert.equal(isQuotaCountingBookingStatus("cancelled"), false);
  assert.equal(isQuotaCountingBookingStatus("rejected"), false);
  assert.equal(isQuotaCountingBookingStatus("flagged"), false);
  assert.equal(isQuotaCountingBookingStatus("no_show"), false);
});
