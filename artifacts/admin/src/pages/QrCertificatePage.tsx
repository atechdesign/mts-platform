import { useState, useRef, useEffect } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  QrCodeIcon,
  CheckCircleIcon,
  ScanIcon,
  TrendingUpIcon,
  SearchIcon,
  DownloadIcon,
  XCircleIcon,
  SlidersHorizontalIcon,
  EyeIcon,
  PencilIcon,
  Trash2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";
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
    labelLo: "QR ທີ່ສ້າງ",
    labelEn: "QR Codes Generated",
    value: "12,480",
    change: "+842",
    up: true,
    icon: QrCodeIcon,
    color: "bg-[#eef2ff]",
    iconColor: "text-[#4f46e5]",
  },
  {
    id: "active",
    labelLo: "ໃຊ້ງານ",
    labelEn: "Active QR",
    value: "8,245",
    change: "+325",
    up: true,
    icon: CheckCircleIcon,
    color: "bg-[#f0fdf4]",
    iconColor: "text-[#16a34a]",
  },
  {
    id: "scans",
    labelLo: "ການສະແກນ (7 ວັນ)",
    labelEn: "Scans (7 days)",
    value: "2,842",
    change: "+15.2%",
    up: true,
    icon: ScanIcon,
    color: "bg-[#fef3c7]",
    iconColor: "text-[#d97706]",
  },
  {
    id: "invalid",
    labelLo: "QR ປອມ/ໝົດ",
    labelEn: "Invalid/Expired",
    value: "48",
    change: "-12",
    up: true,
    icon: XCircleIcon,
    color: "bg-[#fef2f2]",
    iconColor: "text-[#dc2626]",
  },
];
const CHART = [
  { m: "ມ.ກ.", mEn: "Jan", gen: 980, scanned: 4200 },
  { m: "ກ.ພ.", mEn: "Feb", gen: 1050, scanned: 4800 },
  { m: "ມີ.ນ.", mEn: "Mar", gen: 1245, scanned: 5420 },
  { m: "ເມ.ສ.", mEn: "Apr", gen: 1120, scanned: 4980 },
  { m: "ພ.ພ.", mEn: "May", gen: 1380, scanned: 6200 },
  { m: "ມິ.ຖ.", mEn: "Jun", gen: 1320, scanned: 5840 },
];
const ROWS = [
  {
    id: 1,
    qrId: "QRC-2026-12480",
    certId: "CERT-12480",
    type: "ໃບ Permit ຂົນ",
    typeEn: "Transport Permit",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    generated: "2026-03-14",
    expires: "2026-03-17",
    scans: 3,
    status: "active",
  },
  {
    id: 2,
    qrId: "QRC-2026-12479",
    certId: "CERT-12479",
    type: "ໃບ E-Permit",
    typeEn: "E-Permit",
    company: "ພູເບ້ຍ ມາຍນິ້ງ",
    companyEn: "Phu Bia Mining",
    generated: "2026-03-13",
    expires: "2026-03-16",
    scans: 5,
    status: "active",
  },
  {
    id: 3,
    qrId: "QRC-2026-12477",
    certId: "CERT-12477",
    type: "ໃບ Origin",
    typeEn: "Origin Cert",
    company: "ຊີໂນ ລາວ",
    companyEn: "Sino Lao Mining",
    generated: "2026-03-12",
    expires: "2026-04-12",
    scans: 8,
    status: "active",
  },
  {
    id: 4,
    qrId: "QRC-2025-11200",
    certId: "CERT-11200",
    type: "ໃບ Permit ຂົນ",
    typeEn: "Transport Permit",
    company: "ລາວ ໂກນ",
    companyEn: "Lao Gold Ltd",
    generated: "2025-12-01",
    expires: "2025-12-03",
    scans: 2,
    status: "expired",
  },
  {
    id: 5,
    qrId: "QRC-2026-12450",
    certId: "CERT-12450",
    type: "ໃບ Env.",
    typeEn: "Environmental",
    company: "ລ້ານຊ້າງ",
    companyEn: "Lane Xang Min.",
    generated: "2026-03-01",
    expires: "2027-03-01",
    scans: 0,
    status: "pending",
  },
  {
    id: 6,
    qrId: "QRC-2026-12420",
    certId: "CERT-12420",
    type: "ໃບ Lab",
    typeEn: "Lab Certificate",
    company: "ພູເບ້ຍ",
    companyEn: "Phu Bia Mining",
    generated: "2026-02-28",
    expires: "2027-02-28",
    scans: 12,
    status: "active",
  },
];
const SB: Record<string, string> = {
  active: "bg-[#dcfce7] text-[#16a34a]",
  expired: "bg-[#fef2f2] text-[#dc2626]",
  pending: "bg-[#fef3c7] text-[#d97706]",
};
const QR_PAGE_SIZE = 8;

