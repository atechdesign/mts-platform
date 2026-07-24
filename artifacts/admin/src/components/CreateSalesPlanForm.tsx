/**
 * Full-page "Create / Edit Sales Plan" form (ສ້າງແຜນການຈຳໜ່າຍ).
 *
 * Rebuilt 2026-06 to match the uploaded /uploads/ຟອມແຜນຈຳໜ່າຍ.html
 * spec while reusing the chrome from CreateSalesDeclarationForm:
 *   - Sticky breadcrumb + back + Save Draft / Submit toolbar
 *   - 2-column body (form sections left, ApprovalWorkflowStepper right)
 *   - 3 FormSection cards in indigo / emerald / amber tones
 *
 * Spec changes vs. the old form:
 *   §1 General — company + plan year
 *   §2 Domestic plan — single currency per plan, dynamic periods
 *      (ງວດ 1, ງວດ 2, ...), matrix per mineral row with Qty + Value
 *      per period, auto-computed row totals. Party column is a free
 *      text input ("ບໍລິສັດ...").
 *   §3 Export plan — same matrix as Domestic but party is a country
 *      dropdown (ຈີນ / ໄທ / ຫວຽດນາມ / ກຳປູເຈຍ / ສິງກະໂປ / ອື່ນໆ).
 *
 * Persistence: each mineral row with a quantity becomes one quota_sales
 * record (qtyDomestic for the Domestic table, qtyExport for the Export
 * table). The full new shape (currency, periods, per-period cells) is
 * stashed in `remark.grid` so it round-trips on edit.
 */
import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
  CheckCircleIcon,
  SaveIcon,
  PlusIcon,
  Trash2Icon,
  HomeIcon,
  PlaneIcon,
  ClipboardListIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { useToast } from "@/hooks/use-toast";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { CompanyPicker } from "@/components/CompanyPicker";
import { ApprovalWorkflowStepper } from "@/components/ApprovalWorkflowStepper";
import { MineralIconLabel } from "@/lib/mineralIcons";

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);

/* ─── Reference data (from the uploaded HTML) ──────────────────────── */

const UNIT_OPTIONS = [
  { value: "ໂຕນ", labelLo: "ໂຕນ", labelEn: "Tonnes" },
  { value: "ກິໂລ", labelLo: "ກິໂລ", labelEn: "Kilograms" },
  { value: "ແກລລອນ", labelLo: "ແກລລອນ", labelEn: "Gallons" },
];

const CURRENCY_OPTIONS = [
  { value: "LAK", labelLo: "ກີບ (LAK)", labelEn: "Kip (LAK)" },
  { value: "THB", labelLo: "ບາດ (THB)", labelEn: "Baht (THB)" },
  { value: "USD", labelLo: "USD", labelEn: "USD" },
  { value: "CNY", labelLo: "ຢວນ (CNY)", labelEn: "Yuan (CNY)" },
];

const CCY_SHORT: Record<string, string> = {
  LAK: "ກີບ",
  THB: "ບາດ",
  USD: "USD",
  CNY: "ຢວນ",
};

const EXPORT_COUNTRY_OPTIONS = [
  { value: "ຈີນ", labelLo: "ຈີນ", labelEn: "China" },
  { value: "ໄທ", labelLo: "ໄທ", labelEn: "Thailand" },
  { value: "ຫວຽດນາມ", labelLo: "ຫວຽດນາມ", labelEn: "Vietnam" },
  { value: "ກຳປູເຈຍ", labelLo: "ກຳປູເຈຍ", labelEn: "Cambodia" },
  { value: "ສິງກະໂປ", labelLo: "ສິງກະໂປ", labelEn: "Singapore" },
  { value: "ອື່ນໆ", labelLo: "ອື່ນໆ", labelEn: "Other" },
];

/* ─── State types ──────────────────────────────────────────────────── */

interface PeriodCell {
  qty: string;
  val: string;
}

interface PlanRow {
  id: string;
  mineral: string;
  unit: string;
  party: string;
  grade: string;
  cells: Record<string, PeriodCell>; // periodId → cell
}

interface Period {
  id: string;
  name: string;
}

interface PlanState {
  currency: string;
  periods: Period[];
  rows: PlanRow[];
}

const newPeriod = (idx: number): Period => ({
  id: Math.random().toString(36).slice(2, 9),
  name: `ງວດ ${idx + 1}`,
});

const newRow = (): PlanRow => ({
  id: Math.random().toString(36).slice(2, 9),
  mineral: "",
  unit: "ໂຕນ",
  party: "",
  grade: "",
  cells: {},
});

const emptyCell = (): PeriodCell => ({ qty: "", val: "" });

const toNum = (s: string) => Number(String(s ?? "").replace(/,/g, "")) || 0;

const fmt = (n: number) =>
  n
    ? n.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : "0";

/* ─── Input class helpers ──────────────────────────────────────────── */

const inputCls =
  "w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15 transition-colors";

// Per-cell number input — full-width so the input fills its column.
// The minimum width keeps the field readable even when the column
// auto-shrinks; the cell wrapper (PerPeriodCells) supplies padding.
const cellNumCls =
  "w-full min-w-[80px] h-8 px-2 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-xs text-right tabular-nums outline-none focus:border-[#4f46e5]";

const cellNumReadonlyCls =
  "w-full min-w-[80px] h-8 px-2 rounded-md border border-transparent bg-[#eef2ff] text-xs text-right tabular-nums font-semibold text-[#4f46e5] cursor-not-allowed";

const cellTextCls =
  "w-[140px] h-8 px-2 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-xs outline-none focus:border-[#4f46e5]";

/* ─── Component ────────────────────────────────────────────────────── */

