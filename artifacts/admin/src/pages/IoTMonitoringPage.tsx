import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import { formatNumber } from "@/lib/utils";
import { vehiclePlateTextClassName } from "@/lib/vehiclePlateText";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RTooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  ScaleIcon,
  TruckIcon,
  AlertTriangleIcon,
  RadioIcon,
  WifiIcon,
  WifiOffIcon,
  RefreshCwIcon,
  SearchIcon,
  DownloadIcon,
  GaugeIcon,
  MapPinIcon,
  ImageIcon,
  VideoIcon,
  XIcon,
  CheckCircle2Icon,
  ActivityIcon,
  CalendarIcon,
} from "lucide-react";
import {
  getWimSummary,
  getWimStats,
  getWimSites,
  getWimSync,
  getWimDetections,
  mediaUrl,
  detectionsExportUrl,
  detectionImages,
  heroImage,
  parseAxleWeights,
  type WimDetection,
  type WimDetectionType,
} from "@/lib/wimApi";

// ─── Small format helpers ────────────────────────────────────────────────────

const kg = (n: number) => formatNumber(n, { maxDecimals: 0 });
const tonnes = (n: number) => formatNumber(n / 1000, { maxDecimals: 1 });

const PLATE_COLOR: Record<string, string> = {
  Yellow: "#eab308",
  Blue: "#3b82f6",
  White: "#e5e7eb",
  Black: "#1f2937",
  Green: "#22c55e",
  Red: "#ef4444",
};

const MONTHS_LO = [
  "ມ.ກ.", "ກ.ພ.", "ມ.ນ.", "ມ.ສ.", "ພ.ພ.", "ມິ.ຖ.",
  "ກ.ລ.", "ສ.ຫ.", "ກ.ຍ.", "ຕ.ລ.", "ພ.ຈ.", "ທ.ວ.",
];
const MONTHS_EN = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** Minutes-ago string from an ISO/parseable timestamp. */
function useTimeAgo(iso?: string | null, lo = true): string {
  return useMemo(() => {
    if (!iso) return lo ? "—" : "—";
    const t = new Date(iso).getTime();
    if (!Number.isFinite(t)) return "—";
    const mins = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (mins < 1) return lo ? "ຫາກໍ່ນີ້" : "just now";
    if (mins < 60) return lo ? `${mins} ນທ ກ່ອນ` : `${mins} min ago`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return lo ? `${hrs} ຊມ ກ່ອນ` : `${hrs} hr ago`;
    const days = Math.round(hrs / 24);
    return lo ? `${days} ວັນ ກ່ອນ` : `${days} d ago`;
  }, [iso, lo]);
}

// yyyy-mm-dd (from a date input) → Amond "yyyy-mm-dd HH:MM:SS" bounds.
const dayStart = (d: string) => (d ? `${d} 00:00:00` : "");
const dayEnd = (d: string) => (d ? `${d} 23:59:59` : "");

// ─── KPI card ────────────────────────────────────────────────────────────────

