import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@admin/components/ui/card";
import { Badge } from "@admin/components/ui/badge";
import { Button } from "@admin/components/ui/button";
import {
  PenLineIcon,
  CheckCircleIcon,
  ClockIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  UserCheckIcon,
  ShieldCheckIcon,
} from "lucide-react";
import { useLanguage } from "@admin/lib/useLanguage";
import { normalizeSearchText } from "@admin/lib/searchText";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const KPI_CARDS = [
  {
    id: "total",
    labelLo: "ລໍຖ້າລາຍເຊັນ",
    labelEn: "Awaiting Signature",
    value: "124",
    change: "+28",
    up: false,
    icon: ClockIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "signed",
    labelLo: "ເຊັນແລ້ວ",
    labelEn: "Signed",
    value: "8,245",
    change: "+325",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "pending-review",
    labelLo: "ລໍຖ້າກວດ",
    labelEn: "In Review",
    value: "38",
    change: "+8",
    up: false,
    icon: UserCheckIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "verified",
    labelLo: "ຢືນຢັນຄວາມຖືກຕ້ອງ",
    labelEn: "Verified Signatures",
    value: "7,982",
    change: "96.8%",
    up: true,
    icon: ShieldCheckIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
];
const CHART = [
  { m: "ມ.ກ.", mEn: "Jan", signed: 620, rejected: 12 },
  { m: "ກ.ພ.", mEn: "Feb", signed: 680, rejected: 15 },
  { m: "ມີ.ນ.", mEn: "Mar", signed: 745, rejected: 18 },
  { m: "ເມ.ສ.", mEn: "Apr", signed: 710, rejected: 14 },
  { m: "ພ.ພ.", mEn: "May", signed: 820, rejected: 20 },
  { m: "ມິ.ຖ.", mEn: "Jun", signed: 795, rejected: 16 },
];
const ROWS = [
  {
    id: 1,
    docId: "ESIG-2026-0124",
    certId: "CERT-12478",
    type: "ໃບ Lab",
    typeEn: "Lab Certificate",
    company: "ລ້ານຊ້າງ ມິເນີ",
    companyEn: "Lane Xang Min.",
    submitted: "2026-03-14 08:30",
    level: "ຫົວໜ້າກົມ",
    levelEn: "Director",
    assignee: "ທ. ສ.ວ.",
    assigneeEn: "S.V.",
    status: "pending",
    priority: "high",
  },
  {
    id: 2,
    docId: "ESIG-2026-0123",
    certId: "CERT-12477",
    type: "ໃບ Origin",
    typeEn: "Origin Cert",
    company: "ຊີໂນ ລາວ",
    companyEn: "Sino Lao",
    submitted: "2026-03-13 15:20",
    level: "ຫົວໜ້າກົມ",
    levelEn: "Director",
    assignee: "ທ. ກ.ພ.",
    assigneeEn: "K.P.",
    status: "signed",
    priority: "normal",
  },
  {
    id: 3,
    docId: "ESIG-2026-0122",
    certId: "CERT-12450",
    type: "ໃບ Env.",
    typeEn: "Environmental Cert",
    company: "ລ້ານຊ້າງ ມິເນີ",
    companyEn: "Lane Xang Min.",
    submitted: "2026-03-13 10:45",
    level: "ລັດຖະມົນຕີ",
    levelEn: "Minister",
    assignee: "ທ. ລ.ວ.",
    assigneeEn: "L.V.",
    status: "in-review",
    priority: "high",
  },
  {
    id: 4,
    docId: "ESIG-2026-0121",
    certId: "CERT-12445",
    type: "ໃບ Transport",
    typeEn: "Transport Cert",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold",
    submitted: "2026-03-12 14:00",
    level: "ຫົວໜ້າພະແນກ",
    levelEn: "Dept Head",
    assignee: "ທ. ວ.ພ.",
    assigneeEn: "V.P.",
    status: "signed",
    priority: "normal",
  },
  {
    id: 5,
    docId: "ESIG-2026-0120",
    certId: "CERT-12440",
    type: "ໃບ Lab",
    typeEn: "Lab Certificate",
    company: "ພູເບ້ຍ",
    companyEn: "Phu Bia",
    submitted: "2026-03-12 09:15",
    level: "ຫົວໜ້າກົມ",
    levelEn: "Director",
    assignee: "ທ. ສ.ວ.",
    assigneeEn: "S.V.",
    status: "signed",
    priority: "normal",
  },
  {
    id: 6,
    docId: "ESIG-2026-0119",
    certId: "CERT-12435",
    type: "ໃບ E-Permit",
    typeEn: "E-Permit",
    company: "ແຮ່ທາດລາວ",
    companyEn: "Lao Mineral",
    submitted: "2026-03-11 16:30",
    level: "ຫົວໜ້າພະແນກ",
    levelEn: "Dept Head",
    assignee: "ທ. ບ.ທ.",
    assigneeEn: "B.T.",
    status: "pending",
    priority: "normal",
  },
];
const SB: Record<string, string> = {
  signed: "bg-[#dcfce7] text-[#16a34a]",
  pending: "bg-[#fef3c7] text-[#d97706]",
  "in-review": "bg-[#eef2ff] text-[#4f46e5]",
};

export default function ESignatureApprovalPage() {
  const { data: esigResponse, isLoading } = useQuery<any>({
    queryKey: ["/api/master-data/esignature-approval"],
  });

  const CHART_DB: typeof CHART = esigResponse?.data?.CHART || CHART;
  const ROWS_DB: typeof ROWS = esigResponse?.data?.ROWS || ROWS;

  const { language } = useLanguage();
  const isEn = language === "en";
  const [q, setQ] = useState("");
  const rows = ROWS_DB.filter(
    (r) =>
      !q.trim() ||
      normalizeSearchText(r.company).includes(normalizeSearchText(q)) ||
      r.docId.includes(q) ||
      r.certId.includes(q),
  );
  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-esignature"
    >
      <div className="sticky top-[64px] pt-[18px] z-10 backdrop-blur-sm flex flex-col gap-3 pb-3 px-3 sm:px-6 bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 text-sm text-[#64748b]">
          <span>{isEn ? "Home" : "ໜ້າຫຼັກ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span>{isEn ? "Certificates" : "ໃບຢັ້ງ"}</span>
          <span className="text-[#374151] dark:text-[#9ca3af] mx-2 select-none font-normal">
            &gt;
          </span>
          <span className="text-[#4f46e5] font-medium">
            {isEn ? "E-Signature" : "ລາຍເຊັນ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn
              ? "E-Signature Approval Queue"
              : "ຄິວອະນຸມັດດ້ວຍລາຍເຊັນດິຈິຕອນ"}
          </h1>
          <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#d97706] px-3 py-1 rounded-full text-xs">
            124 {isEn ? "Pending" : "ລໍຖ້າ"}
          </Badge>
          <Button
            variant="outline"
            className="ml-auto gap-2 text-xs rounded-lg"
          >
            <DownloadIcon className="size-4" />
            {isEn ? "Export" : "ດາວໂຫຼດ"}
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
            {isEn ? "Monthly Signatures" : "ລາຍເຊັນລາຍເດືອນ"}
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={CHART_DB}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey={isEn ? "mEn" : "m"} tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar
                dataKey="signed"
                name={isEn ? "Signed" : "ເຊັນ"}
                fill="#16a34a"
                radius={[2, 2, 0, 0]}
              />
              <Bar
                dataKey="rejected"
                name={isEn ? "Returned" : "ສົ່ງຄືນ"}
                fill="#dc2626"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card className="p-4 shadow-none border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] rounded-xl">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white">
              {isEn ? "Signature Queue" : "ຄິວລາຍເຊັນ"}
            </h3>
            <div className="relative">
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={isEn ? "Search..." : "ຄົ້ນຫາ..."}
                className="h-9 pl-9 pr-3 w-52 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none"
              />
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#334155] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-medium">Doc ID</th>
                  <th className="text-left py-3 px-2 font-medium">Cert</th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Type" : "ປ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Company" : "ບ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Level" : "ລະດັບ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Assignee" : "ຜູ້ເຊັນ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Priority" : "ດ່ວນ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Status" : "ສ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Action" : "ດ"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className={`border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] ${r.priority === "high" ? "bg-[#fef3c7]/10" : ""}`}
                  >
                    <td className="py-3 px-2 font-mono text-xs text-[#64748b]">
                      {r.docId}
                    </td>
                    <td className="py-3 px-2 font-mono text-xs text-[#4f46e5]">
                      {r.certId}
                    </td>
                    <td className="py-3 px-2 text-xs text-[#64748b]">
                      {isEn ? r.typeEn : r.type}
                    </td>
                    <td className="py-3 px-2 text-xs font-medium text-[#1e293b] dark:text-white">
                      {isEn ? r.companyEn : r.company}
                    </td>
                    <td className="py-3 px-2 text-xs text-[#64748b]">
                      {isEn ? r.levelEn : r.level}
                    </td>
                    <td className="py-3 px-2 text-xs text-[#64748b]">
                      {isEn ? r.assigneeEn : r.assignee}
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Badge
                        className={`text-[10px] px-1.5 py-0.5 rounded-full ${r.priority === "high" ? "bg-[#fef2f2] text-[#dc2626]" : "bg-[#f1f5f9] text-[#64748b]"}`}
                      >
                        {r.priority === "high"
                          ? isEn
                            ? "High"
                            : "ດ່ວນ"
                          : isEn
                            ? "Normal"
                            : "ປົກກະຕິ"}
                      </Badge>
                    </td>
                    <td className="py-3 px-2 text-center">
                      <Badge
                        className={`text-[10px] px-1.5 py-0.5 rounded-full ${SB[r.status]}`}
                      >
                        {r.status === "signed"
                          ? isEn
                            ? "Signed"
                            : "ເຊັນ"
                          : r.status === "pending"
                            ? isEn
                              ? "Pending"
                              : "ລໍ"
                            : isEn
                              ? "In Review"
                              : "ກວດ"}
                      </Badge>
                    </td>
                    <td className="py-3 px-2 text-center">
                      {r.status === "pending" && (
                        <button className="px-2 py-0.5 rounded-md bg-[#4f46e5] text-white text-[10px] font-medium flex items-center gap-1 mx-auto">
                          <PenLineIcon className="size-3" />
                          {isEn ? "Sign" : "ເຊັນ"}
                        </button>
                      )}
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
