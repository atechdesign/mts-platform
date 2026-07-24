import { useEffect, useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  PackageIcon,
  BarChart3Icon,
  CheckCircle2Icon,
  ClockIcon,
  XCircleIcon,
  PlusIcon,
  SearchIcon,
  RefreshCwIcon,
  ChevronRightIcon,
  SlidersHorizontalIcon,
  DownloadIcon,
  MoreVerticalIcon,
  CreditCardIcon,
  Building2Icon,
} from "lucide-react";
import { Input } from "@admin/components/ui/input";
import { MTSTableFooter } from "@admin/components/MTSTableFooter";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@admin/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@admin/components/ui/dialog";
import { apiJson, unwrapArray } from "@admin/lib/companyCompliance";
import { cn } from "@admin/lib/utils";

// ════════════════════════════════════════════════════════════════════════════
// Company-scoped Quota Management — company-facing quota view driven by the
// LOGGED-IN COMPANY'S data only. The company portal renders this as a direct
// annual quota page, without the admin-style tab strip.
//
// Each row merges the company's annual quota plan (/api/quota-plans) with its
// sales plan (/api/quota-sales), keyed by mineral, so the table shows the same
// columns as the admin console. Columns sourced from transport / declaration
// systems (เລື່ອນຍ້າຍ / ຕົ້ນທາງ / ປາຍທາງ) render "—" until those feeds are wired.
// ════════════════════════════════════════════════════════════════════════════

const QUOTA_TABS = ["annualQuota"] as const;
type ApprovalStatus = "approved" | "pending" | "rejected";

interface QuotaRow {
  key: string;
  companyId: number | null;
  companyName: string;
  tin: string | null;
  year: number | null;
  mineralLao: string;
  concession: string;
  unit: string;
  annualQuota: number; // plan_amount (annual quota)
  declared: number; // quantity_consumed (declared / used)
  annualRemaining: number;
  salesPlan: number; // sum qty_total from quota_sales
  salesCount: number; // number of sales records
  transport: number | null;
  origin: number | null;
  destination: number | null;
  lastUpdated: string | null;
  approvalStatus: ApprovalStatus;
  annualCertificateId: string | null;
  annualPlanApplicationId: string | null;
  concessionProjectId: number | null;
}

interface AnnualPlanApplication {
  id: string;
  concessionProjectId?: number | null;
  concession_project_id?: number | null;
  planYear?: number | null;
  plan_year?: number | null;
  reviewStatus?: string | null;
  review_status?: string | null;
  currentPaymentOrderId?: string | null;
  current_payment_order_id?: string | null;
  currentCertificateId?: string | null;
  current_certificate_id?: string | null;
  submittedAt?: string | null;
  submitted_at?: string | null;
  updatedAt?: string | null;
  updated_at?: string | null;
  createdAt?: string | null;
  created_at?: string | null;
}

const annualPlanApplicationsQueryKey = [
  "/api/annual-plan-applications/me",
  "quota-management",
] as const;

// ── Helpers ──────────────────────────────────────────────────────────────────
function fmt(n: number | string, fraction = 0): string {
  const x = Number(String(n).replace(/,/g, ""));
  if (!Number.isFinite(x)) return "0";
  return x.toLocaleString("en-US", {
    minimumFractionDigits: fraction,
    maximumFractionDigits: fraction === 0 ? 2 : fraction,
  });
}
function pct(num: number, den: number): number {
  if (!den) return 0;
  return Math.min(100, Math.max(0, (num / den) * 100));
}
function fmtDate(s: string | null): string {
  if (!s) return "—";
  const d = new Date(s);
  return isNaN(d.getTime()) ? "—" : d.toISOString().slice(0, 10);
}
function mineralColor(m: string): string {
  const s = (m || "").toLowerCase();
  if (/ຄຳ|ຄໍາ|gold|au/.test(m) || s.includes("gold")) return "#f59e0b";
  if (/ທອງແດງ|copper|cu/.test(m) || s.includes("copper")) return "#d97706";
  if (/ເຫຼັກ|iron|fe/.test(m) || s.includes("iron")) return "#475569";
  if (/ສັງກະສີ|zinc/.test(m) || s.includes("zinc")) return "#0891b2";
  return "#4f46e5";
}
async function jsonGet(url: string): Promise<any> {
  let token: string | null = null;
  try {
    token = localStorage.getItem("auth_token");
  } catch {
    token = null;
  }
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  try {
    const res = await fetch(url, { credentials: "include", headers });
    if (!res.ok) return { data: [] };
    return res.json();
  } catch {
    return { data: [] };
  }
}
function unwrap(json: any): any[] {
  if (json == null) return [];
  if (Array.isArray(json)) return json;
  if (Array.isArray(json.data)) return json.data;
  if (json.data && Array.isArray(json.data.rows)) return json.data.rows;
  if (Array.isArray(json.rows)) return json.rows;
  return [];
}
function unwrapObj(json: any): any {
  if (json == null) return {};
  if (json.data !== undefined && !Array.isArray(json.data)) return json.data;
  if (json.user !== undefined) return json.user;
  return json;
}

