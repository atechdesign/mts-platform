// StockYardPage (company portal) — REAL company-scoped inventory + actions.
//
// Was a pure read-only viewer. Now a full working loop against the
// company-scoped /api/stockpiles API (the server forces companyId from the
// JWT, so the client NEVER sends it):
//
//   • Create yard   → POST   /api/stockpiles                        (name*, …)
//   • Edit yard     → PUT    /api/stockpiles/:id                    (partial)
//   • Delete yard   → DELETE /api/stockpiles/:id
//   • Add zone      → POST   /api/stockpiles/:yardId/zones          (zoneCode*, mineralType*, capacity*, …)
//   • Move in/out   → POST   /api/stockpiles/:yardId/zones/:zoneId/transactions
//                       (action ເຂົ້າ/ອອກ, quantity*) — backend adjusts the
//                       zone amount atomically and rejects overflow/overdraft,
//                       whose messages we surface verbatim in a toast.
//
// The yard cards / KPIs / recent-movements still come from
// GET /api/stockpiles?companyId=<own> (the embedded zone shape uses zoneCode
// as its id). Movements need the numeric stockpile_zones.id, which that shape
// omits, so we ALSO fetch raw zones per yard via GET /:yardId/zones (useQueries)
// and render the per-zone rows from those — that gives each zone its numeric id
// for the in/out buttons. One invalidate of the ["/api/stockpiles"] prefix
// after any mutation refreshes both the yards query and every zones query.
//
// companyId comes from useMyCompany (sync from mts_auth, never the URL) so
// there is no cross-company leak, and every fetch is disabled until a company
// is resolved (fail-closed).
import { useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueries, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLanguage } from "@admin/lib/useLanguage";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { useToast } from "@admin/hooks/use-toast";
import { Button } from "@admin/components/ui/button";
import { Input } from "@admin/components/ui/input";
import { Label } from "@admin/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@admin/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@admin/components/ui/select";
import {
  WarehouseIcon,
  PackageIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  AlertTriangleIcon,
  MapPinIcon,
  LayersIcon,
  BuildingIcon,
  GaugeIcon,
  InboxIcon,
  PlusIcon,
  RefreshCwIcon,
  Trash2Icon,
  PencilIcon,
  ArrowDownToLineIcon,
  ArrowUpFromLineIcon,
  Loader2Icon,
} from "lucide-react";

/* ─── API shape (GET /api/stockpiles?companyId — see stockpiles.service.ts:173) ── */
interface ApiZone {
  id: string; // zoneCode
  mineral: string | null;
  grade: number;
  capacity: number;
  current: number;
  status: string | null;
}
interface ApiTruck {
  id: string;
  plate: string | null;
  zone: string;
  qty: number;
  time: string;
  action: string | null; // ເຂົ້າ (in) | ອອກ (out)
}
interface ApiYard {
  id: string;
  name: string | null;
  location: string | null;
  company: string | null;
  companyId: number | null;
  companyName: string | null;
  yardType: string | null;
  ownership: string | null;
  capacityTons: number | null;
  sizeHectare: number | null;
  alert: boolean | null;
  zones: ApiZone[];
  trucks: ApiTruck[];
}

/* ─── Raw zone rows (GET /:yardId/zones) — carry the numeric id movements need ── */
interface RawZone {
  id: number;
  stockpileId: number;
  zoneCode: string;
  mineralType: string | null;
  grade: string | null;
  capacity: string | null;
  currentAmount: string | null;
  status: string | null;
}

// Unified per-zone display row. zoneId is the numeric stockpile_zones.id when
// the raw-zones query has loaded (enables in/out), else null (embedded-only).
interface DisplayZone {
  zoneId: number | null;
  code: string;
  mineral: string | null;
  grade: number;
  capacity: number;
  current: number;
  status: string | null;
}

const t = (lo: string, en: string, isLo: boolean) => (isLo ? lo : en);
const fmt = (n: number | string) => {
  const x = Number(String(n).replace(/,/g, ""));
  return Number.isFinite(x) ? x.toLocaleString() : "—";
};

