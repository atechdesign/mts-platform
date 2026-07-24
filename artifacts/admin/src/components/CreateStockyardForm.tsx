// CreateStockyardForm — full-page route /stockyard/create + /stockyard/edit/:id.
// Persists to /api/stockpiles (POST for create, PUT for edit). Drives the
// list at /stockyard via cache invalidation.
//
// Scope (Phase 1 of the stockyard rewrite):
//   - Parent yard fields only: name, location, ownership, yardType,
//     sizeHa, capacityTons, mapUrl, companyId picker.
//   - Zones (per-mineral subdivisions) live in Phase 2 — for now a
//     newly-created yard has zero zones until the user opens its
//     detail page and adds them.

import { useEffect, useMemo, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeftIcon,
  SaveIcon,
  XIcon,
  WarehouseIcon,
  BuildingIcon,
  MapPinIcon,
  ClipboardListIcon,
  InfoIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { NumberInput } from "@/components/NumberInput";

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);

const inputCls =
  "w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15 transition-colors";
const numericInputCls =
  "w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-right tabular-nums text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15 transition-colors";

interface StockyardForm {
  name: string;
  location: string;
  yardType: string; // 'ຢູ່ນອກເໝືອງ' | 'ຢູ່ໃນເໝືອງ'
  ownership: string; // 'ລານເຊົ່າ' | 'ລານຂອງເຮົາ'
  sizeHectare: string;
  capacityTons: string;
  mapUrl: string;
  companyId: number | null;
  companyName: string;
  staff: string;
}

const EMPTY: StockyardForm = {
  name: "",
  location: "",
  yardType: "ຢູ່ໃນເໝືອງ",
  ownership: "ລານຂອງເຮົາ",
  sizeHectare: "",
  capacityTons: "",
  mapUrl: "",
  companyId: null,
  companyName: "",
  staff: "",
};

const YARD_TYPE_OPTIONS = [
  { value: "ຢູ່ໃນເໝືອງ", labelLo: "ຢູ່ໃນເໝືອງ", labelEn: "Inside mine" },
  { value: "ຢູ່ນອກເໝືອງ", labelLo: "ຢູ່ນອກເໝືອງ", labelEn: "Outside mine" },
];
const OWNERSHIP_OPTIONS = [
  { value: "ລານຂອງເຮົາ", labelLo: "ລານຂອງເຮົາ", labelEn: "Owned" },
  { value: "ລານເຊົ່າ", labelLo: "ລານເຊົ່າ", labelEn: "Rented" },
];

