// CompanyBankAccountsSection — bank account management UI embedded in
// the Wallet tab. Companies must register at least one verified bank
// account before any top-up can be recorded — this satisfies the
// KYC/AML audit chain (every wallet credit traces back to a known
// source bank). Withdrawals likewise require a destination account.
//
// Data: walletStore (localStorage-backed, soft-delete on remove).

import { useEffect, useMemo, useState } from "react";
import {
  LandmarkIcon,
  PlusIcon,
  StarIcon,
  TrashIcon,
  EditIcon,
  CheckCircle2Icon,
  ClockIcon,
  AlertTriangleIcon,
  XIcon,
  ChevronDownIcon,
} from "lucide-react";
import {
  loadBankAccountsForCompany,
  upsertBankAccount,
  removeBankAccount,
  hydrateWalletStore,
  LAO_BANKS,
  WALLET_CURRENCIES,
  type BankAccount,
} from "@/lib/walletStore";
import { useToast } from "@/hooks/use-toast";

export interface CompanyBankAccountsSectionProps {
  companyName: string;
  /** Notifies parent whenever accounts change so Wallet can refresh. */
  onAccountsChange?: () => void;
}

export function CompanyBankAccountsSection({
  companyName,
  onAccountsChange,
}: CompanyBankAccountsSectionProps) {
  const { toast } = useToast();
  const [, setBump] = useState(0);
  const bump = () => {
    setBump((n) => n + 1);
    onAccountsChange?.();
  };

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await hydrateWalletStore();
        if (!cancelled) bump();
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const accounts = useMemo(
    () => loadBankAccountsForCompany(companyName),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [companyName, accountsVersion()],
  );

  const [editing, setEditing] = useState<BankAccount | null>(null);
  const [creating, setCreating] = useState(false);

  function handleDelete(a: BankAccount) {
    if (!confirm(`ລົບບັນຊີ ${a.bankName} ${a.accountNumber}?`)) return;
    removeBankAccount(a.id);
    toast({ variant: "success" as any, title: "ລົບບັນຊີສຳເລັດ" });
    bump();
  }

  function handleSetPrimary(a: BankAccount) {
    upsertBankAccount({ ...a, isPrimary: true });
    toast({
      variant: "success" as any,
      title: "ຕັ້ງເປັນບັນຊີຫຼັກ",
      description: `${a.bankName} • ${a.currency}`,
    });
    bump();
  }

  return (
    <div className="bg-white dark:bg-[#1a1d2e] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#f1f5f9] bg-gradient-to-r from-indigo-50/50 to-white">
        <div>
          <h3 className="text-sm font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
            <LandmarkIcon className="size-4 text-indigo-600" />
            ບັນຊີທະນາຄານ (Bank Accounts)
          </h3>
          <p className="text-[11px] text-[#64748b] mt-0.5">
            ບັນຊີຕົ້ນທາງສຳລັບການຕື່ມເງິນ — ຕ້ອງມີຢ່າງໜ້ອຍ 1 ບັນຊີກ່ອນຕື່ມເງິນ
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
        >
          <PlusIcon className="size-4" />
          ເພີ່ມບັນຊີ
        </button>
      </div>

      {accounts.length === 0 ? (
        <EmptyState onAdd={() => setCreating(true)} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 p-4">
          {accounts.map((a) => (
            <BankCard
              key={a.id}
              account={a}
              onEdit={() => setEditing(a)}
              onDelete={() => handleDelete(a)}
              onSetPrimary={() => handleSetPrimary(a)}
            />
          ))}
        </div>
      )}

      {(creating || editing) && (
        <BankAccountModal
          companyName={companyName}
          initial={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSave={(account) => {
            upsertBankAccount(account);
            toast({
              variant: "success" as any,
              title: editing ? "ບັນທຶກການແກ້ໄຂ" : "ເພີ່ມບັນຊີສຳເລັດ",
              description: `${account.bankName} • ${account.accountNumber}`,
            });
            setCreating(false);
            setEditing(null);
            bump();
          }}
        />
      )}
    </div>
  );
}

/* Helper to force re-read of cache without exposing internal state. */
function accountsVersion() {
  // Re-reads cache on every render through useMemo dep. Cheap because
  // loadBankAccountsForCompany is just a filter over an in-memory array.
  return Math.random();
}

/* ─────────────── Empty state ─────────────── */
function EmptyState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="p-8 text-center">
      <div className="size-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto mb-3">
        <AlertTriangleIcon className="size-7 text-amber-600" />
      </div>
      <h4 className="text-sm font-bold text-[#1e293b] dark:text-white">
        ຍັງບໍ່ມີບັນຊີທະນາຄານ
      </h4>
      <p className="text-xs text-[#64748b] mt-1 max-w-md mx-auto">
        ກະລຸນາເພີ່ມບັນຊີທະນາຄານຢ່າງໜ້ອຍ 1 ບັນຊີ ກ່ອນທີ່ຈະສາມາດຕື່ມເງິນເຂົ້າກະເປົາໄດ້.
        ນີ້ແມ່ນຂັ້ນຕອນ KYC ສຳລັບການກວດສອບແຫຼ່ງເງິນ.
      </p>
      <button
        onClick={onAdd}
        className="inline-flex items-center gap-1.5 mt-4 h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
      >
        <PlusIcon className="size-4" />
        ເພີ່ມບັນຊີທະນາຄານ
      </button>
    </div>
  );
}

