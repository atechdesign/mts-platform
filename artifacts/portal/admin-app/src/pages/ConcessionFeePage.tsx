import { DataPage } from "@admin/components/DataPage";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";

interface ConcessionFee {
  id: number;
  tin?: string;
  companyName?: string;
  feeType?: string;
  amount?: string;
  paymentDate?: string;
  status?: string;
}

import { ConcessionFeePage as ConcessionFeePageGov } from "./ConcessionFeePageGov";
import { isCompanyView } from "@admin/lib/activeRole";

function ConcessionFeePage() {
  if (!isCompanyView()) return <ConcessionFeePageGov />;
  const { companyId, tin, companyName } = useMyCompany();
  const params = new URLSearchParams();
  if (companyId) params.set("companyId", String(companyId));
  if (tin) params.set("tin", tin);
  const endpoint = params.toString()
    ? `/api/concession-fees?${params.toString()}`
    : "/api/concession-fees";

  return (
    <DataPage<ConcessionFee>
      title="Concession Fees"
      subtitle={companyName || "ຄ່າທຳນຽມສຳປະທານຂອງບໍລິສັດ"}
      endpoint={endpoint}
      columns={[
        { key: "id", label: "ID" },
        { key: "tin", label: "TIN", className: "font-mono text-xs" },
        { key: "companyName", label: "ບໍລິສັດ" },
        { key: "feeType", label: "ປະເພດ" },
        {
          key: "amount",
          label: "ມູນຄ່າ",
          className: "text-right tabular-nums",
          render: (r) => (r.amount ? Number(r.amount).toLocaleString() : "—"),
        },
        { key: "paymentDate", label: "ວັນທີຊຳລະ" },
      ]}
    />
  );
}

export { ConcessionFeePage };
