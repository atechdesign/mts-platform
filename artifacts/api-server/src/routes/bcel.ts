import { Router } from "express";

const router = Router();

let cache: { buy: number; sell: number; fetchedAt: number } | null = null;
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes

async function fetchBcelRate(): Promise<{ buy: number; sell: number }> {
  const res = await fetch("https://www.bcel.com.la/bcel/home.html", {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; MTS/1.0)" },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`BCEL HTTP ${res.status}`);
  const html = await res.text();

  const buyMatch = html.match(/id="usd_buy"[^>]*>([\d,]+)</);
  const sellMatch = html.match(/id="usd_sell"[^>]*>([\d,]+)</);

  if (!buyMatch || !sellMatch) throw new Error("Rate not found in BCEL page");

  const buy = parseFloat(buyMatch[1].replace(/,/g, ""));
  const sell = parseFloat(sellMatch[1].replace(/,/g, ""));
  return { buy, sell };
}

// GET /api/bcel/exchange-rate
router.get("/bcel/exchange-rate", async (_req, res) => {
  try {
    const now = Date.now();
    if (cache && now - cache.fetchedAt < CACHE_TTL_MS) {
      return res.json({
        success: true,
        buy: cache.buy,
        sell: cache.sell,
        currency: "LAK",
        pair: "USD/LAK",
        source: "BCEL",
        cached: true,
        fetchedAt: new Date(cache.fetchedAt).toISOString(),
      });
    }
    const { buy, sell } = await fetchBcelRate();
    cache = { buy, sell, fetchedAt: now };
    return res.json({
      success: true,
      buy,
      sell,
      currency: "LAK",
      pair: "USD/LAK",
      source: "BCEL",
      cached: false,
      fetchedAt: new Date(now).toISOString(),
    });
  } catch (err: any) {
    console.error("[BCEL] fetch error:", err.message);
    if (cache) {
      return res.json({
        success: true,
        buy: cache.buy,
        sell: cache.sell,
        currency: "LAK",
        pair: "USD/LAK",
        source: "BCEL",
        cached: true,
        stale: true,
        fetchedAt: new Date(cache.fetchedAt).toISOString(),
        warning: "Using cached data due to fetch error",
      });
    }
    return res.status(502).json({ success: false, error: err.message });
  }
});

export default router;
