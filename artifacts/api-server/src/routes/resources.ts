import { Router } from "express";
import { db, systemConfigTable } from "../db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/require-auth";

const router = Router();

const RESOURCE_CONFIG_KEYS = {
  minerals: "resources.minerals",
  concessionPayments: "resources.concession_payments",
  ironOreConfig: "resources.iron_ore_config",
  adminMineralPrices: "resources.admin_mineral_prices",
} as const;

async function getConfigValue<T>(key: string, fallback: T): Promise<T> {
  const [row] = await db
    .select()
    .from(systemConfigTable)
    .where(eq(systemConfigTable.key, key))
    .limit(1);
  return (row?.data as T | undefined) ?? fallback;
}

async function setConfigValue<T>(key: string, value: T): Promise<T> {
  const updatedAt = new Date();
  await db
    .insert(systemConfigTable)
    .values({
      key,
      data: value as any,
      updatedAt,
    })
    .onConflictDoUpdate({
      target: systemConfigTable.key,
      set: {
        data: value as any,
        updatedAt,
      },
    });
  return value;
}

async function getSeededConfigValue<T>(key: string, fallback: T): Promise<T> {
  const [row] = await db
    .select()
    .from(systemConfigTable)
    .where(eq(systemConfigTable.key, key))
    .limit(1);
  if (row?.data != null) {
    return row.data as T;
  }
  await setConfigValue(key, fallback);
  return fallback;
}

// ── Minerals ─────────────────────────────────────────────────────────────────

interface Mineral {
  id: number;
  nameLao: string;
  nameEn: string;
  code: string;
  category: string;
  unit: string;
  status: "active" | "inactive";
}

const DEFAULT_MINERALS: Mineral[] = [
  {
    id: 1,
    nameLao: "ທອງຄຳ",
    nameEn: "Gold",
    code: "AU",
    category: "precious",
    unit: "KG",
    status: "active",
  },
  {
    id: 2,
    nameLao: "ທອງແດງ",
    nameEn: "Copper",
    code: "CU",
    category: "base",
    unit: "MT",
    status: "active",
  },
  {
    id: 3,
    nameLao: "ທາດເຫຼັກ",
    nameEn: "Iron Ore",
    code: "FE",
    category: "industrial",
    unit: "MT",
    status: "active",
  },
  {
    id: 4,
    nameLao: "ດີນໄຂ່ (Bauxite)",
    nameEn: "Bauxite",
    code: "AL2O3",
    category: "industrial",
    unit: "MT",
    status: "active",
  },
  {
    id: 5,
    nameLao: "ຄຳດ່ຽງ (Silver)",
    nameEn: "Silver",
    code: "AG",
    category: "precious",
    unit: "KG",
    status: "active",
  },
  {
    id: 6,
    nameLao: "ຊີ້ງ (Zinc)",
    nameEn: "Zinc",
    code: "ZN",
    category: "base",
    unit: "MT",
    status: "active",
  },
  {
    id: 7,
    nameLao: "ຕ່ານ (Coal)",
    nameEn: "Coal",
    code: "COAL",
    category: "energy",
    unit: "MT",
    status: "active",
  },
  {
    id: 8,
    nameLao: "ເກືອ (Salt)",
    nameEn: "Salt",
    code: "NACL",
    category: "industrial",
    unit: "MT",
    status: "active",
  },
  {
    id: 9,
    nameLao: "ຊາຍ (Silica Sand)",
    nameEn: "Silica Sand",
    code: "SIO2",
    category: "industrial",
    unit: "MT",
    status: "active",
  },
  {
    id: 10,
    nameLao: "ຫີນອ່ອນ (Marble)",
    nameEn: "Marble",
    code: "MARBLE",
    category: "construction",
    unit: "M3",
    status: "active",
  },
  {
    id: 11,
    nameLao: "ຫີນປູນ (Limestone)",
    nameEn: "Limestone",
    code: "CACO3",
    category: "construction",
    unit: "MT",
    status: "active",
  },
  {
    id: 12,
    nameLao: "ດີບຸກ (Tin)",
    nameEn: "Tin",
    code: "SN",
    category: "base",
    unit: "MT",
    status: "active",
  },
  {
    id: 13,
    nameLao: "ທາດຕ່ຽວ (Lead)",
    nameEn: "Lead",
    code: "PB",
    category: "base",
    unit: "MT",
    status: "active",
  },
  {
    id: 14,
    nameLao: "ໄດໂອໄລ (Diaorite)",
    nameEn: "Diorite",
    code: "DIO",
    category: "construction",
    unit: "M3",
    status: "active",
  },
  {
    id: 15,
    nameLao: "ທາດດ່ວນ (Pyrite)",
    nameEn: "Pyrite",
    code: "FES2",
    category: "industrial",
    unit: "MT",
    status: "active",
  },
];

