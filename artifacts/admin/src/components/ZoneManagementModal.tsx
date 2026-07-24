// ZoneManagementModal — covers Phase 2 + Phase 3 of the stockyard rewrite.
//
// Opens from each yard card on /stockyard. Inside the modal:
//   • lists every zone in the yard (mineral type, capacity, current amount,
//     status badge),
//   • adds / edits / deletes zones (Phase 2 — wires to
//     /api/stockpiles/:yardId/zones[/:zoneId]),
//   • logs inflow / outflow on any zone (Phase 3 — POST to
//     /api/stockpiles/:yardId/zones/:zoneId/transactions; backend atomically
//     updates currentAmount + rejects over-draw / over-fill).
//
// Why a single modal instead of a /stockyard/:id detail page: the dataset
// per yard is small (a few zones, a few recent movements), and putting
// CRUD inline next to the parent list keeps the navigation flat. A full
// detail page can come later if zone counts grow.

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { NumberInput } from "@/components/NumberInput";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/lib/useLanguage";
import {
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  TrendingUpIcon,
  TrendingDownIcon,
  PackageIcon,
  XIcon,
} from "lucide-react";

const inputCls =
  "w-full h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15";
const numericInputCls =
  "w-full h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-right tabular-nums text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15";

const MINERAL_OPTIONS = [
  "ທອງຄຳ",
  "ທອງແດງ",
  "ແຮ່ເຫຼັກ",
  "ຖ່ານຫີນ",
  "ແຮ່ດີບຸກ",
];

const STATUS_OPTIONS = ["ປົກກະຕິ", "ໃກ້ເຕັມ", "ເຕັມ", "ຕ່ຳ", "ປິດ"];

const STATUS_COLOR: Record<string, string> = {
  ປົກກະຕິ: "bg-emerald-50 text-emerald-700 border-emerald-200",
  ໃກ້ເຕັມ: "bg-amber-50 text-amber-700 border-amber-200",
  ເຕັມ: "bg-red-50 text-red-700 border-red-200",
  ຕ່ຳ: "bg-slate-50 dark:bg-[#0f111a] text-slate-600 border-slate-200 dark:border-[#2d3348]",
  ປິດ: "bg-slate-100 text-slate-600 border-slate-200 dark:border-[#2d3348]",
};

interface Zone {
  id: number;
  stockpileId: number;
  zoneCode: string;
  mineralType: string;
  grade: string | null;
  capacity: string;
  currentAmount: string;
  status: string;
}

export interface ZoneManagementModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  yardId: number;
  yardName: string;
}

