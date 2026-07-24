import { Router } from "express";
import { pool } from "../db";

const router = Router();

router.get("/financial-dashboard/summary", async (_req, res) => {
  try {
    const royaltyRow = await pool.query(
      "SELECT COALESCE(SUM(total_fee),0) as total FROM mineral_resource_summary",
    );
    const concessionRow = await pool.query(
      "SELECT COALESCE(SUM(contract_usd),0) as total FROM concession_fees",
    );
    const royaltyCount = await pool.query(
      "SELECT COUNT(DISTINCT company_name) as cnt FROM mineral_resource_fees",
    );
    const concessionCount = await pool.query(
      "SELECT COUNT(DISTINCT company_name) as cnt FROM concession_fees",
    );
    const royaltyTotal = parseFloat(royaltyRow.rows[0]?.total) || 0;
    const concessionTotal = parseFloat(concessionRow.rows[0]?.total) || 0;
    res.json({
      royaltyTotal,
      concessionTotal,
      grandTotal: royaltyTotal + concessionTotal,
      royaltyCompanies: parseInt(royaltyCount.rows[0]?.cnt) || 0,
      concessionCompanies: parseInt(concessionCount.rows[0]?.cnt) || 0,
      totalCompanies:
        (parseInt(royaltyCount.rows[0]?.cnt) || 0) +
        (parseInt(concessionCount.rows[0]?.cnt) || 0),
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.get("/financial-dashboard/monthly", async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT month_group as month,
        COALESCE(SUM(contract_usd),0) as concession_usd,
        COALESCE(SUM(central_usd),0) as central_usd,
        COUNT(*) as cnt
      FROM concession_fees
      GROUP BY month_group ORDER BY month_group
    `);
    const months = [
      "ມ.ກ.",
      "ກ.ພ.",
      "ມີ.ນ.",
      "ເມ.ສ.",
      "ພ.ພ.",
      "ມິ.ຖ.",
      "ກ.ລ.",
      "ສ.ຫ.",
      "ກ.ຍ.",
      "ຕ.ລ.",
      "ພ.ຈ.",
      "ທ.ວ.",
    ];
    res.json(
      result.rows.map((r: any) => ({
        month: months[parseInt(r.month) - 1] || `ເດືອນ ${r.month}`,
        monthNum: parseInt(r.month),
        concession: parseFloat(r.concession_usd) || 0,
        central: parseFloat(r.central_usd) || 0,
        count: parseInt(r.cnt) || 0,
      })),
    );
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.get("/financial-dashboard/top-payers", async (_req, res) => {
  try {
    const royaltyTop = await pool.query(`
      SELECT company_name, COALESCE(SUM(resource_fee),0) as royalty_fee, mineral_type
      FROM mineral_resource_fees
      GROUP BY company_name, mineral_type
      ORDER BY royalty_fee DESC
      LIMIT 30
    `);
    const concessionTop = await pool.query(`
      SELECT company_name, COALESCE(SUM(contract_usd),0) as concession_fee, province
      FROM concession_fees
      GROUP BY company_name, province
      ORDER BY concession_fee DESC
      LIMIT 30
    `);
    const combined: Record<
      string,
      {
        company: string;
        royalty: number;
        concession: number;
        province: string;
        mineral: string;
      }
    > = {};
    for (const r of royaltyTop.rows) {
      const key = (r.company_name || "").trim();
      if (!combined[key])
        combined[key] = {
          company: key,
          royalty: 0,
          concession: 0,
          province: "",
          mineral: r.mineral_type || "",
        };
      combined[key].royalty += parseFloat(r.royalty_fee) || 0;
      if (!combined[key].mineral) combined[key].mineral = r.mineral_type || "";
    }
    for (const r of concessionTop.rows) {
      const key = (r.company_name || "").trim();
      if (!combined[key])
        combined[key] = {
          company: key,
          royalty: 0,
          concession: 0,
          province: r.province || "",
          mineral: "",
        };
      combined[key].concession += parseFloat(r.concession_fee) || 0;
      if (!combined[key].province) combined[key].province = r.province || "";
    }
    const sorted = Object.values(combined)
      .map((c) => ({ ...c, total: c.royalty + c.concession }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
    res.json(sorted);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.get("/financial-dashboard/mineral-distribution", async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT mineral_type, total_fee, total_amount, rate
      FROM mineral_resource_summary
      ORDER BY total_fee DESC
    `);
    res.json(
      result.rows.map((r: any) => ({
        name: r.mineral_type,
        value: parseFloat(r.total_fee) || 0,
        amount: parseFloat(r.total_amount) || 0,
        rate: r.rate,
      })),
    );
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.get("/financial-dashboard/province-breakdown", async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT COALESCE(province,'ບໍ່ລະບຸ') as province,
        COALESCE(SUM(contract_usd),0) as total_usd,
        COALESCE(SUM(central_usd),0) as central_usd,
        COALESCE(SUM(provincial_usd),0) as provincial_usd,
        COUNT(*) as cnt
      FROM concession_fees
      WHERE province IS NOT NULL AND province != ''
      GROUP BY province
      ORDER BY total_usd DESC
    `);
    res.json(
      result.rows.map((r: any) => ({
        province: r.province,
        total: parseFloat(r.total_usd) || 0,
        central: parseFloat(r.central_usd) || 0,
        provincial: parseFloat(r.provincial_usd) || 0,
        count: parseInt(r.cnt) || 0,
      })),
    );
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// ====== EXECUTIVE DASHBOARD ======
router.get("/executive-dashboard", async (_req, res) => {
  try {
    const [
      metricsRow,
      revenueByMineral,
      monthlyTrend,
      exportByBorder,
      topExporters,
      topTaxPayers,
      projectStatus,
      expiringPermits,
      landLeaseDue,
    ] = await Promise.all([
      // KPI metrics
      pool.query(`
        SELECT
          (SELECT COALESCE(SUM(total_fee),0) FROM mineral_resource_summary) as royalty_lak,
          (SELECT COALESCE(SUM(contract_lak),0) FROM concession_fees) as concession_lak,
          (SELECT COALESCE(SUM(total_amount),0) FROM laofida_tax_detail WHERE year IN (2024,2025,2026)) as tax_lak,
          (SELECT COALESCE(SUM(total::numeric),0) FROM laofida_smarttax WHERE type='EX') as export_lak,
          (SELECT COUNT(*) FROM companies WHERE deleted IS NOT TRUE) as total_companies,
          (SELECT COUNT(*) FROM companies WHERE deleted IS NOT TRUE AND stage IN ('ສຳຫຼວດ','ຂຸດຄົ້ນ','ກໍ່ສ້າງ','ຊອກຄົ້ນ','ວິພາກ')) as active_projects
      `),
      // Revenue by mineral (donut)
      pool.query(`
        SELECT mineral_type as name,
          COALESCE(total_fee,0) as fee_lak,
          COALESCE(total_amount,0) as amount,
          rate
        FROM mineral_resource_summary
        ORDER BY fee_lak DESC
      `),
      // 12-month trend (export + tax)
      pool.query(`
        SELECT
          TO_CHAR(ide_reg_dat,'YYYY-MM') as month,
          COALESCE(SUM(total::numeric),0) as export_lak,
          COUNT(*) as declarations
        FROM laofida_smarttax
        WHERE type='EX' AND ide_reg_dat >= NOW() - INTERVAL '14 months'
          AND ide_reg_dat IS NOT NULL
        GROUP BY 1
        UNION ALL
        SELECT
          TO_CHAR(payment_date,'YYYY-MM') as month,
          COALESCE(SUM(pay_amt),0) as export_lak,
          0 as declarations
        FROM laofida_filing_info
        WHERE payment_date >= NOW() - INTERVAL '14 months'
          AND payment_date IS NOT NULL
        GROUP BY 1
      `),
      // Export by border (top 10 customs stations)
      pool.query(`
        SELECT
          COALESCE(ide_cuo_nam, 'ອື່ນໆ') as border_name,
          ide_cuo_cod as border_code,
          COUNT(*) as declarations,
          COALESCE(SUM(total::numeric),0) as export_lak
        FROM laofida_smarttax
        WHERE type='EX' AND ide_cuo_nam IS NOT NULL AND ide_cuo_nam != ''
        GROUP BY ide_cuo_nam, ide_cuo_cod
        ORDER BY export_lak DESC
        LIMIT 10
      `),
      // Top 10 exporters
      pool.query(`
        SELECT s.tin,
          COALESCE(c.name_lao, s.tin) as name_lao,
          COALESCE(c.minerals,'') as minerals,
          COALESCE(SUM(s.total::numeric),0) as export_lak,
          COUNT(*) as declarations
        FROM laofida_smarttax s
        LEFT JOIN companies c ON c.tin = s.tin
        WHERE s.type = 'EX'
        GROUP BY s.tin, c.name_lao, c.minerals
        ORDER BY export_lak DESC
        LIMIT 10
      `),
      // Top 10 tax payers
      pool.query(`
        SELECT d.tin,
          COALESCE(c.name_lao, d.tin) as name_lao,
          COALESCE(c.minerals,'') as minerals,
          COALESCE(SUM(d.total_amount),0) as tax_lak,
          COUNT(*) as filings
        FROM laofida_tax_detail d
        LEFT JOIN companies c ON c.tin = d.tin
        WHERE d.status = 'paid'
        GROUP BY d.tin, c.name_lao, c.minerals
        ORDER BY tax_lak DESC
        LIMIT 10
      `),
      // Project status distribution
      pool.query(`
        SELECT COALESCE(stage,'ບໍ່ລະບຸ') as stage, COUNT(*) as cnt
        FROM companies
        WHERE deleted IS NOT TRUE
        GROUP BY stage
        ORDER BY cnt DESC
      `),
      // Companies with permit expiring in next 90 days
      pool.query(`
        SELECT tin, name_lao, permit_expiry, permit_renewal_expiry, stage, province
        FROM companies
        WHERE deleted IS NOT TRUE
          AND (
            (permit_expiry IS NOT NULL AND permit_expiry != '' AND permit_expiry::date BETWEEN NOW()::date AND NOW()::date + 90)
            OR
            (permit_renewal_expiry IS NOT NULL AND permit_renewal_expiry != '' AND permit_renewal_expiry::date BETWEEN NOW()::date AND NOW()::date + 90)
          )
        ORDER BY LEAST(
          CASE WHEN permit_expiry IS NOT NULL AND permit_expiry != '' THEN permit_expiry::date ELSE '2099-12-31'::date END,
          CASE WHEN permit_renewal_expiry IS NOT NULL AND permit_renewal_expiry != '' THEN permit_renewal_expiry::date ELSE '2099-12-31'::date END
        )
        LIMIT 10
      `),
      // Companies with land lease due in next 90 days
      pool.query(`
        SELECT tin, name_lao, land_lease_expiry, land_lease_no, stage, province
        FROM companies
        WHERE deleted IS NOT TRUE
          AND land_lease_expiry IS NOT NULL AND land_lease_expiry != ''
          AND land_lease_expiry::date BETWEEN NOW()::date AND NOW()::date + 90
        ORDER BY land_lease_expiry::date
        LIMIT 10
      `),
    ]);

    const m = metricsRow.rows[0];
    const royaltyLak = parseFloat(m.royalty_lak) || 0;
    const concessionLak = parseFloat(m.concession_lak) || 0;
    const taxLak = parseFloat(m.tax_lak) || 0;
    const exportLak = parseFloat(m.export_lak) || 0;
    const totalRevenueLak = royaltyLak + concessionLak + taxLak;
    const USD_RATE = 20900;

    // Process monthly trend: merge export and tax by month
    const trendMap: Record<
      string,
      { month: string; exportLak: number; taxLak: number; declarations: number }
    > = {};
    for (const r of monthlyTrend.rows) {
      if (!r.month) continue;
      if (!trendMap[r.month])
        trendMap[r.month] = {
          month: r.month,
          exportLak: 0,
          taxLak: 0,
          declarations: 0,
        };
      if (parseInt(r.declarations) > 0) {
        trendMap[r.month].exportLak += parseFloat(r.export_lak) || 0;
        trendMap[r.month].declarations += parseInt(r.declarations) || 0;
      } else {
        trendMap[r.month].taxLak += parseFloat(r.export_lak) || 0;
      }
    }
    const trendData = Object.values(trendMap)
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-12);

    res.json({
      metrics: {
        totalRevenueLak,
        totalRevenueUsd: Math.round(totalRevenueLak / USD_RATE),
        royaltyLak,
        concessionLak,
        taxLak,
        exportValueLak: exportLak,
        exportValueUsd: Math.round(exportLak / USD_RATE),
        totalCompanies: parseInt(m.total_companies) || 0,
        activeProjects: parseInt(m.active_projects) || 0,
        usdRate: USD_RATE,
      },
      revenueByMineral: revenueByMineral.rows.map((r: any) => ({
        name: r.name,
        feeLak: parseFloat(r.fee_lak) || 0,
        amount: parseFloat(r.amount) || 0,
        rate: r.rate,
      })),
      monthlyTrend: trendData,
      exportByBorder: exportByBorder.rows.map((r: any) => ({
        name: r.border_name,
        code: r.border_code,
        exportLak: parseFloat(r.export_lak) || 0,
        declarations: parseInt(r.declarations) || 0,
      })),
      topExporters: topExporters.rows.map((r: any, i: number) => ({
        rank: i + 1,
        tin: r.tin,
        nameLao: r.name_lao,
        minerals: r.minerals,
        exportLak: parseFloat(r.export_lak) || 0,
        declarations: parseInt(r.declarations) || 0,
      })),
      topTaxPayers: topTaxPayers.rows.map((r: any, i: number) => ({
        rank: i + 1,
        tin: r.tin,
        nameLao: r.name_lao,
        minerals: r.minerals,
        taxLak: parseFloat(r.tax_lak) || 0,
        filings: parseInt(r.filings) || 0,
      })),
      projectStatus: projectStatus.rows.map((r: any) => ({
        stage: r.stage,
        count: parseInt(r.cnt) || 0,
      })),
      expiringPermits: expiringPermits.rows.map((r: any) => ({
        tin: r.tin,
        nameLao: r.name_lao,
        permitExpiry: r.permit_expiry,
        renewalExpiry: r.permit_renewal_expiry,
        stage: r.stage,
        province: r.province,
      })),
      landLeaseDue: landLeaseDue.rows.map((r: any) => ({
        tin: r.tin,
        nameLao: r.name_lao,
        leaseExpiry: r.land_lease_expiry,
        leaseNo: r.land_lease_no,
        stage: r.stage,
        province: r.province,
      })),
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

// Laofida sync trigger (proxy to /api/laofida/sync)
router.post("/executive-dashboard/sync", async (_req, res) => {
  try {
    res.json({ message: "Use /api/laofida/sync endpoint" });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
