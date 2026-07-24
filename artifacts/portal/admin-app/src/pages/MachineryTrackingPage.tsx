import { useMemo, useState, type ReactNode } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { DataPage, type DataColumn } from "@admin/components/DataPage";
import { Button } from "@admin/components/ui/button";
import { Input } from "@admin/components/ui/input";
import { Label } from "@admin/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@admin/components/ui/dialog";
import { useToast } from "@admin/hooks/use-toast";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { useLanguage } from "@admin/lib/useLanguage";
import { isCompanyView } from "@admin/lib/activeRole";
import { localizeStatus } from "@admin/lib/statusLabels";

// Fleet Management = the company's transport VEHICLES (trucks/fleet), sourced
// from /api/companies/:id/vehicles. This is deliberately distinct from
// /heavy-machinery (mining equipment, /api/company-machineries) — the two used
// to point at the same endpoint, which made this page a redundant stub.
//
// This page owns the full CRUD loop against the company's OWN fleet. The
// backend (companies.ts) enforces that a company user may only touch its own
// company's vehicles (403 otherwise), so every mutation uses the caller's own
// companyId from useMyCompany() — never a URL-supplied id. Field names mirror
// normalizeCompanyVehicleInput() in mts-api-v3/src/lib/company-vehicle-input.ts
// (category = vehicle type, driver = driver name).
interface Vehicle {
  id: number;
  companyId?: number;
  category?: string;
  name?: string;
  brand?: string;
  model?: string;
  plateNumber?: string;
  registrationNumber?: string;
  capacity?: string;
  maxWeightTon?: string | number | null;
  driver?: string;
  driverPhone?: string;
  driverLicense?: string;
  gpsEnabled?: boolean;
  status?: string;
  nextInspection?: string;
  updatedAt?: string;
}

interface VehicleForm {
  plateNumber: string;
  category: string;
  brand: string;
  model: string;
  name: string;
  maxWeightTon: string;
  capacity: string;
  driver: string;
  driverPhone: string;
  driverLicense: string;
  status: string;
  nextInspection: string;
  gpsEnabled: boolean;
}

const EMPTY_FORM: VehicleForm = {
  plateNumber: "",
  category: "truck",
  brand: "",
  model: "",
  name: "",
  maxWeightTon: "",
  capacity: "",
  driver: "",
  driverPhone: "",
  driverLicense: "",
  status: "active",
  nextInspection: "",
  gpsEnabled: false,
};

const CATEGORY_OPTIONS = [
  { value: "truck", lo: "ລົດບັນທຸກ", en: "Truck" },
  { value: "pickup", lo: "ລົດກະບະ", en: "Pickup" },
  { value: "trailer", lo: "ລົດພ່ວງ", en: "Trailer" },
  { value: "van", lo: "ລົດຕູ້", en: "Van" },
  { value: "other", lo: "ອື່ນໆ", en: "Other" },
];

const STATUS_OPTIONS = [
  { value: "active", lo: "ໃຊ້ງານ", en: "Active" },
  { value: "inactive", lo: "ບໍ່ໃຊ້ງານ", en: "Inactive" },
  { value: "maintenance", lo: "ບຳລຸງຮັກສາ", en: "Maintenance" },
];

const SELECT_CLASS =
  "flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Unexpected error";
}

async function readError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string; error?: string };
    return body?.message || body?.error || `HTTP ${res.status}`;
  } catch {
    return `HTTP ${res.status}`;
  }
}

function toFormFromRow(row: Vehicle): VehicleForm {
  return {
    plateNumber: row.plateNumber ?? row.registrationNumber ?? "",
    category: row.category ?? "truck",
    brand: row.brand ?? "",
    model: row.model ?? "",
    name: row.name ?? "",
    maxWeightTon: row.maxWeightTon != null ? String(row.maxWeightTon) : "",
    capacity: row.capacity ?? "",
    driver: row.driver ?? "",
    driverPhone: row.driverPhone ?? "",
    driverLicense: row.driverLicense ?? "",
    status: row.status ?? "active",
    nextInspection: (row.nextInspection ?? "").slice(0, 10),
    gpsEnabled: Boolean(row.gpsEnabled),
  };
}

