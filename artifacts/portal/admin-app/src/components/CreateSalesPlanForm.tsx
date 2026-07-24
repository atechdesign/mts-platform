import { useEffect, useMemo, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
  CheckCircleIcon,
  PlusIcon,
  Trash2Icon,
  HomeIcon,
  PlaneIcon,
} from "lucide-react";
import { useLanguage } from "@admin/lib/useLanguage";
import { fetchAllPages } from "@admin/lib/companyCompliance";
import { useToast } from "@admin/hooks/use-toast";
import { MINERAL_TYPE_OPTIONS } from "@admin/lib/resourceFormula";
import { SearchableDropdown } from "@admin/components/SearchableDropdown";

/**
 * Full-page "Create Sales Plan" form (ສ້າງແຜນການຈຳໜ່າຍ).
 *
 * Mirrors the screenshot: a company + plan-year header, then two grid
 * tables — Domestic Plan and Export Plan — each with per-mineral rows and,
 * per row, a Total column + Quarter 1–4 columns. Every Total/Quarter holds a
 * Quantity ("Quality") cell plus a Value cell split into 3 currencies
 * (K = ກີບ, B = ບາດ, $ = ໂດລາ). Domestic's Total uses Production cost;
 * Export's Total uses Cost of sale price + a destination-country field.
 *
 * Persistence: each mineral row with a quantity becomes one quota_sales
 * record (qtyDomestic for the Domestic table, qtyExport for the Export
 * table). The full quarterly + multi-currency detail is stashed in the
 * record's `remark` JSON, so nothing is lost and it can be reloaded later.
 */

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);

interface CurCell {
  qty: string;
  k: string;
  b: string;
  usd: string;
}
interface PlanRow {
  id: string;
  mineral: string;
  unit: string;
  dest: string;
  grade: string;
  total: CurCell;
  quarters: CurCell[];
}

const emptyCur = (): CurCell => ({ qty: "", k: "", b: "", usd: "" });
const newRow = (): PlanRow => ({
  id: Math.random().toString(36).slice(2),
  mineral: "",
  unit: "ໂຕນ",
  dest: "",
  grade: "",
  total: emptyCur(),
  quarters: [emptyCur(), emptyCur(), emptyCur(), emptyCur()],
});

const toNum = (s: string) => Number(String(s ?? "").replace(/,/g, "")) || 0;

const cellInput =
  "w-[72px] h-8 px-2 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-xs text-right tabular-nums outline-none focus:border-[#4f46e5]";
const textInput =
  "w-full h-9 px-2.5 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-xs outline-none focus:border-[#4f46e5]";

