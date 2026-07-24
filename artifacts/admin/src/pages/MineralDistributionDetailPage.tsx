import { useLanguage } from "@/lib/useLanguage";
import { Link, useParams } from "wouter";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeftIcon,
  FileTextIcon,
  Building2Icon,
  PackageIcon,
  TruckIcon,
  RadioIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  PrinterIcon,
  DownloadIcon,
  MapPinIcon,
  CalendarIcon,
  ScaleIcon,
  GlobeIcon,
} from "lucide-react";

type Lang = "lo" | "en";
const tr = (e: { lo: string; en: string }, l: Lang) => e[l];

// ─── Shared distribution data ────────────────────────────────────────────────
const distributionData = [
  {
    id: "SL001/DQ",
    company: "ບໍລິສັດ ໄທເຮີ ກຳນ່ວນ ຈຳກັດ (ໂຄງການທີ່ເຈດ)",
    companyEn: "Thai Her Kam Nuon Co., Ltd",
    mineral: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron ore",
    productType: "ແຮ່ເຫຼັກຜະລິດຕະພັນບົດ",
    productTypeEn: "Iron ore crushed",
    hsCode: "26.01",
    specification: "Fe@56.04%",
    size: "≤ 15 Cm",
    quantity: 20000,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ຈີນ",
    destinationEn: "China",
    buyer: "ບໍລິສັດ Fangchenggang dodge trading co. LTD",
    borderGate: "ກຳມ່ວນ",
    exitPoint: "ດ່ານກັນຕະບາກ-ທາແຂກ",
    date: "2023-12-29",
    status: "completed",
    value: 1420000,
    type: "export",
    transportRef: "SL001/DQ",
    truckPlate: "ລລ ຂວງນານ",
    province: "ນະຄອນຫຼວງ, ເມືອງນະຄະນາ, ແຂວງກັນຕະນະ",
    approvalStatus: "approved" as const,
    approvalDate: "2023-12-20",
    approvedBy: "ທ່ານ ສົມພອນ",
    approvalNote: "",
    paymentStatus: "paid" as const,
    paymentDate: "2024-01-05",
    paidAmount: 1420000,
  },
  {
    id: "SL002/VT",
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    companyEn: "Lao Gone Co., Ltd",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    productType: "ທອງແດງຫົວແຮ່",
    productTypeEn: "Copper ore concentrate",
    hsCode: "26.03",
    specification: "Cu@28.5%",
    size: "≤ 5 Cm",
    quantity: 5000,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ຫວຽດນາມ",
    destinationEn: "Vietnam",
    buyer: "Vietnam Minerals Trading JSC",
    borderGate: "ສະຫວັນນະເຂດ",
    exitPoint: "ດ່ານລາວບາວ",
    date: "2024-01-15",
    status: "approved",
    value: 3250000,
    type: "export",
    transportRef: "SL002/VT",
    truckPlate: "ສຂ 4521",
    province: "ແຂວງສະຫວັນນະເຂດ",
    approvalStatus: "approved" as const,
    approvalDate: "2024-01-10",
    approvedBy: "ທ່ານ ບຸນມີ",
    approvalNote: "",
    paymentStatus: "partial" as const,
    paymentDate: "2024-01-20",
    paidAmount: 1625000,
  },
  {
    id: "SL003/LP",
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phoubia Mining Co., Ltd",
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    productType: "ທອງຄຳແທ່ງ",
    productTypeEn: "Gold bar",
    hsCode: "71.08",
    specification: "Au@99.5%",
    size: "-",
    quantity: 850,
    unit: "ກິໂລ",
    unitEn: "KG",
    destination: "ສວິດເຊີແລນ",
    destinationEn: "Switzerland",
    buyer: "MKS PAMP SA",
    borderGate: "ນະຄອນຫຼວງ",
    exitPoint: "ສະໜາມບິນວັດໄຕ",
    date: "2024-02-08",
    status: "completed",
    value: 52700000,
    type: "export",
    transportRef: "SL003/LP",
    truckPlate: "ນວ 1234",
    province: "ແຂວງໄຊຍະບູລີ",
    approvalStatus: "approved" as const,
    approvalDate: "2024-02-01",
    approvedBy: "ທ່ານ ວິໄລ",
    approvalNote: "",
    paymentStatus: "paid" as const,
    paymentDate: "2024-02-15",
    paidAmount: 52700000,
  },
  {
    id: "SL004/KM",
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    companyEn: "Lao Mining Co., Ltd",
    mineral: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron ore",
    productType: "ແຮ່ເຫຼັກກ້ອນ",
    productTypeEn: "Iron ore lump",
    hsCode: "26.01",
    specification: "Fe@62.1%",
    size: "≤ 30 Cm",
    quantity: 35000,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ຈີນ",
    destinationEn: "China",
    buyer: "China Steel Group Ltd.",
    borderGate: "ຫຼວງນ້ຳທາ",
    exitPoint: "ດ່ານບໍ່ເຕັນ",
    date: "2024-01-20",
    status: "in-transit",
    value: 2980000,
    type: "export",
    transportRef: "SL004/KM",
    truckPlate: "ລນ 8877",
    province: "ແຂວງຫຼວງນ້ຳທາ",
    approvalStatus: "approved" as const,
    approvalDate: "2024-01-15",
    approvedBy: "ທ່ານ ສົມພອນ",
    approvalNote: "",
    paymentStatus: "unpaid" as const,
    paymentDate: "",
    paidAmount: 0,
  },
  {
    id: "SL005/VT",
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    companyEn: "Sino Lao Mining Co., Ltd",
    mineral: "ຖ່ານຫີນ",
    mineralEn: "Coal",
    productType: "ຖ່ານຫີນລິກໄນ",
    productTypeEn: "Lignite coal",
    hsCode: "27.02",
    specification: "CV 4,200 kcal",
    size: "≤ 50 mm",
    quantity: 15000,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ລາວ",
    destinationEn: "Laos",
    buyer: "ໂຮງງານ ໄຟຟ້າ ລາວ",
    borderGate: "-",
    exitPoint: "-",
    date: "2024-03-05",
    status: "completed",
    value: 1875000,
    type: "domestic",
    transportRef: "SL005/VT",
    truckPlate: "ນວ 5566",
    province: "ນະຄອນຫຼວງວຽງຈັນ",
    approvalStatus: "approved" as const,
    approvalDate: "2024-02-28",
    approvedBy: "ທ່ານ ບຸນມີ",
    approvalNote: "",
    paymentStatus: "paid" as const,
    paymentDate: "2024-03-10",
    paidAmount: 1875000,
  },
  {
    id: "SL006/XK",
    company: "ບໍລິສັດ ຊຽງຂວາງ ແຮ່ທາດ",
    companyEn: "Xieng Khouang Mining",
    mineral: "ບ໋ອກໄຊ",
    mineralEn: "Bauxite",
    productType: "ບ໋ອກໄຊດິບ",
    productTypeEn: "Raw bauxite",
    hsCode: "26.06",
    specification: "Al2O3@48%",
    size: "≤ 20 Cm",
    quantity: 28000,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ຈີນ",
    destinationEn: "China",
    buyer: "Chalco Trading Co., Ltd.",
    borderGate: "ຫຼວງນ້ຳທາ",
    exitPoint: "ດ່ານບໍ່ເຕັນ",
    date: "2024-02-22",
    status: "pending",
    value: 1680000,
    type: "export",
    transportRef: "SL006/XK",
    truckPlate: "ຊຂ 3344",
    province: "ແຂວງຊຽງຂວາງ",
    approvalStatus: "under-review" as const,
    approvalDate: "",
    approvedBy: "",
    approvalNote: "",
    paymentStatus: "unpaid" as const,
    paymentDate: "",
    paidAmount: 0,
  },
  {
    id: "SL007/AT",
    company: "ບໍລິສັດ ອັດທະປື ໄມນິ້ງ",
    companyEn: "Attapeu Mining Co., Ltd",
    mineral: "ໄທຕາເນຍ",
    mineralEn: "Titanium",
    productType: "ຜົງໄທຕາເນຍ",
    productTypeEn: "Titanium powder",
    hsCode: "26.14",
    specification: "TiO2@78%",
    size: "≤ 2 mm",
    quantity: 8500,
    unit: "ໂຕນ",
    unitEn: "Tons",
    destination: "ຍີ່ປຸ່ນ",
    destinationEn: "Japan",
    buyer: "Toho Titanium Co., Ltd.",
    borderGate: "ອັດທະປື",
    exitPoint: "ດ່ານວາງທາວ",
    date: "2024-03-18",
    status: "in-transit",
    value: 7225000,
    type: "export",
    transportRef: "SL007/AT",
    truckPlate: "ອປ 2211",
    province: "ແຂວງອັດທະປື",
    approvalStatus: "approved" as const,
    approvalDate: "2024-03-10",
    approvedBy: "ທ່ານ ຄຳດີ",
    approvalNote: "",
    paymentStatus: "unpaid" as const,
    paymentDate: "",
    paidAmount: 0,
  },
];

