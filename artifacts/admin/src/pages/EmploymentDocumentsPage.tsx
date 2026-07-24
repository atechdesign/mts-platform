import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FileTextIcon,
  CheckCircleIcon,
  ClockIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  PlusIcon,
  AlertCircleIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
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

const KPI_CARDS = [
  {
    id: "total",
    labelLo: "ເອກະສານທັງໝົດ",
    labelEn: "Total Documents",
    value: "18,450",
    change: "+620",
    up: true,
    icon: FileTextIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "valid",
    labelLo: "ໃຊ້ງານ",
    labelEn: "Valid",
    value: "16,820",
    change: "91.2%",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "pending",
    labelLo: "ລໍຖ້າກວດ",
    labelEn: "Pending Review",
    value: "842",
    change: "+45",
    up: false,
    icon: ClockIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "expired",
    labelLo: "ໝົດອາຍຸ",
    labelEn: "Expired",
    value: "788",
    change: "-120",
    up: true,
    icon: AlertCircleIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];
const CHART = [
  { t: "ສັນຍາຈ້າງ", tEn: "Contract", v: 4820 },
  { t: "ໃບ Visa", tEn: "Visa/Permit", v: 1183 },
  { t: "ວຸດທິ", tEn: "Qualifications", v: 3640 },
  { t: "ສຸຂະພາບ", tEn: "Health Cert", v: 4825 },
  { t: "ໃບ ID", tEn: "ID Documents", v: 4825 },
  { t: "ອື່ນໆ", tEn: "Others", v: 1157 },
];
const ROWS = [
  {
    id: 1,
    docId: "DOC-2026-1245",
    type: "ສັນຍາຈ້າງ",
    typeEn: "Employment Contract",
    name: "ທ. ສົມສັກ ວິໄລ",
    nameEn: "Somsak Vilai",
    company: "ພູເບ້ຍ",
    companyEn: "Phu Bia",
    submitted: "2026-03-14",
    status: "valid",
    expires: "2028-03-14",
  },
  {
    id: 2,
    docId: "DOC-2026-1244",
    type: "ໃບ Visa",
    typeEn: "Work Visa",
    name: "Zhang Wei",
    nameEn: "Zhang Wei",
    company: "ຊີໂນ ລາວ",
    companyEn: "Sino Lao",
    submitted: "2026-03-13",
    status: "expired",
    expires: "2026-03-15",
  },
  {
    id: 3,
    docId: "DOC-2026-1243",
    type: "ວຸດທິ",
    typeEn: "Qualification Cert",
    name: "ນ. ຄຳລ້ວນ",
    nameEn: "Khamluan",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold",
    submitted: "2026-03-12",
    status: "pending",
    expires: "N/A",
  },
  {
    id: 4,
    docId: "DOC-2026-1242",
    type: "ສຸຂະພາບ",
    typeEn: "Health Certificate",
    name: "Mr. Nguyen Van An",
    nameEn: "Nguyen Van An",
    company: "ພູເບ້ຍ",
    companyEn: "Phu Bia",
    submitted: "2026-03-11",
    status: "valid",
    expires: "2027-03-11",
  },
  {
    id: 5,
    docId: "DOC-2026-1241",
    type: "ສັນຍາຈ້າງ",
    typeEn: "Employment Contract",
    name: "ທ. ບຸນທອງ",
    nameEn: "Boontong",
    company: "ລ້ານຊ້າງ",
    companyEn: "Lane Xang",
    submitted: "2026-03-10",
    status: "valid",
    expires: "2027-03-10",
  },
  {
    id: 6,
    docId: "DOC-2026-1240",
    type: "ໃບ ID",
    typeEn: "ID Document",
    name: "John Smith",
    nameEn: "John Smith",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold",
    submitted: "2026-03-09",
    status: "pending",
    expires: "2031-06-30",
  },
];
const SB: Record<string, string> = {
  valid: "bg-[#dcfce7] text-[#16a34a]",
  pending: "bg-[#fef3c7] text-[#d97706]",
  expired: "bg-[#fef2f2] text-[#dc2626]",
};

export default function EmploymentDocumentsPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [q, setQ] = useState("");
  const rows = ROWS.filter(
    (r) =>
      !q.trim() ||
      normalizeSearchText(r.name).includes(normalizeSearchText(q)) ||
      r.docId.includes(q),
  );
  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-employment-docs"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Workforce" : "ບຸກຄະລາກອນ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "Documents" : "ເອກະສານ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn
              ? "Employment Document Management"
              : "ການຈັດການເອກະສານການຈ້າງ"}
          </h1>
          <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#d97706] px-3 py-1 rounded-full text-xs">
            842 {isEn ? "Pending" : "ລໍຖ້າ"}
          </Badge>
          <Button className="ml-auto gap-2 text-xs rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white">
            <PlusIcon className="size-4" />
            {isEn ? "Upload Doc" : "ອັບໂຫຼດ"}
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
                    className={`w-4 h-4 ${c.up ? "text-[#16a34a]" : "text-[#d97706]"}`}
                  />
                  <span
                    className={`text-sm font-medium ${c.up ? "text-[#16a34a]" : "text-[#d97706]"}`}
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
            {isEn ? "Documents by Type" : "ເອກະສານຕາມປະເພດ"}
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={CHART}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey={isEn ? "tEn" : "t"} tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar
                dataKey="v"
                name={isEn ? "Count" : "ຈຳນວນ"}
                fill="#4f46e5"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white">
              {isEn ? "Recent Documents" : "ເອກະສານລ່າສຸດ"}
            </h3>
            <div className="flex gap-2">
              <div className="relative">
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={isEn ? "Search..." : "ຄົ້ນຫາ..."}
                  className="h-9 pl-9 pr-3 w-52 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none"
                />
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
              </div>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-lg"
              >
                <DownloadIcon className="size-4" />
                {isEn ? "Export" : "ສົ່ງອອກ"}
              </Button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium">ID</th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Type" : "ປະເພດ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Employee" : "ພະນັກງານ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Submitted" : "ສົ່ງ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Expires" : "ໝົດ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Status" : "ສະຖານະ"}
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
                      {r.docId}
                    </td>
                    <td className="py-3 px-2 text-xs text-[#64748b]">
                      {isEn ? r.typeEn : r.type}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white">
                      {isEn ? r.nameEn : r.name}
                    </td>
                    <td className="py-3 px-2 text-xs text-[#64748b]">
                      {isEn ? r.companyEn : r.company}
                    </td>
                    <td className="py-3 px-2 text-center text-xs text-[#64748b]">
                      {r.submitted}
                    </td>
                    <td className="py-3 px-2 text-center text-xs text-[#64748b]">
                      {r.expires}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Badge
                        className={`text-[10px] px-2 py-0.5 rounded-full ${SB[r.status]}`}
                      >
                        {r.status === "valid"
                          ? isEn
                            ? "Valid"
                            : "ໃຊ້ງານ"
                          : r.status === "pending"
                            ? isEn
                              ? "Pending"
                              : "ລໍຖ້າ"
                            : isEn
                              ? "Expired"
                              : "ໝົດ"}
                      </Badge>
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
