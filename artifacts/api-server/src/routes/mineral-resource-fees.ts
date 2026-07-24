import { Router } from "express";
import { pool } from "../db";

const router = Router();

router.get("/mineral-resource-fees", async (req, res) => {
  try {
    const { mineral_type, tin, search } = req.query;

    let where = "WHERE 1=1";
    const params: any[] = [];
    let idx = 1;

    if (mineral_type) {
      where += ` AND mrf.mineral_type = $${idx++}`;
      params.push(mineral_type);
    }
    if (tin) {
      where += ` AND mrf.tin = $${idx++}`;
      params.push(tin);
    }
    if (search) {
      where += ` AND (mrf.company_name ILIKE $${idx} OR mrf.tin ILIKE $${idx} OR c.name_lao ILIKE $${idx})`;
      params.push(`%${search}%`);
      idx++;
    }

    const result = await pool.query(
      `SELECT
        mrf.id,
        mrf.company_row_no,
        mrf.company_name,
        mrf.tin,
        mrf.mineral_type,
        mrf.batch_no,
        mrf.quantity,
        mrf.quality,
        mrf.price,
        mrf.amount,
        mrf.rate,
        mrf.resource_fee,
        mrf.note,
        mrf.project_category,
        c.id as company_id,
        c.name_lao as company_name_lao,
        c.concession_name,
        c.stage,
        c.province as company_province
      FROM mineral_resource_fees mrf
      LEFT JOIN companies c ON c.tin = mrf.tin
      ${where}
      ORDER BY mrf.mineral_type, mrf.company_row_no, mrf.batch_no`,
      params,
    );

    res.json(result.rows);
  } catch (err: any) {
    console.error("mineral-resource-fees error:", err);
    res.status(500).json({ error: err.message });
  }
});

router.get("/mineral-resource-fees/summary", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT mineral_type, total_amount, rate, total_fee, year
       FROM mineral_resource_summary
       ORDER BY total_fee DESC`,
    );
    const grand = await pool.query(
      `SELECT SUM(total_amount) as total_amount, SUM(total_fee) as total_fee
       FROM mineral_resource_summary`,
    );
    res.json({
      rows: result.rows,
      grand_total_amount: parseFloat(grand.rows[0].total_amount || "0"),
      grand_total_fee: parseFloat(grand.rows[0].total_fee || "0"),
      year: 2025,
    });
  } catch (err: any) {
    console.error("mineral-resource-fees/summary error:", err);
    res.status(500).json({ error: err.message });
  }
});

router.get("/mineral-resource-fees/by-company", async (req, res) => {
  try {
    const { mineral_type, search } = req.query;

    let where = "WHERE 1=1";
    const params: any[] = [];
    let idx = 1;

    if (mineral_type) {
      where += ` AND mrf.mineral_type = $${idx++}`;
      params.push(mineral_type);
    }
    if (search) {
      where += ` AND (mrf.company_name ILIKE $${idx} OR mrf.tin ILIKE $${idx} OR c.name_lao ILIKE $${idx})`;
      params.push(`%${search}%`);
      idx++;
    }

    const result = await pool.query(
      `SELECT
        mrf.company_name,
        mrf.tin,
        mrf.mineral_type,
        c.id as company_id,
        c.name_lao as company_name_lao,
        c.province as company_province,
        COUNT(*) as transaction_count,
        SUM(mrf.amount) as total_amount,
        SUM(mrf.resource_fee) as total_fee
      FROM mineral_resource_fees mrf
      LEFT JOIN companies c ON c.tin = mrf.tin
      ${where}
      GROUP BY mrf.company_name, mrf.tin, mrf.mineral_type, c.id, c.name_lao, c.province
      ORDER BY total_fee DESC NULLS LAST`,
      params,
    );

    res.json(result.rows);
  } catch (err: any) {
    console.error("mineral-resource-fees/by-company error:", err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
