// EmployeeFormModal — create / edit a single hr_employees row.
// Shared by /labor-management and the ?tab=labor section on
// /company-management/:id. Foreign-worker fields (passport / visa /
// work permit) appear only when category === "foreign".

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { NumberInput } from "@/components/NumberInput";
import { UserIcon, GlobeIcon, BuildingIcon, XIcon } from "lucide-react";

const inputCls =
  "w-full h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15";
const numericInputCls =
  "w-full h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-right tabular-nums text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15";

const CURRENCY_OPTIONS = ["LAK", "USD", "THB", "CNY"];
const STATUS_OPTIONS = ["Active", "On Leave", "Terminated"];
const VERIFY_OPTIONS = ["pending", "verified"];

export interface EmployeeFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When set → edit mode. Modal will fetch the row + prefill. */
  employeeId?: number | null;
  /** When set → force this companyId on the new record (skips picker). */
  lockedCompanyId?: number | null;
  lockedCompanyName?: string;
}

interface EmployeeForm {
  empCode: string;
  firstName: string;
  lastName: string;
  companyId: number | null;
  department: string;
  position: string;
  nationality: string;
  category: "lao" | "foreign";
  subType: string;
  role: string;
  status: string;
  joinedAt: string;
  salaryAmount: string;
  currency: string;
  verifyStatus: string;
  // Foreign-worker
  passportNo: string;
  visaType: string;
  visaExpiry: string;
  workPermitNo: string;
  workPermitExpiry: string;
}

const EMPTY: EmployeeForm = {
  empCode: "",
  firstName: "",
  lastName: "",
  companyId: null,
  department: "",
  position: "",
  nationality: "Lao",
  category: "lao",
  subType: "",
  role: "",
  status: "Active",
  joinedAt: "",
  salaryAmount: "",
  currency: "LAK",
  verifyStatus: "pending",
  passportNo: "",
  visaType: "",
  visaExpiry: "",
  workPermitNo: "",
  workPermitExpiry: "",
};

