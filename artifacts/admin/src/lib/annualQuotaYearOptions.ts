const FUTURE_YEAR_COUNT = 3;

export function buildAnnualQuotaYearOptions(currentYear: number): string[] {
  const startYear = Number.isFinite(currentYear)
    ? Math.trunc(currentYear)
    : new Date().getFullYear();

  return Array.from({ length: FUTURE_YEAR_COUNT + 1 }, (_, index) =>
    String(startYear + index),
  );
}
