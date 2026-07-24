import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  TrendingUpIcon,
  TrendingDownIcon,
  RefreshCwIcon,
  CheckIcon,
  ArrowRightIcon,
  GlobeIcon,
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

type Lang = "lo" | "en";
const fontBase = "font-['Noto_Sans_Lao','Inter',sans-serif]";

interface HistoryPoint {
  date: string;
  price: number;
}

interface MarketPriceRow {
  mineral_code?: string | null;
  mineralCode?: string | null;
  mineral_name?: string | null;
  mineralName?: string | null;
  price_usd?: string | number | null;
  priceUsd?: string | number | null;
  unit?: string | null;
  source?: string | null;
  fetched_at?: string | null;
  fetchedAt?: string | null;
}

interface PriceSourceResult {
  price: number | null;
  source: string;
  unit?: string;
  fetchedAt?: string | null;
  fromCache?: boolean;
  fallback?: boolean;
  error?: string;
}

interface CommoditySource {
  id: string;
  nameLo: string;
  nameEn: string;
  unit: string;
  endpoint: string;
  color: string;
  accentBg: string;
  read: (data: Record<string, unknown>) => PriceSourceResult;
}

interface Commodity {
  id: string;
  nameLo: string;
  nameEn: string;
  unit: string;
  currency: "USD";
  currentPrice: number | null;
  change24h: number | null;
  changePct: number | null;
  color: string;
  accentBg: string;
  history: HistoryPoint[];
  source: string;
  sourceUnit?: string;
  fetchedAt: string | null;
  fromCache: boolean;
  fallback: boolean;
  status: "available" | "unavailable";
  unavailableReason?: string;
}

interface BcelRate {
  rate: number | null;
  source: string;
  fetchedAt: string | null;
  stale?: boolean;
}

