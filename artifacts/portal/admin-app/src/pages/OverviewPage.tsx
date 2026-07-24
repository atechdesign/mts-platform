import {
  useEffect,
  useMemo,
  useState,
  createContext,
  useContext,
  useCallback,
} from "react";
import { useLocation } from "wouter";
import {
  Package,
  Wallet,
  AlertTriangle,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
  Clock,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Ship,
  RefreshCw,
  Inbox,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
} from "recharts";
import { Button } from "@admin/components/ui/button";
import { Card, CardContent } from "@admin/components/ui/card";
import { Badge } from "@admin/components/ui/badge";
import { Skeleton } from "@admin/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@admin/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@admin/components/ui/sheet";
import { Progress } from "@admin/components/ui/progress";
import { cn } from "@admin/lib/utils";
import { useLanguage, type Language } from "@admin/lib/useLanguage";
import translations, { t } from "@admin/lib/translations";

// ════════════════════════════════════════════════════════════════════════════
// Live data — scoped to the logged-in company by the backend.
//   GET /api/v1/companies/me/dashboard?year=YYYY  →  { status, data: { ... } }
// The endpoint resolves the caller's OWN company server-side (via the JWT),
// so this page can never show another company's data.
//
// The payload carries a per-section `sections{}` status. That is what lets a
// card tell "the query failed" apart from "the dataset is genuinely empty" —
// a 0 is only ever rendered when the API answered 200 AND the section is `ok`.
//
// The system is single-currency: sales_declarations has no currency column, so
// every money figure in the payload is LAK. Nothing here converts anything.
// ════════════════════════════════════════════════════════════════════════════

const T = translations.companyHub;

type SectionStatus = "ok" | "error";

type SectionKey =
  | "quotas"
  | "productionVsSales"
  | "royaltyTrends"
  | "salesByMonth"
  | "declarationStats";

type DashboardSections = Record<SectionKey, SectionStatus>;

interface MineralQuota {
  id: string;
  name: string;
  /** null when mineral_types holds no real EN translation — do not echo the Lao name. */
  nameEn: string | null;
  unit: string;
  allocated: number;
  sold: number;
  /** Balance straight from quota_plans.quantity_remaining — never subtract again. */
  remaining: number;
  color: string;
  declarations: {
    id: string;
    date: string;
    tons: number;
    status: "approved" | "pending" | "rejected";
    buyer: string;
  }[];
}

interface ProductionVsSale {
  month: number; // 1-12
  produced: number;
  declared: number;
}

interface RoyaltyTrend {
  month: number; // 1-12
  amount: number; // billions LAK (ຕື້ກີບ)
}

interface DeclarationStats {
  pending: number;
  approved: number;
  rejected: number;
}

/**
 * All four figures are LAK. `unknown` holds the rows whose buyer_type was never
 * recorded — 41 of the 47 rows on file — and it is what makes the parts add up:
 *   exportValue + domesticValue + unknownValue === totalValue
 * Dropping it would take the bars below their own total, which is the shape of
 * BUG-3. It is surfaced as its own series, never folded into the other two.
 */
interface SalesBucket {
  totalValue: number;
  exportValue: number;
  domesticValue: number;
  unknownValue: number;
}

type MonthlySales = SalesBucket & { month: number };

interface DashboardData {
  companyName: string; // Lao
  companyNameEn: string; // English
  year: number;
  /** Constant "LAK" from the API — kept so an unexpected code cannot be mislabelled. */
  currency: string;
  quotas: MineralQuota[];
  productionVsSales: ProductionVsSale[];
  royaltyTrends: RoyaltyTrend[];
  declarationStats: DeclarationStats;
  salesByMonth: MonthlySales[];
  sections: DashboardSections;
}

const ALL_ERROR_SECTIONS: DashboardSections = {
  quotas: "error",
  productionVsSales: "error",
  royaltyTrends: "error",
  salesByMonth: "error",
  declarationStats: "error",
};

function emptyDashboard(year: number): DashboardData {
  return {
    companyName: "",
    companyNameEn: "",
    year,
    currency: "LAK",
    quotas: [],
    productionVsSales: [],
    royaltyTrends: [],
    declarationStats: { pending: 0, approved: 0, rejected: 0 },
    salesByMonth: [],
    sections: { ...ALL_ERROR_SECTIONS },
  };
}

/** A failed request keeps its HTTP status so 401 (re-login) stays distinct from 5xx (retry). */
class DashboardFetchError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "DashboardFetchError";
  }
}

const num = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

const sectionStatus = (v: unknown): SectionStatus =>
  v === "error" ? "error" : "ok";

function parseBucket(raw: unknown): SalesBucket {
  const b = (raw ?? {}) as Record<string, unknown>;
  return {
    totalValue: num(b.totalValue),
    exportValue: num(b.exportValue),
    domesticValue: num(b.domesticValue),
    unknownValue: num(b.unknownValue),
  };
}

/** An empty nameEn is a data gap, not a translation — keep it null so the UI can omit it. */
const optionalText = (v: unknown): string | null => {
  const s = typeof v === "string" ? v.trim() : "";
  return s ? s : null;
};

async function fetchDashboard(year: number): Promise<DashboardData> {
  // The global auth wrapper (installPortalAuthFetch) attaches the bearer token,
  // refreshes it once on 401, and only lets a 401 through when the session is
  // truly unrecoverable.
  let res: Response;
  try {
    res = await fetch(`/api/v1/companies/me/dashboard?year=${year}`, {
      credentials: "include",
    });
  } catch (err) {
    throw new DashboardFetchError(0, (err as Error)?.message || "network error");
  }
  if (!res.ok) {
    throw new DashboardFetchError(res.status, `HTTP ${res.status}`);
  }

  const json = await res.json();
  const d = (json && (json.data ?? json)) || {};
  const s = (d.sections ?? {}) as Record<string, unknown>;

  return {
    companyName: d.companyName || "",
    companyNameEn: d.companyNameEn || "",
    year: num(d.year) || year,
    currency: typeof d.currency === "string" && d.currency ? d.currency : "LAK",
    quotas: Array.isArray(d.quotas)
      ? d.quotas.map((q: Record<string, unknown>) => ({
          ...(q as unknown as MineralQuota),
          nameEn: optionalText(q.nameEn),
          allocated: num(q.allocated),
          sold: num(q.sold),
          remaining: num(q.remaining),
        }))
      : [],
    productionVsSales: Array.isArray(d.productionVsSales)
      ? d.productionVsSales.map((r: Record<string, unknown>) => ({
          month: num(r.month),
          produced: num(r.produced),
          declared: num(r.declared),
        }))
      : [],
    royaltyTrends: Array.isArray(d.royaltyTrends)
      ? d.royaltyTrends.map((r: Record<string, unknown>) => ({
          month: num(r.month),
          amount: num(r.amount),
        }))
      : [],
    declarationStats: {
      pending: num(d?.declarationStats?.pending),
      approved: num(d?.declarationStats?.approved),
      rejected: num(d?.declarationStats?.rejected),
    },
    salesByMonth: Array.isArray(d.salesByMonth)
      ? d.salesByMonth.map((r: Record<string, unknown>) => ({
          month: num(r.month),
          ...parseBucket(r),
        }))
      : [],
    sections: {
      quotas: sectionStatus(s.quotas),
      productionVsSales: sectionStatus(s.productionVsSales),
      royaltyTrends: sectionStatus(s.royaltyTrends),
      salesByMonth: sectionStatus(s.salesByMonth),
      declarationStats: sectionStatus(s.declarationStats),
    },
  };
}

