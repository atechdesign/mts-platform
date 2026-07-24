// EPermitDetailPage — company-facing, READ-ONLY e-permit detail with a
// lifecycle timeline. Deep-linkable at /e-permit/:id (the list page only had a
// modal). It fetches through the company-scoped list endpoint
// (/api/permits?companyId=<own>) and finds the row by id, so a company_user can
// never read another company's permit by editing the URL — if it isn't in
// their own list, the page shows a not-found state.

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRoute, useLocation } from "wouter";
import {
  ArrowRightLeftIcon,
  ArrowLeftIcon,
  FileTextIcon,
  TruckIcon,
  ReceiptIcon,
  CheckCircle2Icon,
  CircleIcon,
} from "lucide-react";
import { Card, CardContent } from "@admin/components/ui/card";
import { Button } from "@admin/components/ui/button";
import { Skeleton } from "@admin/components/ui/skeleton";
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
    s.includes("complet") ||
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

/** Derive which lifecycle stage the permit has reached from its status. */
function reachedStage(status?: string): number {
  const s = (status || "").toLowerCase();
  if (s.includes("complet") || s.includes("close") || s.includes("ສຳເລັດ"))
    return 3;
  if (
    s.includes("transit") ||
    s.includes("arriv") ||
    s.includes("ຂົນສົ່ງ")
  )
    return 2;
  if (
    s.includes("issu") ||
    s.includes("approv") ||
    s.includes("ອອກ") ||
    s.includes("ອະນຸມັດ")
  )
    return 1;
  return 0;
}

