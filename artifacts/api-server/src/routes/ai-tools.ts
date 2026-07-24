/**
 * AI Tools — function-calling layer for MTS Smart Assistant.
 *
 * The LLM (via OpenRouter) sees the `toolSchemas` array as available tools
 * and decides when to call one based on the user's question. Each tool has
 * an `execute()` function that runs a real DB query and returns a small JSON
 * payload, which the LLM then summarizes for the user (in Lao).
 *
 * Role-based access control:
 *   - 'company' role can only see its own data (filtered by tin/companyId).
 *   - 'dgm' / 'tax' / 'admin' / 'minister' can see system-wide aggregates.
 *
 * Add new tools by:
 *   1. Adding a schema entry in `toolSchemas`.
 *   2. Adding a matching case in `executeTool()`.
 */

import { db } from "../db";
import {
  quotaPlansTable,
  quotaSalesTable,
  transportPermitsTable,
  transportVehiclesTable,
  transportRoutesTable,
  transportCheckpointsTable,
  govRevenueTaxesTable,
  govRevenueConcessionFeesTable,
  govRevenueResourcesTable,
  customsDeclarationsTable,
  kpiDataTable,
  companiesTable,
  concessionProjectsTable,
  attendanceTable,
  otRequestsTable,
  auditLogsTable,
} from "../db";
import { sql, eq, and, gte, desc } from "drizzle-orm";

// -----------------------------------------------------------------------------
// Tool schemas (OpenAI function-calling format) — what the LLM sees.
// -----------------------------------------------------------------------------

