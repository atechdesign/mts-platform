import { DataPage } from "@admin/components/DataPage";
import { formatNumber } from "@admin/lib/utils";

interface WeighRecord {
  id: number;
  gateCode?: string;
  plate?: string;
  permitNo?: string;
  mineral?: string;
  grossKg?: string | number;
  tareKg?: string | number;
  netKg?: string | number;
  scannedAt?: string;
}

function WeighbridgeIntegrationPage() {
  return (
    <DataPage<WeighRecord>
      title="Weighbridge"
      subtitle="ບັນທຶກນ້ຳໜັກລົດບັນທຸກແຮ່ທີ່ດ່ານກວດ"
      endpoint="/api/weighbridge/records"
      columns={[
        { key: "id", label: "ID" },
        { key: "gateCode", label: "ດ່ານ", className: "font-mono text-xs" },
        { key: "plate", label: "ປ້າຍລົດ" },
        { key: "permitNo", label: "Permit", className: "font-mono text-xs" },
        { key: "mineral", label: "ແຮ່" },
        {
          key: "grossKg",
          label: "Gross (kg)",
          className: "text-right tabular-nums",
          render: (r) => formatNumber(r.grossKg),
        },
        {
          key: "tareKg",
          label: "Tare (kg)",
          className: "text-right tabular-nums",
          render: (r) => formatNumber(r.tareKg),
        },
        {
          key: "netKg",
          label: "Net (kg)",
          className: "text-right tabular-nums font-semibold",
          render: (r) => formatNumber(r.netKg),
        },
        {
          key: "scannedAt",
          label: "ເວລາ",
          render: (r) => (r.scannedAt ? new Date(r.scannedAt).toLocaleString() : "—"),
        },
      ]}
    />
  );
}

export { WeighbridgeIntegrationPage };