// ─── WIM Control Center mock data ────────────────────────────────────────────
const WIM_DATA: Record<string, { permitTons: number; wimTons: number; station: string; timestamp: string }> = {
  "SL001/DQ": { permitTons: 20000, wimTons: 20180, station: "WIM ທາງດ່ວນ ໜ.13 ກທ.82", timestamp: "2023-12-29 09:14:22" },
  "SL002/VT": { permitTons: 5000,  wimTons: 4870,  station: "WIM ທາງດ່ວນ ໜ.1 ກທ.14",  timestamp: "2024-01-15 14:32:07" },
  "SL003/LP": { permitTons: 850,   wimTons: 848,   station: "WIM ດ່ານສາກົນ ວັງເຕົ່າ",  timestamp: "2024-02-08 07:55:41" },
  "SL004/KM": { permitTons: 35000, wimTons: 35840, station: "WIM ທາງດ່ວນ ໜ.13 ກທ.82", timestamp: "2024-01-20 11:20:18" },
  "SL005/VT": { permitTons: 15000, wimTons: 14950, station: "WIM ທາງດ່ວນ ໜ.1 ກທ.14",  timestamp: "2024-03-05 08:44:59" },
  "SL006/XK": { permitTons: 28000, wimTons: 28310, station: "WIM ດ່ານສາກົນ ວັງເຕົ່າ",  timestamp: "2024-02-22 13:05:32" },
  "SL007/AT": { permitTons: 8500,  wimTons: 8493,  station: "WIM ທາງດ່ວນ ໜ.13 ກທ.82", timestamp: "2024-03-18 10:17:44" },
};

