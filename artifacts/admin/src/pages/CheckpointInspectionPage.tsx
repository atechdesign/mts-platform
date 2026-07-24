import { useState, useCallback, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RealQrCode } from "@/components/RealQrCode";
import {
  MapPinIcon,
  QrCodeIcon,
  CheckCircle2Icon,
  XCircleIcon,
  ScanLineIcon,
  TruckIcon,
  ShieldCheckIcon,
  ShieldAlertIcon,
  AlertTriangleIcon,
  ClockIcon,
  PackageIcon,
  UserIcon,
  LogOutIcon,
  SearchIcon,
  BuildingIcon,
  BotIcon,
  GitBranchIcon,
  ClipboardListIcon,
  AlertCircleIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ArrowRightIcon,
  FileCheckIcon,
  RefreshCwIcon,
} from "lucide-react";
import { formatNumber } from "@/lib/utils";


type Lang = "lo" | "en";

type ShipStatus =
  | "waiting"
  | "in_transit"
  | "arrived_checkpoint"
  | "exported"
  | "mismatch";

type Checkpoint = {
  id: string;
  name: string;
  nameEn: string;
  country: string;
  officers: number;
};

type Permit = {
  id: string;
  company: string;
  mineral: string;
  mineralEn: string;
  qty: string;
  plate: string;
  driver: string;
  destinationCheckpointId: string;
  status: ShipStatus;
  permitDate: string;
  arrivalTime?: string;
};

type Alert = {
  id: string;
  type: string;
  lo: string;
  en: string;
  severity: string;
};

const CHECKPOINTS: Checkpoint[] = [];
const INITIAL_PERMITS: Permit[] = [];
const AI_ALERTS: Alert[] = [];

const TIMELINE_STEPS = [
  {
    key: "waiting",
    lo: "ລໍຖ້າ",
    en: "Waiting",
    icon: ClockIcon,
    color: "#94a3b8",
  },
  {
    key: "in_transit",
    lo: "ກຳລັງເຄື່ອນຍ້າຍ",
    en: "In Transit",
    icon: TruckIcon,
    color: "#4f46e5",
  },
  {
    key: "arrived_checkpoint",
    lo: "ມາຮອດດ່ານ",
    en: "Arrived at Checkpoint",
    icon: MapPinIcon,
    color: "#f59e0b",
  },
  {
    key: "exported",
    lo: "ສົ່ງອອກສຳເລັດ",
    en: "Exported",
    icon: CheckCircle2Icon,
    color: "#16a34a",
  },
];

function StatusBadge({ status, lang }: { status: ShipStatus; lang: Lang }) {
  const MAP: Record<
    ShipStatus,
    { lo: string; en: string; bg: string; color: string }
  > = {
    waiting: { lo: "ລໍຖ້າ", en: "Waiting", bg: "#f1f5f9", color: "#64748b" },
    in_transit: {
      lo: "ກຳລັງເຄື່ອນຍ້າຍ",
      en: "In Transit",
      bg: "#eef2ff",
      color: "#4f46e5",
    },
    arrived_checkpoint: {
      lo: "ມາຮອດດ່ານ",
      en: "Arrived",
      bg: "#fef9c3",
      color: "#d97706",
    },
    exported: {
      lo: "ສົ່ງອອກແລ້ວ",
      en: "Exported",
      bg: "#dcfce7",
      color: "#15803d",
    },
    mismatch: {
      lo: "ດ່ານບໍ່ຕົງ!",
      en: "Gate Mismatch!",
      bg: "#fef2f2",
      color: "#dc2626",
    },
  };
  const c = MAP[status];
  return (
    <span
      className="text-[11px] px-2.5 py-1 rounded-full font-bold "
      style={{ background: c.bg, color: c.color }}
    >
      {lang === "lo" ? c.lo : c.en}
    </span>
  );
}

function QrBlock({ permitId }: { permitId: string }) {
  // Scannable deep link to the permit — an officer scans it to open the permit
  // for checkpoint verification. (Checkpoint rows don't carry the API-signed
  // public verify token, so this links into the app rather than /verify.)
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const value = `${origin}/e-permit/${permitId}`;
  return (
    <div className="bg-white dark:bg-[#1a1d2e] p-1.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] inline-block">
      <RealQrCode value={value} size={100} className="block" />
    </div>
  );
}

