import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { NumberInput } from "@/components/NumberInput";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  FileTextIcon,
  PlusIcon,
  SendIcon,
  CalendarIcon,
  PackageIcon,
  EyeIcon,
  EditIcon,
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  BarChart3Icon,
  TrendingUpIcon,
  PickaxeIcon,
  ChevronRightIcon,
  ChevronDownIcon,
  XIcon,
  CheckIcon,
  AlertCircleIcon,
  ArrowLeftIcon,
  SaveIcon,
  PencilIcon,
  TargetIcon,
  ActivityIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";

type Lang = "lo" | "en";
const t = (o: { lo: string; en: string }, l: Lang) => o[l];

const MONTHS_LO = [
  "ມ.ກ",
  "ກ.ພ",
  "ມ.ນ",
  "ເ.ນ",
  "ພ.ຈ",
  "ມິ.ຖ",
  "ກ.ລ",
  "ສ.ຫ",
  "ກ.ຍ",
  "ຕ.ລ",
  "ພ.ຈ",
  "ທ.ວ",
];
const MONTHS_EN = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

type PlanStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "approved"
  | "rejected";

interface MonthlyData {
  month: number;
  planned: number;
  actual: number | null;
}

interface MiningPlan {
  id: number;
  company: string;
  project: string;
  year: number;
  mineral: { lo: string; en: string };
  mineralId: string;
  totalPlanned: number;
  q1: number;
  q2: number;
  q3: number;
  q4: number;
  stockPlan: number;
  salesPlan: number;
  exportPlan: number;
  status: PlanStatus;
  submittedDate: string;
  approvedDate?: string;
  approvedBy?: string;
  rejectedReason?: string;
  monthly: MonthlyData[];
  notes?: string;
}

const INITIAL_PLANS: MiningPlan[] = [
  {
    id: 1,
    company: "ລາວ ໂກນ ຈຳກັດ",
    project: "ຫຼັກ 20",
    year: 2026,
    mineral: { lo: "ທອງຄຳ", en: "Gold" },
    mineralId: "gold",
    totalPlanned: 85000,
    q1: 20000,
    q2: 22000,
    q3: 23000,
    q4: 20000,
    stockPlan: 5000,
    salesPlan: 75000,
    exportPlan: 70000,
    status: "approved",
    submittedDate: "2025-11-15",
    approvedDate: "2025-12-01",
    approvedBy: "ທ່ານ ຄຳດີ ສີສຸລາດ",
    monthly: MONTHS_LO.map((_, i) => ({
      month: i + 1,
      planned: Math.round(85000 / 12),
      actual:
        i < 3 ? Math.round((85000 / 12) * (0.9 + Math.random() * 0.2)) : null,
    })),
  },
  {
    id: 2,
    company: "ພູເບ້ຍ ມາຍນິ້ງ",
    project: "ຫຼັກ 35",
    year: 2026,
    mineral: { lo: "ທອງແດງ", en: "Copper" },
    mineralId: "copper",
    totalPlanned: 120000,
    q1: 28000,
    q2: 32000,
    q3: 33000,
    q4: 27000,
    stockPlan: 8000,
    salesPlan: 108000,
    exportPlan: 100000,
    status: "approved",
    submittedDate: "2025-11-20",
    approvedDate: "2025-12-10",
    approvedBy: "ທ່ານ ຄຳດີ ສີສຸລາດ",
    monthly: MONTHS_LO.map((_, i) => ({
      month: i + 1,
      planned: Math.round(120000 / 12),
      actual:
        i < 3
          ? Math.round((120000 / 12) * (0.85 + Math.random() * 0.25))
          : null,
    })),
  },
  {
    id: 3,
    company: "ລ້ານຊ້າງ ມິເນີລາວ",
    project: "ຫຼັກ 12",
    year: 2026,
    mineral: { lo: "ແຮ່ເຫຼັກ", en: "Iron Ore" },
    mineralId: "iron",
    totalPlanned: 95000,
    q1: 23000,
    q2: 25000,
    q3: 24000,
    q4: 23000,
    stockPlan: 6000,
    salesPlan: 85000,
    exportPlan: 78000,
    status: "under_review",
    submittedDate: "2026-01-05",
    monthly: MONTHS_LO.map((_, i) => ({
      month: i + 1,
      planned: Math.round(95000 / 12),
      actual: null,
    })),
  },
  {
    id: 4,
    company: "AIDC ເທັກໂນໂລຢີ",
    project: "ຫຼັກ 8",
    year: 2026,
    mineral: { lo: "ຖ່ານຫີນ", en: "Coal" },
    mineralId: "coal",
    totalPlanned: 65000,
    q1: 15000,
    q2: 17000,
    q3: 18000,
    q4: 15000,
    stockPlan: 4000,
    salesPlan: 58000,
    exportPlan: 52000,
    status: "submitted",
    submittedDate: "2026-01-10",
    monthly: MONTHS_LO.map((_, i) => ({
      month: i + 1,
      planned: Math.round(65000 / 12),
      actual: null,
    })),
  },
  {
    id: 5,
    company: "ຊີໂນ ລາວ ມາຍນິ້ງ",
    project: "ຫຼັກ 15",
    year: 2026,
    mineral: { lo: "ສັງກະສີ", en: "Zinc" },
    mineralId: "zinc",
    totalPlanned: 70000,
    q1: 16000,
    q2: 19000,
    q3: 19000,
    q4: 16000,
    stockPlan: 5000,
    salesPlan: 62000,
    exportPlan: 57000,
    status: "approved",
    submittedDate: "2025-12-01",
    approvedDate: "2025-12-20",
    approvedBy: "ທ່ານ ສົມຈິດ ພົງສາລີ",
    monthly: MONTHS_LO.map((_, i) => ({
      month: i + 1,
      planned: Math.round(70000 / 12),
      actual:
        i < 3 ? Math.round((70000 / 12) * (0.88 + Math.random() * 0.22)) : null,
    })),
  },
  {
    id: 6,
    company: "ລາວ ໂກນ ຈຳກັດ",
    project: "ຫຼັກ 20",
    year: 2026,
    mineral: { lo: "ທອງແດງ", en: "Copper" },
    mineralId: "copper",
    totalPlanned: 35000,
    q1: 8000,
    q2: 9000,
    q3: 10000,
    q4: 8000,
    stockPlan: 2000,
    salesPlan: 31000,
    exportPlan: 28000,
    status: "draft",
    submittedDate: "-",
    monthly: MONTHS_LO.map((_, i) => ({
      month: i + 1,
      planned: Math.round(35000 / 12),
      actual: null,
    })),
  },
  {
    id: 7,
    company: "ວຽງຈັນ ມາຍນິ້ງ",
    project: "ຫຼັກ 5",
    year: 2026,
    mineral: { lo: "ດີບຸກ", en: "Tin" },
    mineralId: "tin",
    totalPlanned: 28000,
    q1: 6500,
    q2: 7500,
    q3: 7500,
    q4: 6500,
    stockPlan: 1500,
    salesPlan: 25000,
    exportPlan: 22000,
    status: "rejected",
    submittedDate: "2025-12-15",
    rejectedReason:
      "ເອກະສານບໍ່ຄົບຖ້ວນ — ຕ້ອງສົ່ງແຜນທີ່ບໍ່ແຮ່ ແລະ ລາຍງານ EIA ໃໝ່",
    monthly: MONTHS_LO.map((_, i) => ({
      month: i + 1,
      planned: Math.round(28000 / 12),
      actual: null,
    })),
  },
];