// ─── Status helpers ───────────────────────────────────────────────────────────
function statusMeta(s: string, lo: boolean) {
  const m: Record<string, { lo: string; en: string; cls: string }> = {
    completed:  { lo: "ສຳເລັດ",         en: "Completed",  cls: "bg-[#dcfce7] text-[#16a34a]" },
    approved:   { lo: "ອະນຸມັດແລ້ວ",     en: "Approved",   cls: "bg-[#dbeafe] text-[#1d4ed8]" },
    "in-transit": { lo: "ກຳລັງຂົນສົ່ງ", en: "In Transit", cls: "bg-[#fef3c7] text-[#d97706]" },
    pending:    { lo: "ລໍຖ້າ",           en: "Pending",    cls: "bg-[#f3f4f6] text-[#6b7280]" },
    rejected:   { lo: "ປະຕິເສດ",         en: "Rejected",   cls: "bg-[#fee2e2] text-[#dc2626]" },
  };
  const d = m[s] || { lo: s, en: s, cls: "bg-gray-100 text-gray-600" };
  return { label: lo ? d.lo : d.en, cls: d.cls };
}

function approvalMeta(s: string, lo: boolean) {
  const m: Record<string, { lo: string; en: string; cls: string }> = {
    approved:     { lo: "ອະນຸມັດແລ້ວ",      en: "Approved",      cls: "bg-[#dcfce7] text-[#16a34a]" },
    "under-review": { lo: "ກຳລັງພິຈາລະນາ",  en: "Under Review",  cls: "bg-[#fef3c7] text-[#d97706]" },
    submitted:    { lo: "ສົ່ງແລ້ວ",           en: "Submitted",     cls: "bg-[#dbeafe] text-[#1d4ed8]" },
    rejected:     { lo: "ປະຕິເສດ",            en: "Rejected",      cls: "bg-[#fee2e2] text-[#dc2626]" },
    draft:        { lo: "ຮ່າງ",               en: "Draft",         cls: "bg-[#f3f4f6] text-[#6b7280]" },
  };
  const d = m[s] || { lo: s, en: s, cls: "bg-gray-100 text-gray-600" };
  return { label: lo ? d.lo : d.en, cls: d.cls };
}