interface CompanyIdentity {
  companyId: number | null;
  companyName: string;
  tin: string | null;
  /** Concession/project name (companies.concession_name) — shown as the
   *  heading of the ບໍລິສັດ/ໂຄງການສຳປະທານ column. */
  concessionName: string | null;
}
async function resolveCompanyIdentity(): Promise<CompanyIdentity> {
  const profile = unwrapObj(await jsonGet("/api/auth/profile"));
  const companyId =
    profile.companyId ?? profile.company_id ?? profile.company?.id ?? null;
  let companyName =
    profile.companyName || profile.company_name || profile.company?.name || "";
  let tin: string | null = profile.tin || null;
  let concessionName: string | null = null;
  if (companyId != null) {
    try {
      const company = unwrapObj(await jsonGet(`/api/companies/${companyId}`));
      tin = company.tin || tin;
      companyName =
        company.nameLao ||
        company.name_lao ||
        company.companyName ||
        company.nameEnglish ||
        companyName;
      concessionName =
        company.concessionName || company.concession_name || null;
    } catch {
      /* fall back to profile fields */
    }
  }
  return {
    companyId: companyId != null ? Number(companyId) : null,
    companyName,
    tin,
    concessionName,
  };
}
function belongsToCompany(r: any, idn: CompanyIdentity | null): boolean {
  if (!idn) return true;
  const cid = r.companyId != null ? Number(r.companyId) : Number(r.company_id);
  if (idn.companyId != null && cid === idn.companyId) return true;
  if (idn.tin && r.tin === idn.tin) return true;
  if (
    idn.companyName &&
    (r.companyName === idn.companyName || r.nameLao === idn.companyName)
  )
    return true;
  return false;
}
function firstString(...values: unknown[]): string | null {
  for (const value of values) {
    if (value == null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return null;
}
function normalizeAnnualApplicationStatus(
  application: AnnualPlanApplication | null | undefined,
): string {
  return String(application?.reviewStatus ?? application?.review_status ?? "")
    .trim()
    .toLowerCase();
}
function annualApplicationDate(application: AnnualPlanApplication): string {
  return String(
    application.updatedAt ??
      application.updated_at ??
      application.submittedAt ??
      application.submitted_at ??
      application.createdAt ??
      application.created_at ??
      "",
  );
}
function annualApplicationTime(application: AnnualPlanApplication): number {
  const time = new Date(annualApplicationDate(application)).getTime();
  return Number.isFinite(time) ? time : 0;
}
async function fetchAnnualApplications(): Promise<AnnualPlanApplication[]> {
  try {
    const payload = await apiJson<unknown>("/api/annual-plan-applications/me?pageSize=50");
    return unwrapArray<AnnualPlanApplication>(payload);
  } catch {
    return [];
  }
}
function buildQuotaDetailUrl(row: QuotaRow): string {
  const params = new URLSearchParams();
  if (row.companyName && row.companyName !== "—") params.set("company", row.companyName);
  if (row.tin) params.set("tin", row.tin);
  if (row.year != null) params.set("year", String(row.year));
  if (row.mineralLao && row.mineralLao !== "—") params.set("mineral", row.mineralLao);
  if (row.annualPlanApplicationId) {
    params.set("applicationId", row.annualPlanApplicationId);
  }
  return `/quota-management/quota-detail?${params.toString()}`;
}

// ── KPI card ───────────────────────────────────────────────────────────────────
// Tinted status card — cloned from the admin /quota-management?tab=annualQuota
// design: soft tint background (color+"14"), matching border (color+"40"),
// icon badge top-right (color+"26"), big colored value, sub-line below.
function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  color,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div
      className="rounded-xl border p-4 select-none"
      style={{ backgroundColor: color + "14", borderColor: color + "40" }}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <p className="text-[12px] font-medium leading-tight text-[#475569]">
          {label}
        </p>
        <div
          className="flex size-8 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: color + "26" }}
        >
          <Icon className="size-4" style={{ color }} />
        </div>
      </div>
      <p className="text-2xl font-extrabold leading-none tabular-nums" style={{ color }}>
        {value}
      </p>
      {sub && (
        <p className="mt-1.5 text-[11px] leading-tight text-[#64748b]">{sub}</p>
      )}
    </div>
  );
}

// ── Status badge ───────────────────────────────────────────────────────────────
function ApprovalBadge({ status }: { status: ApprovalStatus }) {
  if (status === "approved")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
        <CheckCircle2Icon className="size-3" />
        ອະນຸມັດແລ້ວ
      </span>
    );
  if (status === "rejected")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">
        <XCircleIcon className="size-3" />
        ປະຕິເສດ
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
      <ClockIcon className="size-3" />
      ລໍຖ້າອະນຸມັດ
    </span>
  );
}

// ── Optional (toggleable) columns for the "ຕັ້ງຄ່າຖັນ" column-settings dialog ──
// Core identity/quota columns are always shown; only these secondary columns can
// be hidden. Keyed by a stable id gated in both <thead> and <tbody>.
const OPTIONAL_COLS: { key: string; label: string }[] = [
  { key: "concession", label: "ເນື້ອທີ່ສຳປະທານ (ha)" },
  { key: "salesUsage", label: "ການໃຊ້ແຜນຈຳໜ່າຍ" },
  { key: "transport", label: "ເຄື່ອນຍ້າຍ" },
  { key: "origin", label: "ຕົ້ນທາງ" },
  { key: "destination", label: "ປາຍທາງ" },
  { key: "lastUpdated", label: "ອັບເດດຫຼ້າສຸດ" },
];