function StatCard({
  icon,
  label,
  total,
  over,
  ratio,
  accent,
  loading,
}: {
  icon: React.ReactNode;
  label: string;
  total: number;
  over: number;
  ratio: number;
  accent: string;
  loading: boolean;
}) {
  const { language } = useLanguage();
  const lo = language === "lo";
  return (
    <Card className="overflow-hidden">
      <CardContent className="p-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-muted-foreground">{label}</span>
          <span
            className="flex h-8 w-8 items-center justify-center rounded-lg"
            style={{ background: `${accent}1a`, color: accent }}
          >
            {icon}
          </span>
        </div>
        {loading ? (
          <Skeleton className="mt-3 h-8 w-24" />
        ) : (
          <div className="mt-2 text-2xl font-bold tabular-nums">{kg(total)}</div>
        )}
        <div className="mt-1 flex items-center gap-2 text-xs">
          <span className="text-muted-foreground">
            {lo ? "ຄັນທັງໝົດ" : "vehicles"}
          </span>
          <Badge variant="destructive" className="gap-1 px-1.5 py-0 text-[10px]">
            <AlertTriangleIcon className="h-3 w-3" />
            {kg(over)} {lo ? "ເກີນ" : "over"}
          </Badge>
          <span className="ml-auto font-semibold" style={{ color: accent }}>
            {ratio}%
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Detection detail dialog (images + video + weight breakdown) ─────────────

function DetectionDetail({
  detection,
  onClose,
}: {
  detection: WimDetection | null;
  onClose: () => void;
}) {
  const { language } = useLanguage();
  const lo = language === "lo";
  const images = detection ? detectionImages(detection) : [];
  const [active, setActive] = useState(0);
  const axles = detection ? parseAxleWeights(detection.axleWeight) : [];

  // Reset the active image whenever a new detection opens.
  const detectCode = detection?.detectCode;
  useEffect(() => setActive(0), [detectCode]);

  if (!detection) return null;
  const over = detection.overWeight > 0;
  const activeImg = images[active];

  return (
    <Dialog open={!!detection} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-3">
            <span className={`${vehiclePlateTextClassName} text-lg`}>
              {detection.plate}
            </span>
            <span
              className="inline-block h-3 w-5 rounded-sm border border-black/20"
              style={{ background: PLATE_COLOR[detection.plateColor] || "#9ca3af" }}
              title={detection.plateColor}
            />
            {over ? (
              <Badge variant="destructive" className="gap-1">
                <AlertTriangleIcon className="h-3.5 w-3.5" />
                {lo ? "ນ້ຳໜັກເກີນ" : "Overloaded"}
              </Badge>
            ) : (
              <Badge className="gap-1 bg-emerald-600">
                <CheckCircle2Icon className="h-3.5 w-3.5" />
                {lo ? "ປົກກະຕິ" : "Normal"}
              </Badge>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 md:grid-cols-2">
          {/* Media column */}
          <div>
            {activeImg ? (
              <a href={mediaUrl(activeImg.path)} target="_blank" rel="noreferrer">
                <img
                  src={mediaUrl(activeImg.path)}
                  alt={activeImg.labelEn}
                  loading="lazy"
                  className="aspect-video w-full rounded-lg border object-cover bg-muted"
                />
              </a>
            ) : (
              <div className="flex aspect-video w-full items-center justify-center rounded-lg border bg-muted text-muted-foreground">
                <ImageIcon className="h-8 w-8" />
              </div>
            )}
            {images.length > 1 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {images.map((img, i) => (
                  <button
                    key={img.key}
                    onClick={() => setActive(i)}
                    className={`overflow-hidden rounded-md border-2 transition ${
                      i === active ? "border-primary" : "border-transparent opacity-70 hover:opacity-100"
                    }`}
                    title={lo ? img.labelLo : img.labelEn}
                  >
                    <img
                      src={mediaUrl(img.path)}
                      alt={img.labelEn}
                      loading="lazy"
                      className="h-12 w-16 object-cover bg-muted"
                    />
                  </button>
                ))}
              </div>
            )}
            {detection.videoFile && (
              <div className="mt-3">
                <div className="mb-1 flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                  <VideoIcon className="h-4 w-4" />
                  {lo ? "ວິດີໂອ" : "Video"}
                </div>
                <video
                  key={detection.videoFile}
                  controls
                  preload="metadata"
                  className="w-full rounded-lg border bg-black"
                >
                  <source src={mediaUrl(detection.videoFile)} type="video/mp4" />
                </video>
              </div>
            )}
          </div>

          {/* Facts column */}
          <div className="space-y-3">
            <Field label={lo ? "ເວລາກວດຈັບ" : "Detected at"} value={detection.time} mono />
            <Field
              label={lo ? "ດ່ານ / ເສັ້ນທາງ" : "Site / Road"}
              value={`${detection.siteName} · ${detection.road}`}
            />
            <Field label={lo ? "ລະຫັດກວດຈັບ" : "Detect code"} value={detection.detectCode} mono small />

            {/* Weight vs limit bar */}
            <div>
              <div className="mb-1 flex items-baseline justify-between text-sm">
                <span className="text-muted-foreground">
                  {lo ? "ນ້ຳໜັກລວມ" : "Gross weight"}
                </span>
                <span className="font-bold tabular-nums">
                  {kg(detection.totalWeight)} {lo ? "ກກ" : "kg"}
                  <span className="ml-1 text-xs font-normal text-muted-foreground">
                    ({tonnes(detection.totalWeight)} t)
                  </span>
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full ${over ? "bg-destructive" : "bg-emerald-500"}`}
                  style={{
                    width: `${Math.min(
                      100,
                      (detection.totalWeight / Math.max(1, detection.limitWeight)) * 100,
                    )}%`,
                  }}
                />
              </div>
              <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                <span>
                  {lo ? "ພິກັດ" : "Limit"} {kg(detection.limitWeight)} {lo ? "ກກ" : "kg"}
                </span>
                {over && (
                  <span className="font-semibold text-destructive">
                    +{kg(detection.overWeight)} {lo ? "ກກ" : "kg"} (
                    {Math.round((detection.overWeight / Math.max(1, detection.limitWeight)) * 100)}%)
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field label={lo ? "ຈຳນວນເພລາ" : "Axles"} value={String(detection.axles)} />
              <Field
                label={lo ? "ຄວາມໄວ" : "Speed"}
                value={`${detection.speed} ${lo ? "ກມ/ຊມ" : "km/h"}`}
              />
            </div>

            {axles.length > 0 && (
              <div>
                <div className="mb-1 text-sm text-muted-foreground">
                  {lo ? "ນ້ຳໜັກຕໍ່ເພລາ (ກກ)" : "Per-axle weight (kg)"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {axles.map((w, i) => (
                    <span
                      key={i}
                      className="rounded-md border bg-muted/50 px-2 py-1 text-xs tabular-nums"
                    >
                      <span className="text-muted-foreground">#{i + 1}</span>{" "}
                      <span className="font-semibold">{kg(w)}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  value,
  mono,
  small,
}: {
  label: string;
  value: string;
  mono?: boolean;
  small?: boolean;
}) {
  return (
    <div>
      <div className="text-xs text-muted-foreground">{label}</div>
      <div
        className={`${mono ? "font-mono" : ""} ${small ? "text-xs" : "text-sm"} break-all font-medium`}
      >
        {value}
      </div>
    </div>
  );
}

// ─── Latest-capture hero (auto-shows the most recent detection on open) ──────

function MiniStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border bg-muted/30 px-2 py-1.5">
      <div className="truncate text-sm font-bold tabular-nums">
        {value}
        {sub && <span className="ml-0.5 text-[10px] font-normal text-muted-foreground">{sub}</span>}
      </div>
      <div className="text-[11px] text-muted-foreground">{label}</div>
    </div>
  );
}

function LatestCapture({
  detection,
  loading,
  onOpen,
}: {
  detection: WimDetection | null;
  loading: boolean;
  onOpen: (d: WimDetection) => void;
}) {
  const { language } = useLanguage();
  const lo = language === "lo";
  const ago = useTimeAgo(detection?.time, lo);
  const hero = detection ? heroImage(detection) : undefined;
  const over = !!detection && detection.overWeight > 0;

  if (loading && !detection) {
    return (
      <Card>
        <CardContent className="p-4">
          <Skeleton className="mb-3 h-5 w-40" />
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="aspect-video w-full" />
            <Skeleton className="aspect-video w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }
  if (!detection) return null;

  return (
    <Card
      className={`overflow-hidden border-l-4 ${over ? "border-l-destructive" : "border-l-emerald-500"}`}
    >
      {/* Header strip */}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b bg-muted/30 px-4 py-2.5">
        <span className="flex items-center gap-1.5 font-semibold">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
          </span>
          {lo ? "ການກວດຈັບຫຼ້າສຸດ" : "Latest capture"}
        </span>
        <span className="text-sm text-muted-foreground">{ago}</span>
        <button
          onClick={() => onOpen(detection)}
          className="ml-auto text-sm font-medium text-primary hover:underline"
        >
          {lo ? "ເບິ່ງລາຍລະອຽດ →" : "View detail →"}
        </button>
      </div>

      <CardContent className="p-4">
        <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr]">
          {/* Image + video */}
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              onClick={() => onOpen(detection)}
              className="group relative overflow-hidden rounded-lg border bg-muted"
            >
              {hero ? (
                <img
                  src={mediaUrl(hero)}
                  alt="latest"
                  loading="lazy"
                  className="aspect-video w-full object-cover transition group-hover:scale-[1.02]"
                />
              ) : (
                <div className="flex aspect-video items-center justify-center">
                  <ImageIcon className="h-8 w-8 text-muted-foreground" />
                </div>
              )}
              <span className="absolute left-2 top-2 flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[11px] text-white">
                <ImageIcon className="h-3 w-3" /> {lo ? "ພາບ" : "Photo"}
              </span>
            </button>
            {detection.videoFile ? (
              <div className="relative overflow-hidden rounded-lg border bg-black">
                <video
                  key={detection.videoFile}
                  className="aspect-video w-full object-cover"
                  poster={hero ? mediaUrl(hero) : undefined}
                  muted
                  autoPlay
                  loop
                  playsInline
                  controls
                >
                  <source src={mediaUrl(detection.videoFile)} type="video/mp4" />
                </video>
                <span className="pointer-events-none absolute left-2 top-2 flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-[11px] text-white">
                  <VideoIcon className="h-3 w-3" /> {lo ? "ວິດີໂອ" : "Video"}
                </span>
              </div>
            ) : (
              <div className="flex aspect-video items-center justify-center rounded-lg border bg-muted text-muted-foreground">
                <VideoIcon className="h-6 w-6" />
              </div>
            )}
          </div>

          {/* Facts */}
          <div className="flex flex-col justify-center gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`${vehiclePlateTextClassName} text-2xl font-bold`}>
                {detection.plate}
              </span>
              <span
                className="inline-block h-4 w-6 rounded-sm border border-black/20"
                style={{ background: PLATE_COLOR[detection.plateColor] || "#9ca3af" }}
                title={detection.plateColor}
              />
              {over ? (
                <Badge variant="destructive" className="gap-1">
                  <AlertTriangleIcon className="h-3.5 w-3.5" />
                  {lo ? "ນ້ຳໜັກເກີນ" : "Overloaded"}
                </Badge>
              ) : (
                <Badge className="gap-1 bg-emerald-600">
                  <CheckCircle2Icon className="h-3.5 w-3.5" />
                  {lo ? "ປົກກະຕິ" : "Normal"}
                </Badge>
              )}
            </div>

            <div>
              <div className="mb-1 flex items-baseline justify-between text-sm">
                <span className="text-muted-foreground">
                  {lo ? "ນ້ຳໜັກລວມ" : "Gross weight"}
                </span>
                <span className="font-bold tabular-nums">
                  {kg(detection.totalWeight)} {lo ? "ກກ" : "kg"}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className={`h-full ${over ? "bg-destructive" : "bg-emerald-500"}`}
                  style={{
                    width: `${Math.min(100, (detection.totalWeight / Math.max(1, detection.limitWeight)) * 100)}%`,
                  }}
                />
              </div>
              <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                <span>
                  {lo ? "ພິກັດ" : "Limit"} {kg(detection.limitWeight)}
                </span>
                {over && (
                  <span className="font-semibold text-destructive">
                    +{kg(detection.overWeight)} {lo ? "ກກ" : "kg"}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <MiniStat label={lo ? "ເພລາ" : "Axles"} value={String(detection.axles)} />
              <MiniStat
                label={lo ? "ຄວາມໄວ" : "Speed"}
                value={`${detection.speed}`}
                sub={lo ? "ກມ/ຊມ" : "km/h"}
              />
              <MiniStat label={lo ? "ເສັ້ນທາງ" : "Road"} value={detection.road} />
            </div>
            <div className="text-xs text-muted-foreground">
              <span className="font-mono">{detection.time}</span> · {detection.siteName}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

// ─── Main page ───────────────────────────────────────────────────────────────

const REFRESH_MS = 60_000;

export function IoTMonitoringPage() {
  const { language } = useLanguage();
  const lo = language === "lo";

  // Filters
  const [onlyOver, setOnlyOver] = useState(false);
  const [plate, setPlate] = useState("");
  const [plateInput, setPlateInput] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [size] = useState(25);
  const [selected, setSelected] = useState<WimDetection | null>(null);

  const type: WimDetectionType = onlyOver ? "high" : "detect";

  const detQuery = useMemo(
    () => ({
      type,
      page,
      size,
      plate: plate.trim() || undefined,
      from: from ? dayStart(from) : undefined,
      to: to ? dayEnd(to) : undefined,
    }),
    [type, page, size, plate, from, to],
  );

  const summary = useQuery({
    queryKey: ["wim", "summary"],
    queryFn: getWimSummary,
    refetchInterval: REFRESH_MS,
  });
  const stats = useQuery({
    queryKey: ["wim", "stats"],
    queryFn: getWimStats,
    refetchInterval: REFRESH_MS,
  });
  const sites = useQuery({
    queryKey: ["wim", "sites"],
    queryFn: getWimSites,
    refetchInterval: REFRESH_MS,
  });
  const sync = useQuery({
    queryKey: ["wim", "sync"],
    queryFn: getWimSync,
    refetchInterval: REFRESH_MS,
  });
  const detections = useQuery({
    queryKey: ["wim", "detections", detQuery],
    queryFn: () => getWimDetections(detQuery),
    refetchInterval: 30_000,
  });
  // Newest detection overall (independent of table filters) for the hero.
  const latest = useQuery({
    queryKey: ["wim", "latest"],
    queryFn: () => getWimDetections({ type: "detect", size: 1 }),
    refetchInterval: 30_000,
  });
  const latestDetection = latest.data?.items?.[0] ?? null;

  const newestAgo = useTimeAgo(sync.data?.newestDetectionAt, lo);
  const lastSyncAgo = useTimeAgo(sync.data?.lastSyncAt, lo);

  const site = sites.data?.[0];
  const online = site?.hostOnline ?? (summary.data ? summary.data.onlineSites > 0 : false);

  const yearData = useMemo(
    () =>
      (stats.data?.year ?? []).map((m) => {
        const idx = parseInt(m.label, 10) - 1;
        return {
          month: MONTHS_EN[idx] ? (lo ? MONTHS_LO[idx] : MONTHS_EN[idx]) : m.label,
          total: m.total,
          overrun: m.overrun,
          ratio: m.ratio,
        };
      }),
    [stats.data, lo],
  );

  const items = detections.data?.items ?? [];
  const total = detections.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / size));

  const applyPlate = () => {
    setPlate(plateInput);
    setPage(1);
  };
  const refreshAll = () => {
    summary.refetch();
    stats.refetch();
    sites.refetch();
    sync.refetch();
    detections.refetch();
  };

  return (
    // pt-[64px] clears the app's fixed 64px top header (see Layout.tsx) — the
    // shared convention across admin pages; without it the h1 sits behind it.
    <div className="flex-1 min-h-screen bg-[#f8faff] pt-[64px] dark:bg-[#0f111a]">
      <div className="space-y-5 p-4 md:p-6">
        {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold">
            <ScaleIcon className="h-6 w-6 text-primary" />
            {lo ? "ສູນຄວບຄຸມດ່ານຊັ່ງ WIM" : "WIM Control Center"}
          </h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <MapPinIcon className="h-3.5 w-3.5" />
              {site ? `${site.name} · ${site.province}` : lo ? "ກຳລັງໂຫຼດ…" : "Loading…"}
            </span>
            {site && (
              <span className="flex items-center gap-1">
                <RadioIcon className="h-3.5 w-3.5" />
                {site.typeLabel}
              </span>
            )}
            <span className="flex items-center gap-1">
              <ActivityIcon className="h-3.5 w-3.5" />
              {lo ? "ຂໍ້ມູນລ່າສຸດ" : "Latest"}: {newestAgo}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className={`gap-1.5 ${online ? "border-emerald-500 text-emerald-600" : "border-destructive text-destructive"}`}
          >
            {online ? (
              <>
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                {lo ? "ອອນລາຍ" : "Online"}
              </>
            ) : (
              <>
                <WifiOffIcon className="h-3.5 w-3.5" />
                {lo ? "ອອບລາຍ" : "Offline"}
              </>
            )}
          </Badge>
          <Button variant="outline" size="sm" onClick={refreshAll} className="gap-1.5">
            <RefreshCwIcon
              className={`h-4 w-4 ${detections.isFetching ? "animate-spin" : ""}`}
            />
            {lo ? "ໂຫຼດຄືນ" : "Refresh"}
          </Button>
        </div>
      </div>

      {/* Latest capture — auto-shows newest detection's photo + video on open */}
      <LatestCapture
        detection={latestDetection}
        loading={latest.isLoading}
        onOpen={setSelected}
      />

      {/* KPI cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<TruckIcon className="h-4 w-4" />}
          label={lo ? "ມື້ນີ້" : "Today"}
          total={stats.data?.day.total ?? 0}
          over={stats.data?.day.overrun ?? 0}
          ratio={stats.data?.day.ratio ?? 0}
          accent="#3b82f6"
          loading={stats.isLoading}
        />
        <StatCard
          icon={<CalendarIcon className="h-4 w-4" />}
          label={lo ? "ອາທິດນີ້" : "This week"}
          total={stats.data?.week.total ?? 0}
          over={stats.data?.week.overrun ?? 0}
          ratio={stats.data?.week.ratio ?? 0}
          accent="#8b5cf6"
          loading={stats.isLoading}
        />
        <StatCard
          icon={<GaugeIcon className="h-4 w-4" />}
          label={lo ? "ເດືອນນີ້" : "This month"}
          total={stats.data?.month.total ?? 0}
          over={stats.data?.month.overrun ?? 0}
          ratio={stats.data?.month.ratio ?? 0}
          accent="#f59e0b"
          loading={stats.isLoading}
        />
        <Card className="overflow-hidden">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">
                {lo ? "ດ່ານຊັ່ງ" : "Checkpoints"}
              </span>
              <span
                className="flex h-8 w-8 items-center justify-center rounded-lg"
                style={{ background: "#10b9811a", color: "#10b981" }}
              >
                <WifiIcon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold tabular-nums">
              {summary.data ? `${summary.data.onlineSites}/${summary.data.totalSites}` : "—"}
            </div>
            <div className="mt-1 text-xs text-muted-foreground">
              {lo ? "ອອນລາຍ · ຊິ້ງຄ໌ລ່າສຸດ" : "online · synced"} {lastSyncAgo}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Year chart */}
      <Card>
        <CardContent className="p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">
              {lo ? "ສະຖິຕິລາຍເດືອນ (ປີນີ້)" : "Monthly statistics (this year)"}
            </h2>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#3b82f6]" />
                {lo ? "ທັງໝົດ" : "Total"}
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm bg-[#ef4444]" />
                {lo ? "ເກີນພິກັດ" : "Overloaded"}
              </span>
            </div>
          </div>
          {stats.isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <ComposedChart data={yearData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis yAxisId="left" tick={{ fontSize: 12 }} width={48} />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 12 }}
                  width={40}
                  unit="%"
                />
                <RTooltip
                  formatter={(value: number, name: string) =>
                    name === (lo ? "ອັດຕາເກີນ" : "Over %")
                      ? [`${value}%`, name]
                      : [kg(value), name]
                  }
                />
                <Legend />
                <Bar
                  yAxisId="left"
                  dataKey="total"
                  name={lo ? "ທັງໝົດ" : "Total"}
                  fill="#3b82f6"
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  yAxisId="left"
                  dataKey="overrun"
                  name={lo ? "ເກີນພິກັດ" : "Overloaded"}
                  fill="#ef4444"
                  radius={[3, 3, 0, 0]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="ratio"
                  name={lo ? "ອັດຕາເກີນ" : "Over %"}
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Detections + system status */}
      <Tabs defaultValue="detections">
        <TabsList>
          <TabsTrigger value="detections" className="gap-1.5">
            <TruckIcon className="h-4 w-4" />
            {lo ? "ລາຍການກວດຈັບ" : "Detections"}
          </TabsTrigger>
          <TabsTrigger value="health" className="gap-1.5">
            <ActivityIcon className="h-4 w-4" />
            {lo ? "ສະຖານະລະບົບ" : "System status"}
          </TabsTrigger>
        </TabsList>

        {/* Detections tab */}
        <TabsContent value="detections" className="mt-3 space-y-3">
          {/* Filter bar */}
          <div className="flex flex-wrap items-end gap-2">
            <Button
              variant={onlyOver ? "destructive" : "outline"}
              size="sm"
              onClick={() => {
                setOnlyOver((v) => !v);
                setPage(1);
              }}
              className="gap-1.5"
            >
              <AlertTriangleIcon className="h-4 w-4" />
              {lo ? "ສະເພາະນ້ຳໜັກເກີນ" : "Overloaded only"}
            </Button>
            <div className="flex items-center gap-1">
              <Input
                value={plateInput}
                onChange={(e) => setPlateInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && applyPlate()}
                placeholder={lo ? "ຄົ້ນຫາປ້າຍທະບຽນ" : "Search plate"}
                className="h-9 w-40"
              />
              <Button variant="secondary" size="sm" onClick={applyPlate} className="h-9">
                <SearchIcon className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex items-center gap-1 text-sm">
              <Input
                type="date"
                value={from}
                onChange={(e) => {
                  setFrom(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-[9.5rem]"
              />
              <span className="text-muted-foreground">→</span>
              <Input
                type="date"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  setPage(1);
                }}
                className="h-9 w-[9.5rem]"
              />
            </div>
            <a
              href={detectionsExportUrl(detQuery)}
              className="ml-auto"
              target="_blank"
              rel="noreferrer"
            >
              <Button variant="outline" size="sm" className="gap-1.5">
                <DownloadIcon className="h-4 w-4" />
                {lo ? "ສົ່ງອອກ Excel" : "Export"}
              </Button>
            </a>
          </div>

          {/* Result count */}
          <div className="text-sm text-muted-foreground">
            {detections.isError ? (
              <span className="text-destructive">
                {lo ? "ໂຫຼດຂໍ້ມູນບໍ່ສຳເລັດ" : "Failed to load"} —{" "}
                {(detections.error as Error)?.message}
              </span>
            ) : (
              <>
                {lo ? "ພົບ" : "Found"} <b>{kg(total)}</b>{" "}
                {lo ? "ລາຍການ" : "records"}
                {onlyOver && ` (${lo ? "ນ້ຳໜັກເກີນ" : "overloaded"})`}
              </>
            )}
          </div>

          {/* Table */}
          <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">{lo ? "ເວລາ" : "Time"}</th>
                  <th className="px-3 py-2 font-medium">{lo ? "ປ້າຍທະບຽນ" : "Plate"}</th>
                  <th className="px-3 py-2 font-medium">{lo ? "ດ່ານ" : "Site"}</th>
                  <th className="px-3 py-2 text-right font-medium">
                    {lo ? "ນ້ຳໜັກ (ກກ)" : "Weight (kg)"}
                  </th>
                  <th className="px-3 py-2 text-right font-medium">{lo ? "ເກີນ" : "Over"}</th>
                  <th className="px-3 py-2 text-center font-medium">{lo ? "ເພລາ" : "Axles"}</th>
                  <th className="px-3 py-2 text-center font-medium">
                    {lo ? "ຄວາມໄວ" : "Speed"}
                  </th>
                  <th className="px-3 py-2 text-center font-medium">{lo ? "ພາບ" : "Media"}</th>
                </tr>
              </thead>
              <tbody>
                {detections.isLoading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i} className="border-t">
                      <td colSpan={8} className="px-3 py-2">
                        <Skeleton className="h-6 w-full" />
                      </td>
                    </tr>
                  ))
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-3 py-10 text-center text-muted-foreground">
                      {lo ? "ບໍ່ພົບຂໍ້ມູນ" : "No records"}
                    </td>
                  </tr>
                ) : (
                  items.map((d) => (
                    <tr
                      key={d.detectCode}
                      onClick={() => setSelected(d)}
                      className="cursor-pointer border-t transition hover:bg-muted/40"
                    >
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-xs">{d.time}</td>
                      <td className="px-3 py-2">
                        <span className="flex items-center gap-1.5">
                          <span
                            className="inline-block h-3 w-4 rounded-sm border border-black/20"
                            style={{ background: PLATE_COLOR[d.plateColor] || "#9ca3af" }}
                          />
                          <span className={`${vehiclePlateTextClassName} font-medium`}>
                            {d.plate}
                          </span>
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 text-muted-foreground">
                        {d.road}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        <span className={d.overloaded ? "font-semibold text-destructive" : ""}>
                          {kg(d.totalWeight)}
                        </span>
                        <span className="ml-1 text-xs text-muted-foreground">
                          / {kg(d.limitWeight)}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        {d.overloaded ? (
                          <Badge variant="destructive" className="tabular-nums">
                            +{kg(d.overWeight)}
                          </Badge>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center tabular-nums">{d.axles}</td>
                      <td className="px-3 py-2 text-center tabular-nums text-muted-foreground">
                        {d.speed}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          {(d.fullImage || d.headImage) && <ImageIcon className="h-3.5 w-3.5" />}
                          {d.videoFile && <VideoIcon className="h-3.5 w-3.5" />}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {total > size && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">
                {lo ? "ໜ້າ" : "Page"} {page} / {kg(totalPages)}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  {lo ? "ກ່ອນ" : "Prev"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  {lo ? "ຕໍ່ໄປ" : "Next"}
                </Button>
              </div>
            </div>
          )}
        </TabsContent>

        {/* System status tab */}
        <TabsContent value="health" className="mt-3">
          <div className="grid gap-3 md:grid-cols-2">
            {/* Site card */}
            <Card>
              <CardContent className="space-y-2 p-4">
                <div className="flex items-center gap-2 font-semibold">
                  <MapPinIcon className="h-4 w-4 text-primary" />
                  {lo ? "ຂໍ້ມູນດ່ານ" : "Checkpoint"}
                </div>
                {site ? (
                  <dl className="space-y-1.5 text-sm">
                    <Row k={lo ? "ຊື່ດ່ານ" : "Name"} v={site.name} />
                    <Row k={lo ? "ລະຫັດ" : "Code"} v={site.code} />
                    <Row k={lo ? "ເສັ້ນທາງ" : "Road"} v={site.road} />
                    <Row k={lo ? "ແຂວງ / ເມືອງ" : "Province / City"} v={`${site.province} · ${site.city}`} />
                    <Row k={lo ? "ປະເພດ" : "Type"} v={site.typeLabel} />
                    <Row k={lo ? "ທີ່ຢູ່" : "Address"} v={site.address} />
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-muted-foreground">{lo ? "ສະຖານະ" : "Status"}</span>
                      <Badge
                        variant="outline"
                        className={
                          site.hostOnline
                            ? "border-emerald-500 text-emerald-600"
                            : "border-destructive text-destructive"
                        }
                      >
                        {site.hostOnline
                          ? lo ? "ອອນລາຍ" : "Online"
                          : lo ? "ອອບລາຍ" : "Offline"}
                      </Badge>
                    </div>
                  </dl>
                ) : (
                  <Skeleton className="h-40 w-full" />
                )}
              </CardContent>
            </Card>

            {/* Sync card */}
            <Card>
              <CardContent className="space-y-2 p-4">
                <div className="flex items-center gap-2 font-semibold">
                  <RefreshCwIcon className="h-4 w-4 text-primary" />
                  {lo ? "ການຊິ້ງຄ໌ຂໍ້ມູນ" : "Data sync"}
                </div>
                <dl className="space-y-1.5 text-sm">
                  <Row
                    k={lo ? "ຊິ້ງຄ໌ລ່າສຸດ" : "Last sync"}
                    v={lastSyncAgo}
                  />
                  <Row
                    k={lo ? "ຂໍ້ມູນລ່າສຸດ" : "Newest detection"}
                    v={newestAgo}
                  />
                  <Row
                    k={lo ? "ຄັງຂໍ້ມູນພ້ອມ" : "Warehouse ready"}
                    v={
                      sync.data?.ready
                        ? lo ? "ພ້ອມ" : "Ready"
                        : lo ? "ບໍ່ພ້ອມ" : "Not ready"
                    }
                  />
                  <Row
                    k={lo ? "ກວດຈັບທັງໝົດ (ເດືອນ)" : "Detections (month)"}
                    v={kg(summary.data?.totalDetections ?? 0)}
                  />
                  <Row
                    k={lo ? "ນ້ຳໜັກເກີນ (ເດືອນ)" : "Overloaded (month)"}
                    v={kg(summary.data?.overloadCount ?? 0)}
                  />
                </dl>
                {sync.data?.runs && sync.data.runs.length > 0 && (
                  <div className="mt-2 border-t pt-2">
                    <div className="mb-1 text-xs text-muted-foreground">
                      {lo ? "ຮອບຊິ້ງຄ໌ຫຼ້າສຸດ" : "Recent sync runs"}
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {sync.data.runs.slice(0, 12).map((r, i) => (
                        <span
                          key={i}
                          title={`${r.Kind} · ${r.Inserted}/${r.Fetched}`}
                          className={`h-2.5 w-2.5 rounded-sm ${r.OK ? "bg-emerald-500" : "bg-destructive"}`}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

        <DetectionDetail detection={selected} onClose={() => setSelected(null)} />
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-muted-foreground">{k}</span>
      <span className="text-right font-medium">{v}</span>
    </div>
  );
}
