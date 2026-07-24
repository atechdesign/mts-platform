import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  AwardIcon,
  CheckCircleIcon,
  ClockIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  PlusIcon,
  QrCodeIcon,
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
    labelLo: "ໃບຢັ້ງຢືນທັງໝົດ",
    labelEn: "Total Certificates",
    value: "12,480",
    change: "+842",
    up: true,
    icon: AwardIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "active",
    labelLo: "ໃຊ້ງານ",
    labelEn: "Active",
    value: "8,245",
    change: "+325",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "pending",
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
    id: "expired",
    labelLo: "ໝົດອາຍຸ",
    labelEn: "Expired",
    value: "4,111",
    change: "-215",
    up: true,
    icon: DownloadIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];
const CHART = [
  { t: "ໃບ Permit ຂົນ", tEn: "Transport", v: 5842 },
  { t: "ໃບ E-Permit", tEn: "E-Permit", v: 2480 },
  { t: "ໃບ Lab", tEn: "Lab Cert", v: 1845 },
  { t: "ໃບ Origin", tEn: "Origin Cert", v: 1245 },
  { t: "ໃບ Env.", tEn: "Env. Cert", v: 680 },
  { t: "ອື່ນໆ", tEn: "Others", v: 388 },
];
const ROWS = [
  {
    id: 1,
    certId: "CERT-2026-12480",
    type: "ໃບ Permit ຂົນ",
    typeEn: "Transport Permit",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    recipient: "ທ. ສົມສັກ ວ.",
    recipientEn: "Somsak V.",
    issued: "2026-03-14",
    expires: "2026-03-17",
    signer: "ຫົວໜ້າ ຂ.",
    signerEn: "Dir. K.",
    status: "active",
  },
  {
    id: 2,
    certId: "CERT-2026-12479",
    type: "ໃບ E-Permit",
    typeEn: "E-Permit",
    company: "ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    recipient: "ທ. ຄຳ ພ.",
    recipientEn: "Kham P.",
    issued: "2026-03-13",
    expires: "2026-03-16",
    signer: "ຫົວໜ້າ ຂ.",
    signerEn: "Dir. K.",
    status: "active",
  },
  {
    id: 3,
    certId: "CERT-2026-12478",
    type: "ໃບ Lab",
    typeEn: "Lab Certificate",
    company: "ລ້ານຊ້າງ ມິເນີ",
    companyEn: "Lane Xang Min.",
    recipient: "ນ. ວັນ ສ.",
    recipientEn: "Van S.",
    issued: "2026-03-13",
    expires: "2027-03-13",
    signer: "ລໍຖ້າ",
    signerEn: "Pending",
    status: "pending",
  },
  {
    id: 4,
    certId: "CERT-2026-12477",
    type: "ໃບ Origin",
    typeEn: "Certificate of Origin",
    company: "ຊີໂນ ລາວ",
    companyEn: "Sino Lao Mining",
    recipient: "ບໍລິສັດ ຊີໂນ",
    recipientEn: "Sino Lao Co.",
    issued: "2026-03-12",
    expires: "2026-04-12",
    signer: "ຫົວໜ້າ ກ.",
    signerEn: "Dir. G.",
    status: "active",
  },
  {
    id: 5,
    certId: "CERT-2026-12450",
    type: "ໃບ Env.",
    typeEn: "Environmental Cert",
    company: "ລ້ານຊ້າງ ມິເນີ",
    companyEn: "Lane Xang Min.",
    recipient: "ບໍລິສັດ",
    recipientEn: "Company",
    issued: "2026-03-01",
    expires: "2027-03-01",
    signer: "ລໍຖ້າ",
    signerEn: "Pending",
    status: "pending",
  },
  {
    id: 6,
    certId: "CERT-2025-11200",
    type: "ໃບ Permit ຂົນ",
    typeEn: "Transport Permit",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    recipient: "ທ. ບ.ທ.",
    recipientEn: "B.T.",
    issued: "2025-12-01",
    expires: "2025-12-03",
    signer: "ຫົວໜ້າ ຂ.",
    signerEn: "Dir. K.",
    status: "expired",
  },
];
const SB: Record<string, string> = {
  active: "bg-[#dcfce7] text-[#16a34a]",
  pending: "bg-[#fef3c7] text-[#d97706]",
  expired: "bg-[#fef2f2] text-[#dc2626]",
};

export default function CertificateGenerationPage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [q, setQ] = useState("");
  const rows = ROWS.filter(
    (r) =>
      !q.trim() ||
      normalizeSearchText(r.company).includes(normalizeSearchText(q)) ||
      r.certId.includes(q),
  );
  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-cert-generation"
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
            {isEn ? "Generation" : "ອອກໃບ"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn ? "Certificate Generation" : "ການອອກໃບຢັ້ງຢືນ"}
          </h1>
          <Badge className="bg-[#fef3c7] hover:bg-[#fef3c7] text-[#d97706] px-3 py-1 rounded-full text-xs">
            124 {isEn ? "Pending" : "ລໍຖ້າ"}
          </Badge>
          <Button className="ml-auto gap-2 text-xs rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white">
            <PlusIcon className="size-4" />
            {isEn ? "Issue Certificate" : "ອອກໃໝ່"}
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
            {isEn ? "Certificates by Type" : "ໃບຕາມປະເພດ"}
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
              {isEn ? "Certificate Registry" : "ທະບຽນໃບຢັ້ງ"}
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
                  <th className="text-left py-3 px-2 font-medium">ID</th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Type" : "ປ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  <th className="text-left py-3 px-2 font-medium">
                    {isEn ? "Signer" : "ເຊັນ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Issued" : "ອອກ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Expires" : "ໝົດ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">
                    {isEn ? "Status" : "ສ"}
                  </th>
                  <th className="text-center py-3 px-2 font-medium">QR</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr
                    key={r.id}
                    className={`border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] ${r.status === "expired" ? "bg-[#fef2f2]/10" : ""}`}
                  >
                    <td className="py-3 px-2 font-mono text-xs text-[#64748b]">
                      {r.certId}
                    </td>
                    <td className="py-3 px-2 text-xs text-[#64748b]">
                      {isEn ? r.typeEn : r.type}
                    </td>
                    <td className="py-3 px-2 font-medium text-[#1e293b] dark:text-white text-xs">
                      {isEn ? r.companyEn : r.company}
                    </td>
                    <td className="py-3 px-2 text-xs text-[#64748b]">
                      {isEn ? r.signerEn : r.signer}
                    </td>
                    <td className="py-3 px-2 text-center text-xs text-[#64748b]">
                      {r.issued}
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
                            : "ໃຊ"
                          : r.status === "pending"
                            ? isEn
                              ? "Pending"
                              : "ລໍ"
                            : isEn
                              ? "Expired"
                              : "ໝົດ"}
                      </Badge>
                    </td>
                    <td className="py-3 px-2 text-center">
                      <QrCodeIcon className="w-4 h-4 text-[#4f46e5] mx-auto cursor-pointer" />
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
