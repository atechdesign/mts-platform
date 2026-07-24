import { useMemo, useState } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { markItemRead } from "@/lib/useReadStatus";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  BellRingIcon,
  CalendarClockIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  FileTextIcon,
  SettingsIcon,
  SearchIcon,
  RefreshCwIcon,
  ShieldAlertIcon,
  TruckIcon,
  LeafIcon,
  CoinsIcon,
  PackageIcon,
  GaugeIcon,
  BuildingIcon,
  ChevronRightIcon,
  EyeIcon,
  BellOffIcon,
  CheckIcon,
  InfoIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";


/* ──────────────────────────────────────────────────────────
   Types
────────────────────────────────────────────────────────── */
type Severity = "critical" | "warning" | "info";
type AlertType =
  | "contract"
  | "quota"
  | "license"
  | "financial"
  | "environmental"
  | "transport"
  | "production"
  | "compliance";

interface AlertItem {
  id: string;
  type: AlertType;
  severity: Severity;
  title: { lo: string; en: string };
  detail: { lo: string; en: string };
  date: string; // ISO date
  read: boolean;
  resolved: boolean;
  company?: string;
  location?: string;
  daysUntil?: number;
  action?: { lo: string; en: string };
  source?: string;
  sourceId?: number | string;
}

interface AlertOverviewPayload {
  generatedAt: string;
  alerts: AlertItem[];
  sourceCounts: Record<string, number>;
}

