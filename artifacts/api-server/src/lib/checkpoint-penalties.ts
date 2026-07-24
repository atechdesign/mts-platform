import { DEFAULT_CHECKPOINT_PENALTY_AMOUNT_LAK } from "./checkpoint-penalty-policy";

export type CheckpointPenaltyEventType =
  | "rescheduled"
  | "no_show"
  | "late_arrival";

export const TRANSPORT_CHECKPOINT_PENALTY_LAK =
  DEFAULT_CHECKPOINT_PENALTY_AMOUNT_LAK;
export const TRANSPORT_CHECKPOINT_PENALTY_CATEGORY_CODE =
  "TRANSPORT_CHECKPOINT_SCHEDULE";
export const TRANSPORT_CHECKPOINT_PENALTY_CATEGORY_NAME =
  "Transport checkpoint schedule penalty";

type PenaltyRefInput = {
  manifestId: string;
  eventType: CheckpointPenaltyEventType;
  fromServiceDate?: string | null;
  toServiceDate?: string | null;
};

type PenaltyDetailInput = PenaltyRefInput & {
  plate?: string | null;
  checkpointId?: string | null;
  reason?: string | null;
  amountLak?: number | null;
};

export function normalizePenaltyServiceDate(
  value: string | Date | null | undefined,
): string | null {
  if (!value) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return value.toISOString().slice(0, 10);
  }
  const text = String(value).trim();
  if (!text) return null;
  const ymd = text.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? ymd : null;
}

export function shouldFineReschedule(
  fromServiceDate: string | Date | null | undefined,
  toServiceDate: string | Date | null | undefined,
): boolean {
  const fromDate = normalizePenaltyServiceDate(fromServiceDate);
  const toDate = normalizePenaltyServiceDate(toServiceDate);
  return Boolean(fromDate && toDate && fromDate !== toDate);
}

export function shouldFineLateArrival(
  bookedServiceDate: string | Date | null | undefined,
  actualServiceDate: string | Date | null | undefined,
): boolean {
  const bookedDate = normalizePenaltyServiceDate(bookedServiceDate);
  const actualDate = normalizePenaltyServiceDate(actualServiceDate);
  return Boolean(bookedDate && actualDate && bookedDate !== actualDate);
}

export function buildCheckpointPenaltyPaymentRef(
  input: PenaltyRefInput,
): string {
  const manifestId = String(input.manifestId || "").trim();
  const fromDate = normalizePenaltyServiceDate(input.fromServiceDate);
  const toDate = normalizePenaltyServiceDate(input.toServiceDate);

  if (input.eventType === "no_show") {
    return [
      "TM-PENALTY",
      input.eventType,
      manifestId,
      fromDate ?? "unknown",
    ].join(":");
  }

  return [
    "TM-PENALTY",
    input.eventType,
    manifestId,
    fromDate ?? "unknown",
    toDate ?? "unknown",
  ].join(":");
}

function eventLabel(eventType: CheckpointPenaltyEventType): string {
  switch (eventType) {
    case "rescheduled":
      return "rescheduled checkpoint booking";
    case "no_show":
      return "no-show on booked checkpoint date";
    case "late_arrival":
      return "arrived on a different checkpoint date";
    default:
      return eventType;
  }
}

export function buildCheckpointPenaltyDetail(
  input: PenaltyDetailInput,
): string {
  const parts = [
    `Event: ${eventLabel(input.eventType)}`,
    `Manifest: ${input.manifestId}`,
  ];
  if (input.plate) parts.push(`Plate: ${input.plate}`);
  if (input.checkpointId) parts.push(`Checkpoint: ${input.checkpointId}`);
  const fromDate = normalizePenaltyServiceDate(input.fromServiceDate);
  const toDate = normalizePenaltyServiceDate(input.toServiceDate);
  if (fromDate) parts.push(`Booked date: ${fromDate}`);
  if (toDate) parts.push(`Actual/new date: ${toDate}`);
  if (input.reason) parts.push(`Reason: ${input.reason}`);
  const amountLak =
    Number.isFinite(Number(input.amountLak)) && Number(input.amountLak) > 0
      ? Math.round(Number(input.amountLak))
      : TRANSPORT_CHECKPOINT_PENALTY_LAK;
  parts.push(`Penalty: ${amountLak} LAK per vehicle`);
  return parts.join(" | ");
}
