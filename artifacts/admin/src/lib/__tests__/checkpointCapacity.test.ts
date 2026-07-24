import test from "node:test";
import assert from "node:assert/strict";

import { buildCheckpointCapacityPayload } from "../checkpointCapacity";

test("buildCheckpointCapacityPayload accepts a whole-number daily capacity", () => {
  assert.deepEqual(
    buildCheckpointCapacityPayload({
      checkpointId: "CP-SVK",
      serviceDate: "2026-07-05",
      capacity: "30",
      notes: "  Holiday traffic plan  ",
    }),
    {
      ok: true,
      payload: {
        serviceDate: "2026-07-05",
        capacity: 30,
        notes: "Holiday traffic plan",
      },
    },
  );
});

test("buildCheckpointCapacityPayload rejects missing checkpoint or date", () => {
  assert.deepEqual(
    buildCheckpointCapacityPayload({
      checkpointId: "",
      serviceDate: "2026-07-05",
      capacity: "30",
    }),
    { ok: false, error: "CHECKPOINT_REQUIRED" },
  );

  assert.deepEqual(
    buildCheckpointCapacityPayload({
      checkpointId: "CP-SVK",
      serviceDate: "",
      capacity: "30",
    }),
    { ok: false, error: "DATE_REQUIRED" },
  );
});

test("buildCheckpointCapacityPayload rejects negative or decimal capacity", () => {
  assert.deepEqual(
    buildCheckpointCapacityPayload({
      checkpointId: "CP-SVK",
      serviceDate: "2026-07-05",
      capacity: "-1",
    }),
    { ok: false, error: "CAPACITY_INVALID" },
  );

  assert.deepEqual(
    buildCheckpointCapacityPayload({
      checkpointId: "CP-SVK",
      serviceDate: "2026-07-05",
      capacity: "30.5",
    }),
    { ok: false, error: "CAPACITY_INVALID" },
  );
});
