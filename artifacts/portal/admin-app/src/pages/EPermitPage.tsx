// EPermitPage — the company's mineral-movement permits (E-Permit). Reads
// GET /api/permits?companyId=<own>, using useMyCompany as the only source of
// company scope. The explicit query keeps the company backoffice isolated even
// when the API is running in local/demo mode.
// This is a focused company-facing view — not a port of the admin EPermitPage.

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { ArrowRightLeftIcon, TruckIcon, FileTextIcon } from "lucide-react";
import { Card, CardContent } from "@admin/components/ui/card";
import { Button } from "@admin/components/ui/button";
import { Skeleton } from "@admin/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@admin/components/ui/dialog";
import { useLanguage } from "@admin/lib/useLanguage";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";

interface Permit {
  id: string | number;
  company?: string;
  companyTin?: string;
  mineral?: string;
  mineralEn?: string;
  qty?: number;
  qtyUnit?: string;
  plate?: string;
  driver?: string;
  origin?: string;
  destination?: string;
  concession?: string;
  quotaRef?: string;
  status?: string;
  requestDate?: string;
  permitDate?: string;
  approvedBy?: string | null;
  movementCertNumber?: string;
  createdAt?: string;
}

function statusTone(status?: string): string {
  const s = (status || "").toLowerCase();
  if (
    s.includes("issu") ||
    s.includes("approv") ||
    s.includes("ອອກ") ||
    s.includes("ອະນຸມັດ")
  )
    return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300";
  if (s.includes("reject") || s.includes("cancel") || s.includes("ປະຕິເສດ"))
    return "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300";
  if (s.includes("pend") || s.includes("review") || s.includes("ລໍ"))
    return "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300";
  return "bg-[#eef2ff] text-[#4f46e5] dark:bg-[#312e5f] dark:text-[#a5b4fc]";
}

const fmtDate = (s?: string) => {
  if (!s) return "—";
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleDateString("en-GB");
};

import {
  EPermitPage as EPermitPageGov,
  EmbeddedMovementCertificatePanel,
} from "./EPermitPageGov";
import { isCompanyView } from "@admin/lib/activeRole";
import { localizeStatus as statusLabel } from "@admin/lib/statusLabels";

export { EmbeddedMovementCertificatePanel };

