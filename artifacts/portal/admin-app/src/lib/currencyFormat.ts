// The USD_TO_LAK constant was removed to use the dynamic `useBcelRate` hook.
// OFFICIAL_USD_LAK_RATE is kept only as a static fallback for views that
// render before the live BCEL rate resolves (e.g. revenue summary cards).
export const OFFICIAL_USD_LAK_RATE = 20_900;

export function usdToLak(usd: number, rate: number): number {
  return usd * rate;
}

export function fmtLAKShort(kip: number, maxDecimals = 2): string {
  if (kip >= 1_000_000_000_000_000) {
    const v = kip / 1_000_000_000_000_000;
    return `${parseFloat(v.toFixed(maxDecimals)).toLocaleString("en-US")} ລ້ານຕື້ກີບ`;
  }
  if (kip >= 1_000_000_000_000) {
    const v = kip / 1_000_000_000_000;
    return `${parseFloat(v.toFixed(maxDecimals)).toLocaleString("en-US")} ພັນຕື້ກີບ`;
  }
  if (kip >= 1_000_000_000) {
    const v = kip / 1_000_000_000;
    return `${parseFloat(v.toFixed(maxDecimals)).toLocaleString("en-US")} ຕື້ກີບ`;
  }
  if (kip >= 1_000_000) {
    const v = kip / 1_000_000;
    return `${parseFloat(v.toFixed(maxDecimals)).toLocaleString("en-US")} ລ້ານກີບ`;
  }
  return `${kip.toLocaleString("en-US", { maximumFractionDigits: 0 })} ກີບ`;
}

export function fmtLAKFull(kip: number): string {
  return (
    kip.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }) + " ກີບ"
  );
}

export function fmtUSDFull(usd: number): string {
  return (
    "$" +
    usd.toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function fmtUSDShort(usd: number): string {
  if (usd >= 1_000_000_000) return `$${(usd / 1_000_000_000).toFixed(1)}B`;
  if (usd >= 1_000_000) return `$${(usd / 1_000_000).toFixed(1)}M`;
  if (usd >= 1_000) return `$${(usd / 1_000).toFixed(1)}K`;
  return `$${usd.toFixed(2)}`;
}

export function fmtLAKFromUSDShort(
  usd: number,
  rate: number,
  maxDecimals = 2,
): string {
  return fmtLAKShort(usdToLak(usd, rate), maxDecimals);
}

export function fmtLAKFromUSDFull(usd: number, rate: number): string {
  return fmtLAKFull(usdToLak(usd, rate));
}