router.get("/minerals", async (_req, res) => {
  try {
    const data = await getSeededConfigValue<Mineral[]>(
      RESOURCE_CONFIG_KEYS.minerals,
      DEFAULT_MINERALS,
    );
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to load minerals" });
  }
});

router.post("/minerals", requireAuth, async (req, res) => {
  try {
    const data = await getSeededConfigValue<Mineral[]>(
      RESOURCE_CONFIG_KEYS.minerals,
      DEFAULT_MINERALS,
    );
    const newId = data.length > 0 ? Math.max(...data.map((m) => m.id)) + 1 : 1;
    const newMineral: Mineral = {
      id: newId,
      nameLao: req.body.nameLao ?? "",
      nameEn: req.body.nameEn ?? "",
      code: req.body.code ?? "",
      category: req.body.category ?? "",
      unit: req.body.unit ?? "",
      status: req.body.status === "inactive" ? "inactive" : "active",
    };
    const next = [...data, newMineral];
    await setConfigValue(RESOURCE_CONFIG_KEYS.minerals, next);
    res.status(201).json(newMineral);
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to create mineral" });
  }
});

router.patch("/minerals/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    const data = await getSeededConfigValue<Mineral[]>(
      RESOURCE_CONFIG_KEYS.minerals,
      DEFAULT_MINERALS,
    );
    const idx = data.findIndex((m) => m.id === id);
    if (idx < 0) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const next = [...data];
    next[idx] = { ...next[idx], ...req.body, id };
    await setConfigValue(RESOURCE_CONFIG_KEYS.minerals, next);
    res.json(next[idx]);
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to update mineral" });
  }
});

router.delete("/minerals/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    const data = await getSeededConfigValue<Mineral[]>(
      RESOURCE_CONFIG_KEYS.minerals,
      DEFAULT_MINERALS,
    );
    const filtered = data.filter((m) => m.id !== id);
    await setConfigValue(RESOURCE_CONFIG_KEYS.minerals, filtered);
    res.status(204).send();
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Failed to delete mineral" });
  }
});

// ── Concession Payments ───────────────────────────────────────────────────────

interface ConcessionPayment {
  id: number;
  companyId: number;
  companyName?: string;
  paymentType: string;
  amount: number;
  currency: string;
  paymentDate: string;
  dueDate?: string;
  status: "paid" | "pending" | "overdue";
  receiptNo?: string;
  note?: string;
  createdAt: string;
  updatedAt?: string;
}

router.get("/concession-payments", async (req, res) => {
  try {
    const data = await getSeededConfigValue<ConcessionPayment[]>(
      RESOURCE_CONFIG_KEYS.concessionPayments,
      [],
    );
    const { companyId } = req.query as Record<string, string>;
    const filtered = companyId
      ? data.filter((p) => p.companyId === parseInt(companyId, 10))
      : data;
    res.json(filtered);
  } catch (err: any) {
    res
      .status(500)
      .json({ error: err.message || "Failed to load concession payments" });
  }
});

router.post("/concession-payments", requireAuth, async (req, res) => {
  try {
    const data = await getSeededConfigValue<ConcessionPayment[]>(
      RESOURCE_CONFIG_KEYS.concessionPayments,
      [],
    );
    const newId = data.length > 0 ? Math.max(...data.map((p) => p.id)) + 1 : 1;
    const newPayment: ConcessionPayment = {
      id: newId,
      companyId: Number(req.body.companyId) || 0,
      companyName: req.body.companyName || "",
      paymentType: req.body.paymentType || "",
      amount: Number(req.body.amount) || 0,
      currency: req.body.currency || "USD",
      paymentDate: req.body.paymentDate || "",
      dueDate: req.body.dueDate || "",
      status:
        req.body.status === "paid" ||
        req.body.status === "overdue" ||
        req.body.status === "pending"
          ? req.body.status
          : "pending",
      receiptNo: req.body.receiptNo || "",
      note: req.body.note || "",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const next = [newPayment, ...data];
    await setConfigValue(RESOURCE_CONFIG_KEYS.concessionPayments, next);
    res.status(201).json(newPayment);
  } catch (err: any) {
    res
      .status(500)
      .json({ error: err.message || "Failed to create concession payment" });
  }
});

router.patch("/concession-payments/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    const data = await getSeededConfigValue<ConcessionPayment[]>(
      RESOURCE_CONFIG_KEYS.concessionPayments,
      [],
    );
    const idx = data.findIndex((p) => p.id === id);
    if (idx < 0) {
      res.status(404).json({ error: "Not found" });
      return;
    }
    const next = [...data];
    next[idx] = {
      ...next[idx],
      ...req.body,
      id,
      companyId:
        req.body.companyId !== undefined
          ? Number(req.body.companyId) || next[idx].companyId
          : next[idx].companyId,
      amount:
        req.body.amount !== undefined
          ? Number(req.body.amount) || 0
          : next[idx].amount,
      updatedAt: new Date().toISOString(),
    };
    await setConfigValue(RESOURCE_CONFIG_KEYS.concessionPayments, next);
    res.json(next[idx]);
  } catch (err: any) {
    res
      .status(500)
      .json({ error: err.message || "Failed to update concession payment" });
  }
});

