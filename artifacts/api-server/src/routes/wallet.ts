import { Router } from "express";
import { z } from "zod";
import { eq, desc, and, sql } from "drizzle-orm";
import { db, pool } from "../db";
import {
  walletAccountsTable,
  walletTransactionsTable,
  walletPendingBillsTable,
  systemUsersTable,
} from "../db";
import { requireAuth } from "../middlewares/require-auth";
import { createNotification } from "../lib/notify";

const router = Router();

// Sanity cap for any single wallet movement (topup or transfer).
// 100,000,000 KIP is about USD 4,700 — well above any realistic single
// operation and small enough to prevent UI typos / overflow shenanigans.
const MAX_WALLET_AMOUNT_KIP = 100_000_000;

// drizzle-kit push needs an interactive TTY to resolve schema conflicts
// against other portal_* tables, so the wallet tables are created lazily via
// CREATE TABLE IF NOT EXISTS on first request — same pattern used by
// quick-login.ts and other routes that ship schema with code.
let walletSchemaReady: Promise<void> | null = null;

async function ensureWalletAccountColumns(): Promise<void> {
  await pool.query(`
    ALTER TABLE wallet_accounts
      ADD COLUMN IF NOT EXISTS user_id INTEGER,
      ADD COLUMN IF NOT EXISTS balance NUMERIC NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'LAK',
      ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active',
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
  `);
}

async function ensureWalletTransactionColumns(): Promise<void> {
  await pool.query(`
    ALTER TABLE wallet_transactions
      ADD COLUMN IF NOT EXISTS account_id INTEGER,
      ADD COLUMN IF NOT EXISTS user_id INTEGER,
      ADD COLUMN IF NOT EXISTS kind TEXT,
      ADD COLUMN IF NOT EXISTS amount NUMERIC,
      ADD COLUMN IF NOT EXISTS balance_after NUMERIC,
      ADD COLUMN IF NOT EXISTS counterparty_user_id INTEGER,
      ADD COLUMN IF NOT EXISTS counterparty_name TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS ref TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS note TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'success',
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT NOW()
  `);
}

async function ensureWalletPendingBillColumns(): Promise<void> {
  await pool.query(`
    ALTER TABLE wallet_pending_bills
      ADD COLUMN IF NOT EXISTS user_id INTEGER,
      ADD COLUMN IF NOT EXISTS kind TEXT,
      ADD COLUMN IF NOT EXISTS ref_id TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS title_en TEXT DEFAULT '',
      ADD COLUMN IF NOT EXISTS amount NUMERIC NOT NULL DEFAULT 0,
      ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'LAK',
      ADD COLUMN IF NOT EXISTS due_date TEXT,
      ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending',
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
  `);
}

