// Portal manifest create — a transport company "pulls trucks into use" against a
// movement permit. Reuses the existing POST /api/transport-manifests/batch (which
// handles permit lookup, per-truck insert, checkpoint capacity, company scoping).
// MVP: pick a permit + checkpoint + departure time, select vehicles, even-split
// the shipment weight, submit. Company-scoped via useMyCompany.
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { useLanguage } from "@admin/lib/useLanguage";
import { useToast } from "@admin/hooks/use-toast";

interface Permit {
  id: string;
  destination?: string | null;
  mineral?: string | null;
}
interface Vehicle {
  id: number;
  plateNumber?: string | null;
  plate?: string | null;
  max_weight_ton?: number | null;
  maxWeightTon?: number | null;
  status?: string | null;
}
interface Checkpoint {
  id: string;
  name?: string | null;
  nameLao?: string | null;
}

function unwrap<T>(resp: unknown): T[] {
  const r = resp as { data?: T[]; items?: T[] } | T[];
  if (Array.isArray(r)) return r;
  return (r?.data ?? r?.items ?? []) as T[];
}

export default function TransportManifestCreatePage() {
  const { companyId } = useMyCompany();
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { toast } = useToast();
  const [location, navigate] = useLocation();

  const [permitId, setPermitId] = useState("");
  const [linkedPermitApplied, setLinkedPermitApplied] = useState("");
  const [checkpointId, setCheckpointId] = useState("");
  const [weight, setWeight] = useState("");
  const [departAt, setDepartAt] = useState("");
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const [submitting, setSubmitting] = useState(false);
  const linkedPermitId = useMemo(
    () =>
      new URLSearchParams(window.location.search)
        .get("createFromPermit")
        ?.trim() ?? "",
    [location],
  );

  const permitsQ = useQuery({
    queryKey: ["/api/permits", companyId],
    queryFn: async () => {
      const res = await fetch(
        companyId ? `/api/permits?companyId=${companyId}` : "/api/permits",
        { credentials: "include" },
      );
      return res.ok ? res.json() : [];
    },
  });
  const vehiclesQ = useQuery({
    queryKey: ["/api/company-vehicles", companyId],
    queryFn: async () => {
      const res = await fetch(`/api/company-vehicles?companyId=${companyId ?? 0}`, {
        credentials: "include",
      });
      return res.ok ? res.json() : [];
    },
  });
  const checkpointsQ = useQuery({
    queryKey: ["/api/master-data/checkpoints"],
    queryFn: async () => {
      const res = await fetch("/api/master-data/checkpoints", {
        credentials: "include",
      });
      return res.ok ? res.json() : [];
    },
  });

  const permits = useMemo(() => unwrap<Permit>(permitsQ.data), [permitsQ.data]);
  const vehicles = useMemo(
    () =>
      unwrap<Vehicle>(vehiclesQ.data).filter(
        (v) => (v.status ?? "active").toLowerCase() !== "inactive",
      ),
    [vehiclesQ.data],
  );
  const checkpoints = useMemo(
    () => unwrap<Checkpoint>(checkpointsQ.data),
    [checkpointsQ.data],
  );
  useEffect(() => {
    if (!linkedPermitId) return;
    const linkedPermit = permits.find((p) => p.id === linkedPermitId);
    if (!linkedPermit) return;
    setPermitId(linkedPermitId);
    setLinkedPermitApplied(linkedPermitId);
    navigate("/transport-manifest/create", { replace: true });
  }, [linkedPermitId, navigate, permits]);
  const pickedIds = useMemo(
    () => vehicles.filter((v) => picked[v.id]).map((v) => v.id),
    [vehicles, picked],
  );

  const submit = async () => {
    const w = Number(weight);
    if (!permitId || !checkpointId || !departAt || !(w > 0) || pickedIds.length === 0) {
      toast({
        title: isLo ? "ຂໍ້ມູນບໍ່ຄົບ" : "Missing fields",
        description: isLo
          ? "ເລືອກໃບອະນຸຍາດ, ດ່ານ, ເວລາ, ນ້ຳໜັກ ແລະ ຢ່າງໜ້ອຍ 1 ຄັນ"
          : "Pick a permit, checkpoint, time, weight and at least one vehicle.",
        variant: "destructive",
      });
      return;
    }
    // Even split of the shipment weight across the picked trucks.
    const per = Math.round((w / pickedIds.length) * 100) / 100;
    const expected = new Date(new Date(departAt).getTime() + 2 * 3600 * 1000)
      .toISOString();
    const trucks = pickedIds.map((id, i) => ({
      companyVehicleId: id,
      // last truck absorbs the rounding remainder
      declaredWeight:
        i === pickedIds.length - 1
          ? Math.round((w - per * (pickedIds.length - 1)) * 100) / 100
          : per,
      checkpointId,
      scheduledDepartureAt: new Date(departAt).toISOString(),
      expectedCheckpointAt: expected,
    }));
    setSubmitting(true);
    try {
      const res = await fetch("/api/transport-manifests/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          permitId,
          shipmentRoundWeight: w,
          checkpointId,
          trucks,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok)
        throw new Error(body?.message || body?.error || `HTTP ${res.status}`);
      toast({
        title: isLo ? "ສ້າງໃບຂົນສົ່ງສຳເລັດ" : "Manifest created",
        description: isLo
          ? `ສ້າງ ${trucks.length} ຖ້ຽວ`
          : `${trucks.length} truck(s) dispatched.`,
      });
      navigate("/transport-manifest");
    } catch (err) {
      toast({
        title: isLo ? "ສ້າງລົ້ມເຫຼວ" : "Create failed",
        description: String(err),
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const field =
    "w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[14px] outline-none focus:border-[#4f46e5]";
  const lbl = "text-[12.5px] font-medium text-[#334155] dark:text-[#cbd5e1] mb-1 block";

  return (
    <div className="p-4 sm:p-6 max-w-3xl">
      <h1 className="text-[20px] font-bold text-[#0f172a] dark:text-white mb-1">
        {isLo ? "ສ້າງໃບຂົນສົ່ງແຮ່ທາດ" : "Create Transport Manifest"}
      </h1>
      <p className="text-[13px] text-[#64748b] mb-5">
        {isLo
          ? "ດຶງລົດເຂົ້າໃຊ້ງານ — ຜູກລົດຂອງບໍລິສັດເຂົ້າກັບໃບອະນຸຍາດເຄື່ອນຍ້າຍ"
          : "Pull trucks into use — assign your vehicles to a movement permit."}
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
        <div className="sm:col-span-2">
          <label className={lbl}>{isLo ? "ໃບອະນຸຍາດເຄື່ອນຍ້າຍ" : "Movement permit"}</label>
          <select value={permitId} onChange={(e) => setPermitId(e.target.value)} className={field}>
            <option value="">{isLo ? "— ເລືອກ —" : "— select —"}</option>
            {permits.map((p) => (
              <option key={p.id} value={p.id}>
                {p.id}
                {p.mineral ? ` · ${p.mineral}` : ""}
                {p.destination ? ` → ${p.destination}` : ""}
              </option>
            ))}
          </select>
          {linkedPermitApplied && permitId === linkedPermitApplied && (
            <p
              data-testid="transport-manifest-linked-permit"
              className="mt-1.5 text-[12px] text-[#4f46e5]"
            >
              {isLo
                ? `ດຶງໃບອະນຸຍາດ ${linkedPermitApplied} ຈາກ E-Permit ແລ້ວ`
                : `Linked permit ${linkedPermitApplied} from E-Permit`}
            </p>
          )}
        </div>
        <div>
          <label className={lbl}>{isLo ? "ດ່ານກວດ" : "Checkpoint"}</label>
          <select value={checkpointId} onChange={(e) => setCheckpointId(e.target.value)} className={field}>
            <option value="">{isLo ? "— ເລືອກ —" : "— select —"}</option>
            {checkpoints.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nameLao || c.name || c.id}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={lbl}>{isLo ? "ນ້ຳໜັກລວມ (ໂຕນ)" : "Shipment weight (t)"}</label>
          <input type="number" min="0" step="0.01" value={weight} onChange={(e) => setWeight(e.target.value)} className={field} />
        </div>
        <div className="sm:col-span-2">
          <label className={lbl}>{isLo ? "ເວລາອອກເດີນທາງ" : "Scheduled departure"}</label>
          <input type="datetime-local" value={departAt} onChange={(e) => setDepartAt(e.target.value)} className={field} />
        </div>
      </div>

      <div className="mb-5">
        <label className={lbl}>
          {isLo ? "ເລືອກລົດ" : "Select vehicles"} ({pickedIds.length})
        </label>
        <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] divide-y divide-[#f1f5f9] dark:divide-[#232838] max-h-64 overflow-y-auto">
          {vehicles.length === 0 && (
            <div className="px-3 py-4 text-[13px] text-[#94a3b8]">
              {isLo ? "ຍັງບໍ່ມີລົດ" : "No vehicles"}
            </div>
          )}
          {vehicles.map((v) => (
            <label key={v.id} className="flex items-center gap-3 px-3 py-2.5 cursor-pointer hover:bg-[#f8fafc] dark:hover:bg-[#1a1d2e]">
              <input
                type="checkbox"
                checked={!!picked[v.id]}
                onChange={(e) => setPicked((p) => ({ ...p, [v.id]: e.target.checked }))}
              />
              <span className="text-[13.5px] text-[#0f172a] dark:text-[#e2e8f0]">
                {v.plateNumber || v.plate || `#${v.id}`}
              </span>
              <span className="text-[12px] text-[#94a3b8] ml-auto">
                {(v.max_weight_ton ?? v.maxWeightTon) != null
                  ? `${v.max_weight_ton ?? v.maxWeightTon} ${isLo ? "ໂຕນ" : "t"}`
                  : ""}
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2">
        <button
          onClick={() => navigate("/transport-manifest")}
          className="px-4 py-2 rounded-xl text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#232838]"
        >
          {isLo ? "ຍົກເລີກ" : "Cancel"}
        </button>
        <button
          onClick={submit}
          disabled={submitting}
          className="px-5 py-2 rounded-xl bg-[#4f46e5] text-white hover:bg-[#4338ca] disabled:opacity-60"
        >
          {submitting ? (isLo ? "ກຳລັງສ້າງ…" : "Creating…") : isLo ? "ສ້າງໃບຂົນສົ່ງ" : "Create manifest"}
        </button>
      </div>
    </div>
  );
}