// ════════════════════════════════════════════════════════════════════════════
// Theme-aware chart constants — Recharts renders raw SVG, so it gets none of
// Tailwind's dark-mode classes. Feed it the same CSS custom properties the
// rest of the page uses and dark mode comes for free.
// ════════════════════════════════════════════════════════════════════════════

const CHART_COLORS = {
  produced: "#4f46e5",
  declared: "#10b981",
  sales: "#10b981",
  export: "#4f46e5",
  domestic: "#94a3b8",
  // Amber, not another grey: "unspecified" is most of the data and a data-quality
  // problem the company can fix, so it is meant to be noticed, not blend in.
  unknown: "#f59e0b",
} as const;

const GRID_STROKE = "hsl(var(--border))";
const AXIS_TICK = { fontSize: 12, fill: "hsl(var(--muted-foreground))" };
const TOOLTIP_STYLE: React.CSSProperties = {
  background: "hsl(var(--popover))",
  color: "hsl(var(--popover-foreground))",
  border: "1px solid hsl(var(--border))",
  borderRadius: 8,
  fontSize: 12,
};
const TOOLTIP_ITEM_STYLE: React.CSSProperties = {
  color: "hsl(var(--popover-foreground))",
};

// Recharts paints legend labels in the series colour, which drops the text to
// ~2.5-3:1 against the card. Repaint them as body text; the swatch still carries
// the series colour.
const legendLabel = (value: string) => (
  <span style={{ color: "hsl(var(--foreground))" }}>{value}</span>
);

const MONTH_LABELS: { lo: string; en: string }[] = [
  { lo: "ມ.ກ.", en: "Jan" },
  { lo: "ກ.ພ.", en: "Feb" },
  { lo: "ມີ.ນ.", en: "Mar" },
  { lo: "ເມ.ສ.", en: "Apr" },
  { lo: "ພ.ພ.", en: "May" },
  { lo: "ມິ.ຖ.", en: "Jun" },
  { lo: "ກ.ລ.", en: "Jul" },
  { lo: "ສ.ຫ.", en: "Aug" },
  { lo: "ກ.ຍ.", en: "Sep" },
  { lo: "ຕ.ລ.", en: "Oct" },
  { lo: "ພ.ຈ.", en: "Nov" },
  { lo: "ທ.ວ.", en: "Dec" },
];

function monthLabel(month: number, lang: Language): string {
  const entry = MONTH_LABELS[month - 1];
  return entry ? t(entry, lang) : String(month);
}

// quota_plans.unit is free text and is stored Lao-only (plus a stray "ton").
// Translate the units the DB actually holds and pass anything else through
// untouched, so an unrecognised unit is shown as-is rather than dropped.
const UNIT_LABELS: Record<string, { lo: string; en: string }> = {
  "ໂຕນ": { lo: "ໂຕນ", en: "t" },
  ton: { lo: "ໂຕນ", en: "t" },
  tons: { lo: "ໂຕນ", en: "t" },
  "ກຣາມ": { lo: "ກຣາມ", en: "g" },
  "ກຼາມ": { lo: "ກຼາມ", en: "g" },
  "ກິໂລກຣາມ": { lo: "ກິໂລກຣາມ", en: "kg" },
};

function unitLabel(unit: string, lang: Language): string {
  const entry = UNIT_LABELS[(unit || "").trim().toLowerCase()] ?? UNIT_LABELS[(unit || "").trim()];
  return entry ? t(entry, lang) : unit;
}

/** The mineral's name in the OTHER language — null when it is missing or identical. */
function secondaryName(q: MineralQuota, lang: Language): string | null {
  const other = lang === "lo" ? q.nameEn : q.name;
  const shown = lang === "lo" ? q.name : q.nameEn || q.name;
  return other && other !== shown ? other : null;
}

// ════════════════════════════════════════════════════════════════════════════
// Helpers
// ════════════════════════════════════════════════════════════════════════════

const localeOf = (lang: Language) => (lang === "lo" ? "lo-LA" : "en-US");

function fmtNum(n: number, lang: Language, maxDecimals = 0): string {
  if (!Number.isFinite(n)) return "—";
  return n.toLocaleString(localeOf(lang), { maximumFractionDigits: maxDecimals });
}

function pct(num_: number, den: number): number {
  if (!den) return 0;
  return Math.min(100, Math.max(0, (num_ / den) * 100));
}

/** Axis ticks only: LAK sales run to 12 digits and would be clipped in full. */
function fmtCompact(n: number, lang: Language): string {
  const abs = Math.abs(n);
  if (abs >= 1e9) return `${fmtNum(n / 1e9, lang, 1)}B`;
  if (abs >= 1e6) return `${fmtNum(n / 1e6, lang, 1)}M`;
  if (abs >= 1e3) return `${fmtNum(n / 1e3, lang, 1)}K`;
  return fmtNum(n, lang);
}

/** LAK gets a proper Lao word; any other code the API might grow is shown verbatim. */
function currencyLabel(currency: string, lang: Language): string {
  return currency === "LAK" ? t(T.kip, lang) : currency;
}

interface UnitTotals {
  unit: string;
  allocated: number;
  sold: number;
  remaining: number;
}

/**
 * quota_plans.unit is per-mineral free text — grams for gold, tonnes for iron.
 * Summing across units produces a number that means nothing (and a utilisation
 * ratio that is simply wrong), so every quota total on this page is grouped by
 * unit first and only ever compared inside its own group.
 */
function totalsByUnit(quotas: MineralQuota[]): UnitTotals[] {
  const groups = new Map<string, UnitTotals>();
  for (const q of quotas) {
    const unit = (q.unit || "").trim();
    const group = groups.get(unit) ?? { unit, allocated: 0, sold: 0, remaining: 0 };
    group.allocated += q.allocated;
    group.sold += q.sold;
    group.remaining += q.remaining;
    groups.set(unit, group);
  }
  return [...groups.values()].sort((a, b) => b.remaining - a.remaining);
}

// ════════════════════════════════════════════════════════════════════════════
// Hub context — every card reads data AND its own section status from here.
// ════════════════════════════════════════════════════════════════════════════

type CardState = "loading" | "error" | "empty" | "ok";

