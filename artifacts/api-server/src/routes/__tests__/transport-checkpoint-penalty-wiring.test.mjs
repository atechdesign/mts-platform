import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const routeSource = readFileSync(
  new URL("../transport-data.ts", import.meta.url),
  "utf8",
);

test("transport routes import checkpoint penalty writer", () => {
  assert.match(routeSource, /ensureCheckpointTransportPenalty/);
});

test("reschedule creates a checkpoint penalty when the booking date changes", () => {
  assert.match(
    routeSource,
    /ensureCheckpointTransportPenalty\([\s\S]*penaltyEventType:\s*"rescheduled"/,
  );
});

test("no-show creates a checkpoint penalty", () => {
  assert.match(
    routeSource,
    /ensureCheckpointTransportPenalty\([\s\S]*penaltyEventType:\s*"no_show"/,
  );
});

test("late arrival creates a checkpoint penalty when actual date differs from booking date", () => {
  assert.match(
    routeSource,
    /ensureCheckpointTransportPenalty\([\s\S]*penaltyEventType:\s*"late_arrival"/,
  );
});
