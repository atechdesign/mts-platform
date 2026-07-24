/**
 * TaxDeclarationPage — "ການແຈ້ງພາສີ".
 * ─────────────────────────────────────────────────────────────────
 * Step 2 of the movement workflow that sits between E-Permit (step 1)
 * and Transport Manifest (step 3). Each row records the export-tax
 * declaration tied to a specific movement certificate; only once the
 * declaration is marked `paid` can the operator move on to issuing a
 * transport manifest (see TransportManifestPage.handleCreate).
 *
 * Two entry points:
 *   - "Create New" button on this page (Option B)
 *   - "ສ້າງໃບແຈ້ງພາສີ" extraItem on /e-permit issued rows, which
 *     navigates here with ?createFromPermit=ID and auto-opens the
 *     create form pre-filled from the source permit (Option A).
 *
 * Persistence is localStorage via useTaxDeclarations — the same v1
 * pattern as IncidentReportPage. Swap to a fetch-backed hook when the
 * API exists; the page surface won't change.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import {
  PlusIcon,
  SearchIcon,
  FilterIcon,
  ChevronDownIcon,
  ReceiptIcon,
  ClockIcon,
  BadgeCheckIcon,
  XIcon,
  TruckIcon,
  ExternalLinkIcon,
  EyeIcon,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { useBulkSelection } from "@/lib/useBulkSelection";
import { BulkActionBar, BulkCheckbox } from "@/components/BulkActionBar";
import { RowActionsMenu, getIsAdmin } from "@/components/RowActionsMenu";
import {
  useTaxDeclarations,
  type TaxDeclaration,
  type TaxDeclarationStatus,
} from "@/lib/useTaxDeclarations";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import { formatLaoDateTime } from "@/lib/datetime";
import {
  TRANSPORT_MANIFESTS_VIEW_KEY,
  fetchTransportManifestViews,
  type TransportManifestView,
} from "@/lib/transportManifests";
import {
  buildTaxDeclarationManifestVehicleIndex,
  getTaxDeclarationManifestVehicles,
  getTransportManifestVehicleSummary,
  getTransportManifestVehicleTypeLabel,
} from "@/lib/transportManifestVehicleDetails";
import { vehiclePlateTextClassName } from "@/lib/vehiclePlateText";
import { FleetPlateFlag } from "@/components/PlateCountryFlag";
import { formatNumber } from "@/lib/utils";

/** Default tax rate (LAK / ton) used when nothing has been picked yet.
 *  In production this would come from a config table — surfaced here
 *  as a constant so the formula is auditable. */
const DEFAULT_TAX_RATE_LAK_PER_TON = 50_000;

interface PermitOption {
  id: string;
  company: string;
  companyEn?: string;
  mineral: string;
  qty: number;
  status: string;
}

