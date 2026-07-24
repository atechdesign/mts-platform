export type CheckpointCapacityValidationError =
  | "CHECKPOINT_REQUIRED"
  | "DATE_REQUIRED"
  | "CAPACITY_INVALID";

export type CheckpointCapacityPayload = {
  serviceDate: string;
  capacity: number;
  notes?: string;
};

export type CheckpointCapacityFormInput = {
  checkpointId: string;
  serviceDate: string;
  capacity: string | number;
  notes?: string | null;
};

export type CheckpointCapacityFormResult =
  | { ok: true; payload: CheckpointCapacityPayload }
  | { ok: false; error: CheckpointCapacityValidationError };

export function buildCheckpointCapacityPayload(
  input: CheckpointCapacityFormInput,
): CheckpointCapacityFormResult {
  const checkpointId = String(input.checkpointId ?? "").trim();
  if (!checkpointId) return { ok: false, error: "CHECKPOINT_REQUIRED" };

  const serviceDate = String(input.serviceDate ?? "").trim();
  if (!serviceDate) return { ok: false, error: "DATE_REQUIRED" };

  const capacity = Number(input.capacity);
  if (!Number.isInteger(capacity) || capacity < 0) {
    return { ok: false, error: "CAPACITY_INVALID" };
  }

  const notes = String(input.notes ?? "").trim();
  return {
    ok: true,
    payload: {
      serviceDate,
      capacity,
      ...(notes ? { notes } : {}),
    },
  };
}