/* ──────────────────────────────────────────────────────────
   Realistic mock data — based on Lao mineral tracking domain
   Today: 2026-04-25
────────────────────────────────────────────────────────── */
const DEFAULT_ALERTS: AlertItem[] = [
  {
    id: "AL-001",
    type: "quota",
    severity: "critical",
    title: {
      lo: "ໂກຕ້າ Phu Bia Mining ໃກ້ໝົດ",
      en: "Phu Bia Mining quota nearing limit",
    },
    detail: {
      lo: "ນຳໃຊ້ໄປແລ້ວ 88% (1,056/1,200 ໂຕນ) — ຂາດອີກ 144 ໂຕນ ກ່ອນຕ້ອງລາຍງານ",
      en: "Used 88% (1,056/1,200 tons) — 144 tons left before mandatory reporting",
    },
    date: "2026-04-25",
    read: false,
    resolved: false,
    company: "ບ/ສ ພູໄຊ ມາຍນິ້ງ",
    location: "ສະຫວັນນະເຂດ",
    action: { lo: "ສົ່ງຕໍ່ຫົວໜ້າ", en: "Escalate" },
  },
  {
    id: "AL-002",
    type: "license",
    severity: "critical",
    title: {
      lo: "ໃບອະນຸຍາດ Lane Xang ໝົດອາຍຸໃນ 5 ວັນ",
      en: "Lane Xang license expires in 5 days",
    },
    detail: {
      lo: "ໝົດອາຍຸ 30/04/2026 — ຕ້ອງດຳເນີນຕໍ່ອາຍຸທັນທີ",
      en: "Expires 30/04/2026 — must renew immediately",
    },
    date: "2026-04-25",
    read: false,
    resolved: false,
    company: "ບ/ສ ລ້ານຊ້າງ ມິເນີລາວ",
    location: "ໄຊສົມບູນ",
    daysUntil: 5,
    action: { lo: "ດຳເນີນຕໍ່ອາຍຸ", en: "Renew now" },
  },
  {
    id: "AL-003",
    type: "financial",
    severity: "critical",
    title: {
      lo: "ໂກລດ ສ ລາວ ຄ້າງຊຳລະ 3 ງວດ",
      en: "Gold S Lao overdue 3 payments",
    },
    detail: {
      lo: "ຍອດຄ້າງ 420,000 USD ເກີນ 90 ວັນ — ຕ້ອງດຳເນີນການຕາມກົດໝາຍ",
      en: "Outstanding $420,000 over 90 days — legal action required",
    },
    date: "2026-04-25",
    read: false,
    resolved: false,
    company: "ບ/ສ ໂກລດ ສ ລາວ ຈຳກັດ",
    action: { lo: "ແຈ້ງທີມກົດໝາຍ", en: "Notify legal" },
  },
  {
    id: "AL-004",
    type: "transport",
    severity: "critical",
    title: {
      lo: "GPS Tonnage ຕ່ຳກວ່າ Weigh Bridge 22%",
      en: "GPS tonnage 22% below weigh-bridge",
    },
    detail: {
      lo: "ລົດ T-2847 ບ/ສ ພູໄຊ — ຄວາມແຕກຕ່າງ 14.5 MT ຕ້ອງກວດສອບດ່ວນ",
      en: "Truck T-2847 (Phu Bia) — 14.5 MT discrepancy, urgent inspection",
    },
    date: "2026-04-25",
    read: false,
    resolved: false,
    company: "ບ/ສ ພູໄຊ ມາຍນິ້ງ",
    location: "ດ່ານ K8",
    action: { lo: "ກວດສອບດ່ວນ", en: "Investigate" },
  },
  {
    id: "AL-005",
    type: "contract",
    severity: "critical",
    title: {
      lo: "ສັນຍາ AIDC ໝົດອາຍຸ 20 ວັນ",
      en: "AIDC contract expires in 20 days",
    },
    detail: {
      lo: "ໝົດອາຍຸ 15/05/2026 — ຍັງບໍ່ໄດ້ສົ່ງເອກະສານຕໍ່ອາຍຸ",
      en: "Expires 15/05/2026 — renewal documents not yet submitted",
    },
    date: "2026-04-24",
    read: false,
    resolved: false,
    company: "AIDC",
    daysUntil: 20,
    action: { lo: "ຕິດຕາມເອກະສານ", en: "Follow up" },
  },
  /* — warning — */
  {
    id: "AL-006",
    type: "contract",
    severity: "warning",
    title: {
      lo: "ສັນຍາ MMG LXML ໝົດອາຍຸ 37 ວັນ",
      en: "MMG LXML contract expires in 37 days",
    },
    detail: {
      lo: "ໝົດອາຍຸ 01/06/2026 — ຄວນເລີ່ມຂັ້ນຕອນຕໍ່ສັນຍາ",
      en: "Expires 01/06/2026 — start renewal process",
    },
    date: "2026-04-24",
    read: false,
    resolved: false,
    company: "MMG LXML",
    daysUntil: 37,
    action: { lo: "ເລີ່ມຕໍ່ສັນຍາ", en: "Begin renewal" },
  },
  {
    id: "AL-007",
    type: "environmental",
    severity: "warning",
    title: {
      lo: "AI ກວດພົບຄ່າ pH ສູງ ໂຄງການ CP-002",
      en: "AI detected high pH at CP-002",
    },
    detail: {
      lo: "ENV-12 ວັດຄ່າ pH 8.9 (ເກີນ 8.5) — ຕ້ອງສົ່ງທີມ EIA ກວດສອບ",
      en: "Sensor ENV-12 reads pH 8.9 (above 8.5) — dispatch EIA team",
    },
    date: "2026-04-24",
    read: false,
    resolved: false,
    location: "ໂຄງການ CP-002",
    action: { lo: "ສົ່ງທີມ EIA", en: "Dispatch EIA" },
  },
  {
    id: "AL-008",
    type: "production",
    severity: "warning",
    title: {
      lo: "ລາຍງານ Q1 ບໍ່ໄດ້ສົ່ງ 3 ບໍລິສັດ",
      en: "Q1 reports missing from 3 companies",
    },
    detail: {
      lo: "ບ/ສ ດາວ ລາວ, ຊ່ວງຟ້າ, ໂຮງຈັກ ລາວ — ໝົດໄລຍະ 15/03/2026",
      en: "Dao Lao, Suangfa, Hong Chak Lao — deadline 15/03/2026",
    },
    date: "2026-04-23",
    read: true,
    resolved: false,
    action: { lo: "ສົ່ງຄະນະ", en: "Send to committee" },
  },
  {
    id: "AL-009",
    type: "license",
    severity: "warning",
    title: {
      lo: "ໃບອະນຸຍາດ CP-004 ໝົດ 60 ວັນ",
      en: "CP-004 license expires in 60 days",
    },
    detail: {
      lo: "ສຳປະທານ ລ້ານຊ້າງ ມິເນີລາວ — ໝົດ 24/06/2026",
      en: "Lane Xang concession — expires 24/06/2026",
    },
    date: "2026-04-23",
    read: true,
    resolved: false,
    company: "ບ/ສ ລ້ານຊ້າງ ມິເນີລາວ",
    daysUntil: 60,
    action: { lo: "ດຳເນີນຕໍ່ອາຍຸ", en: "Begin renewal" },
  },
  {
    id: "AL-010",
    type: "quota",
    severity: "warning",
    title: {
      lo: "ໂກຕ້າ Sepon Copper ໃຊ້ 75%",
      en: "Sepon Copper quota at 75%",
    },
    detail: {
      lo: "ນຳໃຊ້ 1,500/2,000 ໂຕນ — ຄາດວ່າຈະໝົດໃນ 6 ອາທິດ",
      en: "Used 1,500/2,000 tons — projected exhausted in 6 weeks",
    },
    date: "2026-04-22",
    read: true,
    resolved: false,
    company: "ບ/ສ Sepon Copper",
  },
  {
    id: "AL-011",
    type: "compliance",
    severity: "warning",
    title: {
      lo: "ບ/ສ ໃໝ່ 3 ແຫ່ງ ຕ້ອງຜ່ານ EIA",
      en: "3 new companies await EIA review",
    },
    detail: {
      lo: "ລົງທະບຽນ ກ/ພ 2026 — ຍັງບໍ່ຜ່ານຂັ້ນຕອນປະເມີນຜົນກະທົບ",
      en: "Registered Feb 2026 — environmental impact pending",
    },
    date: "2026-04-22",
    read: true,
    resolved: false,
    action: { lo: "ນັດປະຊຸມ EIA", en: "Schedule EIA" },
  },
  {
    id: "AL-012",
    type: "transport",
    severity: "warning",
    title: {
      lo: "IoT ດ່ານ K8 ຂາດສັນຍານ 6 ຊມ",
      en: "K8 checkpoint IoT offline 6h",
    },
    detail: {
      lo: "Sensor 4 ຈຸດຂາດສັນຍານ — ຄວາມສ່ຽງການຂົນສົ່ງຜິດກົດ",
      en: "4 sensors offline — risk of unauthorized transport",
    },
    date: "2026-04-21",
    read: true,
    resolved: false,
    location: "ດ່ານ K8",
    action: { lo: "ສົ່ງທີມ IT", en: "Dispatch IT" },
  },
  {
    id: "AL-013",
    type: "financial",
    severity: "warning",
    title: {
      lo: "ຄ້າງຊຳລະ Royalty Q4/2025",
      en: "Royalty Q4/2025 outstanding",
    },
    detail: {
      lo: "5 ບ/ສ ຄ້າງຊຳລະ ລວມ 2.4 ລ້ານ USD ກ່ອນວັນທີ 30/04/2026",
      en: "5 companies owe $2.4M before 30/04/2026",
    },
    date: "2026-04-20",
    read: true,
    resolved: false,
    action: { lo: "ສົ່ງໜັງສືແຈ້ງ", en: "Send notice" },
  },
  /* — info — */
  {
    id: "AL-014",
    type: "quota",
    severity: "info",
    title: {
      lo: "ໂກຕ້າ AIDC ຮອດ 50% (ປົກກະຕິ)",
      en: "AIDC quota reached 50% (normal)",
    },
    detail: {
      lo: "ນຳໃຊ້ 52% ຂອງໂກຕ້າ 6 ເດືອນ — ຢູ່ໃນແຜນ",
      en: "Used 52% of 6-month quota — on track",
    },
    date: "2026-04-20",
    read: true,
    resolved: false,
    company: "AIDC",
  },
  {
    id: "AL-015",
    type: "production",
    severity: "info",
    title: {
      lo: "ຜະລິດເກີນແຜນ +18% ມີ.ນາ-ເມ.ສາ",
      en: "Production +18% Mar-Apr",
    },
    detail: {
      lo: "ປະລິມານສົ່ງອອກ 19,850 MT — ເກີນແຜນ 1,920 MT",
      en: "Export 19,850 MT — 1,920 MT above plan",
    },
    date: "2026-04-19",
    read: true,
    resolved: true,
  },
  {
    id: "AL-016",
    type: "contract",
    severity: "info",
    title: {
      lo: "ສັນຍາ Phu Bia ໝົດ 4 ເດືອນ",
      en: "Phu Bia contract — 4 months",
    },
    detail: {
      lo: "ໝົດອາຍຸ 15/08/2026 — ວາງແຜນຕໍ່ສັນຍາໃນ Q2",
      en: "Expires 15/08/2026 — plan renewal in Q2",
    },
    date: "2026-04-18",
    read: true,
    resolved: false,
    company: "ບ/ສ ພູໄຊ ມາຍນິ້ງ",
    daysUntil: 112,
  },
  {
    id: "AL-017",
    type: "compliance",
    severity: "info",
    title: {
      lo: "ກົດໝາຍ Royalty ໃໝ່ ມີຜົນ ກ/ລ 2026",
      en: "New royalty law effective Jul 2026",
    },
    detail: {
      lo: "ປັບປຸງອັດຕາ Royalty ແຮ່ທອງ — ຕ້ອງແຈ້ງບໍລິສັດທຸກແຫ່ງ",
      en: "Copper royalty rate update — notify all companies",
    },
    date: "2026-04-15",
    read: true,
    resolved: false,
    action: { lo: "ສົ່ງໜັງສື", en: "Send circular" },
  },
  {
    id: "AL-018",
    type: "environmental",
    severity: "info",
    title: {
      lo: "ລາຍງານ EIA ປະຈຳໄຕມາດ ກຳນົດ 30/06",
      en: "Quarterly EIA report due 30/06",
    },
    detail: {
      lo: "12 ໂຄງການຕ້ອງສົ່ງລາຍງານ — ເລີ່ມລ່ວງໜ້າ 60 ວັນ",
      en: "12 projects must report — start 60 days ahead",
    },
    date: "2026-04-12",
    read: true,
    resolved: false,
  },
  {
    id: "AL-019",
    type: "financial",
    severity: "info",
    title: {
      lo: "ລາຍຮັບເດືອນ ມີ.ນາ +12%",
      en: "March revenue +12%",
    },
    detail: {
      lo: "ລາຍຮັບລວມ 3,820 ລ້ານກີບ — ສູງກວ່າເດືອນກ່ອນ +12.4%",
      en: "Total 3.82 B LAK — up 12.4% MoM",
    },
    date: "2026-04-10",
    read: true,
    resolved: true,
  },
];

