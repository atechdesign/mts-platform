import test from "node:test";
import assert from "node:assert/strict";

import {
  TRANSPORT_CHECKPOINT_PENALTY_LAK,
  buildCheckpointPenaltyDetail,
  buildCheckpointPenaltyPaymentRef,
  shouldFineLateArrival,
  shouldFineReschedule,
} from "../checkpoint-penalties";

test("transport checkpoint penalty is fixed at 500,000 LAK per vehicle event", () => {
  assert.equal(TRANSPORT_CHECKPOINT_PENALTY_LAK, 500_000);
});

test("reschedule is fined only when the service date changes", () => {
  assert.equal(shouldFineReschedule("2026-07-05", "2026-07-06"), true);
  assert.equal(shouldFineReschedule("2026-07-05", "2026-07-05"), false);
  assert.equal(shouldFineReschedule(null, "2026-07-06"), false);
});

test("late arrival is fined when actual checkpoint date differs from booked date", () => {
  assert.equal(shouldFineLateArrival("2026-07-05", "2026-07-07"), true);
  assert.equal(shouldFineLateArrival("2026-07-07", "2026-07-07"), false);
  assert.equal(shouldFineLateArrival(null, "2026-07-07"), false);
});

test("payment ref is stable and unique per manifest event/date transition", () => {
  assert.equal(
    buildCheckpointPenaltyPaymentRef({
      manifestId: "QTM-1",
      eventType: "rescheduled",
      fromServiceDate: "2026-07-05",
      toServiceDate: "2026-07-06",
    }),
    "TM-PENALTY:rescheduled:QTM-1:2026-07-05:2026-07-06",
  );
  assert.equal(
    buildCheckpointPenaltyPaymentRef({
      manifestId: "QTM-1",
      eventType: "no_show",
      fromServiceDate: "2026-07-05",
    }),
    "TM-PENALTY:no_show:QTM-1:2026-07-05",
  );
});

test("detail includes enough audit context for the fines page", () => {
  const detail = buildCheckpointPenaltyDetail({
    eventType: "late_arrival",
    manifestId: "QTM-1",
    plate: "AIDC-2581-01",
    checkpointId: "CP-SVK",
    fromServiceDate: "2026-07-05",
    toServiceDate: "2026-07-07",
    reason: "Arrived two days late",
  });

  assert.match(detail, /QTM-1/);
  assert.match(detail, /AIDC-2581-01/);
  assert.match(detail, /CP-SVK/);
  assert.match(detail, /2026-07-05/);
  assert.match(detail, /2026-07-07/);
  assert.match(detail, /Arrived two days late/);
});
