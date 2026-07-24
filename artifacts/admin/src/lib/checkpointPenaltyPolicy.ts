export const CHECKPOINT_PENALTY_POLICY_KEY =
  "transport_checkpoint_penalty_policy";
export const DEFAULT_CHECKPOINT_PENALTY_AMOUNT_LAK = 500_000;

export type CheckpointPenaltyPolicy = {
  amountLak: number;
  currency: "LAK";
  note?: string;
  updatedAt?: string;
  updatedBy?: string;
};

export function parseCheckpointPenaltyAmountLak(value: unknown): number | null {
  const amount =
    typeof value === "string" && value.trim()
      ? Number(value.replace(/,/g, ""))
      : Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return null;
  return Math.round(amount);
}

export function normalizeCheckpointPenaltyPolicy(
  value: unknown,
): CheckpointPenaltyPolicy {
  const data =
    value && typeof value === "object"
      ? (value as Record<string, unknown>)
      : {};
  const amountLak =
    parseCheckpointPenaltyAmountLak(data.amountLak) ??
    parseCheckpointPenaltyAmountLak(data.amount_lak) ??
    parseCheckpointPenaltyAmountLak(data.amount) ??
    DEFAULT_CHECKPOINT_PENALTY_AMOUNT_LAK;
  const note = String(data.note ?? "").trim();
  const updatedAt = String(data.updatedAt ?? data.updated_at ?? "").trim();
  const updatedBy = String(data.updatedBy ?? data.updated_by ?? "").trim();

  return {
    amountLak,
    currency: "LAK",
    ...(note ? { note } : {}),
    ...(updatedAt ? { updatedAt } : {}),
    ...(updatedBy ? { updatedBy } : {}),
  };
}
