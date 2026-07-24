// CreateEmployeeForm — full-page route /labor-management/create and
// /labor-management/edit/:id. Same field set as EmployeeFormModal (which
// is kept for the embedded company-detail tab) but presented as a
// dedicated page so users have more space for the foreign-worker block
// + section navigation.

import { useEffect, useMemo, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeftIcon,
  SaveIcon,
  XIcon,
  UserIcon,
  GlobeIcon,
  BuildingIcon,
  ClipboardListIcon,
  DollarSignIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/lib/useLanguage";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { NumberInput } from "@/components/NumberInput";

const inputCls =
  "w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15";
const numericInputCls =
  "w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-right tabular-nums text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15";

const CURRENCY_OPTIONS = ["LAK", "USD", "THB", "CNY"];
const STATUS_OPTIONS = ["Active", "On Leave", "Terminated"];
const VERIFY_OPTIONS = ["pending", "verified"];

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

export function CreateEmployeeForm() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  const [isEditRoute, editParams] = useRoute<{ id: string }>(
    "/labor-management/edit/:id",
  );
  const editId =
    isEditRoute && editParams?.id ? Number(editParams.id) : null;
  const isEdit = !!editId;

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
    queryKey: ["/api/hr/employees", editId],
    queryFn: async () => {
      if (!editId) return null;
      const res = await fetch(`/api/hr/employees/${editId}`, {
        credentials: "include",
      });
      if (!res.ok) return null;
      const json = await res.json();
      return json?.data || null;
    },
    enabled: !!editId,
  });

  useEffect(() => {
    if (!isEdit || !editTarget) return;
    const e = editTarget;
    setForm({
      empCode: e.emp_code || e.empCode || "",
      firstName: e.first_name || e.firstName || "",
      lastName: e.last_name || e.lastName || "",
      companyId: e.company_id || e.companyId || null,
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
  }, [isEdit, editTarget]);

  function patch<K extends keyof EmployeeForm>(key: K, value: EmployeeForm[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function validate(): string | null {
    if (!form.empCode.trim()) return "ກະລຸນາປ້ອນລະຫັດພະນັກງານ";
    if (!form.firstName.trim()) return "ກະລຸນາປ້ອນຊື່";
    if (!form.lastName.trim()) return "ກະລຸນາປ້ອນນາມສະກຸນ";
    if (!form.companyId) return "ກະລຸນາເລືອກບໍລິສັດ";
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
      const url = isEdit
        ? `/api/hr/employees/${editId}`
        : `/api/hr/employees`;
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
      queryClient.invalidateQueries({
        queryKey: ["/api/hr/labor-management"],
      });
      toast({
        variant: "success" as any,
        title: isEdit ? "ແກ້ໄຂສຳເລັດ" : "ເພີ່ມພະນັກງານສຳເລັດ",
      });
      navigate("/labor-management");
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

  const headerTitle = isEdit
    ? isLo
      ? "ແກ້ໄຂພະນັກງານ"
      : "Edit Employee"
    : isLo
      ? "ເພີ່ມພະນັກງານໃໝ່"
      : "Add New Employee";

  return (
    <div className="pt-[64px] flex-1 bg-[#f8faff] min-h-screen">
      {/* Sticky header */}
      <div className="sticky top-[64px] z-30 backdrop-blur-sm bg-[#f8faff]/90 px-3 sm:px-6 pt-[18px] pb-3">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b] mb-2">
          <span
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
            onClick={() => navigate("/labor-management")}
          >
            {isLo ? "ຈັດການແຮງງານ" : "Labor Management"}
          </span>
          <span className="text-[#cbd5e1]">›</span>
          <span className="text-[#4f46e5] font-medium">{headerTitle}</span>
        </nav>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
          <button
            type="button"
            onClick={() => navigate("/labor-management")}
            className="size-8 rounded-lg bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] flex items-center justify-center transition-colors"
            aria-label="Back"
          >
            <ChevronLeftIcon className="size-5 text-[#4f46e5]" />
          </button>
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#4f46e5] flex items-center justify-center shadow-lg shadow-[#4f46e5]/25 shrink-0">
              <UserIcon className="size-4 text-white" />
            </div>
            <div className="flex flex-col min-w-0">
              <h1 className="font-semibold text-[#202020] text-base sm:text-xl leading-tight">
                {headerTitle}
              </h1>
              <span className="text-xs text-[#64748b]">
                {isEdit
                  ? isLo
                    ? "ປ່ຽນແປງຂໍ້ມູນພະນັກງານ — ບັນທຶກລົງ DB ທັນທີ"
                    : "Edit employee — persists to DB on save"
                  : isLo
                    ? "ສ້າງລາຍການພະນັກງານໃໝ່ — ຂໍ້ມູນແຮງງານຕ່າງປະເທດສະແດງເມື່ອເລືອກປະເພດ"
                    : "Create a new employee — foreign worker fields show on selection"}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <button
              type="button"
              onClick={() => navigate("/labor-management")}
              className="h-9 px-4 gap-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-sm font-semibold text-[#334155] dark:text-[#cbd5e1] flex items-center justify-center transition-colors"
            >
              <XIcon className="size-4 shrink-0" />
              <span className="hidden sm:inline">
                {isLo ? "ຍົກເລີກ" : "Cancel"}
              </span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saveMutation.isPending}
              className={`h-9 px-4 gap-2 rounded-xl text-white text-sm font-bold flex items-center justify-center transition-opacity ${saveMutation.isPending ? "opacity-70 pointer-events-none" : ""}`}
              style={{
                background:
                  "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
              }}
            >
              <SaveIcon className="size-4 shrink-0" />
              <span className="hidden sm:inline">
                {saveMutation.isPending
                  ? isLo
                    ? "ກຳລັງບັນທຶກ..."
                    : "Saving..."
                  : isLo
                    ? "ບັນທຶກ"
                    : "Save"}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="px-3 sm:px-6 py-6 max-w-[1100px] mx-auto w-full space-y-5">
        {/* Section 1: Category */}
        <Section
          icon={UserIcon}
          tone="indigo"
          title="ປະເພດແຮງງານ"
          subtitle="ເລືອກປະເພດເພື່ອສະແດງຊ່ອງຂໍ້ມູນທີ່ກ່ຽວຂ້ອງ"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(["lao", "foreign"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => patch("category", cat)}
                className={`h-14 rounded-xl border-2 text-sm font-semibold flex items-center justify-center gap-2 transition-all ${
                  form.category === cat
                    ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]"
                    : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:border-[#cbd5e1]"
                }`}
              >
                {cat === "lao" ? (
                  <UserIcon className="size-5" />
                ) : (
                  <GlobeIcon className="size-5" />
                )}
                {cat === "lao" ? "ແຮງງານລາວ" : "ແຮງງານຕ່າງປະເທດ"}
              </button>
            ))}
          </div>
        </Section>

        {/* Section 2: Basic info */}
        <Section
          icon={BuildingIcon}
          tone="emerald"
          title="ຂໍ້ມູນພື້ນຖານ"
          subtitle="ລະຫັດ, ຊື່, ບໍລິສັດເຈົ້າຂອງ, ສັນຊາດ"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="ລະຫັດພະນັກງານ" required>
              <input
                className={inputCls}
                value={form.empCode}
                onChange={(e) => patch("empCode", e.target.value)}
                placeholder="EMP-001"
              />
            </Field>
            <Field label="ບໍລິສັດ" required>
              <SearchableDropdown
                value={form.companyId != null ? String(form.companyId) : ""}
                onChange={(v) => patch("companyId", v ? Number(v) : null)}
                options={companyOptions}
                placeholder="-- ເລືອກບໍລິສັດ --"
              />
            </Field>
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
              />
            </Field>
          </div>
        </Section>

        {/* Section 3: Position */}
        <Section
          icon={ClipboardListIcon}
          tone="amber"
          title="ຕຳແໜ່ງງານ"
          subtitle="ແຜນກ, ຕຳແໜ່ງ, ບົດບາດໜ້າທີ່, ວັນທີເລີ່ມງານ"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
        </Section>

        {/* Section 4: Salary + status */}
        <Section
          icon={DollarSignIcon}
          tone="violet"
          title="ເງິນເດືອນ ແລະ ສະຖານະ"
          subtitle="ເງິນເດືອນ, ສະກຸນເງິນ, ສະຖານະພະນັກງານ, ການຢືນຢັນ"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
        </Section>

        {/* Section 5: Foreign-worker conditional */}
        {form.category === "foreign" && (
          <Section
            icon={GlobeIcon}
            tone="amber"
            title="ຂໍ້ມູນແຮງງານຕ່າງປະເທດ"
            subtitle="Passport, Visa, Work Permit — ບັນທຶກໃນ hr_foreign_workers"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                  onChange={(e) => patch("workPermitExpiry", e.target.value)}
                />
              </Field>
            </div>
          </Section>
        )}
      </div>
    </div>
  );
}

function Section({
  icon: Icon,
  tone,
  title,
  subtitle,
  children,
}: {
  icon: any;
  tone: "indigo" | "emerald" | "amber" | "violet";
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const toneCls: Record<typeof tone, string> = {
    indigo: "bg-[#eef2ff] text-[#4f46e5]",
    emerald: "bg-[#ecfdf5] text-[#059669]",
    amber: "bg-[#fffbeb] text-[#b45309]",
    violet: "bg-[#f5f3ff] text-[#7c3aed]",
  };
  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5 sm:p-6">
      <div className="flex items-start gap-3 mb-4">
        <div className={`size-9 rounded-xl flex items-center justify-center shrink-0 ${toneCls[tone]}`}>
          <Icon className="size-4" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-[#1e293b] dark:text-white">{title}</h2>
          {subtitle && (
            <p className="text-xs text-[#64748b] mt-0.5">{subtitle}</p>
          )}
        </div>
      </div>
      {children}
    </div>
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
