import {
  emitSystemConfigChange,
  fetchSystemConfig,
  saveSystemConfig,
} from "./systemConfig";
import { hasPortalAuthSession } from "./authFetch";

export const MANIFEST_FEE_LAK = 50_000;
export const LOW_BALANCE_THRESHOLD = 1_000_000;
export const USD_RATE = 21_000;
export const WALLET_STORE_KEY = "business.wallets";

// Supported wallet currencies. Rates are LAK-per-unit. These are
// hard-coded fallbacks; eventually they should hydrate from
// /api/master-data/currencies so finance can keep them current.
export const WALLET_CURRENCIES = [
  { code: "LAK", label: "ກີບ (LAK)", symbol: "₭", rateToLak: 1 },
  { code: "USD", label: "ໂດລາ (USD)", symbol: "$", rateToLak: USD_RATE },
  { code: "THB", label: "ບາດ (THB)", symbol: "฿", rateToLak: 600 },
  { code: "CNY", label: "ຢວນ (CNY)", symbol: "¥", rateToLak: 2_900 },
  { code: "EUR", label: "ຢູໂຣ (EUR)", symbol: "€", rateToLak: 22_500 },
] as const;

export type WalletCurrencyCode = (typeof WALLET_CURRENCIES)[number]["code"];

export function getCurrencyRate(code: string): number {
  return (
    WALLET_CURRENCIES.find((c) => c.code === code)?.rateToLak ?? 1
  );
}

export function toLak(amount: number, code: string): number {
  return amount * getCurrencyRate(code);
}

export type WalletBalance = {
  company: string;
  /** Aggregated balance in LAK across all currencies. */
  balance: number;
  /** Per-currency original balances. Optional for legacy rows. */
  balancesByCurrency?: Record<string, number>;
};

export type WalletTxn = {
  id: string;
  company: string;
  type: "topup" | "deduction";
  /** Original amount in the txn's own currency (default LAK). */
  amount: number;
  /** ISO 4217 currency code; default "LAK" if missing. */
  currency?: string;
  /** LAK-equivalent of `amount`, snapshotted at the conversion rate
   *  at the time of the txn. Drives summary KPIs without needing to
   *  re-convert with the current rate. */
  amountLak?: number;
  ref: string;
  note: string;
  ts: number;
  /** Data URL or remote URL of the proof-of-payment document. */
  proofImage?: string;
  /** Filename hint for the uploaded proof (for display only). */
  proofName?: string;
  /** Bank account used as source (top-up) or destination (withdraw).
   *  Required on new top-ups for KYC/audit; legacy txns may have none. */
  bankAccountId?: string;
  /** Snapshot of the bank account label at txn time (so renaming the
   *  bank account later doesn't rewrite history). */
  bankAccountLabel?: string;
  date?: string;
  balanceAfter?: number;
};

export const COMPANIES = [
  "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ",
  "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ",
  "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ",
  "ບໍລິສັດ ສະຫວັນ ມາຍນິ້ງ",
  "ບໍລິສັດ ວຽງຈັນ ມາຍນິ້ງ",
  "ບໍລິສັດ ຈຳປາສັກ ໂກນ",
  "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ",
];

const SEED_BALANCES: Record<string, number> = {
  "ບໍລິສັດ ລາວ ໂກນ ຈຳກັດ": 8_500_000,
  "ບໍລິສັດ ລ້ານຊ້າງ ມິເນີລາວ": 3_200_000,
  "ບໍລິສັດ ພູເບ້ຍ ມາຍນິ້ງ": 750_000,
  "ບໍລິສັດ ສະຫວັນ ມາຍນິ້ງ": 5_100_000,
  "ບໍລິສັດ ວຽງຈັນ ມາຍນິ້ງ": 420_000,
  "ບໍລິສັດ ຈຳປາສັກ ໂກນ": 2_800_000,
  "ບໍລິສັດ ແຮ່ທາດລາວ ຈຳກັດ": 0,
};

/** Lao banks commonly used by mining companies. Curated list — will
 *  eventually move to /api/master-data/banks. */
export const LAO_BANKS = [
  { code: "BCEL", name: "ທະນາຄານການຄ້າຕ່າງປະເທດລາວ (BCEL)" },
  { code: "LDB", name: "ທະນາຄານພັດທະນາລາວ (LDB)" },
  { code: "JDB", name: "ທະນາຄານຮ່ວມພັດທະນາ (JDB)" },
  { code: "ACLEDA", name: "ACLEDA Bank Lao" },
  { code: "STB", name: "ທະນາຄານ ສຽງທອງ (Saigon Thuong Tin Lao)" },
  { code: "MJB", name: "ທະນາຄານໄອຊີບີຊີ ລາວ" },
  { code: "BOC", name: "ທະນາຄານ Bank of China (Lao)" },
  { code: "IBL", name: "ທະນາຄານອຸດສາຫະກຳ (IBL)" },
  { code: "VIB", name: "ທະນາຄານວຽງຈັນພານິດ" },
  { code: "OTHER", name: "ອື່ນໆ" },
] as const;