interface MarketData {
  commodities: Commodity[];
  usdLakRate: BcelRate;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (typeof value === "string") {
    const parsed = Number(value.replace(/,/g, "").trim());
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

function isoFromUnknown(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : date.toISOString();
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    return new Date(value).toISOString();
  }
  return null;
}

function formatSourceTimestamp(value: string | null, lang: Lang): string {
  if (!value) return lang === "lo" ? "ບໍ່ມີເວລາອ້າງອີງ" : "No source time";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(lang === "lo" ? "lo-LA" : "en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatUsd(value: number | null, maximumFractionDigits = 2): string {
  if (value == null) return "—";
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: value >= 100 ? 0 : 2,
    maximumFractionDigits,
  })}`;
}

function formatLak(value: number | null, rate: number | null): string {
  if (value == null || rate == null) return "—";
  return `${Math.round(value * rate).toLocaleString("en-US")} ₭`;
}

function signedNumber(value: number, suffix = ""): string {
  const sign = value >= 0 ? "+" : "";
  return `${sign}${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}${suffix}`;
}

function sourceMentionsFallback(value: unknown): boolean {
  return String(value ?? "").toLowerCase().includes("fallback");
}

function normalizeCode(value: string | null | undefined): string {
  return String(value ?? "").trim().toLowerCase();
}

function historyDateLabel(value: string | null | undefined): string {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return value ?? "";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
}

function rowPrice(row: MarketPriceRow): number | null {
  return toFiniteNumber(row.price_usd ?? row.priceUsd);
}

function rowFetchedAt(row: MarketPriceRow): string | null {
  return isoFromUnknown(row.fetched_at ?? row.fetchedAt);
}

function getRowCode(row: MarketPriceRow): string {
  return normalizeCode(row.mineral_code ?? row.mineralCode);
}

async function fetchOptionalJson(
  url: string,
): Promise<{ data: Record<string, unknown> | null; error?: string }> {
  try {
    const res = await fetch(url, { credentials: "include" });
    if (!res.ok) {
      return { data: null, error: `${res.status} ${res.statusText}` };
    }
    const json = (await res.json()) as Record<string, unknown>;
    return { data: json };
  } catch (err) {
    return {
      data: null,
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

async function fetchSavedMarketRows(): Promise<MarketPriceRow[]> {
  try {
    const res = await fetch("/api/market-prices", { credentials: "include" });
    if (res.status === 401 || res.status === 403 || res.status === 404) {
      return [];
    }
    if (!res.ok) return [];
    const json = await res.json();
    if (Array.isArray(json)) return json as MarketPriceRow[];
    const maybeData = (json as { data?: unknown }).data;
    return Array.isArray(maybeData) ? (maybeData as MarketPriceRow[]) : [];
  } catch {
    return [];
  }
}

async function fetchBcelUsdLakRate(): Promise<BcelRate> {
  const result = await fetchOptionalJson("/api/bcel/exchange-rate");
  const data = result.data;
  if (!data) {
    return {
      rate: null,
      source: "BCEL",
      fetchedAt: null,
    };
  }

  const sell = toFiniteNumber(data.sell);
  const buy = toFiniteNumber(data.buy);
  return {
    rate: sell ?? buy,
    source: String(data.source ?? "BCEL"),
    fetchedAt: isoFromUnknown(data.fetchedAt),
    stale: Boolean(data.stale),
  };
}

function buildHistory(
  source: CommoditySource,
  rows: MarketPriceRow[],
  currentPrice: number | null,
  fetchedAt: string | null,
): HistoryPoint[] {
  const saved = rows
    .filter((row) => getRowCode(row) === source.id)
    .map((row) => {
      const price = rowPrice(row);
      if (price == null) return null;
      const rowTime = rowFetchedAt(row);
      return {
        date: historyDateLabel(rowTime),
        price,
        sortTime: rowTime ? new Date(rowTime).getTime() : 0,
      };
    })
    .filter(
      (point): point is HistoryPoint & { sortTime: number } => point !== null,
    )
    .sort((a, b) => a.sortTime - b.sortTime)
    .map(({ date, price }) => ({ date, price }));

  if (currentPrice != null) {
    const currentLabel = historyDateLabel(fetchedAt ?? new Date().toISOString());
    const alreadyHasCurrent =
      saved.length > 0 &&
      saved[saved.length - 1].date === currentLabel &&
      saved[saved.length - 1].price === currentPrice;
    if (!alreadyHasCurrent) {
      saved.push({ date: currentLabel, price: currentPrice });
    }
  }

  return saved.slice(-30);
}

function computeChange(
  history: HistoryPoint[],
): { change24h: number | null; changePct: number | null } {
  if (history.length < 2) return { change24h: null, changePct: null };
  const latest = history[history.length - 1].price;
  const previous = history[history.length - 2].price;
  if (!Number.isFinite(previous) || previous <= 0) {
    return { change24h: null, changePct: null };
  }
  const change24h = latest - previous;
  return {
    change24h,
    changePct: (change24h / previous) * 100,
  };
}

function getLatestSavedRow(
  source: CommoditySource,
  rows: MarketPriceRow[],
): MarketPriceRow | null {
  return (
    rows
      .filter((row) => getRowCode(row) === source.id && rowPrice(row) != null)
      .sort((a, b) => {
        const aTime = rowFetchedAt(a);
        const bTime = rowFetchedAt(b);
        return (
          (bTime ? new Date(bTime).getTime() : 0) -
          (aTime ? new Date(aTime).getTime() : 0)
        );
      })[0] ?? null
  );
}

function unavailableCommodity(
  source: CommoditySource,
  reason?: string,
): Commodity {
  return {
    ...source,
    currency: "USD",
    currentPrice: null,
    change24h: null,
    changePct: null,
    history: [],
    source: "—",
    fetchedAt: null,
    fromCache: false,
    fallback: false,
    status: "unavailable",
    unavailableReason: reason,
  };
}

async function loadCommodity(
  source: CommoditySource,
  savedRows: MarketPriceRow[],
): Promise<Commodity> {
  const latestSaved = getLatestSavedRow(source, savedRows);
  const savedPrice = latestSaved ? rowPrice(latestSaved) : null;
  const savedFetchedAt = latestSaved ? rowFetchedAt(latestSaved) : null;
  const savedSource = latestSaved?.source ?? "DB market_prices";

  const response = await fetchOptionalJson(source.endpoint);
  const live = response.data ? source.read(response.data) : null;
  const livePrice = live ? toFiniteNumber(live.price) : null;

  const currentPrice = livePrice ?? savedPrice;
  const currentSource =
    livePrice != null
      ? live?.source || source.endpoint
      : savedPrice != null
        ? `${savedSource} (DB cache)`
        : "—";
  const fetchedAt =
    (livePrice != null ? live?.fetchedAt : null) ??
    savedFetchedAt ??
    new Date().toISOString();
  const history = buildHistory(source, savedRows, currentPrice, fetchedAt);
  const change = computeChange(history);

  if (currentPrice == null) {
    return unavailableCommodity(
      source,
      response.error || live?.error || "Price source returned no price",
    );
  }

  return {
    ...source,
    currency: "USD",
    currentPrice,
    change24h: change.change24h,
    changePct: change.changePct,
    history,
    source: currentSource,
    sourceUnit: live?.unit,
    fetchedAt,
    fromCache: Boolean(live?.fromCache || (livePrice == null && savedPrice != null)),
    fallback: Boolean(live?.fallback),
    status: "available",
    unavailableReason: live?.error,
  };
}

const COMMODITY_SOURCES: CommoditySource[] = [
  {
    id: "gold",
    nameLo: "ທອງຄຳ",
    nameEn: "Gold",
    unit: "troy oz",
    endpoint: "/api/gold-price",
    color: "#f59e0b",
    accentBg: "#fffbeb",
    read: (data) => ({
      price: toFiniteNumber(data.spot ?? data.ask ?? data.bid),
      source: String(data.source ?? "Gold price API"),
      unit: "USD/troy oz",
      fetchedAt: isoFromUnknown(data.fetchedAt),
      fromCache: Boolean(data.fromCache),
      fallback: Boolean(data.fallback),
      error: typeof data.error === "string" ? data.error : undefined,
    }),
  },
  {
    id: "copper",
    nameLo: "ທອງແດງ",
    nameEn: "Copper",
    unit: "MT",
    endpoint: "/api/lme-price?type=copper",
    color: "#ea580c",
    accentBg: "#fff7ed",
    read: (data) => ({
      price: toFiniteNumber(data.price),
      source: String(data.source ?? "LME price API"),
      unit: String(data.unit ?? "USD/mt"),
      fetchedAt: new Date().toISOString(),
      fromCache: Boolean(data.fromCache),
      fallback: Boolean(data.fallback) || sourceMentionsFallback(data.source),
      error: typeof data.error === "string" ? data.error : undefined,
    }),
  },
  {
    id: "bauxite",
    nameLo: "ບໍກໄຊ",
    nameEn: "Bauxite",
    unit: "MT",
    endpoint: "/api/admin-mineral-price?type=bauxite",
    color: "#dc2626",
    accentBg: "#fef2f2",
    read: (data) => ({
      price: toFiniteNumber(data.price),
      source: String(data.source ?? "Admin mineral price"),
      unit: String(data.unit ?? "USD/mt"),
      fetchedAt: new Date().toISOString(),
      fromCache: false,
      fallback: false,
      error: typeof data.error === "string" ? data.error : undefined,
    }),
  },
  {
    id: "iron",
    nameLo: "ແຮ່ເຫຼັກ",
    nameEn: "Iron Ore",
    unit: "MT",
    endpoint: "/api/iron-ore-price?quality=62",
    color: "#64748b",
    accentBg: "#f8faff",
    read: (data) => ({
      price: toFiniteNumber(data.price),
      source: String(data.source ?? "Iron ore price API"),
      unit: "USD/mt",
      fetchedAt: new Date().toISOString(),
      fromCache: Boolean(data.fromCache),
      fallback: Boolean(data.error),
      error: typeof data.error === "string" ? data.error : undefined,
    }),
  },
  {
    id: "silver",
    nameLo: "ເງິນ",
    nameEn: "Silver",
    unit: "troy oz",
    endpoint: "/api/admin-mineral-price?type=silver",
    color: "#6366f1",
    accentBg: "#eef2ff",
    read: (data) => ({
      price: toFiniteNumber(data.price),
      source: String(data.source ?? "Admin mineral price"),
      unit: "USD/troy oz",
      fetchedAt: new Date().toISOString(),
      fromCache: false,
      fallback: false,
      error: typeof data.error === "string" ? data.error : undefined,
    }),
  },
  {
    id: "zinc",
    nameLo: "ສັງກະສີ",
    nameEn: "Zinc",
    unit: "MT",
    endpoint: "/api/lme-price?type=zinc",
    color: "#0891b2",
    accentBg: "#ecfeff",
    read: (data) => ({
      price: toFiniteNumber(data.price),
      source: String(data.source ?? "LME price API"),
      unit: String(data.unit ?? "USD/mt"),
      fetchedAt: new Date().toISOString(),
      fromCache: Boolean(data.fromCache),
      fallback: Boolean(data.fallback) || sourceMentionsFallback(data.source),
      error: typeof data.error === "string" ? data.error : undefined,
    }),
  },
  {
    id: "tin",
    nameLo: "ດີບຸກ",
    nameEn: "Tin",
    unit: "MT",
    endpoint: "/api/lme-price?type=tin",
    color: "#7c3aed",
    accentBg: "#faf5ff",
    read: (data) => ({
      price: toFiniteNumber(data.price),
      source: String(data.source ?? "LME price API"),
      unit: String(data.unit ?? "USD/mt"),
      fetchedAt: new Date().toISOString(),
      fromCache: Boolean(data.fromCache),
      fallback: Boolean(data.fallback) || sourceMentionsFallback(data.source),
      error: typeof data.error === "string" ? data.error : undefined,
    }),
  },
  {
    id: "potash",
    nameLo: "ໂປຕາສ",
    nameEn: "Potash",
    unit: "MT",
    endpoint: "/api/potash-price",
    color: "#059669",
    accentBg: "#f0fdf4",
    read: (data) => ({
      price: toFiniteNumber(data.usdPrice ?? data.price),
      source: `${String(data.sourcePrice ?? "Potash price API")} / ${String(
        data.sourceRate ?? "FX",
      )}`,
      unit: "USD/mt",
      fetchedAt: isoFromUnknown(data.fetchedAt),
      fromCache: Boolean(data.fromCache),
      fallback: String(data.sourcePrice ?? "").toLowerCase().includes("fallback"),
      error: typeof data.error === "string" ? data.error : undefined,
    }),
  },
];

async function loadMarketData(): Promise<MarketData> {
  const [savedRows, usdLakRate] = await Promise.all([
    fetchSavedMarketRows(),
    fetchBcelUsdLakRate(),
  ]);
  const commodities = await Promise.all(
    COMMODITY_SOURCES.map((source) => loadCommodity(source, savedRows)),
  );
  return { commodities, usdLakRate };
}

export function GlobalMarketPricesPage() {
  const [lang, setLang] = useState<Lang>("lo");
  const [selected, setSelected] = useState<string | null>("gold");
  const [copied, setCopied] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const unavailableCommodities = useMemo<Commodity[]>(
    () => COMMODITY_SOURCES.map((source) => unavailableCommodity(source)),
    [],
  );

  const {
    data,
    isLoading,
    isFetching,
    isError,
    refetch,
    dataUpdatedAt,
  } = useQuery<MarketData>({
    queryKey: ["/api/mineral-market/live"],
    queryFn: loadMarketData,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const commodities = data?.commodities ?? unavailableCommodities;
  const usdLakRate = data?.usdLakRate ?? {
    rate: null,
    source: "BCEL",
    fetchedAt: null,
  };

  const selectedCom = useMemo(
    () =>
      commodities.find((c) => c.id === selected) ??
      commodities.find((c) => c.status === "available") ??
      commodities[0] ??
      null,
    [commodities, selected],
  );

  const updatedAt = dataUpdatedAt ? new Date(dataUpdatedAt) : null;

  async function usePrice(c: Commodity) {
    if (c.currentPrice == null) return;
    setSaveError(null);
    try {
      await apiRequest("POST", "/api/market-prices", {
        mineralCode: c.id,
        mineralName: c.nameLo,
        priceUsd: c.currentPrice,
        unit: c.unit,
        source: c.source,
      });
      try {
        const stored = JSON.parse(
          localStorage.getItem("mts_market_prices") || "{}",
        );
        stored[c.id] = {
          price: c.currentPrice,
          unit: c.unit,
          currency: c.currency,
          name: c.nameLo,
          source: c.source,
          updatedAt: new Date().toISOString(),
        };
        localStorage.setItem("mts_market_prices", JSON.stringify(stored));
      } catch {
        /* local quick cache is optional */
      }
      setCopied(c.id);
      setTimeout(() => setCopied(null), 2000);
      void refetch();
    } catch (err) {
      setSaveError(
        lang === "lo"
          ? "ບັນທຶກລາຄາບໍ່ສຳເລັດ"
          : "Could not save this price",
      );
    }
  }

  function handleRefresh() {
    void refetch();
  }

  return (
    <div
      className={`pt-[82px] pb-6 px-4 sm:px-6 bg-[#f8faff] dark:bg-[#0f111a] min-h-screen ${fontBase}`}
    >
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] flex items-center justify-center shrink-0">
            <TrendingUpIcon className="size-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#0f172a] dark:text-white">
              {lang === "lo"
                ? "ລາຄາແຮ່ທາດຕະຫຼາດໂລກ"
                : "Global Mineral Market Prices"}
            </h1>
            <p className="text-xs text-[#94a3b8]">
              <GlobeIcon className="size-3 inline mr-1" />
              {lang === "lo"
                ? "ອ້າງອີງ: API ລາຄາ / DB cache / BCEL"
                : "Reference: price APIs / DB cache / BCEL"}{" "}
              · {lang === "lo" ? "ອັບເດດ" : "Updated"}:{" "}
              {updatedAt
                ? updatedAt.toLocaleTimeString()
                : lang === "lo"
                  ? "ກຳລັງໂຫຼດ"
                  : "Loading"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setLang((l) => (l === "lo" ? "en" : "lo"))}
            className="h-8 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] transition-colors"
          >
            {lang === "lo" ? "EN" : "ລາວ"}
          </button>
          <button
            onClick={handleRefresh}
            disabled={isFetching}
            className="flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] transition-colors disabled:opacity-60"
          >
            <RefreshCwIcon className={`size-3 ${isFetching ? "animate-spin" : ""}`} />
            {lang === "lo" ? "ໂຫຼດໃໝ່" : "Refresh"}
          </button>
        </div>
      </div>

      {(isLoading || isError || saveError) && (
        <div className="mb-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] px-4 py-3 text-xs text-[#64748b] dark:text-[#cbd5e1]">
          {isLoading &&
            (lang === "lo"
              ? "ກຳລັງໂຫຼດລາຄາຈາກ API..."
              : "Loading prices from APIs...")}
          {isError &&
            !isLoading &&
            (lang === "lo"
              ? "ດຶງຂໍ້ມູນລາຄາບໍ່ສຳເລັດ"
              : "Could not load market prices")}
          {saveError && !isLoading && !isError && saveError}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 mb-6">
        {commodities.map((c) => {
          const hasTrend = c.changePct != null && c.change24h != null;
          const isUp = (c.changePct ?? 0) >= 0;
          const isSelected = selectedCom?.id === c.id;
          const hasPrice = c.currentPrice != null;
          return (
            <button
              key={c.id}
              onClick={() => setSelected(c.id)}
              className={`text-left rounded-[20px] border p-4 transition-all ${
                isSelected
                  ? "border-[#4f46e5] ring-2 ring-[#4f46e5]/20 bg-white dark:bg-[#1a1d2e]"
                  : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:border-[#c7d2fe] dark:border-[#312e5f]"
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: c.color }}
                  />
                  <span className="text-xs font-semibold text-[#374151] dark:text-[#d1d5db] truncate">
                    {lang === "lo" ? c.nameLo : c.nameEn}
                  </span>
                </div>
                {hasTrend ? (
                  isUp ? (
                    <TrendingUpIcon className="size-3.5 text-[#059669]" />
                  ) : (
                    <TrendingDownIcon className="size-3.5 text-[#ef4444]" />
                  )
                ) : (
                  <span className="text-[10px] text-[#94a3b8]">API</span>
                )}
              </div>
              <p className="text-lg font-bold text-[#0f172a] dark:text-white font-['Inter',sans-serif] tabular-nums leading-tight">
                {formatUsd(c.currentPrice)}
              </p>
              <p className="text-[10px] text-[#94a3b8] mb-2 font-['Inter',sans-serif]">
                / {c.unit}
              </p>
              <span
                className={`inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full font-['Inter',sans-serif] ${
                  hasTrend
                    ? isUp
                      ? "bg-[#f0fdf4] text-[#059669]"
                      : "bg-[#fef2f2] text-[#ef4444]"
                    : hasPrice
                      ? "bg-[#eef2ff] text-[#4f46e5]"
                      : "bg-[#f1f5f9] text-[#64748b]"
                }`}
              >
                {hasTrend
                  ? `${isUp ? "+" : ""}${c.changePct!.toFixed(2)}%`
                  : hasPrice
                    ? lang === "lo"
                      ? "ລາຄາລ່າສຸດ"
                      : "Latest"
                    : lang === "lo"
                      ? "ບໍ່ມີລາຄາ"
                      : "No price"}
              </span>
              <p
                className={`text-[10px] mt-1.5 font-['Inter',sans-serif] ${
                  hasTrend
                    ? isUp
                      ? "text-[#059669]"
                      : "text-[#ef4444]"
                    : "text-[#94a3b8]"
                }`}
              >
                {hasTrend
                  ? `${signedNumber(c.change24h!)} USD`
                  : c.fallback
                    ? lang === "lo"
                      ? "ລາຄາສຳຮອງ"
                      : "Fallback price"
                    : c.source}
              </p>
              <div className="mt-2 h-8">
                {c.history.length > 1 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={c.history.slice(-10)}>
                      <Line
                        type="monotone"
                        dataKey="price"
                        stroke={c.color}
                        dot={false}
                        strokeWidth={1.5}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full rounded-lg bg-[#f8faff] dark:bg-[#12141f] flex items-center px-2 text-[10px] text-[#94a3b8]">
                    {lang === "lo" ? "ລາຄາປັດຈຸບັນ" : "Current only"}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {selectedCom && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
          <div className="lg:col-span-2 bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-5">
            <div className="flex items-center justify-between mb-4 gap-3">
              <div>
                <h3 className="font-semibold text-[#0f172a] dark:text-white text-sm">
                  {lang === "lo" ? selectedCom.nameLo : selectedCom.nameEn} —{" "}
                  {lang === "lo" ? "ປະຫວັດລາຄາທີ່ບັນທຶກ" : "Saved Price History"}
                </h3>
                <p className="text-[10px] text-[#94a3b8]">
                  {lang === "lo" ? "ໜ່ວຍ" : "Unit"}: {selectedCom.unit} ·{" "}
                  {selectedCom.sourceUnit ?? "USD"}
                </p>
              </div>
              <span className="text-xl font-black text-[#0f172a] dark:text-white font-['Inter',sans-serif]">
                {formatUsd(selectedCom.currentPrice)}
              </span>
            </div>
            {selectedCom.history.length > 1 ? (
              <ResponsiveContainer width="100%" height={220}>
                <LineChart
                  data={selectedCom.history}
                  margin={{ left: 0, right: 8, top: 4, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#f1f5f9"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: "#94a3b8", fontFamily: "Inter" }}
                    axisLine={false}
                    tickLine={false}
                    interval={4}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#94a3b8", fontFamily: "Inter" }}
                    axisLine={false}
                    tickLine={false}
                    domain={["auto", "auto"]}
                    tickFormatter={(v) => `$${Number(v).toLocaleString()}`}
                    width={70}
                  />
                  <Tooltip
                    formatter={(v: number) => [
                      `$${Number(v).toLocaleString()}`,
                      lang === "lo" ? "ລາຄາ" : "Price",
                    ]}
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #e2e8f0",
                      fontSize: "12px",
                      fontFamily: "Inter",
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="price"
                    stroke={selectedCom.color}
                    strokeWidth={2.5}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[220px] rounded-xl bg-[#f8faff] dark:bg-[#12141f] border border-dashed border-[#e2e8f0] dark:border-[#2d3348] flex flex-col items-center justify-center text-center px-6">
                <p className="text-sm font-semibold text-[#334155] dark:text-[#e2e8f0]">
                  {selectedCom.currentPrice == null
                    ? lang === "lo"
                      ? "ຍັງບໍ່ມີລາຄາຈາກ API"
                      : "No API price available"
                    : lang === "lo"
                      ? "ມີລາຄາປັດຈຸບັນແລ້ວ"
                      : "Current price loaded"}
                </p>
                <p className="mt-1 text-xs text-[#94a3b8] max-w-md">
                  {selectedCom.currentPrice == null
                    ? selectedCom.unavailableReason ??
                      (lang === "lo"
                        ? "source ນີ້ຍັງບໍ່ມີລາຄາໃນລະບົບ"
                        : "This source has no configured price yet")
                    : lang === "lo"
                      ? "ກຣາຟຈະສະແດງເມື່ອມີປະຫວັດລາຄາໃນ DB ຫຼາຍກວ່າ 1 ຈຸດ"
                      : "The chart appears after the DB has more than one saved point"}
                </p>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-5 flex flex-col gap-4">
            <h3 className="font-semibold text-[#0f172a] dark:text-white text-sm">
              {lang === "lo" ? "ນຳໃຊ້ລາຄາ" : "Use This Price"}
            </h3>

            <div className="bg-[#f8faff] dark:bg-[#12141f] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] p-4">
              <p className="text-[10px] text-[#94a3b8] mb-1">
                {lang === "lo" ? "ລາຄາປັດຈຸບັນ" : "Current Price"}
              </p>
              <p className="text-2xl font-black text-[#0f172a] dark:text-white font-['Inter',sans-serif]">
                {formatUsd(selectedCom.currentPrice)}
              </p>
              <p className="text-xs text-[#64748b] font-['Inter',sans-serif]">
                per {selectedCom.unit}
              </p>
              <div className="mt-3 pt-3 border-t border-[#e2e8f0] dark:border-[#2d3348]">
                <p className="text-[10px] text-[#94a3b8] mb-1">≈ LAK</p>
                <p className="text-base font-bold text-[#4f46e5] font-['Inter',sans-serif]">
                  {formatLak(selectedCom.currentPrice, usdLakRate.rate)}
                </p>
                <p className="text-[10px] text-[#94a3b8]">
                  USD/LAK:{" "}
                  {usdLakRate.rate
                    ? usdLakRate.rate.toLocaleString("en-US")
                    : "—"}{" "}
                  {usdLakRate.source}
                </p>
              </div>
            </div>

            <div
              className={`rounded-xl p-3 ${
                selectedCom.changePct == null
                  ? "bg-[#f8faff] dark:bg-[#12141f]"
                  : selectedCom.changePct >= 0
                    ? "bg-[#f0fdf4]"
                    : "bg-[#fef2f2]"
              }`}
            >
              <p className="text-[10px] text-[#94a3b8] mb-1">
                {lang === "lo" ? "ປ່ຽນແປງຈາກຈຸດກ່ອນໜ້າ" : "Change From Previous Point"}
              </p>
              <p
                className={`text-sm font-bold font-['Inter',sans-serif] ${
                  selectedCom.changePct == null
                    ? "text-[#64748b]"
                    : selectedCom.changePct >= 0
                      ? "text-[#059669]"
                      : "text-[#ef4444]"
                }`}
              >
                {selectedCom.changePct == null || selectedCom.change24h == null
                  ? lang === "lo"
                    ? "ຍັງບໍ່ມີປະຫວັດປຽບທຽບ"
                    : "No comparison history yet"
                  : `${signedNumber(selectedCom.change24h)} USD (${signedNumber(
                      selectedCom.changePct,
                      "%",
                    )})`}
              </p>
            </div>

            <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] p-3">
              <p className="text-[10px] text-[#94a3b8]">
                {lang === "lo" ? "ແຫຼ່ງຂໍ້ມູນ" : "Source"}
              </p>
              <p className="mt-1 text-xs font-semibold text-[#334155] dark:text-[#e2e8f0] break-words">
                {selectedCom.source}
              </p>
              <p className="mt-1 text-[10px] text-[#94a3b8]">
                {formatSourceTimestamp(selectedCom.fetchedAt, lang)}
              </p>
              {selectedCom.fallback && (
                <p className="mt-2 text-[10px] font-semibold text-[#b45309]">
                  {lang === "lo" ? "ໝາຍເຫດ: source ໃຊ້ລາຄາສຳຮອງ" : "Note: source is using a fallback price"}
                </p>
              )}
            </div>

            <button
              onClick={() => usePrice(selectedCom)}
              disabled={selectedCom.currentPrice == null}
              className={`flex items-center justify-center gap-2 h-10 rounded-xl text-sm font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-60 ${
                copied === selectedCom.id
                  ? "bg-[#059669] text-white"
                  : "bg-[#4f46e5] hover:bg-[#3f38b7] text-white"
              }`}
            >
              {copied === selectedCom.id ? (
                <>
                  <CheckIcon className="size-4" />
                  {lang === "lo" ? "ບັນທຶກລາຄາແລ້ວ!" : "Price Saved!"}
                </>
              ) : (
                <>
                  <ArrowRightIcon className="size-4" />
                  {lang === "lo" ? "ນຳໃຊ້ລາຄານີ້" : "Use in Calculations"}
                </>
              )}
            </button>
            <p className="text-[10px] text-[#94a3b8] text-center">
              {lang === "lo"
                ? "ລາຄາຈະຖືກບັນທຶກເຂົ້າ DB market_prices ແລະ cache ໃນເຄື່ອງນີ້"
                : "The price is saved to DB market_prices and this browser cache"}
            </p>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] overflow-x-auto">
        <div className="px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3">
          <p className="text-xs font-semibold text-[#374151] dark:text-[#d1d5db]">
            {lang === "lo" ? "ຕາຕະລາງລາຄາທັງໝົດ" : "Full Price Table"}
          </p>
          <p className="text-[10px] text-[#94a3b8]">
            {lang === "lo" ? "ລາຄາໃນ USD" : "Prices in USD"}
          </p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-[#f8f9fc] dark:bg-[#0f1117]">
              {[
                lang === "lo" ? "ແຮ່ທາດ" : "Commodity",
                lang === "lo" ? "ລາຄາ (ໂດລາ)" : "Price (USD)",
                lang === "lo" ? "ໜ່ວຍ" : "Unit",
                lang === "lo" ? "ປ່ຽນຈາກຈຸດກ່ອນ" : "Change",
                lang === "lo" ? "ລາຄາ (LAK)" : "Price (LAK)",
                lang === "lo" ? "ແຫຼ່ງຂໍ້ມູນ" : "Source",
                lang === "lo" ? "ນຳໃຊ້" : "Action",
              ].map((h) => (
                <th
                  key={h}
                  className={`text-left px-4 py-2.5 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {commodities.map((c) => {
              const hasTrend = c.changePct != null;
              const isUp = (c.changePct ?? 0) >= 0;
              return (
                <tr
                  key={c.id}
                  onClick={() => setSelected(c.id)}
                  className={`border-t border-[#f1f5f9] dark:border-[#1e2235] cursor-pointer transition-colors ${
                    selectedCom?.id === c.id
                      ? "bg-[#eef2ff] dark:bg-[#1e1b4b]"
                      : "hover:bg-[#f8f9fc] dark:hover:bg-[#12141f]"
                  }`}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: c.color }}
                      />
                      <span
                        className={`font-semibold text-[#0f172a] dark:text-white text-xs ${fontBase}`}
                      >
                        {lang === "lo" ? c.nameLo : c.nameEn}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-bold text-[#0f172a] dark:text-white font-['Inter',sans-serif] tabular-nums">
                    {formatUsd(c.currentPrice)}
                  </td>
                  <td className="px-4 py-3 text-[#64748b] text-xs">{c.unit}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      {hasTrend ? (
                        isUp ? (
                          <TrendingUpIcon className="size-3 text-[#059669]" />
                        ) : (
                          <TrendingDownIcon className="size-3 text-[#ef4444]" />
                        )
                      ) : null}
                      <span
                        className={`text-xs font-semibold font-['Inter',sans-serif] ${
                          hasTrend
                            ? isUp
                              ? "text-[#059669]"
                              : "text-[#ef4444]"
                            : "text-[#94a3b8]"
                        }`}
                      >
                        {hasTrend
                          ? `${isUp ? "+" : ""}${c.changePct!.toFixed(2)}%`
                          : "—"}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-[#4f46e5] font-['Inter',sans-serif] tabular-nums text-xs">
                    {formatLak(c.currentPrice, usdLakRate.rate)}
                  </td>
                  <td className="px-4 py-3 text-[#64748b] text-[11px] max-w-[220px]">
                    <span className="line-clamp-2">{c.source}</span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        void usePrice(c);
                      }}
                      disabled={c.currentPrice == null}
                      className={`flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                        copied === c.id
                          ? "bg-[#f0fdf4] text-[#059669] border border-emerald-200"
                          : "bg-[#eef2ff] text-[#4f46e5] hover:bg-[#4f46e5] hover:text-white border border-[#c7d2fe] dark:border-[#312e5f]"
                      } ${fontBase}`}
                    >
                      {copied === c.id ? (
                        <CheckIcon className="size-3" />
                      ) : (
                        <ArrowRightIcon className="size-3" />
                      )}
                      {copied === c.id
                        ? lang === "lo"
                          ? "ບັນທຶກ!"
                          : "Saved!"
                        : lang === "lo"
                          ? "ນຳໃຊ້"
                          : "Use"}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default GlobalMarketPricesPage;