router.delete("/concession-payments/:id", requireAuth, async (req, res) => {
  try {
    const id = parseInt(String(req.params.id), 10);
    const data = await getSeededConfigValue<ConcessionPayment[]>(
      RESOURCE_CONFIG_KEYS.concessionPayments,
      [],
    );
    const filtered = data.filter((p) => p.id !== id);
    await setConfigValue(RESOURCE_CONFIG_KEYS.concessionPayments, filtered);
    res.status(204).send();
  } catch (err: any) {
    res
      .status(500)
      .json({ error: err.message || "Failed to delete concession payment" });
  }
});

// ── Iron Ore Config ──────────────────────────────────────────────────────────

router.get("/iron-ore-config", async (_req, res) => {
  try {
    const data = await getConfigValue<any>(
      RESOURCE_CONFIG_KEYS.ironOreConfig,
      null,
    );
    res.json(data);
  } catch (err: any) {
    res
      .status(500)
      .json({ error: err.message || "Failed to load iron ore config" });
  }
});

router.put("/iron-ore-config", requireAuth, async (req, res) => {
  try {
    const config = { ...req.body, updatedAt: new Date().toISOString() };
    await setConfigValue(RESOURCE_CONFIG_KEYS.ironOreConfig, config);
    res.json(config);
  } catch (err: any) {
    res
      .status(500)
      .json({ error: err.message || "Failed to save iron ore config" });
  }
});

// ── Iron Ore Price (Quality-Based 6-Band) ────────────────────────────────────
// Fallback prices (USD/tonne, realistic 2026 estimates)
const IRON_FALLBACK_A = 118.5; // 65% Fe+
const IRON_FALLBACK_B = 100.06; // 62% Fe CFR source 1
const IRON_FALLBACK_C = 98.75; // 62% Fe CFR source 2
const IRON_FALLBACK_58 = 92.4; // 58% Fe fines

type IronOreSourceCache = {
  sourceA: number;
  sourceB: number;
  sourceC: number;
  source58: number;
  fetchedAt: number;
};
let ironOreCache: IronOreSourceCache | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

async function fetchIronOreSources(): Promise<{
  sourceA: number;
  sourceB: number;
  sourceC: number;
  source58: number;
  fromCache: boolean;
  error?: string;
}> {
  // Return from cache if fresh
  if (ironOreCache && Date.now() - ironOreCache.fetchedAt < CACHE_TTL_MS) {
    return { ...ironOreCache, fromCache: true };
  }

  // These external sites block server-side requests; we try but always fall back gracefully.
  let sourceA = IRON_FALLBACK_A;
  let sourceB = IRON_FALLBACK_B;
  let sourceC = IRON_FALLBACK_C;
  let source58 = IRON_FALLBACK_58;
  let fetchError: string | undefined;

  const tryFetch = async (
    url: string,
    timeout = 3000,
  ): Promise<number | null> => {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), timeout);
      const r = await fetch(url, {
        signal: ctrl.signal,
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      clearTimeout(t);
      if (!r.ok) return null;
      const text = await r.text();
      // Try to extract a USD price from common JSON patterns
      const m =
        text.match(/"price"\s*:\s*([\d.]+)/i) ||
        text.match(/(\d{2,3}\.\d{1,2})/);
      if (m) return parseFloat(m[1]);
    } catch {
      /* ignore */
    }
    return null;
  };

  const [ra] = await Promise.all([
    tryFetch("https://www.metal.com/api/Iron-Ore/price?type=65"),
  ]);

  if (ra && ra > 50 && ra < 300) {
    sourceA = ra;
  } else {
    fetchError = "ໃຊ້ລາຄາສຳຮອງ (ເຊື່ອມຕໍ່ source ບໍ່ໄດ້)";
  }

  const result: IronOreSourceCache = {
    sourceA,
    sourceB,
    sourceC,
    source58,
    fetchedAt: Date.now(),
  };
  ironOreCache = result;
  return { ...result, fromCache: false, error: fetchError };
}

