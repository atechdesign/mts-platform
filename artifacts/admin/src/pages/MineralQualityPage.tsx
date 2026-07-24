import { useState, useRef, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  GemIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  ShieldCheckIcon,
  AlertTriangleIcon,
  BarChart3Icon,
  SearchIcon,
  BotIcon,
  GitBranchIcon,
  ChevronDownIcon,
  DownloadIcon,
  PlusIcon,
  CheckCircle2Icon,
  XCircleIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
} from "recharts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { WorkflowPaymentStepCard } from "@/components/workflow/WorkflowPaymentStepCard";
import { QualityInspectionReviewPage } from "./QualityInspectionReviewPage";
import { QualityInspectionExecutionPage } from "./QualityInspectionExecutionPage";

const KPI_CARDS = [
  {
    id: "avg-purity",
    labelLo: "ຄວາມບໍລິສຸດສະເລ່ຍ",
    labelEn: "Avg. Purity",
    value: "94.2%",
    change: "+1.8%",
    up: true,
    icon: GemIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "grade-a",
    labelLo: "ລະດັບ A",
    labelEn: "Grade A",
    value: "68%",
    change: "+3.2%",
    up: true,
    icon: ShieldCheckIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "below-standard",
    labelLo: "ຕ່ຳກວ່າມາດຕະຖານ",
    labelEn: "Below Standard",
    value: "6.4%",
    change: "-2.1%",
    up: false,
    icon: AlertTriangleIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
  {
    id: "minerals-tracked",
    labelLo: "ແຮ່ທາດຕິດຕາມ",
    labelEn: "Minerals Tracked",
    value: "42",
    change: "+5",
    up: true,
    icon: BarChart3Icon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
];

const QUALITY_BY_MINERAL = [
  {
    mineral: "ທອງຄຳ",
    mineralEn: "Gold",
    avgPurity: 98.5,
    gradeA: 85,
    gradeB: 12,
    gradeC: 3,
  },
  {
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    avgPurity: 95.2,
    gradeA: 72,
    gradeB: 20,
    gradeC: 8,
  },
  {
    mineral: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron",
    avgPurity: 91.8,
    gradeA: 58,
    gradeB: 30,
    gradeC: 12,
  },
  {
    mineral: "ແຮ່ດີບຸກ",
    mineralEn: "Tin",
    avgPurity: 93.1,
    gradeA: 65,
    gradeB: 25,
    gradeC: 10,
  },
  {
    mineral: "ຖ່ານຫີນ",
    mineralEn: "Coal",
    avgPurity: 88.7,
    gradeA: 45,
    gradeB: 35,
    gradeC: 20,
  },
];

const RADAR_DATA = [
  { metric: "Purity", gold: 98, copper: 95, iron: 92, tin: 93 },
  { metric: "Consistency", gold: 95, copper: 88, iron: 85, tin: 90 },
  { metric: "Moisture", gold: 99, copper: 92, iron: 88, tin: 91 },
  { metric: "Contamination", gold: 97, copper: 90, iron: 82, tin: 88 },
  { metric: "Density", gold: 96, copper: 93, iron: 90, tin: 92 },
];

const QUALITY_RECORDS = [
  {
    id: 1,
    company: "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
    mineral: "ທອງຄຳ",
    purity: "99.2%",
    grade: "A",
    trend: "stable",
    lastTest: "2025-12-15",
  },
  {
    id: 2,
    company: "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
    mineral: "ທອງແດງ",
    purity: "95.8%",
    grade: "A",
    trend: "improving",
    lastTest: "2025-12-14",
  },
  {
    id: 3,
    company: "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
    mineral: "ທອງຄຳ",
    purity: "97.1%",
    grade: "A",
    trend: "stable",
    lastTest: "2025-12-13",
  },
  {
    id: 4,
    company: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຢີ",
    mineral: "ແຮ່ດີບຸກ",
    purity: "92.3%",
    grade: "B",
    trend: "declining",
    lastTest: "2025-12-12",
  },
  {
    id: 5,
    company: "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
    mineral: "ແຮ່ເຫຼັກ",
    purity: "85.6%",
    grade: "C",
    trend: "declining",
    lastTest: "2025-12-11",
  },
  {
    id: 6,
    company: "ບໍລິສັດ ຊີໂນ ລາວ ມາຍນິ້ງ",
    mineral: "ຖ່ານຫີນ",
    purity: "88.1%",
    grade: "B",
    trend: "improving",
    lastTest: "2025-12-10",
  },
];

interface MineralQualityApiRow {
  id: number;
  companyId?: number | null;
  companyName?: string | null;
  mineralType?: string | null;
  grade?: string | number | null;
  moisture?: string | number | null;
  impurities?: string | number | null;
  sampleDate?: string | null;
  sample_date?: string | null;
  createdAt?: string | null;
  created_at?: string | null;
  approvalStatus?: string | null;
  approval_status?: string | null;
}

type QualityRecord = (typeof QUALITY_RECORDS)[number];

async function fetchMineralQualityRows(): Promise<MineralQualityApiRow[]> {
  const res = await fetch("/api/production/mineral-quality", {
    credentials: "include",
  });
  if (!res.ok) return [];
  const json = await res.json().catch(() => null);
  return Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
}

function gradeLetter(score: number): "A" | "B" | "C" {
  if (score >= 90) return "A";
  if (score >= 75) return "B";
  return "C";
}

function mapMineralQualityRows(rows: MineralQualityApiRow[]): QualityRecord[] {
  return rows.map((row) => {
    const purity = Number(row.grade ?? 0) || 0;
    const sampleDate = String(
      row.sampleDate ?? row.sample_date ?? row.createdAt ?? row.created_at ?? "",
    ).slice(0, 10);
    return {
      id: Number(row.id),
      company:
        row.companyName ||
        (row.companyId != null ? `Company #${row.companyId}` : "—"),
      mineral: row.mineralType || "—",
      purity: `${purity.toLocaleString(undefined, {
        maximumFractionDigits: 2,
      })}%`,
      grade: gradeLetter(purity),
      trend: "stable",
      lastTest: sampleDate || "—",
    };
  });
}

export function MineralQualityPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { data: apiQualityRows = [] } = useQuery({
    queryKey: ["/api/production/mineral-quality", "mineral-quality-page"],
    queryFn: fetchMineralQualityRows,
    staleTime: 30_000,
  });
  const decideQualityMutation = useMutation({
    mutationFn: async ({
      id,
      decision,
    }: {
      id: number;
      decision: "approve" | "reject";
    }) => {
      const res = await fetch(`/api/production/mineral-quality/${id}/decision`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => null);
        throw new Error(json?.message || json?.error || res.statusText);
      }
      return res.json();
    },
    onSuccess: async (_, vars) => {
      await queryClient.invalidateQueries({
        queryKey: ["/api/production/mineral-quality"],
      });
      toast({
        title:
          vars.decision === "approve"
            ? isEn
              ? "Quality report approved"
              : "ອະນຸມັດຜົນກວດ quality ແລ້ວ"
            : isEn
              ? "Quality report rejected"
              : "ປະຕິເສດຜົນກວດ quality ແລ້ວ",
      });
    },
    onError: (err) =>
      toast({
        title: isEn ? "Review decision failed" : "ບັນທຶກຜົນກວດບໍ່ສຳເລັດ",
        description: err instanceof Error ? err.message : String(err),
        variant: "destructive" as any,
      }),
  });
  const pendingQualityRows = apiQualityRows.filter(
    (row) =>
      String(row.approvalStatus ?? row.approval_status ?? "")
        .toLowerCase()
        .replace(/\s+/g, "_") === "pending_review",
  );

  const [aiOpen, setAiOpen] = useState(false);
  const [trackOpen, setTrackOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const aiRef = useRef<HTMLDivElement>(null);
  const qualityRecords = mapMineralQualityRows(apiQualityRows);
  const tableRows = qualityRecords.length > 0 ? qualityRecords : QUALITY_RECORDS;

  // ── Real analytics derived from the live quality rows ──
  // KPI cards, the grade-distribution bar chart, and the radar all read
  // from this. Falls back to the demo constants only when there are no
  // rows (so an empty DB still shows a populated-looking page).
  const RADAR_COLORS = ["#4f46e5", "#7c3aed", "#0891b2"];
  const analytics = useMemo(() => {
    const rows = apiQualityRows
      .map((r) => ({
        mineral: (r.mineralType || "").trim() || "—",
        grade: Number(r.grade ?? 0) || 0,
        moisture: Number(r.moisture ?? 0) || 0,
        impurities: Number(r.impurities ?? 0) || 0,
      }))
      .filter((r) => r.grade > 0);
    if (rows.length === 0) return null;

    const avg = (xs: number[]) =>
      xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
    const sharePct = (n: number) => (n / rows.length) * 100;
    const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

    const avgPurity = avg(rows.map((r) => r.grade));
    const gradeAShare = sharePct(rows.filter((r) => r.grade >= 90).length);
    const belowShare = sharePct(rows.filter((r) => r.grade < 75).length);
    const mineralsTracked = new Set(rows.map((r) => r.mineral)).size;

    const groups = new Map<string, typeof rows>();
    for (const r of rows) {
      const g = groups.get(r.mineral) ?? [];
      g.push(r);
      groups.set(r.mineral, g);
    }
    const ranked = [...groups.entries()]
      .map(([mineral, g]) => ({
        mineral,
        count: g.length,
        avgPurity: Number(avg(g.map((x) => x.grade)).toFixed(1)),
        avgMoisture: avg(g.map((x) => x.moisture)),
        avgImpurities: avg(g.map((x) => x.impurities)),
        gradeA: Math.round((g.filter((x) => x.grade >= 90).length / g.length) * 100),
        gradeB: Math.round((g.filter((x) => x.grade >= 75 && x.grade < 90).length / g.length) * 100),
        gradeC: Math.round((g.filter((x) => x.grade < 75).length / g.length) * 100),
      }))
      .sort((a, b) => b.count - a.count);

    const qualityByMineral = ranked.slice(0, 6).map((g) => ({
      mineral: g.mineral,
      mineralEn: g.mineral,
      avgPurity: g.avgPurity,
      gradeA: g.gradeA,
      gradeB: g.gradeB,
      gradeC: g.gradeC,
    }));

    const radarTop = ranked.slice(0, 3);
    const radarData = [
      {
        metric: isEn ? "Purity" : "ຄວາມບໍລິສຸດ",
        ...Object.fromEntries(radarTop.map((g) => [g.mineral, clamp(g.avgPurity)])),
      },
      {
        metric: isEn ? "Dryness" : "ຄວາມແຫ້ງ",
        ...Object.fromEntries(radarTop.map((g) => [g.mineral, clamp(100 - g.avgMoisture)])),
      },
      {
        metric: isEn ? "Cleanliness" : "ຄວາມສະອາດ",
        ...Object.fromEntries(radarTop.map((g) => [g.mineral, clamp(100 - g.avgImpurities)])),
      },
    ];

    return {
      avgPurity,
      gradeAShare,
      belowShare,
      mineralsTracked,
      qualityByMineral,
      radarData,
      radarMinerals: radarTop.map((g) => g.mineral),
    };
  }, [apiQualityRows, isEn]);

  const kpiCards: {
    id: string;
    labelLo: string;
    labelEn: string;
    value: string;
    change: string | null;
    up: boolean;
    icon: typeof GemIcon;
    color: string;
    iconColor: string;
  }[] = analytics
    ? [
        { id: "avg-purity", labelLo: "ຄວາມບໍລິສຸດສະເລ່ຍ", labelEn: "Avg. Purity", value: `${analytics.avgPurity.toFixed(1)}%`, change: null, up: true, icon: GemIcon, color: "bg-[#eef2ff]", iconColor: "text-[#4f46e5]" },
        { id: "grade-a", labelLo: "ລະດັບ A", labelEn: "Grade A", value: `${Math.round(analytics.gradeAShare)}%`, change: null, up: true, icon: ShieldCheckIcon, color: "bg-[#f0fdf4]", iconColor: "text-[#16a34a]" },
        { id: "below-standard", labelLo: "ຕ່ຳກວ່າມາດຕະຖານ", labelEn: "Below Standard", value: `${Math.round(analytics.belowShare)}%`, change: null, up: false, icon: AlertTriangleIcon, color: "bg-[#fef2f2]", iconColor: "text-[#dc2626]" },
        { id: "minerals-tracked", labelLo: "ແຮ່ທາດຕິດຕາມ", labelEn: "Minerals Tracked", value: String(analytics.mineralsTracked), change: null, up: true, icon: BarChart3Icon, color: "bg-[#fef3c7]", iconColor: "text-[#d97706]" },
      ]
    : KPI_CARDS.map((c) => ({ ...c, change: c.change as string | null }));

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-mineral-quality"
    >
      <div className="sticky top-[64px] pt-4 z-10 flex flex-col gap-2 pb-3 px-3 sm:px-6 w-full bg-[#f8faff] dark:bg-[#0f111a]">
        {/* Breadcrumb — MTS standard: inactive crumbs use text-[#64748b];
            active crumb uses text-[#4f46e5] font-medium. The wrapper
            previously had #94a3b8 which was visibly too light. */}
        <nav
          className="flex items-center gap-1.5 text-sm text-[#64748b] dark:text-[#94a3b8] "
          data-testid="breadcrumb-mineral-quality"
        >
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Laboratory" : "ຫ້ອງທົດລອງ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Mineral Quality" : "ຕິດຕາມຄຸນນະພາບແຮ່"}
          </span>
        </nav>

        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h1
            className="text-2xl font-bold text-[#1e293b] dark:text-white "
            data-testid="heading-mineral-quality"
          >
            {isEn ? "Mineral Quality Tracking" : "ຕິດຕາມຄຸນນະພາບແຮ່"}
          </h1>
          <div className="flex items-center gap-2 flex-wrap">
            {/* AI ກວດສອບ */}
            <div className="relative" ref={aiRef}>
              <button
                data-testid="btn-ai-checker"
                onClick={() => {
                  setAiOpen((v) => !v);
                  setTrackOpen(false);
                  setIssueOpen(false);
                }}
                className={`flex items-center gap-1.5 h-9 px-3 rounded-xl border text-sm transition-colors ${aiOpen ? "border-[#7c3aed] bg-[#f5f3ff] dark:bg-[#2d1b69]/40 text-[#7c3aed]" : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f5f3ff] dark:hover:bg-[#2d1b69]/30 text-[#1e293b] dark:text-white"}`}
              >
                <BotIcon className="w-4 h-4 text-[#7c3aed]" />
                <span>{language === "lo" ? "AI ກວດສອບ" : "AI Checker"}</span>
                <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] px-1">
                  2
                </span>
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${aiOpen ? "rotate-180" : ""}`}
                />
              </button>
              {aiOpen && (
                <div className="absolute left-0 top-full mt-2 w-[340px] z-30 bg-white dark:bg-[#1e2235] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-2xl overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-2">
                    <BotIcon className="w-4 h-4 text-[#7c3aed]" />
                    <p className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                      {language === "lo" ? "AI ກວດສອບ" : "AI Analysis"}
                    </p>
                  </div>
                  <div className="p-3 flex flex-col gap-2">
                    {[
                      {
                        label:
                          language === "lo"
                            ? "ກວດຄວາມຄົບຖ້ວນ"
                            : "Completeness Check",
                        sub:
                          language === "lo"
                            ? "ກວດສອບຂໍ້ມູນ"
                            : "Data validation",
                        color: "bg-[#f0fdf4]",
                        icon: "✅",
                      },
                      {
                        label:
                          language === "lo"
                            ? "ກວດ Compliance"
                            : "Compliance Check",
                        sub: language === "lo" ? "ຕາມກົດໝາຍ" : "Regulatory",
                        color: "bg-[#fff7ed]",
                        icon: "⚠️",
                      },
                      {
                        label:
                          language === "lo"
                            ? "ວິເຄາະຄວາມສ່ຽງ"
                            : "Risk Analysis",
                        sub: language === "lo" ? "ຄວາມສ່ຽງ" : "Risk assessment",
                        color: "bg-[#fef2f2]",
                        icon: "🔍",
                      },
                      {
                        label:
                          language === "lo" ? "ສັງລວມສະຖານະ" : "Status Summary",
                        sub: language === "lo" ? "ລວມຂໍ້ມູນ" : "Overview",
                        color: "bg-[#eff6ff]",
                        icon: "📊",
                      },
                    ].map((item, i) => (
                      <div
                        key={i}
                        className={`${item.color} dark:bg-[#2d3348] rounded-xl px-3 py-2.5 flex items-center gap-3 cursor-pointer hover:opacity-90`}
                      >
                        <span className="text-base">{item.icon}</span>
                        <div>
                          <p className="text-[12px] font-medium text-[#1e293b] dark:text-white ">
                            {item.label}
                          </p>
                          <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                            {item.sub}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {/* Workflow */}
            <button className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] text-sm text-[#1e293b] dark:text-white transition-colors">
              <GitBranchIcon className="w-4 h-4 text-[#4f46e5]" />
              <span>Workflow</span>
            </button>
            {/* ຕິດຕາມ & ມອບໝາຍ */}
            <div className="relative">
              <button
                onClick={() => {
                  setTrackOpen((v) => !v);
                  setAiOpen(false);
                  setIssueOpen(false);
                }}
                className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] text-sm text-[#1e293b] dark:text-white transition-colors"
              >
                <span>
                  {language === "lo" ? "ຕິດຕາມ & ມອບໝາຍ" : "Track & Assign"}
                </span>
                <ChevronDownIcon
                  className={`w-3.5 h-3.5 transition-transform ${trackOpen ? "rotate-180" : ""}`}
                />
              </button>
              {trackOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 z-30 bg-white dark:bg-[#1e2235] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-2xl">
                  <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                    <p className="font-semibold text-sm text-[#1e293b] dark:text-white ">
                      {language === "lo" ? "ຕິດຕາມ & ມອບໝາຍ" : "Track & Assign"}
                    </p>
                  </div>
                  <div className="p-3 text-center text-sm text-[#94a3b8] py-4 ">
                    {language === "lo" ? "ບໍ່ມີລາຍການ" : "No items"}
                  </div>
                </div>
              )}
            </div>
            {/* + CTA */}
            <button
              data-testid="button-add-quality"
              className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] text-white text-sm transition-colors"
            >
              <PlusIcon className="w-4 h-4" />
              <span>{language === "lo" ? "+ ບັນທຶກໃໝ່" : "+ Add New"}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="flex flex-col gap-4" data-testid="mineral-quality-workflow-panels">
          <WorkflowPaymentStepCard
            title="Quality fee"
            providerLabel={language === "lo" ? "Payment API" : "Payment API"}
            providerBadge="DEV"
            status="pending"
            description={
              language === "lo"
                ? "ຄ່າກວດຄຸນນະພາບຈະສ້າງ QR / payment session ຝັ່ງບໍລິສັດ; ຝັ່ງ Admin ໃຊ້ໜ້າເດີມນີ້ເພື່ອກວດສະຖານະ signed result ແລະ workflow"
                : "Quality fees create QR / payment sessions on the company side; Admin keeps status, signed result and workflow actions on this existing page."
            }
            language={language === "en" ? "en" : "lo"}
            checkAction={{
              onClick: () => {
                queryClient.invalidateQueries({ queryKey: ["/api/quality-inspection-requests"] });
              },
            }}
          />
          <QualityInspectionReviewPage embedded />
          <QualityInspectionExecutionPage embedded />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <Card
                key={card.id}
                className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
                data-testid={`card-kpi-${card.id}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm text-[#64748b]">
                      {isEn ? card.labelEn : card.labelLo}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white mt-1">
                      {card.value}
                    </p>
                  </div>
                  <div className={`p-2 rounded-lg ${card.color}`}>
                    <Icon className={`w-5 h-5 ${card.iconColor}`} />
                  </div>
                </div>
                {card.change && (
                  <div className="flex items-center gap-1 mt-2">
                    {card.up ? (
                      <TrendingUpIcon className="w-4 h-4 text-[#16a34a]" />
                    ) : (
                      <TrendingDownIcon className="w-4 h-4 text-[#dc2626]" />
                    )}
                    <span
                      className={`text-sm font-medium ${card.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                    >
                      {card.change}
                    </span>
                  </div>
                )}
              </Card>
            );
          })}
        </div>

        {pendingQualityRows.length > 0 && (
          <Card className="p-4 shadow-none border border-[#bfdbfe] bg-[#eff6ff] dark:bg-[#172554]/40 dark:border-[#1d4ed8]">
            <div className="flex items-start justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                  {isEn
                    ? "Mineral quality reports pending review"
                    : "ຜົນກວດຄຸນນະພາບແຮ່ທີ່ລໍຖ້າກວດສອບ"}
                </h2>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                  {isEn
                    ? "Company portal submissions linked to approved concessions"
                    : "ລາຍການຈາກ company portal ທີ່ຜູກກັບສຳປະທານແລ້ວ"}
                </p>
              </div>
              <Badge className="bg-white dark:bg-[#1a1d2e] text-[#2563eb] border border-[#bfdbfe]">
                {pendingQualityRows.length}
              </Badge>
            </div>
            <div className="mt-3 grid gap-2">
              {pendingQualityRows.slice(0, 5).map((row) => {
                const grade = Number(row.grade ?? 0) || 0;
                return (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#dbeafe] bg-white dark:bg-[#1a1d2e] px-3 py-2 dark:bg-[#0f172a]/60 dark:border-[#1e40af]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#1e293b] dark:text-white">
                        {row.companyName ||
                          (row.companyId != null ? `Company #${row.companyId}` : "—")}
                      </p>
                      <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
                        {row.mineralType || "—"} · Grade{" "}
                        {grade.toLocaleString(undefined, {
                          maximumFractionDigits: 2,
                        })}
                        % ·{" "}
                        {String(
                          row.sampleDate ?? row.sample_date ?? row.createdAt ?? row.created_at ?? "",
                        ).slice(0, 10) || "—"}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1 border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                        disabled={decideQualityMutation.isPending}
                        onClick={() =>
                          decideQualityMutation.mutate({
                            id: Number(row.id),
                            decision: "approve",
                          })
                        }
                      >
                        <CheckCircle2Icon className="h-3.5 w-3.5" />
                        {isEn ? "Approve" : "ອະນຸມັດ"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 gap-1 border-red-200 text-red-700 hover:bg-red-50"
                        disabled={decideQualityMutation.isPending}
                        onClick={() =>
                          decideQualityMutation.mutate({
                            id: Number(row.id),
                            decision: "reject",
                          })
                        }
                      >
                        <XCircleIcon className="h-3.5 w-3.5" />
                        {isEn ? "Reject" : "ປະຕິເສດ"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-quality-by-mineral"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn
                ? "Quality Grade Distribution by Mineral"
                : "ການແຈກຢາຍລະດັບຄຸນນະພາບຕາມແຮ່ທາດ"}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={analytics?.qualityByMineral ?? QUALITY_BY_MINERAL}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  dataKey={isEn ? "mineralEn" : "mineral"}
                  tick={{ fontSize: 12 }}
                />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip />
                <Legend />
                <Bar
                  dataKey="gradeA"
                  name="Grade A"
                  fill="#4f46e5"
                  radius={[2, 2, 0, 0]}
                  stackId="a"
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="gradeB"
                  name="Grade B"
                  fill="#f59e0b"
                  radius={[0, 0, 0, 0]}
                  stackId="a"
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="gradeC"
                  name="Grade C"
                  fill="#dc2626"
                  radius={[2, 2, 0, 0]}
                  stackId="a"
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </Card>

          <Card
            className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
            data-testid="chart-quality-radar"
          >
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
              {isEn ? "Quality Metrics Comparison" : "ປຽບທຽບຕົວຊີ້ວັດຄຸນນະພາບ"}
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={analytics?.radarData ?? RADAR_DATA}>
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 12 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} />
                {(analytics?.radarMinerals ?? ["gold", "copper"]).map((m, i) => (
                  <Radar
                    key={m}
                    name={m}
                    dataKey={m}
                    stroke={RADAR_COLORS[i % RADAR_COLORS.length]}
                    fill={RADAR_COLORS[i % RADAR_COLORS.length]}
                    fillOpacity={0.2}
                    isAnimationActive={false}
                  />
                ))}
                <Legend />
              </RadarChart>
            </ResponsiveContainer>
          </Card>
        </div>

        <Card
          className="p-4 shadow-none bg-white dark:bg-[#1a1d2e]"
          data-testid="table-quality-records"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white">
              {isEn ? "Quality Records by Company" : "ບັນທຶກຄຸນນະພາບຕາມບໍລິສັດ"}
            </h3>
            <button
              onClick={() => {
                const headers = ["#", isEn ? "Company" : "ບໍລິສັດ"];
                const csv = headers.join(",") + "\n";
                const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = "mineral_quality_records.csv";
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
              }}
              className="flex items-center gap-2 h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#f0fdf4] hover:text-[#059669] hover:border-[#059669] text-xs transition-colors"
              data-testid="button-download-csv"
            >
              <DownloadIcon className="size-4" />
              <span>ດາວໂຫຼດ</span>
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium">#</th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Mineral" : "ແຮ່ທາດ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Purity" : "ຄວາມບໍລິສຸດ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Grade" : "ລະດັບ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Trend" : "ແນວໂນ້ມ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Last Test" : "ກວດຫຼ້າສຸດ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {tableRows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-[#f1f5f9]"
                    data-testid={`row-quality-${row.id}`}
                  >
                    <td className="py-3 px-2 text-[#64748b]">{row.id}</td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                      {row.company}
                    </td>
                    <td className="py-3 px-2 text-[#64748b]">{row.mineral}</td>
                    <td className="py-3 px-2 text-center font-semibold text-[#1e293b] dark:text-white">
                      {row.purity}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Badge
                        variant={
                          row.grade === "A"
                            ? "default"
                            : row.grade === "B"
                              ? "secondary"
                              : "destructive"
                        }
                      >
                        {row.grade}
                      </Badge>
                    </td>
                    <td className="py-3 px-2 text-center">
                      {row.trend === "improving" && (
                        <TrendingUpIcon className="w-4 h-4 text-[#16a34a] inline" />
                      )}
                      {row.trend === "declining" && (
                        <TrendingDownIcon className="w-4 h-4 text-[#dc2626] inline" />
                      )}
                      {row.trend === "stable" && (
                        <span className="text-[#64748b]">-</span>
                      )}
                    </td>
                    <td className="py-3 px-2 text-center text-[#64748b]">
                      {row.lastTest}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
