import { Router } from "express";
import { pool } from "../db";
import { requireAuth } from "../middlewares/require-auth";

/**
 * Company Branches & Bank Accounts API
 * ─────────────────────────────────────
 *   GET    /companies/:id/branch-offices
 *   POST   /companies/:id/branch-offices
 *   PATCH  /companies/:id/branch-offices/:branchId
 *   DELETE /companies/:id/branch-offices/:branchId
 *
 *   GET    /companies/:id/bank-accounts?type=transaction|guarantee
 *   POST   /companies/:id/bank-accounts
 *   PATCH  /companies/:id/bank-accounts/:accountId
 *   DELETE /companies/:id/bank-accounts/:accountId
 *
 * All endpoints require auth. The tables are created on first hit via
 * `ensureSchema()` so the routes work in dev DBs that haven't been
 * through drizzle-kit push.
 */

const router = Router();

let schemaReady: Promise<void> | null = null;

async function ensureCompanyBranchColumns(): Promise<void> {
  await pool.query(`
    ALTER TABLE company_branch_offices
      ADD COLUMN IF NOT EXISTS company_id INTEGER,
      ADD COLUMN IF NOT EXISTS name VARCHAR(255) NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS address TEXT,
      ADD COLUMN IF NOT EXISTS phone VARCHAR(50),
      ADD COLUMN IF NOT EXISTS email VARCHAR(255),
      ADD COLUMN IF NOT EXISTS latitude NUMERIC(10, 6),
      ADD COLUMN IF NOT EXISTS longitude NUMERIC(10, 6),
      ADD COLUMN IF NOT EXISTS note TEXT,
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
  `);
}

async function ensureCompanyBankColumns(): Promise<void> {
  await pool.query(`
    ALTER TABLE company_bank_accounts
      ADD COLUMN IF NOT EXISTS company_id INTEGER,
      ADD COLUMN IF NOT EXISTS account_type VARCHAR(30),
      ADD COLUMN IF NOT EXISTS bank_name VARCHAR(255) NOT NULL DEFAULT '',
      ADD COLUMN IF NOT EXISTS bank_logo_url TEXT,
      ADD COLUMN IF NOT EXISTS account_holder_name VARCHAR(255),
      ADD COLUMN IF NOT EXISTS account_number VARCHAR(100),
      ADD COLUMN IF NOT EXISTS currency VARCHAR(10),
      ADD COLUMN IF NOT EXISTS status VARCHAR(30) DEFAULT 'pending',
      ADD COLUMN IF NOT EXISTS note TEXT,
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW(),
      ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW()
  `);
}

