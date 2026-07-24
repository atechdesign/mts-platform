import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  timestamp,
  index,
} from "drizzle-orm/pg-core";

/**
 * wallet_accounts — one row per system user (system_users.id).
 *
 * Balance is stored as numeric LAK and updated atomically when a transaction
 * is recorded. Currency is LAK by default but kept as text to allow future
 * USD / multi-currency accounts.
 */
export const walletAccountsTable = pgTable(
  "wallet_accounts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().unique(),
    balance: numeric("balance").notNull().default("0"),
    currency: text("currency").notNull().default("LAK"),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at").defaultNow(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => [index("idx_wallet_user").on(t.userId)],
);

/**
 * wallet_transactions — append-only ledger.
 *
 * kind  : topup | transfer_in | transfer_out | payment | refund | fee
 * status: success | pending | failed
 *
 * For transfers, counterpartyUserId points at the other side of the move.
 * For payments, ref is the permit/calculation/quota id being paid.
 */
export const walletTransactionsTable = pgTable(
  "wallet_transactions",
  {
    id: serial("id").primaryKey(),
    accountId: integer("account_id").notNull(),
    userId: integer("user_id").notNull(),
    kind: text("kind").notNull(),
    amount: numeric("amount").notNull(),
    balanceAfter: numeric("balance_after"),
    counterpartyUserId: integer("counterparty_user_id"),
    counterpartyName: text("counterparty_name").default(""),
    ref: text("ref").default(""),
    note: text("note").default(""),
    status: text("status").notNull().default("success"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => [
    index("idx_wallet_tx_account").on(t.accountId),
    index("idx_wallet_tx_user").on(t.userId),
    index("idx_wallet_tx_kind").on(t.kind),
    index("idx_wallet_tx_created").on(t.createdAt),
  ],
);

/**
 * wallet_pending_bills — bills/invoices waiting for the user to pay.
 *
 * Populated by other modules (permit fees, royalty calculations, customs duty)
 * when the wallet user owes money. status flips to "paid" when a
 * wallet_transactions row of kind="payment" is recorded against this bill.
 */
export const walletPendingBillsTable = pgTable(
  "wallet_pending_bills",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    kind: text("kind").notNull(), // royalty | permit | customs | service_fee | fine | other
    refId: text("ref_id").default(""), // upstream record id (permit_requests.id, etc.)
    title: text("title").notNull(),
    titleEn: text("title_en").default(""),
    amount: numeric("amount").notNull(),
    currency: text("currency").notNull().default("LAK"),
    dueDate: text("due_date"),
    status: text("status").notNull().default("pending"), // pending | paid | overdue | cancelled
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (t) => [
    index("idx_wpb_user").on(t.userId),
    index("idx_wpb_status").on(t.status),
    index("idx_wpb_due").on(t.dueDate),
  ],
);

export type WalletAccount = typeof walletAccountsTable.$inferSelect;
export type WalletTransaction = typeof walletTransactionsTable.$inferSelect;
export type WalletPendingBill = typeof walletPendingBillsTable.$inferSelect;