/* ──────────────────────────────────────────────────────────
   Visual maps
────────────────────────────────────────────────────────── */
const severityMap: Record<
  Severity,
  {
    label: { lo: string; en: string };
    text: string;
    bg: string;
    iconBg: string;
    border: string;
    ring: string;
    dot: string;
    icon: typeof AlertTriangleIcon;
    accent: string;
  }
> = {
  critical: {
    label: { lo: "ວິກິດ", en: "Critical" },
    text: "text-red-600 dark:text-red-400",
    bg: "bg-red-50 dark:bg-red-950/30",
    iconBg: "bg-red-100 dark:bg-red-900/40",
    border: "border-red-200 dark:border-red-900/50",
    ring: "ring-red-200 dark:ring-red-900/40",
    dot: "bg-red-500",
    icon: AlertTriangleIcon,
    accent: "from-red-500 to-rose-500",
  },
  warning: {
    label: { lo: "ເຕືອນ", en: "Warning" },
    text: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-50 dark:bg-amber-950/30",
    iconBg: "bg-amber-100 dark:bg-amber-900/40",
    border: "border-amber-200 dark:border-amber-900/50",
    ring: "ring-amber-200 dark:ring-amber-900/40",
    dot: "bg-amber-500",
    icon: ClockIcon,
    accent: "from-amber-500 to-orange-500",
  },
  info: {
    label: { lo: "ຂໍ້ມູນ", en: "Info" },
    text: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-50 dark:bg-blue-950/30",
    iconBg: "bg-blue-100 dark:bg-blue-900/40",
    border: "border-blue-200 dark:border-blue-900/50",
    ring: "ring-blue-200 dark:ring-blue-900/40",
    dot: "bg-blue-500",
    icon: InfoIcon,
    accent: "from-blue-500 to-sky-500",
  },
};