function buildPayload(form: VehicleForm) {
  return {
    plateNumber: form.plateNumber.trim() || null,
    category: form.category.trim() || "truck",
    brand: form.brand.trim() || null,
    model: form.model.trim() || null,
    name: form.name.trim() || null,
    maxWeightTon: form.maxWeightTon.trim() || null,
    capacity: form.capacity.trim() || null,
    driver: form.driver.trim() || null,
    driverPhone: form.driverPhone.trim() || null,
    driverLicense: form.driverLicense.trim() || null,
    status: form.status || "active",
    nextInspection: form.nextInspection || null,
    gpsEnabled: form.gpsEnabled,
  };
}

function Field({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className ?? ""}`}>
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function MachineryTrackingPage() {
  const { companyId, companyName } = useMyCompany();
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Mutations require the caller's OWN company id; gov / super-admin accounts
  // (companyId null, not a company view) get the read-only list.
  const canEdit = isCompanyView() && companyId != null;

  const endpoint = companyId
    ? `/api/companies/${companyId}/vehicles`
    : "/api/companies/0/vehicles";

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [form, setForm] = useState<VehicleForm>(EMPTY_FORM);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: [endpoint] });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  };

  const openEdit = (row: Vehicle) => {
    setEditing(row);
    setForm(toFormFromRow(row));
    setDialogOpen(true);
  };

  const categoryOptions = useMemo(() => {
    const base = CATEGORY_OPTIONS.map((o) => ({ ...o }));
    if (form.category && !base.some((o) => o.value === form.category)) {
      base.unshift({ value: form.category, lo: form.category, en: form.category });
    }
    return base;
  }, [form.category]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (companyId == null) {
        throw new Error(isLo ? "ບໍ່ພົບຂໍ້ມູນບໍລິສັດ" : "Company not resolved");
      }
      if (!form.plateNumber.trim()) {
        throw new Error(
          isLo ? "ກະລຸນາປ້ອນປ້າຍທະບຽນ" : "Please enter a plate number",
        );
      }
      const url = editing
        ? `/api/companies/${companyId}/vehicles/${editing.id}`
        : `/api/companies/${companyId}/vehicles`;
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(form)),
      });
      if (!res.ok) throw new Error(await readError(res));
      return res.json();
    },
    onSuccess: async () => {
      const wasEditing = Boolean(editing);
      setDialogOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
      await invalidate();
      toast({
        variant: "success",
        title: wasEditing
          ? isLo
            ? "ບັນທຶກການແກ້ໄຂຍານພາຫະນະແລ້ວ"
            : "Vehicle updated"
          : isLo
            ? "ເພີ່ມຍານພາຫະນະແລ້ວ"
            : "Vehicle added",
      });
    },
    onError: (err) =>
      toast({
        variant: "destructive",
        title: isLo ? "ບັນທຶກບໍ່ສຳເລັດ" : "Save failed",
        description: getErrorMessage(err),
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (row: Vehicle) => {
      if (companyId == null) {
        throw new Error(isLo ? "ບໍ່ພົບຂໍ້ມູນບໍລິສັດ" : "Company not resolved");
      }
      const res = await fetch(
        `/api/companies/${companyId}/vehicles/${row.id}`,
        { method: "DELETE", credentials: "include" },
      );
      if (!res.ok && res.status !== 204) throw new Error(await readError(res));
    },
    onSuccess: async () => {
      await invalidate();
      toast({
        variant: "success",
        title: isLo ? "ລຶບຍານພາຫະນະແລ້ວ" : "Vehicle deleted",
      });
    },
    onError: (err) =>
      toast({
        variant: "destructive",
        title: isLo ? "ລຶບບໍ່ສຳເລັດ" : "Delete failed",
        description: getErrorMessage(err),
      }),
  });

  const handleDelete = (row: Vehicle) => {
    const plate = row.plateNumber || row.registrationNumber || `#${row.id}`;
    const ok = window.confirm(
      isLo
        ? `ຢືນຢັນການລຶບຍານພາຫະນະ ${plate}?`
        : `Delete vehicle ${plate}?`,
    );
    if (ok) deleteMutation.mutate(row);
  };

  const columns: DataColumn<Vehicle>[] = [
    {
      key: "plateNumber",
      label: "ປ້າຍທະບຽນ",
      className: "font-mono text-xs",
      render: (r) => r.plateNumber || r.registrationNumber || "—",
    },
    { key: "category", label: "ປະເພດ" },
    {
      key: "name",
      label: "ຊື່/ຍີ່ຫໍ້",
      render: (r) =>
        [r.name, r.brand, r.model].filter(Boolean).join(" ") || "—",
    },
    {
      key: "capacity",
      label: "ຄວາມຈຸ",
      render: (r) =>
        r.capacity ?? (r.maxWeightTon != null ? `${r.maxWeightTon} T` : "—"),
    },
    { key: "driver", label: "ຄົນຂັບ", render: (r) => r.driver ?? "—" },
    {
      key: "nextInspection",
      label: "ກວດຄັ້ງຕໍ່ໄປ",
      render: (r) => r.nextInspection ?? "—",
    },
    {
      key: "status",
      label: "ສະຖານະ",
      render: (r) => (
        <span className="inline-flex px-2 py-0.5 rounded-full text-xs bg-[#eef2ff] text-[#4f46e5]">
          {localizeStatus(r.status, isLo)}
        </span>
      ),
    },
  ];

  if (canEdit) {
    columns.push({
      key: "actions",
      label: isLo ? "ຈັດການ" : "Actions",
      className: "text-right",
      render: (r) => (
        <div className="flex justify-end gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => openEdit(r)}
          >
            <PencilIcon className="h-3.5 w-3.5" />
            {isLo ? "ແກ້ໄຂ" : "Edit"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outlineDanger"
            onClick={() => handleDelete(r)}
            disabled={deleteMutation.isPending}
          >
            <Trash2Icon className="h-3.5 w-3.5" />
            {isLo ? "ລຶບ" : "Delete"}
          </Button>
        </div>
      ),
    });
  }

  const toolbar = canEdit ? (
    <Button type="button" onClick={openCreate} className="gap-2">
      <PlusIcon className="h-4 w-4" />
      {isLo ? "ເພີ່ມຍານພາຫະນະ" : "Add vehicle"}
    </Button>
  ) : undefined;

  return (
    <>
      <DataPage<Vehicle>
        title="Fleet Management"
        subtitle={companyName || "ຄຸ້ມຄອງຍານພາຫະນະ ແລະ ກອງລົດຂອງບໍລິສັດ"}
        endpoint={endpoint}
        columns={columns}
        toolbar={toolbar}
        emptyHint={
          canEdit
            ? isLo
              ? 'ກົດ "ເພີ່ມຍານພາຫະນະ" ເພື່ອເພີ່ມລົດຄັນທຳອິດເຂົ້າກອງລົດ'
              : 'Click "Add vehicle" to register your first fleet vehicle'
            : undefined
        }
      />

      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!saveMutation.isPending) setDialogOpen(open);
        }}
      >
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              saveMutation.mutate();
            }}
          >
            <DialogHeader>
              <DialogTitle>
                {editing
                  ? isLo
                    ? "ແກ້ໄຂຍານພາຫະນະ"
                    : "Edit vehicle"
                  : isLo
                    ? "ເພີ່ມຍານພາຫະນະ"
                    : "Add vehicle"}
              </DialogTitle>
              <DialogDescription>
                {isLo
                  ? "ຂໍ້ມູນຈະຖືກບັນທຶກເຂົ້າກອງລົດຂອງບໍລິສັດທ່ານ"
                  : "This vehicle is saved to your company's fleet."}
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-4 py-4 sm:grid-cols-2">
              <Field label={isLo ? "ປ້າຍທະບຽນ *" : "Plate number *"}>
                <Input
                  value={form.plateNumber}
                  onChange={(e) =>
                    setForm({ ...form, plateNumber: e.target.value })
                  }
                  placeholder={isLo ? "ຕ. 1234" : "e.g. AB-1234"}
                />
              </Field>
              <Field label={isLo ? "ປະເພດ" : "Type"}>
                <select
                  className={SELECT_CLASS}
                  value={form.category}
                  onChange={(e) =>
                    setForm({ ...form, category: e.target.value })
                  }
                >
                  {categoryOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {isLo ? o.lo : o.en}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label={isLo ? "ຍີ່ຫໍ້" : "Brand"}>
                <Input
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                />
              </Field>
              <Field label={isLo ? "ລຸ້ນ" : "Model"}>
                <Input
                  value={form.model}
                  onChange={(e) => setForm({ ...form, model: e.target.value })}
                />
              </Field>

              <Field
                label={isLo ? "ຊື່ຍານພາຫະນະ" : "Vehicle name"}
                className="sm:col-span-2"
              >
                <Input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={
                    isLo ? "ຊື່ຫຼືປ້າຍກຳກັບພາຍໃນ (ບໍ່ບັງຄັບ)" : "Optional internal label"
                  }
                />
              </Field>

              <Field label={isLo ? "ນ້ຳໜັກສູງສຸດ (ໂຕນ)" : "Max weight (tons)"}>
                <Input
                  value={form.maxWeightTon}
                  inputMode="decimal"
                  onChange={(e) =>
                    setForm({ ...form, maxWeightTon: e.target.value })
                  }
                />
              </Field>
              <Field label={isLo ? "ຄວາມຈຸ" : "Capacity"}>
                <Input
                  value={form.capacity}
                  onChange={(e) =>
                    setForm({ ...form, capacity: e.target.value })
                  }
                />
              </Field>

              <Field label={isLo ? "ຄົນຂັບ" : "Driver name"}>
                <Input
                  value={form.driver}
                  onChange={(e) => setForm({ ...form, driver: e.target.value })}
                />
              </Field>
              <Field label={isLo ? "ເບີໂທຄົນຂັບ" : "Driver phone"}>
                <Input
                  value={form.driverPhone}
                  inputMode="tel"
                  onChange={(e) =>
                    setForm({ ...form, driverPhone: e.target.value })
                  }
                />
              </Field>

              <Field label={isLo ? "ໃບຂັບຂີ່" : "Driver license"}>
                <Input
                  value={form.driverLicense}
                  onChange={(e) =>
                    setForm({ ...form, driverLicense: e.target.value })
                  }
                />
              </Field>
              <Field label={isLo ? "ສະຖານະ" : "Status"}>
                <select
                  className={SELECT_CLASS}
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                >
                  {STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {isLo ? o.lo : o.en}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label={isLo ? "ກວດຄັ້ງຕໍ່ໄປ" : "Next inspection"}>
                <Input
                  type="date"
                  value={form.nextInspection}
                  onChange={(e) =>
                    setForm({ ...form, nextInspection: e.target.value })
                  }
                />
              </Field>
              <label className="flex items-center gap-2 self-end pb-2 text-sm text-[#1e293b] dark:text-slate-200">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-input"
                  checked={form.gpsEnabled}
                  onChange={(e) =>
                    setForm({ ...form, gpsEnabled: e.target.checked })
                  }
                />
                {isLo ? "ເປີດໃຊ້ GPS" : "GPS enabled"}
              </label>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saveMutation.isPending}
              >
                {isLo ? "ຍົກເລີກ" : "Cancel"}
              </Button>
              <Button type="submit" disabled={saveMutation.isPending}>
                {saveMutation.isPending
                  ? isLo
                    ? "ກຳລັງບັນທຶກ..."
                    : "Saving..."
                  : editing
                    ? isLo
                      ? "ບັນທຶກ"
                      : "Save changes"
                    : isLo
                      ? "ເພີ່ມ"
                      : "Add vehicle"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export { MachineryTrackingPage };