export function ZoneManagementModal({
  open,
  onOpenChange,
  yardId,
  yardName,
}: ZoneManagementModalProps) {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Local UI state — which zone is being edited / has its movement modal open
  const [editingZoneId, setEditingZoneId] = useState<number | "new" | null>(
    null,
  );
  const [movementZoneId, setMovementZoneId] = useState<number | null>(null);

  /* ── Fetch zones for this yard ── */
  const { data: zones = [] } = useQuery<Zone[]>({
    queryKey: ["/api/stockpiles", yardId, "zones"],
    queryFn: async () => {
      const res = await fetch(`/api/stockpiles/${yardId}/zones`, {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : [];
    },
    enabled: open && !!yardId,
  });

  /* ── Mutations ── */
  const saveMutation = useMutation({
    mutationFn: async (payload: {
      zoneId: number | null;
      values: Partial<Zone>;
    }) => {
      const { zoneId, values } = payload;
      const url = zoneId
        ? `/api/stockpiles/${yardId}/zones/${zoneId}`
        : `/api/stockpiles/${yardId}/zones`;
      const method = zoneId ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(`${method} failed: ${res.status} ${txt}`);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/stockpiles", yardId, "zones"],
      });
      queryClient.invalidateQueries({ queryKey: ["/api/stockpiles"] });
      setEditingZoneId(null);
      toast({
        variant: "success" as any,
        title: isLo ? "ບັນທຶກສຳເລັດ" : "Saved",
      });
    },
    onError: (err: any) => {
      toast({
        title: isLo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Save failed",
        description: err?.message || String(err),
        variant: "destructive" as any,
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (zoneId: number) => {
      const res = await fetch(
        `/api/stockpiles/${yardId}/zones/${zoneId}`,
        { method: "DELETE", credentials: "include" },
      );
      if (!res.ok) throw new Error(`DELETE failed: ${res.status}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/stockpiles", yardId, "zones"],
      });
      queryClient.invalidateQueries({ queryKey: ["/api/stockpiles"] });
      toast({
        variant: "success" as any,
        title: isLo ? "ລຶບສຳເລັດ" : "Deleted",
      });
    },
    onError: (err: any) => {
      toast({
        title: isLo ? "ລຶບບໍ່ສຳເລັດ" : "Delete failed",
        description: err?.message || String(err),
        variant: "destructive" as any,
      });
    },
  });

  function handleDelete(zone: Zone) {
    if (
      typeof window !== "undefined" &&
      !window.confirm(
        isLo
          ? `ຢືນຢັນລຶບໂຊນ ${zone.zoneCode} (${zone.mineralType})?`
          : `Delete zone ${zone.zoneCode}?`,
      )
    )
      return;
    deleteMutation.mutate(zone.id);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl bg-white dark:bg-[#1a1d2e] rounded-2xl border-0 shadow-2xl p-0 overflow-hidden">
          <DialogHeader className="px-5 pt-5 pb-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <DialogTitle className="text-base font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
                  <PackageIcon className="size-4 text-[#4f46e5]" />
                  {isLo ? "ຈັດການໂຊນແຮ່ທາດ" : "Manage Mineral Zones"}
                </DialogTitle>
                <p className="text-xs text-[#64748b] mt-1">{yardName}</p>
              </div>
              <button
                onClick={() => setEditingZoneId("new")}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-semibold transition-colors shrink-0"
              >
                <PlusIcon className="size-3.5" />
                {isLo ? "ເພີ່ມໂຊນ" : "Add Zone"}
              </button>
            </div>
          </DialogHeader>
          <div className="px-5 py-4 max-h-[70vh] overflow-y-auto space-y-3">
            {zones.length === 0 && editingZoneId !== "new" ? (
              <div className="text-center py-10 text-sm text-[#94a3b8]">
                {isLo
                  ? "ຍັງບໍ່ມີໂຊນ — ກົດ \"ເພີ່ມໂຊນ\" ເພື່ອເລີ່ມຕົ້ນ"
                  : "No zones yet — press \"Add Zone\" to start"}
              </div>
            ) : null}

            {editingZoneId === "new" && (
              <ZoneEditor
                initial={null}
                isLo={isLo}
                saving={saveMutation.isPending}
                onCancel={() => setEditingZoneId(null)}
                onSave={(values) =>
                  saveMutation.mutate({ zoneId: null, values })
                }
              />
            )}

            {zones.map((zone) => {
              const isEditing = editingZoneId === zone.id;
              if (isEditing) {
                return (
                  <ZoneEditor
                    key={zone.id}
                    initial={zone}
                    isLo={isLo}
                    saving={saveMutation.isPending}
                    onCancel={() => setEditingZoneId(null)}
                    onSave={(values) =>
                      saveMutation.mutate({ zoneId: zone.id, values })
                    }
                  />
                );
              }
              return (
                <ZoneCard
                  key={zone.id}
                  zone={zone}
                  isLo={isLo}
                  onEdit={() => setEditingZoneId(zone.id)}
                  onDelete={() => handleDelete(zone)}
                  onMovement={() => setMovementZoneId(zone.id)}
                />
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {/* Movement modal — opens from a zone card */}
      <MovementModal
        open={movementZoneId != null}
        onOpenChange={(v) => !v && setMovementZoneId(null)}
        yardId={yardId}
        zoneId={movementZoneId}
        zones={zones}
        isLo={isLo}
      />
    </>
  );
}

/* ─────────────────────────── ZoneCard ─────────────────────────── */
function ZoneCard({
  zone,
  isLo,
  onEdit,
  onDelete,
  onMovement,
}: {
  zone: Zone;
  isLo: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onMovement: () => void;
}) {
  const cap = Number(zone.capacity) || 0;
  const cur = Number(zone.currentAmount) || 0;
  const pct = cap > 0 ? Math.round((cur / cap) * 100) : 0;
  const statusCls =
    STATUS_COLOR[zone.status || "ປົກກະຕິ"] || STATUS_COLOR["ປົກກະຕິ"];
  return (
    <div className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-3.5 bg-white dark:bg-[#1a1d2e]">
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-0.5">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 text-[11px] font-semibold">
              {zone.zoneCode}
            </span>
            <span className="text-sm font-bold text-[#1e293b] dark:text-white">
              {zone.mineralType}
            </span>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${statusCls}`}
            >
              {zone.status || "ປົກກະຕິ"}
            </span>
          </div>
          {zone.grade != null && zone.grade !== "" && (
            <p className="text-[11px] text-[#64748b]">
              {isLo ? "ຄຸນນະພາບ" : "Grade"}: {zone.grade}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onMovement}
            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#4f46e5] text-[11px] font-semibold transition-colors"
            title={isLo ? "ບັນທຶກການເຄື່ອນໄຫວ" : "Log movement"}
          >
            <TrendingUpIcon className="size-3" />
            {isLo ? "ບັນທຶກ" : "Log"}
          </button>
          <button
            onClick={onEdit}
            className="h-7 w-7 inline-flex items-center justify-center rounded-lg bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#475569]"
            title={isLo ? "ແກ້ໄຂ" : "Edit"}
          >
            <PencilIcon className="size-3.5" />
          </button>
          <button
            onClick={onDelete}
            className="h-7 w-7 inline-flex items-center justify-center rounded-lg bg-red-50 hover:bg-red-100 text-red-600"
            title={isLo ? "ລຶບ" : "Delete"}
          >
            <Trash2Icon className="size-3.5" />
          </button>
        </div>
      </div>
      {/* Volume bar */}
      <div className="flex items-end justify-between mb-1">
        <span className="text-xs text-[#64748b]">
          {isLo ? "ມີໃນລານ" : "Current"}:{" "}
          <span className="text-sm font-bold text-[#1e293b] dark:text-white">
            {cur.toLocaleString()}
          </span>
          <span className="text-[#94a3b8]"> / {cap.toLocaleString()} T</span>
        </span>
        <span
          className={`text-xs font-bold ${pct >= 95 ? "text-red-600" : pct >= 80 ? "text-amber-600" : pct < 15 ? "text-slate-500" : "text-emerald-600"}`}
        >
          {pct}%
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-[#f1f5f9] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${pct >= 95 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : pct < 15 ? "bg-slate-400" : "bg-emerald-500"}`}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
    </div>
  );
}

/* ─────────────────────────── ZoneEditor ─────────────────────────── */
function ZoneEditor({
  initial,
  isLo,
  saving,
  onCancel,
  onSave,
}: {
  initial: Zone | null;
  isLo: boolean;
  saving: boolean;
  onCancel: () => void;
  onSave: (values: Partial<Zone>) => void;
}) {
  const [zoneCode, setZoneCode] = useState(initial?.zoneCode || "A");
  const [mineralType, setMineralType] = useState(
    initial?.mineralType || MINERAL_OPTIONS[0],
  );
  const [grade, setGrade] = useState(initial?.grade ?? "");
  const [capacity, setCapacity] = useState(initial?.capacity || "");
  const [currentAmount, setCurrentAmount] = useState(
    initial?.currentAmount || "0",
  );
  const [status, setStatus] = useState(initial?.status || "ປົກກະຕິ");

  function handleSubmit() {
    if (!zoneCode.trim() || !mineralType || !capacity) return;
    onSave({
      zoneCode: zoneCode.trim(),
      mineralType,
      grade: grade ? String(grade) : null,
      capacity: String(capacity),
      currentAmount: String(currentAmount || "0"),
      status,
    });
  }

  return (
    <div className="border-2 border-[#4f46e5] rounded-xl p-4 bg-[#f8f7ff]">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-bold text-[#4f46e5]">
          {initial
            ? isLo
              ? `ແກ້ໄຂໂຊນ ${initial.zoneCode}`
              : `Edit Zone ${initial.zoneCode}`
            : isLo
              ? "ໂຊນໃໝ່"
              : "New Zone"}
        </p>
        <button
          onClick={onCancel}
          className="size-7 inline-flex items-center justify-center rounded-lg hover:bg-white dark:bg-[#1a1d2e] text-[#64748b]"
        >
          <XIcon className="size-3.5" />
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-[#475569] mb-1">
            {isLo ? "ລະຫັດໂຊນ" : "Zone Code"} *
          </label>
          <input
            className={inputCls}
            value={zoneCode}
            onChange={(e) => setZoneCode(e.target.value)}
            placeholder="A"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#475569] mb-1">
            {isLo ? "ຊະນິດແຮ່" : "Mineral"} *
          </label>
          <select
            value={mineralType}
            onChange={(e) => setMineralType(e.target.value)}
            className={inputCls}
          >
            {MINERAL_OPTIONS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#475569] mb-1">
            {isLo ? "ຄຸນນະພາບ (%)" : "Grade (%)"}
          </label>
          <NumberInput
            value={String(grade ?? "")}
            onChange={setGrade}
            placeholder="0"
            className={numericInputCls}
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#475569] mb-1">
            {isLo ? "ຄວາມຈຸ (T)" : "Capacity (T)"} *
          </label>
          <NumberInput
            value={String(capacity)}
            onChange={setCapacity}
            placeholder="0"
            className={numericInputCls}
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#475569] mb-1">
            {isLo ? "ມີໃນລານ (T)" : "Current (T)"}
          </label>
          <NumberInput
            value={String(currentAmount)}
            onChange={setCurrentAmount}
            placeholder="0"
            className={numericInputCls}
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-[#475569] mb-1">
            {isLo ? "ສະຖານະ" : "Status"}
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className={inputCls}
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex justify-end gap-2 mt-4">
        <button
          onClick={onCancel}
          className="h-9 px-4 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
        >
          {isLo ? "ຍົກເລີກ" : "Cancel"}
        </button>
        <button
          onClick={handleSubmit}
          disabled={saving || !zoneCode.trim() || !capacity}
          className="h-9 px-4 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-50 text-white text-sm font-semibold"
        >
          {saving ? (isLo ? "ກຳລັງບັນທຶກ..." : "Saving...") : isLo ? "ບັນທຶກ" : "Save"}
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────── MovementModal ─────────────────────────── */
function MovementModal({
  open,
  onOpenChange,
  yardId,
  zoneId,
  zones,
  isLo,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  yardId: number;
  zoneId: number | null;
  zones: Zone[];
  isLo: boolean;
}) {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [movType, setMovType] = useState<"in" | "out">("in");
  const [amount, setAmount] = useState("");
  const [truckPlate, setTruckPlate] = useState("");
  const [driverName, setDriverName] = useState("");
  const [notes, setNotes] = useState("");

  // Reset when reopened
  useEffect(() => {
    if (open) {
      setMovType("in");
      setAmount("");
      setTruckPlate("");
      setDriverName("");
      setNotes("");
    }
  }, [open, zoneId]);

  const zone = zones.find((z) => z.id === zoneId);

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(
        `/api/stockpiles/${yardId}/zones/${zoneId}/transactions`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: movType,
            quantity: Number(amount),
            truckPlate: truckPlate.trim() || null,
            driverName: driverName.trim() || null,
            notes: notes.trim() || null,
          }),
        },
      );
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.error || `POST failed: ${res.status}`);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/stockpiles", yardId, "zones"],
      });
      queryClient.invalidateQueries({ queryKey: ["/api/stockpiles"] });
      toast({
        variant: "success" as any,
        title: isLo ? "ບັນທຶກສຳເລັດ" : "Movement saved",
      });
      onOpenChange(false);
    },
    onError: (err: any) => {
      toast({
        title: isLo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Save failed",
        description: err?.message || String(err),
        variant: "destructive" as any,
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm bg-white dark:bg-[#1a1d2e] rounded-2xl border-0 shadow-2xl p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-2">
          <DialogTitle className="text-base font-bold text-[#1e293b] dark:text-white">
            {isLo ? "ບັນທຶກການເຄື່ອນໄຫວແຮ່ທາດ" : "Log Mineral Movement"}
          </DialogTitle>
          {zone && (
            <p className="text-xs text-[#64748b] mt-0.5">
              {zone.zoneCode} · {zone.mineralType}
            </p>
          )}
        </DialogHeader>
        <div className="px-5 pt-3 pb-5 space-y-3">
          <div className="flex gap-2">
            {(["in", "out"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setMovType(t)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 h-10 rounded-xl border text-sm font-semibold ${
                  movType === t
                    ? t === "in"
                      ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                      : "bg-red-50 border-red-300 text-red-700"
                    : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                }`}
              >
                {t === "in" ? (
                  <TrendingUpIcon className="size-4" />
                ) : (
                  <TrendingDownIcon className="size-4" />
                )}
                {t === "in"
                  ? isLo
                    ? "ຮັບເຂົ້າ"
                    : "Inflow"
                  : isLo
                    ? "ສົ່ງອອກ"
                    : "Outflow"}
              </button>
            ))}
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#475569] mb-1">
              {isLo ? "ປະລິມານ (T)" : "Quantity (T)"} *
            </label>
            <NumberInput
              value={amount}
              onChange={setAmount}
              placeholder="0"
              className={numericInputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                {isLo ? "ປ້າຍລົດ" : "Truck Plate"}
              </label>
              <input
                className={inputCls}
                value={truckPlate}
                onChange={(e) => setTruckPlate(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#475569] mb-1">
                {isLo ? "ຊື່ຄົນຂັບ" : "Driver"}
              </label>
              <input
                className={inputCls}
                value={driverName}
                onChange={(e) => setDriverName(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-[#475569] mb-1">
              {isLo ? "ໝາຍເຫດ" : "Notes"}
            </label>
            <input
              className={inputCls}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={() => onOpenChange(false)}
              className="h-10 px-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#64748b]"
            >
              {isLo ? "ຍົກເລີກ" : "Cancel"}
            </button>
            <button
              onClick={() => mutation.mutate()}
              disabled={
                mutation.isPending ||
                !amount ||
                Number(amount) <= 0 ||
                !zoneId
              }
              className="h-10 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-50 text-white text-sm font-bold"
            >
              {mutation.isPending
                ? isLo
                  ? "ກຳລັງບັນທຶກ..."
                  : "Saving..."
                : isLo
                  ? "ບັນທຶກ"
                  : "Save"}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
