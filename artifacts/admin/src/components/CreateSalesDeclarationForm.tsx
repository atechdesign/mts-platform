/**
 * Full-page "Create / Edit Sales Declaration" form (ສ້າງ/ແກ້ໄຂໜັງສືແຈ້ງຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ).
 *
 * Redesigned 2026-06 to match the CreateResourceCalculationPage chrome:
 * sticky toolbar + 2-column body (form left, ApprovalWorkflowStepper right).
 * Form is organised into 4 sections per the Senior PM brief:
 *
 *   §1 ຂໍ້ມູນອ້າງອີງ / Reference
 *      - Doc no (auto), issue date, company (dropdown), mining license
 *        (dropdown), proposal letter no, royalty receipt no + date
 *   §2 ລາຍລະອຽດຜະລິດຕະພັນແຮ່ທາດ / Mineral Product
 *      - Mineral name (dropdown), EN name (auto), HS code (auto),
 *        product type, grade, size, quantity + unit, transport mode
 *   §3 ການຂົນສົ່ງ ແລະ ສົ່ງອອກ / Logistics & Export
 *      - Route from/to, customs office, province, destination country,
 *        contract no + date, foreign buyer
 *   §4 ເອກະສານແນບ / Attachments
 *      - PDF upload zone for contract + royalty receipt
 *
 * The right-side stepper consumes /api/approval-workflows and picks the
 * `sales_declaration` workflow — same pattern as the resource-calc
 * page. Empty state surfaces if the admin hasn't configured it yet.
 *
 * Save shape: existing 9 fields stay backward-compatible on the API; the
 * new spec fields are merged into the same body. Backend can extend the
 * sales_declarations schema in a follow-up (or stash them in a JSON
 * metadata column) — see Task #206 follow-up.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  XIcon,
  CheckCircleIcon,
  SaveIcon,
  FileTextIcon,
  PackageIcon,
  TruckIcon,
  PaperclipIcon,
  UploadCloudIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { makeReferenceNumber } from "@/lib/documentNumber";
import { useToast } from "@/hooks/use-toast";
import { MINERAL_TYPE_OPTIONS } from "@/lib/resourceFormula";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { MasterRefSelect } from "@/components/MasterRefSelect";
import { CompanyPicker } from "@/components/CompanyPicker";
import { ApprovalWorkflowStepper } from "@/components/ApprovalWorkflowStepper";
import { DatePickerField } from "@/components/DatePickerField";
import { MineralIconLabel } from "@/lib/mineralIcons";
import { useMineralIconRecords } from "@/hooks/useMineralIconRecords";
import {
  buildSalesDeclarationQuotaPayload,
  buildSelectedSalesPlanQuota,
  filterAnnualQuotasForDeclaration,
  filterSalesPlansForDeclaration,
  formatAnnualQuotaOptionLabel,
  formatSalesPlanOptionLabel,
  getSalesPlanQuantity,
  normalizeSalesPlanUnit,
  type AnnualQuotaForDeclaration,
  type SalesDeclarationUsageRow,
  type SalesPlanForDeclaration,
} from "@/lib/salesDeclarationQuota";

type Lang = "lo" | "en";
const t = (lo: string, en: string, lang: Lang) => (lang === "lo" ? lo : en);

const inputCls =
  "w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15 transition-colors";

const numericInputCls =
  "w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-right tabular-nums text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15 transition-colors";

const readOnlyCls =
  "w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#475569] tabular-nums cursor-not-allowed";

const toNum = (s: string) => Number(String(s ?? "").replace(/,/g, "")) || 0;

/* ─── Reference data ───────────────────────────────────────────────
 * Static lookups for the auto-fill features. In a follow-up these
 * can move into the master-data tables (mineral_types, countries,
 * transport_types) but seeding them inline keeps this PR shippable. */

const MINERAL_REFERENCE: Record<string, { en: string; hsCode: string }> = {
  // Lao mineral name → { English, HS Code }
  "ແຮ່ເຫຼັກ": { en: "Iron Ore", hsCode: "2601.11" },
  "ແຮ່ທອງແດງ": { en: "Copper Ore", hsCode: "2603.00" },
  "ແຮ່ສັງກະສີ": { en: "Zinc Ore", hsCode: "2608.00" },
  "ແຮ່ບົກສິດ": { en: "Bauxite (Aluminium Ore)", hsCode: "2606.00" },
  "ແຮ່ຄຳ": { en: "Gold Ore", hsCode: "2616.90" },
  "ແຮ່ເງິນ": { en: "Silver Ore", hsCode: "2616.10" },
  "ແຮ່ດີບຸກ": { en: "Tin Ore", hsCode: "2609.00" },
  "ແຮ່ຕະກົ່ວ": { en: "Lead Ore", hsCode: "2607.00" },
  "ຖ່ານຫິນ": { en: "Coal", hsCode: "2701.19" },
  "ຫິນປູນ": { en: "Limestone", hsCode: "2521.00" },
  "ຍິບຊຳ": { en: "Gypsum", hsCode: "2520.10" },
  "ໂປຕັດຊ້ຽມ": { en: "Potash", hsCode: "3104.20" },
};

const PRODUCT_TYPE_OPTIONS = [
  { value: "ore_lump", labelLo: "ແຮ່ກ້ອນ", labelEn: "Ore (Lump)" },
  { value: "ore_fines", labelLo: "ແຮ່ບົດ / ແຮ່ລະອຽດ", labelEn: "Ore (Fines / Crushed)" },
  { value: "concentrate", labelLo: "ແຮ່ເຂັ້ມ", labelEn: "Concentrate" },
  { value: "ingot", labelLo: "ກ້ອນລໍ່", labelEn: "Ingot / Bullion" },
  { value: "powder", labelLo: "ຜົງ", labelEn: "Powder" },
];

const TRANSPORT_MODE_OPTIONS = [
  { value: "truck", labelLo: "ລົດບັນທຸກ", labelEn: "Truck" },
  { value: "train", labelLo: "ລົດໄຟ", labelEn: "Train / Rail" },
  { value: "ship", labelLo: "ເຮືອ", labelEn: "Ship / Vessel" },
  { value: "barge", labelLo: "ເຮືອບັນທຸກ", labelEn: "Barge" },
  { value: "multimodal", labelLo: "ປະສົມ", labelEn: "Multimodal" },
];

const UNIT_OPTIONS = [
  { value: "ton", labelLo: "ໂຕນ", labelEn: "Tonnes" },
  { value: "kg", labelLo: "ກິໂລກຣາມ", labelEn: "Kilograms" },
  { value: "oz", labelLo: "ໂອນ (troy oz)", labelEn: "Troy Ounces" },
];

