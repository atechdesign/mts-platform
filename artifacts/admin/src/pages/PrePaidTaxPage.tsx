import { useState } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  BanknoteIcon,
  SearchIcon,
  PlusIcon,
  CheckCircleIcon,
  ClockIcon,
  ReceiptIcon,
  TrendingUpIcon,
  WalletIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { fetchSystemConfig } from "@/lib/systemConfig";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";


interface PrepaidTaxConfig {
  records: typeof DEFAULT_PREPAID;
}

const DEFAULT_PREPAID = [
  {
    id: "PPT-001",
    company: "AIDC",
    mineral: "ທອງຄຳ",
    rate: "5,000,000 ກີບ/ໂຕນ",
    qty: "150 ໂຕນ",
    total: "750,000,000 ກີບ",
    status: "paid",
    date: "2026-03-01",
  },
  {
    id: "PPT-002",
    company: "Phu Bia Mining",
    mineral: "ທອງແດງ",
    rate: "2,500,000 ກີບ/ໂຕນ",
    qty: "400 ໂຕນ",
    total: "1,000,000,000 ກີບ",
    status: "paid",
    date: "2026-03-02",
  },
  {
    id: "PPT-003",
    company: "MMG LXML",
    mineral: "ແຮ່ເຫຼັກ",
    rate: "800,000 ກີບ/ໂຕນ",
    qty: "1,000 ໂຕນ",
    total: "800,000,000 ກີບ",
    status: "pending",
    date: "2026-03-10",
  },
  {
    id: "PPT-004",
    company: "Lane Xang Minerals",
    mineral: "ຖ່ານຫີນ",
    rate: "500,000 ກີບ/ໂຕນ",
    qty: "2,000 ໂຕນ",
    total: "1,000,000,000 ກີບ",
    status: "overdue",
    date: "2026-02-15",
  },
];

const statusMap: Record<
  string,
  { label: string; labelEn: string; color: string }
