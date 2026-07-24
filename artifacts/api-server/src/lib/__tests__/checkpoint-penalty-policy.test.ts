import test from "node:test";
import assert from "node:assert/strict";

import {
  CHECKPOINT_PENALTY_POLICY_KEY,
  DEFAULT_CHECKPOINT_PENALTY_AMOUNT_LAK,
  normalizeCheckpointPenaltyPolicy,
} from "../checkpoint-penalty-policy";

test("checkpoint penalty policy uses a stable system_config key", () => {
  assert.equal(
    CHECKPOINT_PENALTY_POLICY_KEY,
    "transport_checkpoint_penalty_policy",
  );
});

test("checkpoint penalty policy accepts a configured positive LAK amount", () => {
  assert.deepEqual(
    normalizeCheckpointPenaltyPolicy({
      amountLak: 750_000,
      note: "Updated by finance",
    }),
    {
      amountLak: 750_000,
      currency: "LAK",
      note: "Updated by finance",
    },
  );
});

test("checkpoint penalty policy coerces numeric strings and rejects invalid amounts", () => {
  assert.equal(
    normalizeCheckpointPenaltyPolicy({ amountLak: "650000" }).amountLak,
    650_000,
  );
  assert.equal(
    normalizeCheckpointPenaltyPolicy({ amountLak: -1 }).amountLak,
    DEFAULT_CHECKPOINT_PENALTY_AMOUNT_LAK,
  );
  assert.equal(
    normalizeCheckpointPenaltyPolicy({ amountLak: "abc" }).amountLak,
    DEFAULT_CHECKPOINT_PENALTY_AMOUNT_LAK,
  );
});
