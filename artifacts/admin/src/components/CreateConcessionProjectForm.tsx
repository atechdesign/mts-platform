/**
 * CreateConcessionProjectForm — full-page create/edit form for the
 * concession-project module. Visual + structural twin of
 * CreateAnnualQuotaForm:
 *
 *   • Sticky toolbar (breadcrumb + back + title + Cancel/Save)
 *   • Wizard stepper across 3 logical steps
 *   • 2-column body: form sections (left) + ApprovalWorkflowStepper
 *     (right, lg+ viewports)
 *
 * Steps:
 *   1. ໂຄງການ & ບໍລິສັດ — TIN, company, business type, activity,
 *      mineral type, concession area
 *   2. ສະຖານທີ່ ແລະ ພິກັດ — province / district / village picker +
 *      lat / lng + boundary polygon (free text JSON for now)
 *   3. ສັນຍາ & ການເງິນ — sign date, end date, project value, currency,
 *      rent rate per ha, transfer-to-province flag, description
 *
 * Routes:
 *   /concession-project/create        → blank form, POST on save
 *   /concession-project/:id/edit      → load row, PUT on save, Delete
 *                                       button surfaces in toolbar
 *
 * Delete:
 *   Edit-mode toolbar exposes a destructive button that fires DELETE
 *   /api/concession-projects/:id. Backend returns 409 +
 *   `code: "HAS_REFERENCES"` when child quotas/sales-plans exist; we
 *   surface that as a toast so the operator knows what's blocking.
 */
import { useEffect, useMemo, useState } from "react";
import { useLocation, useRoute, Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  ChevronRightIcon,
  ChevronLeftIcon,
  SaveIcon,
  Trash2Icon,
  FileTextIcon,
  MapPinIcon,
  CoinsIcon,
  CheckIcon,
  XIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { CompanyPicker } from "@/components/CompanyPicker";
import { AddressPicker } from "@/components/AddressPicker";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { DatePickerField } from "@/components/DatePickerField";
import { ApprovalWorkflowStepper } from "@/components/ApprovalWorkflowStepper";
import { PolygonDrawMap } from "@/components/PolygonDrawMap";

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);

/* ─── Section card (mirrors CreateAnnualQuotaForm's FormSection) ── */

type SectionTone = "indigo" | "emerald" | "amber" | "violet" | "sky" | "rose";
const SECTION_TONES: Record<
  SectionTone,
  { bg: string; border: string; icon: string }
> = {
  indigo: { bg: "bg-[#eef2ff]", border: "border-[#deddff]", icon: "text-[#4f46e5]" },
  emerald: { bg: "bg-[#ecfdf5]", border: "border-[#a7f3d0]", icon: "text-[#059669]" },
  amber: { bg: "bg-[#fffbeb]", border: "border-[#fde68a]", icon: "text-[#d97706]" },
  violet: { bg: "bg-[#f5f3ff]", border: "border-[#ddd6fe]", icon: "text-[#7c3aed]" },
  sky: { bg: "bg-[#eff6ff]", border: "border-[#bfdbfe]", icon: "text-[#2563eb]" },
  rose: { bg: "bg-[#fff1f2]", border: "border-[#fecdd3]", icon: "text-[#e11d48]" },
};

function FormSection({
  icon: Icon,
  title,
  subtitle,
  tone = "indigo",
  children,
}: {
  icon: any;
  title: string;
  subtitle?: string;
  tone?: SectionTone;
  children: React.ReactNode;
}) {
  const palette = SECTION_TONES[tone];
  return (
    <section
      className={`bg-white dark:bg-[#1a1d2e] rounded-2xl border ${palette.border} p-5 sm:p-6`}
    >
      <header className="flex items-start gap-3 mb-4">
        <div
          className={`size-9 rounded-xl ${palette.bg} flex items-center justify-center shrink-0`}
        >
          <Icon className={`size-5 ${palette.icon}`} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold text-[#1e293b] dark:text-white">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[11px] text-[#94a3b8] mt-0.5">{subtitle}</p>
          )}
        </div>
      </header>
      <div>{children}</div>
    </section>
  );
}

/* ─── Field helpers ──────────────────────────────────────────── */

const fieldInput =
  "w-full px-3 py-2 rounded-lg border border-[#d1d5db] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white hover:border-[#a5b4fc] focus:outline-none focus:ring-2 focus:ring-[#4f46e5] focus:border-[#4f46e5] transition-colors";

// Thousands-separated numeric input. Stores a plain digit string (used by
// Number() on save) but displays it grouped with commas — live while typing
// AND when a saved value is loaded. Decimals and a trailing dot are preserved
// so the user can type "1,234.5" naturally.
function formatThousands(raw: string): string {
  let s = String(raw ?? "").replace(/[^0-9.]/g, "");
  const firstDot = s.indexOf(".");
  if (firstDot !== -1) {
    s = s.slice(0, firstDot + 1) + s.slice(firstDot + 1).replace(/\./g, "");
  }
  if (s === "") return "";
  const [intPart, decPart] = s.split(".");
  const intFmt = (intPart || "")
    .replace(/^0+(?=\d)/, "")
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return decPart !== undefined ? `${intFmt || "0"}.${decPart}` : intFmt;
}
function ThousandsInput({
  value,
  onChange,
  className,
  placeholder,
  testId,
}: {
  value: string;
  onChange: (raw: string) => void;
  className?: string;
  placeholder?: string;
  testId?: string;
}) {
  return (
    <input
      type="text"
      inputMode="decimal"
      value={formatThousands(value)}
      onChange={(e) =>
        onChange(e.target.value.replace(/,/g, "").replace(/[^0-9.]/g, ""))
      }
      placeholder={placeholder}
      className={className}
      data-testid={testId}
    />
  );
}