const COMPANIES = [
  "ລາວ ໂກນ ຈຳກັດ",
  "ພູເບ້ຍ ມາຍນິ້ງ",
  "ລ້ານຊ້າງ ມິເນີລາວ",
  "AIDC ເທັກໂນໂລຢີ",
  "ຊີໂນ ລາວ ມາຍນິ້ງ",
  "ວຽງຈັນ ມາຍນິ້ງ",
];
const PROJECTS = [
  "ຫຼັກ 5",
  "ຫຼັກ 8",
  "ຫຼັກ 12",
  "ຫຼັກ 15",
  "ຫຼັກ 20",
  "ຫຼັກ 35",
];
const MINERALS = [
  { id: "gold", lo: "ທອງຄຳ", en: "Gold" },
  { id: "copper", lo: "ທອງແດງ", en: "Copper" },
  { id: "iron", lo: "ແຮ່ເຫຼັກ", en: "Iron Ore" },
  { id: "coal", lo: "ຖ່ານຫີນ", en: "Coal" },
  { id: "zinc", lo: "ສັງກະສີ", en: "Zinc" },
  { id: "tin", lo: "ດີບຸກ", en: "Tin" },
];

const STATUS_CFG: Record<
  PlanStatus,
  { lo: string; en: string; cls: string; icon: React.ElementType; dot: string }
> = {
  draft: {
    lo: "ຮ່າງ",
    en: "Draft",
    cls: "bg-[#f1f5f9] text-[#64748b]",
    icon: EditIcon,
    dot: "bg-[#94a3b8]",
  },
  submitted: {
    lo: "ສົ່ງແລ້ວ",
    en: "Submitted",
    cls: "bg-[#eff6ff] text-[#2563eb]",
    icon: SendIcon,
    dot: "bg-[#2563eb]",
  },
  under_review: {
    lo: "ກຳລັງພິຈາລະນາ",
    en: "Under Review",
    cls: "bg-[#fffbeb] text-[#d97706]",
    icon: ClockIcon,
    dot: "bg-[#f59e0b]",
  },
  approved: {
    lo: "ອະນຸມັດ",
    en: "Approved",
    cls: "bg-[#f0fdf4] text-[#16a34a]",
    icon: CheckCircleIcon,
    dot: "bg-[#16a34a]",
  },
  rejected: {
    lo: "ປະຕິເສດ",
    en: "Rejected",
    cls: "bg-[#fef2f2] text-[#dc2626]",
    icon: XCircleIcon,
    dot: "bg-[#dc2626]",
  },
};

const WORKFLOW: { status: PlanStatus; lo: string; en: string }[] = [
  { status: "draft", lo: "ຮ່າງ", en: "Draft" },
  { status: "submitted", lo: "ສົ່ງແລ້ວ", en: "Submitted" },
  { status: "under_review", lo: "ພິຈາລະນາ", en: "Under Review" },
  { status: "approved", lo: "ອະນຸມັດ", en: "Approved" },
];