function numOrNull(s: string): number | null {
  const trimmed = s.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

// Pull the backend's error text out of a failed response, appending any
// numeric context it returns (overflow/overdraft ship current/requested/…).
async function errorMessage(res: Response): Promise<string> {
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const base =
    (typeof body.error === "string" && body.error) ||
    (typeof body.message === "string" && body.message) ||
    `HTTP ${res.status}`;
  const bits: string[] = [];
  for (const k of ["current", "requested", "capacity", "incoming"] as const) {
    if (body[k] != null) bits.push(`${k} ${body[k]}`);
  }
  return bits.length ? `${base} (${bits.join(", ")})` : base;
}

async function fetchZones(yardId: string): Promise<RawZone[]> {
  const res = await fetch(`/api/stockpiles/${yardId}/zones`, {
    credentials: "include",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  const data = json?.data ?? json;
  return Array.isArray(data) ? (data as RawZone[]) : [];
}

// Zone status (schema: ເຕັມ full | ປົກກະຕິ normal | ຕ່ຳ low | ປິດ closed).
function zoneStatusStyle(status: string | null): { cls: string; lo: string; en: string } {
  switch ((status ?? "").trim()) {
    case "ເຕັມ":
      return { cls: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300", lo: "ເຕັມ", en: "Full" };
    case "ຕ່ຳ":
      return { cls: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300", lo: "ຕ່ຳ", en: "Low" };
    case "ປິດ":
      return { cls: "bg-slate-200 text-slate-600 dark:bg-slate-600/20 dark:text-slate-300", lo: "ປິດ", en: "Closed" };
    default:
      return { cls: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300", lo: "ປົກກະຕິ", en: "Normal" };
  }
}
const isInbound = (action: string | null) => (action ?? "").trim() === "ເຂົ້າ";

/* ─── Select option vocabularies (mirror db/schema/stockpiles.ts comments) ── */
const YARD_TYPES = [
  { v: "ຢູ່ນອກເໝືອງ", en: "Outside mine" },
  { v: "ຢູ່ໃນເໝືອງ", en: "Inside mine" },
];
const OWNERSHIPS = [
  { v: "ລານເຊົ່າ", en: "Rented yard" },
  { v: "ລານຂອງເຮົາ", en: "Owned yard" },
];
const ZONE_STATUSES = [
  { v: "ປົກກະຕິ", en: "Normal" },
  { v: "ເຕັມ", en: "Full" },
  { v: "ຕ່ຳ", en: "Low" },
  { v: "ປິດ", en: "Closed" },
];

const EMPTY_YARD_FORM = {
  name: "",
  location: "",
  yardType: "ຢູ່ນອກເໝືອງ",
  ownership: "ລານເຊົ່າ",
  sizeHectare: "",
  capacityTons: "",
};
const EMPTY_ZONE_FORM = {
  zoneCode: "",
  mineralType: "",
  grade: "",
  capacity: "",
  currentAmount: "",
  status: "ປົກກະຕິ",
};
const EMPTY_MOVE_FORM = {
  action: "ເຂົ້າ" as "ເຂົ້າ" | "ອອກ",
  quantity: "",
  truckPlate: "",
  driverName: "",
  notes: "",
};

type MoveTarget = {
  yardId: string;
  yardName: string;
  zoneId: number;
  code: string;
  mineral: string | null;
  capacity: number;
  current: number;
};

export function StockYardPage() {
  const { language } = useLanguage();
  const isLo = (language ?? "lo") === "lo";
  const { toast } = useToast();
  const qc = useQueryClient();
  const { companyId, companyName, isLoading: companyLoading } = useMyCompany();

  /* ── Dialog + form state (all hooks must precede the guard returns) ── */
  const [yardOpen, setYardOpen] = useState(false);
  const [yardEditId, setYardEditId] = useState<number | null>(null);
  const [yardForm, setYardForm] = useState(EMPTY_YARD_FORM);
  const [zoneTarget, setZoneTarget] = useState<{ yardId: string; yardName: string } | null>(null);
  const [zoneForm, setZoneForm] = useState(EMPTY_ZONE_FORM);
  const [moveTarget, setMoveTarget] = useState<MoveTarget | null>(null);
  const [moveForm, setMoveForm] = useState(EMPTY_MOVE_FORM);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const yardsQ = useQuery<ApiYard[]>({
    queryKey: ["/api/stockpiles", companyId],
    enabled: companyId != null,
    staleTime: 30_000,
    queryFn: async () => {
      const res = await fetch(`/api/stockpiles?companyId=${companyId}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const data = json?.data ?? json;
      return Array.isArray(data) ? (data as ApiYard[]) : [];
    },
  });

  const yards = yardsQ.data ?? [];

  // One raw-zones query per yard, in yards order → index-aligned with `yards`.
  const zoneQueries = useQueries({
    queries: yards.map((y) => ({
      queryKey: ["/api/stockpiles", y.id, "zones"],
      queryFn: () => fetchZones(y.id),
      enabled: companyId != null,
      staleTime: 30_000,
    })),
  });

  const totals = useMemo(() => {
    let zones = 0;
    let current = 0;
    let capacity = 0;
    let alerts = 0;
    for (const y of yards) {
      zones += y.zones?.length ?? 0;
      if (y.alert) alerts += 1;
      for (const z of y.zones ?? []) {
        current += Number(z.current) || 0;
        capacity += Number(z.capacity) || 0;
      }
    }
    return {
      yards: yards.length,
      zones,
      current,
      capacity,
      alerts,
      util: capacity > 0 ? Math.round((current / capacity) * 100) : 0,
    };
  }, [yards]);

  // A single prefix invalidate refreshes the yards query AND every per-yard
  // zones query (they all start with ["/api/stockpiles"]).
  const refetchAll = () => qc.invalidateQueries({ queryKey: ["/api/stockpiles"] });

  /* ── Mutations ── */
  const saveYard = useMutation({
    mutationFn: async () => {
      const name = yardForm.name.trim();
      if (!name) {
        throw new Error(t("ກະລຸນາປ້ອນຊື່ລານ", "Please enter a yard name", isLo));
      }
      // NOTE: no companyId — the server forces it from the JWT.
      const body = {
        name,
        location: yardForm.location.trim() || null,
        yardType: yardForm.yardType || null,
        ownership: yardForm.ownership || null,
        sizeHectare: numOrNull(yardForm.sizeHectare),
        capacityTons: numOrNull(yardForm.capacityTons),
      };
      const res = await fetch(
        yardEditId == null ? "/api/stockpiles" : `/api/stockpiles/${yardEditId}`,
        {
          method: yardEditId == null ? "POST" : "PUT",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify(body),
        },
      );
      if (!res.ok) throw new Error(await errorMessage(res));
      return res.json();
    },
    onSuccess: () => {
      toast({
        title:
          yardEditId == null
            ? t("ສ້າງລານແຮ່ທາດແລ້ວ", "Stockyard created", isLo)
            : t("ອັບເດດລານແຮ່ທາດແລ້ວ", "Stockyard updated", isLo),
      });
      closeYardDialog();
      refetchAll();
    },
    onError: (e: Error) =>
      toast({
        title: t("ດຳເນີນການບໍ່ສຳເລັດ", "Action failed", isLo),
        description: e.message,
        variant: "destructive",
      }),
  });

  const addZone = useMutation({
    mutationFn: async () => {
      if (!zoneTarget) throw new Error("no zone target");
      const zoneCode = zoneForm.zoneCode.trim();
      const mineralType = zoneForm.mineralType.trim();
      const capacity = numOrNull(zoneForm.capacity);
      if (!zoneCode || !mineralType || capacity == null) {
        throw new Error(
          t(
            "ກະລຸນາປ້ອນ ລະຫັດໂຊນ, ຊະນິດແຮ່ ແລະ ຄວາມຈຸ",
            "Zone code, mineral type and capacity are required",
            isLo,
          ),
        );
      }
      const res = await fetch(`/api/stockpiles/${zoneTarget.yardId}/zones`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          zoneCode,
          mineralType,
          grade: numOrNull(zoneForm.grade),
          capacity,
          currentAmount: numOrNull(zoneForm.currentAmount) ?? 0,
          status: zoneForm.status || "ປົກກະຕິ",
        }),
      });
      if (!res.ok) throw new Error(await errorMessage(res));
      return res.json();
    },
    onSuccess: () => {
      toast({ title: t("ເພີ່ມໂຊນແລ້ວ", "Zone added", isLo) });
      closeZoneDialog();
      refetchAll();
    },
    onError: (e: Error) =>
      toast({
        title: t("ເພີ່ມໂຊນບໍ່ສຳເລັດ", "Add zone failed", isLo),
        description: e.message,
        variant: "destructive",
      }),
  });

  const doMove = useMutation({
    mutationFn: async () => {
      if (!moveTarget) throw new Error("no move target");
      const quantity = numOrNull(moveForm.quantity);
      if (quantity == null || quantity <= 0) {
        throw new Error(
          t(
            "ກະລຸນາປ້ອນຈຳນວນທີ່ຫຼາຍກວ່າ 0",
            "Please enter a quantity greater than 0",
            isLo,
          ),
        );
      }
      const res = await fetch(
        `/api/stockpiles/${moveTarget.yardId}/zones/${moveTarget.zoneId}/transactions`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            action: moveForm.action, // "ເຂົ້າ" | "ອອກ"
            quantity,
            truckPlate: moveForm.truckPlate.trim() || null,
            driverName: moveForm.driverName.trim() || null,
            notes: moveForm.notes.trim() || null,
          }),
        },
      );
      // Surfaces "Out-flow exceeds current amount" / "In-flow would exceed zone
      // capacity" (+ the numeric context) straight from the backend.
      if (!res.ok) throw new Error(await errorMessage(res));
      return res.json();
    },
    onSuccess: (data) => {
      const next = data?.zone?.currentAmount;
      toast({
        title: t("ບັນທຶກການເຄື່ອນຍ້າຍແລ້ວ", "Movement recorded", isLo),
        description:
          next != null
            ? t(
                `ຍອດຄົງເຫຼືອໃໝ່: ${fmt(Number(next))}`,
                `New balance: ${fmt(Number(next))}`,
                isLo,
              )
            : undefined,
      });
      closeMoveDialog();
      refetchAll();
    },
    onError: (e: Error) =>
      toast({
        title: t("ເຄື່ອນຍ້າຍບໍ່ສຳເລັດ", "Movement failed", isLo),
        description: e.message,
        variant: "destructive",
      }),
  });

  const removeYard = useMutation({
    mutationFn: async () => {
      if (!deleteTarget) throw new Error("no delete target");
      const res = await fetch(`/api/stockpiles/${deleteTarget.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error(await errorMessage(res));
      return true;
    },
    onSuccess: () => {
      toast({ title: t("ລຶບລານແຮ່ທາດແລ້ວ", "Stockyard deleted", isLo) });
      setDeleteTarget(null);
      refetchAll();
    },
    onError: (e: Error) =>
      toast({
        title: t("ລຶບບໍ່ສຳເລັດ", "Delete failed", isLo),
        description: e.message,
        variant: "destructive",
      }),
  });

  /* ── Open/close helpers ── */
  function openCreateYard() {
    setYardEditId(null);
    setYardForm(EMPTY_YARD_FORM);
    setYardOpen(true);
  }
  function openEditYard(y: ApiYard) {
    setYardEditId(Number(y.id));
    setYardForm({
      name: y.name ?? "",
      location: y.location ?? "",
      yardType: y.yardType ?? "ຢູ່ນອກເໝືອງ",
      ownership: y.ownership ?? "ລານເຊົ່າ",
      sizeHectare: y.sizeHectare != null ? String(y.sizeHectare) : "",
      capacityTons: y.capacityTons != null ? String(y.capacityTons) : "",
    });
    setYardOpen(true);
  }
  function closeYardDialog() {
    setYardOpen(false);
    setYardEditId(null);
    setYardForm(EMPTY_YARD_FORM);
  }
  function openAddZone(y: ApiYard) {
    setZoneForm(EMPTY_ZONE_FORM);
    setZoneTarget({ yardId: y.id, yardName: y.name || `#${y.id}` });
  }
  function closeZoneDialog() {
    setZoneTarget(null);
    setZoneForm(EMPTY_ZONE_FORM);
  }
  function openMove(y: ApiYard, z: DisplayZone, action: "ເຂົ້າ" | "ອອກ") {
    if (z.zoneId == null) return;
    setMoveForm({ ...EMPTY_MOVE_FORM, action });
    setMoveTarget({
      yardId: y.id,
      yardName: y.name || `#${y.id}`,
      zoneId: z.zoneId,
      code: z.code,
      mineral: z.mineral,
      capacity: z.capacity,
      current: z.current,
    });
  }
  function closeMoveDialog() {
    setMoveTarget(null);
    setMoveForm(EMPTY_MOVE_FORM);
  }

  /* ── States: company resolving / not-linked / loading / error ── */
  const Shell = (children: ReactNode) => (
    // pt-[80px] clears the fixed 64px topbar (CompanyShell/Layout render it as a
    // fixed overlay) so the page title isn't jammed under the header — matches
    // the offset used by the other portal pages (e.g. ApprovalWorkflowPage).
    <div className="min-h-screen bg-[#f8f9fc] dark:bg-[#0d0f1c] px-4 sm:px-6 py-6 pt-[80px]">
      <Header isLo={isLo} companyName={companyName} />
      {children}
    </div>
  );

  if (companyLoading) {
    return Shell(<CenterNote text={t("ກຳລັງໂຫລດ...", "Loading...", isLo)} />);
  }
  if (companyId == null) {
    return Shell(
      <CenterNote
        icon={<BuildingIcon className="w-10 h-10 text-[#cbd5e1] mx-auto mb-3" />}
        text={t(
          "ບັນຊີນີ້ຍັງບໍ່ໄດ້ຜູກກັບບໍລິສັດ — ບໍ່ສາມາດສະແດງຄັງແຮ່ທາດໄດ້",
          "This account is not linked to a company — cannot show stockyards",
          isLo,
        )}
      />,
    );
  }
  if (yardsQ.isLoading) {
    return Shell(<CenterNote text={t("ກຳລັງໂຫລດຄັງແຮ່ທາດ...", "Loading stockyards...", isLo)} />);
  }
  if (yardsQ.isError) {
    return Shell(
      <CenterNote
        icon={<AlertTriangleIcon className="w-10 h-10 text-[#f87171] mx-auto mb-3" />}
        text={t("ໂຫລດຂໍ້ມູນບໍ່ສຳເລັດ", "Failed to load stockyards", isLo)}
      />,
    );
  }

  const dialogs = (
    <>
      {/* ── Create / Edit yard ── */}
      <Dialog open={yardOpen} onOpenChange={(o) => (o ? setYardOpen(true) : closeYardDialog())}>
        <DialogContent className="sm:max-w-[480px] bg-white dark:bg-[#1a1d2e]">
          <DialogHeader>
            <DialogTitle>
              {yardEditId == null
                ? t("ສ້າງລານແຮ່ທາດໃໝ່", "Create stockyard", isLo)
                : t("ແກ້ໄຂລານແຮ່ທາດ", "Edit stockyard", isLo)}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-1">
            <Field className="sm:col-span-2" label={`${t("ຊື່ລານ", "Yard name", isLo)} *`}>
              <Input
                value={yardForm.name}
                onChange={(e) => setYardForm({ ...yardForm, name: e.target.value })}
                autoFocus
              />
            </Field>
            <Field className="sm:col-span-2" label={t("ທີ່ຕັ້ງ", "Location", isLo)}>
              <Input
                value={yardForm.location}
                onChange={(e) => setYardForm({ ...yardForm, location: e.target.value })}
              />
            </Field>
            <Field label={t("ປະເພດລານ", "Yard type", isLo)}>
              <Select value={yardForm.yardType} onValueChange={(v) => setYardForm({ ...yardForm, yardType: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {YARD_TYPES.map((o) => (
                    <SelectItem key={o.v} value={o.v}>{isLo ? o.v : o.en}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t("ກຳມະສິດ", "Ownership", isLo)}>
              <Select value={yardForm.ownership} onValueChange={(v) => setYardForm({ ...yardForm, ownership: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {OWNERSHIPS.map((o) => (
                    <SelectItem key={o.v} value={o.v}>{isLo ? o.v : o.en}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={t("ຂະໜາດ (ເຮັກຕາ)", "Size (hectare)", isLo)}>
              <Input
                type="number"
                inputMode="decimal"
                value={yardForm.sizeHectare}
                onChange={(e) => setYardForm({ ...yardForm, sizeHectare: e.target.value })}
              />
            </Field>
            <Field label={t("ຄວາມຈຸ (ໂຕນ)", "Capacity (tons)", isLo)}>
              <Input
                type="number"
                inputMode="decimal"
                value={yardForm.capacityTons}
                onChange={(e) => setYardForm({ ...yardForm, capacityTons: e.target.value })}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeYardDialog}>
              {t("ຍົກເລີກ", "Cancel", isLo)}
            </Button>
            <Button disabled={saveYard.isPending || !yardForm.name.trim()} onClick={() => saveYard.mutate()}>
              {saveYard.isPending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                t("ບັນທຶກ", "Save", isLo)
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Add zone ── */}
      <Dialog open={zoneTarget != null} onOpenChange={(o) => !o && closeZoneDialog()}>
        <DialogContent className="sm:max-w-[480px] bg-white dark:bg-[#1a1d2e]">
          <DialogHeader>
            <DialogTitle>
              {t("ເພີ່ມໂຊນເກັບແຮ່", "Add storage zone", isLo)}
              {zoneTarget && (
                <span className="text-[#64748b] font-normal"> · {zoneTarget.yardName}</span>
              )}
            </DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 py-1">
            <Field label={`${t("ລະຫັດໂຊນ", "Zone code", isLo)} *`}>
              <Input
                value={zoneForm.zoneCode}
                onChange={(e) => setZoneForm({ ...zoneForm, zoneCode: e.target.value })}
                placeholder="A"
                autoFocus
              />
            </Field>
            <Field label={`${t("ຊະນິດແຮ່", "Mineral type", isLo)} *`}>
              <Input
                value={zoneForm.mineralType}
                onChange={(e) => setZoneForm({ ...zoneForm, mineralType: e.target.value })}
                placeholder={t("ຄຳ", "Gold", isLo)}
              />
            </Field>
            <Field label={t("ເກຣດ", "Grade", isLo)}>
              <Input
                type="number"
                inputMode="decimal"
                value={zoneForm.grade}
                onChange={(e) => setZoneForm({ ...zoneForm, grade: e.target.value })}
              />
            </Field>
            <Field label={`${t("ຄວາມຈຸ (ໂຕນ)", "Capacity (tons)", isLo)} *`}>
              <Input
                type="number"
                inputMode="decimal"
                value={zoneForm.capacity}
                onChange={(e) => setZoneForm({ ...zoneForm, capacity: e.target.value })}
              />
            </Field>
            <Field label={t("ຍອດປັດຈຸບັນ (ໂຕນ)", "Current amount (tons)", isLo)}>
              <Input
                type="number"
                inputMode="decimal"
                value={zoneForm.currentAmount}
                onChange={(e) => setZoneForm({ ...zoneForm, currentAmount: e.target.value })}
                placeholder="0"
              />
            </Field>
            <Field label={t("ສະຖານະ", "Status", isLo)}>
              <Select value={zoneForm.status} onValueChange={(v) => setZoneForm({ ...zoneForm, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ZONE_STATUSES.map((o) => (
                    <SelectItem key={o.v} value={o.v}>{isLo ? o.v : o.en}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeZoneDialog}>
              {t("ຍົກເລີກ", "Cancel", isLo)}
            </Button>
            <Button
              disabled={
                addZone.isPending ||
                !zoneForm.zoneCode.trim() ||
                !zoneForm.mineralType.trim() ||
                numOrNull(zoneForm.capacity) == null
              }
              onClick={() => addZone.mutate()}
            >
              {addZone.isPending ? <Loader2Icon className="size-4 animate-spin" /> : t("ເພີ່ມໂຊນ", "Add zone", isLo)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Movement (in / out) ── */}
      <Dialog open={moveTarget != null} onOpenChange={(o) => !o && closeMoveDialog()}>
        <DialogContent className="sm:max-w-[440px] bg-white dark:bg-[#1a1d2e]">
          <DialogHeader>
            <DialogTitle>{t("ບັນທຶກການເຄື່ອນຍ້າຍແຮ່", "Record movement", isLo)}</DialogTitle>
          </DialogHeader>
          {moveTarget && (
            <div className="py-1 space-y-3">
              <div className="rounded-lg bg-[#f1f5f9] dark:bg-[#12141f] px-3 py-2 text-sm">
                <div className="font-semibold text-[#1e293b] dark:text-white">
                  {moveTarget.yardName} · {t("ໂຊນ", "Zone", isLo)} {moveTarget.code}
                  {moveTarget.mineral && <span className="text-[#64748b] font-normal"> — {moveTarget.mineral}</span>}
                </div>
                <div className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5 font-mono">
                  {t("ຍອດປັດຈຸບັນ", "Current", isLo)} {fmt(moveTarget.current)} / {fmt(moveTarget.capacity)} {t("ໂຕນ", "t", isLo)}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMoveForm({ ...moveForm, action: "ເຂົ້າ" })}
                  className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-sm font-semibold ${
                    moveForm.action === "ເຂົ້າ"
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300"
                      : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                  }`}
                >
                  <ArrowDownToLineIcon className="w-4 h-4" />
                  {t("ນຳເຂົ້າ", "In", isLo)}
                </button>
                <button
                  type="button"
                  onClick={() => setMoveForm({ ...moveForm, action: "ອອກ" })}
                  className={`flex items-center justify-center gap-1.5 rounded-md border px-3 py-2 text-sm font-semibold ${
                    moveForm.action === "ອອກ"
                      ? "border-red-500 bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300"
                      : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                  }`}
                >
                  <ArrowUpFromLineIcon className="w-4 h-4" />
                  {t("ນຳອອກ", "Out", isLo)}
                </button>
              </div>
              <Field label={`${t("ຈຳນວນ (ໂຕນ)", "Quantity (tons)", isLo)} *`}>
                <Input
                  type="number"
                  inputMode="decimal"
                  value={moveForm.quantity}
                  onChange={(e) => setMoveForm({ ...moveForm, quantity: e.target.value })}
                  autoFocus
                />
              </Field>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label={t("ປ້າຍທະບຽນລົດ", "Truck plate", isLo)}>
                  <Input
                    value={moveForm.truckPlate}
                    onChange={(e) => setMoveForm({ ...moveForm, truckPlate: e.target.value })}
                  />
                </Field>
                <Field label={t("ຊື່ຄົນຂັບ", "Driver name", isLo)}>
                  <Input
                    value={moveForm.driverName}
                    onChange={(e) => setMoveForm({ ...moveForm, driverName: e.target.value })}
                  />
                </Field>
              </div>
              <Field label={t("ໝາຍເຫດ", "Notes", isLo)}>
                <Input
                  value={moveForm.notes}
                  onChange={(e) => setMoveForm({ ...moveForm, notes: e.target.value })}
                />
              </Field>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={closeMoveDialog}>
              {t("ຍົກເລີກ", "Cancel", isLo)}
            </Button>
            <Button
              disabled={doMove.isPending || !(Number(moveForm.quantity) > 0)}
              onClick={() => doMove.mutate()}
            >
              {doMove.isPending ? <Loader2Icon className="size-4 animate-spin" /> : t("ບັນທຶກ", "Record", isLo)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Delete confirm ── */}
      <Dialog open={deleteTarget != null} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-[420px] bg-white dark:bg-[#1a1d2e]">
          <DialogHeader>
            <DialogTitle>{t("ລຶບລານແຮ່ທາດ", "Delete stockyard", isLo)}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-[#64748b] dark:text-[#94a3b8] py-1">
            {t(
              `ຢືນຢັນການລຶບ "${deleteTarget?.name ?? ""}" ? ໂຊນ ແລະ ປະຫວັດການເຄື່ອນຍ້າຍທັງໝົດຈະຖືກລຶບຖາວອນ.`,
              `Delete "${deleteTarget?.name ?? ""}"? All its zones and movement history will be permanently removed.`,
              isLo,
            )}
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>
              {t("ຍົກເລີກ", "Cancel", isLo)}
            </Button>
            <Button variant="destructive" disabled={removeYard.isPending} onClick={() => removeYard.mutate()}>
              {removeYard.isPending ? <Loader2Icon className="size-4 animate-spin" /> : t("ລຶບ", "Delete", isLo)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );

  /* ── Toolbar (create + refresh) shown in both empty and populated states ── */
  const toolbar = (
    <div className="flex items-center justify-end gap-2 mb-4">
      <Button
        variant="outline"
        onClick={refetchAll}
        disabled={yardsQ.isFetching}
        className="gap-1.5"
      >
        <RefreshCwIcon className={`w-4 h-4 ${yardsQ.isFetching ? "animate-spin" : ""}`} />
        {t("ໂຫລດໃໝ່", "Refresh", isLo)}
      </Button>
      <Button onClick={openCreateYard} className="gap-1.5">
        <PlusIcon className="w-4 h-4" />
        {t("ສ້າງລານ", "New yard", isLo)}
      </Button>
    </div>
  );

  if (yards.length === 0) {
    return Shell(
      <>
        {toolbar}
        <CenterNote
          icon={<InboxIcon className="w-10 h-10 text-[#cbd5e1] mx-auto mb-3" />}
          text={t(
            "ຍັງບໍ່ມີຄັງແຮ່ທາດ — ກົດ “ສ້າງລານ” ເພື່ອເລີ່ມຕົ້ນ ຫຼື ຈະປະກົດເມື່ອມີການເຄື່ອນຍ້າຍແຮ່ທາດເຂົ້າລານ",
            "No stockyards yet — click “New yard” to create one, or they appear once mineral movements are posted to a yard",
            isLo,
          )}
        />
        {dialogs}
      </>,
    );
  }

  return Shell(
    <>
      {toolbar}

      {/* ── KPI cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Kpi icon={WarehouseIcon} color="#4f46e5" label={t("ຈຳນວນລານ", "Stockyards", isLo)} value={fmt(totals.yards)} />
        <Kpi icon={LayersIcon} color="#0ea5e9" label={t("ໂຊນທັງໝົດ", "Zones", isLo)} value={fmt(totals.zones)} />
        <Kpi
          icon={PackageIcon}
          color="#059669"
          label={t("ສະຕັອກປັດຈຸບັນ (ໂຕນ)", "Current stock (t)", isLo)}
          value={fmt(totals.current)}
          sub={`${totals.util}% ${t("ຂອງຄວາມຈຸ", "of capacity", isLo)}`}
        />
        <Kpi icon={AlertTriangleIcon} color={totals.alerts > 0 ? "#dc2626" : "#94a3b8"} label={t("ການແຈ້ງເຕືອນ", "Alerts", isLo)} value={fmt(totals.alerts)} />
      </div>

      {/* ── Yard cards ── */}
      <div className="space-y-4">
        {yards.map((y, i) => {
          const rawZones = zoneQueries[i]?.data as RawZone[] | undefined;
          // Prefer raw zones (numeric id → movements enabled); fall back to the
          // embedded shape until the per-yard zones query resolves.
          const displayZones: DisplayZone[] = rawZones
            ? rawZones.map((z) => ({
                zoneId: z.id,
                code: z.zoneCode,
                mineral: z.mineralType,
                grade: Number(z.grade) || 0,
                capacity: Number(z.capacity) || 0,
                current: Number(z.currentAmount) || 0,
                status: z.status,
              }))
            : (y.zones ?? []).map((z) => ({
                zoneId: null,
                code: z.id,
                mineral: z.mineral,
                grade: z.grade,
                capacity: z.capacity,
                current: z.current,
                status: z.status,
              }));
          const yardCurrent = displayZones.reduce((s, z) => s + (Number(z.current) || 0), 0);
          const yardCapacity = displayZones.reduce((s, z) => s + (Number(z.capacity) || 0), 0);
          const util = yardCapacity > 0 ? Math.round((yardCurrent / yardCapacity) * 100) : 0;
          return (
            <div
              key={y.id}
              className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
            >
              {/* yard header */}
              <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <WarehouseIcon className="w-5 h-5 text-[#4f46e5] shrink-0" />
                      <h3 className="text-base font-bold text-[#1e293b] dark:text-white truncate">
                        {y.name || `#${y.id}`}
                      </h3>
                      {y.alert && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold rounded-full px-2 py-0.5 bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300">
                          <AlertTriangleIcon className="w-3 h-3" />
                          {t("ແຈ້ງເຕືອນ", "Alert", isLo)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1 flex items-center gap-1.5 flex-wrap">
                      {y.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPinIcon className="w-3.5 h-3.5" />
                          {y.location}
                        </span>
                      )}
                      {y.yardType && <span>· {y.yardType}</span>}
                      {y.ownership && <span>· {y.ownership}</span>}
                      {y.capacityTons != null && (
                        <span>· {t("ຄວາມຈຸ", "Capacity", isLo)} {fmt(y.capacityTons)} {t("ໂຕນ", "t", isLo)}</span>
                      )}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="flex items-center gap-1.5 justify-end text-[#1e293b] dark:text-white">
                      <GaugeIcon className="w-4 h-4 text-[#059669]" />
                      <span className="text-lg font-bold">{fmt(yardCurrent)}</span>
                      <span className="text-xs text-[#94a3b8]">/ {fmt(yardCapacity)} {t("ໂຕນ", "t", isLo)}</span>
                    </div>
                    <div className="mt-1.5 w-40 h-1.5 rounded-full bg-[#e2e8f0] dark:bg-[#2d3348] overflow-hidden ml-auto">
                      <div
                        className={`h-full rounded-full ${util >= 90 ? "bg-[#dc2626]" : util >= 70 ? "bg-[#f59e0b]" : "bg-[#059669]"}`}
                        style={{ width: `${Math.min(100, util)}%` }}
                      />
                    </div>
                  </div>
                </div>
                {/* yard actions */}
                <div className="flex items-center gap-2 mt-3">
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openAddZone(y)}>
                    <PlusIcon className="w-3.5 h-3.5" />
                    {t("ເພີ່ມໂຊນ", "Add zone", isLo)}
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openEditYard(y)}>
                    <PencilIcon className="w-3.5 h-3.5" />
                    {t("ແກ້ໄຂ", "Edit", isLo)}
                  </Button>
                  <Button
                    variant="outlineDanger"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => setDeleteTarget({ id: y.id, name: y.name || `#${y.id}` })}
                  >
                    <Trash2Icon className="w-3.5 h-3.5" />
                    {t("ລຶບ", "Delete", isLo)}
                  </Button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-0 lg:gap-px bg-[#e2e8f0] dark:bg-[#2d3348]">
                {/* zones */}
                <div className="bg-white dark:bg-[#1a1d2e] p-4">
                  <p className="text-xs font-semibold text-[#475569] dark:text-[#cbd5e1] mb-2 uppercase tracking-wide">
                    {t("ໂຊນເກັບແຮ່", "Zones", isLo)} ({displayZones.length})
                  </p>
                  {displayZones.length === 0 ? (
                    <p className="text-xs text-[#94a3b8] py-2">{t("ບໍ່ມີໂຊນ — ກົດ “ເພີ່ມໂຊນ”", "No zones — click “Add zone”", isLo)}</p>
                  ) : (
                    <div className="space-y-2">
                      {displayZones.map((z) => {
                        const st = zoneStatusStyle(z.status);
                        const zUtil = z.capacity > 0 ? Math.round((z.current / z.capacity) * 100) : 0;
                        return (
                          <div key={z.code} className="rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] px-3 py-2">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <span className="text-sm font-semibold text-[#1e293b] dark:text-white">{z.code}</span>
                                <span className="text-xs text-[#64748b] dark:text-[#94a3b8] ml-2">{z.mineral || "—"}</span>
                              </div>
                              <span className={`text-[10px] font-bold rounded-full px-2 py-0.5 ${st.cls}`}>
                                {isLo ? st.lo : st.en}
                              </span>
                            </div>
                            <div className="flex items-center justify-between mt-1.5 text-xs text-[#64748b] dark:text-[#94a3b8]">
                              <span className="font-mono text-[#0f172a] dark:text-gray-200">
                                {fmt(z.current)} / {fmt(z.capacity)} {t("ໂຕນ", "t", isLo)}
                              </span>
                              <span>{zUtil}%</span>
                            </div>
                            {/* in / out */}
                            <div className="flex items-center gap-2 mt-2">
                              <button
                                type="button"
                                disabled={z.zoneId == null}
                                onClick={() => openMove(y, z, "ເຂົ້າ")}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold rounded-md px-2 py-1 border border-emerald-200 text-emerald-700 hover:bg-emerald-50 disabled:opacity-40 disabled:cursor-not-allowed dark:border-emerald-500/30 dark:text-emerald-300 dark:hover:bg-emerald-500/10"
                              >
                                <ArrowDownToLineIcon className="w-3 h-3" />
                                {t("ນຳເຂົ້າ", "In", isLo)}
                              </button>
                              <button
                                type="button"
                                disabled={z.zoneId == null}
                                onClick={() => openMove(y, z, "ອອກ")}
                                className="inline-flex items-center gap-1 text-[11px] font-semibold rounded-md px-2 py-1 border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-40 disabled:cursor-not-allowed dark:border-red-500/30 dark:text-red-300 dark:hover:bg-red-500/10"
                              >
                                <ArrowUpFromLineIcon className="w-3 h-3" />
                                {t("ນຳອອກ", "Out", isLo)}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* recent movements */}
                <div className="bg-white dark:bg-[#1a1d2e] p-4">
                  <p className="text-xs font-semibold text-[#475569] dark:text-[#cbd5e1] mb-2 uppercase tracking-wide">
                    {t("ການເຄື່ອນຍ້າຍລ່າສຸດ", "Recent movements", isLo)}
                  </p>
                  {(y.trucks ?? []).length === 0 ? (
                    <p className="text-xs text-[#94a3b8] py-2">{t("ຍັງບໍ່ມີການເຄື່ອນຍ້າຍ", "No movements yet", isLo)}</p>
                  ) : (
                    <div className="space-y-1.5">
                      {(y.trucks ?? []).map((tr) => {
                        const inbound = isInbound(tr.action);
                        return (
                          <div key={tr.id} className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              {inbound ? (
                                <TrendingUpIcon className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                              ) : (
                                <TrendingDownIcon className="w-3.5 h-3.5 text-[#dc2626] shrink-0" />
                              )}
                              <span className="font-mono text-[#1e293b] dark:text-gray-200">{tr.plate || "—"}</span>
                              {tr.zone && <span className="text-[#94a3b8]">· {tr.zone}</span>}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className={`font-mono font-semibold ${inbound ? "text-[#059669]" : "text-[#dc2626]"}`}>
                                {inbound ? "+" : "−"}{fmt(tr.qty)}
                              </span>
                              <span className="text-[#94a3b8]">{tr.time}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-[11px] text-[#94a3b8] mt-4 text-center">
        {t(
          "ສະແດງສະເພາະຄັງແຮ່ທາດຂອງບໍລິສັດທ່ານ · ການເຄື່ອນຍ້າຍປັບຍອດໂຊນທັນທີ",
          "Showing only your company's stockyards · movements adjust zone balances instantly",
          isLo,
        )}
      </p>

      {dialogs}
    </>,
  );
}

/* ─── Small presentational helpers ─────────────────────────────────── */

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <Label className="text-[#64748b] dark:text-[#94a3b8]">{label}</Label>
      {children}
    </div>
  );
}

function Header({ isLo, companyName }: { isLo: boolean; companyName: string | null }) {
  return (
    <div className="mb-5">
      <div className="flex items-center gap-2 mb-1">
        <WarehouseIcon className="w-5 h-5 text-[#4f46e5]" />
        <h1 className="text-[22px] font-bold text-[#1e293b] dark:text-white">
          {t("ຄັງແຮ່ທາດ", "Stockyard", isLo)}
        </h1>
      </div>
      <p className="text-sm text-[#64748b] dark:text-[#94a3b8]">
        {companyName
          ? t(`ສະຕັອກແຮ່ທາດຂອງ ${companyName}`, `Mineral inventory — ${companyName}`, isLo)
          : t("ສະຕັອກແຮ່ທາດຂອງບໍລິສັດທ່ານ", "Your company's mineral inventory", isLo)}
      </p>
    </div>
  );
}

function Kpi({
  icon: Icon,
  color,
  label,
  value,
  sub,
}: {
  icon: typeof WarehouseIcon;
  color: string;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl px-4 py-3 flex items-start gap-3">
      <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style={{ backgroundColor: `${color}1a` }}>
        <Icon className="w-4 h-4" style={{ color }} />
      </div>
      <div className="min-w-0">
        <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] leading-tight">{label}</p>
        <p className="text-2xl font-bold leading-tight mt-0.5" style={{ color }}>{value}</p>
        {sub && <p className="text-[10px] text-[#94a3b8] mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

function CenterNote({ text, icon }: { text: string; icon?: ReactNode }) {
  return (
    <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl px-6 py-16 text-center">
      {icon}
      <p className="text-sm text-[#64748b] dark:text-[#94a3b8] max-w-md mx-auto">{text}</p>
    </div>
  );
}

export default StockYardPage;