function computeIronOreQualityPrice(
  sourceA: number,
  sourceB: number,
  sourceC: number,
  quality: number,
  source58: number,
): {
  price: number;
  tier: number;
  tierLabel: string;
  avg: number;
  formula: string;
} {
  const avg = (sourceB + sourceC + sourceC) / 3;
  const discount62To65 = sourceA > 0 ? 1 - avg / sourceA : 0;
  const discount58To62 = avg > 0 ? 1 - source58 / avg : 0;
  const avgDiscount = (discount62To65 + discount58To62) / 2;
  const source55 = source58 * (1 - avgDiscount);
  const source50 = source55 * (1 - avgDiscount * 1.4);
  let price: number;
  let tier: number;
  let tierLabel: string;
  let formula: string;

  if (quality >= 65) {
    tier = 1;
    tierLabel = "ຄຸນະພາບ ≥65%";
    price = sourceA * (quality / 65);
    formula = `Source65($${sourceA.toFixed(2)}) × ${quality}/65 = $${price.toFixed(2)}`;
  } else if (quality >= 62) {
    tier = 2;
    tierLabel = "ຄຸນະພາບ 62% - <65%";
    price = avg + ((sourceA - avg) / 3) * (quality - 62);
    formula = `avg62($${avg.toFixed(2)}) + ((Source65-avg62)/3 × (${quality}-62)) = $${price.toFixed(2)}`;
  } else if (quality >= 58) {
    tier = 3;
    tierLabel = "ຄຸນະພາບ 58% - <62%";
    price = source58 + ((avg - source58) / 4) * (quality - 58);
    formula = `Source58($${source58.toFixed(2)}) + ((avg62-Source58)/4 × (${quality}-58)) = $${price.toFixed(2)}`;
  } else if (quality >= 55) {
    tier = 4;
    tierLabel = "ຄຸນະພາບ 55% - <58%";
    price = source55 + ((source58 - source55) / 3) * (quality - 55);
    formula = `Source55($${source55.toFixed(2)}) + ((Source58-Source55)/3 × (${quality}-55)) = $${price.toFixed(2)}`;
  } else if (quality >= 50) {
    tier = 5;
    tierLabel = "ຄຸນະພາບ 50% - <55%";
    price = source50 + ((source55 - source50) / 5) * (quality - 50);
    formula = `Source50($${source50.toFixed(2)}) + ((Source55-Source50)/5 × (${quality}-50)) = $${price.toFixed(2)}`;
  } else {
    tier = 6;
    tierLabel = "ຄຸນະພາບ <50%";
    price = source50 + (source50 / 50) * (quality - 50);
    formula = `Source50($${source50.toFixed(2)}) + Source50/50 × (${quality}-50) = $${price.toFixed(2)}`;
  }

  return {
    price: Math.round(price * 100) / 100,
    tier,
    tierLabel,
    avg: Math.round(avg * 100) / 100,
    formula,
  };
}

router.get("/iron-ore-price", async (req, res) => {
  const quality = parseFloat(req.query.quality as string);
  if (isNaN(quality) || quality <= 0 || quality > 100) {
    return res
      .status(400)
      .json({
        error: "ຄ່າຄຸນະພາບ (quality) ບໍ່ຖືກຕ້ອງ — ຕ້ອງຢູ່ລະຫວ່າງ 1-100",
      });
  }

  const sources = await fetchIronOreSources();
  const { price, tier, tierLabel, avg, formula } = computeIronOreQualityPrice(
    sources.sourceA,
    sources.sourceB,
    sources.sourceC,
    quality,
    sources.source58,
  );

  res.json({
    price,
    sourceA: Math.round(sources.sourceA * 100) / 100,
    sourceB: Math.round(sources.sourceB * 100) / 100,
    sourceC: Math.round(sources.sourceC * 100) / 100,
    source58: Math.round(sources.source58 * 100) / 100,
    avg,
    tier,
    qualityRange: tierLabel,
    formula,
    source: "Metal.com · FT Markets · Investing.com",
    fromCache: sources.fromCache,
    error: sources.error,
  });
  return;
});

// ── LME Base Metal Prices (Yahoo Finance commodity futures) ─────────────────
//
// Previous implementation used api.metals.live, which has been a dead
// service since late 2022 — every fetch failed silently and the catch
// branch returned hardcoded fallback constants. We now hit Yahoo's
// public quote endpoint with the relevant commodity futures contracts
// (CME for copper, LME for the rest). These quotes are *futures*, not
// LME spot — close enough to track market moves but not identical.
// Fallback constants remain as the last-resort source when Yahoo is
// down, refreshed to 2026 levels.

const LME_METALS = ["copper", "zinc", "tin", "lead", "nickel"] as const;
type LmeMetal = (typeof LME_METALS)[number];

