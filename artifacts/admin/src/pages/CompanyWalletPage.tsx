import { useState, useMemo, useRef, useEffect } from "react";
import { useLanguage } from "@/lib/useLanguage";
import {
  WalletIcon,
  PlusIcon,
  XIcon,
  ArrowDownCircleIcon,
  ArrowUpCircleIcon,
  SearchIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CheckIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ReceiptIcon,
  UploadIcon,
  RefreshCwIcon,
  BuildingIcon,
  TrendingUpIcon,
  TrendingDownIcon,
} from "lucide-react";
import { AnchoredDropdown } from "@/components/AnchoredDropdown";
import { SearchableDropdown } from "@/components/SearchableDropdown";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  loadWallets,
  saveWallets,
  loadTxns,
  saveTxns,
  hydrateWalletStore,
  WALLET_STORE_KEY,
  MANIFEST_FEE_LAK,
  LOW_BALANCE_THRESHOLD,
  USD_RATE,
  fmtLAK,
  fmtUSD,
  COMPANIES,
  type WalletBalance,
  type WalletTxn,
} from "@/lib/walletStore";
import { subscribeSystemConfigChange } from "@/lib/systemConfig";
import { normalizeSearchText } from "@/lib/searchText";

type Lang = "lo" | "en";

export default function CompanyWalletPage() {
  const { language } = useLanguage();
  const lang = language as Lang;
  const lo = (l: string, e: string) => (lang === "lo" ? l : e);
  const { toast } = useToast();

  const [wallets, setWallets] = useState<WalletBalance[]>(() => loadWallets());
  const [txns, setTxns] = useState<WalletTxn[]>(() => loadTxns());
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "empty" | "low" | "normal">("all");
  const [selected, setSelected] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(10);
  const [showPageSizeMenu, setShowPageSizeMenu] = useState(false);
  const pageSizeRef = useRef<HTMLButtonElement>(null);

  // Top-up modal state
  const [topupOpen, setTopupOpen] = useState(false);
  const [topupCompany, setTopupCompany] = useState("");
  const [topupAmount, setTopupAmount] = useState("");
  const [topupRef, setTopupRef] = useState("");
  const [topupNote, setTopupNote] = useState("");
  const [topupProof, setTopupProof] = useState<string>("");
  const fileRef = useRef<HTMLInputElement>(null);

  const persist = (w: WalletBalance[], t: WalletTxn[]) => {
    setWallets(w);
    saveWallets(w);
    setTxns(t);
    saveTxns(t);
  };

  useEffect(() => {
    const sync = () => {
      setWallets(loadWallets());
      setTxns(loadTxns());
    };
    void hydrateWalletStore().then(sync);
    return subscribeSystemConfigChange(WALLET_STORE_KEY, sync);
  }, []);

  const filteredWallets = useMemo(() => {
    const q = normalizeSearchText(search.trim());
    return wallets.filter((w) => {
      if (q && !normalizeSearchText(w.company).includes(q)) return false;
      if (statusFilter !== "all") {
        const isZero = w.balance === 0;
        const isLow = w.balance < LOW_BALANCE_THRESHOLD && !isZero;
        const isNormal = !isZero && !isLow;
        if (statusFilter === "empty" && !isZero) return false;
        if (statusFilter === "low" && !isLow) return false;
        if (statusFilter === "normal" && !isNormal) return false;
      }
      return true;
    });
  }, [wallets, search, statusFilter]);

  // MTS standard pagination
  const isShowAll = pageSize === 0;
  const totalPages = isShowAll
    ? 1
    : Math.max(1, Math.ceil(filteredWallets.length / pageSize));
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(1);
  }, [currentPage, totalPages]);
  useEffect(() => {
    setCurrentPage(1);
  }, [search, statusFilter, pageSize]);

  const paginatedWallets = useMemo(() => {
    if (isShowAll) return filteredWallets;
    const start = (currentPage - 1) * pageSize;
    return filteredWallets.slice(start, start + pageSize);
  }, [filteredWallets, currentPage, pageSize, isShowAll]);

  const pageNumbers = useMemo(() => {
    const out: (number | "...")[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) out.push(i);
      return out;
    }
    out.push(1);
    if (currentPage > 4) out.push("...");
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) out.push(i);
    if (currentPage < totalPages - 3) out.push("...");
    out.push(totalPages);
    return out;
  }, [currentPage, totalPages]);

  const hasActiveFilters = search.trim().length > 0 || statusFilter !== "all";

  const companyTxns = useMemo(
    () => (selected ? txns.filter((t) => t.company === selected) : []),
    [txns, selected],
  );

  const totalBalance = wallets.reduce((s, w) => s + w.balance, 0);
  const lowCount = wallets.filter(
    (w) => w.balance < LOW_BALANCE_THRESHOLD,
  ).length;

  const handleTopup = () => {
    const amt = parseFloat(topupAmount.replace(/,/g, ""));
    if (!topupCompany || isNaN(amt) || amt <= 0) {
      toast({
        title: lo("ກະລຸນາຕື່ມຂໍ້ມູນໃຫ້ຄົບ", "Fill all required fields"),
        variant: "destructive",
      });
      return;
    }
    const newWallets = wallets.map((w) =>
      w.company === topupCompany ? { ...w, balance: w.balance + amt } : w,
    );
    const newTxn: WalletTxn = {
      id: `TXN-${Date.now()}`,
      company: topupCompany,
      type: "topup",
      amount: amt,
      ref: topupRef || `TOP-${Date.now()}`,
      note: topupNote || lo("ຕື່ມເງິນໂດຍ Admin", "Manual top-up by Admin"),
      ts: Date.now(),
      proofImage: topupProof || undefined,
    };
    persist(newWallets, [newTxn, ...txns]);
    toast({
      variant: "success",
      title: lo("ຕື່ມເງິນສຳເລັດ", "Top-up successful"),
      description: `${topupCompany} — ${fmtLAK(amt)}`,
    });
    setTopupOpen(false);
    setTopupCompany("");
    setTopupAmount("");
    setTopupRef("");
    setTopupNote("");
    setTopupProof("");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setTopupProof(ev.target?.result as string);
    reader.readAsDataURL(file);
  };

  const walletOf = (company: string) =>
    wallets.find((w) => w.company === company);

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen font-['Noto_Sans_Lao','Inter',sans-serif]">
      {/* ── Sticky Header (MTS standard) ── */}
      <div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8faff]/90 dark:bg-[#0f111a]/90 px-4 sm:px-6 pt-4 pb-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#4f46e5] to-[#6d28d9] flex items-center justify-center shrink-0">
              <WalletIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-[18px] font-bold text-[#1e293b] dark:text-white leading-tight">
                {lo("ຈັດການກະເປົາເງິນ", "Company Wallet Management")}
              </h1>
              <p className="text-[11px] text-[#64748b]">
                {lo(
                  "ຕິດຕາມຍອດເງິນ ແລະ ປະຫວັດການເຄື່ອນໄຫວ",
                  "Track balances and transaction history",
                )}
              </p>
            </div>
          </div>
          <Button
            onClick={() => {
              setTopupCompany("");
              setTopupOpen(true);
            }}
            className="h-9 px-4 rounded-xl text-[13px] bg-gradient-to-r from-[#4f46e5] to-[#6d28d9] text-white hover:from-[#4338ca] hover:to-[#5b21b6] gap-1.5 shadow-none"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            {lo("ຕື່ມເງິນ (Top-up)", "Top-up Wallet")}
          </Button>
        </div>
      </div>

      {/* ── Content ── */}
      <div className="px-4 sm:px-6 pb-10 pt-5">
        {/* ── KPI Cards ── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5">
          {[
            {
              label: lo("ຍອດລວມທັງໝົດ", "Total Balance"),
              value: fmtLAK(totalBalance),
              sub: fmtUSD(totalBalance),
              icon: WalletIcon,
              color: "#4f46e5",
            },
            {
              label: lo("ຄ່າທຳນຽມ/Manifest", "Fee / Manifest"),
              value: fmtLAK(MANIFEST_FEE_LAK),
              sub: fmtUSD(MANIFEST_FEE_LAK),
              icon: ReceiptIcon,
              color: "#0891b2",
            },
            {
              label: lo("ບໍລິສັດທີ່ເງິນໃກ້ໝົດ", "Low Balance"),
              value: `${lowCount} ${lo("ບໍລິສັດ", "companies")}`,
              sub: lo(
                `ຕ່ຳກວ່າ ${fmtLAK(LOW_BALANCE_THRESHOLD)}`,
                `Below ${fmtLAK(LOW_BALANCE_THRESHOLD)}`,
              ),
              icon: AlertTriangleIcon,
              color: "#dc2626",
            },
          ].map(({ label, value, sub, icon: Icon, color }) => (
            <Card
              key={label}
              className="rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-4 flex items-start gap-3 shadow-none"
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: color + "1a" }}
              >
                <Icon className="w-4.5 h-4.5" style={{ color }} />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] text-[#64748b] mb-0.5">{label}</p>
                <p className="text-[15px] font-bold text-[#1e293b] dark:text-white leading-tight truncate">
                  {value}
                </p>
                <p className="text-[11px] text-[#94a3b8] truncate">{sub}</p>
              </div>
            </Card>
          ))}
        </div>

        {/* ── Main Layout ── */}
        <div className="flex flex-col lg:flex-row gap-4">
          {/* Left: Wallet Table */}
          <div className="flex-1 min-w-0">
            <Card className="rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] overflow-hidden shadow-none">
              {/* Search + filter bar */}
              <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center gap-2 flex-wrap">
                <div className="relative flex-1 min-w-[180px]">
                  <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-[#94a3b8]" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={lo("ຄົ້ນຫາບໍລິສັດ...", "Search company...")}
                    className="pl-8 h-8 text-xs rounded-[10px] border-[#e2e8f0] dark:border-[#2d3348]"
                  />
                </div>
                <SearchableDropdown
                  value={statusFilter}
                  onChange={(v) => setStatusFilter(v as typeof statusFilter)}
                  options={[
                    { value: "all", label: lo("ທຸກສະຖານະ", "All status") },
                    { value: "empty", label: lo("ໝົດ", "Empty") },
                    { value: "low", label: lo("ໃກ້ໝົດ", "Low") },
                    { value: "normal", label: lo("ປົກກະຕິ", "Normal") },
                  ]}
                  placeholder={lo("ສະຖານະ", "Status")}
                  className="min-w-[140px]"
                />
                {hasActiveFilters && (
                  <button
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("all");
                    }}
                    className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:bg-[#fef2f2] hover:text-[#dc2626] hover:border-[#fecaca] text-xs transition-colors"
                  >
                    <XIcon className="size-3" />
                    <span>{lo("ລ້າງ", "Clear")}</span>
                  </button>
                )}
                <button
                  onClick={() => {
                    setWallets(loadWallets());
                    setTxns(loadTxns());
                  }}
                  className="w-8 h-8 flex items-center justify-center rounded-xl hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348] text-[#94a3b8]"
                  title={lo("ໂຫຼດໃໝ່", "Refresh")}
                >
                  <RefreshCwIcon className="size-3.5" />
                </button>
              </div>

              {/* Table header */}
              <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 px-4 py-2 bg-[#f8faff] dark:bg-[#12141f] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                {[
                  lo("ບໍລິສັດ", "Company"),
                  lo("ຍອດເງິນ (LAK)", "Balance (LAK)"),
                  lo("ສະຖານະ", "Status"),
                  "",
                ].map((h, i) => (
                  <span
                    key={i}
                    className="text-[10px] font-semibold text-[#94a3b8] uppercase tracking-wide"
                  >
                    {h}
                  </span>
                ))}
              </div>

              {/* Rows */}
              {paginatedWallets.map((w) => {
                const isLow = w.balance < LOW_BALANCE_THRESHOLD;
                const isZero = w.balance === 0;
                const isActive = selected === w.company;
                return (
                  <div
                    key={w.company}
                    onClick={() => setSelected(isActive ? null : w.company)}
                    className={`grid grid-cols-[1fr_auto_auto_auto] gap-x-3 px-4 py-3 border-b border-[#f1f5f9] dark:border-[#1e2235] cursor-pointer transition-colors last:border-0 ${isActive ? "bg-[#eef2ff] dark:bg-[#1e2040]" : "hover:bg-[#f8faff] dark:hover:bg-[#12141f]"}`}
                  >
                    {/* Company */}
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-[#eef2ff] dark:bg-[#1e2040] flex items-center justify-center shrink-0">
                        <BuildingIcon className="size-3.5 text-[#4f46e5]" />
                      </div>
                      <span className="text-[12px] font-medium text-[#1e293b] dark:text-[#e2e8f0] truncate">
                        {w.company}
                      </span>
                    </div>
                    {/* Balance */}
                    <div className="text-right">
                      <p
                        className={`text-[13px] font-bold ${isZero ? "text-[#dc2626]" : isLow ? "text-[#d97706]" : "text-[#1e293b] dark:text-white"}`}
                      >
                        {fmtLAK(w.balance)}
                      </p>
                      <p className="text-[10px] text-[#94a3b8]">
                        {fmtUSD(w.balance)}
                      </p>
                    </div>
                    {/* Status */}
                    <div className="flex items-center">
                      {isZero ? (
                        <Badge className="text-[10px] px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400 border-0 gap-1">
                          <XIcon className="size-2.5" />
                          {lo("ໝົດ", "Empty")}
                        </Badge>
                      ) : isLow ? (
                        <Badge className="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400 border-0 gap-1">
                          <AlertTriangleIcon className="size-2.5" />
                          {lo("ໃກ້ໝົດ", "Low")}
                        </Badge>
                      ) : (
                        <Badge className="text-[10px] px-2 py-0.5 rounded-full bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-0 gap-1">
                          <CheckCircle2Icon className="size-2.5" />
                          {lo("ປົກກະຕິ", "Normal")}
                        </Badge>
                      )}
                    </div>
                    {/* Arrow */}
                    <div className="flex items-center">
                      <ChevronRightIcon
                        className={`size-3.5 text-[#94a3b8] transition-transform ${isActive ? "rotate-90" : ""}`}
                      />
                    </div>
                  </div>
                );
              })}

              {filteredWallets.length === 0 && (
                <div className="py-12 text-center text-[#94a3b8] text-[13px]">
                  {lo("ບໍ່ພົບຂໍ້ມູນ", "No results found")}
                </div>
              )}

              {/* MTS standard pagination footer */}
              {filteredWallets.length > 0 && (
                <div className="flex items-center justify-between gap-3 px-4 py-3 border-t border-[#e2e8f0] dark:border-[#2d3348] flex-wrap">
                  <div className="flex items-center gap-3 text-xs text-[#64748b] dark:text-[#94a3b8]">
                    <span>
                      {lo(
                        `ສະແດງ ${isShowAll ? 1 : (currentPage - 1) * pageSize + 1}-${isShowAll ? filteredWallets.length : Math.min(currentPage * pageSize, filteredWallets.length)} ຈາກ ${filteredWallets.length}`,
                        `Showing ${isShowAll ? 1 : (currentPage - 1) * pageSize + 1}-${isShowAll ? filteredWallets.length : Math.min(currentPage * pageSize, filteredWallets.length)} of ${filteredWallets.length}`,
                      )}
                    </span>
                    <span className="text-[#cbd5e1]">|</span>
                    <div className="flex items-center gap-2">
                      <span>{lo("ຕໍ່ໜ້າ", "Per page")}</span>
                      <button
                        ref={pageSizeRef}
                        onClick={() => setShowPageSizeMenu((v) => !v)}
                        className="flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#2e2e3e] bg-white dark:bg-[#1a1d2e] text-xs text-[#1e293b] dark:text-[#e2e8f0] hover:border-[#cbd5e1]"
                      >
                        <span>{isShowAll ? lo("ທັງໝົດ", "All") : pageSize}</span>
                        <ChevronDownIcon className="size-3.5 text-[#94a3b8]" />
                      </button>
                      <AnchoredDropdown
                        open={showPageSizeMenu}
                        anchorRef={pageSizeRef}
                        onClose={() => setShowPageSizeMenu(false)}
                        placement="up"
                      >
                        <div className="min-w-[120px] py-1">
                          {[10, 30, 50, 0].map((size) => (
                            <button
                              key={size}
                              onClick={() => {
                                setPageSize(size);
                                setShowPageSizeMenu(false);
                              }}
                              className="w-full flex items-center justify-between px-3 py-1.5 text-xs text-[#1e293b] dark:text-[#e2e8f0] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] text-left"
                            >
                              <span>{size === 0 ? lo("ທັງໝົດ", "All") : size}</span>
                              {pageSize === size && (
                                <CheckIcon className="size-3.5 text-[#4f46e5]" />
                              )}
                            </button>
                          ))}
                        </div>
                      </AnchoredDropdown>
                    </div>
                  </div>

                  {!isShowAll && totalPages > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                        disabled={currentPage === 1}
                        className="size-8 flex items-center justify-center rounded-lg border border-[#e2e8f0] dark:border-[#2e2e3e] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:border-[#cbd5e1] disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ChevronLeftIcon className="size-4" />
                      </button>
                      {pageNumbers.map((p, i) =>
                        p === "..." ? (
                          <span
                            key={`e${i}`}
                            className="size-8 flex items-center justify-center text-[#94a3b8] text-xs"
                          >
                            …
                          </span>
                        ) : (
                          <button
                            key={p}
                            onClick={() => setCurrentPage(p)}
                            className={`size-8 flex items-center justify-center rounded-lg text-xs font-medium border ${
                              currentPage === p
                                ? "bg-[#4f46e5] text-white border-[#4f46e5]"
                                : "bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-[#e2e8f0] border-[#e2e8f0] dark:border-[#2e2e3e] hover:border-[#cbd5e1]"
                            }`}
                          >
                            {p}
                          </button>
                        ),
                      )}
                      <button
                        onClick={() =>
                          setCurrentPage((p) => Math.min(totalPages, p + 1))
                        }
                        disabled={currentPage === totalPages}
                        className="size-8 flex items-center justify-center rounded-lg border border-[#e2e8f0] dark:border-[#2e2e3e] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:border-[#cbd5e1] disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        <ChevronRightIcon className="size-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </Card>
          </div>

          {/* Right: Transaction History */}
          {selected && (
            <div className="w-full lg:w-[360px] shrink-0">
              <Card className="rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] overflow-hidden sticky top-[90px] shadow-none">
                {/* Header */}
                <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between">
                  <div>
                    <p className="text-[12px] font-bold text-[#1e293b] dark:text-white leading-tight">
                      {selected}
                    </p>
                    <p className="text-[10px] text-[#64748b]">
                      {lo("ປະຫວັດການເຄື່ອນໄຫວ", "Transaction History")}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setTopupCompany(selected);
                        setTopupOpen(true);
                      }}
                      className="h-7 px-2.5 rounded-lg text-[11px] font-medium bg-[#4f46e5] text-white hover:bg-[#4338ca] flex items-center gap-1"
                    >
                      <PlusIcon className="size-3" />
                      {lo("ຕື່ມ", "Top-up")}
                    </button>
                    <button
                      onClick={() => setSelected(null)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348] text-[#94a3b8]"
                    >
                      <XIcon className="size-3.5" />
                    </button>
                  </div>
                </div>

                {/* Balance summary */}
                <div className="px-4 py-3 bg-[#f8faff] dark:bg-[#12141f] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  {(() => {
                    const w = walletOf(selected);
                    const isLow = (w?.balance ?? 0) < LOW_BALANCE_THRESHOLD;
                    return (
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] text-[#64748b]">
                          {lo("ຍອດຄົງເຫຼືອ", "Current Balance")}
                        </span>
                        <div className="text-right">
                          <p
                            className={`text-[16px] font-bold ${isLow ? "text-[#d97706]" : "text-[#1e293b] dark:text-white"}`}
                          >
                            {fmtLAK(w?.balance ?? 0)}
                          </p>
                          <p className="text-[10px] text-[#94a3b8]">
                            {fmtUSD(w?.balance ?? 0)}
                          </p>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Txn list */}
                <div className="overflow-y-auto max-h-[480px]">
                  {companyTxns.length === 0 ? (
                    <div className="py-10 text-center text-[#94a3b8] text-[12px]">
                      {lo("ຍັງບໍ່ມີປະຫວັດ", "No transactions yet")}
                    </div>
                  ) : (
                    companyTxns.map((txn) => (
                      <div
                        key={txn.id}
                        className="px-4 py-3 border-b border-[#f1f5f9] dark:border-[#1e2235] last:border-0"
                      >
                        <div className="flex items-start gap-2.5">
                          <div
                            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${txn.type === "topup" ? "bg-green-100 dark:bg-green-900/30" : "bg-red-100 dark:bg-red-900/30"}`}
                          >
                            {txn.type === "topup" ? (
                              <ArrowUpCircleIcon className="size-3.5 text-green-600 dark:text-green-400" />
                            ) : (
                              <ArrowDownCircleIcon className="size-3.5 text-red-600 dark:text-red-400" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold text-[#1e293b] dark:text-[#e2e8f0] truncate">
                                {txn.type === "topup"
                                  ? lo("ຕື່ມເງິນ", "Top-up")
                                  : lo("ຫັກຄ່າທຳນຽມ", "Fee Deduction")}
                              </span>
                              <span
                                className={`text-[12px] font-bold shrink-0 ${txn.type === "topup" ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}
                              >
                                {txn.type === "topup" ? "+" : "-"}
                                {fmtLAK(txn.amount)}
                              </span>
                            </div>
                            <p className="text-[10px] text-[#94a3b8] truncate">
                              {txn.ref} — {txn.note}
                            </p>
                            <p className="text-[10px] text-[#94a3b8]">
                              {new Date(txn.ts).toLocaleString("lo-LA")}
                            </p>
                            {txn.proofImage && (
                              <img
                                src={txn.proofImage}
                                alt="proof"
                                className="mt-1.5 rounded-lg w-full max-h-[100px] object-cover border border-[#e2e8f0] dark:border-[#2d3348]"
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </Card>
            </div>
          )}
        </div>

        {/* ── Low Balance Alert Banner ── */}
        {lowCount > 0 && (
          <div className="mt-4 flex items-start gap-2.5 rounded-[20px] bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-4 py-3">
            <AlertTriangleIcon className="size-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
            <p className="text-[12px] text-amber-700 dark:text-amber-400">
              {lo(
                `ມີ ${lowCount.toLocaleString("en-US")} ບໍລິສັດ ທີ່ຍອດເງິນຕ່ຳກວ່າ ${fmtLAK(LOW_BALANCE_THRESHOLD)} — ຄວນຕື່ມເງິນກ່ອນທີ່ Manifest ຈະຖືກລ໋ອກ`,
                `${lowCount.toLocaleString("en-US")} ${lowCount === 1 ? "company has" : "companies have"} a balance below ${fmtLAK(LOW_BALANCE_THRESHOLD)} — please top up before manifests are blocked`,
              )}
            </p>
          </div>
        )}
      </div>
      {/* end content wrapper */}

      {/* ── Top-up Modal ── */}
      {topupOpen && (
        <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#deddff] dark:border-[#312e81]/40 w-full max-w-[440px]">
            {/* Modal header */}
            <div className="flex items-center justify-between px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#eef2ff] flex items-center justify-center">
                  <TrendingUpIcon className="size-3.5 text-[#4f46e5]" />
                </div>
                <h2 className="text-[14px] font-bold text-[#1e293b] dark:text-white">
                  {lo("ຕື່ມເງິນ Wallet", "Top-up Wallet")}
                </h2>
              </div>
              <button
                onClick={() => setTopupOpen(false)}
                className="w-8 h-8 rounded-xl flex items-center justify-center hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348] text-[#94a3b8]"
              >
                <XIcon className="size-4" />
              </button>
            </div>

            <div className="p-5 flex flex-col gap-4">
              {/* Company select */}
              <div>
                <label className="text-[11px] font-semibold text-[#64748b] mb-1 block">
                  {lo("ບໍລິສັດ *", "Company *")}
                </label>
                <select
                  value={topupCompany}
                  onChange={(e) => setTopupCompany(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-[13px] text-[#1e293b] dark:text-[#e2e8f0] outline-none focus:border-[#4f46e5]"
                >
                  <option value="">{lo("ເລືອກ...", "Select...")}</option>
                  {COMPANIES.map((c) => (
                    <option key={c} value={c}>
                      {c} — {fmtLAK(walletOf(c)?.balance ?? 0)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Amount */}
              <div>
                <label className="text-[11px] font-semibold text-[#64748b] mb-1 block">
                  {lo("ຈຳນວນເງິນ (LAK) *", "Amount (LAK) *")}
                </label>
                <Input
                  value={topupAmount}
                  onChange={(e) => setTopupAmount(e.target.value)}
                  placeholder="1,000,000"
                  className="h-9 text-[13px] rounded-xl border-[#e2e8f0] dark:border-[#2d3348]"
                />
                {topupAmount &&
                  !isNaN(parseFloat(topupAmount.replace(/,/g, ""))) && (
                    <p className="text-[10px] text-[#64748b] mt-1">
                      ≈ {fmtUSD(parseFloat(topupAmount.replace(/,/g, "")))}
                    </p>
                  )}
              </div>

              {/* Transfer ref */}
              <div>
                <label className="text-[11px] font-semibold text-[#64748b] mb-1 block">
                  {lo("ເລກທີໂອນ (Reference)", "Transfer Reference")}
                </label>
                <Input
                  value={topupRef}
                  onChange={(e) => setTopupRef(e.target.value)}
                  placeholder="TRF-2026-XXXX"
                  className="h-9 text-[13px] rounded-xl border-[#e2e8f0] dark:border-[#2d3348]"
                />
              </div>

              {/* Note */}
              <div>
                <label className="text-[11px] font-semibold text-[#64748b] mb-1 block">
                  {lo("ໝາຍເຫດ", "Note")}
                </label>
                <Input
                  value={topupNote}
                  onChange={(e) => setTopupNote(e.target.value)}
                  placeholder={lo("ຕື່ມໂດຍ Admin...", "Top-up by Admin...")}
                  className="h-9 text-[13px] rounded-xl border-[#e2e8f0] dark:border-[#2d3348]"
                />
              </div>

              {/* Proof upload */}
              <div>
                <label className="text-[11px] font-semibold text-[#64748b] mb-1 block">
                  {lo("ຫຼັກຖານການໂອນ (ຮູບ)", "Transfer Proof (Image)")}
                </label>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                {topupProof ? (
                  <div className="relative">
                    <img
                      src={topupProof}
                      alt="proof"
                      className="w-full max-h-[140px] object-cover rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]"
                    />
                    <button
                      onClick={() => setTopupProof("")}
                      className="absolute top-1.5 right-1.5 w-6 h-6 bg-black/50 rounded-full flex items-center justify-center"
                    >
                      <XIcon className="size-3 text-white" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="w-full h-16 rounded-xl border-2 border-dashed border-[#e2e8f0] dark:border-[#2d3348] flex flex-col items-center justify-center gap-1 text-[#94a3b8] hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors"
                  >
                    <UploadIcon className="size-4" />
                    <span className="text-[11px]">
                      {lo("ກົດເພື່ອອັບໂຫຼດ", "Click to upload")}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Modal footer */}
            <div className="flex justify-end gap-2 px-5 pb-5">
              <button
                onClick={() => setTopupOpen(false)}
                className="px-4 py-2 rounded-xl text-[13px] font-semibold text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348]"
              >
                {lo("ຍົກເລີກ", "Cancel")}
              </button>
              <button
                onClick={handleTopup}
                className="px-5 py-2 rounded-xl text-[13px] font-semibold bg-gradient-to-r from-[#4f46e5] to-[#6d28d9] text-white hover:from-[#4338ca] hover:to-[#5b21b6] flex items-center gap-1.5"
              >
                <TrendingUpIcon className="size-3.5" />
                {lo("ຢືນຢັນຕື່ມເງິນ", "Confirm Top-up")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
