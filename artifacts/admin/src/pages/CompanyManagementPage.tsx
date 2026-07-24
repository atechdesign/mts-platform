import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { AddressPicker } from "@/components/AddressPicker";
import { AnchoredDropdown } from "@/components/AnchoredDropdown";
import { DatePickerField } from "@/components/DatePickerField";
import {
  BuildingIcon,
  SearchIcon,
  EyeIcon,
  PlusIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FileTextIcon,
  CheckCircleIcon,
  PauseCircleIcon,
  XCircleIcon,
  MapPinIcon,
  PencilIcon,
  Trash2Icon,
  XIcon,
  UploadIcon,
  DownloadIcon,
  CheckIcon,
  AlertTriangleIcon,
  SlidersHorizontalIcon,
  EyeOffIcon,
  BrainCircuitIcon,
  ChevronDownIcon,
  ClockIcon,
  ShieldAlertIcon,
  HardHatIcon,
  ScanSearchIcon,
  HammerIcon,
  Building2Icon,
  LayersIcon,
  FolderOpenIcon,
  BarChart2Icon,
  UserIcon,
  ShieldIcon,
  ArrowRightIcon,
  ImageIcon,
  MailIcon,
  FilterIcon,
} from "lucide-react";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { Link, useLocation, useRoute } from "wouter";
import { useLanguage } from "@/lib/useLanguage";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RowActionsMenu, getIsAdmin } from "@/components/RowActionsMenu";
import { type CompanyData } from "@/lib/companyData";
import {
  createCompany,
  updateCompany,
  deleteCompany,
} from "@/lib/companyStore";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useReadStatus } from "@/lib/useReadStatus";
import { useBulkSelection } from "@/lib/useBulkSelection";
import {
  BulkActionBar,
  BulkCheckbox,
} from "@/components/BulkActionBar";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";
import { useMasterData } from "@/hooks/useMasterData";
import { useProjectStages } from "@/hooks/useMasterDataCategory";
import {
  buildCompanyActivityStatusMap,
  countCompanyActivityStatuses,
  getCompanyActivityBadgeMeta,
  getCompanyActivityDetailText,
  getCompanyActivityTooltip,
  resolveCompanyActivityStatus,
  type CompanyActivityApiResponse,
} from "@/lib/companyActivityStatus";

const ITEMS_PER_PAGE = 10;

const COLUMN_SETTINGS_KEY = "mts_company_columns_v5";

interface ColumnDef {
  key: string;
  label: string;
  alwaysVisible?: boolean;
}

interface ColumnDefExt extends ColumnDef {
  defaultHidden?: boolean;
}

const ALL_COLUMNS: ColumnDefExt[] = [
  { key: "no", label: "#", alwaysVisible: true },
  { key: "name", label: "ຊື່ບໍລິສັດ (ລາວ/ອັງກິດ)", alwaysVisible: true },
  { key: "tin", label: "ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)", alwaysVisible: true },
  // businessRegNo is now displayed as a sub-line under the company
  // name in the "ຊື່ບໍລິສັດ" cell, so its standalone column is hidden
  // by default. Users can re-enable it from the column visibility menu.
  { key: "businessRegNo", label: "ເລກທະບຽນວິສາຫະກິດ", defaultHidden: true },
  // ປະເພດການລົງທຶນ / ປະເທດລົງທຶນ columns removed from this table.
  // The underlying businessType / investCountry fields are still
  // captured in the create/edit form and used by the Investment Type
  // filter dropdown — they just aren't surfaced as table columns
  // anymore (most cells were empty so the columns added noise).
  // Renamed (was "ເບີໂທລະສັບ & ທີ່ຢູ່") — address is now shown only via
  // the dedicated "address" column below, not duplicated here.
  { key: "phone", label: "ເບີໂທລະສັບ" },
  { key: "address", label: "ທີ່ຢູ່ ສຳນັກງານ" },
  { key: "projectCount", label: "ຈຳນວນໂຄງການ" },
  { key: "director", label: "ຜູ້ອຳນວຍການ", defaultHidden: true },
  { key: "email", label: "ອີເມວ", defaultHidden: true },
  { key: "coordinator", label: "ຜູ້ປະສານງານ", defaultHidden: true },
  { key: "phone2", label: "ເບີໂທ 2", defaultHidden: true },
  { key: "website", label: "ເວັບໄຊ", defaultHidden: true },
  { key: "capital", label: "ທຶນຈົດທະບຽນ (ກີບ)", defaultHidden: true },
  { key: "capitalUsd", label: "ທຶນຈົດທະບຽນ (USD)", defaultHidden: true },
  { key: "province", label: "ແຂວງ", defaultHidden: true },
  { key: "district", label: "ເມືອງ", defaultHidden: true },
  { key: "village", label: "ບ້ານ", defaultHidden: true },
  { key: "concessionName", label: "ຊື່ສຳປະທານ", defaultHidden: true },
  { key: "minerals", label: "ຊະນິດແຮ່", defaultHidden: true },
  { key: "stage", label: "ຂັ້ນຕອນ", defaultHidden: true },
  { key: "area", label: "ເນື້ອທີ່ (ha)", defaultHidden: true },
  { key: "licenseNo", label: "ເລກທີໃບອະນຸຍາດ", defaultHidden: true },
  { key: "licenseDate", label: "ວັນທີອອກໃບອະນຸຍາດ", defaultHidden: true },
  { key: "contractDate", label: "ວັນທີສັນຍາ", defaultHidden: true },
  { key: "contractExpiry", label: "ວັນໝົດສັນຍາ", defaultHidden: true },
  { key: "latitude", label: "ລະຕິຈູດ", defaultHidden: true },
  { key: "longitude", label: "ລົງຈິຈູດ", defaultHidden: true },
  { key: "mineralCount", label: "ຈຳນວນແຮ່", defaultHidden: true },
  { key: "evaluation", label: "ປະເມີນ", defaultHidden: true },
  { key: "note", label: "ໝາຍເຫດ", defaultHidden: true },
  { key: "status", label: "ສະຖານະຂອງບໍລິສັດ" },
  { key: "busnStatus", label: "ສະຖານະທຸລະກິດ (LaoFida)", defaultHidden: true },
  { key: "taxRegDate", label: "ວັນທີຈົດທະບຽນອາກອນ", defaultHidden: true },
  {
    key: "taxTotalPaid",
    label: "ຍອດຊຳລະອາກອນສະສົມ (LAK)",
    defaultHidden: true,
  },
  { key: "taxLatestPayment", label: "ຊຳລະຫຼ້າສຸດ", defaultHidden: true },
  // Sits to the LEFT of the action column. Shows the row's updated_at on
  // top and created_at underneath so operators can see both "when was
  // this changed" and "when was it added" at a glance. Also drives the
  // default sort below.
  { key: "lastUpdated", label: "Last Updated", alwaysVisible: true },
  { key: "action", label: "Action", alwaysVisible: true },
];

function loadColumnVisibility(): Record<string, boolean> {
  try {
    const saved = localStorage.getItem(COLUMN_SETTINGS_KEY); // allowed: usePreference fast-paint cache (col_vis)
    if (saved) {
      const parsed = JSON.parse(saved);
      ALL_COLUMNS.forEach((c) => {
        if (!(c.key in parsed)) parsed[c.key] = !c.defaultHidden;
        if (c.alwaysVisible) parsed[c.key] = true;
      });
      return parsed;
    }
  } catch (err) { console.warn("[Ignored Error]", err); }
  const defaults: Record<string, boolean> = {};
  ALL_COLUMNS.forEach((c) => {
    defaults[c.key] = c.alwaysVisible ? true : !c.defaultHidden;
  });
  return defaults;
}

const COMPANY_COLORS = [
  "bg-[#4f46e5]",
  "bg-[#059669]",
  "bg-[#d97706]",
  "bg-[#dc2626]",
  "bg-[#7c3aed]",
  "bg-[#0891b2]",
  "bg-[#be185d]",
  "bg-[#1d4ed8]",
  "bg-[#b45309]",
  "bg-[#0d9488]",
  "bg-[#9333ea]",
  "bg-[#c026d3]",
];

