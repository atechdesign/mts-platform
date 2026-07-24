import test from "node:test";
import assert from "node:assert/strict";

import { mapTransportManifestRow } from "../transportManifests";

test("mapTransportManifestRow normalizes checkpoint booking date to the Laos business date", () => {
  const manifest = mapTransportManifestRow({
    id: "QTM-001",
    checkpoint_booking_date: "2026-07-04T17:00:00.000Z",
    expected_checkpoint_at: "2026-07-05T13:00:00+07:00",
    status: "approved",
  });

  assert.equal(manifest.checkpointBookingDate, "2026-07-05");
});

test("mapTransportManifestRow preserves API date-only checkpoint booking dates", () => {
  const manifest = mapTransportManifestRow({
    id: "QTM-002",
    checkpoint_booking_date: "2026-07-05",
    expected_checkpoint_at: "2026-07-05T13:00:00+07:00",
    status: "approved",
  });

  assert.equal(manifest.checkpointBookingDate, "2026-07-05");
});