/* ─────────────── Bank account card ─────────────── */
function BankCard({
  account,
  onEdit,
  onDelete,
  onSetPrimary,
}: {
  account: BankAccount;
  onEdit: () => void;
  onDelete: () => void;
  onSetPrimary: () => void;
}) {
  const currency = WALLET_CURRENCIES.find((c) => c.code === account.currency);
  return (
    <div
      className={`relative rounded-xl border p-4 transition-shadow hover:shadow-sm ${
        account.isPrimary
          ? "border-indigo-300 bg-indigo-50/40"
          : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e]"
      }`}
    >
      {account.isPrimary && (
        <span className="absolute top-2 right-2 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">
          <StarIcon className="size-2.5 fill-white" /> ບັນຊີຫຼັກ
        </span>
      )}
      <div className="flex items-center gap-2.5 mb-2">
        <div className="size-9 rounded-lg bg-indigo-100 flex items-center justify-center shrink-0">
          <LandmarkIcon className="size-4 text-indigo-700" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-[#1e293b] dark:text-white truncate">
            {account.bankName}
          </p>
          <p className="text-[10px] text-[#64748b]">{account.bankCode}</p>
        </div>
      </div>
      <div className="space-y-1.5 mb-3">
        <KV label="ເລກບັນຊີ" value={account.accountNumber} mono />
        <KV label="ຊື່ບັນຊີ" value={account.accountHolder} />
        <div className="flex items-center justify-between text-[11px]">
          <span className="text-[#94a3b8]">ສະກຸນເງິນ</span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
            {currency?.symbol} {account.currency}
          </span>
        </div>
        {account.branch && (
          <KV label="ສາຂາ" value={account.branch} />
        )}
      </div>
      <div className="flex items-center justify-between border-t border-[#f1f5f9] pt-2">
        <StatusBadge status={account.status} />
        <div className="flex items-center gap-1">
          {!account.isPrimary && (
            <button
              onClick={onSetPrimary}
              title="ຕັ້ງເປັນບັນຊີຫຼັກ"
              className="size-7 rounded-lg hover:bg-indigo-50 flex items-center justify-center text-[#64748b] hover:text-indigo-600"
            >
              <StarIcon className="size-3.5" />
            </button>
          )}
          <button
            onClick={onEdit}
            title="ແກ້ໄຂ"
            className="size-7 rounded-lg hover:bg-[#f1f5f9] flex items-center justify-center text-[#64748b] hover:text-[#1e293b] dark:text-white"
          >
            <EditIcon className="size-3.5" />
          </button>
          <button
            onClick={onDelete}
            title="ລົບ"
            className="size-7 rounded-lg hover:bg-rose-50 flex items-center justify-center text-[#64748b] hover:text-rose-600"
          >
            <TrashIcon className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function KV({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-[#94a3b8] shrink-0">{label}</span>
      <span
        className={`text-[#1e293b] dark:text-white font-semibold truncate ml-2 ${mono ? "font-mono" : ""}`}
      >
        {value}
      </span>
    </div>
  );
}

function StatusBadge({ status }: { status: BankAccount["status"] }) {
  const map = {
    active: {
      lo: "ໃຊ້ງານໄດ້",
      cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
      Icon: CheckCircle2Icon,
    },
    pending: {
      lo: "ລໍຖ້າກວດສອບ",
      cls: "bg-amber-50 text-amber-700 border-amber-200",
      Icon: ClockIcon,
    },
    inactive: {
      lo: "ປິດໃຊ້ງານ",
      cls: "bg-slate-50 dark:bg-[#0f111a] text-slate-600 border-slate-200 dark:border-[#2d3348]",
      Icon: XIcon,
    },
  } as const;
  const m = map[status];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${m.cls}`}
    >
      <m.Icon className="size-2.5" />
      {m.lo}
    </span>
  );
}

/* ─────────────── Add / Edit modal ─────────────── */
function BankAccountModal({
  companyName,
  initial,
  onClose,
  onSave,
}: {
  companyName: string;
  initial: BankAccount | null;
  onClose: () => void;
  onSave: (account: BankAccount) => void;
}) {
  const [bankCode, setBankCode] = useState(initial?.bankCode || "BCEL");
  const [bankName, setBankName] = useState(initial?.bankName || LAO_BANKS[0].name);
  const [accountNumber, setAccountNumber] = useState(initial?.accountNumber || "");
  const [accountHolder, setAccountHolder] = useState(
    initial?.accountHolder || companyName,
  );
  const [currency, setCurrency] = useState(initial?.currency || "LAK");
  const [branch, setBranch] = useState(initial?.branch || "");
  const [isPrimary, setIsPrimary] = useState(initial?.isPrimary || false);
  const [status, setStatus] = useState<BankAccount["status"]>(
    initial?.status || "pending",
  );

  const [bankOpen, setBankOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);

  function pickBank(code: string) {
    const meta = LAO_BANKS.find((b) => b.code === code);
    setBankCode(code);
    setBankName(meta?.name || "");
    setBankOpen(false);
  }

  function handleSave() {
    if (!bankCode || !bankName || !accountNumber.trim() || !accountHolder.trim()) {
      alert("ກະລຸນາປ້ອນຂໍ້ມູນທີ່ຈຳເປັນ");
      return;
    }
    const account: BankAccount = {
      id: initial?.id || `BANK-${Date.now()}`,
      company: companyName,
      bankCode,
      bankName,
      accountNumber: accountNumber.trim(),
      accountHolder: accountHolder.trim(),
      currency,
      branch: branch.trim() || undefined,
      isPrimary,
      status,
      createdAt: initial?.createdAt || Date.now(),
    };
    onSave(account);
  }

  return (
    <div
      className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-[#1a1d2e] rounded-2xl w-full max-w-lg shadow-2xl flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-5 border-b border-[#f1f5f9]">
          <h3 className="font-bold text-[#1e293b] dark:text-white flex items-center gap-2">
            <LandmarkIcon className="size-4 text-indigo-600" />
            {initial ? "ແກ້ໄຂບັນຊີທະນາຄານ" : "ເພີ່ມບັນຊີທະນາຄານໃໝ່"}
          </h3>
          <button
            onClick={onClose}
            className="size-7 rounded-lg hover:bg-[#f1f5f9] flex items-center justify-center"
          >
            <XIcon className="size-4 text-[#64748b]" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-3">
          {/* Bank picker */}
          <Field label="ທະນາຄານ *">
            <div className="relative">
              <button
                type="button"
                onClick={() => setBankOpen((v) => !v)}
                className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none flex items-center justify-between gap-2 hover:border-indigo-500 text-left"
              >
                <span className="truncate">{bankName}</span>
                <ChevronDownIcon className="size-3.5 text-[#64748b] shrink-0" />
              </button>
              {bankOpen && (
                <div className="absolute z-10 top-full mt-1 inset-x-0 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg shadow-lg overflow-hidden max-h-60 overflow-y-auto">
                  {LAO_BANKS.map((b) => (
                    <button
                      key={b.code}
                      type="button"
                      onClick={() => pickBank(b.code)}
                      className={`w-full px-3 py-2 text-left text-xs hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] flex items-center justify-between gap-2 ${
                        bankCode === b.code
                          ? "bg-indigo-50 text-indigo-700 font-semibold"
                          : "text-[#475569]"
                      }`}
                    >
                      <span className="truncate">{b.name}</span>
                      <span className="text-[10px] text-[#94a3b8] font-mono">
                        {b.code}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Field>

          {/* Account number + currency */}
          <div className="grid grid-cols-3 gap-3">
            <Field label="ເລກບັນຊີ *" className="col-span-2">
              <input
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="010-12-00-12345678-001"
                className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none focus:border-indigo-500 font-mono"
              />
            </Field>
            <Field label="ສະກຸນເງິນ *">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setCurrencyOpen((v) => !v)}
                  className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none flex items-center justify-between gap-2 hover:border-indigo-500"
                >
                  <span>{currency}</span>
                  <ChevronDownIcon className="size-3.5 text-[#64748b]" />
                </button>
                {currencyOpen && (
                  <div className="absolute z-10 top-full mt-1 right-0 w-[160px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-lg shadow-lg overflow-hidden">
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
                            ? "bg-indigo-50 text-indigo-700 font-semibold"
                            : "text-[#475569]"
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          <span className="font-bold">{c.symbol}</span>
                          {c.code}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </Field>
          </div>

          {/* Account holder + branch */}
          <Field label="ຊື່ບັນຊີ *">
            <input
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none focus:border-indigo-500"
            />
          </Field>
          <Field label="ສາຂາ">
            <input
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="ສາຂາວຽງຈັນ"
              className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none focus:border-indigo-500"
            />
          </Field>

          {/* Status + Primary toggle */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="ສະຖານະ">
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as BankAccount["status"])
                }
                className="w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#1e293b] dark:text-white outline-none focus:border-indigo-500"
              >
                <option value="pending">ລໍຖ້າກວດສອບ</option>
                <option value="active">ໃຊ້ງານໄດ້</option>
              </select>
            </Field>
            <Field label="ບັນຊີຫຼັກ">
              <label className="flex items-center gap-2 h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] cursor-pointer hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]">
                <input
                  type="checkbox"
                  checked={isPrimary}
                  onChange={(e) => setIsPrimary(e.target.checked)}
                  className="size-4 accent-indigo-600"
                />
                <span className="text-xs text-[#475569]">
                  ໃຊ້ເປັນຄ່າເລີ່ມຕົ້ນ
                </span>
              </label>
            </Field>
          </div>

          <div className="bg-amber-50 border border-amber-200 rounded-lg p-2.5 text-[11px] text-amber-800">
            <AlertTriangleIcon className="size-3 inline mr-1" />
            ບັນຊີໃໝ່ຈະຢູ່ໃນສະຖານະ "ລໍຖ້າກວດສອບ" ຈົນກວ່າຝ່າຍການເງິນຈະ verify
            ເອກະສານທະນາຄານ.
          </div>
        </div>

        <div className="flex justify-end gap-2 p-4 border-t border-[#f1f5f9] bg-[#f8fafc] dark:bg-[#0f111a]">
          <button
            onClick={onClose}
            className="h-10 px-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm text-[#64748b] hover:bg-[#f1f5f9]"
          >
            ຍົກເລີກ
          </button>
          <button
            onClick={handleSave}
            className="h-10 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold"
          >
            {initial ? "ບັນທຶກ" : "ເພີ່ມບັນຊີ"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label className="block text-xs font-semibold text-[#475569] mb-1">
        {label}
      </label>
      {children}
    </div>
  );
}