export default function QrCertificatePage() {
  const { language } = useLanguage();
  const isEn = language === "en";
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [colVis, setColVis] = useState({
    certId: true,
    type: true,
    generated: true,
    expires: true,
    scans: true,
    status: true,
  });
  const [showColSet, setShowColSet] = useState(false);
  const colSetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (colSetRef.current && !colSetRef.current.contains(e.target as Node))
        setShowColSet(false);
    };
    if (showColSet) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showColSet]);

  const rows = ROWS.filter(
    (r) =>
      !q.trim() ||
      normalizeSearchText(r.company).includes(normalizeSearchText(q)) ||
      r.qrId.includes(q) ||
      r.certId.includes(q),
  );
  const totalPages = Math.max(1, Math.ceil(rows.length / QR_PAGE_SIZE));
  const paged = rows.slice((page - 1) * QR_PAGE_SIZE, page * QR_PAGE_SIZE);

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px]"
      data-testid="page-qr-certificate"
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
            {isEn ? "QR Certificates" : "QR Code"}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-semibold text-[#202020] dark:text-white text-lg sm:text-[24px]">
            {isEn
              ? "QR Code Certificate Management"
              : "ການຈັດການໃບຢັ້ງ QR Code"}
          </h1>
          <Badge className="bg-[#eef2ff] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] text-[#4f46e5] px-3 py-1 rounded-full text-xs">
            2,842 {isEn ? "Scans/7d" : "ສະແກນ"}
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
            {isEn
              ? "Monthly QR Generation & Scans"
              : "QR ທີ່ສ້າງ ແລະ ສະແກນລາຍເດືອນ"}
          </h3>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={CHART}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey={isEn ? "mEn" : "m"} tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar
                dataKey="gen"
                name={isEn ? "Generated" : "ສ້າງ"}
                fill="#4f46e5"
                radius={[2, 2, 0, 0]}
              />
              <Bar
                dataKey="scanned"
                name={isEn ? "Scanned" : "ສະແກນ"}
                fill="#16a34a"
                radius={[2, 2, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <div
          className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden"
          data-testid="table-qr-list"
        >
          <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex flex-wrap items-center gap-3">
            <h3 className="text-base font-semibold text-[#1e293b] dark:text-white flex-1">
              {isEn ? "QR Certificate Registry" : "ທະບຽນ QR Code"} (
              {rows.length})
            </h3>
            <div className="relative">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-[#94a3b8]" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                placeholder={isEn ? "Search QR / cert..." : "ຄົ້ນຫາ..."}
                className="h-9 pl-9 pr-3 w-52 rounded-lg bg-[#f8faff] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-sm focus:outline-none"
              />
            </div>
            <div className="relative" ref={colSetRef}>
              <Button
                variant="outline"
                size="sm"
                className="gap-1.5 rounded-lg border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"
                onClick={() => setShowColSet((p) => !p)}
              >
                <SlidersHorizontalIcon className="size-4" />
                <span className="hidden sm:inline ">ຖັນ</span>
              </Button>
              {showColSet && (
                <div className="absolute right-0 top-full mt-2 w-40 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl z-50 py-2 shadow-lg">
                  {(
                    [
                      "certId",
                      "type",
                      "generated",
                      "expires",
                      "scans",
                      "status",
                    ] as const
                  ).map((key) => (
                    <button
                      key={key}
                      onClick={() =>
                        setColVis((p) => ({ ...p, [key]: !p[key] }))
                      }
                      className="flex items-center justify-between w-full px-3 py-2 hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                    >
                      <span className="text-sm text-[#1e293b] dark:text-white ">
                        {
                          {
                            certId: "Cert ID",
                            type: "ປະເພດ",
                            generated: "ສ້າງ",
                            expires: "ໝົດ",
                            scans: "ສະແກນ",
                            status: "ສະຖານະ",
                          }[key]
                        }
                      </span>
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center ${colVis[key] ? "bg-[#4f46e5] border-[#4f46e5]" : "border-[#d1d5db]"}`}
                      >
                        {colVis[key] && (
                          <span className="text-white text-[10px] font-bold">
                            ✓
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625] text-[#64748b]">
                  <th className="text-left py-3 px-2 font-normal text-xs w-10">
                    ລຳດັບ
                  </th>
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    QR ID
                  </th>
                  {colVis.certId && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      Cert ID
                    </th>
                  )}
                  {colVis.type && (
                    <th className="text-left py-3 px-2 font-normal text-xs">
                      {isEn ? "Type" : "ປະເພດ"}
                    </th>
                  )}
                  <th className="text-left py-3 px-2 font-normal text-xs">
                    {isEn ? "Company" : "ບໍລິສັດ"}
                  </th>
                  {colVis.generated && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Generated" : "ສ້າງ"}
                    </th>
                  )}
                  {colVis.expires && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Expires" : "ໝົດ"}
                    </th>
                  )}
                  {colVis.scans && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Scans" : "ສະແກນ"}
                    </th>
                  )}
                  {colVis.status && (
                    <th className="text-center py-3 px-2 font-normal text-xs">
                      {isEn ? "Status" : "ສະຖານະ"}
                    </th>
                  )}
                  <th className="text-center py-3 px-2 font-normal text-xs">
                    ຈັດການ
                  </th>
                </tr>
              </thead>
              <tbody>
                {paged.map((r, idx) => (
                  <tr
                    key={r.id}
                    className={`border-b border-[#f1f5f9] dark:border-[#1e293b] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] ${r.status === "expired" ? "bg-[#fef2f2]/10" : ""}`}
                    data-testid={`row-qr-${r.id}`}
                  >
                    <td className="py-3 px-2 text-[#94a3b8] text-xs">
                      {(page - 1) * QR_PAGE_SIZE + idx + 1}
                    </td>
                    <td className="py-3 px-2 font-mono text-xs text-[#64748b]">
                      {r.qrId}
                    </td>
                    {colVis.certId && (
                      <td className="py-3 px-2 font-mono text-xs text-[#4f46e5]">
                        {r.certId}
                      </td>
                    )}
                    {colVis.type && (
                      <td className="py-3 px-2 text-xs text-[#64748b]">
                        {isEn ? r.typeEn : r.type}
                      </td>
                    )}
                    <td className="py-3 px-2 text-xs font-medium text-[#1e293b] dark:text-white">
                      {isEn ? r.companyEn : r.company}
                    </td>
                    {colVis.generated && (
                      <td className="py-3 px-2 text-center text-xs text-[#64748b]">
                        {r.generated}
                      </td>
                    )}
                    {colVis.expires && (
                      <td className="py-3 px-2 text-center text-xs text-[#64748b]">
                        {r.expires}
                      </td>
                    )}
                    {colVis.scans && (
                      <td className="py-3 px-2 text-center font-bold text-[#4f46e5] text-sm">
                        {r.scans}
                      </td>
                    )}
                    {colVis.status && (
                      <td className="py-3 px-2 text-center">
                        <Badge
                          className={`text-[10px] px-1.5 py-0.5 rounded-full ${SB[r.status]}`}
                        >
                          {r.status === "active"
                            ? isEn
                              ? "Active"
                              : "ໃຊ"
                            : r.status === "expired"
                              ? isEn
                                ? "Expired"
                                : "ໝົດ"
                              : isEn
                                ? "Pending"
                                : "ລໍ"}
                        </Badge>
                      </td>
                    )}
                    <td className="py-3 px-2">
                      <div className="flex items-center justify-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg text-xs"
                        >
                          <EyeIcon className="w-3 h-3" />
                          <span className="">ເບິ່ງ</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#64748b] hover:bg-[#f1f5f9] rounded-lg text-xs"
                        >
                          <PencilIcon className="w-3 h-3" />
                          <span className="">ແກ້ໄຂ</span>
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 gap-1 px-2 text-[#ef4444] hover:bg-[#fef2f2] rounded-lg text-xs"
                        >
                          <Trash2Icon className="w-3 h-3" />
                          <span className="">ລຶບ</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex flex-col sm:flex-row items-center justify-between gap-3">
            <span className="text-sm text-[#64748b]">{`ສະແດງ ${rows.length > 0 ? (page - 1) * QR_PAGE_SIZE + 1 : 0}–${Math.min(page * QR_PAGE_SIZE, rows.length)} ຈາກ ${formatNumber(rows.length)} ລາຍການ`}</span>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeftIcon className="w-4 h-4" />
              </Button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                <Button
                  key={pg}
                  variant={pg === page ? "default" : "outline"}
                  size="icon"
                  className={`size-8 rounded-lg text-xs ${pg === page ? "bg-[#4f46e5] hover:bg-[#3f38b7] text-white" : "border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b]"}`}
                  onClick={() => setPage(pg)}
                >
                  {pg}
                </Button>
              ))}
              <Button
                variant="outline"
                size="icon"
                className="size-8 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
                disabled={page === totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <ChevronRightIcon className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