export function EmployeeFormModal({
  open,
  onOpenChange,
  employeeId,
  lockedCompanyId,
  lockedCompanyName,
}: EmployeeFormModalProps) {
  const isEdit = !!employeeId;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [form, setForm] = useState<EmployeeForm>(EMPTY);

  // Companies for picker
  const { data: companies = [] } = useQuery<any[]>({
    queryKey: ["/api/companies", "employee-form"],
    queryFn: async () => {
      // Full company list as a bare array (cached); `?pageSize=500` would be
      // clamped to 100 by the API and drop most companies.
      const res = await fetch("/api/companies", {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
    },
    enabled: open && !lockedCompanyId,
  });
  const companyOptions = useMemo(
    () =>
      companies.map((c: any) => ({
        value: String(c.id),
        label: c.nameLao || c.companyName || `#${c.id}`,
      })),
    [companies],
  );

  // Prefill on edit
  const { data: editTarget } = useQuery<any>({
    queryKey: ["/api/hr/employees", employeeId],
    queryFn: async () => {
      if (!employeeId) return null;
      const res = await fetch(`/api/hr/employees/${employeeId}`, {
        credentials: "include",
      });
      if (!res.ok) return null;
      const json = await res.json();
      return json?.data || null;
    },
    enabled: open && !!employeeId,
  });

  // Reset / prefill when modal opens
  useEffect(() => {
    if (!open) return;
    if (isEdit && editTarget) {
      const e = editTarget;
      setForm({
        empCode: e.emp_code || e.empCode || "",
        firstName: e.first_name || e.firstName || "",
        lastName: e.last_name || e.lastName || "",
        companyId: e.company_id || e.companyId || lockedCompanyId || null,
        department: e.department || "",
        position: e.position || "",
        nationality: e.nationality || "Lao",
        category: (e.category as any) || "lao",
        subType: e.sub_type || e.subType || "",
        role: e.role || "",
        status: e.status || "Active",
        joinedAt: e.joined_at
          ? String(e.joined_at).slice(0, 10)
          : e.joinedAt
            ? String(e.joinedAt).slice(0, 10)
            : "",
        salaryAmount:
          e.salary_amount != null
            ? String(e.salary_amount)
            : e.salaryAmount != null
              ? String(e.salaryAmount)
              : "",
        currency: e.currency || "LAK",
        verifyStatus: e.verify_status || e.verifyStatus || "pending",
        passportNo: e.passport_no || e.passportNo || "",
        visaType: e.visa_type || e.visaType || "",
        visaExpiry: e.visa_expiry
          ? String(e.visa_expiry).slice(0, 10)
          : e.visaExpiry
            ? String(e.visaExpiry).slice(0, 10)
            : "",
        workPermitNo: e.work_permit_no || e.workPermitNo || "",
        workPermitExpiry: e.work_permit_expiry
          ? String(e.work_permit_expiry).slice(0, 10)
          : e.workPermitExpiry
            ? String(e.workPermitExpiry).slice(0, 10)
            : "",
      });
    } else if (!isEdit) {
      setForm({
        ...EMPTY,
        companyId: lockedCompanyId || null,
      });
    }
  }, [open, isEdit, editTarget, lockedCompanyId]);

  function patch<K extends keyof EmployeeForm>(key: K, value: EmployeeForm[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function validate(): string | null {
    if (!form.empCode.trim()) return "ກະລຸນາປ້ອນລະຫັດພະນັກງານ";
    if (!form.firstName.trim()) return "ກະລຸນາປ້ອນຊື່";
    if (!form.lastName.trim()) return "ກະລຸນາປ້ອນນາມສະກຸນ";
    if (!form.companyId) return "ກະລຸນາເລືອກບໍລິສັດ";
    if (form.category === "foreign") {
      if (form.visaExpiry && form.workPermitExpiry) {
        // Optional sanity check — both dates should be in the future-ish
      }
    }
    return null;
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: any = {
        empCode: form.empCode.trim(),
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        companyId: form.companyId,
        department: form.department.trim() || null,
        position: form.position.trim() || null,
        nationality: form.nationality.trim() || null,
        category: form.category,
        subType: form.subType.trim() || null,
        role: form.role.trim() || null,
        status: form.status,
        joinedAt: form.joinedAt || null,
        salaryAmount: form.salaryAmount ? Number(form.salaryAmount) : null,
        currency: form.currency,
        verifyStatus: form.verifyStatus,
      };
      if (form.category === "foreign") {
        payload.passportNo = form.passportNo.trim() || null;
        payload.visaType = form.visaType.trim() || null;
        payload.visaExpiry = form.visaExpiry || null;
        payload.workPermitNo = form.workPermitNo.trim() || null;
        payload.workPermitExpiry = form.workPermitExpiry || null;
      }
      const url = isEdit ? `/api/hr/employees/${employeeId}` : `/api/hr/employees`;
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j?.error || `${method} failed: ${res.status}`);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/hr/employees"] });
      queryClient.invalidateQueries({ queryKey: ["/api/hr/labor-management"] });
      toast({
        variant: "success" as any,
        title: isEdit ? "ແກ້ໄຂສຳເລັດ" : "ເພີ່ມພະນັກງານສຳເລັດ",
      });
      onOpenChange(false);
    },
    onError: (err: any) => {
      toast({
        title: "ບັນທຶກບໍ່ສຳເລັດ",
        description: err?.message || String(err),
        variant: "destructive" as any,
      });
    },
  });

  function handleSave() {
    const error = validate();
    if (error) {
      toast({ title: error, variant: "destructive" as any });
      return;
    }
    saveMutation.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl bg-white dark:bg-[#1a1d2e] rounded-2xl border-0 shadow-2xl p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
          <DialogTitle className="text-base font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
            <UserIcon className="size-4 text-[#4f46e5]" />
            {isEdit ? "ແກ້ໄຂພະນັກງານ" : "ເພີ່ມພະນັກງານໃໝ່"}
          </DialogTitle>
          {lockedCompanyName && (
            <p className="text-xs text-[#64748b] mt-0.5 flex items-center gap-1">
              <BuildingIcon className="size-3" /> {lockedCompanyName}
            </p>
          )}
        </DialogHeader>
        <div className="px-5 py-4 max-h-[70vh] overflow-y-auto space-y-5">
          {/* Category selector */}
          <div>
            <p className="text-xs font-semibold text-[#475569] mb-2">
              ປະເພດແຮງງານ <span className="text-red-500">*</span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(["lao", "foreign"] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => patch("category", cat)}
                  className={`h-12 rounded-xl border-2 text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
                    form.category === cat
                      ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]"
                      : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:border-[#cbd5e1]"
                  }`}
                >
                  {cat === "lao" ? (
                    <UserIcon className="size-4" />
                  ) : (
                    <GlobeIcon className="size-4" />
                  )}
                  {cat === "lao" ? "ແຮງງານລາວ" : "ແຮງງານຕ່າງປະເທດ"}
                </button>
              ))}
            </div>
          </div>

          {/* Basic info */}
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="ລະຫັດພະນັກງານ" required>
              <input
                className={inputCls}
                value={form.empCode}
                onChange={(e) => patch("empCode", e.target.value)}
                placeholder="EMP-001"
              />
            </Field>
            {!lockedCompanyId && (
              <Field label="ບໍລິສັດ" required>
                <SearchableDropdown
                  value={form.companyId != null ? String(form.companyId) : ""}
                  onChange={(v) => patch("companyId", v ? Number(v) : null)}
                  options={companyOptions}
                  placeholder="-- ເລືອກບໍລິສັດ --"
                />
              </Field>
            )}
            <Field label="ຊື່" required>
              <input
                className={inputCls}
                value={form.firstName}
                onChange={(e) => patch("firstName", e.target.value)}
              />
            </Field>
            <Field label="ນາມສະກຸນ" required>
              <input
                className={inputCls}
                value={form.lastName}
                onChange={(e) => patch("lastName", e.target.value)}
              />
            </Field>
            <Field label="ສັນຊາດ">
              <input
                className={inputCls}
                value={form.nationality}
                onChange={(e) => patch("nationality", e.target.value)}
                placeholder={form.category === "foreign" ? "Chinese" : "Lao"}
              />
            </Field>
            <Field label="ປະເພດຍ່ອຍ">
              <input
                className={inputCls}
                value={form.subType}
                onChange={(e) => patch("subType", e.target.value)}
                placeholder={form.category === "foreign" ? "Engineer" : "ຊ່າງ"}
              />
            </Field>
          </section>

          {/* Position section */}
          <section>
            <p className="text-xs font-semibold text-[#475569] mb-2">
              ຕຳແໜ່ງງານ
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="ແຜນກ">
                <input
                  className={inputCls}
                  value={form.department}
                  onChange={(e) => patch("department", e.target.value)}
                />
              </Field>
              <Field label="ຕຳແໜ່ງ">
                <input
                  className={inputCls}
                  value={form.position}
                  onChange={(e) => patch("position", e.target.value)}
                />
              </Field>
              <Field label="ບົດບາດໜ້າທີ່">
                <input
                  className={inputCls}
                  value={form.role}
                  onChange={(e) => patch("role", e.target.value)}
                />
              </Field>
              <Field label="ວັນທີເລີ່ມງານ">
                <input
                  type="date"
                  className={inputCls}
                  value={form.joinedAt}
                  onChange={(e) => patch("joinedAt", e.target.value)}
                />
              </Field>
            </div>
          </section>

          {/* Salary + status */}
          <section>
            <p className="text-xs font-semibold text-[#475569] mb-2">
              ເງິນເດືອນ ແລະ ສະຖານະ
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="ເງິນເດືອນ">
                <NumberInput
                  value={form.salaryAmount}
                  onChange={(v) => patch("salaryAmount", v)}
                  placeholder="0"
                  className={numericInputCls}
                />
              </Field>
              <Field label="ສະກຸນເງິນ">
                <select
                  value={form.currency}
                  onChange={(e) => patch("currency", e.target.value)}
                  className={inputCls}
                >
                  {CURRENCY_OPTIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="ສະຖານະພະນັກງານ">
                <select
                  value={form.status}
                  onChange={(e) => patch("status", e.target.value)}
                  className={inputCls}
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="ສະຖານະການຢືນຢັນ">
                <select
                  value={form.verifyStatus}
                  onChange={(e) => patch("verifyStatus", e.target.value)}
                  className={inputCls}
                >
                  {VERIFY_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v === "verified" ? "ຢືນຢັນແລ້ວ" : "ລໍຖ້າຢືນຢັນ"}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          </section>

          {/* Foreign worker conditional block */}
          {form.category === "foreign" && (
            <section className="rounded-xl border-2 border-[#fef3c7] bg-[#fffbeb] p-4">
              <p className="text-xs font-semibold text-[#b45309] mb-2 flex items-center gap-1">
                <GlobeIcon className="size-3.5" /> ຂໍ້ມູນແຮງງານຕ່າງປະເທດ
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Field label="ເລກໜັງສືຜ່ານແດນ">
                  <input
                    className={inputCls}
                    value={form.passportNo}
                    onChange={(e) => patch("passportNo", e.target.value)}
                  />
                </Field>
                <Field label="ປະເພດວີຊາ">
                  <input
                    className={inputCls}
                    value={form.visaType}
                    onChange={(e) => patch("visaType", e.target.value)}
                    placeholder="B1, B2, ..."
                  />
                </Field>
                <Field label="ວີຊາໝົດອາຍຸ">
                  <input
                    type="date"
                    className={inputCls}
                    value={form.visaExpiry}
                    onChange={(e) => patch("visaExpiry", e.target.value)}
                  />
                </Field>
                <Field label="ເລກໃບອະນຸຍາດເຮັດວຽກ">
                  <input
                    className={inputCls}
                    value={form.workPermitNo}
                    onChange={(e) => patch("workPermitNo", e.target.value)}
                  />
                </Field>
                <Field label="ໃບອະນຸຍາດໝົດອາຍຸ">
                  <input
                    type="date"
                    className={inputCls}
                    value={form.workPermitExpiry}
                    onChange={(e) =>
                      patch("workPermitExpiry", e.target.value)
                    }
                  />
                </Field>
              </div>
            </section>
          )}
        </div>
        <div className="flex justify-end gap-2 px-5 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a]">
          <button
            onClick={() => onOpenChange(false)}
            className="h-10 px-5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#64748b] hover:bg-white dark:bg-[#1a1d2e]"
          >
            <XIcon className="size-4 inline mr-1" />
            ຍົກເລີກ
          </button>
          <button
            onClick={handleSave}
            disabled={saveMutation.isPending}
            className="h-10 px-6 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-50 text-white text-sm font-bold"
          >
            {saveMutation.isPending
              ? "ກຳລັງບັນທຶກ..."
              : isEdit
                ? "ບັນທຶກການແກ້ໄຂ"
                : "ສ້າງພະນັກງານ"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[#475569] mb-1">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </label>
      {children}
    </div>
  );
}