interface HubState {
  data: DashboardData;
  loading: boolean;
  /** The whole request failed → no section has a trustworthy status. */
  failed: boolean;
  refreshing: boolean;
  retry: () => void;
  lang: Language;
}

const HubContext = createContext<HubState>({
  data: emptyDashboard(new Date().getFullYear()),
  loading: true,
  failed: false,
  refreshing: false,
  retry: () => {},
  lang: "lo",
});

const useHub = () => useContext(HubContext);

/**
 * The iron rule of this page: a card may render 0 only when the API answered
 * 200 AND that section reported `ok` AND its dataset is genuinely empty.
 * Anything else is an error state, never a zero.
 */
function useCardState(key: SectionKey, isEmpty: boolean): CardState {
  const { loading, failed, data } = useHub();
  if (loading) return "loading";
  if (failed || data.sections[key] === "error") return "error";
  return isEmpty ? "empty" : "ok";
}

// ════════════════════════════════════════════════════════════════════════════
// Shared card chrome — loading / empty / error
// ════════════════════════════════════════════════════════════════════════════

function HubCard({
  state,
  className,
  children,
}: {
  state: CardState;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card
      className={cn(
        "rounded-2xl border-border bg-card shadow-sm",
        state === "error" && "border-destructive/40",
        className,
      )}
    >
      {children}
    </Card>
  );
}

function CardTitleRow({
  icon: Icon,
  tint,
  title,
  right,
}: {
  icon: React.ElementType;
  tint: string;
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-[40px] items-start justify-between gap-2">
      <div className="flex items-center gap-2">
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl",
            tint,
          )}
        >
          <Icon className="size-5 text-white" />
        </div>
        <div className="text-sm font-semibold leading-relaxed text-foreground">
          {title}
        </div>
      </div>
      {right}
    </div>
  );
}

/** Section-level failure. Retry refetches the dashboard; only failed cards offer it. */
function CardErrorState({ minHeight = "min-h-[168px]" }: { minHeight?: string }) {
  const { lang, retry, refreshing } = useHub();
  return (
    <CardContent
      className={cn(
        "flex flex-col items-center justify-center gap-3 p-5 text-center",
        minHeight,
      )}
    >
      <AlertTriangle className="size-6 text-destructive" />
      <div>
        <div className="text-sm font-semibold leading-relaxed text-foreground">
          {t(T.loadFailed, lang)}
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          {t(T.loadFailedHint, lang)}
        </p>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="rounded-xl"
        onClick={retry}
        disabled={refreshing}
      >
        <RefreshCw className={cn("size-4", refreshing && "animate-spin")} />
        {t(T.retry, lang)}
      </Button>
    </CardContent>
  );
}

function CardEmptyState({
  icon: Icon,
  message,
  hint,
  ctaLabel,
  onCta,
  tone = "muted",
  minHeight = "min-h-[168px]",
}: {
  icon: React.ElementType;
  message: string;
  hint?: string;
  ctaLabel?: string;
  onCta?: () => void;
  tone?: "muted" | "success";
  minHeight?: string;
}) {
  return (
    <CardContent
      className={cn(
        "flex flex-col items-center justify-center gap-3 p-5 text-center",
        minHeight,
      )}
    >
      <Icon
        className={cn(
          "size-6",
          tone === "success" ? "text-emerald-600" : "text-muted-foreground/60",
        )}
      />
      <div>
        <div
          className={cn(
            "text-sm font-medium leading-relaxed",
            tone === "success" ? "text-emerald-700 dark:text-emerald-400" : "text-foreground",
          )}
        >
          {message}
        </div>
        {hint && (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
            {hint}
          </p>
        )}
      </div>
      {ctaLabel && onCta && (
        <Button variant="outline" size="sm" className="rounded-xl" onClick={onCta}>
          {ctaLabel}
          <ChevronRight className="size-4" />
        </Button>
      )}
    </CardContent>
  );
}

/** Skeletons mirror the real card's silhouette so nothing jumps when data lands. */
function KpiSkeleton() {
  return (
    <CardContent className="space-y-4 p-5">
      <div className="flex items-center gap-2">
        <Skeleton className="size-9 rounded-xl" />
        <Skeleton className="h-4 w-28" />
      </div>
      <div className="space-y-2">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-3 w-40" />
      </div>
      <div className="space-y-2 pt-1">
        <Skeleton className="h-8 w-full rounded-xl" />
        <Skeleton className="h-8 w-full rounded-xl" />
      </div>
    </CardContent>
  );
}