function WorkflowBar({ status, lang }: { status: PlanStatus; lang: Lang }) {
  const activeIdx =
    status === "rejected" ? 1 : WORKFLOW.findIndex((w) => w.status === status);
  return (
    <div className="flex items-center gap-0 w-full">
      {WORKFLOW.map((step, idx) => {
        const done = idx <= activeIdx && status !== "rejected";
        const current = idx === activeIdx && status !== "rejected";
        const rejected = status === "rejected" && idx === 1;
        return (
          <div key={step.status} className="flex items-center flex-1 min-w-0">
            <div className="flex flex-col items-center gap-1 flex-shrink-0">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-all ${
                  rejected
                    ? "bg-[#fef2f2] border-[#dc2626] text-[#dc2626]"
                    : done
                      ? "bg-[#4f46e5] border-[#4f46e5] text-white"
                      : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#94a3b8]"
                }`}
              >
                {rejected ? (
                  <XIcon className="w-3 h-3" />
                ) : done ? (
                  <CheckIcon className="w-3.5 h-3.5" />
                ) : (
                  <span>{idx + 1}</span>
                )}
              </div>
              <span
                className={`text-[10px] font-medium whitespace-nowrap ${done ? "text-[#4f46e5]" : rejected ? "text-[#dc2626]" : "text-[#94a3b8]"}`}
              >
                {lang === "lo" ? step.lo : step.en}
              </span>
            </div>
            {idx < WORKFLOW.length - 1 && (
              <div
                className={`flex-1 h-0.5 mx-1 ${idx < activeIdx && status !== "rejected" ? "bg-[#4f46e5]" : "bg-[#e2e8f0]"}`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function PlanDetailModal({
  plan,
  onClose,
  onUpdate,
  lang,
}: {
  plan: MiningPlan;
  onClose: () => void;
  onUpdate: (id: number, monthly: MonthlyData[]) => void;
  lang: Lang;
}) {
  const [activeTab, setActiveTab] = useState<"info" | "monthly" | "approval">(
    "info",
  );
  const [editMonthly, setEditMonthly] = useState<MonthlyData[]>(
    plan.monthly.map((m) => ({ ...m })),
  );
  const [editIdx, setEditIdx] = useState<number | null>(null);
  const [editVal, setEditVal] = useState("");

  const totalActual = editMonthly.reduce((s, m) => s + (m.actual || 0), 0);
  const pct =
    plan.totalPlanned > 0
      ? Math.round((totalActual / plan.totalPlanned) * 100)
      : 0;
  const months = lang === "lo" ? MONTHS_LO : MONTHS_EN;
  const cfg = STATUS_CFG[plan.status];
  const StatusIcon = cfg.icon;

  const saveActual = (idx: number) => {
    const v = parseFloat(editVal);
    if (!isNaN(v) && v >= 0) {
      const updated = editMonthly.map((m, i) =>
        i === idx ? { ...m, actual: v } : m,
      );
      setEditMonthly(updated);
      onUpdate(plan.id, updated);
    }
    setEditIdx(null);
    setEditVal("");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      data-testid="modal-plan-detail"
    >
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#f1f5f9] dark:border-[#2d3348]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#eef2ff] flex items-center justify-center">
              <PickaxeIcon className="w-4 h-4 text-[#4f46e5]" />
            </div>
            <div>
              <h2 className="font-bold text-[#1e293b] dark:text-white text-sm ">
                {plan.company} — {plan.project}
              </h2>
              <p className="text-[11px] text-[#94a3b8] ">
                {lang === "lo" ? plan.mineral.lo : plan.mineral.en} ·{" "}
                {plan.year}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge
              className={`${cfg.cls} border-0 text-[11px] flex items-center gap-1`}
            >
              <StatusIcon className="w-3 h-3" />
              {lang === "lo" ? cfg.lo : cfg.en}
            </Badge>
            <button
              onClick={onClose}
              className="w-7 h-7 rounded-lg hover:bg-[#f1f5f9] flex items-center justify-center transition-colors"
              data-testid="btn-close-modal"
            >
              <XIcon className="w-4 h-4 text-[#64748b]" />
            </button>
          </div>
        </div>

        {/* Workflow */}
        <div className="px-5 py-3 bg-[#f8fafc] dark:bg-[#141625] border-b border-[#f1f5f9] dark:border-[#2d3348]">
          <WorkflowBar status={plan.status} lang={lang} />
        </div>

        {/* Tabs */}
        <div className="flex gap-0 border-b border-[#f1f5f9] dark:border-[#2d3348] px-5">
          {[
            { id: "info" as const, lo: "ຂໍ້ມູນແຜນ", en: "Plan Info" },
            {
              id: "monthly" as const,
              lo: "ການຂຸດຄົ້ນລາຍເດືອນ",
              en: "Monthly Extraction",
            },
            { id: "approval" as const, lo: "ການອະນຸມັດ", en: "Approval" },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 text-xs font-medium transition-colors border-b-2 ${
                activeTab === tab.id
                  ? "border-[#4f46e5] text-[#4f46e5]"
                  : "border-transparent text-[#64748b] hover:text-[#1e293b] dark:text-white"
              }`}
            >
              {lang === "lo" ? tab.lo : tab.en}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {activeTab === "info" && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  {
                    lo: "ປະລິມານລວມທີ່ວາງແຜນ",
                    en: "Total Planned",
                    val: `${plan.totalPlanned.toLocaleString()} MT`,
                    color: "text-[#4f46e5]",
                  },
                  {
                    lo: "Q1",
                    en: "Q1",
                    val: `${plan.q1.toLocaleString()} MT`,
                    color: "text-[#0891b2]",
                  },
                  {
                    lo: "Q2",
                    en: "Q2",
                    val: `${plan.q2.toLocaleString()} MT`,
                    color: "text-[#0891b2]",
                  },
                  {
                    lo: "Q3 + Q4",
                    en: "Q3+Q4",
                    val: `${(plan.q3 + plan.q4).toLocaleString()} MT`,
                    color: "text-[#0891b2]",
                  },
                ].map((c) => (
                  <div
                    key={c.lo}
                    className="bg-[#f8fafc] dark:bg-[#141625] rounded-xl p-3"
                  >
                    <p className="text-[10px] text-[#94a3b8] ">
                      {lang === "lo" ? c.lo : c.en}
                    </p>
                    <p className={`font-bold text-sm ${c.color} mt-0.5`}>
                      {c.val}
                    </p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[
                  {
                    lo: "ແຜນກັກແຮ່",
                    en: "Stock Plan",
                    val: plan.stockPlan,
                    color: "from-[#059669] to-[#10b981]",
                  },
                  {
                    lo: "ແຜນຂາຍ",
                    en: "Sales Plan",
                    val: plan.salesPlan,
                    color: "from-[#4f46e5] to-[#6366f1]",
                  },
                  {
                    lo: "ແຜນສົ່ງອອກ",
                    en: "Export Plan",
                    val: plan.exportPlan,
                    color: "from-[#d97706] to-[#f59e0b]",
                  },
                ].map((c) => (
                  <div
                    key={c.lo}
                    className={`bg-gradient-to-br ${c.color} rounded-xl p-3 text-white`}
                  >
                    <p className="text-[10px] opacity-80 ">
                      {lang === "lo" ? c.lo : c.en}
                    </p>
                    <p className="font-bold text-sm mt-0.5">
                      {c.val.toLocaleString()} MT
                    </p>
                  </div>
                ))}
              </div>
              <div className="bg-[#f8fafc] dark:bg-[#141625] rounded-xl p-4">
                <div className="grid grid-cols-2 gap-y-2 text-xs ">
                  <span className="text-[#94a3b8]">
                    {lang === "lo" ? "ບໍລິສັດ" : "Company"}
                  </span>
                  <span className="text-[#1e293b] dark:text-white font-medium">
                    {plan.company}
                  </span>
                  <span className="text-[#94a3b8]">
                    {lang === "lo" ? "ໂຄງການ" : "Project"}
                  </span>
                  <span className="text-[#1e293b] dark:text-white font-medium">
                    {plan.project}
                  </span>
                  <span className="text-[#94a3b8]">
                    {lang === "lo" ? "ແຮ່ທາດ" : "Mineral"}
                  </span>
                  <span className="text-[#1e293b] dark:text-white font-medium">
                    {lang === "lo" ? plan.mineral.lo : plan.mineral.en}
                  </span>
                  <span className="text-[#94a3b8]">
                    {lang === "lo" ? "ວັນທີ່ສົ່ງ" : "Submitted"}
                  </span>
                  <span className="text-[#1e293b] dark:text-white font-medium">
                    {plan.submittedDate}
                  </span>
                </div>
              </div>
            </div>
          )}

          {activeTab === "monthly" && (
            <div className="space-y-4">
              {/* Summary bar */}
              <div className="grid grid-cols-3 gap-3">
                <div className="bg-[#eef2ff] rounded-xl p-3">
                  <p className="text-[10px] text-[#4f46e5] ">
                    {lang === "lo" ? "ລວມທີ່ວາງແຜນ" : "Total Planned"}
                  </p>
                  <p className="font-bold text-sm text-[#4f46e5] ">
                    {plan.totalPlanned.toLocaleString()} MT
                  </p>
                </div>
                <div className="bg-[#f0fdf4] rounded-xl p-3">
                  <p className="text-[10px] text-[#16a34a] ">
                    {lang === "lo" ? "ລວມຂຸດຄົ້ນຈິງ" : "Total Actual"}
                  </p>
                  <p className="font-bold text-sm text-[#16a34a] ">
                    {totalActual.toLocaleString()} MT
                  </p>
                </div>
                <div className="bg-[#fffbeb] rounded-xl p-3">
                  <p className="text-[10px] text-[#d97706] ">
                    {lang === "lo" ? "ເຕັມ %" : "Progress"}
                  </p>
                  <p className="font-bold text-sm text-[#d97706] ">{pct}%</p>
                </div>
              </div>

              {/* Progress bar */}
              <div>
                <div className="flex justify-between text-[10px] text-[#94a3b8] mb-1 ">
                  <span>0</span>
                  <span>{plan.totalPlanned.toLocaleString()} MT</span>
                </div>
                <div className="w-full h-2 bg-[#e2e8f0] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#4f46e5] rounded-full transition-all"
                    style={{ width: `${Math.min(pct, 100)}%` }}
                  />
                </div>
              </div>

              {/* Monthly table */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs ">
                  <thead>
                    <tr className="bg-[#f8fafc] dark:bg-[#141625]">
                      <th className="text-left px-3 py-2.5 font-semibold text-[#64748b]">
                        {lang === "lo" ? "ເດືອນ" : "Month"}
                      </th>
                      <th className="text-right px-3 py-2.5 font-semibold text-[#64748b]">
                        {lang === "lo" ? "ວາງແຜນ (MT)" : "Planned (MT)"}
                      </th>
                      <th className="text-right px-3 py-2.5 font-semibold text-[#64748b]">
                        {lang === "lo" ? "ຈິງ (MT)" : "Actual (MT)"}
                      </th>
                      <th className="text-right px-3 py-2.5 font-semibold text-[#64748b]">
                        %
                      </th>
                      <th className="text-center px-3 py-2.5 font-semibold text-[#64748b]">
                        {lang === "lo" ? "ດຳເນີນການ" : "Action"}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {editMonthly.map((m, idx) => {
                      const mp =
                        m.actual != null
                          ? Math.round((m.actual / m.planned) * 100)
                          : null;
                      const isEditing = editIdx === idx;
                      const isOver = mp != null && mp > 105;
                      const isUnder = mp != null && mp < 80;
                      return (
                        <tr
                          key={m.month}
                          className="border-t border-[#f1f5f9] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors"
                        >
                          <td className="px-3 py-2 font-medium text-[#1e293b] dark:text-white">
                            {months[idx]}
                          </td>
                          <td className="px-3 py-2 text-right text-[#64748b]">
                            {m.planned.toLocaleString()}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {isEditing ? (
                              <NumberInput
                                autoFocus
                                value={editVal}
                                onChange={(v) => setEditVal(v)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") saveActual(idx);
                                  if (e.key === "Escape") {
                                    setEditIdx(null);
                                    setEditVal("");
                                  }
                                }}
                                className="w-24 text-right border border-[#4f46e5] rounded-lg px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20"
                                data-testid={`input-actual-month-${idx + 1}`}
                              />
                            ) : (
                              <span
                                className={`font-semibold ${m.actual != null ? "text-[#1e293b] dark:text-white" : "text-[#cbd5e1]"}`}
                              >
                                {m.actual != null
                                  ? m.actual.toLocaleString()
                                  : "—"}
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right">
                            {mp != null ? (
                              <span
                                className={`font-semibold ${isOver ? "text-[#dc2626]" : isUnder ? "text-[#d97706]" : "text-[#16a34a]"}`}
                              >
                                {mp}%
                              </span>
                            ) : (
                              <span className="text-[#cbd5e1]">—</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-center">
                            {plan.status === "approved" &&
                              (isEditing ? (
                                <div className="flex items-center justify-center gap-1">
                                  <button
                                    onClick={() => saveActual(idx)}
                                    className="w-6 h-6 bg-[#4f46e5] text-white rounded-md flex items-center justify-center hover:bg-[#4338ca]"
                                  >
                                    <CheckIcon className="w-3 h-3" />
                                  </button>
                                  <button
                                    onClick={() => {
                                      setEditIdx(null);
                                      setEditVal("");
                                    }}
                                    className="w-6 h-6 bg-[#f1f5f9] text-[#64748b] rounded-md flex items-center justify-center hover:bg-[#e2e8f0]"
                                  >
                                    <XIcon className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() => {
                                    setEditIdx(idx);
                                    setEditVal(
                                      m.actual != null ? String(m.actual) : "",
                                    );
                                  }}
                                  className="w-6 h-6 rounded-md hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] flex items-center justify-center transition-colors"
                                  data-testid={`btn-edit-month-${idx + 1}`}
                                >
                                  <PencilIcon className="w-3 h-3 text-[#4f46e5]" />
                                </button>
                              ))}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {plan.status !== "approved" && (
                <div className="flex items-center gap-2 p-3 bg-[#fffbeb] rounded-xl">
                  <AlertCircleIcon className="w-4 h-4 text-[#d97706] shrink-0" />
                  <p className="text-xs text-[#d97706] ">
                    {lang === "lo"
                      ? "ສາມາດອັບເດດການຂຸດຄົ້ນໄດ້ພຽງແຕ່ຫຼັງຈາກແຜນຖືກອະນຸມັດເທົ່ານັ້ນ"
                      : "Monthly updates are only available after the plan is approved."}
                  </p>
                </div>
              )}
            </div>
          )}

          {activeTab === "approval" && (
            <div className="space-y-4">
              <div className="space-y-3">
                {[
                  {
                    done: true,
                    label: { lo: "ສ້າງແຜນ", en: "Plan Created" },
                    date: plan.submittedDate !== "-" ? plan.submittedDate : "—",
                    by: plan.company,
                  },
                  {
                    done: plan.status !== "draft",
                    label: { lo: "ສົ່ງເຂົ້າລະບົບ", en: "Submitted" },
                    date: plan.submittedDate,
                    by: plan.company,
                  },
                  {
                    done: ["under_review", "approved", "rejected"].includes(
                      plan.status,
                    ),
                    label: { lo: "ກຳລັງພິຈາລະນາ", en: "Under Review" },
                    date:
                      plan.status !== "submitted" && plan.status !== "draft"
                        ? plan.submittedDate
                        : null,
                    by: lang === "lo" ? "ພະແນກຈັດການ" : "Management Dept.",
                  },
                  {
                    done: plan.status === "approved",
                    label: { lo: "ອະນຸມັດ", en: "Approved" },
                    date: plan.approvedDate,
                    by: plan.approvedBy,
                  },
                ].map((step, i) => (
                  <div key={i} className="flex items-start gap-3">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center mt-0.5 shrink-0 ${step.done ? "bg-[#4f46e5]" : "bg-[#e2e8f0]"}`}
                    >
                      {step.done ? (
                        <CheckIcon className="w-3.5 h-3.5 text-white" />
                      ) : (
                        <span className="text-[10px] text-[#94a3b8] font-bold">
                          {i + 1}
                        </span>
                      )}
                    </div>
                    <div className="flex-1">
                      <p
                        className={`text-xs font-semibold ${step.done ? "text-[#1e293b] dark:text-white" : "text-[#94a3b8]"}`}
                      >
                        {lang === "lo" ? step.label.lo : step.label.en}
                      </p>
                      {step.done && (step.date || step.by) && (
                        <p className="text-[10px] text-[#94a3b8] mt-0.5">
                          {step.date && <span>{step.date}</span>}
                          {step.date && step.by && <span> · </span>}
                          {step.by && <span>{step.by}</span>}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
                {plan.status === "rejected" && (
                  <div className="flex items-start gap-3">
                    <div className="w-7 h-7 rounded-full flex items-center justify-center mt-0.5 shrink-0 bg-[#dc2626]">
                      <XIcon className="w-3.5 h-3.5 text-white" />
                    </div>
                    <div className="flex-1">
                      <p className="text-xs font-semibold text-[#dc2626] ">
                        {lang === "lo" ? "ຖືກປະຕິເສດ" : "Rejected"}
                      </p>
                      {plan.rejectedReason && (
                        <div className="mt-1 p-2.5 bg-[#fef2f2] rounded-lg">
                          <p className="text-[11px] text-[#dc2626] ">
                            {plan.rejectedReason}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function MiningPlanSubmissionPage() {
  const { language } = useLanguage();
  const lang = language as Lang;

  const [plans, setPlans] = useState<MiningPlan[]>(INITIAL_PLANS);
  const [activeTab, setActiveTab] = useState<"plans" | "updates">("plans");
  const [showForm, setShowForm] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<MiningPlan | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterYear, setFilterYear] = useState<string>("all");

  const [fCompany, setFCompany] = useState("");
  const [fProject, setFProject] = useState("");
  const [fYear, setFYear] = useState("2026");
  const [fMineral, setFMineral] = useState("");
  const [fTotal, setFTotal] = useState("");
  const [fQ1, setFQ1] = useState("");
  const [fQ2, setFQ2] = useState("");
  const [fQ3, setFQ3] = useState("");
  const [fQ4, setFQ4] = useState("");
  const [fStock, setFStock] = useState("");
  const [fSales, setFSales] = useState("");
  const [fExport, setFExport] = useState("");
  const [submitMode, setSubmitMode] = useState<"draft" | "submit">("draft");

  const filteredPlans = useMemo(
    () =>
      plans.filter((p) => {
        if (filterStatus !== "all" && p.status !== filterStatus) return false;
        if (filterYear !== "all" && String(p.year) !== filterYear) return false;
        return true;
      }),
    [plans, filterStatus, filterYear],
  );

  const approvedPlans = plans.filter((p) => p.status === "approved");

  const stats = useMemo(
    () => ({
      total: plans.length,
      approved: plans.filter((p) => p.status === "approved").length,
      pending: plans.filter((p) =>
        ["submitted", "under_review"].includes(p.status),
      ).length,
      totalVolume: plans
        .filter((p) => p.status === "approved")
        .reduce((s, p) => s + p.totalPlanned, 0),
    }),
    [plans],
  );

  const handleCreate = () => {
    const min = MINERALS.find((m) => m.id === fMineral);
    if (!fCompany || !fProject || !fMineral || !fTotal) return;
    const total = parseFloat(fTotal) || 0;
    const q1 = parseFloat(fQ1) || Math.round(total * 0.25);
    const q2 = parseFloat(fQ2) || Math.round(total * 0.25);
    const q3 = parseFloat(fQ3) || Math.round(total * 0.25);
    const q4 = total - q1 - q2 - q3;
    const newPlan: MiningPlan = {
      id: Math.max(...plans.map((p) => p.id)) + 1,
      company: fCompany,
      project: fProject,
      year: parseInt(fYear),
      mineral: { lo: min!.lo, en: min!.en },
      mineralId: fMineral,
      totalPlanned: total,
      q1,
      q2,
      q3,
      q4,
      stockPlan: parseFloat(fStock) || 0,
      salesPlan: parseFloat(fSales) || 0,
      exportPlan: parseFloat(fExport) || 0,
      status: submitMode === "submit" ? "submitted" : "draft",
      submittedDate:
        submitMode === "submit" ? new Date().toISOString().slice(0, 10) : "-",
      monthly: Array.from({ length: 12 }, (_, i) => ({
        month: i + 1,
        planned: Math.round(total / 12),
        actual: null,
      })),
    };
    setPlans((prev) => [newPlan, ...prev]);
    setShowForm(false);
    setFCompany("");
    setFProject("");
    setFMineral("");
    setFTotal("");
    setFQ1("");
    setFQ2("");
    setFQ3("");
    setFQ4("");
    setFStock("");
    setFSales("");
    setFExport("");
  };

  const handleUpdateMonthly = (id: number, monthly: MonthlyData[]) => {
    setPlans((prev) => prev.map((p) => (p.id === id ? { ...p, monthly } : p)));
    if (selectedPlan?.id === id)
      setSelectedPlan((prev) => (prev ? { ...prev, monthly } : null));
  };

  const handleApprove = (id: number) => {
    setPlans((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              status: "approved",
              approvedDate: new Date().toISOString().slice(0, 10),
              approvedBy: "ທ່ານ ຄຳດີ ສີສຸລາດ",
            }
          : p,
      ),
    );
  };

  const handleReject = (id: number) => {
    setPlans((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              status: "rejected",
              rejectedReason: "ຕ້ອງການຂໍ້ມູນເພີ່ມຕື່ມ",
            }
          : p,
      ),
    );
  };

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-mining-plan-submission"
    >
      {/* Sticky header */}
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 text-xs text-[#94a3b8] ">
          <span>{lang === "lo" ? "ໜ້າຫຼັກ" : "Home"}</span>
          <ChevronRightIcon className="w-3 h-3" />
          <span>{lang === "lo" ? "ການຂຸດຄົ້ນ" : "Mining"}</span>
          <ChevronRightIcon className="w-3 h-3" />
          <span className="text-[#4f46e5] font-medium">
            {lang === "lo" ? "ຈັດການແຜນຂຸດຄົ້ນ" : "Plan Management"}
          </span>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#1e293b] dark:text-white ">
              {lang === "lo"
                ? "ຈັດການແຜນການຂຸດຄົ້ນປະຈຳປີ"
                : "Annual Mining Plan Management"}
            </h1>
            <p className="text-xs text-[#64748b] mt-0.5 ">
              {lang === "lo"
                ? "ສ້າງ, ສົ່ງ, ຕິດຕາມການອະນຸມັດ ແລະ ອັບເດດການຂຸດຄົ້ນ"
                : "Create, submit, track approval and update monthly extraction"}
            </p>
          </div>
          <Button
            className="bg-[#4f46e5] text-white gap-2 rounded-xl text-sm "
            onClick={() => {
              setShowForm(!showForm);
              setActiveTab("plans");
            }}
            data-testid="btn-new-plan"
          >
            <PlusIcon className="w-4 h-4" />
            {lang === "lo" ? "ສ້າງແຜນໃໝ່" : "New Plan"}
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-5 p-3 sm:p-6">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            {
              lo: "ແຜນທັງໝົດ",
              en: "Total Plans",
              val: stats.total,
              icon: FileTextIcon,
              color: "from-[#4f46e5] to-[#6366f1]",
            },
            {
              lo: "ອະນຸມັດແລ້ວ",
              en: "Approved",
              val: stats.approved,
              icon: CheckCircleIcon,
              color: "from-[#059669] to-[#10b981]",
            },
            {
              lo: "ລໍຖ້າ/ກວດ",
              en: "Pending Review",
              val: stats.pending,
              icon: ClockIcon,
              color: "from-[#d97706] to-[#f59e0b]",
            },
            {
              lo: "ປະລິມານລວມ (MT)",
              en: "Total Volume (MT)",
              val: (stats.totalVolume / 1000).toFixed(0) + "K",
              icon: PickaxeIcon,
              color: "from-[#0891b2] to-[#06b6d4]",
            },
          ].map((s) => (
            <div
              key={s.lo}
              className={`bg-gradient-to-br ${s.color} rounded-2xl p-4 text-white`}
            >
              <div className="flex items-center justify-between mb-2">
                <s.icon className="w-4 h-4 opacity-80" />
              </div>
              <p className="text-2xl font-bold ">{s.val}</p>
              <p className="text-[11px] opacity-80 mt-0.5 ">
                {lang === "lo" ? s.lo : s.en}
              </p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-[#f1f5f9] dark:bg-[#1a1d2e] rounded-xl p-1 w-fit">
          {[
            {
              id: "plans" as const,
              lo: "ແຜນທັງໝົດ",
              en: "All Plans",
              icon: FileTextIcon,
            },
            {
              id: "updates" as const,
              lo: "ອັບເດດການຂຸດຄົ້ນ",
              en: "Mining Updates",
              icon: ActivityIcon,
            },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-medium transition-all ${
                activeTab === tab.id
                  ? "bg-white dark:bg-[#141625] text-[#4f46e5] shadow-sm"
                  : "text-[#64748b] hover:text-[#1e293b] dark:text-white"
              }`}
              data-testid={`tab-${tab.id}`}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {lang === "lo" ? tab.lo : tab.en}
            </button>
          ))}
        </div>

        {/* Create Form */}
        {showForm && activeTab === "plans" && (
          <div
            className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5"
            data-testid="form-new-plan"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-[#1e293b] dark:text-white text-sm flex items-center gap-2">
                <PickaxeIcon className="w-4 h-4 text-[#4f46e5]" />
                {lang === "lo" ? "ສ້າງແຜນຂຸດຄົ້ນໃໝ່" : "Create New Mining Plan"}
              </h3>
              <button
                onClick={() => setShowForm(false)}
                className="w-7 h-7 rounded-lg hover:bg-[#f1f5f9] flex items-center justify-center"
              >
                <XIcon className="w-4 h-4 text-[#64748b]" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
              <div>
                <label className="text-[11px] text-[#64748b] block mb-1.5 ">
                  {lang === "lo" ? "ບໍລິສັດ *" : "Company *"}
                </label>
                <Select value={fCompany} onValueChange={setFCompany}>
                  <SelectTrigger className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]">
                    <SelectValue
                      placeholder={lang === "lo" ? "ເລືອກ..." : "Select..."}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {COMPANIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[11px] text-[#64748b] block mb-1.5 ">
                  {lang === "lo" ? "ໂຄງການ *" : "Project *"}
                </label>
                <Select value={fProject} onValueChange={setFProject}>
                  <SelectTrigger className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]">
                    <SelectValue
                      placeholder={lang === "lo" ? "ເລືອກ..." : "Select..."}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {PROJECTS.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[11px] text-[#64748b] block mb-1.5 ">
                  {lang === "lo" ? "ປີ" : "Year"}
                </label>
                <Select value={fYear} onValueChange={setFYear}>
                  <SelectTrigger className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="2025">2025</SelectItem>
                    <SelectItem value="2026">2026</SelectItem>
                    <SelectItem value="2027">2027</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-[11px] text-[#64748b] block mb-1.5 ">
                  {lang === "lo" ? "ແຮ່ທາດ *" : "Mineral *"}
                </label>
                <Select value={fMineral} onValueChange={setFMineral}>
                  <SelectTrigger className="h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]">
                    <SelectValue
                      placeholder={lang === "lo" ? "ເລືອກ..." : "Select..."}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {MINERALS.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {lang === "lo" ? m.lo : m.en}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="mb-4">
              <label className="text-[11px] text-[#64748b] block mb-1.5 ">
                {lang === "lo"
                  ? "ປະລິມານລວມທີ່ວາງແຜນ (MT) *"
                  : "Total Planned Volume (MT) *"}
              </label>
              <NumberInput
                value={fTotal}
                onChange={(v) => setFTotal(v)}
                className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring h-9 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348] max-w-xs"
                placeholder="85000"
              />
            </div>

            <div className="mb-4">
              <p className="text-[11px] font-semibold text-[#64748b] mb-2 flex items-center gap-1">
                <CalendarIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                {lang === "lo"
                  ? "ແຜນລາຍໄຕມາດ (MT) — ຖ້າຫວ່າງ ຈະຄຳນວນອັດຕະໂນມັດ"
                  : "Quarterly Plan (MT) — auto-calculated if empty"}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { l: "Q1", v: fQ1, s: setFQ1 },
                  { l: "Q2", v: fQ2, s: setFQ2 },
                  { l: "Q3", v: fQ3, s: setFQ3 },
                  { l: "Q4", v: fQ4, s: setFQ4 },
                ].map((q) => (
                  <div
                    key={q.l}
                    className="bg-[#f8fafc] dark:bg-[#141625] rounded-xl p-3"
                  >
                    <label className="text-[10px] text-[#94a3b8] block mb-1">
                      {q.l}
                    </label>
                    <NumberInput
                      value={q.v}
                      onChange={(v) => q.s(v)}
                      className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring h-8 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                      placeholder="0"
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              {[
                {
                  lo: "ແຜນກັກແຮ່",
                  en: "Stock Plan",
                  v: fStock,
                  s: setFStock,
                  color: "bg-[#f0fdf4]",
                },
                {
                  lo: "ແຜນຂາຍ",
                  en: "Sales Plan",
                  v: fSales,
                  s: setFSales,
                  color: "bg-[#eef2ff]",
                },
                {
                  lo: "ແຜນສົ່ງອອກ",
                  en: "Export Plan",
                  v: fExport,
                  s: setFExport,
                  color: "bg-[#fffbeb]",
                },
              ].map((f) => (
                <div key={f.lo} className={`${f.color} rounded-xl p-3`}>
                  <label className="text-[10px] text-[#64748b] block mb-1 ">
                    {lang === "lo" ? f.lo : f.en} (MT)
                  </label>
                  <NumberInput
                    value={f.v}
                    onChange={(v) => f.s(v)}
                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-1 transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring h-8 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
                    placeholder="0"
                  />
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                className="gap-2 rounded-xl border-[#e2e8f0] dark:border-[#2d3348] text-sm "
                onClick={() => {
                  setSubmitMode("draft");
                  handleCreate();
                }}
                data-testid="btn-save-draft"
              >
                <SaveIcon className="w-4 h-4" />
                {lang === "lo" ? "ບັນທຶກຮ່າງ" : "Save Draft"}
              </Button>
              <Button
                className="bg-[#4f46e5] text-white gap-2 rounded-xl text-sm "
                onClick={() => {
                  setSubmitMode("submit");
                  handleCreate();
                }}
                data-testid="btn-submit-plan"
              >
                <SendIcon className="w-4 h-4" />
                {lang === "lo" ? "ສົ່ງແຜນ" : "Submit Plan"}
              </Button>
            </div>
          </div>
        )}

        {/* Plans Tab */}
        {activeTab === "plans" && (
          <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#f1f5f9] dark:border-[#2d3348]">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#eef2ff] flex items-center justify-center">
                  <FileTextIcon className="w-4 h-4 text-[#4f46e5]" />
                </div>
                <h3 className="font-bold text-[#1e293b] dark:text-white text-sm ">
                  {lang === "lo" ? "ລາຍການແຜນຂຸດຄົ້ນ" : "Mining Plans List"}
                </h3>
                <Badge className="bg-[#eef2ff] text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-xs">
                  {filteredPlans.length}
                </Badge>
              </div>
              <div className="flex items-center gap-2">
                <Select value={filterYear} onValueChange={setFilterYear}>
                  <SelectTrigger className="h-8 text-xs w-[90px] rounded-lg border-[#e2e8f0] dark:border-[#2d3348]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {lang === "lo" ? "ທຸກປີ" : "All Years"}
                    </SelectItem>
                    <SelectItem value="2025">2025</SelectItem>
                    <SelectItem value="2026">2026</SelectItem>
                  </SelectContent>
                </Select>
                <Select value={filterStatus} onValueChange={setFilterStatus}>
                  <SelectTrigger className="h-8 text-xs w-[130px] rounded-lg border-[#e2e8f0] dark:border-[#2d3348]">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">
                      {lang === "lo" ? "ທຸກສະຖານະ" : "All Status"}
                    </SelectItem>
                    {Object.entries(STATUS_CFG).map(([k, v]) => (
                      <SelectItem key={k} value={k}>
                        {lang === "lo" ? v.lo : v.en}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs ">
                <thead>
                  <tr className="bg-[#f8fafc] dark:bg-[#141625]">
                    <th className="text-left px-4 py-3 font-semibold text-[#64748b]">
                      #
                    </th>
                    <th className="text-left px-4 py-3 font-semibold text-[#64748b]">
                      {lang === "lo" ? "ບໍລິສັດ / ໂຄງການ" : "Company / Project"}
                    </th>
                    <th className="text-left px-4 py-3 font-semibold text-[#64748b]">
                      {lang === "lo" ? "ແຮ່ທາດ" : "Mineral"}
                    </th>
                    <th className="text-center px-4 py-3 font-semibold text-[#64748b]">
                      {lang === "lo" ? "ປີ" : "Year"}
                    </th>
                    <th className="text-right px-4 py-3 font-semibold text-[#64748b]">
                      {lang === "lo" ? "ປະລິມານ (MT)" : "Volume (MT)"}
                    </th>
                    <th className="text-center px-4 py-3 font-semibold text-[#64748b]">
                      {lang === "lo" ? "ວ/ທ ສົ່ງ" : "Submitted"}
                    </th>
                    <th className="text-center px-4 py-3 font-semibold text-[#64748b]">
                      {lang === "lo" ? "ສະຖານະ" : "Status"}
                    </th>
                    <th className="text-center px-4 py-3 font-semibold text-[#64748b]">
                      {lang === "lo" ? "ຄຳສັ່ງ" : "Action"}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPlans.map((plan, i) => {
                    const cfg = STATUS_CFG[plan.status];
                    const StatusIcon = cfg.icon;
                    const totalActual = plan.monthly.reduce(
                      (s, m) => s + (m.actual || 0),
                      0,
                    );
                    const pct =
                      plan.status === "approved" && plan.totalPlanned > 0
                        ? Math.round((totalActual / plan.totalPlanned) * 100)
                        : null;
                    return (
                      <tr
                        key={plan.id}
                        className="border-t border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#141625] transition-colors"
                        data-testid={`row-plan-${plan.id}`}
                      >
                        <td className="px-4 py-3 text-[#94a3b8]">{i + 1}</td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#1e293b] dark:text-white">
                            {plan.company}
                          </p>
                          <p className="text-[10px] text-[#94a3b8]">
                            {plan.project}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="bg-[#eef2ff] text-[#4f46e5] px-2 py-0.5 rounded-md text-[10px] font-medium">
                            {lang === "lo" ? plan.mineral.lo : plan.mineral.en}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center font-semibold text-[#1e293b] dark:text-white">
                          {plan.year}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <p className="font-bold text-[#1e293b] dark:text-white">
                            {plan.totalPlanned.toLocaleString()}
                          </p>
                          {pct != null && (
                            <div className="flex items-center justify-end gap-1 mt-0.5">
                              <div className="w-12 h-1 bg-[#e2e8f0] rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#16a34a] rounded-full"
                                  style={{ width: `${Math.min(pct, 100)}%` }}
                                />
                              </div>
                              <span className="text-[9px] text-[#16a34a]">
                                {pct}%
                              </span>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-center text-[#94a3b8]">
                          {plan.submittedDate}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <Badge
                            className={`${cfg.cls} border-0 text-[10px] flex items-center gap-1 w-fit mx-auto`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${cfg.dot} shrink-0`}
                            />
                            {lang === "lo" ? cfg.lo : cfg.en}
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => setSelectedPlan(plan)}
                              className="w-7 h-7 rounded-lg hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] flex items-center justify-center transition-colors"
                              data-testid={`btn-view-${plan.id}`}
                            >
                              <EyeIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                            </button>
                            {["submitted", "under_review"].includes(
                              plan.status,
                            ) && (
                              <>
                                <button
                                  onClick={() => handleApprove(plan.id)}
                                  className="w-7 h-7 rounded-lg hover:bg-[#f0fdf4] flex items-center justify-center transition-colors"
                                  data-testid={`btn-approve-${plan.id}`}
                                >
                                  <CheckIcon className="w-3.5 h-3.5 text-[#16a34a]" />
                                </button>
                                <button
                                  onClick={() => handleReject(plan.id)}
                                  className="w-7 h-7 rounded-lg hover:bg-[#fef2f2] flex items-center justify-center transition-colors"
                                  data-testid={`btn-reject-${plan.id}`}
                                >
                                  <XIcon className="w-3.5 h-3.5 text-[#dc2626]" />
                                </button>
                              </>
                            )}
                            {plan.status === "draft" && (
                              <button
                                className="w-7 h-7 rounded-lg hover:bg-[#fffbeb] flex items-center justify-center transition-colors"
                                data-testid={`btn-edit-${plan.id}`}
                              >
                                <EditIcon className="w-3.5 h-3.5 text-[#d97706]" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Monthly Updates Tab */}
        {activeTab === "updates" && (
          <div className="space-y-4">
            <div className="bg-[#eef2ff] rounded-2xl p-4 flex items-start gap-3">
              <TargetIcon className="w-5 h-5 text-[#4f46e5] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-[#4f46e5] ">
                  {lang === "lo"
                    ? "ອັບເດດການຂຸດຄົ້ນ"
                    : "Monthly Extraction Update"}
                </p>
                <p className="text-xs text-[#6366f1] mt-0.5 ">
                  {lang === "lo"
                    ? "ເລືອກແຜນທີ່ອະນຸມັດແລ້ວ ເພື່ອບັນທຶກການຂຸດຄົ້ນຕົວຈິງແຕ່ລະເດືອນ"
                    : "Select an approved plan to record actual monthly extraction figures."}
                </p>
              </div>
            </div>

            {approvedPlans.length === 0 ? (
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-10 text-center">
                <AlertCircleIcon className="w-10 h-10 text-[#94a3b8] mx-auto mb-3" />
                <p className="text-sm font-semibold text-[#64748b] ">
                  {lang === "lo" ? "ບໍ່ມີແຜນທີ່ອະນຸມັດ" : "No Approved Plans"}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {approvedPlans.map((plan) => {
                  const months = lang === "lo" ? MONTHS_LO : MONTHS_EN;
                  const totalActual = plan.monthly.reduce(
                    (s, m) => s + (m.actual || 0),
                    0,
                  );
                  const pct =
                    plan.totalPlanned > 0
                      ? Math.round((totalActual / plan.totalPlanned) * 100)
                      : 0;
                  const updatedMonths = plan.monthly.filter(
                    (m) => m.actual != null,
                  ).length;
                  return (
                    <div
                      key={plan.id}
                      className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
                      data-testid={`card-update-${plan.id}`}
                    >
                      <div className="px-4 py-3 border-b border-[#f1f5f9] dark:border-[#2d3348]">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-bold text-[#1e293b] dark:text-white text-sm ">
                              {plan.company}
                            </p>
                            <p className="text-[10px] text-[#94a3b8]">
                              {plan.project} ·{" "}
                              {lang === "lo"
                                ? plan.mineral.lo
                                : plan.mineral.en}{" "}
                              · {plan.year}
                            </p>
                          </div>
                          <Badge className="bg-[#f0fdf4] text-[#16a34a] border-0 text-[10px] shrink-0">
                            {lang === "lo" ? "ອະນຸມັດ" : "Approved"}
                          </Badge>
                        </div>
                        <div className="mt-2">
                          <div className="flex justify-between text-[10px] text-[#94a3b8] mb-1 ">
                            <span>
                              {totalActual.toLocaleString()} /{" "}
                              {plan.totalPlanned.toLocaleString()} MT
                            </span>
                            <span>{pct}%</span>
                          </div>
                          <div className="w-full h-1.5 bg-[#e2e8f0] rounded-full overflow-hidden">
                            <div
                              className="h-full bg-[#4f46e5] rounded-full transition-all"
                              style={{ width: `${Math.min(pct, 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                      <div className="p-4">
                        <div className="grid grid-cols-6 gap-1 mb-3">
                          {plan.monthly.map((m, idx) => (
                            <div
                              key={m.month}
                              title={`${months[idx]}: ${m.actual != null ? m.actual.toLocaleString() : "—"} MT`}
                              className={`h-6 rounded flex items-center justify-center text-[9px] font-bold cursor-pointer transition-colors ${
                                m.actual != null
                                  ? "bg-[#4f46e5] text-white"
                                  : "bg-[#f1f5f9] text-[#94a3b8]"
                              }`}
                              onClick={() => {
                                setSelectedPlan(plan);
                              }}
                            >
                              {months[idx]}
                            </div>
                          ))}
                        </div>
                        <p className="text-[10px] text-[#94a3b8] text-center mb-3">
                          {lang === "lo"
                            ? `${updatedMonths}/12 ເດືອນ ອັບເດດແລ້ວ`
                            : `${updatedMonths}/12 months updated`}
                        </p>
                        <Button
                          size="sm"
                          className="w-full bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs rounded-xl gap-1"
                          onClick={() => {
                            setSelectedPlan(plan);
                          }}
                          data-testid={`btn-update-${plan.id}`}
                        >
                          <PencilIcon className="w-3.5 h-3.5" />
                          {lang === "lo"
                            ? "ອັບເດດການຂຸດຄົ້ນ"
                            : "Update Extraction"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {selectedPlan && (
        <PlanDetailModal
          plan={selectedPlan}
          onClose={() => setSelectedPlan(null)}
          onUpdate={handleUpdateMonthly}
          lang={lang}
        />
      )}
    </div>
  );
}