const typeMap: Record<
  AlertType,
  {
    label: { lo: string; en: string };
    icon: typeof FileTextIcon;
    color: string;
  }
> = {
  contract: { label: { lo: "ສັນຍາ", en: "Contract" }, icon: FileTextIcon, color: "bg-indigo-500" },
  quota: { label: { lo: "ໂກຕ້າ", en: "Quota" }, icon: GaugeIcon, color: "bg-violet-500" },
  license: { label: { lo: "ໃບອະນຸຍາດ", en: "License" }, icon: ShieldAlertIcon, color: "bg-cyan-500" },
  financial: { label: { lo: "ການເງິນ", en: "Financial" }, icon: CoinsIcon, color: "bg-emerald-500" },
  environmental: { label: { lo: "ສິ່ງແວດລ້ອມ", en: "Environment" }, icon: LeafIcon, color: "bg-green-500" },
  transport: { label: { lo: "ຂົນສົ່ງ", en: "Transport" }, icon: TruckIcon, color: "bg-orange-500" },
  production: { label: { lo: "ການຜະລິດ", en: "Production" }, icon: PackageIcon, color: "bg-pink-500" },
  compliance: { label: { lo: "ການປະຕິບັດ", en: "Compliance" }, icon: BuildingIcon, color: "bg-slate-50 dark:bg-[#0f111a]0" },
};

/* ──────────────────────────────────────────────────────────
   Helpers
────────────────────────────────────────────────────────── */
function bucketByDate(date: string): "today" | "yesterday" | "thisWeek" | "older" {
  const d = new Date(date);
  const today = new Date();
  const diff = Math.floor((today.getTime() - d.getTime()) / 86_400_000);
  if (diff <= 0) return "today";
  if (diff === 1) return "yesterday";
  if (diff <= 7) return "thisWeek";
  return "older";
}

function timeAgo(date: string, isLao: boolean): string {
  const d = new Date(date);
  const today = new Date();
  const diff = Math.floor((today.getTime() - d.getTime()) / 86_400_000);
  if (diff <= 0) return isLao ? "ມື້ນີ້" : "Today";
  if (diff === 1) return isLao ? "ມື້ວານ" : "Yesterday";
  if (diff < 7) return isLao ? `${diff} ວັນກ່ອນ` : `${diff} days ago`;
  if (diff < 30) return isLao ? `${Math.floor(diff / 7)} ອາທິດກ່ອນ` : `${Math.floor(diff / 7)}w ago`;
  return date;
}

