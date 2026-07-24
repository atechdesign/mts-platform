// CompanyWalletSection — embedded "ກະເປົາເງິນ (Wallet)" tab on the
// company-detail page. Surfaces 3 KPI summary cards, a transaction
// ledger table, and quick actions (Top-up / Withdraw / Download
// invoices).
//
// Currency:
//   • Top-up and withdraw both support 5 currencies (LAK/USD/THB/
//     CNY/EUR) via a dropdown. Each txn snapshot the rate-of-day so
//     past entries don't drift when rates change.
//   • Table renders a currency CHIP next to amount.
// Proof-of-payment:
//   • Top-up modal accepts an optional document upload (image or PDF).
//     Stored as a data URL on the txn record. Replace with object
//     storage when /api/wallet is wired.
//
// Data source: walletStore (localStorage-backed, keyed by company name).

import { useEffect, useMemo, useRef, useState } from "react";
import {
  WalletIcon,
  PlusIcon,
  MinusIcon,
  DownloadIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClockIcon,
  XIcon,
  SearchIcon,
  PaperclipIcon,
  FileTextIcon,
  ChevronDownIcon,
} from "lucide-react";
import {
  loadWallets,
  saveWallets,
  loadTxns,
  saveTxns,
  loadBankAccountsForCompany,
  fmtLAK,
  hydrateWalletStore,
  toLak,
  WALLET_CURRENCIES,
  type WalletTxn,
  type WalletCurrencyCode,
  type BankAccount,
  LOW_BALANCE_THRESHOLD,
} from "@/lib/walletStore";
import { useToast } from "@/hooks/use-toast";
import { NumberInput } from "@/components/NumberInput";
import { CompanyBankAccountsSection } from "@/components/CompanyBankAccountsSection";
import { MTSTableFooter, usePagedSlice } from "@/components/MTSTableFooter";

export interface CompanyWalletSectionProps {
  /** Lao company name used as the wallet key in walletStore. */
  companyName: string;
}

type TxnAction = "topup" | "withdraw";