export function TaxDeclarationPage() {
  const { language } = useLanguage();
  const lo = language === "lo";
  const t = (loText: string, enText: string) => (lo ? loText : enText);
  const { toast } = useToast();
  const [, navigate] = useLocation();

  const taxDecls = useTaxDeclarations();
  const isAdmin = useMemo(() => getIsAdmin(), []);

  // ── Source data ──────────────────────────────────────────────
  // E-Permits with status="issued" are the only valid sources for a
  // tax declaration — they're the rows whose movement certificate is
  // already signed and ready for downstream logistics.
  const { data: dbPermits = [] } = useQuery<any[]>({
    queryKey: ["/api/permits"],
    queryFn: async () => {
      const res = await fetch("/api/permits", { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      const json = await res.json();
      return json.data || json || [];
    },
  });

  // Raw permit_requests rows expose lifecycle statuses
  // (pending_review → pending_permit → approved → in_transit →
  // arrived_checkpoint → exported / completed). The EPermit page
  // collapses several of these into the user-facing "ອອກໃບຢັ້ງຢືນແລ້ວ"
  // bucket via mapPermitToMovementRequest — we mirror that mapping
  // here so the dropdown shows every permit that's eligible for a
  // tax declaration, not just rows literally tagged "issued".
  const APPROVED_PERMIT_STATUSES = new Set([
    "approved",
    "pending_permit",
    "in_transit",
    "arrived_checkpoint",
    "completed",
    "exported",
  ]);
  const issuedPermits: PermitOption[] = useMemo(() => {
    return (dbPermits as any[])
      .filter((p) =>
        APPROVED_PERMIT_STATUSES.has(String(p.status || "").toLowerCase()),
      )
      .map((p) => ({
        id: p.id,
        company: p.company || "",
        companyEn: p.companyEn || p.company || "",
        mineral: p.mineral || "",
        qty: Number(p.qty) || 0,
        status: p.status,
      }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dbPermits]);

  const { data: transportManifestVehicles = [] } = useQuery<
    TransportManifestView[]
  >({
    queryKey: TRANSPORT_MANIFESTS_VIEW_KEY,
    queryFn: fetchTransportManifestViews,
    staleTime: 30_000,
  });
  const taxDeclarationManifestVehicleIndex = useMemo(
    () => buildTaxDeclarationManifestVehicleIndex(transportManifestVehicles),
    [transportManifestVehicles],
  );
  const [
    selectedTaxDeclarationVehicleDetail,
    setSelectedTaxDeclarationVehicleDetail,
  ] = useState<{
    declaration: TaxDeclaration;
    vehicles: TransportManifestView[];
  } | null>(null);

  const openTaxDeclarationVehicleDetail = (declaration: TaxDeclaration) => {
    setSelectedTaxDeclarationVehicleDetail({
      declaration,
      vehicles: getTaxDeclarationManifestVehicles(
        declaration,
        taxDeclarationManifestVehicleIndex,
      ),
    });
  };

  const closeTaxDeclarationVehicleDetail = () => {
    setSelectedTaxDeclarationVehicleDetail(null);
  };

  // ── Filters + pagination ─────────────────────────────────────
  const [search, setSearch] = useState("");
  // Inline filter panel toggle — mirrors the CompanyManagementPage
  // pattern. Reveals a collapsible row of dropdown filter(s) below
  // the toolbar when expanded.
  const [showFilters, setShowFilters] = useState(false);
  const [statusFilter, setStatusFilter] = useState<
    TaxDeclarationStatus | "all"
  >("all");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 10;

  const counts = useMemo(
    () => ({
      total: taxDecls.list.length,
      pending: taxDecls.list.filter((d) => d.paymentStatus === "pending").length,
      paid: taxDecls.list.filter((d) => d.paymentStatus === "paid").length,
    }),
    [taxDecls.list],
  );

  const filtered = useMemo(() => {
    let rows = taxDecls.list;
    if (statusFilter !== "all") {
      rows = rows.filter((d) => d.paymentStatus === statusFilter);
    }
    if (search.trim()) {
      const q = normalizeSearchText(search);
      rows = rows.filter(
        (d) => {
          const vehicleSummary = getTransportManifestVehicleSummary(
            getTaxDeclarationManifestVehicles(
              d,
              taxDeclarationManifestVehicleIndex,
            ),
          );
          return (
            normalizeSearchText(d.id).includes(q) ||
            normalizeSearchText(d.permitId).includes(q) ||
            normalizeSearchText(d.company).includes(q) ||
            normalizeSearchText(d.mineral).includes(q) ||
            normalizeSearchText(vehicleSummary.plates.join(" ")).includes(q) ||
            normalizeSearchText(vehicleSummary.drivers.join(" ")).includes(q)
          );
        },
      );
    }
    // Newest first. Copy before sorting so we never mutate the cached
    // taxDecls.list reference (sort is in-place). Sort by createdAt desc,
    // falling back to id desc when timestamps tie or are missing.
    return [...rows].sort((a, b) => {
      const ta = Date.parse(a.createdAt) || 0;
      const tb = Date.parse(b.createdAt) || 0;
      if (tb !== ta) return tb - ta;
      return b.id.localeCompare(a.id);
    });
  }, [taxDecls.list, search, statusFilter, taxDeclarationManifestVehicleIndex]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );

  // ── Bulk + row actions ───────────────────────────────────────
  const bulkSel = useBulkSelection<string>();
  const visibleIds = useMemo(() => paginated.map((d) => d.id), [paginated]);
  const allVisibleSelected = bulkSel.allSelectedAmong(visibleIds);
  const someVisibleSelected = bulkSel.someSelectedAmong(visibleIds);

  const [singleDeleteTarget, setSingleDeleteTarget] = useState<string | null>(
    null,
  );
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  // ── Create / edit modal ──────────────────────────────────────
  const [editId, setEditId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({
    permitId: "",
    company: "",
    companyEn: "",
    mineral: "",
    declaredQty: 0,
    taxedQty: 0,
    unitTaxRate: DEFAULT_TAX_RATE_LAK_PER_TON,
    paymentStatus: "pending" as TaxDeclarationStatus,
    remark: "",
  });

  // When a permit is chosen in the form, auto-fill company / mineral / qty
  // so the operator doesn't have to retype them. They can still override
  // taxedQty (partial payments) or unitTaxRate (special-case mineral) by
  // hand before save.
  const handlePermitPick = (permitId: string) => {
    const p = issuedPermits.find((x) => x.id === permitId);
    if (!p) return;
    setForm((prev) => ({
      ...prev,
      permitId: p.id,
      company: p.company,
      companyEn: p.companyEn ?? p.company,
      mineral: p.mineral,
      declaredQty: p.qty,
      taxedQty: p.qty,
    }));
  };

  const resetForm = () => {
    setEditId(null);
    setForm({
      permitId: "",
      company: "",
      companyEn: "",
      mineral: "",
      declaredQty: 0,
      taxedQty: 0,
      unitTaxRate: DEFAULT_TAX_RATE_LAK_PER_TON,
      paymentStatus: "pending",
      remark: "",
    });
  };

  // Auto-open from /e-permit's "ສ້າງໃບແຈ້ງພາສີ" action. Run once per
  // unique permitId so a later EPERMITS_LIST refresh doesn't replay.
  const autoCreateRef = useRef<string | null>(null);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const permitId = params.get("createFromPermit");
    if (!permitId) return;
    if (autoCreateRef.current === permitId) return;
    if (issuedPermits.length === 0) return; // wait for permits to load
    const p = issuedPermits.find((x) => x.id === permitId);
    if (!p) return;
    autoCreateRef.current = permitId;
    setFormOpen(true);
    handlePermitPick(permitId);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("createFromPermit");
      window.history.replaceState(
        {},
        "",
        url.pathname + (url.search ? `?${url.searchParams}` : "") + url.hash,
      );
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issuedPermits]);

  const taxAmountPreview = useMemo(
    () =>
      Math.round((form.taxedQty || 0) * (form.unitTaxRate || 0) * 100) / 100,
    [form.taxedQty, form.unitTaxRate],
  );

  const handleSubmit = async () => {
    if (!form.permitId || !form.company || !form.mineral) {
      toast({
        variant: "destructive",
        title: t("ກະລຸນາເລືອກໃບເຄື່ອນຍ້າຍ", "Please pick a permit"),
      });
      return;
    }
    if (!form.taxedQty || form.taxedQty <= 0) {
      toast({
        variant: "destructive",
        title: t("ປະລິມານພາສີຕ້ອງ > 0", "Taxed qty must be > 0"),
      });
      return;
    }
    if (editId) {
      taxDecls.update(editId, {
        permitId: form.permitId,
        company: form.company,
        companyEn: form.companyEn,
        mineral: form.mineral,
        declaredQty: form.declaredQty,
        taxedQty: form.taxedQty,
        unitTaxRate: form.unitTaxRate,
        paymentStatus: form.paymentStatus,
        remark: form.remark,
      });
      toast({
        variant: "success",
        title: t("ບັນທຶກສຳເລັດ", "Saved"),
      });
    } else {
      const created = await taxDecls.add({
        permitId: form.permitId,
        company: form.company,
        companyEn: form.companyEn,
        mineral: form.mineral,
        declaredQty: form.declaredQty,
        taxedQty: form.taxedQty,
        unitTaxRate: form.unitTaxRate,
        paymentStatus: form.paymentStatus,
        remark: form.remark,
      });
      toast({
        variant: "success",
        title: t("ສ້າງໃບແຈ້ງພາສີສຳເລັດ", "Tax declaration created"),
        description: created.id,
      });
    }
    setFormOpen(false);
    resetForm();
  };

  const handleEdit = (id: string) => {
    const d = taxDecls.list.find((x) => x.id === id);
    if (!d) return;
    setEditId(id);
    setForm({
      permitId: d.permitId,
      company: d.company,
      companyEn: d.companyEn ?? d.company,
      mineral: d.mineral,
      declaredQty: d.declaredQty,
      taxedQty: d.taxedQty,
      unitTaxRate: d.unitTaxRate,
      paymentStatus: d.paymentStatus,
      remark: d.remark ?? "",
    });
    setFormOpen(true);
  };

  const handleDeleteConfirmed = () => {
    if (!singleDeleteTarget) return;
    taxDecls.remove(singleDeleteTarget);
    setSingleDeleteTarget(null);
    toast({ variant: "success", title: t("ລຶບສຳເລັດ", "Deleted") });
  };

  const handleBulkDelete = () => {
    const ids = Array.from(bulkSel.selected);
    if (ids.length === 0) return;
    taxDecls.removeMany(ids);
    bulkSel.clear();
    setBulkDeleteOpen(false);
    toast({
      variant: "success",
      title: t("ລຶບສຳເລັດ", "Deleted"),
      description: `${ids.length}`,
    });
  };

  const STATUS_CFG: Record<
    TaxDeclarationStatus,
    { lo: string; en: string; cls: string; dot: string }
  > = {
    pending: {
      lo: "ລໍຖ້າຊຳລະ",
      en: "Pending Payment",
      cls: "bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300",
      dot: "bg-amber-500",
    },
    paid: {
      lo: "ຊຳລະແລ້ວ",
      en: "Paid",
      cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300",
      dot: "bg-emerald-500",
    },
    cancelled: {
      lo: "ຍົກເລີກ",
      en: "Cancelled",
      cls: "bg-slate-100 text-slate-600 dark:bg-slate-800/40 dark:text-slate-400",
      dot: "bg-slate-400",
    },
  };

  const summaryCards = [
    {
      label: t("ການແຈ້ງພາສີທັງໝົດ", "Total Declarations"),
      value: counts.total,
      icon: ReceiptIcon,
      color: "text-indigo-600 dark:text-indigo-300",
      bg: "bg-indigo-50 dark:bg-indigo-900/20",
      border: "border-indigo-100 dark:border-indigo-900/40",
    },
    {
      label: t("ລໍຖ້າຊຳລະ", "Pending Payment"),
      value: counts.pending,
      icon: ClockIcon,
      color: "text-amber-600 dark:text-amber-300",
      bg: "bg-amber-50 dark:bg-amber-900/20",
      border: "border-amber-100 dark:border-amber-900/40",
    },
    {
      label: t("ຊຳລະແລ້ວ", "Paid"),
      value: counts.paid,
      icon: BadgeCheckIcon,
      color: "text-emerald-600 dark:text-emerald-300",
      bg: "bg-emerald-50 dark:bg-emerald-900/20",
      border: "border-emerald-100 dark:border-emerald-900/40",
    },
  ];
  const selectedVehicleDeclaration =
    selectedTaxDeclarationVehicleDetail?.declaration ?? null;
  const selectedVehicleRows =
    selectedTaxDeclarationVehicleDetail?.vehicles ?? [];
  const selectedVehiclePaymentStatus = selectedVehicleDeclaration
    ? STATUS_CFG[selectedVehicleDeclaration.paymentStatus]
    : null;

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="tax-declaration-page"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/80 dark:bg-[#0f111a]/80">
        <nav className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
          <span>{t("ໂລຈິສຕິກ ແລະ ການຂົນສົ່ງ", "Logistics & Transport")}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none">
            &gt;
          </span>
          <span className="font-semibold text-[#1e293b] dark:text-white">
            {t("ການແຈ້ງພາສີ", "Tax Declaration")}
          </span>
        </nav>
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white">
              {t("ການແຈ້ງພາສີ", "Tax Declaration")}
            </h1>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
              {t(
                "ຊຳລະພັນທະພາສີສຳລັບໃບເຄື່ອນຍ້າຍແຮ່ທາດ ກ່ອນອອກໃບກຳກັບການຂົນສົ່ງ",
                "Pay export-tax obligations on movement certificates before issuing transport manifests",
              )}
            </p>
          </div>
          <Button
            onClick={() => {
              resetForm();
              setFormOpen(true);
            }}
            className="h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm font-semibold gap-1.5"
            data-testid="btn-create-tax-decl"
          >
            <PlusIcon className="w-4 h-4" />
            {t("ສ້າງໃບແຈ້ງພາສີໃໝ່", "New Tax Declaration")}
          </Button>
        </div>
      </div>

      <div className="px-3 sm:px-6 pb-10">
        {/* KPI cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
          {summaryCards.map((s, i) => (
            <Card
              key={i}
              className={`p-4 bg-white dark:bg-[#1a1d2e] shadow-none border rounded-2xl ${s.border}`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl ${s.bg} flex items-center justify-center`}
                >
                  <s.icon className={`w-5 h-5 ${s.color}`} />
                </div>
                <div>
                  <p className="text-[12px] text-[#64748b] dark:text-[#94a3b8]">
                    {s.label}
                  </p>
                  <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Table card */}
        <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            {bulkSel.count > 0 ? (
              <BulkActionBar
                count={bulkSel.count}
                itemLabelLao="ໃບແຈ້ງພາສີ"
                itemLabelEn="declarations"
                onCancel={() => bulkSel.clear()}
                onDelete={() => setBulkDeleteOpen(true)}
              />
            ) : (
              <div className="flex flex-col">
                <div className="flex items-center gap-3 flex-wrap">
                  <div className="relative flex-1 min-w-[200px] max-w-[360px]">
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                    <Input
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder={t(
                        "ຄົ້ນຫາ ID / ບໍລິສັດ / ໃບເຄື່ອນຍ້າຍ / ທະບຽນລົດ...",
                        "Search ID / company / permit / plate...",
                      )}
                      className="pl-9 h-9 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a]"
                    />
                  </div>
                  {/* ── Single Filter button ──
                      Wraps the status filter behind a collapsible
                      panel, matching the company-management pattern.
                      Count badge surfaces when the filter is active. */}
                  {(() => {
                    const activeCount = statusFilter !== "all" ? 1 : 0;
                    return (
                      <button
                        type="button"
                        onClick={() => setShowFilters((v) => !v)}
                        className={`inline-flex items-center gap-1 h-9 pl-2 pr-1.5 rounded-lg border text-sm transition-colors shrink-0 w-auto ${activeCount > 0 || showFilters
                            ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] text-[#4f46e5]"
                            : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9]"
                          }`}
                        data-testid="btn-filters"
                        title={t("ຕົວກອງ", "Filters")}
                      >
                        <FilterIcon className="size-3.5 shrink-0" />
                        <span className="text-xs hidden sm:inline whitespace-nowrap">
                          {t("ຕົວກອງ", "Filters")}
                        </span>
                        {activeCount > 0 && (
                          <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-[#4f46e5] text-white text-[10px] font-bold px-1">
                            {activeCount}
                          </span>
                        )}
                        <ChevronDownIcon
                          className={`size-3 transition-transform duration-200 ${showFilters ? "rotate-180" : ""
                            }`}
                        />
                      </button>
                    );
                  })()}
                </div>
                {/* Inline filter panel — grid-rows 0fr↔1fr animation. */}
                <div
                  className={`grid transition-all duration-300 ease-out ${showFilters
                      ? "grid-rows-[1fr] opacity-100 mt-3"
                      : "grid-rows-[0fr] opacity-0 mt-0"
                    }`}
                  aria-hidden={!showFilters}
                >
                  <div className="overflow-hidden">
                    <div className="flex flex-wrap items-center gap-2">
                      <Select
                        value={statusFilter}
                        onValueChange={(v) => {
                          setStatusFilter(v as TaxDeclarationStatus | "all");
                          setPage(1);
                        }}
                      >
                        <SelectTrigger className="h-9 min-w-[200px] max-w-[260px] text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-[#475569]">
                          {statusFilter === "all"
                            ? t("ສະຖານະທັງໝົດ", "All statuses")
                            : t(
                              STATUS_CFG[statusFilter].lo,
                              STATUS_CFG[statusFilter].en,
                            )}
                        </SelectTrigger>
                        <SelectContent className="rounded-xl">
                          <SelectItem value="all" className="text-xs">
                            {t("ສະຖານະທັງໝົດ", "All statuses")} ({formatNumber(counts.total)})
                          </SelectItem>
                          <SelectItem value="pending" className="text-xs">
                            {t("ລໍຖ້າຊຳລະ", "Pending Payment")} ({formatNumber(counts.pending)})
                          </SelectItem>
                          <SelectItem value="paid" className="text-xs">
                            {t("ຊຳລະແລ້ວ", "Paid")} ({formatNumber(counts.paid)})
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      {statusFilter !== "all" && (
                        <button
                          type="button"
                          onClick={() => {
                            setStatusFilter("all");
                            setPage(1);
                          }}
                          className="h-9 px-3 text-xs text-[#dc2626] hover:underline font-medium shrink-0"
                        >
                          {t("ລ້າງທັງໝົດ", "Clear all")}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-summary-ignore="true">
              <thead className="bg-[#f8fafc] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <tr className="divide-x divide-[#e2e8f0] dark:divide-[#2d3348] whitespace-nowrap">
                  <th className="px-4 py-3 text-left" style={{ width: 40 }}>
                    <BulkCheckbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      onChange={(checked) => {
                        if (checked) bulkSel.selectMany(visibleIds);
                        else bulkSel.deselectMany(visibleIds);
                      }}
                      ariaLabel={t(
                        "ເລືອກທຸກລາຍການ",
                        "Select all visible",
                      )}
                    />
                  </th>
                  {[
                    t("ເລກທີ່", "Tax ID"),
                    t("ໃບເຄື່ອນຍ້າຍ", "Permit"),
                    t("ຂໍ້ມູນພາຫະນະຂົນສົ່ງ", "Transport Vehicle Info"),
                    t("ບໍລິສັດ & ແຮ່ທາດ", "Company & Mineral"),
                    t("ປະລິມານພາສີ (T)", "Taxed Qty (T)"),
                    t("ມູນຄ່າພາສີ (LAK)", "Tax Amount (LAK)"),
                    t("ສະຖານະ", "Status"),
                    t("ເວລາໃນການຊຳລະ", "Payment Time"),
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider whitespace-nowrap"
                    >
                      {h}
                    </th>
                  ))}
                  {/* Actions pinned to the right edge — stays visible
                      while horizontally scrolling. Inset 1px shadow
                      draws the left divider against scrolled cells. */}
                  <th className="sticky right-0 z-20 bg-[#f8fafc] dark:bg-[#0f111a] px-4 py-3 text-left text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider whitespace-nowrap shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]">
                    {t("ຈັດການ", "Actions")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginated.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="text-center py-12 text-[#94a3b8] text-sm"
                    >
                      {t("ບໍ່ມີຂໍ້ມູນ", "No declarations yet")}
                    </td>
                  </tr>
                ) : (
                  paginated.map((d) => {
                    const sc = STATUS_CFG[d.paymentStatus];
                    const declarationVehicles = getTaxDeclarationManifestVehicles(d, taxDeclarationManifestVehicleIndex);
                    const vehicleSummary =
                      getTransportManifestVehicleSummary(declarationVehicles);
                    const paidAtLabel = formatLaoDateTime(d.paidAt);
                    return (
                      <tr
                        key={d.id}
                        className="border-t border-[#f1f5f9] dark:border-[#1e2235] divide-x divide-[#f1f5f9] dark:divide-[#1e2235] whitespace-nowrap bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#0f111a] transition-colors cursor-pointer"
                        onClick={() =>
                          navigate(
                            `/tax-declaration/detail?id=${encodeURIComponent(d.id)}`,
                          )
                        }
                        data-testid={`tax-decl-row-${d.id}`}
                      >
                        <td
                          className="px-4 py-3"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <BulkCheckbox
                            checked={bulkSel.isSelected(d.id)}
                            onChange={() => bulkSel.toggle(d.id)}
                            ariaLabel={`${t("ເລືອກ", "Select")} ${d.id}`}
                          />
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#4f46e5]">
                          {d.id}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-[#1e293b] dark:text-white">
                          {d.permitId}
                        </td>
                        <td
                          className="px-4 py-3 cursor-pointer"
                          data-testid={`tax-decl-vehicle-${d.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            openTaxDeclarationVehicleDetail(d);
                          }}
                        >
                          <div className="flex min-w-[190px] items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-2">
                              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#eef2ff] text-[#4f46e5] dark:bg-[#1e1b4b] dark:text-[#a5b4fc]">
                                <TruckIcon className="size-4" />
                              </span>
                              <div className="min-w-0">
                                <span className="block text-sm font-bold text-[#1e293b] dark:text-white">
                                  {formatNumber(vehicleSummary.count)}{" "}
                                  {t("ຄັນ", "vehicles")}
                                </span>
                                <span className="block max-w-[120px] truncate text-[10px] text-[#94a3b8]">
                                  {vehicleSummary.hasVehicles
                                    ? t("ຈາກໃບຂົນສົ່ງ", "From manifest")
                                    : t("ລໍຖ້າໃບຂົນສົ່ງ", "No manifest yet")}
                                </span>
                              </div>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 shrink-0 gap-1.5 rounded-md px-2 text-[11px] font-semibold text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:text-[#4338ca] dark:text-[#a5b4fc] dark:hover:bg-[#1e1b4b]"
                              data-testid={`button-tax-decl-vehicle-detail-${d.id}`}
                              aria-label={t(
                                "ເບິ່ງລາຍລະອຽດພາຫະນະຂົນສົ່ງ",
                                "View transport vehicle details",
                              )}
                              onClick={(e) => {
                                e.stopPropagation();
                                openTaxDeclarationVehicleDetail(d);
                              }}
                            >
                              <EyeIcon className="h-3.5 w-3.5" />
                              {t("ລາຍລະອຽດ", "Details")}
                            </Button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-xs font-semibold text-[#1e293b] dark:text-white">
                            {d.company}
                          </div>
                          <div className="text-[11px] text-[#64748b]">
                            {d.mineral}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums text-[#1e293b] dark:text-white">
                          {d.taxedQty.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-xs tabular-nums font-semibold text-[#1e293b] dark:text-white">
                          {d.taxAmount.toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${sc.cls}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${sc.dot}`}
                            />
                            {t(sc.lo, sc.en)}
                          </span>
                        </td>
                        <td
                          className="px-4 py-3 text-xs tabular-nums text-[#1e293b] dark:text-white"
                          data-testid={`tax-decl-paid-at-${d.id}`}
                        >
                          {paidAtLabel ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="font-semibold">
                                {paidAtLabel}
                              </span>
                              <span className="text-[10px] text-[#94a3b8]">
                                Asia/Vientiane
                              </span>
                            </div>
                          ) : (
                            <span className="text-[#94a3b8]">
                              {d.paymentStatus === "paid"
                                ? t("ບໍ່ມີເວລາ", "No timestamp")
                                : t("ລໍຖ້າຊຳລະ", "Pending payment")}
                            </span>
                          )}
                        </td>
                        <td
                          className="sticky right-0 z-10 bg-inherit px-4 py-3 shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <RowActionsMenu
                            isAdmin={isAdmin}
                            onView={() =>
                              navigate(
                                `/tax-declaration/detail?id=${encodeURIComponent(d.id)}`,
                              )
                            }
                            onEdit={() => handleEdit(d.id)}
                            onDelete={() => setSingleDeleteTarget(d.id)}
                            extraItems={[
                              // Approval workflow (ADR 0005 / Phase 8): approve
                              // or reject the declaration. Once it is approved
                              // AND paid the server posts the qty_out ledger
                              // entry automatically.
                              ...(d.approvalStatus !== "approved" &&
                                d.approvalStatus !== "rejected"
                                ? [
                                  {
                                    label: t("ອະນຸມັດ", "Approve"),
                                    icon: (
                                      <BadgeCheckIcon className="w-3.5 h-3.5" />
                                    ),
                                    tone: "success" as const,
                                    onClick: async () => {
                                      try {
                                        await taxDecls.review(d.id, "approve");
                                        toast({
                                          variant: "success",
                                          title: t("ອະນຸມັດສຳເລັດ", "Approved"),
                                          description: d.id,
                                        });
                                      } catch (e: any) {
                                        toast({
                                          variant: "destructive",
                                          description: e?.message || "Failed",
                                        });
                                      }
                                    },
                                  },
                                  {
                                    label: t("ປະຕິເສດ", "Reject"),
                                    icon: <XIcon className="w-3.5 h-3.5" />,
                                    tone: "warning" as const,
                                    onClick: async () => {
                                      const reason =
                                        window.prompt(
                                          t(
                                            "ເຫດຜົນການປະຕິເສດ",
                                            "Reason for rejection",
                                          ),
                                        ) ?? undefined;
                                      try {
                                        await taxDecls.review(
                                          d.id,
                                          "reject",
                                          reason,
                                        );
                                        toast({
                                          variant: "destructive",
                                          title: t("ປະຕິເສດແລ້ວ", "Rejected"),
                                          description: d.id,
                                        });
                                      } catch (e: any) {
                                        toast({
                                          variant: "destructive",
                                          description: e?.message || "Failed",
                                        });
                                      }
                                    },
                                  },
                                ]
                                : []),
                              ...(d.paymentStatus === "pending"
                                ? [
                                  {
                                    label: t(
                                      "ຈຳລອງການຊຳລະ",
                                      "Simulate Payment",
                                    ),
                                    icon: (
                                      <BadgeCheckIcon className="w-3.5 h-3.5" />
                                    ),
                                    tone: "success" as const,
                                    onClick: async () => {
                                      try {
                                        await taxDecls.verifyPayment(d.id);
                                        toast({
                                          variant: "success",
                                          title: t(
                                            "ໝາຍຊຳລະແລ້ວ",
                                            "Marked as paid",
                                          ),
                                          description: d.id,
                                        });
                                      } catch (e: any) {
                                        toast({
                                          variant: "destructive",
                                          description: e?.message || "Failed",
                                        });
                                      }
                                    },
                                  },
                                ]
                                : []),
                              ...(d.paymentStatus === "paid"
                                ? [
                                  {
                                    label: t(
                                      "ອອກໃບຂົນສົ່ງ",
                                      "Create Manifest",
                                    ),
                                    icon: (
                                      <TruckIcon className="w-3.5 h-3.5" />
                                    ),
                                    tone: "success" as const,
                                    onClick: () => {
                                      navigate(
                                        `/transport-manifest/create?createFromPermit=${encodeURIComponent(d.permitId)}`,
                                      );
                                    },
                                  },
                                ]
                                : []),
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination footer */}
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between text-xs text-[#64748b]">
            <span>
              {filtered.length > 0
                ? `${t("ສະແດງ", "Showing")} ${(safePage - 1) * PAGE_SIZE + 1}–${Math.min(
                  safePage * PAGE_SIZE,
                  filtered.length,
                )} ${t("ຈາກ", "of")} ${filtered.length}`
                : t("ບໍ່ມີຂໍ້ມູນ", "No records")}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                >
                  {t("ກ່ອນ", "Prev")}
                </Button>
                <span className="tabular-nums">
                  {safePage} / {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                >
                  {t("ຕໍ່ໄປ", "Next")}
                </Button>
              </div>
            )}
          </div>
        </div>
      </div>

      <Dialog
        open={!!selectedTaxDeclarationVehicleDetail}
        onOpenChange={(open) => {
          if (!open) closeTaxDeclarationVehicleDetail();
        }}
      >
        <DialogContent
          className="max-w-4xl border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-white dark:border-[#2d3348] dark:bg-[#1a1d2e] dark:text-white max-h-[90vh] overflow-y-auto"
          data-testid="tax-decl-vehicle-detail-modal"
        >
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-[#1e293b] dark:text-white">
              <TruckIcon className="h-5 w-5 text-[#4f46e5]" />
              {t("ລາຍລະອຽດທະບຽນລົດ / ຄົນຂັບ", "Vehicle / Driver Details")}
            </DialogTitle>
          </DialogHeader>

          {selectedVehicleDeclaration && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {[
                  {
                    label: t("ເລກໃບແຈ້ງພາສີ", "Tax Declaration"),
                    value: selectedVehicleDeclaration.id,
                    mono: true,
                  },
                  {
                    label: t("ໃບເຄື່ອນຍ້າຍ", "Movement Permit"),
                    value: selectedVehicleDeclaration.permitId,
                    mono: true,
                  },
                  {
                    label: t("ບໍລິສັດ", "Company"),
                    value: selectedVehicleDeclaration.company,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] p-3 dark:border-[#2d3348] dark:bg-[#141625]"
                  >
                    <p className="mb-1 text-[10px] text-[#94a3b8]">
                      {item.label}
                    </p>
                    <p
                      className={`truncate text-sm font-semibold text-[#1e293b] dark:text-white ${item.mono ? "font-mono" : ""}`}
                      title={item.value}
                    >
                      {item.value || "—"}
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {selectedVehiclePaymentStatus && (
                  <Badge className={`border-0 text-[10px] ${selectedVehiclePaymentStatus.cls}`}>
                    {t(
                      selectedVehiclePaymentStatus.lo,
                      selectedVehiclePaymentStatus.en,
                    )}
                  </Badge>
                )}
                <Badge
                  variant="outline"
                  className="border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] font-mono text-[10px] text-[#4338ca] dark:border-[#4f46e5]/30 dark:bg-[#312e5f] dark:text-[#a5b4fc]"
                >
                  {formatNumber(selectedVehicleDeclaration.taxedQty)} ໂຕນ
                </Badge>
                <Badge
                  variant="outline"
                  className="border-[#bae6fd] bg-[#f0f9ff] text-[10px] text-[#0369a1] dark:border-[#075985] dark:bg-[#082f49] dark:text-[#7dd3fc]"
                >
                  {formatNumber(selectedVehicleDeclaration.taxAmount)} LAK
                </Badge>
                <span className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                  {selectedVehicleDeclaration.paidAt
                    ? `${t("ເວລາຊຳລະ", "Paid at")}: ${formatLaoDateTime(selectedVehicleDeclaration.paidAt)}`
                    : t("ຍັງບໍ່ມີເວລາຊຳລະ", "No payment timestamp")}
                </span>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]">
                <div className="flex items-center justify-between gap-3 border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] px-4 py-3 dark:border-[#2d3348] dark:bg-[#141625]">
                  <div>
                    <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
                      {t("ລົດທີ່ຜູກກັບໃບພາສີນີ້", "Vehicles linked to this tax declaration")}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                      {t(
                        "ດຶງຈາກໃບຂົນສົ່ງທີ່ຜູກກັບ manifest / tax / permit",
                        "Pulled from manifests linked by manifest, tax, or permit reference",
                      )}
                    </p>
                  </div>
                  <Badge variant="outline" className="font-mono text-[11px]">
                    {selectedVehicleRows.length} {t("ຄັນ", "vehicles")}
                  </Badge>
                </div>

                <div className="divide-y divide-[#e2e8f0] dark:divide-[#2d3348]">
                  {selectedVehicleRows.length === 0 ? (
                    <div className="p-4 text-sm text-[#64748b] dark:text-[#94a3b8]">
                      <p className="font-medium text-[#1e293b] dark:text-white">
                        {t(
                          "ຍັງບໍ່ມີໃບຂົນສົ່ງທີ່ຜູກກັບໃບພາສີນີ້",
                          "No transport manifest is linked to this tax declaration yet.",
                        )}
                      </p>
                      <p className="mt-2 text-xs">
                        {t(
                          "ໃຫ້ກວດ manifestId, taxDeclarationId ຫຼື permitId ໃນໃບຂົນສົ່ງ",
                          "Check manifestId, taxDeclarationId, or permitId on the transport manifest.",
                        )}
                      </p>
                    </div>
                  ) : (
                    selectedVehicleRows.map((vehicle) => (
                      <div key={vehicle.id} className="p-4">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge
                                variant="outline"
                                className={`gap-1 border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] text-[11px] dark:border-[#4f46e5]/30 dark:bg-[#312e5f] ${vehiclePlateTextClassName}`}
                              >
                                <TruckIcon className="h-3 w-3" />
                                <FleetPlateFlag plate={vehicle.plate} size={12} />
                                {vehicle.plate || "—"}
                              </Badge>
                              <Badge className="border-0 bg-[#eef2ff] text-[10px] text-[#4338ca] dark:bg-[#1e1b4b] dark:text-[#a5b4fc]">
                                {getTransportManifestVehicleTypeLabel(
                                  vehicle,
                                  lo ? "lo" : "en",
                                )}
                              </Badge>
                              <Badge className="border-0 bg-[#f8fafc] dark:bg-[#0f111a] text-[10px] text-[#475569] dark:bg-[#0f111a] dark:text-[#cbd5e1]">
                                {vehicle.rawStatus || vehicle.status || "—"}
                              </Badge>
                            </div>

                            <div className="mt-2 grid grid-cols-1 gap-2 text-xs text-[#475569] dark:text-[#94a3b8] sm:grid-cols-2">
                              <p>
                                <span className="font-semibold">
                                  {t("ຄົນຂັບ:", "Driver:")}
                                </span>{" "}
                                {vehicle.driver || "—"}
                              </p>
                              <p>
                                <span className="font-semibold">
                                  {t("ປະເພດລົດ:", "Vehicle type:")}
                                </span>{" "}
                                {vehicle.vehicleType || "—"}
                              </p>
                              <p>
                                <span className="font-semibold">
                                  {t("ບໍລິສັດລົດ:", "Vehicle company:")}
                                </span>{" "}
                                {vehicle.vehicleCompanyName ||
                                  selectedVehicleDeclaration.company}
                              </p>
                              <p>
                                <span className="font-semibold">
                                  {t("ນ້ຳໜັກ:", "Weight:")}
                                </span>{" "}
                                {formatNumber(vehicle.declaredWeight)} ໂຕນ
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-col items-start gap-2 lg:items-end">
                            <div className="text-[11px] text-[#64748b] dark:text-[#94a3b8] lg:text-right">
                              <p className="font-mono">
                                {vehicle.taxDeclarationId ||
                                  vehicle.taxRisRef ||
                                  selectedVehicleDeclaration.id}
                              </p>
                              {vehicle.taxAmount != null && (
                                <p>{formatNumber(vehicle.taxAmount)} LAK</p>
                              )}
                              {vehicle.taxPaidAt && (
                                <p>{formatLaoDateTime(vehicle.taxPaidAt)}</p>
                              )}
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 gap-1.5 rounded-lg text-xs"
                              onClick={() =>
                                navigate(
                                  `/transport-manifest/${encodeURIComponent(vehicle.id)}`,
                                )
                              }
                            >
                              <ExternalLinkIcon className="h-3.5 w-3.5" />
                              {t("ເປີດໃບຂົນສົ່ງ", "Open manifest")}
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Create / Edit modal */}
      {formOpen && (
        <div className="fixed inset-0 z-[9999] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <div>
                <h2 className="text-base font-bold text-[#1e293b] dark:text-white">
                  {editId
                    ? t("ແກ້ໄຂໃບແຈ້ງພາສີ", "Edit Tax Declaration")
                    : t("ສ້າງໃບແຈ້ງພາສີໃໝ່", "New Tax Declaration")}
                </h2>
                <p className="text-xs text-[#64748b] mt-0.5">
                  {t(
                    "ດຶງຂໍ້ມູນຈາກໃບເຄື່ອນຍ້າຍ ແລະ ຄິດໄລ່ພາສີອັດຕະໂນມັດ",
                    "Pull source data from a movement permit; tax is auto-calculated",
                  )}
                </p>
              </div>
              <button
                onClick={() => {
                  setFormOpen(false);
                  resetForm();
                }}
                className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-[#f1f5f9] text-[#94a3b8]"
              >
                <XIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#475569]">
                  {t("ໃບເຄື່ອນຍ້າຍ (E-Permit)", "Movement Permit (E-Permit)")} *
                </label>
                <Select
                  value={form.permitId}
                  onValueChange={(v) => handlePermitPick(v)}
                  disabled={!!editId}
                >
                  <SelectTrigger className="h-10 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm">
                    {form.permitId || t("ເລືອກໃບເຄື່ອນຍ້າຍ", "Select permit")}
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    {issuedPermits.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-[#94a3b8]">
                        {t(
                          "ບໍ່ມີໃບເຄື່ອນຍ້າຍທີ່ອອກໃບຢັ້ງຢືນແລ້ວ",
                          "No issued permits available",
                        )}
                      </div>
                    ) : (
                      issuedPermits.map((p) => (
                        <SelectItem key={p.id} value={p.id} className="text-xs">
                          {p.id} — {p.company} · {p.mineral} ({formatNumber(p.qty)}T)
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-[#475569]">
                    {t("ບໍລິສັດ", "Company")}
                  </label>
                  <Input
                    value={form.company}
                    readOnly
                    className="h-10 rounded-lg bg-[#f1f5f9] border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b]"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-[#475569]">
                    {t("ແຮ່ທາດ", "Mineral")}
                  </label>
                  <Input
                    value={form.mineral}
                    readOnly
                    className="h-10 rounded-lg bg-[#f1f5f9] border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-[#475569]">
                    {t("ປະລິມານທີ່ຊຳລະ (ໂຕນ)", "Taxed Qty (Tons)")} *
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={form.taxedQty || ""}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        taxedQty: Number(e.target.value) || 0,
                      }))
                    }
                    className="h-10 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                  />
                  {form.declaredQty > 0 && (
                    <p className="text-[10px] text-[#94a3b8]">
                      {t("ປະລິມານທີ່ແຈ້ງໃນໃບເຄື່ອນຍ້າຍ", "Declared on permit")}:{" "}
                      <span className="font-semibold text-[#475569]">
                        {form.declaredQty.toLocaleString()}T
                      </span>
                    </p>
                  )}
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold text-[#475569]">
                    {t("ອັດຕາພາສີ (LAK / ໂຕນ)", "Tax Rate (LAK / Ton)")}
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={form.unitTaxRate || ""}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        unitTaxRate: Number(e.target.value) || 0,
                      }))
                    }
                    className="h-10 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[#bae6fd] bg-[#f0f9ff] p-3 flex items-center justify-between">
                <span className="text-xs font-semibold text-[#0369a1]">
                  {t("ມູນຄ່າພາສີທີ່ຄິດໄລ່", "Computed Tax Amount")}
                </span>
                <span className="text-lg font-bold text-[#075985] tabular-nums">
                  {taxAmountPreview.toLocaleString()} LAK
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#475569]">
                  {t("ສະຖານະການຊຳລະ", "Payment Status")}
                </label>
                <Select
                  value={form.paymentStatus}
                  onValueChange={(v) =>
                    setForm((p) => ({
                      ...p,
                      paymentStatus: v as TaxDeclarationStatus,
                    }))
                  }
                >
                  <SelectTrigger className="h-10 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm">
                    {t(
                      STATUS_CFG[form.paymentStatus].lo,
                      STATUS_CFG[form.paymentStatus].en,
                    )}
                  </SelectTrigger>
                  <SelectContent className="rounded-xl">
                    <SelectItem value="pending" className="text-xs">
                      {t("ລໍຖ້າຊຳລະ", "Pending Payment")}
                    </SelectItem>
                    <SelectItem value="paid" className="text-xs">
                      {t("ຊຳລະແລ້ວ", "Paid")}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-[#475569]">
                  {t("ໝາຍເຫດ", "Remark")}
                </label>
                <Input
                  value={form.remark}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, remark: e.target.value }))
                  }
                  placeholder={t(
                    "ເລກອ້າງອີງ TaxRIS, ສາຂາ, ອື່ນໆ",
                    "TaxRIS ref, branch, etc.",
                  )}
                  className="h-10 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                />
              </div>
            </div>
            <div className="px-5 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  setFormOpen(false);
                  resetForm();
                }}
                className="h-9 px-4 rounded-lg text-xs"
              >
                {t("ຍົກເລີກ", "Cancel")}
              </Button>
              <Button
                onClick={handleSubmit}
                className="h-9 px-4 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-bold"
                data-testid="btn-submit-tax-decl"
              >
                {editId
                  ? t("ບັນທຶກ", "Save")
                  : t("ສ້າງໃບແຈ້ງພາສີ", "Create Declaration")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Single delete confirm */}
      {singleDeleteTarget && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <h3 className="font-bold text-[#1e293b] dark:text-white text-base">
                {t("ຢືນຢັນການລຶບ", "Confirm delete")}
              </h3>
            </div>
            <div className="px-5 py-4">
              <p className="text-sm text-[#475569] dark:text-[#94a3b8]">
                {t(
                  `ທ່ານກຳລັງລຶບ ${singleDeleteTarget} — ບໍ່ສາມາດກັບຄືນໄດ້.`,
                  `Delete ${singleDeleteTarget}? This cannot be undone.`,
                )}
              </p>
            </div>
            <div className="px-5 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setSingleDeleteTarget(null)}
                className="h-9 px-3 rounded-lg text-xs"
              >
                {t("ຍົກເລີກ", "Cancel")}
              </Button>
              <Button
                onClick={handleDeleteConfirmed}
                className="h-9 px-3 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs"
              >
                {t("ລຶບ", "Delete")}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk delete confirm */}
      {bulkDeleteOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
            <div className="px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <h3 className="font-bold text-[#1e293b] dark:text-white text-base">
                {t("ຢືນຢັນການລຶບ", "Confirm delete")}
              </h3>
            </div>
            <div className="px-5 py-4">
              <p className="text-sm text-[#475569] dark:text-[#94a3b8]">
                {t(
                  `ທ່ານກຳລັງລຶບ ${bulkSel.count} ໃບແຈ້ງພາສີ ບໍ່ສາມາດກັບຄືນໄດ້.`,
                  `Delete ${bulkSel.count} declarations? This cannot be undone.`,
                )}
              </p>
            </div>
            <div className="px-5 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setBulkDeleteOpen(false)}
                className="h-9 px-3 rounded-lg text-xs"
              >
                {t("ຍົກເລີກ", "Cancel")}
              </Button>
              <Button
                onClick={handleBulkDelete}
                className="h-9 px-3 rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] text-white text-xs"
              >
                {t("ລຶບທີ່ເລືອກ", "Delete selected")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TaxDeclarationPage;