export function EPermitPage() {
  if (!isCompanyView()) return <EPermitPageGov />;
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { companyId, companyName, isLoading: companyLoading } = useMyCompany();
  const [, navigate] = useLocation();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [selected, setSelected] = useState<Permit | null>(null);

  const q = useQuery<Permit[]>({
    queryKey: ["/api/permits", companyId],
    enabled: !companyLoading,
    queryFn: async () => {
      try {
        const params = new URLSearchParams();
        if (companyId) params.set("companyId", String(companyId));
        const endpoint = params.toString()
          ? `/api/permits?${params.toString()}`
          : "/api/permits";
        const res = await fetch(endpoint, { credentials: "include" });
        if (!res.ok) return [];
        const json = await res.json();
        return Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json)
            ? json
            : [];
      } catch {
        return [];
      }
    },
  });
  const permits = q.data ?? [];

  const statuses = useMemo(() => {
    const set = new Set<string>();
    permits.forEach((p) => p.status && set.add(p.status));
    return Array.from(set);
  }, [permits]);

  const filtered =
    statusFilter === "all"
      ? permits
      : permits.filter((p) => p.status === statusFilter);

  const mineral = (p: Permit) =>
    (isLo ? p.mineral : p.mineralEn || p.mineral) || "—";

  return (
    <div className="flex-1 min-h-screen bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      <div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8faff]/90 dark:bg-[#0f111a]/90 px-4 sm:px-6 pt-[18px] pb-3 flex flex-col gap-3 w-full">
        <div>
          <div className="mb-2 flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
            <span>{isLo ? "ໜ້າຫຼັກ" : "Home"}</span>
            <span className="text-[#374151] dark:text-[#9ca3af] mx-1 select-none">
              &gt;
            </span>
            <span className="font-semibold text-[#1e293b] dark:text-white">
              E-Permit
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
            <ArrowRightLeftIcon className="size-5 text-[#4f46e5]" />
            {isLo
              ? "ໃບອະນຸຍາດເຄື່ອນຍ້າຍແຮ່ (E-Permit)"
              : "Mineral Movement Permits (E-Permit)"}
          </h1>
          <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5">
            {companyName ||
              (isLo
                ? "ໃບອະນຸຍາດການຂົນສົ່ງແຮ່ຂອງບໍລິສັດ"
                : "Your company's mineral transport permits")}
          </p>
        </div>

        {statuses.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              onClick={() => setStatusFilter("all")}
              className={`shrink-0 px-3 py-1 rounded-full text-[13px] border transition ${
                statusFilter === "all"
                  ? "bg-[#4f46e5] text-white border-[#4f46e5]"
                  : "bg-white dark:bg-[#1a1d2e] text-[#475569] dark:text-[#94a3b8] border-[#e2e8f0] dark:border-[#2d3348]"
              }`}
            >
              {isLo ? "ທັງໝົດ" : "All"} ({permits.length})
            </button>
            {statuses.map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`shrink-0 px-3 py-1 rounded-full text-[13px] border transition ${
                  statusFilter === s
                    ? "bg-[#4f46e5] text-white border-[#4f46e5]"
                    : "bg-white dark:bg-[#1a1d2e] text-[#475569] dark:text-[#94a3b8] border-[#e2e8f0] dark:border-[#2d3348]"
                }`}
              >
                {statusLabel(s, isLo)} (
                {permits.filter((p) => p.status === s).length})
              </button>
            ))}
          </div>
        )}
      </div>

      <main className="px-4 sm:px-6 py-5 pb-10 space-y-5">
        <Card className="border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
          <CardContent className="p-4 sm:p-5">
            {q.isLoading ? (
              <div className="space-y-2">
                {[0, 1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-12">
                <TruckIcon className="size-10 text-[#cbd5e1] mx-auto mb-3" />
                <p className="text-sm text-[#94a3b8]">
                  {isLo
                    ? "ຍັງບໍ່ມີໃບອະນຸຍາດເຄື່ອນຍ້າຍ"
                    : "No movement permits yet"}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[12px] text-[#94a3b8] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                      <th className="py-2 pr-3 font-medium">
                        {isLo ? "ເລກໃບອະນຸຍາດ" : "Permit No."}
                      </th>
                      <th className="py-2 px-3 font-medium">
                        {isLo ? "ແຮ່" : "Mineral"}
                      </th>
                      <th className="py-2 px-3 font-medium text-right">
                        {isLo ? "ປະລິມານ" : "Qty"}
                      </th>
                      <th className="py-2 px-3 font-medium">
                        {isLo ? "ເສັ້ນທາງ" : "Route"}
                      </th>
                      <th className="py-2 px-3 font-medium">
                        {isLo ? "ປ້າຍລົດ" : "Plate"}
                      </th>
                      <th className="py-2 px-3 font-medium">
                        {isLo ? "ສະຖານະ" : "Status"}
                      </th>
                      <th className="py-2 pl-3 font-medium text-right">
                        {isLo ? "ວັນທີ" : "Date"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => setSelected(p)}
                        className="border-b border-[#f1f5f9] dark:border-[#23293a] last:border-0 cursor-pointer hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]"
                      >
                        <td className="py-2.5 pr-3 font-mono text-xs text-[#4f46e5]">
                          {p.movementCertNumber || `#${p.id}`}
                        </td>
                        <td className="py-2.5 px-3 text-[#1e293b] dark:text-white">
                          {mineral(p)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-[#475569] dark:text-[#cbd5e1]">
                          {p.qty != null
                            ? `${Number(p.qty).toLocaleString()} ${p.qtyUnit ?? ""}`.trim()
                            : "—"}
                        </td>
                        <td className="py-2.5 px-3 text-[#64748b] max-w-[200px] truncate">
                          {p.origin || "—"} → {p.destination || "—"}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-xs text-[#475569] dark:text-[#cbd5e1]">
                          {p.plate || "—"}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full text-xs ${statusTone(p.status)}`}
                          >
                            {statusLabel(p.status, isLo)}
                          </span>
                        </td>
                        <td className="py-2.5 pl-3 text-right text-[#94a3b8] text-[12px] whitespace-nowrap">
                          {fmtDate(
                            p.permitDate || p.requestDate || p.createdAt,
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      {/* Detail dialog */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ArrowRightLeftIcon className="size-4 text-[#4f46e5]" />
              {selected?.movementCertNumber ||
                `${isLo ? "ໃບອະນຸຍາດ" : "Permit"} #${selected?.id}`}
            </DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-x-4 gap-y-2.5">
                {[
                  [isLo ? "ແຮ່" : "Mineral", mineral(selected)],
                  [
                    isLo ? "ປະລິມານ" : "Quantity",
                    selected.qty != null
                      ? `${Number(selected.qty).toLocaleString()} ${selected.qtyUnit ?? ""}`.trim()
                      : "—",
                  ],
                  [isLo ? "ຕົ້ນທາງ" : "Origin", selected.origin || "—"],
                  [
                    isLo ? "ປາຍທາງ" : "Destination",
                    selected.destination || "—",
                  ],
                  [isLo ? "ປ້າຍລົດ" : "Plate", selected.plate || "—"],
                  [isLo ? "ຄົນຂັບ" : "Driver", selected.driver || "—"],
                  [isLo ? "ສຳປະທານ" : "Concession", selected.concession || "—"],
                  [
                    isLo ? "ອ້າງອີງໂຄຕ້າ" : "Quota ref",
                    selected.quotaRef || "—",
                  ],
                  [
                    isLo ? "ວັນທີຮ້ອງຂໍ" : "Requested",
                    fmtDate(selected.requestDate),
                  ],
                  [isLo ? "ວັນທີອອກ" : "Issued", fmtDate(selected.permitDate)],
                  [
                    isLo ? "ອະນຸມັດໂດຍ" : "Approved by",
                    selected.approvedBy || "—",
                  ],
                ].map(([label, value]) => (
                  <div key={label}>
                    <p className="text-[12px] text-[#94a3b8]">{label}</p>
                    <p className="text-[#1e293b] dark:text-white font-medium break-words">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#e2e8f0] dark:border-[#2d3348]">
                <span
                  className={`inline-flex px-2.5 py-1 rounded-full text-xs ${statusTone(selected.status)}`}
                >
                  {statusLabel(selected.status, isLo)}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() => navigate(`/e-permit/${selected.id}/document`)}
                  >
                    <FileTextIcon className="size-3.5" />
                    {isLo ? "ເບິ່ງເອກສານ" : "View document"}
                  </Button>
                  <Button
                    size="sm"
                    className="gap-1.5"
                    onClick={() => navigate(`/e-permit/${selected.id}`)}
                  >
                    <ArrowRightLeftIcon className="size-3.5" />
                    {isLo ? "ລາຍລະອຽດເຕັມ" : "Full detail"}
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default EPermitPage;