export default function CreateSalesPlanForm() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const isLo = lang === "lo";
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, setLoc] = useLocation();

  // ── Edit mode: ?editCompany & ?editYear identify the plan to edit ──
  const editCompany = useMemo(
    () =>
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("editCompany") || ""
        : "",
    [],
  );
  const editYear = useMemo(
    () =>
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("editYear") || ""
        : "",
    [],
  );
  const editTin = useMemo(
    () =>
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("editTin") || ""
        : "",
    [],
  );
  const isEdit = !!editCompany;

  // ── Fetch dropdown data ────────────────────────────────────────────
  const { data: companies = [] } = useQuery<any[]>({
    queryKey: ["/api/companies", { for: "create-sales-plan" }],
    queryFn: async () => {
      // No pagination params → full company list as a bare array (cached).
      // `?pageSize=500` would be clamped to 100 and drop most companies.
      const res = await fetch("/api/companies", {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      return (Array.isArray(json) ? json : (json.data ?? [])) as any[];
    },
  });

  // Master units — populate the ຫົວໜ່ວຍ dropdown straight from
  // /master-data?tab=units so the form mirrors the canonical list.
  const { data: masterUnits = [] } = useQuery<any[]>({
    queryKey: ["/api/master-data/units", "create-sales-plan"],
    queryFn: async () => {
      const r = await fetch("/api/master-data/units?activeOnly=1", {
        credentials: "include",
      });
      if (!r.ok) return [];
      const j = await r.json();
      if (Array.isArray(j)) return j;
      if (Array.isArray(j?.data)) return j.data;
      return [];
    },
  });
  const unitDropdownOptions = useMemo(
    () =>
      (masterUnits || [])
        .map((u: any) => {
          const v = String(u?.nameLao || u?.code || u?.symbol || u?.name || "").trim();
          return v ? { value: v, label: v } : null;
        })
        .filter((x): x is { value: string; label: string } => !!x),
    [masterUnits],
  );

  // Master companies for the buyer picker on §2 Domestic Plan — same
  // shape CompanyPicker expects via its internal /api/companies fetch,
  // so we just pass the picker; no need to massage the list here.

  // Fallback master mineral list — used when the company has no
  // quota_plans yet. Keeps the dropdown usable while still making
  // the source explicit (label suffix in the option).
  const { data: masterMinerals = [] } = useQuery<any[]>({
    queryKey: ["/api/master-data/mineral-types", "create-sales-plan"],
    queryFn: async () => {
      const r = await fetch("/api/master-data/mineral-types?activeOnly=1", {
        credentials: "include",
      });
      if (!r.ok) return [];
      const j = await r.json();
      if (Array.isArray(j)) return j;
      if (Array.isArray(j?.data)) return j.data;
      return [];
    },
  });

  // Master countries — populate §3 Export Plan's "ສົ່ງອອກໄປປະເທດ"
  // dropdown straight from /master-data?tab=countries so the form
  // stays aligned with the canonical country registry.
  const { data: masterCountries = [] } = useQuery<any[]>({
    queryKey: ["/api/master-data/countries", "create-sales-plan"],
    queryFn: async () => {
      const r = await fetch("/api/master-data/countries?activeOnly=1", {
        credentials: "include",
      });
      if (!r.ok) return [];
      const j = await r.json();
      if (Array.isArray(j)) return j;
      if (Array.isArray(j?.data)) return j.data;
      return [];
    },
  });
  const countryDropdownOptions = useMemo(
    () =>
      (masterCountries || [])
        .map((c: any) => {
          const v = String(
            c?.nameLao || c?.nameEn || c?.code || c?.name || "",
          ).trim();
          return v ? { value: v, label: v } : null;
        })
        .filter((x): x is { value: string; label: string } => !!x),
    [masterCountries],
  );

  const yearOptions = useMemo(() => {
    const y = new Date().getFullYear();
    return [y + 1, y, y - 1, y - 2].map(String);
  }, []);

  // ── Form state ──────────────────────────────────────────────────────
  const [company, setCompany] = useState(editCompany);

  // Minerals this company is allowed to sell. We read every
  // quota_plans row (annual quota plans) for the selected company and
  // de-dup mineralType. Falls back to the master mineral list when
  // the company has no plans yet so the user can still draft a sales
  // plan, but the dropdown labels make the source explicit. Gated on a
  // selected company — the rows are only read by the mineral-dropdown
  // filter below, so don't walk every quota_plans page on first paint.
  const { data: companyPlans = [] } = useQuery<any[]>({
    queryKey: ["/api/quota-plans", "by-company", "for-sales-plan"],
    enabled: Boolean(company),
    queryFn: () => fetchAllPages<any>("/api/quota-plans"),
  });
  const [year, setYear] = useState(editYear || String(new Date().getFullYear()));
  // Default state: NO rows. The user explicitly adds rows via the
  // "+ ເພີ່ມແຖວແຮ່ທາດ" button below each table — Domestic and Export
  // plans are independently optional, so a sales plan can be all-
  // domestic, all-export, both, or even neither (though the save
  // handler still requires at least one row with qty > 0 across
  // both tables before it persists).
  const [domestic, setDomestic] = useState<PlanState>(() => {
    const periods = [newPeriod(0), newPeriod(1)];
    return { currency: "LAK", periods, rows: [] };
  });
  const [exportPlan, setExportPlan] = useState<PlanState>(() => {
    const periods = [newPeriod(0), newPeriod(1)];
    return { currency: "USD", periods, rows: [] };
  });
  const [saving, setSaving] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);
  const [existingIds, setExistingIds] = useState<number[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // ── Fetch the plan's existing rows (edit mode) ──────────────────────
  const { data: existingRows = [] } = useQuery<any[]>({
    queryKey: ["/api/quota-sales", "edit", editCompany, editYear, editTin],
    enabled: isEdit,
    queryFn: async () => {
      const all = await fetchAllPages<any>("/api/quota-sales");
      const wantName = editCompany.trim();
      const wantTin = editTin.trim();
      return all.filter((r) => {
        if (String(r.year) !== String(editYear)) return false;
        const nameMatch = String(r.companyName || "").trim() === wantName;
        const tinMatch = !!wantTin && String(r.tin || "").trim() === wantTin;
        return nameMatch || tinMatch;
      });
    },
  });

  // ── Hydrate the grid from the existing rows once they arrive ───────
  useEffect(() => {
    if (!isEdit || hydrated || existingRows.length === 0) return;

    // Build period buckets per plan, keyed by period name so multiple
    // rows of the same plan share periods. We derive currency from the
    // first row of each plan that carries it.
    const domPeriodMap = new Map<string, Period>();
    const expPeriodMap = new Map<string, Period>();
    let domCurrency: string | null = null;
    let expCurrency: string | null = null;
    const domRows: PlanRow[] = [];
    const expRows: PlanRow[] = [];
    const ids: number[] = [];

    for (const r of existingRows) {
      if (r.id != null) ids.push(r.id);
      let meta: any = {};
      try {
        meta = JSON.parse(r.remark || "{}");
      } catch {
        meta = {};
      }
      const grid = meta.grid || {};
      const isExp =
        Number(r.qtyExport) > 0 || meta.salesType === "export";
      const periodMap = isExp ? expPeriodMap : domPeriodMap;

      if (isExp && !expCurrency && grid.currency) expCurrency = grid.currency;
      if (!isExp && !domCurrency && grid.currency) domCurrency = grid.currency;

      // Period array: new shape uses byPeriod, legacy uses quarters
      const cells: Record<string, PeriodCell> = {};
      if (Array.isArray(grid.byPeriod) && grid.byPeriod.length > 0) {
        grid.byPeriod.forEach((entry: any) => {
          const name = entry.period || "";
          let p = periodMap.get(name);
          if (!p) {
            p = { id: Math.random().toString(36).slice(2, 9), name };
            periodMap.set(name, p);
          }
          cells[p.id] = {
            qty: String(entry.qty ?? ""),
            val: String(entry.val ?? ""),
          };
        });
      } else if (Array.isArray(grid.quarters)) {
        // Legacy 4-quarter shape — collapse to qty + sum of currencies.
        grid.quarters.forEach((q: any, i: number) => {
          const name = `ງວດ ${i + 1}`;
          let p = periodMap.get(name);
          if (!p) {
            p = { id: Math.random().toString(36).slice(2, 9), name };
            periodMap.set(name, p);
          }
          const val =
            toNum(q?.k) || toNum(q?.b) || toNum(q?.usd) || 0;
          cells[p.id] = {
            qty: String(q?.qty ?? ""),
            val: val ? String(val) : "",
          };
        });
      }

      const row: PlanRow = {
        id: Math.random().toString(36).slice(2, 9),
        mineral: r.mineralType || "",
        unit: grid.unit || r.unit || "ໂຕນ",
        party: grid.party || grid.dest || meta.buyer || "",
        grade: grid.grade || "",
        cells,
      };
      (isExp ? expRows : domRows).push(row);
    }

    // Ensure each plan has at least one period and one row.
    const ensurePeriods = (map: Map<string, Period>) => {
      const arr = Array.from(map.values());
      if (arr.length === 0)
        return [newPeriod(0), newPeriod(1)];
      // Renumber names to keep ງວດ 1, 2, ... order.
      return arr.map((p, i) => ({ ...p, name: `ງວດ ${i + 1}` }));
    };

    // Edit-mode hydration — keep the table empty when no rows came back
    // for that side. Previously we forced `[newRow()]` so the user
    // always saw a blank row; that contradicts the "default to empty"
    // contract, so we honour the actual server-shaped data instead.
    setDomestic({
      currency: domCurrency || "LAK",
      periods: ensurePeriods(domPeriodMap),
      rows: domRows,
    });
    setExportPlan({
      currency: expCurrency || "USD",
      periods: ensurePeriods(expPeriodMap),
      rows: expRows,
    });
    setExistingIds(ids);
    setHydrated(true);
  }, [isEdit, hydrated, existingRows]);

  const back = () => setLoc("/quota-management?tab=salesPlan");

  const companyRec = useMemo(
    () =>
      companies.find(
        (c) => (c.nameLao || c.name_lao || c.nameEnglish) === company,
      ),
    [companies, company],
  );

  // Minerals dropdown — restricted to what the picked company is
  // allowed to sell. We look up every quota_plans row for this
  // company (matched by companyId, then TIN as fallback) and pull
  // the distinct mineralType set. Falls back to the master mineral
  // list when the company has zero approved plans — the user can
  // still draft, but the option list makes it clear no quota plan
  // backs the choice yet.
  const mineralDropdownOptions = useMemo(() => {
    const wantId = companyRec?.id;
    const wantTin = (companyRec?.tin || "").trim();
    const matched = (companyPlans || []).filter((p: any) => {
      if (wantId && Number(p?.companyId) === Number(wantId)) return true;
      if (wantTin && String(p?.tin || "").trim() === wantTin) return true;
      return false;
    });
    const set = new Set<string>();
    for (const p of matched) {
      const m = String(p?.mineralType || "").trim();
      if (m) set.add(m);
    }
    if (set.size > 0) {
      return Array.from(set).map((m) => ({ value: m, label: m }));
    }
    // Fallback — master minerals so the form remains usable when a
    // company has no quota plan yet.
    return (masterMinerals || [])
      .map((m: any) => {
        const v = String(m?.nameLao || m?.name || m).trim();
        return v ? { value: v, label: v } : null;
      })
      .filter((x): x is { value: string; label: string } => !!x);
  }, [companyPlans, companyRec, masterMinerals]);

  /* ─── Period helpers ─────────────────────────────────────────────── */

  const renumberPeriods = (periods: Period[]): Period[] =>
    periods.map((p, i) => ({ ...p, name: `ງວດ ${i + 1}` }));

  const addPeriod = (kind: "domestic" | "export") => {
    const setter = kind === "domestic" ? setDomestic : setExportPlan;
    setter((prev) => ({
      ...prev,
      periods: renumberPeriods([
        ...prev.periods,
        newPeriod(prev.periods.length),
      ]),
    }));
  };

  const removePeriod = (kind: "domestic" | "export", id: string) => {
    const plan = kind === "domestic" ? domestic : exportPlan;
    if (plan.periods.length <= 1) {
      toast({
        variant: "destructive",
        description: t(
          "ຕ້ອງມີຢ່າງໜ້ອຍ 1 ງວດ",
          "At least one period is required",
          lang,
        ),
      });
      return;
    }
    const setter = kind === "domestic" ? setDomestic : setExportPlan;
    setter((prev) => ({
      ...prev,
      periods: renumberPeriods(prev.periods.filter((p) => p.id !== id)),
      rows: prev.rows.map((r) => {
        const { [id]: _, ...rest } = r.cells;
        return { ...r, cells: rest };
      }),
    }));
  };

  /* ─── Row helpers ────────────────────────────────────────────────── */

  const addRow = (kind: "domestic" | "export") => {
    const setter = kind === "domestic" ? setDomestic : setExportPlan;
    setter((prev) => ({ ...prev, rows: [...prev.rows, newRow()] }));
  };

  const removeRow = (kind: "domestic" | "export", id: string) => {
    // Each plan can drain all the way to zero rows. The save handler
    // validates "at least one mineral with qty > 0 across both plans"
    // at submit time, so the table can be empty during editing —
    // useful when a sales plan is purely domestic OR purely export.
    const setter = kind === "domestic" ? setDomestic : setExportPlan;
    setter((prev) => ({
      ...prev,
      rows: prev.rows.filter((r) => r.id !== id),
    }));
  };

  const setRowField = (
    kind: "domestic" | "export",
    rowId: string,
    field: "mineral" | "unit" | "party" | "grade",
    v: string,
  ) => {
    const setter = kind === "domestic" ? setDomestic : setExportPlan;
    setter((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => (r.id === rowId ? { ...r, [field]: v } : r)),
    }));
  };

  const setCell = (
    kind: "domestic" | "export",
    rowId: string,
    periodId: string,
    field: keyof PeriodCell,
    v: string,
  ) => {
    const setter = kind === "domestic" ? setDomestic : setExportPlan;
    setter((prev) => ({
      ...prev,
      rows: prev.rows.map((r) => {
        if (r.id !== rowId) return r;
        const existing = r.cells[periodId] || emptyCell();
        return {
          ...r,
          cells: { ...r.cells, [periodId]: { ...existing, [field]: v } },
        };
      }),
    }));
  };

  /* ─── Derived totals ─────────────────────────────────────────────── */

  const rowTotals = (row: PlanRow, periods: Period[]) => {
    let qty = 0;
    let val = 0;
    for (const p of periods) {
      const c = row.cells[p.id] || emptyCell();
      qty += toNum(c.qty);
      val += toNum(c.val);
    }
    return { qty, val };
  };

  const planTotal = (plan: PlanState) =>
    plan.rows.reduce((s, r) => s + rowTotals(r, plan.periods).val, 0);

  const domTotal = useMemo(() => planTotal(domestic), [domestic]);
  const expTotal = useMemo(() => planTotal(exportPlan), [exportPlan]);

  /* ─── Save ───────────────────────────────────────────────────────── */

  const handleSave = async (asDraft: boolean) => {
    if (!company) {
      toast({
        variant: "destructive",
        description: t("ກະລຸນາເລືອກບໍລິສັດ", "Please select a company", lang),
      });
      return;
    }
    const yr = Number(year) || new Date().getFullYear();
    const tin = companyRec?.tin || `PLAN:${company}`;
    const companyId = companyRec?.id ?? null;

    const records: any[] = [];

    const build = (
      row: PlanRow,
      plan: PlanState,
      kind: "domestic" | "export",
    ) => {
      const totals = rowTotals(row, plan.periods);
      const qty = totals.qty;
      if (!row.mineral || qty <= 0) return;
      records.push({
        year: yr,
        companyId,
        tin,
        companyName: company,
        concessionArea: "",
        mineralType: row.mineral,
        decisionNo: `SP-${Date.now().toString().slice(-8)}-${records.length}`,
        decisionDate: new Date().toISOString().slice(0, 10),
        unit: row.unit || "ໂຕນ",
        qtyExport: kind === "export" ? qty : 0,
        qtyDomestic: kind === "domestic" ? qty : 0,
        qtyTotal: qty,
        remark: JSON.stringify({
          source: "sales_plan",
          salesType: kind,
          buyer: row.party || "",
          status: asDraft ? "draft" : "approved",
          period: `${yr}`,
          submittedAt: new Date().toISOString().slice(0, 10),
          grid: {
            currency: plan.currency,
            unit: row.unit,
            party: row.party,
            grade: row.grade,
            total: totals,
            // byPeriod is the canonical new shape; we still write
            // `quarters` shaped data for any consumer that hasn't
            // been updated yet.
            byPeriod: plan.periods.map((p) => {
              const c = row.cells[p.id] || emptyCell();
              return {
                period: p.name,
                qty: c.qty,
                val: c.val,
              };
            }),
          },
        }),
      });
    };

    domestic.rows.forEach((r) => build(r, domestic, "domestic"));
    exportPlan.rows.forEach((r) => build(r, exportPlan, "export"));

    if (records.length === 0) {
      toast({
        variant: "destructive",
        description: t(
          "ກະລຸນາໃສ່ຢ່າງໜ້ອຍ 1 ແຮ່ທາດ ພ້ອມຈຳນວນ",
          "Add at least one mineral with a quantity",
          lang,
        ),
      });
      return;
    }

    if (asDraft) setSavingDraft(true);
    else setSaving(true);
    try {
      for (const rec of records) {
        const res = await fetch("/api/quota-sales", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(rec),
        });
        if (!res.ok) {
          const msg =
            (await res.json().catch(() => null))?.error ||
            "Failed to save sales plan";
          throw new Error(msg);
        }
      }
      // Edit mode: remove the old rows now that the rewrite succeeded.
      if (isEdit && existingIds.length > 0) {
        await Promise.all(
          existingIds.map((id) =>
            fetch(`/api/quota-sales/${id}`, {
              method: "DELETE",
              credentials: "include",
            }).catch(() => null),
          ),
        );
      }
      // Invalidate every cache key the salesPlan + annualQuota tabs
      // read from so the row count, status pills, and detail drawer
      // refresh the moment we navigate back. The summary endpoint
      // unions quota_plans + quota_sales, so a new sales-plan row
      // changes the rollups there too.
      await qc.invalidateQueries({ queryKey: ["/api/quota-sales"] });
      await qc.invalidateQueries({ queryKey: ["/api/quota-summary"] });
      await qc.invalidateQueries({ queryKey: ["/api/quota-plans"] });
      toast({
        variant: "success",
        description: asDraft
          ? t("ບັນທຶກສະບັບຮ່າງສຳເລັດ", "Draft saved", lang)
          : t(
              isEdit ? "ອັບເດດແຜນການຈຳໜ່າຍແລ້ວ" : "ບັນທຶກແຜນການຈຳໜ່າຍແລ້ວ",
              isEdit ? "Sales plan updated." : "Sales plan saved.",
              lang,
            ),
      });
      if (!asDraft) back();
    } catch (e) {
      toast({
        variant: "destructive",
        description: e instanceof Error ? e.message : "Failed to save",
      });
    } finally {
      setSaving(false);
      setSavingDraft(false);
    }
  };

  /* ─── Render ─────────────────────────────────────────────────────── */

  return (
    <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
      {/* Sticky header — breadcrumb + back + title + actions */}
      <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
            onClick={back}
          >
            {t("ໜ້າຫຼັກ", "Home", lang)}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
            onClick={back}
          >
            {t("ຄຸ້ມຄອງໂຄຕ້າ", "Quota Management", lang)}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {isEdit
              ? t("ແກ້ໄຂແຜນການຈຳໜ່າຍ", "Edit Sales Plan", lang)
              : t("ສ້າງແຜນການຈຳໜ່າຍ", "New Sales Plan", lang)}
          </span>
        </nav>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
          <button
            type="button"
            onClick={back}
            className="size-8 rounded-lg bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] flex items-center justify-center transition-colors"
            aria-label="Back"
          >
            <ChevronLeftIcon className="size-5 text-[#4f46e5]" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-semibold text-[#202020] dark:text-white text-base sm:text-[22px] leading-tight">
              {isEdit
                ? t("ແກ້ໄຂແຜນການຈຳໜ່າຍ", "Edit Sales Plan", lang)
                : t("ສ້າງແຜນການຈຳໜ່າຍໃໝ່", "New Sales Plan", lang)}
            </h1>
            <p className="text-[11px] text-[#94a3b8] mt-0.5">
              {t(
                "ກຳນົດແຜນຂາຍພາຍໃນ ແລະ ສົ່ງອອກ ຕາມງວດ — ເພີ່ມງວດ ແລະ ແຖວແຮ່ທາດໄດ້",
                "Set domestic and export plans by period — add periods and mineral rows freely",
                lang,
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <button
              type="button"
              onClick={() => handleSave(true)}
              disabled={savingDraft || saving}
              className="h-9 px-4 gap-2 rounded-xl border border-[#e2e8f0] bg-white hover:bg-[#f8fafc] text-sm font-semibold text-[#334155] flex items-center justify-center transition-colors disabled:opacity-60"
              data-testid="btn-save-draft"
            >
              <SaveIcon className="size-4 shrink-0" />
              <span className="hidden sm:inline">
                {savingDraft
                  ? t("ກຳລັງບັນທຶກ...", "Saving...", lang)
                  : t("ບັນທຶກສະບັບຮ່າງ", "Save Draft", lang)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleSave(false)}
              disabled={saving || savingDraft}
              className="h-9 px-4 gap-2 rounded-xl text-white text-sm font-bold flex items-center justify-center transition-opacity disabled:opacity-60"
              style={{
                background:
                  "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
              }}
              data-testid="btn-submit-plan"
            >
              <CheckCircleIcon className="size-4 shrink-0" />
              <span className="hidden sm:inline">
                {saving
                  ? t("ກຳລັງບັນທຶກ...", "Saving...", lang)
                  : isEdit
                    ? t("ບັນທຶກການແກ້ໄຂ", "Save Changes", lang)
                    : t("ບັນທຶກແຜນ", "Save Plan", lang)}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Body — 2-column grid */}
      <div className="px-6 py-6 w-full">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* ── Left: form sections ─────────────────────────────────── */}
          <div className="flex-1 min-w-0 flex flex-col gap-6">
            {/* §1 General */}
            <FormSection
              tone="indigo"
              icon={ClipboardListIcon}
              title={t("ພາກທີ 1: ຂໍ້ມູນທົ່ວໄປ", "§1 General Information", lang)}
              subtitle={t(
                "ບໍລິສັດ ແລະ ປີຂອງແຜນ",
                "Company and plan year",
                lang,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field
                  label={t("ບໍລິສັດ", "Company", lang)}
                  required
                  hint={t(
                    "ດຶງຂໍ້ມູນຈາກທະບຽນບໍລິສັດ",
                    "Sourced from companies registry",
                    lang,
                  )}
                >
                  <SearchableDropdown
                    value={company}
                    onChange={setCompany}
                    placeholder={t(
                      "-- ເລືອກບໍລິສັດ --",
                      "-- Select company --",
                      lang,
                    )}
                    options={companies.map((c) => {
                      const name =
                        c.nameLao || c.name_lao || c.nameEnglish || "";
                      return { value: name, label: name };
                    })}
                    data-testid="select-sp-company"
                  />
                </Field>
                <Field label={t("ແຜນປະຈຳປີ", "Plan Year", lang)} required>
                  <SearchableDropdown
                    value={year}
                    onChange={setYear}
                    searchable={false}
                    options={yearOptions.map((y) => ({ value: y, label: y }))}
                    data-testid="select-sp-year"
                  />
                </Field>
              </div>
            </FormSection>

            {/* §2 Domestic Plan */}
            <PlanSection
              tone="emerald"
              icon={HomeIcon}
              title={t(
                "ພາກທີ 2: ແຜນຂາຍພາຍໃນ / Domestic Plan",
                "§2 Domestic Plan",
                lang,
              )}
              subtitle={t(
                "ກຳນົດປະລິມານ ແລະ ມູນຄ່າ ການຂາຍພາຍໃນປະເທດ ຕາມງວດ",
                "Quantity and value of domestic sales by period",
                lang,
              )}
              plan={domestic}
              kind="domestic"
              lang={lang}
              isLo={isLo}
              partyLabel={t("ຈຳໜ່າຍໃຫ້ບໍລິສັດ", "Sell to company", lang)}
              partyPlaceholder={t("ບໍລິສັດ...", "Company...", lang)}
              partyMode="company"
              setRowField={setRowField}
              setCell={setCell}
              removeRow={removeRow}
              removePeriod={removePeriod}
              addPeriod={addPeriod}
              addRow={addRow}
              onCurrencyChange={(v) =>
                setDomestic((p) => ({ ...p, currency: v }))
              }
              rowTotals={rowTotals}
              mineralOptions={mineralDropdownOptions}
              mineralIconRecords={masterMinerals}
              unitOptions={unitDropdownOptions}
            />

            {/* §3 Export Plan */}
            <PlanSection
              tone="amber"
              icon={PlaneIcon}
              title={t(
                "ພາກທີ 3: ແຜນການສົ່ງອອກ / Export Plan",
                "§3 Export Plan",
                lang,
              )}
              subtitle={t(
                "ກຳນົດປະລິມານ ແລະ ມູນຄ່າ ການສົ່ງອອກໄປຕ່າງປະເທດ ຕາມງວດ",
                "Quantity and value of exports by period",
                lang,
              )}
              plan={exportPlan}
              kind="export"
              lang={lang}
              isLo={isLo}
              partyLabel={t("ສົ່ງອອກໄປປະເທດ", "Export to country", lang)}
              partyPlaceholder={t("-- ປະເທດ --", "-- Country --", lang)}
              partyMode="country"
              setRowField={setRowField}
              setCell={setCell}
              removeRow={removeRow}
              removePeriod={removePeriod}
              addPeriod={addPeriod}
              addRow={addRow}
              onCurrencyChange={(v) =>
                setExportPlan((p) => ({ ...p, currency: v }))
              }
              rowTotals={rowTotals}
              mineralOptions={mineralDropdownOptions}
              mineralIconRecords={masterMinerals}
              unitOptions={unitDropdownOptions}
              countryOptions={countryDropdownOptions}
            />
          </div>

          {/* ── Right: approval workflow + grand totals ─────────────── */}
          <div className="w-full lg:w-[340px] shrink-0">
            <div className="lg:sticky lg:top-[180px] space-y-4">
              <ApprovalWorkflowStepper
                module="quota_request"
                currentStepIndex={0}
                lo={isLo}
              />
              <div className="rounded-2xl border border-[#e2e8f0] bg-white p-4">
                <h3 className="text-xs font-semibold text-[#64748b] mb-3 uppercase tracking-wide">
                  {t("ມູນຄ່າລວມໂດຍປະມານ", "Estimated grand total", lang)}
                </h3>
                <div className="space-y-2 text-[13px]">
                  <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-emerald-50">
                    <span className="font-medium text-emerald-700 flex items-center gap-1.5">
                      <HomeIcon className="size-3.5" />
                      {t("ພາຍໃນ", "Domestic", lang)}
                    </span>
                    <span className="font-bold tabular-nums text-emerald-700">
                      {fmt(domTotal)}{" "}
                      <span className="text-[10px] font-medium">
                        {CCY_SHORT[domestic.currency] || domestic.currency}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-amber-50">
                    <span className="font-medium text-amber-700 flex items-center gap-1.5">
                      <PlaneIcon className="size-3.5" />
                      {t("ສົ່ງອອກ", "Export", lang)}
                    </span>
                    <span className="font-bold tabular-nums text-amber-700">
                      {fmt(expTotal)}{" "}
                      <span className="text-[10px] font-medium">
                        {CCY_SHORT[exportPlan.currency] || exportPlan.currency}
                      </span>
                    </span>
                  </div>
                </div>
                <p className="mt-3 text-[10px] text-[#94a3b8] leading-relaxed">
                  {t(
                    "ມູນຄ່າຂອງສອງແຜນຄຳນວນແຍກກັນຕາມສະກຸນເງິນທີ່ເລືອກ — ບໍ່ໄດ້ບວກລວມເຂົ້າກັນ.",
                    "Each plan's total is computed in its own currency — they're not summed together.",
                    lang,
                  )}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── PlanSection: header + currency + chips + matrix + add buttons ── */

function PlanSection({
  tone,
  icon,
  title,
  subtitle,
  plan,
  kind,
  lang,
  isLo,
  partyLabel,
  partyPlaceholder,
  partyMode,
  setRowField,
  setCell,
  removeRow,
  removePeriod,
  addPeriod,
  addRow,
  onCurrencyChange,
  rowTotals,
  mineralOptions,
  mineralIconRecords,
  unitOptions,
  countryOptions,
}: {
  tone: "emerald" | "amber";
  icon: any;
  title: string;
  subtitle: string;
  plan: PlanState;
  kind: "domestic" | "export";
  lang: Lang;
  isLo: boolean;
  partyLabel: string;
  partyPlaceholder: string;
  partyMode: "text" | "country" | "company";
  // Mineral picker options scoped to the picked company (or master
  // fallback when no plan exists). Unit picker options come straight
  // from /master-data?tab=units. Country options come from
  // /master-data?tab=countries and only matter for partyMode="country"
  // (the §3 Export Plan); Domestic / text modes ignore it.
  mineralOptions: { value: string; label: string }[];
  mineralIconRecords: any[];
  unitOptions: { value: string; label: string }[];
  countryOptions?: { value: string; label: string }[];
  setRowField: (
    kind: "domestic" | "export",
    rowId: string,
    field: "mineral" | "unit" | "party" | "grade",
    v: string,
  ) => void;
  setCell: (
    kind: "domestic" | "export",
    rowId: string,
    periodId: string,
    field: keyof PeriodCell,
    v: string,
  ) => void;
  removeRow: (kind: "domestic" | "export", id: string) => void;
  removePeriod: (kind: "domestic" | "export", id: string) => void;
  addPeriod: (kind: "domestic" | "export") => void;
  addRow: (kind: "domestic" | "export") => void;
  onCurrencyChange: (v: string) => void;
  rowTotals: (row: PlanRow, periods: Period[]) => { qty: number; val: number };
}) {
  const palette = SECTION_TONES[tone];
  const ccyLabel = CCY_SHORT[plan.currency] || plan.currency;
  // Derive the unit shown in the "ປະລິມານ (...)" column header from
  // the actual row data. We pick the first row that has a unit set —
  // in practice every row in a single plan uses the same unit, so
  // this matches the user's mental model. Falls back to a generic
  // "ຫົວໜ່ວຍ" hint when no row has been touched yet.
  const planUnitLabel =
    plan.rows.find((r) => String(r.unit || "").trim() !== "")?.unit ||
    t("ຫົວໜ່ວຍ", "Unit", lang);
  const accentColors =
    tone === "emerald"
      ? {
          chipBorder: "border-emerald-200",
          chipBg: "bg-emerald-50",
          chipText: "text-emerald-700",
          addBtnBorder: "border-emerald-300",
          addBtnText: "text-emerald-700",
          addBtnBg: "bg-emerald-50/50",
        }
      : {
          chipBorder: "border-amber-200",
          chipBg: "bg-amber-50",
          chipText: "text-amber-700",
          addBtnBorder: "border-amber-300",
          addBtnText: "text-amber-700",
          addBtnBg: "bg-amber-50/50",
        };

  return (
    <FormSection tone={tone} icon={icon} title={title} subtitle={subtitle}>
      {/* Period bar — currency + chips + add button */}
      <div className="flex flex-wrap items-center gap-2 mb-4 px-3 py-2.5 rounded-xl bg-[#f8fafc] border border-[#e2e8f0]">
        <span className="text-xs font-semibold text-[#64748b]">
          {t("ສະກຸນເງິນ", "Currency", lang)}:
        </span>
        <div className="min-w-[140px]">
          <SearchableDropdown
            value={plan.currency}
            onChange={onCurrencyChange}
            searchable={false}
            options={CURRENCY_OPTIONS.map((o) => ({
              value: o.value,
              label: isLo ? o.labelLo : o.labelEn,
            }))}
          />
        </div>
        <span className="h-5 w-px bg-[#e2e8f0] mx-1" />
        <span className="text-xs font-semibold text-[#64748b]">
          {t("ງວດ", "Periods", lang)}:
        </span>
        {plan.periods.map((p) => (
          <span
            key={p.id}
            className={`inline-flex items-center gap-1.5 rounded-full border ${accentColors.chipBorder} ${accentColors.chipBg} ${accentColors.chipText} pl-3 pr-1 py-1 text-xs font-semibold`}
          >
            {p.name}
            <button
              type="button"
              onClick={() => removePeriod(kind, p.id)}
              className="size-5 rounded-full bg-white/60 hover:bg-red-100 hover:text-red-600 text-[#64748b] flex items-center justify-center transition-colors"
              title={t("ລຶບງວດ", "Remove period", lang)}
              aria-label="remove-period"
            >
              <XIcon className="size-3" />
            </button>
          </span>
        ))}
        <button
          type="button"
          onClick={() => addPeriod(kind)}
          className={`inline-flex items-center gap-1.5 rounded-full border border-dashed ${accentColors.addBtnBorder} ${accentColors.addBtnBg} ${accentColors.addBtnText} px-3 py-1 text-xs font-semibold hover:opacity-80 transition-opacity`}
        >
          <PlusIcon className="size-3" />
          {t("ເພີ່ມງວດ", "Add period", lang)}
        </button>
      </div>

      {/* Matrix table */}
      <div className="overflow-x-auto rounded-xl border border-[#e2e8f0]">
        <table className="border-collapse text-xs min-w-max w-full">
          <thead>
            <tr className="bg-[#fafbfd]">
              <th
                rowSpan={2}
                className="bg-[#fafbfd] px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b] text-center w-[44px]"
              >
                {t("ລ/ດ", "No.", lang)}
              </th>
              <th
                rowSpan={2}
                className="bg-[#fafbfd] px-3 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b] text-left min-w-[160px]"
              >
                {t("ຊະນິດແຮ່", "Mineral", lang)}
              </th>
              <th
                rowSpan={2}
                className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]"
              >
                {t("ຫົວໜ່ວຍ", "Unit", lang)}
              </th>
              <th
                rowSpan={2}
                className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]"
              >
                {partyLabel}
              </th>
              <th
                colSpan={2}
                className={`px-2 py-2 border-b border-r border-[#eef0f5] font-semibold ${palette.totalHeader}`}
              >
                {t("ລວມ / Total", "Total", lang)}
              </th>
              {plan.periods.map((p) => (
                <th
                  key={p.id}
                  colSpan={2}
                  className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]"
                >
                  <span className="inline-flex items-center gap-1.5 justify-center">
                    {p.name}
                    <button
                      type="button"
                      onClick={() => removePeriod(kind, p.id)}
                      className="size-5 rounded-full bg-[#f1f3f8] hover:bg-red-100 hover:text-red-600 text-[#64748b] flex items-center justify-center transition-colors"
                      aria-label="remove-period-th"
                    >
                      <XIcon className="size-3" />
                    </button>
                  </span>
                </th>
              ))}
              <th
                rowSpan={2}
                className="px-2 py-2 border-b border-[#eef0f5] font-semibold text-[#1e293b] w-[44px]"
              />
            </tr>
            <tr className="bg-[#fafbfd] text-[11px] text-[#64748b]">
              <th
                className={`px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium ${palette.totalSub}`}
              >
                {t("ປະລິມານ", "Qty", lang)} ({planUnitLabel})
              </th>
              <th
                className={`px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium ${palette.totalSub}`}
              >
                {t("ມູນຄ່າ", "Value", lang)} ({ccyLabel})
              </th>
              {plan.periods.map((p) => (
                <PerPeriodSubHeader
                  key={p.id}
                  ccyLabel={ccyLabel}
                  unitLabel={planUnitLabel}
                  lang={lang}
                />
              ))}
            </tr>
          </thead>
          <tbody>
            {plan.rows.length === 0 && (
              <tr>
                <td
                  // Span across every column: No. + Mineral + Unit +
                  // Party + Grade-removed (was 4 leading) + Total (2)
                  // + per-period (2 each) + remove-button (1). With
                  // the leading 5 we get: 1+1+1+1+2+2*periods+1 → use
                  // a large fallback so the empty state cleanly spans
                  // whatever period count the user picked.
                  colSpan={6 + plan.periods.length * 2 + 1}
                  className="px-3 py-6 text-center text-xs text-[#94a3b8] border-b border-[#eef0f5]"
                >
                  {t(
                    "ຍັງບໍ່ມີຂໍ້ມູນ — ກົດ \"+ ເພີ່ມແຖວແຮ່ທາດ\" ດ້ານລຸ່ມເພື່ອເພີ່ມລາຍການ",
                    'No rows yet — click "+ Add mineral row" below to add one.',
                    lang,
                  )}
                </td>
              </tr>
            )}
            {plan.rows.map((row, idx) => {
              const totals = rowTotals(row, plan.periods);
              return (
                <tr key={row.id} className="hover:bg-[#f8fafc]">
                  <td className="bg-white px-2 py-1.5 border-b border-r border-[#eef0f5] text-center text-[#64748b] tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="bg-white px-2 py-1.5 border-b border-r border-[#eef0f5]">
                    <SearchableDropdown
                      value={row.mineral}
                      onChange={(v) => setRowField(kind, row.id, "mineral", v)}
                      placeholder={t("ເລືອກ...", "Select...", lang)}
                      options={mineralOptions}
                    />
                    {row.mineral && (
                      <MineralIconLabel
                        mineral={row.mineral}
                        records={mineralIconRecords}
                        className="mt-1 text-[11px] text-[#64748b] font-['Noto_Sans_Lao','Inter',sans-serif]"
                        badgeClassName="size-5 rounded-md"
                      />
                    )}
                  </td>
                  <td className="px-2 py-1.5 border-b border-r border-[#eef0f5]">
                    <div className="min-w-[110px]">
                      <SearchableDropdown
                        value={row.unit}
                        onChange={(v) => setRowField(kind, row.id, "unit", v)}
                        searchable={false}
                        options={unitOptions}
                        placeholder={t("ເລືອກ...", "Select...", lang)}
                      />
                    </div>
                  </td>
                  <td className="px-2 py-1.5 border-b border-r border-[#eef0f5]">
                    {partyMode === "country" ? (
                      <div className="min-w-[140px]">
                        <SearchableDropdown
                          value={row.party}
                          onChange={(v) =>
                            setRowField(kind, row.id, "party", v)
                          }
                          placeholder={partyPlaceholder}
                          options={
                            countryOptions && countryOptions.length > 0
                              ? countryOptions
                              : EXPORT_COUNTRY_OPTIONS.map((o) => ({
                                  value: o.value,
                                  label: isLo ? o.labelLo : o.labelEn,
                                }))
                          }
                        />
                      </div>
                    ) : partyMode === "company" ? (
                      // Domestic Plan buyer picker — uses the shared
                      // CompanyPicker so the user can search the full
                      // /company-management registry. The value sits
                      // in row.party (the company's nameLao); the save
                      // flow already passes that into remark.grid.party
                      // + remark.buyer.
                      <div className="min-w-[180px]">
                        <CompanyPicker
                          value={row.party}
                          onChange={(v) =>
                            setRowField(kind, row.id, "party", v)
                          }
                          placeholder={partyPlaceholder}
                        />
                      </div>
                    ) : (
                      <input
                        className={cellTextCls}
                        value={row.party}
                        onChange={(e) =>
                          setRowField(kind, row.id, "party", e.target.value)
                        }
                        placeholder={partyPlaceholder}
                      />
                    )}
                  </td>
                  {/* Total — readonly. Unit is already shown once
                      in the "ປະລິມານ (...)" column header via
                      planUnitLabel, so we don't repeat it per cell. */}
                  <td
                    className={`px-2 py-1.5 border-b border-r border-[#eef0f5] ${palette.totalCell}`}
                  >
                    <input
                      className={cellNumReadonlyCls}
                      value={fmt(totals.qty)}
                      readOnly placeholder="ປ້ອນຂໍ້ມູນ"
                    />
                  </td>
                  <td
                    className={`px-2 py-1.5 border-b border-r border-[#eef0f5] ${palette.totalCell}`}
                  >
                    <input
                      className={cellNumReadonlyCls}
                      value={fmt(totals.val)}
                      readOnly placeholder="ປ້ອນຂໍ້ມູນ"
                    />
                  </td>
                  {/* Per period — editable Qty + Value */}
                  {plan.periods.map((p) => {
                    const c = row.cells[p.id] || { qty: "", val: "" };
                    return (
                      <PerPeriodCells
                        key={p.id}
                        cell={c}
                        onQty={(v) =>
                          setCell(kind, row.id, p.id, "qty", v)
                        }
                        onVal={(v) =>
                          setCell(kind, row.id, p.id, "val", v)
                        }
                      />
                    );
                  })}
                  <td className="px-2 py-1.5 border-b border-[#eef0f5] text-center">
                    <button
                      type="button"
                      onClick={() => removeRow(kind, row.id)}
                      className="text-[#ef4444] hover:bg-red-50 rounded p-1 transition-colors"
                      aria-label="remove-row"
                    >
                      <Trash2Icon className="size-3.5" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <button
        type="button"
        onClick={() => addRow(kind)}
        className={`mt-3 inline-flex items-center gap-1.5 rounded-lg border border-dashed ${accentColors.addBtnBorder} ${accentColors.addBtnBg} ${accentColors.addBtnText} px-4 py-2 text-xs font-semibold hover:opacity-80 transition-opacity`}
      >
        <PlusIcon className="size-3.5" />
        {t("ເພີ່ມແຖວແຮ່ທາດ", "Add mineral row", lang)}
      </button>
    </FormSection>
  );
}

function PerPeriodSubHeader({
  ccyLabel,
  unitLabel,
  lang,
}: {
  ccyLabel: string;
  /** Unit pulled from the plan's first non-empty row.unit (see
   *  planUnitLabel in PlanSection). Defaults to a generic
   *  "ຫົວໜ່ວຍ" / "Unit" hint until the user selects one. */
  unitLabel: string;
  lang: Lang;
}) {
  return (
    <>
      <th className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium">
        {t("ປະລິມານ", "Qty", lang)} ({unitLabel})
      </th>
      <th className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium">
        {t("ມູນຄ່າ", "Value", lang)} ({ccyLabel})
      </th>
    </>
  );
}

function PerPeriodCells({
  cell,
  onQty,
  onVal,
}: {
  cell: PeriodCell;
  onQty: (v: string) => void;
  onVal: (v: string) => void;
}) {
  // Unit suffix is intentionally NOT rendered alongside the input.
  // The selected unit is surfaced once in the column header
  // ("ປະລິມານ (ໂຕນ)") via planUnitLabel — repeating it on every cell
  // adds visual noise without new information.
  return (
    <>
      <td className="px-2 py-1.5 border-b border-r border-[#eef0f5]">
        <input
          className={cellNumCls}
          value={cell.qty}
          onChange={(e) => onQty(e.target.value)}
          placeholder="0"
        />
      </td>
      <td className="px-2 py-1.5 border-b border-r border-[#eef0f5]">
        <input
          className={cellNumCls}
          value={cell.val}
          onChange={(e) => onVal(e.target.value)}
          placeholder="0"
        />
      </td>
    </>
  );
}

/* ─── FormSection card (mirrors CreateSalesDeclarationForm) ─────────── */

interface FormSectionProps {
  icon: any;
  title: string;
  subtitle?: string;
  tone?: "indigo" | "emerald" | "amber" | "violet";
  children: React.ReactNode;
}

const SECTION_TONES: Record<
  NonNullable<FormSectionProps["tone"]>,
  {
    bg: string;
    border: string;
    icon: string;
    totalHeader: string;
    totalSub: string;
    totalCell: string;
  }
> = {
  indigo: {
    bg: "bg-[#eef2ff]",
    border: "border-[#deddff]",
    icon: "text-[#4f46e5]",
    totalHeader: "bg-[#f3f6ff] text-[#4f46e5]",
    totalSub: "bg-[#f3f6ff]",
    totalCell: "bg-[#f3f6ff]",
  },
  emerald: {
    bg: "bg-[#ecfdf5]",
    border: "border-[#a7f3d0]",
    icon: "text-[#059669]",
    totalHeader: "bg-[#e7f6ee] text-[#1f9d62]",
    totalSub: "bg-[#e7f6ee]",
    totalCell: "bg-[#f0fdf4]",
  },
  amber: {
    bg: "bg-[#fffbeb]",
    border: "border-[#fde68a]",
    icon: "text-[#d97706]",
    totalHeader: "bg-[#fcefe2] text-[#e8833a]",
    totalSub: "bg-[#fcefe2]",
    totalCell: "bg-[#fff7ed]",
  },
  violet: {
    bg: "bg-[#f5f3ff]",
    border: "border-[#ddd6fe]",
    icon: "text-[#7c3aed]",
    totalHeader: "bg-[#f5f3ff] text-[#7c3aed]",
    totalSub: "bg-[#f5f3ff]",
    totalCell: "bg-[#f5f3ff]",
  },
};

function FormSection({
  icon: Icon,
  title,
  subtitle,
  tone = "indigo",
  children,
}: FormSectionProps) {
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
      {children}
    </section>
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
      <label className="text-xs font-semibold text-[#64748b] mb-1 block">
        {label}
        {required && <span className="text-[#dc2626] ml-1">*</span>}
      </label>
      {children}
      {hint && <p className="text-[10px] text-[#94a3b8] mt-1">{hint}</p>}
    </div>
  );
}
