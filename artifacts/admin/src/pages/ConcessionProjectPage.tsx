import {
  useState,
  useMemo,
  Fragment,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { NumberInput } from "@/components/NumberInput";
import { useLocation } from "wouter";
import { useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { AnchoredDropdown } from "@/components/AnchoredDropdown";
import { PolygonDrawMap } from "@/components/PolygonDrawMap";
import { useProjectStages } from "@/hooks/useMasterDataCategory";
import { useQuotaSummary } from "@/hooks/api/useQuotaSummary";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useMasterData } from "@/hooks/useMasterData";
import { useReadStatus } from "@/lib/useReadStatus";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { useBulkSelection } from "@/lib/useBulkSelection";
import {
  useConcessionFeePolicy,
  computePenaltyUSD,
  computeDueDate,
} from "@/lib/useConcessionFeePolicy";
import { BulkActionBar, BulkCheckbox } from "@/components/BulkActionBar";
import { Button } from "@/components/ui/button";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { formatNumber } from "@/lib/utils";
import { handlePrintByElementId } from "@/lib/printUtils";
import CertificateConcession from "@/components/certificate/concession-project/Concession";
import CertificateFundraising from "@/components/certificate/concession-project/Fundraising";
import Certificate from "@/components/certificate/concession-project/Certificate";
import { ConcessionMapPage } from "./ConcessionMapPage";
import { normalizeSearchText } from "@/lib/searchText";
import { getConcessionSpatialSnapshot } from "@/lib/concessionSpatial";
import {
  ACTIVE_PROJECT_ACTIVITY_STATUS,
  INACTIVE_PROJECT_ACTIVITY_STATUS,
  buildActiveConcessionProjectIdSet,
  getConcessionProjectActivityStatus,
  type ConcessionProjectActivityStatus,
} from "@/lib/concessionProjectActivity";
import {
  SearchIcon,
  MapPinIcon,
  PlusIcon,
  CheckCircleIcon,
  ClockIcon,
  AlertTriangleIcon,
  XIcon,
  DollarSignIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  PencilIcon,
  Trash2Icon,
  LayersIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  FilterIcon,
  BrainCircuitIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  InfoIcon,
  AlertCircleIcon,
  ShieldAlertIcon,
  BarChart3Icon,
  BellRingIcon,
  SendIcon,
  MailIcon,
  FileTextIcon,
  PrinterIcon,
  GitBranchIcon,
  ClipboardCheckIcon,
  UserIcon,
  SlidersHorizontalIcon,
  MoreVerticalIcon,
  CreditCardIcon,
  DownloadIcon,
  CheckIcon,
  ReceiptIcon,
  Map,
  BellIcon,
  RefreshCwIcon,
} from "lucide-react";
import {
  NoticeFormModal,
  NoticeFormState,
  NoticeType,
} from "@/components/NoticeFormModal";
import {
  BillingNoticeDraftPayload,
  BillingNoticeRecord,
  BillingNoticeWorkflowStatus,
  getBillingNoticeTaxrisRef,
  markBillingNoticeApproved,
  markBillingNoticePaid,
  markBillingNoticeSentToTaxris,
  NOTICE_APPROVER,
} from "@/lib/billingNoticeStore";
import {
  extractDocumentSequence,
  formatOfficialDocumentNumber,
} from "@/lib/documentNumber";

type Lang = "lo" | "en";
type GisCoord = {
  lat: number;
  lng: number;
  status?: string;
  mineralLo?: string;
};
const t = (e: { lo: string; en: string }, l: Lang) => e[l] || e.lo;

function formatSummaryBillionsLak(value: number | string): string {
  const x = Number(String(value).replace(/,/g, ""));
  const normalized = Number.isFinite(x) ? x : 0;
  return (normalized / 1_000_000_000).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatSummaryMillionsUsd(value: number | string): string {
  const x = Number(String(value).replace(/,/g, ""));
  const normalized = Number.isFinite(x) ? x : 0;
  return (normalized / 21_000 / 1_000_000).toLocaleString("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

const L = {
  pageTitle: { lo: "ໂຄງການສຳປະທານ", en: "Concession Projects" },
  pageDesc: {
    lo: "ຕິດຕາມ, ສ້າງ ແລະ ແກ້ໄຂໂຄງການສຳປະທານ ພ້ອມຕິດຕາມການຊຳລະຄ່າສຳປະທານ",
    en: "Track, create, and edit concession projects with payment tracking",
  },
  search: {
    lo: "ຄົ້ນຫາບໍລິສັດ ຫຼື ໂຄງການ...",
    en: "Search company or project...",
  },
  allStages: { lo: "ທຸກຂັ້ນຕອນ", en: "All Stages" },
  allStatus: { lo: "ທຸກສະຖານະ", en: "All Status" },
  company: { lo: "ບໍລິສັດ / ສຳປະທານ", en: "Company / Concession" },
  minerals: { lo: "ແຮ່ທາດ", en: "Minerals" },
  area: { lo: "ເນື້ອທີ່", en: "Area" },
  contractPeriod: { lo: "ໄລຍະສັນຍາ", en: "Contract Period" },
  remaining: { lo: "ເຫຼືອ", en: "Remaining" },
  paymentStatus: { lo: "ສະຖານະການຊຳລະ", en: "Payment Status" },
  actions: { lo: "ການດຳເນີນການ", en: "Actions" },
  totalProjects: { lo: "ໂຄງການທັງໝົດ", en: "Total Projects" },
  activeProjects: { lo: "ກຳລັງດຳເນີນ", en: "Active Projects" },
  expiringSoon: { lo: "ໃກ້ໝົດອາຍຸ", en: "Expiring Soon" },
  paid: { lo: "ຈ່າຍແລ້ວ", en: "Paid" },
  pending: { lo: "ລໍຖ້າ", en: "Pending" },
  overdue: { lo: "ຄ້າງຊຳລະ", en: "Overdue" },
  viewDetail: { lo: "ເບິ່ງລາຍລະອຽດ", en: "View Details" },
  addPayment: { lo: "ເພີ່ມການຊຳລະ", en: "Add Payment" },
  editPayment: { lo: "ແກ້ໄຂການຊຳລະ", en: "Edit Payment" },
  deletePayment: { lo: "ລຶບການຊຳລະ", en: "Delete Payment" },
  year: { lo: "ປີ", en: "Year" },
  rateUsd: { lo: "ອັດຕາ (ໂດລາ/ເຮັກຕາ)", en: "Rate (USD/Ha)" },
  totalUsd: { lo: "ຍອດລວມ (ໂດລາ)", en: "Total (USD)" },
  paidAmount: { lo: "ຈຳນວນທີ່ຊຳລະ", en: "Paid Amount" },
  paymentDate: { lo: "ວັນທີຊຳລະ", en: "Payment Date" },
  receiptNo: { lo: "ເລກໃບຮັບ", en: "Receipt No." },
  note: { lo: "ໝາຍເຫດ", en: "Note" },
  save: { lo: "ບັນທຶກ", en: "Save" },
  cancel: { lo: "ຍົກເລີກ", en: "Cancel" },
  paymentHistory: { lo: "ປະຫວັດການຊຳລະ", en: "Payment History" },
  noPayments: { lo: "ຍັງບໍ່ມີການຊຳລະ", en: "No payments yet" },
  province: { lo: "ແຂວງ", en: "Province" },
  // Renamed from "ຂັ້ນຕອນ / Stage" to "ກິດຈະການ / Activity" — the
  // dropdown options below are now sourced from the activities
  // master-data tab (/api/master-data/activities), so the form
  // surfaces "ກິດຈະການ" terminology end-to-end.
  stage: { lo: "ກິດຈະການ", en: "Activity" },
  years: { lo: "ປີ", en: "years" },
  months: { lo: "ເດືອນ", en: "months" },
  expired: { lo: "ໝົດອາຍຸແລ້ວ", en: "Expired" },
  totalPaidLabel: { lo: "ຊຳລະແລ້ວ", en: "Total Paid" },
  unpaidLabel: { lo: "ຍັງຄ້າງ", en: "Unpaid" },
  createProject: { lo: "ສ້າງໂຄງການໃໝ່", en: "Create New Project" },
  editProject: { lo: "ແກ້ໄຂໂຄງການ", en: "Edit Project" },
  companyName: { lo: "ຊື່ບໍລິສັດ", en: "Company Name" },
  selectCompany: { lo: "ເລືອກບໍລິສັດ...", en: "Select company..." },
  searchCompany: { lo: "ຄົ້ນຫາບໍລິສັດ...", en: "Search company..." },
  noCompanyFound: { lo: "ບໍ່ພົບບໍລິສັດ", en: "No company found" },
  concessionName: { lo: "ຊື່ສຳປະທານ", en: "Concession Name" },
  tin: { lo: "TIN", en: "TIN" },
  director: { lo: "ອໍານວຍການ", en: "Director" },
  phone: { lo: "ເບີໂທ", en: "Phone" },
  email: { lo: "ອີເມວ", en: "Email" },
  contractStart: { lo: "ວັນທີສັນຍາ", en: "Contract Start" },
  contractExpiry: { lo: "ວັນໝົດອາຍຸ", en: "Contract Expiry" },
  projectValueLabel: {
    lo: "ມູນຄ່າສຳປະທານ (USD/ປີ)",
    en: "Concession Value (USD/year)",
  },
  projectValueHelp: {
    lo: "ຍອດທີ່ບໍລິສັດຕ້ອງຊຳລະຕໍ່ປີ ຕະຫຼອດໄລຍະສັນຍາ",
    en: "Annual amount the company must pay throughout the contract",
  },
  // Renamed from "ຊະນິດແຮ່ທາດ" to "ປະເພດແຮ່ທາດ" — also driven by the
  // master-data tab /master-data?tab=mineralTypes so the option set
  // matches the canonical list.
  mineralTypes: { lo: "ປະເພດແຮ່ທາດ", en: "Mineral Types" },
  mineralHint: { lo: "ແຍກດ້ວຍເຄື່ອງໝາຍຈຸດ (,)", en: "Separate with comma (,)" },
  district: { lo: "ເມືອງ", en: "District" },
  licenseNo: { lo: "ເລກໃບອະນຸຍາດ", en: "License No." },
  deleteConfirm: {
    lo: "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບ?",
    en: "Are you sure you want to delete?",
  },
  viewPayments: { lo: "ເບິ່ງການຊຳລະ", en: "View Payments" },
  totalPaidSum: { lo: "ລວມຊຳລະແລ້ວ", en: "Total Paid" },
  totalOwed: { lo: "ລວມຕ້ອງຊຳລະ", en: "Total Owed" },
  balance: { lo: "ຍອດຄ້າງ", en: "Balance" },
  sendReminder: { lo: "ແຈ້ງເຕືອນຊຳລະ", en: "Payment Reminder" },
  reminderSent: { lo: "ສົ່ງແຈ້ງເຕືອນສຳເລັດ", en: "Reminder sent successfully" },
  reminderTitle: {
    lo: "ແຈ້ງເຕືອນຊຳລະຄ່າສຳປະທານ",
    en: "Concession Fee Payment Reminder",
  },
  reminderTo: { lo: "ສົ່ງເຖິງ", en: "Send to" },
  reminderSubject: { lo: "ເລື່ອງ", en: "Subject" },
  reminderMessage: { lo: "ຂໍ້ຄວາມ", en: "Message" },
  reminderSend: { lo: "ສົ່ງແຈ້ງເຕືອນ", en: "Send Reminder" },
  reminderViaEmail: { lo: "ແຈ້ງເຕືອນທາງອີເມວ", en: "Email Notification" },
  reminderViaSystem: { lo: "ແຈ້ງເຕືອນໃນລະບົບ", en: "System Notification" },
  reminderDefault: {
    lo: "ແຈ້ງເຕືອນ: ກະລຸນາຊຳລະຄ່າສຳປະທານ ຕາມສັນຍາ",
    en: "Reminder: Please settle your concession fee as per the contract agreement",
  },
  aiProjectAnalysis: { lo: "AI ວິເຄາະໂຄງການ", en: "AI Project Analysis" },
  createPayOrder: { lo: "ສ້າງໃບສັ່ງມອບເງິນ", en: "Create Payment Order" },
  payOrderTitle: { lo: "ໃບສັ່ງມອບເງິນ", en: "Payment Order" },
  payOrderNo: { lo: "ເລກທີ", en: "No." },
  payOrderDate: { lo: "ວັນທີ", en: "Date" },
  payOrderYear: { lo: "ສົກປີ", en: "Year" },
  payOrderTo: { lo: "ສະເໜີໃຫ້ຜູ້ຈ່າຍ", en: "To Payer" },
  payOrderFrom: { lo: "ຮັບຈາກ", en: "Receive From" },
  payOrderDetail: { lo: "ເນື້ອໃນຈ່າຍ", en: "Payment Description" },
  payOrderAmount: { lo: "ຈຳນວນເງິນ", en: "Amount" },
  payOrderTotal: { lo: "ລວມ", en: "Total" },
  payOrderPrint: { lo: "ພິມ", en: "Print" },
  payOrderClose: { lo: "ປິດ", en: "Close" },
  payOrderNote: { lo: "ໝາຍເຫດ", en: "Note" },
  payOrderRate: { lo: "ອັດຕາ ($/Ha/ປີ)", en: "Rate ($/Ha/yr)" },
  payOrderArea: { lo: "ເນື້ອທີ່ (Ha)", en: "Area (Ha)" },
  payOrderPeriod: { lo: "ໄລຍະ", en: "Period" },
  payOrderSigner: { lo: "ຜູ້ສຳງານເອກ", en: "Director" },
  payOrderReceiver: { lo: "ຜູ້ຮັບ", en: "Receiver" },
  payOrderDeptHead: { lo: "ຫົວໜ້າກົມ", en: "Dept. Head" },
  aiRiskLevel: { lo: "ລະດັບຄວາມສ່ຽງ", en: "Risk Level" },
  aiRiskLow: { lo: "ຕ່ຳ", en: "Low" },
  aiRiskMed: { lo: "ປານກາງ", en: "Medium" },
  aiRiskHigh: { lo: "ສູງ", en: "High" },
  aiRiskCritical: { lo: "ວິກິດ", en: "Critical" },
  aiComplianceScore: { lo: "ຄະແນນການປະຕິບັດ", en: "Compliance Score" },
  aiRevenueImpact: { lo: "ຜົນກະທົບລາຍຮັບ", en: "Revenue Impact" },
  aiActionItems: { lo: "ລາຍການດຳເນີນ", en: "Action Items" },
  priorityCritical: { lo: "ວິກິດ", en: "Critical" },
  priorityHigh: { lo: "ສູງ", en: "High" },
  priorityMed: { lo: "ກາງ", en: "Med" },
  priorityLow: { lo: "ຕ່ຳ", en: "Low" },
};

const fontBase = "font-['Noto_Sans_Lao','Inter',sans-serif]";

// ─── GIS MAP CONSTANTS ────────────────────────────────────────────────────────
// Stage-aligned colors (matches ConcessionMapPage palette)
const GIS_STATUS_COLORS: Record<string, string> = {
  active: "#f97316", // Mining orange
  paused: "#14b8a6", // Assessment teal
  expired: "#6b7280", // Closed gray
  default: "#6366f1",
};

const GIS_TILE_URLS = {
  street: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
  satellite:
    "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
} as const;

const LAOS_CENTER: [number, number] = [18.0, 103.5];
const LAOS_ZOOM = 6;

// ─── MAP FLY-TO HELPER ────────────────────────────────────────────────────────
function MapFlyTo({
  lat,
  lng,
  zoom,
}: {
  lat: number;
  lng: number;
  zoom?: number;
}) {
  const map = useMap();
  useEffect(() => {
    map.flyTo([lat, lng], zoom ?? 10, { duration: 1.2 });
  }, [lat, lng, zoom]);
  return null;
}

// ─── GIS SPLIT VIEW COMPONENT ────────────────────────────────────────────────
function ConcessionGISPanel({
  companies,
  search,
  lang,
}: {
  companies: any[];
  search: string;
  lang: Lang;
}) {
  const [provinceFilter, setProvinceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "active" | "paused" | "expired"
  >("all");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [flyTarget, setFlyTarget] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [localSearch, setLocalSearch] = useState(search);
  const [mapTile, setMapTile] = useState<"street" | "satellite">("street");

  useEffect(() => {
    setLocalSearch(search);
  }, [search]);

  const dynamicProvinces = useMemo(
    () =>
      [
        ...new Set(
          companies
            .map((c: any) => String(c.province || "").trim())
            .filter(Boolean),
        ),
      ].sort(),
    [companies],
  );

  const enriched = useMemo(() => {
    return companies
      .map((c: any) => {
        const spatial = getConcessionSpatialSnapshot(c);
        const minerals = Array.isArray(c.minerals)
          ? c.minerals
          : typeof c.minerals === "string"
            ? c.minerals
                .split(",")
                .map((item: string) => item.trim())
                .filter(Boolean)
            : [];
        if (!spatial.hasSpatialData) return null;
        const expiryTs = c.endDate ? Date.parse(String(c.endDate)) : NaN;
        return {
          ...c,
          lat: spatial.center[0],
          lng: spatial.center[1],
          hasCoordinates: spatial.hasCoordinates,
          hasPolygon: spatial.hasPolygon,
          hasSpatialData: spatial.hasSpatialData,
          gisStatus:
            Number.isFinite(expiryTs) && expiryTs < Date.now()
              ? "expired"
              : "active",
          mineralLo: c.mineralType || minerals[0] || "—",
        };
      })
      .filter(Boolean) as any[];
  }, [companies]);

  const filtered = useMemo(() => {
    let r = [...enriched];
    if (localSearch) {
      const q = normalizeSearchText(localSearch);
      r = r.filter(
        (c) =>
          normalizeSearchText(c.companyName || c.nameLao || "").includes(q) ||
          normalizeSearchText(c.concessionName || "").includes(q),
      );
    }
    if (provinceFilter !== "all")
      r = r.filter((c) => (c.province || "") === provinceFilter);
    if (statusFilter !== "all")
      r = r.filter((c) => c.gisStatus === statusFilter);
    return r;
  }, [enriched, localSearch, provinceFilter, statusFilter]);

  const handleSelectProject = useCallback((c: any) => {
    setSelectedId(c.id);
    if (c.hasSpatialData) setFlyTarget({ lat: c.lat, lng: c.lng });
  }, []);

  const handleSearchChange = (val: string) => {
    setLocalSearch(val);
    if (!val) {
      setFlyTarget(null);
      setSelectedId(null);
      return;
    }
    const q = normalizeSearchText(val);
    const match = enriched.find(
      (c) =>
        normalizeSearchText(c.companyName || c.nameLao || "").includes(q) ||
        normalizeSearchText(c.concessionName || "").includes(q),
    );
    if (match?.hasSpatialData) {
      setFlyTarget({ lat: match.lat, lng: match.lng });
      setSelectedId(match.id);
    }
  };

  const statusLabel = (s: string) =>
    s === "active"
      ? lang === "lo"
        ? "ດຳເນີນການ"
        : "Active"
      : s === "paused"
        ? lang === "lo"
          ? "ຢຸດຊົ່ວຄາວ"
          : "Paused"
        : lang === "lo"
          ? "ໝົດອາຍຸ"
          : "Expired";

  // KPI counts
  const kpiDefs: {
    key: "active" | "paused" | "expired";
    color: string;
    lo: string;
    en: string;
  }[] = [
    {
      key: "active",
      color: GIS_STATUS_COLORS.active,
      lo: "ດຳເນີນການ",
      en: "Active",
    },
    {
      key: "paused",
      color: GIS_STATUS_COLORS.paused,
      lo: "ຢຸດຊົ່ວຄາວ",
      en: "Paused",
    },
    {
      key: "expired",
      color: GIS_STATUS_COLORS.expired,
      lo: "ໝົດອາຍຸ",
      en: "Expired",
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      {/* ── KPI Filter Bar ── */}
      <div className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setStatusFilter("all")}
          className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[11px] font-semibold transition-all ${statusFilter === "all" ? "bg-[#4f46e5] border-[#4f46e5] text-white shadow" : "bg-white dark:bg-[#1a1f2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#475569] dark:text-[#94a3b8] hover:border-[#4f46e5]"}`}
        >
          <Map className="w-3.5 h-3.5" />
          {lang === "lo" ? "ທຸກໂຄງການ" : "All"}
          <span
            className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${statusFilter === "all" ? "bg-white/20 text-white" : "bg-[#f1f5f9] text-[#475569]"}`}
          >
            {enriched.length}
          </span>
        </button>
        {kpiDefs.map(({ key, color, lo, en }) => {
          const cnt = enriched.filter((c) => c.gisStatus === key).length;
          const active = statusFilter === key;
          return (
            <button
              key={key}
              onClick={() => setStatusFilter(active ? "all" : key)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-[11px] font-semibold transition-all ${active ? "text-white shadow" : "bg-white dark:bg-[#1a1f2e] border-[#e2e8f0] dark:border-[#2d3348] hover:shadow-sm"}`}
              style={active ? { background: color, borderColor: color } : {}}
            >
              <span
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{ background: active ? "rgba(255,255,255,0.8)" : color }}
              />
              {lang === "lo" ? lo : en}
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${active ? "bg-white/20 text-white" : ""}`}
                style={!active ? { background: color + "18", color } : {}}
              >
                {cnt}
              </span>
            </button>
          );
        })}

        {/* ── Province filter dropdown ── */}
        <select
          value={provinceFilter}
          onChange={(e) => setProvinceFilter(e.target.value)}
          className="h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[11px] font-semibold text-[#475569] dark:text-[#94a3b8] outline-none focus:border-[#4f46e5] ml-auto"
        >
          <option value="all">
            {lang === "lo" ? "ທຸກແຂວງ" : "All Provinces"}
          </option>
          {dynamicProvinces.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      {/* ── Main split panel ── */}
      <div className="flex gap-0 h-[calc(100vh-280px)] min-h-[480px] rounded-2xl overflow-hidden border border-[#e2e8f0] dark:border-[#2d3348] shadow-lg">
        <ConcessionMapPage isEmbedded={true} />
      </div>
    </div>
  );
}

const ORDERED_STAGES = ["ຊອກຄົ້ນ", "ສຳຫຼວດ", "ວິພາກ", "ກໍ່ສ້າງ", "ຂຸດຄົ້ນ"];

const STAGE_CONFIG: Record<
  string,
  { color: string; bg: string; border: string; darkText: string }
> = {
  ຊອກຄົ້ນ: {
    color: "text-[#0284c7]",
    bg: "bg-[#e0f2fe] dark:bg-[#0c2a3e]",
    border: "border-[#bae6fd]",
    darkText: "dark:text-[#38bdf8]",
  },
  ສຳຫຼວດ: {
    color: "text-[#0891b2]",
    bg: "bg-[#cffafe] dark:bg-[#082e35]",
    border: "border-[#a5f3fc]",
    darkText: "dark:text-[#22d3ee]",
  },
  ວິພາກ: {
    color: "text-[#7c3aed]",
    bg: "bg-[#ede9fe] dark:bg-[#2e1a4e]",
    border: "border-[#ddd6fe]",
    darkText: "dark:text-[#a78bfa]",
  },
  ກໍ່ສ້າງ: {
    color: "text-[#ea580c]",
    bg: "bg-[#fff7ed] dark:bg-[#3d1a00]",
    border: "border-[#fed7aa]",
    darkText: "dark:text-[#fb923c]",
  },
  ຂຸດຄົ້ນ: {
    color: "text-[#059669]",
    bg: "bg-[#d1fae5] dark:bg-[#052e16]",
    border: "border-[#a7f3d0]",
    darkText: "dark:text-[#34d399]",
  },
};

/* ─── Column visibility (toggleable header/body cells in the project table) ── */
// allowed: col_vis pref cache — fast-paint store for concession table column visibility (usePreference not yet wired here)
const CP_COLUMN_SETTINGS_KEY = "mts_concession_columns_v1";
interface CpColumnDef {
  key: string;
  label: string;
  alwaysVisible?: boolean;
  defaultHidden?: boolean;
}
const CP_ALL_COLUMNS: CpColumnDef[] = [
  { key: "no", label: "ລຳດັບ", alwaysVisible: true },
  { key: "company", label: "ຊື່ບໍລິສັດ/ໂຄງການສຳປະທານ", alwaysVisible: true },
  { key: "businessType", label: "ປະເພດວິສາຫະກິດ" },
  { key: "location", label: "ທີ່ຕັ້ງໂຄງການສຳປະທານ" },
  { key: "activity", label: "ກິດຈະການ" },
  { key: "minerals", label: "ປະເພດແຮ່ທາດ" },
  { key: "area", label: "ເນື້ອທີ່ສຳປະທານ (ha)" },
  { key: "projectValue", label: "ມູນຄ່າໂຄງການ" },
  { key: "contractPeriod", label: "ໄລຍະສັນຍາ" },
  { key: "activityStatus", label: "ສະຖານະໂຄງການ", alwaysVisible: true },
  { key: "projectStatus", label: "ສະຖານະສັນຍາ" },
  { key: "paymentStatus", label: "ສະຖານະການຊຳລະ" },
  // Legacy / advanced columns — hidden by default but still toggleable
  { key: "rate", label: "ອັດຕາ ($/Ha)", defaultHidden: true },
  { key: "remaining", label: "ເວລາທີ່ເຫຼືອ", defaultHidden: true },
  { key: "cat09", label: "ຄ່າສຳປະທານ (Cat09)", defaultHidden: true },
  { key: "action", label: "Action", alwaysVisible: true },
];
function cpLoadColumnVisibility(): Record<string, boolean> {
  try {
    const saved = localStorage.getItem(CP_COLUMN_SETTINGS_KEY); // allowed: col_vis pref cache — fast-paint store for concession table column visibility
    if (saved) {
      const parsed = JSON.parse(saved) as Record<string, boolean>;
      CP_ALL_COLUMNS.forEach((c) => {
        if (!(c.key in parsed)) parsed[c.key] = !c.defaultHidden;
        if (c.alwaysVisible) parsed[c.key] = true;
      });
      return parsed;
    }
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  const defaults: Record<string, boolean> = {};
  CP_ALL_COLUMNS.forEach((c) => {
    defaults[c.key] = c.alwaysVisible ? true : !c.defaultHidden;
  });
  return defaults;
}

const STAGE_CARD_COLORS: Record<
  string,
  { gradient: string; accent: string; icon: string }
> = {
  ຊອກຄົ້ນ: {
    gradient: "from-[#0ea5e9]/10 to-[#0284c7]/5",
    accent: "#0284c7",
    icon: "🔍",
  },
  ສຳຫຼວດ: {
    gradient: "from-[#06b6d4]/10 to-[#0891b2]/5",
    accent: "#0891b2",
    icon: "📡",
  },
  ວິພາກ: {
    gradient: "from-[#8b5cf6]/10 to-[#7c3aed]/5",
    accent: "#7c3aed",
    icon: "📋",
  },
  ກໍ່ສ້າງ: {
    gradient: "from-[#f97316]/10 to-[#ea580c]/5",
    accent: "#ea580c",
    icon: "🏗",
  },
  ຂຸດຄົ້ນ: {
    gradient: "from-[#10b981]/10 to-[#059669]/5",
    accent: "#059669",
    icon: "⛏",
  },
};

function normalizeProjectStage(value?: string | null): string {
  const compact = String(value ?? "")
    .replace(/\u200b/g, "")
    .replace(/\s+/g, "")
    .trim();

  if (!compact) return "";
  if (compact === "ຊອກຄົ້ນ") return "ຊອກຄົ້ນ";
  if (compact === "ສຳຫຼວດ" || compact === "ສໍາຫຼວດ") return "ສຳຫຼວດ";
  if (compact === "ວິພາກ") return "ວິພາກ";
  if (compact === "ກໍ່ສ້າງ") return "ກໍ່ສ້າງ";
  if (compact === "ຂຸດຄົ້ນ" || compact === "ຂຸດຄົ້ນ-ປຸງແຕ່ງ") return "ຂຸດຄົ້ນ";

  return String(value ?? "")
    .replace(/\u200b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function getProjectStage(c: any): string {
  try {
    const synced = JSON.parse(
      localStorage.getItem("mts_project_stages") || "{}", // allowed: col_vis pref cache — project stage overrides synced from admin; no dedicated API yet
    );
    const syncedStage = normalizeProjectStage(synced[String(c.id)]);
    if (syncedStage) return syncedStage;
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return normalizeProjectStage(c.activity || c.stage) || "ສຳຫຼວດ";
}

function getStageIndex(stage: string): number {
  return ORDERED_STAGES.indexOf(stage);
}

/**
 * Contract status — independent of project activity. The project activity
 * column is derived from quota/movement data; this column answers only
 * whether the concession contract is still within its date range.
 */
const CONTRACT_STATUSES = [
  "ຍັງຢູ່ໃນສັນຍາ",
  "ໝົດອາຍຸແລ້ວ",
] as const;
type ContractStatus = (typeof CONTRACT_STATUSES)[number];
const CONTRACT_STATUS_STYLE: Record<
  ContractStatus,
  { bg: string; color: string; border: string; dot: string }
> = {
  ຍັງຢູ່ໃນສັນຍາ: {
    bg: "bg-[#f0fdf4]",
    color: "text-[#16a34a]",
    border: "border-[#bbf7d0]",
    dot: "bg-[#16a34a]",
  },
  ໝົດອາຍຸແລ້ວ: {
    bg: "bg-[#fef2f2]",
    color: "text-[#dc2626]",
    border: "border-[#fecaca]",
    dot: "bg-[#dc2626]",
  },
};

const PROJECT_ACTIVITY_STATUS_STYLE: Record<
  ConcessionProjectActivityStatus,
  { bg: string; color: string; border: string; dot: string }
> = {
  [ACTIVE_PROJECT_ACTIVITY_STATUS]: {
    bg: "bg-[#ecfdf5]",
    color: "text-[#047857]",
    border: "border-[#a7f3d0]",
    dot: "bg-[#10b981]",
  },
  [INACTIVE_PROJECT_ACTIVITY_STATUS]: {
    bg: "bg-[#f8fafc] dark:bg-[#0f111a]",
    color: "text-[#64748b]",
    border: "border-[#cbd5e1]",
    dot: "bg-[#94a3b8]",
  },
};

function getContractStatus(c: any): ContractStatus {
  // Dates decide active vs expired. Tolerant of multiple field-name
  // conventions because the data-fetch layer normalises some rows
  // (signDate→contractDate, endDate→contractExpiry) but not all paths.
  const expiryRaw =
    c.contractExpiry || c.endDate || c.contractEnd || c.expiryDate || null;
  const expiry = expiryRaw ? new Date(expiryRaw) : null;
  if (expiry && !isNaN(expiry.getTime()) && expiry.getTime() < Date.now())
    return "ໝົດອາຍຸແລ້ວ";
  return "ຍັງຢູ່ໃນສັນຍາ";
}

/**
 * Human-readable "why" for the project-activity column.
 *
 * The underlying activity status is binary (has movement data, or not) — but
 * "ບໍ່ມີການເຄື່ອນໄຫວ" on its own never tells the reader WHY there is no
 * movement. Combine it with the contract status so each badge is
 * self-explanatory *without hovering*:
 *   • Active                  → ດຳເນີນການຢູ່ (has quota / sales / transport)
 *   • Inactive + in-contract  → ຍັງບໍ່ເລີ່ມດຳເນີນງານ (no data entered yet)
 *   • Inactive + expired      → ຢຸດດຳເນີນງານ (contract ended)
 *
 * The raw status enum is unchanged, so the activity filter + summary counters
 * keep grouping every inactive project under the same "ບໍ່ມີການເຄື່ອນໄຫວ"
 * umbrella — only the per-row display is enriched.
 */
type ProjectActivityDisplay = {
  status: ConcessionProjectActivityStatus;
  label: { lo: string; en: string };
  reason: { lo: string; en: string } | null;
  tooltip: { lo: string; en: string };
};

function getProjectActivityDisplay(
  c: any,
  activeProjectIds: ReadonlySet<number>,
): ProjectActivityDisplay {
  const status = getConcessionProjectActivityStatus(c, activeProjectIds);

  if (status === ACTIVE_PROJECT_ACTIVITY_STATUS) {
    return {
      status,
      label: { lo: "ດຳເນີນການຢູ່", en: "Active" },
      reason: null,
      tooltip: {
        lo: "ມີການເຄື່ອນໄຫວ: ພົບແຜນໂຄຕ້າປະຈຳປີ, ການຂາຍ, ການສຳແດງ ຫຼື ການຂົນສົ່ງໃນລະບົບ",
        en: "Active: has annual quota, sales, declaration or transport records",
      },
    };
  }

  // Inactive — read the contract status to explain the reason.
  const contractExpired = getContractStatus(c) === "ໝົດອາຍຸແລ້ວ";
  if (contractExpired) {
    return {
      status,
      label: { lo: "ຢຸດດຳເນີນງານ", en: "Stopped" },
      reason: { lo: "ໝົດສັນຍາແລ້ວ", en: "contract expired" },
      tooltip: {
        lo: "ບໍ່ມີການເຄື່ອນໄຫວ ເພາະສັນຍາສຳປະທານໝົດອາຍຸແລ້ວ — ຄວນຕໍ່ອາຍຸ ຫຼື ປິດໂຄງການ",
        en: "No movement because the concession contract has expired — renew or close the project",
      },
    };
  }

  return {
    status,
    label: { lo: "ຍັງບໍ່ເລີ່ມດຳເນີນງານ", en: "Not started" },
    reason: {
      lo: "ຍັງບໍ່ມີແຜນ/ຂາຍ/ຂົນສົ່ງ",
      en: "no quota, sales or transport yet",
    },
    tooltip: {
      lo: "ສັນຍາຍັງຢູ່ ແຕ່ຍັງບໍ່ພົບແຜນໂຄຕ້າ, ການຂາຍ ຫຼື ການຂົນສົ່ງໃນລະບົບ — ອາດຍັງບໍ່ໄດ້ເລີ່ມ ຫຼື ຍັງບໍ່ໄດ້ປ້ອນຂໍ້ມູນ",
      en: "Contract still valid but no quota, sales or transport recorded yet — not started, or not entered",
    },
  };
}

function getRemainingTime(
  expiryStr: string,
  lang: Lang,
): { text: string; type: "ok" | "warning" | "expired" } {
  if (!expiryStr) return { text: "—", type: "ok" };
  const expiry = new Date(expiryStr);
  if (isNaN(expiry.getTime())) return { text: "—", type: "ok" };
  const now = new Date();
  const diffMs = expiry.getTime() - now.getTime();
  if (diffMs < 0) return { text: t(L.expired, lang), type: "expired" };
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  const yrs = Math.floor(diffDays / 365);
  const mos = Math.floor((diffDays % 365) / 30);
  if (yrs > 0) {
    const txt = `${yrs} ${t(L.years, lang)} ${mos} ${t(L.months, lang)}`;
    return { text: txt, type: diffDays < 365 ? "warning" : "ok" };
  }
  return { text: `${mos} ${t(L.months, lang)}`, type: "warning" };
}

function getProgressPct(startStr: string, expiryStr: string): number {
  if (!startStr || !expiryStr) return 0;
  const start = new Date(startStr).getTime();
  const end = new Date(expiryStr).getTime();
  const now = Date.now();
  if (now >= end) return 100;
  if (now <= start) return 0;
  return Math.round(((now - start) / (end - start)) * 100);
}

interface PaymentFormData {
  id?: number;
  year: number;
  areHa: string;
  rateUsd: string;
  totalUsd: string;
  paidAmount: string;
  paymentDate: string;
  receiptNo: string;
  status: string;
  note: string;
  paymentType: string;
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

type AiConcessionInsight = {
  lo: string;
  en: string;
  type: "positive" | "negative" | "warning" | "info";
  metric?: string;
  icon: any;
};

function AiConcessionPanel({
  lang,
  stats,
  paymentRate,
  insights,
  alertCount,
}: {
  lang: Lang;
  stats: { total: number; active: number; expiringSoon: number };
  paymentRate: number;
  insights: AiConcessionInsight[];
  alertCount: number;
}) {
  const [expanded, setExpanded] = useState(true);

  const typeStyles = {
    positive: {
      bg: "bg-[#f0fdf4] dark:bg-[#0a2615]",
      text: "text-[#16a34a]",
      metricBg: "bg-[#dcfce7] dark:bg-[#14532d]",
    },
    negative: {
      bg: "bg-[#fef2f2] dark:bg-[#2a0a0a]",
      text: "text-[#dc2626]",
      metricBg: "bg-[#fee2e2] dark:bg-[#450a0a]",
    },
    warning: {
      bg: "bg-[#fffbeb] dark:bg-[#2a1f04]",
      text: "text-[#f59e0b]",
      metricBg: "bg-[#fef3c7] dark:bg-[#451a03]",
    },
    info: {
      bg: "bg-[#eff6ff] dark:bg-[#0c1e3b]",
      text: "text-[#2563eb]",
      metricBg: "bg-[#dbeafe] dark:bg-[#1e3a5f]",
    },
  };

  return (
    <div
      className="bg-gradient-to-br from-[#eef2ff] via-white to-[#f5f3ff] dark:from-[#1a1d2e] dark:via-[#1a1d2e] dark:to-[#1e1b3a] border border-[#c7d2fe] dark:border-[#3730a3] rounded-xl overflow-hidden"
      data-testid="ai-concession-panel"
    >
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-5 py-3.5"
        data-testid="btn-toggle-ai-concession"
      >
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] rounded-lg">
            <BrainCircuitIcon className="w-4 h-4 text-white" />
          </div>
          <span
            className={`font-semibold text-sm text-[#4f46e5] dark:text-[#a5b4fc] ${fontBase}`}
          >
            {lang === "lo"
              ? "AI ວິເຄາະໂຄງການສຳປະທານ"
              : "AI Concession Analysis"}
          </span>
          <span className="px-2 py-0.5 bg-[#4f46e5]/10 rounded-full text-[10px] font-bold text-[#4f46e5] font-['Inter',sans-serif]">
            {lang === "lo" ? "ອັດຕະໂນມັດ" : "Auto"}
          </span>
          <span className="px-2 py-0.5 bg-[#dc2626]/10 rounded-full text-[10px] font-bold text-[#dc2626] font-['Inter',sans-serif]">
            {formatNumber(alertCount)} {lang === "lo" ? "ແຈ້ງເຕືອນ" : "alerts"}
          </span>
        </div>
        {expanded ? (
          <ChevronUpIcon className="w-4 h-4 text-[#4f46e5]" />
        ) : (
          <ChevronDownIcon className="w-4 h-4 text-[#4f46e5]" />
        )}
      </button>

      {expanded && (
        <div className="px-5 pb-4">
          <div className="grid grid-cols-3 gap-3 mb-4">
            <div className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-3 border border-[#e2e8f0] dark:border-[#2d3348]/50 dark:border-[#2a2d3e]/50">
              <p className={`text-[10px] text-[#94a3b8] uppercase ${fontBase}`}>
                {lang === "lo" ? "ສຸຂະພາບລວມ" : "Overall Health"}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <div className="w-full bg-[#e2e8f0] dark:bg-[#334155] rounded-full h-2">
                  <div
                    className="bg-[#4f46e5] h-2 rounded-full"
                    style={{
                      width:
                        stats.total > 0
                          ? `${Math.round((stats.active / stats.total) * 100)}%`
                          : "0%",
                    }}
                  />
                </div>
                <span className="text-sm font-bold text-[#4f46e5] font-['Inter',sans-serif]">
                  {stats.total > 0
                    ? Math.round((stats.active / stats.total) * 100)
                    : 0}
                  %
                </span>
              </div>
            </div>
            <div className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-3 border border-[#e2e8f0] dark:border-[#2d3348]/50 dark:border-[#2a2d3e]/50">
              <p className={`text-[10px] text-[#94a3b8] uppercase ${fontBase}`}>
                {lang === "lo" ? "ຄວາມສ່ຽງໝົດອາຍຸ" : "Expiry Risk"}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-sm font-bold text-[#f59e0b] font-['Inter',sans-serif]">
                  {stats.expiringSoon}
                </span>
                <span className={`text-[11px] text-[#64748b] ${fontBase}`}>
                  {lang === "lo" ? "ໂຄງການ" : "projects"}
                </span>
              </div>
            </div>
            <div className="bg-white/60 dark:bg-[#12141f]/60 rounded-lg p-3 border border-[#e2e8f0] dark:border-[#2d3348]/50 dark:border-[#2a2d3e]/50">
              <p className={`text-[10px] text-[#94a3b8] uppercase ${fontBase}`}>
                {lang === "lo" ? "ອັດຕາຊຳລະ" : "Payment Rate"}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-sm font-bold text-[#059669] font-['Inter',sans-serif]">
                  {paymentRate.toFixed(0)}%
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {insights.map((insight, i) => {
              const style = typeStyles[insight.type];
              const IIcon = insight.icon;
              return (
                <div
                  key={i}
                  className={`flex items-start gap-3 p-3 rounded-lg ${style.bg} border border-transparent`}
                  data-testid={`ai-concession-insight-${i}`}
                >
                  <IIcon
                    className={`w-4 h-4 mt-0.5 flex-shrink-0 ${style.text}`}
                  />
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-xs text-[#1e293b] dark:text-[#e2e8f0] leading-relaxed ${fontBase}`}
                    >
                      {insight[lang]}
                    </p>
                  </div>
                  {insight.metric && (
                    <span
                      className={`flex-shrink-0 px-2 py-0.5 rounded-md text-[10px] font-bold font-['Inter','Noto_Sans_Lao',sans-serif] ${style.text} ${style.metricBg}`}
                    >
                      {insight.metric}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

type AiProjectInsight = {
  lo: string;
  en: string;
  type: "positive" | "negative" | "warning" | "info" | "suggestion";
  priority: "low" | "medium" | "high" | "critical";
};

function generateProjectInsights(
  c: any,
  payments: any[],
  paymentStatus: string,
): AiProjectInsight[] {
  const insights: AiProjectInsight[] = [];
  const now = new Date();
  const totalOwed = payments.reduce(
    (s: number, p: any) => s + parseFloat(p.totalUsd || "0"),
    0,
  );
  const totalPaid = payments.reduce(
    (s: number, p: any) => s + parseFloat(p.paidAmount || "0"),
    0,
  );
  const balance = totalOwed - totalPaid;
  const paymentRate = totalOwed > 0 ? (totalPaid / totalOwed) * 100 : 0;
  const area = parseFloat(c.area || "0");
  const ratePerHa =
    area > 0 && totalOwed > 0
      ? totalOwed / area / Math.max(payments.length, 1)
      : 0;

  if (c.contractExpiry) {
    const expiry = new Date(c.contractExpiry);
    const diffDays = Math.floor(
      (expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
    );
    if (diffDays < 0) {
      insights.push({
        lo: `ສັນຍາໝົດອາຍຸແລ້ວ ${Math.abs(diffDays)} ມື້ — ຕ້ອງຕໍ່ອາຍຸ ຫຼື ຢຸດການດຳເນີນງານ`,
        en: `Contract expired ${Math.abs(diffDays)} days ago — renewal or operations halt required`,
        type: "negative",
        priority: "critical",
      });
    } else if (diffDays < 180) {
      insights.push({
        lo: `ສັນຍາຈະໝົດອາຍຸໃນ ${diffDays} ມື້ — ແນະນຳເລີ່ມຂະບວນການຕໍ່ສັນຍາ`,
        en: `Contract expires in ${diffDays} days — recommend initiating renewal process`,
        type: "warning",
        priority: "high",
      });
    } else if (diffDays < 365) {
      insights.push({
        lo: `ສັນຍາຍັງເຫຼືອບໍ່ຮອດ 1 ປີ — ຄວນກະກຽມເອກະສານຕໍ່ສັນຍາ`,
        en: `Contract has less than 1 year remaining — prepare renewal documentation`,
        type: "info",
        priority: "medium",
      });
    }
  }

  if (balance > 0) {
    insights.push({
      lo: `ຍັງຄ້າງຊຳລະ $${balance.toLocaleString()} — ແນະນຳສົ່ງແຈ້ງເຕືອນ ແລະ ພິຈາລະນາມາດຕະການ`,
      en: `Outstanding balance of $${balance.toLocaleString()} — recommend sending reminder and considering enforcement`,
      type: "negative",
      priority: balance > 50000 ? "critical" : "high",
    });
  }

  if (paymentRate >= 95 && payments.length > 0) {
    insights.push({
      lo: `ອັດຕາການຊຳລະ ${paymentRate.toFixed(0)}% — ບໍລິສັດມີປະຫວັດການຊຳລະດີ`,
      en: `Payment rate at ${paymentRate.toFixed(0)}% — company has excellent payment history`,
      type: "positive",
      priority: "low",
    });
  } else if (paymentRate < 70 && payments.length > 0) {
    insights.push({
      lo: `ອັດຕາການຊຳລະພຽງ ${paymentRate.toFixed(0)}% — ຕ່ຳກວ່າມາດຕະຖານ 90%`,
      en: `Payment rate only ${paymentRate.toFixed(0)}% — below the 90% standard`,
      type: "warning",
      priority: "high",
    });
  }

  if (getProjectStage(c) === "ສຳຫຼວດ" && c.contractDate) {
    const startDate = new Date(c.contractDate);
    const yearsInExploration =
      (now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 365);
    if (yearsInExploration > 3) {
      insights.push({
        lo: `ຢູ່ຂັ້ນຕອນສຳຫຼວດ ມາ ${yearsInExploration.toFixed(1)} ປີ ແລ້ວ — ຄວນທົບທວນ ແລະ ຮຽກຮ້ອງແຜນກ້າວໜ້າ`,
        en: `In exploration stage for ${yearsInExploration.toFixed(1)} years — review and request progress plan`,
        type: "warning",
        priority: "medium",
      });
    }
  }

  if (area > 5000) {
    insights.push({
      lo: `ເນື້ອທີ່ ${area.toLocaleString()} ha — ໂຄງການຂະໜາດໃຫຍ່, ແນະນຳກວດກາສິ່ງແວດລ້ອມເປັນປະຈຳ`,
      en: `Area of ${area.toLocaleString()} ha — large-scale project, recommend regular environmental audits`,
      type: "suggestion",
      priority: "medium",
    });
  }

  if (ratePerHa > 0 && ratePerHa < 3) {
    insights.push({
      lo: `ອັດຕາຄ່າສຳປະທານ $${ratePerHa.toFixed(2)}/ha/ປີ — ຕ່ຳກວ່າມາດຕະຖານ, ແນະນຳປັບຂຶ້ນເມື່ອຕໍ່ສັນຍາ`,
      en: `Concession rate $${ratePerHa.toFixed(2)}/ha/yr — below standard, recommend increase on renewal`,
      type: "suggestion",
      priority: "medium",
    });
  }

  const minerals = c.minerals || [];
  const highValueMinerals = minerals.filter((m: string) =>
    ["ທອງຄຳ", "Gold", "ເພັດ", "Diamond", "ທອງແດງ", "Copper"].some((hv) =>
      normalizeSearchText(m).includes(normalizeSearchText(hv)),
    ),
  );
  if (highValueMinerals.length > 0) {
    insights.push({
      lo: `ມີແຮ່ທາດມູນຄ່າສູງ (${highValueMinerals.join(", ")}) — ແນະນຳຕິດຕາມການຜະລິດ ແລະ ລາຍຮັບຢ່າງໃກ້ຊິດ`,
      en: `High-value minerals (${highValueMinerals.join(", ")}) — recommend close production and revenue monitoring`,
      type: "info",
      priority: "medium",
    });
  }

  if (payments.length === 0) {
    insights.push({
      lo: `ຍັງບໍ່ມີບັນທຶກການຊຳລະ — ແນະນຳກວດສອບ ແລະ ບັນທຶກການຊຳລະ`,
      en: `No payment records found — recommend verifying and recording payments`,
      type: "warning",
      priority: "high",
    });
  }

  insights.sort((a, b) => {
    const order = { critical: 0, high: 1, medium: 2, low: 3 };
    return order[a.priority] - order[b.priority];
  });

  return insights;
}

function getComplianceScore(
  payments: any[],
  paymentStatus: string,
  c: any,
): number {
  let score = 100;
  if (paymentStatus === "overdue") score -= 30;
  else if (paymentStatus === "pending") score -= 10;
  if (payments.length === 0) score -= 20;
  const totalOwed = payments.reduce(
    (s: number, p: any) => s + parseFloat(p.totalUsd || "0"),
    0,
  );
  const totalPaid = payments.reduce(
    (s: number, p: any) => s + parseFloat(p.paidAmount || "0"),
    0,
  );
  if (totalOwed > 0 && totalPaid / totalOwed < 0.7) score -= 15;
  if (c.contractExpiry) {
    const diffDays =
      (new Date(c.contractExpiry).getTime() - Date.now()) /
      (1000 * 60 * 60 * 24);
    if (diffDays < 0) score -= 25;
    else if (diffDays < 180) score -= 10;
  }
  return Math.max(0, Math.min(100, score));
}

function getRiskLevel(
  score: number,
  lang: Lang,
): { label: string; color: string; bgColor: string } {
  if (score >= 80)
    return {
      label: t(L.aiRiskLow, lang),
      color: "text-[#16a34a]",
      bgColor: "bg-[#f0fdf4] dark:bg-[#0a2615]",
    };
  if (score >= 60)
    return {
      label: t(L.aiRiskMed, lang),
      color: "text-[#f59e0b]",
      bgColor: "bg-[#fffbeb] dark:bg-[#2a1f04]",
    };
  if (score >= 40)
    return {
      label: t(L.aiRiskHigh, lang),
      color: "text-[#f97316]",
      bgColor: "bg-[#fff7ed] dark:bg-[#2a1504]",
    };
  return {
    label: t(L.aiRiskCritical, lang),
    color: "text-[#dc2626]",
    bgColor: "bg-[#fef2f2] dark:bg-[#2a0a0a]",
  };
}

/* ─── License Documents Tab ─── */
function LicenseDocsTab({
  docs,
  setDocs,
  lang,
  fontBase,
}: {
  docs: any[];
  setDocs: (d: any[]) => void;
  lang: string;
  fontBase: string;
}) {
  const { toast } = useToast();
  const [form, setForm] = useState({
    name: "",
    docType: "ໃບອະນຸຍາດ",
    date: "",
    size: "",
  });
  const docTypes = ["ໃບອະນຸຍາດ", "ສຳເນົາ MOU", "ສັນຍາ", "ໃບຢັ້ງຢືນ", "ອື່ນໆ"];
  const add = () => {
    if (!form.name.trim()) {
      toast({
        title:
          lang === "lo" ? "ກະລຸນາປ້ອນຊື່ເອກະສານ" : "Please enter document name",
        variant: "destructive" as any,
      });
      return;
    }
    setDocs([...docs, { ...form }]);
    setForm({ name: "", docType: "ໃບອະນຸຍາດ", date: "", size: "" });
  };
  return (
    <div className="flex flex-col gap-4">
      <p className={`text-xs text-[#94a3b8] ${fontBase}`}>
        {lang === "lo"
          ? "ອັບໂຫລດ ແລະ ບັນທຶກເອກະສານ License ຂອງໂຄງການ"
          : "Upload and record project license documents"}
      </p>
      {/* Upload area */}
      <div className="border-2 border-dashed border-[#c7d2fe] dark:border-[#3730a3] rounded-xl p-6 text-center bg-[#f5f3ff]/40 dark:bg-[#1a1b2e]/40">
        <div className="flex flex-col items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-[#4f46e5]/10 flex items-center justify-center">
            <LayersIcon className="w-5 h-5 text-[#4f46e5]" />
          </div>
          <p className={`text-sm font-medium text-[#4f46e5] ${fontBase}`}>
            {lang === "lo"
              ? "ກົດເພື່ອເລືອກໄຟລ໌ ຫຼື ລາກມາວາງ"
              : "Click to select files or drag & drop"}
          </p>
          <p className={`text-xs text-[#94a3b8] ${fontBase}`}>
            PDF, JPG, PNG — ສູງສຸດ 30MB
          </p>
          <input
            type="file"
            multiple
            accept=".pdf,.jpg,.jpeg,.png"
            className="hidden"
            id="lic-file-input"
            onChange={(e) => {
              const files = Array.from(e.target.files || []);
              const newDocs = files.map((f) => ({
                name: f.name,
                docType: "ໃບອະນຸຍາດ",
                date: new Date().toISOString().split("T")[0],
                size: (f.size / 1024).toFixed(0) + " KB",
              }));
              setDocs([...docs, ...newDocs]);
              e.target.value = "";
            }}
          />
          <label
            htmlFor="lic-file-input"
            className={`mt-1 px-4 py-2 bg-[#4f46e5] text-white rounded-lg text-xs cursor-pointer hover:bg-[#4338ca] ${fontBase}`}
          >
            {lang === "lo" ? "ເລືອກໄຟລ໌" : "Select Files"}
          </label>
        </div>
      </div>
      {/* Manual add row */}
      <div className="bg-[#f8f9fc] dark:bg-[#12141f] rounded-xl p-3 border border-[#e2e8f0] dark:border-[#2d3348]">
        <p
          className={`text-xs font-medium text-[#475569] dark:text-[#94a3b8] mb-2 ${fontBase}`}
        >
          {lang === "lo" ? "ເພີ່ມລາຍການດ້ວຍຕົນເອງ" : "Add manually"}
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder={lang === "lo" ? "ຊື່ເອກະສານ *" : "Document name *"}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          />
          <select
            value={form.docType}
            onChange={(e) => setForm({ ...form, docType: e.target.value })}
            className={`h-8 px-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          >
            {docTypes.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </select>
          <input
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          />
          <button
            type="button"
            onClick={add}
            className={`h-8 px-4 bg-[#4f46e5] text-white rounded-lg text-xs hover:bg-[#4338ca] flex items-center justify-center gap-1 ${fontBase}`}
          >
            <PlusIcon className="w-3.5 h-3.5" />
            {lang === "lo" ? "ເພີ່ມ" : "Add"}
          </button>
        </div>
      </div>
      {/* Table */}
      {docs.length > 0 && (
        <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-[#f1f5f9] dark:bg-[#12141f]">
              <tr>
                <th
                  className={`text-left px-3 py-2 text-[#64748b] ${fontBase}`}
                >
                  #
                </th>
                <th
                  className={`text-left px-3 py-2 text-[#64748b] ${fontBase}`}
                >
                  {lang === "lo" ? "ຊື່ເອກະສານ" : "Document Name"}
                </th>
                <th
                  className={`text-left px-3 py-2 text-[#64748b] ${fontBase}`}
                >
                  {lang === "lo" ? "ປະເພດ" : "Type"}
                </th>
                <th
                  className={`text-left px-3 py-2 text-[#64748b] ${fontBase}`}
                >
                  {lang === "lo" ? "ວັນທີ" : "Date"}
                </th>
                <th
                  className={`text-left px-3 py-2 text-[#64748b] ${fontBase}`}
                >
                  {lang === "lo" ? "ຂະໜາດ" : "Size"}
                </th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {docs.map((d, i) => (
                <tr
                  key={i}
                  className="border-t border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8f9fc] dark:hover:bg-[#1a1d2e]"
                >
                  <td className={`px-3 py-2 text-[#94a3b8] ${fontBase}`}>
                    {i + 1}
                  </td>
                  <td
                    className={`px-3 py-2 text-[#1e293b] dark:text-white font-medium ${fontBase}`}
                  >
                    {d.name}
                  </td>
                  <td className={`px-3 py-2 text-[#4f46e5] ${fontBase}`}>
                    {d.docType}
                  </td>
                  <td className={`px-3 py-2 text-[#64748b] ${fontBase}`}>
                    {d.date || "—"}
                  </td>
                  <td className={`px-3 py-2 text-[#64748b] ${fontBase}`}>
                    {d.size || "—"}
                  </td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setDocs(docs.filter((_, j) => j !== i))}
                      className="text-[#ef4444] hover:text-red-700"
                    >
                      <Trash2Icon className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {docs.length === 0 && (
        <p className={`text-center text-xs text-[#94a3b8] py-4 ${fontBase}`}>
          {lang === "lo" ? "ຍັງບໍ່ມີເອກະສານ" : "No documents yet"}
        </p>
      )}
    </div>
  );
}

/* ─── Work Permit Tab ─── */
function WorkPermitTab({
  permits,
  setPermits,
  lang,
  fontBase,
}: {
  permits: any[];
  setPermits: (d: any[]) => void;
  lang: string;
  fontBase: string;
}) {
  const { toast } = useToast();
  const empty = {
    permitNo: "",
    fullName: "",
    nationality: "ລາວ",
    position: "",
    startDate: "",
    endDate: "",
    status: "active",
  };
  const [form, setForm] = useState({ ...empty });
  const add = () => {
    const missing: string[] = [];
    if (!form.permitNo.trim())
      missing.push(lang === "lo" ? "ເລກ Permit" : "Permit No");
    if (!form.fullName.trim())
      missing.push(lang === "lo" ? "ຊື່-ນາມສະກຸນ" : "Full Name");
    if (missing.length > 0) {
      toast({
        title:
          lang === "lo"
            ? `ກະລຸນາປ້ອນ: ${missing.join(", ")}`
            : `Please enter: ${missing.join(", ")}`,
        variant: "destructive" as any,
      });
      return;
    }
    setPermits([...permits, { ...form }]);
    setForm({ ...empty });
  };
  const statusColor = (s: string) =>
    s === "active"
      ? "bg-[#dcfce7] text-[#16a34a]"
      : s === "expired"
        ? "bg-[#fee2e2] text-[#dc2626]"
        : "bg-[#fef3c7] text-[#d97706]";
  return (
    <div className="flex flex-col gap-4">
      <p className={`text-xs text-[#94a3b8] ${fontBase}`}>
        {lang === "lo"
          ? "ລາຍລະອຽດ Work Permit ຂອງແຮງງານໃນໂຄງການ"
          : "Work permit details of project workers"}
      </p>
      <div className="bg-[#f8f9fc] dark:bg-[#12141f] rounded-xl p-3 border border-[#e2e8f0] dark:border-[#2d3348]">
        <p
          className={`text-xs font-medium text-[#475569] dark:text-[#94a3b8] mb-2 ${fontBase}`}
        >
          {lang === "lo" ? "ເພີ່ມ Work Permit ໃໝ່" : "Add New Work Permit"}
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-2">
          <input
            value={form.permitNo}
            onChange={(e) => setForm({ ...form, permitNo: e.target.value })}
            placeholder={lang === "lo" ? "ເລກ Permit *" : "Permit No *"}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          />
          <input
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            placeholder={lang === "lo" ? "ຊື່-ນາມສະກຸນ *" : "Full Name *"}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          />
          <input
            value={form.nationality}
            onChange={(e) => setForm({ ...form, nationality: e.target.value })}
            placeholder={lang === "lo" ? "ສັນຊາດ" : "Nationality"}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          />
          <input
            value={form.position}
            onChange={(e) => setForm({ ...form, position: e.target.value })}
            placeholder={lang === "lo" ? "ຕຳແໜ່ງ" : "Position"}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          />
          <input
            type="date"
            value={form.startDate}
            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
            placeholder={lang === "lo" ? "ວັນທີເລີ່ມ" : "Start date"}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          />
          <input
            type="date"
            value={form.endDate}
            onChange={(e) => setForm({ ...form, endDate: e.target.value })}
            placeholder={lang === "lo" ? "ວັນໝົດ" : "Expiry"}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className={`h-8 px-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs flex-1 ${fontBase}`}
          >
            <option value="active">
              {lang === "lo" ? "ໃຊ້ງານ" : "Active"}
            </option>
            <option value="pending">
              {lang === "lo" ? "ລໍຖ້າ" : "Pending"}
            </option>
            <option value="expired">
              {lang === "lo" ? "ໝົດອາຍຸ" : "Expired"}
            </option>
          </select>
          <button
            type="button"
            onClick={add}
            className={`h-8 px-5 bg-[#4f46e5] text-white rounded-lg text-xs hover:bg-[#4338ca] flex items-center gap-1 ${fontBase}`}
          >
            <PlusIcon className="w-3.5 h-3.5" />
            {lang === "lo" ? "ເພີ່ມ" : "Add"}
          </button>
        </div>
      </div>
      {permits.length > 0 ? (
        <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-[#f1f5f9] dark:bg-[#12141f]">
              <tr>
                {[
                  lang === "lo" ? "ເລກ Permit" : "Permit No",
                  lang === "lo" ? "ຊື່" : "Name",
                  lang === "lo" ? "ສັນຊາດ" : "Nationality",
                  lang === "lo" ? "ຕຳແໜ່ງ" : "Position",
                  lang === "lo" ? "ໝົດອາຍຸ" : "Expiry",
                  lang === "lo" ? "ສະຖານະ" : "Status",
                  "",
                ].map((h, i) => (
                  <th
                    key={i}
                    className={`text-left px-3 py-2 text-[#64748b] ${fontBase}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {permits.map((p, i) => (
                <tr
                  key={i}
                  className="border-t border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8f9fc] dark:hover:bg-[#1a1d2e]"
                >
                  <td
                    className={`px-3 py-2 font-medium text-[#1e293b] dark:text-white ${fontBase}`}
                  >
                    {p.permitNo}
                  </td>
                  <td className={`px-3 py-2 ${fontBase}`}>{p.fullName}</td>
                  <td className={`px-3 py-2 text-[#64748b] ${fontBase}`}>
                    {p.nationality}
                  </td>
                  <td className={`px-3 py-2 text-[#64748b] ${fontBase}`}>
                    {p.position || "—"}
                  </td>
                  <td className={`px-3 py-2 text-[#64748b] ${fontBase}`}>
                    {p.endDate || "—"}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${statusColor(p.status)}`}
                    >
                      {p.status}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() =>
                        setPermits(permits.filter((_, j) => j !== i))
                      }
                      className="text-[#ef4444] hover:text-red-700"
                    >
                      <Trash2Icon className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={`text-center text-xs text-[#94a3b8] py-4 ${fontBase}`}>
          {lang === "lo" ? "ຍັງບໍ່ມີ Work Permit" : "No work permits yet"}
        </p>
      )}
    </div>
  );
}

/* ─── Equipment Tab ─── */
function EquipmentTab({
  list,
  setList,
  lang,
  fontBase,
}: {
  list: any[];
  setList: (d: any[]) => void;
  lang: string;
  fontBase: string;
}) {
  const { toast } = useToast();
  const empty = {
    name: "",
    eqType: "ກົນຈັກໜັກ",
    qty: "1",
    serialNo: "",
    remark: "",
  };
  const [form, setForm] = useState({ ...empty });
  const eqTypes = [
    "ກົນຈັກໜັກ",
    "ອຸປະກອນ IT",
    "ລົດ",
    "ເຄື່ອງວັດແທກ",
    "ອຸປະກອນຄວາມປອດໄພ",
    "ອື່ນໆ",
  ];
  const add = () => {
    if (!form.name.trim()) {
      toast({
        title:
          lang === "lo"
            ? "ກະລຸນາປ້ອນຊື່ອຸປະກອນ"
            : "Please enter equipment name",
        variant: "destructive" as any,
      });
      return;
    }
    setList([...list, { ...form }]);
    setForm({ ...empty });
  };
  return (
    <div className="flex flex-col gap-4">
      <p className={`text-xs text-[#94a3b8] ${fontBase}`}>
        {lang === "lo"
          ? "ລາຍການອຸປະກອນທີ່ໃຊ້ໃນໂຄງການ"
          : "Equipment used in this project"}
      </p>
      <div className="bg-[#f8f9fc] dark:bg-[#12141f] rounded-xl p-3 border border-[#e2e8f0] dark:border-[#2d3348]">
        <p
          className={`text-xs font-medium text-[#475569] dark:text-[#94a3b8] mb-2 ${fontBase}`}
        >
          {lang === "lo" ? "ເພີ່ມອຸປະກອນ" : "Add Equipment"}
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder={lang === "lo" ? "ຊື່ອຸປະກອນ *" : "Name *"}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs col-span-2 sm:col-span-1 ${fontBase}`}
          />
          <select
            value={form.eqType}
            onChange={(e) => setForm({ ...form, eqType: e.target.value })}
            className={`h-8 px-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          >
            {eqTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
          <NumberInput
            value={form.qty}
            onChange={(v) => setForm({ ...form, qty: v })}
            allowDecimals={false}
            placeholder={lang === "lo" ? "ຈຳນວນ" : "Qty"}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          />
          <input
            value={form.serialNo}
            onChange={(e) => setForm({ ...form, serialNo: e.target.value })}
            placeholder={lang === "lo" ? "Serial No." : "Serial No."}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          />
          <button
            type="button"
            onClick={add}
            className={`h-8 px-4 bg-[#4f46e5] text-white rounded-lg text-xs hover:bg-[#4338ca] flex items-center justify-center gap-1 ${fontBase}`}
          >
            <PlusIcon className="w-3.5 h-3.5" />
            {lang === "lo" ? "ເພີ່ມ" : "Add"}
          </button>
        </div>
      </div>
      {list.length > 0 ? (
        <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-[#f1f5f9] dark:bg-[#12141f]">
              <tr>
                {[
                  "#",
                  lang === "lo" ? "ຊື່ອຸປະກອນ" : "Name",
                  lang === "lo" ? "ປະເພດ" : "Type",
                  lang === "lo" ? "ຈຳນວນ" : "Qty",
                  "Serial No.",
                  lang === "lo" ? "ໝາຍເຫດ" : "Remark",
                  "",
                ].map((h, i) => (
                  <th
                    key={i}
                    className={`text-left px-3 py-2 text-[#64748b] ${fontBase}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((eq, i) => (
                <tr
                  key={i}
                  className="border-t border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8f9fc] dark:hover:bg-[#1a1d2e]"
                >
                  <td className={`px-3 py-2 text-[#94a3b8] ${fontBase}`}>
                    {i + 1}
                  </td>
                  <td
                    className={`px-3 py-2 font-medium text-[#1e293b] dark:text-white ${fontBase}`}
                  >
                    {eq.name}
                  </td>
                  <td className={`px-3 py-2 text-[#4f46e5] ${fontBase}`}>
                    {eq.eqType}
                  </td>
                  <td className={`px-3 py-2 text-[#64748b] ${fontBase}`}>
                    {formatNumber(eq.qty)}
                  </td>
                  <td className={`px-3 py-2 text-[#64748b] ${fontBase}`}>
                    {eq.serialNo || "—"}
                  </td>
                  <td className={`px-3 py-2 text-[#64748b] ${fontBase}`}>
                    {eq.remark || "—"}
                  </td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setList(list.filter((_, j) => j !== i))}
                      className="text-[#ef4444] hover:text-red-700"
                    >
                      <Trash2Icon className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={`text-center text-xs text-[#94a3b8] py-4 ${fontBase}`}>
          {lang === "lo" ? "ຍັງບໍ່ມີຂໍ້ມູນອຸປະກອນ" : "No equipment added yet"}
        </p>
      )}
    </div>
  );
}

/* ─── Machinery Tab ─── */
function MachineryTab({
  list,
  setList,
  lang,
  fontBase,
}: {
  list: any[];
  setList: (d: any[]) => void;
  lang: string;
  fontBase: string;
}) {
  const { toast } = useToast();
  const empty = { name: "", model: "", qty: "1", power: "", remark: "" };
  const [form, setForm] = useState({ ...empty });
  const add = () => {
    if (!form.name.trim()) {
      toast({
        title:
          lang === "lo" ? "ກະລຸນາປ້ອນຊື່ກົນຈັກ" : "Please enter machine name",
        variant: "destructive" as any,
      });
      return;
    }
    setList([...list, { ...form }]);
    setForm({ ...empty });
  };
  return (
    <div className="flex flex-col gap-4">
      <p className={`text-xs text-[#94a3b8] ${fontBase}`}>
        {lang === "lo"
          ? "ລາຍການກົນຈັກ ແລະ ກົນຈັກໜັກທີ່ໃຊ້ໃນໂຄງການ"
          : "Heavy machinery used in this project"}
      </p>
      <div className="bg-[#f8f9fc] dark:bg-[#12141f] rounded-xl p-3 border border-[#e2e8f0] dark:border-[#2d3348]">
        <p
          className={`text-xs font-medium text-[#475569] dark:text-[#94a3b8] mb-2 ${fontBase}`}
        >
          {lang === "lo" ? "ເພີ່ມກົນຈັກ" : "Add Machinery"}
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder={lang === "lo" ? "ຊື່ກົນຈັກ *" : "Machine Name *"}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs col-span-2 sm:col-span-1 ${fontBase}`}
          />
          <input
            value={form.model}
            onChange={(e) => setForm({ ...form, model: e.target.value })}
            placeholder={lang === "lo" ? "ຮຸ່ນ / Model" : "Model"}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          />
          <NumberInput
            value={form.qty}
            onChange={(v) => setForm({ ...form, qty: v })}
            allowDecimals={false}
            placeholder={lang === "lo" ? "ຈຳນວນ" : "Qty"}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          />
          <input
            value={form.power}
            onChange={(e) => setForm({ ...form, power: e.target.value })}
            placeholder={lang === "lo" ? "ກຳລັງ (HP/kW)" : "Power (HP/kW)"}
            className={`h-8 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs ${fontBase}`}
          />
          <button
            type="button"
            onClick={add}
            className={`h-8 px-4 bg-[#4f46e5] text-white rounded-lg text-xs hover:bg-[#4338ca] flex items-center justify-center gap-1 ${fontBase}`}
          >
            <PlusIcon className="w-3.5 h-3.5" />
            {lang === "lo" ? "ເພີ່ມ" : "Add"}
          </button>
        </div>
      </div>
      {list.length > 0 ? (
        <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-[#f1f5f9] dark:bg-[#12141f]">
              <tr>
                {[
                  "#",
                  lang === "lo" ? "ຊື່ກົນຈັກ" : "Machine",
                  lang === "lo" ? "ຮຸ່ນ" : "Model",
                  lang === "lo" ? "ຈຳນວນ" : "Qty",
                  lang === "lo" ? "ກຳລັງ" : "Power",
                  lang === "lo" ? "ໝາຍເຫດ" : "Remark",
                  "",
                ].map((h, i) => (
                  <th
                    key={i}
                    className={`text-left px-3 py-2 text-[#64748b] ${fontBase}`}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {list.map((m, i) => (
                <tr
                  key={i}
                  className="border-t border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8f9fc] dark:hover:bg-[#1a1d2e]"
                >
                  <td className={`px-3 py-2 text-[#94a3b8] ${fontBase}`}>
                    {i + 1}
                  </td>
                  <td
                    className={`px-3 py-2 font-medium text-[#1e293b] dark:text-white ${fontBase}`}
                  >
                    {m.name}
                  </td>
                  <td className={`px-3 py-2 text-[#64748b] ${fontBase}`}>
                    {m.model || "—"}
                  </td>
                  <td className={`px-3 py-2 text-[#64748b] ${fontBase}`}>
                    {formatNumber(m.qty)}
                  </td>
                  <td className={`px-3 py-2 text-[#64748b] ${fontBase}`}>
                    {m.power || "—"}
                  </td>
                  <td className={`px-3 py-2 text-[#64748b] ${fontBase}`}>
                    {m.remark || "—"}
                  </td>
                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() => setList(list.filter((_, j) => j !== i))}
                      className="text-[#ef4444] hover:text-red-700"
                    >
                      <Trash2Icon className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className={`text-center text-xs text-[#94a3b8] py-4 ${fontBase}`}>
          {lang === "lo" ? "ຍັງບໍ່ມີຂໍ້ມູນກົນຈັກ" : "No machinery added yet"}
        </p>
      )}
    </div>
  );
}

export default function ConcessionProjectPage() {
  const { language: lang } = useLanguage();
  const { toast } = useToast();
  const { label: stageLabel } = useProjectStages();
  const [, navTo] = useLocation();
  const [search, setSearch] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get("company") || "";
    } catch (err) {
      console.error("Failed to parse URL search params", err);
      return "";
    }
  });
  const [stageFilter, setStageFilter] = useState("all");
  // Project activity filter: quota/movement-linked status shown in the
  // "ສະຖານະໂຄງການ" column.
  const [activityStatusFilter, setActivityStatusFilter] = useState<
    ConcessionProjectActivityStatus | "all"
  >("all");
  // Contract status filter driven by contract expiry dates.
  // "all" | one of CONTRACT_STATUSES. Combined (AND) with stageFilter.
  const [statusFilter, setStatusFilter] = useState<string>("all");
  // Payment-status filter: "all" | "paid" | "overdue" | "pending".
  const [paymentFilter, setPaymentFilter] = useState<string>("all");
  // Quick Payment View popup target (project), null = closed.
  const [quickPayProject, setQuickPayProject] = useState<any | null>(null);
  // Project whose location is shown in the map modal (null = closed).
  const [mapModalProject, setMapModalProject] = useState<any | null>(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [openFilterDd, setOpenFilterDd] = useState<
    "stage" | "activityStatus" | "status" | "payment" | null
  >(null);
  const stageBtnRef = useRef<HTMLButtonElement>(null);
  const statusBtnRef = useRef<HTMLButtonElement>(null);
  const paymentBtnRef = useRef<HTMLButtonElement>(null);
  const [page, setPage] = useState(1);
  // Page size selector — 0 means "show all". Mirrors the Company Management
  // table footer so both list pages share the same UX.
  const [pageSize, setPageSize] = useState<number>(10);
  const isShowAllPage = pageSize === 0;
  // Bulk selection — keyed on the company id so it survives sort/filter.
  const concessionBulkSel = useBulkSelection<number | string>();
  const [showBulkDeleteConfirm, setShowBulkDeleteConfirm] = useState(false);
  const [bulkDeleteBusy, setBulkDeleteBusy] = useState(false);
  // Single-row delete (kebab menu → ລຶບໂຄງການ). Stores the pending target
  // so the confirm modal can display its name. `busy` blocks the modal
  // and the kebab button while the DELETE is in-flight.
  const [pendingDeleteRow, setPendingDeleteRow] = useState<{
    id: number;
    name: string;
  } | null>(null);
  const [singleDeleteBusy, setSingleDeleteBusy] = useState(false);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeRef = useRef<HTMLDivElement>(null);
  // Outside-click handled by the AnchoredDropdown portal wrapper.

  const [showPaymentModal, setShowPaymentModal] = useState<number | null>(null);
  const [editingPaymentId, setEditingPaymentId] = useState<number | null>(null);
  const [paymentForm, setPaymentForm] = useState<PaymentFormData>({
    year: new Date().getFullYear(),
    areHa: "",
    rateUsd: "5",
    totalUsd: "0",
    paidAmount: "",
    paymentDate: "",
    receiptNo: "",
    status: "paid",
    note: "",
    paymentType: "ຄ່າສຳປະທານ",
  });


  const [reminderCompany, setReminderCompany] = useState<any>(null);
  const [reminderMessage, setReminderMessage] = useState("");
  const [reminderMethod, setReminderMethod] = useState<"email" | "system">(
    "system",
  );
  const [sendingReminder, setSendingReminder] = useState(false);

  const [expandedRow, setExpandedRow] = useState<number | null>(null);
  const [expandedRowTab, setExpandedRowTab] = useState<
    Record<number, "finance" | "permits" | "billing">
  >({});
  type BillingNotice = BillingNoticeRecord;
  type BillingNoticeLogRow = {
    noticeId: string;
    channel: "email" | "sms";
    status: "sent" | "failed";
  };
  const [billingNotices, setBillingNotices] = useState<
    Record<number, BillingNotice[]>
  >({});
  const [openActionMenuId, setOpenActionMenuId] = useState<number | null>(null);
  // Single ref that points at whichever row's kebab button is currently open.
  // AnchoredDropdown reads this to position the portal overlay.
  const actionBtnRef = useRef<HTMLButtonElement | null>(null);
  const [viewCertNotice, setViewCertNotice] = useState<{
    notice: BillingNotice;
    company: any;
  } | null>(null);
  const [viewCertPaid, setViewCertPaid] = useState<{
    notice: BillingNotice;
    company: any;
  } | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "map">("list");
  // Read-status for the concession-project rows (drives the NEW pill /
  // amber row tint and decreases the sidebar badge on click).
  const concessionReadStatus = useReadStatus("concessions");
  // Column visibility (mirrors CompanyManagementPage pattern)
  const [cpColumnVisibility, setCpColumnVisibility] = useState<
    Record<string, boolean>
  >(cpLoadColumnVisibility);
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  // Inline filter panel toggle — replaces the three separate
  // AnchoredDropdown filter buttons (Stage / Status / Payment).
  // When true, the inline panel slides down below the toolbar with
  // all three dropdowns; when false the panel collapses. Mirrors
  // CompanyManagementPage's filter consolidation pattern.
  const [showFilters, setShowFilters] = useState(false);
  const cpColumnSettingsRef = useRef<HTMLDivElement>(null);
  const cpToggleColumn = useCallback((key: string) => {
    setCpColumnVisibility((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem(CP_COLUMN_SETTINGS_KEY, JSON.stringify(next)); // allowed: col_vis pref cache — fast-paint store for concession table column visibility
      } catch (err) {
        console.warn("[Ignored Error]", err);
      }
      return next;
    });
  }, []);
  const cpIsColVisible = useCallback(
    (key: string) => cpColumnVisibility[key] !== false,
    [cpColumnVisibility],
  );
  // Outside-click handled by the AnchoredDropdown portal wrapper.
  const [paymentOrderCompany, setPaymentOrderCompany] = useState<any | null>(
    null,
  );
  const [payOrderFormNo, setPayOrderFormNo] = useState("5038-/");
  const [payOrderYear, setPayOrderYear] = useState(
    new Date().getFullYear().toString(),
  );
  const [payOrderDate, setPayOrderDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [payOrderRate, setPayOrderRate] = useState("5");
  const [payOrderPeriod, setPayOrderPeriod] = useState("1");
  const [payOrderNote, setPayOrderNote] = useState("");
  const [payOrderRefNo, setPayOrderRefNo] = useState("");

  // Master company list for the create-project dropdown.
  const { data: masterCompanyList = [] } = useQuery<any[]>({
    queryKey: ["/api/companies", "master-list-for-concession"],
    queryFn: async () => {
      const res = await fetch("/api/companies", { credentials: "include" });
      if (!res.ok) return [];
      const json = await res.json();
      return Array.isArray(json)
        ? json
        : Array.isArray(json?.data)
          ? json.data
          : [];
    },
  });
  const companyDropdownOptions = useMemo(
    () =>
      (masterCompanyList || [])
        .map((c: any) => ({
          value: String(c?.nameLao ?? c?.nameEn ?? c?.id ?? ""),
          label: [
            c?.nameLao || c?.nameEn || `#${c?.id}`,
            c?.businessRegNo
              ? `(${c.businessRegNo})`
              : c?.tin
                ? `(TIN ${c.tin})`
                : "",
          ]
            .filter(Boolean)
            .join(" "),
          tin: c?.tin || "",
          nameLao: c?.nameLao || "",
          nameEn: c?.nameEn || "",
        }))
        .filter((o) => o.value),
    [masterCompanyList],
  );

  const { data: companies = [] } = useQuery<any[]>({
    queryKey: ["/api/concession-projects", "all"],
    queryFn: async () => {
      // API enforces pageSize<=100 (lib/pagination.ts:MAX_PAGE_SIZE); fetch
      // every page in parallel to see all projects.
      const rawItems = await fetchAllPages<any>("/api/concession-projects");
      return rawItems.map((item: any) => {
        const normalizedStage = normalizeProjectStage(
          item.activity ?? item.stage ?? "",
        );

        return {
          ...item,
          nameLao: item.companyName ?? item.nameLao ?? "",
          // Project display name — `description` carries the concession
          // project's name in the DB (there is no dedicated name column),
          // so prefer it over the owning company's name.
          concessionName:
            item.concessionName ?? item.description ?? item.companyName ?? "",
          area:
            item.concessionArea != null
              ? String(item.concessionArea)
              : (item.area ?? ""),
          concessionArea:
            item.concessionArea != null
              ? String(item.concessionArea)
              : (item.area ?? ""),
          rentRatePerHa: item.rentRatePerHa ?? item.rentalRatePerHa ?? null,
          projectValue:
            item.projectValue != null && item.projectValue !== ""
              ? Number(item.projectValue)
              : null,
          minerals: item.mineralType
            ? String(item.mineralType)
                .split(/[,;،]/)
                .map((s: string) => s.trim())
                .filter(Boolean)
            : Array.isArray(item.minerals)
              ? item.minerals
              : item.minerals
                ? [item.minerals]
                : [],
          contractDate: item.signDate ?? item.contractDate ?? "",
          contractExpiry: item.endDate ?? item.contractExpiry ?? "",
          province: item.province ?? "",
          district: item.district ?? "",
          village: item.village ?? "",
          activity: normalizedStage,
          stage: normalizedStage,
        };
      });
    },
  });
  const { data: quotaSummaryRows = [] } = useQuotaSummary();
  const activeConcessionProjectIds = useMemo(
    () => buildActiveConcessionProjectIdSet(quotaSummaryRows),
    [quotaSummaryRows],
  );
  const { data: concessionFees = [] } = useQuery<any[]>({
    queryKey: ["/api/concession-fees"],
  });
  // Live activities list from the master-data tab. The create / edit
  // form's "ກິດຈະການ" dropdown is populated from here so admins control
  // the option set through master-data, not a hardcoded constant. We
  // fall back to ORDERED_STAGES if the fetch fails so the form keeps
  // working offline / pre-seed.
  const { data: masterActivities = [] } = useQuery<
    Array<{ id: number; nameLao: string; nameEn: string; status: string }>
  >({
    queryKey: ["/api/master-data/activities"],
    queryFn: async () => {
      const res = await fetch("/api/master-data/activities?activeOnly=1", {
        credentials: "include",
      });
      if (!res.ok) return [];
      const body = await res.json();
      return Array.isArray(body) ? body : (body?.data ?? []);
    },
  });
  const activityOptions = useMemo(() => {
    const fromMaster = masterActivities
      .filter((a) => a.status === "active")
      .map((a) => ({
        value: a.nameLao,
        label: lang === "lo" || !a.nameEn ? a.nameLao : `${a.nameLao} (${a.nameEn})`,
      }));
    if (fromMaster.length > 0) return fromMaster;
    return ORDERED_STAGES.map((s) => ({ value: s, label: stageLabel(s) }));
  }, [masterActivities, lang]);
  const concessionFeePolicy = useConcessionFeePolicy();
  // Master list of companies (from /api/companies). Used to populate the
  // searchable dropdown when creating a new concession project, so users can
  // pick an existing company instead of retyping the name.
  const { data: companyMaster = [] } = useQuery<any[]>({
    queryKey: ["/api/companies"],
    queryFn: async () => {
      const res = await fetch("/api/companies", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load companies");
      const json = await res.json();
      return json.data || json;
    },
  });
  const { data: billingNoticeRows = [] } = useQuery<BillingNotice[]>({
    queryKey: ["/api/notifications/billing-notices"],
    queryFn: async () => {
      const res = await fetch("/api/notifications/billing-notices", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load billing notices");
      return await res.json();
    },
  });
  const { data: billingNoticeLogs = [] } = useQuery<BillingNoticeLogRow[]>({
    queryKey: ["/api/notifications/logs", "billing"],
    queryFn: async () => {
      const res = await fetch("/api/notifications/logs?limit=500", { credentials: "include" });
      if (!res.ok) throw new Error("Failed to load notification logs");
      return await res.json();
    },
  });


  const allPayments = useMemo(() => {
    // Derive the fiscal year from the fee's real period instead of the wall
    // clock. Stamping every historical row with new Date().getFullYear()
    // caused per-year obligation matching (getAnnualObligations / payment
    // status) to mark every non-current year overdue/fined. payment_period is
    // free-text, so pull the first 4-digit year out of it; only fall back to
    // the current year when no year can be parsed.
    const deriveFeeYear = (fee: any): number => {
      const m = String(fee.payment_period ?? "").match(/(?:19|20)\d{2}/);
      if (m) return parseInt(m[0], 10);
      const explicit = Number(fee.year ?? fee.fiscal_year);
      if (Number.isFinite(explicit) && explicit > 1900) return explicit;
      return new Date().getFullYear();
    };
    return concessionFees.map((fee: any) => {
      const owed = parseFloat(fee.contract_usd || "0") || 0;
      const paid =
        (parseFloat(fee.central_usd || "0") || 0) +
        (parseFloat(fee.provincial_usd || "0") || 0);
      return {
        id: fee.id,
        companyId: fee.company_id,
        concessionProjectId: fee.company_id,
        totalUsd: owed.toString(),
        paidAmount: paid.toString(),
        status:
          paid >= owed && owed > 0 ? "paid" : paid > 0 ? "pending" : "overdue",
        year: deriveFeeYear(fee),
        paymentType: "Annual Fee",
      };
    });
  }, [concessionFees]);

  const syncedBillingNotices = useMemo(() => {
    const sentByNotice: globalThis.Map<
      string,
      { emailSent: boolean; smsSent: boolean }
    > = new globalThis.Map();

    billingNoticeLogs.forEach((log) => {
      if (log.status !== "sent") return;
      const flags = sentByNotice.get(log.noticeId) || {
        emailSent: false,
        smsSent: false,
      };
      if (log.channel === "email") flags.emailSent = true;
      if (log.channel === "sms") flags.smsSent = true;
      sentByNotice.set(log.noticeId, flags);
    });

    const grouped: Record<number, BillingNotice[]> = {};
    billingNoticeRows.forEach((row) => {
      const flags = sentByNotice.get(row.id) || {
        emailSent: false,
        smsSent: false,
      };
      const notice: BillingNotice = {
        ...row,
        emailSent: flags.emailSent,
        smsSent: flags.smsSent,
      };
      if (!grouped[row.companyId]) grouped[row.companyId] = [];
      grouped[row.companyId].push(notice);
    });

    Object.values(grouped).forEach((notices) => {
      notices.sort(
        (a, b) =>
          new Date(a.issueDate).getTime() - new Date(b.issueDate).getTime(),
      );
    });

    return grouped;
  }, [billingNoticeRows, billingNoticeLogs]);

  useEffect(() => {
    setBillingNotices(syncedBillingNotices);
  }, [syncedBillingNotices]);
  const {
    summary: masterSummary,
    companies: masterCompanies,
    loading: masterLoading,
  } = useMasterData();
  const masterByTin = useMemo((): Record<
    string,
    { total_paid: number; filing_count: number }
  > => {
    const m: Record<string, { total_paid: number; filing_count: number }> = {};
    masterCompanies.forEach((c) => {
      m[c.tin] = { total_paid: c.total_paid, filing_count: c.filing_count };
    });
    return m;
  }, [masterCompanies]);

  const cat09Companies = useMemo(
    () =>
      masterCompanies
        .filter((mc) => mc.category_summary.some((cs) => cs.code === "09"))
        .map((mc) => ({
          tin: mc.tin,
          co_nm: mc.co_nm,
          busn_opr_stat_tp: mc.busn_opr_stat_tp,
          total_paid: mc.total_paid,
          cat09Total:
            mc.category_summary.find((cs) => cs.code === "09")?.total ?? 0,
          cat09Count:
            mc.category_summary.find((cs) => cs.code === "09")?.count ?? 0,
        }))
        .sort((a, b) => b.cat09Total - a.cat09Total),
    [masterCompanies],
  );

  const cat09ByTin = useMemo(() => {
    const m: Record<string, { cat09Total: number; cat09Count: number }> = {};
    cat09Companies.forEach((mc) => {
      m[mc.tin] = { cat09Total: mc.cat09Total, cat09Count: mc.cat09Count };
    });
    return m;
  }, [cat09Companies]);

  const createPayment = useMutation({
    mutationFn: (data: any) =>
      apiRequest("POST", "/api/concession-payments", data),
    onSuccess: () => {
      // The payment figures rendered on this page derive from the
      // concession-fees query (allPayments), so invalidate THAT key — the
      // /api/concession-payments key backs no query and refetched nothing.
      queryClient.invalidateQueries({ queryKey: ["/api/concession-fees"] });
      setShowPaymentModal(null);
      setEditingPaymentId(null);
      toast({
        variant: "success",
        title: lang === "lo" ? "ບັນທຶກສຳເລັດ" : "Saved successfully",
      });
    },
  });

  const updatePayment = useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) =>
      apiRequest("PATCH", `/api/concession-payments/${id}`, data),
    onSuccess: () => {
      // The payment figures rendered on this page derive from the
      // concession-fees query (allPayments), so invalidate THAT key — the
      // /api/concession-payments key backs no query and refetched nothing.
      queryClient.invalidateQueries({ queryKey: ["/api/concession-fees"] });
      setShowPaymentModal(null);
      setEditingPaymentId(null);
      toast({
        variant: "success",
        title: lang === "lo" ? "ອັບເດດສຳເລັດ" : "Updated successfully",
      });
    },
  });

  const deletePayment = useMutation({
    mutationFn: (id: number) =>
      apiRequest("DELETE", `/api/concession-payments/${id}`),
    onSuccess: () => {
      // The payment figures rendered on this page derive from the
      // concession-fees query (allPayments), so invalidate THAT key — the
      // /api/concession-payments key backs no query and refetched nothing.
      queryClient.invalidateQueries({ queryKey: ["/api/concession-fees"] });
      toast({
        variant: "error",
        title: lang === "lo" ? "ລຶບສຳເລັດ" : "Deleted successfully",
      });
    },
  });



  const paymentsByCompany = useMemo(() => {
    const map: Record<number, any[]> = {};
    allPayments.forEach((p: any) => {
      if (!map[p.companyId]) map[p.companyId] = [];
      map[p.companyId]?.push(p);
    });
    Object.values(map).forEach((arr) => arr.sort((a, b) => b.year - a.year));
    return map;
  }, [allPayments]);

  const feesByCompanyName = useMemo(() => {
    const map: Record<string, any[]> = {};
    concessionFees.forEach((f: any) => {
      const key = normalizeSearchText(
        (f.company_name_lao || f.company_name || "").trim(),
      );
      if (!key) return;
      if (!map[key]) map[key] = [];
      map[key]?.push(f);
    });
    return map;
  }, [concessionFees]);

  const getCompanyPaymentStatus = (
    companyId: number,
  ): "paid" | "pending" | "overdue" => {
    const payments = paymentsByCompany[companyId] || [];
    const currentYear = new Date().getFullYear();
    const thisYearPayment = payments.find((p: any) => p.year === currentYear);
    if (thisYearPayment && thisYearPayment.status === "paid") return "paid";
    if (thisYearPayment && thisYearPayment.status === "pending")
      return "pending";
    if (!thisYearPayment) return "pending";
    return "overdue";
  };

  const TODAY_TS = Date.now();

  const companiesById = useMemo(() => {
    const map: Record<number, any> = {};
    for (const company of companies) {
      if (company?.id != null) map[company.id] = company;
    }
    return map;
  }, [companies]);

  const getDetailedPaymentStatus = (companyId: number) => {
    const payments = paymentsByCompany[companyId] || [];
    const owedUSD = payments.reduce(
      (s: number, p: any) => s + parseFloat(p.totalUsd || "0"),
      0,
    );
    const paidUSD = payments.reduce(
      (s: number, p: any) => s + parseFloat(p.paidAmount || "0"),
      0,
    );
    const fx = concessionFeePolicy.usdToLakRate || 21_000;
    const company = companiesById[companyId];
    const contractStartStr: string | null = company?.contractDate || null;
    const projectValueUSD = company?.projectValue
      ? Number(company.projectValue)
      : 0;
    const contractStarted =
      !!contractStartStr &&
      TODAY_TS >= new Date(contractStartStr).getTime();

    let outstandingUSD = Math.max(0, owedUSD - paidUSD);
    let usingImplicitObligation = false;
    if (payments.length === 0 && contractStarted && projectValueUSD > 0) {
      outstandingUSD = projectValueUSD;
      usingImplicitObligation = true;
    }

    const outstandingLAK = outstandingUSD * fx;
    const notices = billingNotices[companyId] || [];
    const latest = notices.length ? notices[notices.length - 1] : null;
    const noticeDate = latest?.issueDate || null;
    const demandDate = latest?.demandDate || null;
    const penaltyResult =
      contractStartStr && projectValueUSD > 0
        ? computePenaltyUSD({
            contractStart: contractStartStr,
            totalValueUSD: projectValueUSD,
            outstandingUSD,
            policy: concessionFeePolicy,
          })
        : { monthsLate: 0, penaltyUSD: 0, capped: false };
    const penaltyLAK = penaltyResult.penaltyUSD * fx;
    const penaltyDays = Math.round(penaltyResult.monthsLate * 30);

    if (outstandingLAK <= 0) {
      return {
        status: "paid" as const,
        outstandingLAK: 0,
        outstandingUSD: 0,
        penaltyLAK: 0,
        penaltyUSD: 0,
        penaltyDays: 0,
        monthsLate: 0,
        capped: false,
        noticeDate,
        demandDate,
        usingImplicitObligation: false,
      };
    }

    if (penaltyResult.penaltyUSD > 0) {
      return {
        status: "fined" as const,
        outstandingLAK,
        outstandingUSD,
        penaltyLAK,
        penaltyUSD: penaltyResult.penaltyUSD,
        penaltyDays,
        monthsLate: penaltyResult.monthsLate,
        capped: penaltyResult.capped,
        noticeDate,
        demandDate,
        usingImplicitObligation,
      };
    }

    if (contractStarted) {
      return {
        status: "overdue" as const,
        outstandingLAK,
        outstandingUSD,
        penaltyLAK: 0,
        penaltyUSD: 0,
        penaltyDays: 0,
        monthsLate: 0,
        capped: false,
        noticeDate,
        demandDate,
        usingImplicitObligation,
      };
    }

    return {
      status: "pending" as const,
      outstandingLAK,
      outstandingUSD,
      penaltyLAK: 0,
      penaltyUSD: 0,
      penaltyDays: 0,
      monthsLate: 0,
      capped: false,
      noticeDate,
      demandDate,
      usingImplicitObligation,
    };
  };

  type AnnualObligation = {
    year: number;
    feeType: "concession" | "fund";
    amountUSD: number;
    paidUSD: number;
    outstandingUSD: number;
    outstandingLAK: number;
    penaltyUSD: number;
    penaltyLAK: number;
    monthsLate: number;
    capped: boolean;
    dueDate: string;
    penaltyStartDate: string;
    status: "scheduled" | "pending" | "overdue" | "fined" | "paid";
    noticeId?: string;
  };

  const getNoticeYear = (notice: BillingNotice): number => {
    const snapshotYear = Number((notice.formSnapshot as any)?.year);
    if (Number.isFinite(snapshotYear) && snapshotYear > 1900) {
      return snapshotYear;
    }
    const issuedYear = new Date(notice.issueDate || "").getFullYear();
    return Number.isFinite(issuedYear)
      ? issuedYear
      : new Date().getFullYear();
  };

  const getAnnualObligations = (companyId: number): AnnualObligation[] => {
    const company = companiesById[companyId];
    if (!company) return [];
    const fx = concessionFeePolicy.usdToLakRate || 21_000;
    const payments = paymentsByCompany[companyId] || [];
    const notices = billingNotices[companyId] || [];
    const obligations: AnnualObligation[] = [];

    const projectValueUSD = company.projectValue
      ? Number(company.projectValue)
      : 0;
    const contractStartStr: string | null = company.contractDate || null;
    const contractExpiryStr: string | null = company.contractExpiry || null;

    if (contractStartStr && projectValueUSD > 0) {
      const startYear = new Date(contractStartStr).getFullYear();
      const expiryYear = contractExpiryStr
        ? new Date(contractExpiryStr).getFullYear()
        : new Date().getFullYear() + 1;

      if (Number.isFinite(startYear) && Number.isFinite(expiryYear)) {
        for (let year = startYear; year <= expiryYear; year++) {
          const yearStartIso = `${year}-01-01`;
          const paidUSD = payments
            .filter((p: any) => {
              if (p.year !== year) return false;
              const paymentType = String(p.paymentType || "").toLowerCase();
              return (
                !paymentType ||
                paymentType.includes("annual") ||
                paymentType.includes("concession") ||
                paymentType === "ຄ່າສຳປະທານ"
              );
            })
            .reduce(
              (s: number, p: any) =>
                s + (parseFloat(p.paidAmount || "0") || 0),
              0,
            );
          const outstandingUSD = Math.max(0, projectValueUSD - paidUSD);
          const penaltyResult = computePenaltyUSD({
            contractStart: yearStartIso,
            totalValueUSD: projectValueUSD,
            outstandingUSD,
            policy: concessionFeePolicy,
          });
          const dueDateObj = computeDueDate(
            yearStartIso,
            concessionFeePolicy.noticeLeadMonths,
          );

          let status: AnnualObligation["status"];
          if (outstandingUSD <= 0) status = "paid";
          else if (penaltyResult.penaltyUSD > 0) status = "fined";
          else if (TODAY_TS >= new Date(yearStartIso).getTime())
            status = "overdue";
          else if (TODAY_TS >= dueDateObj.getTime()) status = "pending";
          else status = "scheduled";

          const matchingNotice = notices.find(
            (notice) =>
              notice.type === "concession" && getNoticeYear(notice) === year,
          );

          obligations.push({
            year,
            feeType: "concession",
            amountUSD: projectValueUSD,
            paidUSD,
            outstandingUSD,
            outstandingLAK: outstandingUSD * fx,
            penaltyUSD: penaltyResult.penaltyUSD,
            penaltyLAK: penaltyResult.penaltyUSD * fx,
            monthsLate: penaltyResult.monthsLate,
            capped: penaltyResult.capped,
            dueDate: dueDateObj.toISOString().slice(0, 10),
            penaltyStartDate: yearStartIso,
            status,
            noticeId: matchingNotice?.id,
          });
        }
      }
    }

    notices
      .filter((notice) => notice.type === "fund")
      .forEach((notice) => {
        const year = getNoticeYear(notice);
        const amountUSD = Math.max(0, Number(notice.amountLAK || 0)) / fx;
        const isPaid =
          notice.status === "paid" ||
          notice.taxrisStatus === "paid" ||
          Boolean(notice.taxrisPaidAt);
        const outstandingUSD = isPaid ? 0 : amountUSD;
        const dueTs = new Date(notice.dueDate || notice.issueDate).getTime();
        const status: AnnualObligation["status"] = isPaid
          ? "paid"
          : Number.isFinite(dueTs) && TODAY_TS >= dueTs
            ? "overdue"
            : "pending";

        obligations.push({
          year,
          feeType: "fund",
          amountUSD,
          paidUSD: isPaid ? amountUSD : 0,
          outstandingUSD,
          outstandingLAK: outstandingUSD * fx,
          penaltyUSD: 0,
          penaltyLAK: 0,
          monthsLate: 0,
          capped: false,
          dueDate: notice.dueDate || notice.issueDate,
          penaltyStartDate: notice.dueDate || notice.issueDate,
          status,
          noticeId: notice.id,
        });
      });

    return obligations.sort((a, b) => a.year - b.year);
  };

  const getStreamSummary = (
    companyId: number,
    feeType: "concession" | "fund",
  ) => {
    const obligations = getAnnualObligations(companyId).filter(
      (obligation) => obligation.feeType === feeType,
    );
    if (obligations.length === 0) return null;

    const priority = {
      fined: 4,
      overdue: 3,
      pending: 2,
      scheduled: 1,
      paid: 0,
    } as const;
    const worst = obligations.reduce((a, b) =>
      priority[a.status] >= priority[b.status] ? a : b,
    );
    const yearsOverdue = obligations.filter(
      (obligation) =>
        obligation.status === "fined" || obligation.status === "overdue",
    ).length;

    return {
      worstStatus: worst.status,
      yearsOverdue,
      totalOutstandingLAK: obligations.reduce(
        (s, obligation) => s + obligation.outstandingLAK,
        0,
      ),
      totalOutstandingUSD: obligations.reduce(
        (s, obligation) => s + obligation.outstandingUSD,
        0,
      ),
      totalPenaltyLAK: obligations.reduce(
        (s, obligation) => s + obligation.penaltyLAK,
        0,
      ),
      totalPenaltyUSD: obligations.reduce(
        (s, obligation) => s + obligation.penaltyUSD,
        0,
      ),
      obligations,
    };
  };

  // Notice form modal state
  const [noticeFormTarget, setNoticeFormTarget] = useState<
    | ({
        type: NoticeType;
      } & NoticeFormState)
    | null
  >(null);

  const getBillingNoticePreviewMeta = useCallback(
    (type: NoticeType) => {
      const issueDate = new Date().toISOString().slice(0, 10);
      const targetYear = new Date(issueDate).getFullYear();
      let maxSequence = 0;

      billingNoticeRows.forEach((row) => {
        const rowDate = row.issueDate || issueDate;
        if (new Date(rowDate).getFullYear() !== targetYear) {
          return;
        }
        const sequence = extractDocumentSequence(row.id);
        if (sequence) {
          maxSequence = Math.max(maxSequence, sequence);
        }
      });

      return {
        issueDate,
        documentNumber: formatOfficialDocumentNumber(
          maxSequence + 1,
          issueDate,
          type === "fund" ? "other_obligation_notice" : "concession_notice",
        ),
      };
    },
    [billingNoticeRows],
  );

  const invalidateBillingNoticeQueries = useCallback(() => {
    queryClient.invalidateQueries({
      queryKey: ["/api/notifications/billing-notices"],
    });
    queryClient.invalidateQueries({
      queryKey: ["/api/notifications/logs", "billing"],
    });
  }, []);

  const mergeBillingNoticeIntoState = useCallback(
    (companyId: number, notice: BillingNotice) => {
      setBillingNotices((prev) => {
        const existing = prev[companyId] || [];
        const current = existing.find((row) => row.id === notice.id);
        const mergedNotice: BillingNotice = {
          ...current,
          ...notice,
          emailSent: notice.emailSent ?? current?.emailSent,
          smsSent: notice.smsSent ?? current?.smsSent,
        };
        const next = existing
          .filter((row) => row.id !== mergedNotice.id)
          .concat(mergedNotice)
          .sort(
            (a, b) =>
              new Date(a.issueDate).getTime() - new Date(b.issueDate).getTime(),
          );
        return { ...prev, [companyId]: next };
      });
    },
    [],
  );

  const patchBillingNotice = useCallback(
    async (
      companyId: number,
      noticeId: string,
      patch: Partial<BillingNotice>,
    ): Promise<BillingNotice> => {
      const response = await apiRequest(
        "PATCH",
        `/api/notifications/billing-notices/${encodeURIComponent(noticeId)}`,
        patch,
      );
      const payload = await response.json();
      const updatedNotice = payload.notice as BillingNotice;
      mergeBillingNoticeIntoState(companyId, updatedNotice);
      invalidateBillingNoticeQueries();
      return updatedNotice;
    },
    [invalidateBillingNoticeQueries, mergeBillingNoticeIntoState],
  );

  const issueNotice = async (
    companyId: number,
    draft: BillingNoticeDraftPayload,
  ) => {
    const company = companies.find((x: any) => x.id === companyId);
    try {
      const response = await apiRequest(
        "POST",
        "/api/notifications/billing-notices",
        {
          id: draft.formSnapshot.previewDocumentNumber,
          companyId,
          companyName: company?.nameLao || company?.companyName || "",
          tin: company?.tin || "",
          email: company?.email || "",
          phone: company?.phone || "",
          ...draft,
          formSnapshot: {
            ...draft.formSnapshot,
            companyId,
            companyName: company?.nameLao || company?.companyName || "",
            tin: company?.tin || "",
          },
        },
      );
      const res = await response.json();
      const persistedNotice = res.notice as BillingNotice;
      mergeBillingNoticeIntoState(companyId, {
        ...persistedNotice,
        emailSent: res.emailStatus === "sent",
        smsSent: false,
      });
      invalidateBillingNoticeQueries();
      toast({
        variant: "success",
        title:
          lang === "lo"
            ? "ອອກໃບແຈ້ງສຳເລັດ"
            : "Billing notice issued successfully",
      });
    } catch (err) {
      console.error("Failed to send billing notice", err);
      toast({
        variant: "destructive",
        title: lang === "lo" ? "ອອກໃບແຈ້ງບໍ່ສຳເລັດ" : "Failed to issue notice",
        description:
          lang === "lo"
            ? "ບໍ່ສາມາດບັນທຶກ ຫຼື ສົ່ງໃບແຈ້ງໄດ້"
            : "Unable to save or send the billing notice",
      });
    }
  };

  const submitNoticeToTaxRis = async (
    companyId: number,
    notice: BillingNotice,
  ) => {
    const company = companies.find((x: any) => x.id === companyId);
    try {
      const response = await fetch("/api/taxris/submit-invoice", { credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          calculationId: getBillingNoticeTaxrisRef(notice.id),
          company: company?.nameLao || notice.companyName,
          companyTin: notice.tin,
          mineral:
            notice.formSnapshot?.minerals ||
            notice.formSnapshot?.concessionName ||
            (notice.type === "fund" ? "Other Obligations" : "Concession"),
          amount: notice.amountLAK,
        }),
      });
      if (!response.ok) {
        throw new Error("Failed to submit invoice to TaxRIS");
      }
      const taxris = await response.json();
      const workflowPatch = markBillingNoticeSentToTaxris(
        notice,
        taxris.submittedAt || new Date().toISOString(),
      );
      await patchBillingNotice(companyId, notice.id, {
        ...workflowPatch,
        taxrisTrackingNumber: taxris.trackingNumber,
        taxrisStatus: taxris.status,
      });
      toast({
        variant: "success",
        title:
          lang === "lo"
            ? "ສົ່ງໄປ TaxRIS ສຳເລັດ"
            : "Submitted to TaxRIS successfully",
        description: taxris.trackingNumber,
      });
    } catch (err) {
      console.error("Failed to submit notice to TaxRIS", err);
      toast({
        variant: "destructive",
        title:
          lang === "lo"
            ? "ສົ່ງໄປ TaxRIS ບໍ່ສຳເລັດ"
            : "Failed to submit to TaxRIS",
      });
    }
  };

  const simulateBillingNoticePayment = async (
    companyId: number,
    notice: BillingNotice,
  ) => {
    if (!notice.taxrisTrackingNumber) return;
    try {
      const response = await fetch(
        `/api/taxris/simulate-payment/${encodeURIComponent(
          notice.taxrisTrackingNumber,
        )}`,
        { method: "POST", credentials: "include" },
      );
      if (!response.ok) {
        throw new Error("Failed to simulate payment");
      }
      const payment = await response.json();
      const workflowPatch = markBillingNoticePaid(
        notice,
        payment.paidAt || new Date().toISOString(),
      );
      await patchBillingNotice(companyId, notice.id, {
        ...workflowPatch,
        status: "paid",
        taxrisStatus: payment.status,
        taxrisPaidAt: payment.paidAt,
        taxrisPaymentRef: payment.paymentRef,
      });
      toast({
        variant: "success",
        title:
          lang === "lo"
            ? "ຈຳລອງການຊຳລະສຳເລັດ"
            : "Payment simulated successfully",
        description: payment.paymentRef || undefined,
      });
    } catch (err) {
      console.error("Failed to simulate billing payment", err);
      toast({
        variant: "destructive",
        title:
          lang === "lo"
            ? "ຈຳລອງການຊຳລະບໍ່ສຳເລັດ"
            : "Failed to simulate payment",
      });
    }
  };

  const approveBillingNotice = async (
    companyId: number,
    notice: BillingNotice,
  ) => {
    try {
      const approvedAt = new Date().toISOString();
      const workflowPatch = markBillingNoticeApproved(
        notice,
        approvedAt,
        "Approved after TaxRIS payment confirmation",
      );
      const updatedNotice = await patchBillingNotice(companyId, notice.id, {
        ...workflowPatch,
        approvedAt,
        approvedBy: NOTICE_APPROVER.name,
        approvalComment: workflowPatch.approvalComment,
        certificateDate: approvedAt.slice(0, 10),
      });
      setViewCertPaid({
        notice: updatedNotice,
        company: companies.find((x: any) => x.id === companyId),
      });
      toast({
        variant: "success",
        title:
          lang === "lo"
            ? "ອະນຸມັດ ແລະ ອອກໃບຢັ້ງຢືນສຳເລັດ"
            : "Certificate approved and issued",
      });
    } catch (err) {
      console.error("Failed to approve billing notice", err);
      toast({
        variant: "destructive",
        title:
          lang === "lo"
            ? "ອະນຸມັດໃບຢັ້ງຢືນບໍ່ສຳເລັດ"
            : "Failed to approve certificate",
      });
    }
  };

  const issueDemand = async (companyId: number) => {
    const notices = billingNotices[companyId] || [];
    const latest = notices.length ? notices[notices.length - 1] : null;
    if (!latest) return;

    const demandDate = new Date().toISOString().slice(0, 10);
    try {
      await patchBillingNotice(companyId, latest.id, {
        status: "overdue",
        demandDate,
      });
      toast({
        variant: "success",
        title:
          lang === "lo"
            ? "ອອກໃບທວງສຳເລັດ"
            : "Demand letter issued successfully",
      });
    } catch (err) {
      console.error("Failed to update billing demand notice", err);
    }
  };

  const filtered = useMemo(() => {
    let result = [...companies];
    if (search) {
      const q = normalizeSearchText(search);
      result = result.filter(
        (c: any) =>
          normalizeSearchText(c.nameLao || "").includes(q) ||
          normalizeSearchText(c.companyName || "").includes(q) ||
          normalizeSearchText(c.concessionName || "").includes(q) ||
          (c.tin || "").includes(q),
      );
    }
    if (stageFilter !== "all")
      result = result.filter((c: any) => getProjectStage(c) === stageFilter);
    if (activityStatusFilter !== "all")
      result = result.filter(
        (c: any) =>
          getConcessionProjectActivityStatus(c, activeConcessionProjectIds) ===
          activityStatusFilter,
      );
    if (statusFilter !== "all")
      result = result.filter(
        (c: any) => getContractStatus(c) === statusFilter,
      );
    if (paymentFilter !== "all")
      result = result.filter(
        (c: any) => getCompanyPaymentStatus(c.id) === paymentFilter,
      );
    return result;
  }, [
    activeConcessionProjectIds,
    activityStatusFilter,
    companies,
    search,
    stageFilter,
    statusFilter,
    paymentFilter,
  ]);

  // ── Parent-child grouping by company ─────────────────────────────
  // Some companies have several concession projects (different
  // location / area / contract value). Group them under a single
  // expandable parent row so the table reads "1 company = 1 entry
  // showing N projects" by default.
  // Group by COMPANY NAME (Lao first, falling back to English/TIN). Same
  // company name = same group, so multiple concession projects for the
  // same company collapse under one parent row.
  const concessionCompanyGroupKey = (c: any): string => {
    const raw = String(c.nameLao || c.nameEnglish || c.companyName || c.tin || c.id || "");
    return raw
      .normalize("NFKC")
      .replace(/​/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  };
  const concessionCompanyGroups = useMemo(() => {
    const map = new globalThis.Map<string, { key: string; rows: any[] }>();
    // Iterate `filtered` (full filter set, not just current page) so
    // counts are accurate across pages.
    for (const c of filtered) {
      const k = concessionCompanyGroupKey(c);
      if (!k) continue;
      const g = map.get(k) ?? { key: k, rows: [] };
      g.rows.push(c);
      map.set(k, g);
    }
    return map;
  }, [filtered]);

  // ── Ordered list of one representative per company ──────────────
  // Pagination used to slice `filtered` (raw projects) and the render
  // loop collapsed sibling rows of a multi-project company into the
  // parent. The net effect: whenever one company happened to own most
  // of the projects on the current slice (e.g. 9 of 10), the page
  // rendered only 1–2 visible rows even though the footer claimed
  // "Showing 11–20 of 162". To keep the visible row count consistent
  // with the page-size selector, pagination now operates on this
  // company-representative list — exactly one row per company per
  // page (when collapsed).
  const filteredCompanyReps = useMemo(() => {
    const seen = new Set<string>();
    const reps: any[] = [];
    for (const c of filtered) {
      const k = concessionCompanyGroupKey(c);
      if (k) {
        if (!seen.has(k)) {
          seen.add(k);
          reps.push(c);
        }
      } else {
        // No usable group key — treat as a standalone row.
        reps.push(c);
      }
    }
    return reps;
  }, [filtered]);

  // Map company group key → its position in `filteredCompanyReps`. The
  // row renderer below uses this so the row number on a synthetic
  // company header reflects the company's overall index (1..N) instead
  // of its position inside the expanded `paginated` array — which
  // counts sibling rows and would otherwise jump from "12" straight to
  // "22" right after a 10-project company on the same page.
  const companyRepIdxByKey = useMemo(() => {
    const m = new globalThis.Map<string, number>();
    filteredCompanyReps.forEach((rep, i) => {
      const k = concessionCompanyGroupKey(rep);
      if (k) m.set(k, i);
    });
    return m;
  }, [filteredCompanyReps]);

  const totalPages = isShowAllPage
    ? 1
    : Math.max(1, Math.ceil(filteredCompanyReps.length / pageSize));

  // `paginated` still contains every project row that belongs to the
  // companies on the current page, so the existing render loop can
  // show the synthetic company header + (optionally expanded) child
  // project rows without further plumbing. We just expand each
  // paginated company representative back to all rows of its group.
  const paginated = useMemo(() => {
    const reps = isShowAllPage
      ? filteredCompanyReps
      : filteredCompanyReps.slice((page - 1) * pageSize, page * pageSize);
    const out: any[] = [];
    for (const rep of reps) {
      const k = concessionCompanyGroupKey(rep);
      const group = k ? concessionCompanyGroups.get(k) : null;
      if (group && group.rows.length > 0) out.push(...group.rows);
      else out.push(rep);
    }
    return out;
  }, [
    isShowAllPage,
    filteredCompanyReps,
    concessionCompanyGroups,
    page,
    pageSize,
  ]);

  const concessionFirstRowIdByCompany = useMemo(() => {
    const seen = new Set<string>();
    const firstIds = new Set<number | string>();
    for (const c of paginated) {
      const k = concessionCompanyGroupKey(c);
      if (!seen.has(k)) {
        seen.add(k);
        firstIds.add(c.id);
      }
    }
    return firstIds;
  }, [paginated]);
  const [expandedConcessionCompanies, setExpandedConcessionCompanies] =
    useState<Set<string>>(new Set());
  const toggleConcessionCompany = (k: string) => {
    setExpandedConcessionCompanies((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  };
  // Clamp page if filter / pageSize change shrinks totalPages below current.
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);
  const paginatedIds = useMemo<(number | string)[]>(
    () => paginated.map((c: any) => c.id),
    [paginated],
  );
  const allVisibleSelectedConcession =
    concessionBulkSel.allSelectedAmong(paginatedIds);
  const someVisibleSelectedConcession =
    concessionBulkSel.someSelectedAmong(paginatedIds);

  /* ─── Bulk action handlers ────────────────────────────────────────
   * Mark-read uses the existing useReadStatus localStorage layer.
   * Download produces a CSV from the selected ids using the same
   * column shape as the toolbar download button. Delete loops the
   * existing /api/companies/:id endpoint (concession projects live in
   * the companies table) and invalidates both query keys. */
  const handleBulkConcessionMarkRead = useCallback(() => {
    const ids = Array.from(concessionBulkSel.selected);
    let n = 0;
    for (const id of ids) {
      if (!concessionReadStatus.isRead(id)) {
        concessionReadStatus.markRead(id);
        n += 1;
      }
    }
    concessionBulkSel.clear();
    toast({
      variant: "success",
      title: lang === "lo" ? "ໝາຍວ່າອ່ານແລ້ວ" : "Marked as read",
      description: `${n} / ${ids.length} ${lang === "lo" ? "ໂຄງການ" : "projects"}`,
    });
  }, [concessionBulkSel, concessionReadStatus, toast, lang]);

  const handleBulkConcessionDownload = useCallback(() => {
    const idSet = concessionBulkSel.selected;
    const rows = (companies as any[]).filter((c) => idSet.has(c.id));
    if (rows.length === 0) return;
    const BOM = "﻿";
    const header = [
      "#",
      "ບໍລິສັດ",
      "ສຳປະທານ",
      "ແຮ່ທາດ",
      "ເນື້ອທີ່(ha)",
      "ອັດຕາຄ່າເຊົ່າ($/ha)",
      "ຂັ້ນຕອນ",
    ];
    const csvRows = [
      header,
      ...rows.map((c: any, i: number) => [
        i + 1,
        c.nameLao || c.companyName || "",
        c.concessionName || c.companyName || "",
        Array.isArray(c.minerals) ? c.minerals.join(";") : c.minerals || "",
        c.concessionArea || c.area || "",
        c.rentRatePerHa ? `$${c.rentRatePerHa}/ha` : "",
        getProjectStage(c),
      ]),
    ];
    const csv =
      BOM +
      csvRows
        .map((r) =>
          r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","),
        )
        .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `concession-projects_selected_${rows.length}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast({
      variant: "success",
      title: lang === "lo" ? "ດາວໂຫຼດສຳເລັດ" : "Downloaded",
      description: `${rows.length} ${lang === "lo" ? "ໂຄງການ" : "projects"}`,
    });
  }, [concessionBulkSel.selected, companies, toast, lang]);

  const handleBulkConcessionDeleteConfirmed = useCallback(async () => {
    const ids = Array.from(concessionBulkSel.selected);
    if (ids.length === 0) {
      setShowBulkDeleteConfirm(false);
      return;
    }
    setBulkDeleteBusy(true);
    let ok = 0;
    let fail = 0;
    for (const id of ids) {
      try {
        const res = await fetch(`/api/concession-projects/${id}`, {
          method: "DELETE",
          credentials: "include",
        });
        if (res.ok) ok += 1;
        else fail += 1;
      } catch {
        fail += 1;
      }
    }
    queryClient.invalidateQueries({ queryKey: ["/api/concession-projects"] });
    queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
    setBulkDeleteBusy(false);
    setShowBulkDeleteConfirm(false);
    concessionBulkSel.clear();
    if (fail === 0) {
      toast({
        variant: "success",
        title: lang === "lo" ? "ລຶບສຳເລັດ" : "Deleted",
        description: `${ok} ${lang === "lo" ? "ໂຄງການ" : "projects"}`,
      });
    } else {
      toast({
        variant: "error",
        title: lang === "lo" ? "ລຶບບໍ່ສຳເລັດບາງລາຍການ" : "Some deletes failed",
        description:
          lang === "lo"
            ? `ສຳເລັດ ${ok} / ລົ້ມເຫລວ ${fail}`
            : `Succeeded ${ok} / failed ${fail}`,
      });
    }
  }, [concessionBulkSel, toast, lang]);

  // Single-row delete (called from the row kebab → confirm modal).
  const handleConcessionDeleteConfirmed = useCallback(async () => {
    if (!pendingDeleteRow) return;
    setSingleDeleteBusy(true);
    try {
      const res = await fetch(`/api/concession-projects/${pendingDeleteRow.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(text || `${res.status} ${res.statusText}`);
      }
      queryClient.invalidateQueries({ queryKey: ["/api/concession-projects"] });
      queryClient.invalidateQueries({ queryKey: ["/api/companies"] });
      toast({
        variant: "success",
        title: lang === "lo" ? "ລຶບໂຄງການສຳເລັດ" : "Project deleted",
        description: pendingDeleteRow.name,
      });
      setPendingDeleteRow(null);
    } catch (e) {
      toast({
        variant: "error",
        title: lang === "lo" ? "ລຶບບໍ່ສຳເລັດ" : "Delete failed",
        description: e instanceof Error ? e.message : String(e),
      });
    } finally {
      setSingleDeleteBusy(false);
    }
  }, [pendingDeleteRow, queryClient, toast, lang]);

  const stats = useMemo(() => {
    const now = new Date();
    const expiringSoon = companies.filter((c: any) => {
      if (!c.contractExpiry) return false;
      const exp = new Date(c.contractExpiry);
      const diff = exp.getTime() - now.getTime();
      return diff > 0 && diff < 365 * 24 * 60 * 60 * 1000;
    }).length;
    const active = companies.filter((c: any) =>
      activeConcessionProjectIds.has(Number(c.id)),
    ).length;
    const stageCounts: Record<string, number> = {};
    ORDERED_STAGES.forEach((s) => {
      stageCounts[s] = 0;
    });
    companies.forEach((c: any) => {
      const stage = getProjectStage(c);
      if (stageCounts[stage] !== undefined) stageCounts[stage]++;
    });
    // Lifecycle-status counts for the interactive summary cards.
    const statusCounts: Record<string, number> = {};
    CONTRACT_STATUSES.forEach((s) => {
      statusCounts[s] = 0;
    });
    companies.forEach((c: any) => {
      const st = getContractStatus(c);
      if (statusCounts[st] !== undefined) statusCounts[st]++;
    });
    // "New this month" — counted ONLY from a real createdAt/created_at
    // timestamp. When the field is absent (most fetched rows), this stays
    // 0 and the trend chip is hidden — we never fabricate a % delta.
    // Reuses `now` declared above for the expiringSoon calc.
    const newThisMonth = companies.filter((c: any) => {
      const raw = c.createdAt || c.created_at || c.created || null;
      if (!raw) return false;
      const d = new Date(raw);
      return (
        !isNaN(d.getTime()) &&
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth()
      );
    }).length;
    // "Expired this month" — projects whose contract-expiry date falls in
    // the current calendar month. This is a REAL, meaningful trend (derived
    // from contractExpiry, not a stored snapshot) used by the Expired card.
    const expiredThisMonth = companies.filter((c: any) => {
      if (getContractStatus(c) !== "ໝົດອາຍຸແລ້ວ") return false;
      const raw = c.contractExpiry || c.endDate || c.contractEnd || null;
      if (!raw) return false;
      const d = new Date(raw);
      return (
        !isNaN(d.getTime()) &&
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth()
      );
    }).length;
    return {
      total: companies.length,
      active,
      expiringSoon,
      stageCounts,
      statusCounts,
      newThisMonth,
      expiredThisMonth,
    };
  }, [activeConcessionProjectIds, companies]);

  const paymentStats = useMemo(() => {
    const totalOwed = allPayments.reduce(
      (s: number, p: any) => s + parseFloat(p.totalUsd || "0"),
      0,
    );
    const totalPaid = allPayments.reduce(
      (s: number, p: any) => s + parseFloat(p.paidAmount || "0"),
      0,
    );
    const outstanding = Math.max(0, totalOwed - totalPaid);
    const overdueCount = companies.filter(
      (c: any) => getCompanyPaymentStatus(c.id) === "overdue",
    ).length;
    return { totalOwed, totalPaid, outstanding, overdueCount };
  }, [allPayments, companies, paymentsByCompany]);

  const flatBillingNotices = useMemo(
    () =>
      Object.values(billingNotices)
        .flat()
        .filter(
          (notice) => notice.type === "concession" || notice.type === "fund",
        ),
    [billingNotices],
  );

  const billingSummaryStats = useMemo(() => {
    let mustCollectLAK = 0,
      collectedLAK = 0,
      overdueLAK = 0,
      penaltyLAK = 0;

    flatBillingNotices.forEach((notice) => {
      const amountLAK = Math.max(0, Number(notice.amountLAK || 0));
      if (amountLAK <= 0) return;

      mustCollectLAK += amountLAK;

      const paidFromTaxRis =
        notice.taxrisStatus === "paid" || Boolean(notice.taxrisPaidAt);
      if (paidFromTaxRis) {
        collectedLAK += amountLAK;
        return;
      }

      const issueTs = new Date(notice.issueDate || "").getTime();
      if (!Number.isFinite(issueTs)) return;

      const daysSinceIssue = Math.floor((Date.now() - issueTs) / 86400000);
      if (daysSinceIssue >= 30) {
        overdueLAK += amountLAK;
      }
    });

    return { mustCollectLAK, collectedLAK, overdueLAK, penaltyLAK };
  }, [flatBillingNotices]);

  /* Count-side breakdown of issued notices, separate from the LAK amounts
   * above. Drives the second stat row so users can answer "ກີ່ບໍລິສັດຍັງຄ້າງ"
   * at a glance without scanning the table. */
  const noticeBreakdown = useMemo(() => {
    let concessionTotal = 0;
    let fundTotal = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    const companyIdsWithArrears = new Set<number | string>();

    Object.entries(billingNotices).forEach(([cid, list]) => {
      list.forEach((n) => {
        if (n.type === "concession") concessionTotal += 1;
        else if (n.type === "fund") fundTotal += 1;
        else return; // ignore other notice types

        const isPaid = n.taxrisStatus === "paid" || Boolean(n.taxrisPaidAt);
        if (isPaid) {
          paidCount += 1;
        } else {
          unpaidCount += 1;
          companyIdsWithArrears.add(cid);
        }
      });
    });

    return {
      concessionTotal,
      fundTotal,
      paidCount,
      unpaidCount,
      companiesWithArrears: companyIdsWithArrears.size,
    };
  }, [billingNotices]);

  const mineralPieData = useMemo(() => {
    const counts: Record<string, number> = {};
    const PIE_COLORS = [
      "#4f46e5",
      "#3b82f6",
      "#f59e0b",
      "#10b981",
      "#ef4444",
      "#8b5cf6",
      "#06b6d4",
      "#f97316",
    ];
    companies.forEach((c: any) => {
      const raw = c.minerals || "";
      const first =
        typeof raw === "string"
          ? raw.split(",")[0].trim() || "ອື່ນໆ"
          : Array.isArray(raw) && raw.length > 0
            ? raw[0]
            : "ອື່ນໆ";
      counts[first] = (counts[first] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, value], i) => ({
        name,
        value,
        color: PIE_COLORS[i % PIE_COLORS.length],
      }));
  }, [companies]);

  const provinceProjectData = useMemo(() => {
    const counts: Record<string, number> = {};
    companies.forEach((c: any) => {
      const p = c.province || "ບໍ່ລະບຸ";
      counts[p] = (counts[p] || 0) + 1;
    });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([name, value]) => ({ name, value }));
  }, [companies]);

  const paymentRate = useMemo(() => {
    if (paymentStats.totalOwed <= 0) return 0;
    return (paymentStats.totalPaid / paymentStats.totalOwed) * 100;
  }, [paymentStats.totalOwed, paymentStats.totalPaid]);

  const aiInsights = useMemo(() => {
    const insights: AiConcessionInsight[] = [];
    const expiredProjects = companies.filter((company: any) => {
      if (!company.contractExpiry) return false;
      const expiry = new Date(company.contractExpiry);
      return !Number.isNaN(expiry.getTime()) && expiry.getTime() < Date.now();
    }).length;

    const longExplorationProjects = companies.filter((company: any) => {
      if (getProjectStage(company) !== "ສຳຫຼວດ" || !company.contractDate) {
        return false;
      }
      const start = new Date(company.contractDate);
      if (Number.isNaN(start.getTime())) return false;
      const ageYears =
        (Date.now() - start.getTime()) / (1000 * 60 * 60 * 24 * 365);
      return ageYears > 3;
    }).length;

    if (expiredProjects > 0) {
      insights.push({
        lo: `ພົບ ${formatNumber(expiredProjects)} ໂຄງການ ທີ່ສັນຍາໝົດອາຍຸແລ້ວ ແລະ ຄວນກວດສອບການຕໍ່ສັນຍາຫຼືສະຖານະການດຳເນີນງານ`,
        en: `${formatNumber(expiredProjects)} projects have expired contracts and should be reviewed for renewal or closure`,
        type: "negative",
        metric: `${formatNumber(expiredProjects)} ໂຄງການ`,
        icon: AlertCircleIcon,
      });
    } else if (stats.expiringSoon > 0) {
      insights.push({
        lo: `ພົບ ${formatNumber(stats.expiringSoon)} ໂຄງການ ຈະໝົດອາຍຸພາຍໃນ 12 ເດືອນ ແລະ ຄວນກະກຽມການຕໍ່ສັນຍາ`,
        en: `${formatNumber(stats.expiringSoon)} projects will expire within 12 months and should enter renewal review`,
        type: "warning",
        metric: `${formatNumber(stats.expiringSoon)} ໂຄງການ`,
        icon: AlertTriangleIcon,
      });
    }

    if (paymentStats.totalOwed > 0) {
      insights.push({
        lo:
          paymentRate >= 90
            ? `ອັດຕາການຊຳລະຄ່າສຳປະທານ ${paymentRate.toFixed(0)}% — ການຈັດເກັບຢູ່ໃນລະດັບດີ`
            : `ອັດຕາການຊຳລະຄ່າສຳປະທານ ${paymentRate.toFixed(0)}% — ຕໍ່າກວ່າລະດັບທີ່ຄວນຕິດຕາມ`,
        en:
          paymentRate >= 90
            ? `Concession payment rate is ${paymentRate.toFixed(0)}% — collection is healthy`
            : `Concession payment rate is ${paymentRate.toFixed(0)}% — below the desired collection level`,
        type: paymentRate >= 90 ? "positive" : "warning",
        metric: `${paymentRate.toFixed(0)}%`,
        icon: paymentRate >= 90 ? TrendingUpIcon : TrendingDownIcon,
      });
    }

    if (paymentStats.overdueCount > 0) {
      insights.push({
        lo: `ມີ ${formatNumber(paymentStats.overdueCount)} ໂຄງການ ຢູ່ສະຖານະຄ້າງຊຳລະ ແລະ ຄວນຕິດຕາມໃບແຈ້ງ/ໃບທວງ`,
        en: `${formatNumber(paymentStats.overdueCount)} projects are overdue and should be followed up with notices or demand letters`,
        type: "negative",
        metric: `${formatNumber(paymentStats.overdueCount)} ໂຄງການ`,
        icon: ShieldAlertIcon,
      });
    }

    if (provinceProjectData.length > 0 && stats.total > 0) {
      const topProvince = provinceProjectData[0];
      const share = (topProvince.value / stats.total) * 100;
      insights.push({
        lo: `${topProvince.name} ມີ ${formatNumber(topProvince.value)} ໂຄງການ ຫຼື ${share.toFixed(0)}% ຂອງທັງໝົດ`,
        en: `${topProvince.name} accounts for ${formatNumber(topProvince.value)} projects or ${share.toFixed(0)}% of all concessions`,
        type: "info",
        metric: `${share.toFixed(0)}%`,
        icon: InfoIcon,
      });
    }

    if (longExplorationProjects > 0) {
      insights.push({
        lo: `ມີ ${formatNumber(longExplorationProjects)} ໂຄງການ ຢູ່ຂັ້ນຕອນສຳຫຼວດເກີນ 3 ປີ ແລະ ຄວນທົບທວນຄືນ`,
        en: `${formatNumber(longExplorationProjects)} projects have stayed in exploration for more than 3 years and should be reviewed`,
        type: "warning",
        metric: `${formatNumber(longExplorationProjects)} ໂຄງການ`,
        icon: BarChart3Icon,
      });
    }

    if (insights.length === 0) {
      insights.push({
        lo: "ບໍ່ພົບສັນຍາໝົດອາຍຸ ຫຼື ຄ້າງຊຳລະໃນຊຸດຂໍ້ມູນປັດຈຸບັນ",
        en: "No expired contracts or overdue payments were found in the current dataset",
        type: "positive",
        metric: "0 ແຈ້ງເຕືອນ",
        icon: CheckCircleIcon,
      });
    }

    return insights;
  }, [
    companies,
    paymentRate,
    paymentStats.overdueCount,
    paymentStats.totalOwed,
    provinceProjectData,
    stats.expiringSoon,
    stats.total,
  ]);

  const aiAlertCount = useMemo(
    () =>
      aiInsights.filter(
        (insight) => insight.type === "negative" || insight.type === "warning",
      ).length,
    [aiInsights],
  );

  const openPaymentModal = (companyId: number, payment?: any) => {
    const c = companies.find((co: any) => co.id === companyId);
    if (payment) {
      setEditingPaymentId(payment.id);
      setPaymentForm({
        id: payment.id,
        year: payment.year,
        areHa: payment.areHa || "0",
        rateUsd: payment.rateUsd || "5",
        totalUsd: payment.totalUsd || "0",
        paidAmount: payment.paidAmount || "",
        paymentDate: payment.paymentDate || "",
        receiptNo: payment.receiptNo || "",
        status: payment.status || "pending",
        note: payment.note || "",
        paymentType: payment.paymentType || "ຄ່າສຳປະທານ",
      });
    } else {
      setEditingPaymentId(null);
      setPaymentForm({
        year: new Date().getFullYear(),
        areHa: c?.area || "0",
        rateUsd: "5",
        totalUsd: String(parseFloat(c?.area || "0") * 5),
        paidAmount: "",
        paymentDate: new Date().toISOString().split("T")[0],
        receiptNo: "",
        status: "paid",
        note: "",
        paymentType: "ຄ່າສຳປະທານ",
      });
    }
    setShowPaymentModal(companyId);
  };

  const handleSavePayment = () => {
    if (!showPaymentModal) return;
    const payload = {
      companyId: showPaymentModal,
      year: paymentForm.year,
      areHa: paymentForm.areHa,
      rateUsd: paymentForm.rateUsd,
      totalUsd: paymentForm.totalUsd,
      paidAmount: paymentForm.paidAmount || paymentForm.totalUsd,
      paymentDate: paymentForm.paymentDate,
      receiptNo: paymentForm.receiptNo,
      status: paymentForm.status,
      note: paymentForm.note,
      paymentType: paymentForm.paymentType || "ຄ່າສຳປະທານ",
      createdAt: new Date().toISOString(),
    };
    if (editingPaymentId) {
      updatePayment.mutate({ id: editingPaymentId, data: payload });
    } else {
      createPayment.mutate(payload);
    }
  };

  const handleDeletePayment = (id: number) => {
    if (window.confirm(t(L.deleteConfirm, lang))) {
      deletePayment.mutate(id);
    }
  };

  const updateFormCalc = (field: string, value: string) => {
    const updated = { ...paymentForm, [field]: value };
    if (field === "areHa" || field === "rateUsd") {
      const areaVal =
        parseFloat(field === "areHa" ? value : updated.areHa) || 0;
      const rate =
        parseFloat(field === "rateUsd" ? value : updated.rateUsd) || 0;
      updated.totalUsd = String(areaVal * rate);
    }
    setPaymentForm(updated);
  };




  const getCompanyInitials = (name: string) => {
    if (!name) return "?";
    const parts = name.trim().split(/\s+/);
    return parts.length >= 2
      ? (parts[0][0] + parts[1][0]).toUpperCase()
      : name.slice(0, 2).toUpperCase();
  };

  const openReminder = (company: any) => {
    const payments = paymentsByCompany[company.id] || [];
    const totalOwed = payments.reduce(
      (s: number, p: any) => s + parseFloat(p.totalUsd || "0"),
      0,
    );
    const totalPaid = payments.reduce(
      (s: number, p: any) => s + parseFloat(p.paidAmount || "0"),
      0,
    );
    const balance = totalOwed - totalPaid;
    const defaultMsg =
      lang === "lo"
        ? `ຮຽນ ${company.nameLao},\n\nຂໍແຈ້ງເຕືອນໃຫ້ທ່ານຊຳລະຄ່າສຳປະທານ ສຳລັບໂຄງການ "${company.concessionName || company.nameLao}".\n\nຍອດຄ້າງຊຳລະ: $${balance.toLocaleString("en-US")}\nກຳນົດຊຳລະ: ພາຍໃນ 30 ມື້\n\nກະລຸນາດຳເນີນການຊຳລະໂດຍໄວ ເພື່ອຫຼີກເວັ້ນຄ່າປັບ.\n\nດ້ວຍຄວາມນັບຖື,\nກະຊວງການເງິນ — ລະບົບ MTS`
        : `Dear ${company.nameLao},\n\nThis is a reminder to settle your concession fee for project "${company.concessionName || company.nameLao}".\n\nOutstanding balance: $${balance.toLocaleString("en-US")}\nDue: Within 30 days\n\nPlease process the payment promptly to avoid penalties.\n\nRegards,\nMinistry of Finance — MTS System`;
    setReminderMessage(defaultMsg);
    setReminderMethod("system");
    setReminderCompany(company);
  };

  const handleSendReminder = async () => {
    if (!reminderCompany) return;
    setSendingReminder(true);
    try {
      await apiRequest("POST", "/api/notifications", {
        type: "payment_reminder",
        title:
          lang === "lo"
            ? `ແຈ້ງເຕືອນຊຳລະຄ່າສຳປະທານ — ${reminderCompany.nameLao}`
            : `Payment Reminder — ${reminderCompany.nameLao}`,
        message: reminderMessage,
        isRead: "false",
        createdAt: new Date().toISOString(),
      });
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      toast({ variant: "success", title: t(L.reminderSent, lang) });
      setReminderCompany(null);
    } catch (err: any) {
      toast({ title: err.message || "Error", variant: "destructive" });
    } finally {
      setSendingReminder(false);
    }
  };

  return (
    // `relative` so the create/edit form's `absolute inset-0` overlay
    // attaches to this page's bounds (covers the list area only, NOT
    // the sidebar + main header which live outside this component).
    <div className="relative pt-[64px] bg-[#f8faff] dark:bg-[#0f111a] min-h-screen">
      <div className="sticky top-[64px] z-30 backdrop-blur-sm bg-[#f8faff]/95 dark:bg-[#0f111a]/95 px-3 sm:px-6 pt-[18px] pb-3 flex flex-col gap-3">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b] font-['Inter','Noto_Sans_Lao',sans-serif]">
          <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">
            {lang === "lo" ? "ໜ້າຫຼັກ" : "Home"}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {t(L.pageTitle, lang)}
          </span>
        </nav>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1
              className={`text-xl font-bold text-[#202020] dark:text-white ${fontBase}`}
              data-testid="text-page-title"
            >
              {t(L.pageTitle, lang)}
            </h1>
            <p className={`text-sm text-[#64748b] mt-0.5 ${fontBase}`}>
              {t(L.pageDesc, lang)}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* AI ກວດສອບ */}
            <div className="relative">
              <button
                data-testid="btn-ai-checker"
                onClick={() => {
                  setAiOpen((v) => !v);
                  setTrackOpen(false);
                  setIssueOpen(false);
                }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm font-['Inter','Noto_Sans_Lao',sans-serif] transition-colors ${aiOpen ? "border-[#7c3aed] bg-[#f5f3ff] dark:bg-[#2d1b69]/40 text-[#7c3aed]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] dark:hover:bg-[#2d1b69]/30 text-[#1e293b] dark:text-white"}`}
              >
                <BrainCircuitIcon className="w-4 h-4 text-[#7c3aed]" />
                <span>{lang === "lo" ? "AI ກວດສອບ" : "AI Checker"}</span>
                <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1 font-['Inter',sans-serif]">
                  {formatNumber(aiAlertCount)}
                </span>
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${aiOpen ? "rotate-180" : ""}`}
                />
              </button>
              {aiOpen && (
                <div className="absolute left-0 top-full mt-2 w-[520px] max-w-[90vw] z-30 shadow-2xl">
                  <AiConcessionPanel
                    lang={lang as Lang}
                    stats={stats}
                    paymentRate={paymentRate}
                    insights={aiInsights}
                    alertCount={aiAlertCount}
                  />
                </div>
              )}
            </div>

            {/* Workflow */}
            <button
              data-testid="btn-workflow"
              className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:border-[#4f46e5] hover:text-[#4f46e5] text-[#1e293b] dark:text-white text-sm font-['Inter','Noto_Sans_Lao',sans-serif] transition-colors"
            >
              <GitBranchIcon className="w-4 h-4" />
              <span>Workflow</span>
            </button>

            {/* ຕິດຕາມ & ມອບໝາຍ */}
            <div className="relative">
              <button
                data-testid="btn-track-assign"
                onClick={() => {
                  setTrackOpen((v) => !v);
                  setIssueOpen(false);
                  setAiOpen(false);
                }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm font-['Inter','Noto_Sans_Lao',sans-serif] transition-colors ${trackOpen ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-[#1e293b] dark:text-white"}`}
              >
                <ClipboardCheckIcon className="w-4 h-4" />
                <span>
                  {lang === "lo" ? "ຕິດຕາມ & ມອບໝາຍ" : "Track & Assign"}
                </span>
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${trackOpen ? "rotate-180" : ""}`}
                />
              </button>
              {trackOpen && (
                <div className="absolute right-0 top-full mt-2 w-[320px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-xl z-30 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <ClipboardCheckIcon className="w-4 h-4 text-[#4f46e5]" />
                      <span className="font-semibold text-sm text-[#1e293b] dark:text-white font-['Inter','Noto_Sans_Lao',sans-serif]">
                        {lang === "lo"
                          ? "ໂຄງການ & ສະຖານະ"
                          : "Projects & Status"}
                      </span>
                    </div>
                    <button
                      onClick={() => setTrackOpen(false)}
                      className="text-[#94a3b8] hover:text-[#64748b]"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b] max-h-[280px] overflow-y-auto">
                    {companies.slice(0, 8).map((cp: any) => (
                      <div
                        key={cp.id}
                        className="px-4 py-2.5 flex items-center gap-3 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a]"
                      >
                        <div className="w-7 h-7 rounded-full bg-[#eef2ff] flex items-center justify-center shrink-0">
                          <UserIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-[#1e293b] dark:text-white truncate font-['Noto_Sans_Lao',sans-serif]">
                            {cp.companyName}
                          </p>
                          <p className="text-[10px] text-[#94a3b8]">
                            {cp.concessionName}
                          </p>
                        </div>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${getCompanyPaymentStatus(cp.id) === "paid" ? "bg-green-100 text-green-700" : getCompanyPaymentStatus(cp.id) === "overdue" ? "bg-red-100 text-red-600" : "bg-yellow-100 text-yellow-700"}`}
                        >
                          {getCompanyPaymentStatus(cp.id) === "paid"
                            ? lang === "lo"
                              ? "ຊຳລະແລ້ວ"
                              : "Paid"
                            : getCompanyPaymentStatus(cp.id) === "overdue"
                              ? lang === "lo"
                                ? "ຄ້າງ"
                                : "Overdue"
                              : lang === "lo"
                                ? "ລໍຖ້າ"
                                : "Pending"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Create new project button */}
            <button
              onClick={() => navTo("/concession-project/create")}
              className="flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm transition-colors shrink-0 shadow-sm"
              data-testid="btn-create-project-toolbar"
            >
              <PlusIcon className="size-4" />
              <span className={`text-xs ${fontBase}`}>
                {t(L.createProject, lang)}
              </span>
            </button>
          </div>
        </div>
      </div>

      <div className="px-3 sm:px-6 pb-6">
        {/* GIS Map view */}
        {viewMode === "map" && (
          <ConcessionGISPanel
            companies={companies}
            search={search}
            lang={lang as Lang}
          />
        )}
        {viewMode === "list" && (
          <>
            {/* ── ERP KPI cards (static, display-only) — work health +
                financial health. Trend chips render ONLY when a real
                month-over-month delta is computable; otherwise hidden. */}
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 mb-4">
              {(() => {
	                const activityActiveCount = companies.filter((c: any) =>
	                  activeConcessionProjectIds.has(Number(c.id)),
	                ).length;
	                const activityInactiveCount = Math.max(
	                  0,
	                  stats.total - activityActiveCount,
	                );
                const overdue = paymentStats.overdueCount;
                const activeShare =
                  stats.total > 0
                    ? Math.round((activityActiveCount / stats.total) * 100)
                    : 0;
                const arrearsUSD = Math.round(paymentStats.outstanding);
                // Expired-project trend: derived from real contractExpiry
                // dates (expiredThisMonth). Rising expirations is a negative
                // signal, so the chip renders red. Hidden when zero.
                const expired = stats.statusCounts["ໝົດອາຍຸແລ້ວ"] ?? 0;
                const expiredNew = stats.expiredThisMonth;
                const expiredPrev = Math.max(0, expired - expiredNew);
                const expiredPct =
                  expiredPrev > 0
                    ? Math.round((expiredNew / expiredPrev) * 100)
                    : expiredNew > 0
                      ? 100
                      : 0;
                const cards = [
                  {
                    key: "total",
                    label: lang === "lo" ? "ໂຄງການທັງໝົດ" : "All Projects",
                    value: stats.total.toLocaleString(),
                    sub: lang === "lo" ? "ໃນລະບົບ" : "in system",
                    trend:
                      stats.newThisMonth > 0
                        ? lang === "lo"
                          ? `+${stats.newThisMonth} ໃໝ່ເດືອນນີ້`
                          : `+${stats.newThisMonth} new this month`
                        : null,
                    trendNegative: false,
                    icon: LayersIcon,
                    color: "#4f46e5",
                  },
                  {
                    key: "active",
                    label: lang === "lo" ? "ດຳເນີນການຢູ່" : "Active",
                    value: activityActiveCount.toLocaleString(),
                    sub:
                      lang === "lo"
                        ? `${activeShare}% ຂອງທັງໝົດ`
                        : `${activeShare}% of total`,
                    trend: null,
                    trendNegative: false,
                    icon: CheckCircleIcon,
                    color: "#16a34a",
                  },
                  {
                    key: "inactive",
                    label:
                      lang === "lo" ? "ບໍ່ມີການເຄື່ອນໄຫວ" : "No Movement",
                    value: activityInactiveCount.toLocaleString(),
                    sub:
                      lang === "lo"
                        ? "ບໍ່ພົບແຜນ/ການເຄື່ອນໄຫວ"
                        : "no quota or movement",
                    trend: null,
                    trendNegative: false,
                    icon: AlertCircleIcon,
                    color: "#64748b",
                  },
                  {
                    key: "arrears",
                    label: lang === "lo" ? "ຍອດຄ້າງຊຳລະລວມ" : "Total Arrears",
                    value: `$${arrearsUSD.toLocaleString()}`,
                    sub:
                      lang === "lo"
                        ? `${formatNumber(overdue)} ໂຄງການຄ້າງຊຳລະ`
                        : `${formatNumber(overdue)} projects overdue`,
                    trend: null,
                    trendNegative: false,
                    icon: DollarSignIcon,
                    color: "#dc2626",
                  },
                  {
                    key: "pending",
                    label: lang === "lo" ? "ຄ້າງຊຳລະ" : "Overdue",
                    value: overdue.toLocaleString(),
                    sub:
                      lang === "lo" ? "ໂຄງການຄ້າງຊຳລະ" : "projects overdue",
                    trend: null,
                    trendNegative: false,
                    icon: ClockIcon,
                    color: "#d97706",
                  },
                  {
                    key: "expired",
                    label: lang === "lo" ? "ໝົດອາຍຸແລ້ວ" : "Expired",
                    value: expired.toLocaleString(),
                    sub: lang === "lo" ? "ໂຄງການ" : "projects",
                    trend:
                      expiredNew > 0
                        ? lang === "lo"
                          ? `+${expiredPct}% ເດືອນນີ້`
                          : `+${expiredPct}% this month`
                        : null,
                    trendNegative: true,
                    icon: AlertTriangleIcon,
                    color: "#B91C1C",
                  },
                ];
                return cards.map((card) => {
                  const CIcon = card.icon;
                  return (
                    <div
                      key={card.key}
                      className={`rounded-xl border p-4 select-none ${fontBase}`}
                      style={{
                        backgroundColor: card.color + "14",
                        borderColor: card.color + "40",
                      }}
                      data-testid={`erp-kpi-${card.key}`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <span className="text-[12px] font-medium text-[#475569] dark:text-[#cbd5e1] leading-tight">
                          {card.label}
                        </span>
                        <span
                          className="flex items-center justify-center rounded-lg size-8 shrink-0"
                          style={{ backgroundColor: card.color + "26" }}
                        >
                          <CIcon
                            className="size-4"
                            style={{ color: card.color }}
                          />
                        </span>
                      </div>
                      {/* Number + sub-caption on the same baseline.
                          The sub-caption used to sit beneath the value;
                          moving it inline to the right makes the cards
                          read like "162 ໂມລະບໍ" — value first, unit
                          second — and shortens the vertical footprint. */}
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span
                          className="text-2xl font-extrabold leading-none tabular-nums font-['Inter',sans-serif]"
                          style={{ color: card.color }}
                        >
                          {card.value}
                        </span>
                        <span className="text-[11px] text-[#64748b] dark:text-[#94a3b8] leading-none">
                          {card.sub}
                        </span>
                      </div>
                      {card.trend && (
                        <div className="mt-1.5">
                          <span
                            className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                              card.trendNegative
                                ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400"
                                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"
                            }`}
                          >
                            {card.trendNegative ? "▲" : "▲"} {card.trend}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
            </div>
            <div className="bg-white dark:bg-[#1a1d2e] shadow-none rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
              {/* Toolbar wrapper — symmetric vertical padding so the
                  space above the toolbar row (between the card top
                  border and the search input) matches the space
                  below it (between the toolbar and the table header).
                  `gap-3` was removed from this flex column because
                  the inline filter panel below already handles its
                  own animated margin (mt-3 when open, mt-0 when
                  collapsed); leaving gap-3 on the parent added a
                  permanent 12px below the toolbar row even when the
                  panel was collapsed, breaking the symmetry. */}
              <div className="p-3 sm:p-4 flex flex-col">
                {concessionBulkSel.count > 0 ? (
                  <BulkActionBar
                    count={concessionBulkSel.count}
                    itemLabelLao="ໂຄງການ"
                    itemLabelEn="projects"
                    onCancel={() => concessionBulkSel.clear()}
                    onMarkRead={handleBulkConcessionMarkRead}
                    onDownload={handleBulkConcessionDownload}
                    onDelete={() => setShowBulkDeleteConfirm(true)}
                    busyDelete={bulkDeleteBusy}
                  />
                ) : (
                  <div className="flex items-center gap-2 justify-between flex-wrap">
                    {/* Search + Stage filter inline */}
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      <div className="relative w-full max-w-sm">
                        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
                        <Input
                          value={search}
                          onChange={(e) => {
                            setSearch(e.target.value);
                            setPage(1);
                          }}
                          placeholder={t(L.search, lang)}
                          className={`pl-9 h-9 text-sm border-[#e2e8f0] dark:border-[#2d3348] ${fontBase}`}
                          data-testid="input-search-concession"
                        />
                      </div>
                      {/* ── Single Filter button ──
                          Replaces the previous three separate filter
                          buttons (Stage / Status / Payment). Clicking
                          this button toggles an inline panel below the
                          toolbar (see the grid-rows animation block
                          after the ternary close) that holds all three
                          dropdowns together. The count badge shows how
                          many filters are currently active so the
                          collapsed state still signals "filters on".
                          Mirrors CompanyManagementPage's pattern. */}
                      {(() => {
                        const activeCount =
                          (stageFilter !== "all" ? 1 : 0) +
                          (activityStatusFilter !== "all" ? 1 : 0) +
                          (statusFilter !== "all" ? 1 : 0) +
                          (paymentFilter !== "all" ? 1 : 0);
                        return (
                          <button
                            type="button"
                            onClick={() => setShowFilters((v) => !v)}
                            className={`inline-flex items-center gap-1 h-9 pl-2 pr-1.5 rounded-xl border text-sm transition-colors shrink-0 w-auto ${fontBase} ${
                              activeCount > 0 || showFilters
                                ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] text-[#4f46e5]"
                                : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-gray-400 hover:bg-[#f1f5f9]"
                            }`}
                            data-testid="btn-filters"
                            title={lang === "lo" ? "ຕົວກອງ" : "Filters"}
                          >
                            <FilterIcon className="size-3.5 shrink-0" />
                            <span className="text-xs hidden sm:inline whitespace-nowrap">
                              {lang === "lo" ? "ຕົວກອງ" : "Filters"}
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
                      {/* ── Hidden legacy filter triggers ──
                          Original Stage/Status/Payment buttons retired.
                          Their state setters are now driven by the
                          inline panel below the toolbar. Refs kept
                          declared (stageBtnRef/statusBtnRef/
                          paymentBtnRef) but no longer attached to any
                          rendered node — TS won't complain. */}
                      {false && (
                      <>
                      <div className="relative shrink-0">
                        <button
                          ref={stageBtnRef}
                          onClick={() =>
                            setOpenFilterDd((p) =>
                              p === "stage" ? null : "stage",
                            )
                          }
                          className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors ${fontBase} ${
                            stageFilter !== "all"
                              ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]"
                              : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-gray-400 hover:bg-[#f1f5f9]"
                          }`}
                          data-testid="btn-filter-stage"
                        >
                          <FilterIcon className="size-3.5 shrink-0" />
                          <span className="text-xs hidden sm:inline">
                            {stageFilter !== "all"
                              ? stageFilter
                              : lang === "lo"
                                ? "ກິດຈະການ"
                                : "Activity"}
                          </span>
                          <ChevronDownIcon
                            className={`size-3 transition-transform ${openFilterDd === "stage" ? "rotate-180" : ""}`}
                          />
                        </button>
                        <AnchoredDropdown
                          open={openFilterDd === "stage"}
                          anchorRef={stageBtnRef}
                          onClose={() => setOpenFilterDd(null)}
                          width={220}
                        >
                          <div className="min-w-[200px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-xl py-1 overflow-hidden">
                            <p
                              className={`text-[10px] font-semibold text-[#94a3b8] uppercase px-3 py-1.5 border-b border-[#f1f5f9] dark:border-[#2d3348] ${fontBase}`}
                            >
                              {lang === "lo"
                                ? "ກິດຈະການ"
                                : "Activity"}
                            </p>
                            {[
                              {
                                value: "all",
                                label: lang === "lo" ? "ທັງໝົດ" : "All Stages",
                              },
                              ...ORDERED_STAGES.map((s) => ({
                                value: s,
                                label: stageLabel(s),
                              })),
                            ].map((opt) => {
                              const cfg =
                                opt.value !== "all"
                                  ? STAGE_CONFIG[opt.value]
                                  : null;
                              return (
                                <button
                                  key={opt.value}
                                  onClick={() => {
                                    setStageFilter(opt.value);
                                    setPage(1);
                                    setOpenFilterDd(null);
                                  }}
                                  className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left transition-colors ${fontBase} ${stageFilter === opt.value ? "bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5] font-semibold" : "text-[#1e293b] dark:text-[#cbd5e1] hover:bg-[#f5f3ff] dark:hover:bg-[#252840]"}`}
                                  data-testid={`filter-stage-${opt.value}`}
                                >
                                  <span
                                    className={`w-3.5 shrink-0 ${stageFilter === opt.value ? "text-[#4f46e5]" : "text-transparent"}`}
                                  >
                                    ✓
                                  </span>
                                  {cfg && (
                                    <span
                                      className={`w-2 h-2 rounded-full shrink-0 ${cfg.bg}`}
                                      style={{
                                        backgroundColor:
                                          STAGE_CARD_COLORS[opt.value]?.accent,
                                      }}
                                    />
                                  )}
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </AnchoredDropdown>
                      </div>
                      {/* ── Project status filter dropdown ── */}
                      <div className="relative shrink-0">
                        <button
                          ref={statusBtnRef}
                          onClick={() =>
                            setOpenFilterDd((p) =>
                              p === "status" ? null : "status",
                            )
                          }
                          className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors ${fontBase} ${
                            statusFilter !== "all"
                              ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]"
                              : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-gray-400 hover:bg-[#f1f5f9]"
                          }`}
                          data-testid="btn-filter-status"
                        >
	                          <FilterIcon className="size-3.5 shrink-0" />
	                          <span className="text-xs hidden sm:inline">
	                            {statusFilter !== "all"
	                              ? statusFilter
	                              : lang === "lo"
	                                ? "ສະຖານະສັນຍາ"
	                                : "Contract Status"}
	                          </span>
                          <ChevronDownIcon
                            className={`size-3 transition-transform ${openFilterDd === "status" ? "rotate-180" : ""}`}
                          />
                        </button>
                        <AnchoredDropdown
                          open={openFilterDd === "status"}
                          anchorRef={statusBtnRef}
                          onClose={() => setOpenFilterDd(null)}
                          width={220}
                        >
                          <div className="min-w-[200px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-xl py-1 overflow-hidden">
                            <p
                              className={`text-[10px] font-semibold text-[#94a3b8] uppercase px-3 py-1.5 border-b border-[#f1f5f9] dark:border-[#2d3348] ${fontBase}`}
                            >
                              {lang === "lo"
                                ? "ສະຖານະສັນຍາ"
                                : "Contract Status"}
                            </p>
                            {[
                              {
                                value: "all",
                                label:
                                  lang === "lo"
                                    ? "ສະຖານະສັນຍາທັງໝົດ"
                                    : "All Contract Statuses",
                              },
                              ...CONTRACT_STATUSES.map((s) => ({
                                value: s,
                                label: s,
                              })),
                            ].map((opt) => {
                              const stStyle =
                                opt.value !== "all"
                                  ? CONTRACT_STATUS_STYLE[
                                      opt.value as ContractStatus
                                    ]
                                  : null;
                              return (
                                <button
                                  key={opt.value}
                                  onClick={() => {
                                    setStatusFilter(opt.value);
                                    setPage(1);
                                    setOpenFilterDd(null);
                                  }}
                                  className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left transition-colors ${fontBase} ${statusFilter === opt.value ? "bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5] font-semibold" : "text-[#1e293b] dark:text-[#cbd5e1] hover:bg-[#f5f3ff] dark:hover:bg-[#252840]"}`}
                                  data-testid={`filter-status-${opt.value}`}
                                >
                                  <span
                                    className={`w-3.5 shrink-0 ${statusFilter === opt.value ? "text-[#4f46e5]" : "text-transparent"}`}
                                  >
                                    ✓
                                  </span>
                                  {stStyle && (
                                    <span
                                      className={`w-2 h-2 rounded-full shrink-0 ${stStyle.dot}`}
                                    />
                                  )}
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </AnchoredDropdown>
                      </div>
                      {/* ── Payment status filter dropdown ── */}
                      <div className="relative shrink-0">
                        <button
                          ref={paymentBtnRef}
                          onClick={() =>
                            setOpenFilterDd((p) =>
                              p === "payment" ? null : "payment",
                            )
                          }
                          className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors ${fontBase} ${
                            paymentFilter !== "all"
                              ? "border-[#4f46e5] bg-[#eef2ff] text-[#4f46e5]"
                              : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-gray-400 hover:bg-[#f1f5f9]"
                          }`}
                          data-testid="btn-filter-payment"
                        >
                          <FilterIcon className="size-3.5 shrink-0" />
                          <span className="text-xs hidden sm:inline">
                            {paymentFilter === "all"
                              ? lang === "lo"
                                ? "ສະຖານະການຊຳລະ"
                                : "Payment Status"
                              : paymentFilter === "paid"
                                ? lang === "lo"
                                  ? "ຊຳລະຄົບ"
                                  : "Paid"
                                : paymentFilter === "overdue"
                                  ? lang === "lo"
                                    ? "ຄ້າງຊຳລະ"
                                    : "Overdue"
                                  : lang === "lo"
                                    ? "ລໍຖ້າ"
                                    : "Pending"}
                          </span>
                          <ChevronDownIcon
                            className={`size-3 transition-transform ${openFilterDd === "payment" ? "rotate-180" : ""}`}
                          />
                        </button>
                        <AnchoredDropdown
                          open={openFilterDd === "payment"}
                          anchorRef={paymentBtnRef}
                          onClose={() => setOpenFilterDd(null)}
                          width={220}
                        >
                          <div className="min-w-[200px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-xl py-1 overflow-hidden">
                            <p
                              className={`text-[10px] font-semibold text-[#94a3b8] uppercase px-3 py-1.5 border-b border-[#f1f5f9] dark:border-[#2d3348] ${fontBase}`}
                            >
                              {lang === "lo"
                                ? "ສະຖານະການຊຳລະ"
                                : "Payment Status"}
                            </p>
                            {[
                              {
                                value: "all",
                                label: lang === "lo" ? "ທັງໝົດ" : "All",
                                dot: "",
                              },
                              {
                                value: "paid",
                                label: lang === "lo" ? "ຊຳລະຄົບ" : "Paid",
                                dot: "bg-[#16a34a]",
                              },
                              {
                                value: "overdue",
                                label: lang === "lo" ? "ຄ້າງຊຳລະ" : "Overdue",
                                dot: "bg-[#dc2626]",
                              },
                              {
                                value: "pending",
                                label:
                                  lang === "lo"
                                    ? "ລໍຖ້າດຳເນີນການ"
                                    : "Pending",
                                dot: "bg-[#d97706]",
                              },
                            ].map((opt) => (
                              <button
                                key={opt.value}
                                onClick={() => {
                                  setPaymentFilter(opt.value);
                                  setPage(1);
                                  setOpenFilterDd(null);
                                }}
                                className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left transition-colors ${fontBase} ${paymentFilter === opt.value ? "bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5] font-semibold" : "text-[#1e293b] dark:text-[#cbd5e1] hover:bg-[#f5f3ff] dark:hover:bg-[#252840]"}`}
                                data-testid={`filter-payment-${opt.value}`}
                              >
                                <span
                                  className={`w-3.5 shrink-0 ${paymentFilter === opt.value ? "text-[#4f46e5]" : "text-transparent"}`}
                                >
                                  ✓
                                </span>
                                {opt.dot && (
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${opt.dot}`}
                                  />
                                )}
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </AnchoredDropdown>
                      </div>
                      {/* ── Clear filters (only when a filter is active) ── */}
                      {(search.trim() !== "" ||
                        stageFilter !== "all" ||
                        activityStatusFilter !== "all" ||
                        statusFilter !== "all" ||
                        paymentFilter !== "all") && (
                        <button
                          onClick={() => {
                            setSearch("");
                            setStageFilter("all");
                            setActivityStatusFilter("all");
                            setStatusFilter("all");
                            setPaymentFilter("all");
                            setOpenFilterDd(null);
                            setPage(1);
                          }}
                          className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#fecaca] dark:border-[#7f1d1d] bg-[#fef2f2] dark:bg-[#450a0a]/40 text-[#dc2626] dark:text-[#f87171] text-sm transition-colors hover:bg-[#fee2e2] dark:hover:bg-[#450a0a]/60 shrink-0 ${fontBase}`}
                          data-testid="btn-clear-filters"
                          title={lang === "lo" ? "ລ້າງຕົວກອງ" : "Clear filters"}
                        >
                          <XIcon className="size-3.5 shrink-0" />
                          <span className="text-xs hidden sm:inline">
                            {lang === "lo" ? "ລ້າງຕົວກອງ" : "Clear filters"}
                          </span>
                        </button>
                      )}
                      </>
                      )}
                    </div>
                    {/* Column settings (toggle which table columns are visible) */}
                    <div
                      className="relative shrink-0"
                      ref={cpColumnSettingsRef}
                    >
                      <Button
                        variant="outline"
                        className="h-9 gap-2 px-3 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#232640] text-xs"
                        onClick={() => setShowColumnSettings((prev) => !prev)}
                        data-testid="btn-cp-column-settings"
                      >
                        <SlidersHorizontalIcon className="size-4" />
                        <span className={`hidden sm:inline ${fontBase}`}>
                          {lang === "lo" ? "ຕັ້ງຄ່າຖັນ" : "Columns"}
                        </span>
                      </Button>
                      <AnchoredDropdown
                        open={showColumnSettings}
                        anchorRef={cpColumnSettingsRef}
                        onClose={() => setShowColumnSettings(false)}
                        align="right"
                        width={288}
                      >
                        <div
                          className="w-72 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl py-2 shadow-lg"
                          data-testid="dropdown-cp-column-settings"
                        >
                          <div className="px-4 py-2 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p
                                  className={`text-sm font-semibold text-[#202020] dark:text-white ${fontBase}`}
                                >
                                  {lang === "lo"
                                    ? "ຕັ້ງຄ່າການສະແດງຖັນ"
                                    : "Column Settings"}
                                </p>
                                <p
                                  className={`text-[11px] text-[#94a3b8] mt-0.5 ${fontBase}`}
                                >
                                  {lang === "lo"
                                    ? "ເປີດ/ປິດ ຖັນທີ່ຕ້ອງການສະແດງ"
                                    : "Toggle columns visibility"}
                                </p>
                              </div>
                              <button
                                className="text-[11px] text-[#4f46e5] hover:underline whitespace-nowrap shrink-0"
                                onClick={() => {
                                  const toggleable = CP_ALL_COLUMNS.filter(
                                    (c) => !c.alwaysVisible,
                                  );
                                  const allOn = toggleable.every((c) =>
                                    cpIsColVisible(c.key),
                                  );
                                  const next = { ...cpColumnVisibility };
                                  toggleable.forEach((c) => {
                                    next[c.key] = !allOn;
                                  });
                                  try {
                                    localStorage.setItem( // allowed: col_vis pref cache — fast-paint store for concession table column visibility
                                      CP_COLUMN_SETTINGS_KEY,
                                      JSON.stringify(next),
                                    );
                                  } catch (err) {
                                    console.warn("[Ignored Error]", err);
                                  }
                                  setCpColumnVisibility(next);
                                }}
                                data-testid="btn-cp-toggle-all-columns"
                              >
                                {CP_ALL_COLUMNS.filter(
                                  (c) => !c.alwaysVisible,
                                ).every((c) => cpIsColVisible(c.key))
                                  ? lang === "lo"
                                    ? "ປິດທັງໝົດ"
                                    : "Hide all"
                                  : lang === "lo"
                                    ? "ເປີດທັງໝົດ"
                                    : "Show all"}
                              </button>
                            </div>
                          </div>
                          <div className="max-h-[320px] overflow-y-auto py-1">
                            {CP_ALL_COLUMNS.filter((c) => !c.alwaysVisible).map(
                              (col) => (
                                <button
                                  key={col.key}
                                  className="flex items-center justify-between w-full px-4 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                                  onClick={() => cpToggleColumn(col.key)}
                                  data-testid={`toggle-cp-col-${col.key}`}
                                >
                                  <span
                                    className={`text-sm text-[#202020] dark:text-gray-200 ${fontBase}`}
                                  >
                                    {col.label}
                                  </span>
                                  <div
                                    className={`w-9 h-5 rounded-full flex items-center px-0.5 transition-colors ${
                                      cpIsColVisible(col.key)
                                        ? "bg-[#4f46e5]"
                                        : "bg-[#cbd5e1] dark:bg-[#3a3f55]"
                                    }`}
                                  >
                                    <div
                                      className={`w-4 h-4 bg-white dark:bg-[#1a1d2e] rounded-full transition-transform ${
                                        cpIsColVisible(col.key)
                                          ? "translate-x-4"
                                          : "translate-x-0"
                                      }`}
                                    />
                                  </div>
                                </button>
                              ),
                            )}
                          </div>
                        </div>
                      </AnchoredDropdown>
                    </div>

                    {/* Download button */}
                    <button
                      onClick={() => {
                        const rows = [
                          [
                            "#",
                            "ບໍລິສັດ",
                            "ສຳປະທານ",
                            "ແຮ່ທາດ",
                            "ເນື້ອທີ່(ha)",
                            "ອັດຕາຄ່າເຊົ່າ($/ha)",
                            "ຂັ້ນຕອນ",
                          ],
                          ...paginated.map((c: any, i: number) => [
                            i + 1,
                            c.nameLao || c.companyName,
                            c.concessionName || c.companyName,
                            (c.minerals || []).join(";"),
                            c.concessionArea || c.area || "",
                            c.rentRatePerHa ? `$${c.rentRatePerHa}/ha` : "",
                            getProjectStage(c),
                          ]),
                        ]
                          // Quote/escape every cell so company / concession
                          // names containing a comma no longer split into extra
                          // columns and shift area/rate/stage into the wrong
                          // column.
                          .map((r) =>
                            r
                              .map(
                                (v) =>
                                  `"${String(v ?? "").replace(/"/g, '""')}"`,
                              )
                              .join(","),
                          )
                          .join("\r\n");
                        const BOM = "﻿";
                        const b = new Blob([BOM + rows], {
                          type: "text/csv;charset=utf-8;",
                        });
                        const a = document.createElement("a");
                        a.href = URL.createObjectURL(b);
                        a.download = "concession-projects.csv";
                        a.click();
                      }}
                      className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f1f5f9] text-[#64748b] dark:text-gray-400 text-sm transition-colors shrink-0"
                    >
                      <DownloadIcon className="size-4" />
                      <span className={`text-xs hidden sm:inline ${fontBase}`}>
                        {lang === "lo" ? "ດາວໂຫຼດ" : "Download"}
                      </span>
                    </button>
                  </div>
                )}
                {/* ── Inline filter panel ──
                    Slides down below the toolbar when the single
                    Filter button is toggled on. Uses the grid-rows
                    0fr↔1fr trick + opacity for smooth bidirectional
                    expand/collapse. Hidden when bulk selection is
                    active (BulkActionBar takes precedence). Mirrors
                    CompanyManagementPage's pattern. */}
                <div
                  className={`grid transition-all duration-300 ease-out ${
                    showFilters && concessionBulkSel.count === 0
                      ? "grid-rows-[1fr] opacity-100"
                      : "grid-rows-[0fr] opacity-0"
                  }`}
                  aria-hidden={!showFilters || concessionBulkSel.count > 0}
                >
                  <div className="overflow-hidden">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="w-[200px]">
                        <SearchableDropdown
                          value={stageFilter}
                          onChange={(val) => {
                            setStageFilter(val);
                            setPage(1);
                          }}
                          options={[
                            {
                              value: "all",
                              label:
                                lang === "lo"
                                  ? "ກິດຈະການທັງໝົດ"
                                  : "All Activities",
                            },
                            ...ORDERED_STAGES.map((s) => ({
                              value: s,
                              label: stageLabel(s),
                            })),
                          ]}
                          data-testid="select-stage-filter"
                        />
                      </div>
                      <div className="w-[220px]">
                        <SearchableDropdown
                          value={activityStatusFilter}
                          onChange={(val) => {
                            setActivityStatusFilter(
                              val as ConcessionProjectActivityStatus | "all",
                            );
                            setPage(1);
                          }}
                          options={[
                            {
                              value: "all",
                              label:
                                lang === "lo"
                                  ? "ສະຖານະໂຄງການທັງໝົດ"
                                  : "All Project Activity",
                            },
                            {
                              value: ACTIVE_PROJECT_ACTIVITY_STATUS,
                              label: ACTIVE_PROJECT_ACTIVITY_STATUS,
                            },
                            {
                              value: INACTIVE_PROJECT_ACTIVITY_STATUS,
                              label: INACTIVE_PROJECT_ACTIVITY_STATUS,
                            },
                          ]}
                          data-testid="select-activity-status-filter"
                        />
                      </div>
                      <div className="w-[200px]">
                        <SearchableDropdown
                          value={statusFilter}
                          onChange={(val) => {
                            setStatusFilter(val);
                            setPage(1);
                          }}
                          options={[
                            {
                              value: "all",
                              label:
                                lang === "lo"
                                  ? "ສະຖານະສັນຍາທັງໝົດ"
                                  : "All Contract Statuses",
                            },
                            ...CONTRACT_STATUSES.map((s) => ({
                              value: s,
                              label: s,
                            })),
                          ]}
                          data-testid="select-status-filter"
                        />
                      </div>
                      <div className="w-[200px]">
                        <SearchableDropdown
                          value={paymentFilter}
                          onChange={(val) => {
                            setPaymentFilter(val);
                            setPage(1);
                          }}
                          options={[
                            {
                              value: "all",
                              label:
                                lang === "lo"
                                  ? "ການຊຳລະທັງໝົດ"
                                  : "All Payments",
                            },
                            {
                              value: "paid",
                              label: lang === "lo" ? "ຊຳລະຄົບ" : "Paid",
                            },
                            {
                              value: "overdue",
                              label: lang === "lo" ? "ຄ້າງຊຳລະ" : "Overdue",
                            },
                            {
                              value: "pending",
                              label: lang === "lo" ? "ລໍຖ້າດຳເນີນການ" : "Pending",
                            },
                          ]}
                          data-testid="select-payment-filter"
                        />
                      </div>
                      {/* Clear-all link, only when ≥1 filter is on */}
                      {(stageFilter !== "all" ||
                        activityStatusFilter !== "all" ||
                        statusFilter !== "all" ||
                        paymentFilter !== "all") && (
                        <button
                          type="button"
                          onClick={() => {
                            setStageFilter("all");
                            setActivityStatusFilter("all");
                            setStatusFilter("all");
                            setPaymentFilter("all");
                            setPage(1);
                          }}
                          className={`h-9 px-3 text-xs text-[#dc2626] hover:underline font-medium shrink-0 ${fontBase}`}
                        >
                          {lang === "lo" ? "ລ້າງທັງໝົດ" : "Clear all"}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-summary-ignore="true">
                  <thead>
                    <tr className="border-t border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f1117] divide-x divide-[#e2e8f0] dark:divide-[#2d3348]">
                      <th
                        className="px-3 py-3 text-left"
                        style={{ width: "40px" }}
                      >
                        <BulkCheckbox
                          checked={allVisibleSelectedConcession}
                          indeterminate={someVisibleSelectedConcession}
                          onChange={(checked) => {
                            if (checked)
                              concessionBulkSel.selectMany(paginatedIds);
                            else concessionBulkSel.deselectMany(paginatedIds);
                          }}
                          ariaLabel="Select all visible concession projects"
                        />
                      </th>
                      <th
                        className={`text-left px-3 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${fontBase}`}
                        style={{ width: "60px" }}
                      >
                        {lang === "lo" ? "ລຳດັບ" : "#"}
                      </th>
                      <th
                        className={`text-left px-4 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${fontBase}`}
                      >
                        {lang === "lo"
                          ? "ຊື່ໂຄງການສຳປະທານ"
                          : "Concession Project Name"}
                      </th>
                      {cpIsColVisible("businessType") && (
                        <th
                          className={`text-left px-4 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${fontBase}`}
                        >
                          {lang === "lo" ? "ປະເພດວິສາຫະກິດ" : "Enterprise Type"}
                        </th>
                      )}
                      {cpIsColVisible("location") && (
                        <th
                          className={`text-left px-4 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap min-w-[320px] ${fontBase}`}
                        >
                          {lang === "lo"
                            ? "ທີ່ຕັ້ງໂຄງການສຳປະທານ"
                            : "Project Location"}
                        </th>
                      )}
                      {cpIsColVisible("activity") && (
                        <th
                          className={`text-center px-4 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${fontBase}`}
                        >
                          {lang === "lo" ? "ກິດຈະການ" : "Activity"}
                        </th>
                      )}
                      {cpIsColVisible("minerals") && (
                        <th
                          className={`text-left px-4 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${fontBase}`}
                        >
                          {lang === "lo" ? "ປະເພດແຮ່ທາດ" : "Mineral Type"}
                        </th>
                      )}
                      {cpIsColVisible("area") && (
                        <th
                          className={`text-center px-4 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${fontBase}`}
                        >
                          {lang === "lo"
                            ? "ເນື້ອທີ່ສຳປະທານ (ha)"
                            : "Concession Area (ha)"}
                        </th>
                      )}
                      {cpIsColVisible("projectValue") && (
                        <th
                          className={`text-right px-4 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${fontBase}`}
                        >
                          {lang === "lo" ? "ມູນຄ່າໂຄງການ" : "Project Value"}
                        </th>
                      )}
                      {cpIsColVisible("contractPeriod") && (
                        <th
                          className={`text-left px-4 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${fontBase}`}
                        >
                          {t(L.contractPeriod, lang)}
                        </th>
                      )}
                      {cpIsColVisible("activityStatus") && (
                        <th
                          className={`text-center px-4 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${fontBase}`}
                        >
                          {lang === "lo" ? "ສະຖານະໂຄງການ" : "Project Status"}
                        </th>
                      )}
                      {cpIsColVisible("projectStatus") && (
                        <th
                          className={`text-center px-4 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${fontBase}`}
                        >
                          {lang === "lo" ? "ສະຖານະສັນຍາ" : "Contract Status"}
                        </th>
                      )}
                      {cpIsColVisible("paymentStatus") && (
                        <th
                          className={`text-center px-4 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${fontBase}`}
                        >
                          {lang === "lo" ? "ສະຖານະການຊຳລະ" : "Payment Status"}
                        </th>
                      )}
                      {cpIsColVisible("rate") && (
                        <th
                          className={`text-center px-4 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${fontBase}`}
                        >
                          {lang === "lo" ? "ອັດຕາ ($/Ha)" : "Rate/Ha"}
                        </th>
                      )}
                      {cpIsColVisible("remaining") && (
                        <th
                          className={`text-center px-4 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap ${fontBase}`}
                        >
                          {t(L.remaining, lang)}
                        </th>
                      )}
                      {cpIsColVisible("cat09") && (
                        <th
                          className={`text-right px-3 py-3 text-xs font-semibold text-[#7c3aed] whitespace-nowrap ${fontBase}`}
                        >
                          ຄ່າສຳປະທານ (Cat09)
                        </th>
                      )}
                      {/* Action column pinned to right edge so it stays
                          visible while horizontally scrolling. Header
                          gets bg-[#f8fafc] dark:bg-[#0f111a] matching the row, z-20 to
                          sit above sticky body cells (z-10), and an
                          inset 1px shadow for the left divider against
                          scrolled content. */}
                      <th
                        className={`sticky right-0 z-20 bg-[#f8fafc] dark:bg-[#0f1117] text-center px-3 py-3 text-xs font-semibold text-[#374151] whitespace-nowrap shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348] whitespace-nowrap ${fontBase}`}
                        style={{ width: "100px" }}
                      >
                        {lang === "lo" ? "ຈັດການ" : "Action"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginated.map((c: any, idx: number) => {
                      const remain = getRemainingTime(c.contractExpiry, lang);
                      const progress = getProgressPct(
                        c.contractDate,
                        c.contractExpiry,
                      );
                      const currentStage = getProjectStage(c);
                      const stageCfg =
                        STAGE_CONFIG[currentStage] || STAGE_CONFIG["ສຳຫຼວດ"];
                      const stageIdx = getStageIndex(currentStage);
                      const stageProgressPct =
                        stageIdx >= 0
                          ? Math.round(
                              ((stageIdx + 1) / ORDERED_STAGES.length) * 100,
                            )
                          : 20;
                      const rowIdx = isShowAllPage
                        ? idx
                        : (page - 1) * pageSize + idx;
                      const isExpanded = expandedRow === c.id;
                      const companyPayments = paymentsByCompany[c.id] || [];
                      const totalPaidSum = companyPayments.reduce(
                        (s: number, p: any) =>
                          s + parseFloat(p.paidAmount || "0"),
                        0,
                      );
                      const totalOwedSum = companyPayments.reduce(
                        (s: number, p: any) =>
                          s + parseFloat(p.totalUsd || "0"),
                        0,
                      );
                      const companyFees =
                        feesByCompanyName[
                          normalizeSearchText((c.nameLao || "").trim())
                        ] || [];
                      const companyNotices = billingNotices[c.id] || [];
                      const latestConcessionNotice =
                        [...companyNotices]
                          .filter((notice) => notice.type === "concession")
                          .at(-1) || null;
                      const latestFundNotice =
                        [...companyNotices]
                          .filter((notice) => notice.type === "fund")
                          .at(-1) || null;
                      const activeTab = expandedRowTab[c.id] ?? "permits";
                      const cat09Info = c.tin ? cat09ByTin[c.tin] : undefined;
                      const payInfo = getDetailedPaymentStatus(c.id);

                      const isUnread = !concessionReadStatus.isRead(c.id);
                      // ── Parent-child grouping by company ──
                      // First row of a multi-project company acts as
                      // the parent row (shows a project-count badge +
                      // chevron toggles all sibling rows). Sibling
                      // project rows are hidden until the parent is
                      // expanded. Companies with a single project skip
                      // the grouping entirely.
                      const _companyKey = concessionCompanyGroupKey(c);
                      const _companyGroup =
                        concessionCompanyGroups.get(_companyKey);
                      const _groupSize = _companyGroup?.rows.length ?? 1;
                      const _isFirstOfCompany =
                        concessionFirstRowIdByCompany.has(c.id);
                      const _isCompanyExpanded =
                        expandedConcessionCompanies.has(_companyKey);
                      // Flattened list: company grouping + expand/collapse
                      // removed. Every project renders as its own row; the
                      // parent company shows in the dedicated Company column.
                      const _isMultiProject = false;
                      void _groupSize;
                      const _isCompanyParent =
                        _isMultiProject && _isFirstOfCompany;
                      // Row number is now sequential per visible project row
                      // (`rowIdx + 1`) since the table is fully flattened —
                      // one row per project. The old company-rep index made
                      // every project of a multi-project company share the
                      // same number.
                      // Hide the actual project row in two cases:
                      //   (a) it's a sibling of a collapsed multi-project group
                      //   (b) it's the FIRST of a collapsed multi-project group
                      //       (the synthetic company header takes its place)
                      const _hideProjectRow =
                        _isMultiProject && !_isCompanyExpanded;
                      if (
                        _isMultiProject &&
                        !_isFirstOfCompany &&
                        !_isCompanyExpanded
                      )
                        return null;
                      return (
                        <Fragment key={c.id}>
                          {/* ── Synthetic COMPANY HEADER row ───────────
                              Rendered once per multi-project company,
                              right above its child project rows. Shows
                              ONLY company-level info (name, TIN, chevron,
                              ×N badge); per-project columns render "—".
                              Clicking toggles expansion of the children. */}
                          {_isCompanyParent && (
                            <tr
                              className={`border-t border-[#f1f5f9] dark:border-[#1e2235] cursor-pointer transition-colors bg-[#fafbfd] dark:bg-[#0f1117] hover:bg-[#f5f3ff] dark:hover:bg-[#1e1b4b]/20`}
                              onClick={() =>
                                toggleConcessionCompany(_companyKey)
                              }
                            >
                              <td
                                className="px-3 py-3"
                                onClick={(e) => e.stopPropagation()}
                                data-no-row-click
                              />
                              <td className="px-4 py-3 text-xs text-[#94a3b8]">
                                <span>{rowIdx + 1}</span>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleConcessionCompany(_companyKey);
                                    }}
                                    className="shrink-0 inline-flex items-center justify-center w-6 h-6 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235]"
                                    aria-label={
                                      _isCompanyExpanded ? "Collapse" : "Expand"
                                    }
                                  >
                                    <ChevronDownIcon
                                      className={`size-4 text-[#4f46e5] transition-transform duration-200 ${
                                        _isCompanyExpanded ? "rotate-180" : ""
                                      }`}
                                    />
                                  </button>
                                  <CompanyAvatar
                                    src={c.logoUrl}
                                    name={c.companyName || c.nameLao}
                                    size={32}
                                  />
                                  <div className="min-w-0">
                                    <div
                                      className={`text-sm font-semibold text-[#1e1b4b] dark:text-[#a5b4fc] truncate leading-tight flex items-center gap-1.5 ${fontBase}`}
                                    >
                                      <span className="truncate">
                                        {c.companyName || c.nameLao || "—"}
                                      </span>
                                      <span className="inline-flex items-center px-1.5 py-0 rounded-md bg-[#4f46e5] text-white text-[9px] font-bold leading-[14px] shrink-0">
                                        ×{_groupSize}
                                      </span>
                                    </div>
                                    {c.tin && (
                                      <div className="mt-0.5">
                                        <span className="text-[10px] text-[#64748b] dark:text-[#94a3b8] truncate font-mono">
                                          TIN: {c.tin}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                              {cpIsColVisible("businessType") && (
                                <td className="px-4 py-3 text-xs text-[#94a3b8]">
                                  {c.businessType ||
                                    c.investCompany ||
                                    c.enterpriseType ||
                                    "—"}
                                </td>
                              )}
                              {cpIsColVisible("location") && (
                                <td className="px-4 py-3 text-xs text-[#94a3b8]">
                                  —
                                </td>
                              )}
                              {cpIsColVisible("activity") && (
                                <td className="px-4 py-3 text-center text-xs text-[#94a3b8]">
                                  —
                                </td>
                              )}
                              {cpIsColVisible("minerals") && (
                                <td className="px-4 py-3 text-xs text-[#94a3b8]">
                                  —
                                </td>
                              )}
                              {cpIsColVisible("area") && (
                                <td className="px-4 py-3 text-center text-xs text-[#94a3b8]">
                                  —
                                </td>
                              )}
                              {cpIsColVisible("projectValue") && (
                                <td className="px-4 py-3 text-right text-xs text-[#94a3b8]">
                                  —
                                </td>
                              )}
                              {cpIsColVisible("contractPeriod") && (
                                <td className="px-4 py-3 text-xs text-[#94a3b8]">
                                  —
                                </td>
                              )}
                              {cpIsColVisible("activityStatus") && (
                                <td className="px-4 py-3 text-center text-xs text-[#94a3b8]">
                                  —
                                </td>
                              )}
                              {cpIsColVisible("projectStatus") && (
                                <td className="px-4 py-3 text-center text-xs text-[#94a3b8]">
                                  —
                                </td>
                              )}
                              {cpIsColVisible("paymentStatus") && (
                                <td className="px-4 py-3 text-center text-xs text-[#94a3b8]">
                                  —
                                </td>
                              )}
                              {cpIsColVisible("rate") && (
                                <td className="px-4 py-3 text-center text-xs text-[#94a3b8]">
                                  —
                                </td>
                              )}
                              {cpIsColVisible("remaining") && (
                                <td className="px-4 py-3 text-center text-xs text-[#94a3b8]">
                                  —
                                </td>
                              )}
                              {cpIsColVisible("cat09") && (
                                <td className="px-3 py-3 text-right text-xs text-[#94a3b8]">
                                  —
                                </td>
                              )}
                              <td className="px-3 py-3 text-center text-xs text-[#94a3b8]">
                                —
                              </td>
                            </tr>
                          )}
                          <tr
                            style={
                              _hideProjectRow
                                ? { display: "none" }
                                : undefined
                            }
                            className={`border-t border-[#f1f5f9] dark:border-[#1e2235] divide-x divide-[#f1f5f9] dark:divide-[#1e2235] cursor-pointer transition-colors whitespace-nowrap ${
                              isUnread
                                ? "bg-[#fffbeb] hover:bg-[#fef3c7] dark:bg-amber-950/30"
                                : `hover:bg-[#f5f3ff] dark:hover:bg-[#1e1b4b]/20 ${isExpanded ? "bg-[#f8f9fc] dark:bg-[#0f1117]" : rowIdx % 2 === 0 ? "bg-white dark:bg-[#12141f]" : "bg-[#fafbfd] dark:bg-[#0f1117]"}`
                            }`}
                            onClick={(e) => {
                              if (
                                (e.target as HTMLElement).closest(
                                  "[data-no-row-click]",
                                )
                              )
                                return;
                              if (isUnread) concessionReadStatus.markRead(c.id);
                              // Row click now navigates to the dedicated
                              // project detail page (tabs: Overview /
                              // Licenses / Contracts / Operations). The old
                              // inline expand/collapse panel is retired.
                              navTo(`/concession-project/${c.id}`);
                            }}
                          >
                            <td
                              className="px-3 py-3"
                              onClick={(e) => e.stopPropagation()}
                              data-no-row-click
                            >
                              <BulkCheckbox
                                checked={concessionBulkSel.isSelected(c.id)}
                                onChange={() => concessionBulkSel.toggle(c.id)}
                                ariaLabel={`Select ${c.concessionName || c.companyName || c.nameLao || c.id}`}
                              />
                            </td>
                            <td className="px-4 py-3 text-xs text-[#94a3b8]">
                              <div className="flex items-center gap-2">
                                {isUnread && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#ef4444] text-white text-[9px] font-bold leading-none">
                                    NEW
                                  </span>
                                )}
                                <span>{rowIdx + 1}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              {_isMultiProject ? (
                                // Child row of a multi-project company —
                                // show indented project label only. Company
                                // name + TIN live on the synthetic parent
                                // row above; per-project details live in
                                // the dedicated columns to the right.
                                <div className="flex items-center gap-2 pl-9">
                                  <span className="text-[#94a3b8] dark:text-[#64748b] text-base leading-none select-none">
                                    ↳
                                  </span>
                                  <div className="min-w-0">
                                    <div
                                      className={`text-xs font-medium text-[#475569] dark:text-[#cbd5e1] truncate ${fontBase}`}
                                    >
                                      {c.concessionName ||
                                        c.description ||
                                        `ໂຄງການ #${c.id}`}
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                // Flat clickable project row — avatar +
                                // project name + TIN. (Chevron removed; the
                                // row navigates to the project detail page.)
                                <div className="flex items-center gap-2.5">
                                  <CompanyAvatar
                                    src={c.logoUrl}
                                    name={
                                      c.concessionName ||
                                      c.companyName ||
                                      c.nameLao
                                    }
                                    size={32}
                                  />
                                  <div className="min-w-0">
                                    <div
                                      className={`text-sm font-semibold text-[#1e1b4b] dark:text-[#a5b4fc] truncate leading-tight ${fontBase}`}
                                    >
                                      <span className="truncate">
                                        {c.concessionName ||
                                          c.description ||
                                          c.companyName ||
                                          c.nameLao ||
                                          "—"}
                                      </span>
                                    </div>
                                    {c.tin && (
                                      <div className="flex items-center gap-1 mt-0.5">
                                        <span
                                          className={`text-[10px] text-[#64748b] dark:text-[#94a3b8] truncate font-mono`}
                                        >
                                          TIN: {c.tin}
                                        </span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </td>
                            {/* ── Enterprise type ─────────────────────── */}
                            {cpIsColVisible("businessType") && (
                              <td className="px-4 py-3">
                                <span
                                  className={`text-xs text-[#1f2937] dark:text-gray-300 ${fontBase}`}
                                >
                                  {c.businessType ||
                                    c.investCompany ||
                                    c.enterpriseType ||
                                    "—"}
                                </span>
                              </td>
                            )}
                            {/* ── Project location (village, district, province)
                                — clickable (📍) to open the GIS map modal when
                                the project carries coordinates. */}
                            {cpIsColVisible("location") &&
                              (() => {
                                const spatial = getConcessionSpatialSnapshot(c);
                                const _text =
                                  [c.village, c.district, c.province]
                                    .filter(Boolean)
                                    .join(", ") ||
                                  c.province ||
                                  "—";
                                return (
                                  <td className="px-4 py-3">
                                    {spatial.hasSpatialData ? (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          setMapModalProject(c);
                                        }}
                                        className="group flex items-start gap-1 text-left"
                                        data-testid={`location-map-${c.id}`}
                                        title={
                                          lang === "lo"
                                            ? "ກົດເພື່ອເບິ່ງເທິງແຜນທີ່"
                                            : "Click to view on map"
                                        }
                                      >
                                        <MapPinIcon className="size-3.5 text-[#4f46e5] dark:text-[#818cf8] shrink-0 mt-0.5" />
                                        <span
                                          className={`text-xs text-[#4f46e5] dark:text-[#818cf8] leading-snug underline decoration-dotted underline-offset-2 group-hover:decoration-solid ${fontBase}`}
                                        >
                                          {_text}
                                        </span>
                                      </button>
                                    ) : (
                                      <div className="flex items-start gap-1">
                                        <MapPinIcon className="size-3.5 text-[#94a3b8] shrink-0 mt-0.5" />
                                        <span
                                          className={`text-xs text-[#1f2937] dark:text-gray-300 leading-snug ${fontBase}`}
                                        >
                                          {_text}
                                        </span>
                                      </div>
                                    )}
                                  </td>
                                );
                              })()}
                            {/* ── Activity (mining lifecycle stage) ───── */}
                            {cpIsColVisible("activity") && (
                              <td
                                className="px-4 py-3 text-center"
                                data-testid={`activity-badge-${c.id}`}
                              >
                                <span
                                  className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-lg border ${stageCfg.bg} ${stageCfg.color} ${stageCfg.border} ${stageCfg.darkText} ${fontBase}`}
                                >
                                  <span>
                                    {STAGE_CARD_COLORS[currentStage]?.icon ||
                                      "•"}
                                  </span>
                                  {currentStage}
                                </span>
                              </td>
                            )}
                            {cpIsColVisible("minerals") && (
                              <td className="px-4 py-3">
                                <div className="flex flex-wrap gap-1">
                                  {(c.minerals || [])
                                    .slice(0, 3)
                                    .map((m: string, i: number) => (
                                      <Badge
                                        key={i}
                                        className="bg-[#f1f5f9] dark:bg-[#334155] hover:bg-[#f1f5f9] dark:hover:bg-[#334155] text-[#475569] dark:text-[#e2e8f0] px-1.5 py-0.5 text-[10px] rounded-md font-normal"
                                      >
                                        {m}
                                      </Badge>
                                    ))}
                                  {(c.minerals || []).length > 3 && (
                                    <Badge className="bg-[#f1f5f9] dark:bg-[#334155] hover:bg-[#f1f5f9] dark:hover:bg-[#334155] text-[#475569] dark:text-[#e2e8f0] px-1.5 py-0.5 text-[10px] rounded-md font-normal">
                                      +{c.minerals.length - 3}
                                    </Badge>
                                  )}
                                </div>
                              </td>
                            )}
                            {cpIsColVisible("area") && (
                              <td
                                className={`px-4 py-3 text-center text-xs font-mono text-[#202020] dark:text-gray-300`}
                              >
                                {c.concessionArea
                                  ? `${Number(c.concessionArea).toLocaleString()} ha`
                                  : "—"}
                              </td>
                            )}
                            {cpIsColVisible("projectValue") && (
                              <td
                                className={`px-4 py-3 text-right text-xs font-mono font-bold text-[#0f172a] dark:text-gray-200`}
                              >
                                {c.projectValue
                                  ? `${Number(c.projectValue).toLocaleString()} ${c.currency || "USD"}`
                                  : "—"}
                              </td>
                            )}
                            {cpIsColVisible("contractPeriod") && (
                              <td className="px-4 py-3">
                                <div
                                  className={`text-xs text-[#64748b] ${fontBase}`}
                                >
                                  {c.contractDate || "—"} ~{" "}
                                  {c.contractExpiry || "—"}
                                </div>
                                <div className="mt-1.5 w-full bg-gray-200 dark:bg-[#2d3348] rounded-full h-1.5">
                                  <div
                                    className={`h-1.5 rounded-full ${progress >= 90 ? "bg-[#ef4444]" : progress >= 70 ? "bg-[#f59e0b]" : "bg-[#4f46e5]"}`}
                                    style={{
                                      width: `${Math.min(progress, 100)}%`,
                                    }}
                                  />
                                </div>
                              </td>
                            )}
                            {/* ── Project activity status (quota/movement-linked) */}
                            {cpIsColVisible("activityStatus") && (
                              <td
                                className="px-4 py-3 text-center"
                                data-testid={`project-activity-status-${c.id}`}
                              >
                                {(() => {
                                  const activity =
                                    getProjectActivityDisplay(
                                      c,
                                      activeConcessionProjectIds,
                                    );
                                  const activityStyle =
                                    PROJECT_ACTIVITY_STATUS_STYLE[
                                      activity.status
                                    ];
                                  return (
                                    <div
                                      className="inline-flex flex-col items-center gap-1"
                                      title={
                                        lang === "lo"
                                          ? activity.tooltip.lo
                                          : activity.tooltip.en
                                      }
                                    >
                                      <span
                                        className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg border ${activityStyle.bg} ${activityStyle.color} ${activityStyle.border} ${fontBase}`}
                                      >
                                        <span
                                          className={`inline-block w-1.5 h-1.5 rounded-full ${activityStyle.dot}`}
                                        />
                                        {lang === "lo"
                                          ? activity.label.lo
                                          : activity.label.en}
                                      </span>
                                      {activity.reason && (
                                        <span
                                          className={`text-[10px] leading-tight text-[#94a3b8] max-w-[150px] whitespace-normal ${fontBase}`}
                                        >
                                          {lang === "lo"
                                            ? activity.reason.lo
                                            : activity.reason.en}
                                        </span>
                                      )}
                                    </div>
                                  );
                                })()}
                              </td>
                            )}
                            {/* ── Project status (lifecycle, derived from dates) */}
                            {cpIsColVisible("projectStatus") && (
                              <td
                                className="px-4 py-3 text-center"
                                data-testid={`project-status-${c.id}`}
                              >
                                {(() => {
                                  const ps = getContractStatus(c);
                                  const psStyle = CONTRACT_STATUS_STYLE[ps];
                                  return (
                                    <span
                                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg border ${psStyle.bg} ${psStyle.color} ${psStyle.border} ${fontBase}`}
                                    >
                                      <span
                                        className={`inline-block w-1.5 h-1.5 rounded-full ${psStyle.dot}`}
                                      />
                                      {ps}
                                    </span>
                                  );
                                })()}
                              </td>
                            )}
                            {cpIsColVisible("paymentStatus") && (
                              <td
                                className="px-4 py-3 text-center"
                                data-testid={`payment-status-${c.id}`}
                              >
                                {(() => {
                                  const pay = getCompanyPaymentStatus(c.id);
                                  const cfg =
                                    pay === "paid"
                                      ? {
                                          bg: "bg-[#f0fdf4]",
                                          color: "text-[#16a34a]",
                                          border: "border-[#bbf7d0]",
                                          dot: "bg-[#16a34a]",
                                          label: lang === "lo" ? "ຊຳລະຄົບ" : "Paid",
                                          warn: false,
                                        }
                                      : pay === "overdue"
                                        ? {
                                            bg: "bg-[#fef2f2]",
                                            color: "text-[#dc2626]",
                                            border: "border-[#fecaca]",
                                            dot: "bg-[#dc2626]",
                                            label:
                                              lang === "lo" ? "ຄ້າງຊຳລະ" : "Overdue",
                                            warn: true,
                                          }
                                        : {
                                            bg: "bg-[#fffbeb]",
                                            color: "text-[#d97706]",
                                            border: "border-[#fde68a]",
                                            dot: "bg-[#d97706]",
                                            label:
                                              lang === "lo"
                                                ? "ລໍຖ້າດຳເນີນການ"
                                                : "Pending",
                                            warn: false,
                                          };
                                  return (
                                    <span
                                      className={`inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg border ${cfg.bg} ${cfg.color} ${cfg.border} ${fontBase}`}
                                    >
                                      {cfg.warn ? (
                                        <AlertTriangleIcon className="w-3 h-3" />
                                      ) : (
                                        <span
                                          className={`inline-block w-1.5 h-1.5 rounded-full ${cfg.dot}`}
                                        />
                                      )}
                                      {cfg.label}
                                    </span>
                                  );
                                })()}
                              </td>
                            )}
                            {cpIsColVisible("rate") && (
                              <td
                                className={`px-4 py-3 text-center text-xs font-mono text-[#16a34a] dark:text-[#4ade80]`}
                              >
                                {c.rentRatePerHa
                                  ? `$${Number(c.rentRatePerHa).toLocaleString()}/ha`
                                  : "—"}
                              </td>
                            )}
                            {cpIsColVisible("remaining") && (
                              <td className="px-4 py-3 text-center">
                                <Badge
                                  className={`text-[10px] px-2 py-0.5 rounded-lg font-normal ${
                                    remain.type === "expired"
                                      ? "bg-[#fef2f2] hover:bg-[#fef2f2] text-[#ef4444]"
                                      : remain.type === "warning"
                                        ? "bg-[#fff7ed] hover:bg-[#fff7ed] text-[#f59e0b]"
                                        : "bg-[#f0fdf4] hover:bg-[#f0fdf4] text-[#059669]"
                                  } ${fontBase}`}
                                >
                                  {remain.text}
                                </Badge>
                              </td>
                            )}
                            {/* Cat09 concession fee from LaoFIDA */}
                            {cpIsColVisible("cat09") && (
                              <td
                                className="px-3 py-3 text-right"
                                data-testid={`cat09-${c.id}`}
                              >
                                {cat09Info ? (
                                  <div className="flex flex-col items-end gap-0.5">
                                    <span className="text-xs font-bold text-[#7c3aed] font-['Inter',sans-serif] tabular-nums">
                                      {cat09Info.cat09Total > 0
                                        ? `${(cat09Info.cat09Total / 1_000_000).toFixed(1)} ລ້ານ₭`
                                        : "—"}
                                    </span>
                                    <span className="inline-flex items-center justify-center h-4 px-1.5 rounded-full text-[9px] font-bold bg-[#f5f3ff] text-[#7c3aed] font-['Inter',sans-serif]">
                                      {formatNumber(cat09Info.cat09Count)} ໃບ
                                    </span>
                                  </div>
                                ) : (
                                  <span className="text-xs text-[#94a3b8]">
                                    —
                                  </span>
                                )}
                              </td>
                            )}
                            {/* Sticky-right Action cell. bg-inherit tracks
                                the row's current variant (unread amber,
                                expanded grey, striped, or default white)
                                and follows hover transitions. Inset
                                1px shadow matches the header divider. */}
                            <td
                              className="sticky right-0 z-10 bg-inherit px-3 py-3 text-center shadow-[inset_1px_0_0_0_#e2e8f0] dark:shadow-[inset_1px_0_0_0_#2d3348]"
                              data-no-row-click="true"
                            >
                              <div
                                className="relative flex items-center justify-center gap-1"
                                data-no-row-click="true"
                              >
                                {/* Quick Pay button removed — kebab menu
                                    is now the single entry point for
                                    row actions. The quickPay state +
                                    modal remain wired (other code
                                    paths can still trigger it). */}
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    actionBtnRef.current = e.currentTarget;
                                    setOpenActionMenuId(
                                      openActionMenuId === c.id ? null : c.id,
                                    );
                                  }}
                                  className="w-8 h-8 rounded-xl border border-[#dedcff] dark:border-[#312e5f] bg-white dark:bg-[#16192a] flex items-center justify-center text-[#4f46e5] dark:text-[#a5b4fc] hover:bg-[#f0eeff] dark:hover:bg-[#1e2235] transition-colors"
                                  data-testid={`btn-action-menu-${c.id}`}
                                  data-no-row-click="true"
                                >
                                  <MoreVerticalIcon className="size-4" />
                                </button>
                                <AnchoredDropdown
                                  open={openActionMenuId === c.id}
                                  anchorRef={actionBtnRef as React.RefObject<HTMLButtonElement>}
                                  onClose={() => setOpenActionMenuId(null)}
                                  align="right"
                                  width={220}
                                >
                                  <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] shadow-xl py-1">
                                    <button
                                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348] text-[#1e293b] dark:text-gray-200 ${fontBase}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        navTo(`/concession-project/${c.id}/edit`);
                                        setOpenActionMenuId(null);
                                      }}
                                    >
                                      <PencilIcon className="size-3.5 text-[#f59e0b]" />
                                      {lang === "lo" ? "ແກ້ໄຂ" : "Edit"}
                                    </button>
                                    <div
                                      className="my-1 mx-3 h-px bg-[#e2e8f0] dark:bg-[#2d3348]"
                                      aria-hidden
                                    />
                                    <button
                                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm hover:bg-[#fef2f2] dark:hover:bg-[#3a1818] text-[#dc2626] ${fontBase}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setPendingDeleteRow({
                                          id: c.id,
                                          name:
                                            c.companyName ||
                                            c.company_name ||
                                            c.nameLao ||
                                            c.name ||
                                            `#${c.id}`,
                                        });
                                        setOpenActionMenuId(null);
                                      }}
                                      data-testid={`btn-delete-project-${c.id}`}
                                    >
                                      <Trash2Icon className="size-3.5" />
                                      {lang === "lo" ? "ລຶບໂຄງການ" : "Delete project"}
                                    </button>
                                  </div>
                                </AnchoredDropdown>
                              </div>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr
                              key={`exp-${c.id}`}
                              className="bg-[#f8fafc] dark:bg-[#0d0f1a]"
                            >
                              <td colSpan={17} className="px-4 py-4">
                                <div className="ml-8 flex flex-col gap-0">
                                  {/* ── Tab Bar ── */}
                                  {(() => {
                                    const setActiveTab = (
                                      tab: "finance" | "permits" | "billing",
                                    ) =>
                                      setExpandedRowTab((prev) => ({
                                        ...prev,
                                        [c.id]: tab,
                                      }));
                                    const now = new Date();
                                    const getExpiryInfo = (
                                      expiryStr: string,
                                    ) => {
                                      if (!expiryStr || expiryStr === "—")
                                        return null;
                                      const exp = new Date(expiryStr);
                                      if (isNaN(exp.getTime())) return null;
                                      const days = Math.floor(
                                        (exp.getTime() - now.getTime()) /
                                          86400000,
                                      );
                                      if (days < 0)
                                        return {
                                          label: "ໝົດອາຍຸແລ້ວ",
                                          cls: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
                                          dot: "🔴",
                                          days,
                                        };
                                      if (days <= 30)
                                        return {
                                          label: "ໃກ້ໝົດອາຍຸ",
                                          cls: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
                                          dot: "🟡",
                                          days,
                                        };
                                      if (days <= 60)
                                        return {
                                          label: "ໃກ້ໝົດອາຍຸ",
                                          cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
                                          dot: "🟡",
                                          days,
                                        };
                                      return {
                                        label: "ປົກກະຕິ",
                                        cls: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
                                        dot: "🟢",
                                        days,
                                      };
                                    };
                                    const addYears = (
                                      dateStr: string,
                                      yrs: number,
                                    ) => {
                                      if (!dateStr) return "";
                                      const d = new Date(dateStr);
                                      if (isNaN(d.getTime())) return "";
                                      d.setFullYear(d.getFullYear() + yrs);
                                      return d.toISOString().split("T")[0];
                                    };
                                    const permits: Array<{
                                      type: string;
                                      docNo: string;
                                      issueDate: string;
                                      expiryDate: string;
                                    }> = [];
                                    if (c.contractDate || c.contractExpiry) {
                                      permits.push({
                                        type: "ສັນຍາ CA",
                                        docNo: c.licenseNo || `CA-${c.id}`,
                                        issueDate: c.contractDate || "—",
                                        expiryDate: c.contractExpiry || "—",
                                      });
                                    }
                                    if (c.licenseNo && c.contractDate) {
                                      permits.push({
                                        type: "ໃບອະນຸຍາດຂຸດຄົ້ນ",
                                        docNo: c.licenseNo,
                                        issueDate: c.contractDate,
                                        expiryDate: addYears(c.contractDate, 5),
                                      });
                                    }
                                    if (c.contractDate) {
                                      const expY = new Date(c.contractDate);
                                      expY.setFullYear(expY.getFullYear() + 3);
                                      permits.push({
                                        type: "ໃບອະນຸຍາດສິ່ງແວດລ້ອມ",
                                        docNo: `ENV-${c.id}/${expY.getFullYear()}`,
                                        issueDate: c.contractDate,
                                        expiryDate: addYears(c.contractDate, 3),
                                      });
                                    }
                                    return (
                                      <>
                                        {/* Tab strip */}
                                        <div className="flex gap-0 border-b border-[#e2e8f0] dark:border-[#2d3348] mb-4">
                                          {(
                                            [
                                              {
                                                id: "permits",
                                                label:
                                                  lang === "lo"
                                                    ? "ໃບອະນຸຍາດ ແລະ ສັນຍາ"
                                                    : "Permits & Contracts",
                                              },
                                              {
                                                id: "billing",
                                                label:
                                                  lang === "lo"
                                                    ? "ການວາງບິນ ແລະ ຊຳລະ"
                                                    : "Billing & Payments",
                                              },
                                            ] as Array<{
                                              id:
                                                | "finance"
                                                | "permits"
                                                | "billing";
                                              label: string;
                                            }>
                                          ).map((tab) => (
                                            <button
                                              key={tab.id}
                                              onClick={() =>
                                                setActiveTab(tab.id)
                                              }
                                              className={`px-4 py-2.5 text-sm border-b-2 -mb-px transition-colors ${fontBase} ${
                                                activeTab === tab.id
                                                  ? "border-[#4f46e5] text-[#4f46e5] font-semibold"
                                                  : "border-transparent text-[#64748b] dark:text-[#94a3b8] hover:text-[#4f46e5] hover:border-[#c7d2fe] dark:border-[#312e5f]"
                                              }`}
                                            >
                                              {tab.label}
                                            </button>
                                          ))}
                                        </div>

                                        {/* ── Tab 1: Finance & Payments ── */}
                                        {activeTab === "finance" && (
                                          <div className="flex flex-col gap-4">
                                            {/* Summary bar */}
                                            <div className="flex items-center gap-5 px-1 flex-wrap">
                                              <div
                                                className={`text-xs ${fontBase}`}
                                              >
                                                <span className="text-[#94a3b8]">
                                                  {t(L.totalOwed, lang)}:{" "}
                                                </span>
                                                <span className="font-semibold text-[#202020] dark:text-white font-['Inter',sans-serif]">
                                                  $
                                                  {totalOwedSum.toLocaleString(
                                                    "en-US",
                                                  )}
                                                </span>
                                              </div>
                                              <div
                                                className={`text-xs ${fontBase}`}
                                              >
                                                <span className="text-[#94a3b8]">
                                                  {t(L.totalPaidSum, lang)}
                                                  :{" "}
                                                </span>
                                                <span className="font-semibold text-[#059669] font-['Inter',sans-serif]">
                                                  $
                                                  {totalPaidSum.toLocaleString(
                                                    "en-US",
                                                  )}
                                                </span>
                                              </div>
                                              <div
                                                className={`text-xs ${fontBase}`}
                                              >
                                                <span className="text-[#94a3b8]">
                                                  {t(L.balance, lang)}:{" "}
                                                </span>
                                                <span
                                                  className={`font-semibold font-['Inter',sans-serif] ${totalOwedSum - totalPaidSum > 0 ? "text-[#ef4444]" : "text-[#059669]"}`}
                                                >
                                                  $
                                                  {(
                                                    totalOwedSum - totalPaidSum
                                                  ).toLocaleString("en-US")}
                                                </span>
                                              </div>
                                              <Button
                                                variant="outline"
                                                size="sm"
                                                className={`ml-auto h-7 text-xs rounded-lg gap-1 ${fontBase}`}
                                                onClick={() =>
                                                  openPaymentModal(c.id)
                                                }
                                                data-testid={`btn-add-payment-${c.id}`}
                                              >
                                                <PlusIcon className="size-3" />
                                                {t(L.addPayment, lang)}
                                              </Button>
                                            </div>

                                            {/* Section A: fees from Excel / ລາຍຮັບພາກລັດ */}
                                            {companyFees.length > 0 && (
                                              <div>
                                                <p
                                                  className={`text-[10px] font-semibold text-[#7c3aed] uppercase mb-1.5 flex items-center gap-1.5 ${fontBase}`}
                                                >
                                                  <ReceiptIcon className="size-3" />
                                                  {lang === "lo"
                                                    ? "ຄ່າສຳປະທານ — ຈາກ Excel / ລາຍຮັບພາກລັດ"
                                                    : "Concession Fees — from Excel / Revenue Module"}
                                                  <span className="inline-flex items-center justify-center bg-[#7c3aed] text-white text-[10px] font-bold rounded-full min-w-[16px] h-4 px-1 font-['Inter',sans-serif]">
                                                    {formatNumber(companyFees.length)}
                                                  </span>
                                                </p>
                                                <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#ddd6fe] dark:border-[#4c1d95] overflow-x-auto">
                                                  <table className="w-full text-xs">
                                                    <thead>
                                                      <tr className="bg-[#f5f3ff] dark:bg-[#1e1b4b]">
                                                        <th
                                                          className={`px-3 py-2 text-left text-[10px] font-semibold text-[#7c3aed] uppercase ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ປີງົບປະມານ"
                                                            : "Fiscal Year"}
                                                        </th>
                                                        <th
                                                          className={`px-3 py-2 text-center text-[10px] font-semibold text-[#7c3aed] uppercase ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ງວດ"
                                                            : "Period"}
                                                        </th>
                                                        <th
                                                          className={`px-3 py-2 text-right text-[10px] font-semibold text-[#7c3aed] uppercase ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ມູນຄ່າ USD"
                                                            : "Amount USD"}
                                                        </th>
                                                        <th
                                                          className={`px-3 py-2 text-right text-[10px] font-semibold text-[#7c3aed] uppercase ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ມູນຄ່າ LAK"
                                                            : "Amount LAK"}
                                                        </th>
                                                        <th
                                                          className={`px-3 py-2 text-center text-[10px] font-semibold text-[#7c3aed] uppercase ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ສະຖານະ"
                                                            : "Status"}
                                                        </th>
                                                      </tr>
                                                    </thead>
                                                    <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#1e1b4b]">
                                                      {companyFees.map(
                                                        (f: any) => (
                                                          <tr
                                                            key={f.id}
                                                            className="hover:bg-[#f5f3ff] dark:hover:bg-[#1e1b4b]/40"
                                                          >
                                                            <td className="px-3 py-2 text-[#374151] dark:text-[#d1d5db] font-['Inter',sans-serif]">
                                                              {f.payment_period ||
                                                                "—"}
                                                            </td>
                                                            <td className="px-3 py-2 text-center">
                                                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#4f46e5] font-semibold font-['Inter',sans-serif]">
                                                                M{f.month_group}
                                                              </span>
                                                            </td>
                                                            <td className="px-3 py-2 text-right font-mono font-semibold text-[#4f46e5]">
                                                              {f.contract_usd
                                                                ? "$" +
                                                                  Number(
                                                                    f.contract_usd,
                                                                  ).toLocaleString(
                                                                    "en-US",
                                                                  )
                                                                : "—"}
                                                            </td>
                                                            <td className="px-3 py-2 text-right font-mono text-[10px] text-[#64748b]">
                                                              {f.central_total_lak
                                                                ? Number(
                                                                    f.central_total_lak,
                                                                  ).toLocaleString(
                                                                    "en-US",
                                                                  ) + " ₭"
                                                                : "—"}
                                                            </td>
                                                            <td className="px-3 py-2 text-center">
                                                              {f.note ===
                                                              "ໃຫ້ລ້າ" ? (
                                                                <span
                                                                  className={`text-[10px] px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-semibold ${fontBase}`}
                                                                >
                                                                  {lang === "lo"
                                                                    ? "ຊື້ສິດ"
                                                                    : "Buy Right"}
                                                                </span>
                                                              ) : (
                                                                <span
                                                                  className={`text-[10px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 font-semibold ${fontBase}`}
                                                                >
                                                                  {lang === "lo"
                                                                    ? "ຊຳລະແລ້ວ"
                                                                    : "Paid"}
                                                                </span>
                                                              )}
                                                            </td>
                                                          </tr>
                                                        ),
                                                      )}
                                                    </tbody>
                                                  </table>
                                                </div>
                                              </div>
                                            )}

                                            {/* Section B: manual payment records */}
                                            <div>
                                              <div className="flex items-center gap-4 mb-2">
                                                <p
                                                  className={`text-[10px] font-semibold text-[#4f46e5] uppercase mb-1.5 flex items-center gap-1.5 ${fontBase}`}
                                                >
                                                  <LayersIcon className="size-3" />
                                                  {lang === "lo"
                                                    ? "ການຊຳລະດ້ວຍຕົນເອງ"
                                                    : "Manual Payment Records"}
                                                </p>
                                                <Button
                                                  className="cursor-pointer"
                                                  onClick={() =>
                                                    handlePrintByElementId(
                                                      "certificate-concession",
                                                      "ໜັງສືແຈ້ງສຳປະທານ",
                                                    )
                                                  }
                                                >
                                                  ໜັງສືແຈ້ງສຳປະທານ
                                                </Button>
                                                <Button
                                                  className="cursor-pointer"
                                                  onClick={() =>
                                                    handlePrintByElementId(
                                                      "certificate-fundraising",
                                                      "ໜັງສືແຈ້ງຮ່ວງທຶນຕ່າງໆ",
                                                    )
                                                  }
                                                >
                                                  ໜັງສືແຈ້ງຮ່ວງທຶນຕ່າງໆ
                                                </Button>
                                                <Button
                                                  className="cursor-pointer"
                                                  onClick={() =>
                                                    handlePrintByElementId(
                                                      "certificate",
                                                      "ໃບຢັ້ງຢືນ",
                                                    )
                                                  }
                                                >
                                                  ໃບຢັ້ງຢືນ
                                                </Button>
                                                <div
                                                  style={{ display: "none" }}
                                                >
                                                  <div id="certificate-concession">
                                                    <CertificateConcession
                                                      project={{
                                                        ...c,
                                                        noticeNumber:
                                                          latestConcessionNotice?.id,
                                                        noticeDate:
                                                          latestConcessionNotice?.issueDate,
                                                      }}
                                                    />
                                                  </div>
                                                  <div id="certificate-fundraising">
                                                    <CertificateFundraising
                                                      project={{
                                                        ...c,
                                                        noticeNumber:
                                                          latestFundNotice?.id,
                                                        noticeDate:
                                                          latestFundNotice?.issueDate,
                                                      }}
                                                    />
                                                  </div>
                                                  <div id="certificate">
                                                    <Certificate
                                                      project={{
                                                        ...c,
                                                        certificateNumber:
                                                          latestConcessionNotice?.id ||
                                                          latestFundNotice?.id,
                                                        certificateDate:
                                                          latestFundNotice?.issueDate ||
                                                          latestConcessionNotice?.issueDate,
                                                        concessionNoticeNumber:
                                                          latestConcessionNotice?.id,
                                                        concessionNoticeDate:
                                                          latestConcessionNotice?.issueDate,
                                                        fundNoticeNumber:
                                                          latestFundNotice?.id,
                                                        fundNoticeDate:
                                                          latestFundNotice?.issueDate,
                                                      }}
                                                    />
                                                  </div>
                                                </div>
                                              </div>
                                              {companyPayments.length > 0 ? (
                                                <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-x-auto">
                                                  <table className="w-full text-xs">
                                                    <thead>
                                                      <tr className="bg-[#f8f9fc] dark:bg-[#0f1117]">
                                                        <th
                                                          className={`text-left px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ປີງົບປະມານ"
                                                            : "Fiscal Year"}
                                                        </th>
                                                        <th
                                                          className={`text-left px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ງວດ/ປະເພດ"
                                                            : "Period / Type"}
                                                        </th>
                                                        <th
                                                          className={`text-right px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ມູນຄ່າ USD"
                                                            : "Amount USD"}
                                                        </th>
                                                        <th
                                                          className={`text-right px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ຊຳລະ USD"
                                                            : "Paid USD"}
                                                        </th>
                                                        <th
                                                          className={`text-left px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ວັນທີມອບ"
                                                            : "Payment Date"}
                                                        </th>
                                                        <th
                                                          className={`text-left px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                        >
                                                          {t(L.receiptNo, lang)}
                                                        </th>
                                                        <th
                                                          className={`text-center px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ສະຖານະ"
                                                            : "Status"}
                                                        </th>
                                                        <th
                                                          className={`text-center px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                        >
                                                          {t(L.actions, lang)}
                                                        </th>
                                                      </tr>
                                                    </thead>
                                                    <tbody>
                                                      {companyPayments.map(
                                                        (p: any) => (
                                                          <tr
                                                            key={p.id}
                                                            className="border-t border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8f9fc] dark:hover:bg-[#12141f]"
                                                          >
                                                            <td className="px-3 py-2.5 font-semibold text-[#202020] dark:text-white font-['Inter',sans-serif]">
                                                              {p.year}
                                                            </td>
                                                            <td className="px-3 py-2.5">
                                                              <span
                                                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                                                  (p.paymentType ||
                                                                    "ຄ່າສຳປະທານ") ===
                                                                  "ຄ່າດິນ"
                                                                    ? "bg-[#e0f2fe] text-[#0369a1]"
                                                                    : (p.paymentType ||
                                                                          "ຄ່າສຳປະທານ") ===
                                                                        "ຄ່າລິຂະສິດ"
                                                                      ? "bg-[#f3e8ff] text-[#7c3aed]"
                                                                      : "bg-[#eef2ff] text-[#4f46e5]"
                                                                } ${fontBase}`}
                                                              >
                                                                {p.paymentType ||
                                                                  "ຄ່າສຳປະທານ"}
                                                              </span>
                                                            </td>
                                                            <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#202020] dark:text-white">
                                                              $
                                                              {Number(
                                                                p.totalUsd || 0,
                                                              ).toLocaleString(
                                                                "en-US",
                                                              )}
                                                            </td>
                                                            <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#059669]">
                                                              $
                                                              {Number(
                                                                p.paidAmount ||
                                                                  0,
                                                              ).toLocaleString(
                                                                "en-US",
                                                              )}
                                                            </td>
                                                            <td
                                                              className={`px-3 py-2.5 text-[#64748b] ${fontBase}`}
                                                            >
                                                              {p.paymentDate ||
                                                                "—"}
                                                            </td>
                                                            <td className="px-3 py-2.5 text-[#64748b] font-mono">
                                                              {p.receiptNo ||
                                                                "—"}
                                                            </td>
                                                            <td className="px-3 py-2.5 text-center">
                                                              <Badge
                                                                className={`text-[10px] px-2 py-0.5 rounded-lg font-normal ${p.status === "paid" ? "bg-[#f0fdf4] hover:bg-[#f0fdf4] text-[#059669]" : "bg-[#fff7ed] hover:bg-[#fff7ed] text-[#f59e0b]"} ${fontBase}`}
                                                              >
                                                                {p.status ===
                                                                "paid"
                                                                  ? t(
                                                                      L.paid,
                                                                      lang,
                                                                    )
                                                                  : t(
                                                                      L.pending,
                                                                      lang,
                                                                    )}
                                                              </Badge>
                                                            </td>
                                                            <td className="px-3 py-2.5 text-center">
                                                              <div className="flex items-center justify-center gap-1">
                                                                <Button
                                                                  variant="ghost"
                                                                  size="icon"
                                                                  className="size-7 rounded-lg"
                                                                  title={t(
                                                                    L.editPayment,
                                                                    lang,
                                                                  )}
                                                                  onClick={() =>
                                                                    openPaymentModal(
                                                                      c.id,
                                                                      p,
                                                                    )
                                                                  }
                                                                  data-testid={`btn-edit-payment-${p.id}`}
                                                                >
                                                                  <PencilIcon className="size-3.5 text-[#f59e0b]" />
                                                                </Button>
                                                                <Button
                                                                  variant="ghost"
                                                                  size="icon"
                                                                  className="size-7 rounded-lg"
                                                                  title={t(
                                                                    L.deletePayment,
                                                                    lang,
                                                                  )}
                                                                  onClick={() =>
                                                                    handleDeletePayment(
                                                                      p.id,
                                                                    )
                                                                  }
                                                                  data-testid={`btn-delete-payment-${p.id}`}
                                                                >
                                                                  <Trash2Icon className="size-3.5 text-[#ef4444]" />
                                                                </Button>
                                                              </div>
                                                            </td>
                                                          </tr>
                                                        ),
                                                      )}
                                                    </tbody>
                                                  </table>
                                                </div>
                                              ) : (
                                                <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] p-6 text-center">
                                                  <DollarSignIcon className="size-8 text-[#e2e8f0] mx-auto mb-2" />
                                                  <p
                                                    className={`text-xs text-[#94a3b8] mb-3 ${fontBase}`}
                                                  >
                                                    {lang === "lo"
                                                      ? "ບໍ່ມີຂໍ້ມູນການຊຳລະ"
                                                      : "No payment records"}
                                                  </p>
                                                  <Button
                                                    variant="outline"
                                                    className={`h-8 text-xs rounded-lg gap-1.5 ${fontBase}`}
                                                    onClick={() =>
                                                      openPaymentModal(c.id)
                                                    }
                                                    data-testid={`btn-first-payment-${c.id}`}
                                                  >
                                                    <PlusIcon className="size-3.5" />
                                                    {t(L.addPayment, lang)}
                                                  </Button>
                                                </div>
                                              )}
                                            </div>
                                          </div>
                                        )}

                                        {/* ── Tab 2: Permits & Contracts ── */}
                                        {activeTab === "permits" && (
                                          <div>
                                            {permits.length > 0 ? (
                                              <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-x-auto">
                                                <table className="w-full text-xs">
                                                  <thead>
                                                    <tr className="bg-[#f8f9fc] dark:bg-[#0f1117]">
                                                      <th
                                                        className={`text-left px-3 py-2.5 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                      >
                                                        {lang === "lo"
                                                          ? "ປະເພດເອກະສານ"
                                                          : "Document Type"}
                                                      </th>
                                                      <th
                                                        className={`text-left px-3 py-2.5 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                      >
                                                        {lang === "lo"
                                                          ? "ເລກທີ"
                                                          : "Doc No."}
                                                      </th>
                                                      <th
                                                        className={`text-left px-3 py-2.5 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                      >
                                                        {lang === "lo"
                                                          ? "ວັນທີອອກ"
                                                          : "Issue Date"}
                                                      </th>
                                                      <th
                                                        className={`text-left px-3 py-2.5 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                      >
                                                        {lang === "lo"
                                                          ? "ວັນທີໝົດອາຍຸ"
                                                          : "Expiry Date"}
                                                      </th>
                                                      <th
                                                        className={`text-center px-3 py-2.5 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                      >
                                                        {lang === "lo"
                                                          ? "ສະຖານະ"
                                                          : "Status"}
                                                      </th>
                                                      <th
                                                        className={`text-center px-3 py-2.5 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                      >
                                                        {lang === "lo"
                                                          ? "ໄຟລ໌"
                                                          : "File"}
                                                      </th>
                                                    </tr>
                                                  </thead>
                                                  <tbody>
                                                    {permits.map((perm, pi) => {
                                                      const info =
                                                        getExpiryInfo(
                                                          perm.expiryDate,
                                                        );
                                                      return (
                                                        <tr
                                                          key={pi}
                                                          className="border-t border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8f9fc] dark:hover:bg-[#12141f]"
                                                        >
                                                          <td
                                                            className={`px-3 py-2.5 font-semibold text-[#202020] dark:text-white ${fontBase}`}
                                                          >
                                                            {perm.type}
                                                          </td>
                                                          <td className="px-3 py-2.5 font-mono text-[#374151] dark:text-[#d1d5db]">
                                                            {perm.docNo || "—"}
                                                          </td>
                                                          <td
                                                            className={`px-3 py-2.5 text-[#64748b] ${fontBase}`}
                                                          >
                                                            {perm.issueDate ||
                                                              "—"}
                                                          </td>
                                                          <td
                                                            className={`px-3 py-2.5 font-semibold ${info && info.days !== undefined && info.days < 0 ? "text-[#ef4444]" : "text-[#374151] dark:text-[#d1d5db]"} font-['Inter',sans-serif]`}
                                                          >
                                                            {perm.expiryDate ||
                                                              "—"}
                                                          </td>
                                                          <td className="px-3 py-2.5 text-center">
                                                            {info ? (
                                                              <span
                                                                className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold ${info.cls} ${fontBase}`}
                                                              >
                                                                <span>
                                                                  {info.dot}
                                                                </span>
                                                                {info.label}
                                                              </span>
                                                            ) : (
                                                              <span
                                                                className={`text-[10px] text-[#94a3b8] ${fontBase}`}
                                                              >
                                                                —
                                                              </span>
                                                            )}
                                                          </td>
                                                          <td className="px-3 py-2.5 text-center">
                                                            <button
                                                              title={
                                                                lang === "lo"
                                                                  ? "ເບິ່ງໄຟລ໌ PDF"
                                                                  : "View PDF"
                                                              }
                                                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[10px] text-[#4f46e5] font-semibold hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] transition-colors ${fontBase}`}
                                                              onClick={() =>
                                                                toast({
                                                                  variant:
                                                                    "destructive",
                                                                  description:
                                                                    lang ===
                                                                    "lo"
                                                                      ? "ຍັງບໍ່ທັນມີໄຟລ໌ PDF — ກະລຸນາອັບໂຫລດ"
                                                                      : "No PDF uploaded yet",
                                                                })
                                                              }
                                                            >
                                                              <FileTextIcon className="size-3" />
                                                              PDF
                                                            </button>
                                                          </td>
                                                        </tr>
                                                      );
                                                    })}
                                                  </tbody>
                                                </table>
                                              </div>
                                            ) : (
                                              <div className="bg-white dark:bg-[#1a1d2e] rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] p-8 text-center">
                                                <FileTextIcon className="size-10 text-[#e2e8f0] mx-auto mb-2" />
                                                <p
                                                  className={`text-xs text-[#94a3b8] ${fontBase}`}
                                                >
                                                  {lang === "lo"
                                                    ? "ບໍ່ມີໃບອະນຸຍາດທີ່ບັນທຶກໄວ້"
                                                    : "No permits recorded"}
                                                </p>
                                              </div>
                                            )}
                                          </div>
                                        )}

                                        {/* ── Tab 3: Billing & Penalties ── */}
                                        {activeTab === "billing" &&
                                          (() => {
                                            const notices =
                                              billingNotices[c.id] || [];
                                            const latest = notices.length
                                              ? notices[notices.length - 1]
                                              : null;
                                            const ps = payInfo;
                                            const outstandingLAK =
                                              ps.outstandingLAK;
                                            const isPaidStatus =
                                              ps.status === "paid";
                                            const statusColors: Record<
                                              string,
                                              string
                                            > = {
                                              paid: "bg-[#f0fdf4] text-[#059669] border-emerald-200",
                                              pending:
                                                "bg-[#eff6ff] text-[#2563eb] border-blue-200",
                                              overdue:
                                                "bg-[#fef2f2] text-[#ef4444] border-red-200",
                                              fined:
                                                "bg-[#fdf4ff] text-[#7c3aed] border-purple-200",
                                            };
                                            const statusLabel: Record<
                                              string,
                                              string
                                            > = {
                                              paid:
                                                lang === "lo"
                                                  ? "🟢 ຊຳລະແລ້ວ"
                                                  : "🟢 Paid",
                                              pending:
                                                lang === "lo"
                                                  ? "🔵 ລໍຖ້າ"
                                                  : "🔵 Pending",
                                              overdue:
                                                lang === "lo"
                                                  ? "⚠️ ເກີນກຳນົດ"
                                                  : "⚠️ Overdue",
                                              fined:
                                                lang === "lo"
                                                  ? "💀 ໄລ່ເບ້ຍ"
                                                  : "💀 Fined",
                                            };
                                            const openBillingNoticeForm = (
                                              type: "concession" | "fund",
                                              year?: number,
                                            ) => {
                                              const preview =
                                                getBillingNoticePreviewMeta(
                                                  type,
                                                );
                                              setNoticeFormTarget({
                                                type,
                                                companyId: c.id,
                                                companyName: c.nameLao || "",
                                                concessionName:
                                                  c.concessionName || "",
                                                area: c.area || "0",
                                                minerals: Array.isArray(
                                                  c.minerals,
                                                )
                                                  ? c.minerals.join(", ")
                                                  : c.minerals || "",
                                                province: c.province || "",
                                                district: c.district || "",
                                                village: c.village || "",
                                                tin: c.tin || "",
                                                previewDocumentNumber:
                                                  preview.documentNumber,
                                                previewIssueDate:
                                                  preview.issueDate,
                                                ...(year != null
                                                  ? { year }
                                                  : {}),
                                              } as any);
                                            };
                                            const annualObligations =
                                              getAnnualObligations(c.id);
                                            const concessionObligations =
                                              annualObligations.filter(
                                                (obligation) =>
                                                  obligation.feeType ===
                                                  "concession",
                                              );
                                            const fundObligations =
                                              annualObligations.filter(
                                                (obligation) =>
                                                  obligation.feeType === "fund",
                                              );
                                            const renderObligationTable = (
                                              title: string,
                                              feeType: "concession" | "fund",
                                              rows: AnnualObligation[],
                                              accent: string,
                                            ) => {
                                              if (rows.length === 0) {
                                                return (
                                                  <div className="rounded-2xl border border-dashed border-[#cbd5e1] dark:border-[#2d3348] p-4 text-center">
                                                    <p
                                                      className={`text-xs text-[#94a3b8] ${fontBase}`}
                                                    >
                                                      {lang === "lo"
                                                        ? `ຍັງບໍ່ມີຂໍ້ມູນ ${title}`
                                                        : `No ${title} data`}
                                                    </p>
                                                  </div>
                                                );
                                              }

                                              const totalOutstandingLAK =
                                                rows.reduce(
                                                  (s, row) =>
                                                    s + row.outstandingLAK,
                                                  0,
                                                );
                                              const totalPenaltyLAK =
                                                rows.reduce(
                                                  (s, row) => s + row.penaltyLAK,
                                                  0,
                                                );

                                              return (
                                                <div className="rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden bg-white dark:bg-[#0f1117]">
                                                  <div
                                                    className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between"
                                                    style={{
                                                      background: `${accent}15`,
                                                    }}
                                                  >
                                                    <div className="flex items-center gap-2">
                                                      <span
                                                        className="w-2 h-2 rounded-full"
                                                        style={{
                                                          background: accent,
                                                        }}
                                                      />
                                                      <span
                                                        className={`text-sm font-bold text-[#0f172a] dark:text-white ${fontBase}`}
                                                      >
                                                        {title}
                                                      </span>
                                                      <span
                                                        className={`text-[10px] text-[#64748b] ${fontBase}`}
                                                      >
                                                        {rows.length}{" "}
                                                        {lang === "lo"
                                                          ? "ລາຍການ"
                                                          : "rows"}
                                                      </span>
                                                    </div>
                                                    <div className="text-right">
                                                      <div className="text-xs font-bold tabular-nums text-[#0f172a] dark:text-white">
                                                        ₭{" "}
                                                        {(
                                                          totalOutstandingLAK /
                                                          1_000_000
                                                        ).toFixed(2)}
                                                        M
                                                        {totalPenaltyLAK > 0 && (
                                                          <span className="text-[#7c3aed]">
                                                            {" "}
                                                            +
                                                            {(
                                                              totalPenaltyLAK /
                                                              1_000_000
                                                            ).toFixed(2)}
                                                            M
                                                          </span>
                                                        )}
                                                      </div>
                                                      <div className="text-[9px] text-[#94a3b8] tabular-nums">
                                                        {lang === "lo"
                                                          ? "ຍອດຄ້າງລວມ"
                                                          : "Total outstanding"}
                                                      </div>
                                                    </div>
                                                  </div>
                                                  <table className="w-full text-xs">
                                                    <thead className="bg-[#f8fafc] dark:bg-[#12141f] text-[#64748b]">
                                                      <tr>
                                                        <th
                                                          className={`px-3 py-2 text-left font-medium ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ປີ"
                                                            : "Year"}
                                                        </th>
                                                        <th
                                                          className={`px-3 py-2 text-right font-medium ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ຍອດ"
                                                            : "Amount"}
                                                        </th>
                                                        <th
                                                          className={`px-3 py-2 text-right font-medium ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ຊຳລະແລ້ວ"
                                                            : "Paid"}
                                                        </th>
                                                        <th
                                                          className={`px-3 py-2 text-right font-medium ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ຄ່າປັບໃໝ"
                                                            : "Penalty"}
                                                        </th>
                                                        <th
                                                          className={`px-3 py-2 text-center font-medium ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ສະຖານະ"
                                                            : "Status"}
                                                        </th>
                                                        <th
                                                          className={`px-3 py-2 text-right font-medium ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ຈັດການ"
                                                            : "Action"}
                                                        </th>
                                                      </tr>
                                                    </thead>
                                                    <tbody>
                                                      {rows.map((row) => {
                                                        const statusClass: Record<
                                                          string,
                                                          string
                                                        > = {
                                                          paid: "bg-[#f0fdf4] text-[#059669]",
                                                          scheduled:
                                                            "bg-[#f1f5f9] text-[#64748b]",
                                                          pending:
                                                            "bg-[#eff6ff] text-[#2563eb]",
                                                          overdue:
                                                            "bg-[#fef2f2] text-[#ef4444]",
                                                          fined:
                                                            "bg-[#fdf4ff] text-[#7c3aed]",
                                                        };
                                                        const statusIcon: Record<
                                                          string,
                                                          string
                                                        > = {
                                                          paid: "🟢",
                                                          scheduled: "⚪",
                                                          pending: "🔵",
                                                          overdue: "⚠️",
                                                          fined: "💀",
                                                        };
                                                        const statusTextLo: Record<
                                                          string,
                                                          string
                                                        > = {
                                                          paid: "ຊຳລະແລ້ວ",
                                                          scheduled:
                                                            "ກຳນົດໄວ້",
                                                          pending: "ລໍຖ້າ",
                                                          overdue:
                                                            "ເກີນກຳນົດ",
                                                          fined: "ປັບໃໝ",
                                                        };
                                                        const matchingNotice =
                                                          row.noticeId
                                                            ? notices.find(
                                                                (notice) =>
                                                                  notice.id ===
                                                                  row.noticeId,
                                                              )
                                                            : null;

                                                        return (
                                                          <tr
                                                            key={`${row.feeType}-${row.year}-${row.noticeId || "auto"}`}
                                                            className="border-t border-[#e2e8f0] dark:border-[#2d3348]"
                                                          >
                                                            <td
                                                              className={`px-3 py-2 text-left font-mono ${fontBase}`}
                                                            >
                                                              {row.year}
                                                            </td>
                                                            <td className="px-3 py-2 text-right tabular-nums">
                                                              <div className="font-semibold text-[#0f172a] dark:text-gray-200">
                                                                ₭{" "}
                                                                {(
                                                                  (row.amountUSD *
                                                                    (concessionFeePolicy.usdToLakRate ||
                                                                      21_000)) /
                                                                  1_000_000
                                                                ).toFixed(2)}
                                                                M
                                                              </div>
                                                              <div className="text-[9px] text-[#94a3b8]">
                                                                $
                                                                {row.amountUSD.toLocaleString(
                                                                  undefined,
                                                                  {
                                                                    minimumFractionDigits: row.amountUSD % 1 !== 0 ? 2 : 0,
                                                                    maximumFractionDigits: 2,
                                                                  },
                                                                )}
                                                              </div>
                                                            </td>
                                                            <td className="px-3 py-2 text-right tabular-nums text-[#059669]">
                                                              $
                                                              {row.paidUSD.toLocaleString(
                                                                undefined,
                                                                {
                                                                  minimumFractionDigits: row.paidUSD % 1 !== 0 ? 2 : 0,
                                                                  maximumFractionDigits: 2,
                                                                },
                                                              )}
                                                            </td>
                                                            <td className="px-3 py-2 text-right tabular-nums">
                                                              {row.penaltyUSD >
                                                              0 ? (
                                                                <>
                                                                  <div className="font-semibold text-[#7c3aed]">
                                                                    ₭{" "}
                                                                    {(
                                                                      row.penaltyLAK /
                                                                      1_000_000
                                                                    ).toFixed(2)}
                                                                    M
                                                                  </div>
                                                                  <div className="text-[9px] text-[#94a3b8]">
                                                                    {row.monthsLate.toFixed(
                                                                      1,
                                                                    )}{" "}
                                                                    mo
                                                                    {row.capped &&
                                                                      " · CAP"}
                                                                  </div>
                                                                </>
                                                              ) : (
                                                                <span className="text-[#cbd5e1]">
                                                                  —
                                                                </span>
                                                              )}
                                                            </td>
                                                            <td className="px-3 py-2 text-center">
                                                              <span
                                                                className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md font-semibold ${statusClass[row.status]} ${fontBase}`}
                                                              >
                                                                {
                                                                  statusIcon[
                                                                    row.status
                                                                  ]
                                                                }{" "}
                                                                {lang === "lo"
                                                                  ? statusTextLo[
                                                                      row.status
                                                                    ]
                                                                  : row.status}
                                                              </span>
                                                            </td>
                                                            <td className="px-3 py-2 text-right">
                                                              {!matchingNotice &&
                                                              row.status !==
                                                                "paid" &&
                                                              row.status !==
                                                                "scheduled" ? (
                                                                <button
                                                                  type="button"
                                                                  onClick={() =>
                                                                    openBillingNoticeForm(
                                                                      feeType,
                                                                      row.year,
                                                                    )
                                                                  }
                                                                  className={`text-[10px] text-white px-2 py-1 rounded-md font-semibold hover:opacity-90 transition-opacity ${fontBase}`}
                                                                  style={{
                                                                    background:
                                                                      accent,
                                                                  }}
                                                                  data-testid={`btn-issue-${feeType}-${row.year}`}
                                                                >
                                                                  {lang ===
                                                                  "lo"
                                                                    ? "ສ້າງໜັງສື"
                                                                    : "Issue"}
                                                                </button>
                                                              ) : matchingNotice ? (
                                                                <span
                                                                  className={`text-[10px] text-[#64748b] ${fontBase}`}
                                                                >
                                                                  {lang ===
                                                                  "lo"
                                                                    ? "ມີໃບແຈ້ງແລ້ວ"
                                                                    : "Notice issued"}
                                                                </span>
                                                              ) : (
                                                                <span className="text-[10px] text-[#cbd5e1]">
                                                                  —
                                                                </span>
                                                              )}
                                                            </td>
                                                          </tr>
                                                        );
                                                      })}
                                                    </tbody>
                                                  </table>
                                                </div>
                                              );
                                            };
                                            return (
                                              <div className="flex flex-col gap-4">
                                                {(concessionObligations.length >
                                                  0 ||
                                                  fundObligations.length >
                                                    0) && (
                                                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                                    {renderObligationTable(
                                                      lang === "lo"
                                                        ? "ຄ່າສຳປະທານ"
                                                        : "Concession Fee",
                                                      "concession",
                                                      concessionObligations,
                                                      "#4f46e5",
                                                    )}
                                                    {renderObligationTable(
                                                      lang === "lo"
                                                        ? "ຄ່າຮ່ວງພັນທະ"
                                                        : "Fund Obligation",
                                                      "fund",
                                                      fundObligations,
                                                      "#0891b2",
                                                    )}
                                                  </div>
                                                )}
                                                {/* Status summary card */}
                                                {isPaidStatus ? (
                                                  <div className="flex flex-wrap justify-start gap-2">
                                                    <Button
                                                      type="button"
                                                      size="sm"
                                                      onClick={() =>
                                                        openBillingNoticeForm(
                                                          "concession",
                                                        )
                                                      }
                                                      className={`h-9 rounded-xl bg-[#4f46e5] px-4 text-[12px] font-semibold text-white shadow-none hover:bg-[#4338ca] ${fontBase}`}
                                                    >
                                                      <FileTextIcon className="size-3.5" />
                                                      {lang === "lo"
                                                        ? "ສ້າງໜັງສືແຈ້ງຄ່າສຳປະທານ"
                                                        : "Create Concession Notice"}
                                                    </Button>
                                                    <Button
                                                      type="button"
                                                      size="sm"
                                                      onClick={() =>
                                                        openBillingNoticeForm(
                                                          "fund",
                                                        )
                                                      }
                                                      className={`h-9 rounded-xl bg-[#4f46e5] px-4 text-[12px] font-semibold text-white shadow-none hover:bg-[#4338ca] ${fontBase}`}
                                                    >
                                                      <FileTextIcon className="size-3.5" />
                                                      {lang === "lo"
                                                        ? "ສ້າງໜັງສືແຈ້ງຮ່ວງທຶນ"
                                                        : "Create Fund Notice"}
                                                    </Button>
                                                  </div>
                                                ) : (
                                                  <div
                                                    className={`rounded-[20px] border p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${statusColors[ps.status]}`}
                                                  >
                                                    <div className="flex flex-col gap-1">
                                                      <span
                                                        className={`text-sm font-bold ${fontBase}`}
                                                      >
                                                        {statusLabel[ps.status]}
                                                      </span>
                                                      {outstandingLAK > 0 && (
                                                        <span className="text-xs font-['Inter',sans-serif]">
                                                          {lang === "lo"
                                                            ? "ຍອດຄ້າງ"
                                                            : "Outstanding"}
                                                          :{" "}
                                                          <b>
                                                            {(
                                                              outstandingLAK /
                                                              1_000_000_000
                                                            ).toFixed(3)}{" "}
                                                            ຕື້₭
                                                          </b>
                                                          <span className="text-[10px] ml-1 opacity-70">
                                                            ($
                                                            {ps.outstandingUSD.toLocaleString(
                                                              undefined,
                                                              {
                                                                minimumFractionDigits: ps.outstandingUSD % 1 !== 0 ? 2 : 0,
                                                                maximumFractionDigits: 2,
                                                              },
                                                            )}{" "}
                                                            USD)
                                                          </span>
                                                        </span>
                                                      )}
                                                      {ps.status ===
                                                        "fined" && (
                                                        <div className="text-xs font-['Inter',sans-serif] flex flex-col gap-0.5">
                                                          <span>
                                                            {lang === "lo"
                                                              ? `ຄ່າປັບໄໝ ${concessionFeePolicy.penaltyRatePctPerMonth}%/ເດືອນ ×`
                                                              : `Penalty ${concessionFeePolicy.penaltyRatePctPerMonth}%/month ×`}{" "}
                                                            {ps.monthsLate.toFixed(
                                                              1,
                                                            )}{" "}
                                                            {lang === "lo"
                                                              ? "ເດືອນ"
                                                              : "months"}
                                                            {ps.capped && (
                                                              <span className="ml-1 text-[10px] text-[#92400e] bg-[#fde68a] px-1 rounded">
                                                                CAP
                                                              </span>
                                                            )}
                                                          </span>
                                                          <b className="text-[#7c3aed] text-sm">
                                                            ₭{" "}
                                                            {(
                                                              ps.penaltyLAK /
                                                              1_000_000
                                                            ).toFixed(2)}{" "}
                                                            {lang === "lo"
                                                              ? "ລ້ານ"
                                                              : "M"}
                                                          </b>
                                                          <span className="text-[10px] opacity-70">
                                                            $
                                                            {ps.penaltyUSD.toLocaleString(
                                                              undefined,
                                                              {
                                                                minimumFractionDigits:
                                                                  2,
                                                                maximumFractionDigits:
                                                                  2,
                                                              },
                                                            )}
                                                          </span>
                                                        </div>
                                                      )}
                                                      {ps.usingImplicitObligation && (
                                                        <span
                                                          className={`text-[10px] text-[#92400e] bg-[#fef3c7] px-2 py-0.5 rounded-md inline-flex items-center gap-1 self-start ${fontBase}`}
                                                        >
                                                          {lang === "lo"
                                                            ? "ຍັງບໍ່ໄດ້ອອກໃບແຈ້ງ — ຄຳນວນຈາກມູນຄ່າສັນຍາ"
                                                            : "No notice yet — calculated from contract value"}
                                                        </span>
                                                      )}
                                                      {c.contractDate && (
                                                        <span className="text-[10px] opacity-70">
                                                          {lang === "lo"
                                                            ? "ກຳນົດຊຳລະ:"
                                                            : "Due:"}{" "}
                                                          {computeDueDate(
                                                            c.contractDate,
                                                            concessionFeePolicy.noticeLeadMonths,
                                                          )
                                                            .toISOString()
                                                            .slice(0, 10)}
                                                          {" · "}
                                                          {lang === "lo"
                                                            ? "ສັນຍາເລີ່ມ:"
                                                            : "Contract:"}{" "}
                                                          {c.contractDate}
                                                        </span>
                                                      )}
                                                      {ps.noticeDate && (
                                                        <span className="text-[10px]">
                                                          {lang === "lo"
                                                            ? "ໃບແຈ້ງ:"
                                                            : "Notice:"}{" "}
                                                          {ps.noticeDate}
                                                        </span>
                                                      )}
                                                      {ps.demandDate && (
                                                        <span className="text-[10px]">
                                                          {lang === "lo"
                                                            ? "ໃບທວງ:"
                                                            : "Demand:"}{" "}
                                                          {ps.demandDate}
                                                        </span>
                                                      )}
                                                    </div>
                                                    {/* Action buttons */}
                                                    <div className="flex flex-wrap gap-2 shrink-0">
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          openBillingNoticeForm(
                                                            "concession",
                                                          )
                                                        }
                                                        className={`flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[#4f46e5] text-white text-xs font-semibold hover:bg-[#3f38b7] transition-colors ${fontBase}`}
                                                      >
                                                        <FileTextIcon className="size-3" />
                                                        {lang === "lo"
                                                          ? "ສ້າງໜັງສືແຈ້ງຄ່າສຳປະທານ"
                                                          : "Create Concession Notice"}
                                                      </button>
                                                      <button
                                                        type="button"
                                                        onClick={() =>
                                                          openBillingNoticeForm(
                                                            "fund",
                                                          )
                                                        }
                                                        className={`flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[#4f46e5] text-white text-xs font-semibold hover:bg-[#3f38b7] transition-colors ${fontBase}`}
                                                      >
                                                        <FileTextIcon className="size-3" />
                                                        {lang === "lo"
                                                          ? "ສ້າງໜັງສືແຈ້ງຮ່ວງທຶນ"
                                                          : "Create Fund Notice"}
                                                      </button>
                                                      {(ps.status ===
                                                        "overdue" ||
                                                        ps.status ===
                                                          "fined") &&
                                                        !ps.demandDate && (
                                                          <button
                                                            type="button"
                                                            onClick={() =>
                                                              issueDemand(c.id)
                                                            }
                                                            className={`flex items-center gap-1.5 h-8 px-3 rounded-xl bg-[#ef4444] text-white text-xs font-semibold hover:bg-[#dc2626] transition-colors ${fontBase}`}
                                                          >
                                                            <BellRingIcon className="size-3" />
                                                            {lang === "lo"
                                                              ? "ໃບແຈ້ງທວງ"
                                                              : "Demand Letter"}
                                                          </button>
                                                        )}
                                                    </div>
                                                  </div>
                                                )}

                                                {/* Billing notices history table */}
                                                {notices.length > 0 ? (
                                                  <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] overflow-x-auto">
                                                    <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                                                      <p
                                                        className={`text-[10px] font-semibold text-[#4f46e5] uppercase flex items-center gap-1.5 ${fontBase}`}
                                                      >
                                                        <ReceiptIcon className="size-3" />
                                                        {lang === "lo"
                                                          ? "ປະຫວັດໃບແຈ້ງ"
                                                          : "Notice History"}
                                                      </p>
                                                    </div>
                                                    <table className="w-full text-xs">
                                                      <thead>
                                                        <tr className="bg-[#f8f9fc] dark:bg-[#0f1117]">
                                                          <th
                                                            className={`text-left px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                          >
                                                            {lang === "lo"
                                                              ? "ເລກທີ"
                                                              : "Notice No."}
                                                          </th>
                                                          <th
                                                            className={`text-left px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                          >
                                                            {lang === "lo"
                                                              ? "ປະເພດ"
                                                              : "Type"}
                                                          </th>
                                                          <th
                                                            className={`text-right px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                          >
                                                            {lang === "lo"
                                                              ? "ຍອດ (₭)"
                                                              : "Amount (₭)"}
                                                          </th>
                                                          <th
                                                            className={`text-center px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                          >
                                                            {lang === "lo"
                                                              ? "ວັນທີອອກ"
                                                              : "Issue Date"}
                                                          </th>
                                                          <th
                                                            className={`text-center px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                          >
                                                            {lang === "lo"
                                                              ? "ວັນທີໝົດ"
                                                              : "Due Date"}
                                                          </th>
                                                          <th
                                                            className={`text-center px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                          >
                                                            {lang === "lo"
                                                              ? "ສະຖານະ"
                                                              : "Status"}
                                                          </th>
                                                          <th
                                                            className={`text-center px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                          >
                                                            {lang === "lo"
                                                              ? "Workflow"
                                                              : "Workflow"}
                                                          </th>
                                                          <th
                                                            className={`text-center px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                          >
                                                            {lang === "lo"
                                                              ? "ສົ່ງ"
                                                              : "Sent"}
                                                          </th>
                                                          <th
                                                            className={`text-center px-3 py-2 text-[10px] font-semibold text-[#94a3b8] uppercase ${fontBase}`}
                                                          >
                                                            {lang === "lo"
                                                              ? "ຄຳສັ່ງ"
                                                              : "Actions"}
                                                          </th>
                                                        </tr>
                                                      </thead>
                                                      <tbody>
                                                        {notices.map(
                                                          (n, ni) => {
                                                            const workflowLabel: Record<
                                                              BillingNoticeWorkflowStatus,
                                                              string
                                                            > = {
                                                              issued:
                                                                lang === "lo"
                                                                  ? "ອອກໃບແຈ້ງແລ້ວ"
                                                                  : "Issued",
                                                              sent_to_taxris:
                                                                lang === "lo"
                                                                  ? "ສົ່ງໄປ TaxRIS"
                                                                  : "Sent to TaxRIS",
                                                              paid_pending_approval:
                                                                lang === "lo"
                                                                  ? "ຊຳລະແລ້ວ ລໍຖ້າອະນຸມັດ"
                                                                  : "Paid, pending approval",
                                                              approved:
                                                                lang === "lo"
                                                                  ? "ອະນຸມັດ & ອອກໃບຢັ້ງຢືນ"
                                                                  : "Approved & certificated",
                                                            };
                                                            const workflowColor: Record<
                                                              BillingNoticeWorkflowStatus,
                                                              string
                                                            > = {
                                                              issued:
                                                                "bg-slate-50 dark:bg-[#0f111a] text-slate-700 border-slate-200 dark:border-[#2d3348]",
                                                              sent_to_taxris:
                                                                "bg-violet-50 text-violet-700 border-violet-200",
                                                              paid_pending_approval:
                                                                "bg-amber-50 text-amber-700 border-amber-200",
                                                              approved:
                                                                "bg-emerald-50 text-emerald-700 border-emerald-200",
                                                            };
                                                            return (
                                                              <tr
                                                                key={ni}
                                                                className="border-t border-[#f1f5f9] dark:border-[#1e2235] hover:bg-[#f8f9fc] dark:hover:bg-[#12141f]"
                                                              >
                                                                <td className="px-3 py-2 font-mono text-[11px] text-[#374151] dark:text-[#d1d5db]">
                                                                  {n.id}
                                                                </td>
                                                                <td className="px-3 py-2">
                                                                  <span
                                                                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${n.type === "fund" ? "bg-[#f3e8ff] text-[#7c3aed]" : "bg-[#eef2ff] text-[#4f46e5]"} ${fontBase}`}
                                                                  >
                                                                    {n.type ===
                                                                    "fund"
                                                                      ? lang ===
                                                                        "lo"
                                                                        ? "ຮ່ວງທຶນ"
                                                                        : "Fund"
                                                                      : lang ===
                                                                          "lo"
                                                                        ? "ສຳປະທານ"
                                                                        : "Concession"}
                                                                  </span>
                                                                </td>
                                                                <td className="px-3 py-2 text-right font-mono font-semibold text-[#1e293b] dark:text-white">
                                                                  {(
                                                                    n.amountLAK /
                                                                    1_000_000_000
                                                                  ).toFixed(
                                                                    3,
                                                                  )}{" "}
                                                                  ຕື້₭
                                                                </td>
                                                                <td className="px-3 py-2 text-center text-[#64748b] text-[11px]">
                                                                  {n.issueDate}
                                                                </td>
                                                                <td className="px-3 py-2 text-center">
                                                                  {n.dueDate ? (
                                                                    <span
                                                                      className={`text-[10px] px-2 py-0.5 rounded-full font-semibold font-['Inter',sans-serif] ${n.status !== "paid" && new Date(n.dueDate) < new Date() ? "bg-red-100 text-red-700" : "bg-amber-50 text-amber-700"}`}
                                                                    >
                                                                      {
                                                                        n.dueDate
                                                                      }
                                                                    </span>
                                                                  ) : (
                                                                    <span className="text-[10px] text-[#94a3b8]">
                                                                      —
                                                                    </span>
                                                                  )}
                                                                </td>
                                                                <td className="px-3 py-2 text-center">
                                                                  {n.status ===
                                                                  "paid" ? (
                                                                    <span
                                                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 ${fontBase}`}
                                                                    >
                                                                      <CheckCircleIcon className="w-3 h-3" />
                                                                      {lang ===
                                                                      "lo"
                                                                        ? "ຊຳລະແລ້ວ"
                                                                        : "Paid"}
                                                                    </span>
                                                                  ) : n.status ===
                                                                    "overdue" ? (
                                                                    <span
                                                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200 ${fontBase}`}
                                                                    >
                                                                      <AlertCircleIcon className="w-3 h-3" />
                                                                      {lang ===
                                                                      "lo"
                                                                        ? "ເກີນກຳນົດ"
                                                                        : "Overdue"}
                                                                    </span>
                                                                  ) : (
                                                                    <span
                                                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 ${fontBase}`}
                                                                    >
                                                                      <ClockIcon className="w-3 h-3" />
                                                                      {lang ===
                                                                      "lo"
                                                                        ? "ລໍຖ້າ"
                                                                        : "Pending"}
                                                                    </span>
                                                                  )}
                                                                </td>
                                                                <td className="px-3 py-2 text-center">
                                                                  <div className="flex flex-col items-center gap-1">
                                                                    <span
                                                                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${workflowColor[n.workflowStatus]} ${fontBase}`}
                                                                    >
                                                                      <GitBranchIcon className="w-3 h-3" />
                                                                      {
                                                                        workflowLabel[
                                                                          n
                                                                            .workflowStatus
                                                                        ]
                                                                      }
                                                                    </span>
                                                                    {n.taxrisTrackingNumber && (
                                                                      <span className="text-[9px] font-mono text-[#7c3aed]">
                                                                        {
                                                                          n.taxrisTrackingNumber
                                                                        }
                                                                      </span>
                                                                    )}
                                                                  </div>
                                                                </td>
                                                                <td className="px-3 py-2 text-center">
                                                                  <div className="flex items-center justify-center gap-1">
                                                                    {n.emailSent ? (
                                                                      <span
                                                                        title="ອີເມວ ສົງແລ້ວ"
                                                                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-600 text-[9px] font-bold border border-blue-200"
                                                                      >
                                                                        <MailIcon className="w-2.5 h-2.5" />
                                                                        E
                                                                      </span>
                                                                    ) : (
                                                                      <span
                                                                        title="ອີເມວ ຍັງບໍ່ສົງ"
                                                                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-slate-50 dark:bg-[#0f111a] text-slate-400 text-[9px] border border-slate-200 dark:border-[#2d3348]"
                                                                      >
                                                                        <MailIcon className="w-2.5 h-2.5" />
                                                                        —
                                                                      </span>
                                                                    )}
                                                                    {n.smsSent ? (
                                                                      <span
                                                                        title="SMS ສົງແລ້ວ"
                                                                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 text-emerald-600 text-[9px] font-bold border border-emerald-200"
                                                                      >
                                                                        <BellIcon className="w-2.5 h-2.5" />
                                                                        S
                                                                      </span>
                                                                    ) : (
                                                                      <span
                                                                        title="SMS ຍັງບໍ່ສົງ"
                                                                        className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-slate-50 dark:bg-[#0f111a] text-slate-400 text-[9px] border border-slate-200 dark:border-[#2d3348]"
                                                                      >
                                                                        <BellIcon className="w-2.5 h-2.5" />
                                                                        —
                                                                      </span>
                                                                    )}
                                                                  </div>
                                                                </td>
                                                                <td className="px-3 py-2 text-center">
                                                                  <div className="flex items-center justify-center gap-1 flex-wrap">
                                                                    <button
                                                                      title={
                                                                        n.type ===
                                                                        "fund"
                                                                          ? lang ===
                                                                            "lo"
                                                                            ? "ເບິ່ງໜັງສືແຈ້ງຮ່ວງທຶນ"
                                                                            : "View Fund Notice"
                                                                          : lang ===
                                                                              "lo"
                                                                            ? "ເບິ່ງໜັງສືແຈ້ງສຳປະທານ"
                                                                            : "View Concession Notice"
                                                                      }
                                                                      onClick={() =>
                                                                        setViewCertNotice(
                                                                          {
                                                                            notice:
                                                                              n,
                                                                            company:
                                                                              c,
                                                                          },
                                                                        )
                                                                      }
                                                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 hover:bg-blue-100 border border-blue-200 dark:border-blue-800 transition-colors whitespace-nowrap"
                                                                    >
                                                                      <FileTextIcon className="w-2.5 h-2.5" />
                                                                      {lang ===
                                                                      "lo"
                                                                        ? "ເບິ່ງໃບແຈ້ງ"
                                                                        : "View Notice"}
                                                                    </button>
                                                                    {!n.taxrisTrackingNumber && (
                                                                      <button
                                                                        onClick={() =>
                                                                          submitNoticeToTaxRis(
                                                                            c.id,
                                                                            n,
                                                                          )
                                                                        }
                                                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-violet-50 text-violet-700 hover:bg-violet-100 border border-violet-200 transition-colors whitespace-nowrap"
                                                                      >
                                                                        <SendIcon className="w-2.5 h-2.5" />
                                                                        {lang ===
                                                                        "lo"
                                                                          ? "ສົ່ງໄປ TaxRIS"
                                                                          : "Send to TaxRIS"}
                                                                      </button>
                                                                    )}
                                                                    {Boolean(
                                                                      n.taxrisTrackingNumber,
                                                                    ) &&
                                                                      n.status !==
                                                                        "paid" && (
                                                                        <button
                                                                          onClick={() =>
                                                                            simulateBillingNoticePayment(
                                                                              c.id,
                                                                              n,
                                                                            )
                                                                          }
                                                                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 transition-colors whitespace-nowrap"
                                                                        >
                                                                          <DollarSignIcon className="w-2.5 h-2.5" />
                                                                          {lang ===
                                                                          "lo"
                                                                            ? "ຈຳລອງການຊຳລະ"
                                                                            : "Simulate Payment"}
                                                                        </button>
                                                                      )}
                                                                    {n.status ===
                                                                      "paid" &&
                                                                      n.workflowStatus !==
                                                                        "approved" && (
                                                                        <button
                                                                          onClick={() =>
                                                                            approveBillingNotice(
                                                                              c.id,
                                                                              n,
                                                                            )
                                                                          }
                                                                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 transition-colors whitespace-nowrap"
                                                                        >
                                                                          <ClipboardCheckIcon className="w-2.5 h-2.5" />
                                                                          {lang ===
                                                                          "lo"
                                                                            ? "ອະນຸມັດ & ອອກໃບຢັ້ງຢືນ"
                                                                            : "Approve & Issue"}
                                                                        </button>
                                                                      )}
                                                                    <button
                                                                      title={
                                                                        lang ===
                                                                        "lo"
                                                                          ? "ສົ່ງຜ່ານລະບົບ"
                                                                          : "Send via System"
                                                                      }
                                                                      onClick={() => {
                                                                        fetch(
                                                                          "/api/notifications/resend",
                                                                          {
                                                                            method:
                                                                              "POST",
                                                                            headers:
                                                                              {
                                                                                "Content-Type":
                                                                                  "application/json",
                                                                              },
                                                                            body: JSON.stringify(
                                                                              {
                                                                                noticeId:
                                                                                  n.id,
                                                                                channel:
                                                                                  "both",
                                                                              },
                                                                            ),
                                                                            credentials:
                                                                              "include",
                                                                          },
                                                                        )
                                                                          .then(
                                                                            (
                                                                              r,
                                                                            ) =>
                                                                              r.json(),
                                                                          )
                                                                          .then(
                                                                            (
                                                                              res,
                                                                            ) => {
                                                                              const emailSent =
                                                                                Array.isArray(
                                                                                  res.logs,
                                                                                ) &&
                                                                                res.logs.some(
                                                                                  (
                                                                                    log: any,
                                                                                  ) =>
                                                                                    log.channel ===
                                                                                      "email" &&
                                                                                    log.status ===
                                                                                      "sent",
                                                                                );
                                                                              const smsSent =
                                                                                Array.isArray(
                                                                                  res.logs,
                                                                                ) &&
                                                                                res.logs.some(
                                                                                  (
                                                                                    log: any,
                                                                                  ) =>
                                                                                    log.channel ===
                                                                                      "sms" &&
                                                                                    log.status ===
                                                                                      "sent",
                                                                                );
                                                                              if (
                                                                                emailSent ||
                                                                                smsSent
                                                                              ) {
                                                                                mergeBillingNoticeIntoState(
                                                                                  c.id,
                                                                                  {
                                                                                    ...n,
                                                                                    emailSent:
                                                                                      n.emailSent ||
                                                                                      emailSent,
                                                                                    smsSent:
                                                                                      n.smsSent ||
                                                                                      smsSent,
                                                                                  },
                                                                                );
                                                                              }
                                                                              invalidateBillingNoticeQueries();
                                                                            },
                                                                          )
                                                                          .catch(
                                                                            (
                                                                              err,
                                                                            ) =>
                                                                              console.error(
                                                                                "Resend failed",
                                                                                err,
                                                                              ),
                                                                          );
                                                                      }}
                                                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-violet-50 dark:bg-violet-900/20 text-violet-700 dark:text-violet-300 hover:bg-violet-100 border border-violet-200 dark:border-violet-800 transition-colors whitespace-nowrap"
                                                                    >
                                                                      <RefreshCwIcon className="w-2.5 h-2.5" />
                                                                      {lang ===
                                                                      "lo"
                                                                        ? "ສົ່ງຜ່ານລະບົບ"
                                                                        : "Send via System"}
                                                                    </button>
                                                                    {n.workflowStatus ===
                                                                      "approved" && (
                                                                      <button
                                                                        title={
                                                                          lang ===
                                                                          "lo"
                                                                            ? "ເບິ່ງໃບຢັ້ງຢືນ"
                                                                            : "View Certificate"
                                                                        }
                                                                        onClick={() =>
                                                                          setViewCertPaid(
                                                                            {
                                                                              notice:
                                                                                n,
                                                                              company:
                                                                                c,
                                                                            },
                                                                          )
                                                                        }
                                                                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold bg-emerald-50 dark:bg-emerald-900/20 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 transition-colors whitespace-nowrap"
                                                                      >
                                                                        <FileTextIcon className="w-2.5 h-2.5" />
                                                                        {lang ===
                                                                        "lo"
                                                                          ? "ເບິ່ງໃບຢັ້ງຢືນ"
                                                                          : "View Certificate"}
                                                                      </button>
                                                                    )}
                                                                  </div>
                                                                  {n.taxrisPaymentRef && (
                                                                    <div className="mt-1 text-[9px] font-mono text-[#059669]">
                                                                      {
                                                                        n.taxrisPaymentRef
                                                                      }
                                                                    </div>
                                                                  )}
                                                                </td>
                                                              </tr>
                                                            );
                                                          },
                                                        )}
                                                      </tbody>
                                                    </table>
                                                  </div>
                                                ) : (
                                                  <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-6 text-center">
                                                    <FileTextIcon className="size-8 text-[#e2e8f0] mx-auto mb-2" />
                                                    <p
                                                      className={`text-xs text-[#94a3b8] ${fontBase}`}
                                                    >
                                                      {lang === "lo"
                                                        ? "ຍັງບໍ່ມີໃບແຈ້ງ — ກົດປຸ່ມ 'ໃບແຈ້ງ' ເພື່ອອອກໜັງສື"
                                                        : "No notices yet — click the buttons above to issue one"}
                                                    </p>
                                                  </div>
                                                )}
                                              </div>
                                            );
                                          })()}
                                      </>
                                    );
                                  })()}
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Footer — same chrome as the Company Management list:
                  showing X–Y of Z + page-size dropdown on the left, page
                  numbers + prev/next chevrons on the right. */}
              <div className="px-3 sm:px-6 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
                {/* Footer left cluster — page-size dropdown first, then
                    "Showing X-Y of Z" range text. Matches Company list. */}
                <div className="flex items-center gap-3 flex-wrap">
                  <div ref={pageSizeRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setShowPageSizeMenu((v) => !v)}
                      className="h-8 pl-3 pr-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#202020] hover:border-[#4f46e5]/40 focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] cursor-pointer flex items-center gap-2 min-w-[112px] justify-between"
                      aria-haspopup="listbox"
                      aria-expanded={showPageSizeMenu}
                    >
                      <span className={fontBase}>
                        {pageSize === 0
                          ? lang === "lo"
                            ? "ທັງໝົດ"
                            : "All"
                          : `${pageSize} ${lang === "lo" ? "ລາຍການ" : "rows"}`}
                      </span>
                      <ChevronDownIcon
                        className={`size-3.5 text-[#94a3b8] transition-transform ${
                          showPageSizeMenu ? "rotate-180" : ""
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
                      >
                        {[10, 30, 50, 0].map((size) => {
                          const label =
                            size === 0
                              ? lang === "lo"
                                ? "ທັງໝົດ"
                                : "All"
                              : `${size} ${lang === "lo" ? "ລາຍການ" : "rows"}`;
                          const active = pageSize === size;
                          return (
                            <button
                              key={size}
                              type="button"
                              role="option"
                              aria-selected={active}
                              onClick={() => {
                                setPageSize(size);
                                setPage(1);
                                setShowPageSizeMenu(false);
                              }}
                              className={`flex items-center justify-between w-full px-3 py-2 text-xs transition-colors ${
                                active
                                  ? "bg-[#eef2ff] text-[#4f46e5] font-semibold"
                                  : "text-[#202020] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                              } ${fontBase}`}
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
                  <span className={`text-sm text-[#64748b] ${fontBase}`}>
                    {lang === "lo" ? "ສະແດງ " : "Showing "}
                    {filteredCompanyReps.length === 0
                      ? 0
                      : isShowAllPage
                        ? 1
                        : (page - 1) * pageSize + 1}{" "}
                    -{" "}
                    {isShowAllPage
                      ? filteredCompanyReps.length
                      : Math.min(
                          page * pageSize,
                          filteredCompanyReps.length,
                        )}{" "}
                    {lang === "lo" ? "ຈາກ" : "of"}{" "}
                    {filteredCompanyReps.length}{" "}
                    {lang === "lo" ? "ບໍລິສັດ" : "companies"}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1 || isShowAllPage}
                    data-testid="btn-prev-page"
                  >
                    <ChevronLeftIcon className="size-4" />
                  </Button>
                  {(() => {
                    const pages: (number | string)[] = [];
                    if (totalPages <= 7) {
                      for (let i = 1; i <= totalPages; i++) pages.push(i);
                    } else {
                      pages.push(1);
                      if (page > 3) pages.push("...");
                      for (
                        let i = Math.max(2, page - 1);
                        i <= Math.min(totalPages - 1, page + 1);
                        i++
                      ) {
                        pages.push(i);
                      }
                      if (page < totalPages - 2) pages.push("...");
                      pages.push(totalPages);
                    }
                    return pages.map((p, i) =>
                      typeof p === "string" ? (
                        <span
                          key={`dots-${i}`}
                          className="px-1 text-[#94a3b8] text-xs"
                        >
                          ...
                        </span>
                      ) : (
                        <Button
                          key={p}
                          variant={p === page ? "default" : "outline"}
                          size="icon"
                          className={`size-8 rounded-lg text-xs ${
                            p === page
                              ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white"
                              : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                          }`}
                          onClick={() => setPage(p)}
                        >
                          {p}
                        </Button>
                      ),
                    );
                  })()}
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={
                      page >= totalPages ||
                      filtered.length === 0 ||
                      isShowAllPage
                    }
                    data-testid="btn-next-page"
                  >
                    <ChevronRightIcon className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {pendingDeleteRow && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
          onClick={() => !singleDeleteBusy && setPendingDeleteRow(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-md shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 text-center">
              <div className="mx-auto bg-[#fef2f2] rounded-full p-4 w-16 h-16 flex items-center justify-center mb-4">
                <Trash2Icon className="size-7 text-[#ef4444]" />
              </div>
              <h3 className="font-bold text-[#202020] dark:text-white text-lg mb-2">
                {lang === "lo" ? "ຢືນຢັນການລຶບໂຄງການ" : "Confirm delete project"}
              </h3>
              <p className="text-sm text-[#64748b] mb-1">
                {lang === "lo"
                  ? "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບໂຄງການ"
                  : "Are you sure you want to delete"}
              </p>
              <p className="text-sm text-[#202020] dark:text-white font-bold mb-4 break-words px-3">
                {pendingDeleteRow.name}
              </p>
              <p className="text-[12px] text-[#94a3b8] mb-5">
                {lang === "lo"
                  ? "ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້"
                  : "This action cannot be undone"}
              </p>
              <div className="flex gap-3 justify-center">
                <Button
                  variant="outline"
                  disabled={singleDeleteBusy}
                  className="h-10 px-5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                  onClick={() => setPendingDeleteRow(null)}
                >
                  {lang === "lo" ? "ຍົກເລີກ" : "Cancel"}
                </Button>
                <button
                  onClick={() => void handleConcessionDeleteConfirmed()}
                  disabled={singleDeleteBusy}
                  className="h-10 px-6 rounded-xl text-white text-sm font-bold flex items-center gap-2 transition-all hover:opacity-90 disabled:opacity-60"
                  style={{
                    background:
                      "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                    boxShadow: "0 4px 14px 0 rgba(239, 68, 68, 0.3)",
                  }}
                  data-testid="btn-confirm-delete-single-project"
                >
                  <Trash2Icon className="size-4" />
                  {singleDeleteBusy
                    ? lang === "lo"
                      ? "ກຳລັງລຶບ..."
                      : "Deleting..."
                    : lang === "lo"
                      ? "ລຶບໂຄງການ"
                      : "Delete project"}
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
              <div className="mx-auto bg-[#fef2f2] rounded-full p-4 w-16 h-16 flex items-center justify-center mb-4">
                <Trash2Icon className="size-7 text-[#ef4444]" />
              </div>
              <h3 className="font-bold text-[#202020] dark:text-white text-lg mb-2">
                {lang === "lo" ? "ຢືນຢັນການລຶບແບບກຸ່ມ" : "Confirm bulk delete"}
              </h3>
              <p className="text-sm text-[#64748b] mb-1">
                {lang === "lo"
                  ? "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລຶບ"
                  : "Are you sure you want to delete"}
              </p>
              <p className="text-sm text-[#202020] dark:text-white font-bold mb-4">
                {formatNumber(concessionBulkSel.count)}{" "}
                {lang === "lo" ? "ໂຄງການ" : "projects"}
              </p>
              <p className="text-[12px] text-[#94a3b8] mb-5">
                {lang === "lo"
                  ? "ການກະທຳນີ້ບໍ່ສາມາດກູ້ຄືນໄດ້"
                  : "This action cannot be undone"}
              </p>
              <div className="flex gap-3 justify-center">
                <Button
                  variant="outline"
                  disabled={bulkDeleteBusy}
                  className="h-10 px-5 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm"
                  onClick={() => setShowBulkDeleteConfirm(false)}
                >
                  {lang === "lo" ? "ຍົກເລີກ" : "Cancel"}
                </Button>
                <button
                  onClick={() => void handleBulkConcessionDeleteConfirmed()}
                  disabled={bulkDeleteBusy}
                  className="h-10 px-6 rounded-xl text-white text-sm font-bold flex items-center gap-2 transition-all hover:opacity-90 disabled:opacity-60"
                  style={{
                    background:
                      "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
                    boxShadow: "0 4px 14px 0 rgba(239, 68, 68, 0.3)",
                  }}
                >
                  <Trash2Icon className="size-4" />
                  {bulkDeleteBusy
                    ? lang === "lo"
                      ? "ກຳລັງລຶບ..."
                      : "Deleting..."
                    : lang === "lo"
                      ? `ລຶບ ${formatNumber(concessionBulkSel.count)} ໂຄງການ`
                      : `Delete ${formatNumber(concessionBulkSel.count)} projects`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showPaymentModal && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40"
          onClick={() => {
            setShowPaymentModal(null);
            setEditingPaymentId(null);
          }}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-lg mx-4 p-6"
            onClick={(e) => e.stopPropagation()}
            data-testid="dialog-payment-form"
          >
            <div className="flex items-center justify-between mb-5">
              <h3
                className={`font-bold text-lg text-[#202020] dark:text-white ${fontBase}`}
              >
                {editingPaymentId
                  ? t(L.editPayment, lang)
                  : t(L.addPayment, lang)}
              </h3>
              <button
                onClick={() => {
                  setShowPaymentModal(null);
                  setEditingPaymentId(null);
                }}
                className="p-2 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348]"
                data-testid="btn-close-payment"
              >
                <XIcon className="size-5 text-[#94a3b8]" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  className={`text-xs text-[#94a3b8] mb-1 block ${fontBase}`}
                >
                  {t(L.year, lang)}
                </label>
                <Input
                  type="number"
                  value={paymentForm.year}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      year:
                        parseInt(e.target.value) || new Date().getFullYear(),
                    })
                  }
                  className="h-9 text-sm"
                  data-testid="input-payment-year"
                />
              </div>
              <div>
                <label
                  className={`text-xs text-[#94a3b8] mb-1 block ${fontBase}`}
                >
                  {lang === "lo" ? "ປະເພດພັນທະ" : "Obligation Type"}
                </label>
                <select
                  value={paymentForm.paymentType}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      paymentType: e.target.value,
                    })
                  }
                  className={`w-full h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm ${fontBase}`}
                  data-testid="select-payment-type"
                >
                  <option value="ຄ່າສຳປະທານ">ຄ່າສຳປະທານ</option>
                  <option value="ຄ່າດິນ">ຄ່າດິນ</option>
                  <option value="ຄ່າລິຂະສິດ">ຄ່າລິຂະສິດ</option>
                  <option value="ຄ່າສິດນຳໃຊ້">ຄ່າສິດນຳໃຊ້</option>
                  <option value="ຄ່າທຳນຽມ">ຄ່າທຳນຽມ</option>
                </select>
              </div>
              <div>
                <label
                  className={`text-xs text-[#94a3b8] mb-1 block ${fontBase}`}
                >
                  {t(L.area, lang)} (ha)
                </label>
                <NumberInput
                  value={paymentForm.areHa}
                  onChange={(v) => updateFormCalc("areHa", v)}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring h-9 text-sm"
                  data-testid="input-payment-area"
                />
              </div>
              <div>
                <label
                  className={`text-xs text-[#94a3b8] mb-1 block ${fontBase}`}
                >
                  {t(L.rateUsd, lang)}
                </label>
                <Input
                  type="number"
                  value={paymentForm.rateUsd}
                  onChange={(e) => updateFormCalc("rateUsd", e.target.value)}
                  className="h-9 text-sm"
                  data-testid="input-payment-rate"
                />
              </div>
              <div>
                <label
                  className={`text-xs text-[#94a3b8] mb-1 block ${fontBase}`}
                >
                  {t(L.totalUsd, lang)}
                </label>
                <Input
                  type="text"
                  value={`$${Number(paymentForm.totalUsd).toLocaleString()}`}
                  readOnly
                  className="h-9 text-sm bg-[#f8f9fc] dark:bg-[#0f1117] font-semibold text-[#059669]"
                  data-testid="input-payment-total"
                />
              </div>
              <div>
                <label
                  className={`text-xs text-[#94a3b8] mb-1 block ${fontBase}`}
                >
                  {t(L.paidAmount, lang)} (USD)
                </label>
                <NumberInput
                  value={paymentForm.paidAmount}
                  onChange={(v) =>
                    setPaymentForm({
                      ...paymentForm,
                      paidAmount: v,
                    })
                  }
                  placeholder={paymentForm.totalUsd}
                  className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring h-9 text-sm"
                  data-testid="input-payment-paid"
                />
              </div>
              <div>
                <label
                  className={`text-xs text-[#94a3b8] mb-1 block ${fontBase}`}
                >
                  {t(L.paymentDate, lang)}
                </label>
                <Input
                  type="date"
                  value={paymentForm.paymentDate}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      paymentDate: e.target.value,
                    })
                  }
                  className="h-9 text-sm"
                  data-testid="input-payment-date"
                />
              </div>
              <div>
                <label
                  className={`text-xs text-[#94a3b8] mb-1 block ${fontBase}`}
                >
                  {t(L.receiptNo, lang)}
                </label>
                <Input
                  type="text"
                  value={paymentForm.receiptNo}
                  onChange={(e) =>
                    setPaymentForm({
                      ...paymentForm,
                      receiptNo: e.target.value,
                    })
                  }
                  placeholder="RCP-2026-001"
                  className="h-9 text-sm"
                  data-testid="input-payment-receipt"
                />
              </div>
              <div>
                <label
                  className={`text-xs text-[#94a3b8] mb-1 block ${fontBase}`}
                >
                  {t(L.paymentStatus, lang)}
                </label>
                <select
                  value={paymentForm.status}
                  onChange={(e) =>
                    setPaymentForm({ ...paymentForm, status: e.target.value })
                  }
                  className={`w-full h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm ${fontBase}`}
                  data-testid="select-payment-status"
                >
                  <option value="paid">{t(L.paid, lang)}</option>
                  <option value="pending">{t(L.pending, lang)}</option>
                </select>
              </div>
              <div className="col-span-2">
                <label
                  className={`text-xs text-[#94a3b8] mb-1 block ${fontBase}`}
                >
                  {t(L.note, lang)}
                </label>
                <Input
                  type="text"
                  value={paymentForm.note}
                  onChange={(e) =>
                    setPaymentForm({ ...paymentForm, note: e.target.value })
                  }
                  className="h-9 text-sm"
                  data-testid="input-payment-note"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <Button
                variant="outline"
                onClick={() => {
                  setShowPaymentModal(null);
                  setEditingPaymentId(null);
                }}
                className={`rounded-xl ${fontBase}`}
                data-testid="btn-cancel-payment"
              >
                {t(L.cancel, lang)}
              </Button>
              <Button
                onClick={handleSavePayment}
                disabled={createPayment.isPending || updatePayment.isPending}
                className={`bg-[#4f46e5] text-white rounded-xl ${fontBase}`}
                data-testid="btn-save-payment"
              >
                {t(L.save, lang)}
              </Button>
            </div>
          </div>
        </div>
      )}


      {reminderCompany && (
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40"
          onClick={() => setReminderCompany(null)}
        >
          <div
            className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-lg mx-4 p-6 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
            data-testid="dialog-reminder"
          >
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#f59e0b] to-[#d97706] flex items-center justify-center">
                  <BellRingIcon className="size-5 text-white" />
                </div>
                <div>
                  <h3
                    className={`font-bold text-base text-[#202020] dark:text-white ${fontBase}`}
                  >
                    {t(L.reminderTitle, lang)}
                  </h3>
                  <p className={`text-xs text-[#94a3b8] ${fontBase}`}>
                    {reminderCompany.nameLao}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setReminderCompany(null)}
                className="p-2 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348]"
                data-testid="btn-close-reminder"
              >
                <XIcon className="size-5 text-[#94a3b8]" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  className={`text-xs text-[#94a3b8] mb-1.5 block ${fontBase}`}
                >
                  {t(L.reminderTo, lang)}
                </label>
                <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#f8f9fc] dark:bg-[#12141f] border border-[#e2e8f0] dark:border-[#2d3348]">
                  <CompanyAvatar
                    src={reminderCompany.logoUrl}
                    name={reminderCompany.nameLao}
                    size={28}
                  />
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium text-[#202020] dark:text-gray-200 truncate ${fontBase}`}
                    >
                      {reminderCompany.nameLao}
                    </div>
                    <div
                      className={`text-[11px] text-[#94a3b8] truncate ${fontBase}`}
                    >
                      {reminderCompany.email ||
                        reminderCompany.concessionName ||
                        "—"}
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label
                  className={`text-xs text-[#94a3b8] mb-1.5 block ${fontBase}`}
                >
                  {lang === "lo" ? "ຮູບແບບການແຈ້ງເຕືອນ" : "Notification Method"}
                </label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setReminderMethod("system")}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-sm transition-all ${fontBase} ${
                      reminderMethod === "system"
                        ? "border-[#4f46e5] bg-[#4f46e5]/5 text-[#4f46e5] dark:bg-[#4f46e5]/10"
                        : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                    }`}
                    data-testid="btn-method-system"
                  >
                    <BellRingIcon className="size-4" />
                    {t(L.reminderViaSystem, lang)}
                  </button>
                  <button
                    onClick={() => setReminderMethod("email")}
                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border text-sm transition-all ${fontBase} ${
                      reminderMethod === "email"
                        ? "border-[#4f46e5] bg-[#4f46e5]/5 text-[#4f46e5] dark:bg-[#4f46e5]/10"
                        : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                    }`}
                    data-testid="btn-method-email"
                  >
                    <MailIcon className="size-4" />
                    {t(L.reminderViaEmail, lang)}
                  </button>
                </div>
              </div>

              <div>
                <label
                  className={`text-xs text-[#94a3b8] mb-1.5 block ${fontBase}`}
                >
                  {t(L.reminderMessage, lang)}
                </label>
                <textarea
                  value={reminderMessage}
                  onChange={(e) => setReminderMessage(e.target.value)}
                  rows={8}
                  className={`w-full px-3 py-2.5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#12141f] text-sm text-[#202020] dark:text-gray-200 resize-none focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] ${fontBase}`}
                  data-testid="textarea-reminder-message"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6">
              <Button
                variant="outline"
                onClick={() => setReminderCompany(null)}
                className={`rounded-xl ${fontBase}`}
                data-testid="btn-cancel-reminder"
              >
                {t(L.cancel, lang)}
              </Button>
              <Button
                onClick={handleSendReminder}
                disabled={sendingReminder || !reminderMessage.trim()}
                className={`bg-[#f59e0b] hover:bg-[#d97706] text-white rounded-xl gap-2 ${fontBase}`}
                data-testid="btn-send-reminder"
              >
                <SendIcon className="size-4" />
                {t(L.reminderSend, lang)}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ===== ໃບສັ່ງມອບເງິນ Modal ===== */}
      {paymentOrderCompany &&
        (() => {
          const c = paymentOrderCompany;
          const area = parseFloat(c.area || "0");
          const rate = parseFloat(payOrderRate || "0");
          const period = parseFloat(payOrderPeriod || "1");
          const totalUsd = area * rate * period;
          const rawDateObj = payOrderDate ? new Date(payOrderDate) : new Date();
          const dateObj = !isNaN(rawDateObj.getTime())
            ? rawDateObj
            : new Date();
          const dayLao = dateObj.getDate();
          const monthLao = dateObj.getMonth() + 1;
          const yearLao = dateObj.getFullYear();
          const payments = allPayments.filter(
            (p: any) => p.concessionProjectId === c.id,
          );
          const totalOwed = payments.reduce(
            (s: number, p: any) => s + parseFloat(p.totalUsd || "0"),
            0,
          );
          const totalPaid = payments.reduce(
            (s: number, p: any) => s + parseFloat(p.paidAmount || "0"),
            0,
          );
          const balance = totalOwed - totalPaid;
          // The "area × rate × period" breakdown is only meaningful when that
          // product is > 0. Otherwise we fall back to the outstanding balance
          // (and must NOT print the multiplication, since its factors would
          // not equal the shown total). A fully-paid project shows 0 — never
          // the full original owed amount — so a paid-off project can't emit a
          // payment order for the whole contract value.
          const useBreakdown = totalUsd > 0;
          const displayAmount = useBreakdown
            ? totalUsd
            : balance > 0
              ? balance
              : 0;

          const formatUsd = (n: number | string) => {
            const x = Number(String(n).replace(/,/g, ""));
            return (Number.isFinite(x) ? x : 0).toLocaleString("en-US", {
              minimumFractionDigits: 0,
              maximumFractionDigits: 2,
            });
          };
          const formatLao = (n: number) => {
            // Use the admin-configured FX rate (same expression used elsewhere
            // on this page) instead of a hardcoded 20000, so the printed
            // payment order's KIP figure matches the rest of the app.
            const fx = concessionFeePolicy.usdToLakRate || 21_000;
            const kip = Math.round(n * fx);
            return kip.toLocaleString("en-US");
          };

          return (
            <>
              <div
                className="fixed inset-0 bg-black/50 z-[9999]"
                onClick={() => setPaymentOrderCompany(null)}
              />
              <div
                className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
                data-testid="modal-pay-order"
              >
                <div className="bg-white dark:bg-[#161929] rounded-2xl w-full max-w-[720px] max-h-[95vh] overflow-y-auto">
                  {/* Toolbar */}
                  <div className="flex items-center justify-between px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] no-print">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-[#16a34a] flex items-center justify-center">
                        <FileTextIcon className="w-4 h-4 text-white" />
                      </div>
                      <div>
                        <p
                          className={`text-sm font-bold text-[#1e293b] dark:text-white ${fontBase}`}
                        >
                          {t(L.payOrderTitle, lang)}
                        </p>
                        <p className={`text-[11px] text-[#94a3b8] ${fontBase}`}>
                          {c.nameLao} · {c.concessionName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className={`rounded-xl gap-1.5 text-xs border-[#16a34a] text-[#16a34a] hover:bg-[#f0fdf4] ${fontBase}`}
                        onClick={() => window.print()}
                        data-testid="btn-print-pay-order"
                      >
                        <PrinterIcon className="w-3.5 h-3.5" />
                        {t(L.payOrderPrint, lang)}
                      </Button>
                      <button
                        onClick={() => setPaymentOrderCompany(null)}
                        className="p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348]"
                        data-testid="btn-close-pay-order"
                      >
                        <XIcon className="w-4 h-4 text-[#94a3b8]" />
                      </button>
                    </div>
                  </div>

                  {/* Form Fields (editable before print) */}
                  <div className="px-5 py-3 bg-[#f8f9fc] dark:bg-[#0f1120] border-b border-[#e2e8f0] dark:border-[#2d3348] no-print">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label
                          className={`text-[10px] text-[#94a3b8] uppercase block mb-1 ${fontBase}`}
                        >
                          ເລກທີ
                        </label>
                        <input
                          className={`w-full text-xs border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#161929] text-[#1e293b] dark:text-white ${fontBase}`}
                          value={payOrderFormNo}
                          onChange={(e) => setPayOrderFormNo(e.target.value)}
                          placeholder="5038-/"
                        />
                      </div>
                      <div>
                        <label
                          className={`text-[10px] text-[#94a3b8] uppercase block mb-1 ${fontBase}`}
                        >
                          ວັນທີ
                        </label>
                        <input
                          type="date"
                          className={`w-full text-xs border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#161929] text-[#1e293b] dark:text-white ${fontBase}`}
                          value={payOrderDate}
                          onChange={(e) => setPayOrderDate(e.target.value)}
                        />
                      </div>
                      <div>
                        <label
                          className={`text-[10px] text-[#94a3b8] uppercase block mb-1 ${fontBase}`}
                        >
                          ສົກປີ
                        </label>
                        <input
                          className={`w-full text-xs border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#161929] text-[#1e293b] dark:text-white ${fontBase}`}
                          value={payOrderYear}
                          onChange={(e) => setPayOrderYear(e.target.value)}
                          placeholder="2026"
                        />
                      </div>
                      <div>
                        <label
                          className={`text-[10px] text-[#94a3b8] uppercase block mb-1 ${fontBase}`}
                        >
                          ອ້າງອີງ/ສັນຍາ
                        </label>
                        <input
                          className={`w-full text-xs border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#161929] text-[#1e293b] dark:text-white ${fontBase}`}
                          value={payOrderRefNo}
                          onChange={(e) => setPayOrderRefNo(e.target.value)}
                          placeholder="ເລກທີສັນຍາ / ໃບອະນຸຍາດ"
                        />
                      </div>
                      <div>
                        <label
                          className={`text-[10px] text-[#94a3b8] uppercase block mb-1 ${fontBase}`}
                        >
                          ອັດຕາ ($/Ha/ປີ)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          className={`w-full text-xs border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#161929] text-[#1e293b] dark:text-white ${fontBase}`}
                          value={payOrderRate}
                          onChange={(e) => setPayOrderRate(e.target.value)}
                        />
                      </div>
                      <div>
                        <label
                          className={`text-[10px] text-[#94a3b8] uppercase block mb-1 ${fontBase}`}
                        >
                          ໄລຍະ (ປີ)
                        </label>
                        <input
                          type="number"
                          min="0.5"
                          step="0.5"
                          className={`w-full text-xs border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#161929] text-[#1e293b] dark:text-white ${fontBase}`}
                          value={payOrderPeriod}
                          onChange={(e) => setPayOrderPeriod(e.target.value)}
                        />
                      </div>
                      <div className="col-span-2">
                        <label
                          className={`text-[10px] text-[#94a3b8] uppercase block mb-1 ${fontBase}`}
                        >
                          ໝາຍເຫດ
                        </label>
                        <input
                          className={`w-full text-xs border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg px-2.5 py-1.5 bg-white dark:bg-[#161929] text-[#1e293b] dark:text-white ${fontBase}`}
                          value={payOrderNote}
                          onChange={(e) => setPayOrderNote(e.target.value)}
                          placeholder="ໝາຍເຫດ / ອ້າງອີງເພີ່ມເຕີມ"
                        />
                      </div>
                    </div>
                  </div>

                  {/* ===== Document Preview ===== */}
                  <div className="px-6 py-5 print-area" id="pay-order-print">
                    {/* Header */}
                    <div className={`text-center mb-4 ${fontBase}`}>
                      <p className="text-[11px] font-semibold text-[#334155] dark:text-[#e2e8f0] leading-relaxed">
                        ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
                      </p>
                      <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8] leading-relaxed">
                        ສຶກສາ ສາ ມາທ ອາ ສາ ສະຫາ ອາ
                      </p>
                      <p className="text-[11px] font-semibold text-[#334155] dark:text-[#e2e8f0] mt-1 leading-relaxed">
                        ກະຊວງການເງິນ
                      </p>
                      <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8] leading-relaxed">
                        ກົມຊັບພະຍາກອນທໍາມະຊາດ ແລະ ສິ່ງແວດລ້ອມ —
                        ພາກສ່ວນຄ່າສຳປະທານ
                      </p>
                      {/* Side info */}
                      <div className="flex justify-end mt-1">
                        <div className="text-right text-[10px] text-[#94a3b8] dark:text-[#64748b]">
                          <div>
                            ວັນປະສານ:{" "}
                            <span className="text-[#1e293b] dark:text-white font-medium">
                              {dayLao}/{monthLao}/{yearLao}
                            </span>
                          </div>
                          <div>
                            ສົກປີ:{" "}
                            <span className="text-[#1e293b] dark:text-white font-medium">
                              {payOrderYear}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Title */}
                      <div className="mt-3 mb-1">
                        <h2
                          className={`text-lg font-extrabold text-[#1e293b] dark:text-white tracking-wide ${fontBase}`}
                        >
                          ໃບສັ່ງມອບເງິນ
                        </h2>
                        <p className="text-[11px] font-bold text-[#334155] dark:text-[#e2e8f0]">
                          ເລກທີ: {payOrderFormNo}
                        </p>
                      </div>
                    </div>

                    {/* Payer section */}
                    <div className={`mb-3 text-[12px] ${fontBase}`}>
                      <div className="flex flex-wrap gap-x-8 gap-y-1">
                        <div>
                          <span className="text-[#64748b] dark:text-[#94a3b8]">
                            ສະເໜີໃຫ້ຜູ້ຈ່າຍ:{" "}
                          </span>
                          <span className="font-semibold text-[#1e293b] dark:text-white">
                            {c.director || "—"}
                          </span>
                        </div>
                        <div>
                          <span className="text-[#64748b] dark:text-[#94a3b8]">
                            ຈາກ:{" "}
                          </span>
                          <span className="font-semibold text-[#1e293b] dark:text-white">
                            {c.nameLao}
                          </span>
                        </div>
                      </div>
                      <div className="mt-1">
                        <span className="text-[#64748b] dark:text-[#94a3b8]">
                          ບໍລິສັດ:{" "}
                        </span>
                        <span className="font-bold text-[#1e293b] dark:text-white">
                          {c.nameLao}
                        </span>
                        {c.tin && (
                          <span className="ml-3 text-[#64748b] dark:text-[#94a3b8]">
                            TIN:{" "}
                            <span className="text-[#1e293b] dark:text-white">
                              {c.tin}
                            </span>
                          </span>
                        )}
                        {c.tin && masterByTin[c.tin] && (
                          <span className="ml-2 px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#f0fdfa] text-[#0d9488] border border-[#99f6e4]">
                            {masterByTin[c.tin].filing_count} filings
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-[#94a3b8] mt-0.5">
                        ຕາມຈຳນວນເງິນ ແລະ ຕາມລາຍລະອຽດລຸ່ມນີ້:
                      </p>
                    </div>

                    {/* Table */}
                    <div className="overflow-x-auto mb-4">
                      <table
                        className={`w-full border-collapse text-[11px] ${fontBase}`}
                        style={{ borderColor: "#cbd5e1" }}
                      >
                        <thead>
                          <tr className="bg-[#f1f5f9] dark:bg-[#1a1d2e]">
                            <th className="border border-[#cbd5e1] dark:border-[#334155] px-2 py-2 text-center w-8 text-[#64748b] dark:text-[#94a3b8] font-semibold">
                              ລ/ດ
                            </th>
                            <th className="border border-[#cbd5e1] dark:border-[#334155] px-3 py-2 text-left text-[#64748b] dark:text-[#94a3b8] font-semibold">
                              ເນື້ອໃນຈ່າຍ
                            </th>
                            <th className="border border-[#cbd5e1] dark:border-[#334155] px-2 py-2 text-center w-16 text-[#64748b] dark:text-[#94a3b8] font-semibold">
                              ເນື້ອທີ່ (Ha)
                            </th>
                            <th className="border border-[#cbd5e1] dark:border-[#334155] px-2 py-2 text-center w-20 text-[#64748b] dark:text-[#94a3b8] font-semibold">
                              ອັດຕາ $/Ha/ປີ
                            </th>
                            <th className="border border-[#cbd5e1] dark:border-[#334155] px-2 py-2 text-center w-24 text-[#64748b] dark:text-[#94a3b8] font-semibold">
                              ຈຳນວນເງິນ ($)
                            </th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="border border-[#cbd5e1] dark:border-[#334155] px-2 py-2 text-center text-[#334155] dark:text-[#e2e8f0]">
                              1
                            </td>
                            <td className="border border-[#cbd5e1] dark:border-[#334155] px-3 py-3">
                              <p className="font-medium text-[#1e293b] dark:text-white leading-relaxed">
                                ມອບເງິນຄ່າສຳປະທານ ປະຕິບັດຕາມກົດໝາຍ
                              </p>
                              {payOrderRefNo && (
                                <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8] mt-1">
                                  ອ້າງອີງ: {payOrderRefNo}
                                </p>
                              )}
                              <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                                ສຳປະທານ: {c.concessionName || c.nameLao}
                                {c.minerals && ` · ແຮ່ທາດ: ${c.minerals}`}
                                {c.province && ` · ແຂວງ${c.province}`}
                              </p>
                              {useBreakdown ? (
                                <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                                  ເນື້ອທີ່ {area.toLocaleString()} Ha ×{" "}
                                  {rate} $/Ha/ປີ × {period} ປີ ={" "}
                                  {formatUsd(displayAmount)} $
                                </p>
                              ) : (
                                <p className="text-[10px] text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                                  ຄ່າສຳປະທານຄ້າງຊຳລະ = {formatUsd(displayAmount)}{" "}
                                  $
                                </p>
                              )}
                              {payOrderNote && (
                                <p className="text-[10px] text-[#94a3b8] mt-0.5 italic">
                                  {payOrderNote}
                                </p>
                              )}
                            </td>
                            <td className="border border-[#cbd5e1] dark:border-[#334155] px-2 py-2 text-center text-[#334155] dark:text-[#e2e8f0]">
                              {area > 0 ? area.toLocaleString() : "—"}
                            </td>
                            <td className="border border-[#cbd5e1] dark:border-[#334155] px-2 py-2 text-center text-[#334155] dark:text-[#e2e8f0]">
                              {rate > 0 ? rate : "—"}
                            </td>
                            <td className="border border-[#cbd5e1] dark:border-[#334155] px-2 py-2 text-right font-bold text-[#1e293b] dark:text-white">
                              {formatUsd(displayAmount)}
                            </td>
                          </tr>
                          {/* Empty rows */}
                          {[2, 3].map((i) => (
                            <tr key={i}>
                              <td className="border border-[#cbd5e1] dark:border-[#334155] px-2 py-3 text-center text-[#94a3b8]">
                                {i}
                              </td>
                              <td className="border border-[#cbd5e1] dark:border-[#334155] px-3 py-3"></td>
                              <td className="border border-[#cbd5e1] dark:border-[#334155] px-2 py-3"></td>
                              <td className="border border-[#cbd5e1] dark:border-[#334155] px-2 py-3"></td>
                              <td className="border border-[#cbd5e1] dark:border-[#334155] px-2 py-3"></td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-[#f8f9fc] dark:bg-[#0f1120]">
                            <td
                              colSpan={4}
                              className="border border-[#cbd5e1] dark:border-[#334155] px-3 py-2 text-right font-bold text-[#1e293b] dark:text-white"
                            >
                              ລວມ:
                            </td>
                            <td className="border border-[#cbd5e1] dark:border-[#334155] px-2 py-2 text-right font-extrabold text-[#1e293b] dark:text-white text-[13px]">
                              {formatUsd(displayAmount)} $
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>

                    {/* Note row */}
                    <div className="mb-5 text-[11px]">
                      <p
                        className={`text-[#94a3b8] dark:text-[#64748b] ${fontBase}`}
                      >
                        ໝາຍເຫດ: ໂອນເງິນໃຫ້ ທ 7 ວັນຫຼັງຮັບໃບສັ່ງ ທ່ານຈະຖືກປັບໃໝ
                        0.5%/ວັນ
                      </p>
                    </div>

                    {/* Total in words + signatures */}
                    <div
                      className={`grid grid-cols-2 gap-6 text-[11px] ${fontBase}`}
                    >
                      <div>
                        <div className="border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg p-3 bg-[#f8f9fc] dark:bg-[#0f1120]">
                          <p className="text-[10px] text-[#94a3b8] mb-1">
                            ລວມທັງໝົດ (ດ້ວຍຕົວອັກສອນ)
                          </p>
                          <p className="font-semibold text-[#1e293b] dark:text-white text-[12px]">
                            {formatUsd(displayAmount)} USD
                          </p>
                          <p className="text-[10px] text-[#64748b] mt-0.5">
                            ≈ {formatLao(displayAmount)} ກີບ
                          </p>
                        </div>
                        <div className="mt-4 pt-4">
                          <p className="text-[10px] text-[#94a3b8] mb-1">
                            ສຳນັກງານຜູ້ທາງດ້ານຮັບຮູ້ ເງິນຮັບໄດ້ຄ່ວ
                          </p>
                          <p className="text-[10px] font-medium text-[#334155] dark:text-[#e2e8f0]">
                            ໂດ້ຮັບເງິນກ∣ດ∣ດ∣...
                          </p>
                          <div className="mt-2 border-b border-dashed border-[#cbd5e1] dark:border-[#334155] pb-1 mb-1 w-40"></div>
                          <p className="text-[10px] text-[#94a3b8]">
                            ຜູ້ຮັບ (Receiver)
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-[#94a3b8] mb-1">
                          ວັນທີ {dayLao} ເດືອນ {monthLao} ປີ {yearLao}
                        </p>
                        <p className="font-semibold text-[#1e293b] dark:text-white text-[11px] mt-3 mb-1">
                          ຜູ້ສຳງານເອກ
                        </p>
                        <p className="text-[10px] text-[#94a3b8] mb-8">
                          (ຫົວໜ້າກົມ / Director)
                        </p>
                        <div className="border-b border-dashed border-[#cbd5e1] dark:border-[#334155] w-40 ml-auto mb-1"></div>
                        <p className="text-[10px] text-[#94a3b8]">
                          ລາຍເຊັນ / Signature
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </>
          );
        })()}
      {/* ── Notice Form Modal ── */}
      {noticeFormTarget && (
        <NoticeFormModal
          state={noticeFormTarget}
          lang={lang}
          onClose={() => setNoticeFormTarget(null)}
          onConfirm={(draft) => {
            issueNotice(noticeFormTarget.companyId, draft);
            setNoticeFormTarget(null);
          }}
        />
      )}

      {/* ── Modal: ໜັງສືແຈ້ງສຳປະທານ / ໜັງສືແຈ້ງຮ່ວງທຶນ ── */}
      {viewCertNotice &&
        (() => {
          const { notice: vn, company: vc } = viewCertNotice;
          const noticeDocId = `notice-doc-viewer-${vn.id}`;
          const isConc = vn.type === "concession";
          return (
            <div
              className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
              onClick={() => setViewCertNotice(null)}
            >
              <div
                className="relative bg-white dark:bg-[#111827] rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Modal header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-[#e2e8f0] dark:border-[#1e2235]">
                  <div>
                    <h2
                      className={`text-base font-bold text-[#1e293b] dark:text-white ${fontBase}`}
                    >
                      {isConc
                        ? lang === "lo"
                          ? "ໜັງສືແຈ້ງສຳປະທານ"
                          : "Concession Notice"
                        : lang === "lo"
                          ? "ໜັງສືແຈ້ງຮ່ວງທຶນຕ່າງໆ"
                          : "Fund Payment Notice"}
                    </h2>
                    <p className={`text-xs text-[#64748b] mt-0.5 ${fontBase}`}>
                      {vc.nameLao || vc.companyName} — {vn.id} — {vn.issueDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handlePrintByElementId(noticeDocId)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4f46e5] text-white text-xs font-semibold hover:bg-[#3f38b7] transition-colors ${fontBase}`}
                    >
                      <PrinterIcon className="w-3.5 h-3.5" />
                      {lang === "lo" ? "ພິມ" : "Print"}
                    </button>
                    <button
                      onClick={() => setViewCertNotice(null)}
                      className="p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235] text-[#64748b] transition-colors"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {/* Notice document content */}
                <div className="p-6">
                  <div id={noticeDocId}>
                    {isConc ? (
                      <CertificateConcession
                        project={{
                          ...vc,
                          ...vn,
                          notice: vn,
                          formSnapshot: vn.formSnapshot,
                        }}
                      />
                    ) : (
                      <CertificateFundraising
                        project={{
                          ...vc,
                          ...vn,
                          notice: vn,
                          formSnapshot: vn.formSnapshot,
                        }}
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

      {/* ── Modal: ໃບຢັ້ງຢືນການຊຳລະ (Certificate — paid only) ── */}
      {viewCertPaid &&
        (() => {
          const { notice: vn, company: vc } = viewCertPaid;
          const certDocId = `cert-paid-viewer-${vn.id}`;
          return (
            <div
              className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
              onClick={() => setViewCertPaid(null)}
            >
              <div
                className="relative bg-white dark:bg-[#111827] rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Modal header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-[#e2e8f0] dark:border-[#1e2235]">
                  <div>
                    <h2
                      className={`text-base font-bold text-[#1e293b] dark:text-white ${fontBase}`}
                    >
                      {lang === "lo"
                        ? "ໃບຢັ້ງຢືນການຊຳລະເງິນ"
                        : "Payment Certificate"}
                    </h2>
                    <p className={`text-xs text-[#64748b] mt-0.5 ${fontBase}`}>
                      {vc.nameLao || vc.companyName} —{" "}
                      {vn.certificateNumber || vn.id} —{" "}
                      {vn.certificateDate || vn.issueDate}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handlePrintByElementId(certDocId)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#059669] text-white text-xs font-semibold hover:bg-[#047857] transition-colors ${fontBase}`}
                    >
                      <PrinterIcon className="w-3.5 h-3.5" />
                      {lang === "lo" ? "ພິມ" : "Print"}
                    </button>
                    <button
                      onClick={() => setViewCertPaid(null)}
                      className="p-1.5 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235] text-[#64748b] transition-colors"
                    >
                      <XIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                {/* Certificate content */}
                <div className="p-6">
                  <div id={certDocId}>
                    <Certificate
                      project={{
                        ...vc,
                        ...vn,
                        notice: vn,
                        formSnapshot: vn.formSnapshot,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
        {/* ── Project location map modal (GIS coordinates / polygon) ── */}
        {mapModalProject &&
          (() => {
            const spatial = getConcessionSpatialSnapshot(mapModalProject);
            const _name =
              mapModalProject.nameLao ||
              mapModalProject.companyName ||
              mapModalProject.concessionName ||
              "—";
            const _loc =
              [
                mapModalProject.village,
                mapModalProject.district,
                mapModalProject.province,
              ]
                .filter(Boolean)
                .join(", ") ||
              mapModalProject.province ||
              "";
            return (
              <div
                className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4"
                onClick={() => setMapModalProject(null)}
                data-testid="concession-map-modal"
              >
                <div
                  className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden border border-[#e2e8f0] dark:border-[#2d3348]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-start justify-between gap-3 px-5 py-3.5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                    <div className="flex items-start gap-2 min-w-0">
                      <MapPinIcon className="size-5 text-[#4f46e5] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <h3
                          className={`text-sm font-bold text-[#1e293b] dark:text-white truncate ${fontBase}`}
                        >
                          {_name}
                        </h3>
                        {_loc && (
                          <p
                            className={`text-xs text-[#64748b] truncate ${fontBase}`}
                          >
                            {_loc}
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMapModalProject(null)}
                      className="size-8 rounded-lg flex items-center justify-center text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#232640] shrink-0"
                      aria-label="Close"
                      data-testid="concession-map-modal-close"
                    >
                      <XIcon className="size-4" />
                    </button>
                  </div>
                  <div className="p-3">
                    {spatial.hasSpatialData ? (
                      <PolygonDrawMap
                        coordinates={spatial.polygon}
                        readOnly
                        center={spatial.center}
                        zoom={spatial.hasPolygon ? 11 : 13}
                        height={360}
                        projectLocation={spatial.projectLocation ?? undefined}
                        projectLabel={_name}
                      />
                    ) : (
                      <div className="h-[200px] flex items-center justify-center text-sm text-[#94a3b8]">
                        {lang === "lo"
                          ? "ບໍ່ມີຂໍ້ມູນພິກັດ GIS"
                          : "No GIS coordinates available"}
                      </div>
                    )}
                    {spatial.hasSpatialData && (
                      <p className="mt-2 text-[11px] text-[#94a3b8] text-center tabular-nums">
                        {spatial.center[0].toFixed(5)},{" "}
                        {spatial.center[1].toFixed(5)}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

        {/* ── Quick Payment View popup (💳) — outstanding fees ── */}
        {quickPayProject &&
          (() => {
            const obligations = getAnnualObligations(
              Number(quickPayProject.id),
            );
            const concession = obligations.filter(
              (o) => o.feeType === "concession",
            );
            const fund = obligations.filter((o) => o.feeType === "fund");
            const sumUSD = (rows: typeof obligations) =>
              rows.reduce((s, o) => s + (o.outstandingUSD || 0), 0);
            const concUSD = sumUSD(concession);
            const fundUSD = sumUSD(fund);
            const totalUSD = concUSD + fundUSD;
            const name =
              quickPayProject.nameLao ||
              quickPayProject.companyName ||
              quickPayProject.concessionName ||
              "—";
            const fmtUSD = (n: number) => `$${Math.round(n).toLocaleString()}`;
            const renderSection = (
              title: string,
              color: string,
              rows: typeof obligations,
              subtotal: number,
            ) => (
              <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
                <div
                  className="flex items-center justify-between px-3 py-2 text-xs font-semibold"
                  style={{ backgroundColor: color + "14", color }}
                >
                  <span>{title}</span>
                  <span className="tabular-nums">{fmtUSD(subtotal)}</span>
                </div>
                {rows.length === 0 ? (
                  <p className="px-3 py-2 text-[11px] text-[#94a3b8]">
                    {lang === "lo" ? "ບໍ່ມີຍອດຄ້າງ" : "No outstanding"}
                  </p>
                ) : (
                  <div className="divide-y divide-[#f1f5f9] dark:divide-[#1e293b]">
                    {rows.map((o, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between px-3 py-1.5 text-xs"
                      >
                        <span className="text-[#64748b]">
                          {lang === "lo" ? "ປີ" : "Year"} {o.year}
                          {o.status === "overdue" && (
                            <span className="ml-1.5 text-[#dc2626]">⚠️</span>
                          )}
                        </span>
                        <span className="tabular-nums font-medium text-[#1e293b] dark:text-white">
                          {fmtUSD(o.outstandingUSD)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
            return (
              <div
                className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4"
                onClick={() => setQuickPayProject(null)}
                data-testid="quick-pay-modal"
              >
                <div
                  className="bg-white dark:bg-[#1a1d2e] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-[#e2e8f0] dark:border-[#2d3348]"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-start justify-between gap-3 px-5 py-3.5 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                    <div className="flex items-start gap-2 min-w-0">
                      <CreditCardIcon className="size-5 text-[#d97706] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <h3
                          className={`text-sm font-bold text-[#1e293b] dark:text-white truncate ${fontBase}`}
                        >
                          {lang === "lo" ? "ຍອດຄ້າງຊຳລະ" : "Outstanding Fees"}
                        </h3>
                        <p
                          className={`text-xs text-[#64748b] truncate ${fontBase}`}
                        >
                          {name}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuickPayProject(null)}
                      className="size-8 rounded-lg flex items-center justify-center text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#232640] shrink-0"
                      aria-label="Close"
                      data-testid="quick-pay-modal-close"
                    >
                      <XIcon className="size-4" />
                    </button>
                  </div>
                  <div className="p-4 flex flex-col gap-3">
                    {renderSection(
                      lang === "lo" ? "ຄ່າສຳປະທານ" : "Concession Fee",
                      "#4f46e5",
                      concession,
                      concUSD,
                    )}
                    {renderSection(
                      lang === "lo" ? "ຄ່າຮ່ວງທຶນ" : "Fund Fee",
                      "#0891b2",
                      fund,
                      fundUSD,
                    )}
                    <div className="flex items-center justify-between rounded-xl px-4 py-3 bg-[#fef2f2] dark:bg-[#3f1d1d]/40 border border-[#fecaca] dark:border-[#7f1d1d]">
                      <span
                        className={`text-sm font-bold text-[#dc2626] ${fontBase}`}
                      >
                        {lang === "lo" ? "ລວມຄ້າງຊຳລະ" : "Total Outstanding"}
                      </span>
                      <span className="text-lg font-extrabold text-[#dc2626] tabular-nums">
                        {fmtUSD(totalUSD)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const cid = Number(quickPayProject.id);
                        setQuickPayProject(null);
                        navTo(`/concession-project/${cid}?tab=financials`);
                      }}
                      className="h-9 rounded-xl bg-[#4f46e5] text-white text-sm font-semibold hover:bg-[#4338ca] transition-colors"
                      data-testid="quick-pay-open-financials"
                    >
                      {lang === "lo" ? "ໄປໜ້າການເງິນ" : "Open financials"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
    </div>
  );
}
