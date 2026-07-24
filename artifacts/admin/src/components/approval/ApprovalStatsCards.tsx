import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import {
  LayoutGridIcon,
  ClockIcon,
  CheckCircle2Icon,
  XCircleIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";

// 4-up KPI cards modelled on v2 admin's CompanyVerify_List + ApproveList:
// Total / Pending / Approved / Rejected. Colors mirror the v2 palette
// (#4F46E5 indigo / #FF9900 amber / #00C853 green / #FC4242 red).

interface Stats {
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}

interface ApiOk<T> {
  status: "ok";
  data: T;
}

interface Props {
  /** Stats endpoint, e.g. "/api/admin/regis-requests/statistics". */
  endpoint: string;
}

const labels = {
  all: { lo: "ທັງໝົດ", en: "All" },
  pending: { lo: "ລໍຖ້າທົບທວນ", en: "Pending" },
  approved: { lo: "ອະນຸມັດແລ້ວ", en: "Approved" },
  rejected: { lo: "ປະຕິເສດ", en: "Rejected" },
};

export function ApprovalStatsCards({ endpoint }: Props) {
  const { language } = useLanguage();
  const lang = (language ?? "lo") as "lo" | "en";

  const q = useQuery<ApiOk<Stats>>({
    queryKey: [endpoint],
    refetchInterval: 60_000,
  });

  const s = q.data?.data ?? { total: 0, pending: 0, approved: 0, rejected: 0 };

  const cards: Array<{
    key: string;
    label: string;
    value: number;
    icon: typeof LayoutGridIcon;
    textColor: string;
    bgColor: string;
  }> = [
    {
      key: "all",
      label: labels.all[lang],
      value: s.total,
      icon: LayoutGridIcon,
      textColor: "text-[#4F46E5]",
      bgColor: "bg-[#F1F0FF]",
    },
    {
      key: "pending",
      label: labels.pending[lang],
      value: s.pending,
      icon: ClockIcon,
      textColor: "text-[#FF9900]",
      bgColor: "bg-[#FFFAF1]",
    },
    {
      key: "approved",
      label: labels.approved[lang],
      value: s.approved,
      icon: CheckCircle2Icon,
      textColor: "text-[#00C853]",
      bgColor: "bg-[#EEFFF5]",
    },
    {
      key: "rejected",
      label: labels.rejected[lang],
      value: s.rejected,
      icon: XCircleIcon,
      textColor: "text-[#FC4242]",
      bgColor: "bg-[#FFF4F4]",
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <Card
            key={c.key}
            className="p-3 border border-[#DEDDFF] flex items-center justify-between gap-3 rounded-lg"
            data-testid={`stat-card-${c.key}`}
          >
            <div className="flex-1 min-w-0">
              <div className="text-sm text-[#616161] truncate">{c.label}</div>
              <div className="text-2xl font-semibold text-[#4F46E5] mt-1">
                {q.isLoading ? "—" : c.value.toLocaleString()}
              </div>
            </div>
            <div
              className={`h-10 w-10 rounded-md flex items-center justify-center ${c.bgColor}`}
            >
              <Icon className={`h-5 w-5 ${c.textColor}`} />
            </div>
          </Card>
        );
      })}
    </div>
  );
}