const LAO_PROVINCE_OPTIONS = [
  { value: "VTE", labelLo: "ນະຄອນຫຼວງວຽງຈັນ", labelEn: "Vientiane Capital" },
  { value: "PH", labelLo: "ຜົ້ງສາລີ", labelEn: "Phongsaly" },
  { value: "LNT", labelLo: "ຫຼວງນ້ຳທາ", labelEn: "Luang Namtha" },
  { value: "OUD", labelLo: "ອຸດົມໄຊ", labelEn: "Oudomxay" },
  { value: "BK", labelLo: "ບໍ່ແກ້ວ", labelEn: "Bokeo" },
  { value: "LP", labelLo: "ຫຼວງພະບາງ", labelEn: "Luang Prabang" },
  { value: "HP", labelLo: "ຫົວພັນ", labelEn: "Huaphanh" },
  { value: "XB", labelLo: "ໄຊຍະບູລີ", labelEn: "Xaignabouli" },
  { value: "XK", labelLo: "ຊຽງຂວາງ", labelEn: "Xiangkhouang" },
  { value: "VTP", labelLo: "ວຽງຈັນ", labelEn: "Vientiane Province" },
  { value: "BL", labelLo: "ບໍລິຄຳໄຊ", labelEn: "Bolikhamxay" },
  { value: "KM", labelLo: "ຄຳມ່ວນ", labelEn: "Khammouane" },
  { value: "SV", labelLo: "ສະຫວັນນະເຂດ", labelEn: "Savannakhet" },
  { value: "SLV", labelLo: "ສາລະວັນ", labelEn: "Salavanh" },
  { value: "SK", labelLo: "ເຊກອງ", labelEn: "Sekong" },
  { value: "CMP", labelLo: "ຈຳປາສັກ", labelEn: "Champasak" },
  { value: "ATP", labelLo: "ອັດຕະປື", labelEn: "Attapeu" },
  { value: "XS", labelLo: "ໄຊສົມບູນ", labelEn: "Xaysomboun" },
];

