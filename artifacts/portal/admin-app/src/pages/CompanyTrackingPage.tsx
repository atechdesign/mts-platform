// CompanyTrackingPage — the company's OWN downstream document chain, read-only
// (ADR 0005 / Phase 10). One tabbed view over sales declaration → calculation →
// e-permit → tax → manifest → ledger → stockyard → licenses → concession fees.
// Every call is company-scoped: companyId/tin come from useMyCompany (NEVER the
// URL), and the backend list endpoints filter by ?companyId / ?company / ?tin
// so a company user only ever sees their own rows.

import { useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardListIcon, InboxIcon } from "lucide-react";
import { Card, CardContent } from "@admin/components/ui/card";
import { Skeleton } from "@admin/components/ui/skeleton";
import { useLanguage } from "@admin/lib/useLanguage";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { localizeStatus } from "@admin/lib/statusLabels";
import { CompanyCheckpointStatus } from "@admin/components/checkpoint/CompanyCheckpointStatus";
import { TripAlertBadge } from "@admin/components/monitoring/TripAlertBadge";
import {
  fetchCompanyCheckpointMonitoring,
  fetchCompanyInTransitMonitoring,
  fetchCompanyMineAreaMonitoring,
  fetchCompanyMonitoringIncidents,
  toCompanyMonitoringSourceRows,
  toCompanyTripMonitoringRows,
} from "@admin/lib/monitoringApi";

const fmtNum = (v: unknown) =>
  v == null || v === "" ? "—" : Number(v).toLocaleString();

// Resolves a stored unit (code like ton/kg/oz, or an already-localized label)
// to a display label. Empty defaults to tonnes — the mineral-quantity default
// across MTS; unrecognized non-empty values pass through untouched.
const unitLabel = (u: unknown, isLo: boolean) => {
  const s = String(u ?? "").trim();
  if (!s) return isLo ? "ໂຕນ" : "t";
  const k = s.toLowerCase();
  if (k === "ton" || k === "t" || k === "tonne" || k === "tonnes")
    return isLo ? "ໂຕນ" : "t";
  if (k === "kg") return isLo ? "ກກ" : "kg";
  if (k === "oz") return isLo ? "ໂອນ" : "oz";
  return s;
};

// Like fmtNum but appends a unit label; keeps "—" for empty values.
const fmtQty = (v: unknown, unit: string) =>
  v == null || v === "" ? "—" : `${Number(v).toLocaleString()} ${unit}`;

const fmtDate = (s: unknown) => {
  if (!s) return "—";
  const d = new Date(s as string);
  return Number.isNaN(d.getTime()) ? String(s) : d.toLocaleDateString("en-GB");
};

const monitoringActionLabel = (
  row: { freshness?: unknown; incidentCount?: unknown },
  isLo: boolean,
) => {
  const incidents = Number(row.incidentCount ?? 0);
  if (incidents > 0) {
    return isLo
      ? "ຕິດຕໍ່ໜ່ວຍງານ MTS ເພື່ອກວດຫຼັກຖານ"
      : "Contact MTS operations to review evidence";
  }
  const freshness = String(row.freshness ?? "not_configured");
  if (freshness === "live") return isLo ? "ຕິດຕາມຕໍ່ໄດ້" : "Continue monitoring";
  if (freshness === "stale") {
    return isLo ? "ກວດສັນຍານ ຫຼື ແຫຼ່ງຂໍ້ມູນ" : "Check source signal";
  }
  if (freshness === "unavailable") {
    return isLo ? "ຂໍໃຫ້ຜູ້ດູແລກວດອຸປະກອນ" : "Ask operator to inspect the device";
  }
  return isLo ? "ຍັງບໍ່ຕັ້ງຄ່າແຫຼ່ງຂໍ້ມູນ" : "Source is not configured yet";
};

const minLabel = (m: any) =>
  (m && typeof m === "object" ? m.lo || m.en : m) || "—";