export default function CreateSalesPlanForm() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, setLoc] = useLocation();

  const { data: companies = [] } = useQuery<any[]>({
    queryKey: ["/api/companies", { for: "create-sales-plan" }],
    // API caps pageSize at 100 — page through so the picker lists every company.
    queryFn: () => fetchAllPages<any>("/api/companies"),
  });

  const yearOptions = useMemo(() => {
    const y = new Date().getFullYear();
    return [y + 1, y, y - 1, y - 2].map(String);
  }, []);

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

  const [company, setCompany] = useState(editCompany);
  const [year, setYear] = useState(editYear || String(new Date().getFullYear()));
  const [domesticRows, setDomesticRows] = useState<PlanRow[]>([newRow()]);
  const [exportRows, setExportRows] = useState<PlanRow[]>([newRow()]);
  const [saving, setSaving] = useState(false);
  const [quotaPlanId, setQuotaPlanId] = useState("");
  // ids of the existing quota_sales rows this plan is made of (edit mode);
  // they are removed once the rewritten rows are saved.
  const [existingIds, setExistingIds] = useState<number[]>([]);
  const [hydrated, setHydrated] = useState(false);

  // Portal scope: lock the company to the logged-in account (create mode only;
  // edit mode keeps the plan's company). Resolve it once from the profile.
  useEffect(() => {
    if (isEdit) return;
    let alive = true;
    (async () => {
      try {
        let token: string | null = null;
        try {
          token = localStorage.getItem("auth_token");
        } catch {
          token = null;
        }
        const headers: Record<string, string> = {};
        if (token) headers.Authorization = `Bearer ${token}`;
        const pr = await fetch("/api/auth/profile", {
          credentials: "include",
          headers,
        });
        const pj = await pr.json();
        const u = pj?.user ?? pj?.data ?? pj ?? {};
        let name = u.companyName || u.company_name || "";
        const cid = u.companyId ?? u.company_id ?? null;
        if (cid != null && !name) {
          const cr = await fetch(`/api/companies/${cid}`, {
            credentials: "include",
            headers,
          });
          const cj = await cr.json();
          const c = cj?.data ?? cj ?? {};
          name =
            c.nameLao || c.name_lao || c.companyName || c.nameEnglish || "";
        }
        if (alive && name) setCompany(name);
      } catch {
        /* ignore */
      }
    })();
    return () => {
      alive = false;
    };
  }, [isEdit]);

  // Fetch the plan's existing rows (edit mode), then reconstruct the grid.
  const { data: existingRows = [] } = useQuery<any[]>({
    queryKey: ["/api/quota-sales", "edit", editCompany, editYear, editTin],
    enabled: isEdit,
    queryFn: async () => {
      // API caps pageSize at 100; fetch every page in parallel instead of the
      // old serial walk (which also over-asked with pageSize=500).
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

  useEffect(() => {
    if (!isEdit || hydrated || existingRows.length === 0) return;
    const dom: PlanRow[] = [];
    const exp: PlanRow[] = [];
    const ids: number[] = [];
    for (const r of existingRows) {
      if (r.id != null) ids.push(r.id);
      let meta: any = {};
      try {
        meta = JSON.parse(r.remark || "{}");
      } catch {
        meta = {};
      }
      const grid = meta.grid || null;
      const isExp =
        Number(r.qtyExport) > 0 || meta.salesType === "export";
      const row: PlanRow = {
        id: Math.random().toString(36).slice(2),
        mineral: r.mineralType || "",
        unit: grid?.unit || r.unit || "ໂຕນ",
        dest: grid?.dest || meta.buyer || "",
        grade: grid?.grade || "",
        total:
          grid?.total ||
          ({
            qty: String(isExp ? r.qtyExport : r.qtyDomestic),
            k: "",
            b: "",
            usd: "",
          } as CurCell),
        quarters:
          Array.isArray(grid?.quarters) && grid.quarters.length === 4
            ? grid.quarters
            : [emptyCur(), emptyCur(), emptyCur(), emptyCur()],
      };
      (isExp ? exp : dom).push(row);
    }
    setDomesticRows(dom.length ? dom : [newRow()]);
    setExportRows(exp.length ? exp : [newRow()]);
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

  const { data: approvedQuotaPlans = [] } = useQuery<any[]>({
    queryKey: ["/api/quota-plans", "sales-plan-form", companyRec?.id, year],
    enabled: !!company,
    queryFn: async () => {
      const params = new URLSearchParams({
        approvalStatus: "approved",
        pageSize: "200",
      });
      if (companyRec?.id != null) params.set("companyId", String(companyRec.id));
      if (year) params.set("year", String(year));
      const res = await fetch(`/api/quota-plans?${params.toString()}`, {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      const rows = Array.isArray(json) ? json : json.data ?? [];
      return rows.filter((p: any) => {
        const approved = String(p.approvalStatus ?? p.approval_status ?? "") === "approved";
        const active = ["active", ""].includes(String(p.status ?? "active"));
        const remaining = Number(p.quantityRemaining ?? p.quantity_remaining ?? p.planAmount ?? p.plan_amount ?? 0);
        const own =
          companyRec?.id == null || Number(p.companyId ?? p.company_id) === Number(companyRec.id);
        return approved && active && own && remaining > 0;
      });
    },
  });

  const selectedQuotaPlan = useMemo(
    () => approvedQuotaPlans.find((p) => String(p.id) === String(quotaPlanId)),
    [approvedQuotaPlans, quotaPlanId],
  );

  const selectQuotaPlan = (id: string) => {
    const plan = approvedQuotaPlans.find((p) => String(p.id) === String(id));
    setQuotaPlanId(id);
    if (!plan) return;
    setYear(String(plan.year ?? year));
    const mineral = String(plan.mineralType ?? plan.mineral_type ?? "");
    if (mineral) {
      setDomesticRows((prev) =>
        prev.map((row, idx) => (idx === 0 && !row.mineral ? { ...row, mineral } : row)),
      );
      setExportRows((prev) =>
        prev.map((row, idx) => (idx === 0 && !row.mineral ? { ...row, mineral } : row)),
      );
    }
  };

  const handleSave = async () => {
    if (!company) {
      toast({
        variant: "destructive",
        description: t("ກະລຸນາເລືອກບໍລິສັດ", "Please select a company", lang),
      });
      return;
    }
    if (!quotaPlanId) {
      toast({
        variant: "destructive",
        description: t(
          "ກະລຸນາເລືອກແຜນໂຄຕ້າປະຈຳປີທີ່ອະນຸມັດແລ້ວ",
          "Select an approved annual quota plan",
          lang,
        ),
      });
      return;
    }
    const yr = Number(year) || new Date().getFullYear();
    const tin = companyRec?.tin || `PLAN:${company}`;
    const companyId = companyRec?.id ?? null;

    const records: any[] = [];
    const build = (row: PlanRow, kind: "domestic" | "export") => {
      const qty =
        toNum(row.total.qty) ||
        row.quarters.reduce((s, q) => s + toNum(q.qty), 0);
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
        quotaPlanId: Number(quotaPlanId),
        concessionProjectId:
          selectedQuotaPlan?.concessionProjectId ??
          selectedQuotaPlan?.concession_project_id ??
          null,
        remark: JSON.stringify({
          source: "sales_plan",
          salesType: kind === "export" ? "export" : "domestic",
          buyer: row.dest || "",
          status: "approved",
          period: `${yr}`,
          submittedAt: new Date().toISOString().slice(0, 10),
          // Rich detail preserved for reload / audit; the list parser
          // ignores keys it doesn't know.
          grid: {
            unit: row.unit,
            dest: row.dest,
            grade: row.grade,
            total: row.total,
            quarters: row.quarters,
          },
        }),
      });
    };
    domesticRows.forEach((r) => build(r, "domestic"));
    exportRows.forEach((r) => build(r, "export"));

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

    setSaving(true);
    try {
      let token: string | null = null;
      try {
        token = localStorage.getItem("auth_token");
      } catch {
        token = null;
      }
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (token) headers.Authorization = `Bearer ${token}`;
      // Company-portal submission path: goes through the approval workflow
      // (/api/quota-sales-requests), auto-scoped to the caller's company. The
      // admin-only /api/quota-sales endpoint would 403 a company user.
      for (const rec of records) {
        const res = await fetch("/api/quota-sales-requests", {
          method: "POST",
          credentials: "include",
          headers,
          body: JSON.stringify(rec),
        });
        if (!res.ok) {
          const msg =
            (await res.json().catch(() => null))?.error ||
            "Failed to save sales plan";
          throw new Error(msg);
        }
      }
      // Edit mode: now that the new rows exist, remove the old ones.
      if (isEdit && existingIds.length > 0) {
        await Promise.all(
          existingIds.map((id) =>
            fetch(`/api/quota-sales/${id}`, {
              method: "DELETE",
              credentials: "include",
              headers,
            }).catch(() => null),
          ),
        );
      }
      await qc.invalidateQueries({ queryKey: ["/api/quota-sales"] });
      toast({
        variant: "success",
        description: t(
          isEdit ? "ອັບເດດແຜນການຈຳໜ່າຍແລ້ວ" : "ຍື່ນແຜນການຈຳໜ່າຍແລ້ວ — ລໍຖ້າການອະນຸມັດ",
          isEdit ? "Sales plan updated." : "Sales plan submitted — pending approval.",
          lang,
        ),
      });
      back();
    } catch (e) {
      toast({
        variant: "destructive",
        description: e instanceof Error ? e.message : "Failed to save",
      });
    } finally {
      setSaving(false);
    }
  };

  // ── Grid table (Domestic / Export) ────────────────────────────────
  const planTable = (
    variant: "domestic" | "export",
    rows: PlanRow[],
    setRows: React.Dispatch<React.SetStateAction<PlanRow[]>>,
  ) => {
    const isExport = variant === "export";
    const accent = isExport ? "#ea580c" : "#2563eb";
    const headerBg = isExport ? "bg-[#fff7ed]" : "bg-[#eff6ff]";

    const setCell = (
      rowId: string,
      bucket: "total" | number,
      field: keyof CurCell,
      value: string,
    ) =>
      setRows((prev) =>
        prev.map((r) => {
          if (r.id !== rowId) return r;
          if (bucket === "total")
            return { ...r, total: { ...r.total, [field]: value } };
          const quarters = r.quarters.map((q, i) =>
            i === bucket ? { ...q, [field]: value } : q,
          );
          return { ...r, quarters };
        }),
      );
    const setField = (
      rowId: string,
      field: "mineral" | "unit" | "dest" | "grade",
      v: string,
    ) =>
      setRows((prev) =>
        prev.map((r) => (r.id === rowId ? { ...r, [field]: v } : r)),
      );

    const curCells = (row: PlanRow, bucket: "total" | number) => {
      const cell = bucket === "total" ? row.total : row.quarters[bucket];
      return (
        <>
          <td className="px-1.5 py-1.5 border border-[#e2e8f0] dark:border-[#2d3348]">
            <input
              className={cellInput}
              value={cell.qty}
              onChange={(e) => setCell(row.id, bucket, "qty", e.target.value)}
              placeholder="0"
            />
          </td>
          <td className="px-1 py-1.5 border border-[#e2e8f0] dark:border-[#2d3348]">
            <input
              className={cellInput}
              value={cell.k}
              onChange={(e) => setCell(row.id, bucket, "k", e.target.value)}
              placeholder="K"
            />
          </td>
          <td className="px-1 py-1.5 border border-[#e2e8f0] dark:border-[#2d3348]">
            <input
              className={cellInput}
              value={cell.b}
              onChange={(e) => setCell(row.id, bucket, "b", e.target.value)}
              placeholder="B"
            />
          </td>
          <td className="px-1 py-1.5 border border-[#e2e8f0] dark:border-[#2d3348]">
            <input
              className={cellInput}
              value={cell.usd}
              onChange={(e) => setCell(row.id, bucket, "usd", e.target.value)}
              placeholder="$"
            />
          </td>
        </>
      );
    };

    const quarterLabels = [
      "ງວດ 1 / Qtr 1",
      "ງວດ 2 / Qtr 2",
      "ງວດ 3 / Qtr 3",
      "ງວດ 4 / Qtr 4",
    ];

    return (
      <div>
        <div
          className="flex items-center gap-2 mb-2 font-semibold text-sm"
          style={{ color: accent }}
        >
          {isExport ? (
            <PlaneIcon className="w-4 h-4" />
          ) : (
            <HomeIcon className="w-4 h-4" />
          )}
          {isExport
            ? t("ແຜນການສົ່ງອອກ / Export Plan", "Export Plan", lang)
            : t("ແຜນຂາຍພາຍໃນ / Domestic Plan", "Domestic Plan", lang)}
        </div>
        <div className="overflow-x-auto rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]">
          <table className="border-collapse text-xs min-w-max">
            <thead className={`${headerBg} dark:bg-[#12141f] text-[#475569]`}>
              <tr>
                <th
                  rowSpan={2}
                  className="px-2 py-2 border border-[#e2e8f0] dark:border-[#2d3348] font-medium whitespace-nowrap"
                >
                  {t("ຊະນິດແຮ່", "Mineral", lang)}
                </th>
                <th
                  rowSpan={2}
                  className="px-2 py-2 border border-[#e2e8f0] dark:border-[#2d3348] font-medium"
                >
                  {t("ໜ່ວຍ", "Unit", lang)}
                </th>
                <th
                  rowSpan={2}
                  className="px-2 py-2 border border-[#e2e8f0] dark:border-[#2d3348] font-medium whitespace-nowrap"
                >
                  {isExport
                    ? t("ສົ່ງອອກໄປປະເທດ", "Export to country", lang)
                    : t("ຈຳໜ່າຍໃຫ້ບໍລິສັດ", "Sell to company", lang)}
                </th>
                <th
                  rowSpan={2}
                  className="px-2 py-2 border border-[#e2e8f0] dark:border-[#2d3348] font-medium"
                >
                  {t("ຄຸນນະພາບ", "Grade", lang)}
                </th>
                <th
                  colSpan={4}
                  className="px-2 py-1.5 border border-[#e2e8f0] dark:border-[#2d3348] font-semibold text-center"
                >
                  {t("ລວມ / Total", "Total", lang)}
                </th>
                {quarterLabels.map((q) => (
                  <th
                    key={q}
                    colSpan={4}
                    className="px-2 py-1.5 border border-[#e2e8f0] dark:border-[#2d3348] font-semibold text-center whitespace-nowrap"
                  >
                    {q}
                  </th>
                ))}
                <th
                  rowSpan={2}
                  className="px-2 py-2 border border-[#e2e8f0] dark:border-[#2d3348]"
                />
              </tr>
              <tr className="text-[10px] text-[#64748b]">
                {/* Total group sub-headers */}
                <th className="px-1 py-1 border border-[#e2e8f0] dark:border-[#2d3348] whitespace-nowrap">
                  {t("ຈຳນວນ", "Quantity", lang)}
                </th>
                <th
                  colSpan={3}
                  className="px-1 py-1 border border-[#e2e8f0] dark:border-[#2d3348] whitespace-nowrap"
                >
                  {isExport
                    ? t(
                        "ມູນຄ່າຕາມລາຄາຂາຍ / Cost of sale price",
                        "Cost of sale price",
                        lang,
                      )
                    : t(
                        "ມູນຄ່າຕາມຕົ້ນທຶນການຜະລິດ / Production cost",
                        "Production cost",
                        lang,
                      )}
                </th>
                {quarterLabels.map((q) => (
                  <Fragment2 key={q}>
                    <th className="px-1 py-1 border border-[#e2e8f0] dark:border-[#2d3348] whitespace-nowrap">
                      {t("ຈຳນວນ", "Quantity", lang)}
                    </th>
                    <th
                      colSpan={3}
                      className="px-1 py-1 border border-[#e2e8f0] dark:border-[#2d3348]"
                    >
                      {t("ມູນຄ່າ / Value", "Value", lang)}
                    </th>
                  </Fragment2>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="px-1.5 py-1.5 border border-[#e2e8f0] dark:border-[#2d3348]">
                    <div className="min-w-[140px]">
                      <SearchableDropdown
                        value={row.mineral}
                        onChange={(v) => setField(row.id, "mineral", v)}
                        placeholder={t("ເລືອກ...", "Select...", lang)}
                        options={MINERAL_TYPE_OPTIONS.map((m) => ({
                          value: m.label,
                          label: m.label,
                        }))}
                      />
                    </div>
                  </td>
                  <td className="px-1.5 py-1.5 border border-[#e2e8f0] dark:border-[#2d3348]">
                    <input
                      className={`${textInput} w-[64px]`}
                      value={row.unit}
                      onChange={(e) =>
                        setField(row.id, "unit", e.target.value)
                      }
                    />
                  </td>
                  <td className="px-1.5 py-1.5 border border-[#e2e8f0] dark:border-[#2d3348]">
                    <input
                      className={`${textInput} min-w-[120px]`}
                      value={row.dest}
                      onChange={(e) =>
                        setField(row.id, "dest", e.target.value)
                      }
                      placeholder={
                        isExport
                          ? t("ປະເທດ...", "Country...", lang)
                          : t("ບໍລິສັດ...", "Company...", lang)
                      }
                    />
                  </td>
                  <td className="px-1.5 py-1.5 border border-[#e2e8f0] dark:border-[#2d3348]">
                    <input
                      className={`${textInput} w-[80px]`}
                      value={row.grade}
                      onChange={(e) =>
                        setField(row.id, "grade", e.target.value)
                      }
                      placeholder={t("ຄຸນນະພາບ", "Grade", lang)}
                    />
                  </td>
                  {curCells(row, "total")}
                  {curCells(row, 0)}
                  {curCells(row, 1)}
                  {curCells(row, 2)}
                  {curCells(row, 3)}
                  <td className="px-1.5 py-1.5 border border-[#e2e8f0] dark:border-[#2d3348] text-center">
                    <button
                      type="button"
                      onClick={() =>
                        setRows((prev) =>
                          prev.length > 1
                            ? prev.filter((r) => r.id !== row.id)
                            : prev,
                        )
                      }
                      className="text-[#ef4444] hover:bg-red-50 dark:hover:bg-red-950/30 rounded p-1"
                      aria-label="remove"
                    >
                      <Trash2Icon className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button
          type="button"
          onClick={() => setRows((prev) => [...prev, newRow()])}
          className="mt-2 inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-dashed text-xs font-medium transition-colors"
          style={{ color: accent, borderColor: accent }}
        >
          <PlusIcon className="w-3.5 h-3.5" />
          {t("ເພີ່ມແຖວແຮ່ທາດ", "Add mineral row", lang)}
        </button>
      </div>
    );
  };

  return (
    <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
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
          <h1 className="flex items-center flex-1 min-w-0 font-semibold text-[#202020] dark:text-white text-base sm:text-[24px] leading-[1.334]">
            {isEdit
              ? t("ແກ້ໄຂແຜນການຈຳໜ່າຍ", "Edit Sales Plan", lang)
              : t("ສ້າງແຜນການຈຳໜ່າຍໃໝ່", "New Sales Plan", lang)}
          </h1>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <button
              type="button"
              onClick={back}
              className="h-9 px-4 gap-2 rounded-xl border border-[#e2e8f0] bg-white hover:bg-[#f8fafc] text-sm font-semibold text-[#334155] flex items-center justify-center transition-colors"
            >
              <XIcon className="size-4 shrink-0" />
              <span className="hidden sm:inline">
                {t("ຍົກເລີກ", "Cancel", lang)}
              </span>
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="h-9 px-4 gap-2 rounded-xl text-white text-sm font-bold flex items-center justify-center transition-opacity disabled:opacity-60"
              style={{
                background:
                  "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
              }}
            >
              <CheckCircleIcon className="size-4 shrink-0" />
              <span className="hidden sm:inline">
                {saving
                  ? t("ກຳລັງບັນທຶກ...", "Saving...", lang)
                  : isEdit
                    ? t("ບັນທຶກ", "Save", lang)
                    : t("ຍື່ນແຜນ", "Submit Plan", lang)}
              </span>
            </button>
          </div>
        </div>
      </div>

      <div className="px-3 sm:px-6 py-6 max-w-[1400px] mx-auto w-full space-y-5">
        {/* Company + year selectors */}
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-[#64748b] mb-1 block">
              {t("ແຜນໂຄຕ້າປະຈຳປີທີ່ອະນຸມັດແລ້ວ *", "Approved annual quota plan *", lang)}
            </label>
            <SearchableDropdown
              value={quotaPlanId}
              onChange={selectQuotaPlan}
              placeholder={t("ເລືອກແຜນໂຄຕ້າ", "Select annual quota", lang)}
              options={approvedQuotaPlans.map((p) => ({
                value: String(p.id),
                label: `#${p.id} · ${p.mineralType ?? p.mineral_type ?? "—"} · ${p.year ?? "—"} · ${t("ເຫຼືອ", "remaining", lang)} ${Number(p.quantityRemaining ?? p.quantity_remaining ?? 0).toLocaleString()} ${p.unit ?? ""}`,
              }))}
              data-testid="select-sales-plan-annual-quota"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#64748b] mb-1 block">
              {t("ບໍລິສັດ *", "Company *", lang)}
            </label>
            {/* Portal: company is fixed to the logged-in account — read-only. */}
            <div
              className="flex h-10 items-center rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-3 text-sm text-[#1e293b]"
              data-testid="locked-sp-company"
            >
              {company ||
                t("ກຳລັງໂຫຼດບໍລິສັດ...", "Loading company...", lang)}
            </div>
            <p className="mt-1 text-[11px] text-[#94a3b8]">
              {t(
                "ບໍລິສັດຖືກກຳນົດຕາມບັນຊີຂອງທ່ານ",
                "Company is fixed to your account",
                lang,
              )}
            </p>
          </div>
          <div>
            <label className="text-xs font-semibold text-[#64748b] mb-1 block">
              {t("ແຜນປະຈຳປີ *", "Plan Year *", lang)}
            </label>
            <SearchableDropdown
              value={year}
              onChange={(v) => setYear(v)}
              searchable={false}
              options={yearOptions.map((y) => ({ value: y, label: y }))}
              data-testid="select-sp-year"
            />
          </div>
        </div>

        {/* 1. Domestic Plan */}
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5">
          {planTable("domestic", domesticRows, setDomesticRows)}
        </div>

        {/* 2. Export Plan */}
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5">
          {planTable("export", exportRows, setExportRows)}
        </div>
      </div>
    </div>
  );
}

// Tiny fragment helper so the quarter sub-header pairs can be keyed without a
// wrapping element that would break the table row.
function Fragment2({
  children,
}: {
  children: React.ReactNode;
  key?: string;
}) {
  return <>{children}</>;
}
