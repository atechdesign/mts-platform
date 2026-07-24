import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  TargetIcon,
  TrendingUpIcon,
  BarChart3Icon,
  SearchIcon,
  DownloadIcon,
  CheckCircleIcon,
  ClockIcon,
  AlertTriangleIcon,
  CalendarIcon,
  PickaxeIcon,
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
} from "recharts";
import { formatNumber } from "@/lib/utils";


const KPI_CARDS = [
  {
    id: "total-quota",
    labelLo: "ເພດານລວມ",
    labelEn: "Total Annual Quota (MT)",
    value: 12500000,
    change: "+5.2%",
    up: true,
    icon: TargetIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "allocated",
    labelLo: "ຈັດສັນແລ້ວ",
    labelEn: "Allocated",
    value: 10200000,
    change: "81.6%",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "remaining",
    labelLo: "ຍັງເຫຼືອ",
    labelEn: "Remaining",
    value: 2300000,
    change: "18.4%",
    up: true,
    icon: BarChart3Icon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "minerals",
    labelLo: "ປະເພດແຮ່ທາດ",
    labelEn: "Mineral Types Regulated",
    value: 28,
    change: "+2",
    up: true,
    icon: PickaxeIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
];

const MINERAL_QUOTAS = [
  {
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    quota: 4500000,
    allocated: 3800000,
    used: 3200000,
  },
  {
    mineral: "ຄຳ",
    mineralEn: "Gold",
    quota: 85000,
    allocated: 72000,
    used: 65000,
  },
  {
    mineral: "ເງິນ",
    mineralEn: "Silver",
    quota: 120000,
    allocated: 95000,
    used: 82000,
  },
  {
    mineral: "ດີບຸກ",
    mineralEn: "Tin",
    quota: 2800000,
    allocated: 2200000,
    used: 1900000,
  },
  {
    mineral: "ສັງກະສີ",
    mineralEn: "Zinc",
    quota: 1800000,
    allocated: 1500000,
    used: 1300000,
  },
  {
    mineral: "ແຮ່ເຫຼັກ",
    mineralEn: "Iron Ore",
    quota: 3200000,
    allocated: 2600000,
    used: 2100000,
  },
];

const RECORDS = [
  {
    id: 1,
    year: 2026,
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    quota: "4,500,000 MT",
    status: "approved",
    approvedBy: "ກົມທໍລະນີສາດ",
    approvedByEn: "Dept. of Geology",
    approvedDate: "2025-12-15",
    resolution: "ມ.ຕ. #0245/2025",
    resolutionEn: "Res. #0245/2025",
  },
  {
    id: 2,
    year: 2026,
    mineral: "ຄຳ",
    mineralEn: "Gold",
    quota: "85,000 MT",
    status: "approved",
    approvedBy: "ກົມທໍລະນີສາດ",
    approvedByEn: "Dept. of Geology",
    approvedDate: "2025-12-15",
    resolution: "ມ.ຕ. #0245/2025",
    resolutionEn: "Res. #0245/2025",
  },
  {
    id: 3,
    year: 2026,
    mineral: "ເງິນ",
    mineralEn: "Silver",
    quota: "120,000 MT",
    status: "approved",
    approvedBy: "ກົມທໍລະນີສາດ",
    approvedByEn: "Dept. of Geology",
    approvedDate: "2025-12-15",
    resolution: "ມ.ຕ. #0246/2025",
    resolutionEn: "Res. #0246/2025",
  },
  {
    id: 4,
    year: 2026,
    mineral: "ດີບຸກ",
    mineralEn: "Tin",
    quota: "2,800,000 MT",
    status: "approved",
    approvedBy: "ກົມທໍລະນີສາດ",
    approvedByEn: "Dept. of Geology",
    approvedDate: "2025-12-18",
    resolution: "ມ.ຕ. #0248/2025",
    resolutionEn: "Res. #0248/2025",
  },
  {
    id: 5,
    year: 2027,
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    quota: "4,800,000 MT",
    status: "pending",
    approvedBy: "-",
    approvedByEn: "-",
    approvedDate: "-",
    resolution: "-",
    resolutionEn: "-",
  },
];

const fmtT = (v: number) => `${(v / 1000000).toFixed(1)}M`;

export function MasterQuotaPage() {
  const { language } = useLanguage();
  const isEn = language === "en";

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-master-quota"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "MOIC Policy" : "ກົມທໍລະນີສາດ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Master Quota" : "ເພດານການຂຸດຄົ້ນ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1
            className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]"
            data-testid="heading"
          >
            {isEn ? "Yearly Master Quota" : "ເພດານການຂຸດຄົ້ນລວມປະຈຳປີ"}
          </h1>
          <Badge className="bg-[#eeedff] hover:bg-[#eeedff] text-[#4f46e5] px-3 py-1 rounded-full text-xs">
            <CalendarIcon className="size-3 mr-1 inline" />
            2026
          </Badge>
          <Button
            variant="outline"
            className="ml-auto gap-2 text-xs rounded-lg"
          >
            <DownloadIcon className="size-4" />
            <span>{isEn ? "Export" : "ສົ່ງອອກ"}</span>
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_CARDS.map((c) => {
            const I = c.icon;
            return (
              <Card
                key={c.id}
                className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl"
                data-testid={`card-${c.id}`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-[#64748b]">
                      {isEn ? c.labelEn : c.labelLo}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white mt-1">
                      {c.value > 100000
                        ? `${(c.value / 1000000).toFixed(1)}M MT`
                        : c.value.toLocaleString()}
                    </p>
                  </div>
                  <div className={`p-2 rounded-lg ${c.color}`}>
                    <I className={`w-5 h-5 ${c.iconColor}`} />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  <TrendingUpIcon className="w-4 h-4 text-[#16a34a]" />
                  <span className="text-sm font-medium text-[#16a34a]">
                    {c.change}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>

        <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn ? "Quota Allocation vs Usage" : "ການຈັດສັນ vs ການນຳໃຊ້ໂຄຕ້າ"}
          </h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={MINERAL_QUOTAS}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey={isEn ? "mineralEn" : "mineral"}
                tick={{ fontSize: 12 }}
              />
              <YAxis tickFormatter={fmtT} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: number) => `${v.toLocaleString()} MT`} />
              <Legend />
              <Bar
                dataKey="quota"
                name={isEn ? "Quota" : "ເພດານ"}
                fill="#e2e8f0"
                radius={[2, 2, 0, 0]}
              />
              <Bar
                dataKey="allocated"
                name={isEn ? "Allocated" : "ຈັດສັນ"}
                fill="#4f46e5"
                radius={[2, 2, 0, 0]}
              />
              <Bar
                dataKey="used"
                name={isEn ? "Used" : "ໃຊ້ແລ້ວ"}
                fill="#16a34a"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card
          className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl"
          data-testid="table-quotas"
        >
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn ? "Quota Approval Records" : "ບັນທຶກການອະນຸມັດເພດານ"}
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Year" : "ປີ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Mineral" : "ແຮ່ທາດ"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Quota" : "ເພດານ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Status" : "ສະຖານະ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Approved By" : "ອະນຸມັດໂດຍ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Date" : "ວັນທີ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Resolution" : "ມະຕິ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {RECORDS.map((r) => (
                  <tr
                    key={r.id}
                    className="border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                    data-testid={`row-${r.id}`}
                  >
                    <td className="py-3 px-2 font-semibold text-[#1e293b] dark:text-white">
                      {r.year}
                    </td>
                    <td className="py-3 px-2 text-[#1e293b] dark:text-white">
                      {isEn ? r.mineralEn : r.mineral}
                    </td>
                    <td className="py-3 px-2 text-right font-semibold text-[#1e293b] dark:text-white">
                      {formatNumber(r.quota)}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Badge
                        className={`text-[10px] px-2 py-0.5 rounded-full ${r.status === "approved" ? "bg-[#dcfce7] text-[#16a34a]" : "bg-[#fef3c7] text-[#d97706]"}`}
                      >
                        {r.status === "approved"
                          ? isEn
                            ? "Approved"
                            : "ອະນຸມັດ"
                          : isEn
                            ? "Pending"
                            : "ລໍຖ້າ"}
                      </Badge>
                    </td>
                    <td className="py-3 px-2 text-[#64748b]">
                      {isEn ? r.approvedByEn : r.approvedBy}
                    </td>
                    <td className="py-3 px-2 text-center text-[#64748b] text-xs">
                      {r.approvedDate}
                    </td>
                    <td className="py-3 px-2 text-[#64748b] text-xs">
                      {isEn ? r.resolutionEn : r.resolution}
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