function Field({
  label,
  required,
  children,
  hint,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  hint?: string;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[12px] font-medium text-[#475569] dark:text-[#cbd5e1]">
        {label}
        {required && <span className="text-[#ef4444] ml-0.5">*</span>}
      </span>
      {children}
      {hint && <span className="text-[11px] text-[#94a3b8]">{hint}</span>}
    </label>
  );
}

/* ─── Form data shape ────────────────────────────────────────── */

interface ConcessionForm {
  // ── Core (existing columns) ──
  tin: string;
  companyId: number | null;
  companyName: string;
  businessType: string;
  activity: string;
  mineralType: string;
  concessionArea: string;
  rentRatePerHa: string;
  projectValue: string;
  currency: string;
  province: string;
  district: string;
  village: string;
  latitude: string;
  longitude: string;
  signDate: string;
  endDate: string;
  transferToProvince: string;
  description: string;
  // ── Extras (packed into JSONB `extras` column) ──
  shareholdingPct: string;
  countryOfOrigin: string;
  productionStart: string;
  totalReserves: string;
  remainingReserves: string;
  constructionLicenseNo: string;
  constructionLicenseIssued: string;
  constructionLicenseExpiry: string;
  miningLicenseNo: string;
  miningLicenseIssued: string;
  miningLicenseExpiry: string;
  // Polygon (multi-point boundary) as open-ring [lat, lng] tuples.
  // Stored in the existing `polygon` JSONB column as a GeoJSON
  // Polygon (closed ring, [lng, lat] order) — pack on save.
  polygon: [number, number][];
}

const EMPTY: ConcessionForm = {
  tin: "",
  companyId: null,
  companyName: "",
  businessType: "",
  activity: "",
  mineralType: "",
  concessionArea: "",
  rentRatePerHa: "",
  projectValue: "",
  currency: "ໂດລາ",
  province: "",
  district: "",
  village: "",
  latitude: "",
  longitude: "",
  signDate: "",
  endDate: "",
  transferToProvince: "",
  description: "",
  shareholdingPct: "",
  countryOfOrigin: "",
  productionStart: "",
  totalReserves: "",
  remainingReserves: "",
  constructionLicenseNo: "",
  constructionLicenseIssued: "",
  constructionLicenseExpiry: "",
  miningLicenseNo: "",
  miningLicenseIssued: "",
  miningLicenseExpiry: "",
  polygon: [],
};

/* ─── GeoJSON pack / unpack ─────────────────────────────────── */

/** Convert form's [lat, lng] open ring → GeoJSON Polygon (closed ring,
 *  [lng, lat] order). Returns null when there aren't enough points. */
function packGeoJsonPolygon(
  ring: [number, number][],
): { type: "Polygon"; coordinates: number[][][] } | null {
  if (!Array.isArray(ring) || ring.length < 3) return null;
  // GeoJSON wants [lng, lat] AND first === last.
  const closed = ring.map(([la, ln]) => [ln, la]);
  closed.push([...closed[0]]);
  return { type: "Polygon", coordinates: [closed] };
}

/** Convert GeoJSON polygon back to [lat, lng] open ring for the
 *  PolygonDrawMap component. Tolerates the legacy "no type" shape too. */
function unpackGeoJsonPolygon(value: unknown): [number, number][] {
  if (!value || typeof value !== "object") return [];
  const v = value as { coordinates?: unknown };
  const outer = v.coordinates;
  if (!Array.isArray(outer) || outer.length === 0) return [];
  const ring = outer[0];
  if (!Array.isArray(ring) || ring.length < 3) return [];
  // Drop the closing duplicate vertex if present.
  const last = ring.length - 1;
  const open =
    ring[0]?.[0] === ring[last]?.[0] && ring[0]?.[1] === ring[last]?.[1]
      ? ring.slice(0, -1)
      : ring;
  return open
    .map((pair: unknown): [number, number] | null => {
      if (!Array.isArray(pair) || pair.length < 2) return null;
      const lng = Number(pair[0]);
      const lat = Number(pair[1]);
      return Number.isFinite(lng) && Number.isFinite(lat)
        ? ([lat, lng] as [number, number])
        : null;
    })
    .filter((p): p is [number, number] => p !== null);
}

/* ─── Wizard step config ─────────────────────────────────────── */

interface WizardStep {
  key: string;
  icon: any;
  titleLo: string;
  titleEn: string;
}

const WIZARD_STEPS: WizardStep[] = [
  { key: "project", icon: FileTextIcon, titleLo: "ຂໍ້ມູນໂຄງການ", titleEn: "Project Info" },
  { key: "location", icon: MapPinIcon, titleLo: "ສະຖານທີ່ & ແຜນທີ່", titleEn: "Location & Map" },
  { key: "investment", icon: CoinsIcon, titleLo: "ການລົງທຶນ & ໃບອະນຸຍາດ", titleEn: "Investment & Licenses" },
];

/* ─── Master-data lookups ────────────────────────────── */

// Canonical lifecycle stages — ALWAYS a usable ກິດຈະການ option set, even when
// the master-data fetch fails (HTTP error / auth hiccup / empty seed).
const ACTIVITY_FALLBACK = ["ຊອກຄູນ", "ສຳຫລວດ", "ວິພາກ", "ກອ່ສ້າງ", "ຂຸດຄູນ"].map(
  (s) => ({ value: s, label: s }),
);

/**
 * Fetches activity stages from /api/master-data/activities.
 *
 * IMPORTANT: The queryKey matches ConcessionProjectPage’s query so both
 * components share the same React Query cache entry.  Both queryFns now
 * return the SAME raw-object shape ({ nameLao, status, … }) so whichever
 * component populates the cache first is safe to reuse.  Mapping to
 * { value, label } is done in useMemo outside the queryFn so the cached
 * value is never a mix of shapes.
 */
function useActivityOptions() {
  const { data: rawActivities = [] } = useQuery<
    Array<{ nameLao: string; nameEn?: string; status?: string; isActive?: boolean }>
  >({
    queryKey: ["/api/master-data/activities"],
    queryFn: async () => {
      const r = await fetch("/api/master-data/activities?activeOnly=1", {
        credentials: "include",
      });
      if (!r.ok) return [];
      const j = await r.json();
      return Array.isArray(j) ? j : (j?.data ?? []);
    },
    staleTime: 60_000,
  });

  return useMemo(() => {
    const fromMaster = rawActivities
      .filter((a) => a.status !== "inactive" && a.isActive !== false && !!a.nameLao)
      .map((a) => ({ value: a.nameLao, label: a.nameLao }));
    return fromMaster.length > 0 ? fromMaster : ACTIVITY_FALLBACK;
  }, [rawActivities]);
}

function useMineralOptions() {
  const { data: rawMinerals = [] } = useQuery<
    Array<{ nameLao?: string; name_lao?: string; name?: string; status?: string; isActive?: boolean }>
  >({
    // Mineral types live under /api/master-data/mineral-types (mounted by
    // mountSimpleRef in mts-api-v3/master-data-ref.ts).
    queryKey: ["/api/master-data/mineral-types"],
    queryFn: async () => {
      const r = await fetch("/api/master-data/mineral-types?activeOnly=1", {
        credentials: "include",
      });
      if (!r.ok) return [];
      const j = await r.json();
      return Array.isArray(j) ? j : (j?.data ?? []);
    },
    staleTime: 5 * 60_000,
  });

  return useMemo(() => {
    return rawMinerals
      .map((r) => {
        const name = r.nameLao || r.name_lao || r.name || "";
        return name ? { value: name, label: name } : null;
      })
      .filter((o): o is { value: string; label: string } => o !== null);
  }, [rawMinerals]);
}
const CURRENCY_OPTIONS = [
  { value: "ໂດລາ", label: "USD ($)" },
  { value: "ກີບ", label: "LAK (₭)" },
  { value: "ບາດ", label: "THB (฿)" },
  { value: "ຢວນ", label: "CNY (¥)" },
];

const BUSINESS_TYPES = [
  { value: "ສຳປະທານແຮ່ທາດ", label: "ສຳປະທານແຮ່ທາດ" },
  { value: "ສຳປະທານທີ່ດິນ", label: "ສຳປະທານທີ່ດິນ" },
  { value: "ສຳປະທານກໍ່ສ້າງ", label: "ສຳປະທານກໍ່ສ້າງ" },
];

/* ─── Form component ─────────────────────────────────────────── */

export function CreateConcessionProjectForm() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const isLo = lang === "lo";
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const [, editParams] = useRoute<{ id: string }>("/concession-project/:id/edit");
  const editingId = editParams?.id ? Number(editParams.id) : null;
  const isEdit = Number.isFinite(editingId);

  const [form, setForm] = useState<ConcessionForm>(EMPTY);
  const [currentStep, setCurrentStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const activityOptions = useActivityOptions();
  const mineralOptions = useMineralOptions();

  // Load existing record in edit mode
  useEffect(() => {
    if (!isEdit || editingId == null) return;
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch(`/api/concession-projects/${editingId}`, {
          credentials: "include",
        });
        if (!r.ok) throw new Error(`Load failed: ${r.status}`);
        const j = await r.json();
        const row = j?.data ?? j;
        if (cancelled || !row) return;
        const ex = (row.extras ?? {}) as Record<string, any>;
        setForm({
          tin: String(row.tin || ""),
          companyId: row.companyId ?? row.company_id ?? null,
          companyName: String(row.companyName || row.company_name || ""),
          businessType: String(row.businessType || row.business_type || ""),
          activity: String(row.activity || ""),
          mineralType: String(row.mineralType || row.mineral_type || ""),
          concessionArea: row.concessionArea != null ? String(row.concessionArea) : "",
          rentRatePerHa: row.rentRatePerHa != null ? String(row.rentRatePerHa) : "",
          projectValue: row.projectValue != null ? String(row.projectValue) : "",
          currency: String(row.currency || "ໂດລາ"),
          province: String(row.province || ""),
          district: String(row.district || ""),
          village: String(row.village || ""),
          latitude: row.latitude != null ? String(row.latitude) : "",
          longitude: row.longitude != null ? String(row.longitude) : "",
          signDate: String(row.signDate || row.sign_date || ""),
          endDate: String(row.endDate || row.end_date || ""),
          transferToProvince: String(row.transferToProvince || row.transfer_to_province || ""),
          description: String(row.description || ""),
          // Unpack JSONB extras. Falls back to empty string when the
          // column doesn't exist yet (legacy rows) or the key is unset.
          shareholdingPct: String(ex.shareholdingPct ?? ""),
          countryOfOrigin: String(ex.countryOfOrigin ?? ""),
          productionStart: String(ex.productionStart ?? ""),
          totalReserves: String(ex.totalReserves ?? ""),
          remainingReserves: String(ex.remainingReserves ?? ""),
          constructionLicenseNo: String(ex.constructionLicenseNo ?? ""),
          constructionLicenseIssued: String(ex.constructionLicenseIssued ?? ""),
          constructionLicenseExpiry: String(ex.constructionLicenseExpiry ?? ""),
          miningLicenseNo: String(ex.miningLicenseNo ?? ""),
          miningLicenseIssued: String(ex.miningLicenseIssued ?? ""),
          miningLicenseExpiry: String(ex.miningLicenseExpiry ?? ""),
          polygon: unpackGeoJsonPolygon(row.polygon),
        });
      } catch (e) {
        toast({
          variant: "destructive",
          description: t("ໂຫລດຂໍ້ມູນບໍ່ສຳເລັດ", "Failed to load record", lang),
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [editingId, isEdit, toast, lang]);

  /* ── Validation per step ──────────────────────────────────── */

  const stepValid = useMemo(() => {
    return [
      // Step 1: needs at least a company + activity
      !!form.tin && !!form.companyName && !!form.activity,
      // Step 2: at least a province
      !!form.province,
      // Step 3: nothing strictly required — let user save
      true,
    ];
  }, [form]);

  /* ── Save / delete ─────────────────────────────────────────── */

  const buildPayload = () => {
    // Pack the license / reserves / shareholding fields into the JSONB
    // `extras` column. Empty strings are stripped so the JSON stays
    // small and we can spot "field really set" vs "field is empty".
    const ex: Record<string, string> = {};
    const setIf = (k: string, v: string) => {
      const trimmed = v.trim();
      if (trimmed) ex[k] = trimmed;
    };
    setIf("shareholdingPct", form.shareholdingPct);
    setIf("countryOfOrigin", form.countryOfOrigin);
    setIf("productionStart", form.productionStart);
    setIf("totalReserves", form.totalReserves);
    setIf("remainingReserves", form.remainingReserves);
    setIf("constructionLicenseNo", form.constructionLicenseNo);
    setIf("constructionLicenseIssued", form.constructionLicenseIssued);
    setIf("constructionLicenseExpiry", form.constructionLicenseExpiry);
    setIf("miningLicenseNo", form.miningLicenseNo);
    setIf("miningLicenseIssued", form.miningLicenseIssued);
    setIf("miningLicenseExpiry", form.miningLicenseExpiry);

    return {
      tin: form.tin.trim(),
      companyId: form.companyId,
      companyName: form.companyName.trim(),
      businessType: form.businessType.trim() || null,
      activity: form.activity.trim() || null,
      mineralType: form.mineralType.trim() || null,
      concessionArea: form.concessionArea ? Number(form.concessionArea) : null,
      rentRatePerHa: form.rentRatePerHa ? Number(form.rentRatePerHa) : null,
      projectValue: form.projectValue ? Number(form.projectValue) : null,
      currency: form.currency.trim() || "ໂດລາ",
      province: form.province.trim() || null,
      district: form.district.trim() || null,
      village: form.village.trim() || null,
      latitude: form.latitude ? Number(form.latitude) : null,
      longitude: form.longitude ? Number(form.longitude) : null,
      signDate: form.signDate || null,
      endDate: form.endDate || null,
      transferToProvince: form.transferToProvince.trim() || null,
      description: form.description.trim() || null,
      extras: ex,
      // GeoJSON Polygon — null when the user hasn't drawn one yet.
      polygon: packGeoJsonPolygon(form.polygon),
    };
  };

  const handleSave = async () => {
    if (!form.tin.trim() || !form.companyName.trim()) {
      toast({
        variant: "destructive",
        description: t(
          "ກະລຸນາໃສ່ TIN ແລະ ບໍລິສັດກ່ອນບັນທຶກ",
          "TIN and company are required",
          lang,
        ),
      });
      setCurrentStep(0);
      return;
    }
    setSaving(true);
    try {
      const url = isEdit
        ? `/api/concession-projects/${editingId}`
        : "/api/concession-projects";
      const method = isEdit ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload()),
      });
      if (!res.ok) {
        const errJ = await res.json().catch(() => null);
        throw new Error(errJ?.error || `${method} failed: ${res.status}`);
      }
      // Invalidate every concession-project list / detail cache so the
      // list page and any open details refetch instead of showing the
      // stale row from before the save.
      qc.invalidateQueries({ queryKey: ["/api/concession-projects"] });
      qc.invalidateQueries({ queryKey: ["/api/concessions"] });
      toast({
        variant: "success",
        description: isEdit
          ? t("ບັນທຶກການແກ້ໄຂສຳເລັດ", "Updated successfully", lang)
          : t("ສ້າງໂຄງການສຳເລັດ", "Project created", lang),
      });
      navigate("/concession-project");
    } catch (e: any) {
      toast({
        variant: "destructive",
        description: e?.message || "Save failed",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!isEdit || editingId == null) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/concession-projects/${editingId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (res.status === 409) {
        const errJ = await res.json().catch(() => null);
        toast({
          variant: "destructive",
          description:
            errJ?.error ||
            t(
              "ບໍ່ສາມາດລົບໄດ້ — ມີຂໍ້ມູນອ້າງອີງຢູ່",
              "Cannot delete — referenced by other records",
              lang,
            ),
        });
        setShowDeleteConfirm(false);
        return;
      }
      if (!res.ok) {
        const errJ = await res.json().catch(() => null);
        throw new Error(errJ?.error || `Delete failed: ${res.status}`);
      }
      qc.invalidateQueries({ queryKey: ["/api/concession-projects"] });
      qc.invalidateQueries({ queryKey: ["/api/concessions"] });
      toast({
        variant: "success",
        description: t("ລົບໂຄງການສຳເລັດ", "Project deleted", lang),
      });
      navigate("/concession-project");
    } catch (e: any) {
      toast({
        variant: "destructive",
        description: e?.message || "Delete failed",
      });
    } finally {
      setDeleting(false);
    }
  };

  /* ── Step navigation ──────────────────────────────────────── */

  const goNext = () => {
    if (currentStep < WIZARD_STEPS.length - 1) {
      if (!stepValid[currentStep]) {
        toast({
          variant: "destructive",
          description: t(
            "ກະລຸນາປ້ອນຂໍ້ມູນທີ່ຈຳເປັນກ່ອນ",
            "Please complete required fields",
            lang,
          ),
        });
        return;
      }
      setCurrentStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      handleSave();
    }
  };
  const goBack = () => {
    if (currentStep > 0) {
      setCurrentStep((s) => s - 1);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  /* ── Render ────────────────────────────────────────────────── */

  return (
    <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a] min-h-screen">
      {/* Sticky toolbar */}
      <div className="sticky top-[64px] pt-[6px] z-[999] backdrop-blur-sm flex flex-col gap-1 pb-2 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
          <Link href="/">
            <span className="hover:text-[#4f46e5] cursor-pointer">
              {t("ໜ້າຫຼັກ", "Home", lang)}
            </span>
          </Link>
          <span className="text-[#374151] dark:text-[#9ca3af]">&gt;</span>
          <Link href="/concession-project">
            <span className="hover:text-[#4f46e5] cursor-pointer">
              {t("ໂຄງການສຳປະທານ", "Concession Projects", lang)}
            </span>
          </Link>
          <span className="text-[#374151] dark:text-[#9ca3af]">&gt;</span>
          <span className="text-[#4f46e5] font-medium">
            {isEdit
              ? t("ແກ້ໄຂໂຄງການ", "Edit Project", lang)
              : t("ສ້າງໂຄງການໃໝ່", "New Project", lang)}
          </span>
        </nav>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
          <Link href="/concession-project">
            <Button
              variant="outline"
              size="icon"
              className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:text-[#4f46e5] hover:border-[#4f46e5] hover:bg-[#f8faff]"
            >
              <ArrowLeftIcon className="size-5" />
            </Button>
          </Link>
          <h1 className="flex-1 min-w-0 font-semibold text-[#202020] dark:text-white text-base sm:text-[22px]">
            {isEdit
              ? t("ແກ້ໄຂໂຄງການສຳປະທານ", "Edit Concession Project", lang)
              : t("ສ້າງໂຄງການສຳປະທານໃໝ່", "Create Concession Project", lang)}
          </h1>
          <div className="ml-auto flex items-center gap-2">
            {isEdit && (
              <Button
                variant="outline"
                onClick={() => setShowDeleteConfirm(true)}
                disabled={deleting}
                className="h-9 gap-2 px-3 rounded-lg border border-[#fecaca] text-[#dc2626] bg-white dark:bg-[#1a1d2e] hover:bg-[#fef2f2] hover:border-[#dc2626] text-xs sm:text-sm font-medium"
              >
                <Trash2Icon className="size-4" />
                {t("ລົບ", "Delete", lang)}
              </Button>
            )}
            <Link href="/concession-project">
              <Button
                variant="outline"
                className="h-9 gap-2 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-xs sm:text-sm font-medium"
              >
                <XIcon className="size-4" />
                {t("ຍົກເລີກ", "Cancel", lang)}
              </Button>
            </Link>
            <Button
              onClick={handleSave}
              disabled={saving}
              className="h-9 gap-2 px-4 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs sm:text-sm font-medium shadow-sm"
            >
              <SaveIcon className="size-4" />
              {saving
                ? t("ກຳລັງບັນທຶກ...", "Saving...", lang)
                : t("ບັນທຶກ", "Save", lang)}
            </Button>
          </div>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6 p-3 sm:p-6">
        <div className="flex-1 min-w-0 flex flex-col gap-6">
          {/* Wizard stepper */}
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-2xl p-4">
            <div className="flex items-center gap-0">
              {WIZARD_STEPS.map((step, idx) => {
                const isActive = idx === currentStep;
                const isDone = idx < currentStep;
                const status: "active" | "done" | "pending" = isActive
                  ? "active"
                  : isDone
                    ? "done"
                    : "pending";
                const Icon = step.icon;
                return (
                  <div key={step.key} className="flex-1 flex items-center">
                    <button
                      type="button"
                      onClick={() => setCurrentStep(idx)}
                      className="flex flex-col items-center gap-1.5 w-full"
                    >
                      <div
                        className={`size-9 rounded-full flex items-center justify-center transition-colors ${
                          status === "active"
                            ? "bg-[#4f46e5] text-white shadow-md ring-4 ring-[#eef2ff]"
                            : status === "done"
                              ? "bg-[#10b981] text-white"
                              : "bg-[#f1f5f9] text-[#94a3b8]"
                        }`}
                      >
                        {status === "done" ? (
                          <CheckIcon className="size-4" />
                        ) : (
                          <Icon className="size-4" />
                        )}
                      </div>
                      <span
                        className={`text-[11px] font-medium text-center px-1 ${
                          status === "active"
                            ? "text-[#4f46e5]"
                            : status === "done"
                              ? "text-[#10b981]"
                              : "text-[#94a3b8]"
                        }`}
                      >
                        {t(step.titleLo, step.titleEn, lang)}
                      </span>
                    </button>
                    {idx < WIZARD_STEPS.length - 1 && (
                      <div
                        className={`flex-1 h-0.5 mb-5 ${
                          idx < currentStep ? "bg-[#10b981]" : "bg-[#e2e8f0]"
                        }`}
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step content */}
          {currentStep === 0 && (
            <>
              <FormSection
                icon={FileTextIcon}
                title={t("ຂໍ້ມູນບໍລິສັດ", "Company Information", lang)}
                subtitle={t(
                  "TIN, ບໍລິສັດ, ປະເພດທຸລະກິດ",
                  "TIN, company, business type",
                  lang,
                )}
                tone="indigo"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <Field
                      label={t("ບໍລິສັດ", "Company", lang)}
                      required
                      hint={t(
                        "ເລືອກບໍລິສັດເພື່ອອັດຕະໂນມັດເຕີມ TIN",
                        "Pick a company to auto-fill TIN",
                        lang,
                      )}
                    >
                      <CompanyPicker
                        value={form.companyName}
                        onChange={(_v, picked) => {
                          if (picked) {
                            setForm((f) => ({
                              ...f,
                              companyId:
                                typeof picked.id === "number"
                                  ? picked.id
                                  : Number(picked.id) || null,
                              companyName:
                                (picked as any).nameLao ||
                                (picked as any).nameEnglish ||
                                (picked as any).name ||
                                "",
                              tin: (picked as any).tin || "",
                            }));
                          } else {
                            setForm((f) => ({
                              ...f,
                              companyId: null,
                              companyName: "",
                              tin: "",
                            }));
                          }
                        }}
                      />
                    </Field>
                  </div>
                  <Field label="TIN" required>
                    <input
                      type="text"
                      value={form.tin}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, tin: e.target.value }))
                      }
                      placeholder="123456789"
                      className={`${fieldInput} font-mono`}
                    />
                  </Field>
                  <Field label={t("ປະເພດທຸລະກິດ", "Business Type", lang)}>
                    <SearchableDropdown
                      value={form.businessType}
                      onChange={(v) =>
                        setForm((f) => ({ ...f, businessType: v }))
                      }
                      options={BUSINESS_TYPES}
                      placeholder={t("-- ເລືອກ --", "-- Select --", lang)}
                    />
                  </Field>
                </div>
              </FormSection>

              <FormSection
                icon={FileTextIcon}
                title={t(
                  "ກິດຈະການ ແລະ ປະເພດແຮ່",
                  "Activity & Mineral",
                  lang,
                )}
                subtitle={t(
                  "ກິດຈະການຫຼັກ ແລະ ປະເພດແຮ່ທີ່ສຳປະທານ",
                  "Primary activity + mineral type",
                  lang,
                )}
                tone="emerald"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field
                    label={t("ກິດຈະການ", "Activity", lang)}
                    required
                  >
                    <SearchableDropdown
                      value={form.activity}
                      onChange={(v) => setForm((f) => ({ ...f, activity: v }))}
                      options={activityOptions}
                      placeholder={t("-- ເລືອກກິດຈະການ --", "-- Select --", lang)}
                    />
                  </Field>
                  <Field label={t("ປະເພດແຮ່", "Mineral Type", lang)}>
                    <SearchableDropdown
                      value={form.mineralType}
                      onChange={(v) => setForm((f) => ({ ...f, mineralType: v }))}
                      options={mineralOptions}
                      placeholder={t("-- ເລືອກປະເພດແຮ່ --", "-- Select --", lang)}
                    />
                  </Field>
                  <Field
                    label={t("ເນື້ອທີ່ສຳປະທານ (Ha)", "Concession Area (Ha)", lang)}
                  >
                    <ThousandsInput
                      value={form.concessionArea}
                      onChange={(raw) =>
                        setForm((f) => ({ ...f, concessionArea: raw }))
                      }
                      placeholder="0"
                      className={`${fieldInput} text-right tabular-nums`}
                    />
                  </Field>
                  <Field
                    label={t("ອັດຕາຄ່າເຊົ່າ / Ha", "Rent / Ha", lang)}
                  >
                    <ThousandsInput
                      value={form.rentRatePerHa}
                      onChange={(raw) =>
                        setForm((f) => ({ ...f, rentRatePerHa: raw }))
                      }
                      placeholder="0"
                      className={`${fieldInput} text-right tabular-nums`}
                    />
                  </Field>
                </div>
              </FormSection>
            </>
          )}

          {currentStep === 1 && (
            <>
              <FormSection
                icon={MapPinIcon}
                title={t("ສະຖານທີ່ ແລະ ພິກັດ", "Location & Coordinates", lang)}
                subtitle={t(
                  "ແຂວງ ເມືອງ ບ້ານ ແລະ ພິກັດ GPS",
                  "Province, district, village + GPS",
                  lang,
                )}
                tone="sky"
              >
                <div className="flex flex-col gap-4">
                  <div>
                    <span className="text-[12px] font-medium text-[#475569] dark:text-[#cbd5e1] mb-1.5 block">
                      {t("ທີ່ຢູ່ໂຄງການ", "Project Address", lang)}{" "}
                      <span className="text-[#ef4444]">*</span>
                    </span>
                    <AddressPicker
                      province={form.province}
                      district={form.district}
                      village={form.village}
                      onChange={(addr) =>
                        setForm((f) => ({
                          ...f,
                          province: addr.province,
                          district: addr.district,
                          village: addr.village,
                        }))
                      }
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Field label={t("ລະຕິຈູດ", "Latitude", lang)}>
                      <input
                        type="number"
                        step="any"
                        value={form.latitude}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, latitude: e.target.value }))
                        }
                        placeholder="19.85"
                        className={`${fieldInput} font-mono text-right`}
                      />
                    </Field>
                    <Field label={t("ລົງຈິຈູດ", "Longitude", lang)}>
                      <input
                        type="number"
                        step="any"
                        value={form.longitude}
                        onChange={(e) =>
                          setForm((f) => ({ ...f, longitude: e.target.value }))
                        }
                        placeholder="102.50"
                        className={`${fieldInput} font-mono text-right`}
                      />
                    </Field>
                    <Field
                      label={t(
                        "ໂອນສິດໃຫ້ແຂວງ",
                        "Transfer to Province",
                        lang,
                      )}
                    >
                      <input
                        type="text"
                        value={form.transferToProvince}
                        onChange={(e) =>
                          setForm((f) => ({
                            ...f,
                            transferToProvince: e.target.value,
                          }))
                        }
                        placeholder={t("ຊື່ແຂວງ (ຖ້າມີ)", "Province (if any)", lang)}
                        className={fieldInput}
                      />
                    </Field>
                  </div>
                </div>
              </FormSection>

              {/* Polygon boundary — multi-point map for drawing the
                  project's actual concession area. Stored as a GeoJSON
                  Polygon in the existing `polygon` JSONB column. The
                  detail page (/concession-project/:id?tab=overview)
                  already knows how to render this shape. */}
              <FormSection
                icon={MapPinIcon}
                title={t(
                  "ຂອບເຂດໂຄງການ (Polygon)",
                  "Project Boundary (Polygon)",
                  lang,
                )}
                subtitle={t(
                  "ກົດປຸ່ມ \"ເລີ່ມແຕ້ມ\" ແລ້ວກົດເທິງແຜນທີ່ຫຼາຍຈຸດເພື່ອລ້ອມຂອບເຂດ — ດຶງຈຸດເພື່ອປັບ",
                  "Click Draw, then click multiple points on the map to enclose the area — drag vertices to adjust",
                  lang,
                )}
                tone="violet"
              >
                <PolygonDrawMap
                  coordinates={form.polygon}
                  onChange={(coords) =>
                    setForm((f) => ({ ...f, polygon: coords }))
                  }
                  height={420}
                  // Use the single-pin location as the visual anchor so
                  // the user has context for where the boundary goes.
                  projectLocation={
                    form.latitude && form.longitude
                      ? [Number(form.latitude), Number(form.longitude)]
                      : undefined
                  }
                  projectLabel={form.companyName || undefined}
                />
                <p className="text-[11px] text-[#94a3b8] mt-2 leading-relaxed">
                  {t(
                    "ຄຳແນະນຳ: ຕ້ອງມີຢ່າງໜ້ອຍ 3 ຈຸດເພື່ອໃຫ້ກາຍເປັນຂອບເຂດ. ຈຸດສຸດທ້າຍຈະປິດອັດຕະໂນມັດເມື່ອບັນທຶກ.",
                    "Tip: At least 3 points required to form a polygon. The boundary auto-closes on save.",
                    lang,
                  )}
                </p>
              </FormSection>
            </>
          )}

          {currentStep === 2 && (
            <>
              {/* ── Investment basics — Block A on the detail page ── */}
              <FormSection
                icon={CoinsIcon}
                title={t("ຂໍ້ມູນການລົງທຶນ", "Investment Information", lang)}
                subtitle={t(
                  "ປະເພດວິສາຫະກິດ, ມູນຄ່າລົງທຶນ, ປະລິມານສະສົມ",
                  "Enterprise type, value, accumulated reserves",
                  lang,
                )}
                tone="amber"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Field label={t("ປະເພດວິສາຫະກິດ", "Enterprise Type", lang)}>
                    <SearchableDropdown
                      value={form.businessType}
                      onChange={(v) =>
                        setForm((f) => ({ ...f, businessType: v }))
                      }
                      options={BUSINESS_TYPES}
                      placeholder={t("-- ເລືອກ --", "-- Select --", lang)}
                    />
                  </Field>
                  <Field
                    label={t("ເປີເຊັນຖືຮຸ້ນທີ່ຖື", "Shareholding %", lang)}
                  >
                    <input
                      type="text"
                      value={form.shareholdingPct}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          shareholdingPct: e.target.value,
                        }))
                      }
                      placeholder="100%"
                      className={fieldInput}
                    />
                  </Field>
                  <Field
                    label={t("ມາຈາກປະເທດ", "Country of Origin", lang)}
                  >
                    <input
                      type="text"
                      value={form.countryOfOrigin}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          countryOfOrigin: e.target.value,
                        }))
                      }
                      placeholder={t("ຈີນ, ໄທ, ...", "China, Thailand, ...", lang)}
                      className={fieldInput}
                    />
                  </Field>
                  <Field
                    label={t(
                      "ມູນຄ່າການລົງທຶນທັງຫມົດ",
                      "Total Project Value",
                      lang,
                    )}
                  >
                    <ThousandsInput
                      value={form.projectValue}
                      onChange={(raw) =>
                        setForm((f) => ({ ...f, projectValue: raw }))
                      }
                      placeholder="0"
                      className={`${fieldInput} text-right tabular-nums`}
                    />
                  </Field>
                  <Field label={t("ສະກຸນເງິນ", "Currency", lang)}>
                    <SearchableDropdown
                      value={form.currency}
                      onChange={(v) => setForm((f) => ({ ...f, currency: v }))}
                      options={CURRENCY_OPTIONS}
                      placeholder={t("-- ເລືອກ --", "-- Select --", lang)}
                    />
                  </Field>
                  <Field
                    label={t(
                      "ວັນເຊັນສັນຍາ",
                      "Contract Signing Date",
                      lang,
                    )}
                  >
                    <DatePickerField
                      value={form.signDate}
                      onChange={(v) => setForm((f) => ({ ...f, signDate: v }))}
                    />
                  </Field>
                  <Field
                    label={t(
                      "ວັນໝົດສັນຍາ",
                      "Contract End Date",
                      lang,
                    )}
                  >
                    <DatePickerField
                      value={form.endDate}
                      onChange={(v) => setForm((f) => ({ ...f, endDate: v }))}
                    />
                  </Field>
                  <Field
                    label={t(
                      "ວັນ/ເດືອນ/ປີ ເລີ່ມຜະລິດ",
                      "Production Start",
                      lang,
                    )}
                  >
                    <DatePickerField
                      value={form.productionStart}
                      onChange={(v) =>
                        setForm((f) => ({ ...f, productionStart: v }))
                      }
                    />
                  </Field>
                  <Field
                    label={t(
                      "ປະລິມານສະສົມທັງຫມົດ",
                      "Total Accumulated Reserves",
                      lang,
                    )}
                  >
                    <input
                      type="text"
                      value={form.totalReserves}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          totalReserves: e.target.value,
                        }))
                      }
                      placeholder={t("ໂຕນ, m³, ...", "Tons, m³, ...", lang)}
                      className={fieldInput}
                    />
                  </Field>
                  <Field
                    label={t(
                      "ປະລິມານທີ່ຍັງເຫລືອ",
                      "Remaining Reserves",
                      lang,
                    )}
                  >
                    <input
                      type="text"
                      value={form.remainingReserves}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          remainingReserves: e.target.value,
                        }))
                      }
                      placeholder={t("ໂຕນ, m³, ...", "Tons, m³, ...", lang)}
                      className={fieldInput}
                    />
                  </Field>
                </div>
              </FormSection>

              {/* ── Block B: Construction license ── */}
              <FormSection
                icon={FileTextIcon}
                title={t(
                  "ໃບອະນຸຍາດສຳປະທານກໍ່ສ້າງ",
                  "Construction Concession License",
                  lang,
                )}
                subtitle={t(
                  "ເລກທີ, ມື້ອອກໃຫ້, ມື້ໝົດກຳນົດ",
                  "Number, issued, expiry",
                  lang,
                )}
                tone="emerald"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Field
                    label={t(
                      "ເລກທີໃບອະນຸຍາດ",
                      "License Number",
                      lang,
                    )}
                  >
                    <input
                      type="text"
                      value={form.constructionLicenseNo}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          constructionLicenseNo: e.target.value,
                        }))
                      }
                      placeholder=""
                      className={`${fieldInput} font-mono`}
                    />
                  </Field>
                  <Field
                    label={t("ມື້ອອກໃຫ້", "Issued Date", lang)}
                  >
                    <DatePickerField
                      value={form.constructionLicenseIssued}
                      onChange={(v) =>
                        setForm((f) => ({
                          ...f,
                          constructionLicenseIssued: v,
                        }))
                      }
                    />
                  </Field>
                  <Field
                    label={t("ມື້ໝົດກຳນົດ", "Expiry Date", lang)}
                  >
                    <DatePickerField
                      value={form.constructionLicenseExpiry}
                      onChange={(v) =>
                        setForm((f) => ({
                          ...f,
                          constructionLicenseExpiry: v,
                        }))
                      }
                    />
                  </Field>
                </div>
              </FormSection>

              {/* ── Block C: Mining license ── */}
              <FormSection
                icon={FileTextIcon}
                title={t(
                  "ໃບອະນຸຍາດສຳປະທານຂຸດຄົ້ນ",
                  "Mining Concession License",
                  lang,
                )}
                subtitle={t(
                  "ເລກທີ, ມື້ອອກໃຫ້, ມື້ໝົດກຳນົດ, ແຮ່ທາດທີ່ຜະລິດ",
                  "Number, issued, expiry, mineral produced",
                  lang,
                )}
                tone="violet"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field
                    label={t(
                      "ເລກທີໃບອະນຸຍາດ",
                      "License Number",
                      lang,
                    )}
                  >
                    <input
                      type="text"
                      value={form.miningLicenseNo}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          miningLicenseNo: e.target.value,
                        }))
                      }
                      placeholder=""
                      className={`${fieldInput} font-mono`}
                    />
                  </Field>
                  <Field
                    label={t(
                      "ແຮ່ທາດທີ່ຜະລິດ",
                      "Mineral Produced",
                      lang,
                    )}
                  >
                    <SearchableDropdown
                      value={form.mineralType}
                      onChange={(v) =>
                        setForm((f) => ({ ...f, mineralType: v }))
                      }
                      options={mineralOptions}
                      placeholder={t(
                        "-- ເລືອກ --",
                        "-- Select --",
                        lang,
                      )}
                    />
                  </Field>
                  <Field
                    label={t("ມື້ອອກໃຫ້", "Issued Date", lang)}
                  >
                    <DatePickerField
                      value={form.miningLicenseIssued}
                      onChange={(v) =>
                        setForm((f) => ({
                          ...f,
                          miningLicenseIssued: v,
                        }))
                      }
                    />
                  </Field>
                  <Field
                    label={t("ມື້ໝົດກຳນົດ", "Expiry Date", lang)}
                  >
                    <DatePickerField
                      value={form.miningLicenseExpiry}
                      onChange={(v) =>
                        setForm((f) => ({
                          ...f,
                          miningLicenseExpiry: v,
                        }))
                      }
                    />
                  </Field>
                </div>
              </FormSection>

              {/* ── Description ── */}
              <FormSection
                icon={FileTextIcon}
                title={t("ຄຳອະທິບາຍ", "Description", lang)}
                subtitle={t(
                  "ລາຍລະອຽດເພີ່ມເຕີມຂອງໂຄງການ",
                  "Additional project notes",
                  lang,
                )}
                tone="indigo"
              >
                <Field label={t("ຄຳອະທິບາຍ", "Description", lang)}>
                  <textarea
                    value={form.description}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, description: e.target.value }))
                    }
                    rows={6}
                    placeholder={t(
                      "ລາຍລະອຽດເພີ່ມເຕີມ...",
                      "Additional notes...",
                      lang,
                    )}
                    className={`${fieldInput} resize-y`}
                  />
                </Field>
              </FormSection>
            </>
          )}

          {/* Wizard nav buttons */}
          <div className="flex items-center justify-between gap-3 mt-2">
            <Button
              variant="outline"
              onClick={goBack}
              disabled={currentStep === 0}
              className="h-10 gap-2 px-4 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeftIcon className="size-4" />
              {t("ກັບຄືນ", "Back", lang)}
            </Button>
            <span className="text-xs text-[#94a3b8] tabular-nums">
              {currentStep + 1} / {WIZARD_STEPS.length}
            </span>
            <Button
              onClick={goNext}
              disabled={saving}
              className="h-10 gap-2 px-5 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white shadow-sm"
            >
              {currentStep === WIZARD_STEPS.length - 1 ? (
                <>
                  <SaveIcon className="size-4" />
                  {saving
                    ? t("ກຳລັງບັນທຶກ...", "Saving...", lang)
                    : t("ບັນທຶກ", "Save", lang)}
                </>
              ) : (
                <>
                  {t("ຕໍ່ໄປ", "Next", lang)}
                  <ChevronRightIcon className="size-4" />
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Right: workflow stepper */}
        <div className="w-full lg:w-[360px] flex flex-col gap-6 lg:sticky lg:top-[160px] self-start">
          <ApprovalWorkflowStepper
            module="concession_project"
            currentStepIndex={1}
            lo={isLo}
            title={t("ການອະນຸມັດ Workflow", "Workflow Tracking", lang)}
            subtitle={t(
              "ສະຖານະການອະນຸມັດໂຄງການ",
              "Project approval status",
              lang,
            )}
          />
        </div>
      </div>

      {/* Delete confirmation modal */}
      {showDeleteConfirm && (
        <div
          className="fixed inset-0 z-[10000] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-md p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3 mb-4">
              <div className="size-10 rounded-xl bg-[#fef2f2] flex items-center justify-center shrink-0">
                <Trash2Icon className="size-5 text-[#dc2626]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#1e293b] dark:text-white">
                  {t("ຢືນຢັນການລົບ", "Confirm Delete", lang)}
                </h3>
                <p className="text-sm text-[#64748b] mt-1">
                  {t(
                    "ການລົບໂຄງການນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້ — ຖ້າມີຂໍ້ມູນອ້າງອີງລະບົບຈະຫ້າມ",
                    "This cannot be undone. The delete will be blocked if other records reference this project.",
                    lang,
                  )}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <Button
                variant="outline"
                onClick={() => setShowDeleteConfirm(false)}
                disabled={deleting}
                className="h-9 px-4 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
              >
                {t("ຍົກເລີກ", "Cancel", lang)}
              </Button>
              <Button
                onClick={handleDelete}
                disabled={deleting}
                className="h-9 px-4 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white shadow-sm"
              >
                {deleting
                  ? t("ກຳລັງລົບ...", "Deleting...", lang)
                  : t("ລົບ", "Delete", lang)}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default CreateConcessionProjectForm;