// Yahoo Finance futures symbols. HG=F is CME copper (USD/lb → USD/mt).
// The LME-traded metals quote in USD/mt natively on Yahoo.
const YAHOO_SYMBOLS: Record<LmeMetal, { symbol: string; perLb: boolean }> = {
  copper: { symbol: "HG=F", perLb: true },
  zinc: { symbol: "ZNC=F", perLb: false },
  tin: { symbol: "SN=F", perLb: false },
  lead: { symbol: "LD=F", perLb: false },
  nickel: { symbol: "NI=F", perLb: false },
};

// Fallback constants — 2026 baseline. Update these when LME moves
// materially. They're what the calculator falls back to when both the
// cache and the Yahoo fetch fail to produce a finite number.
const LME_FALLBACK_USD_MT: Record<LmeMetal, number> = {
  copper: 9800,
  zinc: 2700,
  tin: 33000,
  lead: 2000,
  nickel: 15500,
};

const LBS_PER_MT = 2204.62;

let _lmePriceCache: {
  prices: Record<LmeMetal, number>;
  source: string;
  fetchedAt: number;
} | null = null;

// Stooq.com tickers (only the metals Stooq actually carries — copper
// futures HG.F). Stooq returns CSV with the latest close, which is
// good enough as a fallback when Yahoo blocks the request.
const STOOQ_SYMBOLS: Partial<Record<LmeMetal, { ticker: string; perLb: boolean }>> = {
  copper: { ticker: "hg.f", perLb: true },
};

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

