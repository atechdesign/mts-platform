import { useState, useMemo, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/lib/useLanguage";
import { NumberInput } from "@/components/NumberInput";
import {
  WarehouseIcon,
  PlusIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  PackageIcon,
  CalendarIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  XCircleIcon,
  BarChart3Icon,
  SearchIcon,
  FilterIcon,
  DownloadIcon,
  MapPinIcon,
  ShieldCheckIcon,
  LockIcon,
  UnlockIcon,
  LayoutGridIcon,
  TableIcon,
  RefreshCwIcon,
  BadgeAlertIcon,
  MapIcon,
  ChevronDownIcon,
  CheckIcon,
  XIcon,
  EyeIcon,
  ClockIcon,
  PencilIcon,
  Trash2Icon,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { normalizeSearchText } from "@/lib/searchText";
import { ZoneManagementModal } from "@/components/ZoneManagementModal";
import { formatNumber } from "@/lib/utils";


/* ─────────────────────────── Types ─────────────────────────── */
type Mineral = "ທອງຄຳ" | "ທອງແດງ" | "ແຮ່ເຫຼັກ" | "ຖ່ານຫີນ" | "ແຮ່ດີບຸກ";
type MovementType = "in" | "out";
type YardStatus = "normal" | "warning" | "critical" | "empty" | "locked";

interface Movement {
  id: number;
  type: MovementType;
  amount: number;
  reason: string;
  date: string;
  verified: boolean;
  flagged?: boolean;
}

interface StockYard {
  id: string;
  name: string;
  nameLo: string;
  project: string;
  projectLo: string;
  province: string;
  mineral: Mineral;
  mineralEn: string;
  capacity: number;
  current: number;
  lastUpdated: string;
  movements: Movement[];
  locked: boolean;
  verified: boolean;
  utilTarget: number;
  alertUnauthorized?: boolean;
}

/* ─────────────────────────── Constants ─────────────────────────── */
const MINERAL_COLORS: Record<
  Mineral,
  { bg: string; text: string; glow: string; track: string; hex: string }
> = {
  ທອງຄຳ: {
    bg: "#fef3c7",
    text: "#b45309",
    glow: "#f59e0b",
    track: "#fbbf24",
    hex: "#f59e0b",
  },
  ທອງແດງ: {
    bg: "#fce7f3",
    text: "#be185d",
    glow: "#ec4899",
    track: "#f472b6",
    hex: "#ec4899",
  },
  ແຮ່ເຫຼັກ: {
    bg: "#fee2e2",
    text: "#b91c1c",
    glow: "#ef4444",
    track: "#f87171",
    hex: "#ef4444",
  },
  ຖ່ານຫີນ: {
    bg: "#f1f5f9",
    text: "#334155",
    glow: "#64748b",
    track: "#94a3b8",
    hex: "#64748b",
  },
  ແຮ່ດີບຸກ: {
    bg: "#ede9fe",
    text: "#6d28d9",
    glow: "#8b5cf6",
    track: "#a78bfa",
    hex: "#8b5cf6",
  },
};

const PROVINCES = [
  "ທັງໝົດ",
  "ວຽງຈັນ",
  "ສະຫວັນນະເຂດ",
  "ຈຳປາສັກ",
  "ຫຼວງພະບາງ",
  "ບໍລິຄຳໄຊ",
  "ຄຳມ່ວນ",
  "ໄຊຍະບູລີ",
];
const MINERAL_NAMES_EN: Record<Mineral, string> = {
  ທອງຄຳ: "Gold",
  ທອງແດງ: "Copper",
  ແຮ່ເຫຼັກ: "Iron Ore",
  ຖ່ານຫີນ: "Coal",
  ແຮ່ດີບຸກ: "Tin",
};

const INITIAL_YARDS: StockYard[] = [
  {
    id: "Y01",
    name: "Yard 01 – Savannakhet",
    nameLo: "ລານ 01 ສະຫວັນ",
    project: "Savannakhet Gold Mine",
    projectLo: "ໂຄງການຄຳສະຫວັນ",
    province: "ສະຫວັນນະເຂດ",
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    capacity: 10000,
    current: 5400,
    lastUpdated: "2026-03-28",
    locked: false,
    verified: true,
    utilTarget: 70,
    alertUnauthorized: false,
    movements: [
      {
        id: 1,
        type: "in",
        amount: 200,
        reason: "Production load",
        date: "2026-03-25",
        verified: true,
      },
      {
        id: 2,
        type: "out",
        amount: 120,
        reason: "Export shipment",
        date: "2026-03-27",
        verified: true,
      },
    ],
  },
  {
    id: "Y02",
    name: "Yard A – Phoubia Copper",
    nameLo: "ລານ A ທອງແດງພູເບ້ຍ",
    project: "Phoubia Copper Project",
    projectLo: "ໂຄງການທອງແດງພູເບ້ຍ",
    province: "ວຽງຈັນ",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    capacity: 20000,
    current: 18700,
    lastUpdated: "2026-03-29",
    locked: false,
    verified: true,
    utilTarget: 80,
    alertUnauthorized: false,
    movements: [
      {
        id: 1,
        type: "in",
        amount: 800,
        reason: "Mining extraction",
        date: "2026-03-26",
        verified: true,
      },
      {
        id: 2,
        type: "out",
        amount: 300,
        reason: "Domestic sale",
        date: "2026-03-29",
        verified: true,
      },
    ],
  },
  {
    id: "Y03",
    name: "Yard F – Lanchang Iron",
    nameLo: "ລານ F ເຫຼັກລ້ານຊ້າງ",
    project: "Lanchang Iron Co.",
    projectLo: "ເຫຼັກລ້ານຊ້າງ",
    province: "ຄຳມ່ວນ",
    mineral: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron Ore",
    capacity: 50000,
    current: 12000,
    lastUpdated: "2026-03-27",
    locked: false,
    verified: false,
    utilTarget: 60,
    alertUnauthorized: false,
    movements: [
      {
        id: 1,
        type: "in",
        amount: 2000,
        reason: "Ore delivery",
        date: "2026-03-24",
        verified: true,
      },
      {
        id: 2,
        type: "out",
        amount: 1500,
        reason: "Steel plant supply",
        date: "2026-03-27",
        verified: true,
      },
    ],
  },
  {
    id: "Y04",
    name: "Yard C – Vientiane Coal",
    nameLo: "ລານ C ຖ່ານຫີນ",
    project: "Vientiane Coal Co.",
    projectLo: "ຖ່ານຫີນວຽງຈັນ",
    province: "ວຽງຈັນ",
    mineral: "ຖ່ານຫີນ",
    mineralEn: "Coal",
    capacity: 30000,
    current: 3200,
    lastUpdated: "2026-03-26",
    locked: false,
    verified: true,
    utilTarget: 50,
    alertUnauthorized: false,
    movements: [
      {
        id: 1,
        type: "in",
        amount: 400,
        reason: "New extraction",
        date: "2026-03-22",
        verified: true,
      },
      {
        id: 2,
        type: "out",
        amount: 800,
        reason: "Power plant supply",
        date: "2026-03-26",
        verified: true,
      },
    ],
  },
  {
    id: "Y05",
    name: "Yard D – AIDC Tin Mine",
    nameLo: "ລານ D ດີບຸກ AIDC",
    project: "AIDC Tin Mine",
    projectLo: "ດີບຸກ AIDC",
    province: "ຫຼວງພະບາງ",
    mineral: "ແຮ່ດີບຸກ",
    mineralEn: "Tin",
    capacity: 5000,
    current: 4950,
    lastUpdated: "2026-03-30",
    locked: false,
    verified: false,
    utilTarget: 75,
    alertUnauthorized: true,
    movements: [
      {
        id: 1,
        type: "in",
        amount: 150,
        reason: "Processing output",
        date: "2026-03-28",
        verified: true,
      },
      {
        id: 2,
        type: "out",
        amount: 20,
        reason: "Unregistered export",
        date: "2026-03-30",
        verified: false,
        flagged: true,
      },
    ],
  },
  {
    id: "Y06",
    name: "Yard 02 – Savannakhet",
    nameLo: "ລານ 02 ສະຫວັນ",
    project: "Savannakhet Gold Mine",
    projectLo: "ໂຄງການຄຳສະຫວັນ",
    province: "ສະຫວັນນະເຂດ",
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    capacity: 8000,
    current: 1200,
    lastUpdated: "2026-03-25",
    locked: false,
    verified: true,
    utilTarget: 65,
    alertUnauthorized: false,
    movements: [
      {
        id: 1,
        type: "in",
        amount: 300,
        reason: "Ore batch",
        date: "2026-03-20",
        verified: true,
      },
      {
        id: 2,
        type: "out",
        amount: 400,
        reason: "Smelter transfer",
        date: "2026-03-25",
        verified: true,
      },
    ],
  },
  {
    id: "Y07",
    name: "Yard B – Champasak Iron",
    nameLo: "ລານ B ເຫຼັກຈຳປາສັກ",
    project: "Champasak Iron Project",
    projectLo: "ໂຄງການເຫຼັກຈຳປາສັກ",
    province: "ຈຳປາສັກ",
    mineral: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron Ore",
    capacity: 40000,
    current: 38500,
    lastUpdated: "2026-03-29",
    locked: true,
    verified: true,
    utilTarget: 85,
    alertUnauthorized: false,
    movements: [
      {
        id: 1,
        type: "in",
        amount: 3000,
        reason: "Bulk extraction",
        date: "2026-03-28",
        verified: true,
      },
      {
        id: 2,
        type: "out",
        amount: 200,
        reason: "Suspended pending audit",
        date: "2026-03-29",
        verified: false,
        flagged: true,
      },
    ],
  },
  {
    id: "Y08",
    name: "Yard E – Khammouane Coal",
    nameLo: "ລານ E ຖ່ານຫີນຄຳມ່ວນ",
    project: "Khammouane Energy Co.",
    projectLo: "ໂຄງການພະລັງງານຄຳມ່ວນ",
    province: "ຄຳມ່ວນ",
    mineral: "ຖ່ານຫີນ",
    mineralEn: "Coal",
    capacity: 25000,
    current: 9800,
    lastUpdated: "2026-03-28",
    locked: false,
    verified: false,
    utilTarget: 55,
    alertUnauthorized: false,
    movements: [
      {
        id: 1,
        type: "in",
        amount: 1200,
        reason: "Mine output",
        date: "2026-03-27",
        verified: true,
      },
      {
        id: 2,
        type: "out",
        amount: 600,
        reason: "Power plant delivery",
        date: "2026-03-28",
        verified: true,
      },
    ],
  },
];

/* ─────────────────────────── Helpers ─────────────────────────── */
function getStatus(
  pct: number,
  locked: boolean,
): { key: string; color: string; icon: any; lo: string } {
  if (locked)
    return { key: "locked", color: "#6b7280", icon: LockIcon, lo: "ລະງັບໃຊ້" };
  if (pct >= 95)
    return {
      key: "critical",
      color: "#ef4444",
      icon: AlertTriangleIcon,
      lo: "ວິກິດ",
    };
  if (pct >= 80)
    return {
      key: "warning",
      color: "#f59e0b",
      icon: AlertTriangleIcon,
      lo: "ໃກ້ເຕັມ",
    };
  if (pct < 15)
    return { key: "empty", color: "#64748b", icon: PackageIcon, lo: "ຕ່ຳ" };
  return {
    key: "normal",
    color: "#22c55e",
    icon: CheckCircle2Icon,
    lo: "ປົກກະຕິ",
  };
}

function CircularProgress({
  pct,
  color,
  track,
  size = 80,
}: {
  pct: number;
  color: string;
  track: string;
  size?: number;
}) {
  const r = (size / 2) * 0.72;
  const circ = 2 * Math.PI * r;
  const offset = circ - (Math.min(100, Math.max(0, pct)) / 100) * circ;
  const cx = size / 2,
    cy = size / 2;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="rotate-[-90deg]"
    >
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={track}
        strokeWidth="8"
        opacity="0.2"
      />
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="8"
        strokeDasharray={circ}
        strokeDashoffset={offset}
        strokeLinecap="round"
        style={{
          transition: "stroke-dashoffset 0.8s ease",
          filter: `drop-shadow(0 0 4px ${color})`,
        }}
      />
    </svg>
  );
}

function fmt(n: number | string | null | undefined) {
  const x = Number(String(n).replace(/,/g, ""));
  return Number.isFinite(x) ? x.toLocaleString("en-US") : "—";
}

const toFiniteNumber = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};