function paymentMeta(s: string, lo: boolean) {
  const m: Record<string, { lo: string; en: string; cls: string }> = {
    paid:    { lo: "ຊຳລະແລ້ວ",      en: "Paid",    cls: "bg-[#dcfce7] text-[#16a34a]" },
    partial: { lo: "ຊຳລະບາງສ່ວນ",   en: "Partial", cls: "bg-[#fef3c7] text-[#d97706]" },
    unpaid:  { lo: "ຍັງບໍ່ຊຳລະ",    en: "Unpaid",  cls: "bg-[#fee2e2] text-[#dc2626]" },
    overdue: { lo: "ເກີນກຳນົດ",     en: "Overdue", cls: "bg-[#fef2f2] text-[#7f1d1d]" },
  };
  const d = m[s] || { lo: s, en: s, cls: "bg-gray-100 text-gray-600" };
  return { label: lo ? d.lo : d.en, cls: d.cls };
}

function Field({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <p className="text-[11px] text-[#94a3b8] mb-0.5">{label}</p>
      <p className="text-sm text-[#202020] dark:text-[#f1f5f9] font-medium">{value}</p>
      {sub && <p className="text-[11px] text-[#94a3b8] mt-0.5">{sub}</p>}
    </div>
  );
}

export default function MineralDistributionDetailPage() {
  const { language } = useLanguage();
  const lo = language === "lo";
  const lang = language as Lang;
  const params = useParams<{ id: string }>();
  const rawId = decodeURIComponent(params.id || "");
  const row = distributionData.find((d) => d.id === rawId);

  if (!row) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <FileTextIcon className="w-12 h-12 text-[#94a3b8]" />
        <p className="text-[#64748b] text-sm">{lo ? "ບໍ່ພົບຂໍ້ມູນລາຍການ" : "Record not found"}</p>
        <Link to="/mineral-distribution">
          <button className="flex items-center gap-2 text-sm text-[#4f46e5] font-semibold hover:underline">
            <ArrowLeftIcon className="w-4 h-4" />
            {lo ? "ກັບຄືນ" : "Go back"}
          </button>
        </Link>
      </div>
    );
  }

  const sm = statusMeta(row.status, lo);
  const am = approvalMeta(row.approvalStatus, lo);
  const pm = paymentMeta(row.paymentStatus, lo);

  const wim = WIM_DATA[row.id];
  const wimDiff = wim ? wim.wimTons - wim.permitTons : 0;
  const wimPct = wim ? Math.abs(wimDiff / wim.permitTons) * 100 : 0;
  const wimOk = wimPct <= 3;

  return (
    <div className="flex flex-col min-h-screen bg-[#f7f9fc] dark:bg-[#0f1117] pt-[64px]">

      {/* ── Top Bar ── */}
      <div className="sticky top-[64px] z-20 bg-white dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2d3348]">
        <div className="px-4 sm:px-6 py-3 flex flex-col gap-2">
          <nav className="text-xs text-[#94a3b8] flex items-center gap-1 flex-wrap">
            <Link to="/mineral-distribution" className="hover:text-[#4f46e5] transition-colors">
              {lo ? "ການຈັດຈຳໜ່າຍແຮ່ທາດ" : "Mineral Distribution"}
            </Link>
            <span>&gt;</span>
            <span className="text-[#4f46e5] font-medium">{row.id}</span>
          </nav>

          <div className="flex flex-wrap items-center gap-3">
            <Link to="/mineral-distribution">
              <button className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] flex items-center justify-center hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors">
                <ArrowLeftIcon className="size-4" />
              </button>
            </Link>
            <div className="flex-1 min-w-0">
              <h1 className="font-bold text-[#202020] dark:text-white text-base sm:text-xl leading-tight">
                {lo ? "ລາຍລະອຽດການຈຳໜ່າຍ" : "Distribution Detail"} — {row.id}
              </h1>
            </div>
            <div className="flex items-center gap-2 ml-auto">
              <Badge className={`${sm.cls} text-xs font-semibold px-3 py-1 rounded-xl border-0`} data-testid="badge-status-top">
                {sm.label}
              </Badge>
              <button
                onClick={() => window.print()}
                className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] flex items-center justify-center hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors"
                title={lo ? "ພິມ" : "Print"}
              >
                <PrinterIcon className="size-4" />
              </button>
              <button
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-semibold transition-colors"
                title={lo ? "ດາວໂຫຼດ PDF" : "Download PDF"}
              >
                <DownloadIcon className="size-3.5" />
                {lo ? "PDF" : "PDF"}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Content ── */}
      <div className="flex flex-col gap-5 p-4 sm:p-6 max-w-5xl mx-auto w-full">

        {/* ── 1. Company Info Card ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-xl bg-[#eef2ff] flex items-center justify-center">
              <Building2Icon className="w-4 h-4 text-[#4f46e5]" />
            </div>
            <h2 className="font-bold text-[#202020] dark:text-white text-sm">
              {lo ? "ຂໍ້ມູນບໍລິສັດ" : "Company Information"}
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field
              label={lo ? "ບໍລິສັດ" : "Company"}
              value={row.company}
              sub={row.companyEn}
            />
            <Field
              label={lo ? "ຜູ້ຊື້ / ຜູ້ຮັບ" : "Buyer / Recipient"}
              value={row.buyer}
            />
            <Field
              label={lo ? "ປະເທດປາຍທາງ" : "Destination"}
              value={lo ? row.destination : row.destinationEn}
            />
            <Field
              label={lo ? "ລະຫັດເອກະສານ" : "Document ID"}
              value={row.id}
            />
            <Field
              label={lo ? "ປະເພດ" : "Type"}
              value={row.type === "export" ? (lo ? "ສົ່ງອອກ" : "Export") : (lo ? "ພາຍໃນ" : "Domestic")}
            />
            <div>
              <p className="text-[11px] text-[#94a3b8] mb-1">{lo ? "ສະຖານະການຊຳລະ" : "Payment"}</p>
              <Badge className={`${pm.cls} text-xs font-semibold px-2.5 py-0.5 rounded-lg border-0`}>{pm.label}</Badge>
            </div>
          </div>
          {/* Approval row */}
          <div className="border-t border-[#f1f5f9] dark:border-[#2d3348] mt-4 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <p className="text-[11px] text-[#94a3b8] mb-1">{lo ? "ສະຖານະການອະນຸມັດ" : "Approval Status"}</p>
              <Badge className={`${am.cls} text-xs font-semibold px-2.5 py-0.5 rounded-lg border-0`}>{am.label}</Badge>
            </div>
            {row.approvalDate && <Field label={lo ? "ວັນທີອະນຸມັດ" : "Approval Date"} value={row.approvalDate} />}
            {row.approvedBy && <Field label={lo ? "ຜູ້ອະນຸມັດ" : "Approved By"} value={row.approvedBy} />}
          </div>
        </div>

        {/* ── 2. Mineral & Product Info Card ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-xl bg-[#eef2ff] flex items-center justify-center">
              <PackageIcon className="w-4 h-4 text-[#4f46e5]" />
            </div>
            <h2 className="font-bold text-[#202020] dark:text-white text-sm">
              {lo ? "ຂໍ້ມູນແຮ່ທາດ ແລະ ຜະລິດຕະພັນ" : "Mineral & Product Info"}
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Field
              label={lo ? "ແຮ່ທາດ" : "Mineral"}
              value={lo ? row.mineral : row.mineralEn}
            />
            <Field
              label={lo ? "ປະເພດຜະລິດຕະພັນ" : "Product Type"}
              value={lo ? row.productType : row.productTypeEn}
            />
            <Field label="HS Code" value={row.hsCode} />
            <Field label={lo ? "ຄຸນນະພາບ / ສະເປັກ" : "Specification"} value={row.specification} />
            <Field label={lo ? "ຂະໜາດ" : "Size"} value={row.size} />
            <Field
              label={lo ? "ປະລິມານ" : "Quantity"}
              value={`${row.quantity.toLocaleString()} ${lo ? row.unit : row.unitEn}`}
            />
          </div>
          <div className="border-t border-[#f1f5f9] dark:border-[#2d3348] mt-4 pt-4 flex items-center justify-between bg-[#f8fafc] dark:bg-[#111827] rounded-xl px-4 py-3">
            <span className="text-sm font-medium text-[#64748b]">{lo ? "ມູນຄ່າລວມ" : "Total Value"}</span>
            <span className="text-xl font-black text-[#4f46e5]">${row.value.toLocaleString()}</span>
          </div>
        </div>

        {/* ── 3. Transport Info Card ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-xl bg-[#eef2ff] flex items-center justify-center">
              <TruckIcon className="w-4 h-4 text-[#4f46e5]" />
            </div>
            <h2 className="font-bold text-[#202020] dark:text-white text-sm">
              {lo ? "ຂໍ້ມູນການຂົນສົ່ງ" : "Transport Information"}
            </h2>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <Field label={lo ? "ເລກທີໃບອະນຸຍາດ" : "Transport Ref"} value={row.transportRef} />
            <Field label={lo ? "ທະບຽນລົດ" : "Truck Plate"} value={row.truckPlate} />
            <div className="flex items-start gap-1.5">
              <CalendarIcon className="w-3.5 h-3.5 text-[#94a3b8] mt-0.5 shrink-0" />
              <Field label={lo ? "ວັນທີ" : "Date"} value={row.date} />
            </div>
            <div className="flex items-start gap-1.5">
              <MapPinIcon className="w-3.5 h-3.5 text-[#94a3b8] mt-0.5 shrink-0" />
              <Field label={lo ? "ດ່ານ" : "Border Gate"} value={row.borderGate} />
            </div>
            <Field label={lo ? "ດ່ານທາງອອກ" : "Exit Point"} value={row.exitPoint} />
            <div className="flex items-start gap-1.5">
              <GlobeIcon className="w-3.5 h-3.5 text-[#94a3b8] mt-0.5 shrink-0" />
              <Field label={lo ? "ແຂວງ" : "Province"} value={row.province} />
            </div>
          </div>
        </div>

        {/* ── 4. WIM Control Center Data ── */}
        {wim && (
          <div className={`border rounded-2xl p-5 ${wimOk ? "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348]" : "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800"}`}>
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${wimOk ? "bg-emerald-100" : "bg-amber-100"}`}>
                  <RadioIcon className={`w-4 h-4 ${wimOk ? "text-emerald-600" : "text-amber-600"}`} />
                </div>
                <h2 className="font-bold text-[#202020] dark:text-white text-sm">
                  {lo ? "WIM Control Center — ຂໍ້ມູນນ້ຳໜັກ Real-time" : "WIM Control Center — Real-time Weight Data"}
                </h2>
              </div>
              <Badge className={`${wimOk ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"} text-xs font-bold px-3 py-1 rounded-xl border-0`} data-testid="badge-wim-result">
                {wimOk ? (lo ? "✓ ກວດສອບຜ່ານ" : "✓ Check Passed") : (lo ? "⚠ ຕ່າງກັນ > 3%" : "⚠ Variance > 3%")}
              </Badge>
            </div>
            <p className="text-xs text-[#94a3b8] mb-4 flex items-center gap-1.5">
              <ScaleIcon className="w-3.5 h-3.5" />
              {lo ? `ສະຖານີ WIM: ${wim.station}  ·  ເວລາ: ${wim.timestamp}` : `WIM Station: ${wim.station}  ·  Time: ${wim.timestamp}`}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  label: lo ? "ໃບອະນຸຍາດ (ໂຕນ)" : "Permit Qty (Tons)",
                  value: wim.permitTons.toLocaleString(),
                  color: "#4f46e5",
                  bg: "#eef2ff",
                  icon: <FileTextIcon className="w-4 h-4" />,
                },
                {
                  label: lo ? "WIM ຊັ່ງຕົວຈິງ (ໂຕນ)" : "WIM Actual (Tons)",
                  value: wim.wimTons.toLocaleString(),
                  color: wimOk ? "#059669" : "#d97706",
                  bg: wimOk ? "#dcfce7" : "#fef3c7",
                  icon: <ScaleIcon className="w-4 h-4" />,
                },
                {
                  label: lo ? "ຄວາມຕ່າງ" : "Variance",
                  value: `${wimDiff > 0 ? "+" : ""}${wimDiff.toLocaleString()} t (${wimPct.toFixed(2)}%)`,
                  color: wimOk ? "#059669" : "#d97706",
                  bg: wimOk ? "#dcfce7" : "#fef3c7",
                  icon: wimOk ? <CheckCircle2Icon className="w-4 h-4" /> : <AlertTriangleIcon className="w-4 h-4" />,
                },
              ].map((s) => (
                <div key={s.label} className="flex items-center gap-3 bg-[#f8fafc] dark:bg-[#111827] rounded-xl px-4 py-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: s.bg, color: s.color }}>
                    {s.icon}
                  </div>
                  <div>
                    <p className="text-xs text-[#94a3b8]">{s.label}</p>
                    <p className="text-base font-black" style={{ color: s.color }}>{s.value}</p>
                  </div>
                </div>
              ))}
            </div>

            {!wimOk && (
              <div className="mt-3 flex items-start gap-2 bg-amber-100 dark:bg-amber-900/30 rounded-xl px-3 py-2.5">
                <AlertTriangleIcon className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs text-amber-700 dark:text-amber-300 font-medium">
                  {lo
                    ? `AI ກວດພົບ: ນ້ຳໜັກຕ່າງກັນ ${wimPct.toFixed(2)}% ເກີນ 3% — ກະລຸນາກວດສອບໃບອະນຸຍາດ ຫຼື ຕິດຕໍ່ບໍລິສັດ.`
                    : `AI detected: ${wimPct.toFixed(2)}% variance exceeds 3% threshold — please verify permit or contact company.`}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ── 5. Movement Certificate Preview ── */}
        {/* Printable certificate — force a white surface + light color-scheme so
            it doesn't render dark when viewed/printed in the app's dark theme. */}
        <div
          className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          style={{ backgroundColor: "#ffffff", colorScheme: "light" }}
        >
          <div className="flex items-center justify-between px-5 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#eef2ff] flex items-center justify-center">
                <FileTextIcon className="w-4 h-4 text-[#4f46e5]" />
              </div>
              <h2 className="font-bold text-[#202020] dark:text-white text-sm">
                {lo ? "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍ (PDF Preview)" : "Movement Certificate (PDF Preview)"}
              </h2>
            </div>
            <button className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f1f5f9] hover:bg-[#e2e8f0] text-[#64748b] text-xs font-semibold transition-colors">
              <DownloadIcon className="size-3.5" />
              {lo ? "ດາວໂຫຼດ" : "Download"}
            </button>
          </div>

          {/* Certificate body */}
          <div
            className="p-6 sm:p-10 bg-white dark:bg-[#1a1d2e]"
            style={{ backgroundColor: "#ffffff", colorScheme: "light" }}
          >
            <div className="max-w-2xl mx-auto border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">

              {/* Certificate header */}
              <div className="bg-[#1e3a5f] px-6 py-5 text-white text-center">
                <p className="text-[11px] font-medium tracking-widest uppercase opacity-80 mb-1">
                  {lo ? "ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ" : "LAO PEOPLE'S DEMOCRATIC REPUBLIC"}
                </p>
                <h3 className="text-lg font-black tracking-wide">
                  {lo ? "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ" : "MINERAL MOVEMENT CERTIFICATE"}
                </h3>
                <p className="text-[11px] opacity-70 mt-1">
                  {lo ? "ກະຊວງ ພະລັງງານ ແລະ ບໍ່ແຮ່" : "Ministry of Energy and Mines"}
                </p>
              </div>

              {/* Certificate number bar */}
              <div className="bg-[#4f46e5] px-6 py-2 flex items-center justify-between">
                <span className="text-white text-xs font-medium opacity-80">
                  {lo ? "ເລກທີ" : "Doc. No."}
                </span>
                <span className="text-white text-base font-black tracking-widest">{row.id}</span>
                <span className="text-white text-xs font-medium opacity-80">{row.date}</span>
              </div>

              {/* Certificate fields */}
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4 text-sm">
                  {[
                    { k: lo ? "ບໍລິສັດ" : "Company", v: row.company },
                    { k: lo ? "ຜູ້ຊື້" : "Buyer", v: row.buyer },
                    { k: lo ? "ແຮ່ທາດ" : "Mineral", v: lo ? row.mineral : row.mineralEn },
                    { k: lo ? "ປະລິມານ" : "Quantity", v: `${row.quantity.toLocaleString()} ${lo ? row.unit : row.unitEn}` },
                    { k: lo ? "ທະບຽນລົດ" : "Truck Plate", v: row.truckPlate },
                    { k: lo ? "ເສັ້ນທາງ" : "Route", v: `${lo ? row.province : row.province} → ${lo ? row.destination : row.destinationEn}` },
                    { k: lo ? "ດ່ານທາງອອກ" : "Exit Point", v: row.exitPoint },
                    { k: lo ? "HS Code" : "HS Code", v: row.hsCode },
                  ].map((f) => (
                    <div key={f.k} className="flex flex-col gap-0.5">
                      <span className="text-[10px] text-[#94a3b8] uppercase tracking-wider">{f.k}</span>
                      <span className="text-xs font-semibold text-[#1e293b] dark:text-[#f1f5f9]">{f.v}</span>
                    </div>
                  ))}
                </div>

                <div className="border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4 flex items-center justify-between bg-[#f8fafc] dark:bg-[#111827]">
                  <div>
                    <p className="text-[10px] text-[#94a3b8] uppercase tracking-wider mb-0.5">{lo ? "ສະຖານະ" : "Status"}</p>
                    <Badge className={`${sm.cls} text-xs font-bold px-2.5 py-0.5 rounded-lg border-0`}>{sm.label}</Badge>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-[#94a3b8] uppercase tracking-wider mb-0.5">{lo ? "ມູນຄ່າລວມ" : "Total Value"}</p>
                    <span className="text-lg font-black text-[#4f46e5]">${row.value.toLocaleString()}</span>
                  </div>
                </div>

                {/* Signature row */}
                <div className="grid grid-cols-3 gap-4 pt-4 border-t border-[#f1f5f9] dark:border-[#2d3348]">
                  {[
                    { lo: "ຜູ້ຂົນສົ່ງ", en: "Transporter" },
                    { lo: "ເຈົ້າໜ້າທີ່ດ່ານ", en: "Checkpoint Officer" },
                    { lo: "ຜູ້ອະນຸມັດ", en: "Approver" },
                  ].map((s) => (
                    <div key={s.en} className="text-center">
                      <div className="h-12 border-b border-dashed border-[#94a3b8] mb-2" />
                      <p className="text-[10px] text-[#94a3b8]">{lo ? s.lo : s.en}</p>
                      {s.en === "Approver" && row.approvedBy && (
                        <p className="text-[10px] font-semibold text-[#1e293b] dark:text-[#f1f5f9] mt-0.5">{row.approvedBy}</p>
                      )}
                    </div>
                  ))}
                </div>

                <p className="text-[10px] text-[#94a3b8] text-center pt-2">
                  {lo
                    ? "ໃບຢັ້ງຢືນນີ້ໄດ້ຖືກຮັບຮອງໂດຍລະບົບ MTS (Mineral Tracking System) — ສ.ປ.ປ. ລາວ"
                    : "This certificate is authenticated by MTS (Mineral Tracking System) — Lao PDR"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