export function CompanyWalletSection({ companyName }: CompanyWalletSectionProps) {
  const { toast } = useToast();

  // Hydrate wallet store from system_config once on mount, then mirror
  // local state for re-renders. Mutations re-read after persist().
  const [, setBump] = useState(0);
  const bump = () => setBump((n) => n + 1);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await hydrateWalletStore();
        if (!cancelled) bump();
      } catch {
        /* ignore — fall back to whatever's cached */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const balance = useMemo(() => {
    const w = loadWallets().find((x) => x.company === companyName);
    return w?.balance ?? 0;
  }, [companyName]);

  const balancesByCurrency = useMemo(() => {
    const w = loadWallets().find((x) => x.company === companyName);
    return w?.balancesByCurrency ?? {};
  }, [companyName]);

  const myTxns = useMemo(
    () => loadTxns().filter((t) => t.company === companyName).sort((a, b) => b.ts - a.ts),
    [companyName],
  );

  const pendingTotal = 0; // Placeholder until /api/wallet/pending lands.

  // Bank accounts gate top-ups (KYC). Re-read on every render — cheap
  // because it's a filter over an in-memory array; refresh triggered
  // via the bump() callback below.
  const bankAccounts = useMemo(
    () => loadBankAccountsForCompany(companyName),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [companyName, myTxns.length],
  );
  const hasAnyBankAccount = bankAccounts.length > 0;

  /* ─── Top-up / Withdraw modal state ─── */
  const [modalKind, setModalKind] = useState<TxnAction | null>(null);
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<WalletCurrencyCode>("LAK");
  const [bankAccountId, setBankAccountId] = useState<string>("");
  const [note, setNote] = useState("");
  const [proofDataUrl, setProofDataUrl] = useState<string | null>(null);
  const [proofName, setProofName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function resetModal() {
    setAmount("");
    setCurrency("LAK");
    setBankAccountId("");
    setNote("");
    setProofDataUrl(null);
    setProofName(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  /** Open top-up/withdraw, but guard top-up against missing bank accounts. */
  function openModal(kind: TxnAction) {
    if (kind === "topup" && !hasAnyBankAccount) {
      toast({
        title: "ກະລຸນາເພີ່ມບັນຊີທະນາຄານກ່ອນ",
        description: "ຕ້ອງມີບັນຊີທະນາຄານຢ່າງໜ້ອຍ 1 ບັນຊີ ກ່ອນຕື່ມເງິນ",
        variant: "destructive" as any,
      });
      // Scroll the bank section into view to guide the user.
      document
        .getElementById("wallet-bank-accounts")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    resetModal();
    // Auto-select primary bank account in the default currency.
    const primary = bankAccounts.find(
      (a) => a.isPrimary && a.currency === "LAK",
    );
    if (primary) {
      setBankAccountId(primary.id);
      setCurrency(primary.currency as WalletCurrencyCode);
    }
    setModalKind(kind);
  }

  function closeModal() {
    setModalKind(null);
    resetModal();
  }

  function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "ໄຟລ໌ໃຫຍ່ເກີນໄປ",
        description: "ກະລຸນາເລືອກໄຟລ໌ທີ່ນ້ອຍກວ່າ 5MB",
        variant: "destructive" as any,
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setProofDataUrl(typeof reader.result === "string" ? reader.result : null);
      setProofName(file.name);
    };
    reader.readAsDataURL(file);
  }

  function handleSubmit() {
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast({
        title: "ປະລິມານບໍ່ຖືກຕ້ອງ",
        description: "ກະລຸນາປ້ອນຈຳນວນເງິນທີ່ຖືກຕ້ອງ",
        variant: "destructive" as any,
      });
      return;
    }

    const amtLak = toLak(amt, currency);
    const isTopup = modalKind === "topup";

    // KYC guard — top-up requires a registered bank account that
    // matches the chosen currency.
    if (isTopup && !bankAccountId) {
      toast({
        title: "ກະລຸນາເລືອກບັນຊີຕົ້ນທາງ",
        description: "ການຕື່ມເງິນຕ້ອງລະບຸບັນຊີທະນາຄານທີ່ໂອນເງິນມາ",
        variant: "destructive" as any,
      });
      return;
    }

    // Withdraw guard — block over-draft.
    if (!isTopup && amtLak > balance) {
      toast({
        title: "ຍອດເງິນບໍ່ພຽງພໍ",
        description: `ກະເປົາມີ ${fmtLAK(balance)} — ບໍ່ສາມາດຖອນ ${fmtLAK(amtLak)} ໄດ້`,
        variant: "destructive" as any,
      });
      return;
    }

    const wallets = loadWallets();
    const idx = wallets.findIndex((w) => w.company === companyName);
    const delta = isTopup ? amtLak : -amtLak;
    const currencyDelta = isTopup ? amt : -amt;

    if (idx >= 0) {
      const current = wallets[idx];
      wallets[idx] = {
        ...current,
        balance: (current.balance ?? 0) + delta,
        balancesByCurrency: {
          ...(current.balancesByCurrency ?? {}),
          [currency]:
            ((current.balancesByCurrency ?? {})[currency] ?? 0) + currencyDelta,
        },
      };
    } else if (isTopup) {
      // Withdraw against missing wallet would have failed the guard above.
      wallets.push({
        company: companyName,
        balance: delta,
        balancesByCurrency: { [currency]: currencyDelta },
      });
    }
    saveWallets(wallets);

    const sourceAccount = bankAccounts.find((a) => a.id === bankAccountId);
    const txn: WalletTxn = {
      id: `TXN-${Date.now()}`,
      company: companyName,
      type: isTopup ? "topup" : "deduction",
      amount: amt,
      currency,
      amountLak: amtLak,
      ref: `${isTopup ? "TOPUP" : "WD"}-${Date.now().toString().slice(-6)}`,
      note: note.trim() || (isTopup ? "ຕື່ມເງິນ" : "ຖອນເງິນ"),
      ts: Date.now(),
      proofImage: proofDataUrl || undefined,
      proofName: proofName || undefined,
      bankAccountId: sourceAccount?.id,
      bankAccountLabel: sourceAccount
        ? `${sourceAccount.bankCode} • ${sourceAccount.accountNumber}`
        : undefined,
    };
    saveTxns([txn, ...loadTxns()]);
    toast({
      variant: "success" as any,
      title: isTopup ? "ຕື່ມເງິນສຳເລັດ" : "ຖອນເງິນສຳເລັດ",
      description: `${formatWithChip(amt, currency)} • ${companyName}`,
    });
    closeModal();
    bump();
  }

  /* ─── Status derivation ─── */
  const financeStatus = useMemo(() => {
    if (pendingTotal > 0)
      return {
        lo: "ມີໜີ້ຄ້າງເກີນກຳນົດ",
        cls: "bg-red-50 text-red-700 border-red-200",
        icon: AlertTriangleIcon,
      };
    if (balance < LOW_BALANCE_THRESHOLD)
      return {
        lo: "ຍອດເງິນຕ່ຳ",
        cls: "bg-amber-50 text-amber-700 border-amber-200",
        icon: ClockIcon,
      };
    return {
      lo: "ປົກກະຕິ",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
      icon: CheckCircle2Icon,
    };
  }, [balance, pendingTotal]);
  const StatusIcon = financeStatus.icon;

  /* ─── Search ─── */
  const [search, setSearch] = useState("");
  const filteredTxns = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return myTxns;
    return myTxns.filter(
      (t) =>
        t.id.toLowerCase().includes(needle) ||
        t.ref.toLowerCase().includes(needle) ||
        t.note.toLowerCase().includes(needle) ||
        (t.currency || "").toLowerCase().includes(needle),
    );
  }, [myTxns, search]);

  const {
    sliced: pagedTxns,
    page,
    setPage,
    pageSize,
    setPageSize,
  } = usePagedSlice(filteredTxns, 10);

  const activeCurrencies = useMemo(
    () =>
      Object.entries(balancesByCurrency).filter(([, v]) => Math.abs(v) > 0.0001),
    [balancesByCurrency],
  );

  return (
    <div className="space-y-4">
      {/* Section title + quick actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-bold text-[#1e293b] dark:text-white text-lg flex items-center gap-2">
          <WalletIcon className="size-5 text-emerald-600" />
          ກະເປົາເງິນ (Wallet)
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              toast({
                title: "ດຶງໃບແຈ້ງໜີ້",
                description: "ຍັງບໍ່ມີໃບແຈ້ງໜີ້ໃໝ່",
              });
            }}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#475569] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
          >
            <DownloadIcon className="size-3.5" />
            ດຶງຂໍ້ມູນໃບແຈ້ງໜີ້
          </button>
          <button
            onClick={() => openModal("withdraw")}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl border border-rose-200 bg-white dark:bg-[#1a1d2e] text-rose-600 hover:bg-rose-50 text-sm font-semibold"
          >
            <MinusIcon className="size-4" />
            ຖອນເງິນ
          </button>
          <button
            onClick={() => openModal("topup")}
            title={
              !hasAnyBankAccount ? "ກະລຸນາເພີ່ມບັນຊີທະນາຄານກ່ອນ" : undefined
            }
            className={`inline-flex items-center gap-1.5 h-9 px-4 rounded-xl text-white text-sm font-semibold ${
              hasAnyBankAccount
                ? "bg-emerald-600 hover:bg-emerald-700"
                : "bg-slate-300 cursor-not-allowed"
            }`}
          >
            <PlusIcon className="size-4" />
            ຕື່ມເງິນ
          </button>
        </div>
      </div>

      {/* 3 Summary cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* Current balance */}
        <div className="bg-gradient-to-br from-emerald-50 to-white border border-emerald-200 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-emerald-700">
              ຍອດເງິນຄົງເຫຼືອ
            </p>
            <div className="size-8 rounded-lg bg-emerald-100 flex items-center justify-center">
              <WalletIcon className="size-4 text-emerald-700" />
            </div>
          </div>
          <p className="text-2xl font-bold text-emerald-700">
            {fmtLAK(balance)}
          </p>
          {activeCurrencies.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {activeCurrencies.map(([code, value]) => (
                <CurrencyChip
                  key={code}
                  code={code}
                  amount={value}
                  variant="balance"
                />
              ))}
            </div>
          )}
          <p className="text-[10px] text-[#94a3b8] mt-1">Current Balance</p>
        </div>

        {/* Pending invoices */}
        <div className="bg-gradient-to-br from-amber-50 to-white border border-amber-200 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-amber-700">ຍອດຄ້າງຊຳລະ</p>
            <div className="size-8 rounded-lg bg-amber-100 flex items-center justify-center">
              <ClockIcon className="size-4 text-amber-700" />
            </div>
          </div>
          <p className="text-2xl font-bold text-amber-700">
            {fmtLAK(pendingTotal)}
          </p>
          <p className="text-[10px] text-[#94a3b8] mt-1">Pending Invoices</p>
        </div>

        {/* Finance status */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-semibold text-[#64748b]">ສະຖານະການເງິນ</p>
            <div className="size-8 rounded-lg bg-[#f1f5f9] flex items-center justify-center">
              <StatusIcon className="size-4 text-[#475569]" />
            </div>
          </div>
          <div className="mt-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-bold border ${financeStatus.cls}`}
            >
              <StatusIcon className="size-3.5" />
              {financeStatus.lo}
            </span>
          </div>
          <p className="text-[10px] text-[#94a3b8] mt-2">Financial Status</p>
        </div>
      </div>

      {/* Bank accounts — gates top-up. Wrap with anchor id so the toast
          "scrollIntoView" can land users here. */}
      <div id="wallet-bank-accounts">
        <CompanyBankAccountsSection
          companyName={companyName}
          onAccountsChange={bump}
        />
      </div>

      {/* Transaction history */}
      <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] w-full overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#f1f5f9]">
          <h3 className="text-sm font-bold text-[#1e293b] dark:text-white">
            ປະຫວັດການເງິນ (Transaction Ledger)
          </h3>
          <div className="relative w-full sm:w-[260px]">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#94a3b8]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ຄົ້ນຫາ ໝາຍເລກ, ສະກຸນເງິນ..."
              className="w-full h-8 pl-9 pr-3 rounded-lg bg-[#f8faff] border border-[#e2e8f0] dark:border-[#2d3348] text-xs text-[#1e293b] dark:text-white outline-none focus:border-emerald-500"
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-[#f8fafc] dark:bg-[#0f111a] border-b border-[#e2e8f0] dark:border-[#2d3348] divide-x divide-[#e2e8f0]">
                {[
                  "ວັນທີ",
                  "ປະເພດ",
                  "ຈຳນວນເງິນ",
                  "ສະກຸນເງິນ",
                  "ເລກທີໃບຮັບ",
                  "ເອກະສານ",
                  "ໝາຍເຫດ",
                  "ສະຖານະ",
                ].map((h) => (
                  <th
                    key={h}
                    className="px-3 py-2.5 text-left text-xs text-[#374151] font-semibold whitespace-nowrap"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredTxns.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-10 text-center text-[#94a3b8] text-sm"
                  >
                    ຍັງບໍ່ມີປະຫວັດການເງິນ — ກົດ "ຕື່ມເງິນ" ເພື່ອເລີ່ມຕົ້ນ
                  </td>
                </tr>
              ) : (
                pagedTxns.map((t) => {
                  const isIn = t.type === "topup";
                  const code = t.currency || "LAK";
                  return (
                    <tr
                      key={t.id}
                      className="border-t border-[#f1f5f9] divide-x divide-[#f1f5f9] hover:bg-[#fafbff]"
                    >
                      <td className="px-3 py-2.5 text-xs text-[#475569] whitespace-nowrap">
                        {new Date(t.ts).toLocaleDateString("en-GB")}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            isIn
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}
                        >
                          {isIn ? (
                            <TrendingUpIcon className="size-3" />
                          ) : (
                            <TrendingDownIcon className="size-3" />
                          )}
                          {isIn ? "ຮັບເຂົ້າ" : "ຈ່າຍອອກ"}
                        </span>
                      </td>
                      <td
                        className={`px-3 py-2.5 text-sm font-bold tabular-nums whitespace-nowrap ${isIn ? "text-emerald-700" : "text-rose-700"}`}
                      >
                        {isIn ? "+" : "-"} {formatAmount(t.amount, code)}
                        {code !== "LAK" && (
                          <span className="ml-1 text-[10px] text-[#94a3b8] font-normal">
                            (≈ {fmtLAK(t.amountLak ?? toLak(t.amount, code))})
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <CurrencyChip code={code} />
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[#475569] font-mono whitespace-nowrap">
                        {t.ref || "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        {t.proofImage ? (
                          <a
                            href={t.proofImage}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] hover:bg-indigo-100"
                          >
                            <PaperclipIcon className="size-3" />
                            {t.proofName || "ເບິ່ງ"}
                          </a>
                        ) : (
                          <span className="text-[11px] text-[#94a3b8]">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-[#475569] max-w-[240px] truncate">
                        {t.note}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          ສຳເລັດ
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <MTSTableFooter
          total={filteredTxns.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
        />
      </div>

      {/* Audit notice */}
      <div className="bg-[#eef2ff] border border-[#c7d2fe] dark:border-[#312e5f] rounded-xl p-3 flex items-start gap-2">
        <CheckCircle2Icon className="size-4 text-indigo-600 shrink-0 mt-0.5" />
        <div>
          <p className="text-xs font-semibold text-indigo-700">
            Audit & Compliance
          </p>
          <p className="text-[11px] text-indigo-600 mt-0.5">
            ທຸກລາຍການເງິນຖືກບັນທຶກແບບ immutable ແລະ ຜູກກັບ Mineral Ledger ໂດຍ
            Transaction ID. ລາຍການທີ່ບໍ່ແມ່ນ LAK ຈະຖືກ snapshot ດ້ວຍອັດຕາ
            ແລກປ່ຽນ ປະຈຳວັນທີ່ບັນທຶກ.
          </p>
        </div>
      </div>

      {/* Top-up / Withdraw modal */}
      {modalKind && (
        <TxnModal
          kind={modalKind}
          companyName={companyName}
          amount={amount}
          setAmount={setAmount}
          currency={currency}
          setCurrency={setCurrency}
          bankAccountId={bankAccountId}
          setBankAccountId={setBankAccountId}
          bankAccounts={bankAccounts}
          note={note}
          setNote={setNote}
          proofDataUrl={proofDataUrl}
          proofName={proofName}
          fileInputRef={fileInputRef}
          handleFilePick={handleFilePick}
          clearProof={() => {
            setProofDataUrl(null);
            setProofName(null);
            if (fileInputRef.current) fileInputRef.current.value = "";
          }}
          balance={balance}
          onClose={closeModal}
          onSubmit={handleSubmit}
        />
      )}
    </div>
  );
}

/* ─────────────── Currency chip ─────────────── */
function CurrencyChip({
  code,
  amount,
  variant = "code",
}: {
  code: string;
  amount?: number;
  variant?: "code" | "balance";
}) {
  const meta = WALLET_CURRENCIES.find((c) => c.code === code);
  const tone = chipToneFor(code);
  if (variant === "balance" && amount !== undefined) {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${tone}`}
      >
        <span className="font-bold">{meta?.symbol ?? ""}</span>
        {formatAmount(amount, code)}
        <span className="text-[9px] opacity-70">{code}</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${tone}`}
    >
      <span>{meta?.symbol ?? ""}</span>
      {code}
    </span>
  );
}

function chipToneFor(code: string): string {
  switch (code) {
    case "LAK":
      return "bg-emerald-50 text-emerald-700 border-emerald-200";
    case "USD":
      return "bg-blue-50 text-blue-700 border-blue-200";
    case "THB":
      return "bg-rose-50 text-rose-700 border-rose-200";
    case "CNY":
      return "bg-amber-50 text-amber-700 border-amber-200";
    case "EUR":
      return "bg-indigo-50 text-indigo-700 border-indigo-200";
    default:
      return "bg-slate-50 dark:bg-[#0f111a] text-slate-700 border-slate-200 dark:border-[#2d3348]";
  }
}

function formatAmount(amount: number | string, code: string): string {
  // LAK rarely has decimals; everything else can.
  const decimals = code === "LAK" ? 0 : 2;
  const x = Number(String(amount).replace(/,/g, ""));
  const safe = Number.isFinite(x) ? x : 0;
  return safe.toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function formatWithChip(amount: number, code: string): string {
  const meta = WALLET_CURRENCIES.find((c) => c.code === code);
  return `${meta?.symbol ?? ""} ${formatAmount(amount, code)} ${code}`;
}

/* ─────────────── Transaction modal (top-up + withdraw) ───────────────
   Single modal serves both operations. The `kind` prop flips the title,
   colors, primary button, and validation. Keeping them merged avoids
   duplicating ~80 lines of form scaffolding. */
function TxnModal({
  kind,
  companyName,
  amount,
  setAmount,
  currency,
  setCurrency,
  bankAccountId,
  setBankAccountId,
  bankAccounts,
  note,
  setNote,
  proofDataUrl,
  proofName,
  fileInputRef,
  handleFilePick,
  clearProof,
  balance,
  onClose,
  onSubmit,
}: {
  kind: TxnAction;
  companyName: string;
  amount: string;
  setAmount: (v: string) => void;
  currency: WalletCurrencyCode;
  setCurrency: (v: WalletCurrencyCode) => void;
  bankAccountId: string;
  setBankAccountId: (v: string) => void;
  bankAccounts: BankAccount[];
  note: string;
  setNote: (v: string) => void;
  proofDataUrl: string | null;
  proofName: string | null;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  handleFilePick: (e: React.ChangeEvent<HTMLInputElement>) => void;
  clearProof: () => void;
  balance: number;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);

  // Bank accounts compatible with the picked currency.
  const eligibleAccounts = bankAccounts.filter(
    (a) => a.currency === currency && a.status !== "inactive",
  );
  const selectedAccount = eligibleAccounts.find((a) => a.id === bankAccountId);
  const isTopup = kind === "topup";
  const tone = isTopup ? "emerald" : "rose";
  const Icon = isTopup ? PlusIcon : MinusIcon;
  const title = isTopup ? "ຕື່ມເງິນເຂົ້າກະເປົາ" : "ຖອນເງິນອອກຈາກກະເປົາ";
  const submitLabel = isTopup ? "ຕື່ມເງິນ" : "ຖອນເງິນ";
  const meta = WALLET_CURRENCIES.find((c) => c.code === currency);
  const amtNum = Number(amount);
  const amtLak = Number.isFinite(amtNum) ? toLak(amtNum, currency) : 0;
  const overdraft = !isTopup && amtLak > balance && amtNum > 0;

  return (
    <div
      className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-md p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
            <Icon className={`size-4 text-${tone}-600`} />
            {title}
          </h3>
          <button
            onClick={onClose}
            className="size-7 rounded-lg hover:bg-[#f1f5f9] flex items-center justify-center"
          >
            <XIcon className="size-4 text-[#64748b]" />
          </button>
        </div>

        <div className="space-y-3">
          {/* Company (locked) */}
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              ບໍລິສັດ
            </label>
            <input
              value={companyName}
              readOnly
              className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white"
            />
          </div>

          {/* Amount + Currency in one row */}
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              ຈຳນວນເງິນ + ສະກຸນເງິນ *
            </label>
            <div className="flex gap-2">
              <div className="flex-1">
                <NumberInput
                  value={amount}
                  onChange={setAmount}
                  placeholder="0"
                  className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-right tabular-nums text-[#1e293b] dark:text-white outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </div>
              <div className="relative w-[130px]">
                <button
                  type="button"
                  onClick={() => setCurrencyOpen((v) => !v)}
                  className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none flex items-center justify-between gap-2 hover:border-emerald-500"
                >
                  <span className="flex items-center gap-1">
                    <span className="font-bold">{meta?.symbol}</span>
                    {currency}
                  </span>
                  <ChevronDownIcon className="size-3.5 text-[#64748b]" />
                </button>
                {currencyOpen && (
                  <div className="absolute z-10 top-full mt-1 right-0 w-[200px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg shadow-lg overflow-hidden">
                    {WALLET_CURRENCIES.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => {
                          setCurrency(c.code);
                          setCurrencyOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left text-xs hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] flex items-center justify-between gap-2 ${
                          currency === c.code
                            ? "bg-emerald-50 text-emerald-700 font-semibold"
                            : "text-[#475569]"
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="font-bold">{c.symbol}</span>
                          {c.label}
                        </span>
                        {currency === c.code && (
                          <CheckCircle2Icon className="size-3.5" />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
            {/* LAK equivalent helper */}
            {currency !== "LAK" && amtNum > 0 && (
              <p className="text-[10px] text-[#94a3b8] mt-1">
                ≈ {fmtLAK(amtLak)} (ອັດຕາແລກປ່ຽນ: 1 {currency} = {fmtLAK(meta?.rateToLak ?? 0)})
              </p>
            )}
            {overdraft && (
              <p className="text-[11px] text-rose-600 mt-1 font-semibold">
                ⚠ ຍອດເງິນບໍ່ພຽງພໍ — ກະເປົາມີ {fmtLAK(balance)}
              </p>
            )}
          </div>

          {/* Source bank account — only on topup. Filtered by currency. */}
          {isTopup && (
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                ບັນຊີຕົ້ນທາງ * <span className="text-[10px] text-[#94a3b8]">({currency})</span>
              </label>
              {eligibleAccounts.length === 0 ? (
                <div className="px-3 py-3 rounded-lg border border-dashed border-amber-300 bg-amber-50 text-xs text-amber-800">
                  <AlertTriangleIcon className="size-3 inline mr-1" />
                  ບໍ່ມີບັນຊີ {currency} —
                  ກະລຸນາເລືອກສະກຸນເງິນອື່ນ ຫຼື ເພີ່ມບັນຊີ {currency} ກ່ອນ
                </div>
              ) : (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setBankOpen((v) => !v)}
                    className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none flex items-center justify-between gap-2 hover:border-emerald-500 text-left"
                  >
                    {selectedAccount ? (
                      <span className="truncate">
                        <span className="font-mono text-xs">
                          {selectedAccount.bankCode}
                        </span>
                        <span className="mx-1 text-[#94a3b8]">•</span>
                        {selectedAccount.accountNumber}
                      </span>
                    ) : (
                      <span className="text-[#94a3b8]">ເລືອກບັນຊີ...</span>
                    )}
                    <ChevronDownIcon className="size-3.5 text-[#64748b] shrink-0" />
                  </button>
                  {bankOpen && (
                    <div className="absolute z-10 top-full mt-1 inset-x-0 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg shadow-lg overflow-hidden max-h-52 overflow-y-auto">
                      {eligibleAccounts.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setBankAccountId(a.id);
                            setBankOpen(false);
                          }}
                          className={`w-full px-3 py-2 text-left text-xs hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] ${
                            bankAccountId === a.id
                              ? "bg-emerald-50 text-emerald-700 font-semibold"
                              : "text-[#475569]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold truncate">
                              {a.bankName}
                            </span>
                            {a.isPrimary && (
                              <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700 font-bold">
                                ຫຼັກ
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[#94a3b8] font-mono">
                            {a.bankCode} • {a.accountNumber}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Note */}
          <div>
            <label className="block text-xs font-semibold text-[#475569] mb-1">
              ໝາຍເຫດ
            </label>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={isTopup ? "ການໂອນເງິນ..." : "ເຫດຜົນການຖອນ..."}
              className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none focus:border-emerald-500"
            />
          </div>

          {/* Proof of payment upload — only on top-up */}
          {isTopup && (
            <div>
              <label className="block text-xs font-semibold text-[#475569] mb-1">
                ເອກະສານຫຼັກຖານ (ໃບໂອນ, ໃບຮັບເງິນ)
              </label>
              {!proofDataUrl ? (
                <label className="flex items-center justify-center gap-2 w-full h-20 rounded-lg border-2 border-dashed border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] hover:bg-[#f1f5f9] cursor-pointer text-xs text-[#64748b]">
                  <PaperclipIcon className="size-4" />
                  <span>ກົດເພື່ອອັບໂຫລດ (PDF, JPG, PNG • ≤ 5MB)</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleFilePick}
                    className="hidden"
                  />
                </label>
              ) : (
                <div className="flex items-center gap-2 p-2 rounded-lg border border-emerald-200 bg-emerald-50">
                  {proofDataUrl.startsWith("data:image") ? (
                    <img
                      src={proofDataUrl}
                      alt={proofName ?? ""}
                      className="size-12 rounded-md object-cover border border-[#e2e8f0] dark:border-[#2d3348]"
                    />
                  ) : (
                    <div className="size-12 rounded-md bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center">
                      <FileTextIcon className="size-5 text-[#64748b]" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-emerald-700 truncate">
                      {proofName || "ເອກະສານ"}
                    </p>
                    <p className="text-[10px] text-[#64748b]">
                      ອັບໂຫລດສຳເລັດ
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={clearProof}
                    className="size-7 rounded-lg hover:bg-emerald-100 flex items-center justify-center"
                  >
                    <XIcon className="size-3.5 text-emerald-700" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={onClose}
              className="h-10 px-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
            >
              ຍົກເລີກ
            </button>
            <button
              onClick={onSubmit}
              disabled={
                !amount ||
                Number(amount) <= 0 ||
                overdraft ||
                (isTopup && !bankAccountId)
              }
              className={`h-10 px-5 rounded-xl text-white text-sm font-bold disabled:opacity-50 ${
                isTopup
                  ? "bg-emerald-600 hover:bg-emerald-700"
                  : "bg-rose-600 hover:bg-rose-700"
              }`}
            >
              {submitLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