async function ensureSchema(): Promise<void> {
  if (!schemaReady) {
    schemaReady = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS company_branch_offices (
          id           SERIAL PRIMARY KEY,
          company_id   INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
          name         VARCHAR(255) NOT NULL,
          address      TEXT,
          phone        VARCHAR(50),
          email        VARCHAR(255),
          latitude     NUMERIC(10, 6),
          longitude    NUMERIC(10, 6),
          note         TEXT,
          created_at   TIMESTAMP DEFAULT NOW(),
          updated_at   TIMESTAMP DEFAULT NOW()
        )
      `);
      await ensureCompanyBranchColumns();
      await pool.query(
        `CREATE INDEX IF NOT EXISTS idx_branch_offices_company
           ON company_branch_offices (company_id)`,
      );
      await pool.query(`
        CREATE TABLE IF NOT EXISTS company_bank_accounts (
          id                   SERIAL PRIMARY KEY,
          company_id           INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
          account_type         VARCHAR(30) NOT NULL,
          bank_name            VARCHAR(255) NOT NULL,
          bank_logo_url        TEXT,
          account_holder_name  VARCHAR(255),
          account_number       VARCHAR(100),
          currency             VARCHAR(10),
          status               VARCHAR(30) DEFAULT 'pending',
          note                 TEXT,
          created_at           TIMESTAMP DEFAULT NOW(),
          updated_at           TIMESTAMP DEFAULT NOW()
        )
      `);
      await ensureCompanyBankColumns();
      await pool.query(
        `CREATE INDEX IF NOT EXISTS idx_bank_accounts_company
           ON company_bank_accounts (company_id, account_type)`,
      );
    })().catch((e) => {
      schemaReady = null;
      throw e;
    });
  }
  await schemaReady;
}

router.use(requireAuth);

function parseCompanyId(req: any, res: any): number | null {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0) {
    res.status(400).json({ error: "Invalid company id" });
    return null;
  }
  return id;
}

function numericOrNull(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  if (s === "" || Number.isNaN(Number(s))) return null;
  return s;
}
function textOrNull(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v);
  return s === "" ? null : s;
}

// ─── BRANCH OFFICES ────────────────────────────────────────────────────────

router.get("/companies/:id/branch-offices", async (req: any, res) => {
  try {
    await ensureSchema();
    const companyId = parseCompanyId(req, res);
    if (companyId == null) return;
    const { rows } = await pool.query(
      `SELECT * FROM company_branch_offices
         WHERE company_id = $1
         ORDER BY id ASC`,
      [companyId],
    );
    res.json({ data: rows });
  } catch (e: any) {
    console.error("[branches] GET failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.post("/companies/:id/branch-offices", async (req: any, res) => {
  try {
    await ensureSchema();
    const companyId = parseCompanyId(req, res);
    if (companyId == null) return;
    const b = req.body || {};
    if (!b.name || String(b.name).trim() === "") {
      res.status(400).json({ error: "name is required" });
      return;
    }
    const { rows } = await pool.query(
      `INSERT INTO company_branch_offices
         (company_id, name, address, phone, email, latitude, longitude, note)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        companyId,
        String(b.name).trim(),
        textOrNull(b.address),
        textOrNull(b.phone),
        textOrNull(b.email),
        numericOrNull(b.latitude),
        numericOrNull(b.longitude),
        textOrNull(b.note),
      ],
    );
    res.status(201).json(rows[0]);
  } catch (e: any) {
    console.error("[branches] POST failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.patch(
  "/companies/:id/branch-offices/:branchId",
  async (req: any, res) => {
    try {
      await ensureSchema();
      const companyId = parseCompanyId(req, res);
      if (companyId == null) return;
      const branchId = Number(req.params.branchId);
      if (!Number.isFinite(branchId)) {
        res.status(400).json({ error: "Invalid branch id" });
        return;
      }
      const b = req.body || {};
      const sets: string[] = [];
      const params: unknown[] = [];
      const push = (col: string, val: unknown) => {
        params.push(val);
        sets.push(`${col} = $${params.length}`);
      };
      if (b.name !== undefined) push("name", String(b.name).trim());
      if (b.address !== undefined) push("address", textOrNull(b.address));
      if (b.phone !== undefined) push("phone", textOrNull(b.phone));
      if (b.email !== undefined) push("email", textOrNull(b.email));
      if (b.latitude !== undefined)
        push("latitude", numericOrNull(b.latitude));
      if (b.longitude !== undefined)
        push("longitude", numericOrNull(b.longitude));
      if (b.note !== undefined) push("note", textOrNull(b.note));
      if (sets.length === 0) {
        res.status(400).json({ error: "Nothing to update" });
        return;
      }
      params.push(branchId, companyId);
      const { rows } = await pool.query(
        `UPDATE company_branch_offices
            SET ${sets.join(", ")}, updated_at = NOW()
          WHERE id = $${params.length - 1} AND company_id = $${params.length}
          RETURNING *`,
        params,
      );
      if (rows.length === 0) {
        res.status(404).json({ error: "Branch not found" });
        return;
      }
      res.json(rows[0]);
    } catch (e: any) {
      console.error("[branches] PATCH failed:", e.message);
      res.status(500).json({ error: "Database error", detail: e.message });
    }
  },
);

router.delete(
  "/companies/:id/branch-offices/:branchId",
  async (req: any, res) => {
    try {
      await ensureSchema();
      const companyId = parseCompanyId(req, res);
      if (companyId == null) return;
      const branchId = Number(req.params.branchId);
      if (!Number.isFinite(branchId)) {
        res.status(400).json({ error: "Invalid branch id" });
        return;
      }
      const result = await pool.query(
        `DELETE FROM company_branch_offices
           WHERE id = $1 AND company_id = $2`,
        [branchId, companyId],
      );
      if (result.rowCount === 0) {
        res.status(404).json({ error: "Branch not found" });
        return;
      }
      res.status(204).send();
    } catch (e: any) {
      console.error("[branches] DELETE failed:", e.message);
      res.status(500).json({ error: "Database error", detail: e.message });
    }
  },
);

// ─── BANK ACCOUNTS ─────────────────────────────────────────────────────────

router.get("/companies/:id/bank-accounts", async (req: any, res) => {
  try {
    await ensureSchema();
    const companyId = parseCompanyId(req, res);
    if (companyId == null) return;
    const where: string[] = ["company_id = $1"];
    const params: unknown[] = [companyId];
    const type = String(req.query?.type || "").trim();
    if (type === "transaction" || type === "guarantee") {
      params.push(type);
      where.push(`account_type = $${params.length}`);
    }
    const { rows } = await pool.query(
      `SELECT * FROM company_bank_accounts
         WHERE ${where.join(" AND ")}
         ORDER BY id ASC`,
      params,
    );
    res.json({ data: rows });
  } catch (e: any) {
    console.error("[bank-accounts] GET failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.post("/companies/:id/bank-accounts", async (req: any, res) => {
  try {
    await ensureSchema();
    const companyId = parseCompanyId(req, res);
    if (companyId == null) return;
    const b = req.body || {};
    const accountType = String(b.accountType || "").trim();
    if (accountType !== "transaction" && accountType !== "guarantee") {
      res.status(400).json({
        error: "accountType must be 'transaction' or 'guarantee'",
      });
      return;
    }
    if (!b.bankName || String(b.bankName).trim() === "") {
      res.status(400).json({ error: "bankName is required" });
      return;
    }
    const { rows } = await pool.query(
      `INSERT INTO company_bank_accounts
         (company_id, account_type, bank_name, bank_logo_url,
          account_holder_name, account_number, currency, status, note)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        companyId,
        accountType,
        String(b.bankName).trim(),
        textOrNull(b.bankLogoUrl),
        textOrNull(b.accountHolderName),
        textOrNull(b.accountNumber),
        textOrNull(b.currency),
        textOrNull(b.status) || "pending",
        textOrNull(b.note),
      ],
    );
    res.status(201).json(rows[0]);
  } catch (e: any) {
    console.error("[bank-accounts] POST failed:", e.message);
    res.status(500).json({ error: "Database error", detail: e.message });
  }
});

router.patch(
  "/companies/:id/bank-accounts/:accountId",
  async (req: any, res) => {
    try {
      await ensureSchema();
      const companyId = parseCompanyId(req, res);
      if (companyId == null) return;
      const accountId = Number(req.params.accountId);
      if (!Number.isFinite(accountId)) {
        res.status(400).json({ error: "Invalid account id" });
        return;
      }
      const b = req.body || {};
      const sets: string[] = [];
      const params: unknown[] = [];
      const push = (col: string, val: unknown) => {
        params.push(val);
        sets.push(`${col} = $${params.length}`);
      };
      if (b.accountType !== undefined)
        push("account_type", String(b.accountType).trim());
      if (b.bankName !== undefined) push("bank_name", String(b.bankName).trim());
      if (b.bankLogoUrl !== undefined)
        push("bank_logo_url", textOrNull(b.bankLogoUrl));
      if (b.accountHolderName !== undefined)
        push("account_holder_name", textOrNull(b.accountHolderName));
      if (b.accountNumber !== undefined)
        push("account_number", textOrNull(b.accountNumber));
      if (b.currency !== undefined) push("currency", textOrNull(b.currency));
      if (b.status !== undefined) push("status", textOrNull(b.status));
      if (b.note !== undefined) push("note", textOrNull(b.note));
      if (sets.length === 0) {
        res.status(400).json({ error: "Nothing to update" });
        return;
      }
      params.push(accountId, companyId);
      const { rows } = await pool.query(
        `UPDATE company_bank_accounts
            SET ${sets.join(", ")}, updated_at = NOW()
          WHERE id = $${params.length - 1} AND company_id = $${params.length}
          RETURNING *`,
        params,
      );
      if (rows.length === 0) {
        res.status(404).json({ error: "Account not found" });
        return;
      }
      res.json(rows[0]);
    } catch (e: any) {
      console.error("[bank-accounts] PATCH failed:", e.message);
      res.status(500).json({ error: "Database error", detail: e.message });
    }
  },
);

router.delete(
  "/companies/:id/bank-accounts/:accountId",
  async (req: any, res) => {
    try {
      await ensureSchema();
      const companyId = parseCompanyId(req, res);
      if (companyId == null) return;
      const accountId = Number(req.params.accountId);
      if (!Number.isFinite(accountId)) {
        res.status(400).json({ error: "Invalid account id" });
        return;
      }
      const result = await pool.query(
        `DELETE FROM company_bank_accounts
           WHERE id = $1 AND company_id = $2`,
        [accountId, companyId],
      );
      if (result.rowCount === 0) {
        res.status(404).json({ error: "Account not found" });
        return;
      }
      res.status(204).send();
    } catch (e: any) {
      console.error("[bank-accounts] DELETE failed:", e.message);
      res.status(500).json({ error: "Database error", detail: e.message });
    }
  },
);

export default router;
