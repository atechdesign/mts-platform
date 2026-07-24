import { Router } from "express";
import { pool } from "../db";
import { requireAuth } from "../middlewares/require-auth";
import {
  resolveCompanyForUser,
  shouldForceOwnCompany,
} from "../lib/resolve-company";

const router = Router();

// Concession-fee records expose per-company financial data. Require an
// authenticated caller (defense-in-depth — do not rely on the router-order
// requireAuth inherited from quotasRouter) and force company-portal callers to
// their OWN tin so one company cannot read another's fees via ?tin/:tin.
router.use(requireAuth);

/**
 * Returns the TIN a company-portal caller is locked to, or `null` when the
 * caller is a government/officer role that may read any company. Company roles
 * with no resolvable company return the sentinel `"__none__"` so the query
 * matches zero rows instead of leaking everything.
 */
async function resolveScopedTin(req: {
  user?: { id: string; role: string };
}): Promise<string | null> {
  if (!req.user || !shouldForceOwnCompany(req.user.role)) return null;
  const company = await resolveCompanyForUser(req.user.id);
  return company?.tin ?? "__none__";
}

router.get("/concession-fees", async (req, res) => {
  try {
    const { province, month, search } = req.query;
    let tin = req.query.tin as string | undefined;

    const scopedTin = await resolveScopedTin(req);
    if (scopedTin !== null) tin = scopedTin;

    let where = "WHERE 1=1";
    const params: any[] = [];
    let idx = 1;

    if (tin) {
      where += ` AND cf.tin = $${idx++}`;
      params.push(tin);
    }
    if (province) {
      where += ` AND cf.province ILIKE $${idx++}`;
      params.push(`%${province}%`);
    }
    if (month) {
      where += ` AND cf.month_group = $${idx++}`;
      params.push(Number(month));
    }
    if (search) {
      where += ` AND (cf.company_name ILIKE $${idx} OR cf.tin ILIKE $${idx} OR c.name_lao ILIKE $${idx})`;
      params.push(`%${search}%`);
      idx++;
    }

    const result = await pool.query(
      `SELECT
        cf.id,
        cf.row_no,
        cf.company_name,
        cf.payment_period,
        cf.contract_usd,
        cf.exchange_rate,
        cf.contract_lak,
        cf.central_usd,
        cf.central_lak,
        cf.central_total_lak,
        cf.province,
        cf.provincial_usd,
        cf.provincial_lak,
        cf.provincial_total_lak,
        cf.note,
        cf.tin,
        cf.month_group,
        c.id as company_id,
        c.name_lao as company_name_lao,
        c.concession_name,
        c.stage,
        c.minerals,
        c.province as company_province
      FROM concession_fees cf
      LEFT JOIN companies c ON c.tin = cf.tin
      ${where}
      ORDER BY cf.month_group, cf.row_no`,
      params,
    );

    res.json(result.rows);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/concession-fees/summary", async (req, res) => {
  try {
    const scopedTin = await resolveScopedTin(req);
    const where = scopedTin !== null ? "WHERE tin = $1" : "";
    const params = scopedTin !== null ? [scopedTin] : [];
    const matchWhere = scopedTin !== null ? "AND cf.tin = $1" : "";

    const result = await pool.query(
      `SELECT
        COUNT(*) as total_records,
        COUNT(CASE WHEN tin IS NOT NULL THEN 1 END) as with_tin,
        COUNT(CASE WHEN tin IS NULL THEN 1 END) as without_tin,
        (SELECT COUNT(*) FROM concession_fees cf INNER JOIN companies c ON c.tin = cf.tin ${matchWhere}) as matched_companies,
        SUM(central_total_lak) as total_central_lak,
        SUM(provincial_total_lak) as total_provincial_lak,
        SUM(central_usd) as total_central_usd,
        SUM(provincial_usd) as total_provincial_usd,
        SUM(contract_usd) as total_contract_usd
      FROM concession_fees
      ${where}`,
      params,
    );
    res.json(result.rows[0]);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get("/concession-fees/by-company/:tin", async (req, res) => {
  try {
    let tin = req.params.tin;

    // A company caller may only read its OWN tin, regardless of the path param.
    const scopedTin = await resolveScopedTin(req);
    if (scopedTin !== null) {
      if (scopedTin !== tin) {
        return res.status(403).json({ error: "forbidden" });
      }
      tin = scopedTin;
    }

    const result = await pool.query(
      `SELECT cf.*, c.name_lao as company_name_lao, c.stage, c.minerals
       FROM concession_fees cf
       LEFT JOIN companies c ON c.tin = cf.tin
       WHERE cf.tin = $1
       ORDER BY cf.month_group, cf.row_no`,
      [tin],
    );
    return res.json(result.rows);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;