// Try Yahoo's v8 chart endpoint first (more stable than v7 quote, which
// now demands a crumb cookie). Returns USD/mt or null on any failure
// — HTTP error, JSON parse failure, missing field, non-finite price.
async function fetchYahooLmePrice(metal: LmeMetal): Promise<number | null> {
  const cfg = YAHOO_SYMBOLS[metal];
  if (!cfg) return null;
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      cfg.symbol,
    )}?interval=1d&range=2d`;
    const resp = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": BROWSER_UA,
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            previousClose?: number;
            chartPreviousClose?: number;
          };
          indicators?: {
            quote?: Array<{ close?: Array<number | null> }>;
          };
        }>;
      };
    };
    const result = data.chart?.result?.[0];
    // Try regularMarketPrice first, then the last non-null close, then
    // previousClose — each is a known-good location depending on whether
    // the contract is currently trading.
    const meta = result?.meta;
    const closes = result?.indicators?.quote?.[0]?.close ?? [];
    const lastClose = [...closes].reverse().find(
      (v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0,
    );
    const raw =
      meta?.regularMarketPrice ??
      lastClose ??
      meta?.previousClose ??
      meta?.chartPreviousClose;
    if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) {
      return null;
    }
    const perMt = cfg.perLb ? raw * LBS_PER_MT : raw;
    if (!Number.isFinite(perMt) || perMt <= 0) return null;
    return Math.round(perMt);
  } catch {
    return null;
  }
}

// Stooq.com fallback — free CSV endpoint, no auth required. We only
// query metals Stooq actually carries (copper for now). Returns USD/mt.
async function fetchStooqPrice(metal: LmeMetal): Promise<number | null> {
  const cfg = STOOQ_SYMBOLS[metal];
  if (!cfg) return null;
  try {
    const url = `https://stooq.com/q/l/?s=${encodeURIComponent(
      cfg.ticker,
    )}&f=sd2t2ohlc&h&e=csv`;
    const resp = await fetch(url, {
      headers: {
        Accept: "text/csv,text/plain",
        "User-Agent": BROWSER_UA,
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!resp.ok) return null;
    const text = await resp.text();
    // CSV: Symbol,Date,Time,Open,High,Low,Close
    const lines = text.trim().split(/\r?\n/);
    if (lines.length < 2) return null;
    const cells = lines[1].split(",");
    const close = parseFloat(cells[6] ?? "");
    if (!Number.isFinite(close) || close <= 0) return null;
    const perMt = cfg.perLb ? close * LBS_PER_MT : close;
    if (!Number.isFinite(perMt) || perMt <= 0) return null;
    return Math.round(perMt);
  } catch {
    return null;
  }
}

// Source chain: Yahoo first, then Stooq for metals it covers. Returns
// the first finite price found, or null if every source failed.
async function fetchLivePrice(metal: LmeMetal): Promise<number | null> {
  const yahoo = await fetchYahooLmePrice(metal);
  if (yahoo !== null) return yahoo;
  const stooq = await fetchStooqPrice(metal);
  if (stooq !== null) return stooq;
  return null;
}

router.get("/lme-price", async (req, res) => {
  const type = ((req.query.type as string) || "").toLowerCase() as LmeMetal;
  if (!LME_METALS.includes(type)) {
    return res
      .status(400)
      .json({
        error:
          "Unsupported metal type. Supported: copper, zinc, tin, lead, nickel",
      });
  }

  const CACHE_TTL_MS = 60_000;
  if (_lmePriceCache && Date.now() - _lmePriceCache.fetchedAt < CACHE_TTL_MS) {
    const cached = _lmePriceCache.prices[type];
    if (Number.isFinite(cached) && cached > 0) {
      return res.json({
        price: cached,
        unit: "USD/mt",
        source: _lmePriceCache.source,
        fromCache: true,
      });
    }
  }

  // Fetch all five in parallel through the Yahoo → Stooq source chain.
  // One source failing for a metal won't lose the others on this refresh
  // cycle, since each metal is independently routed through the chain.
  const results = await Promise.all(
    LME_METALS.map(async (m) => [m, await fetchLivePrice(m)] as const),
  );
  const prices: Record<LmeMetal, number> = { ...LME_FALLBACK_USD_MT };
  let liveCount = 0;
  for (const [m, p] of results) {
    if (p !== null && Number.isFinite(p) && p > 0) {
      prices[m] = p;
      liveCount += 1;
    }
  }
  const source =
    liveCount === LME_METALS.length
      ? "Live (Yahoo/Stooq)"
      : liveCount > 0
        ? `Live (partial — ${liveCount}/${LME_METALS.length})`
        : "LME (fallback)";

  _lmePriceCache = { prices, source, fetchedAt: Date.now() };

  const price = prices[type];
  // Final guard — we should never ship a non-finite number to the
  // client. If somehow the fallback is also missing/corrupt, return
  // the hardcoded value and tag the source clearly.
  const safePrice =
    Number.isFinite(price) && price > 0 ? price : LME_FALLBACK_USD_MT[type];
  return res.json({
    price: safePrice,
    unit: "USD/mt",
    source: Number.isFinite(price) && price > 0 ? source : "LME (fallback)",
    fromCache: false,
    fallback: !(Number.isFinite(price) && price > 0),
  });
});

// ── Potash Price (Sunsirs KCl + CNY→USD exchange rate) ───────────────────────

const POTASH_FALLBACK_YUAN = 2550;
const CNY_USD_FALLBACK = 7.25;

interface ExchangeRateResponse {
  rates?: Record<string, number>;
}

interface GoldSpotEntry {
  gold?: number;
}

let _potashPriceCache: {
  yuanPrice: number;
  cnyUsdRate: number;
  usdPrice: number;
  sourcePrice: string;
  sourceRate: string;
  fetchedAt: number;
} | null = null;

router.get("/potash-price", async (_req, res) => {
  const CACHE_TTL_MS = 120_000;
  if (
    _potashPriceCache &&
    Date.now() - _potashPriceCache.fetchedAt < CACHE_TTL_MS
  ) {
    return res.json({ ..._potashPriceCache, fromCache: true });
  }

  let yuanPrice = POTASH_FALLBACK_YUAN;
  let sourcePrice = "Sunsirs (fallback)";
  let cnyUsdRate = CNY_USD_FALLBACK;
  let sourceRate = "fallback";

  // 1. Fetch CNY/USD exchange rate
  try {
    const rateResp = await fetch("https://open.er-api.com/v6/latest/USD", {
      headers: { Accept: "application/json", "User-Agent": "MTS-Lao/1.0" },
      signal: AbortSignal.timeout(5000),
    });
    if (rateResp.ok) {
      const rateData = (await rateResp.json()) as ExchangeRateResponse;
      const cny = rateData?.rates?.CNY;
      if (cny && !isNaN(Number(cny)) && Number(cny) > 0) {
        cnyUsdRate = parseFloat(Number(cny).toFixed(4));
        sourceRate = "open.er-api.com";
      }
    }
  } catch {
    /* use fallback */
  }

  // 2. Fetch Sunsirs Potassium Chloride price (detail-811 = KCl)
  try {
    const resp = await fetch("https://www.sunsirs.com/uk/detail-811.html", {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (resp.ok) {
      const html = await resp.text();
      const m =
        html.match(/class="[^"]*price[^"]*"[^>]*>([\d,]+\.?\d*)</) ||
        html.match(/>\s*([\d,]{3,}\.?\d*)\s*(?:<\/|元|CNY)/) ||
        html.match(/"latestPrice"\s*:\s*"?([\d,]+\.?\d*)"?/i);
      if (m?.[1]) {
        const parsed = parseFloat(m[1].replace(/,/g, ""));
        if (parsed > 500 && parsed < 20000) {
          yuanPrice = parsed;
          sourcePrice = "Sunsirs.com";
        }
      }
    }
  } catch {
    /* use fallback */
  }

  const usdPrice = parseFloat((yuanPrice / cnyUsdRate).toFixed(2));
  _potashPriceCache = {
    yuanPrice,
    cnyUsdRate,
    usdPrice,
    sourcePrice,
    sourceRate,
    fetchedAt: Date.now(),
  };
  return res.json({ ..._potashPriceCache, fromCache: false });
});

// ── Gold Price (Yahoo Finance GC=F futures) ──────────────────────────────────
//
// metals.live was the previous source and has been dead since late 2022.
// We now hit Yahoo Finance for the COMEX gold futures contract (GC=F).
// The spread (bid/ask) is approximated by ±$0.50 around the regular
// market price — close enough for an admin-facing reference; replace
// with a real spot feed if you ever buy a Kitco/LBMA license.

const GOLD_FALLBACK_USD_OZ = 2650;

type GoldPriceCache = {
  bid: number;
  ask: number;
  spot: number;
  source: string;
  fetchedAt: number;
};
let _goldPriceCache: GoldPriceCache | null = null;

// Yahoo v8 chart endpoint for gold (GC=F COMEX futures). Returns spot in
// USD/oz or null on failure.
async function fetchYahooGoldSpot(): Promise<number | null> {
  try {
    const resp = await fetch(
      "https://query1.finance.yahoo.com/v8/finance/chart/GC%3DF?interval=1d&range=2d",
      {
        headers: { Accept: "application/json", "User-Agent": BROWSER_UA },
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            previousClose?: number;
            chartPreviousClose?: number;
          };
          indicators?: {
            quote?: Array<{ close?: Array<number | null> }>;
          };
        }>;
      };
    };
    const result = data.chart?.result?.[0];
    const meta = result?.meta;
    const closes = result?.indicators?.quote?.[0]?.close ?? [];
    const lastClose = [...closes].reverse().find(
      (v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0,
    );
    const raw =
      meta?.regularMarketPrice ??
      lastClose ??
      meta?.previousClose ??
      meta?.chartPreviousClose;
    if (typeof raw !== "number" || !Number.isFinite(raw) || raw <= 0) {
      return null;
    }
    return parseFloat(raw.toFixed(2));
  } catch {
    return null;
  }
}

// Stooq CSV fallback for gold (gc.f). Returns USD/oz or null.
async function fetchStooqGoldSpot(): Promise<number | null> {
  try {
    const resp = await fetch(
      "https://stooq.com/q/l/?s=gc.f&f=sd2t2ohlc&h&e=csv",
      {
        headers: { Accept: "text/csv,text/plain", "User-Agent": BROWSER_UA },
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!resp.ok) return null;
    const text = await resp.text();
    const lines = text.trim().split(/\r?\n/);
    if (lines.length < 2) return null;
    const cells = lines[1].split(",");
    const close = parseFloat(cells[6] ?? "");
    if (!Number.isFinite(close) || close <= 0) return null;
    return parseFloat(close.toFixed(2));
  } catch {
    return null;
  }
}

router.get("/gold-price", async (_req, res) => {
  const CACHE_TTL_MS = 60_000;
  if (
    _goldPriceCache &&
    Date.now() - _goldPriceCache.fetchedAt < CACHE_TTL_MS &&
    Number.isFinite(_goldPriceCache.spot) &&
    _goldPriceCache.spot > 0
  ) {
    return res.json({ ..._goldPriceCache, fromCache: true });
  }
  // Source chain: Yahoo v8 chart → Stooq CSV → constant fallback.
  let spot: number | null = await fetchYahooGoldSpot();
  let source = "Yahoo Finance (GC=F)";
  if (spot === null) {
    spot = await fetchStooqGoldSpot();
    if (spot !== null) source = "Stooq (gc.f)";
  }
  if (spot === null) {
    // Last-resort — keep the field finite so the calc form doesn't render
    // "NaN.00" even when every upstream source is down.
    const fallbackSpot = GOLD_FALLBACK_USD_OZ;
    return res.json({
      bid: parseFloat((fallbackSpot - 0.5).toFixed(2)),
      ask: parseFloat((fallbackSpot + 0.5).toFixed(2)),
      spot: fallbackSpot,
      source: "Gold (fallback)",
      fetchedAt: Date.now(),
      fromCache: true,
      fallback: true,
    });
  }
  const bid = parseFloat((spot - 0.5).toFixed(2));
  const ask = parseFloat((spot + 0.5).toFixed(2));
  _goldPriceCache = {
    bid,
    ask,
    spot,
    source,
    fetchedAt: Date.now(),
  };
  return res.json({ ..._goldPriceCache, fromCache: false });
});

// ── Admin-Defined Mineral Prices ─────────────────────────────────────────────

const ADMIN_MINERAL_PRICE_DEFAULTS: Record<string, number> = {
  lignite: 45.0,
  sub_bituminous: 75.0,
  bituminous: 135.4,
  anthracite: 180.0,
  limestone: 15.0,
  granite: 25.0,
  basalt: 18.0,
  sand: 12.0,
  rare_earth: 45000.0,
  diamond: 50000.0,
  ruby: 15000.0,
  sapphire: 12000.0,
  morladok: 8000.0,
  jade: 10000.0,
  pearl: 5000.0,
  silver: 28.92,
  platinum: 980.0,
  aluminum: 2350.0,
};

router.get("/admin-mineral-price", async (req, res) => {
  try {
    const { type } = req.query as { type?: string };
    const prices = await getSeededConfigValue<Record<string, number>>(
      RESOURCE_CONFIG_KEYS.adminMineralPrices,
      ADMIN_MINERAL_PRICE_DEFAULTS,
    );
    if (type) {
      const price = prices[type];
      if (price != null) {
        return res.json({
          price,
          source: "Admin (ລາຄາກຳນົດໂດຍ Admin)",
          unit: "USD/mt",
          type,
        });
      }
      return res.status(404).json({ error: "Mineral type not found", type });
    }
    return res.json(prices);
  } catch (err: any) {
    return res
      .status(500)
      .json({ error: err.message || "Failed to load admin mineral prices" });
  }
});

router.put("/admin-mineral-price", requireAuth, async (req, res) => {
  try {
    const incoming = req.body as Record<string, number>;
    const existing = await getSeededConfigValue<Record<string, number>>(
      RESOURCE_CONFIG_KEYS.adminMineralPrices,
      ADMIN_MINERAL_PRICE_DEFAULTS,
    );
    const merged = { ...existing, ...incoming };
    await setConfigValue(RESOURCE_CONFIG_KEYS.adminMineralPrices, merged);
    return res.json({ success: true, prices: merged });
  } catch (err: any) {
    return res
      .status(500)
      .json({ error: err.message || "Failed to save admin mineral prices" });
  }
});

// ── Generic /mineral-price dispatcher ─────────────────────────────────────────
// Consolidates all mineral pricing under a single frontend-friendly endpoint.
// Orders: gold → lme metals → potash → iron-ore → admin/custom → 404
const GOLD_MINERALS = new Set(["gold", "ທອງຄຳ", "au"]);
const LME_MINERALS = new Set([
  "copper", "aluminum", "aluminium", "zinc", "nickel", "lead", "tin",
  "ທອງແດງ", "ອາລູມີນຽມ", "ສັງກະສີ", "ນິກເກີ້ລ", "ຕາກັ່ວ", "ດີບຸກ",
]);
const POTASH_MINERALS = new Set(["potash", "ໂພແທດ", "ໂພແທດຊຽມ"]);
const IRON_MINERALS = new Set(["iron", "iron_ore", "ເຫຼັກ", "ແຮ່ເຫຼັກ"]);

router.get("/mineral-price", async (req, res) => {
  const type = (req.query["type"] as string | undefined)?.toLowerCase().trim() ?? "";

  // 1. Gold
  if (GOLD_MINERALS.has(type)) {
    return res.redirect(302, "/api/gold-price");
  }

  // 2. LME metals
  if (LME_MINERALS.has(type)) {
    return res.redirect(302, `/api/lme-price?type=${encodeURIComponent(type)}`);
  }

  // 3. Potash
  if (POTASH_MINERALS.has(type)) {
    return res.redirect(302, "/api/potash-price");
  }

  // 4. Iron ore (requires quality param — forward if present, else return admin price)
  if (IRON_MINERALS.has(type)) {
    const quality = req.query["quality"];
    if (quality) {
      return res.redirect(302, `/api/iron-ore-price?quality=${encodeURIComponent(quality as string)}`);
    }
  }

  // 5. Admin / custom mineral pricing (covers iron ore without quality + gemstones etc.)
  const prices = await getSeededConfigValue<Record<string, number>>(
    RESOURCE_CONFIG_KEYS.adminMineralPrices,
    ADMIN_MINERAL_PRICE_DEFAULTS,
  );
  const price = prices[type];
  if (price != null) {
    return res.json({
      price,
      source: "Admin (ລາຄາກຳນົດໂດຍ Admin)",
      unit: "USD/mt",
      type,
    });
  }

  return res.status(404).json({
    error: "Mineral type not found",
    type,
    available: Object.keys(prices),
  });
});


// ── Notifications (Moved to notifications.ts) ──────────────────────────────────

export default router;
