// Vehicle license / registration renewal — transport-company page. Lists every
// document attached to the company's vehicles (from /api/company-vehicles, which
// already returns `documents[]`), flattened into rows with an expiry-status
// badge (reusing the machineryContracts helpers) and a "Renew" action that
// PATCHes a new expiry date. Backend already exists — this is frontend-only.
import { useQueryClient } from "@tanstack/react-query";
import { DataPage } from "@admin/components/DataPage";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { useLanguage } from "@admin/lib/useLanguage";
import { useToast } from "@admin/hooks/use-toast";
import {
  resolveMachineryContractStatus,
  getMachineryContractStatusLabel,
  getMachineryContractBadgeClass,
} from "@admin/lib/machineryContracts";

interface VehicleDoc {
  id: number;
  companyVehicleId: number;
  documentType: string;
  documentNumber: string | null;
  issuedDate: string | null;
  expiryDate: string | null;
  status: string | null;
  notes: string | null;
}
interface VehicleLicenseRow extends VehicleDoc {
  plate: string;
  vehicleId: number;
}

/** Default expiry = 1 year after the current expiry (or today). */
function suggestNextExpiry(current: string | null): string {
  const base = current ? new Date(current) : new Date();
  if (Number.isNaN(base.getTime())) base.setTime(Date.now());
  base.setFullYear(base.getFullYear() + 1);
  return base.toISOString().slice(0, 10);
}

export default function VehicleLicensesPage() {
  const { companyId, companyName } = useMyCompany();
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { toast } = useToast();
  const qc = useQueryClient();

  const endpoint = companyId
    ? `/api/company-vehicles?companyId=${companyId}`
    : `/api/company-vehicles?companyId=0`;

  const selectRows = (resp: unknown): VehicleLicenseRow[] => {
    const r = resp as { data?: unknown } | unknown[];
    const vehicles = (Array.isArray(r) ? r : ((r as any)?.data ?? [])) as any[];
    return vehicles.flatMap((v) =>
      (Array.isArray(v?.documents) ? v.documents : []).map((d: VehicleDoc) => ({
        ...d,
        plate: v.plateNumber || v.plate || v.licensePlate || `#${v.id}`,
        vehicleId: v.id,
      })),
    );
  };

  const renew = async (row: VehicleLicenseRow) => {
    if (!companyId) return;
    const next = window.prompt(
      isLo
        ? `ຕໍ່ອາຍຸ ${row.documentType} (${row.plate}) — ວັນໝົດອາຍຸໃໝ່ (YYYY-MM-DD):`
        : `Renew ${row.documentType} (${row.plate}) — new expiry date (YYYY-MM-DD):`,
      suggestNextExpiry(row.expiryDate),
    );
    if (!next) return;
    try {
      const res = await fetch(
        `/api/companies/${companyId}/vehicles/${row.vehicleId}/documents/${row.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ expiryDate: next, status: "active" }),
        },
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      toast({ title: isLo ? "ຕໍ່ອາຍຸສຳເລັດ" : "Renewed" });
      qc.invalidateQueries({ queryKey: [endpoint] });
    } catch (err) {
      toast({
        title: isLo ? "ຕໍ່ອາຍຸລົ້ມເຫຼວ" : "Renew failed",
        description: String(err),
        variant: "destructive",
      });
    }
  };

  const statusBadge = (row: VehicleLicenseRow) => {
    const st = resolveMachineryContractStatus({
      startDate: row.issuedDate || "",
      endDate: row.expiryDate || "",
      status: row.status,
    });
    return (
      <span
        className={`inline-block text-[11px] px-2 py-0.5 rounded-full border ${getMachineryContractBadgeClass(st)}`}
      >
        {getMachineryContractStatusLabel(st, isLo ? "lo" : "en")}
      </span>
    );
  };

  return (
    <DataPage<VehicleLicenseRow>
      title={isLo ? "ຕໍ່ອາຍຸໃບອະນຸຍາດລົດ" : "Vehicle Licenses"}
      subtitle={
        companyName ||
        (isLo ? "ໃບອະນຸຍາດ / ທະບຽນ ຍານພາຫະນະ" : "Vehicle licenses & registration")
      }
      endpoint={endpoint}
      selectRows={selectRows}
      emptyHint={
        isLo
          ? "ຍັງບໍ່ມີເອກະສານຍານພາຫະນະ"
          : "No vehicle documents yet"
      }
      columns={[
        { key: "plate", label: isLo ? "ປ້າຍທະບຽນ" : "Plate" },
        {
          key: "documentType",
          label: isLo ? "ປະເພດເອກະສານ" : "Document",
          render: (r) => r.documentType || "—",
        },
        {
          key: "documentNumber",
          label: isLo ? "ເລກທີ່" : "Number",
          render: (r) => r.documentNumber || "—",
        },
        {
          key: "expiryDate",
          label: isLo ? "ວັນໝົດອາຍຸ" : "Expiry",
          render: (r) => r.expiryDate || "—",
        },
        {
          key: "status",
          label: isLo ? "ສະຖານະ" : "Status",
          render: statusBadge,
        },
        {
          key: "renew",
          label: "",
          render: (r) => (
            <button
              onClick={() => renew(r)}
              className="text-[12px] px-2.5 py-1 rounded-lg bg-[#4f46e5] text-white hover:bg-[#4338ca]"
            >
              {isLo ? "ຕໍ່ອາຍຸ" : "Renew"}
            </button>
          ),
        },
      ]}
    />
  );
}