const safePct = (current: number, capacity: number): number =>
  capacity > 0 ? Math.round((current / capacity) * 100) : 0;

const clampPct = (pct: number): number => Math.max(0, Math.min(100, pct));

const knownMinerals = Object.keys(MINERAL_COLORS) as Mineral[];

const toMineral = (value: unknown): Mineral => {
  const text = String(value ?? "");
  return knownMinerals.includes(text as Mineral) ? (text as Mineral) : "ທອງຄຳ";
};

/* Map a DB stockpile row → the StockYard shape used by the existing
   visual chrome. /api/stockpiles already returns nested zones, so the
   card total must aggregate zones.current instead of showing a placeholder. */
function dbRowToYard(row: any, idx: number): StockYard {
  const zones = Array.isArray(row?.zones) ? row.zones : [];
  const zoneCapacity = zones.reduce(
    (sum: number, z: any) => sum + toFiniteNumber(z?.capacity),
    0,
  );
  const zoneCurrent = zones.reduce(
    (sum: number, z: any) =>
      sum + toFiniteNumber(z?.current ?? z?.currentAmount ?? z?.current_amount),
    0,
  );
  const unassignedLedgerCurrent = toFiniteNumber(
    row?.unassignedLedgerCurrent ?? row?.unassigned_ledger_current,
  );
  const capacity =
    zoneCapacity > 0
      ? zoneCapacity
      : toFiniteNumber(row?.capacityTons ?? row?.capacity_tons ?? row?.capacity);
  const firstZone = zones.find(
    (z: any) => z?.mineral || z?.mineralType || z?.mineral_type,
  );
  const mineral = toMineral(
    firstZone?.mineral ??
      firstZone?.mineralType ??
      firstZone?.mineral_type ??
      row?.unassignedLedgerMineral ??
      row?.unassigned_ledger_mineral,
  );
  const updatedAt =
    typeof row?.updatedAt === "string"
      ? row.updatedAt.slice(0, 10)
      : typeof row?.createdAt === "string"
        ? row.createdAt.slice(0, 10)
        : new Date().toISOString().slice(0, 10);
  const movements: Movement[] = Array.isArray(row?.trucks)
    ? row.trucks.map((mov: any, movIdx: number) => {
        const isOut = mov?.action === "ອອກ" || mov?.action === "out";
        return {
          id: toFiniteNumber(mov?.id) || movIdx + 1,
          type: isOut ? "out" : "in",
          amount: toFiniteNumber(mov?.qty ?? mov?.quantity),
          reason: mov?.zone
            ? `${isOut ? "Out" : "In"} · Zone ${mov.zone}`
            : isOut
              ? "Outflow"
              : "Inflow",
          date: updatedAt,
          verified: true,
        };
      })
    : [];
  return {
    id: `Y${String(row?.id ?? idx + 1).padStart(2, "0")}`,
    name: row?.name || `Yard ${idx + 1}`,
    nameLo: row?.name || `ລານ ${idx + 1}`,
    project: row?.companyName || "—",
    projectLo: row?.companyName || "—",
    province: row?.location || "—",
    mineral,
    mineralEn: MINERAL_NAMES_EN[mineral] ?? mineral,
    capacity,
    current: zoneCurrent + unassignedLedgerCurrent,
    lastUpdated: updatedAt,
    movements,
    locked: false,
    verified: false,
    utilTarget: 70,
    alertUnauthorized: Boolean(row?.alert),
    // Stash the DB id so row actions (edit / delete) can route by it.
    _dbId: Number(row?.id),
  } as StockYard & { _dbId: number };
}

