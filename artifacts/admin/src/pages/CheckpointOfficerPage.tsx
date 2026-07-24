import { useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import {
  apiCloseManifest,
  apiMarkManifestArrived,
  fetchTransportManifestViews,
  TRANSPORT_MANIFESTS_BASE_KEY,
  TRANSPORT_MANIFESTS_VIEW_KEY,
  type TransportManifestView,
} from "@/lib/transportManifests";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { normalizeSearchText } from "@/lib/searchText";
import { getTransportManifestVehicleTypeLabel } from "@/lib/transportManifestVehicleDetails";
import { vehiclePlateTextClassName } from "@/lib/vehiclePlateText";
import { CheckpointInspectionDialog } from "@/components/CheckpointInspectionDialog";
import { WimCapturePanel } from "@/components/WimCapturePanel";
import { RealQrCode } from "@/components/RealQrCode";
import { parseManifestQrPayload } from "@/lib/parseManifestQrPayload";
import { buildManifestQrValue } from "@/lib/transportManifestQr";
import {
  getWimDetections,
  wimKgToTonnes,
  type WimDetection,
} from "@/lib/wimApi";
import {
  CheckCircle2Icon,
  ChevronRightIcon,
  ClipboardCheckIcon,
  EyeIcon,
  Loader2Icon,
  MapPinIcon,
  PackageIcon,
  QrCodeIcon,
  ScanLineIcon,
  SearchIcon,
  ScaleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  TruckIcon,
  XCircleIcon,
} from "lucide-react";
import { formatNumber } from "@/lib/utils";

type Lang = "lo" | "en";
type ManifestStatusFilter =
  | "actionable"
  | "active"
  | "checkpoint"
  | "completed"
  | "all";

type Checkpoint = {
  id: string;
  name: string;
  nameEn: string;
  country: string;
  region?: string;
  officers?: number;
};

type ManifestScanResult = {
  manifestId: string;
  found: boolean;
  company?: string;
  mineral?: string;
  ePermitRef?: string;
};

const EMPTY_CHECKPOINTS: Checkpoint[] = [];
const EMPTY_MANIFEST_VIEWS: TransportManifestView[] = [];
const totalTableColumns = 9;
const WIM_VARIANCE_THRESHOLD = 5.0;

function formatDateTime(value: string | null | undefined, lang: Lang): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat(lang === "lo" ? "lo-LA" : "en-GB", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function hashCheckpointWimSeed(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function getDemoWimDetectionForCheckpoint(
  manifest: TransportManifestView | null,
  detections: WimDetection[],
): WimDetection | null {
  if (!manifest || detections.length === 0) return null;
  const usable = detections.filter(
    (d) => d.detectCode && Number.isFinite(d.totalWeight) && d.totalWeight > 0,
  );
  if (usable.length === 0) return null;
  const seed = `${manifest.id}:${manifest.plate}:${manifest.declaredWeight}`;
  return usable[hashCheckpointWimSeed(seed) % usable.length] ?? null;
}

function CheckpointWimVarianceBadge({
  declared,
  actual,
  lang,
}: {
  declared: number;
  actual: number | null;
  lang: Lang;
}) {
  if (actual == null || !(declared > 0)) {
    return (
      <span className="text-xs font-semibold text-[#94a3b8]">
        {lang === "lo" ? "ລໍຖ້າຊັ່ງ" : "Awaiting"}
      </span>
    );
  }

  const variancePercent = ((actual - declared) / declared) * 100;
  const isFlagged = Math.abs(variancePercent) > WIM_VARIANCE_THRESHOLD;
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
        isFlagged
          ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-300"
          : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
      }`}
    >
      {variancePercent > 0 ? "+" : ""}
      {variancePercent.toFixed(1)}%
    </span>
  );
}

function normalizeWorkflowValue(value: unknown): string {
  return String(value || "").trim().toLowerCase();
}

function isManifestQualityRequired(manifest: TransportManifestView): boolean {
  const scenario = normalizeWorkflowValue(manifest.scenarioOutcome);
  if (scenario === "quality_required") return true;
  if (scenario === "direct_permit") return false;
  return Boolean(manifest.requiresQualityInspection);
}

function isCheckpointManifestEligible(manifest: TransportManifestView) {
  if (!["active", "checkpoint", "completed"].includes(manifest.status)) {
    return false;
  }
  if (normalizeWorkflowValue(manifest.approvalStatus) !== "approved") {
    return false;
  }
  if (normalizeWorkflowValue(manifest.taxPaymentStatus) !== "paid") {
    return false;
  }
  if (isManifestQualityRequired(manifest)) {
    return (
      normalizeWorkflowValue(manifest.qualityInspectionPaymentStatus) === "paid"
    );
  }
  return true;
}

function statusMeta(status: TransportManifestView["status"], lang: Lang) {
  const map: Record<
    TransportManifestView["status"],
    { label: string; className: string; icon: typeof TruckIcon }
  > = {
    active: {
      label: lang === "lo" ? "ລໍຖ້າກວດ" : "Awaiting inspection",
      className:
        "bg-[#eef2ff] text-[#4f46e5] dark:bg-[#312e5f] dark:text-[#a5b4fc]",
      icon: TruckIcon,
    },
    checkpoint: {
      label: lang === "lo" ? "ກວດຢູ່ດ່ານ" : "At checkpoint",
      className:
        "bg-[#fef9c3] text-[#a16207] dark:bg-[#3f2d05] dark:text-[#fcd34d]",
      icon: MapPinIcon,
    },
    completed: {
      label: lang === "lo" ? "ຜ່ານດ່ານແລ້ວ" : "Cleared",
      className:
        "bg-[#dcfce7] text-[#15803d] dark:bg-[#0f3d22] dark:text-[#86efac]",
      icon: CheckCircle2Icon,
    },
    flagged: {
      label: lang === "lo" ? "ບໍ່ຜ່ານ" : "Held",
      className:
        "bg-[#fee2e2] text-[#b91c1c] dark:bg-[#3f1d1d] dark:text-[#fca5a5]",
      icon: ShieldAlertIcon,
    },
    cancelled: {
      label: lang === "lo" ? "ຍົກເລີກ" : "Cancelled",
      className:
        "bg-[#f1f5f9] text-[#64748b] dark:bg-[#1e2235] dark:text-[#94a3b8]",
      icon: XCircleIcon,
    },
    draft: {
      label: lang === "lo" ? "ຍັງບໍ່ອອກ QR" : "Not issued",
      className:
        "bg-[#f1f5f9] text-[#64748b] dark:bg-[#1e2235] dark:text-[#94a3b8]",
      icon: PackageIcon,
    },
    pending_review: {
      label: lang === "lo" ? "ລໍຖ້າອອກ QR" : "Pending QR",
      className:
        "bg-[#f1f5f9] text-[#64748b] dark:bg-[#1e2235] dark:text-[#94a3b8]",
      icon: PackageIcon,
    },
  };
  return map[status] ?? map.active;
}

function checkpointLabel(
  checkpoints: Checkpoint[],
  checkpointId: string | null | undefined,
  lang: Lang,
): string {
  const value = String(checkpointId ?? "").trim();
  if (!value) return "—";
  const checkpoint = checkpoints.find(
    (c) => c.id === value || c.name === value || c.nameEn === value,
  );
  if (!checkpoint) return value;
  return lang === "lo" ? checkpoint.name : checkpoint.nameEn || checkpoint.name;
}

function matchesCheckpoint(
  manifest: TransportManifestView,
  checkpointId: string,
  checkpoints: Checkpoint[],
): boolean {
  if (!checkpointId) return true;
  const value = String(manifest.checkpointId ?? "").trim();
  if (!value) return false;
  if (value === checkpointId) return true;
  const checkpoint = checkpoints.find((c) => c.id === checkpointId);
  return Boolean(
    checkpoint && (value === checkpoint.name || value === checkpoint.nameEn),
  );
}

function checkpointSearchValues(
  manifest: TransportManifestView,
  checkpoints: Checkpoint[],
): string[] {
  const value = String(manifest.checkpointId ?? "").trim();
  const checkpoint = checkpoints.find(
    (c) => c.id === value || c.name === value || c.nameEn === value,
  );
  return [
    value,
    checkpoint?.id,
    checkpoint?.name,
    checkpoint?.nameEn,
    checkpoint?.country,
    checkpoint?.region,
  ].filter((item): item is string => Boolean(item));
}

function matchesSearch(
  manifest: TransportManifestView,
  query: string,
  checkpoints: Checkpoint[],
): boolean {
  const q = normalizeSearchText(query);
  if (!q) return true;
  return [
    manifest.id,
    manifest.company,
    manifest.mineral,
    manifest.plate,
    manifest.driver,
    manifest.vehicleType,
    manifest.vehicleCompanyName,
    manifest.originMine,
    manifest.ePermitRef,
    manifest.checkpointId,
    ...checkpointSearchValues(manifest, checkpoints),
  ].some((value) => normalizeSearchText(String(value ?? "")).includes(q));
}

function getCheckpointManifestMobileSearchCode(manifest: TransportManifestView): string {
  const code = String(manifest.verify?.manifest?.code || manifest.id || "").trim();
  const suffix = code.split(/[-/]/).filter(Boolean).at(-1) || "";
  if (/^[a-z0-9]{6,12}$/i.test(suffix)) return suffix.toUpperCase();
  return code.toUpperCase();
}

function CheckpointManifestQrCard({
  manifest,
  lang,
}: {
  manifest: TransportManifestView;
  lang: Lang;
}) {
  const mobileSearchCode = getCheckpointManifestMobileSearchCode(manifest);

  return (
    <div
      className="flex min-w-[190px] items-center gap-2.5"
      data-testid={`checkpoint-manifest-qr-card-${manifest.id}`}
    >
      <div className="inline-block shrink-0 rounded-xl border border-[#e2e8f0] bg-white p-2 dark:border-[#2d3348] dark:bg-[#1a1d2e]">
        <RealQrCode
          value={buildManifestQrValue(manifest)}
          size={64}
          className="block"
        />
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        <span className="font-['Noto_Sans_Lao','Inter',sans-serif] text-[9px] font-semibold text-[#64748b] dark:text-[#94a3b8]">
          {lang === "lo" ? "ເລກຄົ້ນຫາໃນ App" : "Mobile search code"}
        </span>
        <span
          className="select-all break-all font-mono text-[10px] font-bold leading-snug text-[#1e293b] dark:text-white"
          data-testid={`checkpoint-manifest-search-code-${manifest.id}`}
          title={
            lang === "lo"
              ? "ໃຊ້ເລກນີ້ຄົ້ນຫາໃນ mts-app-v3 ແທນການສະແກນ QR"
              : "Use this code to search in mts-app-v3 instead of scanning the QR"
          }
        >
          {mobileSearchCode}
        </span>
        <span className="font-['Noto_Sans_Lao','Inter',sans-serif] text-[9px] text-[#94a3b8]">
          {lang === "lo" ? "ໃຊ້ແທນການສະແກນ QR" : "Search instead of scanning QR"}
        </span>
      </div>
    </div>
  );
}

export function CheckpointOfficerPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: officerResponse, isLoading: loadingCheckpoints } = useQuery<any>({
    queryKey: ["/api/transport/checkpoint-officer"],
  });
  const checkpoints: Checkpoint[] =
    officerResponse?.data?.CHECKPOINTS ?? EMPTY_CHECKPOINTS;

  const { data: manifestList = EMPTY_MANIFEST_VIEWS, isLoading } = useQuery<
    TransportManifestView[]
  >({
    queryKey: TRANSPORT_MANIFESTS_VIEW_KEY,
    queryFn: fetchTransportManifestViews,
    staleTime: 30_000,
  });

  const [checkpointFilter, setCheckpointFilter] = useState("");
  const [manifestSearch, setManifestSearch] = useState("");
  const [manifestStatusFilter, setManifestStatusFilter] =
    useState<ManifestStatusFilter>("actionable");
  const [manifestPage, setManifestPage] = useState(1);
  const [manifestPageSize, setManifestPageSize] = useState(10);
  const [manifestScanInput, setManifestScanInput] = useState("");
  const [manifestScanResult, setManifestScanResult] =
    useState<ManifestScanResult | null>(null);
  const [
    selectedCheckpointVehicleDetail,
    setSelectedCheckpointVehicleDetail,
  ] = useState<TransportManifestView | null>(null);
  const [inspectManifest, setInspectManifest] =
    useState<TransportManifestView | null>(null);
  const { data: demoWimDetections } = useQuery({
    queryKey: ["wim", "checkpoint-officer-demo-detections"],
    queryFn: () => getWimDetections({ type: "detect", size: 30 }),
    enabled: Boolean(selectedCheckpointVehicleDetail),
    staleTime: 60_000,
  });

  const officerManifests = useMemo(
    () =>
      manifestList
        .filter(isCheckpointManifestEligible)
        .filter((m) => matchesCheckpoint(m, checkpointFilter, checkpoints)),
    [manifestList, checkpointFilter, checkpoints],
  );

  const counts = useMemo(
    () => ({
      active: officerManifests.filter((m) => m.status === "active").length,
      checkpoint: officerManifests.filter((m) => m.status === "checkpoint")
        .length,
      completed: officerManifests.filter((m) => m.status === "completed")
        .length,
      total: officerManifests.length,
    }),
    [officerManifests],
  );

  const filteredManifests = useMemo(() => {
    const rows = officerManifests.filter((m) => {
      if (manifestStatusFilter === "actionable") {
        if (m.status !== "active" && m.status !== "checkpoint") return false;
      } else if (manifestStatusFilter !== "all" && m.status !== manifestStatusFilter) {
        return false;
      }
      return matchesSearch(m, manifestSearch, checkpoints);
    });

    return rows.sort((a, b) => {
      const order: Record<string, number> = {
        checkpoint: 0,
        active: 1,
        completed: 2,
      };
      const oa = order[a.status] ?? 9;
      const ob = order[b.status] ?? 9;
      if (oa !== ob) return oa - ob;
      const ta = Date.parse(a.expectedCheckpointAt ?? a.createdAt) || 0;
      const tb = Date.parse(b.expectedCheckpointAt ?? b.createdAt) || 0;
      if (tb !== ta) return tb - ta;
      return b.id.localeCompare(a.id);
    });
  }, [checkpoints, officerManifests, manifestSearch, manifestStatusFilter]);

  useEffect(() => {
    setManifestPage(1);
  }, [checkpointFilter, manifestSearch, manifestStatusFilter, manifestPageSize]);

  const effectivePageSize =
    manifestPageSize > 0
      ? manifestPageSize
      : Math.max(filteredManifests.length, 1);
  const totalPages = Math.max(1, Math.ceil(filteredManifests.length / effectivePageSize));
  const safePage = Math.min(manifestPage, totalPages);
  const paginatedManifests = filteredManifests.slice(
    (safePage - 1) * effectivePageSize,
    safePage * effectivePageSize,
  );
  const selectedCheckpointVehicleCheckpoint = selectedCheckpointVehicleDetail
    ? checkpoints.find(
        (c) =>
          c.id === selectedCheckpointVehicleDetail.checkpointId ||
          c.name === selectedCheckpointVehicleDetail.checkpointId ||
          c.nameEn === selectedCheckpointVehicleDetail.checkpointId,
      )
    : null;
  const selectedCheckpointVehicleTypeLabel = selectedCheckpointVehicleDetail
    ? getTransportManifestVehicleTypeLabel(selectedCheckpointVehicleDetail, lang)
    : "";
  const selectedCheckpointDemoWimDetection = selectedCheckpointVehicleDetail
    ? getDemoWimDetectionForCheckpoint(
        selectedCheckpointVehicleDetail,
        demoWimDetections?.items ?? [],
      )
    : null;
  const selectedCheckpointUsesDemoWim =
    selectedCheckpointVehicleDetail?.actualWeight == null &&
    !!selectedCheckpointDemoWimDetection;
  const selectedCheckpointWimActualWeight =
    selectedCheckpointVehicleDetail?.actualWeight ??
    (selectedCheckpointDemoWimDetection
      ? wimKgToTonnes(selectedCheckpointDemoWimDetection.totalWeight)
      : null);
  const selectedCheckpointWimStationText =
    selectedCheckpointVehicleDetail?.wimStation
      ? `${selectedCheckpointVehicleDetail.wimStation} · ${
          selectedCheckpointVehicleDetail.wimTime || "-"
        }`
      : selectedCheckpointDemoWimDetection
        ? `${selectedCheckpointDemoWimDetection.siteName} · ${formatDateTime(
            selectedCheckpointDemoWimDetection.time,
            lang,
          )}`
        : "";

  const statusOptions: Array<{
    key: ManifestStatusFilter;
    label: string;
    count: number;
  }> = [
    {
      key: "actionable",
      label: lang === "lo" ? "ລໍຖ້າກວດ/ອະນຸມັດ" : "Needs action",
      count: counts.active + counts.checkpoint,
    },
    {
      key: "active",
      label: lang === "lo" ? "ລໍຖ້າກວດ" : "Awaiting inspection",
      count: counts.active,
    },
    {
      key: "checkpoint",
      label: lang === "lo" ? "ລໍຖ້າອະນຸມັດ" : "Awaiting clearance",
      count: counts.checkpoint,
    },
    {
      key: "completed",
      label: lang === "lo" ? "ຜ່ານແລ້ວ" : "Cleared",
      count: counts.completed,
    },
    {
      key: "all",
      label: lang === "lo" ? "ທັງໝົດ" : "All issued QR",
      count: counts.total,
    },
  ];

  const refreshManifestViews = useCallback(async () => {
    await queryClient.invalidateQueries({ queryKey: TRANSPORT_MANIFESTS_BASE_KEY });
  }, [queryClient]);

  const markManifestArrived = useCallback(
    async (manifestId: string) => {
      try {
        await apiMarkManifestArrived(manifestId);
        await refreshManifestViews();
        toast({
          title: lang === "lo" ? "ບັນທຶກການມາຮອດດ່ານແລ້ວ" : "Arrival recorded",
          description: manifestId,
        });
      } catch (err: any) {
        toast({
          title: lang === "lo" ? "ບັນທຶກບໍ່ສຳເລັດ" : "Failed",
          description: String(err?.message ?? err),
          variant: "destructive",
        });
      }
    },
    [lang, refreshManifestViews, toast],
  );

  const approveManifestPass = useCallback(
    async (manifestId: string) => {
      try {
        await apiCloseManifest(manifestId);
        await refreshManifestViews();
        toast({
          title: lang === "lo" ? "ອະນຸມັດຜ່ານດ່ານແລ້ວ" : "Checkpoint clearance approved",
          description: manifestId,
        });
      } catch (err: any) {
        toast({
          title: lang === "lo" ? "ອະນຸມັດບໍ່ສຳເລັດ" : "Approval failed",
          description: String(err?.message ?? err),
          variant: "destructive",
        });
      }
    },
    [lang, refreshManifestViews, toast],
  );

  const handleManifestQrScan = useCallback(
    async (input: string) => {
      const trimmed = input.trim();
      if (!trimmed) return;

      const parsed = parseManifestQrPayload(trimmed);
      let lookupKey = trimmed;
      if (parsed.kind === "manifest_id") {
        lookupKey = parsed.manifestId;
      } else if (parsed.kind === "verify_token") {
        try {
          const res = await fetch(
            `/api/public/verify/${encodeURIComponent(parsed.token)}`,
            { credentials: "include" },
          );
          const json = await res.json().catch(() => null);
          const doc = json?.data ?? json;
          lookupKey =
            String(
              doc?.document?.id ?? doc?.code ?? doc?.manifestId ?? "",
            ).trim() || trimmed;
        } catch {
          lookupKey = trimmed;
        }
      }

      const norm = (value: string) => normalizeSearchText(String(value ?? ""));
      const key = norm(lookupKey);
      const found =
        manifestList.find((m) => m.id === lookupKey) ||
        manifestList.find(
          (m) =>
            norm(m.id) === key ||
            (m.ePermitRef && norm(m.ePermitRef) === key) ||
            (m.plate && norm(m.plate) === key),
        );

      if (!found || !isCheckpointManifestEligible(found)) {
        setManifestScanResult({ manifestId: lookupKey, found: false });
        setManifestScanInput("");
        return;
      }

      setManifestSearch(found.id);
      setManifestStatusFilter(
        found.status === "completed" ? "completed" : "actionable",
      );
      if (found.checkpointId) {
        const checkpoint = checkpoints.find(
          (c) =>
            c.id === found.checkpointId ||
            c.name === found.checkpointId ||
            c.nameEn === found.checkpointId,
        );
        setCheckpointFilter(checkpoint?.id ?? "");
      }
      setManifestScanResult({
        manifestId: found.id,
        found: true,
        company: found.company,
        mineral: found.mineral,
        ePermitRef: found.ePermitRef,
      });
      if (found.status !== "completed") setInspectManifest(found);
      setManifestScanInput("");
    },
    [checkpoints, manifestList],
  );

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen font-['Noto_Sans_Lao','Inter',sans-serif]">
      <div className="sticky top-[64px] z-10 flex w-full flex-col gap-2 bg-[#f8faff]/95 px-4 pb-3 pt-[18px] backdrop-blur-sm dark:bg-[#0f111a]/95 sm:px-6">
        <nav className="flex items-center gap-1 text-sm text-[#64748b]">
          <span>{lang === "lo" ? "ໜ້າຫຼັກ" : "Home"}</span>
          <ChevronRightIcon className="size-3.5 text-[#cbd5e1]" />
          <span>{lang === "lo" ? "ໂລຈິສຕິກ" : "Logistics"}</span>
          <ChevronRightIcon className="size-3.5 text-[#cbd5e1]" />
          <span className="font-medium text-[#4f46e5]">
            {lang === "lo" ? "ພະນັກງານດ່ານກວດກາ" : "Checkpoint Officer"}
          </span>
        </nav>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#4f46e5] text-white">
              <ShieldCheckIcon className="size-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold leading-tight text-[#202020] dark:text-white">
                {lang === "lo" ? "ພະນັກງານດ່ານກວດກາ" : "Checkpoint Officer"}
              </h1>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                {lang === "lo"
                  ? "ກວດ Manifest QR ຫຼັງບໍລິສັດຊຳລະເງິນ ແລະ ອອກໃບອະນຸຍາດຂົນສົ່ງແລ້ວ"
                  : "Inspect Manifest QR records after payment and transport permit issuance"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-[#eef2ff] px-3 py-1 font-semibold text-[#4f46e5] dark:bg-[#1e1b4b] dark:text-[#a5b4fc]">
              {lang === "lo" ? "ລໍຖ້າກວດ" : "Awaiting"}:{" "}
              <span className="tabular-nums">{formatNumber(counts.active)}</span>
            </span>
            <span className="rounded-full bg-[#fef9c3] px-3 py-1 font-semibold text-[#a16207] dark:bg-[#3f2d05] dark:text-[#fcd34d]">
              {lang === "lo" ? "ລໍຖ້າອະນຸມັດ" : "To approve"}:{" "}
              <span className="tabular-nums">
                {formatNumber(counts.checkpoint)}
              </span>
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-6">
        <section
          className="rounded-xl border border-[#e2e8f0] bg-white p-4 dark:border-[#2d3348] dark:bg-[#1a1d2e]"
          data-testid="checkpoint-qr-scan-panel"
        >
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <QrCodeIcon className="size-4 text-[#4f46e5]" />
              <div>
                <p className="text-sm font-bold text-[#1e293b] dark:text-white">
                  {lang === "lo" ? "ສະແກນ / ຄົ້ນຫາ Manifest QR" : "Scan / Search Manifest QR"}
                </p>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                  {lang === "lo"
                    ? "ໃສ່ QTM ID, E-Permit Ref ຫຼື ທະບຽນລົດ"
                    : "Enter QTM ID, E-Permit Ref or plate"}
                </p>
              </div>
            </div>
          </div>
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(event) => {
              event.preventDefault();
              void handleManifestQrScan(manifestScanInput);
            }}
          >
            <Input
              value={manifestScanInput}
              onChange={(event) => setManifestScanInput(event.target.value)}
              placeholder={
                lang === "lo"
                  ? "QTM-2026-001 / MM-2026-001 / ທະບຽນລົດ"
                  : "QTM-2026-001 / MM-2026-001 / plate"
              }
              className="h-10 rounded-lg border-[#e2e8f0] bg-[#f8fafc] text-sm dark:border-[#2d3348] dark:bg-[#141625]"
            />
            <Button
              type="submit"
              className="h-10 rounded-lg bg-[#4f46e5] px-4 text-sm font-semibold text-white hover:bg-[#4338ca]"
            >
              <ScanLineIcon className="mr-2 size-4" />
              {lang === "lo" ? "ກວດ QR" : "Scan"}
            </Button>
          </form>

          {manifestScanResult && (
            <div
              className={`mt-3 flex items-start gap-3 rounded-lg border p-3 ${
                manifestScanResult.found
                  ? "border-[#bbf7d0] bg-[#f0fdf4] text-[#15803d]"
                  : "border-[#fecaca] bg-[#fef2f2] text-[#b91c1c]"
              }`}
            >
              {manifestScanResult.found ? (
                <CheckCircle2Icon className="mt-0.5 size-4 shrink-0" />
              ) : (
                <XCircleIcon className="mt-0.5 size-4 shrink-0" />
              )}
              <div className="min-w-0 text-xs">
                <p className="text-sm font-bold">
                  {manifestScanResult.found
                    ? lang === "lo"
                      ? "ພົບ Manifest ແລ້ວ"
                      : "Manifest found"
                    : lang === "lo"
                      ? "ບໍ່ພົບ Manifest"
                      : "Manifest not found"}
                </p>
                <p className="mt-0.5 truncate font-mono">
                  {manifestScanResult.manifestId}
                  {manifestScanResult.ePermitRef
                    ? ` · ${manifestScanResult.ePermitRef}`
                    : ""}
                </p>
                {(manifestScanResult.company || manifestScanResult.mineral) && (
                  <p className="mt-0.5 truncate">
                    {manifestScanResult.company}
                    {manifestScanResult.mineral
                      ? ` · ${manifestScanResult.mineral}`
                      : ""}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setManifestScanResult(null)}
                className="ml-auto text-xs text-current opacity-70 hover:opacity-100"
                aria-label={lang === "lo" ? "ປິດ" : "Close"}
              >
                ×
              </button>
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white dark:border-[#2d3348] dark:bg-[#1a1d2e]">
          <div className="flex flex-col gap-3 border-b border-[#e2e8f0] p-4 dark:border-[#2d3348] lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-2">
              <PackageIcon className="size-4 text-[#4f46e5]" />
              <div>
                <p className="text-sm font-bold text-[#1e293b] dark:text-white">
                  {lang === "lo" ? "ລາຍການ Manifest ສຳລັບກວດດ່ານ" : "Checkpoint Manifest List"}
                </p>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                  {lang === "lo"
                    ? "ສະແດງສະເພາະ Manifest ທີ່ອະນຸມັດ ແລະ ຊຳລະຄົບແລ້ວ"
                    : "Only approved and fully paid manifests are shown"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:min-w-[720px]">
              <div className="relative">
                <SearchIcon className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#94a3b8]" />
                <Input
                  value={manifestSearch}
                  onChange={(event) => setManifestSearch(event.target.value)}
                  placeholder={
                    lang === "lo"
                      ? "ຄົ້ນຫາ ID, ບໍລິສັດ, ປ້າຍລົດ, ຄົນຂັບ..."
                      : "Search ID, company, plate, driver..."
                  }
                  className="h-9 rounded-lg border-[#e2e8f0] bg-[#f8fafc] pl-9 text-xs dark:border-[#2d3348] dark:bg-[#141625]"
                  data-testid="manifest-search"
                />
              </div>
              <Select
                value={manifestStatusFilter}
                onValueChange={(value) =>
                  setManifestStatusFilter(value as ManifestStatusFilter)
                }
              >
                <SelectTrigger
                  className="h-9 rounded-lg border-[#e2e8f0] bg-[#f8fafc] text-xs dark:border-[#2d3348] dark:bg-[#141625]"
                  data-testid="manifest-status-trigger"
                >
                  <span className="truncate">
                    {statusOptions.find((option) => option.key === manifestStatusFilter)
                      ?.label ?? ""}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((option) => (
                    <SelectItem key={option.key} value={option.key}>
                      <span className="text-xs">
                        {option.label} ({formatNumber(option.count)})
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={checkpointFilter || "__all__"}
                onValueChange={(value) =>
                  setCheckpointFilter(value === "__all__" ? "" : value)
                }
                disabled={loadingCheckpoints}
              >
                <SelectTrigger
                  className="h-9 rounded-lg border-[#e2e8f0] bg-[#f8fafc] text-xs dark:border-[#2d3348] dark:bg-[#141625]"
                  data-testid="manifest-gate-trigger"
                >
                  <span className="truncate">
                    {checkpointFilter
                      ? checkpointLabel(checkpoints, checkpointFilter, lang)
                      : lang === "lo"
                        ? "ທຸກດ່ານ"
                        : "All gates"}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">
                    <span className="text-xs">
                      {lang === "lo" ? "ທຸກດ່ານ" : "All gates"}
                    </span>
                  </SelectItem>
                  {checkpoints.map((checkpoint) => (
                    <SelectItem key={checkpoint.id} value={checkpoint.id}>
                      <span className="text-xs">
                        {lang === "lo" ? checkpoint.name : checkpoint.nameEn}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table
              className="w-full min-w-[1320px] text-sm"
              data-testid="checkpoint-manifest-table"
            >
              <thead className="border-b border-[#e2e8f0] bg-[#f8fafc] dark:border-[#2d3348] dark:bg-[#0f111a]">
                <tr>
                  {[
                    lang === "lo" ? "Manifest QR" : "Manifest QR",
                    lang === "lo" ? "ບໍລິສັດ / ແຮ່ທາດ" : "Company / Mineral",
                    lang === "lo" ? "ປ້າຍລົດ" : "Plate",
                    lang === "lo" ? "ຄົນຂັບ" : "Driver",
                    lang === "lo"
                      ? "ຂໍ້ມູນພາຫະນະຂົນສົ່ງ"
                      : "Transport Vehicle Info",
                    lang === "lo" ? "ນ້ຳໜັກ" : "Weight",
                    lang === "lo" ? "ເສັ້ນທາງ" : "Route",
                    lang === "lo" ? "ສະຖານະ" : "Status",
                    lang === "lo" ? "ກວດສອບ" : "Action",
                  ].map((header) => (
                    <th
                      key={header}
                      className="whitespace-nowrap px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-[#94a3b8]"
                    >
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <tr>
                    <td colSpan={totalTableColumns} className="px-4 py-12 text-center">
                      <div className="inline-flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
                        <Loader2Icon className="size-4 animate-spin" />
                        {lang === "lo" ? "ກຳລັງໂຫຼດລາຍການ..." : "Loading manifests..."}
                      </div>
                    </td>
                  </tr>
                ) : paginatedManifests.length === 0 ? (
                  <tr>
                    <td
                      colSpan={totalTableColumns}
                      className="px-4 py-12 text-center text-[#94a3b8]"
                    >
                      {lang === "lo"
                        ? "ບໍ່ມີ Manifest ທີ່ຕ້ອງກວດ"
                        : "No manifests need checkpoint review"}
                    </td>
                  </tr>
                ) : (
                  paginatedManifests.map((m, index) => {
                    const meta = statusMeta(m.status, lang);
                    const StatusIcon = meta.icon;
                    const vehicleTypeLabel = getTransportManifestVehicleTypeLabel(
                      m,
                      lang,
                    );
                    const canInspect =
                      m.status === "active" || m.status === "checkpoint";
                    const canMarkArrived = m.status === "active";
                    const canConfirmExport = m.status === "checkpoint";

                    return (
                      <tr
                        key={m.id}
                        className={`border-t border-[#f1f5f9] transition-colors hover:bg-[#f8fafc] dark:border-[#1e2235] dark:hover:bg-[#0f111a] ${
                          index % 2 === 0 ? "" : "bg-[#fafbff] dark:bg-[#141626]"
                        }`}
                        data-testid={`incoming-manifest-${m.id}`}
                      >
                        <td className="px-4 py-3">
                          <CheckpointManifestQrCard manifest={m} lang={lang} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="max-w-[230px]">
                            <p className="truncate text-[12px] font-semibold text-[#1e293b] dark:text-white">
                              {m.company || "—"}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                              {m.mineral || "—"}
                            </p>
                          </div>
                        </td>
                        <td
                          className="whitespace-nowrap px-4 py-3"
                          data-testid={`checkpoint-plate-${m.id}`}
                        >
                          <span
                            className={`block max-w-[140px] truncate text-[13px] font-bold text-[#0f172a] dark:text-white ${vehiclePlateTextClassName}`}
                            title={m.plate || "—"}
                          >
                            {m.plate || "—"}
                          </span>
                        </td>
                        <td
                          className="px-4 py-3"
                          data-testid={`checkpoint-driver-${m.id}`}
                        >
                          <span
                            className="block max-w-[150px] truncate text-[12px] font-semibold text-[#1e293b] dark:text-white"
                            title={m.driver || "—"}
                          >
                            {m.driver || "—"}
                          </span>
                        </td>
                        <td
                          className="px-4 py-3"
                          data-testid={`checkpoint-vehicle-${m.id}`}
                        >
                          <button
                            type="button"
                            className="flex min-w-[220px] w-full items-center justify-between gap-3 rounded-lg p-1 text-left transition hover:bg-[#eef2ff] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 dark:hover:bg-[#1e1b4b]/60"
                            data-testid={`button-checkpoint-vehicle-detail-${m.id}`}
                            aria-label={
                              lang === "lo"
                                ? "ເບິ່ງລາຍລະອຽດພາຫະນະຂົນສົ່ງ"
                                : "View transport vehicle details"
                            }
                            onClick={() => setSelectedCheckpointVehicleDetail(m)}
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eef2ff] text-[#4f46e5] dark:bg-[#1e1b4b] dark:text-[#a5b4fc]">
                                <TruckIcon className="size-4" />
                              </span>
                              <div className="min-w-0">
                                <span className="block text-sm font-bold text-[#1e293b] dark:text-white">
                                  1 {lang === "lo" ? "ຄັນ" : "vehicle"}
                                </span>
                                <span className="block max-w-[120px] truncate text-[10px] text-[#94a3b8]">
                                  {vehicleTypeLabel}
                                </span>
                                <span className="block max-w-[120px] truncate text-[10px] text-[#94a3b8]">
                                  {m.vehicleCompanyName || m.company || "—"}
                                </span>
                              </div>
                            </div>
                            <span className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2 text-[11px] font-semibold text-[#4f46e5] dark:text-[#a5b4fc]">
                              <EyeIcon className="size-3.5" />
                              <span>
                                {lang === "lo" ? "ລາຍລະອຽດ" : "Details"}
                              </span>
                            </span>
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[12px] font-semibold tabular-nums text-[#0f172a] dark:text-white">
                          {formatNumber(m.declaredWeight)}{" "}
                          <span className="text-[10px] text-[#94a3b8]">
                            {lang === "lo" ? "ໂຕນ" : "T"}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="max-w-[210px] text-[11px]">
                            <p className="truncate text-[#64748b] dark:text-[#94a3b8]">
                              {m.originMine || "—"}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1 truncate font-semibold text-[#4f46e5]">
                              <MapPinIcon className="size-3 shrink-0" />
                              {checkpointLabel(checkpoints, m.checkpointId, lang)}
                            </p>
                            <p className="mt-0.5 text-[10px] text-[#94a3b8]">
                              {formatDateTime(
                                m.expectedCheckpointAt ?? m.createdAt,
                                lang,
                              )}
                            </p>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold ${meta.className}`}
                            data-testid={`status-${m.status}-${m.id}`}
                          >
                            <StatusIcon className="size-3" />
                            {meta.label}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <div className="flex items-center gap-2">
                            {canInspect && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setInspectManifest(m)}
                                className="h-8 rounded-md border-[#c7d2fe] px-3 text-xs font-semibold text-[#4f46e5] hover:bg-[#eef2ff]"
                                data-testid={`inspect-${m.id}`}
                              >
                                <ClipboardCheckIcon className="mr-1 size-3.5" />
                                {lang === "lo" ? "ກວດ" : "Inspect"}
                              </Button>
                            )}
                            {canMarkArrived && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => void markManifestArrived(m.id)}
                                className="h-8 rounded-md border-[#fcd34d] px-3 text-xs font-semibold text-[#a16207] hover:bg-[#fef9c3]"
                                data-testid={`mark-arrived-${m.id}`}
                              >
                                <MapPinIcon className="mr-1 size-3.5" />
                                {lang === "lo" ? "ມາຮອດ" : "Arrived"}
                              </Button>
                            )}
                            {canConfirmExport && (
                              <Button
                                size="sm"
                                onClick={() => void approveManifestPass(m.id)}
                                className="h-8 rounded-md bg-[#16a34a] px-3 text-xs font-semibold text-white hover:bg-[#15803d]"
                                data-testid={`confirm-export-${m.id}`}
                              >
                                <CheckCircle2Icon className="mr-1 size-3.5" />
                                {lang === "lo" ? "ຜ່ານ" : "Approve"}
                              </Button>
                            )}
                            {!canInspect && !canMarkArrived && !canConfirmExport && (
                              <span className="text-[11px] text-[#94a3b8]">
                                —
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 border-t border-[#e2e8f0] px-4 py-3 dark:border-[#2d3348] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={String(manifestPageSize)}
                onChange={(event) => setManifestPageSize(Number(event.target.value))}
                className="h-8 rounded-lg border border-[#e2e8f0] bg-white px-3 text-xs text-[#1e293b] focus:border-[#4f46e5] focus:outline-none dark:border-[#2d3348] dark:bg-[#141625] dark:text-white"
              >
                <option value="10">{lang === "lo" ? "10 ລາຍການ" : "10 / page"}</option>
                <option value="30">{lang === "lo" ? "30 ລາຍການ" : "30 / page"}</option>
                <option value="50">{lang === "lo" ? "50 ລາຍການ" : "50 / page"}</option>
                <option value="0">{lang === "lo" ? "ທັງໝົດ" : "All"}</option>
              </select>
              <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                {filteredManifests.length === 0
                  ? lang === "lo"
                    ? "ບໍ່ມີຂໍ້ມູນ"
                    : "No records"
                  : lang === "lo"
                    ? `ສະແດງ ${(safePage - 1) * effectivePageSize + 1}–${Math.min(safePage * effectivePageSize, filteredManifests.length)} ຈາກ ${filteredManifests.length}`
                    : `Showing ${(safePage - 1) * effectivePageSize + 1}–${Math.min(safePage * effectivePageSize, filteredManifests.length)} of ${filteredManifests.length}`}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setManifestPage((page) => Math.max(1, page - 1))}
                disabled={safePage <= 1}
                className="flex size-8 items-center justify-center rounded-lg border border-[#e2e8f0] text-[#64748b] hover:bg-[#f8fafc] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2d3348] dark:hover:bg-[#16192a]"
                aria-label={lang === "lo" ? "ໜ້າກ່ອນ" : "Previous page"}
              >
                <ChevronRightIcon className="size-4 rotate-180" />
              </button>
              <span className="px-3 text-xs font-semibold text-[#64748b] dark:text-[#94a3b8]">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() =>
                  setManifestPage((page) => Math.min(totalPages, page + 1))
                }
                disabled={safePage >= totalPages}
                className="flex size-8 items-center justify-center rounded-lg border border-[#e2e8f0] text-[#64748b] hover:bg-[#f8fafc] disabled:cursor-not-allowed disabled:opacity-40 dark:border-[#2d3348] dark:hover:bg-[#16192a]"
                aria-label={lang === "lo" ? "ໜ້າຕໍ່ໄປ" : "Next page"}
              >
                <ChevronRightIcon className="size-4" />
              </button>
            </div>
          </div>
        </section>

        {selectedCheckpointVehicleDetail && (
          <div
            className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
            data-testid="checkpoint-vehicle-detail-modal"
            onClick={() => setSelectedCheckpointVehicleDetail(null)}
          >
            <div
              className="max-h-[90vh] w-[min(96vw,880px)] overflow-y-auto rounded-xl border border-[#e2e8f0] bg-white text-[#1e293b] shadow-2xl dark:border-[#2d3348] dark:bg-[#1a1d2e] dark:text-white"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-[#e2e8f0] bg-[#f8fafc] px-5 py-4 dark:border-[#2d3348] dark:bg-[#141625]">
                <div>
                  <h3 className="flex items-center gap-2 text-base font-bold text-[#1e293b] dark:text-white">
                    <TruckIcon className="size-5 text-[#4f46e5]" />
                    {lang === "lo"
                      ? "ລາຍລະອຽດພາຫະນະຂົນສົ່ງ"
                      : "Transport Vehicle Details"}
                  </h3>
                  <p className="mt-0.5 font-mono text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                    {selectedCheckpointVehicleDetail.id}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="size-8 p-0 text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348]"
                  onClick={() => setSelectedCheckpointVehicleDetail(null)}
                  aria-label={lang === "lo" ? "ປິດ" : "Close"}
                >
                  <XCircleIcon className="size-4" />
                </Button>
              </div>
              <div className="space-y-4 p-5">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {[
                    {
                      label: lang === "lo" ? "ທະບຽນລົດ" : "Plate",
                      value: selectedCheckpointVehicleDetail.plate || "—",
                      plate: true,
                    },
                    {
                      label: lang === "lo" ? "ຄົນຂັບ" : "Driver",
                      value: selectedCheckpointVehicleDetail.driver || "—",
                    },
                    {
                      label: lang === "lo" ? "ປະເພດລົດ" : "Vehicle type",
                      value: selectedCheckpointVehicleDetail.vehicleType || "—",
                    },
                    {
                      label: lang === "lo" ? "ສະຖານະລົດ" : "Vehicle status",
                      value: selectedCheckpointVehicleTypeLabel || "—",
                    },
                    {
                      label: lang === "lo" ? "ບໍລິສັດລົດ" : "Vehicle company",
                      value:
                        selectedCheckpointVehicleDetail.vehicleCompanyName ||
                        selectedCheckpointVehicleDetail.company ||
                        "—",
                    },
                    {
                      label: lang === "lo" ? "ນ້ຳໜັກບັນທຸກ" : "Declared weight",
                      value: `${formatNumber(
                        selectedCheckpointVehicleDetail.declaredWeight,
                      )} ${lang === "lo" ? "ໂຕນ" : "T"}`,
                    },
                    {
                      label: lang === "lo" ? "ນ້ຳໜັກສູງສຸດ" : "Max vehicle weight",
                      value:
                        selectedCheckpointVehicleDetail.vehicleMaxWeightTon != null
                          ? `${formatNumber(
                              selectedCheckpointVehicleDetail.vehicleMaxWeightTon,
                            )} ${lang === "lo" ? "ໂຕນ" : "T"}`
                          : "—",
                    },
                    {
                      label:
                        lang === "lo"
                          ? "ວັນອອກຈາກຕົ້ນທາງ"
                          : "Origin departure",
                      value: selectedCheckpointVehicleDetail.scheduledDepartureAt
                        ? formatDateTime(
                            selectedCheckpointVehicleDetail.scheduledDepartureAt,
                            lang,
                          )
                        : "—",
                    },
                    {
                      label: lang === "lo" ? "ດ່ານປາຍທາງ" : "Destination checkpoint",
                      value:
                        (lang === "lo"
                          ? selectedCheckpointVehicleCheckpoint?.name
                          : selectedCheckpointVehicleCheckpoint?.nameEn) ||
                        selectedCheckpointVehicleDetail.checkpointId ||
                        "—",
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-lg border border-[#e2e8f0] bg-[#f8fafc] p-3 dark:border-[#2d3348] dark:bg-[#141625]"
                    >
                      <p className="mb-1 text-[10px] uppercase tracking-wider text-[#94a3b8]">
                        {item.label}
                      </p>
                      <p
                        className={`truncate text-sm font-semibold text-[#1e293b] dark:text-white ${
                          "plate" in item && item.plate
                            ? vehiclePlateTextClassName
                            : "font-['Noto_Sans_Lao','Inter',sans-serif]"
                        }`}
                        title={String(item.value)}
                      >
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div
                  className="rounded-xl border border-[#bae6fd] bg-[#f0f9ff] p-4 dark:border-[#075985] dark:bg-[#082f49]/40"
                  data-testid="checkpoint-vehicle-detail-wim-section"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex size-9 items-center justify-center rounded-lg bg-white text-[#0891b2] dark:bg-[#0f172a]">
                        <ScaleIcon className="size-4" />
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-[#0f172a] dark:text-white">
                            {lang === "lo" ? "ຂໍ້ມູນ WIM" : "WIM details"}
                          </h3>
                          {selectedCheckpointUsesDemoWim && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                              {lang === "lo"
                                ? "ຂໍ້ມູນຕົວຢ່າງ WIM"
                                : "Demo WIM"}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                          {selectedCheckpointWimStationText ||
                            (lang === "lo"
                              ? "ຍັງບໍ່ມີຂໍ້ມູນດ່ານຊັ່ງ"
                              : "No WIM station data yet")}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="rounded-lg border border-white/70 bg-white p-3 dark:border-[#164e63] dark:bg-[#0f172a]">
                      <p className="mb-1 text-[10px] uppercase tracking-wider text-[#94a3b8]">
                        {lang === "lo" ? "ນ້ຳໜັກແຈ້ງ" : "Declared"}
                      </p>
                      <p className="text-sm font-bold text-[#1e293b] dark:text-white">
                        {formatNumber(selectedCheckpointVehicleDetail.declaredWeight)}{" "}
                        {lang === "lo" ? "ໂຕນ" : "T"}
                      </p>
                    </div>
                    <div className="rounded-lg border border-white/70 bg-white p-3 dark:border-[#164e63] dark:bg-[#0f172a]">
                      <p className="mb-1 text-[10px] uppercase tracking-wider text-[#94a3b8]">
                        {lang === "lo" ? "ນ້ຳໜັກ WIM" : "WIM actual"}
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-bold text-[#1e293b] dark:text-white">
                          {selectedCheckpointWimActualWeight != null
                            ? `${formatNumber(selectedCheckpointWimActualWeight)} ${
                                lang === "lo" ? "ໂຕນ" : "T"
                              }`
                            : "—"}
                        </p>
                        {selectedCheckpointUsesDemoWim && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/30 dark:text-amber-300">
                            {lang === "lo" ? "ຕົວຢ່າງ" : "Demo"}
                          </span>
                        )}
                        <CheckpointWimVarianceBadge
                          declared={selectedCheckpointVehicleDetail.declaredWeight}
                          actual={selectedCheckpointWimActualWeight}
                          lang={lang}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <WimCapturePanel
                  plate={selectedCheckpointVehicleDetail.plate}
                  fallbackDetection={selectedCheckpointDemoWimDetection}
                />
              </div>
            </div>
          </div>
        )}

        <CheckpointInspectionDialog
          manifest={inspectManifest}
          open={!!inspectManifest}
          onOpenChange={(open) => {
            if (!open) setInspectManifest(null);
          }}
          lang={lang}
        />
      </div>
    </div>
  );
}
