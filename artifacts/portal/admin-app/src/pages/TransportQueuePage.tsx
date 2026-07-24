// Truck queue — company's scheduled/booked manifests ordered by departure time.
// Read view over /api/transport-queue (derived from transport_manifests; no new
// table). Company-scoped. Each row opens an in-page detail dialog (no new route).
import { useState, type ReactNode } from "react";
import { Eye, Truck } from "lucide-react";
import { DataPage } from "@admin/components/DataPage";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@admin/components/ui/dialog";
import { Button } from "@admin/components/ui/button";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { useLanguage } from "@admin/lib/useLanguage";

interface QueueRow {
  id: string;
  plate: string | null;
  driver: string | null;
  destination: string | null;
  checkpoint_id: string | null;
  weight: number;
  scheduled_departure_at: string | null;
  checkpoint_booking_date: string | null;
  checkpoint_booking_status: string | null;
  status: string | null;
}

const STATUS_STYLE: Record<string, { lo: string; en: string; cls: string }> = {
  booked: { lo: "ຈອງແລ້ວ", en: "Booked", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  waiting: { lo: "ລໍຖ້າ", en: "Waiting", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  arrived: { lo: "ຮອດແລ້ວ", en: "Arrived", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  loading: { lo: "ກຳລັງໂຫຼດ", en: "Loading", cls: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  dispatched: { lo: "ອອກແລ້ວ", en: "Dispatched", cls: "bg-slate-50 text-slate-600 border-slate-200" },
  no_show: { lo: "ບໍ່ມາ", en: "No-show", cls: "bg-red-50 text-red-700 border-red-200" },
};

function fmtTime(s: string | null): string {
  if (!s) return "—";
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleString();
}

// One label/value pair inside the detail dialog.
function DetailField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wide text-[#94a3b8]">
        {label}
      </div>
      <div className="mt-0.5 font-medium text-[#1e293b]">{value}</div>
    </div>
  );
}

export default function TransportQueuePage() {
  const { companyId, companyName } = useMyCompany();
  const { language } = useLanguage();
  const isLo = language === "lo";
  const endpoint = `/api/transport-queue?companyId=${companyId ?? 0}`;

  // Selected queue row for the in-page detail dialog.
  const [selected, setSelected] = useState<QueueRow | null>(null);

  const selectRows = (resp: unknown): QueueRow[] => {
    const r = resp as { data?: QueueRow[] } | QueueRow[];
    return Array.isArray(r) ? r : (r?.data ?? []);
  };

  const statusBadge = (row: QueueRow) => {
    const key = String(row.checkpoint_booking_status || "booked").toLowerCase();
    const s = STATUS_STYLE[key] ?? {
      lo: key,
      en: key,
      cls: "bg-slate-50 text-slate-600 border-slate-200",
    };
    return (
      <span className={`inline-block text-[11px] px-2 py-0.5 rounded-full border ${s.cls}`}>
        {isLo ? s.lo : s.en}
      </span>
    );
  };

  return (
    <>
      <DataPage<QueueRow>
        title={isLo ? "ຈັດຄິວລົດ" : "Truck Queue"}
        subtitle={
          companyName ||
          (isLo ? "ຄິວລົດຕາມກຳນົດການ" : "Trucks by scheduled departure")
        }
        endpoint={endpoint}
        selectRows={selectRows}
        emptyHint={isLo ? "ຍັງບໍ່ມີຄິວລົດ" : "No trucks in queue"}
        columns={[
          {
            key: "order",
            label: "#",
            render: (_r) => "",
          },
          { key: "plate", label: isLo ? "ປ້າຍທະບຽນ" : "Plate", render: (r) => r.plate || "—" },
          { key: "driver", label: isLo ? "ຄົນຂັບ" : "Driver", render: (r) => r.driver || "—" },
          {
            key: "scheduled_departure_at",
            label: isLo ? "ກຳນົດອອກ" : "Scheduled",
            render: (r) => fmtTime(r.scheduled_departure_at),
          },
          {
            key: "destination",
            label: isLo ? "ປາຍທາງ" : "Destination",
            render: (r) => r.destination || "—",
          },
          {
            key: "checkpoint_booking_status",
            label: isLo ? "ສະຖານະ" : "Status",
            render: statusBadge,
          },
          {
            key: "actions",
            label: "",
            className: "text-right",
            render: (r) => (
              <Button variant="outline" size="sm" onClick={() => setSelected(r)}>
                <Eye />
                {isLo ? "ເບິ່ງ" : "View"}
              </Button>
            ),
          },
        ]}
      />

      {/* Row detail dialog — opened from the per-row "View" button. Renders the
          fields the queue row already carries (no separate route/fetch). */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-md">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Truck className="size-5 text-[#4f46e5]" />
                  {selected.plate || (isLo ? "ບໍ່ມີປ້າຍທະບຽນ" : "No plate")}
                </DialogTitle>
                <DialogDescription>
                  {companyName || (isLo ? "ຄິວລົດ" : "Truck queue")}
                </DialogDescription>
              </DialogHeader>
              <div className="flex items-center gap-2">
                {statusBadge(selected)}
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <DetailField
                  label={isLo ? "ຄົນຂັບ" : "Driver"}
                  value={selected.driver || "—"}
                />
                <DetailField
                  label={isLo ? "ນ້ຳໜັກ" : "Weight"}
                  value={selected.weight ? selected.weight.toLocaleString() : "—"}
                />
                <DetailField
                  label={isLo ? "ປາຍທາງ" : "Destination"}
                  value={selected.destination || "—"}
                />
                <DetailField
                  label={isLo ? "ດ່ານ" : "Checkpoint"}
                  value={selected.checkpoint_id || "—"}
                />
                <DetailField
                  label={isLo ? "ກຳນົດອອກ" : "Scheduled"}
                  value={fmtTime(selected.scheduled_departure_at)}
                />
                <DetailField
                  label={isLo ? "ວັນຈອງດ່ານ" : "Booking date"}
                  value={fmtTime(selected.checkpoint_booking_date)}
                />
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
