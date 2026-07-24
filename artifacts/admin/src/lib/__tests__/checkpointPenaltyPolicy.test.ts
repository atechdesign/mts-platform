import test from "node:test";
import assert from "node:assert/strict";

import {
  CHECKPOINT_PENALTY_POLICY_KEY,
  DEFAULT_CHECKPOINT_PENALTY_AMOUNT_LAK,
  normalizeCheckpointPenaltyPolicy,
} from "../checkpointPenaltyPolicy";

test("admin checkpoint penalty policy matches the API config key", () => {
  assert.equal(
    CHECKPOINT_PENALTY_POLICY_KEY,
    "transport_checkpoint_penalty_policy",
  );
});

test("admin checkpoint penalty policy sanitizes editable LAK amounts", () => {
  assert.equal(
    normalizeCheckpointPenaltyPolicy({ amountLak: "800000" }).amountLak,
    800_000,
  );
  assert.equal(
    normalizeCheckpointPenaltyPolicy({ amountLak: "" }).amountLak,
    DEFAULT_CHECKPOINT_PENALTY_AMOUNT_LAK,
  );
});
