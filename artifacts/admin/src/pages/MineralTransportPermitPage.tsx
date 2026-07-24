import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FileCheckIcon,
  TruckIcon,
  CheckCircleIcon,
  ClockIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  PlusIcon,
  QrCodeIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { RowActionsMenu, getIsAdmin } from "@/components/RowActionsMenu";
import { useToast } from "@/hooks/use-toast";
import { normalizeSearchText } from "@/lib/searchText";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { formatNumber } from "@/lib/utils";


const KPI_CARDS = [
  {
    id: "total",
    labelLo: "ໃບ Permit ທັງໝົດ",
    labelEn: "Total Permits Issued",
    value: "5,842",
    change: "+324",
    up: true,
    icon: FileCheckIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "active",
    labelLo: "ກຳລັງໃຊ້ງານ",
    labelEn: "Active",
    value: "1,245",
    change: "+68",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "pending",
    labelLo: "ລໍຖ້າ",
    labelEn: "Pending Issuance",
    value: "48",
    change: "+12",
    up: false,
    icon: ClockIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "vehicles",
    labelLo: "ລົດທີ່ Permit",
    labelEn: "Permitted Vehicles",
    value: "820",
    change: "+45",
    up: true,
    icon: TruckIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
];
const CHART = [
  { m: "ມ.ກ.", mEn: "Jan", v: 380 },
  { m: "ກ.ພ.", mEn: "Feb", v: 420 },
  { m: "ມີ.ນ.", mEn: "Mar", v: 485 },
  { m: "ເມ.ສ.", mEn: "Apr", v: 445 },
  { m: "ພ.ພ.", mEn: "May", v: 512 },
  { m: "ມິ.ຖ.", mEn: "Jun", v: 498 },
];
const ROWS = [
  {
    id: 1,
    pId: "MTP-2026-5842",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    mineral: "ຄຳ",
    mineralEn: "Gold",
    qty: "12.5 MT",
    truck: "ທ 4521 ນຄ",
    route: "ວຽງຈັນ → ທ່ານາແລ້ງ",
    routeEn: "VTE → Thanaleng",
    issued: "2026-03-14",
    expires: "2026-03-17",
    status: "active",
  },
  {
    id: 2,
    pId: "MTP-2026-5841",
    company: "ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    qty: "45 MT",
    truck: "ທ 8834 ວທ",
    route: "ບໍ່ → ລາວບາວ",
    routeEn: "Mine → Lao Bao",
    issued: "2026-03-14",
    expires: "2026-03-16",
    status: "active",
  },
  {
    id: 3,
    pId: "MTP-2026-5840",
    company: "ຊີໂນ ລາວ",
    companyEn: "Sino Lao Mining",
    mineral: "ທອງແດງ",
    mineralEn: "Copper",
    qty: "38 MT",
    truck: "ທ 2201 ສວ",
    route: "ຊຳເໜືອ → ວັງຕາວ",
    routeEn: "Xieng Khouang → VT",
    issued: "2026-03-13",
    expires: "2026-03-15",
    status: "active",
  },
  {
    id: 4,
    pId: "MTP-2026-5839",
    company: "ລ້ານຊ້າງ ມິເນີ",
    companyEn: "Lane Xang Min.",
    mineral: "ດີບຸກ",
    mineralEn: "Tin",
    qty: "22 MT",
    truck: "ທ 5567 ຂມ",
    route: "ຄຳມ່ວນ → ນາພາວ",
    routeEn: "Khammouane → NP",
    issued: "2026-03-13",
    expires: "2026-03-15",
    status: "expired",
  },
  {
    id: 5,
    pId: "MTP-2026-5838",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    mineral: "ຄຳ",
    mineralEn: "Gold",
    qty: "8.2 MT",
    truck: "ທ 9912 ຈປ",
    route: "ວຽງຈັນ → ທ່ານາແລ້ງ",
    routeEn: "VTE → Thanaleng",
    issued: "2026-03-12",
    expires: "2026-03-14",
    status: "expired",
  },
  {
    id: 6,
    pId: "MTP-2026-5837",
    company: "ແຮ່ທາດລາວ",
    companyEn: "Lao Mineral",
    mineral: "ຊັ້ນລ່າງ",
    mineralEn: "Bauxite",
    qty: "120 MT",
    truck: "ທ 3345 ສວ",
    route: "ອັດຕະປື → ວັງຕາວ",
    routeEn: "Attapeu → VT",
    issued: "2026-03-14",
    expires: "2026-03-18",
    status: "pending",
  },
];
const SB: Record<string, string> = {
  active: "bg-[#dcfce7] text-[#16a34a]",
  expired: "bg-[#fef2f2] text-[#dc2626]",
  pending: "bg-[#fef3c7] text-[#d97706]",
};

export default function MineralTransportPermitPage() {
  const { data: permitOverviewResponse, isLoading } = useQuery<any>({
    queryKey: ["/api/transport/permit-overview"],
  });

  const CHART_DB: typeof CHART = permitOverviewResponse?.data?.CHART || CHART;
  const ROWS_DB: typeof ROWS = permitOverviewResponse?.data?.ROWS || ROWS;

  const { language } = useLanguage();
  const { toast } = useToast();
  const isEn = language === "en";
  const isAdmin = useMemo(() => getIsAdmin(), []);
  const [q, setQ] = useState("");
  const rows = ROWS_DB.filter(
    (r) =>
      !q.trim() ||
      normalizeSearchText(r.company).includes(normalizeSearchText(q)) ||
      r.pId.includes(q) ||
      r.truck.includes(q),
  );
  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-mineral-transport-permit"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Movement Auth" : "ອະນຸຍາດຂົນ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Transport Permit" : "ໃບ Permit"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn ? "Mineral Transport Permits" : "ໃບອະນຸຍາດຂົນສົ່ງແຮ່ທາດ"}
          </h1>
          <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#d97706] px-3 py-1 rounded-full text-xs">
            48 {isEn ? "Pending" : "ລໍຖ້າ"}
          </Badge>
          <Button className="ml-auto gap-2 text-xs rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white">
            <PlusIcon className="size-4" />
            {isEn ? "Issue Permit" : "ອອກໃໝ່"}
          </Button>
        </div>
      </div>
      <div className="flex flex-col gap-4 p-3 sm:p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {KPI_CARDS.map((c) => {
            const I = c.icon;
            return (
              <Card
                key={c.id}
                className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xs text-[#64748b]">
                      {isEn ? c.labelEn : c.labelLo}
                    </p>
                    <p className="text-xl font-bold text-[#1e293b] dark:text-white mt-1">
                      {c.value}
                    </p>
                  </div>
                  <div className={`p-2 rounded-lg ${c.color}`}>
                    <I className={`w-5 h-5 ${c.iconColor}`} />
                  </div>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  <TrendingUpIcon
                    className={`w-4 h-4 ${c.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                  />
                  <span
                    className={`text-sm font-medium ${c.up ? "text-[#16a34a]" : "text-[#dc2626]"}`}
                  >
                    {c.change}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
        <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
          <h3 className="text-base font-semibold text-[#1e293b] dark:text-white mb-4">
            {isEn ? "Monthly Permits Issued" : "ໃບ Permit ລາຍເດືອນ"}
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={CHART_DB}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey={isEn ? "mEn" : "m"} tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar
                dataKey="v"
                name={isEn ? "Permits" : "ໃບ"}
                fill="#4f46e5"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white">
              {isEn ? "Active Transport Permits" : "ໃບ Permit ທີ່ໃຊ້ງານ"}
            </h3>
            <div className="flex gap-2">
              <div className="relative">
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={isEn ? "Search permit / truck..." : "ຄົ້ນຫາ..."}
                  className="h-9 pl-9 pr-3 w-56 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none"
                />
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-lg"
              >
                <DownloadIcon className="size-4" />
                {isEn ? "Export" : "ສົ່ງ"}
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium">ID</th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Mineral" : "ແຮ່"}
                  </th>
                  <th className="text-right py-3 px-2 font-medium">
                    {isEn ? "Qty" : "ປ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Truck" : "ລົດ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Route" : "ເສັ້ນທາງ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Expires" : "ໝົດ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Status" : "ສ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">QR</th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Actions" : "ຈັດການ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className={`border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] ${r.status === "expired" ? "bg-[#fef2f2]/20" : ""}`}
                  >
                    <td className="py-3 px-2 font-mono text-xs text-[#64748b]">
                      {r.pId}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white text-xs">
                      {isEn ? r.companyEn : r.company}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#92400e] text-[10px] px-1.5 py-0.5 rounded-full">
                        {isEn ? r.mineralEn : r.mineral}
                      </Badge>
                    </td>
                    <td className="py-3 px-2 text-right text-xs text-[#64748b]">
                      {formatNumber(r.qty)}
                    </td>
                    <td className="py-3 px-2 text-xs text-[#64748b] font-mono">
                      {r.truck}
                    </td>
                    <td className="py-3 px-2 text-xs text-[#64748b]">
                      {isEn ? r.routeEn : r.route}
                    </td>
                    <td className="py-3 px-2 text-center text-xs text-[#64748b]">
                      {r.expires}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Badge
                        className={`text-[10px] px-1.5 py-0.5 rounded-full ${SB[r.status]}`}
                      >
                        {r.status === "active"
                          ? isEn
                            ? "Active"
                            : "ໃຊ້"
                          : r.status === "expired"
                            ? isEn
                              ? "Expired"
                              : "ໝົດ"
                            : isEn
                              ? "Pending"
                              : "ລໍ"}
                      </Badge>
                    </td>
                    <td className="py-3 px-2 text-center">
                      <QrCodeIcon className="w-4 h-4 text-[#4f46e5] mx-auto cursor-pointer" />
                    </td>
                    <td className="py-3 px-2 text-center">
                      <RowActionsMenu
                        onView={() =>
                          toast({
                            title: "Coming Soon",
                            description:
                              "This feature is currently under development.",
                          })
                        }
                        onEdit={() =>
                          toast({
                            title: "Coming Soon",
                            description:
                              "This feature is currently under development.",
                          })
                        }
                        onDelete={() =>
                          toast({
                            title: "Coming Soon",
                            description:
                              "This feature is currently under development.",
                            variant: "destructive",
                          })
                        }
                        isAdmin={isAdmin}
                      />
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