export const toolSchemas = [
  {
    type: "function" as const,
    function: {
      name: "get_quota_summary",
      description:
        "ສະຫຼຸບໂຄຕ້າ (quota plan) ແລະ ການໃຊ້ໂຄຕ້າຂອງບໍລິສັດ — ສຳລັບປີໃດໜຶ່ງ. " +
        "ໃຫ້ ຄ່າ planAmount, qtyUsed, qtyRemaining, percentUsed ຕາມແຮ່. " +
        "ຖ້າ tin ບໍ່ໃສ່: ສະຫຼຸບລວມທຸກບໍລິສັດ. company role: ຕ້ອງໃສ່ tin ຂອງຕົວເອງ.",
      parameters: {
        type: "object",
        properties: {
          tin: {
            type: "string",
            description:
              "TIN (Tax ID) ຂອງບໍລິສັດ — ຖ້າຕ້ອງການກັ່ນຕອງສະເພາະບໍລິສັດ",
          },
          year: {
            type: "integer",
            description: "ປີ (ຄ່າເລີ່ມຕົ້ນ = ປີປັດຈຸບັນ)",
          },
          mineral: {
            type: "string",
            description: "ປະເພດແຮ່ (optional substring match e.g. 'ທອງ', 'ຫີນ')",
          },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_manifest_today",
      description:
        "ສະຫຼຸບ Transport Permit / Manifest ທີ່ສ້າງມື້ນີ້ — ນັບຕາມສະຖານະ " +
        "(waiting / in_transit / arrived_checkpoint / exported).",
      parameters: {
        type: "object",
        properties: {
          companyName: {
            type: "string",
            description: "ກັ່ນຕອງຕາມຊື່ບໍລິສັດ (substring match)",
          },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_revenue_summary",
      description:
        "ສະຫຼຸບລາຍຮັບລັດ — ລວມພາສີ, ຄ່າສຳປະທານ, ຄ່າຊັບພະຍາກອນ, ພາສີສິນຄ້າ. " +
        "ໃຊ້ໄດ້ສຳລັບ tax/dgm/minister roles. ບໍລິສັດ: ໃຊ້ tin ຂອງຕົວເອງເທົ່ານັ້ນ.",
      parameters: {
        type: "object",
        properties: {
          year: {
            type: "integer",
            description: "ປີ (ຄ່າເລີ່ມຕົ້ນ = ປີປັດຈຸບັນ)",
          },
          tin: {
            type: "string",
            description: "TIN ຂອງບໍລິສັດ — ຖ້າຕ້ອງການກັ່ນຕອງ",
          },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_dashboard_kpi",
      description:
        "ສະຫຼຸບ KPI ທີມງານ — ຕາມໄຕມາດ. ສຳລັບ HR/DGM/admin role.",
      parameters: {
        type: "object",
        properties: {
          quarter: {
            type: "string",
            description: "ໄຕມາດ (e.g. '2026-Q1', '2026-Q2')",
          },
          staffId: {
            type: "string",
            description: "ID ພະນັກງານ (optional, for one staff)",
          },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "list_companies",
      description:
        "ລາຍຊື່ບໍລິສັດໃນລະບົບ — ຄົ້ນໄດ້ດ້ວຍ TIN ຫຼື ຊື່. ຄືນຕົວເລກບໍລິສັດ + ຂໍ້ມູນພື້ນຖານ.",
      parameters: {
        type: "object",
        properties: {
          q: {
            type: "string",
            description: "ສະເພາະຊື່ ຫຼື TIN (substring)",
          },
          limit: {
            type: "integer",
            description: "ຈຳນວນຜົນລັບ (default 10, max 50)",
          },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_company_detail",
      description:
        "ດຶງຂໍ້ມູນລະອຽດຂອງບໍລິສັດໃດໜຶ່ງ ດ້ວຍ TIN — ຊື່, ຜູ້ບໍລິຫານ, ເບີໂທ, ອີເມລ, " +
        "ໃບອະນຸຍາດ, ແຮ່ທີ່ຂຸດ, ປະເທດທຶນ, ທີ່ຢູ່. ຖ້າ company role: ຕ້ອງໃຊ້ tin ຂອງຕົວເອງ.",
      parameters: {
        type: "object",
        properties: {
          tin: { type: "string", description: "TIN ຂອງບໍລິສັດ (ຈຳເປັນ)" },
        },
        required: ["tin"],
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_concession_projects",
      description:
        "ໂຄງການສຳປະທານ — ກັ່ນຕອງຕາມແຂວງ, ປະເພດແຮ່, ຫຼື TIN. " +
        "ໃຫ້ຂໍ້ມູນ: ບໍລິສັດ, ປະເພດແຮ່, ພື້ນທີ່, ມູນຄ່າໂຄງການ, ວັນໝົດສັນຍາ.",
      parameters: {
        type: "object",
        properties: {
          tin: { type: "string", description: "TIN ບໍລິສັດ (optional)" },
          province: { type: "string", description: "ແຂວງ (substring)" },
          mineral: { type: "string", description: "ປະເພດແຮ່" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_attendance_summary",
      description:
        "ສະຫຼຸບການມາວຽກຂອງພະນັກງານ — ມາ/ຂາດ/ລາ ຕາມເດືອນ. ສຳລັບ HR/admin role.",
      parameters: {
        type: "object",
        properties: {
          month: {
            type: "string",
            description: "ເດືອນ format YYYY-MM (e.g. '2026-04')",
          },
          staffId: { type: "string", description: "ID ພະນັກງານ (optional)" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_ot_requests",
      description:
        "ຄຳຮ້ອງຂໍເຮັດ OT — ນັບຕາມສະຖານະ (pending/approved/rejected). HR/manager role.",
      parameters: {
        type: "object",
        properties: {
          status: {
            type: "string",
            description: "pending | approved | rejected",
          },
          staffId: { type: "string", description: "ID ພະນັກງານ" },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_transport_network",
      description:
        "ສະຫຼຸບເສັ້ນທາງຂົນສົ່ງ ແລະ ດ່ານ WIM ໃນລະບົບ. ໃຫ້ຂໍ້ມູນ: ຈຳນວນເສັ້ນທາງ, " +
        "ຈຳນວນດ່ານ, ສະຖານະ, ຕົວຢ່າງ.",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_audit_recent",
      description:
        "ກິດຈະກຳຫຼ້າສຸດໃນລະບົບ — ໃຜ, ເຮັດຫຍັງ, ໂມດູນໃດ, ເມື່ອໃດ. ສຳລັບ admin/manager.",
      parameters: {
        type: "object",
        properties: {
          moduleName: {
            type: "string",
            description: "ຊື່ໂມດູນ e.g. 'quotas', 'transport'",
          },
          userName: { type: "string", description: "ຊື່ຜູ້ໃຊ້ (substring)" },
          limit: {
            type: "integer",
            description: "ຈຳນວນ (default 10, max 50)",
          },
        },
      },
    },
  },
  {
    type: "function" as const,
    function: {
      name: "get_vehicle_status",
      description:
        "ສະຫຼຸບສະຖານະຍານພາຫະນະຂົນສົ່ງ — ຈຳນວນລົດແຍກຕາມສະຖານະ (ວ່າງ/ກຳລັງຂົນສົ່ງ/ສ້ອມແປງ). " +
        "ຖ້າໃສ່ companyId: ສະເພາະບໍລິສັດນັ້ນ.",
      parameters: {
        type: "object",
        properties: {
          companyId: {
            type: "integer",
            description: "ID ບໍລິສັດ (optional)",
          },
          plate: {
            type: "string",
            description: "ປ້າຍທະບຽນ (optional substring match)",
          },
        },
      },
    },
  },
];

// -----------------------------------------------------------------------------
// Tool executors — the actual DB queries.
// -----------------------------------------------------------------------------

export interface ToolContext {
  /** Normalized role: 'company' | 'dgm' | 'tax' | 'minister' | 'admin' | 'all'. */
  roleScope: "company" | "dgm" | "tax" | "minister" | "admin" | "all";
  /** Raw role string from the request (for logging / advanced ACL). */
  rawRole: string;
  userName: string;
  /**
   * For company-scoped users we expect the request to include their TIN so
   * tools can enforce "you can only see your own data". When it's missing we
   * just refuse the call rather than leaking other companies' data.
   */
  userTin?: string;
}

function safeNum(v: any): number {
  if (v == null) return 0;
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : 0;
}

export async function executeTool(
  name: string,
  args: Record<string, any>,
  ctx: ToolContext,
): Promise<any> {
  try {
    switch (name) {
      case "get_quota_summary":
        return await runGetQuotaSummary(args, ctx);
      case "get_manifest_today":
        return await runGetManifestToday(args, ctx);
      case "get_revenue_summary":
        return await runGetRevenueSummary(args, ctx);
      case "get_dashboard_kpi":
        return await runGetDashboardKpi(args, ctx);
      case "list_companies":
        return await runListCompanies(args, ctx);
      case "get_company_detail":
        return await runGetCompanyDetail(args, ctx);
      case "get_vehicle_status":
        return await runGetVehicleStatus(args, ctx);
      case "get_concession_projects":
        return await runGetConcessionProjects(args, ctx);
      case "get_attendance_summary":
        return await runGetAttendanceSummary(args, ctx);
      case "get_ot_requests":
        return await runGetOtRequests(args, ctx);
      case "get_transport_network":
        return await runGetTransportNetwork(args, ctx);
      case "get_audit_recent":
        return await runGetAuditRecent(args, ctx);
      default:
        return { error: `Unknown tool: ${name}` };
    }
  } catch (e: any) {
    console.error(`[ai-tools] ${name} failed:`, e?.message);
    return { error: "tool execution failed", detail: e?.message };
  }
}

// ----- get_quota_summary -----
async function runGetQuotaSummary(args: any, ctx: ToolContext) {
  const year = Number.isFinite(parseInt(args?.year))
    ? parseInt(args.year)
    : new Date().getFullYear();
  let tin = args?.tin ? String(args.tin) : "";
  // Company role: force tin filter to user's own
  if (ctx.roleScope === "company") {
    if (!ctx.userTin) {
      return {
        error:
          "company role requires userTin — cannot return others' data",
      };
    }
    tin = ctx.userTin;
  }
  const mineral = args?.mineral ? String(args.mineral).toLowerCase() : "";

  const planConds: any[] = [eq(quotaPlansTable.year, year)];
  if (tin) planConds.push(eq(quotaPlansTable.tin, tin));
  if (mineral)
    planConds.push(
      sql`LOWER(${quotaPlansTable.mineralType}) LIKE ${"%" + mineral + "%"}`,
    );

  const plans = await db
    .select()
    .from(quotaPlansTable)
    .where(and(...planConds))
    .limit(200);

  const saleConds: any[] = [eq(quotaSalesTable.year, year)];
  if (tin) saleConds.push(eq(quotaSalesTable.tin, tin));
  if (mineral)
    saleConds.push(
      sql`LOWER(${quotaSalesTable.mineralType}) LIKE ${"%" + mineral + "%"}`,
    );

  const sales = await db
    .select()
    .from(quotaSalesTable)
    .where(and(...saleConds))
    .limit(500);

  // Aggregate sales per (tin, mineralType)
  const salesAgg = new Map<string, number>();
  for (const s of sales) {
    const key = `${s.tin}||${s.mineralType ?? ""}`;
    salesAgg.set(key, (salesAgg.get(key) || 0) + safeNum(s.qtyTotal));
  }

  const rows = plans.map((p) => {
    const key = `${p.tin}||${p.mineralType ?? ""}`;
    const planAmount = safeNum(p.planAmount);
    const used = salesAgg.get(key) || 0;
    const remaining = Math.max(0, planAmount - used);
    const pct = planAmount > 0 ? (used / planAmount) * 100 : 0;
    return {
      tin: p.tin,
      companyName: p.companyName,
      mineralType: p.mineralType,
      unit: p.unit ?? "ກຼາມ",
      planAmount,
      qtyUsed: used,
      qtyRemaining: remaining,
      percentUsed: Math.round(pct * 10) / 10,
    };
  });

  return {
    year,
    tinFilter: tin || "(all)",
    count: rows.length,
    items: rows.slice(0, 25),
    truncated: rows.length > 25,
  };
}

// ----- get_manifest_today -----
async function runGetManifestToday(args: any, ctx: ToolContext) {
  const today = new Date();
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const conds: any[] = [gte(transportPermitsTable.createdAt, start)];

  if (args?.companyName) {
    const like = `%${String(args.companyName).toLowerCase()}%`;
    conds.push(
      sql`LOWER(${transportPermitsTable.companyName}) LIKE ${like}`,
    );
  }

  // Company role: restrict to its own permits — match by company name since
  // transport_permits doesn't have a tin column.
  if (ctx.roleScope === "company") {
    if (!ctx.userName) {
      return {
        error:
          "company role requires userName/company name to filter manifest data",
      };
    }
    const like = `%${ctx.userName.toLowerCase()}%`;
    conds.push(
      sql`LOWER(${transportPermitsTable.companyName}) LIKE ${like}`,
    );
  }

  const rows = await db
    .select({
      status: transportPermitsTable.status,
      count: sql<number>`count(*)::int`,
    })
    .from(transportPermitsTable)
    .where(and(...conds))
    .groupBy(transportPermitsTable.status);

  const byStatus: Record<string, number> = {};
  let total = 0;
  for (const r of rows) {
    byStatus[r.status ?? "unknown"] = r.count;
    total += r.count;
  }
  return {
    date: start.toISOString().slice(0, 10),
    total,
    byStatus,
  };
}

// ----- get_revenue_summary -----
async function runGetRevenueSummary(args: any, ctx: ToolContext) {
  const year = Number.isFinite(parseInt(args?.year))
    ? parseInt(args.year)
    : new Date().getFullYear();
  let tin = args?.tin ? String(args.tin) : "";
  if (ctx.roleScope === "company") {
    if (!ctx.userTin) {
      return {
        error: "company role requires userTin to view revenue",
      };
    }
    tin = ctx.userTin;
  }

  async function sumOf(tableName: string) {
    const tables: Record<string, any> = {
      taxes: govRevenueTaxesTable,
      concessionFees: govRevenueConcessionFeesTable,
      resources: govRevenueResourcesTable,
    };
    const t = tables[tableName];
    const conds: any[] = [eq(t.year, year)];
    if (tin) conds.push(eq(t.tin, tin));
    const rs = await db
      .select({ s: sql<number>`COALESCE(SUM(${t.amount}::numeric), 0)::float8` })
      .from(t)
      .where(and(...conds));
    return safeNum(rs[0]?.s);
  }

  const [taxes, concessionFees, resources] = await Promise.all([
    sumOf("taxes"),
    sumOf("concessionFees"),
    sumOf("resources"),
  ]);

  // Customs declarations — sum totalTax, filter by year via createdAt
  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year + 1, 0, 1);
  const customsConds: any[] = [
    gte(customsDeclarationsTable.createdAt, yearStart),
    sql`${customsDeclarationsTable.createdAt} < ${yearEnd}`,
  ];
  if (tin) customsConds.push(eq(customsDeclarationsTable.tin, tin));
  const customsRow = await db
    .select({
      s: sql<number>`COALESCE(SUM(${customsDeclarationsTable.totalTax}::numeric), 0)::float8`,
    })
    .from(customsDeclarationsTable)
    .where(and(...customsConds));
  const customs = safeNum(customsRow[0]?.s);

  const total = taxes + concessionFees + resources + customs;

  return {
    year,
    tinFilter: tin || "(all)",
    breakdown: { taxes, concessionFees, resources, customs },
    total,
    currency: "LAK",
  };
}

// ----- get_dashboard_kpi -----
async function runGetDashboardKpi(args: any, ctx: ToolContext) {
  if (ctx.roleScope === "company") {
    return { error: "KPI data is not available to company users" };
  }
  const conds: any[] = [];
  if (args?.quarter) conds.push(eq(kpiDataTable.quarter, String(args.quarter)));
  if (args?.staffId) conds.push(eq(kpiDataTable.staffId, String(args.staffId)));
  const rows = await db
    .select()
    .from(kpiDataTable)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(kpiDataTable.createdAt))
    .limit(50);
  const items = rows.map((r) => {
    const score = safeNum(r.score);
    const target = safeNum(r.target);
    return {
      staffId: r.staffId,
      staffName: r.staffName,
      quarter: r.quarter,
      score,
      target,
      achievement: target > 0 ? Math.round((score / target) * 1000) / 10 : 0,
      approved: r.approved === 1,
    };
  });
  const avgAchievement =
    items.length > 0
      ? Math.round(
          (items.reduce((a, b) => a + b.achievement, 0) / items.length) * 10,
        ) / 10
      : 0;
  return {
    quarter: args?.quarter || "(all)",
    count: items.length,
    avgAchievementPct: avgAchievement,
    items: items.slice(0, 20),
  };
}

// ----- list_companies -----
async function runListCompanies(args: any, ctx: ToolContext) {
  const limit = Math.min(50, Math.max(1, parseInt(args?.limit) || 10));
  const conds: any[] = [];

  if (ctx.roleScope === "company") {
    // company users: only show their own row, looked up by tin.
    if (!ctx.userTin) {
      return { error: "company role requires userTin" };
    }
    conds.push(eq(companiesTable.tin, ctx.userTin));
  } else if (args?.q) {
    const like = `%${String(args.q).toLowerCase()}%`;
    conds.push(
      sql`(LOWER(${companiesTable.nameLao}) LIKE ${like}
        OR LOWER(${companiesTable.tin}) LIKE ${like}
        OR LOWER(${companiesTable.businessRegNo}) LIKE ${like})`,
    );
  }
  const rows = await db
    .select({
      id: companiesTable.id,
      tin: companiesTable.tin,
      nameLao: companiesTable.nameLao,
      district: companiesTable.district,
      stage: companiesTable.stage,
      minerals: companiesTable.minerals,
    })
    .from(companiesTable)
    .where(conds.length ? and(...conds) : undefined)
    .limit(limit);
  return { count: rows.length, items: rows };
}

// ----- get_company_detail -----
async function runGetCompanyDetail(args: any, ctx: ToolContext) {
  let tin = args?.tin ? String(args.tin) : "";
  if (!tin) return { error: "tin is required" };

  // Company role: refuse to look up another company's TIN.
  if (ctx.roleScope === "company") {
    if (!ctx.userTin) return { error: "company role requires userTin" };
    if (tin !== ctx.userTin) {
      return { error: "company role can only view its own company detail" };
    }
  }

  const rows = await db
    .select({
      id: companiesTable.id,
      tin: companiesTable.tin,
      businessRegNo: companiesTable.businessRegNo,
      nameLao: companiesTable.nameLao,
      concessionName: companiesTable.concessionName,
      director: companiesTable.director,
      phone: companiesTable.phone,
      email: companiesTable.email,
      address: companiesTable.address,
      village: companiesTable.village,
      district: companiesTable.district,
      licenseNo: companiesTable.licenseNo,
      licenseDate: companiesTable.licenseDate,
      stage: companiesTable.stage,
      minerals: companiesTable.minerals,
      area: companiesTable.area,
      investCountry: companiesTable.investCountry,
      investCompany: companiesTable.investCompany,
      capitalKip: companiesTable.capitalKip,
      capitalUsd: companiesTable.capitalUsd,
    })
    .from(companiesTable)
    .where(eq(companiesTable.tin, tin))
    .limit(1);

  if (rows.length === 0) return { found: false, tin };
  return { found: true, company: rows[0] };
}

// ----- get_vehicle_status -----
async function runGetVehicleStatus(args: any, ctx: ToolContext) {
  const conds: any[] = [];

  // Company role: only see its own vehicles.
  if (ctx.roleScope === "company") {
    if (!ctx.userTin) return { error: "company role requires userTin" };
    // Find their companyId via TIN
    const own = await db
      .select({ id: companiesTable.id })
      .from(companiesTable)
      .where(eq(companiesTable.tin, ctx.userTin))
      .limit(1);
    if (own.length === 0) return { error: "company not found by TIN" };
    conds.push(eq(transportVehiclesTable.companyId, own[0].id));
  } else if (args?.companyId) {
    const cid = parseInt(args.companyId);
    if (Number.isFinite(cid)) {
      conds.push(eq(transportVehiclesTable.companyId, cid));
    }
  }

  if (args?.plate) {
    const like = `%${String(args.plate).toLowerCase()}%`;
    conds.push(sql`LOWER(${transportVehiclesTable.plate}) LIKE ${like}`);
  }

  // Aggregate count by status
  const statusCounts = await db
    .select({
      status: transportVehiclesTable.status,
      count: sql<number>`count(*)::int`,
    })
    .from(transportVehiclesTable)
    .where(conds.length ? and(...conds) : undefined)
    .groupBy(transportVehiclesTable.status);

  // Top 10 vehicles for sample list
  const sample = await db
    .select({
      id: transportVehiclesTable.id,
      plate: transportVehiclesTable.plate,
      type: transportVehiclesTable.type,
      capacity: transportVehiclesTable.capacity,
      companyName: transportVehiclesTable.companyName,
      status: transportVehiclesTable.status,
    })
    .from(transportVehiclesTable)
    .where(conds.length ? and(...conds) : undefined)
    .limit(10);

  const byStatus: Record<string, number> = {};
  let total = 0;
  for (const r of statusCounts) {
    byStatus[r.status ?? "unknown"] = r.count;
    total += r.count;
  }
  return { total, byStatus, sample };
}

// ----- get_concession_projects -----
async function runGetConcessionProjects(args: any, ctx: ToolContext) {
  const conds: any[] = [];
  let tin = args?.tin ? String(args.tin) : "";
  if (ctx.roleScope === "company") {
    if (!ctx.userTin) return { error: "company role requires userTin" };
    tin = ctx.userTin;
  }
  if (tin) conds.push(eq(concessionProjectsTable.tin, tin));
  if (args?.province) {
    const like = `%${String(args.province).toLowerCase()}%`;
    conds.push(sql`LOWER(${concessionProjectsTable.province}) LIKE ${like}`);
  }
  if (args?.mineral) {
    const like = `%${String(args.mineral).toLowerCase()}%`;
    conds.push(sql`LOWER(${concessionProjectsTable.mineralType}) LIKE ${like}`);
  }
  const rows = await db
    .select({
      id: concessionProjectsTable.id,
      tin: concessionProjectsTable.tin,
      companyName: concessionProjectsTable.companyName,
      mineralType: concessionProjectsTable.mineralType,
      concessionArea: concessionProjectsTable.concessionArea,
      projectValue: concessionProjectsTable.projectValue,
      currency: concessionProjectsTable.currency,
      province: concessionProjectsTable.province,
      district: concessionProjectsTable.district,
      signDate: concessionProjectsTable.signDate,
      endDate: concessionProjectsTable.endDate,
    })
    .from(concessionProjectsTable)
    .where(conds.length ? and(...conds) : undefined)
    .limit(20);
  return { count: rows.length, items: rows };
}

// ----- get_attendance_summary -----
async function runGetAttendanceSummary(args: any, ctx: ToolContext) {
  if (ctx.roleScope === "company") {
    return { error: "attendance is internal data, not available to company users" };
  }
  const conds: any[] = [];
  if (args?.month) conds.push(eq(attendanceTable.month, String(args.month)));
  if (args?.staffId) conds.push(eq(attendanceTable.staffId, String(args.staffId)));
  const rows = await db
    .select()
    .from(attendanceTable)
    .where(conds.length ? and(...conds) : undefined)
    .limit(100);
  // Aggregate
  const totalPresent = rows.reduce((a, r) => a + (r.daysPresent ?? 0), 0);
  const totalAbsent = rows.reduce((a, r) => a + (r.daysAbsent ?? 0), 0);
  const totalLeave = rows.reduce((a, r) => a + (r.daysLeave ?? 0), 0);
  return {
    month: args?.month || "(all)",
    staffCount: rows.length,
    totalPresent,
    totalAbsent,
    totalLeave,
    items: rows.slice(0, 20).map((r) => ({
      staffId: r.staffId,
      staffName: r.staffName,
      month: r.month,
      daysPresent: r.daysPresent,
      daysAbsent: r.daysAbsent,
      daysLeave: r.daysLeave,
    })),
  };
}

// ----- get_ot_requests -----
async function runGetOtRequests(args: any, ctx: ToolContext) {
  if (ctx.roleScope === "company") {
    return { error: "OT requests are internal data, not available to company users" };
  }
  const conds: any[] = [];
  if (args?.status) conds.push(eq(otRequestsTable.status, String(args.status)));
  if (args?.staffId) conds.push(eq(otRequestsTable.staffId, String(args.staffId)));
  const rows = await db
    .select()
    .from(otRequestsTable)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(otRequestsTable.createdAt))
    .limit(30);
  // Count by status
  const byStatus: Record<string, number> = {};
  for (const r of rows) {
    byStatus[r.status ?? "unknown"] = (byStatus[r.status ?? "unknown"] || 0) + 1;
  }
  return {
    total: rows.length,
    byStatus,
    items: rows.slice(0, 15).map((r) => ({
      id: r.id,
      staffId: r.staffId,
      staffName: r.staffName,
      date: r.date,
      hours: safeNum(r.hours),
      reason: r.reason,
      status: r.status,
      approvedBy: r.approvedBy,
    })),
  };
}

// ----- get_transport_network -----
async function runGetTransportNetwork(_args: any, _ctx: ToolContext) {
  const [routes, checkpoints] = await Promise.all([
    db
      .select({
        id: transportRoutesTable.id,
        name: transportRoutesTable.name,
        origin: transportRoutesTable.origin,
        destination: transportRoutesTable.destination,
        distanceKm: transportRoutesTable.distanceKm,
        status: transportRoutesTable.status,
      })
      .from(transportRoutesTable)
      .limit(30),
    db
      .select({
        id: transportCheckpointsTable.id,
        name: transportCheckpointsTable.name,
        country: transportCheckpointsTable.country,
        region: transportCheckpointsTable.region,
        officers: transportCheckpointsTable.officers,
      })
      .from(transportCheckpointsTable)
      .limit(30),
  ]);
  return {
    routes: { count: routes.length, items: routes },
    checkpoints: { count: checkpoints.length, items: checkpoints },
  };
}

// ----- get_audit_recent -----
async function runGetAuditRecent(args: any, ctx: ToolContext) {
  if (ctx.roleScope === "company") {
    return { error: "audit logs are internal, not available to company users" };
  }
  const limit = Math.min(50, Math.max(1, parseInt(args?.limit) || 10));
  const conds: any[] = [];
  if (args?.moduleName) {
    conds.push(eq(auditLogsTable.moduleName, String(args.moduleName)));
  }
  if (args?.userName) {
    const like = `%${String(args.userName).toLowerCase()}%`;
    conds.push(sql`LOWER(${auditLogsTable.userName}) LIKE ${like}`);
  }
  const rows = await db
    .select({
      id: auditLogsTable.id,
      userName: auditLogsTable.userName,
      action: auditLogsTable.action,
      moduleName: auditLogsTable.moduleName,
      moduleLabel: auditLogsTable.moduleLabel,
      recordId: auditLogsTable.recordId,
      createdAt: auditLogsTable.createdAt,
    })
    .from(auditLogsTable)
    .where(conds.length ? and(...conds) : undefined)
    .orderBy(desc(auditLogsTable.createdAt))
    .limit(limit);
  return { count: rows.length, items: rows };
}