> = {
  paid: {
    label: "ຈ່າຍແລ້ວ",
    labelEn: "Paid",
    color:
      "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  },
  pending: {
    label: "ລໍຖ້າ",
    labelEn: "Pending",
    color:
      "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  },
  overdue: {
    label: "ເກີນກຳນົດ",
    labelEn: "Overdue",
    color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  },
};

export function PrePaidTaxPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { data: pageConfig } = useQuery<PrepaidTaxConfig | null>({
    queryKey: ["/api/system-config", "prepaid_tax_page"],
    queryFn: () => fetchSystemConfig<PrepaidTaxConfig>("prepaid_tax_page"),
    staleTime: 60_000,
  });
  const [search, setSearch] = useState("");
  const isLao = language === "lo";
  const records = pageConfig?.records ?? [];

  const filtered = records.filter(
    (p) =>
      normalizeSearchText(p.company).includes(normalizeSearchText(search)) ||
      normalizeSearchText(p.id).includes(normalizeSearchText(search)),
  );
  const toAmount = (value: string) =>
    Number(value.replace(/[^\d.-]/g, "").replace(/^0+/, "") || 0);
  const totalAmount = records.reduce((sum, item) => sum + toAmount(item.total), 0);
  const collectedAmount = records
    .filter((item) => item.status === "paid")
    .reduce((sum, item) => sum + toAmount(item.total), 0);
  const pendingAmount = records
    .filter((item) => item.status === "pending")
    .reduce((sum, item) => sum + toAmount(item.total), 0);
  const overdueAmount = records
    .filter((item) => item.status === "overdue")
    .reduce((sum, item) => sum + toAmount(item.total), 0);

  const stats = [
    {
      label: isLao ? "ອາກອນລ່ວງໜ້າລວມ" : "Total Pre-paid Tax",
      value: (totalAmount / 1_000_000_000).toFixed(2),
      sub: "ກີບ",
      icon: BanknoteIcon,
      color: "text-[#4f46e5]",
      bg: "bg-[#eef2ff]",
    },
    {
      label: isLao ? "ຈ່າຍແລ້ວ" : "Collected",
      value: (collectedAmount / 1_000_000_000).toFixed(2),
      sub: "ກີບ",
      icon: CheckCircleIcon,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: isLao ? "ລໍຖ້າ" : "Pending",
      value: (pendingAmount / 1_000_000_000).toFixed(2),
      sub: "ກີບ",
      icon: ClockIcon,
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
    {
      label: isLao ? "ເກີນກຳນົດ" : "Overdue",
      value: (overdueAmount / 1_000_000_000).toFixed(2),
      sub: "ກີບ",
      icon: WalletIcon,
      color: "text-red-600",
      bg: "bg-red-50",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]">
      <div className="max-w-[1400px] mx-auto p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1
              className="text-2xl font-bold text-[#1e293b] dark:text-white"
              data-testid="text-page-title"
            >
              {isLao
                ? "ເກັບອາກອນລ່ວງໜ້າ (Pre-paid Tax)"
                : "Pre-paid Tax System"}
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5 ">
              {isLao
                ? "ກົນໄກເກັບອາກອນລ່ວງໜ້າຕໍ່ໂຕນ ກ່ອນອອກໃບເຄື່ອນຍ້າຍ"
                : "Pre-collect tax per ton before issuing transfer permits"}
            </p>
          </div>
          <Button
            className="bg-[#4f46e5] text-white rounded-xl gap-2"
            data-testid="button-create-prepaid"
          >
            <PlusIcon className="w-4 h-4" />
            {isLao ? "ສ້າງໃບເກັບເງິນ" : "Create Collection"}
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {stats.map((s, i) => (
            <Card
              key={i}
              className="p-4 bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl"
              data-testid={`card-stat-${i}`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-xl ${s.bg} dark:bg-opacity-20 flex items-center justify-center`}
                >
                  <s.icon className={`w-5 h-5 ${s.color}`} />
                </div>
                <div>
                  <p className="text-[12px] text-[#64748b] dark:text-[#94a3b8] ">
                    {s.label}
                  </p>
                  <p className="text-xl font-bold text-[#1e293b] dark:text-white">
                    {s.value}{" "}
                    <span className="text-xs font-normal text-[#94a3b8]">
                      {s.sub}
                    </span>
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <h2 className="text-base font-semibold text-[#1e293b] dark:text-white ">
              {isLao ? "ລາຍການເກັບອາກອນລ່ວງໜ້າ" : "Pre-paid Tax Records"}
            </h2>
            <div className="relative w-full sm:w-64">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
              <Input
                placeholder={isLao ? "ຄົ້ນຫາ..." : "Search..."}
                className="pl-9 rounded-xl"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                data-testid="input-search"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#f8fafc] dark:bg-[#141625]">
                  <th className="text-left px-4 py-3 text-[#64748b] font-medium">
                    {isLao ? "ລະຫັດ" : "ID"}
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-medium">
                    {isLao ? "ບໍລິສັດ" : "Company"}
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-medium">
                    {isLao ? "ແຮ່ທາດ" : "Mineral"}
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-medium">
                    {isLao ? "ອັດຕາ" : "Rate"}
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-medium">
                    {isLao ? "ປະລິມານ" : "Qty"}
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-medium">
                    {isLao ? "ລວມ" : "Total"}
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-medium">
                    {isLao ? "ສະຖານະ" : "Status"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const st = statusMap[p.status];
                  return (
                    <tr
                      key={p.id}
                      className="border-t border-[#f1f5f9] dark:border-[#1e2235]"
                      data-testid={`row-${p.id}`}
                    >
                      <td className="px-4 py-3 font-mono text-[#4f46e5] font-medium">
                        {p.id}
                      </td>
                      <td className="px-4 py-3 text-[#1e293b] dark:text-white">
                        {p.company}
                      </td>
                      <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8]">
                        {p.mineral}
                      </td>
                      <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8]">
                        {p.rate}
                      </td>
                      <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8]">
                        {formatNumber(p.qty)}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#1e293b] dark:text-white">
                        {formatNumber(p.total)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          className={`${st.color} border-0 rounded-lg text-[11px]`}
                        >
                          {isLao ? st.label : st.labelEn}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