// Generate a placeholder doc number client-side. Real allocation should
// move to the API on submit so the number is guaranteed unique +
// reservable — for now this is a deterministic preview format.
function makeDocNumber(): string {
  const d = new Date();
  const yy = String(d.getFullYear()).slice(2);
  const seq = Math.floor(Math.random() * 9000 + 1000);
  return `SD-${yy}-${seq}`;
}

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function CreateSalesDeclarationForm() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const isLo = lang === "lo";
  const { toast } = useToast();
  const qc = useQueryClient();
  const [, setLoc] = useLocation();
  const { data: mineralIconRecords = [] } = useMineralIconRecords();

  // ── Edit mode: ?edit={id} pre-fills the form ────────────────────────
  const editId = useMemo(() => {
    if (typeof window === "undefined") return null;
    const v = new URLSearchParams(window.location.search).get("edit");
    const n = v ? Number(v) : NaN;
    return Number.isFinite(n) && n > 0 ? n : null;
  }, []);
  const isEdit = editId !== null;

  // ── Fetch dropdowns ────────────────────────────────────────────────
  const { data: companies = [] } = useQuery<any[]>({
    queryKey: ["/api/companies", { for: "create-sales-declaration" }],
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

  // Mining licenses — used to populate the §1 dropdown filtered by company.
  const { data: licenses = [] } = useQuery<any[]>({
    queryKey: ["/api/licenses", { for: "create-sales-declaration" }],
    queryFn: async () => {
      try {
        const res = await fetch("/api/licenses?pageSize=500", {
          credentials: "include",
        });
        if (!res.ok) return [];
        const json = await res.json();
        return (Array.isArray(json) ? json : json.data ?? []) as any[];
      } catch {
        return [];
      }
    },
  });

  // Customs offices / checkpoints — §3 dropdown. Sources the live
  // checkpoint list maintained in `/master-data?tab=checkpoints`. The
  // previous URL `/api/checkpoints` did not exist (the canonical
  // master-data route mounts at `/api/master-data/checkpoints` via
  // `mountSimpleRef` in mts-api-v3), so the fetch silently 404'd and
  // the dropdown fell back to the 3 hard-coded entries.
  const { data: checkpoints = [] } = useQuery<any[]>({
    queryKey: ["/api/master-data/checkpoints", { for: "create-sales-declaration" }],
    queryFn: async () => {
      try {
        const res = await fetch("/api/master-data/checkpoints?activeOnly=1", {
          credentials: "include",
        });
        if (!res.ok) return [];
        const json = await res.json();
        return (Array.isArray(json) ? json : json.data ?? []) as any[];
      } catch {
        return [];
      }
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: quotaSalesPlans = [], isLoading: quotaSalesLoading } = useQuery<
    SalesPlanForDeclaration[]
  >({
    queryKey: ["/api/quota-sales", { for: "create-sales-declaration" }],
    queryFn: () =>
      fetchAllPages<SalesPlanForDeclaration>("/api/quota-sales"),
  });

  const { data: annualQuotaPlans = [], isLoading: annualQuotaLoading } =
    useQuery<AnnualQuotaForDeclaration[]>({
      queryKey: ["/api/quota-plans", { for: "create-sales-declaration" }],
      queryFn: () =>
        fetchAllPages<AnnualQuotaForDeclaration>("/api/quota-plans"),
    });

  const { data: salesDeclarationUsageRows = [] } = useQuery<
    SalesDeclarationUsageRow[]
  >({
    queryKey: [
      "/api/production/sales-declarations/rows",
      { for: "sales-plan-quota-usage" },
    ],
    queryFn: async () => {
      const res = await fetch("/api/production/sales-declarations/rows", {
        credentials: "include",
      });
      if (!res.ok) return [];
      const json = await res.json();
      return (json.data ?? []) as SalesDeclarationUsageRow[];
    },
  });

  // Approval workflow now driven by the shared ApprovalWorkflowStepper
  // component (rendered on the right sidebar). It owns the
  // /api/approval-workflows query, so no local fetch is needed.

  // ── Fetch existing record when in edit mode ─────────────────────────
  const editQ = useQuery<any>({
    queryKey: ["/api/production/sales-declarations/rows", editId],
    enabled: isEdit,
    queryFn: async () => {
      const res = await fetch("/api/production/sales-declarations/rows", {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to load declaration");
      const json = await res.json();
      const list = (json.data ?? []) as any[];
      const row = list.find((r: any) => Number(r.id) === editId);
      if (!row) throw new Error(`Sales declaration #${editId} not found`);
      return row;
    },
  });

  // ── Form state ──────────────────────────────────────────────────────
  // §1 Reference
  const [docNumber, setDocNumber] = useState(() => makeDocNumber());
  const [issueDate, setIssueDate] = useState(todayISO);
  const [companyName, setCompanyName] = useState("");
  const [companyId, setCompanyId] = useState<number | null>(null);
  const [selectedAnnualQuotaId, setSelectedAnnualQuotaId] = useState("");
  const [selectedSalesPlanId, setSelectedSalesPlanId] = useState("");
  const [miningLicenseId, setMiningLicenseId] = useState<string>("");
  const [proposalLetterNo, setProposalLetterNo] = useState(() =>
    makeReferenceNumber("MOF"),
  );
  const [royaltyReceiptNo, setRoyaltyReceiptNo] = useState(() =>
    makeReferenceNumber("RCPT"),
  );
  const [royaltyReceiptDate, setRoyaltyReceiptDate] = useState("");

  // §2 Mineral Product
  const [mineralType, setMineralType] = useState("");
  const [productType, setProductType] = useState("");
  const [grade, setGrade] = useState("");
  const [size, setSize] = useState("");
  const [volume, setVolume] = useState("");
  const [unit, setUnit] = useState("ton");
  const [transportMode, setTransportMode] = useState("");

  // §3 Logistics & Export
  const [routeFrom, setRouteFrom] = useState("");
  const [customsOffice, setCustomsOffice] = useState("");
  const [province, setProvince] = useState("");
  const [destinationCountry, setDestinationCountry] = useState("");
  const [contractNo, setContractNo] = useState(() => makeReferenceNumber("CTR"));
  const [contractDate, setContractDate] = useState("");
  const [buyerName, setBuyerName] = useState("");

  // §4 Attachments
  const [contractFile, setContractFile] = useState<File | null>(null);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);

  // Legacy fields preserved for backend compatibility — the existing
  // sales_declarations schema reads these on POST/PUT.
  const [buyerType, setBuyerType] = useState<"domestic" | "export" | "">(
    "export",
  );
  const [price, setPrice] = useState("");
  const [saleDate, setSaleDate] = useState(todayISO);
  const [status, setStatus] = useState<
    "pending_tax" | "tax_paid" | "verified" | "rejected"
  >("pending_tax");

  const [saving, setSaving] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  // ── Auto-fill: mineral → English name + HS code ─────────────────────
  // Looked up from MINERAL_REFERENCE when the user changes the mineral
  // dropdown. The two read-only fields surface the derived values so
  // the user can verify before submit.
  const mineralRefInfo = useMemo(
    () => (mineralType ? MINERAL_REFERENCE[mineralType] : null),
    [mineralType],
  );

  // Pre-fill when the edit record arrives.
  useEffect(() => {
    if (!editQ.data) return;
    const r = editQ.data;
    if (r.docNumber) setDocNumber(r.docNumber);
    if (r.issueDate) {
      const d = new Date(r.issueDate);
      if (!Number.isNaN(d.getTime())) setIssueDate(d.toISOString().slice(0, 10));
    }
    setCompanyName(r.companyName || r.company || "");
    setCompanyId(
      typeof r.companyId === "number" ? r.companyId : Number(r.companyId) || null,
    );
    if (r.annualQuotaId) setSelectedAnnualQuotaId(String(r.annualQuotaId));
    if (r.salesPlanId) setSelectedSalesPlanId(String(r.salesPlanId));
    if (r.miningLicenseId) setMiningLicenseId(String(r.miningLicenseId));
    if (r.proposalLetterNo) setProposalLetterNo(r.proposalLetterNo);
    if (r.royaltyReceiptNo) setRoyaltyReceiptNo(r.royaltyReceiptNo);
    if (r.royaltyReceiptDate) {
      const d = new Date(r.royaltyReceiptDate);
      if (!Number.isNaN(d.getTime()))
        setRoyaltyReceiptDate(d.toISOString().slice(0, 10));
    }
    setMineralType(r.mineralType || r.mineral || "");
    if (r.productType) setProductType(r.productType);
    if (r.grade) setGrade(r.grade);
    if (r.size) setSize(r.size);
    setVolume(String(r.volume ?? r.qty ?? ""));
    if (r.unit) setUnit(r.unit);
    if (r.transportMode) setTransportMode(r.transportMode);
    if (r.routeFrom) setRouteFrom(r.routeFrom);
    if (r.customsOffice) setCustomsOffice(r.customsOffice);
    if (r.province) setProvince(r.province);
    if (r.destinationCountry) setDestinationCountry(r.destinationCountry);
    if (r.contractNo) setContractNo(r.contractNo);
    if (r.contractDate) {
      const d = new Date(r.contractDate);
      if (!Number.isNaN(d.getTime()))
        setContractDate(d.toISOString().slice(0, 10));
    }
    setBuyerType((r.buyerType || r.salesType || "export") as any);
    setBuyerName(r.buyerName || r.buyer || "");
    setPrice(String(r.price ?? r.pricePerTon ?? ""));
    if (r.saleDate) {
      const d = new Date(r.saleDate);
      if (!Number.isNaN(d.getTime())) setSaleDate(d.toISOString().slice(0, 10));
    }
    if (r.status) setStatus(r.status);
  }, [editQ.data]);

  // ── Derived ─────────────────────────────────────────────────────────
  const totalValue = useMemo(
    () => toNum(volume) * toNum(price),
    [volume, price],
  );

  const companyOptions = useMemo(
    () =>
      companies.map((c: any) => ({
        value: String(c.id),
        label: c.nameLao || c.companyName || c.nameEn || `Company #${c.id}`,
      })),
    [companies],
  );

  // Filter mining licenses by selected company. Falls back to all
  // licenses when no company is selected yet (so the user can preview
  // what's available before picking the company).
  const licenseOptions = useMemo(() => {
    const filtered = companyId
      ? licenses.filter(
          (l: any) =>
            Number(l.companyId ?? l.company_id) === companyId ||
            l.companyName === companyName,
        )
      : licenses;
    return filtered.map((l: any) => ({
      value: String(l.id ?? l.licenseNo ?? ""),
      label: `${l.licenseNo || l.id} ${
        l.mineralType ? `· ${l.mineralType}` : ""
      }`,
    }));
  }, [licenses, companyId, companyName]);

  const salesPlanYear = useMemo(() => {
    const y = Number(String(saleDate || issueDate || todayISO()).slice(0, 4));
    return Number.isFinite(y) && y > 0 ? y : new Date().getFullYear();
  }, [issueDate, saleDate]);

  const availableAnnualQuotas = useMemo(
    () =>
      filterAnnualQuotasForDeclaration(annualQuotaPlans, {
        companyId,
        companyName,
        year: salesPlanYear,
        mineralType: mineralType || null,
      }),
    [annualQuotaPlans, companyId, companyName, salesPlanYear, mineralType],
  );

  const selectedAnnualQuota = useMemo(
    () =>
      availableAnnualQuotas.find(
        (quota) => String(quota.id ?? "") === selectedAnnualQuotaId,
      ) ?? null,
    [availableAnnualQuotas, selectedAnnualQuotaId],
  );

  const annualQuotaOptions = useMemo(
    () =>
      availableAnnualQuotas.map((quota) => ({
        value: String(quota.id ?? ""),
        label: formatAnnualQuotaOptionLabel(quota),
      })),
    [availableAnnualQuotas],
  );

  const availableSalesPlans = useMemo(
    () => {
      if (!selectedAnnualQuotaId) return [];
      return filterSalesPlansForDeclaration(quotaSalesPlans, {
        companyId,
        companyName,
        year: salesPlanYear,
        mineralType: mineralType || null,
        annualQuotaId: selectedAnnualQuotaId,
      });
    },
    [
      quotaSalesPlans,
      companyId,
      companyName,
      salesPlanYear,
      mineralType,
      selectedAnnualQuotaId,
    ],
  );

  const selectedSalesPlan = useMemo(
    () =>
      quotaSalesPlans.find((plan) => String(plan.id ?? "") === selectedSalesPlanId) ??
      null,
    [quotaSalesPlans, selectedSalesPlanId],
  );

  const selectedPlanQuota = useMemo(
    () =>
      buildSelectedSalesPlanQuota({
        salesPlan: selectedSalesPlan,
        declarations: salesDeclarationUsageRows,
        requestedVolume: volume,
      }),
    [selectedSalesPlan, salesDeclarationUsageRows, volume],
  );

  const salesPlanOptions = useMemo(
    () =>
      availableSalesPlans.map((plan) => {
        const quota = buildSelectedSalesPlanQuota({
          salesPlan: plan,
          declarations: salesDeclarationUsageRows,
          requestedVolume: 0,
        });
        return {
          value: String(plan.id ?? ""),
          label: formatSalesPlanOptionLabel(plan, {
            planQuantity: quota?.planQuantity ?? getSalesPlanQuantity(plan),
            declaredQuantity: quota?.declaredQuantity ?? 0,
            remainingQuantity:
              quota?.remainingQuantity ?? getSalesPlanQuantity(plan),
          }),
        };
      }),
    [availableSalesPlans, salesDeclarationUsageRows],
  );

  const applyAnnualQuotaSelection = (annualQuotaId: string) => {
    setSelectedAnnualQuotaId(annualQuotaId);
    setSelectedSalesPlanId("");
    const quota = annualQuotaPlans.find(
      (candidate) => String(candidate.id ?? "") === annualQuotaId,
    );
    const quotaMineral = String(
      quota?.mineralType ?? quota?.mineral_type ?? "",
    ).trim();
    if (quotaMineral) setMineralType(quotaMineral);
    if (quota?.unit) setUnit(normalizeSalesPlanUnit(quota.unit));
  };

  const applySalesPlanSelection = (salesPlanId: string) => {
    setSelectedSalesPlanId(salesPlanId);
    const plan = quotaSalesPlans.find(
      (candidate) => String(candidate.id ?? "") === salesPlanId,
    );
    if (!plan) return;

    const planMineral = String(
      plan.mineralType ?? plan.mineral_type ?? "",
    ).trim();
    if (planMineral) setMineralType(planMineral);
    setUnit(normalizeSalesPlanUnit(plan.unit));

    const exportQty = Number(plan.qtyExport ?? plan.qty_export ?? 0) || 0;
    const domesticQty =
      Number(plan.qtyDomestic ?? plan.qty_domestic ?? 0) || 0;
    if (exportQty > 0 && domesticQty <= 0) setBuyerType("export");
    if (domesticQty > 0 && exportQty <= 0) setBuyerType("domestic");
  };

  useEffect(() => {
    if (!selectedAnnualQuotaId) return;
    const stillAvailable = availableAnnualQuotas.some(
      (quota) => String(quota.id ?? "") === selectedAnnualQuotaId,
    );
    if (!stillAvailable) {
      setSelectedAnnualQuotaId("");
      setSelectedSalesPlanId("");
    }
  }, [availableAnnualQuotas, selectedAnnualQuotaId]);

  useEffect(() => {
    if (selectedAnnualQuotaId || availableAnnualQuotas.length !== 1) return;
    applyAnnualQuotaSelection(String(availableAnnualQuotas[0].id ?? ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availableAnnualQuotas, selectedAnnualQuotaId]);

  useEffect(() => {
    if (!selectedSalesPlanId) return;
    const stillAvailable = availableSalesPlans.some(
      (plan) => String(plan.id ?? "") === selectedSalesPlanId,
    );
    if (!stillAvailable) setSelectedSalesPlanId("");
  }, [availableSalesPlans, selectedSalesPlanId]);

  useEffect(() => {
    if (selectedSalesPlanId || availableSalesPlans.length !== 1) return;
    applySalesPlanSelection(String(availableSalesPlans[0].id ?? ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [availableSalesPlans, selectedSalesPlanId]);

  const checkpointOptions = useMemo(
    () =>
      checkpoints.map((c: any) => {
        const label =
          c.nameLao || c.nameEn || c.name || `Checkpoint #${c.id}`;
        return {
          // Persist the readable Lao name (not the internal code) so
          // the detail page renders something humans can read instead
          // of "thanaleng"/"boten"/etc. The dropdown still matches
          // existing records that saved the raw name.
          value: String(label),
          label,
        };
      }),
    [checkpoints],
  );

  const mineralOptions = useMemo(
    () =>
      MINERAL_TYPE_OPTIONS.map((m: any) => ({ value: m.value, label: m.label })),
    [],
  );

  // ── Save ────────────────────────────────────────────────────────────
  const back = () => setLoc("/mineral-quality-control");

  const validate = (asDraft: boolean): string | null => {
    if (!companyName.trim() && !companyId) {
      return t("ກະລຸນາເລືອກບໍລິສັດ", "Please select a company", lang);
    }
    if (!selectedAnnualQuota) {
      return t(
        "ກະລຸນາເລືອກແຜນໂຄຕ້າປະຈຳປີກ່ອນ",
        "Please select an approved annual quota plan first",
        lang,
      );
    }
    if (!selectedSalesPlan) {
      return t(
        "ກະລຸນາເລືອກແຜນການຈຳໜ່າຍທີ່ອະນຸມັດແລ້ວ",
        "Please select an approved sales plan quota",
        lang,
      );
    }
    if (!asDraft && !mineralType.trim()) {
      return t("ກະລຸນາເລືອກປະເພດແຮ່", "Please select a mineral type", lang);
    }
    if (!asDraft && toNum(volume) <= 0) {
      return t("ປະລິມານຕ້ອງເກີນ 0", "Volume must be greater than 0", lang);
    }
    if (selectedPlanQuota?.exceedsRemaining) {
      return t(
        "ປະລິມານທີ່ຂໍເກີນໂຄຕ້າຄົງເຫຼືອຂອງແຜນການຈຳໜ່າຍ",
        "Requested quantity exceeds the selected sales-plan quota remaining",
        lang,
      );
    }
    return null;
  };

  const buildBody = () => {
    if (!selectedSalesPlan) {
      throw new Error("Sales plan is required");
    }
    const quotaPayload = buildSalesDeclarationQuotaPayload(
      selectedSalesPlan,
      selectedAnnualQuotaId,
    );

    return {
    // §1 Reference
    docNumber,
    issueDate,
    companyId: quotaPayload.companyId ?? companyId,
    companyName,
    miningLicenseId: miningLicenseId || null,
    proposalLetterNo: proposalLetterNo.trim() || null,
    royaltyReceiptNo: royaltyReceiptNo.trim() || null,
    royaltyReceiptDate: royaltyReceiptDate || null,
    // §2 Mineral Product
    mineralType: quotaPayload.mineralType ?? mineralType,
    mineralNameEn: mineralRefInfo?.en || null,
    hsCode: mineralRefInfo?.hsCode || null,
    productType: productType || null,
    grade: grade.trim() || null,
    size: size.trim() || null,
    volume: toNum(volume),
    unit: quotaPayload.unit ?? unit,
    transportMode: transportMode || null,
    // §3 Logistics & Export
    routeFrom: routeFrom.trim() || null,
    customsOffice: customsOffice || null,
    province: province || null,
    destinationCountry: destinationCountry || null,
    contractNo: contractNo.trim() || null,
    contractDate: contractDate || null,
    buyerType,
    buyerName: buyerName.trim() || null,
    // §4 Attachments — file metadata only (uploads handled by a
    // separate /api/uploads pipeline in a follow-up). For now we
    // surface the filenames so the backend can store references.
    contractFileName: contractFile?.name || null,
    receiptFileName: receiptFile?.name || null,
    // Legacy + computed
    price: toNum(price),
    totalValue,
    shipmentId: contractNo.trim() || null,
    saleDate: saleDate || issueDate,
    status,
    ...quotaPayload,
    };
  };

  const submit = async (asDraft: boolean) => {
    const err = validate(asDraft);
    if (err) {
      toast({
        title: t("ຂໍ້ມູນບໍ່ຄົບ", "Missing fields", lang),
        description: err,
        variant: "destructive" as any,
      });
      return;
    }
    if (asDraft) setSavingDraft(true);
    else setSaving(true);
    try {
      // 4.1: upload the real attachment files first (sale contract + commitment
      // receipt) → persist their /uploads/<file> URLs. Previously the form sent
      // only the filename and the backend dropped it.
      const uploadOne = async (f: File | null): Promise<string | null> => {
        if (!f) return null;
        const fd = new FormData();
        fd.append("files", f);
        const r = await fetch("/api/upload", {
          method: "POST",
          credentials: "include",
          body: fd,
        });
        if (!r.ok) throw new Error("File upload failed");
        const j = await r.json().catch(() => ({}));
        return Array.isArray(j?.urls) ? (j.urls[0] ?? null) : null;
      };
      const [contractFileUrl, receiptFileUrl] = await Promise.all([
        uploadOne(contractFile),
        uploadOne(receiptFile),
      ]);
      const body = {
        ...buildBody(),
        // Only include when a new file was uploaded so an edit without a
        // re-selected file does not clobber an existing URL.
        ...(contractFileUrl ? { contractFileUrl } : {}),
        ...(receiptFileUrl ? { receiptFileUrl } : {}),
        status: asDraft ? "draft" : status,
      };
      const url = isEdit
        ? `/api/production/sales-declarations/${editId}`
        : `/api/production/sales-declarations`;
      const res = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.message || json.error || "Failed to save");
      }
      toast({
        title: asDraft
          ? t("ບັນທຶກສະບັບຮ່າງສຳເລັດ", "Draft saved", lang)
          : isEdit
            ? t("ບັນທຶກສຳເລັດ", "Updated", lang)
            : t("ຍື່ນແຈ້ງການສຳເລັດ", "Submitted", lang),
        variant: "success" as any,
      });
      qc.invalidateQueries({
        queryKey: ["/api/production/sales-declarations"],
      });
      qc.invalidateQueries({
        queryKey: ["/api/production/sales-declarations/rows"],
      });
      if (!asDraft) back();
    } catch (e: any) {
      toast({
        title: t("ບັນທຶກບໍ່ສຳເລັດ", "Save failed", lang),
        description: e.message,
        variant: "destructive" as any,
      });
    } finally {
      setSaving(false);
      setSavingDraft(false);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────
  return (
    <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a]">
      {/* Sticky header — breadcrumb + back + title + actions */}
      <div className="sticky top-[64px] pt-[18px] z-30 backdrop-blur-sm flex flex-col gap-3 pb-3 px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
            onClick={back}
          >
            {t("ການດຳເນີນງານ", "Operations", lang)}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span
            className="hover:text-[#4f46e5] cursor-pointer transition-colors"
            onClick={back}
          >
            {t("ກວດຄຸນນະພາບແຮ່ທາດ", "Mineral Quality Control", lang)}
          </span>
          <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
          <span className="text-[#4f46e5] font-medium">
            {isEdit
              ? t("ແກ້ໄຂການກວດຄຸນນະພາບ", "Edit Quality Review", lang)
              : t(
                  "ສ້າງການກວດຄຸນນະພາບ",
                  "Create Quality Review",
                  lang,
                )}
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
                ? t("ແກ້ໄຂການກວດຄຸນນະພາບ", "Edit Quality Review", lang)
                : t(
                    "ສ້າງການກວດຄຸນນະພາບແຮ່ທາດ",
                    "Create Mineral Quality Review",
                    lang,
                  )}
            </h1>
            <p className="text-[11px] text-[#94a3b8] mt-0.5">
              {t(
                "ກອກຂໍ້ມູນ 4 ພາກໃຫ້ຄົບ ແລ້ວຍື່ນເຂົ້າຂັ້ນຕອນອະນຸມັດ",
                "Complete the 4-section form, then submit for approval",
                lang,
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 ml-auto shrink-0">
            <button
              type="button"
              onClick={() => submit(true)}
              disabled={savingDraft || saving}
              className="h-9 px-4 gap-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] text-sm font-semibold text-[#334155] dark:text-[#cbd5e1] flex items-center justify-center transition-colors disabled:opacity-60"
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
              onClick={() => submit(false)}
              disabled={saving || savingDraft}
              className="h-9 px-4 gap-2 rounded-xl text-white text-sm font-bold flex items-center justify-center transition-opacity disabled:opacity-60"
              style={{
                background:
                  "linear-gradient(135deg, #6366f1 0%, #4f46e5 50%, #7c3aed 100%)",
              }}
              data-testid="btn-submit-declaration"
            >
              <CheckCircleIcon className="size-4 shrink-0" />
              <span className="hidden sm:inline">
                {saving
                  ? t("ກຳລັງຍື່ນ...", "Submitting...", lang)
                  : isEdit
                    ? t("ບັນທຶກການແກ້ໄຂ", "Save Changes", lang)
                    : t(
                        "ຍືນຍັນຂໍ້ມູນກວດຄຸນນະພາບທັງໝົດ",
                        "Submit Quality Review",
                        lang,
                      )}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Body — 2-column grid (left form, right approval workflow) */}
      <div className="px-6 py-6 w-full">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* ── Left: form sections ─────────────────────────────────── */}
          <div className="flex-1 min-w-0 flex flex-col gap-6">
            {isEdit && editQ.isLoading && (
              <div className="rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-4 text-sm text-[#64748b]">
                {t("ກຳລັງໂຫລດຂໍ້ມູນ...", "Loading record...", lang)}
              </div>
            )}

            {/* §1 Reference */}
            <FormSection
              tone="indigo"
              icon={FileTextIcon}
              title={t(
                "ພາກທີ 1: ຂໍ້ມູນອ້າງອີງ ແລະ ເອກະສານ",
                "§1 Reference & Documents",
                lang,
              )}
              subtitle={t(
                "ເລກທີເອກະສານ, ບໍລິສັດ, ໃບອະນຸຍາດ, ໃບບິນຄ່າພາກຫຼວງ",
                "Doc no, company, mining license, royalty receipt",
                lang,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field
                  label={t("ເລກທີເອກະສານ", "Document Number", lang)}
                  hint={t(
                    "ລະບົບສ້າງອັດຕະໂນມັດ",
                    "Auto-generated by system",
                    lang,
                  )}
                >
                  <input
                    className={readOnlyCls}
                    value={docNumber}
                    readOnly
                    data-testid="field-doc-number"
                  />
                </Field>
                <Field
                  label={t("ວັນທີອອກເອກະສານ", "Issue Date", lang)}
                  required
                >
                  <DatePickerField
                    value={issueDate}
                    onChange={(value) => {
                      setIssueDate(value);
                      setSaleDate(value);
                    }}
                    className={inputCls}
                    testId="field-issue-date"
                  />
                </Field>
                <Field
                  label={t("ບໍລິສັດ", "Company", lang)}
                  required
                  hint={t(
                    "ດຶງຂໍ້ມູນຈາກຖານຂໍ້ມູນບໍລິສັດ",
                    "Sourced from companies registry",
                    lang,
                  )}
                >
                  <SearchableDropdown
                    value={companyId !== null ? String(companyId) : ""}
                    onChange={(v) => {
                      const id = Number(v);
                      setCompanyId(Number.isFinite(id) ? id : null);
                      const c = companies.find((c: any) => String(c.id) === v);
                      setCompanyName(
                        c?.nameLao || c?.companyName || c?.nameEn || "",
                      );
                      // Reset mining license when company changes — keeps
                      // the dropdown coherent.
                      setMiningLicenseId("");
                      setSelectedAnnualQuotaId("");
                      setSelectedSalesPlanId("");
                    }}
                    options={companyOptions}
                    placeholder={t(
                      "-- ເລືອກບໍລິສັດ --",
                      "-- Select company --",
                      lang,
                    )}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field
                    label={t(
                      "ແຜນໂຄຕ້າປະຈຳປີ",
                      "Annual Quota Plan",
                      lang,
                    )}
                    required
                    hint={t(
                      `ສະແດງໂຄຕ້າທີ່ອະນຸມັດແລ້ວ ປີ ${salesPlanYear}`,
                      `Approved annual quota plans for ${salesPlanYear}`,
                      lang,
                    )}
                  >
                    <SearchableDropdown
                      value={selectedAnnualQuotaId}
                      onChange={applyAnnualQuotaSelection}
                      options={annualQuotaOptions}
                      placeholder={
                        !companyId && !companyName
                          ? t(
                              "ເລືອກບໍລິສັດກ່ອນ",
                              "Select company first",
                              lang,
                            )
                          : annualQuotaLoading
                            ? t(
                                "ກຳລັງໂຫລດແຜນໂຄຕ້າປະຈຳປີ...",
                                "Loading annual quota plans...",
                                lang,
                              )
                            : t(
                                "-- ເລືອກແຜນໂຄຕ້າປະຈຳປີ --",
                                "-- Select annual quota plan --",
                                lang,
                              )
                      }
                    />
                    {(companyId || companyName) &&
                      !annualQuotaLoading &&
                      annualQuotaOptions.length === 0 && (
                        <div className="mt-2 rounded-xl border border-[#fed7aa] bg-[#fff7ed] px-3 py-2 text-xs font-medium text-[#9a3412]">
                          {t(
                            "ບໍ່ພົບແຜນໂຄຕ້າປະຈຳປີທີ່ອະນຸມັດແລ້ວສຳລັບບໍລິສັດ/ແຮ່/ປີນີ້",
                            "No approved annual quota plan found for this company/mineral/year.",
                            lang,
                          )}
                        </div>
                      )}
                  </Field>
                </div>
                <div className="sm:col-span-2">
                  <Field
                    label={t(
                      "ແຜນການຈຳໜ່າຍ / ໂຄຕ້າ",
                      "Sales Plan / Quota",
                      lang,
                    )}
                    required
                    hint={t(
                      "ກັ່ນຕອງຈາກແຜນໂຄຕ້າປະຈຳປີທີ່ເລືອກ",
                      "Filtered by the selected annual quota plan",
                      lang,
                    )}
                  >
                    <SearchableDropdown
                      value={selectedSalesPlanId}
                      onChange={applySalesPlanSelection}
                      options={salesPlanOptions}
                      placeholder={
                        !companyId && !companyName
                          ? t(
                              "ເລືອກບໍລິສັດກ່ອນ",
                              "Select company first",
                              lang,
                            )
                          : !selectedAnnualQuotaId
                            ? t(
                                "ເລືອກແຜນໂຄຕ້າປະຈຳປີກ່ອນ",
                                "Select annual quota first",
                                lang,
                              )
                          : quotaSalesLoading
                            ? t(
                                "ກຳລັງໂຫລດແຜນການຈຳໜ່າຍ...",
                                "Loading sales plans...",
                                lang,
                              )
                            : t(
                                "-- ເລືອກແຜນການຈຳໜ່າຍ --",
                                "-- Select sales plan quota --",
                                lang,
                              )
                      }
                    />
                    {(companyId || companyName) &&
                      selectedAnnualQuotaId &&
                      !quotaSalesLoading &&
                      salesPlanOptions.length === 0 && (
                        <div className="mt-2 rounded-xl border border-[#fed7aa] bg-[#fff7ed] px-3 py-2 text-xs font-medium text-[#9a3412]">
                          {t(
                            "ບໍ່ພົບແຜນການຈຳໜ່າຍທີ່ອະນຸມັດແລ້ວສຳລັບບໍລິສັດ/ແຮ່/ປີນີ້ — ກະລຸນາສ້າງ ຫຼື ອະນຸມັດແຜນໃນເມນູຄຸ້ມຄອງໂຄຕ້າກ່ອນ",
                            "No approved sales plan quota found for this company/mineral/year. Create or approve a plan in Quota Management first.",
                            lang,
                          )}
                        </div>
                      )}
                    {selectedPlanQuota && (
                      <div className="mt-3 rounded-xl border border-[#bfdbfe] bg-[#eff6ff] p-3">
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                          <QuotaStat
                            label={t("ແຜນທັງໝົດ", "Plan quota", lang)}
                            value={selectedPlanQuota.planQuantity}
                            unit={selectedPlanQuota.unit}
                          />
                          <QuotaStat
                            label={t("ແຈ້ງແລ້ວ", "Declared", lang)}
                            value={selectedPlanQuota.declaredQuantity}
                            unit={selectedPlanQuota.unit}
                          />
                          <QuotaStat
                            label={t("ຄົງເຫຼືອ", "Remaining", lang)}
                            value={selectedPlanQuota.remainingQuantity}
                            unit={selectedPlanQuota.unit}
                          />
                          <QuotaStat
                            label={t("ຂໍຄັ້ງນີ້", "This request", lang)}
                            value={selectedPlanQuota.requestedQuantity}
                            unit={selectedPlanQuota.unit}
                          />
                          <QuotaStat
                            label={t(
                              "ຫຼັງຂໍຄັ້ງນີ້",
                              "After request",
                              lang,
                            )}
                            value={selectedPlanQuota.remainingAfterRequest}
                            unit={selectedPlanQuota.unit}
                            danger={selectedPlanQuota.exceedsRemaining}
                          />
                        </div>
                        {selectedPlanQuota.exceedsRemaining && (
                          <p className="mt-2 text-xs font-semibold text-[#dc2626]">
                            {t(
                              "ປະລິມານທີ່ຂໍເກີນຍອດຄົງເຫຼືອຂອງແຜນນີ້",
                              "Requested quantity exceeds this plan's remaining quota.",
                              lang,
                            )}
                          </p>
                        )}
                      </div>
                    )}
                  </Field>
                </div>
                <Field
                  label={t(
                    "ເລກທີໃບອະນຸຍາດຂຸດຄົ້ນ",
                    "Mining License Number",
                    lang,
                  )}
                >
                  <SearchableDropdown
                    value={miningLicenseId}
                    onChange={setMiningLicenseId}
                    options={licenseOptions}
                    placeholder={
                      licenseOptions.length === 0
                        ? t(
                            "ບໍ່ມີໃບອະນຸຍາດໃນລະບົບ",
                            "No license records available",
                            lang,
                          )
                        : t(
                            "-- ເລືອກໃບອະນຸຍາດ --",
                            "-- Select license --",
                            lang,
                          )
                    }
                  />
                </Field>
                <Field
                  label={t(
                    "ເລກທີໜັງສືສະເໜີຂອງບໍລິສັດ",
                    "Company Proposal Letter No.",
                    lang,
                  )}
                >
                  <input
                    className={inputCls}
                    value={proposalLetterNo}
                    onChange={(e) => setProposalLetterNo(e.target.value)}
                    placeholder="MOF-2026-0001"
                  />
                </Field>
                <div className="grid grid-cols-2 gap-3">
                  <Field
                    label={t(
                      "ໃບຮັບເງິນຄ່າພາກຫຼວງ — ເລກທີ",
                      "Royalty Receipt No.",
                      lang,
                    )}
                  >
                    <input
                      className={inputCls}
                      value={royaltyReceiptNo}
                      onChange={(e) => setRoyaltyReceiptNo(e.target.value)}
                      placeholder="RCPT-2026-0001"
                    />
                  </Field>
                  <Field label={t("ວັນທີ", "Date", lang)}>
                    <DatePickerField
                      value={royaltyReceiptDate}
                      onChange={setRoyaltyReceiptDate}
                      className={inputCls}
                      testId="field-royalty-receipt-date"
                    />
                  </Field>
                </div>
              </div>
            </FormSection>

            {/* §2 Mineral Product Details */}
            <FormSection
              tone="emerald"
              icon={PackageIcon}
              title={t(
                "ພາກທີ 2: ລາຍລະອຽດຜະລິດຕະພັນແຮ່ທາດ",
                "§2 Mineral Product Details",
                lang,
              )}
              subtitle={t(
                "ປະເພດແຮ່, ຄຸນະພາບ, ປະລິມານ ແລະ ວິທີຂົນສົ່ງ",
                "Mineral type, grade, quantity and transport mode",
                lang,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field
                  label={t(
                    "ຊື່ຜະລິດຕະພັນແຮ່ທາດ",
                    "Mineral Product Name",
                    lang,
                  )}
                  required
                >
                  <SearchableDropdown
                    value={mineralType}
                    onChange={setMineralType}
                    options={mineralOptions}
                    placeholder={t(
                      "-- ເລືອກປະເພດແຮ່ --",
                      "-- Select mineral --",
                      lang,
                    )}
                  />
                  {mineralType && (
                    <MineralIconLabel
                      mineral={mineralType}
                      records={mineralIconRecords}
                      className="mt-2 text-xs text-[#475569] dark:text-[#cbd5e1] font-['Noto_Sans_Lao','Inter',sans-serif]"
                      badgeClassName="size-6 rounded-lg"
                    />
                  )}
                </Field>
                <Field
                  label={t("ຊື່ພາສາອັງກິດ", "English Name", lang)}
                  hint={t("ດຶງອັດຕະໂນມັດ", "Auto-filled", lang)}
                >
                  <input
                    className={readOnlyCls}
                    value={mineralRefInfo?.en || ""}
                    readOnly
                    placeholder="—"
                  />
                </Field>
                <Field
                  label={t("ລະຫັດ HS Code", "HS Code", lang)}
                  hint={t("ດຶງອັດຕະໂນມັດ", "Auto-filled", lang)}
                >
                  <input
                    className={readOnlyCls}
                    value={mineralRefInfo?.hsCode || ""}
                    readOnly
                    placeholder="—"
                  />
                </Field>
                <Field
                  label={t("ປະເພດຜະລິດຕະພັນ", "Product Form", lang)}
                  hint={t(
                    "ແຮ່ກ້ອນ / ແຮ່ບົດ / ແຮ່ເຂັ້ມ ...",
                    "Lump / Fines / Concentrate ...",
                    lang,
                  )}
                >
                  <SearchableDropdown
                    value={productType}
                    onChange={setProductType}
                    options={PRODUCT_TYPE_OPTIONS.map((o) => ({
                      value: o.value,
                      label: isLo ? o.labelLo : o.labelEn,
                    }))}
                    placeholder={t(
                      "-- ເລືອກປະເພດ --",
                      "-- Select type --",
                      lang,
                    )}
                  />
                </Field>
                <Field
                  label={t("ຄຸນະພາບສະເລ່ຍ (Grade)", "Average Grade", lang)}
                  hint={t(
                    "ຕົວຢ່າງ: Fe@56.04%",
                    "Example: Fe@56.04%",
                    lang,
                  )}
                >
                  <input
                    className={inputCls}
                    value={grade}
                    onChange={(e) => setGrade(e.target.value)}
                    placeholder="Fe@56.04%"
                  />
                </Field>
                <Field label={t("ຂະໜາດ", "Size", lang)}>
                  <input
                    className={inputCls}
                    value={size}
                    onChange={(e) => setSize(e.target.value)}
                    placeholder="0 — 10 mm"
                  />
                </Field>
                <div className="grid grid-cols-[1fr_140px] gap-3">
                  <Field
                    label={t("ປະລິມານ / ນ້ຳໜັກ", "Quantity / Weight", lang)}
                    required
                  >
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className={numericInputCls}
                      value={volume}
                      onChange={(e) => setVolume(e.target.value)}
                      placeholder="0.00"
                    />
                  </Field>
                  <Field label={t("ໜ່ວຍ", "Unit", lang)}>
                    <SearchableDropdown
                      value={unit}
                      onChange={setUnit}
                      options={UNIT_OPTIONS.map((u) => ({
                        value: u.value,
                        label: isLo ? u.labelLo : u.labelEn,
                      }))}
                    />
                  </Field>
                </div>
                <Field
                  label={t("ສິນຄ້າສົ່ງດ້ວຍ", "Transport Mode", lang)}
                >
                  <SearchableDropdown
                    value={transportMode}
                    onChange={setTransportMode}
                    options={TRANSPORT_MODE_OPTIONS.map((o) => ({
                      value: o.value,
                      label: isLo ? o.labelLo : o.labelEn,
                    }))}
                    placeholder={t("-- ເລືອກ --", "-- Select --", lang)}
                  />
                </Field>
                <Field
                  label={t(
                    "ລາຄາຕໍ່ໜ່ວຍ (LAK)",
                    "Unit Price (LAK)",
                    lang,
                  )}
                >
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    className={numericInputCls}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    placeholder="0"
                  />
                </Field>
              </div>
              <div className="mt-4 px-4 py-3 rounded-xl bg-[#eef2ff] border border-[#c7d2fe] dark:border-[#312e5f] flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-[#3730a3]">
                  {t("ມູນຄ່າລວມໂດຍປະມານ", "Estimated total value", lang)}
                </span>
                <span className="text-base font-bold text-[#4f46e5] tabular-nums">
                  {totalValue.toLocaleString("en-US", {
                    maximumFractionDigits: 2,
                  })}{" "}
                  <span className="text-xs font-medium">LAK</span>
                </span>
              </div>
            </FormSection>

            {/* §3 Logistics & Export */}
            <FormSection
              tone="amber"
              icon={TruckIcon}
              title={t(
                "ພາກທີ 3: ຂໍ້ມູນການຂົນສົ່ງ ແລະ ການສົ່ງອອກ",
                "§3 Logistics & Export",
                lang,
              )}
              subtitle={t(
                "ເສັ້ນທາງ, ດ່ານສົ່ງອອກ, ສັນຍາ ແລະ ຜູ້ຮັບຊື້ຕ່າງປະເທດ",
                "Route, customs office, contract and foreign buyer",
                lang,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field
                  label={t(
                    "ເສັ້ນທາງການຂົນສົ່ງ — ຈາກ",
                    "Route — From",
                    lang,
                  )}
                  hint={t(
                    "ຕົວຢ່າງ: ບໍ່ແຮ່ ບ້ານນາໂພ",
                    "Example: Naphor Mine Site",
                    lang,
                  )}
                >
                  <input
                    className={inputCls}
                    value={routeFrom}
                    onChange={(e) => setRouteFrom(e.target.value)}
                    placeholder={t(
                      "ເຂດຜະລິດ / ບໍ່ແຮ່",
                      "Production area / mine site",
                      lang,
                    )}
                  />
                </Field>
                <Field label={t("ດ່ານສົ່ງອອກ", "Customs Office", lang)}>
                  <SearchableDropdown
                    value={customsOffice}
                    onChange={setCustomsOffice}
                    options={
                      checkpointOptions.length > 0
                        ? checkpointOptions
                        : [
                            {
                              value: "thanaleng",
                              label: t(
                                "ດ່ານສາກົນ ທ່ານາແລ້ງ",
                                "Thanaleng Border",
                                lang,
                              ),
                            },
                            {
                              value: "boten",
                              label: t(
                                "ດ່ານສາກົນ ບໍ່ເຕ້ນ",
                                "Boten Border",
                                lang,
                              ),
                            },
                            {
                              value: "dansavanh",
                              label: t(
                                "ດ່ານສາກົນ ແດນສະຫວັນ",
                                "Dansavanh Border",
                                lang,
                              ),
                            },
                          ]
                    }
                    placeholder={t(
                      "-- ເລືອກດ່ານ --",
                      "-- Select office --",
                      lang,
                    )}
                  />
                </Field>
                <Field label={t("ແຂວງ", "Province", lang)}>
                  <SearchableDropdown
                    value={province}
                    onChange={setProvince}
                    options={LAO_PROVINCE_OPTIONS.map((p) => ({
                      value: p.value,
                      label: isLo ? p.labelLo : p.labelEn,
                    }))}
                    placeholder={t(
                      "-- ເລືອກແຂວງ --",
                      "-- Select province --",
                      lang,
                    )}
                  />
                </Field>
                <Field
                  label={t(
                    "ປະເທດປາຍທາງ",
                    "Destination Country",
                    lang,
                  )}
                >
                  <MasterRefSelect
                    endpoint="/api/master-data/countries"
                    value={destinationCountry}
                    onChange={setDestinationCountry}
                    lang={isLo ? "lo" : "en"}
                    placeholder={t(
                      "-- ເລືອກປະເທດ --",
                      "-- Select country --",
                      lang,
                    )}
                  />
                </Field>
                <div className="grid grid-cols-[1fr_180px] gap-3">
                  <Field
                    label={t(
                      "ສັນຍາຊື້-ຂາຍ — ເລກທີ",
                      "Sales Contract No.",
                      lang,
                    )}
                  >
                    <input
                      className={inputCls}
                      value={contractNo}
                      onChange={(e) => setContractNo(e.target.value)}
                      placeholder="CTR-2026-0001"
                    />
                  </Field>
                  <Field label={t("ວັນທີສັນຍາ", "Contract Date", lang)}>
                    <DatePickerField
                      value={contractDate}
                      onChange={setContractDate}
                      className={inputCls}
                      testId="field-contract-date"
                    />
                  </Field>
                </div>
                <Field
                  label={t(
                    "ຜູ້ຮັບຊື້ (Buyer)",
                    "Buyer Company",
                    lang,
                  )}
                  hint={t(
                    "ເລືອກຈາກລາຍການບໍລິສັດ (/company-management) — ພິມຊື່ໂດຍກົງໄດ້ສຳລັບຜູ້ຊື້ຕ່າງປະເທດທີ່ບໍ່ໄດ້ບັນທຶກໄວ້",
                    "Pick from the company registry — typing free text is still allowed for foreign buyers not yet on file",
                    lang,
                  )}
                >
                  <CompanyPicker
                    value={buyerName}
                    onChange={(value) => setBuyerName(value)}
                    placeholder={t(
                      "ບໍລິສັດ / ບຸກຄົນຕ່າງປະເທດ",
                      "Foreign company / person",
                      lang,
                    )}
                    valueField="nameLao"
                    lang={lang}
                    data-testid="picker-buyer"
                  />
                </Field>
              </div>
            </FormSection>

            {/* §4 Attachments */}
            <FormSection
              tone="violet"
              icon={PaperclipIcon}
              title={t(
                "ພາກທີ 4: ເອກະສານແນບ",
                "§4 Attachments",
                lang,
              )}
              subtitle={t(
                "ອັບໂຫຼດສັນຍາ ແລະ ໃບແຈ້ງເກັບເງິນພັນທະເປັນໄຟລ໌ PDF",
                "Upload contract and royalty receipt as PDF files",
                lang,
              )}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <FileDropzone
                  label={t(
                    "ສັນຍາຊື້-ຂາຍ (PDF)",
                    "Sales Contract (PDF)",
                    lang,
                  )}
                  file={contractFile}
                  onFile={setContractFile}
                  lang={lang}
                />
                <FileDropzone
                  label={t(
                    "ໃບແຈ້ງເກັບເງິນພັນທະ (PDF)",
                    "Royalty Receipt (PDF)",
                    lang,
                  )}
                  file={receiptFile}
                  onFile={setReceiptFile}
                  lang={lang}
                />
              </div>
              <p className="mt-3 text-[11px] text-[#94a3b8]">
                {t(
                  "ໝາຍເຫດ: ການອັບໂຫຼດໄຟລ໌ຈິງຈະເຮັດໃນຂັ້ນຕອນຖັດໄປ — ຕອນນີ້ບັນທຶກພຽງຊື່ໄຟລ໌ກັບ payload.",
                  "Note: real file uploads will land in a follow-up — for now only the filename is captured in the payload.",
                  lang,
                )}
              </p>
            </FormSection>
          </div>

          {/* ── Right: approval workflow stepper (shared) ─────────────── */}
          <div className="w-full lg:w-[340px] shrink-0">
            <div className="lg:sticky lg:top-[180px]">
              <ApprovalWorkflowStepper
                module="sales_declaration"
                currentStepIndex={0}
                lo={isLo}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function QuotaStat({
  label,
  value,
  unit,
  danger,
}: {
  label: string;
  value: number;
  unit: string;
  danger?: boolean;
}) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase text-[#64748b]">
        {label}
      </p>
      <p
        className={`mt-1 text-sm font-bold tabular-nums ${
          danger ? "text-[#dc2626]" : "text-[#1d4ed8]"
        }`}
      >
        {value.toLocaleString("en-US", { maximumFractionDigits: 2 })}
        <span className="ml-1 text-[10px] font-semibold text-[#64748b]">
          {unit}
        </span>
      </p>
    </div>
  );
}

/* ─── Form section card ──────────────────────────────────────────── */

interface FormSectionProps {
  icon: any;
  title: string;
  subtitle?: string;
  tone?: "indigo" | "emerald" | "amber" | "violet";
  children: React.ReactNode;
}

const SECTION_TONES: Record<
  NonNullable<FormSectionProps["tone"]>,
  { bg: string; border: string; icon: string }
> = {
  indigo: {
    bg: "bg-[#eef2ff]",
    border: "border-[#deddff]",
    icon: "text-[#4f46e5]",
  },
  emerald: {
    bg: "bg-[#ecfdf5]",
    border: "border-[#a7f3d0]",
    icon: "text-[#059669]",
  },
  amber: {
    bg: "bg-[#fffbeb]",
    border: "border-[#fde68a]",
    icon: "text-[#d97706]",
  },
  violet: {
    bg: "bg-[#f5f3ff]",
    border: "border-[#ddd6fe]",
    icon: "text-[#7c3aed]",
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

/* ─── File drop zone (PDF only) ──────────────────────────────────── */

function FileDropzone({
  label,
  file,
  onFile,
  lang,
}: {
  label: string;
  file: File | null;
  onFile: (f: File | null) => void;
  lang: Lang;
}) {
  const ref = useRef<HTMLInputElement | null>(null);
  return (
    <div>
      <label className="text-xs font-semibold text-[#64748b] mb-1 block">
        {label}
      </label>
      {file ? (
        <div className="rounded-xl border border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] px-3 py-3 flex items-center gap-3">
          <div className="size-9 rounded-lg bg-white dark:bg-[#1a1d2e] border border-[#c7d2fe] dark:border-[#312e5f] flex items-center justify-center shrink-0">
            <FileTextIcon className="size-4 text-[#4f46e5]" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-[#1e293b] dark:text-white truncate">
              {file.name}
            </p>
            <p className="text-[10px] text-[#64748b]">
              {(file.size / 1024).toFixed(1)} KB
            </p>
          </div>
          <button
            type="button"
            onClick={() => onFile(null)}
            className="size-7 rounded-lg text-[#64748b] hover:bg-white dark:bg-[#1a1d2e] hover:text-[#dc2626] flex items-center justify-center"
            aria-label="Remove file"
          >
            <XIcon className="size-4" />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => ref.current?.click()}
          className="w-full rounded-xl border-2 border-dashed border-[#cbd5e1] hover:border-[#4f46e5] hover:bg-[#f8faff] px-3 py-6 flex flex-col items-center justify-center gap-1.5 transition-colors"
        >
          <UploadCloudIcon className="size-5 text-[#94a3b8]" />
          <span className="text-xs font-semibold text-[#475569]">
            {t("ກົດເພື່ອອັບໂຫຼດ PDF", "Click to upload PDF", lang)}
          </span>
          <span className="text-[10px] text-[#94a3b8]">
            {t("ສູງສຸດ 30 MB", "Max 30 MB", lang)}
          </span>
        </button>
      )}
      <input
        ref={ref}
        type="file"
        accept="application/pdf"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.currentTarget.value = "";
        }}
      />
    </div>
  );
}