function getCompanyInitials(name: string): string {
  if (!name) return "?";
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

function getCompanyColor(id: number): string {
  return COMPANY_COLORS[Math.abs(id) % COMPANY_COLORS.length];
}

function parseDateInput(value?: string | null): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

// Quote/escape a single CSV cell so values containing a comma, quote, or
// newline (e.g. investCompany "ລາວ-ຈີນ, ພາຍໃນ", province, registration text)
// no longer split into extra columns and shift the row.
function csvCell(value: unknown): string {
  const s = value == null ? "" : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// area can be a number OR a free-text string like "3,500" / "3,242.48" (the
// Add/Edit form stores it verbatim). Strip grouping commas before Number()
// so the list doesn't render "NaN".
function parseAreaNumber(value: unknown): number {
  return Number(String(value ?? "").replace(/,/g, "")) || 0;
}

function getDaysUntil(value?: string | null): number | null {
  const parsed = parseDateInput(value);
  if (!parsed) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  parsed.setHours(0, 0, 0, 0);
  return Math.floor((parsed.getTime() - today.getTime()) / 86400000);
}

/* Classify a company by its investing country into LA / CN / VN buckets
 * (matches against Lao + English + code spellings). Anything else → OTHER. */
function classifyInvestType(country?: string | null): "LA" | "CN" | "VN" | "OTHER" {
  const c = String(country || "").toLowerCase();
  if (!c) return "OTHER";
  if (/ລາວ|lao|\bla\b/.test(c)) return "LA";
  if (/ຈີນ|chin|\bcn\b/.test(c)) return "CN";
  if (/ຫວຽດ|viet|\bvn\b/.test(c)) return "VN";
  return "OTHER";
}

const emptyAddForm = {
  nameLao: "",
  nameEnglish: "",
  businessRegNo: "",
  businessRegDate: "",
  businessRegExpiry: "",
  concessionName: "",
  tin: "",
  director: "",
  phone: "",
  email: "",
  address: "",
  province: "",
  district: "",
  village: "",
  capitalKip: "",
  capitalUsd: "",
  stage: "ສຳຫຼວດ",
  investCompany: "",
  investCountry: "",
  area: "",
  minerals: [] as string[],
  licenseNo: "",
  licenseDate: "",
  contractDate: "",
  contractExpiry: "",
  coordinator: "",
  phone2: "",
  website: "",
  note: "",
  ownerFirstName: "",
  ownerLastName: "",
  ownerPhone: "",
  ownerPhoneCode: "+856",
  ownerAddress: "",
  identityType: "id_card",
  identityNo: "",
  identityExpiry: "",
  identityIssueDate: "",
};

const PHONE_CODES = [
  { value: "+856", label: "+856 (ລາວ)" },
  { value: "+66", label: "+66 (ໄທ)" },
  { value: "+84", label: "+84 (ຫວຽດນາມ)" },
  { value: "+86", label: "+86 (ຈີນ)" },
  { value: "+855", label: "+855 (ກຳປູເຈຍ)" },
  { value: "+95", label: "+95 (ມຽນມາ)" },
  { value: "+60", label: "+60 (ມາເລເຊຍ)" },
  { value: "+65", label: "+65 (ສິງກະໂປ)" },
  { value: "+81", label: "+81 (ຍີ່ປຸ່ນ)" },
  { value: "+82", label: "+82 (ເກົາຫຼີ)" },
  { value: "+61", label: "+61 (ອົດສະຕຣາລີ)" },
];

export const CompanyManagementPage = () => {
  const [location, navigate] = useLocation();
  // /company-management/create renders a full-page version of the
  // add-company form below — matches the /resource-calculation/create
  // pattern (sticky header with breadcrumb + back + action buttons).
  const isCreateRoute = location === "/company-management/create";
  // Dedicated full-page edit route: /company-management/:id/edit.
  // When matched we render the same create-form layout but bound to
  // editForm + updateMutation. The legacy ?edit= modal is preserved
  // as a fallback for old bookmarks (kept in the useEffect below).
  const [isEditRoute, editRouteParams] = useRoute<{ id: string }>(
    "/company-management/:id/edit",
  );
  const editRouteId = isEditRoute && editRouteParams?.id
    ? Number(editRouteParams.id)
    : null;
  const { toast } = useToast();
  const { language } = useLanguage();
  const isLo = language === "lo";
  // Project stages — falls back to an empty array when the upstream hook
  // is not provided. Existing call sites already handle the empty case.
  const stageOptions: { value: string; label: string }[] = [];
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  // Page size selector: 10 / 30 / 50 / 0 (= show all). 0 is the sentinel
  // for "show every filtered row" — when picked we render a single page
  // covering the whole filtered list.
  const [pageSize, setPageSize] = useState<number>(ITEMS_PER_PAGE);
  const [stageFilter, setStageFilter] = useState<string>("all");
  const [provinceFilter, setProvinceFilter] = useState<string>("all");
  // Company-type filter by investing country (LA / CN / VN), and a toggle
  // that narrows to companies with incomplete data (missing TIN).
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [onlyIncomplete, setOnlyIncomplete] = useState<boolean>(false);
  const [editingCompany, setEditingCompany] = useState<CompanyData | null>(
    null,
  );
  const [deleteConfirm, setDeleteConfirm] = useState<CompanyData | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [formStep, setFormStep] = useState(0);
  const pendingFiles = useRef<Map<string, File>>(new Map());
  const companiesReadStatus = useReadStatus("companies");
  // Bulk multi-select — Gmail-style. ID type is the company `id` (number).
  const bulkSel = useBulkSelection<number>();
  // Confirm dialog + busy flags for bulk actions.
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [bulkDeleteBusy, setBulkDeleteBusy] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importData, setImportData] = useState<Partial<CompanyData>[]>([]);
  const [importError, setImportError] = useState("");
  const [mineralInput, setMineralInput] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [addForm, setAddForm] = useState({ ...emptyAddForm });
  const [columnVisibility, setColumnVisibility] =
    useState<Record<string, boolean>>(loadColumnVisibility);
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  // Single "Filter" trigger that expands a dropdown panel housing the
  // Stage / Province / Type / TIN filters. Replaces the previous row
  // of inline dropdowns next to the search box.
  const [showFilters, setShowFilters] = useState(false);
  const filtersRef = useRef<HTMLDivElement>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [editingTinId, setEditingTinId] = useState<number | null>(null);
  const [editingTinValue, setEditingTinValue] = useState("");
  const isAdmin = useMemo(() => getIsAdmin(), []);

  const columnSettingsRef = useRef<HTMLDivElement>(null);
  const aiRef = useRef<HTMLDivElement>(null);
  const pageSizeRef = useRef<HTMLDivElement>(null);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);

  const toggleColumn = useCallback((key: string) => {
    setColumnVisibility((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      localStorage.setItem(COLUMN_SETTINGS_KEY, JSON.stringify(next)); // allowed: usePreference fast-paint cache (col_vis)
      return next;
    });
  }, []);

  const isColVisible = useCallback(
    (key: string) => columnVisibility[key] !== false,
    [columnVisibility],
  );

  // Outside-click for the column-settings, page-size, and AI dropdowns is
  // handled by the AnchoredDropdown portal wrapper (the menus render outside
  // their anchors, so a ref-contains check here would misfire).

  const [editForm, setEditForm] = useState({
    nameLao: "",
    nameEnglish: "",
    businessRegNo: "",
    businessRegDate: "",
    businessRegExpiry: "",
    concessionName: "",
    tin: "",
    director: "",
    phone: "" as string | number,
    email: "",
    address: "",
    province: "",
    district: "",
    village: "",
    capitalKip: "",
    capitalUsd: "",
    stage: "",
    investCompany: "",
    investCountry: "",
    area: "" as number | string,
    minerals: [] as string[],
    licenseNo: "",
    licenseDate: "",
    contractDate: "",
    contractExpiry: "",
    coordinator: "",
    phone2: "" as string | number,
    website: "",
    note: "",
    ownerFirstName: "",
    ownerLastName: "",
    ownerPhone: "",
    ownerPhoneCode: "+856",
    ownerAddress: "",
    identityType: "id_card",
    identityNo: "",
    identityExpiry: "",
    identityIssueDate: "",
  });

  const { data: allData = [], isLoading, isError: companiesError } = useQuery<CompanyData[]>({
    queryKey: ["/api/companies"],
    queryFn: async () => {
      const res = await apiRequest("GET", "/api/companies");
      const json = await res.json();
      const rows = json.data || json; // Handle both cases for safety
      // Guarantee `minerals` is always an array. The table/card render paths
      // dereference row.minerals.length/.slice unguarded, so a company row
      // with null/undefined minerals would crash the whole list render.
      return (Array.isArray(rows) ? rows : []).map((c: any) => ({
        ...c,
        minerals: Array.isArray(c?.minerals) ? c.minerals : [],
      }));
    }
  });
  const activityYear = new Date().getFullYear();
  const {
    data: activityStatusResponse,
    isLoading: activityStatusLoading,
    isError: activityStatusError,
  } = useQuery<CompanyActivityApiResponse>({
    queryKey: ["/api/companies/activity-status", activityYear],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/companies/activity-status?year=${activityYear}`);
      return res.json();
    },
  });
  const activityStatusMap = useMemo(
    () => buildCompanyActivityStatusMap(activityStatusResponse),
    [activityStatusResponse],
  );
  const activityStatusUnavailable =
    activityStatusLoading || activityStatusError || !activityStatusResponse;

  // Backward-compatible redirect for ?edit={id} URLs. The legacy modal
  // pathway is gone — instead we rewrite the URL to the canonical
  // full-page edit route so old bookmarks / links still land on a
  // usable screen. Prefill of `editForm` happens in the isEditRoute
  // effect (lines below); we only handle the URL rewrite here.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const editId = params.get("edit");
    if (!editId) return;
    navigate(`/company-management/${editId}/edit`, { replace: true });
  }, [navigate]);

  // (Legacy modal prefill effect kept only as a dead branch the typecheck
  // can still see; the route effect below is the real source of truth.)
  useEffect(() => {
    if (!allData.length) return;
    const params = new URLSearchParams(window.location.search);
    const editId = params.get("edit");
    if (!editId) return;
    const company = allData.find((c) => String(c.id) === editId);
    if (company) {
      setFormStep(0);
      pendingFiles.current.clear();
      setEditForm({
        nameLao: company.nameLao,
        nameEnglish: company.nameEnglish || company.nameEn || "",
        businessRegNo: company.businessRegNo || "",
        businessRegDate: (company as any).businessRegDate || "",
        businessRegExpiry: (company as any).businessRegExpiry || "",
        concessionName: company.concessionName,
        tin: company.tin || "",
        director: company.director,
        phone: company.phone,
        email: company.email,
        address: company.address,
        province: company.province,
        district: company.district,
        village: company.village,
        capitalKip: company.capitalKip,
        capitalUsd: company.capitalUsd || "",
        stage: company.stage,
        investCompany: company.investCompany,
        investCountry: company.investCountry || "",
        area: company.area,
        minerals: company.minerals || [],
        licenseNo: company.licenseNo || "",
        licenseDate: company.licenseDate || "",
        contractDate: company.contractDate || "",
        contractExpiry: company.contractExpiry || "",
        coordinator: company.coordinator || "",
        phone2: company.phone2 || "",
        website: company.website || "",
        note: company.note || "",
        ownerFirstName: company.ownerFirstName || "",
        ownerLastName: company.ownerLastName || "",
        ownerPhone: company.ownerPhone || "",
        ownerPhoneCode: company.ownerPhoneCode || "+856",
        ownerAddress: company.ownerAddress || "",
        identityType: company.identityType || "id_card",
        identityNo: company.identityNo || "",
        identityExpiry: company.identityExpiry || "",
        identityIssueDate: company.identityIssueDate || "",
      });
      setMineralInput("");
      // Clean the URL so it doesn't re-trigger
      const url = new URL(window.location.href);
      url.searchParams.delete("edit");
      window.history.replaceState({}, "", url.toString());
    }
  }, [allData]);

  // /company-management/:id/edit — prefill editForm when the company
  // list is loaded. Same payload as handleOpenEdit / the ?edit= effect
  // above; keeps a single source of truth even when the user lands
  // on the edit URL directly (refresh, deep link, etc.).
  useEffect(() => {
    if (!isEditRoute || editRouteId == null) return;
    if (!allData.length) return;
    const company = allData.find((c) => Number(c.id) === editRouteId);
    if (!company) return;
    if (editingCompany && Number(editingCompany.id) === editRouteId) return;
    setEditingCompany(company);
    setFormStep(0);
    pendingFiles.current.clear();
    setEditForm({
      nameLao: company.nameLao,
      nameEnglish: company.nameEnglish || company.nameEn || "",
      businessRegNo: company.businessRegNo || "",
      businessRegDate: (company as any).businessRegDate || "",
      businessRegExpiry: (company as any).businessRegExpiry || "",
      concessionName: company.concessionName,
      tin: company.tin || "",
      director: company.director,
      phone: company.phone,
      email: company.email,
      address: company.address,
      province: company.province,
      district: company.district,
      village: company.village,
      capitalKip: company.capitalKip,
      capitalUsd: company.capitalUsd || "",
      stage: company.stage,
      investCompany: company.investCompany,
      investCountry: company.investCountry || "",
      area: company.area,
      minerals: company.minerals || [],
      licenseNo: company.licenseNo || "",
      licenseDate: company.licenseDate || "",
      contractDate: company.contractDate || "",
      contractExpiry: company.contractExpiry || "",
      coordinator: company.coordinator || "",
      phone2: company.phone2 || "",
      website: company.website || "",
      note: company.note || "",
      ownerFirstName: company.ownerFirstName || "",
      ownerLastName: company.ownerLastName || "",
      ownerPhone: company.ownerPhone || "",
      ownerPhoneCode: company.ownerPhoneCode || "+856",
      ownerAddress: company.ownerAddress || "",
      identityType: company.identityType || "id_card",
      identityNo: company.identityNo || "",
      identityExpiry: company.identityExpiry || "",
      identityIssueDate: company.identityIssueDate || "",
    });
    setMineralInput("");
  }, [isEditRoute, editRouteId, allData, editingCompany]);
  const { data: concessionProjects = [] } = useQuery<any[]>({
    queryKey: ["/api/concession-projects", "all"],
    // Only used to build a project-count map keyed by TIN. fetchAllPages walks
    // every page in parallel (API caps pageSize at 100). A longer staleTime
    // avoids re-paging the whole table on every navigation / window refocus —
    // concession project counts change rarely.
    staleTime: 5 * 60_000,
    queryFn: () => fetchAllPages<any>("/api/concession-projects"),
  });

  const { companies: masterCompanies } = useMasterData();

  const masterByTin = useMemo(() => {
    const m = new Map<string, { total_paid: number; filing_count: number }>();
    masterCompanies.forEach((c) =>
      m.set(c.tin, { total_paid: c.total_paid, filing_count: c.filing_count }),
    );
    return m;
  }, [masterCompanies]);

  const projectCounts = useMemo(() => {
    const map: Record<string, number> = {};
    concessionProjects.forEach((project) => {
      const tin = String(project?.tin || "").trim();
      if (!tin) return;
      map[tin] = (map[tin] || 0) + 1;
    });
    return map;
  }, [concessionProjects]);

  const provinces = useMemo(() => {
    const set = new Set<string>();
    allData.forEach((c) => {
      if (c.province) set.add(c.province);
    });
    return Array.from(set).sort();
  }, [allData]);

  const filteredData = useMemo(() => {
    const merged = allData;
    let data = merged;
    if (stageFilter !== "all") {
      data = data.filter((c) => {
        const activity = resolveCompanyActivityStatus(
          c,
          activityStatusMap,
          activityStatusUnavailable,
        );
        return activity.activityStatus === stageFilter;
      });
    }
    if (typeFilter !== "all") {
      data = data.filter((c) => classifyInvestType(c.investCountry) === typeFilter);
    }
    if (onlyIncomplete) {
      data = data.filter((c) => !c.tin || c.tin.trim() === "");
    }
    if (searchQuery.trim()) {
      const q = normalizeSearchText(searchQuery);
      data = data.filter(
        (c) =>
          normalizeSearchText(c.nameLao).includes(q) ||
          (c.concessionName && normalizeSearchText(c.concessionName).includes(q)) ||
          (c.director && normalizeSearchText(c.director).includes(q)) ||
          (c.province && normalizeSearchText(c.province).includes(q)) ||
          (c.tin && normalizeSearchText(c.tin).includes(q)) ||
          (c.businessRegNo && normalizeSearchText(c.businessRegNo).includes(q)) ||
          (c.address && normalizeSearchText(c.address).includes(q)) ||
          (c.investCompany && normalizeSearchText(c.investCompany).includes(q)) ||
          (c.investCountry && normalizeSearchText(c.investCountry).includes(q)) ||
          (c.minerals && c.minerals.some((m) => normalizeSearchText(m).includes(q))),
      );
    }
    // Default sort: most-recently-updated first. Falls back to createdAt
    // for rows that have never been edited (updatedAt === createdAt) and
    // finally to id desc so the row order stays stable even when both
    // timestamps are missing (legacy rows imported pre-timestamping).
    return [...data].sort((a, b) => {
      const aU = new Date((a as any).updatedAt || (a as any).createdAt || 0).getTime();
      const bU = new Date((b as any).updatedAt || (b as any).createdAt || 0).getTime();
      if (bU !== aU) return bU - aU;
      const aId = Number((a as any).id) || 0;
      const bId = Number((b as any).id) || 0;
      return bId - aId;
    });
  }, [
    searchQuery,
    stageFilter,
    provinceFilter,
    typeFilter,
    onlyIncomplete,
    allData,
    activityStatusMap,
    activityStatusUnavailable,
  ]);

  const companyAiInsights = useMemo(() => {
    const mergedCompanies = allData;
    const expiredBusinessReg = mergedCompanies.filter((company) => {
      const days = getDaysUntil((company as any).businessRegExpiry);
      return days !== null && days < 0;
    }).length;
    const expiringBusinessReg = mergedCompanies.filter((company) => {
      const days = getDaysUntil((company as any).businessRegExpiry);
      return days !== null && days >= 0 && days <= 30;
    }).length;
    const expiringContracts = mergedCompanies.filter((company) => {
      const days = getDaysUntil(company.contractExpiry);
      return days !== null && days >= 0 && days <= 60;
    }).length;
    const missingTin = mergedCompanies.filter(
      (company) => !company.tin || company.tin.trim() === "",
    ).length;
    const linkedProjects = mergedCompanies.filter((company) => {
      const tin = String(company.tin || "").trim();
      return tin !== "" && (projectCounts[tin] || 0) > 0;
    }).length;

    const insights: Array<{
      icon: typeof ShieldAlertIcon;
      type: "negative" | "warning" | "positive" | "info";
      title: string;
      detail: string;
      metric: string;
    }> = [];

    if (expiredBusinessReg > 0) {
      insights.push({
        icon: ShieldAlertIcon,
        type: "negative",
        title: "ທະບຽນວິສາຫະກິດໝົດອາຍຸ",
        detail: `ພົບ ${formatNumber(expiredBusinessReg)} ບໍລິສັດ ທີ່ວັນໝົດອາຍຸທະບຽນຜ່ານແລ້ວ ແລະ ຄວນກວດສອບການຕໍ່ອາຍຸ`,
        metric: `${formatNumber(expiredBusinessReg)} ບໍລິສັດ`,
      });
    }

    if (expiringBusinessReg > 0) {
      insights.push({
        icon: ClockIcon,
        type: "warning",
        title: "ທະບຽນວິສາຫະກິດໃກ້ໝົດອາຍຸ",
        detail: `${formatNumber(expiringBusinessReg)} ບໍລິສັດ ຈະໝົດອາຍຸພາຍໃນ 30 ວັນ ແລະ ຄວນເລີ່ມຂະບວນການຕໍ່ອາຍຸ`,
        metric: `${formatNumber(expiringBusinessReg)} ບໍລິສັດ`,
      });
    }

    if (expiringContracts > 0) {
      insights.push({
        icon: FileTextIcon,
        type: "warning",
        title: "ສັນຍາໃກ້ໝົດອາຍຸ",
        detail: `${expiringContracts} ສັນຍາ ຈະໝົດອາຍຸພາຍໃນ 60 ວັນ ແລະ ຄວນກະກຽມການຕໍ່ສັນຍາ`,
        metric: `${expiringContracts} ສັນຍາ`,
      });
    }

    if (missingTin > 0) {
      insights.push({
        icon: ShieldAlertIcon,
        type: "warning",
        title: "ບໍລິສັດຍັງບໍ່ມີ TIN",
        detail: `${formatNumber(missingTin)} ບໍລິສັດ ຍັງບໍ່ຜູກຂໍ້ມູນ TIN ແລະ ອາດຕິດຕາມອາກອນໄດ້ບໍ່ຄົບ`,
        metric: `${formatNumber(missingTin)} ບໍລິສັດ`,
      });
    }

    if (linkedProjects > 0) {
      insights.push({
        icon: CheckCircleIcon,
        type: "positive",
        title: "ຜູກໂຍງກັບໂຄງການແລ້ວ",
        detail: `${formatNumber(linkedProjects)} ບໍລິສັດ ມີຂໍ້ມູນໂຄງການສຳປະທານຜູກໂຍງແລ້ວ ແລະ ສາມາດເຂົ້າໄປກວດລາຍລະອຽດໄດ້`,
        metric: `${formatNumber(linkedProjects)} ບໍລິສັດ`,
      });
    }

    if (insights.length === 0) {
      insights.push({
        icon: CheckCircleIcon,
        type: "positive",
        title: "ບໍ່ພົບລາຍການຕ້ອງເຕືອນ",
        detail:
          "ບໍ່ພົບຂໍ້ມູນຫມົດອາຍຸ ຫຼື ສັນຍາໃກ້ຫມົດອາຍຸໃນຊຸດຂໍ້ມູນປັດຈຸບັນ",
        metric: "0 ແຈ້ງເຕືອນ",
      });
    }

    return insights;
  }, [allData, projectCounts]);

  const companyAiAlertCount = useMemo(
    () =>
      companyAiInsights.filter(
        (item) => item.type === "negative" || item.type === "warning",
      ).length,
    [companyAiInsights],
  );

  const handleOpenEdit = useCallback(
    (company: CompanyData, e: React.MouseEvent) => {
      e.stopPropagation();
      // Edit always opens the full-page form at /company-management/:id/edit.
      // The legacy modal pathway (setEditingCompany without navigate) was
      // dropped — the route-bound useEffect upstream prefills `editForm`
      // once `allData` lands, so we DON'T pre-seed editingCompany here
      // (doing both would briefly render the modal on top of the route).
      // Prefilling editForm synchronously still helps if the route render
      // outpaces the allData query — it's a no-op once the route effect
      // overwrites it with the canonical row.
      navigate(`/company-management/${company.id}/edit`);
      setFormStep(0);
      pendingFiles.current.clear();
      setEditForm({
        nameLao: company.nameLao,
        nameEnglish: company.nameEnglish || company.nameEn || "",
        businessRegNo: company.businessRegNo || "",
        businessRegDate: (company as any).businessRegDate || "",
        businessRegExpiry: (company as any).businessRegExpiry || "",
        concessionName: company.concessionName,
        tin: company.tin || "",
        director: company.director,
        phone: company.phone,
        email: company.email,
        address: company.address,
        province: company.province,
        district: company.district,
        village: company.village,
        capitalKip: company.capitalKip,
        capitalUsd: company.capitalUsd || "",
        stage: company.stage,
        investCompany: company.investCompany,
        investCountry: company.investCountry || "",
        area: company.area,
        minerals: company.minerals || [],
        licenseNo: company.licenseNo || "",
        licenseDate: company.licenseDate || "",
        contractDate: company.contractDate || "",
        contractExpiry: company.contractExpiry || "",
        coordinator: company.coordinator || "",
        phone2: company.phone2 || "",
        website: company.website || "",
        note: company.note || "",
        ownerFirstName: company.ownerFirstName || "",
        ownerLastName: company.ownerLastName || "",
        ownerPhone: company.ownerPhone || "",
        ownerPhoneCode: company.ownerPhoneCode || "+856",
        ownerAddress: company.ownerAddress || "",
        identityType: company.identityType || "id_card",
        identityNo: company.identityNo || "",
        identityExpiry: company.identityExpiry || "",
        identityIssueDate: company.identityIssueDate || "",
      });
      setMineralInput("");
    },
    [],
  );

  const createMutation = useMutation({
    mutationFn: (data: Partial<CompanyData>) => createCompany(data),
    onSuccess: async (created) => {
      if (pendingFiles.current.size > 0 && created?.id) {
        await uploadPendingFiles(created.id);
      }
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      setShowAddModal(false);
      setAddForm({ ...emptyAddForm });
      setFormStep(0);
      setMineralInput("");
      toast({
        variant: "success",
        title: "ເພີ່ມສຳເລັດ",
        description: "ບໍລິສັດໃໝ່ໄດ້ຖືກເພີ່ມເຂົ້າລະບົບແລ້ວ",
      });
      // After creating from the /company-management/create page, jump
      // straight to the new company's detail page on tab=company so the
      // user can immediately continue filling concession / financial /
      // mineral data (which now live only on the detail page, not the
      // create form). The legacy modal path is a no-op for this branch
      // since the modal already closes via setShowAddModal above.
      if (location === "/company-management/create") {
        const newId = created?.id;
        if (newId != null) {
          navigate(`/company-management/${newId}?tab=company`);
        } else {
          navigate("/company-management");
        }
      }
    },
    onError: (err: any) => {
      toast({
        title: "ເກີດຂໍ້ຜິດພາດ",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<CompanyData> }) =>
      updateCompany(id, data),
    onSuccess: async (_data, variables) => {
      // Upload any newly-picked logo / cert files BEFORE invalidating the
      // company query so the refetch picks up the new documentUrl. Without
      // this step the PATCH succeeds but a freshly-uploaded logo never
      // reaches /api/company-documents → the list keeps showing the old
      // image.
      if (pendingFiles.current.size > 0 && variables?.id) {
        await uploadPendingFiles(variables.id);
      }
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      queryClient.invalidateQueries({ queryKey: ["/api/company-documents"] });
      setEditingCompany(null);
      toast({
        variant: "success",
        title: "ແກ້ໄຂສຳເລັດ",
        description: `ຂໍ້ມູນບໍລິສັດ "${editForm.nameLao}" ໄດ້ຮັບການອັບເດດແລ້ວ`,
      });
      // When the edit happened from the dedicated full-page route,
      // return to the list. The legacy modal flow closes via the
      // setEditingCompany(null) above and doesn't need a redirect.
      if (
        typeof window !== "undefined" &&
        /\/company-management\/[^/]+\/edit$/.test(window.location.pathname)
      ) {
        navigate("/company-management");
      }
    },
    // Surface server validation / permission / network failures instead of
    // failing silently (the form stays open for retry, matching the other
    // mutations' onError handlers).
    onError: (err: any) => {
      toast({
        title: "ເກີດຂໍ້ຜິດພາດ",
        description: err?.message || String(err),
        variant: "destructive",
      });
    },
  });

  // Documents already attached to the company under edit — drives the
  // "existing logo preview + delete" affordance inside renderFileUpload.
  // Shape: [{ id, companyId, docType, fileUrl, docName, fileSize, ... }]
  const { data: editingCompanyDocs = [] } = useQuery<any[]>({
    queryKey: ["/api/company-documents", editingCompany?.id],
    queryFn: async () => {
      if (!editingCompany?.id) return [];
      const res = await fetch(`/api/company-documents/${editingCompany.id}`, {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json) ? json : [];
    },
    enabled: !!editingCompany?.id,
  });

  const deleteCompanyDocMutation = useMutation({
    mutationFn: async (docId: number) => {
      const res = await fetch(`/api/company-documents/${docId}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error(`DELETE failed: ${res.status}`);
      return docId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/company-documents", editingCompany?.id],
      });
      // Also invalidate the company list so the list-view logo column
      // refreshes when a logo is deleted from inside the edit form.
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      toast({
        variant: "success",
        title: "ລຶບໄຟລ໌ສຳເລັດ",
      });
    },
    onError: (err: any) => {
      toast({
        title: "ລຶບໄຟລ໌ບໍ່ສຳເລັດ",
        description: err?.message || String(err),
        variant: "destructive",
      });
    },
  });

  const tinMutation = useMutation({
    mutationFn: ({ id, tin }: { id: number; tin: string }) =>
      updateCompany(id, { tin } as Partial<CompanyData>),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      setEditingTinId(null);
      toast({
        variant: "success",
        title: "TIN ອັບເດດສຳເລັດ",
        description: "ເລກ TIN ໄດ້ຮັບການບັນທຶກໃນ database ແລ້ວ",
      });
    },
    onError: () => {
      toast({
        title: "ເກີດຂໍ້ຜິດພາດ",
        description: "ບໍ່ສາມາດບັນທຶກ TIN ໄດ້",
        variant: "destructive",
      });
    },
  });

  const saveTin = useCallback(
    (id: number) => {
      tinMutation.mutate({ id, tin: editingTinValue.trim() });
    },
    [tinMutation, editingTinValue],
  );

  // Hard-delete state: when the user picks "ລຶບອອກຈາກຖານຂໍ້ມູນ" in the
  // confirm modal we route through the same mutation but pass hard=true.
  const [hardDelete, setHardDelete] = useState(false);

  const deleteMutation = useMutation({
    mutationFn: ({ id, hard }: { id: number; hard?: boolean }) =>
      deleteCompany(id, { hard }),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      setDeleteConfirm(null);
      setHardDelete(false);
      toast({
        title: vars.hard ? "ລຶບອອກຈາກຖານຂໍ້ມູນແລ້ວ" : "ລຶບສຳເລັດ",
        description: `ບໍລິສັດ "${deleteConfirm?.nameLao}" ${vars.hard ? "ຖືກລຶບອອກຈາກຖານຂໍ້ມູນຖາວອນແລ້ວ" : "ໄດ້ຖືກລຶບແລ້ວ"}`,
        variant: "destructive",
      });
    },
    onError: (err: any) => {
      toast({
        title: "ລຶບບໍ່ສຳເລັດ",
        description: err?.message || String(err),
        variant: "destructive",
      });
    },
  });

  const uploadPendingFiles = useCallback(async (companyId: number) => {
    const failed: string[] = [];
    for (const [docType, file] of pendingFiles.current.entries()) {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("companyId", String(companyId));
      fd.append("docType", docType);
      fd.append("docName", file.name);
      try {
        const res = await fetch("/api/company-documents", { method: "POST", body: fd, credentials: "include" });
        if (!res.ok) {
          failed.push(file.name);
          console.error(`[CompanyManagement] upload failed for ${file.name}: HTTP ${res.status}`);
        }
      } catch (err) {
        failed.push(file.name);
        console.error(`[CompanyManagement] upload failed for ${file.name}:`, err);
      }
    }
    pendingFiles.current.clear();
    if (failed.length > 0) {
      toast({
        title: "ອັບໂຫລດເອກະສານບໍ່ສຳເລັດບາງສ່ວນ",
        description: `${failed.length} ໄຟລ໌: ${failed.join(", ")}`,
        variant: "destructive",
      });
    }
  }, [toast]);

  const handleSaveAdd = useCallback(() => {
    if (!addForm.nameLao.trim()) {
      toast({ title: "ກະລຸນາປ້ອນຊື່ບໍລິສັດ", variant: "destructive" });
      return;
    }
    // ── Date range validation ────────────────────────────────────────────
    const businessRegDate = (addForm as any).businessRegDate;
    const businessRegExpiry = (addForm as any).businessRegExpiry;
    if (
      businessRegDate &&
      businessRegExpiry &&
      new Date(businessRegExpiry) < new Date(businessRegDate)
    ) {
      toast({
        title: "ວັນໝົດອາຍຸທະບຽນຕ້ອງຫຼັງວັນທີອອກທະບຽນ",
        variant: "destructive",
      });
      return;
    }
    if (
      addForm.contractDate &&
      addForm.contractExpiry &&
      new Date(addForm.contractExpiry) < new Date(addForm.contractDate)
    ) {
      toast({
        title: "ວັນໝົດສັນຍາຕ້ອງຫຼັງວັນທີສັນຍາ",
        variant: "destructive",
      });
      return;
    }
    if (
      addForm.identityIssueDate &&
      addForm.identityExpiry &&
      new Date(addForm.identityExpiry) < new Date(addForm.identityIssueDate)
    ) {
      toast({
        title: "ວັນໝົດອາຍຸເອກະສານຕ້ອງຫຼັງວັນທີອອກ",
        variant: "destructive",
      });
      return;
    }
    // Email format (optional — only validate if supplied)
    if (
      addForm.email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(addForm.email))
    ) {
      toast({ title: "ອີເມວບໍ່ຖືກຕ້ອງ", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      nameLao: addForm.nameLao,
      nameEnglish: addForm.nameEnglish,
      businessRegNo: addForm.businessRegNo,
      businessRegDate: (addForm as any).businessRegDate,
      businessRegExpiry: (addForm as any).businessRegExpiry,
      concessionName: addForm.concessionName,
      tin: addForm.tin,
      director: addForm.director,
      phone: addForm.phone,
      email: addForm.email,
      address: addForm.address,
      province: addForm.province,
      district: addForm.district,
      village: addForm.village,
      capitalKip: addForm.capitalKip,
      capitalUsd: addForm.capitalUsd,
      stage: addForm.stage,
      investCompany: addForm.investCompany,
      investCountry: addForm.investCountry,
      area: addForm.area,
      minerals: addForm.minerals,
      licenseNo: addForm.licenseNo,
      licenseDate: addForm.licenseDate,
      contractDate: addForm.contractDate,
      contractExpiry: addForm.contractExpiry,
      coordinator: addForm.coordinator,
      phone2: addForm.phone2,
      website: addForm.website,
      note: addForm.note,
      ownerFirstName: addForm.ownerFirstName,
      ownerLastName: addForm.ownerLastName,
      ownerPhone: addForm.ownerPhone,
      ownerPhoneCode: addForm.ownerPhoneCode,
      ownerAddress: addForm.ownerAddress,
      identityType: addForm.identityType,
      identityNo: addForm.identityNo,
      identityExpiry: addForm.identityExpiry,
      identityIssueDate: addForm.identityIssueDate,
      statusType: "active",
      status: "ດຳເນີນງານ",
    });
  }, [addForm, createMutation, toast]);

  const handleSaveEdit = useCallback(() => {
    if (!editingCompany) return;
    if (!String(editForm.nameLao || "").trim()) {
      toast({ title: "ກະລຸນາປ້ອນຊື່ບໍລິສັດ", variant: "destructive" });
      return;
    }
    // ── Date range validation (mirror of add form) ───────────────────────
    const ef = editForm as any;
    if (
      ef.businessRegDate &&
      ef.businessRegExpiry &&
      new Date(ef.businessRegExpiry) < new Date(ef.businessRegDate)
    ) {
      toast({
        title: "ວັນໝົດອາຍຸທະບຽນຕ້ອງຫຼັງວັນທີອອກທະບຽນ",
        variant: "destructive",
      });
      return;
    }
    if (
      ef.contractDate &&
      ef.contractExpiry &&
      new Date(ef.contractExpiry) < new Date(ef.contractDate)
    ) {
      toast({
        title: "ວັນໝົດສັນຍາຕ້ອງຫຼັງວັນທີສັນຍາ",
        variant: "destructive",
      });
      return;
    }
    if (
      ef.identityIssueDate &&
      ef.identityExpiry &&
      new Date(ef.identityExpiry) < new Date(ef.identityIssueDate)
    ) {
      toast({
        title: "ວັນໝົດອາຍຸເອກະສານຕ້ອງຫຼັງວັນທີອອກ",
        variant: "destructive",
      });
      return;
    }
    if (
      ef.email &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(ef.email))
    ) {
      toast({ title: "ອີເມວບໍ່ຖືກຕ້ອງ", variant: "destructive" });
      return;
    }
    updateMutation.mutate({ id: editingCompany.id, data: editForm });
  }, [editingCompany, editForm, updateMutation, toast]);

  const handleConfirmDelete = useCallback(() => {
    if (!deleteConfirm) return;
    deleteMutation.mutate({ id: deleteConfirm.id, hard: hardDelete });
  }, [deleteConfirm, hardDelete, deleteMutation]);

  const parseCSVLine = useCallback((line: string): string[] => {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          current += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          current += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          result.push(current.trim());
          current = "";
        } else {
          current += ch;
        }
      }
    }
    result.push(current.trim());
    return result;
  }, []);

  const handleImportCSV = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setImportError("");
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const text = event.target?.result as string;
          const lines = text.split("\n").filter((l) => l.trim());
          if (lines.length < 2) {
            setImportError(
              "ໄຟລ໌ບໍ່ມີຂໍ້ມູນ (ຕ້ອງມີ header ແລະ ຢ່າງໜ້ອຍ 1 ແຖວຂໍ້ມູນ)",
            );
            return;
          }
          const headers = parseCSVLine(lines[0]);
          const nameIdx = headers.findIndex(
            (h) =>
              normalizeSearchText(h).includes("namelao") ||
              normalizeSearchText(h).includes("ຊື່ບໍລິສັດ") ||
              h === "nameLao",
          );
          if (nameIdx === -1) {
            setImportError("ບໍ່ພົບຖັນ 'nameLao' ຫຼື 'ຊື່ບໍລິສັດ' ໃນ header");
            return;
          }
          const fieldMap: Record<string, string> = {};
          const knownFields = [
            "nameLao",
            "concessionName",
            "tin",
            "director",
            "phone",
            "email",
            "address",
            "province",
            "district",
            "village",
            "capitalKip",
            "capitalUsd",
            "stage",
            "investCompany",
            "investCountry",
            "area",
            "minerals",
            "licenseNo",
            "licenseDate",
            "contractDate",
            "contractExpiry",
            "note",
          ];
          // Use normalized EXACT matching. The old `h.includes(f)` substring
          // fallback mis-mapped superstring headers (e.g. "phone2" matched
          // "phone", "area_note" matched "area"), and let two columns collapse
          // into one field. Track assigned fields so no field is mapped twice.
          const assignedFields = new Set<string>();
          headers.forEach((h, i) => {
            const match = knownFields.find(
              (f) => normalizeSearchText(f) === normalizeSearchText(h),
            );
            if (match && !assignedFields.has(match)) {
              fieldMap[String(i)] = match;
              assignedFields.add(match);
            }
          });

          const parsed: Partial<CompanyData>[] = [];
          for (let i = 1; i < lines.length; i++) {
            const vals = parseCSVLine(lines[i]);
            if (!vals[nameIdx]?.trim()) continue;
            const row: any = { statusType: "active", status: "ດຳເນີນງານ" };
            Object.entries(fieldMap).forEach(([idx, field]) => {
              const val = vals[parseInt(idx)] || "";
              if (field === "minerals") {
                row[field] = val
                  .split(";")
                  .map((m: string) => m.trim())
                  .filter(Boolean);
              } else {
                row[field] = val;
              }
            });
            if (!row.nameLao) row.nameLao = vals[nameIdx];
            parsed.push(row);
          }
          if (parsed.length === 0) {
            setImportError("ບໍ່ພົບຂໍ້ມູນບໍລິສັດທີ່ຖືກຕ້ອງໃນໄຟລ໌");
            return;
          }
          setImportData(parsed);
          setShowImportModal(true);
        } catch {
          setImportError("ເກີດຂໍ້ຜິດພາດໃນການອ່ານໄຟລ໌");
        }
      };
      reader.readAsText(file);
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    [parseCSVLine],
  );

  const importMutation = useMutation({
    // Import each row independently so one bad row (duplicate TIN, validation,
    // transient network) no longer aborts the whole batch and silently leaves
    // a partial import. Returns a per-row ok/fail tally.
    mutationFn: async (rows: Partial<CompanyData>[]) => {
      let ok = 0;
      const failures: { row: number; tin?: string; message: string }[] = [];
      for (let i = 0; i < rows.length; i++) {
        try {
          await createCompany(rows[i]);
          ok += 1;
        } catch (e: any) {
          failures.push({
            row: i + 1,
            tin: rows[i].tin,
            message: e?.message ?? "error",
          });
        }
      }
      return { ok, failures, rows };
    },
    onSuccess: ({ ok, failures, rows }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      if (failures.length === 0) {
        setShowImportModal(false);
        setImportData([]);
        toast({
          variant: "success",
          title: "ນຳເຂົ້າສຳເລັດ",
          description: `ນຳເຂົ້າ ${formatNumber(ok)} ບໍລິສັດແລ້ວ`,
        });
      } else {
        // Keep ONLY the failed rows in the modal so a retry re-submits the
        // not-yet-created rows instead of duplicating the ones already saved.
        setImportData(failures.map((f) => rows[f.row - 1]) as CompanyData[]);
        toast({
          variant: "error",
          title: "ນຳເຂົ້າບໍ່ສຳເລັດບາງລາຍການ",
          description: `ສຳເລັດ ${ok} / ລົ້ມເຫລວ ${failures.length}`,
        });
      }
    },
    onError: (err: any) => {
      toast({
        title: "ເກີດຂໍ້ຜິດພາດ",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const kpiCards = useMemo(() => {
    const mergedCompanies = allData;
    const total = mergedCompanies.length;
    const activityCounts = countCompanyActivityStatuses(
      mergedCompanies,
      activityStatusMap,
      activityStatusUnavailable,
    );
    const active = activityCounts.active;
    const inactive = activityCounts.noActivity;
    const unknown = activityCounts.unknown;
    const activePct = total > 0 ? Math.round((active / total) * 100) : 0;
    const acceptedYearsLabel =
      activityStatusResponse?.acceptedYears?.join("/") ||
      `${activityYear}/${activityYear - 1}`;
    // "ຂໍ້ມູນບໍ່ສົມບູນ" = companies missing TIN (per agreed definition).
    const incomplete = mergedCompanies.filter(
      (c) => !c.tin || c.tin.trim() === "",
    ).length;
    // Companies with no linked concession project (TIN-keyed lookup).
    const noProject = mergedCompanies.filter(
      (c) => !(c.tin && (projectCounts[c.tin] || 0) > 0),
    ).length;
    return [
      {
        id: "total",
        label: "ບໍລິສັດທັງໝົດ",
        sub: "ບໍລິສັດ",
        value: total,
        accentColor: "#4f46e5",
        Icon: BuildingIcon,
        highlight: false,
      },
      {
        id: "active",
        label: "ດຳເນີນງານ (ມີການຊຳລະ)",
        sub: `${activePct}% · ${acceptedYearsLabel}`,
        value: active,
        accentColor: "#059669",
        Icon: CheckCircleIcon,
        highlight: false,
      },
      {
        id: "no-activity",
        label: "ບໍ່ພົບການຊຳລະ 2 ປີ",
        sub: unknown > 0
          ? `${acceptedYearsLabel} · ${unknown} ກຳລັງກວດສອບ`
          : acceptedYearsLabel,
        value: inactive,
        accentColor: "#64748b",
        Icon: PauseCircleIcon,
        highlight: false,
      },
      {
        id: "incomplete",
        label: "ບໍ່ມີ TIN",
        sub: "ຈັບຄູ່ການຊຳລະບໍ່ໄດ້",
        value: incomplete,
        accentColor: "#ea580c",
        Icon: ShieldAlertIcon,
        highlight: true,
      },
      {
        id: "noproject",
        label: "ບໍລິສັດທີ່ບໍ່ມີໂຄງການ",
        sub: "ບໍລິສັດ",
        value: noProject,
        accentColor: "#d97706",
        Icon: FolderOpenIcon,
        highlight: false,
      },
    ];
  }, [
    allData,
    projectCounts,
    activityStatusMap,
    activityStatusUnavailable,
    activityStatusResponse,
    activityYear,
  ]);

  const exportCsv = (onlyNoTin: boolean) => {
    const BOM = "﻿";
    const rows = onlyNoTin
      ? allData.filter((c) => !c.tin || c.tin.trim() === "")
      : allData;
    const headers = [
      "ຊື່ນິຕິບຸກຄົນ",
      "TIN",
      "ເລກທະບຽນ",
      "ປະເພດ",
      "ຈາກປະເທດ",
      "ແຂວງ",
      "ຂັ້ນຕອນ",
      "ແຮ່ທາດ",
      "ຈຳນວນໂຄງການ",
    ];
    const csv =
      BOM +
      [
        headers.join(","),
        ...rows.map((r) =>
          [
            r.nameLao || "",
            r.tin || "",
            r.businessRegNo || "",
            r.investCompany || "",
            r.investCountry || "",
            r.province || "",
            r.stage || "",
            (r.minerals || []).join(", "),
            r.tin ? (projectCounts[r.tin] ?? 0) : 0,
          ]
            .map(csvCell)
            .join(","),
        ),
      ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = onlyNoTin ? "companies_no_tin.csv" : "companies_all.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  /* ─── Bulk-action handlers ────────────────────────────────────────
   * Each one operates on the current bulkSel.selected set, then clears
   * the selection so the toolbar returns to the search row. Toasts use
   * the new floating-alert variants (success / error). */

  const handleBulkMarkRead = useCallback(() => {
    const ids = Array.from(bulkSel.selected);
    if (ids.length === 0) return;
    let n = 0;
    for (const id of ids) {
      if (!companiesReadStatus.isRead(id)) {
        companiesReadStatus.markRead(id);
        n += 1;
      }
    }
    bulkSel.clear();
    toast({
      variant: "success",
      title: "ໝາຍວ່າອ່ານແລ້ວ",
      description: `${formatNumber(n)} / ${formatNumber(ids.length)} ບໍລິສັດ`,
    });
  }, [bulkSel, companiesReadStatus, toast]);

  const handleBulkDownload = useCallback(() => {
    const ids = bulkSel.selected;
    const rows = allData.filter((c) => ids.has(c.id));
    if (rows.length === 0) return;
    const BOM = "﻿";
    const headers = [
      "ຊື່ນິຕິບຸກຄົນ",
      "TIN",
      "ເລກທະບຽນ",
      "ປະເພດ",
      "ຈາກປະເທດ",
      "ແຂວງ",
      "ຂັ້ນຕອນ",
      "ແຮ່ທາດ",
      "ຈຳນວນໂຄງການ",
    ];
    const csv =
      BOM +
      [
        headers.join(","),
        ...rows.map((r) =>
          [
            r.nameLao || "",
            r.tin || "",
            r.businessRegNo || "",
            r.investCompany || "",
            r.investCountry || "",
            r.province || "",
            r.stage || "",
            (r.minerals || []).join(", "),
            r.tin ? (projectCounts[r.tin] ?? 0) : 0,
          ]
            .map(csvCell)
            .join(","),
        ),
      ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `companies_selected_${rows.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({
      variant: "success",
      title: "ດາວໂຫຼດສຳເລັດ",
      description: `${formatNumber(rows.length)} ບໍລິສັດ`,
    });
  }, [bulkSel.selected, allData, projectCounts, toast]);

  const handleBulkDeleteConfirmed = useCallback(async () => {
    const ids = Array.from(bulkSel.selected);
    if (ids.length === 0) {
      setShowBulkDeleteConfirm(false);
      return;
    }
    setBulkDeleteBusy(true);
    let ok = 0;
    let fail = 0;
    // Sequential so the backend isn't slammed; small lists (~dozens).
    for (const id of ids) {
      try {
        await deleteCompany(id);
        ok += 1;
      } catch {
        fail += 1;
      }
    }
    queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
    setBulkDeleteBusy(false);
    setShowBulkDeleteConfirm(false);
    bulkSel.clear();
    if (fail === 0) {
      toast({
        variant: "success",
        title: "ລຶບສຳເລັດ",
        description: `${formatNumber(ok)} ບໍລິສັດ`,
      });
    } else {
      toast({
        variant: "error",
        title: "ລຶບບໍ່ສຳເລັດບາງລາຍການ",
        description: `ສຳເລັດ ${ok} / ລົ້ມເຫລວ ${fail}`,
      });
    }
  }, [bulkSel, queryClient, toast]);

  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(filteredData.length / pageSize));
  // Clamp page when filtered data shrinks so the user never lands on an
  // empty page after a filter or page-size change.
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);
  const paginatedData = isShowAll
    ? filteredData
    : filteredData.slice(
      (currentPage - 1) * pageSize,
      currentPage * pageSize,
    );
  // IDs for the visible page — drives the header checkbox state.
  const paginatedIds = useMemo(
    () => paginatedData.map((r) => r.id),
    [paginatedData],
  );
  const allVisibleSelected = bulkSel.allSelectedAmong(paginatedIds);
  const someVisibleSelected = bulkSel.someSelectedAmong(paginatedIds);

  const handlePageChange = useCallback(
    (page: number) => {
      if (page >= 1 && page <= totalPages) setCurrentPage(page);
    },
    [totalPages],
  );

  const getStatusBadge = (row: CompanyData) => {
    if (row.stage === "ສຳຫຼວດ") {
      return (
        <Badge
          className="bg-[#eefff5] hover:bg-[#eefff5] text-[#00c853] px-2.5 py-1 rounded-lg  font-normal text-xs whitespace-nowrap"
          data-testid={`badge-status-${row.id}`}
        >
          {row.stage}
        </Badge>
      );
    }
    if (row.stage === "ຂຸດຄົ້ນ") {
      return (
        <Badge
          className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#d97706] px-2.5 py-1 rounded-lg  font-normal text-xs whitespace-nowrap"
          data-testid={`badge-status-${row.id}`}
        >
          {row.stage}
        </Badge>
      );
    }
    if (row.stage === "ກໍ່ສ້າງ") {
      return (
        <Badge
          className="bg-[#e0f2fe] hover:bg-[#e0f2fe] text-[#0284c7] px-2.5 py-1 rounded-lg  font-normal text-xs whitespace-nowrap"
          data-testid={`badge-status-${row.id}`}
        >
          {row.stage}
        </Badge>
      );
    }
    if (row.stage === "ຊອກຄົ້ນ") {
      return (
        <Badge
          className="bg-[#fff3e1] hover:bg-[#fff3e1] text-[#f90] px-2.5 py-1 rounded-lg  font-normal text-xs whitespace-nowrap"
          data-testid={`badge-status-${row.id}`}
        >
          {row.stage}
        </Badge>
      );
    }
    return (
      <Badge
        className="bg-[#e0f2fe] hover:bg-[#e0f2fe] text-[#0284c7] px-2.5 py-1 rounded-lg  font-normal text-xs whitespace-nowrap"
        data-testid={`badge-status-${row.id}`}
      >
        {row.stage || "—"}
      </Badge>
    );
  };

  const getActivityStatusBadge = (row: CompanyData) => {
    const activity = resolveCompanyActivityStatus(
      row,
      activityStatusMap,
      activityStatusUnavailable,
    );
    const meta = getCompanyActivityBadgeMeta(activity.activityStatus);
    return (
      <Badge
        className={`${meta.badgeClassName} px-2.5 py-1 rounded-lg font-normal text-xs whitespace-nowrap cursor-help`}
        data-testid={`badge-activity-status-${row.id}`}
        title={getCompanyActivityTooltip(activity, isLo)}
      >
        {activity.labelLo || meta.labelLo}
      </Badge>
    );
  };

  const getEvalBadge = (evaluation: string) => {
    if (!evaluation) return <span className="text-[#94a3b8]">—</span>;
    const trimmed = evaluation.trim();
    let cls = "bg-[#f1f5f9] text-[#475569]";
    if (trimmed.startsWith("A")) cls = "bg-[#eefff5] text-[#00c853]";
    else if (trimmed.startsWith("B")) cls = "bg-[#e0f2fe] text-[#0284c7]";
    else if (trimmed.startsWith("C")) cls = "bg-[#fff3e1] text-[#f90]";
    else if (trimmed.startsWith("D") || trimmed.startsWith("F"))
      cls = "bg-[#fef2f2] text-[#fc4242]";
    return (
      <Badge
        className={`${cls} hover:${cls.split(" ")[0]} px-2 py-0.5 rounded  font-medium text-xs`}
      >
        {trimmed}
      </Badge>
    );
  };

  const pageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      for (
        let i = Math.max(2, currentPage - 1);
        i <= Math.min(totalPages - 1, currentPage + 1);
        i++
      ) {
        pages.push(i);
      }
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  }, [totalPages, currentPage]);

  const fieldLabel = " text-xs text-[#64748b] dark:text-[#94a3b8] mb-1 block";
  const fieldInput =
    "w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#202020] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]";

  const CompanyFormFields = ({
    form,
    setForm,
    isEdit,
    step = 0,
  }: {
    form: typeof addForm;
    setForm: (fn: (prev: typeof addForm) => typeof addForm) => void;
    isEdit?: boolean;
    step?: number;
  }) => {
    const prefix = isEdit ? "edit" : "add";

    // NOTE: This is intentionally a *function* that returns JSX (not a React
    // component). Declaring it as a component here would make React tear it
    // down and remount it on every parent state change — which steals focus
    // from inputs on every keystroke. Calling the function inline (i.e.
    // `{renderFileUpload({...})}`) merges the JSX into the parent's tree
    // without remounting, preserving focus.
    const renderFileUpload = ({
      docType,
      label,
    }: {
      docType: string;
      label: string;
    }) => {
      // The logo field advertises SVG (PNG, JPG, SVG) but excludes PDF; other
      // docs accept PDF instead of SVG. Keep the picker's accept list in sync
      // with the advertised types.
      const acceptTypes =
        docType === "logo"
          ? "image/png,image/jpeg,image/jpg,image/svg+xml"
          : "image/png,image/jpeg,image/jpg,application/pdf";
      const currentFile = pendingFiles.current.get(docType);
      // Look up an existing doc of this type for the company under edit.
      // Only surfaces when there's no pending replacement file queued —
      // once the user picks a new file, the preview swaps to that file's
      // name so it's clear the old one will be overwritten on save.
      const existingDoc = isEdit
        ? editingCompanyDocs.find((d: any) => d?.docType === docType)
        : null;
      const isImage = (url?: string | null) => {
        if (!url) return false;
        return /\.(png|jpe?g|gif|svg|webp)$/i.test(url);
      };
      // ── Branch 1: An existing doc is on file AND no replacement is queued.
      // Show a preview card with delete + replace buttons. Picking a file
      // through the "Replace" label drops the user into the pending-file
      // branch on next render.
      if (existingDoc && !currentFile) {
        const fileUrl = existingDoc.fileUrl || existingDoc.file_url;
        const fileName = existingDoc.docName || existingDoc.doc_name || (fileUrl ? String(fileUrl).split("/").pop() : "ໄຟລ໌");
        return (
          <div key={docType}>
            <label className={fieldLabel}>{label}</label>
            <div className="flex items-center gap-3 p-3 rounded-xl border border-[#c7d2fe] dark:border-[#312e5f] bg-[#f8f7ff]">
              {/* Preview: image thumbnail for png/jpg, generic file icon
                  for PDF / cert documents. Clicking the thumbnail opens
                  the file in a new tab. */}
              {fileUrl && isImage(fileUrl) ? (
                <a
                  href={fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="size-12 rounded-lg bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden flex items-center justify-center shrink-0"
                >
                  <img
                    src={fileUrl}
                    alt={fileName}
                    className="size-full object-contain"
                  />
                </a>
              ) : (
                <a
                  href={fileUrl || undefined}
                  target={fileUrl ? "_blank" : undefined}
                  rel="noopener noreferrer"
                  className="p-2 bg-[#eeedff] rounded-lg shrink-0"
                >
                  <FileTextIcon className="size-4 text-[#4f46e5]" />
                </a>
              )}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[#202020] truncate">
                  {fileName}
                </p>
                <p className="text-xs text-[#94a3b8]">
                  ມີໄຟລ໌ໃນລະບົບແລ້ວ · {existingDoc.fileSize ? `${Math.round(Number(existingDoc.fileSize) / 1024)} KB · ` : ""}ກົດເພື່ອປ່ຽນ ຫຼື ລຶບ
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {/* Replace — opens the file picker. The picked file lives
                    in pendingFiles and gets uploaded by uploadPendingFiles
                    in updateMutation.onSuccess. */}
                <label
                  className="cursor-pointer inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] text-xs font-medium hover:bg-white dark:bg-[#1a1d2e]"
                  title="ປ່ຽນໄຟລ໌"
                >
                  <input
                    type="file"
                    accept={acceptTypes}
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        pendingFiles.current.set(docType, file);
                        setForm((f) => ({ ...f }));
                      }
                    }}
                  />
                  <UploadIcon className="size-3.5" />
                  ປ່ຽນ
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== "undefined" && !window.confirm("ຢືນຢັນລຶບໄຟລ໌ນີ້?")) return;
                    deleteCompanyDocMutation.mutate(existingDoc.id);
                  }}
                  disabled={deleteCompanyDocMutation.isPending}
                  className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-red-200 text-red-600 text-xs font-medium hover:bg-red-50 disabled:opacity-50"
                  title="ລຶບໄຟລ໌"
                >
                  <XIcon className="size-3.5" />
                  ລຶບ
                </button>
              </div>
            </div>
          </div>
        );
      }
      // ── Branch 2: No existing doc (or replacement queued). The original
      // dashed-border picker stays.
      return (
        <div key={docType}>
          <label className={fieldLabel}>{label}</label>
          <label className="flex items-center gap-3 p-3 rounded-xl border border-dashed border-[#c7d2fe] dark:border-[#312e5f] bg-[#f8f7ff] cursor-pointer hover:border-[#4f46e5] transition-colors">
            <input
              type="file"
              accept={acceptTypes}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  pendingFiles.current.set(docType, file);
                  setForm((f) => ({ ...f }));
                }
              }}
            />
            <div className="p-2 bg-[#eeedff] rounded-lg">
              <UploadIcon className="size-4 text-[#4f46e5]" />
            </div>
            <div className="flex-1 min-w-0">
              {currentFile ? (
                <>
                  <p className="text-sm text-[#202020] truncate">{currentFile.name}</p>
                  {existingDoc && (
                    <p className="text-xs text-amber-600">
                      ຈະຂຽນທັບໄຟລ໌ເກົ່າຕອນບັນທຶກ
                    </p>
                  )}
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-[#4f46e5]">ເລືອກໄຟລ໌</p>
                  <p className="text-xs text-[#94a3b8]">PNG, JPG, PDF (ສູງສຸດ 30MB)</p>
                </>
              )}
            </div>
            {currentFile && (
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  pendingFiles.current.delete(docType);
                  setForm((f) => ({ ...f }));
                }}
                className="p-1 hover:bg-red-50 rounded"
              >
                <XIcon className="size-3.5 text-red-500" />
              </button>
            )}
          </label>
        </div>
      );
    };

    if (step === 0) {
      return (
        <div className="space-y-5">
          {/* ── ໂລໂກ້ບໍລິສັດ — moved to the very top of the form per the
              design. Single-column so the logo previewer can stretch
              wide without being squeezed by the enterprise-cert
              field next to it (which still lives in its original
              position inside the enterprise section below). ── */}
          <div>
            <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3 flex items-center gap-2">
              <BuildingIcon className="size-4 text-[#4f46e5]" />
              ໂລໂກ້ບໍລິສັດ
            </p>
            {renderFileUpload({ docType: "logo", label: "ໄຟລ໌ໂລໂກ້ (PNG, JPG, SVG)" })}
          </div>

          {/* ── ຂໍ້ມູນບໍລິສັດ ──
              Pure company-registration fields. The office address has
              its own dedicated section ທີ່ຢູ່ສຳນັກງານໃຫຍ່ further down
              so this block stays focused on identity + contact only. */}
          <div>
            <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3 flex items-center gap-2">
              <BuildingIcon className="size-4 text-[#4f46e5]" />
              ຂໍ້ມູນບໍລິສັດ
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={fieldLabel}>ຊື່ບໍລິສັດ (ລາວ) *</label>
                <input type="text" value={form.nameLao} onChange={(e) => setForm((f) => ({ ...f, nameLao: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-nameLao`} />
              </div>
              <div>
                <label className={fieldLabel}>ຊື່ບໍລິສັດ (ອັງກິດ)</label>
                <input type="text" value={form.nameEnglish} onChange={(e) => setForm((f) => ({ ...f, nameEnglish: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-nameEnglish`} placeholder="Company name in English" />
              </div>
              <div>
                <label className={fieldLabel}>ເລກທະບຽນວິສາຫະກິດ</label>
                <input type="text" value={form.businessRegNo} onChange={(e) => setForm((f) => ({ ...f, businessRegNo: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-businessRegNo`} placeholder="ເຊັ່ນ: 01-1234567" />
              </div>
              <div>
                <label className={fieldLabel}>ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ (TIN)</label>
                <input type="text" value={form.tin} onChange={(e) => setForm((f) => ({ ...f, tin: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-tin`} />
              </div>
              <div>
                <label className={fieldLabel}>ວັນທີອອກທະບຽນ</label>
                <DatePickerField value={(form as any).businessRegDate || ""} onChange={(v) => setForm((f) => ({ ...f, businessRegDate: v }))} className={fieldInput} testId={`input-${prefix}-businessRegDate`} />
              </div>
              <div>
                <label className={fieldLabel}>ວັນໝົດອາຍຸທະບຽນ</label>
                <DatePickerField value={(form as any).businessRegExpiry || ""} onChange={(v) => setForm((f) => ({ ...f, businessRegExpiry: v }))} className={fieldInput} testId={`input-${prefix}-businessRegExpiry`} />
              </div>
              <div>
                <label className={fieldLabel}>ເບີໂທບໍລິສັດ</label>
                <input type="text" value={String(form.phone)} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-phone`} />
              </div>
              <div>
                <label className={fieldLabel}>ອີເມວບໍລິສັດ</label>
                <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-email`} />
              </div>
              {/* Website is full-width now that the office address moved
                  out — it used to share a row with the office address. */}
              <div className="sm:col-span-2">
                <label className={fieldLabel}>ເວັບໄຊ</label>
                <input type="text" value={form.website} onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-website-step0`} placeholder="https://example.com" />
              </div>
            </div>
            {/* Logo file moved to its own section at the very top.
                Only the enterprise registration cert lives here now. */}
            <div className="mt-4">
              {renderFileUpload({ docType: "enterprise_cert", label: "ໃບທະບຽນວິສາຫະກິດ" })}
            </div>
          </div>

          {/* ── ຂໍ້ມູນເຈົ້າຂອງບໍລິສັດ ── */}
          <div>
            <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3 flex items-center gap-2">
              <UserIcon className="size-4 text-[#059669]" />
              ຂໍ້ມູນເຈົ້າຂອງບໍລິສັດ
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={fieldLabel}>ຊື່ *</label>
                <input type="text" value={form.ownerFirstName} onChange={(e) => setForm((f) => ({ ...f, ownerFirstName: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-ownerFirstName`} />
              </div>
              <div>
                <label className={fieldLabel}>ນາມສະກຸນ *</label>
                <input type="text" value={form.ownerLastName} onChange={(e) => setForm((f) => ({ ...f, ownerLastName: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-ownerLastName`} />
              </div>
              <div>
                <label className={fieldLabel}>ເບີໂທຕິດຕໍ່</label>
                <div className="flex gap-2">
                  <select value={form.ownerPhoneCode} onChange={(e) => setForm((f) => ({ ...f, ownerPhoneCode: e.target.value }))} className={fieldInput + " !w-[120px] shrink-0"}>
                    {PHONE_CODES.map((c) => <option key={c.value} value={c.value}>{c.value}</option>)}
                  </select>
                  <input type="text" value={form.ownerPhone} onChange={(e) => setForm((f) => ({ ...f, ownerPhone: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-ownerPhone`} placeholder="20 XXXX XXXX" />
                </div>
              </div>
              <div>
                <label className={fieldLabel}>ຜູ້ອຳນວຍການ</label>
                <input type="text" value={form.director} onChange={(e) => setForm((f) => ({ ...f, director: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-director`} />
              </div>
              <div className="sm:col-span-2">
                <label className={fieldLabel}>ທີ່ຢູ່ເຈົ້າຂອງ</label>
                <input type="text" value={form.ownerAddress} onChange={(e) => setForm((f) => ({ ...f, ownerAddress: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-ownerAddress`} />
              </div>
            </div>
          </div>

          {/* ── ເອກະສານຢືນຢັນຕົວຕົນ ── */}
          <div>
            <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3 flex items-center gap-2">
              <ShieldIcon className="size-4 text-[#f59e0b]" />
              ເອກະສານຢືນຢັນຕົວຕົນ
            </p>
            <div className="flex gap-3 mb-4">
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, identityType: "id_card" }))}
                className={`flex-1 p-3 rounded-xl border-2 text-sm font-medium transition-all ${form.identityType === "id_card" ? "border-[#4f46e5] bg-[#f8f7ff] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#cbd5e1]"}`}
              >
                ບັດປະຈຳຕົວ
              </button>
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, identityType: "passport" }))}
                className={`flex-1 p-3 rounded-xl border-2 text-sm font-medium transition-all ${form.identityType === "passport" ? "border-[#4f46e5] bg-[#f8f7ff] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#cbd5e1]"}`}
              >
                ໜັງສືຜ່ານແດນ
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={fieldLabel}>{form.identityType === "passport" ? "ເລກທີໜັງສືຜ່ານແດນ" : "ເລກທີບັດປະຈຳຕົວ"}</label>
                <input type="text" value={form.identityNo} onChange={(e) => setForm((f) => ({ ...f, identityNo: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-identityNo`} />
              </div>
              {form.identityType === "passport" && (
                <div>
                  <label className={fieldLabel}>ວັນທີອອກ</label>
                  <DatePickerField value={form.identityIssueDate} onChange={(v) => setForm((f) => ({ ...f, identityIssueDate: v }))} className={fieldInput} testId={`input-${prefix}-identityIssueDate`} />
                </div>
              )}
              <div>
                <label className={fieldLabel}>ວັນທີໝົດອາຍຸ</label>
                <DatePickerField value={form.identityExpiry} onChange={(v) => setForm((f) => ({ ...f, identityExpiry: v }))} className={fieldInput} testId={`input-${prefix}-identityExpiry`} />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              {renderFileUpload({
                docType: "identity_doc",
                label:
                  form.identityType === "passport"
                    ? "ໄຟລ໌ໜັງສືຜ່ານແດນ"
                    : "ໄຟລ໌ບັດປະຈຳຕົວ",
              })}
              {renderFileUpload({
                docType: "identity_photo",
                label: "ຮູບພາບຢືນຢັນຕົວຕົນ",
              })}
            </div>
          </div>

          {/* ── ທີ່ຢູ່ສຳນັກງານໃຫຍ່ ──
              ແຂວງ / ເມືອງ / ບ້ານ are now searchable dropdowns sourced
              from the master-data addresses tab (/master-data?tab=
              provinces). The cascade rules are enforced by AddressPicker:
              picking a province scopes the district list to its
              children; picking a district scopes the village list to
              its children. Legacy free-text values that don't appear
              in master data round-trip as "(legacy)" options so existing
              rows still load cleanly in edit mode.
              The full-text ທີ່ຢູ່ສຳນັກງານ field below stays as the
              canonical value shown on the address card — admins can
              still spell out a long-form address (street, building, etc.) */}
          <div>
            <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3 flex items-center gap-2">
              <MapPinIcon className="size-4 text-[#0ea5e9]" />
              ທີ່ຢູ່ສຳນັກງານໃຫຍ່
            </p>
            <AddressPicker
              province={form.province}
              district={form.district}
              village={form.village}
              onChange={(next) =>
                setForm((f) => {
                  // Auto-fill long-form address from the picker's canonical
                  // string ONLY when the textarea is empty — admins who
                  // typed a street/building name keep their work.
                  const { formatted, ...rest } = next;
                  const nextAddress =
                    !f.address && formatted ? formatted : f.address;
                  return { ...f, ...rest, address: nextAddress };
                })
              }
              labelClassName={fieldLabel}
              testIdPrefix={`input-${prefix}-step0`}
            />
            {/* Long-form address textarea removed — the address is now
                fully expressed by the picker's resolved trio + the
                long-form value auto-fills (form.address still persists
                to DB so existing display surfaces remain compatible). */}
          </div>
        </div>
      );
    }

    // Step 1: Concession & Financial (existing fields)
    return (
      <div className="space-y-5">
        <div>
          <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3 flex items-center gap-2">
            <BuildingIcon className="size-4 text-[#4f46e5]" />
            ຂໍ້ມູນສຳປະທານ
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={fieldLabel}>ຊື່ສຳປະທານ</label>
              <input type="text" value={form.concessionName} onChange={(e) => setForm((f) => ({ ...f, concessionName: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-concessionName`} />
            </div>
            <div>
              <label className={fieldLabel}>ຂັ້ນຕອນ</label>
              <SearchableDropdown
                value={form.stage}
                onChange={(val) => setForm((f) => ({ ...f, stage: val }))}
                options={stageOptions.length > 0 ? stageOptions : [
                  { value: "ສຳຫຼວດ", label: "ສຳຫຼວດ" },
                  { value: "ຊອກຄົ້ນ", label: "ຊອກຄົ້ນ" },
                  { value: "ຂຸດຄົ້ນ", label: "ຂຸດຄົ້ນ" },
                  { value: "ກໍ່ສ້າງ", label: "ກໍ່ສ້າງ" },
                  { value: "ວິພາກ", label: "ວິພາກ" },
                ]}
                data-testid={`select-${prefix}-stage`}
              />
            </div>
            <div>
              <label className={fieldLabel}>ປະເພດວິສາຫະກິດ</label>
              <input type="text" value={form.investCompany} onChange={(e) => setForm((f) => ({ ...f, investCompany: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-investCompany`} placeholder="ເຊັ່ນ: ລາວ-ຈີນ, ພາຍໃນ" />
            </div>
            <div>
              <label className={fieldLabel}>ປະເທດລົງທຶນ</label>
              <input type="text" value={form.investCountry} onChange={(e) => setForm((f) => ({ ...f, investCountry: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-investCountry`} />
            </div>
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3 flex items-center gap-2">
            <MapPinIcon className="size-4 text-[#059669]" />
            ຂໍ້ມູນທີ່ຕັ້ງ
          </p>
          {/* Same cascade as the head-office block in Step 0; state
              is shared (form.province / district / village) so edits
              made here stay in sync if both sections are visited. */}
          <AddressPicker
            province={form.province}
            district={form.district}
            village={form.village}
            onChange={(next) =>
              setForm((f) => {
                const { formatted, ...rest } = next;
                const nextAddress =
                  !f.address && formatted ? formatted : f.address;
                return { ...f, ...rest, address: nextAddress };
              })
            }
            labelClassName={fieldLabel}
            testIdPrefix={`input-${prefix}-step1`}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <div>
              <label className={fieldLabel}>ເນື້ອທີ່ (ha)</label>
              <input
                type="text"
                value={String(form.area)}
                onChange={(e) =>
                  setForm((f) => ({ ...f, area: e.target.value }))
                }
                className={fieldInput}
                data-testid={`input-${prefix}-area`}
              />
            </div>
            <div className="sm:col-span-2">
              <label className={fieldLabel}>ທີ່ຢູ່ສຳນັກງານ</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) =>
                  setForm((f) => ({ ...f, address: e.target.value }))
                }
                className={fieldInput}
                data-testid={`input-${prefix}-address`}
              />
            </div>
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3 flex items-center gap-2">
            <FileTextIcon className="size-4 text-[#f59e0b]" />
            ຂໍ້ມູນການເງິນ ແລະ ສັນຍາ
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={fieldLabel}>ທຶນຈົດທະບຽນ (ກີບ)</label>
              <input type="text" value={form.capitalKip} onChange={(e) => setForm((f) => ({ ...f, capitalKip: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-capitalKip`} />
            </div>
            <div>
              <label className={fieldLabel}>ທຶນຈົດທະບຽນ (ໂດລາ)</label>
              <input type="text" value={form.capitalUsd} onChange={(e) => setForm((f) => ({ ...f, capitalUsd: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-capitalUsd`} />
            </div>
            <div>
              <label className={fieldLabel}>ເລກທີ ໃບອະນຸຍາດ</label>
              <input type="text" value={form.licenseNo} onChange={(e) => setForm((f) => ({ ...f, licenseNo: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-licenseNo`} />
            </div>
            <div>
              <label className={fieldLabel}>ວັນທີອອກໃບອະນຸຍາດ</label>
              <DatePickerField value={form.licenseDate} onChange={(v) => setForm((f) => ({ ...f, licenseDate: v }))} className={fieldInput} testId={`input-${prefix}-licenseDate`} />
            </div>
            <div>
              <label className={fieldLabel}>ວັນທີເຊັນສັນຍາ</label>
              <DatePickerField value={form.contractDate} onChange={(v) => setForm((f) => ({ ...f, contractDate: v }))} className={fieldInput} testId={`input-${prefix}-contractDate`} />
            </div>
            <div>
              <label className={fieldLabel}>ວັນໝົດອາຍຸສັນຍາ</label>
              <DatePickerField value={form.contractExpiry} onChange={(v) => setForm((f) => ({ ...f, contractExpiry: v }))} className={fieldInput} testId={`input-${prefix}-contractExpiry`} />
            </div>
          </div>
        </div>

        <div>
          <p className="text-sm font-semibold text-[#202020] dark:text-white mb-3 flex items-center gap-2">
            <CheckCircleIcon className="size-4 text-[#7c3aed]" />
            ຜູ້ຕິດຕໍ່ ແລະ ແຮ່ທາດ
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={fieldLabel}>ຜູ້ປະສານງານ</label>
              <input type="text" value={form.coordinator} onChange={(e) => setForm((f) => ({ ...f, coordinator: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-coordinator`} />
            </div>
            <div>
              <label className={fieldLabel}>ເບີໂທ 2</label>
              <input type="text" value={String(form.phone2)} onChange={(e) => setForm((f) => ({ ...f, phone2: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-phone2`} />
            </div>
            <div>
              <label className={fieldLabel}>ເວັບໄຊ</label>
              <input type="text" value={form.website} onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))} className={fieldInput} data-testid={`input-${prefix}-website`} />
            </div>
            <div className="sm:col-span-2">
              <label className={fieldLabel}>ຊະນິດແຮ່ທາດ</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {form.minerals.map((m, i) => (
                  <Badge key={i} className="bg-[#eeedff] hover:bg-[#eeedff] text-[#4f46e5] px-2 py-1 rounded-lg text-xs font-normal gap-1">
                    {m}
                    <button type="button" onClick={() => setForm((f) => ({ ...f, minerals: f.minerals.filter((_, idx) => idx !== i) }))} className="ml-0.5">
                      <XIcon className="size-3" />
                    </button>
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <input type="text" value={mineralInput} onChange={(e) => setMineralInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && mineralInput.trim()) { e.preventDefault(); setForm((f) => ({ ...f, minerals: [...f.minerals, mineralInput.trim()] })); setMineralInput(""); } }} placeholder="ພິມຊື່ແຮ່ທາດ ແລ້ວກົດ Enter" className={fieldInput} data-testid={`input-${prefix}-mineral`} />
                <Button type="button" variant="outline" className="h-10 px-3 rounded-xl shrink-0" onClick={() => { if (mineralInput.trim()) { setForm((f) => ({ ...f, minerals: [...f.minerals, mineralInput.trim()] })); setMineralInput(""); } }} data-testid={`button-${prefix}-mineral`}>
                  <PlusIcon className="size-4" />
                </Button>
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className={fieldLabel}>ໝາຍເຫດ</label>
              <textarea value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} rows={2} className={fieldInput + " resize-none py-2"} data-testid={`input-${prefix}-note`} />
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ── Full-page create branch ──────────────────────────────────────────
  // Renders when the URL is /company-management/create. Mirrors the
  // sticky-header pattern used on /resource-calculation/create:
  //   row 1: breadcrumb (Home › Company Data › New Company)
  //   row 2: back arrow + h1 title (left) + Cancel + Save (right)
  // Body reuses CompanyFormFields() — calls it twice with step=0 and
  // step=1 to render both sections in a single scrolling page (the
  // previous modal split them across a 2-step wizard).
  if (isCreateRoute) {
    const handleCancelCreate = () => {
      pendingFiles.current.clear();
      setAddForm({ ...emptyAddForm });
      setFormStep(0);
      navigate("/company-management");
    };
    return (
      <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
        <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
          <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
            <Link to="/company-management">
              <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
                {isLo ? "ໜ້າຫຼັກ" : "Home"}
              </span>
            </Link>
            <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
            <Link to="/company-management">
              <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
                {isLo ? "ຂໍ້ມູນບໍລິສັດ" : "Company Data"}
              </span>
            </Link>
            <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
            <span className="text-[#4f46e5] font-medium">
              {isLo ? "ເພີ່ມບໍລິສັດໃໝ່" : "New Company"}
            </span>
          </nav>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
            <Link to="/company-management">
              <Button
                variant="ghost"
                size="icon"
                className="size-8 rounded-lg bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] dark:bg-[rgba(165,180,252,0.08)] dark:hover:bg-[rgba(165,180,252,0.15)] dark:border-[rgba(165,180,252,0.2)] transition-colors"
                data-testid="button-create-back"
              >
                <ChevronLeftIcon className="size-5 text-[#4f46e5] dark:text-[#a5b4fc]" />
              </Button>
            </Link>
            <h1 className="flex items-center flex-1 min-w-0 font-semibold text-[#202020] text-base sm:text-[24px] leading-[1.334]">
              {isLo ? "ເພີ່ມບໍລິສັດໃໝ່" : "New Company"}
            </h1>
            <div className="flex items-center gap-2 ml-auto shrink-0">
              <button
                type="button"
                onClick={handleCancelCreate}
                className="h-9 px-4 gap-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-sm font-semibold text-[#334155] dark:text-[#cbd5e1] flex items-center justify-center transition-colors"
                data-testid="button-cancel-create"
              >
                <XIcon className="size-4 shrink-0" />
                <span className="hidden sm:inline">ຍົກເລີກ</span>
              </button>
              <button
                type="button"
                onClick={handleSaveAdd}
                disabled={createMutation.isPending}
                className={`h-9 px-4 gap-2 rounded-xl text-white text-sm font-bold flex items-center justify-center transition-opacity ${createMutation.isPending ? "opacity-70 pointer-events-none" : ""}`}
                style={{
                  background:
                    "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
                }}
                data-testid="button-save-create"
              >
                <CheckCircleIcon className="size-4 shrink-0" />
                <span className="hidden sm:inline">
                  {createMutation.isPending ? "ກຳລັງບັນທຶກ..." : "ບັນທຶກບໍລິສັດໃໝ່"}
                </span>
              </button>
            </div>
          </div>
        </div>
        <div className="px-3 sm:px-6 py-6 max-w-[1200px] mx-auto w-full">
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5 sm:p-6 space-y-8">
            {/* Create page renders ONLY step 0 — the fields that match the
                Company Detail page tab=company (enterprise + logo +
                business-reg cert + owner identity). Concession, financial,
                location and mineral fields (the old step 1) live on their
                own tabs and are filled in AFTER the company exists, by
                opening the new record's detail page. This keeps the
                create flow focused and matches the user's request to
                mirror /company-management/:id?tab=company. */}
            {CompanyFormFields({
              form: addForm,
              setForm: setAddForm as any,
              step: 0,
            })}
            <div className="rounded-xl bg-[#f8faff] border border-[#e2e8f0] dark:border-[#2d3348] px-4 py-3 text-xs text-[#64748b] leading-relaxed">
              {isLo
                ? "ຫຼັງຈາກບັນທຶກ, ທ່ານສາມາດເພີ່ມຂໍ້ມູນສຳປະທານ, ການເງິນ, ທີ່ຕັ້ງ, ແຮ່ທາດ ແລະ ເອກະສານອື່ນໆ ໄດ້ໃນແທັບຕ່າງໆ ຂອງໜ້າລາຍລະອຽດບໍລິສັດ."
                : "After saving, you can fill in concession details, financial info, location, minerals, and other documents from the company detail page tabs."}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── /company-management/:id/edit ─────────────────────────────────
  // Full-page edit experience that mirrors /create. Same form fields
  // (CompanyFormFields), same layout chrome (sticky header + breadcrumb
  // + Cancel/Save). When the company hasn't loaded yet (page refresh
  // before the list query resolves) we show a skeleton so the layout
  // doesn't jump.
  if (isEditRoute) {
    const handleCancelEdit = () => {
      pendingFiles.current.clear();
      setFormStep(0);
      setEditingCompany(null);
      navigate("/company-management");
    };
    const headerSubtitle = editingCompany
      ? `${editingCompany.nameLao || ""}${editingCompany.id ? ` · ID: ${editingCompany.id}` : ""}`
      : "";
    return (
      <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
        <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
          <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
            <Link to="/company-management">
              <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
                {isLo ? "ໜ້າຫຼັກ" : "Home"}
              </span>
            </Link>
            <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
            <Link to="/company-management">
              <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
                {isLo ? "ຂໍ້ມູນບໍລິສັດ" : "Company Data"}
              </span>
            </Link>
            <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
            <span className="text-[#4f46e5] font-medium">
              {isLo ? "ແກ້ໄຂບໍລິສັດ" : "Edit Company"}
            </span>
          </nav>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
            <Link to="/company-management">
              <Button
                variant="ghost"
                size="icon"
                className="size-8 rounded-lg bg-[rgba(79,70,229,0.05)] hover:bg-[rgba(79,70,229,0.1)] border border-[rgba(79,70,229,0.15)] dark:bg-[rgba(165,180,252,0.08)] dark:hover:bg-[rgba(165,180,252,0.15)] dark:border-[rgba(165,180,252,0.2)] transition-colors"
                data-testid="button-edit-back"
              >
                <ChevronLeftIcon className="size-5 text-[#4f46e5] dark:text-[#a5b4fc]" />
              </Button>
            </Link>
            <div className="flex flex-col flex-1 min-w-0">
              <h1 className="font-semibold text-[#202020] text-base sm:text-[24px] leading-[1.334]">
                {isLo ? "ແກ້ໄຂບໍລິສັດ" : "Edit Company"}
              </h1>
              {headerSubtitle && (
                <span className="text-xs text-[#64748b] truncate">
                  {headerSubtitle}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 ml-auto shrink-0">
              <button
                type="button"
                onClick={handleCancelEdit}
                className="h-9 px-4 gap-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-sm font-semibold text-[#334155] dark:text-[#cbd5e1] flex items-center justify-center transition-colors"
                data-testid="button-cancel-edit-page"
              >
                <XIcon className="size-4 shrink-0" />
                <span className="hidden sm:inline">{isLo ? "ຍົກເລີກ" : "Cancel"}</span>
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                disabled={updateMutation.isPending || !editingCompany}
                className={`h-9 px-4 gap-2 rounded-xl text-white text-sm font-bold flex items-center justify-center transition-opacity ${updateMutation.isPending ? "opacity-70 pointer-events-none" : ""} ${!editingCompany ? "opacity-50 pointer-events-none" : ""}`}
                style={{
                  background:
                    "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
                }}
                data-testid="button-save-edit-page"
              >
                <CheckCircleIcon className="size-4 shrink-0" />
                <span className="hidden sm:inline">
                  {updateMutation.isPending
                    ? (isLo ? "ກຳລັງບັນທຶກ..." : "Saving...")
                    : (isLo ? "ບັນທຶກການແກ້ໄຂ" : "Save Changes")}
                </span>
              </button>
            </div>
          </div>
        </div>
        <div className="px-3 sm:px-6 py-6 max-w-[1200px] mx-auto w-full">
          <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] p-5 sm:p-6 space-y-8">
            {editingCompany ? (
              <>
                {/* Render BOTH form steps so every input is editable
                    in one scroll. Step 0 = enterprise + owner identity;
                    Step 1 = concession + financial + location + minerals
                    + licenses. The previous modal hid step 1 unless you
                    clicked "Next" — here we surface everything because
                    that's what the user requested. */}
                {CompanyFormFields({
                  form: editForm as any,
                  setForm: setEditForm as any,
                  isEdit: true,
                  step: 0,
                })}
                <div className="border-t border-[#e2e8f0] dark:border-[#2d3348] pt-6">
                  {CompanyFormFields({
                    form: editForm as any,
                    setForm: setEditForm as any,
                    isEdit: true,
                    step: 1,
                  })}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="w-8 h-8 border-[3px] border-[#e2e8f0] dark:border-[#2d3348] border-t-[#4f46e5] rounded-full animate-spin mb-3" />
                <p className="text-sm text-[#64748b]">
                  {isLo ? "ກຳລັງໂຫຼດຂໍ້ມູນບໍລິສັດ..." : "Loading company..."}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-[#f8faff] pt-[64px] dark:bg-[#0f111a]">
      <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b] ">
          <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
            {isLo ? "ໜ້າຫຼັກ" : "Home"}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {isLo ? "ຂໍ້ມູນບໍລິສັດ" : "Company Data"}
          </span>
        </nav>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <h1 className=" font-bold text-[#1e293b] dark:text-white text-2xl leading-tight">
                {isLo ? "ຂໍ້ມູນບໍລິສັດ" : "Company Data"}
              </h1>
              <Badge
                className="bg-[#eeedff] hover:bg-[#eeedff] text-[#4f46e5] px-3 py-1 rounded-full  text-xs font-normal"
                data-testid="badge-total-companies"
              >
                {isLo ? "ລາຍຊື່ວິສາຫະກິດ" : "Enterprise List"}
              </Badge>
            </div>
            <p className="text-sm text-[#64748b] mt-0.5 ">
              {isLo
                ? "ຄຸ້ມຄອງ ແລະ ຕິດຕາມຂໍ້ມູນບໍລິສັດຂຸດຄົ້ນ ເຊັ່ນ: ທະບຽນວິສາຫະກິດ, ໃບອະນຸຍາດ, ສັນຍາ ແລະ ເອກະສານຕ່າງໆ ທີ່ກ່ຽວຂ້ອງ"
                : "Manage and track mining company data — business registration, licenses, contracts, and related documents"}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={handleImportCSV}
              data-testid="input-import-file"
            />
            <div className="relative" ref={aiRef}>
              <button
                data-testid="button-ai-company-check"
                onClick={() => setAiOpen((v) => !v)}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm  transition-colors ${aiOpen ? "border-[#7c3aed] bg-[#f5f3ff] dark:bg-[#2d1b69]/40 text-[#7c3aed]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] dark:hover:bg-[#2d1b69]/30 text-[#1e293b] dark:text-white"}`}
              >
                <BrainCircuitIcon className="w-4 h-4 text-[#7c3aed]" />
                <span>AI ກວດສອບ</span>
                <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 ">
                  {formatNumber(companyAiAlertCount)}
                </span>
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${aiOpen ? "rotate-180" : ""}`}
                />
              </button>
              <AnchoredDropdown
                open={aiOpen}
                anchorRef={aiRef}
                onClose={() => setAiOpen(false)}
                align="right"
                width={420}
              >
                <div className="w-[420px] max-w-[92vw] bg-gradient-to-br from-[#eef2ff] via-white to-[#f5f3ff] dark:from-[#1a1d2e] dark:via-[#1a1d2e] dark:to-[#1e1b3a] border border-[#c7d2fe] dark:border-[#3730a3] rounded-xl shadow-2xl overflow-hidden">
                  <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#e0e7ff] dark:border-[#2d3358]">
                    <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] rounded-lg">
                      <BrainCircuitIcon className="w-4 h-4 text-white" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-sm text-[#4f46e5] dark:text-[#a5b4fc] ">
                        AI ກວດສອບຂໍ້ມູນບໍລິສັດ
                      </p>
                      <p className="text-[10px] text-[#94a3b8] ">
                        ສະຫຼຸບຂໍ້ມູນທີ່ຕ້ອງຕິດຕາມຈາກຊຸດຂໍ້ມູນປັດຈຸບັນ
                      </p>
                    </div>
                    <span className="px-2 py-0.5 bg-[#dc2626]/10 rounded-full text-[10px] font-bold text-[#dc2626] ">
                      {formatNumber(companyAiAlertCount)} ແຈ້ງເຕືອນ
                    </span>
                  </div>
                  <div className="p-3 space-y-2">
                    {companyAiInsights.map((item, i) => {
                      const colors = {
                        negative: {
                          bg: "bg-[#fef2f2] dark:bg-[#2a0a0a]",
                          text: "text-[#dc2626]",
                          badge: "bg-[#fee2e2] dark:bg-[#450a0a]",
                        },
                        warning: {
                          bg: "bg-[#fffbeb] dark:bg-[#2a1f04]",
                          text: "text-[#f59e0b]",
                          badge: "bg-[#fef3c7] dark:bg-[#451a03]",
                        },
                        positive: {
                          bg: "bg-[#f0fdf4] dark:bg-[#0a2615]",
                          text: "text-[#16a34a]",
                          badge: "bg-[#dcfce7] dark:bg-[#14532d]",
                        },
                        info: {
                          bg: "bg-[#eff6ff] dark:bg-[#0c1e3b]",
                          text: "text-[#2563eb]",
                          badge: "bg-[#dbeafe] dark:bg-[#1e3a5f]",
                        },
                      };
                      const c = colors[item.type];
                      const IIcon = item.icon;
                      return (
                        <div
                          key={i}
                          className={`flex items-start gap-3 p-3 rounded-lg ${c.bg}`}
                        >
                          <IIcon
                            className={`w-4 h-4 mt-0.5 flex-shrink-0 ${c.text}`}
                          />
                          <div className="flex-1 min-w-0">
                            <p
                              className={`text-[11px] font-semibold ${c.text}  mb-0.5`}
                            >
                              {item.title}
                            </p>
                            <p className="text-xs text-[#475569] dark:text-[#94a3b8] leading-relaxed ">
                              {item.detail}
                            </p>
                          </div>
                          <span
                            className={`flex-shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold ${c.text} ${c.badge} `}
                          >
                            {item.metric}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </AnchoredDropdown>
            </div>
            <button
              data-testid="button-add-company"
              onClick={() => {
                setAiOpen(false);
                // Reset the add form state then route to the full-page
                // create view. (Replaces the old in-place modal trigger.)
                pendingFiles.current.clear();
                setAddForm({ ...emptyAddForm });
                setMineralInput("");
                setFormStep(0);
                navigate("/company-management/create");
              }}
              className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] active:bg-[#3730a3] text-white text-sm font-semibold  transition-colors shadow-sm"
            >
              <PlusIcon className="w-4 h-4" />
              <span>ເພີ່ມບໍລິສັດໃໝ່</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-3 p-3 sm:p-6">
        {/* ── Smart KPI Cards ── */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3 w-full">
          {kpiCards.map((card) => {
            const CardIcon = card.Icon;
            return (
              <div
                key={card.id}
                className="rounded-2xl border p-4 overflow-hidden"
                style={{
                  backgroundColor: card.accentColor + "14",
                  borderColor: card.highlight
                    ? card.accentColor
                    : card.accentColor + "40",
                  ...(card.highlight
                    ? { boxShadow: `0 0 0 2px ${card.accentColor}55` }
                    : {}),
                }}
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between mb-2">
                  <span className="text-xs font-medium text-[#475569] dark:text-[#cbd5e1] leading-tight">
                    {card.label}
                  </span>
                  <span
                    className="flex items-center justify-center rounded-lg size-8 shrink-0"
                    style={{ backgroundColor: card.accentColor + "26" }}
                  >
                    <CardIcon
                      className="size-4"
                      style={{ color: card.accentColor }}
                    />
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5">
                  <span
                    className="font-extrabold text-3xl leading-none tabular-nums"
                    style={{ color: card.accentColor }}
                  >
                    {card.value.toLocaleString()}
                  </span>
                  <span className="text-[10px] text-[#94a3b8]">{card.sub}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* ── Concession Companies (Database, with full CRUD) ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] w-full overflow-hidden">
          <div className="px-3 sm:px-6 py-4">
            {bulkSel.count > 0 ? (
              <BulkActionBar
                count={bulkSel.count}
                itemLabelLao="ບໍລິສັດ"
                itemLabelEn="companies"
                onCancel={() => bulkSel.clear()}
                onMarkRead={handleBulkMarkRead}
                onDownload={handleBulkDownload}
                onDelete={() => setShowBulkDeleteConfirm(true)}
                busyDelete={bulkDeleteBusy}
              />
            ) : (
              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
                <div className="flex items-center gap-2 flex-wrap flex-1">
                  <div className="relative flex-1 min-w-[240px] max-w-md">
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setCurrentPage(1);
                      }}
                      placeholder={isLo ? "ຄົ້ນຫາຊື່ບໍລິສັດ, ທະບຽນວິສາຫະກິດ, TIN, ແຮ່ທາດ..." : "Search company, business reg, TIN, mineral..."}
                      className="w-full h-10 pl-10 pr-3 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348]  text-sm text-[#202020] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"
                      data-testid="input-search-company"
                    />
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-5 text-[#94a3b8]" />
                  </div>
                  {/* ── Filter trigger — toggles the inline filter row
                      that expands BELOW the toolbar (see the panel
                      after this flex container). Count badge shows
                      how many filters are active so the collapsed
                      state still signals "you have filters on". */}
                  {(() => {
                    const activeCount =
                      (stageFilter !== "all" ? 1 : 0) +
                      (typeFilter !== "all" ? 1 : 0) +
                      (onlyIncomplete ? 1 : 0);
                    return (
                      <button
                        type="button"
                        onClick={() => setShowFilters((v) => !v)}
                        className={`inline-flex items-center gap-1 h-10 pl-2 pr-1.5 rounded-lg border text-sm transition-colors shrink-0 w-auto ${
                          activeCount > 0 || showFilters
                            ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] text-[#4f46e5]"
                            : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                        }`}
                        data-testid="btn-filters"
                        title={isLo ? "ຕົວກອງ" : "Filters"}
                      >
                        <FilterIcon className="size-4 shrink-0" />
                        <span className="hidden sm:inline whitespace-nowrap">
                          {isLo ? "ຕົວກອງ" : "Filters"}
                        </span>
                        {activeCount > 0 && (
                          <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] rounded-full bg-[#4f46e5] text-white text-[10px] font-bold px-1">
                            {activeCount}
                          </span>
                        )}
                        <ChevronDownIcon
                          className={`size-3 transition-transform duration-200 ${
                            showFilters ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                    );
                  })()}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative" ref={columnSettingsRef}>
                    <Button
                      variant="outline"
                      className="h-9 gap-2 px-3 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-[#e2e8f0] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs"
                      onClick={() => setShowColumnSettings((prev) => !prev)}
                      data-testid="button-column-settings"
                    >
                      <SlidersHorizontalIcon className="size-4 text-[#4f46e5]" />
                      <span className=" hidden sm:inline">ຕັ້ງຄ່າຖັນ</span>
                    </Button>
                    <AnchoredDropdown
                      open={showColumnSettings}
                      anchorRef={columnSettingsRef}
                      onClose={() => setShowColumnSettings(false)}
                      align="right"
                      width={256}
                    >
                      <div
                        className="w-64 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg py-2"
                        data-testid="dropdown-column-settings"
                      >
                        <div className="px-4 py-2 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className=" text-sm font-semibold text-[#202020] dark:text-[#e2e8f0]">
                                ຕັ້ງຄ່າການສະແດງຖັນ
                              </p>
                              <p className=" text-[11px] text-[#94a3b8] mt-0.5">
                                ເປີດ/ປິດ ຖັນທີ່ຕ້ອງການສະແດງ
                              </p>
                            </div>
                            <button
                              className=" text-[11px] text-[#4f46e5] hover:underline whitespace-nowrap"
                              onClick={() => {
                                const toggleable = ALL_COLUMNS.filter(
                                  (c) => !c.alwaysVisible,
                                );
                                const allOn = toggleable.every((c) =>
                                  isColVisible(c.key),
                                );
                                const next = { ...columnVisibility };
                                toggleable.forEach((c) => {
                                  next[c.key] = !allOn;
                                });
                                localStorage.setItem( // allowed: usePreference fast-paint cache — col_vis for companies table
                                  COLUMN_SETTINGS_KEY,
                                  JSON.stringify(next),
                                );
                                setColumnVisibility(next);
                              }}
                              data-testid="button-toggle-all-columns"
                            >
                              {ALL_COLUMNS.filter((c) => !c.alwaysVisible).every(
                                (c) => isColVisible(c.key),
                              )
                                ? "ປິດທັງໝົດ"
                                : "ເປີດທັງໝົດ"}
                            </button>
                          </div>
                        </div>
                        <div className="max-h-[320px] overflow-y-auto py-1">
                          {ALL_COLUMNS.filter((c) => !c.alwaysVisible).map(
                            (col) => (
                              <button
                                key={col.key}
                                className="flex items-center justify-between w-full px-4 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                                onClick={() => toggleColumn(col.key)}
                                data-testid={`toggle-column-${col.key}`}
                              >
                                <span className=" text-sm text-[#202020] dark:text-[#e2e8f0]">
                                  {col.label}
                                </span>
                                <div
                                  className={`w-9 h-5 rounded-full flex items-center px-0.5 transition-colors ${isColVisible(col.key) ? "bg-[#4f46e5]" : "bg-[#cbd5e1]"}`}
                                >
                                  <div
                                    className={`w-4 h-4 bg-white dark:bg-[#1a1d2e] rounded-full transition-transform ${isColVisible(col.key) ? "translate-x-4" : "translate-x-0"}`}
                                  />
                                </div>
                              </button>
                            ),
                          )}
                        </div>
                      </div>
                    </AnchoredDropdown>
                  </div>
                  <button
                    onClick={() => exportCsv(false)}
                    className="flex items-center gap-2 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-[#e2e8f0] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:border-[#cbd5e1] text-xs transition-colors"
                    data-testid="button-download-csv"
                  >
                    <DownloadIcon className="size-4 text-[#4f46e5]" />
                    <span>ດາວໂຫຼດ</span>
                  </button>
                </div>
              </div>
            )}
            {/* ── Inline filter row — expands below the toolbar when the
                Filter button is toggled on. Uses the grid-template-rows
                0fr↔1fr trick + opacity + overflow-hidden on the inner
                wrapper for a smooth bidirectional expand/collapse
                without measuring height in JS. The outer grid stays
                mounted (so collapse animates) but is hidden when a
                bulk selection is active. */}
            <div
              className={`grid transition-all duration-300 ease-out ${
                showFilters && bulkSel.count === 0
                  ? "grid-rows-[1fr] opacity-100 mt-3"
                  : "grid-rows-[0fr] opacity-0 mt-0"
              }`}
              aria-hidden={!showFilters || bulkSel.count > 0}
            >
              <div className="overflow-hidden">
                <div className="flex flex-wrap items-center gap-2">
                  {/* Status filter now derives operating state from payment
                      movement across customs/tax/royalty/fees/concession/fines.
                      `stageFilter` keeps the old state variable name to avoid
                      widening unrelated table/filter code. */}
                  <div className="w-[220px]">
                    <SearchableDropdown
                      value={stageFilter}
                      onChange={(val) => {
                        setStageFilter(val);
                        setCurrentPage(1);
                      }}
                      options={[
                        { value: "all", label: "ສະຖານະທັງໝົດ" },
                        { value: "active", label: "ດຳເນີນງານ" },
                        { value: "no_activity", label: "ບໍ່ມີການເຄື່ອນໄຫວ" },
                        { value: "missing_tin", label: "ບໍ່ມີ TIN" },
                        { value: "unknown", label: "ກຳລັງກວດສອບ" },
                      ]}
                      data-testid="select-status-filter"
                    />
                  </div>
                  <div className="w-[220px]">
                    <SearchableDropdown
                      value={typeFilter}
                      onChange={(val) => {
                        setTypeFilter(val);
                        setCurrentPage(1);
                      }}
                      options={[
                        { value: "all", label: "ປະເພດການລົງທຶນທັງໝົດ" },
                        { value: "LA", label: "🇱🇦 ລາວ (LA)" },
                        { value: "CN", label: "🇨🇳 ຈີນ (CN)" },
                        { value: "VN", label: "🇻🇳 ຫວຽດນາມ (VN)" },
                        { value: "OTHER", label: "ອື່ນໆ (Other)" },
                      ]}
                      data-testid="select-type-filter"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOnlyIncomplete((v) => !v);
                      setCurrentPage(1);
                    }}
                    className={`flex items-center gap-1.5 h-10 px-3 rounded-lg border text-sm transition-colors shrink-0 ${
                      onlyIncomplete
                        ? "border-[#fdba74] bg-[#fff7ed] text-[#c2410c]"
                        : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                    }`}
                    data-testid="btn-filter-incomplete"
                    title={
                      isLo
                        ? "ສະແດງສະເພາະ ບໍລິສັດທີ່ບໍ່ມີ TIN"
                        : "Show only companies without TIN"
                    }
                  >
                    <ShieldAlertIcon className="size-4 shrink-0" />
                    <span>{isLo ? "ບໍ່ມີ TIN" : "No TIN"}</span>
                  </button>
                  {/* Clear-all link, only when ≥1 filter is on */}
                  {(stageFilter !== "all" ||
                    typeFilter !== "all" ||
                    onlyIncomplete) && (
                    <button
                      type="button"
                      onClick={() => {
                        setStageFilter("all");
                        setTypeFilter("all");
                        setOnlyIncomplete(false);
                        setCurrentPage(1);
                      }}
                      className="h-10 px-3 text-xs text-[#dc2626] hover:underline font-medium shrink-0"
                    >
                      {isLo ? "ລ້າງທັງໝົດ" : "Clear all"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {isLoading && (
            <div className="flex items-center justify-center py-12 gap-3">
              <div className="w-5 h-5 border-2 border-[#4f46e5]/30 border-t-[#4f46e5] rounded-full animate-spin" />
              <span className="text-sm text-[#94a3b8]">ກຳລັງໂຫຼດຂໍ້ມູນ...</span>
            </div>
          )}
          {!isLoading && companiesError && (
            <div className="flex flex-col items-center justify-center py-16 text-[#dc2626]">
              <SearchIcon className="size-10 mb-3 opacity-30" />
              <p className="text-sm">ໂຫຼດຂໍ້ມູນບໍລິສັດບໍ່ສຳເລັດ ກະລຸນາໂຫຼດໜ້ານີ້ຄືນໃໝ່ ຫຼື ອອກຈາກລະບົບແລ້ວເຂົ້າສູ່ລະບົບໃໝ່</p>
            </div>
          )}
          {!isLoading && !companiesError && paginatedData.length === 0 && (
            <div className="flex flex-col items-center justify-center py-16 text-[#94a3b8]">
              <SearchIcon className="size-10 mb-3 opacity-30" />
              <p className="text-sm">ບໍ່ພົບຂໍ້ມູນບໍລິສັດ</p>
            </div>
          )}
          <div className={`hidden md:block w-full overflow-x-auto ${isLoading ? "!hidden" : ""}`}>
            <table className="w-full" style={{ minWidth: "600px" }} data-summary-ignore="true">
              <thead>
                <tr className="border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] divide-x divide-[#e2e8f0]">
                  <th className="px-3 py-3 text-left" style={{ width: "40px" }}>
                    <BulkCheckbox
                      checked={allVisibleSelected}
                      indeterminate={someVisibleSelected}
                      onChange={(checked) => {
                        if (checked) bulkSel.selectMany(paginatedIds);
                        else bulkSel.deselectMany(paginatedIds);
                      }}
                      ariaLabel="Select all visible companies"
                    />
                  </th>
                  <th className="px-3 py-3 text-left" style={{ width: "40px" }}>
                    <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                      ລຳດັບ
                    </span>
                  </th>
                  <th
                    className="px-3 py-3 text-left whitespace-nowrap"
                    style={{ width: "180px" }}
                  >
                    <span className=" font-semibold text-xs text-[#374151] whitespace-nowrap">
                      {isLo ? "ເລກປະຈຳຕົວຜູ້ເສຍພາສີ (TIN)" : "Tax ID (TIN)"}
                    </span>
                  </th>
                  <th className="px-3 py-3 text-left">
                    <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                      {isLo ? "ຊື່ບໍລິສັດ" : "Company"}
                    </span>
                  </th>
                  {isColVisible("businessRegNo") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "150px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        {isLo ? "ເລກທະບຽນວິສາຫະກິດ" : "Business Reg. No."}
                      </span>
                    </th>
                  )}
                  {isColVisible("phone") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "120px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        {isLo ? "ເບີໂທລະສັບ" : "Phone"}
                      </span>
                    </th>
                  )}
                  {isColVisible("address") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "200px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        {isLo ? "ທີ່ຢູ່ ສຳນັກງານ" : "Office Address"}
                      </span>
                    </th>
                  )}
                  {isColVisible("projectCount") && (
                    <th
                      className="px-3 py-3 text-center"
                      style={{ width: "110px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        {isLo ? "ຈຳນວນໂຄງການ" : "Projects"}
                      </span>
                    </th>
                  )}
                  {isColVisible("director") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "150px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        {isLo ? "ຜູ້ອຳນວຍການ" : "Director"}
                      </span>
                    </th>
                  )}
                  {isColVisible("email") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "180px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        {isLo ? "ອີເມວ" : "Email"}
                      </span>
                    </th>
                  )}
                  {isColVisible("coordinator") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "150px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        {isLo ? "ຜູ້ປະສານງານ" : "Coordinator"}
                      </span>
                    </th>
                  )}
                  {isColVisible("phone2") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "120px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        {isLo ? "ເບີໂທ 2" : "Phone 2"}
                      </span>
                    </th>
                  )}
                  {isColVisible("website") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "180px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        {isLo ? "ເວັບໄຊ" : "Website"}
                      </span>
                    </th>
                  )}
                  {isColVisible("capital") && (
                    <th
                      className="px-3 py-3 text-right"
                      style={{ width: "140px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        {isLo ? "ທຶນຈົດທະບຽນ (ກີບ)" : "Capital (LAK)"}
                      </span>
                    </th>
                  )}
                  {isColVisible("capitalUsd") && (
                    <th
                      className="px-3 py-3 text-right"
                      style={{ width: "140px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        {isLo ? "ທຶນຈົດທະບຽນ (USD)" : "Capital (USD)"}
                      </span>
                    </th>
                  )}
                  {isColVisible("province") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "120px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ແຂວງ
                      </span>
                    </th>
                  )}
                  {isColVisible("district") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "120px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ເມືອງ
                      </span>
                    </th>
                  )}
                  {isColVisible("village") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "120px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ບ້ານ
                      </span>
                    </th>
                  )}
                  {isColVisible("concessionName") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "180px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ຊື່ສຳປະທານ
                      </span>
                    </th>
                  )}
                  {isColVisible("minerals") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "150px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ຊະນິດແຮ່
                      </span>
                    </th>
                  )}
                  {isColVisible("stage") && (
                    <th
                      className="px-3 py-3 text-center"
                      style={{ width: "100px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ຂັ້ນຕອນ
                      </span>
                    </th>
                  )}
                  {isColVisible("area") && (
                    <th
                      className="px-3 py-3 text-right"
                      style={{ width: "100px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ເນື້ອທີ່ (ha)
                      </span>
                    </th>
                  )}
                  {isColVisible("licenseNo") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "140px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ເລກທີໃບອະນຸຍາດ
                      </span>
                    </th>
                  )}
                  {isColVisible("licenseDate") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "130px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ວັນທີອອກໃບອະນຸຍາດ
                      </span>
                    </th>
                  )}
                  {isColVisible("contractDate") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "130px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ວັນທີສັນຍາ
                      </span>
                    </th>
                  )}
                  {isColVisible("contractExpiry") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "130px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ວັນໝົດສັນຍາ
                      </span>
                    </th>
                  )}
                  {isColVisible("latitude") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "110px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ລະຕິຈູດ
                      </span>
                    </th>
                  )}
                  {isColVisible("longitude") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "110px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ລົງຈິຈູດ
                      </span>
                    </th>
                  )}
                  {isColVisible("mineralCount") && (
                    <th
                      className="px-3 py-3 text-center"
                      style={{ width: "80px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ຈຳນວນແຮ່
                      </span>
                    </th>
                  )}
                  {isColVisible("evaluation") && (
                    <th
                      className="px-3 py-3 text-center"
                      style={{ width: "70px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ປະເມີນ
                      </span>
                    </th>
                  )}
                  {isColVisible("note") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ width: "200px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ໝາຍເຫດ
                      </span>
                    </th>
                  )}
                  {isColVisible("status") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ minWidth: "180px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        {isLo ? "ສະຖານະຂອງບໍລິສັດ" : "Company Status"}
                      </span>
                    </th>
                  )}
                  {isColVisible("busnStatus") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ minWidth: "140px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ສະຖານະທຸລະກິດ (API)
                      </span>
                    </th>
                  )}
                  {isColVisible("taxRegDate") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ minWidth: "140px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ວັນທີຈົດທະບຽນອາກອນ
                      </span>
                    </th>
                  )}
                  {isColVisible("taxTotalPaid") && (
                    <th
                      className="px-3 py-3 text-right"
                      style={{ minWidth: "160px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ຍອດຊຳລະ (LAK)
                      </span>
                    </th>
                  )}
                  {isColVisible("taxLatestPayment") && (
                    <th
                      className="px-3 py-3 text-center"
                      style={{ minWidth: "120px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        ຊຳລະຫຼ້າສຸດ
                      </span>
                    </th>
                  )}
                  {isColVisible("lastUpdated") && (
                    <th
                      className="px-3 py-3 text-left"
                      style={{ minWidth: "150px" }}
                    >
                      <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                        {isLo ? "ອັບເດດລ່າສຸດ" : "Last Updated"}
                      </span>
                    </th>
                  )}
                  {/* Action column is pinned to the right edge so it
                      remains visible while the user scrolls the table
                      horizontally. The thead variant uses an explicit
                      bg-[#f8fafc] dark:bg-[#0f111a] (matching the row above) and a left
                      shadow that draws a 1px divider against scrolled
                      content. z-20 keeps it above sticky bodies (z-10). */}
                  <th
                    className="sticky right-0 z-20 bg-[#f8fafc] dark:bg-[#0f111a] px-3 py-3 text-center shadow-[inset_1px_0_0_0_#e2e8f0]"
                    style={{ width: "100px" }}
                  >
                    <span className="whitespace-nowrap font-semibold text-xs text-[#374151]">
                      {isLo ? "ຈັດການ" : "Action"}
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedData.map((row, index) => {
                  const isMaster = (row as any)._source === "master";
                  const isUnreadCompany = !companiesReadStatus.isRead(row.id);
                  const isRowSelected = bulkSel.isSelected(row.id);
                  // Highlight rows with incomplete data (missing TIN) so
                  // officers can spot and fix them at a glance.
                  const isMissingTin = !row.tin || row.tin.trim() === "";
                  return (
                    <tr
                      key={row.id}
                      className={`border-t border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0] transition-colors cursor-pointer ${isRowSelected
                          ? "bg-[#eef2ff] hover:bg-[#e0e7ff]"
                          : isMissingTin
                            ? "bg-[#fef9c3] hover:bg-[#fef08a]"
                            : isUnreadCompany
                              ? "bg-[#fffbeb] hover:bg-[#fef3c7]"
                              : `hover:bg-[#f8faff] ${isMaster ? "bg-[#fafffe]" : "bg-white dark:bg-[#1a1d2e]"}`
                        }`}
                      data-testid={`row-company-${row.id}`}
                      onClick={() => {
                        if (isUnreadCompany) companiesReadStatus.markRead(row.id);
                        navigate(
                          isMaster
                            ? `/company-management/${row.tin}`
                            : `/company-management/${row.id}`,
                        );
                      }}
                    >
                      <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                        <BulkCheckbox
                          checked={isRowSelected}
                          onChange={() => bulkSel.toggle(row.id)}
                          ariaLabel={`Select ${row.nameLao}`}
                        />
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          {isUnreadCompany && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#ef4444] text-white text-[9px] font-bold leading-none">
                              NEW
                            </span>
                          )}
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {(currentPage - 1) * pageSize + index + 1}
                          </span>
                        </div>
                      </td>
                      <td
                        className="px-3 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* TIN cell — read-only on the list per user request.
                            Inline edit (pencil + input) was removed; users
                            should edit TIN from the company detail / edit
                            modal so the change goes through the full
                            audit-logged form path. */}
                        {isMaster ? (
                          <span className="text-xs font-mono text-[#0d9488] dark:text-[#5eead4] font-bold">
                            {row.tin}
                          </span>
                        ) : row.tin ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-mono text-[#202020] dark:text-[#e2e8f0]">
                              {row.tin}
                            </span>
                            {row.tin && masterByTin.has(row.tin) && (
                              <span
                                className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#f0fdfa] text-[#0d9488] border border-[#99f6e4]"
                                title="ຈຳນວນ filings ໃນ Master Data"
                              >
                                {masterByTin.get(row.tin)!.filing_count} filings
                              </span>
                            )}
                          </div>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 bg-red-50 border border-red-200 text-red-600 rounded px-1.5 py-0.5 text-[10px] font-semibold"
                            title="ບໍ່ມີ TIN — ແກ້ໄຂຜ່ານປຸ່ມ Edit ຂອງແຖວ"
                          >
                            <AlertTriangleIcon className="size-3" /> ⚠️ ບໍ່ມີ
                            TIN
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <CompanyAvatar
                            src={row.logoUrl}
                            name={row.nameLao}
                            size={32}
                          />
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className=" text-xs text-[#202020] dark:text-[#e2e8f0] font-medium leading-tight truncate max-w-[230px]">
                                {row.nameLao}
                              </span>
                              {isMaster && (
                                <span className="shrink-0 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#f0fdfa] text-[#0d9488] border border-[#99f6e4]">
                                  ພາສີ
                                </span>
                              )}
                            </div>
                            {/* English name sub-line — rendered directly
                                under the Lao name when one exists. Slightly
                                lighter weight + smaller leading so it reads
                                as secondary metadata rather than competing
                                with the primary Lao name. Falls through
                                gracefully (renders nothing) when empty.
                                Business registration number sub-line was
                                removed from this cell — the dedicated
                                ເລກທະບຽນວິສາຫະກິດ column carries it now. */}
                            {row.nameEnglish && (
                              <span
                                className="text-[11px] text-[#64748b] dark:text-[#94a3b8] leading-tight truncate max-w-[230px] mt-0.5"
                                title={row.nameEnglish}
                              >
                                {row.nameEnglish}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      {isColVisible("businessRegNo") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0] font-mono">
                            {row.businessRegNo || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("phone") && (
                        <td className="px-3 py-3">
                          {/* Phone-only cell. The address sub-line that
                              used to live here was removed because there's
                              a dedicated "ທີ່ຢູ່ ສຳນັກງານ" column right
                              after this one, so the duplication was just
                              cluttering the row. */}
                          <span className="text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {row.phone || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("address") && (
                        <td className="px-3 py-3">
                          {(() => {
                            // Office address — prefer the composed
                            // village / district / province trio from the
                            // company DB row, only including fields that
                            // are actually populated (whitespace/null
                            // ignored). Falls back to the legacy free-text
                            // `address` column when none of the three are
                            // set.
                            const clean = (v: unknown) =>
                              typeof v === "string" ? v.trim() : "";
                            const parts = [
                              clean(row.village),
                              clean(row.district),
                              clean(row.province),
                            ].filter((s) => s.length > 0);
                            const composed = parts.join(", ");
                            const fallback = clean(row.address);
                            const text = composed || fallback || "—";
                            return (
                              <span
                                className="text-xs text-[#202020] dark:text-[#e2e8f0] truncate block max-w-[200px]"
                                title={text}
                              >
                                {text}
                              </span>
                            );
                          })()}
                        </td>
                      )}
                      {isColVisible("projectCount") && (
                        <td
                          className="px-3 py-3 text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            onClick={() =>
                              window.open(
                                `/concession-project?company=${encodeURIComponent(row.nameLao)}`,
                                "_blank",
                              )
                            }
                            className="inline-flex items-center justify-center bg-[#eeedff] hover:bg-[#ddd6fe] text-[#4f46e5]  text-xs font-semibold rounded-full min-w-[24px] h-6 px-2 transition-colors cursor-pointer"
                            title={`ເປີດໂຄງການຂອງ ${row.nameLao}`}
                            data-testid={`btn-project-count-${row.id}`}
                          >
                            {formatNumber(row.tin ? (projectCounts[row.tin] ?? 0) : 0, { fallback: "0" })}
                          </button>
                        </td>
                      )}
                      {isColVisible("director") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {row.director || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("email") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#4f46e5]">
                            {row.email || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("coordinator") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {row.coordinator || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("phone2") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {row.phone2 || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("website") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#4f46e5] truncate block max-w-[180px]">
                            {row.website || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("capital") && (
                        <td className="px-3 py-3 text-right">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {formatNumber(row.capitalKip)}
                          </span>
                        </td>
                      )}
                      {isColVisible("capitalUsd") && (
                        <td className="px-3 py-3 text-right">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {formatNumber(row.capitalUsd)}
                          </span>
                        </td>
                      )}
                      {isColVisible("province") && (
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-1">
                            <MapPinIcon className="size-3 text-[#94a3b8] shrink-0" />
                            <span className=" text-xs text-[#202020] dark:text-[#e2e8f0] truncate">
                              {row.province || "—"}
                            </span>
                          </div>
                        </td>
                      )}
                      {isColVisible("district") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {row.district || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("village") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {row.village || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("concessionName") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0] truncate block max-w-[180px]">
                            {row.concessionName || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("minerals") && (
                        <td className="px-3 py-3">
                          <div className="flex flex-wrap gap-1 max-w-[150px]">
                            {row.minerals.length > 0 ? (
                              row.minerals.slice(0, 3).map((m, i) => (
                                <Badge
                                  key={i}
                                  className="bg-[#f1f5f9] hover:bg-[#f1f5f9] text-[#475569] px-1.5 py-0 rounded text-[10px] font-normal whitespace-nowrap"
                                >
                                  {m}
                                </Badge>
                              ))
                            ) : (
                              <span className="text-xs text-[#94a3b8]">—</span>
                            )}
                            {row.minerals.length > 3 && (
                              <Badge className="bg-[#eeedff] hover:bg-[#eeedff] text-[#4f46e5] px-1.5 py-0 rounded text-[10px] font-normal">
                                +{row.minerals.length - 3}
                              </Badge>
                            )}
                          </div>
                        </td>
                      )}
                      {isColVisible("stage") && (
                        <td className="px-3 py-3 text-center">
                          {getStatusBadge(row)}
                        </td>
                      )}
                      {isColVisible("area") && (
                        <td className="px-3 py-3 text-right">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {row.area
                              ? parseAreaNumber(row.area).toLocaleString("en-US")
                              : "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("licenseNo") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0] font-mono">
                            {row.licenseNo || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("licenseDate") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {row.licenseDate || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("contractDate") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {row.contractDate || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("contractExpiry") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {row.contractExpiry || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("latitude") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0] font-mono">
                            {row.latitude || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("longitude") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0] font-mono">
                            {row.longitude || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("mineralCount") && (
                        <td className="px-3 py-3 text-center">
                          <span className=" text-xs text-[#4f46e5] font-semibold">
                            {row.minerals.length}
                          </span>
                        </td>
                      )}
                      {isColVisible("evaluation") && (
                        <td className="px-3 py-3 text-center">
                          {getEvalBadge(row.evaluation)}
                        </td>
                      )}
                      {isColVisible("note") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#64748b] truncate block max-w-[200px]">
                            {row.note || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("status") && (
                        <td className="px-3 py-3">
                          {(() => {
                            const activity = resolveCompanyActivityStatus(
                              row,
                              activityStatusMap,
                              activityStatusUnavailable,
                            );
                            const meta = getCompanyActivityBadgeMeta(
                              activity.activityStatus,
                            );
                            const detail = getCompanyActivityDetailText(activity);
                            const tooltip = getCompanyActivityTooltip(
                              activity,
                              isLo,
                            );
                            return (
                              <div
                                className="inline-flex flex-col gap-1 cursor-help"
                                title={tooltip}
                              >
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap ${meta.badgeClassName}`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${meta.dotClassName}`}
                                  />
                                  {activity.labelLo || meta.labelLo}
                                </span>
                                <span className="text-[10px] text-[#64748b] whitespace-nowrap">
                                  {detail}
                                </span>
                              </div>
                            );
                          })()}
                        </td>
                      )}
                      {isColVisible("busnStatus") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                            {row.busnStatus || "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("taxRegDate") && (
                        <td className="px-3 py-3">
                          <span className=" text-xs text-[#64748b]">
                            {row.taxRegDate
                              ? new Date(row.taxRegDate).toLocaleDateString(
                                "en-GB",
                              )
                              : "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("taxTotalPaid") && (
                        <td className="px-3 py-3 text-right">
                          <span className=" text-xs font-semibold text-[#0f172a] dark:text-white">
                            {row.taxTotalPaid
                              ? Number(row.taxTotalPaid).toLocaleString("en-US")
                              : "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("taxLatestPayment") && (
                        <td className="px-3 py-3 text-center">
                          <span className=" text-xs text-[#64748b]">
                            {row.taxLatestPayment
                              ? row.taxLatestPayment.replace(
                                /(\d{4})(\d{2})(\d{2})/,
                                "$3/$2/$1",
                              )
                              : "—"}
                          </span>
                        </td>
                      )}
                      {isColVisible("lastUpdated") && (
                        <td className="px-3 py-3">
                          {(() => {
                            // Single-line "Last Updated" timestamp. Falls
                            // back to createdAt when the row has never
                            // been touched. The legacy "ສ້າງ: <date>"
                            // sub-line was removed per the design — the
                            // createdAt timestamp is still discoverable
                            // via the title tooltip.
                            const u =
                              (row as any).updatedAt ||
                              (row as any).updated_at ||
                              null;
                            const c =
                              (row as any).createdAt ||
                              (row as any).created_at ||
                              null;
                            const display = u || c || null;
                            if (!display) {
                              return (
                                <span className="text-xs text-[#94a3b8]">—</span>
                              );
                            }
                            const fmt = (d: string | null) => {
                              if (!d) return "—";
                              try {
                                return new Date(d).toLocaleString("en-GB", {
                                  year: "numeric",
                                  month: "2-digit",
                                  day: "2-digit",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                });
                              } catch {
                                return String(d);
                              }
                            };
                            return (
                              <span
                                className="text-xs text-[#1e293b] dark:text-[#e2e8f0] tabular-nums font-medium"
                                title={`Updated: ${u || "—"} · Created: ${c || "—"}`}
                              >
                                {fmt(display)}
                              </span>
                            );
                          })()}
                        </td>
                      )}
                      {/* Sticky-right Action cell. bg-inherit picks up
                          the row's current variant (selected violet,
                          missing-TIN yellow, unread amber, default
                          white) so the pinned column matches the row
                          underneath. Hover bg is applied on the tr so
                          it cascades. The same inset-shadow as the
                          header draws a divider on the left edge. */}
                      <td
                        className="sticky right-0 z-10 bg-inherit px-3 py-3 shadow-[inset_1px_0_0_0_#e2e8f0]"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex justify-center gap-1">
                          {isMaster ? (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/company-management/${row.tin}`);
                              }}
                              className="flex items-center gap-1 h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f0fdfa] text-[#0d9488] text-xs  transition-colors"
                              title="ເບິ່ງລາຍລະອຽດ"
                            >
                              <EyeIcon className="size-3.5" /> ເບິ່ງ
                            </button>
                          ) : (
                            // Action column simplified to a single kebab
                            // menu (View / Edit / Delete). The three quick-
                            // action buttons (edit, projects, email) that
                            // used to sit beside it were removed so the
                            // column stays compact and the row's main
                            // surface is the click target.
                            <RowActionsMenu
                              onView={() =>
                                navigate(`/company-management/${row.id}`)
                              }
                              onEdit={() =>
                                handleOpenEdit(row, {
                                  stopPropagation: () => { },
                                } as React.MouseEvent)
                              }
                              onDelete={() => deleteMutation.mutate({ id: row.id })}
                              isAdmin={isAdmin}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className={`md:hidden flex flex-col divide-y divide-[#e2e8f0] ${isLoading ? "hidden" : ""}`}>
            {paginatedData.map((row) => {
              const isMaster = (row as any)._source === "master";
              return (
                <div
                  key={row.id}
                  className={`px-3 py-3 hover:bg-[#f8faff] transition-colors ${isMaster ? "bg-[#fafffe]" : ""}`}
                  data-testid={`card-company-${row.id}`}
                >
                  <Link
                    to={
                      isMaster
                        ? `/company-management/${row.tin}`
                        : `/company-management/${row.id}`
                    }
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`${getCompanyColor(row.id)} rounded-lg size-10 flex items-center justify-center shrink-0 mt-0.5`}
                      >
                        <span className="text-white  text-sm font-bold">
                          {getCompanyInitials(row.nameLao)}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className=" text-sm text-[#202020] font-medium leading-tight truncate">
                                {row.nameLao}
                              </p>
                              {isMaster && (
                                <span className="shrink-0 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#f0fdfa] text-[#0d9488] border border-[#99f6e4]">
                                  ພາສີ
                                </span>
                              )}
                            </div>
                            <p className=" text-xs text-[#64748b] mt-0.5 truncate">
                              {row.concessionName}
                            </p>
                          </div>
                          {getActivityStatusBadge(row)}
                        </div>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-2.5">
                          <div>
                            <p className=" text-[10px] text-[#94a3b8]">TIN</p>
                            <p className=" text-xs text-[#202020] font-mono">
                              {row.tin || "—"}
                            </p>
                          </div>
                          <div>
                            <p className=" text-[10px] text-[#94a3b8]">
                              ຊະນິດແຮ່
                            </p>
                            <div className="flex flex-wrap gap-0.5 mt-0.5">
                              {row.minerals.length > 0 ? (
                                row.minerals.slice(0, 2).map((m, i) => (
                                  <Badge
                                    key={i}
                                    className="bg-[#f1f5f9] hover:bg-[#f1f5f9] text-[#475569] px-1 py-0 rounded text-[9px] font-normal"
                                  >
                                    {m}
                                  </Badge>
                                ))
                              ) : (
                                <span className="text-xs text-[#94a3b8]">
                                  —
                                </span>
                              )}
                              {row.minerals.length > 2 && (
                                <Badge className="bg-[#eeedff] hover:bg-[#eeedff] text-[#4f46e5] px-1 py-0 rounded text-[9px]">
                                  +{row.minerals.length - 2}
                                </Badge>
                              )}
                            </div>
                          </div>
                          <div>
                            <p className=" text-[10px] text-[#94a3b8]">
                              ປະເພດທຸລະກິດ
                            </p>
                            <p className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                              {row.investCompany || "—"}
                            </p>
                          </div>
                          <div>
                            <p className=" text-[10px] text-[#94a3b8]">ແຂວງ</p>
                            <p className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                              {row.province || "—"}
                            </p>
                          </div>
                          <div>
                            <p className=" text-[10px] text-[#94a3b8]">
                              ທຶນຈົດທະບຽນ
                            </p>
                            <p className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                              {formatNumber(row.capitalKip)}
                            </p>
                          </div>
                          <div>
                            <p className=" text-[10px] text-[#94a3b8]">
                              ເນື້ອທີ່
                            </p>
                            <p className=" text-xs text-[#202020] dark:text-[#e2e8f0]">
                              {row.area
                                ? `${parseAreaNumber(row.area).toLocaleString()} ha`
                                : "—"}
                            </p>
                          </div>
                          <div>
                            <p className=" text-[10px] text-[#94a3b8]">
                              ຈຳນວນແຮ່
                            </p>
                            <p className=" text-xs text-[#4f46e5] font-semibold">
                              {row.minerals.length}
                            </p>
                          </div>
                        </div>
                      </div>
                      <ChevronRightIcon className="size-4 text-[#94a3b8] shrink-0 mt-1" />
                    </div>
                  </Link>
                  <div className="flex justify-end gap-1 mt-2 ml-10">
                    {isMaster ? (
                      <button
                        onClick={() =>
                          navigate(`/company-management/${row.tin}`)
                        }
                        className="flex items-center gap-1 h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f0fdfa] text-[#0d9488] text-xs  transition-colors"
                      >
                        <EyeIcon className="size-3.5" /> ເບິ່ງ
                      </button>
                    ) : (
                      <RowActionsMenu
                        onView={() => navigate(`/company-management/${row.id}`)}
                        onEdit={() =>
                          handleOpenEdit(row, {
                            stopPropagation: () => { },
                          } as React.MouseEvent)
                        }
                        onDelete={() => deleteMutation.mutate({ id: row.id })}
                        isAdmin={isAdmin}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="px-3 sm:px-6 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            {/* Footer left cluster — page-size dropdown first, then the
                "Showing X-Y of Z" range text to its right. The bare-label
                "ສະແດງ:" was dropped because the dropdown's own copy
                ("10 ລາຍການ") already says it. */}
            <div className="flex items-center gap-3 flex-wrap">
              <div ref={pageSizeRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowPageSizeMenu((v) => !v)}
                  className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#202020] dark:text-[#e2e8f0] hover:border-[#4f46e5]/40 focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
                  data-testid="button-page-size"
                  aria-haspopup="listbox"
                  aria-expanded={showPageSizeMenu}
                >
                  <span>
                    {pageSize === 0 ? "ທັງໝົດ" : `${formatNumber(pageSize)} ລາຍການ`}
                  </span>
                  <ChevronDownIcon
                    className={`size-3.5 text-[#94a3b8] transition-transform ${showPageSizeMenu ? "rotate-180" : ""
                      }`}
                  />
                </button>
                <AnchoredDropdown
                  open={showPageSizeMenu}
                  anchorRef={pageSizeRef}
                  onClose={() => setShowPageSizeMenu(false)}
                  placement="up"
                  width={148}
                >
                  <div
                    className="w-[148px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg py-1"
                    role="listbox"
                    data-testid="dropdown-page-size"
                  >
                    {[10, 30, 50, 0].map((size) => {
                      const label =
                        size === 0 ? "ທັງໝົດ" : `${formatNumber(size)} ລາຍການ`;
                      const active = pageSize === size;
                      return (
                        <button
                          key={size}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            setPageSize(size);
                            setCurrentPage(1);
                            setShowPageSizeMenu(false);
                          }}
                          className={`flex items-center justify-between w-full px-3 py-2 text-xs transition-colors ${active
                              ? "bg-[#eef2ff] text-[#4f46e5] font-semibold"
                              : "text-[#202020] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                            }`}
                          data-testid={`option-page-size-${size}`}
                        >
                          <span>{label}</span>
                          {active && (
                            <CheckIcon className="size-3.5 text-[#4f46e5]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </AnchoredDropdown>
              </div>
              <span className="text-sm text-[#64748b]">
                ສະແດງ{" "}
                {formatNumber(
                  filteredData.length === 0
                    ? 0
                    : isShowAll
                      ? 1
                      : (currentPage - 1) * pageSize + 1,
                  { fallback: "0" },
                )}{" "}
                -{" "}
                {formatNumber(
                  isShowAll
                    ? filteredData.length
                    : Math.min(currentPage * pageSize, filteredData.length),
                  { fallback: "0" },
                )}{" "}
                ຈາກ {formatNumber(filteredData.length, { fallback: "0" })}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => handlePageChange(currentPage - 1)}
                disabled={currentPage === 1}
                data-testid="button-prev-page"
              >
                <ChevronLeftIcon className="size-4" />
              </Button>
              {pageNumbers.map((page, i) =>
                typeof page === "string" ? (
                  <span
                    key={`dots-${i}`}
                    className="px-1 text-[#94a3b8] text-xs"
                  >
                    ...
                  </span>
                ) : (
                  <Button
                    key={page}
                    variant={page === currentPage ? "default" : "outline"}
                    size="icon"
                    className={`size-8 rounded-lg text-xs ${page === currentPage ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                    onClick={() => handlePageChange(page)}
                    data-testid={`button-page-${page}`}
                  >
                    {page}
                  </Button>
                ),
              )}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                onClick={() => handlePageChange(currentPage + 1)}
                disabled={currentPage === totalPages || totalPages === 0}
                data-testid="button-next-page"
              >
                <ChevronRightIcon className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      {showAddModal && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => { setShowAddModal(false); setFormStep(0); pendingFiles.current.clear(); }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-company-title"
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header — fixed */}
            <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0] dark:border-[#2d3348] shrink-0">
              <div className="flex items-center gap-3">
                <div className="bg-[#eeedff] rounded-xl p-2.5">
                  <PlusIcon className="size-5 text-[#4f46e5]" />
                </div>
                <div>
                  <h3 id="add-company-title" className="font-bold text-[#202020] text-lg">ເພີ່ມບໍລິສັດໃໝ່</h3>
                  <p className="text-xs text-[#64748b] mt-0.5">
                    {formStep === 0 ? "ຂັ້ນຕອນ 1/2 — ຂໍ້ມູນວິສາຫະກິດ ແລະ ເຈົ້າຂອງ" : "ຂັ້ນຕອນ 2/2 — ຂໍ້ມູນສຳປະທານ ແລະ ການເງິນ"}
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => { setShowAddModal(false); setFormStep(0); pendingFiles.current.clear(); }} className="p-2 rounded-xl hover:bg-[#f1f5f9] transition-colors" data-testid="button-close-add-modal">
                <XIcon className="size-5 text-[#64748b]" />
              </button>
            </div>
            {/* Step indicator — fixed */}
            <div className="px-5 pt-4 pb-1 flex items-center gap-2 shrink-0">
              <div className={`h-1.5 flex-1 rounded-full transition-colors ${formStep >= 0 ? "bg-[#4f46e5]" : "bg-[#e2e8f0]"}`} />
              <div className={`h-1.5 flex-1 rounded-full transition-colors ${formStep >= 1 ? "bg-[#4f46e5]" : "bg-[#e2e8f0]"}`} />
            </div>
            {/* Body — scrollable */}
            <div className="p-5 overflow-y-auto flex-1 min-h-0">
              {/* Inline call (not <CompanyFormFields ... />) so React doesn't
                  remount the subtree on every keystroke and steal input focus. */}
              {CompanyFormFields({
                form: addForm,
                setForm: setAddForm as any,
                step: formStep,
              })}
            </div>
            {/* Footer — fixed */}
            <div className="flex justify-between gap-3 p-5 border-t border-[#e2e8f0] dark:border-[#2d3348] shrink-0 bg-white dark:bg-[#1a1d2e] rounded-b-2xl">
              <div>
                {formStep > 0 && (
                  <Button variant="outline" className="h-10 px-5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm" onClick={() => setFormStep(0)}>
                    <ChevronLeftIcon className="size-4 mr-1" /> ກັບຄືນ
                  </Button>
                )}
              </div>
              <div className="flex gap-3">
                <Button variant="outline" className="h-10 px-5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm" onClick={() => { setShowAddModal(false); setFormStep(0); pendingFiles.current.clear(); }} data-testid="button-cancel-add">
                  ຍົກເລີກ
                </Button>
                {formStep === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!addForm.nameLao.trim()) {
                        toast({ title: "ກະລຸນາປ້ອນຊື່ບໍລິສັດ", variant: "destructive" });
                        return;
                      }
                      setFormStep(1);
                    }}
                    className="h-10 px-6 rounded-xl text-white text-sm font-bold flex items-center gap-2 transition-all hover:opacity-90"
                    style={{ background: "linear-gradient(135deg, #4f46e5 0%, #4338ca 100%)", boxShadow: "0 4px 14px 0 rgba(79, 70, 229, 0.3)" }}
                  >
                    ຕໍ່ໄປ <ArrowRightIcon className="size-4" />
                  </button>
                ) : (
                  <button type="button" onClick={handleSaveAdd} disabled={createMutation.isPending} className="h-10 px-6 rounded-xl text-white text-sm font-bold flex items-center gap-2 transition-all hover:opacity-90 disabled:opacity-50" style={{ background: "linear-gradient(135deg, #4f46e5 0%, #4338ca 100%)", boxShadow: "0 4px 14px 0 rgba(79, 70, 229, 0.3)" }} data-testid="button-save-add">
                    <CheckCircleIcon className="size-4" />
                    {createMutation.isPending ? "ກຳລັງບັນທຶກ..." : "ບັນທຶກບໍລິສັດໃໝ່"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}


      {deleteConfirm && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
          onClick={() => setDeleteConfirm(null)}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-md "
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 text-center">
              <div className="mx-auto bg-[#fef2f2] rounded-full p-4 w-16 h-16 flex items-center justify-center mb-4">
                <Trash2Icon className="size-7 text-[#ef4444]" />
              </div>
              <h3 className=" font-bold text-[#202020] dark:text-white text-lg mb-2">
                ຢືນຢັນການລຶບ
              </h3>
              <p className=" text-sm text-[#64748b] mb-1">
                ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບບໍລິສັດນີ້?
              </p>
              <p className=" text-sm text-[#202020] font-bold mb-4">
                "{deleteConfirm.nameLao}"
              </p>
              {/* Hard-delete toggle. Default = soft (sets deleted=true).
                  When checked, the API hard-deletes the row (CASCADE
                  removes documents + vehicles too). Lives inside the
                  same confirm dialog so accidental clicks still require
                  a deliberate second action. */}
              <label className="flex items-start gap-2 text-left mb-4 px-3 py-2 rounded-lg border border-[#fecaca] bg-[#fef2f2] cursor-pointer">
                <input
                  type="checkbox"
                  checked={hardDelete}
                  onChange={(e) => setHardDelete(e.target.checked)}
                  className="mt-0.5"
                  data-testid="checkbox-hard-delete"
                />
                <span className="text-xs text-[#7f1d1d] leading-snug">
                  <span className="font-bold">
                    ລຶບອອກຈາກຖານຂໍ້ມູນຖາວອນ
                  </span>
                  <br />
                  ເອກະສານ ແລະ ກົນຈັກທີ່ຕິດກັບບໍລິສັດນີ້ກໍຈະຖືກລຶບອອກພ້ອມກັນ
                  (CASCADE). ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້.
                </span>
              </label>
              <div className="flex gap-3 justify-center">
                <Button
                  variant="outline"
                  className="h-10 px-5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348]  text-sm"
                  onClick={() => {
                    setDeleteConfirm(null);
                    setHardDelete(false);
                  }}
                  data-testid="button-cancel-delete"
                >
                  ຍົກເລີກ
                </Button>
                <button
                  onClick={handleConfirmDelete}
                  className="h-10 px-6 rounded-xl text-white  text-sm font-bold flex items-center gap-2 transition-all hover:opacity-90"
                  style={{
                    background:
                      "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                    boxShadow: "0 4px 14px 0 rgba(239, 68, 68, 0.3)",
                  }}
                  data-testid="button-confirm-delete"
                >
                  <Trash2Icon className="size-4" />
                  ລຶບບໍລິສັດ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showBulkDeleteConfirm && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
          onClick={() => !bulkDeleteBusy && setShowBulkDeleteConfirm(false)}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 text-center">
              <div className="mx-auto bg-[#fef2f2] dark:bg-[#3b1414] rounded-full p-4 w-16 h-16 flex items-center justify-center mb-4">
                <Trash2Icon className="size-7 text-[#ef4444]" />
              </div>
              <h3 className="font-bold text-[#202020] dark:text-[#e2e8f0] text-lg mb-2">
                ຢືນຢັນການລຶບແບບກຸ່ມ
              </h3>
              <p className="text-sm text-[#64748b] mb-1">
                ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບ
              </p>
              <p className="text-sm text-[#202020] dark:text-[#e2e8f0] font-bold mb-4">
                {formatNumber(bulkSel.count)} ບໍລິສັດ
              </p>
              <p className="text-[12px] text-[#94a3b8] mb-5">
                ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້
              </p>
              <div className="flex gap-3 justify-center">
                <Button
                  variant="outline"
                  disabled={bulkDeleteBusy}
                  className="h-10 px-5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                  onClick={() => setShowBulkDeleteConfirm(false)}
                  data-testid="button-cancel-bulk-delete"
                >
                  ຍົກເລີກ
                </Button>
                <button
                  onClick={() => void handleBulkDeleteConfirmed()}
                  disabled={bulkDeleteBusy}
                  className="h-10 px-6 rounded-xl text-white text-sm font-bold flex items-center gap-2 transition-all hover:opacity-90 disabled:opacity-60"
                  style={{
                    background:
                      "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                    boxShadow: "0 4px 14px 0 rgba(239, 68, 68, 0.3)",
                  }}
                  data-testid="button-confirm-bulk-delete"
                >
                  <Trash2Icon className="size-4" />
                  {bulkDeleteBusy
                    ? "ກຳລັງລຶບ..."
                    : `ລຶບ ${formatNumber(bulkSel.count)} ບໍລິສັດ`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showImportModal && (
        <div
          className="fixed inset-0 bg-black/50 z-[9999] flex items-center justify-center p-4"
          onClick={() => {
            setShowImportModal(false);
            setImportData([]);
          }}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto "
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <div className="flex items-center gap-3">
                <div className="bg-[#d1fae5] rounded-xl p-2.5">
                  <UploadIcon className="size-5 text-[#059669]" />
                </div>
                <div>
                  <h3 className=" font-bold text-[#202020] dark:text-white text-lg">
                    ຢືນຢັນການນຳເຂົ້າ
                  </h3>
                  <p className=" text-xs text-[#64748b] mt-0.5">
                    ພົບ {formatNumber(importData.length)} ບໍລິສັດ ຈາກໄຟລ໌ CSV
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowImportModal(false);
                  setImportData([]);
                }}
                className="p-2 rounded-xl hover:bg-[#f1f5f9] transition-colors"
                data-testid="button-close-import-modal"
              >
                <XIcon className="size-5 text-[#64748b]" />
              </button>
            </div>
            <div className="p-5">
              <div className="overflow-x-auto border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#f8f9fc]">
                      <th className="px-3 py-2 text-left text-xs text-[#64748b] ">
                        ລຳດັບ
                      </th>
                      <th className="px-3 py-2 text-left text-xs text-[#64748b] ">
                        ຊື່ບໍລິສັດ
                      </th>
                      <th className="px-3 py-2 text-left text-xs text-[#64748b] ">
                        TIN
                      </th>
                      <th className="px-3 py-2 text-left text-xs text-[#64748b] ">
                        ແຂວງ
                      </th>
                      <th className="px-3 py-2 text-left text-xs text-[#64748b] ">
                        ຂັ້ນຕອນ
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {importData.slice(0, 20).map((row, idx) => (
                      <tr key={idx} className="border-t border-[#f1f5f9]">
                        <td className="px-3 py-2 text-xs text-[#94a3b8]">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2  text-sm text-[#202020] font-medium">
                          {row.nameLao || "—"}
                        </td>
                        <td className="px-3 py-2 font-mono text-xs text-[#475569]">
                          {row.tin || "—"}
                        </td>
                        <td className="px-3 py-2 text-xs text-[#475569]">
                          {row.province || "—"}
                        </td>
                        <td className="px-3 py-2 text-xs text-[#475569]">
                          {row.stage || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {importData.length > 20 && (
                  <div className="px-3 py-2 text-center text-xs text-[#94a3b8] border-t border-[#f1f5f9] ">
                    ... ແລະ ອີກ {formatNumber(importData.length - 20)} ລາຍການ
                  </div>
                )}
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t border-[#e2e8f0] dark:border-[#2d3348]">
              <Button
                variant="outline"
                className="h-10 px-5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348]  text-sm"
                onClick={() => {
                  setShowImportModal(false);
                  setImportData([]);
                }}
                data-testid="button-cancel-import"
              >
                ຍົກເລີກ
              </Button>
              <button
                onClick={() => importMutation.mutate(importData)}
                disabled={importMutation.isPending}
                className="h-10 px-6 rounded-xl text-white  text-sm font-bold flex items-center gap-2 transition-all hover:opacity-90 disabled:opacity-50"
                style={{
                  background:
                    "linear-gradient(135deg, #059669 0%, #047857 100%)",
                  boxShadow: "0 4px 14px 0 rgba(5, 150, 105, 0.3)",
                }}
                data-testid="button-confirm-import"
              >
                <UploadIcon className="size-4" />
                {importMutation.isPending
                  ? `ກຳລັງນຳເຂົ້າ...`
                  : `ນຳເຂົ້າ ${formatNumber(importData.length)} ບໍລິສັດ`}
              </button>
            </div>
          </div>
        </div>
      )}

      {importError && (
        <div className="fixed bottom-4 right-4 z-50 bg-[#fef2f2] border border-[#fecaca] rounded-xl p-4 max-w-sm flex items-start gap-3">
          <AlertTriangleIcon className="size-5 text-[#ef4444] shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className=" text-sm font-semibold text-[#991b1b] mb-1">
              ຂໍ້ຜິດພາດການນຳເຂົ້າ
            </p>
            <p className=" text-xs text-[#991b1b]">{importError}</p>
          </div>
          <button onClick={() => setImportError("")} className="shrink-0">
            <XIcon className="size-4 text-[#ef4444]" />
          </button>
        </div>
      )}
    </div>
  );
};
