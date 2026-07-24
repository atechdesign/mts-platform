import { DataPage } from "@admin/components/DataPage";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";

interface Calculation {
  id: string;
  documentNumber?: string;
  company?: string;
  companyTin?: string;
  mineral?: string;
  quantity?: string;
  totalValue?: string;
  grandTotalNumeric?: number;
  status?: string;
  statusLabel?: string;
  dueDate?: string;
  createdAt?: string;
}

function CalculationDocumentPage() {
  const { companyId, companyName } = useMyCompany();
  const endpoint = companyId
    ? `/api/calculations?companyId=${companyId}`
    : "/api/calculations";

  return (
    <DataPage<Calculation>
      title="Calculation Documents"
      subtitle={companyName || "ເອກະສານໃບຄຳນວນຄ່າຊັບພະຍາກອນ"}
      endpoint={endpoint}
      columns={[
        { key: "id", label: "ID", className: "font-mono text-xs" },
        { key: "documentNumber", label: "ເລກໃບຄຳນວນ", className: "font-mono text-xs" },
        { key: "company", label: "ບໍລິສັດ" },
        { key: "mineral", label: "ແຮ່" },
        { key: "quantity", label: "ປະລິມານ" },
        { key: "totalValue", label: "ມູນຄ່າ" },
        {
          key: "status",
          label: "ສະຖານະ",
          render: (r) => (
            <span className="inline-flex px-2 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-700">
              {r.statusLabel ?? r.status ?? "—"}
            </span>
          ),
        },
      ]}
    />
  );
}

export { CalculationDocumentPage };