function ChartSkeleton({ height = "h-72" }: { height?: string }) {
  return (
    <CardContent className="p-5">
      <div className="mb-4 space-y-2">
        <Skeleton className="h-5 w-56" />
        <Skeleton className="h-3 w-72" />
      </div>
      <Skeleton className={cn("w-full rounded-xl", height)} />
    </CardContent>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Header
// ════════════════════════════════════════════════════════════════════════════

// Quota plans are granted years ahead (the DB already holds 2031 allocations),
// so the picker has to reach forward, not just back over closed years.
const YEAR_OPTIONS = (() => {
  const now = new Date().getFullYear();
  return Array.from({ length: 9 }, (_, i) => now + 5 - i);
})();

function PageHeader({
  year,
  onYearChange,
  onRefresh,
}: {
  year: number;
  onYearChange: (y: number) => void;
  onRefresh: () => void;
}) {
  const { data, lang, refreshing, loading } = useHub();
  const laoName = data.companyName || data.companyNameEn;
  const enName = data.companyNameEn || data.companyName;
  const heading = (lang === "lo" ? laoName : enName) || t(T.yourCompany, lang);

  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {t(T.kicker, lang)}
        </p>
        {loading ? (
          <Skeleton className="mt-2 h-8 w-72" />
        ) : (
          <h1 className="mt-1 text-3xl font-bold leading-relaxed tracking-tight text-foreground">
            {t(T.greeting, lang)}, {heading}
          </h1>
        )}
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {t(T.subtitle, lang)}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <Select value={String(year)} onValueChange={(v) => onYearChange(Number(v))}>
          <SelectTrigger className="h-9 w-[132px] rounded-xl border-border text-foreground">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {YEAR_OPTIONS.map((y) => (
              <SelectItem key={y} value={String(y)}>
                {t(T.year, lang)} {y}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          size="sm"
          className="h-9 rounded-xl border-border text-foreground"
          onClick={onRefresh}
          disabled={refreshing}
        >
          <RefreshCw className={cn("size-4", refreshing && "animate-spin")} />
          {t(T.refresh, lang)}
        </Button>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// K1 — Quota remaining
// ════════════════════════════════════════════════════════════════════════════

function QuotaRemainingCard() {
  const { data, lang } = useHub();
  const [, navigate] = useLocation();
  const { quotas, year } = data;
  const state = useCardState("quotas", quotas.length === 0);

  const byUnit = useMemo(() => totalsByUnit(quotas), [quotas]);
  const primary = byUnit[0];
  const rest = byUnit.slice(1);
  const mixedUnits = byUnit.length > 1;

  return (
    <HubCard state={state}>
      {state === "loading" && <KpiSkeleton />}
      {state === "error" && <CardErrorState />}
      {state === "empty" && (
        <CardEmptyState
          icon={Package}
          message={t(T.quotaEmpty, lang)}
          ctaLabel={t(T.quotaEmptyCta, lang)}
          onCta={() => navigate("/quota-management")}
        />
      )}
      {state === "ok" && (
        <CardContent className="space-y-4 p-5">
          <CardTitleRow
            icon={Package}
            tint="bg-[#4f46e5]"
            title={t(T.quotaTitle, lang)}
            right={
              <div className="flex shrink-0 items-center gap-1.5">
                {mixedUnits && (
                  <Badge
                    variant="secondary"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    {t(T.quotaMixedUnits, lang)}
                  </Badge>
                )}
                <Badge
                  variant="secondary"
                  className="text-xs font-bold tabular-nums"
                >
                  {year}
                </Badge>
              </div>
            }
          />
          <div>
            <div className="text-3xl font-bold tracking-tight tabular-nums text-foreground">
              {fmtNum(primary?.remaining ?? 0, lang)}
              <span className="ml-1.5 text-base font-semibold text-muted-foreground">
                {primary ? unitLabel(primary.unit, lang) : t(T.quotaUnits, lang)}
              </span>
            </div>
            {rest.length > 0 && (
              <div className="mt-0.5 text-xs leading-relaxed tabular-nums text-muted-foreground">
                {rest
                  .map(
                    (r) =>
                      `+ ${fmtNum(r.remaining, lang)} ${unitLabel(r.unit, lang)}`,
                  )
                  .join(" · ")}
              </div>
            )}
            {/* One utilisation line per unit. Grams and tonnes never share a
                ratio — a company holding both gets two lines, not one wrong %. */}
            <div className="mt-1 space-y-0.5">
              {byUnit.map((u) => (
                <div
                  key={u.unit}
                  className="text-xs leading-relaxed tabular-nums text-muted-foreground"
                >
                  {t(T.quotaUsed, lang)} {fmtNum(u.sold, lang)} /{" "}
                  {fmtNum(u.allocated, lang)} {unitLabel(u.unit, lang)} (
                  {pct(u.sold, u.allocated).toFixed(1)}%)
                </div>
              ))}
            </div>
          </div>
          <div className="space-y-2.5 pt-1">
            {quotas.map((q) => (
              <div key={q.id}>
                <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                  <span className="truncate font-semibold leading-relaxed text-foreground">
                    {lang === "lo" ? q.name : q.nameEn || q.name}
                  </span>
                  <span className="shrink-0 tabular-nums text-muted-foreground">
                    {t(T.quotaLeft, lang)}{" "}
                    <span className="font-bold text-foreground">
                      {fmtNum(q.remaining, lang)}
                    </span>{" "}
                    {unitLabel(q.unit, lang)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full transition-all"
                    style={{
                      width: `${pct(q.sold, q.allocated)}%`,
                      backgroundColor: q.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      )}
    </HubCard>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// K2 — Declared sales value YTD (RoyaltyTrendsChart collapsed into a sparkline)
// ════════════════════════════════════════════════════════════════════════════

function SalesValueCard() {
  const { data, lang } = useHub();
  const [, navigate] = useLocation();
  const { royaltyTrends, year } = data;
  const state = useCardState("royaltyTrends", royaltyTrends.length === 0);

  const total = royaltyTrends.reduce((s, r) => s + r.amount, 0);

  // Month-over-month means two ADJACENT CALENDAR months. The series now runs
  // Jan–Dec with zero-filled gaps, so its tail is December, not "the newest
  // figure" — reading the last two entries would compare against an empty month
  // (or, before the backfill, against whatever month happened to come last).
  // Anchor on the latest month that actually has a value and look up the one
  // immediately before it; if that month has no value, MoM is undefined and the
  // badge is hidden rather than showing a change it cannot honestly claim.
  const mom = useMemo(() => {
    const amountOf = new Map(royaltyTrends.map((r) => [r.month, r.amount]));
    const latest = royaltyTrends
      .filter((r) => r.amount > 0)
      .reduce<RoyaltyTrend | null>(
        (best, r) => (!best || r.month > best.month ? r : best),
        null,
      );
    if (!latest) return null;
    const previous = amountOf.get(latest.month - 1);
    if (previous === undefined || previous <= 0) return null;
    return {
      change: ((latest.amount - previous) / previous) * 100,
      month: latest.month,
    };
  }, [royaltyTrends]);

  const up = (mom?.change ?? 0) >= 0;

  const spark = useMemo(
    () =>
      royaltyTrends.map((r) => ({
        label: monthLabel(r.month, lang),
        amount: r.amount,
      })),
    [royaltyTrends, lang],
  );

  return (
    <HubCard state={state}>
      {state === "loading" && <KpiSkeleton />}
      {state === "error" && <CardErrorState />}
      {state === "empty" && (
        <CardEmptyState
          icon={Wallet}
          message={t(T.salesEmpty, lang)}
          ctaLabel={t(T.salesEmptyCta, lang)}
          onCta={() => navigate("/sales-declaration")}
        />
      )}
      {state === "ok" && (
        <CardContent className="space-y-4 p-5">
          <CardTitleRow
            icon={Wallet}
            tint="bg-emerald-500"
            title={t(T.salesTitle, lang)}
            right={
              mom ? (
                <Badge
                  variant="secondary"
                  title={`${monthLabel(mom.month, lang)} vs ${monthLabel(mom.month - 1, lang)}`}
                  className={cn(
                    "shrink-0 text-xs font-bold tabular-nums",
                    up
                      ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                      : "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
                  )}
                >
                  {up ? (
                    <ArrowUpRight className="size-3" />
                  ) : (
                    <ArrowDownRight className="size-3" />
                  )}
                  {up ? "+" : ""}
                  {mom.change.toFixed(1)}%
                </Badge>
              ) : undefined
            }
          />
          <div>
            <div className="text-3xl font-bold tracking-tight tabular-nums text-foreground">
              {fmtNum(total, lang, 2)}
              <span className="ml-1.5 text-base font-semibold text-muted-foreground">
                {t(T.billionKip, lang)}
              </span>
            </div>
            <div className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t(T.salesSubtitle, lang)} · {year}
            </div>
            {mom && (
              <div className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                {monthLabel(mom.month, lang)} {t(T.momVs, lang)}{" "}
                {monthLabel(mom.month - 1, lang)}
              </div>
            )}
          </div>
          <div className="h-14 pt-1">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={spark} margin={{ top: 4, right: 4, bottom: 0, left: 4 }}>
                <Tooltip
                  formatter={(v: number) => [
                    `${fmtNum(v, lang, 2)} ${t(T.billionKip, lang)}`,
                    t(T.salesTitle, lang),
                  ]}
                  contentStyle={TOOLTIP_STYLE}
                  itemStyle={TOOLTIP_ITEM_STYLE}
                  labelStyle={TOOLTIP_ITEM_STYLE}
                />
                <Line
                  type="monotone"
                  dataKey="amount"
                  stroke={CHART_COLORS.sales}
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      )}
    </HubCard>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// K3 — Action required
//
// The hero counts only what the COMPANY can act on. `pending` means the file is
// sitting with the ministry — the company cannot move it, so it is demoted to a
// grey informational row rather than driving an amber "alert" number.
// The payable-calculations and unpaid-fines counts join this card once the
// action-queue endpoints land (AI-271 §5, deferred).
// ════════════════════════════════════════════════════════════════════════════

function ActionRequiredCard() {
  const { data, lang } = useHub();
  const { declarationStats: stats } = data;
  const totalDeclarations = stats.pending + stats.approved + stats.rejected;
  const state = useCardState("declarationStats", totalDeclarations === 0);

  const rows = [
    {
      key: "rejected",
      label: t(T.rowRejected, lang),
      count: stats.rejected,
      chip: "bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
      Icon: XCircle,
      fyi: false,
    },
    {
      key: "pending",
      label: t(T.rowPendingGov, lang),
      count: stats.pending,
      chip: "bg-muted text-muted-foreground",
      Icon: Clock,
      fyi: true,
    },
    {
      key: "approved",
      label: t(T.rowApproved, lang),
      count: stats.approved,
      chip: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
      Icon: CheckCircle2,
      fyi: false,
    },
  ];

  return (
    <HubCard state={state}>
      {state === "loading" && <KpiSkeleton />}
      {state === "error" && <CardErrorState />}
      {state === "empty" && (
        <CardEmptyState
          icon={CheckCircle2}
          message={t(T.actionNone, lang)}
          tone="success"
        />
      )}
      {state === "ok" && (
        <CardContent className="space-y-4 p-5">
          <CardTitleRow
            icon={AlertTriangle}
            tint="bg-amber-500"
            title={t(T.actionTitle, lang)}
          />
          {stats.rejected > 0 ? (
            <div>
              <div className="text-3xl font-bold tracking-tight tabular-nums text-destructive">
                {fmtNum(stats.rejected, lang)}
              </div>
              <div className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {t(T.actionRejectedHint, lang)}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2 py-1">
              <CheckCircle2 className="size-6 shrink-0 text-emerald-600" />
              <span className="text-sm font-medium leading-relaxed text-emerald-700 dark:text-emerald-400">
                {t(T.actionNone, lang)}
              </span>
            </div>
          )}
          <div className="space-y-2 pt-1">
            {rows.map((r) => (
              <div
                key={r.key}
                className="flex items-center justify-between gap-2 rounded-xl border border-border px-3 py-2"
              >
                <span className="flex min-w-0 items-center gap-2 text-xs">
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-md",
                      r.chip,
                    )}
                  >
                    <r.Icon className="size-3.5" />
                  </span>
                  <span className="truncate leading-relaxed text-foreground">
                    {r.label}
                  </span>
                  {r.fyi && (
                    <Badge
                      variant="secondary"
                      className="shrink-0 text-xs font-medium text-muted-foreground"
                    >
                      {t(T.fyi, lang)}
                    </Badge>
                  )}
                </span>
                <span className="shrink-0 text-sm font-bold tabular-nums text-foreground">
                  {fmtNum(r.count, lang)}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      )}
    </HubCard>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// K4 — Export YTD (data was already in the payload; the page used to drop it)
// ════════════════════════════════════════════════════════════════════════════

function useExportTotals() {
  const { data } = useHub();
  return useMemo(() => {
    const sum = (pick: (m: MonthlySales) => number) =>
      data.salesByMonth.reduce((s, m) => s + pick(m), 0);
    return {
      exported: sum((m) => m.exportValue),
      domestic: sum((m) => m.domesticValue),
      unknown: sum((m) => m.unknownValue),
      total: sum((m) => m.totalValue),
    };
  }, [data.salesByMonth]);
}

function ExportValueCard() {
  const { data, lang } = useHub();
  const { exported, unknown, total } = useExportTotals();
  // Keyed on `total`, not `exported`. A company whose rows all have an empty
  // buyer_type exports nothing yet sells plenty — telling it "no sales declared"
  // because the export column is 0 is BUG-3 wearing a different hat. Zero exports
  // against a non-zero total is a real, honest 0, and it renders as one.
  const state = useCardState("salesByMonth", total === 0);
  const share = total > 0 ? (exported / total) * 100 : 0;
  const money = currencyLabel(data.currency, lang);

  return (
    <HubCard state={state}>
      {state === "loading" && <KpiSkeleton />}
      {state === "error" && <CardErrorState />}
      {state === "empty" && (
        <CardEmptyState icon={Ship} message={t(T.salesEmpty, lang)} />
      )}
      {state === "ok" && (
        <CardContent className="space-y-4 p-5">
          <CardTitleRow
            icon={Ship}
            tint="bg-sky-500"
            title={t(T.exportTitle, lang)}
            right={
              <Badge
                variant="secondary"
                className="shrink-0 text-xs font-bold"
              >
                {money}
              </Badge>
            }
          />
          <div>
            <div className="text-3xl font-bold tracking-tight tabular-nums text-foreground">
              {fmtNum(exported, lang)}
              <span className="ml-1.5 text-base font-semibold text-muted-foreground">
                {money}
              </span>
            </div>
            <div className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t(T.exportSectionSubtitle, lang)}
            </div>
          </div>
          <div className="space-y-2 rounded-xl bg-muted p-3">
            <div className="flex items-baseline justify-between gap-2 text-xs">
              <span className="font-semibold leading-relaxed text-foreground">
                {t(T.exportShare, lang)}
              </span>
              <span className="font-bold tabular-nums text-foreground">
                {share.toFixed(1)}%
              </span>
            </div>
            <Progress value={share} className="h-1.5" />
            {/* text-foreground, not muted: muted-on-muted lands at 4.3:1. */}
            <div className="text-xs leading-relaxed tabular-nums text-foreground">
              {t(T.exportWord, lang)} {fmtNum(exported, lang)} /{" "}
              {fmtNum(total, lang)} {money}
            </div>
            {/* Name the denominator. The unspecified pile is usually the biggest
                part of it, and a share whose base is unstated is a share nobody
                can check. */}
            <div className="text-xs leading-relaxed text-muted-foreground">
              {t(T.exportShareBasis, lang)}
              {unknown > 0 && (
                <>
                  {" · "}
                  {t(T.unknownWord, lang)} {fmtNum(unknown, lang)} {money}
                </>
              )}
            </div>
          </div>
        </CardContent>
      )}
    </HubCard>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Section 3 — Production vs declared sales (ProductionSummaryCard folded into
// this card's stat strip; the two showed identical numbers side by side).
// ════════════════════════════════════════════════════════════════════════════

function ProductionVsSalesChart() {
  const { data, lang } = useHub();
  const [, navigate] = useLocation();
  const { productionVsSales, year } = data;
  const state = useCardState("productionVsSales", productionVsSales.length === 0);

  const produced = productionVsSales.reduce((s, r) => s + r.produced, 0);
  const declared = productionVsSales.reduce((s, r) => s + r.declared, 0);
  const carryover = produced - declared;

  const chartData = useMemo(
    () =>
      productionVsSales.map((r) => ({
        label: monthLabel(r.month, lang),
        produced: r.produced,
        declared: r.declared,
      })),
    [productionVsSales, lang],
  );

  const stats = [
    { label: t(T.produced, lang), value: produced, className: "text-foreground" },
    {
      label: t(T.declared, lang),
      value: declared,
      className: "text-[#4f46e5] dark:text-indigo-400",
    },
    {
      label: t(T.carryover, lang),
      value: carryover,
      // Not `text-destructive`: at this size it reads 3.8:1, and a negative
      // carryover (declared > produced) is a number people have to act on.
      className:
        carryover >= 0
          ? "text-emerald-700 dark:text-emerald-400"
          : "text-rose-600 dark:text-rose-400",
    },
  ];

  return (
    <HubCard state={state}>
      {state === "loading" && <ChartSkeleton />}
      {state === "error" && <CardErrorState minHeight="min-h-[340px]" />}
      {state === "empty" && (
        <CardEmptyState
          icon={TrendingUp}
          message={`${t(T.prodEmpty, lang)} (${year})`}
          hint={t(T.prodEmptyHint, lang)}
          ctaLabel={t(T.prodEmptyCta, lang)}
          onCta={() => navigate("/quota-management/create-annual")}
          minHeight="min-h-[340px]"
        />
      )}
      {state === "ok" && (
        <CardContent className="p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-indigo-100 dark:bg-indigo-950">
                  <TrendingUp className="size-4 text-[#4f46e5] dark:text-indigo-400" />
                </div>
                <h3 className="text-base font-semibold leading-relaxed text-foreground">
                  {t(T.prodTitle, lang)}
                </h3>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {t(T.prodSubtitle, lang)}
              </p>
            </div>
            {/* Stat strip — the numbers the deleted ProductionSummaryCard held. */}
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {stats.map((s) => (
                <div key={s.label}>
                  <div className="text-xs leading-relaxed text-muted-foreground">
                    {s.label}
                  </div>
                  <div
                    className={cn(
                      "text-lg font-bold tabular-nums",
                      s.className,
                    )}
                  >
                    {fmtNum(s.value, lang)}
                    <span className="ml-1 text-xs font-semibold text-muted-foreground">
                      {t(T.tons, lang)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 8, bottom: 8, left: 0 }}
                barCategoryGap="20%"
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke={GRID_STROKE}
                  vertical={false}
                />
                <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} />
                <YAxis
                  tick={AXIS_TICK}
                  tickLine={false}
                  axisLine={false}
                  width={56}
                  tickFormatter={(v: number) => fmtCompact(v, lang)}
                />
                <Tooltip
                  cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }}
                  formatter={(v: number) => `${fmtNum(v, lang)} ${t(T.tons, lang)}`}
                  contentStyle={TOOLTIP_STYLE}
                  itemStyle={TOOLTIP_ITEM_STYLE}
                  labelStyle={TOOLTIP_ITEM_STYLE}
                />
                <Legend
                  wrapperStyle={{ fontSize: 12 }}
                  iconType="circle"
                  formatter={legendLabel}
                />
                <Bar
                  dataKey="produced"
                  name={t(T.produced, lang)}
                  fill={CHART_COLORS.produced}
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="declared"
                  name={t(T.declared, lang)}
                  fill={CHART_COLORS.declared}
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      )}
    </HubCard>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Section 4 — Exports: export / domestic / unspecified, stacked over 12 months.
//
// Single currency (LAK). sales_declarations has no currency column, so the old
// USD⇄LAK toggle relabelled kip as dollars and converted nothing — it is gone,
// and no rate is applied anywhere on this page.
//
// Three series, not two: the stack has to add back up to the month's own total,
// or the chart quietly contradicts the KPI above it.
// ════════════════════════════════════════════════════════════════════════════

function ExportBreakdownSection() {
  const { data, lang } = useHub();
  const { exported, domestic, unknown, total } = useExportTotals();
  const state = useCardState("salesByMonth", total === 0);
  const money = currencyLabel(data.currency, lang);

  const chartData = useMemo(
    () =>
      data.salesByMonth.map((m) => ({
        label: monthLabel(m.month, lang),
        exported: m.exportValue,
        domestic: m.domesticValue,
        unknown: m.unknownValue,
      })),
    [data.salesByMonth, lang],
  );

  const pie = [
    { name: t(T.exportWord, lang), value: exported, color: CHART_COLORS.export },
    {
      name: t(T.domesticWord, lang),
      value: domestic,
      color: CHART_COLORS.domestic,
    },
    {
      name: t(T.unknownWord, lang),
      value: unknown,
      color: CHART_COLORS.unknown,
    },
  ];
  const share = total > 0 ? (exported / total) * 100 : 0;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      <HubCard state={state} className="lg:col-span-2">
        {state === "loading" && <ChartSkeleton />}
        {state === "error" && <CardErrorState minHeight="min-h-[340px]" />}
        {state === "empty" && (
          <CardEmptyState
            icon={Ship}
            message={t(T.salesEmpty, lang)}
            hint={t(T.lakNote, lang)}
            minHeight="min-h-[340px]"
          />
        )}
        {state === "ok" && (
          <CardContent className="p-5">
            <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-100 dark:bg-sky-950">
                    <Ship className="size-4 text-sky-600 dark:text-sky-400" />
                  </div>
                  <h3 className="text-base font-semibold leading-relaxed text-foreground">
                    {t(T.exportTitle, lang)}
                  </h3>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {t(T.exportSectionSubtitle, lang)}
                </p>
              </div>
              <Badge variant="secondary" className="shrink-0 text-xs font-bold">
                {money}
              </Badge>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 8, bottom: 8, left: 0 }}
                  barCategoryGap="24%"
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke={GRID_STROKE}
                    vertical={false}
                  />
                  <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} />
                  <YAxis
                    tick={AXIS_TICK}
                    tickLine={false}
                    axisLine={false}
                    width={56}
                    tickFormatter={(v: number) => fmtCompact(v, lang)}
                  />
                  <Tooltip
                    cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }}
                    formatter={(v: number) => `${fmtNum(v, lang)} ${money}`}
                    contentStyle={TOOLTIP_STYLE}
                    itemStyle={TOOLTIP_ITEM_STYLE}
                    labelStyle={TOOLTIP_ITEM_STYLE}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: 12 }}
                    iconType="circle"
                    formatter={legendLabel}
                  />
                  <Bar
                    dataKey="exported"
                    stackId="value"
                    name={t(T.exportWord, lang)}
                    fill={CHART_COLORS.export}
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="domestic"
                    stackId="value"
                    name={t(T.domesticWord, lang)}
                    fill={CHART_COLORS.domestic}
                    radius={[0, 0, 0, 0]}
                  />
                  {/* Top of the stack: with the unspecified rows on the chart the
                      bar finally reaches the month's real total. */}
                  <Bar
                    dataKey="unknown"
                    stackId="value"
                    name={t(T.unknownWord, lang)}
                    fill={CHART_COLORS.unknown}
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
              {t(T.lakNote, lang)}
              {unknown > 0 && ` · ${t(T.unknownHint, lang)}`}
            </p>
          </CardContent>
        )}
      </HubCard>

      <HubCard state={state}>
        {state === "loading" && <ChartSkeleton height="h-56" />}
        {state === "error" && <CardErrorState minHeight="min-h-[340px]" />}
        {state === "empty" && (
          <CardEmptyState
            icon={Inbox}
            message={t(T.noDataThisYear, lang)}
            minHeight="min-h-[340px]"
          />
        )}
        {state === "ok" && (
          <CardContent className="p-5">
            <h3 className="text-base font-semibold leading-relaxed text-foreground">
              {t(T.shareTitle, lang)}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t(T.exportShareBasis, lang)}
            </p>
            <div className="relative h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pie}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={54}
                    outerRadius={78}
                    paddingAngle={2}
                    stroke="hsl(var(--card))"
                    strokeWidth={2}
                  >
                    {pie.map((slice) => (
                      <Cell key={slice.name} fill={slice.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v: number) => `${fmtNum(v, lang)} ${money}`}
                    contentStyle={TOOLTIP_STYLE}
                    itemStyle={TOOLTIP_ITEM_STYLE}
                    labelStyle={TOOLTIP_ITEM_STYLE}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="text-center">
                  <div className="text-2xl font-bold tabular-nums text-foreground">
                    {share.toFixed(0)}%
                  </div>
                  <div className="text-xs leading-relaxed text-muted-foreground">
                    {t(T.exportWord, lang)}
                  </div>
                </div>
              </div>
            </div>
            <div className="mt-2 space-y-2">
              {pie.map((slice) => (
                <div
                  key={slice.name}
                  className="flex items-center justify-between gap-2 text-xs"
                >
                  <span className="flex items-center gap-2 leading-relaxed text-muted-foreground">
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: slice.color }}
                    />
                    {slice.name}
                  </span>
                  <span className="font-bold tabular-nums text-foreground">
                    {fmtNum(slice.value, lang)}
                  </span>
                </div>
              ))}
              {/* The three slices are the whole of it — spell the total out so the
                  parts can be checked against it at a glance. */}
              <div className="flex items-center justify-between gap-2 border-t border-border pt-2 text-xs">
                <span className="font-semibold leading-relaxed text-foreground">
                  {t(T.totalRow, lang)}
                </span>
                <span className="font-bold tabular-nums text-foreground">
                  {fmtNum(total, lang)} {money}
                </span>
              </div>
            </div>
          </CardContent>
        )}
      </HubCard>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Section 6 — Flat quota table.
// The old parent/child expand cost a click for zero information: the parent row
// WAS this company, for this one year. Flattened, with a totals footer.
// ════════════════════════════════════════════════════════════════════════════

function QuotaTable({
  onOpenDeclarations,
}: {
  onOpenDeclarations: (m: MineralQuota) => void;
}) {
  const { data, lang } = useHub();
  const [, navigate] = useLocation();
  const { quotas, year } = data;
  const state = useCardState("quotas", quotas.length === 0);

  // One totals row per unit. A single "Total" row across grams and tonnes adds
  // quantities that do not share a scale and prints a utilisation % that is not
  // a ratio of anything (BUG-6).
  const byUnit = useMemo(() => totalsByUnit(quotas), [quotas]);

  // text-foreground: muted-foreground over the tinted header row is only 4.4:1.
  const headCell =
    "px-4 py-3 text-xs font-semibold leading-relaxed text-foreground";

  return (
    <HubCard state={state} className="overflow-hidden">
      {state === "loading" && <ChartSkeleton height="h-56" />}
      {state === "error" && <CardErrorState minHeight="min-h-[220px]" />}
      {state === "empty" && (
        <CardEmptyState
          icon={Package}
          message={`${t(T.quotaEmpty, lang)} (${year})`}
          ctaLabel={t(T.quotaEmptyCta, lang)}
          onCta={() => navigate("/quota-management")}
          minHeight="min-h-[220px]"
        />
      )}
      {state === "ok" && (
        <>
          <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
            <h3 className="text-base font-semibold leading-relaxed text-foreground">
              {t(T.quotaTableTitle, lang)}
            </h3>
            <Badge variant="secondary" className="tabular-nums">
              {year}
            </Badge>
            <div className="flex-1" />
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl border-border"
              onClick={() => navigate("/sales-declaration")}
            >
              <ExternalLink className="size-4" />
              {t(T.viewAll, lang)}
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className={cn(headCell, "text-left")}>
                    {t(T.colMineral, lang)}
                  </th>
                  <th className={cn(headCell, "text-right")}>
                    {t(T.colAllocated, lang)}
                  </th>
                  <th className={cn(headCell, "text-right")}>
                    {t(T.colDeclared, lang)}
                  </th>
                  <th className={cn(headCell, "text-right")}>
                    {t(T.colRemaining, lang)}
                  </th>
                  <th className={headCell}>{t(T.colProgress, lang)}</th>
                  <th className="w-10" />
                </tr>
              </thead>
              <tbody>
                {quotas.map((q) => {
                  const utilPct = pct(q.sold, q.allocated);
                  return (
                    <tr key={q.id} className="border-b border-border">
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <div
                            className="grid size-8 shrink-0 place-items-center rounded-lg text-xs font-bold text-white"
                            style={{ backgroundColor: q.color }}
                          >
                            {q.name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <div className="truncate font-semibold leading-relaxed text-foreground">
                              {lang === "lo" ? q.name : q.nameEn || q.name}
                            </div>
                            {/* The other language's name, but only when there IS
                                one and it differs — mineral_types seeds name_en
                                as a copy of the Lao, and echoing it made the row
                                read as if the page had broken (BUG-5). */}
                            <div className="text-xs leading-relaxed text-muted-foreground">
                              {secondaryName(q, lang) &&
                                `${secondaryName(q, lang)} · `}
                              {unitLabel(q.unit, lang)}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums text-foreground">
                        {fmtNum(q.allocated, lang)}
                      </td>
                      <td className="px-4 py-4 text-right">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold tabular-nums text-[#4f46e5] hover:bg-muted dark:text-indigo-400"
                          onClick={() => onOpenDeclarations(q)}
                        >
                          {fmtNum(q.sold, lang)}
                          <ExternalLink className="size-3" />
                        </button>
                      </td>
                      <td className="px-4 py-4 text-right font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {fmtNum(q.remaining, lang)}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 flex-1 overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full transition-all"
                              style={{
                                width: `${utilPct}%`,
                                backgroundColor: q.color,
                              }}
                            />
                          </div>
                          <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-muted-foreground">
                            {utilPct.toFixed(0)}%
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8 rounded-lg"
                          onClick={() => onOpenDeclarations(q)}
                          aria-label={t(T.drawerTitle, lang)}
                        >
                          <ChevronRight className="size-4 text-muted-foreground" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                {byUnit.map((u) => (
                  <tr key={u.unit} className="bg-muted/40">
                    <td className="px-4 py-4 font-bold leading-relaxed text-foreground">
                      {t(T.totalRow, lang)}
                      <span className="ml-1 text-xs font-semibold text-muted-foreground">
                        {unitLabel(u.unit, lang)}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-right font-bold tabular-nums text-foreground">
                      {fmtNum(u.allocated, lang)}
                    </td>
                    <td className="px-4 py-4 text-right font-bold tabular-nums text-[#4f46e5] dark:text-indigo-400">
                      {fmtNum(u.sold, lang)}
                    </td>
                    <td className="px-4 py-4 text-right font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {fmtNum(u.remaining, lang)}
                    </td>
                    <td className="px-4 py-4">
                      <Progress value={pct(u.sold, u.allocated)} className="h-1.5" />
                      <div className="mt-1 text-right text-xs font-semibold tabular-nums text-muted-foreground">
                        {pct(u.sold, u.allocated).toFixed(1)}%
                      </div>
                    </td>
                    <td />
                  </tr>
                ))}
              </tfoot>
            </table>
          </div>
        </>
      )}
    </HubCard>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Declarations drawer
// ════════════════════════════════════════════════════════════════════════════

function SalesDeclarationsDrawer({
  mineral,
  lang,
  onClose,
}: {
  mineral: MineralQuota | null;
  lang: Language;
  onClose: () => void;
}) {
  const statusLabel = (s: MineralQuota["declarations"][number]["status"]) =>
    s === "approved"
      ? t(T.statusApproved, lang)
      : s === "pending"
        ? t(T.statusPending, lang)
        : t(T.statusRejected, lang);

  return (
    <Sheet open={mineral !== null} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-[480px] overflow-y-auto sm:max-w-[480px]">
        <SheetHeader>
          <SheetTitle className="text-xl leading-relaxed">
            {t(T.drawerTitle, lang)}
          </SheetTitle>
          <SheetDescription className="leading-relaxed">
            {mineral && (
              <span>
                {lang === "lo" ? mineral.name : mineral.nameEn || mineral.name} ·{" "}
                {fmtNum(mineral.declarations.length, lang)}{" "}
                {t(T.drawerRecords, lang)}
              </span>
            )}
          </SheetDescription>
        </SheetHeader>
        <div className="mt-6 space-y-3">
          {mineral?.declarations.map((d) => (
            <div key={d.id} className="rounded-2xl border border-border p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="font-mono text-xs font-bold text-[#4f46e5] dark:text-indigo-400">
                  {d.id}
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-xs font-bold",
                    d.status === "approved" &&
                      "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
                    d.status === "pending" &&
                      "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300",
                    d.status === "rejected" &&
                      "bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300",
                  )}
                >
                  {statusLabel(d.status)}
                </span>
              </div>
              <div className="text-sm font-semibold leading-relaxed text-foreground">
                {d.buyer}
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                <span className="text-muted-foreground">{d.date || "—"}</span>
                <span className="font-semibold tabular-nums text-foreground">
                  {fmtNum(d.tons, lang, 2)} {unitLabel(mineral.unit, lang)}
                </span>
              </div>
            </div>
          ))}
          {mineral?.declarations.length === 0 && (
            <div className="rounded-2xl border border-border p-8 text-center text-sm leading-relaxed text-muted-foreground">
              {t(T.drawerEmpty, lang)}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// Page
// ════════════════════════════════════════════════════════════════════════════

// A session-expired panel used to live here. It could never render: the global
// authFetch wrapper resolves a 401 (refresh, then sign-out to the landing page)
// before this page is ever handed one, so the branch was unreachable. Anything
// that does reach us — 403 included — is a request-level failure and shows as
// per-card error state with a retry, never as a page of zeros.

export function OverviewPage() {
  const { language } = useLanguage();
  const [drawerMineral, setDrawerMineral] = useState<MineralQuota | null>(null);
  const [year, setYear] = useState<number>(() => new Date().getFullYear());

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  /** Request-level failure. 401 gates the page; anything else fails every card. */
  const [failure, setFailure] = useState<DashboardFetchError | null>(null);

  const load = useCallback(async (y: number, isRefresh: boolean) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const d = await fetchDashboard(y);
      setData(d);
      setFailure(null);
    } catch (e) {
      const err =
        e instanceof DashboardFetchError
          ? e
          : new DashboardFetchError(0, (e as Error)?.message || "unknown error");
      // Keep the failure visible instead of swallowing it into a zeroed
      // dashboard — that ambiguity is exactly what this page used to ship.
      console.error("[OverviewPage] dashboard fetch failed", err.status, err.message);
      setFailure(err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!alive) return;
      await load(year, false);
    })();
    return () => {
      alive = false;
    };
  }, [year, load]);

  const failed = failure !== null;
  const hub: HubState = useMemo(
    () => ({
      data: data ?? emptyDashboard(year),
      loading,
      failed,
      refreshing,
      retry: () => void load(year, true),
      lang: language,
    }),
    [data, year, loading, failed, refreshing, load, language],
  );

  return (
    // pt-[64px] clears the fixed Layout header (h-[64px]).
    <div className="flex-1 min-w-0 overflow-x-hidden bg-background pt-[64px]">
      <div className="w-full min-w-0 px-3 py-6 sm:px-6">
        <HubContext.Provider value={hub}>
          <div className="space-y-6">
            <PageHeader
              year={year}
              onYearChange={setYear}
              onRefresh={() => void load(year, true)}
            />

            {/* KPI row — K1 quota · K2 sales · K3 action · K4 export */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <QuotaRemainingCard />
              <SalesValueCard />
              <ActionRequiredCard />
              <ExportValueCard />
            </div>

            {/* Section 3 — production vs declared sales */}
            <ProductionVsSalesChart />

            {/* Section 4 — exports */}
            <ExportBreakdownSection />

            {/* Section 6 — quota table */}
            <QuotaTable onOpenDeclarations={setDrawerMineral} />
          </div>
        </HubContext.Provider>
      </div>

      <SalesDeclarationsDrawer
        mineral={drawerMineral}
        lang={language}
        onClose={() => setDrawerMineral(null)}
      />
    </div>
  );
}
