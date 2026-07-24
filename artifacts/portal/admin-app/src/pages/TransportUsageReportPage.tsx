// Vehicle usage report — trips + tonnage hauled per vehicle over a date range.
// Read-only aggregation from /api/transport-usage-report (company-scoped).
import { useState } from "react";
import { DataPage } from "@admin/components/DataPage";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { useLanguage } from "@admin/lib/useLanguage";

interface UsageRow {
  vehicle_id: number;
  plate: string | null;
  max_weight_ton: number | null;
  trip_count: number;
  total_tonnage: number;
  active_days: number;
}

const fmt = (n: number | string | null | undefined) => {
  const x = Number(typeof n === "string" ? n.replace(/,/g, "") : n);
  return n != null && n !== "" && Number.isFinite(x)
    ? x.toLocaleString(undefined, { maximumFractionDigits: 2 })
    : "—";
};

export default function TransportUsageReportPage() {
  const { companyId, companyName } = useMyCompany();
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const params = new URLSearchParams();
  params.set("companyId", String(companyId ?? 0));
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const endpoint = `/api/transport-usage-report?${params.toString()}`;

  const selectRows = (resp: unknown): UsageRow[] => {
    const r = resp as { data?: UsageRow[] } | UsageRow[];
    return Array.isArray(r) ? r : (r?.data ?? []);
  };

  const dateInput =
    "h-9 px-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[13px]";

  return (
    <DataPage<UsageRow>
      title={isLo ? "ລາຍງານການໃຊ້ລົດ" : "Vehicle Usage Report"}
      subtitle={
        companyName ||
        (isLo ? "ຖ້ຽວ ແລະ ນ້ຳໜັກຂົນຕໍ່ຄັນ" : "Trips & tonnage per vehicle")
      }
      endpoint={endpoint}
      selectRows={selectRows}
      emptyHint={isLo ? "ຍັງບໍ່ມີຂໍ້ມູນ" : "No data"}
      toolbar={
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[12.5px] text-[#64748b]">
            {isLo ? "ຊ່ວງວັນທີ:" : "Date range:"}
          </span>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className={dateInput}
          />
          <span className="text-[#94a3b8]">–</span>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className={dateInput}
          />
        </div>
      }
      columns={[
        { key: "plate", label: isLo ? "ປ້າຍທະບຽນ" : "Plate", render: (r) => r.plate || "—" },
        {
          key: "trip_count",
          label: isLo ? "ຈຳນວນຖ້ຽວ" : "Trips",
          render: (r) => fmt(r.trip_count),
        },
        {
          key: "total_tonnage",
          label: isLo ? "ນ້ຳໜັກລວມ (ໂຕນ)" : "Total tonnage",
          render: (r) => fmt(r.total_tonnage),
        },
        {
          key: "active_days",
          label: isLo ? "ວັນທີ່ໃຊ້ງານ" : "Active days",
          render: (r) => fmt(r.active_days),
        },
        {
          key: "max_weight_ton",
          label: isLo ? "ພິກັດ (ໂຕນ)" : "Capacity (t)",
          render: (r) => fmt(r.max_weight_ton),
        },
      ]}
    />
  );
}