// ════════════════════════════════════════════════════════════════════════════
// Page
// ════════════════════════════════════════════════════════════════════════════
function QuotaManagementPage() {
  const [, navigate] = useLocation();
  const [search, setSearch] = useState("");
  const [filterYear, setFilterYear] = useState("all");
  const [filterMineral, setFilterMineral] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Column-settings dialog (wired from the "ຕັ້ງຄ່າຫຼັກ" toolbar button).
  const [colDialogOpen, setColDialogOpen] = useState(false);
  const [visibleCols, setVisibleCols] = useState<Set<string>>(
    () => new Set(OPTIONAL_COLS.map((c) => c.key)),
  );

  const [identity, setIdentity] = useState<CompanyIdentity | null>(null);
  const [identityError, setIdentityError] = useState(false);

  useEffect(() => {
    let alive = true;
    resolveCompanyIdentity()
      .then((idn) => alive && setIdentity(idn))
      .catch(() => alive && setIdentityError(true));
    return () => {
      alive = false;
    };
  }, []);

  const plansQuery = useQuery<unknown>({
    queryKey: ["/api/quota-plans", "company", identity?.companyId, identity?.tin],
    enabled: !!identity,
    queryFn: () => {
      const params = new URLSearchParams({ pageSize: "300", page: "1" });
      if (identity?.companyId != null) params.set("companyId", String(identity.companyId));
      if (identity?.tin) params.set("tin", identity.tin);
      return jsonGet(`/api/quota-plans?${params.toString()}`);
    },
  });
  const salesQuery = useQuery<unknown>({
    queryKey: ["/api/quota-sales", "company", identity?.companyId, identity?.tin],
    enabled: !!identity,
    queryFn: () => {
      const params = new URLSearchParams({ pageSize: "300", page: "1" });
      if (identity?.companyId != null) params.set("companyId", String(identity.companyId));
      if (identity?.tin) params.set("tin", identity.tin);
      return jsonGet(`/api/quota-sales?${params.toString()}`);
    },
  });
  const annualApplicationsQuery = useQuery<AnnualPlanApplication[]>({
    queryKey: annualPlanApplicationsQueryKey,
    enabled: !!identity,
    queryFn: fetchAnnualApplications,
    staleTime: 15_000,
  });
  const annualApplication = useMemo(() => {
    const applications = annualApplicationsQuery.data ?? [];
    const sorted = [...applications].sort(
      (a, b) => annualApplicationTime(b) - annualApplicationTime(a),
    );
    return (
      sorted.find((application) => normalizeAnnualApplicationStatus(application) === "approved") ??
      sorted[0] ??
      null
    );
  }, [annualApplicationsQuery.data]);
  const annualApplicationStatus = normalizeAnnualApplicationStatus(annualApplication);

  // All active (non-rejected, non-cancelled) applications whose revision
  // snapshots need to be surfaced as rows in the table.
  const activeApplicationIds = useMemo(
    () =>
      (annualApplicationsQuery.data ?? [])
        .filter(
          (app) =>
            !["rejected", "cancelled"].includes(
              normalizeAnnualApplicationStatus(app),
            ),
        )
        .map((app) => app.id),
    [annualApplicationsQuery.data],
  );

  // Fetch detail for every active application in parallel so the table shows
  // ALL pending / approved rows, not just the single "best" one.
  const applicationDetailQueries = useQueries({
    queries: activeApplicationIds.map((appId) => ({
      queryKey: ["/api/annual-plan-applications", "detail", appId],
      enabled: !!appId,
      queryFn: () =>
        jsonGet(`/api/annual-plan-applications/${encodeURIComponent(appId)}`),
      staleTime: 15_000,
    })),
  });

  // Keep a backward-compat alias for the "best" application detail (used by
  // the workflow-panel that appears at the top of the page).
  const annualApplicationDetailQuery = useMemo(
    () =>
      applicationDetailQueries[
        activeApplicationIds.indexOf(annualApplication?.id ?? "")
      ] ?? { data: undefined },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [annualApplication?.id, applicationDetailQueries],
  );

  // Merge plans + sales (scoped to the logged-in company) into one row per
  // mineral+year.
  const rows: QuotaRow[] = useMemo(() => {
    const plans = unwrap(plansQuery.data).filter((r) =>
      belongsToCompany(r, identity),
    );
    const sales = unwrap(salesQuery.data).filter((r) =>
      belongsToCompany(r, identity),
    );
    const map = new Map<string, QuotaRow>();
    const keyOf = (m: any) =>
      `${String(m.mineralType ?? m.mineral_type ?? "—")}||${m.year ?? ""}`;
    const ensure = (m: any): QuotaRow => {
      const k = keyOf(m);
      let row = map.get(k);
      if (!row) {
        row = {
          key: k,
          companyId:
            m.companyId != null
              ? Number(m.companyId)
              : m.company_id != null
                ? Number(m.company_id)
                : null,
          companyName: m.companyName ?? m.company_name ?? "—",
          tin: m.tin ?? null,
          year: m.year != null ? Number(m.year) : null,
          mineralLao: m.mineralType ?? m.mineral_type ?? "—",
          concession: String(m.concessionArea ?? m.concession_area ?? "") || "—",
          unit: m.unit ?? "",
          annualQuota: 0,
          declared: 0,
          annualRemaining: 0,
          salesPlan: 0,
          salesCount: 0,
          transport: null,
          origin: null,
          destination: null,
          lastUpdated: null,
          approvalStatus: "pending",
          annualCertificateId: null,
          annualPlanApplicationId: null,
          concessionProjectId:
            m.concessionProjectId != null
              ? Number(m.concessionProjectId)
              : m.concession_project_id != null
                ? Number(m.concession_project_id)
                : m.projectId != null
                  ? Number(m.projectId)
                  : m.project_id != null
                    ? Number(m.project_id)
                    : null,
        };
        map.set(k, row);
      }
      return row;
    };
    const newer = (a: string | null, b: string | null): string | null => {
      if (!a) return b;
      if (!b) return a;
      return new Date(a).getTime() >= new Date(b).getTime() ? a : b;
    };

    for (const p of plans) {
      const row = ensure(p);
      row.annualQuota += Number(p.planAmount ?? p.plan_amount) || 0;
      row.declared += Number(p.quantityConsumed ?? p.quantity_consumed) || 0;
      row.annualRemaining +=
        Number(p.quantityRemaining ?? p.quantity_remaining) || 0;
      if (!row.unit) row.unit = p.unit ?? "";
      const st = String(p.status ?? p.approvalStatus ?? "");
      row.approvalStatus =
        st === "active" || st === "approved"
          ? "approved"
          : st === "cancelled" || st === "rejected"
            ? "rejected"
            : "pending";
      row.lastUpdated = newer(
        row.lastUpdated,
        p.updatedAt ?? p.updated_at ?? p.createdAt ?? p.created_at ?? null,
      );
      row.annualCertificateId =
        firstString(
          p.currentCertificateId,
          p.current_certificate_id,
          p.annualCertificateId,
          p.annual_certificate_id,
          p.certificateId,
          p.certificate_id,
        ) ?? row.annualCertificateId;
      row.annualPlanApplicationId =
        firstString(
          row.annualPlanApplicationId,
          p.annualPlanApplicationId,
          p.annual_plan_application_id,
          p.applicationId,
          p.application_id,
        ) ?? null;
      row.concessionProjectId =
        row.concessionProjectId ??
        (p.concessionProjectId != null
          ? Number(p.concessionProjectId)
          : p.concession_project_id != null
            ? Number(p.concession_project_id)
            : p.projectId != null
              ? Number(p.projectId)
              : p.project_id != null
                ? Number(p.project_id)
                : null);
    }
    for (const s of sales) {
      const row = ensure(s);
      row.salesPlan += Number(s.qtyTotal ?? s.qty_total) || 0;
      row.salesCount += 1;
      if (!row.unit) row.unit = s.unit ?? "";
      row.lastUpdated = newer(
        row.lastUpdated,
        s.updatedAt ?? s.updated_at ?? s.createdAt ?? s.created_at ?? null,
      );
    }
    // ── Pending / approved application rows ──────────────────────────
    // For EACH active application (pending, approved, etc.) surface its
    // submitted mineral rows so the table reflects every plan the company
    // has filed, not just the "best" one. Rows from real quota_plans take
    // precedence — if a key already exists from the plans loop above we
    // skip it (the approved quota-plan is the authoritative source).
    for (const detailQuery of applicationDetailQueries) {
      const rawDetail = (detailQuery.data as any)?.data ?? detailQuery.data;
      if (!rawDetail) continue;
      const application = rawDetail?.application;
      const revisions: any[] = rawDetail?.revisions ?? [];
      const snapshot = revisions.length
        ? revisions[revisions.length - 1]?.snapshot
        : null;
      const fullPlan = snapshot?.fullPlan;
      if (!application || !fullPlan) continue;

      const appStatus = normalizeAnnualApplicationStatus(application);
      const approval: QuotaRow["approvalStatus"] =
        appStatus === "approved"
          ? "approved"
          : appStatus === "rejected" || appStatus === "cancelled"
            ? "rejected"
            : "pending";
      const appYear =
        Number(fullPlan?.project?.year) ||
        Number(application.planYear ?? application.plan_year) ||
        null;
      const submittedAt = annualApplicationDate(application) || null;
      const salesByMineral = new Map<string, number>();
      for (const sRow of fullPlan?.salesPlan?.rows ?? []) {
        const m = String(sRow?.mineral ?? "").trim();
        if (!m) continue;
        salesByMineral.set(
          m,
          (salesByMineral.get(m) || 0) + (Number(sRow?.total?.qty) || 0),
        );
      }
      for (const mRow of fullPlan?.mining?.rows ?? []) {
        const mineral = String(mRow?.mineral ?? "").trim();
        if (!mineral) continue;
        const k = `${mineral}||${appYear ?? ""}`;
        if (map.has(k)) continue; // real quota-plan row already exists
        const qty = Number(mRow?.total?.qty) || 0;
        map.set(k, {
          key: k,
          companyId: identity?.companyId ?? null,
          companyName:
            fullPlan?.project?.company || identity?.companyName || "—",
          tin: identity?.tin ?? null,
          year: appYear,
          mineralLao: mineral,
          concession: String(fullPlan?.project?.area ?? "") || "—",
          unit: mRow?.unit ?? "",
          annualQuota: qty,
          declared: 0,
          annualRemaining: qty,
          salesPlan: salesByMineral.get(mineral) || 0,
          salesCount: salesByMineral.has(mineral) ? 1 : 0,
          transport: null,
          origin: null,
          destination: null,
          lastUpdated: submittedAt,
          approvalStatus: approval,
          annualCertificateId: null,
          annualPlanApplicationId: String(application.id ?? "") || null,
          concessionProjectId:
            application.concessionProjectId != null
              ? Number(application.concessionProjectId)
              : application.concession_project_id != null
                ? Number(application.concession_project_id)
                : null,
        });
      }
    }
    return Array.from(map.values());
  }, [
    plansQuery.data,
    salesQuery.data,
    identity,
    applicationDetailQueries,
    annualApplication,
  ]);


  const years = useMemo(
    () =>
      Array.from(new Set(rows.map((r) => r.year).filter(Boolean))).sort(
        (a, b) => Number(b) - Number(a),
      ) as number[],
    [rows],
  );
  const minerals = useMemo(
    () => Array.from(new Set(rows.map((r) => r.mineralLao).filter(Boolean))),
    [rows],
  );

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        r.companyName.toLowerCase().includes(q) ||
        r.mineralLao.toLowerCase().includes(q) ||
        r.concession.toLowerCase().includes(q);
      const matchesYear =
        filterYear === "all" || String(r.year) === filterYear;
      const matchesMineral =
        filterMineral === "all" || r.mineralLao === filterMineral;
      const matchesStatus =
        filterStatus === "all" || r.approvalStatus === filterStatus;
      return matchesSearch && matchesYear && matchesMineral && matchesStatus;
    });
  }, [rows, search, filterYear, filterMineral, filterStatus]);

  // Pagination
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filtered, safePage, pageSize],
  );

  useEffect(() => {
    setPage(1);
    setSelected(new Set());
  }, [search, filterYear, filterMineral, filterStatus, pageSize]);

  // Bulk selection (current page)
  const pageIds = paginated.map((r) => r.key);
  const allPageSelected =
    pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const togglePageAll = () =>
    setSelected((prev) => {
      const n = new Set(prev);
      if (allPageSelected) pageIds.forEach((id) => n.delete(id));
      else pageIds.forEach((id) => n.add(id));
      return n;
    });
  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const kpis = useMemo(() => {
    const annual = rows.reduce((s, r) => s + r.annualQuota, 0);
    const declared = rows.reduce((s, r) => s + r.declared, 0);
    const annualRemaining = rows.reduce((s, r) => s + r.annualRemaining, 0);
    const salesPlan = rows.reduce((s, r) => s + r.salesPlan, 0);
    const approved = rows.filter((r) => r.approvalStatus === "approved").length;
    const pending = rows.filter((r) => r.approvalStatus === "pending").length;
    const rejected = rows.filter((r) => r.approvalStatus === "rejected").length;
    const pendingQty = rows
      .filter((r) => r.approvalStatus === "pending")
      .reduce((s, r) => s + r.annualQuota, 0);
    return {
      annual,
      declared,
      annualRemaining,
      salesPlan,
      salesRemaining: Math.max(0, salesPlan - declared),
      approved,
      pending,
      rejected,
      pendingQty,
      total: rows.length,
    };
  }, [rows]);

  const companyTitle = identity?.companyName || "";

  const sectionTitle = "ລາຍການແຜນໂຄຕ້າປະຈຳປີ";

  // 5 status-driven cards.
  // Named distinctly from the module-level pct(num, den) helper used by the
  // table rows — this one is share-of-total for the stat cards specifically.
  const sharePct = (n: number) =>
    kpis.total > 0 ? ((n / kpis.total) * 100).toFixed(1) : "0.0";
  const companyCount = identity?.companyName ? 1 : 0;

  // "ລໍຖ້າຊຳລະເງິນ" — applications that have a payment order created but no
  // certificate yet (review approved, payment step not yet settled).
  const awaitingPaymentCount = useMemo(() => {
    return (annualApplicationsQuery.data ?? []).filter((app) => {
      const payId =
        app.currentPaymentOrderId ?? app.current_payment_order_id;
      const certId =
        app.currentCertificateId ?? app.current_certificate_id;
      const st = normalizeAnnualApplicationStatus(app);
      return (!!payId && !certId) || st.includes("payment");
    }).length;
  }, [annualApplicationsQuery.data]);

  const kpiCards = [
    {
      label: "ແຜນໂຄຕ້າປະຈຳປີທັງໝົດ",
      value: `${fmt(kpis.total)} ລາຍການ`,
      sub: `ຈາກ ${fmt(companyCount)} ບໍລິສັດ · ລວມທຸກສະຖານະ`,
      icon: PackageIcon,
      color: "#4f46e5",
    },
    {
      label: "ລໍຖ້າອະນຸມັດ",
      value: `${fmt(kpis.pending)} ລາຍການ`,
      sub: `${sharePct(kpis.pending)}% ຂອງທັງໝົດ · ຍອດທີ່ຂໍ ${fmt(kpis.pendingQty)} ໂຕນ`,
      icon: BarChart3Icon,
      color: "#f59e0b",
    },
    {
      label: "ລໍຖ້າຊຳລະເງິນ",
      value: `${fmt(awaitingPaymentCount)} ລາຍການ`,
      sub: `${sharePct(awaitingPaymentCount)}% ຂອງທັງໝົດ`,
      icon: CreditCardIcon,
      color: "#0891b2",
    },
    {
      label: "ອະນຸມັດແຜນໂຄຕ້າແລ້ວ",
      value: `${fmt(kpis.approved)} ລາຍການ`,
      sub: `${sharePct(kpis.approved)}% ຂອງທັງໝົດ · ${fmt(kpis.approved > 0 ? companyCount : 0)} ບໍລິສັດ`,
      icon: CheckCircle2Icon,
      color: "#059669",
    },
    {
      label: "ປະຕິເສດ",
      value: `${fmt(kpis.rejected)} ລາຍການ`,
      sub: `${sharePct(kpis.rejected)}% ຂອງທັງໝົດ`,
      icon: XCircleIcon,
      color: "#dc2626",
    },
  ];

  function navigateQuotaDetail(row: QuotaRow) {
    navigate(buildQuotaDetailUrl(row));
  }

  function exportCsv() {
    const head = [
      "#",
      "ບໍລິສັດ",
      "TIN",
      "ປີ",
      "ແຮ່ທາດ",
      "ໂຄຕ້າປະຈຳປີ",
      "ແຜນຈຳໜ່າຍ",
      "ແຈ້ງຈຳໜ່າຍ",
      "ຄົງເຫຼືອ",
      "ໜ່ວຍ",
      "ສະຖານະ",
    ];
    const lines = filtered.map((r, i) =>
      [
        i + 1,
        r.companyName,
        r.tin ?? "",
        r.year ?? "",
        r.mineralLao,
        r.annualQuota,
        r.salesPlan,
        r.declared,
        r.annualRemaining,
        r.unit,
        r.approvalStatus,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(","),
    );
    const csv = [head.join(","), ...lines].join("\n");
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `quota-${QUOTA_TABS[0]}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const planLabel = "ແຜນໂຄຕ້າປະຈຳປີ";

  // Loading / error
  if (
    plansQuery.isLoading ||
    salesQuery.isLoading ||
    (!identity && !identityError)
  ) {
    return (
      <div className="min-h-full bg-[#f8faff] pt-[64px] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="size-10 border-[3px] border-slate-200 border-t-[#4f46e5] rounded-full animate-spin" />
          <div className="text-sm">ກຳລັງໂຫລດແຜນໂຄຕ້າ...</div>
        </div>
      </div>
    );
  }
  if (plansQuery.isError && salesQuery.isError) {
    return (
      <div className="min-h-full bg-[#f8faff] pt-[64px] flex items-center justify-center">
        <div className="bg-white rounded-2xl border border-rose-200 p-6 max-w-md text-center shadow-sm">
          <div className="text-base font-semibold text-rose-700 mb-1">
            ໂຫລດຂໍ້ມູນບໍ່ສຳເລັດ
          </div>
          <button
            onClick={() => {
              plansQuery.refetch();
              salesQuery.refetch();
            }}
            className="px-4 py-2 bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-lg text-sm font-medium"
          >
            ລອງໃໝ່
          </button>
        </div>
      </div>
    );
  }

  const isFetching = plansQuery.isFetching || salesQuery.isFetching;
  const isQuotaPageFetching =
    isFetching ||
    annualApplicationsQuery.isFetching;

  return (
    <div className="min-h-full bg-[#f8faff] pt-[64px]">
      <div className="w-full px-6 py-6">
        {/* Breadcrumb */}
        <nav className="mb-3 flex items-center gap-2 text-sm text-[#64748b]">
          <span>ໜ້າຫຼັກ</span>
          <ChevronRightIcon className="size-3.5 text-[#cbd5e1]" />
          <span className="font-medium text-[#1e293b]">
            ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ
          </span>
        </nav>

        {/* Header */}
        <div className="mb-5">
          <h1 className="text-2xl font-bold tracking-tight text-[#1e293b]">
            ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ
          </h1>
          <p className="mt-1 text-sm text-[#64748b]">
            ຈັດການໂຄຕ້າ ແລະ ຕິດຕາມການແຈ້ງຈຳໜ່າຍ
            {companyTitle ? ` — ${companyTitle}` : ""}
          </p>
        </div>

        {/* KPI cards */}
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
          {kpiCards.map((c) => (
            <StatCard
              key={c.label}
              label={c.label}
              value={c.value}
              sub={c.sub}
              icon={c.icon}
              color={c.color}
            />
          ))}
        </div>


        {/* Section header + create */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#1e293b]">
              {sectionTitle}
            </h2>
            <p className="mt-0.5 text-sm text-[#64748b]">
              ຍື່ນຄຳຮ້ອງໂຄຕ້າ ແລະ ຕິດຕາມການອະນຸມັດ
            </p>
          </div>
          <button
            onClick={() => navigate("/quota-management/create-annual")}
            className="flex h-9 items-center gap-2 rounded-xl bg-[#4f46e5] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#4338ca]"
            data-testid="btn-create-quota-plan"
          >
            <PlusIcon className="size-4" />
            ສ້າງແຜນໂຄຕ້າປະຈຳປີ
          </button>
        </div>

        {/* Card: filters + table */}
        <div className="overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white">
          {/* Filter row */}
          <div className="flex flex-wrap items-center gap-2.5 border-b border-[#f1f5f9] p-4">
            <div className="relative min-w-[260px] flex-1">
              <SearchIcon className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#94a3b8]" />
              <Input
                placeholder="ຄົ້ນຫາບໍລິສັດ, ແຮ່, ສຳປະທານ..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-9 rounded-lg border-[#e2e8f0] pl-9 text-sm"
              />
            </div>
            <Select value={filterYear} onValueChange={setFilterYear}>
              <SelectTrigger className="h-9 w-36 rounded-lg border-[#e2e8f0] text-sm">
                <SelectValue placeholder="ປີທັງໝົດ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">ປີທັງໝົດ</SelectItem>
                {years.map((y) => (
                  <SelectItem key={y} value={String(y)}>
                    {y}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterMineral} onValueChange={setFilterMineral}>
              <SelectTrigger className="h-9 w-40 rounded-lg border-[#e2e8f0] text-sm">
                <SelectValue placeholder="ແຮ່ທາດທັງໝົດ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">ແຮ່ທາດທັງໝົດ</SelectItem>
                {minerals.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="h-9 w-40 rounded-lg border-[#e2e8f0] text-sm">
                <SelectValue placeholder="ສະຖານະທັງໝົດ" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">ສະຖານະທັງໝົດ</SelectItem>
                <SelectItem value="approved">ອະນຸມັດແລ້ວ</SelectItem>
                <SelectItem value="pending">ລໍຖ້າອະນຸມັດ</SelectItem>
                <SelectItem value="rejected">ປະຕິເສດ</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex-1" />
            <button
              onClick={() => {
                plansQuery.refetch();
                salesQuery.refetch();
                annualApplicationsQuery.refetch();
              }}
              title="ໂຫລດໃໝ່"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 text-sm text-[#475569] hover:bg-[#f8fafc]"
            >
              <RefreshCwIcon className={cn("size-4", isQuotaPageFetching && "animate-spin")} />
            </button>
            <button
              onClick={() => setColDialogOpen(true)}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 text-sm text-[#475569] hover:bg-[#f8fafc]"
              title="ຕັ້ງຄ່າຖັນ"
            >
              <SlidersHorizontalIcon className="size-4 text-[#4f46e5]" />
              ຕັ້ງຄ່າຫຼັກ
            </button>
            <button
              onClick={exportCsv}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-white px-3 text-sm text-[#475569] hover:bg-[#f8fafc]"
            >
              <DownloadIcon className="size-4 text-[#4f46e5]" />
              ດາວໂຫຼດ
            </button>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-summary-ignore="true">
              <thead>
                <tr className="divide-x divide-[#e2e8f0] whitespace-nowrap border-b border-t border-[#e2e8f0] bg-[#f8fafc] text-[#64748b]">
                  <th className="px-3 py-2.5 text-left" style={{ width: 44 }}>
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={togglePageAll}
                      className="size-4 cursor-pointer accent-[#4f46e5] align-middle"
                      aria-label="ເລືອກທັງໝົດ"
                    />
                  </th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium">ລຳດັບ</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium">ຊື່ໂຄງການສຳປະທານ</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium">ແຜນປະຈຳປີ</th>
                  <th className="px-3 py-2.5 text-left text-xs font-medium">ແຮ່ທາດ</th>
                  {visibleCols.has("concession") && (
                    <th className="px-3 py-2.5 text-left text-xs font-medium">ເນື້ອທີ່ສຳປະທານ (ha)</th>
                  )}
                  <th className="px-3 py-2.5 text-right text-xs font-medium">ແຜນໂຄຕ້າ/ແຜນຈຳໜ່າຍ</th>
                  {visibleCols.has("salesUsage") && (
                    <th className="px-3 py-2.5 text-left text-xs font-medium" style={{ minWidth: 170 }}>
                      ການໃຊ້ແຜນຈຳໜ່າຍ
                    </th>
                  )}
                  <th className="px-3 py-2.5 text-right text-xs font-medium">ແຈ້ງຈຳໜ່າຍ (T)</th>
                  {visibleCols.has("transport") && (
                    <th className="px-3 py-2.5 text-right text-xs font-medium">ເຄື່ອນຍ້າຍ (T)</th>
                  )}
                  {visibleCols.has("origin") && (
                    <th className="px-3 py-2.5 text-right text-xs font-medium">ຕົ້ນທາງ</th>
                  )}
                  {visibleCols.has("destination") && (
                    <th className="px-3 py-2.5 text-right text-xs font-medium">ປາຍທາງ</th>
                  )}
                  <th className="px-3 py-2.5 text-center text-xs font-medium">ສະຖານະອະນຸມັດ</th>
                  {visibleCols.has("lastUpdated") && (
                    <th className="px-3 py-2.5 text-left text-xs font-medium">ອັບເດດຫຼ້າສຸດ</th>
                  )}
                  <th className="sticky right-0 z-[2] w-16 whitespace-nowrap bg-[#f8fafc] px-3 py-2.5 text-center text-xs font-medium shadow-[inset_1px_0_0_0_#e2e8f0]">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginated.map((r, idx) => {
                  const usedSales = pct(r.declared, r.salesPlan);
                  const salesRemaining = Math.max(0, r.salesPlan - r.declared);
                  const isSel = selected.has(r.key);
                  const color = mineralColor(r.mineralLao);
                  return (
                    <tr
                      key={r.key}
                      onClick={() => navigateQuotaDetail(r)}
                      className={cn(
                        "cursor-pointer divide-x divide-[#f1f5f9] whitespace-nowrap border-b border-[#f1f5f9] transition-colors",
                        isSel ? "bg-[#eef2ff]" : "bg-white hover:bg-[#f8fafc]",
                      )}
                    >
                      <td className="px-3 py-3">
                        <input
                          type="checkbox"
                          checked={isSel}
                          onClick={(event) => event.stopPropagation()}
                          onChange={() => toggleOne(r.key)}
                          className="size-4 cursor-pointer accent-[#4f46e5] align-middle"
                          aria-label={`ເລືອກ ${r.mineralLao}`}
                        />
                      </td>
                      <td className="px-3 py-3 text-xs text-[#94a3b8]">
                        {(safePage - 1) * pageSize + idx + 1}
                      </td>
                      <td className="px-3 py-3" style={{ minWidth: 220 }}>
                        {(() => {
                          // Heading = concession/project name (falls back to the
                          // company name when the company has no distinct
                          // concession name). The concession AREA moved to its
                          // own "ເນື້ອທີ່ສຳປະທານ (ha)" column. Leading icon +
                          // TIN underline mirror the project-picker card.
                          // Prefer a real concession name; otherwise compose a
                          // project-style label from the (shortened) company
                          // name + mineral, e.g. "ໂຄງການ ພາສຸກ ມາຍນິ້ງ (ຄຳ)".
                          const distinctName =
                            identity?.concessionName &&
                            identity.concessionName !== r.companyName
                              ? identity.concessionName
                              : "";
                          const shortCompany = r.companyName
                            .replace(/^ບໍລິສັດ\s*/u, "")
                            .replace(/\s*ຈຳກັດ$/u, "")
                            .trim();
                          const projectName =
                            distinctName ||
                            `ໂຄງການ ${shortCompany}${
                              r.mineralLao && r.mineralLao !== "—"
                                ? ` (${r.mineralLao})`
                                : ""
                            }`;
                          return (
                            <div className="flex items-center gap-2.5">
                              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-[#eef2ff] text-[#4f46e5]">
                                <Building2Icon className="size-[18px]" />
                              </span>
                              <div className="min-w-0">
                                <div className="font-semibold text-[#1e293b] leading-snug">
                                  {projectName}
                                </div>
                                <div className="text-[12px] leading-tight text-[#64748b]">
                                  {r.companyName}
                                </div>
                                {r.tin && (
                                  <div className="font-mono text-[11px] text-[#94a3b8]">
                                    TIN: {r.tin}
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex items-center rounded-md bg-[#eef2ff] px-2 py-0.5 text-[11px] font-semibold text-[#4f46e5]">
                          {r.year ?? "—"}
                        </span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="inline-flex items-center gap-1.5 text-sm text-[#475569]">
                          <span
                            className="size-2 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          {r.mineralLao}
                        </span>
                      </td>
                      {visibleCols.has("concession") && (
                        <td className="px-3 py-3 text-sm text-[#475569]">
                          {r.concession && r.concession !== "—" ? (
                            <span className="tabular-nums">
                              {r.concession}
                              <span className="ml-1 text-[11px] text-[#94a3b8]">
                                Ha
                              </span>
                            </span>
                          ) : (
                            "—"
                          )}
                        </td>
                      )}
                      {/* Annual quota & sales plan (merged column — the
                          separate annual-quota column was dropped; the
                          certificate download link moves in here too). */}
                      <td className="px-3 py-3 text-right">
                        <div className="font-semibold tabular-nums text-emerald-700">
                          {fmt(r.salesPlan)}
                          {r.unit && (
                            <span className="ml-1 text-[11px] font-normal text-[#94a3b8]">
                              {r.unit}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#94a3b8]">
                          ຄົງເຫຼືອ:{" "}
                          <span className="font-semibold text-emerald-700">
                            {fmt(salesRemaining)}
                          </span>
                        </div>
                        {r.annualCertificateId ? (
                          <a
                            href={`/api/annual-plan-certificates/${encodeURIComponent(r.annualCertificateId)}/document?download=1`}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(event) => event.stopPropagation()}
                            data-testid={`company-annual-certificate-document-${r.annualCertificateId}`}
                            className="mt-1.5 inline-flex items-center justify-end gap-1 text-[11px] font-semibold text-[#4f46e5] hover:text-[#3730a3]"
                          >
                            <DownloadIcon className="size-3" />
                            ດາວໂຫຼດໃບຢັ້ງຢືນ
                          </a>
                        ) : null}
                      </td>
                      {/* Sales utilization */}
                      {visibleCols.has("salesUsage") && (
                        <td className="px-3 py-3">
                          <div className="flex items-baseline justify-between gap-2 text-[11px]">
                            <span className="text-[#64748b]">
                              {fmt(r.declared)} / {fmt(r.salesPlan)}
                            </span>
                            <span className="font-semibold tabular-nums text-[#1e293b]">
                              {usedSales.toFixed(1)}%
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-emerald-500"
                              style={{ width: `${usedSales}%` }}
                            />
                          </div>
                        </td>
                      )}
                      {/* Declared */}
                      <td className="px-3 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <span className="font-semibold tabular-nums text-[#4f46e5]">
                            {fmt(r.declared)}
                          </span>
                          {r.salesCount > 0 && (
                            <span className="rounded-full bg-[#ede9fe] px-1.5 text-[10px] font-bold text-[#7c3aed]">
                              {fmt(r.salesCount)}
                            </span>
                          )}
                        </div>
                      </td>
                      {/* Transport / origin / destination — no feed yet */}
                      {visibleCols.has("transport") && (
                        <td className="px-3 py-3 text-right tabular-nums text-[#94a3b8]">
                          {r.transport != null ? fmt(r.transport) : "—"}
                        </td>
                      )}
                      {visibleCols.has("origin") && (
                        <td className="px-3 py-3 text-right tabular-nums text-[#94a3b8]">
                          {r.origin != null ? fmt(r.origin) : "—"}
                        </td>
                      )}
                      {visibleCols.has("destination") && (
                        <td className="px-3 py-3 text-right tabular-nums text-[#94a3b8]">
                          {r.destination != null ? fmt(r.destination) : "—"}
                        </td>
                      )}
                      <td className="px-3 py-3 text-center">
                        <ApprovalBadge status={r.approvalStatus} />
                      </td>
                      {visibleCols.has("lastUpdated") && (
                        <td className="px-3 py-3 text-xs text-[#94a3b8] whitespace-nowrap">
                          {fmtDate(r.lastUpdated)}
                        </td>
                      )}
                      <td
                        className="sticky right-0 z-[1] bg-inherit px-3 py-3 text-center shadow-[inset_1px_0_0_0_#e2e8f0]"
                        onClick={(event) => event.stopPropagation()}
                      >
                        <button
                          onClick={() => navigateQuotaDetail(r)}
                          className="inline-flex size-8 items-center justify-center rounded-lg text-[#94a3b8] hover:bg-[#f1f5f9] hover:text-[#475569]"
                          title="ເບິ່ງລາຍລະອຽດ"
                        >
                          <MoreVerticalIcon className="size-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filtered.length === 0 && (
                  <tr>
                    <td
                      colSpan={15}
                      className="py-16 text-center text-sm text-[#94a3b8]"
                    >
                      {rows.length === 0
                        ? "ຍັງບໍ່ມີຂໍ້ມູນ" + planLabel + "ສຳລັບບໍລິສັດນີ້"
                        : "ບໍ່ພົບລາຍການທີ່ກົງກັບການຄົ້ນຫາ"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Footer — canonical MTS table footer (page-size + range + pager) */}
          <MTSTableFooter
            total={filtered.length}
            page={safePage}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Column-settings dialog — opened from the "ຕັ້ງຄ່າຫຼັກ" toolbar button */}
      <Dialog open={colDialogOpen} onOpenChange={setColDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>ຕັ້ງຄ່າຖັນ</DialogTitle>
            <DialogDescription>
              ເລືອກຖັນທີ່ຕ້ອງການສະແດງໃນຕາຕະລາງ
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1">
            {OPTIONAL_COLS.map((c) => {
              const on = visibleCols.has(c.key);
              return (
                <label
                  key={c.key}
                  className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-sm text-[#1e293b] hover:bg-[#f8fafc]"
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() =>
                      setVisibleCols((prev) => {
                        const n = new Set(prev);
                        if (n.has(c.key)) n.delete(c.key);
                        else n.add(c.key);
                        return n;
                      })
                    }
                    className="size-4 cursor-pointer accent-[#4f46e5]"
                  />
                  {c.label}
                </label>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default QuotaManagementPage;
export { QuotaManagementPage };