export function CheckpointInspectionPage() {
  const { data: checkpointResponse, isLoading } = useQuery<any>({
    queryKey: ["/api/transport/checkpoint-inspection"],
  });

  const CHECKPOINTS_DB: typeof CHECKPOINTS = checkpointResponse?.data?.CHECKPOINTS || CHECKPOINTS;
  const INITIAL_PERMITS_DB: typeof INITIAL_PERMITS = checkpointResponse?.data?.INITIAL_PERMITS || INITIAL_PERMITS;
  const AI_ALERTS_DB: typeof AI_ALERTS = checkpointResponse?.data?.AI_ALERTS || AI_ALERTS;

  const { language } = useLanguage();
  const { toast } = useToast();
  const lang = language as Lang;
  const [myCheckpoint, setMyCheckpoint] = useState<string>("");
  const [permits, setPermits] = useState<Permit[]>(INITIAL_PERMITS_DB);
  const [scanTarget, setScanTarget] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<{
    id: string;
    match: boolean;
  } | null>(null);
  const [rightTab, setRightTab] = useState<
    "ai" | "workflow" | "assign" | "issues" | null
  >(null);
  const [search, setSearch] = useState("");
  const [assignText, setAssignText] = useState<Record<string, string>>({});
  const [issueText, setIssueText] = useState<Record<string, string>>({});
  const [submittedAssign, setSubmittedAssign] = useState<
    Record<string, boolean>
  >({});
  const [submittedIssue, setSubmittedIssue] = useState<Record<string, boolean>>(
    {},
  );

  useEffect(() => {
    setPermits(INITIAL_PERMITS_DB);
  }, [INITIAL_PERMITS_DB]);

  const myGate = CHECKPOINTS_DB.find((c) => c.id === myCheckpoint);

  const incomingPermits = permits.filter((p) => {
    const matchGate =
      !myCheckpoint || p.destinationCheckpointId === myCheckpoint;
    const matchSearch =
      !search ||
      p.id.includes(search) ||
      p.company.includes(search) ||
      p.plate.includes(search);
    return matchGate && matchSearch;
  });

  const persistPermitStatus = useCallback(
    async (permitId: string, status: ShipStatus, arrivalTime?: string) => {
      const res = await fetch(`/api/transport/permits/${encodeURIComponent(permitId)}/status`, { credentials: "include",
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, arrivalTime: arrivalTime ?? null }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Failed to update permit status");
      }

      const payload = await res.json();
      return payload.data as {
        permitNo: string;
        status: ShipStatus;
        arrivalTime?: string | null;
      };
    },
    [],
  );

  const handleScan = useCallback(
    async (permitId: string) => {
      const permit = permits.find((p) => p.id === permitId);
      if (!permit || !myCheckpoint) return;
      const match = permit.destinationCheckpointId === myCheckpoint;
      setScanResult({ id: permitId, match });
      setScanTarget(permitId);
      try {
        if (match) {
          const arrivalTime = new Date().toLocaleTimeString("lo-LA", {
            hour: "2-digit",
            minute: "2-digit",
          });
          const updated = await persistPermitStatus(
            permitId,
            "arrived_checkpoint",
            arrivalTime,
          );
          setPermits((prev) =>
            prev.map((p) =>
              p.id === permitId
                ? {
                    ...p,
                    status: updated.status,
                    arrivalTime: updated.arrivalTime || arrivalTime,
                  }
                : p,
            ),
          );
        } else {
          const updated = await persistPermitStatus(permitId, "mismatch");
          setPermits((prev) =>
            prev.map((p) =>
              p.id === permitId ? { ...p, status: updated.status } : p,
            ),
          );
        }
      } catch (err) {
        toast({
          title: lang === "lo" ? "ບັນທຶກຂໍ້ມູນບໍ່ສຳເລັດ" : "Update failed",
          description:
            err instanceof Error
              ? err.message
              : lang === "lo"
                ? "ບໍ່ສາມາດອັບເດດສະຖານະໄດ້"
                : "Unable to update permit status",
          variant: "destructive",
        });
      }
    },
    [lang, myCheckpoint, permits, persistPermitStatus, toast],
  );

  const handleExport = useCallback(
    async (permitId: string) => {
      try {
        const updated = await persistPermitStatus(permitId, "exported");
        setPermits((prev) =>
          prev.map((p) =>
            p.id === permitId
              ? {
                  ...p,
                  status: updated.status,
                  arrivalTime: updated.arrivalTime ?? p.arrivalTime,
                }
              : p,
          ),
        );
        setScanResult(null);
        setScanTarget(null);
      } catch (err) {
        toast({
          title: lang === "lo" ? "ບັນທຶກຂໍ້ມູນບໍ່ສຳເລັດ" : "Update failed",
          description:
            err instanceof Error
              ? err.message
              : lang === "lo"
                ? "ບໍ່ສາມາດອັບເດດສະຖານະໄດ້"
                : "Unable to update permit status",
          variant: "destructive",
        });
      }
    },
    [lang, persistPermitStatus, toast],
  );

  const handleRightTab = (tab: "ai" | "workflow" | "assign" | "issues") => {
    setRightTab((prev) => (prev === tab ? null : tab));
  };

  const stats = [
    {
      lo: "ກຳລັງເຄື່ອນ",
      en: "In Transit",
      count: incomingPermits.filter((p) => p.status === "in_transit").length,
      color: "#4f46e5",
      bg: "#eef2ff",
    },
    {
      lo: "ມາຮອດດ່ານ",
      en: "Arrived",
      count: incomingPermits.filter((p) => p.status === "arrived_checkpoint")
        .length,
      color: "#d97706",
      bg: "#fef9c3",
    },
    {
      lo: "ສົ່ງອອກແລ້ວ",
      en: "Exported",
      count: incomingPermits.filter((p) => p.status === "exported").length,
      color: "#15803d",
      bg: "#dcfce7",
    },
    {
      lo: "ລໍຖ້າ",
      en: "Waiting",
      count: incomingPermits.filter((p) => p.status === "waiting").length,
      color: "#64748b",
      bg: "#f1f5f9",
    },
  ];

  const RIGHT_TABS = [
    {
      id: "ai" as const,
      icon: BotIcon,
      lo: "AI Checker",
      en: "AI Checker",
      color: "#7c3aed",
      alerts: AI_ALERTS_DB.length,
    },
    {
      id: "workflow" as const,
      icon: GitBranchIcon,
      lo: "Workflow",
      en: "Workflow",
      color: "#4f46e5",
    },
    {
      id: "assign" as const,
      icon: ClipboardListIcon,
      lo: "ມອບໝາຍ",
      en: "Assign",
      color: "#059669",
    },
    {
      id: "issues" as const,
      icon: AlertCircleIcon,
      lo: "ບັນຫາ",
      en: "Issues",
      color: "#dc2626",
    },
  ] as const;

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen">
      {/* ── Sticky Header ── */}
      <div className="sticky top-[64px] z-20 bg-[#f8faff]/90 dark:bg-[#0f111a]/90 backdrop-blur-sm border-b border-[#e2e8f0] dark:border-[#2a2d3e] px-4 sm:px-6 py-3">
        <nav className="text-xs text-[#94a3b8] mb-1 flex gap-1 items-center">
          <span>{lang === "lo" ? "ໜ້າຫຼັກ" : "Home"}</span>
          <ChevronRightIcon className="size-3" />
          <span>{lang === "lo" ? "ໂລຈິສຕິກ" : "Logistics"}</span>
          <ChevronRightIcon className="size-3" />
          <span className="text-[#4f46e5] font-semibold">
            {lang === "lo" ? "ກວດກາຕາມດ່ານ" : "Export Checkpoint"}
          </span>
        </nav>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
              <ShieldCheckIcon className="size-5 text-[#4f46e5]" />
              {lang === "lo"
                ? "ກວດກາຕາມດ່ານ (Export Checkpoint)"
                : "Export Checkpoint Inspection"}
            </h1>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
              {lang === "lo"
                ? "Scan E-Permit QR ກວດສອບດ່ານ ແລະ ປ່ຽນສະຖານະສົ່ງອອກ"
                : "Scan E-Permit QR to verify checkpoint and mark exports"}
            </p>
          </div>
          {/* Officer checkpoint selector */}
          <div className="flex items-center gap-2">
            <MapPinIcon className="size-4 text-[#4f46e5] shrink-0" />
            <label className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap">
              {lang === "lo" ? "ດ່ານທີ່ປະຈຳການ:" : "My Checkpoint:"}
            </label>
            <select
              value={myCheckpoint}
              onChange={(e) => {
                setMyCheckpoint(e.target.value);
                setScanResult(null);
              }}
              className="pl-3 pr-8 py-2 rounded-xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] text-[#1e293b] dark:text-white text-sm focus:outline-none focus:border-[#4f46e5] min-w-[200px]"
            >
              <option value="">
                {lang === "lo" ? "-- ເລືອກດ່ານ --" : "-- Select Checkpoint --"}
              </option>
              {CHECKPOINTS_DB.map((cp) => (
                <option key={cp.id} value={cp.id}>
                  {cp.name} ({cp.nameEn})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="flex flex-1">
        {/* ── Main Content ── */}
        <div
          className={`flex-1 px-4 sm:px-6 py-5 space-y-5 transition-all ${rightTab ? "mr-0 sm:mr-[320px]" : ""}`}
        >
          {/* Gate Info Banner */}
          {myGate ? (
            <div className="flex items-center gap-4 bg-[#4f46e5] text-white rounded-xl px-5 py-3 shadow-lg">
              <div className="size-10 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                <MapPinIcon className="size-5" />
              </div>
              <div className="flex-1">
                <p className="font-bold ">{myGate.name}</p>
                <p className="text-xs opacity-80 ">
                  {myGate.nameEn} · {myGate.country} · {myGate.officers}{" "}
                  {lang === "lo" ? "ເຈົ້າໜ້າທີ່" : "officers"}
                </p>
              </div>
              <div className="flex items-center gap-1.5 bg-white/20 rounded-lg px-3 py-1.5">
                <div className="size-2 rounded-full bg-green-400 animate-pulse" />
                <span className="text-xs font-semibold">
                  {lang === "lo" ? "ອອນລາຍ" : "Online"}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 rounded-xl px-5 py-3">
              <AlertTriangleIcon className="size-5 text-amber-600 shrink-0" />
              <p className="text-sm text-amber-800 dark:text-amber-200 ">
                {lang === "lo"
                  ? "ກະລຸນາເລືອກດ່ານທີ່ທ່ານປະຈຳການກ່ອນ"
                  : "Please select your assigned checkpoint first"}
              </p>
            </div>
          )}

          {/* Stats Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {stats.map((s, i) => (
              <div
                key={i}
                className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-4 flex items-center gap-3"
              >
                <div
                  className="size-10 rounded-xl flex items-center justify-center shrink-0 text-xl font-bold "
                  style={{ background: s.bg, color: s.color }}
                >
                  {s.count}
                </div>
                <p className="text-xs font-semibold text-[#64748b] dark:text-[#94a3b8] ">
                  {lang === "lo" ? s.lo : s.en}
                </p>
              </div>
            ))}
          </div>

          {/* Search */}
          <div className="relative w-full sm:w-80">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === "lo"
                  ? "ຄົ້ນຫາ ລະຫັດ/ທະບຽນ/ບໍລິສັດ..."
                  : "Search ID/plate/company..."
              }
              className="pl-9 rounded-xl bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2a2d3e] h-9 text-sm "
            />
          </div>

          {/* Scan Result Banner */}
          {scanResult && (
            <div
              className={`flex items-start gap-4 rounded-xl p-4 border-2 ${scanResult.match ? "bg-[#f0fdf4] border-[#86efac]" : "bg-[#fef2f2] border-[#fca5a5]"}`}
            >
              {scanResult.match ? (
                <CheckCircle2Icon className="size-6 text-[#16a34a] shrink-0 mt-0.5" />
              ) : (
                <XCircleIcon className="size-6 text-[#dc2626] shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p
                  className={`font-bold ${scanResult.match ? "text-[#15803d]" : "text-[#dc2626]"}`}
                >
                  {scanResult.match
                    ? lang === "lo"
                      ? "✅ ດ່ານກົງກັນ — ສາມາດ Export ໄດ້"
                      : "✅ Checkpoint matched — Ready to Export"
                    : lang === "lo"
                      ? "❌ ດ່ານບໍ່ກົງ! E-Permit ຊີ້ໄປດ່ານອື່ນ"
                      : "❌ Gate mismatch! E-Permit points to another gate"}
                </p>
                <p className="text-xs text-[#64748b] mt-1 ">{scanResult.id}</p>
              </div>
              {scanResult.match && (
                <Button
                  onClick={() => handleExport(scanResult.id)}
                  size="sm"
                  className="bg-[#16a34a] hover:bg-[#15803d] text-white rounded-xl gap-1.5"
                >
                  <LogOutIcon className="size-4" />
                  {lang === "lo" ? "ຢືນຢັນ Export" : "Confirm Export"}
                </Button>
              )}
              <button
                onClick={() => {
                  setScanResult(null);
                  setScanTarget(null);
                }}
                className="text-[#94a3b8] hover:text-[#475569] text-xs"
              >
                ✕
              </button>
            </div>
          )}

          {/* ── AI Smart Clearance Panel ── */}
          {(() => {
            const arrivedPermits = incomingPermits.filter(p => p.status === "arrived_checkpoint");
            if (arrivedPermits.length === 0) return null;
            const WIM_DATA: Record<string, { wimKg: number; permitKg: number; gpsOk: boolean; stopAlert: boolean; stopMin: number }> = {
              "MM-2026-007": { wimKg: 29800, permitKg: 30000, gpsOk: true, stopAlert: false, stopMin: 0 },
              "MM-2026-009": { wimKg: 77200, permitKg: 80000, gpsOk: false, stopAlert: true, stopMin: 38 },
            };
            return (
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#7c3aed]/30 rounded-xl overflow-hidden">
                <div className="flex items-center gap-3 px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2a2d3e] bg-gradient-to-r from-[#7c3aed]/5 to-transparent">
                  <div className="w-8 h-8 rounded-lg bg-[#7c3aed] flex items-center justify-center">
                    <BotIcon className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[#1e293b] dark:text-white">
                      {lang === "lo" ? "AI Smart Clearance — ລົດທີ່ມາຮອດດ່ານ" : "AI Smart Clearance — Arrived Vehicles"}
                    </h2>
                    <p className="text-[10px] text-[#94a3b8]">
                      {lang === "lo" ? "AI ດຶງຂໍ້ມູນ WIM + GPS ອັດຕະໂນມັດ — ປຸ່ມ ອະນຸຍາດ ຈະ Active ຕໍ່ເມື່ອຜ່ານທຸກການກວດ" : "AI auto-fetches WIM + GPS — Approve button activates only when all checks pass"}
                    </p>
                  </div>
                  <div className="ml-auto flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-[#16a34a] animate-pulse" />
                    <span className="text-[10px] text-[#16a34a] font-bold">LIVE</span>
                  </div>
                </div>
                <div className="p-4 space-y-3">
                  {arrivedPermits.map(p => {
                    const wim = WIM_DATA[p.id] || { wimKg: 28500, permitKg: parseFloat(p.qty) * 1000 || 30000, gpsOk: true, stopAlert: false, stopMin: 0 };
                    const wimDiff = Math.abs(wim.wimKg - wim.permitKg);
                    const wimDiffPct = (wimDiff / wim.permitKg * 100).toFixed(1);
                    const wimOk = parseFloat(wimDiffPct) <= 3;
                    const canApprove = wimOk && wim.gpsOk && !wim.stopAlert;
                    return (
                      <div key={p.id} className={`rounded-xl border p-4 ${wim.stopAlert ? "border-[#fca5a5] bg-[#fef2f2]/50 dark:bg-[#7f1d1d]/10" : canApprove ? "border-[#86efac] bg-[#f0fdf4]/50 dark:bg-[#052e16]/20" : "border-[#fde68a] bg-[#fffbeb]/50 dark:bg-[#451a03]/10"}`}>
                        <div className="flex flex-wrap items-start gap-4">
                          {/* Permit Info */}
                          <div className="min-w-[160px]">
                            <p className="text-[10px] text-[#94a3b8] uppercase font-semibold mb-1">{lang === "lo" ? "E-Permit" : "E-Permit"}</p>
                            <p className="font-bold text-[#4f46e5] text-xs font-mono">{p.id}</p>
                            <p className="text-[10px] text-[#1e293b] dark:text-white">{p.company}</p>
                            <p className="text-[10px] text-[#64748b]">{p.plate} · {p.driver}</p>
                          </div>
                          {/* WIM Data */}
                          <div className="min-w-[180px]">
                            <p className="text-[10px] text-[#94a3b8] uppercase font-semibold mb-1">{lang === "lo" ? "ຂໍ້ມູນ WIM Control Center" : "WIM Control Center Data"}</p>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] text-[#64748b]">{lang === "lo" ? "WIM ຊິງໄດ້:" : "WIM Reading:"}</span>
                              <span className="text-sm font-bold text-[#0891b2] tabular-nums">{wim.wimKg.toLocaleString()} kg</span>
                            </div>
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] text-[#64748b]">{lang === "lo" ? "ໃບ Permit:" : "Permit Qty:"}</span>
                              <span className="text-sm font-bold text-[#4f46e5] tabular-nums">{wim.permitKg.toLocaleString()} kg</span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              {wimOk ? <CheckCircle2Icon className="w-3.5 h-3.5 text-[#16a34a]" /> : <AlertTriangleIcon className="w-3.5 h-3.5 text-orange-500" />}
                              <span className={`text-[10px] font-bold ${wimOk ? "text-[#16a34a]" : "text-orange-600"}`}>
                                {lang === "lo" ? `ຕ່າງ ${wimDiffPct}% ${wimOk ? "— ຜ່ານ" : "— ເກີນ 3%!"}` : `Variance ${wimDiffPct}% ${wimOk ? "— OK" : "— Exceeds 3%!"}`}
                              </span>
                            </div>
                          </div>
                          {/* GPS Checks */}
                          <div className="min-w-[160px]">
                            <p className="text-[10px] text-[#94a3b8] uppercase font-semibold mb-1">{lang === "lo" ? "GPS ເສັ້ນທາງ" : "GPS Route"}</p>
                            <div className="flex items-center gap-1.5 mb-1">
                              {wim.gpsOk ? <CheckCircle2Icon className="w-3.5 h-3.5 text-[#16a34a]" /> : <ShieldAlertIcon className="w-3.5 h-3.5 text-[#dc2626]" />}
                              <span className={`text-[10px] font-semibold ${wim.gpsOk ? "text-[#16a34a]" : "text-[#dc2626]"}`}>
                                {wim.gpsOk ? (lang === "lo" ? "ເສັ້ນທາງຖືກຕ້ອງ" : "Route verified") : (lang === "lo" ? "ເສັ້ນທາງຜິດ!" : "Route deviation!")}
                              </span>
                            </div>
                            {wim.stopAlert && (
                              <div className="flex items-start gap-1.5 mt-1 p-2 rounded-lg bg-[#fef2f2] border border-[#fca5a5]">
                                <AlertTriangleIcon className="w-3.5 h-3.5 text-[#dc2626] shrink-0 mt-0.5" />
                                <p className="text-[10px] text-[#dc2626] font-bold">
                                  {lang === "lo" ? `ລົດຢຸດດົນ ${wim.stopMin} ນາທີ ຜິດປົກກະຕິ — ສ່ຽງລັກລົງ!` : `Vehicle stopped ${wim.stopMin}min abnormally — theft risk!`}
                                </p>
                              </div>
                            )}
                          </div>
                          {/* Approve button */}
                          <div className="ml-auto flex flex-col items-center justify-center gap-2 min-w-[110px]">
                            {canApprove ? (
                              <Button className="gap-1.5 bg-[#16a34a] hover:bg-[#15803d] text-white rounded-xl text-xs w-full" onClick={() => handleExport(p.id)}>
                                <ShieldCheckIcon className="w-3.5 h-3.5" />
                                {lang === "lo" ? "ອະນຸຍາດ" : "Approve"}
                              </Button>
                            ) : (
                              <Button disabled className="gap-1.5 bg-[#e2e8f0] text-[#94a3b8] rounded-xl text-xs cursor-not-allowed w-full" title={lang === "lo" ? "ບໍ່ຜ່ານການກວດ" : "Failed checks"}>
                                <ShieldCheckIcon className="w-3.5 h-3.5" />
                                {lang === "lo" ? "ອະນຸຍາດ" : "Approve"}
                              </Button>
                            )}
                            <p className="text-[9px] text-center text-[#94a3b8]">
                              {canApprove ? (lang === "lo" ? "ຜ່ານທຸກການກວດ" : "All checks passed") : (lang === "lo" ? "ຍັງບໍ່ຜ່ານ" : "Checks pending")}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Permits Table */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2a2d3e] flex items-center justify-between flex-wrap gap-2">
              <h2 className="font-bold text-sm text-[#1e293b] dark:text-white flex items-center gap-2">
                <TruckIcon className="size-4 text-[#4f46e5]" />
                {lang === "lo"
                  ? "ລາຍການ E-Permit ທີ່ຕ້ອງກວດກາ"
                  : "E-Permits Pending Inspection"}
                <Badge className="bg-[#eef2ff] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-full px-2 py-0.5 text-[10px]">
                  {incomingPermits.length}
                </Badge>
              </h2>
              {!myCheckpoint && (
                <span className="text-xs text-[#94a3b8] ">
                  {lang === "lo"
                    ? "(ເລືອກດ່ານກ່ອນ)"
                    : "(Select checkpoint first)"}
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs" style={{ minWidth: "700px" }}>
                <thead className="bg-[#f8fafc] dark:bg-[#141625] border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                  <tr>
                    {[
                      { lo: "ລະຫັດ E-Permit", en: "E-Permit ID" },
                      { lo: "ບໍລິສັດ", en: "Company" },
                      { lo: "ແຮ່ທາດ", en: "Mineral" },
                      { lo: "ທະບຽນ/ຄົນຂັບ", en: "Vehicle/Driver" },
                      { lo: "ດ່ານປາຍທາງ", en: "Dest. Checkpoint" },
                      { lo: "ສະຖານະ", en: "Status" },
                      { lo: "QR Scan", en: "QR Scan" },
                      { lo: "ຈັດການ", en: "Action" },
                    ].map((h, i) => (
                      <th
                        key={i}
                        className="px-4 py-3 text-left font-semibold text-[#64748b] dark:text-[#94a3b8] whitespace-nowrap "
                      >
                        {lang === "lo" ? h.lo : h.en}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#2a2d3e]">
                  {incomingPermits.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="text-center py-10 text-[#94a3b8] "
                      >
                        {lang === "lo"
                          ? "ບໍ່ມີລາຍການ E-Permit"
                          : "No E-Permits found"}
                      </td>
                    </tr>
                  ) : (
                    incomingPermits.map((p) => {
                      const destGate = CHECKPOINTS_DB.find(
                        (c) => c.id === p.destinationCheckpointId,
                      );
                      const isTargeted = scanTarget === p.id;
                      const isExported = p.status === "exported";
                      return (
                        <tr
                          key={p.id}
                          className={`hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#1e2135] transition-colors ${isTargeted ? "ring-2 ring-[#4f46e5] ring-inset" : ""}`}
                        >
                          <td className="px-4 py-3 font-bold text-[#4f46e5]">
                            {p.id}
                          </td>
                          <td className="px-4 py-3 text-[#1e293b] dark:text-white max-w-[160px]">
                            <p className="truncate">{p.company}</p>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-semibold "
                              style={{
                                background: "#fef3c7",
                                color: "#92400e",
                              }}
                            >
                              {p.mineral} · {formatNumber(p.qty)}
                            </span>
                          </td>
                          <td className="px-4 py-3 ">
                            <p className="font-bold text-[#1e293b] dark:text-white">
                              {p.plate}
                            </p>
                            <p className="text-[10px] text-[#94a3b8]">
                              {p.driver}
                            </p>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5">
                              <MapPinIcon className="size-3 text-[#4f46e5] shrink-0" />
                              <span className="text-[#1e293b] dark:text-white">
                                {destGate?.name || p.destinationCheckpointId}
                              </span>
                            </div>
                            {p.arrivalTime && (
                              <p className="text-[10px] text-[#94a3b8] mt-0.5 ">
                                <ClockIcon className="size-3 inline mr-0.5" />
                                {p.arrivalTime}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={p.status} lang={lang} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <QrBlock permitId={p.id} />
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-col gap-1.5">
                              {!isExported && myCheckpoint && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className={`h-8 px-3 rounded-xl text-xs gap-1.5 border-[#4f46e5] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] ${isTargeted ? "ring-2 ring-[#4f46e5]" : ""}`}
                                  onClick={() => handleScan(p.id)}
                                >
                                  <ScanLineIcon className="size-3.5" />
                                  {lang === "lo" ? "Scan QR" : "Scan QR"}
                                </Button>
                              )}
                              {p.status === "arrived_checkpoint" && (
                                <Button
                                  size="sm"
                                  className="h-8 px-3 rounded-xl text-xs gap-1.5 bg-[#16a34a] hover:bg-[#15803d] text-white"
                                  onClick={() => handleExport(p.id)}
                                >
                                  <LogOutIcon className="size-3.5" />
                                  {lang === "lo" ? "Export" : "Export"}
                                </Button>
                              )}
                              {isExported && (
                                <span className="text-[10px] text-[#16a34a] font-semibold flex items-center gap-1">
                                  <CheckCircle2Icon className="size-3.5" />
                                  {lang === "lo" ? "ສຳເລັດ" : "Done"}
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
          </div>

          {/* Status Flow Timeline */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl p-5">
            <h3 className="font-bold text-sm text-[#1e293b] dark:text-white mb-4">
              {lang === "lo"
                ? "ສາຍການເຄື່ອນຍ້າຍ (Status Flow)"
                : "Movement Status Flow"}
            </h3>
            <div className="flex items-center gap-0 overflow-x-auto">
              {TIMELINE_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const isLast = idx === TIMELINE_STEPS.length - 1;
                const activeCount = permits.filter(
                  (p) => p.status === step.key,
                ).length;
                return (
                  <div key={step.key} className="flex items-center shrink-0">
                    <div className="flex flex-col items-center gap-2 min-w-[100px]">
                      <div
                        className="size-12 rounded-full flex items-center justify-center border-2"
                        style={{
                          background: `${step.color}15`,
                          borderColor: step.color,
                        }}
                      >
                        <Icon
                          className="size-5"
                          style={{ color: step.color }}
                        />
                      </div>
                      <p
                        className="text-[10px] font-semibold text-center "
                        style={{ color: step.color }}
                      >
                        {lang === "lo" ? step.lo : step.en}
                      </p>
                      <span
                        className="text-[11px] font-bold px-2 py-0.5 rounded-full "
                        style={{
                          background: `${step.color}20`,
                          color: step.color,
                        }}
                      >
                        {activeCount}
                      </span>
                    </div>
                    {!isLast && (
                      <ArrowRightIcon className="size-5 text-[#e2e8f0] mx-1 shrink-0" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* ── Right Side Panel (4 Tabs) ── */}
        <div
          className={`fixed right-0 top-[64px] h-[calc(100vh-64px)] w-[300px] sm:w-[320px] bg-white dark:bg-[#1a1d2e] border-l border-[#e2e8f0] dark:border-[#2a2d3e] flex flex-col z-30 transition-transform shadow-xl
     ${rightTab ? "translate-x-0" : "translate-x-full"}`}
        >
          {rightTab && (
            <>
              {/* Panel Header */}
              <div className="flex border-b border-[#e2e8f0] dark:border-[#2a2d3e]">
                {RIGHT_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => handleRightTab(tab.id)}
                    className="flex-1 flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold transition-colors relative"
                    style={
                      rightTab === tab.id
                        ? {
                            color: tab.color,
                            borderBottom: `2px solid ${tab.color}`,
                          }
                        : { color: "#94a3b8" }
                    }
                  >
                    <tab.icon className="size-4" />
                    {lang === "lo" ? tab.lo : tab.en}
                    {"alerts" in tab && tab.alerts > 0 && (
                      <span className="absolute top-1.5 right-2 size-3.5 bg-red-500 text-white text-[8px] font-bold rounded-full flex items-center justify-center">
                        {tab.alerts}
                      </span>
                    )}
                  </button>
                ))}
              </div>
              <div className="flex-1 overflow-y-auto p-4">
                {/* AI Checker Tab */}
                {rightTab === "ai" && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="p-1.5 bg-[#f5f3ff] rounded-lg">
                        <BotIcon className="size-4 text-[#7c3aed]" />
                      </div>
                      <div>
                        <p className="font-bold text-sm text-[#1e293b] dark:text-white ">
                          {lang === "lo" ? "AI ກວດສອບ" : "AI Risk Checker"}
                        </p>
                        <p className="text-[10px] text-[#94a3b8] ">
                          {lang === "lo" ? "ແຈ້ງເຕືອນຄວາມສ່ຽງ" : "Risk Alerts"}
                        </p>
                      </div>
                    </div>
                    {AI_ALERTS_DB.map((alert, i) => (
                      <div
                        key={i}
                        className={`rounded-xl p-3 border ${alert.severity === "critical" ? "bg-[#fef2f2] border-[#fca5a5]" : "bg-[#fffbeb] border-[#fde68a]"}`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <AlertTriangleIcon
                            className={`size-3.5 shrink-0 ${alert.severity === "critical" ? "text-red-500" : "text-amber-500"}`}
                          />
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${alert.severity === "critical" ? "bg-red-100 text-red-700" : "bg-amber-100 text-amber-700"}`}
                          >
                            {alert.severity === "critical"
                              ? "Critical"
                              : "Warning"}
                          </span>
                          <span className="text-[10px] text-[#94a3b8] ">
                            {alert.id}
                          </span>
                        </div>
                        <p className="text-xs text-[#1e293b] dark:text-[#e2e8f0] ">
                          {lang === "lo" ? alert.lo : alert.en}
                        </p>
                      </div>
                    ))}
                    {AI_ALERTS_DB.length === 0 && (
                      <div className="text-center py-6">
                        <CheckCircle2Icon className="size-8 text-[#16a34a] mx-auto mb-2" />
                        <p className="text-sm text-[#16a34a] ">
                          {lang === "lo"
                            ? "ບໍ່ມີຄວາມສ່ຽງ"
                            : "No risks detected"}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Workflow Tab */}
                {rightTab === "workflow" && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="p-1.5 bg-[#eef2ff] rounded-lg">
                        <GitBranchIcon className="size-4 text-[#4f46e5]" />
                      </div>
                      <div>
                        <p className="font-bold text-sm text-[#1e293b] dark:text-white ">
                          {lang === "lo"
                            ? "Workflow Timeline"
                            : "Workflow Timeline"}
                        </p>
                        <p className="text-[10px] text-[#94a3b8] ">
                          {lang === "lo"
                            ? "ຂັ້ນຕອນການເຄື່ອນຍ້າຍ"
                            : "Movement steps"}
                        </p>
                      </div>
                    </div>
                    {TIMELINE_STEPS.map((step, idx) => {
                      const Icon = step.icon;
                      const isLast = idx === TIMELINE_STEPS.length - 1;
                      const count = permits.filter(
                        (p) => p.status === step.key,
                      ).length;
                      return (
                        <div key={step.key} className="flex gap-3">
                          <div className="flex flex-col items-center">
                            <div
                              className="size-8 rounded-full flex items-center justify-center border-2 shrink-0"
                              style={{
                                background: `${step.color}20`,
                                borderColor: step.color,
                              }}
                            >
                              <Icon
                                className="size-4"
                                style={{ color: step.color }}
                              />
                            </div>
                            {!isLast && (
                              <div
                                className="w-0.5 flex-1 min-h-[20px] mt-1"
                                style={{ background: `${step.color}40` }}
                              />
                            )}
                          </div>
                          <div className="pb-4 flex-1">
                            <div className="flex items-center gap-2">
                              <p
                                className="text-xs font-bold "
                                style={{ color: step.color }}
                              >
                                {lang === "lo" ? step.lo : step.en}
                              </p>
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded-full font-bold "
                                style={{
                                  background: `${step.color}20`,
                                  color: step.color,
                                }}
                              >
                                {formatNumber(count)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Assign Tab */}
                {rightTab === "assign" && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="p-1.5 bg-[#ecfdf5] rounded-lg">
                        <ClipboardListIcon className="size-4 text-[#059669]" />
                      </div>
                      <div>
                        <p className="font-bold text-sm text-[#1e293b] dark:text-white ">
                          {lang === "lo" ? "ຕິດຕາມ & ມອບໝາຍ" : "Track & Assign"}
                        </p>
                        <p className="text-[10px] text-[#94a3b8] ">
                          {lang === "lo"
                            ? "ມອບໝາຍວຽກໃຫ້ວິຊາການ"
                            : "Assign to officers"}
                        </p>
                      </div>
                    </div>
                    {incomingPermits
                      .filter((p) => p.status !== "exported")
                      .slice(0, 5)
                      .map((p) => (
                        <div
                          key={p.id}
                          className="bg-[#f8fafc] dark:bg-[#141625] rounded-xl p-3 border border-[#e2e8f0] dark:border-[#2a2d3e]"
                        >
                          <p className="text-[10px] font-bold text-[#4f46e5] ">
                            {p.id}
                          </p>
                          <p className="text-xs text-[#1e293b] dark:text-white truncate">
                            {p.company}
                          </p>
                          {submittedAssign[p.id] ? (
                            <p className="text-[10px] text-[#059669] mt-1 flex items-center gap-1">
                              <CheckCircle2Icon className="size-3" />
                              {lang === "lo" ? "ມອບໝາຍແລ້ວ" : "Assigned"}
                            </p>
                          ) : (
                            <div className="flex gap-1 mt-2">
                              <input
                                value={assignText[p.id] || ""}
                                onChange={(e) =>
                                  setAssignText((prev) => ({
                                    ...prev,
                                    [p.id]: e.target.value,
                                  }))
                                }
                                placeholder={
                                  lang === "lo"
                                    ? "ຊື່ວິຊາການ..."
                                    : "Officer name..."
                                }
                                className="flex-1 text-[11px] px-2 py-1 rounded-lg border border-[#e2e8f0] dark:border-[#2a2d3e] bg-white dark:bg-[#1a1d2e] focus:outline-none focus:border-[#059669]"
                              />
                              <button
                                onClick={() => {
                                  if (assignText[p.id]?.trim())
                                    setSubmittedAssign((prev) => ({
                                      ...prev,
                                      [p.id]: true,
                                    }));
                                }}
                                className="px-2 py-1 bg-[#059669] text-white rounded-lg text-[11px] hover:bg-[#047857]"
                              >
                                {lang === "lo" ? "ມອບ" : "Assign"}
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                )}

                {/* Issues Tab */}
                {rightTab === "issues" && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="p-1.5 bg-[#fef2f2] rounded-lg">
                        <AlertCircleIcon className="size-4 text-[#dc2626]" />
                      </div>
                      <div>
                        <p className="font-bold text-sm text-[#1e293b] dark:text-white ">
                          {lang === "lo" ? "ບັນທຶກບັນຫາ" : "Log Issues"}
                        </p>
                        <p className="text-[10px] text-[#94a3b8] ">
                          {lang === "lo"
                            ? "ບັນຫາທີ່ພົບຢູ່ໜ້າດ່ານ"
                            : "Issues at checkpoint"}
                        </p>
                      </div>
                    </div>
                    {incomingPermits.slice(0, 4).map((p) => (
                      <div
                        key={p.id}
                        className="bg-[#f8fafc] dark:bg-[#141625] rounded-xl p-3 border border-[#e2e8f0] dark:border-[#2a2d3e]"
                      >
                        <p className="text-[10px] font-bold text-[#dc2626] ">
                          {p.id}
                        </p>
                        <p className="text-xs text-[#1e293b] dark:text-white truncate mb-1">
                          {p.plate} · {p.mineral}
                        </p>
                        {submittedIssue[p.id] ? (
                          <p className="text-[10px] text-[#dc2626] flex items-center gap-1">
                            <CheckCircle2Icon className="size-3 text-[#16a34a]" />
                            {lang === "lo" ? "ບັນທຶກແລ້ວ" : "Logged"}
                          </p>
                        ) : (
                          <div className="flex gap-1">
                            <input
                              value={issueText[p.id] || ""}
                              onChange={(e) =>
                                setIssueText((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value,
                                }))
                              }
                              placeholder={
                                lang === "lo"
                                  ? "ອະທິບາຍບັນຫາ..."
                                  : "Describe issue..."
                              }
                              className="flex-1 text-[11px] px-2 py-1 rounded-lg border border-[#e2e8f0] dark:border-[#2a2d3e] bg-white dark:bg-[#1a1d2e] focus:outline-none focus:border-[#dc2626]"
                            />
                            <button
                              onClick={() => {
                                if (issueText[p.id]?.trim())
                                  setSubmittedIssue((prev) => ({
                                    ...prev,
                                    [p.id]: true,
                                  }));
                              }}
                              className="px-2 py-1 bg-[#dc2626] text-white rounded-lg text-[11px] hover:bg-[#b91c1c]"
                            >
                              {lang === "lo" ? "ບັນ" : "Log"}
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right Panel Toggle Tabs (Vertical) */}
        <div className="fixed right-0 top-1/2 -translate-y-1/2 z-40 flex flex-col gap-1">
          {RIGHT_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleRightTab(tab.id)}
              title={lang === "lo" ? tab.lo : tab.en}
              className="w-9 h-9 rounded-l-xl flex items-center justify-center border border-r-0 transition-all shadow-md"
              style={
                rightTab === tab.id
                  ? {
                      background: tab.color,
                      color: "#fff",
                      borderColor: tab.color,
                    }
                  : {
                      background: "#fff",
                      color: tab.color,
                      borderColor: "#e2e8f0",
                    }
              }
            >
              <tab.icon className="size-4" />
              {"alerts" in tab && tab.alerts > 0 && (
                <span className="absolute top-0 right-0 size-3 bg-red-500 text-white text-[7px] font-bold rounded-full flex items-center justify-center">
                  {tab.alerts}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
