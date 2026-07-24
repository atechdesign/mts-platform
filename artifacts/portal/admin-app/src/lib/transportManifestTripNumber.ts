export type TransportManifestTripNumberRow = {
  id: string;
  createdAt?: string | null;
};

function toManifestTripDateKey(value: string | null | undefined): string | null {
  if (!value) return null;
  const text = String(value).trim();
  const isoDate = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoDate) return `${isoDate[1]}-${isoDate[2]}-${isoDate[3]}`;

  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return null;

  const yyyy = String(date.getFullYear()).padStart(4, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function toComparableTime(value: string | null | undefined): number {
  if (!value) return 0;
  const time = Date.parse(value);
  return Number.isFinite(time) ? time : 0;
}

export function formatManifestTripNumber(
  row: TransportManifestTripNumberRow,
  allRows: TransportManifestTripNumberRow[],
): string {
  const dateKey = toManifestTripDateKey(row.createdAt);
  if (!dateKey) return row.id;

  const [yyyy, mm, dd] = dateKey.split("-");
  if (!yyyy || !mm || !dd) return row.id;

  const sameDayRows = allRows
    .filter((candidate) => toManifestTripDateKey(candidate.createdAt) === dateKey)
    .sort((a, b) => {
      const byTime = toComparableTime(a.createdAt) - toComparableTime(b.createdAt);
      if (byTime !== 0) return byTime;
      return a.id.localeCompare(b.id);
    });

  const index = sameDayRows.findIndex((candidate) => candidate.id === row.id);
  if (index < 0) return row.id;

  const yy = yyyy.slice(-2);
  const sequence = String(index + 1).padStart(4, "0");
  return `QTM-${yy}${mm}${dd}-${sequence}`;
}