/* ──────────────────────────────────────────────────────────
   Component
────────────────────────────────────────────────────────── */
export function AlertSystemPage() {
  const { language } = useLanguage();
  const isLao = language === "lo";

  const {
    data: overviewResponse,
    isLoading,
    refetch,
  } = useQuery<{ status: "ok"; data: AlertOverviewPayload }>({
    queryKey: ["/api/alerts/overview"],
    staleTime: 60_000,
  });

  const baseAlerts = overviewResponse?.data?.alerts ?? [];
  const [resolvedSet, setResolvedSet] = useState<Set<string>>(new Set());
  const [readSet, setReadSet] = useState<Set<string>>(new Set());
  const [severityFilter, setSeverityFilter] = useState<Severity | "all">("all");
  const [typeFilter, setTypeFilter] = useState<AlertType | "all">("all");
  const [search, setSearch] = useState("");

  const alerts: AlertItem[] = useMemo(
    () =>
      baseAlerts.map((a) => ({
        ...a,
        resolved: a.resolved || resolvedSet.has(a.id),
        read: a.read || readSet.has(a.id),
      })),
    [baseAlerts, resolvedSet, readSet],
  );

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search.trim());
    return alerts.filter((a) => {
      if (severityFilter !== "all" && a.severity !== severityFilter) return false;
      if (typeFilter !== "all" && a.type !== typeFilter) return false;
      if (q) {
        const hay = normalizeSearchText(
          [
            a.title.lo,
            a.title.en,
            a.detail.lo,
            a.detail.en,
            a.company ?? "",
            a.location ?? "",
          ].join(" "),
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [alerts, severityFilter, typeFilter, search]);

  const counts = useMemo(() => {
    const total = alerts.length;
    const critical = alerts.filter((a) => a.severity === "critical" && !a.resolved).length;
    const warning = alerts.filter((a) => a.severity === "warning" && !a.resolved).length;
    const info = alerts.filter((a) => a.severity === "info" && !a.resolved).length;
    const unread = alerts.filter((a) => !a.read).length;
    const resolved = alerts.filter((a) => a.resolved).length;
    return { total, critical, warning, info, unread, resolved };
  }, [alerts]);

  const typeCounts = useMemo(() => {
    const map: Record<AlertType, number> = {
      contract: 0,
      quota: 0,
      license: 0,
      financial: 0,
      environmental: 0,
      transport: 0,
      production: 0,
      compliance: 0,
    };
    for (const a of alerts) map[a.type]++;
    return map;
  }, [alerts]);

  const grouped = useMemo(() => {
    const buckets: Record<string, AlertItem[]> = {
      today: [],
      yesterday: [],
      thisWeek: [],
      older: [],
    };
    const sorted = [...filtered].sort((a, b) => {
      // critical first, then by date desc
      const sevOrder: Record<Severity, number> = { critical: 0, warning: 1, info: 2 };
      if (sevOrder[a.severity] !== sevOrder[b.severity]) {
        return sevOrder[a.severity] - sevOrder[b.severity];
      }
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });
    for (const a of sorted) buckets[bucketByDate(a.date)].push(a);
    return buckets;
  }, [filtered]);

  const markResolved = (alert: AlertItem) => {
    setResolvedSet((prev) => new Set([...prev, alert.id]));
    if (alert.source === "alerts" && alert.sourceId != null) {
      fetch(`/api/alerts/${encodeURIComponent(String(alert.sourceId))}/resolve`, {
        method: "PATCH",
        credentials: "include",
      }).catch(() => undefined);
    }
  };
  const markRead = (alert: AlertItem) => {
    setReadSet((prev) => new Set([...prev, alert.id]));
    // Mirror to the cross-page read-status store so the sidebar badge updates.
    markItemRead("alerts", alert.id);
    if (alert.source === "alerts" && alert.sourceId != null) {
      fetch(`/api/alerts/${encodeURIComponent(String(alert.sourceId))}/ack`, {
        method: "PATCH",
        credentials: "include",
      }).catch(() => undefined);
    }
  };
  const markAllRead = () => {
    setReadSet(new Set(alerts.map((a) => a.id)));
    alerts.forEach((a) => markItemRead("alerts", a.id));
  };

  /* Stat cards definition */
  const stats: {
    label: string;
    value: number;
    sub: string;
    icon: typeof BellRingIcon;
    gradient: string;
    iconColor: string;
    iconBg: string;
  }[] = [
    {
      label: isLao ? "ແຈ້ງເຕືອນທັງໝົດ" : "Total Alerts",
      value: counts.total,
      sub: isLao ? `${counts.unread} ຍັງບໍ່ໄດ້ອ່ານ` : `${counts.unread} unread`,
      icon: BellRingIcon,
      gradient: "from-indigo-500/10 via-violet-500/5 to-transparent",
      iconColor: "text-indigo-600 dark:text-indigo-400",
      iconBg: "bg-indigo-100 dark:bg-indigo-900/40",
    },
    {
      label: isLao ? "ວິກິດ" : "Critical",
      value: counts.critical,
      sub: isLao ? "ຕ້ອງດຳເນີນທັນທີ" : "Immediate action",
      icon: AlertTriangleIcon,
      gradient: "from-red-500/15 via-rose-500/5 to-transparent",
      iconColor: "text-red-600 dark:text-red-400",
      iconBg: "bg-red-100 dark:bg-red-900/40",
    },
    {
      label: isLao ? "ເຕືອນ" : "Warning",
      value: counts.warning,
      sub: isLao ? "ຕິດຕາມໃກ້ຊິດ" : "Monitor closely",
      icon: CalendarClockIcon,
      gradient: "from-amber-500/15 via-orange-500/5 to-transparent",
      iconColor: "text-amber-600 dark:text-amber-400",
      iconBg: "bg-amber-100 dark:bg-amber-900/40",
    },
    {
      label: isLao ? "ແກ້ໄຂແລ້ວ" : "Resolved",
      value: counts.resolved,
      sub: isLao ? "30 ວັນທີ່ຜ່ານມາ" : "Last 30 days",
      icon: CheckCircle2Icon,
      gradient: "from-emerald-500/15 via-green-500/5 to-transparent",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      iconBg: "bg-emerald-100 dark:bg-emerald-900/40",
    },
  ];

  const severityFilters: { key: Severity | "all"; label: string; count: number; tone: string }[] = [
    {
      key: "all",
      label: isLao ? "ທັງໝົດ" : "All",
      count: counts.total,
      tone: "bg-[#4f46e5] text-white",
    },
    {
      key: "critical",
      label: isLao ? "ວິກິດ" : "Critical",
      count: counts.critical,
      tone: "bg-red-500 text-white",
    },
    {
      key: "warning",
      label: isLao ? "ເຕືອນ" : "Warning",
      count: counts.warning,
      tone: "bg-amber-500 text-white",
    },
    {
      key: "info",
      label: isLao ? "ຂໍ້ມູນ" : "Info",
      count: counts.info,
      tone: "bg-blue-500 text-white",
    },
  ];

  const typeFilters: { key: AlertType | "all"; label: string; count: number }[] = [
    { key: "all", label: isLao ? "ປະເພດທັງໝົດ" : "All Types", count: counts.total },
    ...(Object.keys(typeMap) as AlertType[]).map((k) => ({
      key: k,
      label: isLao ? typeMap[k]?.label.lo : typeMap[k]?.label.en,
      count: typeCounts[k],
    })),
  ];

  /* Distribution bar segments */
  const distSegments = (Object.keys(typeMap) as AlertType[])
    .map((k) => ({
      key: k,
      label: isLao ? typeMap[k]?.label.lo : typeMap[k]?.label.en,
      count: typeCounts[k],
      color: typeMap[k]?.color,
    }))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);
  const distTotal = distSegments.reduce((s, x) => s + x.count, 0) || 1;

  /* ──────────────────────────────────────────────────────── */
  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <nav className="flex items-center gap-1.5 text-sm text-[#64748b]">
          <span className="hover:text-[#4f46e5] cursor-pointer transition-colors">ໜ້າຫຼັກ</span>
          <span className="text-[#cbd5e1]">/</span>
          <span className="text-[#4f46e5] font-medium">{isLao ? "ລະບົບແຈ້ງເຕືອນ" : "Alert System"}</span>
        </nav>
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1
              className="text-2xl font-bold text-[#1e293b] dark:text-white leading-tight"
              data-testid="text-page-title"
            >
              {isLao ? "ລະບົບແຈ້ງເຕືອນ" : "Alert System"}
              {counts.unread > 0 && (
                <span className="ml-2 inline-flex items-center justify-center min-w-[22px] h-[22px] px-1.5 rounded-full bg-red-500 text-white text-[11px] font-bold align-middle">
                  {formatNumber(counts.unread)}
                </span>
              )}
            </h1>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] mt-0.5">
              {isLao
                ? "ສູນແຈ້ງເຕືອນລ່ວງໜ້າ — ສັນຍາ, ໂກຕ້າ, ໃບອະນຸຍາດ ແລະ ການປະຕິບັດງານ"
                : "Centralized early-warning hub — contracts, quotas, licenses & operations"}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={markAllRead}
              className="rounded-xl gap-2 border-[#e2e8f0] dark:border-[#2d3348]"
              data-testid="button-mark-all-read"
            >
              <CheckIcon className="w-4 h-4" />
              {isLao ? "ໝາຍວ່າອ່ານທັງໝົດ" : "Mark all read"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => refetch()}
              className="rounded-xl gap-2 border-[#e2e8f0] dark:border-[#2d3348]"
              data-testid="button-refresh"
            >
              <RefreshCwIcon className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
              {isLao ? "ໂຫຼດຄືນ" : "Refresh"}
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="rounded-xl gap-2 border-[#e2e8f0] dark:border-[#2d3348]"
              data-testid="button-settings"
            >
              <SettingsIcon className="w-4 h-4" />
              {isLao ? "ຕັ້ງຄ່າ" : "Settings"}
            </Button>
          </div>
        </div>
      </div>
      <div className="px-3 sm:px-6 py-5 space-y-6">
        {/* ─── Stat cards ─── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s, i) => (
            <Card
              key={i}
              className={`relative overflow-hidden p-5 bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl transition-all hover:shadow-md hover:-translate-y-0.5`}
              data-testid={`card-stat-${i}`}
            >
              <div
                className={`absolute inset-0 bg-gradient-to-br ${s.gradient} pointer-events-none`}
              />
              <div className="relative flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wide">
                    {s.label}
                  </p>
                  <p className="text-3xl font-bold text-[#1e293b] dark:text-white mt-2 tabular-nums">
                    {s.value}
                  </p>
                  <div className="flex items-center gap-1.5 mt-2">
                    <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8]">{s.sub}</p>
                  </div>
                </div>
                <div
                  className={`w-11 h-11 rounded-xl ${s.iconBg} flex items-center justify-center shrink-0`}
                >
                  <s.icon className={`w-5 h-5 ${s.iconColor}`} />
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* ─── Distribution by type ─── */}
        <Card className="p-5 bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
                {isLao ? "ການແຈກຢາຍຕາມປະເພດ" : "Distribution by Category"}
              </h3>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                {isLao
                  ? `ທັງໝົດ ${distTotal} ແຈ້ງເຕືອນ ກະຈາຍ ${distSegments.length} ປະເພດ`
                  : `${distTotal} alerts across ${distSegments.length} categories`}
              </p>
            </div>
          </div>
          <div className="flex w-full h-3 rounded-full overflow-hidden bg-[#f1f5f9] dark:bg-[#0f111a]">
            {distSegments.map((s) => (
              <div
                key={s.key}
                className={`${s.color} transition-all hover:opacity-80`}
                style={{ width: `${(s.count / distTotal) * 100}%` }}
                title={`${s.label}: ${s.count}`}
              />
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
            {distSegments.map((s) => (
              <div key={s.key} className="flex items-center gap-2 min-w-0">
                <span className={`w-2.5 h-2.5 rounded-full ${s.color} shrink-0`} />
                <span className="text-xs text-[#475569] dark:text-[#cbd5e1] truncate">
                  {s.label}
                </span>
                <span className="text-xs font-bold text-[#1e293b] dark:text-white ml-auto tabular-nums">
                  {s.count}
                </span>
              </div>
            ))}
          </div>
        </Card>

        {/* ─── Toolbar (search + filters) ─── */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  isLao ? "ຄົ້ນຫາແຈ້ງເຕືອນ, ບໍລິສັດ..." : "Search alerts, companies..."
                }
                className="pl-9 h-10 rounded-xl bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348]"
                data-testid="input-search"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {severityFilters.map((f) => (
                <button
                  key={f.key}
                  onClick={() => setSeverityFilter(f.key)}
                  className={`inline-flex items-center gap-1.5 px-3 h-10 rounded-xl text-xs font-medium border transition-all ${
                    severityFilter === f.key
                      ? `${f.tone} border-transparent shadow-sm`
                      : "bg-white dark:bg-[#1a1d2e] text-[#475569] dark:text-[#cbd5e1] border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8faff] dark:hover:bg-[#222640]"
                  }`}
                  data-testid={`filter-severity-${f.key}`}
                >
                  {f.label}
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      severityFilter === f.key
                        ? "bg-white/25 text-white"
                        : "bg-[#f1f5f9] dark:bg-[#0f111a] text-[#475569] dark:text-[#cbd5e1]"
                    }`}
                  >
                    {formatNumber(f.count)}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {typeFilters.map((f) => {
              const active = typeFilter === f.key;
              const meta = f.key !== "all" ? typeMap[f.key as AlertType] : null;
              const Icon = meta?.icon ?? FileTextIcon;
              return (
                <button
                  key={f.key}
                  onClick={() => setTypeFilter(f.key)}
                  className={`inline-flex items-center gap-1.5 px-2.5 h-8 rounded-lg text-[11px] font-medium border transition-all ${
                    active
                      ? "bg-[#1e293b] text-white border-[#1e293b] dark:bg-white dark:bg-[#1a1d2e] dark:text-[#0f111a] dark:border-white"
                      : "bg-white dark:bg-[#1a1d2e] text-[#64748b] dark:text-[#94a3b8] border-[#e2e8f0] dark:border-[#2d3348] hover:text-[#1e293b] dark:text-white dark:hover:text-white"
                  }`}
                  data-testid={`filter-type-${f.key}`}
                >
                  {f.key !== "all" && <Icon className="w-3 h-3" />}
                  {f.label}
                  <span className="opacity-70 tabular-nums">({formatNumber(f.count)})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* ─── Alert groups ─── */}
        {filtered.length === 0 ? (
          <Card className="p-12 bg-white dark:bg-[#1a1d2e] shadow-none border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
            <div className="flex flex-col items-center text-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-[#f1f5f9] dark:bg-[#0f111a] flex items-center justify-center">
                <BellOffIcon className="w-6 h-6 text-[#94a3b8]" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#1e293b] dark:text-white">
                  {isLao ? "ບໍ່ມີແຈ້ງເຕືອນ" : "No alerts"}
                </p>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] mt-1">
                  {isLao
                    ? baseAlerts.length === 0
                      ? "ບໍ່ພົບແຈ້ງເຕືອນຈາກຂໍ້ມູນຈິງໃນລະບົບ"
                      : "ບໍ່ມີລາຍການທີ່ຕົງກັບເງື່ອນໄຂ — ລອງປ່ຽນຕົວກອງ"
                    : baseAlerts.length === 0
                      ? "No live alerts were found in the system data."
                      : "Nothing matches your filters — try adjusting them"}
                </p>
              </div>
            </div>
          </Card>
        ) : (
          (["today", "yesterday", "thisWeek", "older"] as const).map((bucket) => {
            const items = grouped[bucket];
            if (!items.length) return null;
            const labels = {
              today: { lo: "ມື້ນີ້", en: "Today" },
              yesterday: { lo: "ມື້ວານ", en: "Yesterday" },
              thisWeek: { lo: "ອາທິດນີ້", en: "This Week" },
              older: { lo: "ກ່ອນໜ້ານີ້", en: "Earlier" },
            };
            return (
              <div key={bucket} className="space-y-3">
                <div className="flex items-center gap-3">
                  <h3 className="text-xs font-bold text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wider">
                    {isLao ? labels[bucket]?.lo : labels[bucket]?.en}
                  </h3>
                  <span className="text-[10px] font-bold text-[#94a3b8] bg-[#f1f5f9] dark:bg-[#1a1d2e] rounded-full px-2 py-0.5 tabular-nums">
                    {items.length}
                  </span>
                  <div className="flex-1 h-px bg-[#e2e8f0] dark:bg-[#2d3348]" />
                </div>

                <div className="space-y-2">
                  {items.map((alert) => {
                    const sv = severityMap[alert.severity];
                    const tp = typeMap[alert.type];
                    const SvIcon = sv.icon;
                    const TpIcon = tp.icon;
                    return (
                      <Card
                        key={alert.id}
                        onClick={() => !alert.read && markRead(alert)}
                        className={`group relative p-0 bg-white dark:bg-[#1a1d2e] shadow-none border rounded-2xl transition-all hover:shadow-md cursor-pointer overflow-hidden ${
                          alert.resolved
                            ? "border-[#e2e8f0] dark:border-[#2d3348] opacity-60"
                            : !alert.read
                              ? `${sv.border} ring-1 ${sv.ring}`
                              : "border-[#e2e8f0] dark:border-[#2d3348]"
                        }`}
                        data-testid={`alert-${alert.id}`}
                      >
                        {/* left accent */}
                        <span
                          className={`absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b ${sv.accent}`}
                        />
                        <div className="p-4 pl-5 flex items-start gap-3">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              alert.resolved ? "bg-emerald-100 dark:bg-emerald-900/40" : sv.iconBg
                            }`}
                          >
                            {alert.resolved ? (
                              <CheckCircle2Icon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <SvIcon className={`w-5 h-5 ${sv.text}`} />
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-3 flex-wrap">
                              <div className="flex items-center gap-2 flex-wrap min-w-0">
                                <p
                                  className={`text-sm font-semibold ${
                                    alert.resolved
                                      ? "text-[#94a3b8] line-through"
                                      : "text-[#1e293b] dark:text-white"
                                  }`}
                                >
                                  {isLao ? alert.title.lo : alert.title.en}
                                </p>
                                {!alert.read && !alert.resolved && (
                                  <span className={`w-1.5 h-1.5 rounded-full ${sv.dot} animate-pulse`} />
                                )}
                                <Badge
                                  className={`${sv.bg} ${sv.text} border-0 rounded-md text-[10px] font-bold uppercase tracking-wide px-1.5 py-0`}
                                >
                                  {isLao ? sv.label.lo : sv.label.en}
                                </Badge>
                                <Badge className="bg-[#f1f5f9] dark:bg-[#0f111a] text-[#475569] dark:text-[#cbd5e1] border-0 rounded-md text-[10px] font-medium px-1.5 py-0 inline-flex items-center gap-1">
                                  <TpIcon className="w-2.5 h-2.5" />
                                  {isLao ? tp.label.lo : tp.label.en}
                                </Badge>
                                {alert.daysUntil !== undefined && alert.daysUntil <= 30 && (
                                  <Badge className="bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-0 rounded-md text-[10px] font-bold px-1.5 py-0">
                                    {isLao
                                      ? `ອີກ ${alert.daysUntil} ວັນ`
                                      : `${alert.daysUntil}d left`}
                                  </Badge>
                                )}
                                {alert.resolved && (
                                  <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-0 rounded-md text-[10px] font-bold px-1.5 py-0">
                                    {isLao ? "ແກ້ໄຂແລ້ວ" : "Resolved"}
                                  </Badge>
                                )}
                              </div>
                              <span className="text-[11px] text-[#94a3b8] shrink-0 tabular-nums">
                                {timeAgo(alert.date, isLao)}
                              </span>
                            </div>

                            <p className="text-xs text-[#475569] dark:text-[#cbd5e1] mt-1.5 leading-relaxed">
                              {isLao ? alert.detail.lo : alert.detail.en}
                            </p>

                            <div className="flex items-center justify-between gap-3 mt-3 flex-wrap">
                              <div className="flex items-center gap-3 flex-wrap text-[11px] text-[#64748b] dark:text-[#94a3b8]">
                                {alert.company && (
                                  <span className="inline-flex items-center gap-1">
                                    <BuildingIcon className="w-3 h-3" />
                                    {alert.company}
                                  </span>
                                )}
                                {alert.location && (
                                  <span className="inline-flex items-center gap-1">
                                    <span className="text-[#cbd5e1]">•</span>
                                    {alert.location}
                                  </span>
                                )}
                                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#94a3b8]">
                                  {alert.id}
                                </span>
                              </div>

                              {!alert.resolved && (
                                <div className="flex items-center gap-1.5">
                                  {alert.action && (
                                    <Button
                                      size="sm"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        markResolved(alert);
                                      }}
                                      className={`h-7 px-2.5 rounded-lg text-[11px] font-medium gap-1 bg-gradient-to-r ${sv.accent} text-white hover:opacity-90 border-0`}
                                      data-testid={`button-action-${alert.id}`}
                                    >
                                      {isLao ? alert.action.lo : alert.action.en}
                                      <ChevronRightIcon className="w-3 h-3" />
                                    </Button>
                                  )}
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      markResolved(alert);
                                    }}
                                    className="h-7 px-2 rounded-lg text-[11px] gap-1 border-[#e2e8f0] dark:border-[#2d3348]"
                                    data-testid={`button-resolve-${alert.id}`}
                                  >
                                    <CheckIcon className="w-3 h-3" />
                                    {isLao ? "ແກ້ໄຂ" : "Resolve"}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={(e) => e.stopPropagation()}
                                    className="h-7 w-7 p-0 rounded-lg"
                                    data-testid={`button-view-${alert.id}`}
                                  >
                                    <EyeIcon className="w-3.5 h-3.5" />
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}

        {/* footer summary */}
        <div className="flex items-center justify-center gap-2 text-[11px] text-[#94a3b8] py-2">
          <CheckCircleIcon className="w-3 h-3" />
          {isLao
            ? `ສະແດງ ${filtered.length}/${counts.total} ແຈ້ງເຕືອນ • ອັບເດດລ່າສຸດ ມື້ນີ້`
            : `Showing ${filtered.length}/${counts.total} alerts • Last sync today`}
        </div>
      </div>
    </div>
  );
}