export function CreateStockyardForm() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const isLo = lang === "lo";
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  // Two route patterns share this component: /stockyard/create + /stockyard/edit/:id.
  // The edit path triggers a prefill from /api/stockpiles/:id once the row arrives.
  const [isEditRoute, editParams] = useRoute<{ id: string }>("/stockyard/edit/:id");
  const editId = isEditRoute && editParams?.id ? Number(editParams.id) : null;
  const isEdit = !!editId;

  const [form, setForm] = useState<StockyardForm>(EMPTY);
  const [saving, setSaving] = useState(false);

  // Companies for the owner picker. Same /api/companies the list page uses.
  const { data: companies = [] } = useQuery<any[]>({
    queryKey: ["/api/companies", "stockyard-form"],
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
        label: c.nameLao || c.companyName || c.nameEn || `#${c.id}`,
      })),
    [companies],
  );

  // Prefill in edit mode.
  const { data: editTarget } = useQuery<any>({
    queryKey: ["/api/stockpiles", editId],
    queryFn: async () => {
      if (!editId) return null;
      const res = await fetch(`/api/stockpiles`, { credentials: "include" });
      if (!res.ok) return null;
      const json = await res.json();
      const arr: any[] = Array.isArray(json?.data) ? json.data : Array.isArray(json) ? json : [];
      return arr.find((r) => Number(r?.id) === editId) || null;
    },
    enabled: !!editId,
  });
  useEffect(() => {
    if (!isEdit || !editTarget) return;
    setForm({
      name: editTarget.name || "",
      location: editTarget.location || "",
      yardType: editTarget.yardType || "ຢູ່ໃນເໝືອງ",
      ownership: editTarget.ownership || "ລານຂອງເຮົາ",
      sizeHectare:
        editTarget.sizeHectare != null ? String(editTarget.sizeHectare) : "",
      capacityTons:
        editTarget.capacityTons != null ? String(editTarget.capacityTons) : "",
      mapUrl: editTarget.mapUrl || "",
      companyId:
        typeof editTarget.companyId === "number" ? editTarget.companyId : null,
      companyName: editTarget.companyName || "",
      staff: editTarget.staff || "",
    });
  }, [isEdit, editTarget]);

  function validate(): string | null {
    if (!form.name.trim())
      return t("ກະລຸນາປ້ອນຊື່ລານພັກ", "Please enter yard name", lang);
    if (!form.location.trim())
      return t("ກະລຸນາປ້ອນທີ່ຕັ້ງ", "Please enter location", lang);
    if (!form.companyId)
      return t("ກະລຸນາເລືອກບໍລິສັດເຈົ້າຂອງ", "Please select owner company", lang);
    if (form.capacityTons && Number(form.capacityTons) <= 0)
      return t(
        "ຄວາມຈຸຕ້ອງມາກກວ່າ 0",
        "Capacity must be greater than 0",
        lang,
      );
    return null;
  }

  const saveMutation = useMutation({
    mutationFn: async (payload: any) => {
      const url = isEdit
        ? `/api/stockpiles/${editId}`
        : "/api/stockpiles";
      const method = isEdit ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(`${method} ${url} failed: ${res.status} ${txt}`);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/stockpiles"] });
      toast({
        variant: "success",
        title: isEdit
          ? t("ແກ້ໄຂສຳເລັດ", "Updated successfully", lang)
          : t("ສ້າງສຳເລັດ", "Created successfully", lang),
        description: form.name,
      });
      navigate("/stockyard");
    },
    onError: (err: any) => {
      toast({
        title: t("ບັນທຶກບໍ່ສຳເລັດ", "Save failed", lang),
        description: err?.message || String(err),
        variant: "destructive" as any,
      });
    },
  });

  async function handleSave() {
    const error = validate();
    if (error) {
      toast({ title: error, variant: "destructive" as any });
      return;
    }
    setSaving(true);
    try {
      // Company name picked up from the selected option so the
      // denormalized column on the backend stays in sync.
      const c = companies.find((c: any) => c.id === form.companyId);
      const companyName =
        c?.nameLao || c?.companyName || c?.nameEn || form.companyName || "";
      await saveMutation.mutateAsync({
        name: form.name.trim(),
        location: form.location.trim(),
        yardType: form.yardType,
        ownership: form.ownership,
        sizeHectare: form.sizeHectare ? Number(form.sizeHectare) : null,
        capacityTons: form.capacityTons ? Number(form.capacityTons) : null,
        mapUrl: form.mapUrl.trim() || null,
        companyId: form.companyId,
        companyName,
        staff: form.staff.trim() || null,
      });
    } finally {
      setSaving(false);
    }
  }

  const headerTitle = isEdit
    ? t("ແກ້ໄຂລານພັກແຮ່ທາດ", "Edit Stockyard", lang)
    : t("ສ້າງລານພັກແຮ່ທາດ", "Create Stockyard", lang);

  return (
    <div className="pt-[64px] flex-1 bg-[#f8faff] min-h-screen">
      {/* Sticky header — back / title / cancel / save */}
      <div className="sticky top-[64px] z-30 backdrop-blur-sm bg-[#f8faff]/90 px-3 sm:px-6 pt-[18px] pb-3">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b] mb-2">
          <span
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
            onClick={() => navigate("/stockyard")}
          >
            {isLo ? "ລານພັກແຮ່ທາດ" : "Stockyards"}
          </span>
          <span className="text-[#cbd5e1]">›</span>
          <span className="text-[#4f46e5] font-medium">{headerTitle}</span>
        </nav>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
          <button
            type="button"
            onClick={() => navigate("/stockyard")}
            className="size-8 rounded-lg bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] flex items-center justify-center transition-colors"
            aria-label="Back"
          >
            <ChevronLeftIcon className="size-5 text-[#4f46e5]" />
          </button>
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#4f46e5] flex items-center justify-center shadow-lg shadow-[#4f46e5]/25 shrink-0">
              <WarehouseIcon className="w-4.5 h-4.5 text-white" />
            </div>
            <div className="flex flex-col min-w-0">
              <h1 className="font-semibold text-[#202020] text-base sm:text-xl leading-tight">
                {headerTitle}
              </h1>
              <span className="text-xs text-[#64748b]">
                {isEdit
                  ? t(
                      "ປ່ຽນແປງຂໍ້ມູນລານພັກ — ບັນທຶກລົງ DB ທັນທີ",
                      "Edit yard fields — persists to DB on save",
                      lang,
                    )
                  : t(
                      "ສ້າງລາຍການລານພັກໃໝ່ — ໂຊນ (ຊະນິດແຮ່) ສາມາດເພີ່ມຫຼັງສ້າງສຳເລັດ",
                      "Create a new yard — zones (mineral types) can be added after",
                      lang,
                    )}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <button
              type="button"
              onClick={() => navigate("/stockyard")}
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
              disabled={saving}
              className={`h-9 px-4 gap-2 rounded-xl text-white text-sm font-bold flex items-center justify-center transition-opacity ${saving ? "opacity-70 pointer-events-none" : ""}`}
              style={{
                background:
                  "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
              }}
            >
              <SaveIcon className="size-4 shrink-0" />
              <span className="hidden sm:inline">
                {saving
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
      <div className="px-3 sm:px-6 py-6 max-w-[1000px] mx-auto w-full">
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5 sm:p-6 space-y-6">
          {/* Owner section */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <BuildingIcon className="size-4 text-[#4f46e5]" />
              <h2 className="text-sm font-bold text-[#1e293b] dark:text-white">
                {t("ຂໍ້ມູນເຈົ້າຂອງ", "Owner Information", lang)}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label={t("ບໍລິສັດເຈົ້າຂອງ", "Owner Company", lang)}
                required
              >
                <SearchableDropdown
                  value={form.companyId != null ? String(form.companyId) : ""}
                  onChange={(v) => {
                    const id = Number(v);
                    const c = companies.find((c: any) => String(c.id) === v);
                    setForm((f) => ({
                      ...f,
                      companyId: Number.isFinite(id) ? id : null,
                      companyName: c?.nameLao || c?.companyName || "",
                    }));
                  }}
                  options={companyOptions}
                  placeholder={
                    isLo ? "-- ເລືອກບໍລິສັດ --" : "-- Select company --"
                  }
                />
              </Field>
              <Field label={t("ຜູ້ດູແລລານ", "Yard Staff", lang)}>
                <input
                  className={inputCls}
                  value={form.staff}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, staff: e.target.value }))
                  }
                />
              </Field>
            </div>
          </section>

          {/* Basic info */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <ClipboardListIcon className="size-4 text-[#4f46e5]" />
              <h2 className="text-sm font-bold text-[#1e293b] dark:text-white">
                {t("ຂໍ້ມູນລານພັກ", "Yard Information", lang)}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field
                label={t("ຊື່ລານພັກ", "Yard Name", lang)}
                required
              >
                <input
                  className={inputCls}
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder={
                    isLo ? "ລານພັກ 01" : "Yard 01"
                  }
                />
              </Field>
              <Field
                label={t("ປະເພດລານ", "Yard Type", lang)}
                required
              >
                <SearchableDropdown
                  value={form.yardType}
                  onChange={(v) => setForm((f) => ({ ...f, yardType: v }))}
                  options={YARD_TYPE_OPTIONS.map((o) => ({
                    value: o.value,
                    label: isLo ? o.labelLo : o.labelEn,
                  }))}
                />
              </Field>
              <Field
                label={t("ລັກສະນະການເປັນເຈົ້າຂອງ", "Ownership", lang)}
                required
              >
                <SearchableDropdown
                  value={form.ownership}
                  onChange={(v) => setForm((f) => ({ ...f, ownership: v }))}
                  options={OWNERSHIP_OPTIONS.map((o) => ({
                    value: o.value,
                    label: isLo ? o.labelLo : o.labelEn,
                  }))}
                />
              </Field>
              <Field
                label={t("ຂະໜາດ (Hectare)", "Size (Hectare)", lang)}
              >
                <NumberInput
                  value={form.sizeHectare}
                  onChange={(v) => setForm((f) => ({ ...f, sizeHectare: v }))}
                  placeholder="0"
                  className={numericInputCls}
                />
              </Field>
              <Field
                label={t("ຄວາມຈຸລວມ (ໂຕນ)", "Total Capacity (T)", lang)}
                hint={t(
                  "ລວມຂອງທຸກໂຊນພາຍໃນລານ",
                  "Sum across all zones in this yard",
                  lang,
                )}
              >
                <NumberInput
                  value={form.capacityTons}
                  onChange={(v) => setForm((f) => ({ ...f, capacityTons: v }))}
                  placeholder="0"
                  className={numericInputCls}
                />
              </Field>
            </div>
          </section>

          {/* Location */}
          <section>
            <div className="flex items-center gap-2 mb-4">
              <MapPinIcon className="size-4 text-[#4f46e5]" />
              <h2 className="text-sm font-bold text-[#1e293b] dark:text-white">
                {t("ທີ່ຕັ້ງ", "Location", lang)}
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-4">
              <Field
                label={t("ທີ່ຕັ້ງລານພັກ", "Yard Location", lang)}
                required
              >
                <input
                  className={inputCls}
                  value={form.location}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, location: e.target.value }))
                  }
                  placeholder={
                    isLo
                      ? "ບ້ານ..., ເມືອງ..., ແຂວງ..."
                      : "Village..., District..., Province..."
                  }
                />
              </Field>
              <Field
                label={t("Google Map URL", "Google Map URL", lang)}
                hint={t(
                  "ສຳລັບເບິ່ງຕຳແໜ່ງລານ — ບໍ່ບັງຄັບ",
                  "For visualizing position — optional",
                  lang,
                )}
              >
                <input
                  className={inputCls}
                  value={form.mapUrl}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, mapUrl: e.target.value }))
                  }
                  placeholder="https://goo.gl/maps/..."
                />
              </Field>
            </div>
          </section>

          {!isEdit && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-[#eef2ff] border border-[#c7d2fe] dark:border-[#312e5f]">
              <InfoIcon className="size-4 text-[#4f46e5] shrink-0 mt-0.5" />
              <p className="text-xs text-[#475569]">
                {t(
                  "ໝາຍເຫດ: ໂຊນແຮ່ທາດ (ຊະນິດແຮ່, ຄວາມຈຸແຍກ, ປະລິມານປັດຈຸບັນ) ຈະຕັ້ງຄ່າຫຼັງສ້າງລານ — ໃນໜ້າລາຍລະອຽດຂອງລານ.",
                  "Note: Mineral zones (type, per-zone capacity, current amount) are configured after creating the yard — from the yard's detail page.",
                  lang,
                )}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  required,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-semibold text-[#475569] mb-1">
        {label}
        {required && <span className="text-[#dc2626] ml-1">*</span>}
      </label>
      {children}
      {hint && <p className="text-[10px] text-[#94a3b8] mt-1">{hint}</p>}
    </div>
  );
}