async function ensureWalletSchema(): Promise<void> {
  if (!walletSchemaReady) {
    walletSchemaReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS wallet_accounts (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL UNIQUE,
          balance NUMERIC NOT NULL DEFAULT 0,
          currency TEXT NOT NULL DEFAULT 'LAK',
          status TEXT NOT NULL DEFAULT 'active',
          created_at TIMESTAMP DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await ensureWalletAccountColumns();
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_wallet_user ON wallet_accounts(user_id)`);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS wallet_transactions (
          id SERIAL PRIMARY KEY,
          account_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          kind TEXT NOT NULL,
          amount NUMERIC NOT NULL,
          balance_after NUMERIC,
          counterparty_user_id INTEGER,
          counterparty_name TEXT DEFAULT '',
          ref TEXT DEFAULT '',
          note TEXT DEFAULT '',
          status TEXT NOT NULL DEFAULT 'success',
          created_at TIMESTAMP NOT NULL DEFAULT NOW()
        )
      `);
      await ensureWalletTransactionColumns();
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_wallet_tx_user ON wallet_transactions(user_id)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_wallet_tx_account ON wallet_transactions(account_id)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_wallet_tx_kind ON wallet_transactions(kind)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_wallet_tx_created ON wallet_transactions(created_at)`);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS wallet_pending_bills (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          kind TEXT NOT NULL,
          ref_id TEXT DEFAULT '',
          title TEXT NOT NULL,
          title_en TEXT DEFAULT '',
          amount NUMERIC NOT NULL,
          currency TEXT NOT NULL DEFAULT 'LAK',
          due_date TEXT,
          status TEXT NOT NULL DEFAULT 'pending',
          created_at TIMESTAMP NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMP DEFAULT NOW()
        )
      `);
      await ensureWalletPendingBillColumns();
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_wpb_user ON wallet_pending_bills(user_id)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_wpb_status ON wallet_pending_bills(status)`);
      await pool.query(`CREATE INDEX IF NOT EXISTS idx_wpb_due ON wallet_pending_bills(due_date)`);
    })().catch((err) => {
      walletSchemaReady = null;
      throw err;
    });
  }
  await walletSchemaReady;
}

// Every wallet endpoint needs auth — these are personal financial accounts.
router.use(requireAuth);
router.use(async (_req, _res, next) => {
  try {
    await ensureWalletSchema();
    next();
  } catch (e: any) {
    next(e);
  }
});

// ─── helpers ─────────────────────────────────────────────────────────────────

async function ensureAccount(userId: number) {
  const [existing] = await db
    .select()
    .from(walletAccountsTable)
    .where(eq(walletAccountsTable.userId, userId))
    .limit(1);
  if (existing) return existing;
  const [created] = await db
    .insert(walletAccountsTable)
    .values({ userId, balance: "0", currency: "LAK" })
    .returning();
  return created;
}

function publicAccount(a: typeof walletAccountsTable.$inferSelect) {
  return {
    id: a.id,
    userId: a.userId,
    balance: Number(a.balance),
    currency: a.currency,
    status: a.status,
  };
}

function publicTx(t: typeof walletTransactionsTable.$inferSelect) {
  return {
    id: t.id,
    kind: t.kind,
    amount: Number(t.amount),
    balanceAfter: t.balanceAfter != null ? Number(t.balanceAfter) : null,
    counterpartyUserId: t.counterpartyUserId,
    counterpartyName: t.counterpartyName,
    ref: t.ref,
    note: t.note,
    status: t.status,
    createdAt: t.createdAt?.toISOString?.() ?? t.createdAt,
  };
}

function publicBill(b: typeof walletPendingBillsTable.$inferSelect) {
  return {
    id: b.id,
    kind: b.kind,
    refId: b.refId,
    title: b.title,
    titleEn: b.titleEn,
    amount: Number(b.amount),
    currency: b.currency,
    dueDate: b.dueDate,
    status: b.status,
    createdAt: b.createdAt?.toISOString?.() ?? b.createdAt,
  };
}

// ─── GET /api/wallet/balance ─────────────────────────────────────────────────

router.get("/balance", async (req, res) => {
  try {
    const userId = Number(req.user!.id);
    const account = await ensureAccount(userId);
    res.json(publicAccount(account));
  } catch (e: any) {
    console.error("[wallet] GET /balance failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// ─── GET /api/wallet/transactions?limit=N ────────────────────────────────────

router.get("/transactions", async (req, res) => {
  try {
    const userId = Number(req.user!.id);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit ?? 50)));
    const rows = await db
      .select()
      .from(walletTransactionsTable)
      .where(eq(walletTransactionsTable.userId, userId))
      .orderBy(desc(walletTransactionsTable.createdAt))
      .limit(limit);
    res.json(rows.map(publicTx));
  } catch (e: any) {
    console.error("[wallet] GET /transactions failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// ─── POST /api/wallet/topup ──────────────────────────────────────────────────

const topupSchema = z.object({
  amount: z
    .number()
    .positive()
    .max(MAX_WALLET_AMOUNT_KIP)
    .or(
      z
        .string()
        .transform((s) => Number(s))
        .pipe(z.number().positive().max(MAX_WALLET_AMOUNT_KIP)),
    ),
  source: z.string().min(1).default("bcel"),
  note: z.string().optional(),
});

router.post("/topup", async (req, res) => {
  const parsed = topupSchema.safeParse(req.body);
  if (!parsed.success) {
    // Surface the dedicated cap-exceeded code so the client can show a
    // tailored message instead of a generic schema dump.
    const issue = parsed.error.issues[0];
    if (issue?.code === "too_big") {
      res.status(400).json({ error: "AMOUNT_EXCEEDS_LIMIT", max: MAX_WALLET_AMOUNT_KIP });
      return;
    }
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const userId = Number(req.user!.id);
    // Make sure the account row exists *outside* the tx — ensureAccount uses
    // the non-tx db handle and is idempotent (UNIQUE on user_id).
    await ensureAccount(userId);

    const result = await db.transaction(async (tx) => {
      // Row-lock the account to serialize concurrent topups against the
      // same wallet. Required because we read-modify-write the balance.
      await tx.execute(
        sql`SELECT id FROM wallet_accounts WHERE user_id = ${userId} FOR UPDATE`,
      );

      // Use SQL arithmetic so the actual balance update is atomic at the
      // DB level — never compute in JS then SET, that loses concurrent
      // writes to other columns on the same row.
      const [updatedAccount] = await tx
        .update(walletAccountsTable)
        .set({ balance: sql`${walletAccountsTable.balance} + ${parsed.data.amount}`, updatedAt: new Date() })
        .where(eq(walletAccountsTable.userId, userId))
        .returning();
      if (!updatedAccount) {
        throw Object.assign(new Error("Account missing after lock"), { statusCode: 500 });
      }
      const newBalance = Number(updatedAccount.balance);

      const [insertedTx] = await tx
        .insert(walletTransactionsTable)
        .values({
          accountId: updatedAccount.id,
          userId,
          kind: "topup",
          amount: String(parsed.data.amount),
          balanceAfter: String(newBalance),
          counterpartyName: parsed.data.source,
          note: parsed.data.note ?? "",
          status: "success",
        })
        .returning();

      return { newBalance, tx: insertedTx };
    });

    res.json({
      success: true,
      balance: result.newBalance,
      transaction: publicTx(result.tx),
    });
  } catch (e: any) {
    const statusCode = e?.statusCode ?? 500;
    console.error("[wallet] POST /topup failed:", e.message);
    res.status(statusCode).json({ error: e?.code ?? e?.message ?? "Topup failed" });
  }
});

// ─── POST /api/wallet/transfer ───────────────────────────────────────────────

const transferSchema = z.object({
  toUserId: z.number().int().positive().or(z.string().transform((s) => Number(s)).pipe(z.number().int().positive())),
  amount: z
    .number()
    .positive()
    .max(MAX_WALLET_AMOUNT_KIP)
    .or(
      z
        .string()
        .transform((s) => Number(s))
        .pipe(z.number().positive().max(MAX_WALLET_AMOUNT_KIP)),
    ),
  note: z.string().optional(),
});

router.post("/transfer", async (req, res) => {
  const parsed = transferSchema.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    if (issue?.code === "too_big") {
      res.status(400).json({ error: "AMOUNT_EXCEEDS_LIMIT", max: MAX_WALLET_AMOUNT_KIP });
      return;
    }
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const fromUserId = Number(req.user!.id);
    const { toUserId, amount, note } = parsed.data;
    if (toUserId === fromUserId) {
      res.status(400).json({ error: "Cannot transfer to yourself" });
      return;
    }

    // Cheap pre-tx check: verify the recipient is a real, active system user
    // before we open a transaction. Saves a lock round-trip when the client
    // sends garbage.
    const [recipient] = await db
      .select({ id: systemUsersTable.id, status: systemUsersTable.status })
      .from(systemUsersTable)
      .where(eq(systemUsersTable.id, toUserId))
      .limit(1);
    if (!recipient || recipient.status !== "active") {
      res.status(400).json({ error: "RECIPIENT_NOT_FOUND" });
      return;
    }

    // Make sure both wallet rows exist before the tx (idempotent — UNIQUE on
    // user_id). ensureAccount uses the non-tx handle, which is fine because
    // these are CREATE-or-no-op; the real money movement happens inside the
    // locked tx below.
    await ensureAccount(fromUserId);
    await ensureAccount(toUserId);

    const result = await db.transaction(async (tx) => {
      // Lock both wallet rows in deterministic (sorted by userId) order to
      // avoid deadlocks when two reciprocal transfers (A→B + B→A) happen at
      // the same time.
      const lockOrder = [fromUserId, toUserId].sort((a, b) => a - b);
      for (const uid of lockOrder) {
        await tx.execute(
          sql`SELECT id FROM wallet_accounts WHERE user_id = ${uid} FOR UPDATE`,
        );
      }

      // Re-read the source balance under lock — any value read before the
      // lock is stale and unsafe for the sufficiency check.
      const [fromAcct] = await tx
        .select()
        .from(walletAccountsTable)
        .where(eq(walletAccountsTable.userId, fromUserId))
        .limit(1);
      if (!fromAcct) {
        throw Object.assign(new Error("Source account missing"), { statusCode: 500 });
      }
      const currentBalance = Number(fromAcct.balance ?? 0);
      if (currentBalance < amount) {
        throw Object.assign(new Error("Insufficient balance"), {
          statusCode: 409,
          code: "INSUFFICIENT_BALANCE",
          balance: currentBalance,
        });
      }

      // Debit + credit using SQL arithmetic so the balance change is atomic
      // and survives even if another concurrent update touches a different
      // column on the same row.
      const [updatedFrom] = await tx
        .update(walletAccountsTable)
        .set({ balance: sql`${walletAccountsTable.balance} - ${amount}`, updatedAt: new Date() })
        .where(eq(walletAccountsTable.userId, fromUserId))
        .returning();
      const [updatedTo] = await tx
        .update(walletAccountsTable)
        .set({ balance: sql`${walletAccountsTable.balance} + ${amount}`, updatedAt: new Date() })
        .where(eq(walletAccountsTable.userId, toUserId))
        .returning();
      if (!updatedFrom || !updatedTo) {
        throw Object.assign(new Error("Account row missing during transfer"), { statusCode: 500 });
      }

      const fromNew = Number(updatedFrom.balance);
      const toNew = Number(updatedTo.balance);

      const [outTx] = await tx
        .insert(walletTransactionsTable)
        .values({
          accountId: updatedFrom.id,
          userId: fromUserId,
          kind: "transfer_out",
          amount: String(amount),
          balanceAfter: String(fromNew),
          counterpartyUserId: toUserId,
          counterpartyName: req.user!.email,
          note: note ?? "",
          status: "success",
        })
        .returning();

      await tx.insert(walletTransactionsTable).values({
        accountId: updatedTo.id,
        userId: toUserId,
        kind: "transfer_in",
        amount: String(amount),
        balanceAfter: String(toNew),
        counterpartyUserId: fromUserId,
        counterpartyName: req.user!.email,
        note: note ?? "",
        status: "success",
      });

      return { fromNew, outTx };
    });

    res.json({
      success: true,
      balance: result.fromNew,
      transaction: publicTx(result.outTx),
    });
  } catch (e: any) {
    const statusCode = e?.statusCode ?? 500;
    console.error("[wallet] POST /transfer failed:", e.message);
    const body: Record<string, unknown> = { error: e?.code ?? e?.message ?? "Transfer failed" };
    if (e?.code === "INSUFFICIENT_BALANCE" && typeof e?.balance === "number") {
      body.balance = e.balance;
    }
    res.status(statusCode).json(body);
  }
});

// ─── GET /api/wallet/pending ─────────────────────────────────────────────────

router.get("/pending", async (req, res) => {
  try {
    const userId = Number(req.user!.id);
    const rows = await db
      .select()
      .from(walletPendingBillsTable)
      .where(
        and(
          eq(walletPendingBillsTable.userId, userId),
          eq(walletPendingBillsTable.status, "pending"),
        ),
      )
      .orderBy(desc(walletPendingBillsTable.createdAt));
    res.json(rows.map(publicBill));
  } catch (e: any) {
    console.error("[wallet] GET /pending failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

// ─── POST /api/wallet/pending/:id/pay ────────────────────────────────────────

router.post("/pending/:id/pay", async (req, res) => {
  try {
    const userId = Number(req.user!.id);
    const billId = Number(req.params.id);
    if (!Number.isFinite(billId)) {
      res.status(400).json({ error: "Invalid bill id" });
      return;
    }

    // Make sure the wallet row exists before opening the tx — idempotent.
    await ensureAccount(userId);

    const result = await db.transaction(async (tx) => {
      // Lock the bill row first so two concurrent /pay requests can't both
      // succeed (they'd otherwise both see status="pending" and both flip it).
      await tx.execute(
        sql`SELECT id FROM wallet_pending_bills WHERE id = ${billId} FOR UPDATE`,
      );
      // Then lock the wallet account row so the debit is serialized vs.
      // other concurrent topup/transfer/pay operations on the same wallet.
      await tx.execute(
        sql`SELECT id FROM wallet_accounts WHERE user_id = ${userId} FOR UPDATE`,
      );

      const [bill] = await tx
        .select()
        .from(walletPendingBillsTable)
        .where(eq(walletPendingBillsTable.id, billId))
        .limit(1);
      if (!bill || bill.userId !== userId) {
        throw Object.assign(new Error("Bill not found"), { statusCode: 404 });
      }
      if (bill.status !== "pending") {
        throw Object.assign(new Error(`Bill already ${bill.status}`), { statusCode: 409 });
      }

      const [account] = await tx
        .select()
        .from(walletAccountsTable)
        .where(eq(walletAccountsTable.userId, userId))
        .limit(1);
      if (!account) {
        throw Object.assign(new Error("Account missing"), { statusCode: 500 });
      }
      const amount = Number(bill.amount);
      const currentBalance = Number(account.balance);
      if (currentBalance < amount) {
        throw Object.assign(new Error("Insufficient balance"), {
          statusCode: 409,
          code: "INSUFFICIENT_BALANCE",
          balance: currentBalance,
          required: amount,
        });
      }

      const [updatedAccount] = await tx
        .update(walletAccountsTable)
        .set({ balance: sql`${walletAccountsTable.balance} - ${amount}`, updatedAt: new Date() })
        .where(eq(walletAccountsTable.id, account.id))
        .returning();
      if (!updatedAccount) {
        throw Object.assign(new Error("Account update failed"), { statusCode: 500 });
      }
      const newBalance = Number(updatedAccount.balance);

      await tx
        .update(walletPendingBillsTable)
        .set({ status: "paid", updatedAt: new Date() })
        .where(eq(walletPendingBillsTable.id, billId));

      const [txRow] = await tx
        .insert(walletTransactionsTable)
        .values({
          accountId: account.id,
          userId,
          kind: "payment",
          amount: String(amount),
          balanceAfter: String(newBalance),
          ref: bill.refId || String(bill.id),
          counterpartyName: bill.title,
          note: bill.kind,
          status: "success",
        })
        .returning();

      return { newBalance, tx: txRow, bill: { ...bill, status: "paid" as const } };
    });

    // Confirm the payment to the payer.
    void createNotification({
      type: "payment_success",
      titleLo: "ຊຳລະເງິນສຳເລັດ",
      titleEn: "Payment successful",
      messageLo: `${result.bill.title ?? ""} • ₭${Number(result.bill.amount ?? 0).toLocaleString()}`,
      messageEn: `${result.bill.title ?? ""} • ₭${Number(result.bill.amount ?? 0).toLocaleString()}`,
      recipientUserIds: [userId],
      link: `/wallet-pending`,
      entityId: billId,
    });

    res.json({
      success: true,
      balance: result.newBalance,
      transaction: publicTx(result.tx),
      bill: publicBill(result.bill),
    });
  } catch (e: any) {
    const statusCode = e?.statusCode ?? 500;
    console.error("[wallet] POST /pending/:id/pay failed:", e.message);
    const body: Record<string, unknown> = { error: e?.code ?? e?.message ?? "Payment failed" };
    if (e?.code === "INSUFFICIENT_BALANCE") {
      if (typeof e?.balance === "number") body.balance = e.balance;
      if (typeof e?.required === "number") body.required = e.required;
    }
    res.status(statusCode).json(body);
  }
});

// ─── POST /api/wallet/pending — create a bill (admin/system only) ────────────
// Dev-helper for seeding sample bills; in production bills come from upstream
// modules (permit fees, calculations, etc.) via internal writes, not this API.

const createBillSchema = z.object({
  userId: z.number().int().positive(),
  kind: z.string().min(1),
  refId: z.string().optional(),
  title: z.string().min(1),
  titleEn: z.string().optional(),
  amount: z.number().positive(),
  dueDate: z.string().optional(),
});

router.post("/pending", async (req, res) => {
  // Dev-only — gated by env, mirroring /api/auth/register-dev.
  if (process.env.NODE_ENV === "production") {
    res.status(403).json({ error: "Not available in production" });
    return;
  }
  const parsed = createBillSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid body", issues: parsed.error.issues });
    return;
  }
  try {
    const [bill] = await db
      .insert(walletPendingBillsTable)
      .values({
        userId: parsed.data.userId,
        kind: parsed.data.kind,
        refId: parsed.data.refId ?? "",
        title: parsed.data.title,
        titleEn: parsed.data.titleEn ?? "",
        amount: String(parsed.data.amount),
        currency: "LAK",
        dueDate: parsed.data.dueDate ?? null,
        status: "pending",
      })
      .returning();
    res.status(201).json(publicBill(bill));
  } catch (e: any) {
    console.error("[wallet] POST /pending failed:", e.message);
    res.status(500).json({ error: e.message });
  }
});

export default router;