export type BankAccount = {
  id: string;
  /** Company name (matches WalletBalance.company key). */
  company: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  /** ISO 4217 currency — restricts which txns can use this account. */
  currency: string;
  branch?: string;
  isPrimary?: boolean;
  /** active = verified & usable; pending = awaiting verification;
   *  inactive = soft-deleted, hidden from picker but preserved for
   *  audit links on past txns. */
  status: "active" | "pending" | "inactive";
  createdAt: number;
};

type WalletStoreState = {
  wallets: WalletBalance[];
  txns: WalletTxn[];
  bankAccounts?: BankAccount[];
};

let walletCache: WalletBalance[] = COMPANIES.map((company) => ({
  company,
  balance: SEED_BALANCES[company] ?? 0,
}));
let txnCache: WalletTxn[] = [];
let bankAccountsCache: BankAccount[] = [];
let hydrated = false;

function currentState(): WalletStoreState {
  return {
    wallets: walletCache,
    txns: txnCache,
    bankAccounts: bankAccountsCache,
  };
}

function logWalletStoreError(action: "hydrate" | "persist", error: unknown) {
  console.warn(`[walletStore] Failed to ${action} ${WALLET_STORE_KEY}`, error);
}

async function persist() {
  hydrated = true;
  try {
    await saveSystemConfig(WALLET_STORE_KEY, currentState());
  } catch (error) {
    logWalletStoreError("persist", error);
  }
  emitSystemConfigChange(WALLET_STORE_KEY);
}

export async function hydrateWalletStore(): Promise<WalletStoreState> {
  if (hydrated) {
    return currentState();
  }
  try {
    const state = await fetchSystemConfig<WalletStoreState>(WALLET_STORE_KEY);
    if (state?.wallets) {
      walletCache = state.wallets;
      txnCache = state.txns ?? [];
      bankAccountsCache = state.bankAccounts ?? [];
    } else if (hasPortalAuthSession()) {
      await persist();
      return currentState();
    }
  } catch (error) {
    logWalletStoreError("hydrate", error);
  }
  hydrated = true;
  emitSystemConfigChange(WALLET_STORE_KEY);
  return currentState();
}

export function loadWallets(): WalletBalance[] {
  return walletCache;
}

export function saveWallets(wallets: WalletBalance[]): void {
  walletCache = wallets;
  void persist();
}

export function loadTxns(): WalletTxn[] {
  return txnCache;
}

export function saveTxns(txns: WalletTxn[]): void {
  txnCache = txns;
  void persist();
}

/* ─────────────────────── Bank accounts ─────────────────────── */

export function loadBankAccounts(): BankAccount[] {
  return bankAccountsCache;
}

export function loadBankAccountsForCompany(company: string): BankAccount[] {
  return bankAccountsCache.filter(
    (a) => a.company === company && a.status !== "inactive",
  );
}

export function saveBankAccounts(accounts: BankAccount[]): void {
  bankAccountsCache = accounts;
  void persist();
}

export function upsertBankAccount(account: BankAccount): void {
  const idx = bankAccountsCache.findIndex((a) => a.id === account.id);
  let next = [...bankAccountsCache];
  if (idx >= 0) next[idx] = account;
  else next.push(account);

  // Enforce single isPrimary per (company, currency).
  if (account.isPrimary) {
    next = next.map((a) =>
      a.id !== account.id &&
      a.company === account.company &&
      a.currency === account.currency
        ? { ...a, isPrimary: false }
        : a,
    );
  }
  bankAccountsCache = next;
  void persist();
}

export function removeBankAccount(id: string): void {
  // Soft-delete to preserve audit links on past txns.
  bankAccountsCache = bankAccountsCache.map((a) =>
    a.id === id ? { ...a, status: "inactive" as const } : a,
  );
  void persist();
}

export function getBalance(company: string): number {
  return walletCache.find((wallet) => wallet.company === company)?.balance ?? 0;
}

export function deductWallet(company: string, manifestId: string): boolean {
  const index = walletCache.findIndex((wallet) => wallet.company === company);
  if (index === -1 || walletCache[index].balance < MANIFEST_FEE_LAK) {
    return false;
  }
  walletCache = walletCache.map((wallet, walletIndex) =>
    walletIndex === index
      ? { ...wallet, balance: wallet.balance - MANIFEST_FEE_LAK }
      : wallet,
  );
  txnCache = [
    {
      id: `TXN-${Date.now()}`,
      company,
      type: "deduction",
      amount: MANIFEST_FEE_LAK,
      ref: manifestId,
      note: `ຄ່າທຳນຽມ Manifest ${manifestId}`,
      ts: Date.now(),
    },
    ...txnCache,
  ];
  void persist();
  return true;
}

export function fmtLAK(n: number): string {
  return n.toLocaleString("lo-LA") + " ກີບ";
}

export function fmtUSD(n: number): string {
  return (
    "$" +
    (n / USD_RATE).toLocaleString("en-US", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}
