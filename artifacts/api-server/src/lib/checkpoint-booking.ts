export const QUOTA_COUNTING_BOOKING_STATUSES = [
  "booked",
  "arrived",
  "closed",
  "completed",
  "exported",
] as const;

const QUOTA_COUNTING_STATUS_SET = new Set<string>(
  QUOTA_COUNTING_BOOKING_STATUSES,
);

export function isQuotaCountingBookingStatus(status: unknown): boolean {
  return QUOTA_COUNTING_STATUS_SET.has(
    String(status ?? "")
      .trim()
      .toLowerCase(),
  );
}

export function toCheckpointBookingDate(
  expectedCheckpointAt: string | Date,
  timezone: "Asia/Vientiane" = "Asia/Vientiane",
): string {
  const date =
    expectedCheckpointAt instanceof Date
      ? expectedCheckpointAt
      : new Date(expectedCheckpointAt);

  if (Number.isNaN(date.getTime())) {
    throw new Error("expectedCheckpointAt must be a valid date");
  }

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("expectedCheckpointAt must be a valid date");
  }

  return `${year}-${month}-${day}`;
}

export function computeRemainingSlots(params: {
  capacity: number;
  bookedCount: number;
}): number {
  const capacity = Number.isFinite(params.capacity) ? params.capacity : 0;
  const bookedCount = Number.isFinite(params.bookedCount) ? params.bookedCount : 0;
  return Math.max(Math.trunc(capacity) - Math.trunc(bookedCount), 0);
}