/* ═══════════════════════════ MAIN PAGE ═══════════════════════════ */
export function StockYardPage() {
  const { language } = useLanguage();
  const lang = language;
  const isLo = language === "lo";
  const [showAddModal, setShowAddModal] = useState(false);
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Load yards from /api/stockpiles — replaces the INITIAL_YARDS mock.
  // The kept-around state (`yards`) tracks local mutations from the
  // Movement / Verify / Lock modals that Phase 3 will move to the API.
  const { data: dbYards = [] } = useQuery<any[]>({
    queryKey: ["/api/stockpiles"],
    queryFn: async () => {
      const res = await fetch("/api/stockpiles", { credentials: "include" });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json)
          ? json
          : [];
    },
  });
  const [yards, setYards] = useState<StockYard[]>([]);
  // Sync server → local state every time the query settles. Phase 3 will
  // collapse this into a direct read; for now we keep the local mirror
  // because the Movement / Verify / Lock handlers still mutate it.
  useEffect(() => {
    setYards(dbYards.map((r, i) => dbRowToYard(r, i)));
  }, [dbYards]);

  // Delete (hard) — the backend cascades zones + transactions on hard
  // delete, so the yard goes away cleanly. Soft-delete can come later
  // once we want an audit trail of removed yards.
  const deleteMutation = useMutation({
    mutationFn: async (dbId: number) => {
      const res = await fetch(`/api/stockpiles/${dbId}?hard=true`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error(`DELETE failed: ${res.status}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stockpiles"] });
      toast({ variant: "success" as any, title: isLo ? "ລຶບສຳເລັດ" : "Deleted" });
    },
    onError: (err: any) => {
      toast({
        title: isLo ? "ລຶບບໍ່ສຳເລັດ" : "Delete failed",
        description: err?.message || String(err),
        variant: "destructive" as any,
      });
    },
  });
  function handleDeleteYard(yard: StockYard) {
    const dbId = (yard as any)._dbId;
    if (!dbId) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        isLo ? `ຢືນຢັນລຶບລານ "${yard.nameLo}"?` : `Delete yard "${yard.name}"?`,
      )
    )
      return;
    deleteMutation.mutate(dbId);
  }
  function handleEditYard(yard: StockYard) {
    const dbId = (yard as any)._dbId;
    if (!dbId) return;
    navigate(`/stockyard/edit/${dbId}`);
  }

  // Phase 2/3 — zone management modal. Picks up the yard's DB id and
  // its display name so the modal header reads correctly.
  const [zoneModalYard, setZoneModalYard] = useState<{
    id: number;
    name: string;
  } | null>(null);
  function openZoneManagement(yard: StockYard) {
    const dbId = (yard as any)._dbId;
    if (!dbId) return;
    setZoneModalYard({ id: dbId, name: yard.nameLo || yard.name });
  }
  const [viewMode, setViewMode] = useState<"card" | "table">("card");
  const [search, setSearch] = useState("");
  const [filterProv, setFilterProv] = useState("ທັງໝົດ");
  const [filterStatus, setFilterStatus] = useState("ທັງໝົດ");
  const [filterMineral, setFilterMineral] = useState("ທັງໝົດ");

  /* movement modal */
  const [modalYard, setModalYard] = useState<StockYard | null>(null);
  const [movType, setMovType] = useState<MovementType>("in");
  const [movAmount, setMovAmount] = useState("");
  const [movReason, setMovReason] = useState("");

  /* verify confirm modal */
  const [verifyYard, setVerifyYard] = useState<StockYard | null>(null);
  const [lockYard, setLockYard] = useState<StockYard | null>(null);

  /* analytics */
  const totalCapacity = yards.reduce((s, y) => s + y.capacity, 0);
  const totalCurrent = yards.reduce((s, y) => s + y.current, 0);
  const avgUsed = safePct(totalCurrent, totalCapacity);
  const alertCount = yards.filter((y) => y.alertUnauthorized).length;
  const lockedCount = yards.filter((y) => y.locked).length;

  const mineralSummary = useMemo(() => {
    const map: Record<string, { volume: number; color: string }> = {};
    yards.forEach((y) => {
      if (!map[y.mineral])
        map[y.mineral] = { volume: 0, color: MINERAL_COLORS[y.mineral]?.hex };
      map[y.mineral].volume += y.current;
    });
    return Object.entries(map).map(([name, v]) => ({ name, ...v }));
  }, [yards]);

  const projectCount = useMemo(
    () => new Set(yards.map((y) => y.project)).size,
    [yards],
  );

  /* filtered yards */
  const filtered = useMemo(() => {
    return yards.filter((y) => {
      const pct = safePct(y.current, y.capacity);
      const st = getStatus(pct, y.locked);
      const matchSearch =
        !search ||
        y.nameLo.includes(search) ||
        normalizeSearchText(y.name).includes(normalizeSearchText(search)) ||
        y.projectLo.includes(search) ||
        normalizeSearchText(y.project).includes(normalizeSearchText(search));
      const matchProv = filterProv === "ທັງໝົດ" || y.province === filterProv;
      const matchMineral =
        filterMineral === "ທັງໝົດ" || y.mineral === filterMineral;
      const matchStatus =
        filterStatus === "ທັງໝົດ" ||
        (filterStatus === "critical" &&
          (st.key === "critical" || st.key === "warning")) ||
        (filterStatus === "empty" && st.key === "empty") ||
        (filterStatus === "locked" && y.locked) ||
        (filterStatus === "alert" && y.alertUnauthorized);
      return matchSearch && matchProv && matchMineral && matchStatus;
    });
  }, [yards, search, filterProv, filterMineral, filterStatus]);

  /* actions */
  function handleSaveMovement() {
    if (
      !modalYard ||
      !movAmount ||
      isNaN(Number(movAmount)) ||
      Number(movAmount) <= 0
    )
      return;
    const delta = movType === "in" ? Number(movAmount) : -Number(movAmount);
    setYards((prev) =>
      prev.map((y) => {
        if (y.id !== modalYard.id) return y;
        const newCurrent = Math.max(0, Math.min(y.capacity, y.current + delta));
        const mov: Movement = {
          id: Date.now(),
          type: movType,
          amount: Number(movAmount),
          reason: movReason || (movType === "in" ? "Inflow" : "Outflow"),
          date: new Date().toISOString().slice(0, 10),
          verified: false,
        };
        return {
          ...y,
          current: newCurrent,
          lastUpdated: new Date().toISOString().slice(0, 10),
          movements: [mov, ...y.movements],
        };
      }),
    );
    setModalYard(null);
    setMovAmount("");
    setMovReason("");
    setMovType("in");
  }

  function handleVerify(id: string) {
    setYards((prev) =>
      prev.map((y) =>
        y.id === id ? { ...y, verified: true, alertUnauthorized: false } : y,
      ),
    );
    setVerifyYard(null);
  }

  function handleToggleLock(id: string) {
    setYards((prev) =>
      prev.map((y) => (y.id === id ? { ...y, locked: !y.locked } : y)),
    );
    setLockYard(null);
  }

  function handleExportCSV() {
    const rows = [
      [
        "ID",
        "ລານ",
        "ແຂວງ",
        "ໂຄງການ",
        "ແຮ່ທາດ",
        "ຄວາມຈຸ (T)",
        "ມີໃນລານ (T)",
        "% ນຳໃຊ້",
        "ສະຖານະ",
      ],
      ...filtered.map((y) => {
        const pct = safePct(y.current, y.capacity);
        const st = getStatus(pct, y.locked);
        return [
          y.id,
          y.nameLo,
          y.province,
          y.projectLo,
          y.mineral,
          y.capacity,
          y.current,
          pct + "%",
          st.lo,
        ];
      }),
    ]
      .map((r) => r.join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + rows], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ລານພັກແຮ່ທາດ.csv";
    a.click();
  }

  /* ═══════════ RENDER ═══════════ */
  return (
    <div className="flex-1 bg-[#f0f2f8] min-h-screen pt-[64px]">
      {/* ══ STICKY HEADER + TOOLBAR ══ */}
      <header className="sticky top-[64px] z-20 bg-[#f0f2f8]/95 backdrop-blur-sm px-4 sm:px-6 pt-4 pb-3 flex flex-col gap-2.5">
        {/* Row 1: Breadcrumb */}
        <div className="flex items-center gap-1 text-sm">
          <span className="text-[#64748b] ">ລານພັກແຮ່ທາດ</span>
          <span className="text-[#374151] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-semibold ">ຕິດຕາມທົ່ວປະເທດ</span>
        </div>

        {/* Row 2: Title + Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#4f46e5] flex items-center justify-center shadow-lg shadow-[#4f46e5]/25 shrink-0">
              <WarehouseIcon className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold text-[#1e293b] dark:text-white  leading-tight">
                {isLo
                  ? "ລານພັກແຮ່ທາດ — ສູນຄວບຄຸມລະດັບຊາດ"
                  : "Mineral Stockyard — National Control Center"}
              </h1>
              <p className="text-[11px] text-[#64748b] ">
                National Ore Stockyard Monitoring ·{" "}
                {isLo
                  ? "ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່"
                  : "Ministry of Energy and Mines"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] text-xs  hover:bg-[#f1f5f9]"
              onClick={handleExportCSV}
            >
              <DownloadIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </Button>
            <Button
              size="sm"
              className="h-8 gap-1.5 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs  shadow-md shadow-[#4f46e5]/25"
              onClick={() => navigate("/stockyard/create")}
            >
              <PlusIcon className="w-3.5 h-3.5" />ສ້າງລານພັກແຮ່ທາດ
            </Button>
          </div>
        </div>
      </header>

      {/* ══ SCROLLABLE CONTENT ══ */}
      <div className="px-4 sm:px-6 py-4">
        {/* ── SECTION 1: National Analytics Cards ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-4 gap-3 mb-4">
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-4">
            <p className="text-xs text-[#64748b]  mb-1">ລານທັງໝົດ</p>
            <p className="text-2xl font-bold text-[#4f46e5] ">{fmt(yards.length)}</p>
            <p className="text-[10px] text-[#94a3b8] mt-0.5 ">
              {fmt(projectCount)} ໂຄງການ ·{" "}
              {fmt([...new Set(yards.map((y) => y.province))].length)} ແຂວງ
            </p>
          </div>
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-4">
            <p className="text-xs text-[#64748b]  mb-1">ບໍລິມາດລວມໃນສາງ</p>
            <p className="text-2xl font-bold text-[#059669] ">
              {fmt(totalCurrent)}
            </p>
            <p className="text-[10px] text-[#94a3b8] mt-0.5 ">
              / {fmt(totalCapacity)} T · {formatNumber(avgUsed)}% ໃຊ້ງານ
            </p>
          </div>
          <div
            className={`bg-white dark:bg-[#1a1d2e] rounded-2xl border p-4 ${alertCount > 0 ? "border-[#fca5a5]" : "border-[#e2e8f0] dark:border-[#2d3348]"}`}
          >
            <p className="text-xs text-[#64748b]  mb-1">ການແຈ້ງເຕືອນ</p>
            <p
              className={`text-2xl font-bold  ${alertCount > 0 ? "text-[#ef4444]" : "text-[#64748b]"}`}
            >
              {formatNumber(alertCount)}
            </p>
            <p className="text-[10px] text-[#94a3b8] mt-0.5 ">
              {alertCount > 0
                ? "⚠ ລານມີການເຄື່ອນໄຫວຜິດປົກກະຕິ"
                : "ບໍ່ມີເຫດຜິດປົກກະຕິ"}
            </p>
          </div>
          <div
            className={`bg-white dark:bg-[#1a1d2e] rounded-2xl border p-4 ${lockedCount > 0 ? "border-[#fde68a]" : "border-[#e2e8f0] dark:border-[#2d3348]"}`}
          >
            <p className="text-xs text-[#64748b]  mb-1">ລານທີ່ລະງັບໃຊ້</p>
            <p
              className={`text-2xl font-bold  ${lockedCount > 0 ? "text-[#d97706]" : "text-[#64748b]"}`}
            >
              {formatNumber(lockedCount)}
            </p>
            <p className="text-[10px] text-[#94a3b8] mt-0.5 ">
              {lockedCount > 0
                ? `${lockedCount} ລານ ຢຸດດຳເນີນການ`
                : "ທຸກລານດຳເນີນປົກກະຕິ"}
            </p>
          </div>
        </div>

        {/* ── Search & Filter Section ── */}
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] px-4 py-3.5 mb-4">
          {/* Label + subtitle */}
          <div className="flex items-center gap-1.5 mb-2.5">
            <SearchIcon className="w-3.5 h-3.5 text-[#4f46e5] shrink-0" />
            <span className="text-xs font-semibold text-[#4f46e5] ">
              ຄົ້ນຫາ
            </span>
            <span className="text-[11px] text-[#94a3b8]  hidden sm:inline">
              ຄົ້ນຫາ ຊື່ລານ, ເລກ TIN ຂຸ ໃນລາຍຄ່ານ ໂດຍສັ້ນ
            </span>
          </div>
          {/* Search input + filter dropdowns */}
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative w-full sm:w-[260px]">
              <SearchIcon className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#94a3b8]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isLo ? "ຄົ້ນຫາ ຊື່ລານ, TIN, ນາດ..." : "Search yard, TIN, type..."}
                className="w-full h-8 pl-9 pr-3 rounded-lg bg-[#f8faff] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/10"
              />
            </div>
            {/* Province filter */}
            <div className="relative">
              <MapPinIcon className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#94a3b8]" />
              <select
                value={filterProv}
                onChange={(e) => setFilterProv(e.target.value)}
                className={`h-8 pl-7 pr-6 rounded-lg border text-xs outline-none focus:border-[#4f46e5]  appearance-none transition-colors ${filterProv !== "ທັງໝົດ" ? "bg-[#eef2ff] border-[#4f46e5] text-[#4f46e5]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#475569]"}`}
              >
                {PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <ChevronDownIcon className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-[#94a3b8] pointer-events-none" />
            </div>
            {/* Mineral filter */}
            <div className="relative">
              <FilterIcon className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#94a3b8]" />
              <select
                value={filterMineral}
                onChange={(e) => setFilterMineral(e.target.value)}
                className={`h-8 pl-7 pr-6 rounded-lg border text-xs outline-none focus:border-[#4f46e5]  appearance-none transition-colors ${filterMineral !== "ທັງໝົດ" ? "bg-[#eef2ff] border-[#4f46e5] text-[#4f46e5]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#475569]"}`}
              >
                <option value="ທັງໝົດ">ຈາກລວນແຮ່ທາດ</option>
                {Object.keys(MINERAL_COLORS).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <ChevronDownIcon className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-[#94a3b8] pointer-events-none" />
            </div>
            {/* Status filter */}
            <div className="relative">
              <LayoutGridIcon className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-[#94a3b8]" />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className={`h-8 pl-7 pr-6 rounded-lg border text-xs outline-none focus:border-[#4f46e5]  appearance-none transition-colors ${filterStatus !== "ທັງໝົດ" ? "bg-[#eef2ff] border-[#4f46e5] text-[#4f46e5]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#475569]"}`}
              >
                <option value="ທັງໝົດ">ຄຸ/ລະດັບ ທັງໝົດ</option>
                <option value="critical">ໃກ້ເຕັມ / ວິກິດ</option>
                <option value="empty">ລະດັບຕ່ຳ</option>
                <option value="locked">ລະງັບໃຊ້</option>
                <option value="alert">ແຈ້ງເຕືອນ</option>
              </select>
              <ChevronDownIcon className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-[#94a3b8] pointer-events-none" />
            </div>
            <div className="w-px h-6 bg-[#e2e8f0]" />
            <div className="flex items-center bg-[#f8faff] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-0.5">
              <button
                onClick={() => setViewMode("card")}
                className={`flex items-center gap-1 h-7 px-3 rounded-lg text-xs font-semibold transition-all ${viewMode === "card" ? "bg-[#4f46e5] text-white" : "text-[#94a3b8] hover:text-[#475569]"}`}
              >
                <LayoutGridIcon className="w-3.5 h-3.5" /> Cards
              </button>
              <button
                onClick={() => setViewMode("table")}
                className={`flex items-center gap-1 h-7 px-3 rounded-lg text-xs font-semibold transition-all ${viewMode === "table" ? "bg-[#4f46e5] text-white" : "text-[#94a3b8] hover:text-[#475569]"}`}
              >
                <TableIcon className="w-3.5 h-3.5" /> ຕາຕະລາງ
              </button>
            </div>
          </div>
        </div>

        {/* ── Alert Banner ── */}
        {alertCount > 0 && (
          <div className="bg-[#fef2f2] border border-[#fca5a5] rounded-2xl p-3.5 mb-4 flex items-start gap-3">
            <AlertTriangleIcon className="w-5 h-5 text-[#ef4444] shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm font-bold text-[#b91c1c] ">
                ⚠ ພົບການເຄື່ອນໄຫວແຮ່ທາດ ທີ່ບໍ່ໄດ້ລາຍງານໃນລະບົບ
              </p>
              <p className="text-xs text-[#dc2626] mt-0.5 ">
                {yards
                  .filter((y) => y.alertUnauthorized)
                  .map((y) => y.nameLo)
                  .join(", ")}{" "}
                — ກ່ຽວກັບ Outflow ທີ່ບໍ່ໄດ້ຮັບອະນຸຍາດ. ກະລຸນາຢັ້ງຢືນ ຫຼື ສືບສວນ.
              </p>
            </div>
          </div>
        )}

        {/* ── SECTION 3A: Card View ── */}
        {viewMode === "card" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filtered.map((yard) => {
              const pct = safePct(yard.current, yard.capacity);
              const colors = MINERAL_COLORS[yard.mineral];
              const status = getStatus(pct, yard.locked);
              const StatusIcon = status.icon;
              const utilPct = safePct(yard.current, yard.capacity);
              const vsTarget = utilPct - yard.utilTarget;
              return (
                <div
                  key={yard.id}
                  className={`bg-white dark:bg-[#1a1d2e] rounded-2xl border flex flex-col gap-3.5 p-4 transition-all
                    ${yard.locked ? "border-[#d1d5db] opacity-75" : yard.alertUnauthorized ? "border-[#fca5a5]" : "border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#c7d2fe] dark:border-[#312e5f]"}`}
                >
                  {/* Top */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold "
                          style={{
                            backgroundColor: colors.bg,
                            color: colors.text,
                          }}
                        >
                          <PackageIcon className="w-2.5 h-2.5" />
                          {yard.mineral}
                        </span>
                        {yard.alertUnauthorized && (
                          <span className="text-[9px] font-bold text-[#ef4444] bg-[#fef2f2] px-1.5 py-0.5 rounded-full border border-[#fca5a5]">
                            ⚠ Alert
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-[#1e293b] dark:text-white truncate ">
                        {yard.nameLo}
                      </p>
                      <p className="text-[10px] text-[#64748b] truncate ">
                        {yard.projectLo}
                      </p>
                      <p className="text-[10px] text-[#94a3b8] flex items-center gap-0.5 mt-0.5">
                        <MapPinIcon className="w-2.5 h-2.5" /> {yard.province}
                      </p>
                    </div>
                    <span
                      className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: status.color + "20",
                        color: status.color,
                      }}
                    >
                      <StatusIcon className="w-3 h-3" />
                      {status.lo}
                    </span>
                  </div>

                  {/* Circular + Volume */}
                  <div className="flex items-center gap-3">
                    <div className="relative shrink-0 w-[72px] h-[72px]">
                      <CircularProgress
                        pct={pct}
                        color={yard.locked ? "#9ca3af" : colors.glow}
                        track={colors.track}
                        size={72}
                      />
                      <div className="absolute inset-0 flex items-center justify-center flex-col">
                        <span
                          className="text-sm font-bold "
                          style={{
                            color: yard.locked ? "#9ca3af" : colors.glow,
                          }}
                        >
                          {pct}%
                        </span>
                        <span className="text-[8px] text-[#94a3b8]">
                          ໃຊ້ງານ
                        </span>
                      </div>
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div>
                        <p className="text-[9px] text-[#64748b] ">ມີໃນລານ</p>
                        <p className="text-base font-bold text-[#1e293b] dark:text-white ">
                          {fmt(yard.current)}
                          <span className="text-xs text-[#94a3b8] ml-1">T</span>
                        </p>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-[#f1f5f9] overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-700"
                          style={{
                            width: `${clampPct(pct)}%`,
                            backgroundColor: yard.locked
                              ? "#9ca3af"
                              : colors.glow,
                          }}
                        />
                      </div>
                      <p className="text-[9px] text-[#94a3b8] ">
                        ຄວາມຈຸ: {fmt(yard.capacity)} T
                      </p>
                      {/* vs target */}
                      <p
                        className={`text-[9px] font-semibold  ${vsTarget > 0 ? "text-[#059669]" : vsTarget < -20 ? "text-[#ef4444]" : "text-[#f59e0b]"}`}
                      >
                        {vsTarget > 0 ? "+" : ""}
                        {vsTarget}% vs ແຜນ ({yard.utilTarget}%)
                      </p>
                    </div>
                  </div>

                  {/* Recent movements mini */}
                  <div className="bg-[#f8fafc] dark:bg-[#0f111a] rounded-xl p-2">
                    <p className="text-[9px] text-[#64748b] uppercase font-semibold mb-1 ">
                      ປະຫວັດລ່າສຸດ
                    </p>
                    <div className="space-y-0.5">
                      {yard.movements.slice(0, 2).map((mov) => (
                        <div
                          key={mov.id}
                          className="flex items-center gap-1.5 text-[10px]"
                        >
                          {mov.type === "in" ? (
                            <TrendingUpIcon className="w-3 h-3 text-[#22c55e] shrink-0" />
                          ) : (
                            <TrendingDownIcon className="w-3 h-3 text-[#f43f5e] shrink-0" />
                          )}
                          <span
                            className={`font-semibold  ${mov.type === "in" ? "text-[#22c55e]" : "text-[#f43f5e]"}`}
                          >
                            {mov.type === "in" ? "+" : "-"}
                            {fmt(mov.amount)} T
                          </span>
                          <span className="text-[#94a3b8] truncate flex-1">
                            {mov.reason}
                          </span>
                          {mov.flagged && (
                            <span className="text-[#ef4444] text-[8px] font-bold shrink-0">
                              ⚑
                            </span>
                          )}
                          {!mov.verified && (
                            <span className="text-[#f59e0b] text-[8px] shrink-0">
                              ●
                            </span>
                          )}
                          <span className="text-[#cbd5e1] shrink-0 ">
                            {mov.date.slice(5)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="flex items-center gap-1.5 pt-0.5 border-t border-[#f1f5f9]">
                    {/* Manage Zones — Phase 2/3 entry point. Replaces the
                        old local-state Movement button. Inside the modal
                        the user can add/edit/delete zones AND log movement
                        on any zone (POSTs to /api/stockpiles/:y/zones/:z/
                        transactions atomically updating currentAmount). */}
                    {!yard.locked && (
                      <button
                        onClick={() => openZoneManagement(yard)}
                        className="flex-1 flex items-center justify-center gap-1 h-7 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[10px] font-semibold transition-colors"
                      >
                        <PackageIcon className="w-3 h-3" /> ໂຊນ
                      </button>
                    )}
                    {/* Verify */}
                    {!yard.verified ? (
                      <button
                        onClick={() => setVerifyYard(yard)}
                        className="flex-1 flex items-center justify-center gap-1 h-7 rounded-lg bg-[#dcfce7] hover:bg-[#bbf7d0] text-[#16a34a] text-[10px] font-semibold  transition-colors border border-[#86efac]"
                      >
                        <ShieldCheckIcon className="w-3 h-3" /> ຢັ້ງຢືນ
                      </button>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] text-[#16a34a] font-semibold  px-2">
                        <CheckCircle2Icon className="w-3.5 h-3.5" /> Verified
                      </span>
                    )}
                    {/* Lock */}
                    <button
                      onClick={() => setLockYard(yard)}
                      className={`h-7 w-7 flex items-center justify-center rounded-lg transition-colors shrink-0
                        ${yard.locked ? "bg-[#fef9c3] hover:bg-[#fde68a] text-[#d97706] border border-[#fde68a]" : "bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#64748b]"}`}
                      title={yard.locked ? "ຍົກເລີກລະງັບ" : "ລະງັບການໃຊ້ງານ"}
                    >
                      {yard.locked ? (
                        <UnlockIcon className="w-3.5 h-3.5" />
                      ) : (
                        <LockIcon className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {/* Edit (Phase 1) — opens /stockyard/edit/:id */}
                    <button
                      onClick={() => handleEditYard(yard)}
                      className="h-7 w-7 flex items-center justify-center rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#4f46e5] transition-colors shrink-0"
                      title={isLo ? "ແກ້ໄຂ" : "Edit"}
                    >
                      <PencilIcon className="w-3.5 h-3.5" />
                    </button>
                    {/* Delete (Phase 1) — hard-delete + cascade */}
                    <button
                      onClick={() => handleDeleteYard(yard)}
                      className="h-7 w-7 flex items-center justify-center rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition-colors shrink-0"
                      title={isLo ? "ລຶບ" : "Delete"}
                    >
                      <Trash2Icon className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1 text-[9px] text-[#cbd5e1] -mt-2">
                    <CalendarIcon className="w-2.5 h-2.5" />
                    <span className="">ອັບເດດ {yard.lastUpdated}</span>
                    {yard.verified && (
                      <span className="ml-auto text-[#22c55e]">✓ Verified</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── SECTION 3B: Table View ── */}
        {viewMode === "table" && (
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-[#f1f5f9]">
              <p className="text-sm font-bold text-[#1e293b] dark:text-white ">
                ລາຍການລານພັກທັງໝົດ
              </p>
              <button
                onClick={handleExportCSV}
                className="flex items-center gap-1.5 h-7 px-3 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-semibold  transition-colors"
              >
                <DownloadIcon className="w-3 h-3" /> Export CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#f8fafc] dark:bg-[#0f111a] border-b border-[#f1f5f9]">
                    {[
                      "ID",
                      "ລານ",
                      "ແຂວງ",
                      "ໂຄງການ",
                      "ແຮ່ທາດ",
                      "ຢູ່ໃນລານ (T)",
                      "% ໃຊ້ງານ",
                      "vs ແຜນ",
                      "ສະຖານະ",
                      "ດຳເນີນການ",
                    ].map((h) => (
                      <th
                        key={h}
                        className="px-4 py-2.5 text-left text-[11px] font-semibold text-[#64748b]  whitespace-nowrap"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((yard) => {
                    const pct = safePct(yard.current, yard.capacity);
                    const status = getStatus(pct, yard.locked);
                    const StatusIcon = status.icon;
                    const colors = MINERAL_COLORS[yard.mineral];
                    const vsTarget = pct - yard.utilTarget;
                    return (
                      <tr
                        key={yard.id}
                        className="border-b border-[#f8fafc] hover:bg-[#fafbff] transition-colors"
                      >
                        <td className="px-4 py-3 text-xs font-mono text-[#94a3b8]">
                          {yard.id}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1.5">
                            {yard.alertUnauthorized && (
                              <span className="text-[#ef4444] text-xs">⚠</span>
                            )}
                            <span className="text-xs font-semibold text-[#1e293b] dark:text-white ">
                              {yard.nameLo}
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#64748b] ">
                          {yard.province}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#475569]  max-w-[160px] truncate">
                          {yard.projectLo}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="text-[10px] font-semibold px-2 py-0.5 rounded-full "
                            style={{
                              backgroundColor: colors.bg,
                              color: colors.text,
                            }}
                          >
                            {yard.mineral}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs font-bold text-[#1e293b] dark:text-white ">
                          {fmt(yard.current)}
                          <span className="text-[#94a3b8] font-normal ml-0.5">
                            /{fmt(yard.capacity)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-16 h-1.5 rounded-full bg-[#f1f5f9] overflow-hidden">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${clampPct(pct)}%`,
                                  backgroundColor: yard.locked
                                    ? "#9ca3af"
                                    : colors.glow,
                                }}
                              />
                            </div>
                            <span
                              className="text-xs font-semibold "
                              style={{
                                color: yard.locked ? "#9ca3af" : colors.glow,
                              }}
                            >
                              {pct}%
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs font-bold  ${vsTarget > 0 ? "text-[#059669]" : vsTarget < -20 ? "text-[#ef4444]" : "text-[#f59e0b]"}`}
                          >
                            {vsTarget > 0 ? "+" : ""}
                            {vsTarget}%
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full w-fit"
                            style={{
                              backgroundColor: status.color + "20",
                              color: status.color,
                            }}
                          >
                            <StatusIcon className="w-3 h-3" />
                            {status.lo}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            {!yard.locked && (
                              <button
                                onClick={() => openZoneManagement(yard)}
                                className="h-6 px-2 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[10px] font-semibold transition-colors"
                              >
                                ໂຊນ
                              </button>
                            )}
                            {!yard.verified && (
                              <button
                                onClick={() => setVerifyYard(yard)}
                                className="h-6 px-2 rounded-lg bg-[#dcfce7] border border-[#86efac] text-[#16a34a] text-[10px] font-semibold  transition-colors hover:bg-[#bbf7d0]"
                              >
                                ຢັ້ງຢືນ
                              </button>
                            )}
                            <button
                              onClick={() => setLockYard(yard)}
                              className={`h-6 w-6 flex items-center justify-center rounded-lg transition-colors
                                ${yard.locked ? "bg-[#fef9c3] text-[#d97706]" : "bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#64748b]"}`}
                            >
                              {yard.locked ? (
                                <UnlockIcon className="w-3.5 h-3.5" />
                              ) : (
                                <LockIcon className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {/* Edit + Delete (Phase 1) */}
                            <button
                              onClick={() => handleEditYard(yard)}
                              className="h-6 w-6 flex items-center justify-center rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#4f46e5] transition-colors"
                              title={isLo ? "ແກ້ໄຂ" : "Edit"}
                            >
                              <PencilIcon className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteYard(yard)}
                              className="h-6 w-6 flex items-center justify-center rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition-colors"
                              title={isLo ? "ລຶບ" : "Delete"}
                            >
                              <Trash2Icon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {filtered.length === 0 && (
                <div className="py-12 text-center text-[#94a3b8]  text-sm">
                  ບໍ່ພົບລານທີ່ຕ້ອງການ
                </div>
              )}
            </div>
          </div>
        )}

        {/* spacer */}
        <div className="h-8" />
      </div>

      {/* ════════════ Zone Management Modal (Phase 2/3) ════════════
          Replaces the legacy local-state Movement Modal below. Inside
          the user can add/edit/delete zones AND log inflow/outflow
          (POSTs to /api/stockpiles/:y/zones/:z/transactions). The
          backend atomically updates currentAmount and rejects over-
          draw / over-fill. */}
      {zoneModalYard && (
        <ZoneManagementModal
          open={!!zoneModalYard}
          onOpenChange={(v) => !v && setZoneModalYard(null)}
          yardId={zoneModalYard.id}
          yardName={zoneModalYard.name}
        />
      )}

      {/* ════════════ Movement Modal ════════════ */}
      <Dialog
        open={!!modalYard}
        onOpenChange={(open) => {
          if (!open) setModalYard(null);
        }}
      >
        <DialogContent className="max-w-sm bg-white dark:bg-[#1a1d2e] rounded-3xl border-0 shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-5 pt-5 pb-0">
            <DialogTitle className="text-base font-bold text-[#1e293b] dark:text-white ">
              ບັນທຶກການເຄື່ອນໄຫວແຮ່ທາດ
            </DialogTitle>
            {modalYard && (
              <p className="text-xs text-[#64748b] mt-0.5 ">
                {modalYard.nameLo} — {modalYard.province}
              </p>
            )}
          </DialogHeader>
          <div className="px-5 pt-4 pb-5 space-y-4">
            <div className="flex gap-2">
              {(["in", "out"] as const).map((typ) => (
                <button
                  key={typ}
                  onClick={() => setMovType(typ)}
                  className={`flex-1 flex items-center justify-center gap-1.5 h-10 rounded-xl text-sm font-semibold  transition-all border ${movType === typ
                      ? typ === "in"
                        ? "bg-[#dcfce7] border-[#86efac] text-[#059669]"
                        : "bg-[#fee2e2] border-[#fca5a5] text-[#dc2626]"
                      : "bg-[#f8fafc] dark:bg-[#0f111a] border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                    }`}
                >
                  {typ === "in" ? (
                    <TrendingUpIcon className="w-4 h-4" />
                  ) : (
                    <TrendingDownIcon className="w-4 h-4" />
                  )}
                  {typ === "in" ? "ຮັບເຂົ້າ" : "ສົ່ງອອກ"}
                </button>
              ))}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#64748b] mb-1 ">
                ປະລິມານ (T)
              </label>
              <NumberInput
                value={movAmount}
                onChange={(v) => setMovAmount(v)}
                placeholder="0"
                className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
              />
              {modalYard &&
                movType === "out" &&
                Number(movAmount) > modalYard.current && (
                  <p className="text-xs text-[#dc2626] mt-1 ">
                    ຈຳນວນເກີນກວ່າທີ່ມີ!
                  </p>
                )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#64748b] mb-1 ">
                ເຫດຜົນ / ໝາຍເຫດ
              </label>
              <input
                type="text"
                value={movReason}
                onChange={(e) => setMovReason(e.target.value)}
                placeholder={isLo ? "ເຫດຜົນ…" : "Reason…"}
                className="w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] "
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setModalYard(null)}
                className="flex-1 h-10 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]  transition-colors"
              >
                ຍົກເລີກ
              </button>
              <button
                onClick={handleSaveMovement}
                disabled={
                  !movAmount ||
                  isNaN(Number(movAmount)) ||
                  Number(movAmount) <= 0
                }
                className="flex-1 h-10 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-50 text-white text-sm font-semibold  transition-colors"
              >
                ບັນທຶກ
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ════════════ Verify Modal ════════════ */}
      <Dialog
        open={!!verifyYard}
        onOpenChange={(open) => {
          if (!open) setVerifyYard(null);
        }}
      >
        <DialogContent className="max-w-sm bg-white dark:bg-[#1a1d2e] rounded-3xl border-0 shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-5 pt-5 pb-3 bg-gradient-to-r from-[#f0fdf4] to-white dark:from-[#064e3b]/30 dark:to-[#1a1d2e] border-b border-[#dcfce7] dark:border-[#064e3b]/50">
            <DialogTitle className="flex items-center gap-2 text-base font-bold text-[#15803d] ">
              <ShieldCheckIcon className="w-5 h-5" /> ຢັ້ງຢືນ (Verify) ລານພັກ
            </DialogTitle>
          </DialogHeader>
          <div className="px-5 py-5 space-y-4">
            {verifyYard && (
              <>
                <div className="bg-[#f0fdf4] rounded-xl p-3.5 border border-[#bbf7d0]">
                  <p className="text-sm font-bold text-[#1e293b] dark:text-white ">
                    {verifyYard.nameLo}
                  </p>
                  <p className="text-xs text-[#64748b] mt-0.5 ">
                    {verifyYard.projectLo} · {verifyYard.province}
                  </p>
                  <div className="flex items-center gap-4 mt-2">
                    <div>
                      <p className="text-[10px] text-[#64748b] ">ມີໃນລານ</p>
                      <p className="text-base font-bold text-[#059669] ">
                        {fmt(verifyYard.current)} T
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#64748b] ">% ນຳໃຊ້</p>
                      <p className="text-base font-bold text-[#1e293b] dark:text-white ">
                        {safePct(verifyYard.current, verifyYard.capacity)}
                        %
                      </p>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-[#64748b] ">
                  ເຈົ້າໜ້າທີ່ກ່ຽວຂ້ອງໄດ້ລົງກວດສອບ ບໍລິມາດແຮ່ທາດ
                  ໃນລານພັກດ້ວຍຕົນເອງ ແລ້ວຢັ້ງຢືນຄວາມຖືກຕ້ອງ.
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setVerifyYard(null)}
                    className="flex-1 h-10 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]  transition-colors"
                  >
                    ຍົກເລີກ
                  </button>
                  <button
                    onClick={() => handleVerify(verifyYard.id)}
                    className="flex-1 h-10 rounded-xl bg-[#059669] hover:bg-[#047857] text-white text-sm font-semibold  transition-colors flex items-center justify-center gap-2"
                  >
                    <CheckIcon className="w-4 h-4" /> ຢັ້ງຢືນແລ້ວ
                  </button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* ════════════ Lock/Unlock Modal ════════════ */}
      <Dialog
        open={!!lockYard}
        onOpenChange={(open) => {
          if (!open) setLockYard(null);
        }}
      >
        <DialogContent className="max-w-sm bg-white dark:bg-[#1a1d2e] rounded-3xl border-0 shadow-2xl p-0 overflow-hidden">
          <DialogHeader
            className={`px-5 pt-5 pb-3 border-b ${lockYard?.locked ? "bg-gradient-to-r from-[#fefce8] to-white dark:from-[#451a03]/30 dark:to-[#1a1d2e] border-[#fde68a] dark:border-[#451a03]/50" : "bg-gradient-to-r from-[#fef2f2] to-white dark:from-[#450a0a]/30 dark:to-[#1a1d2e] border-[#fecaca] dark:border-[#450a0a]/50"}`}
          >
            <DialogTitle
              className={`flex items-center gap-2 text-base font-bold  ${lockYard?.locked ? "text-[#d97706]" : "text-[#dc2626]"}`}
            >
              {lockYard?.locked ? (
                <UnlockIcon className="w-5 h-5" />
              ) : (
                <LockIcon className="w-5 h-5" />
              )}
              {lockYard?.locked ? "ຍົກເລີກການລະງັບລານ" : "ສັ່ງລະງັບການໃຊ້ລານ"}
            </DialogTitle>
          </DialogHeader>
          <div className="px-5 py-5 space-y-4">
            {lockYard && (
              <>
                <div
                  className={`rounded-xl p-3.5 border ${lockYard.locked ? "bg-[#fefce8] border-[#fde68a]" : "bg-[#fef2f2] border-[#fecaca]"}`}
                >
                  <p className="text-sm font-bold text-[#1e293b] dark:text-white ">
                    {lockYard.nameLo}
                  </p>
                  <p className="text-xs text-[#64748b] mt-0.5 ">
                    {lockYard.projectLo} · {lockYard.province}
                  </p>
                </div>
                <p className="text-xs text-[#64748b] ">
                  {lockYard.locked
                    ? "ຢືນຢັນການ ຍົກເລີກລະງັບ ລານດັ່ງກ່າວ ເພື່ອໃຫ້ສາມາດດຳເນີນການໄດ້ຄືນ."
                    : "ການລະງັບລານ ຈະຢຸດການນຳໃຊ້ ແລະ ບັນທຶກໃດໆ ໃນລານດັ່ງກ່າວຊົ່ວຄາວ ຕາມຄຳສັ່ງກວດກາ."}
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={() => setLockYard(null)}
                    className="flex-1 h-10 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]  transition-colors"
                  >
                    ຍົກເລີກ
                  </button>
                  <button
                    onClick={() => handleToggleLock(lockYard.id)}
                    className={`flex-1 h-10 rounded-xl text-white text-sm font-semibold  transition-colors flex items-center justify-center gap-2
                      ${lockYard.locked ? "bg-[#d97706] hover:bg-[#b45309]" : "bg-[#dc2626] hover:bg-[#b91c1c]"}`}
                  >
                    {lockYard.locked ? (
                      <>
                        <UnlockIcon className="w-4 h-4" /> ຍົກເລີກລະງັບ
                      </>
                    ) : (
                      <>
                        <LockIcon className="w-4 h-4" /> ສັ່ງລະງັບ
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