export function EPermitDetailPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [, params] = useRoute<{ id?: string }>("/e-permit/:id");
  const [, navigate] = useLocation();
  const { companyId, isLoading: companyLoading } = useMyCompany();
  const permitId = params?.id;

  const q = useQuery<Permit[]>({
    queryKey: ["/api/permits", companyId, "detail"],
    enabled: !companyLoading,
    queryFn: async () => {
      try {
        const p = new URLSearchParams();
        if (companyId) p.set("companyId", String(companyId));
        const endpoint = p.toString()
          ? `/api/permits?${p.toString()}`
          : "/api/permits";
        const res = await fetch(endpoint, { credentials: "include" });
        if (!res.ok) return [];
        const json = await res.json();
        return Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
      } catch {
        return [];
      }
    },
  });

  const permit = useMemo(
    () => (q.data ?? []).find((p) => String(p.id) === String(permitId)) || null,
    [q.data, permitId],
  );

  const mineral = (p: Permit) =>
    (isLo ? p.mineral : p.mineralEn || p.mineral) || "—";

  const stages = [
    { key: "requested", lo: "ຮ້ອງຂໍ", en: "Requested", icon: FileTextIcon },
    { key: "issued", lo: "ອອກໃບອະນຸຍາດ", en: "Issued", icon: ArrowRightLeftIcon },
    { key: "transit", lo: "ກຳລັງຂົນສົ່ງ", en: "In transit", icon: TruckIcon },
    { key: "completed", lo: "ສຳເລັດ", en: "Completed", icon: CheckCircle2Icon },
  ];
  const reached = reachedStage(permit?.status);

  return (
    <div className="flex-1 min-h-screen bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      <div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8faff]/90 dark:bg-[#0f111a]/90 px-4 sm:px-6 pt-[18px] pb-3 w-full">
        <div className="mb-2 flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
          <button
            onClick={() => navigate("/e-permit")}
            className="hover:text-[#4f46e5] inline-flex items-center gap-1"
          >
            <ArrowLeftIcon className="size-3.5" />
            E-Permit
          </button>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-1 select-none">
            &gt;
          </span>
          <span className="font-semibold text-[#1e293b] dark:text-white font-mono text-xs">
            {permit?.movementCertNumber || `#${permitId}`}
          </span>
        </div>
        <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
          <ArrowRightLeftIcon className="size-5 text-[#4f46e5]" />
          {permit?.movementCertNumber ||
            `${isLo ? "ໃບອະນຸຍາດ" : "Permit"} #${permitId}`}
        </h1>
      </div>

      <main className="px-4 sm:px-6 py-5 pb-10 space-y-5 max-w-[860px]">
        {q.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : !permit ? (
          <Card className="border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
            <CardContent className="text-center py-16">
              <TruckIcon className="size-10 text-[#cbd5e1] mx-auto mb-3" />
              <p className="text-sm text-[#94a3b8]">
                {isLo
                  ? "ບໍ່ພົບໃບອະນຸຍາດນີ້ ຫຼື ບໍ່ຢູ່ໃນບໍລິສັດຂອງທ່ານ"
                  : "Permit not found, or not in your company"}
              </p>
              <Button
                size="sm"
                variant="outline"
                className="mt-4"
                onClick={() => navigate("/e-permit")}
              >
                {isLo ? "ກັບໄປລາຍການ" : "Back to list"}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Lifecycle timeline */}
            <Card className="border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
              <CardContent className="p-4 sm:p-5">
                <div className="flex items-center justify-between">
                  {stages.map((st, i) => {
                    const done = i <= reached;
                    const Icon = done ? st.icon : CircleIcon;
                    return (
                      <div
                        key={st.key}
                        className="flex-1 flex flex-col items-center text-center relative"
                      >
                        {i > 0 && (
                          <div
                            className={`absolute top-4 right-1/2 w-full h-0.5 ${
                              i <= reached ? "bg-[#4f46e5]" : "bg-[#e2e8f0] dark:bg-[#2d3348]"
                            }`}
                          />
                        )}
                        <div
                          className={`relative z-10 size-8 rounded-full flex items-center justify-center ${
                            done
                              ? "bg-[#4f46e5] text-white"
                              : "bg-[#eef2ff] dark:bg-[#23293a] text-[#94a3b8]"
                          }`}
                        >
                          <Icon className="size-4" />
                        </div>
                        <span
                          className={`mt-2 text-[11px] ${
                            done
                              ? "text-[#1e293b] dark:text-white font-medium"
                              : "text-[#94a3b8]"
                          }`}
                        >
                          {isLo ? st.lo : st.en}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-4 pt-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-full text-xs ${statusTone(permit.status)}`}
                  >
                    {permit.status ?? "—"}
                  </span>
                  <span className="text-[12px] text-[#94a3b8]">
                    {isLo ? "ອອກວັນທີ" : "Issued"}: {fmtDate(permit.permitDate)}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Permit fields */}
            <Card className="border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
              <CardContent className="p-4 sm:p-5">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-3 text-sm">
                  {[
                    [isLo ? "ແຮ່" : "Mineral", mineral(permit)],
                    [
                      isLo ? "ປະລິມານ" : "Quantity",
                      permit.qty != null
                        ? `${Number(permit.qty).toLocaleString()} ${permit.qtyUnit ?? ""}`.trim()
                        : "—",
                    ],
                    [isLo ? "ສຳປະທານ" : "Concession", permit.concession || "—"],
                    [isLo ? "ຕົ້ນທາງ" : "Origin", permit.origin || "—"],
                    [isLo ? "ປາຍທາງ" : "Destination", permit.destination || "—"],
                    [isLo ? "ອ້າງອີງໂຄຕ້າ" : "Quota ref", permit.quotaRef || "—"],
                    [isLo ? "ປ້າຍລົດ" : "Plate", permit.plate || "—"],
                    [isLo ? "ຄົນຂັບ" : "Driver", permit.driver || "—"],
                    [isLo ? "ອະນຸມັດໂດຍ" : "Approved by", permit.approvedBy || "—"],
                    [isLo ? "ວັນທີຮ້ອງຂໍ" : "Requested", fmtDate(permit.requestDate)],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <p className="text-[12px] text-[#94a3b8]">{label}</p>
                      <p className="text-[#1e293b] dark:text-white font-medium break-words">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Downstream documents (auto-created on issue) */}
            <Card className="border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
              <CardContent className="p-4 sm:p-5">
                <p className="text-sm font-semibold text-[#1e293b] dark:text-white mb-3">
                  {isLo ? "ເອກະສານທີ່ກ່ຽວຂ້ອງ" : "Related documents"}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() => navigate(`/e-permit/${permit.id}/document`)}
                  >
                    <FileTextIcon className="size-3.5" />
                    {isLo ? "ເອກສານໃບອະນຸຍາດ" : "Permit document"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() => navigate("/tax-declaration")}
                  >
                    <ReceiptIcon className="size-3.5" />
                    {isLo ? "ການແຈ້ງພາສີ" : "Tax declaration"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5"
                    onClick={() => navigate("/transport-manifest")}
                  >
                    <TruckIcon className="size-3.5" />
                    {isLo ? "ໃບຂົນສົ່ງ" : "Transport manifest"}
                  </Button>
                </div>
                <p className="mt-3 text-[12px] text-[#94a3b8]">
                  {isLo
                    ? "ການແຈ້ງພາສີ ແລະ ໃບຂົນສົ່ງ ຖືກສ້າງອັດຕະໂນມັດເມື່ອອອກໃບອະນຸຍາດ."
                    : "Tax declaration and transport manifest are auto-created when the permit is issued."}
                </p>
              </CardContent>
            </Card>
          </>
        )}
      </main>
    </div>
  );
}

export default EPermitDetailPage;