function StatusBadge({ value }: { value?: unknown }) {
  const { language } = useLanguage();
  const v = String(value ?? "").toLowerCase();
  if (!v) return <span className="text-[#94a3b8]">—</span>;
  const cls = /approv|paid|complete|verified|issued|active|arrived|closed/.test(
    v,
  )
    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
    : /reject|cancel|fail|flag|expired|void/.test(v)
      ? "bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300"
      : /pending|review|draft|wait|transit|submit/.test(v)
        ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
        : "bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-200";
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs ${cls}`}>
      {localizeStatus(value, language === "lo")}
    </span>
  );
}

async function getJson(url: string): Promise<any[]> {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) return [];
  const j = await res.json().catch(() => null);
  if (Array.isArray(j)) return j;
  if (Array.isArray(j?.data)) return j.data;
  // production sales-declarations summary nests rows under data.SALES_HISTORY
  if (Array.isArray(j?.data?.SALES_HISTORY)) return j.data.SALES_HISTORY;
  return [];
}

type Scope = {
  companyId: number | null;
  companyName: string | null;
  tin: string | null;
};
type Col = { label: string; render: (r: any) => ReactNode };
type TabDef = {
  key: string;
  label: string;
  load: (s: Scope) => Promise<any[]>;
  needs: "companyId" | "tin" | "auth";
  cols: Col[];
};

export function CompanyTrackingPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { companyId, companyName, tin } = useMyCompany();
  const L = (lo: string, en: string) => (isLo ? lo : en);
  const [tab, setTab] = useState(0);

  const tabs: TabDef[] = [
    {
      key: "sales",
      label: L("ໃບແຈ້ງຈຳໜ່າຍ", "Sales decl."),
      needs: "companyId",
      load: (s) =>
        getJson(
          `/api/production/sales-declarations/rows?companyId=${s.companyId}`,
        ),
      cols: [
        { label: "#", render: (r) => r.id },
        {
          label: L("ແຮ່ທາດ", "Mineral"),
          render: (r) => minLabel(r.mineral ?? r.mineralType),
        },
        {
          label: L("ປະລິມານ", "Volume"),
          render: (r) => fmtQty(r.volume, unitLabel(r.unit, isLo)),
        },
        {
          label: L("ສະຖານະ", "Status"),
          render: (r) => <StatusBadge value={r.approvalStatus ?? r.status} />,
        },
        {
          label: L("ວັນທີ", "Date"),
          render: (r) => fmtDate(r.date ?? r.saleDate ?? r.createdAt),
        },
      ],
    },
    {
      key: "calc",
      label: L("ການຄິດໄລ່", "Calculations"),
      needs: "companyId",
      load: (s) => getJson(`/api/calculations?companyId=${s.companyId}`),
      cols: [
        {
          label: L("ເລກທີ", "Doc no."),
          render: (r) => r.documentNumber || r.id,
        },
        { label: L("ແຮ່ທາດ", "Mineral"), render: (r) => minLabel(r.mineral) },
        {
          label: L("ສະຖານະ", "Status"),
          render: (r) => <StatusBadge value={r.status} />,
        },
        {
          label: "TaxRIS",
          render: (r) => <StatusBadge value={r.taxrisStatus} />,
        },
        { label: L("ວັນທີ", "Date"), render: (r) => fmtDate(r.createdAt) },
      ],
    },
    {
      key: "permit",
      label: L("ໃບອະນຸຍາດເຄື່ອນຍ້າຍ", "E-Permits"),
      needs: "companyId",
      load: (s) => getJson(`/api/permits?companyId=${s.companyId}`),
      cols: [
        { label: L("ເລກທີ", "No."), render: (r) => r.id },
        { label: L("ແຮ່ທາດ", "Mineral"), render: (r) => minLabel(r.mineral) },
        {
          label: L("ປະລິມານ", "Qty"),
          render: (r) => fmtQty(r.qty, unitLabel(r.qtyUnit, isLo)),
        },
        {
          label: L("ສະຖານະ", "Status"),
          render: (r) => <StatusBadge value={r.status} />,
        },
        {
          label: L("ວັນທີ", "Date"),
          render: (r) => fmtDate(r.permitDate ?? r.permit_date ?? r.createdAt),
        },
      ],
    },
    {
      key: "tax",
      label: L("ການແຈ້ງພາສີ", "Tax decl."),
      needs: "companyId",
      load: (s) =>
        getJson(
          `/api/tax-declarations?company=${encodeURIComponent(s.companyName || "")}`,
        ),
      cols: [
        { label: L("ເລກທີ", "No."), render: (r) => r.id },
        { label: L("ແຮ່ທາດ", "Mineral"), render: (r) => minLabel(r.mineral) },
        {
          label: L("ປະລິມານເສຍພາສີ", "Taxed qty"),
          render: (r) => fmtNum(r.taxedQty),
        },
        { label: L("ຄ່າພາສີ", "Tax amt"), render: (r) => fmtNum(r.taxAmount) },
        {
          label: L("ອະນຸມັດ", "Approval"),
          render: (r) => <StatusBadge value={r.approvalStatus} />,
        },
        {
          label: L("ຊຳລະ", "Payment"),
          render: (r) => <StatusBadge value={r.paymentStatus} />,
        },
      ],
    },
    {
      key: "manifest",
      label: L("ໃບຂົນສົ່ງ", "Manifests"),
      needs: "companyId",
      load: (s) => getJson(`/api/transport-manifests?companyId=${s.companyId}`),
      cols: [
        { label: L("ເລກທີ", "No."), render: (r) => r.id },
        { label: L("ແຮ່ທາດ", "Mineral"), render: (r) => minLabel(r.mineral) },
        {
          label: L("ນ້ຳໜັກ", "Weight"),
          render: (r) =>
            fmtQty(
              r.declared_weight ?? r.declaredWeight,
              unitLabel(r.unit ?? r.weightUnit, isLo),
            ),
        },
        {
          label: L("ອະນຸມັດ", "Approval"),
          render: (r) => (
            <StatusBadge value={r.approval_status ?? r.approvalStatus} />
          ),
        },
        {
          label: L("ສະຖານະ", "Status"),
          render: (r) => <StatusBadge value={r.status} />,
        },
        {
          label: L("ດ່ານກວດ", "Checkpoint"),
          render: (r) => <CompanyCheckpointStatus manifestId={r.id} compact />,
        },
      ],
    },
    {
      key: "ledger",
      label: L("ບັນຊີແຮ່ທາດ", "Ledger"),
      needs: "companyId",
      load: (s) =>
        getJson(`/api/mineral-ledger?companyId=${s.companyId}&limit=200`),
      cols: [
        {
          label: L("ແຮ່ທາດ", "Mineral"),
          render: (r) => minLabel(r.mineral_type ?? r.mineralType),
        },
        {
          label: L("ເຂົ້າ", "In"),
          render: (r) => fmtQty(r.qty_in ?? r.qtyIn, unitLabel(r.unit, isLo)),
        },
        {
          label: L("ອອກ", "Out"),
          render: (r) => fmtQty(r.qty_out ?? r.qtyOut, unitLabel(r.unit, isLo)),
        },
        {
          label: L("ອ້າງອີງ", "Ref"),
          render: (r) => r.reference_type ?? r.referenceType ?? "—",
        },
        {
          label: L("ສະຖານະ", "Status"),
          render: (r) => <StatusBadge value={r.status} />,
        },
        {
          label: L("ວັນທີ", "Date"),
          render: (r) => fmtDate(r.occurred_at ?? r.occurredAt),
        },
      ],
    },
    {
      key: "trip-monitoring",
      label: L("ຕິດຕາມຂົນສົ່ງ", "Trip monitor"),
      needs: "auth",
      load: async () => {
        const [inTransit, incidents] = await Promise.all([
          fetchCompanyInTransitMonitoring(),
          fetchCompanyMonitoringIncidents(),
        ]);
        return toCompanyTripMonitoringRows(inTransit, incidents);
      },
      cols: [
        {
          label: L("ສັນຍານ", "Signal"),
          render: (r) => (
            <TripAlertBadge status={r.status} incidentCount={r.incidentCount} />
          ),
        },
        {
          label: L("ແຫຼ່ງຂໍ້ມູນ", "Sources"),
          render: (r) => fmtNum(r.sourceCount),
        },
        {
          label: L("ແຈ້ງເຕືອນເປີດ", "Open alerts"),
          render: (r) => fmtNum(r.incidentCount),
        },
        {
          label: L("ອັບເດດ", "Updated"),
          render: (r) => fmtDate(r.generatedAt),
        },
      ],
    },
    {
      key: "mine-area-monitoring",
      label: L("ຕິດຕາມບໍ່ແຮ່", "Mine-area monitor"),
      needs: "auth",
      load: async () => {
        const projection = await fetchCompanyMineAreaMonitoring();
        return toCompanyMonitoringSourceRows(projection, "mine-area");
      },
      cols: [
        {
          label: L("ແຫຼ່ງຂໍ້ມູນ", "Source"),
          render: (r) => (
            <div>
              <div className="font-medium text-[#1e293b] dark:text-white">
                {String(r.sourceType ?? "—")}
              </div>
              <div className="text-xs text-[#94a3b8]">
                {r.deviceId || r.location || "—"}
              </div>
            </div>
          ),
        },
        {
          label: L("ຄວາມສົດ", "Freshness"),
          render: (r) => (
            <TripAlertBadge
              status={r.freshness}
              incidentCount={r.incidentCount}
            />
          ),
        },
        {
          label: L("ສະຖານະ live feed", "Live-feed state"),
          render: (r) => <StatusBadge value={r.liveFeedState} />,
        },
        {
          label: L("ອັບເດດ", "Updated"),
          render: (r) => fmtDate(r.lastObservedAt ?? r.generatedAt),
        },
        {
          label: L("ຄຳແນະນຳ", "Recommended action"),
          render: (r) => monitoringActionLabel(r, isLo),
        },
      ],
    },
    {
      key: "checkpoint-monitoring",
      label: L("ຕິດຕາມໜ້າດ່ານ", "Checkpoint monitor"),
      needs: "auth",
      load: async () => {
        const projection = await fetchCompanyCheckpointMonitoring();
        return toCompanyMonitoringSourceRows(projection, "checkpoint");
      },
      cols: [
        {
          label: L("ແຫຼ່ງຂໍ້ມູນ", "Source"),
          render: (r) => (
            <div>
              <div className="font-medium text-[#1e293b] dark:text-white">
                {String(r.sourceType ?? "—")}
              </div>
              <div className="text-xs text-[#94a3b8]">
                {r.location || r.deviceId || "—"}
              </div>
            </div>
          ),
        },
        {
          label: L("ຄວາມສົດ", "Freshness"),
          render: (r) => (
            <TripAlertBadge
              status={r.freshness}
              incidentCount={r.incidentCount}
            />
          ),
        },
        {
          label: L("ຫຼັກຖານຜ່ານດ່ານ", "Passage evidence"),
          render: (r) =>
            r.recentPassageCount
              ? L(`${r.recentPassageCount} ລາຍການ`, `${r.recentPassageCount} events`)
              : "—",
        },
        {
          label: L("ສະຖານະ live feed", "Live-feed state"),
          render: (r) => <StatusBadge value={r.liveFeedState} />,
        },
        {
          label: L("ຄຳແນະນຳ", "Recommended action"),
          render: (r) => monitoringActionLabel(r, isLo),
        },
      ],
    },
    {
      key: "stockyard",
      label: L("ສາງ", "Stockyards"),
      needs: "companyId",
      load: (s) => getJson(`/api/stockpiles?companyId=${s.companyId}`),
      cols: [
        { label: L("ຊື່ສາງ", "Name"), render: (r) => r.name || "—" },
        { label: L("ທີ່ຕັ້ງ", "Location"), render: (r) => r.location || "—" },
        {
          label: L("ຄວາມຈຸ (ໂຕນ)", "Capacity (t)"),
          render: (r) => fmtNum(r.capacityTons),
        },
        {
          label: L("ໂຊນ", "Zones"),
          render: (r) => (Array.isArray(r.zones) ? r.zones.length : "—"),
        },
      ],
    },
    {
      key: "licenses",
      label: L("ໃບອະນຸຍາດ", "Licenses"),
      needs: "companyId",
      load: (s) => getJson(`/api/licenses/by-company/${s.companyId}`),
      cols: [
        {
          label: L("ຫົວຂໍ້", "Title"),
          render: (r) => r.licenseTitle || r.licenseNo || r.id,
        },
        {
          label: L("ປະເພດ", "Type"),
          render: (r) => r.licenseType || r.type || "—",
        },
        {
          label: L("ສະຖານະ", "Status"),
          render: (r) => <StatusBadge value={r.status} />,
        },
        {
          label: L("ໝົດອາຍຸ", "Expires"),
          render: (r) => fmtDate(r.expiryDate),
        },
      ],
    },
    {
      key: "fees",
      label: L("ຄ່າສຳປະທານ", "Concession fees"),
      needs: "tin",
      load: (s) =>
        getJson(`/api/concession-fees?tin=${encodeURIComponent(s.tin || "")}`),
      cols: [
        { label: L("ງວດ", "Period"), render: (r) => r.payment_period || "—" },
        { label: "USD", render: (r) => fmtNum(r.contract_usd) },
        { label: "LAK", render: (r) => fmtNum(r.contract_lak) },
        { label: L("ແຂວງ", "Province"), render: (r) => r.province || "—" },
      ],
    },
  ];

  const active = tabs[tab];
  const ready = active.needs === "auth" ? true : active.needs === "tin" ? !!tin : companyId != null;

  const q = useQuery<any[]>({
    queryKey: ["company-tracking", active.key, companyId, companyName, tin],
    enabled: ready,
    queryFn: () => active.load({ companyId, companyName, tin }),
  });
  const rows = q.data ?? [];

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
              {isLo ? "ຕິດຕາມ" : "Tracking"}
            </span>
          </div>
          <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
            <ClipboardListIcon className="size-5 text-[#4f46e5]" />
            {isLo ? "ການຕິດຕາມເອກະສານ" : "Document Tracking"}
          </h1>
          <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5">
            {companyName ||
              (isLo
                ? "ສະຖານະເອກະສານທັງໝົດຂອງບໍລິສັດ (ອ່ານຢ່າງດຽວ)"
                : "Your company's full document chain (read-only)")}
          </p>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {tabs.map((t, i) => (
            <button
              key={t.key}
              onClick={() => setTab(i)}
              className={`shrink-0 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                i === tab
                  ? "bg-[#4f46e5] text-white"
                  : "bg-white dark:bg-[#1a1d2e] text-[#475569] dark:text-[#cbd5e1] border border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#c7d2fe]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <main className="px-4 sm:px-6 py-5 pb-10 space-y-5">
        <Card className="border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]">
          <CardContent className="p-4 sm:p-5">
            {!ready || q.isLoading ? (
              <div className="space-y-2">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : rows.length === 0 ? (
              <div className="text-center py-12">
                <InboxIcon className="size-10 text-[#cbd5e1] mx-auto mb-3" />
                <p className="text-sm text-[#94a3b8]">
                  {isLo ? "ຍັງບໍ່ມີຂໍ້ມູນ" : "No records yet"}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-[12px] text-[#94a3b8] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                      {active.cols.map((c, i) => (
                        <th
                          key={i}
                          className="py-2 px-3 font-medium first:pl-0 last:pr-0"
                        >
                          {c.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, ri) => (
                      <tr
                        key={r.id ?? r.transaction_id ?? ri}
                        className="border-b border-[#f1f5f9] dark:border-[#23293a] last:border-0"
                      >
                        {active.cols.map((c, ci) => (
                          <td
                            key={ci}
                            className="py-2.5 px-3 text-[#475569] dark:text-[#cbd5e1] first:pl-0 last:pr-0"
                          >
                            {c.render(r)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}

export default CompanyTrackingPage;
