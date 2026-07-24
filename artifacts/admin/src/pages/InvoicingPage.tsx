import { useState } from "react";
import { useLanguage } from "@/lib/useLanguage";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  ReceiptIcon,
  SearchIcon,
  PlusIcon,
  CheckCircleIcon,
  ClockIcon,
  SendIcon,
  FileTextIcon,
  BanknoteIcon,
  LinkIcon,
  WalletIcon,
  CreditCardIcon,
  Building2Icon,
  ArrowRightIcon,
  RefreshCwIcon,
  AlertTriangleIcon,
  DownloadIcon,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { fetchSystemConfig } from "@/lib/systemConfig";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";


interface InvoicingConfig {
  invoices: typeof DEFAULT_INVOICES;
}

const DEFAULT_INVOICES = [
  {
    id: "INV-2026-001",
    company: "AIDC Mineral Mining Co.",
    amount: "750,000,000",
    currency: "LAK",
    type: "ຄ່າຊັບພະຍາກອນ",
    typeEn: "Resource Fee",
    status: "paid",
    issued: "2026-03-01",
    dueDate: "2026-03-31",
    taxris: "TX-89012",
    paymentMethod: "e-wallet",
    bank: "BCEL",
  },
  {
    id: "INV-2026-002",
    company: "Phu Bia Mining Ltd.",
    amount: "1,200,000,000",
    currency: "LAK",
    type: "ຄ່າຊັບພະຍາກອນ",
    typeEn: "Resource Fee",
    status: "sent",
    issued: "2026-03-05",
    dueDate: "2026-04-05",
    taxris: "TX-89013",
    paymentMethod: "-",
    bank: "-",
  },
  {
    id: "INV-2026-003",
    company: "MMG LXML Sepon",
    amount: "450,000,000",
    currency: "LAK",
    type: "ຄ່າສຳປະທານ",
    typeEn: "Concession Fee",
    status: "draft",
    issued: "-",
    dueDate: "-",
    taxris: "-",
    paymentMethod: "-",
    bank: "-",
  },
  {
    id: "INV-2026-004",
    company: "Lane Xang Minerals Ltd.",
    amount: "320,000,000",
    currency: "LAK",
    type: "ຄ່າສິ່ງແວດລ້ອມ",
    typeEn: "Environmental Fee",
    status: "overdue",
    issued: "2026-02-10",
    dueDate: "2026-03-10",
    taxris: "TX-89009",
    paymentMethod: "-",
    bank: "-",
  },
  {
    id: "INV-2026-005",
    company: "Phongsali Mining Co.",
    amount: "180,000,000",
    currency: "LAK",
    type: "ຄ່າຊັບພະຍາກອນ",
    typeEn: "Resource Fee",
    status: "paid",
    issued: "2026-02-28",
    dueDate: "2026-03-28",
    taxris: "TX-89010",
    paymentMethod: "e-wallet",
    bank: "LDB",
  },
  {
    id: "INV-2026-006",
    company: "Lao Aluminum Co.",
    amount: "560,000,000",
    currency: "LAK",
    type: "ຄ່າສຳປະທານ",
    typeEn: "Concession Fee",
    status: "sent",
    issued: "2026-03-08",
    dueDate: "2026-04-08",
    taxris: "TX-89014",
    paymentMethod: "-",
    bank: "-",
  },
  {
    id: "INV-2026-007",
    company: "Vilabouly Mining",
    amount: "890,000,000",
    currency: "LAK",
    type: "ຄ່າຊັບພະຍາກອນ",
    typeEn: "Resource Fee",
    status: "paid",
    issued: "2026-02-15",
    dueDate: "2026-03-15",
    taxris: "TX-89008",
    paymentMethod: "bank-transfer",
    bank: "BCEL",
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
  sent: {
    label: "ສົ່ງແລ້ວ",
    labelEn: "Sent",
    color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  },
  draft: {
    label: "ຮ່າງ",
    labelEn: "Draft",
    color: "bg-gray-100 text-gray-700 dark:bg-gray-900/30 dark:text-gray-400",
  },
  overdue: {
    label: "ເກີນກຳນົດ",
    labelEn: "Overdue",
    color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
  },
};

export function InvoicingPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { data: pageConfig } = useQuery<InvoicingConfig | null>({
    queryKey: ["/api/system-config", "invoicing_page"],
    queryFn: () => fetchSystemConfig<InvoicingConfig>("invoicing_page"),
    staleTime: 60_000,
  });
  const [search, setSearch] = useState("");
  const isLao = language === "lo";
  const invoices = pageConfig?.invoices ?? [];

  const filtered = invoices.filter(
    (inv) =>
      normalizeSearchText(inv.company).includes(normalizeSearchText(search)) ||
      normalizeSearchText(inv.id).includes(normalizeSearchText(search)),
  );

  const totalAmount = invoices.reduce(
    (s, inv) => s + parseInt(inv.amount.replace(/,/g, "")),
    0,
  );
  const paidCount = invoices.filter((i) => i.status === "paid").length;
  const pendingCount = invoices.filter(
    (i) => i.status === "sent" || i.status === "draft",
  ).length;
  const overdueCount = invoices.filter(
    (i) => i.status === "overdue",
  ).length;
  const taxrisLinked = invoices.filter((i) => i.taxris !== "-").length;

  const stats = [
    {
      label: isLao ? "ໃບແຈ້ງໜີ້ທັງໝົດ" : "Total Invoices",
      value: invoices.length.toString(),
      icon: ReceiptIcon,
      color: "text-[#4f46e5]",
      bg: "bg-[#eef2ff]",
    },
    {
      label: isLao ? "ຈ່າຍແລ້ວ" : "Paid",
      value: paidCount.toString(),
      icon: CheckCircleIcon,
      color: "text-emerald-600",
      bg: "bg-emerald-50",
    },
    {
      label: isLao ? "ລໍຖ້າ/ຮ່າງ" : "Pending/Draft",
      value: pendingCount.toString(),
      icon: ClockIcon,
      color: "text-amber-600",
      bg: "bg-amber-50",
    },
    {
      label: isLao ? "ເຊື່ອມ TaxRIS" : "TaxRIS Linked",
      value: taxrisLinked.toString(),
      icon: LinkIcon,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
  ];

  const integrations = [
    {
      name: "TaxRIS",
      desc: isLao
        ? "ເຊື່ອມໂຍງຂໍ້ມູນໃບແຈ້ງໜີ້ກັບລະບົບ TaxRIS ແບບອັດຕະໂນມັດ"
        : "Auto-sync invoice data with TaxRIS system",
      icon: LinkIcon,
      status: isLao ? "ເຊື່ອມຕໍ່ແລ້ວ" : "Connected",
      statusColor: "text-emerald-600 bg-emerald-50",
    },
    {
      name: isLao ? "E-Wallet ທະນາຄານ" : "Bank E-Wallet",
      desc: isLao
        ? "ຮອງຮັບການຊຳລະເງິນຜ່ານກະເປົາເງິນເອເລັກໂຕຣນິກ (BCEL, LDB, JDB)"
        : "Support e-wallet payments (BCEL, LDB, JDB)",
      icon: WalletIcon,
      status: isLao ? "ເປີດນຳໃຊ້" : "Active",
      statusColor: "text-emerald-600 bg-emerald-50",
    },
    {
      name: isLao ? "ໂອນເງິນທະນາຄານ" : "Bank Transfer",
      desc: isLao
        ? "ຮອງຮັບການໂອນເງິນຜ່ານບັນຊີທະນາຄານໂດຍກົງ"
        : "Support direct bank account transfers",
      icon: Building2Icon,
      status: isLao ? "ເປີດນຳໃຊ້" : "Active",
      statusColor: "text-emerald-600 bg-emerald-50",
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
                ? "ລະບົບອອກໃບແຈ້ງໜີ້ອັດຕະໂນມັດ"
                : "Automated Invoicing System"}
            </h1>
            <p className="text-sm text-[#64748b] mt-0.5 ">
              {isLao
                ? "ສ້າງໃບແຈ້ງໜີ້ໃຫ້ບໍລິສັດອັດຕະໂນມັດ, ເຊື່ອມໂຍງ TaxRIS ແລະ ຮອງຮັບ E-Wallet ທະນາຄານ"
                : "Auto-generate invoices, TaxRIS integration & bank E-Wallet payments"}
            </p>
          </div>
          <Button
            className="bg-[#4f46e5] text-white rounded-xl gap-2"
            data-testid="button-create-invoice"
          >
            <PlusIcon className="w-4 h-4" />
            {isLao ? "ສ້າງໃບແຈ້ງໜີ້" : "Create Invoice"}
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
                    {s.value}
                  </p>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <Card className="p-5 bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl">
          <h3 className="text-base font-bold text-[#1e293b] dark:text-white mb-1 ">
            {isLao ? "ການເຊື່ອມໂຍງລະບົບ" : "System Integration"}
          </h3>
          <p className="text-xs text-[#94a3b8] mb-4 ">
            {isLao
              ? "ເຊື່ອມໂຍງກັບ TaxRIS ແລະ ລະບົບຊຳລະເງິນຂອງທະນາຄານ"
              : "Integration with TaxRIS and bank payment systems"}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {integrations.map((ig, i) => (
              <div
                key={i}
                className="p-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#141625]"
                data-testid={`card-integration-${i}`}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-[#eef2ff] dark:bg-[#312e5f] flex items-center justify-center">
                      <ig.icon className="w-4 h-4 text-[#4f46e5]" />
                    </div>
                    <span className="text-sm font-bold text-[#1e293b] dark:text-white ">
                      {ig.name}
                    </span>
                  </div>
                  <Badge
                    className={`${ig.statusColor} border-0 rounded-lg text-[10px]`}
                  >
                    {ig.status}
                  </Badge>
                </div>
                <p className="text-xs text-[#64748b] dark:text-[#94a3b8] leading-relaxed">
                  {ig.desc}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4 bg-gradient-to-r from-[#ecfdf5] to-[#d1fae5] dark:from-[#064e3b]/30 dark:to-[#065f46]/20 shadow-none border border-[#a7f3d0] dark:border-[#065f46]/40 rounded-2xl">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#1a1d2e] flex items-center justify-center shrink-0">
              <RefreshCwIcon className="w-4 h-4 text-emerald-600" />
            </div>
            <div>
              <p className="text-sm font-bold text-[#1e293b] dark:text-white ">
                {isLao ? "ຂະບວນການອັດຕະໂນມັດ" : "Automated Process"}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-[#475569] dark:text-[#94a3b8] ">
                <span className="px-2 py-1 bg-white dark:bg-[#1a1d2e] rounded-lg border border-[#d1fae5] dark:border-[#2d3348]">
                  {isLao ? "ການຜະລິດ/ສົ່ງອອກ" : "Production/Export"}
                </span>
                <ArrowRightIcon className="w-3 h-3 text-emerald-500" />
                <span className="px-2 py-1 bg-white dark:bg-[#1a1d2e] rounded-lg border border-[#d1fae5] dark:border-[#2d3348]">
                  {isLao ? "ສ້າງໃບແຈ້ງໜີ້ອັດຕະໂນມັດ" : "Auto-generate Invoice"}
                </span>
                <ArrowRightIcon className="w-3 h-3 text-emerald-500" />
                <span className="px-2 py-1 bg-white dark:bg-[#1a1d2e] rounded-lg border border-[#d1fae5] dark:border-[#2d3348]">
                  {isLao ? "ເຊື່ອມ TaxRIS" : "Sync TaxRIS"}
                </span>
                <ArrowRightIcon className="w-3 h-3 text-emerald-500" />
                <span className="px-2 py-1 bg-white dark:bg-[#1a1d2e] rounded-lg border border-[#d1fae5] dark:border-[#2d3348]">
                  {isLao ? "ຊຳລະຜ່ານ E-Wallet" : "Pay via E-Wallet"}
                </span>
              </div>
            </div>
          </div>
        </Card>

        <Card className="bg-white dark:bg-[#1a1d2e] shadow-none border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl overflow-hidden">
          <div className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <h2 className="text-base font-semibold text-[#1e293b] dark:text-white ">
              {isLao ? "ລາຍການໃບແຈ້ງໜີ້" : "Invoice Records"}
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
                    {isLao ? "ເລກທີ" : "Invoice #"}
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-medium">
                    {isLao ? "ບໍລິສັດ" : "Company"}
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-medium">
                    {isLao ? "ປະເພດ" : "Type"}
                  </th>
                  <th className="text-right px-4 py-3 text-[#64748b] font-medium">
                    {isLao ? "ຈຳນວນ (ກີບ)" : "Amount (LAK)"}
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-medium">
                    TaxRIS
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-medium">
                    {isLao ? "ຊຳລະ" : "Payment"}
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-medium">
                    {isLao ? "ສະຖານະ" : "Status"}
                  </th>
                  <th className="text-left px-4 py-3 text-[#64748b] font-medium">
                    {isLao ? "ຄຳສັ່ງ" : "Actions"}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => {
                  const st = statusMap[inv.status];
                  return (
                    <tr
                      key={inv.id}
                      className="border-t border-[#f1f5f9] dark:border-[#1e2235]"
                      data-testid={`row-${inv.id}`}
                    >
                      <td className="px-4 py-3 font-mono text-[#4f46e5] font-medium text-xs">
                        {inv.id}
                      </td>
                      <td className="px-4 py-3 text-[#1e293b] dark:text-white ">
                        {inv.company}
                      </td>
                      <td className="px-4 py-3 text-[#475569] dark:text-[#94a3b8] text-xs">
                        {isLao ? inv.type : inv.typeEn}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#1e293b] dark:text-white text-right font-mono text-xs">
                        {formatNumber(inv.amount)}
                      </td>
                      <td className="px-4 py-3">
                        {inv.taxris !== "-" ? (
                          <Badge className="bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-0 rounded-lg text-[10px] gap-1">
                            <LinkIcon className="w-3 h-3" />
                            {inv.taxris}
                          </Badge>
                        ) : (
                          <span className="text-[#94a3b8] text-xs">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {inv.paymentMethod === "e-wallet" ? (
                          <Badge className="bg-purple-50 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border-0 rounded-lg text-[10px] gap-1">
                            <WalletIcon className="w-3 h-3" />
                            {inv.bank}
                          </Badge>
                        ) : inv.paymentMethod === "bank-transfer" ? (
                          <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-0 rounded-lg text-[10px] gap-1">
                            <Building2Icon className="w-3 h-3" />
                            {inv.bank}
                          </Badge>
                        ) : (
                          <span className="text-[#94a3b8] text-xs">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          className={`${st.color} border-0 rounded-lg text-[11px]`}
                        >
                          {isLao ? st.label : st.labelEn}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-8 h-8 rounded-lg"
                            data-testid={`button-send-${inv.id}`}
                          >
                            <SendIcon className="w-4 h-4 text-[#4f46e5]" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="w-8 h-8 rounded-lg"
                            data-testid={`button-download-${inv.id}`}
                          >
                            <DownloadIcon className="w-4 h-4 text-[#64748b]" />
                          </Button>
                        </div>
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
