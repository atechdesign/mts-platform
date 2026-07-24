import { pool } from "../db";
import { isMissingTable } from "../lib/db-errors";

export type OverviewAlertSeverity = "critical" | "warning" | "info";
export type OverviewAlertType =
  | "contract"
  | "quota"
  | "license"
  | "financial"
  | "environmental"
  | "transport"
  | "production"
  | "compliance";

export interface OverviewAlertItem {
  id: string;
  type: OverviewAlertType;
  severity: OverviewAlertSeverity;
  title: { lo: string; en: string };
  detail: { lo: string; en: string };
  date: string;
  read: boolean;
  resolved: boolean;
  company?: string;
  location?: string;
  daysUntil?: number;
  action?: { lo: string; en: string };
  source: string;
  sourceId?: number | string;
}

export interface AlertsOverview {
  generatedAt: string;
  alerts: OverviewAlertItem[];
  sourceCounts: Record<string, number>;
}

type Row = Record<string, any>;

const RECOVERABLE_SQLSTATE = new Set([
  "42P01", // undefined_table
  "42703", // undefined_column
]);

function isRecoverableDbDrift(e: unknown): boolean {
  if (isMissingTable(e)) return true;
  if (!e || typeof e !== "object") return false;
  const err = e as { cause?: { code?: string }; code?: string };
  const code = err.cause?.code ?? err.code;
  return !!code && RECOVERABLE_SQLSTATE.has(code);
}

async function queryRows<T extends Row>(
  sqlText: string,
  params: unknown[] = [],
): Promise<T[]> {
  try {
    const result = await pool.query<T>(sqlText, params);
    return result.rows;
  } catch (e) {
    if (isRecoverableDbDrift(e)) return [];
    throw e;
  }
}

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function clean(value: unknown): string {
  return String(value ?? "").trim();
}

function isoDate(value?: unknown): string {
  const parsed = parseDate(value);
  return (parsed ?? new Date()).toISOString().slice(0, 10);
}

function parseDate(value: unknown): Date | null {
  const raw = clean(value);
  if (!raw) return null;

  const iso = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    const d = new Date(
      Number(iso[1]),
      Number(iso[2]) - 1,
      Number(iso[3]),
    );
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const slash = raw.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (slash) {
    const d = new Date(
      Number(slash[3]),
      Number(slash[2]) - 1,
      Number(slash[1]),
    );
    return Number.isNaN(d.getTime()) ? null : d;
  }

  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

function daysBetween(from: Date, to: Date): number {
  const start = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.ceil((end.getTime() - start.getTime()) / 86_400_000);
}

function normalizeSeverity(value: unknown): OverviewAlertSeverity {
  const v = clean(value).toLowerCase();
  if (v === "critical" || v === "high" || v === "urgent") return "critical";
  if (v === "warning" || v === "medium") return "warning";
  return "info";
}

function normalizeType(value: unknown): OverviewAlertType {
  const v = clean(value).toLowerCase();
  if (v.includes("quota")) return "quota";
  if (v.includes("license") || v.includes("permit")) return "license";
  if (v.includes("finance") || v.includes("payment") || v.includes("fine")) {
    return "financial";
  }
  if (v.includes("environment") || v.includes("quality")) return "environmental";
  if (v.includes("transport") || v.includes("manifest")) return "transport";
  if (v.includes("production")) return "production";
  if (v.includes("contract")) return "contract";
  return "compliance";
}

function addSourceCount(counts: Record<string, number>, source: string) {
  counts[source] = (counts[source] ?? 0) + 1;
}

export class AlertsOverviewService {
  static async getOverview(): Promise<AlertsOverview> {
    const alerts: OverviewAlertItem[] = [];
    const sourceCounts: Record<string, number> = {};
    const now = new Date();
    const year = now.getFullYear();

    const add = (alert: OverviewAlertItem) => {
      alerts.push(alert);
      addSourceCount(sourceCounts, alert.source);
    };

    for (const alert of await this.storedAlerts()) add(alert);
    for (const alert of await this.quotaThresholdAlerts(year)) add(alert);
    for (const alert of await this.pendingQuotaFineAlerts()) add(alert);
    for (const alert of await this.licenseExpiryAlerts(now)) add(alert);
    for (const alert of await this.productionApprovalAlerts()) add(alert);
    for (const alert of await this.mineralQualityAlerts()) add(alert);
    for (const alert of await this.transportVarianceAlerts()) add(alert);
    for (const alert of await this.expiredTransportPermitAlerts(now)) add(alert);

    const severityRank: Record<OverviewAlertSeverity, number> = {
      critical: 0,
      warning: 1,
      info: 2,
    };

    const unique = new Map<string, OverviewAlertItem>();
    for (const alert of alerts) {
      if (!unique.has(alert.id)) unique.set(alert.id, alert);
    }

    return {
      generatedAt: now.toISOString(),
      sourceCounts,
      alerts: [...unique.values()]
        .sort((a, b) => {
          const sev = severityRank[a.severity] - severityRank[b.severity];
          if (sev !== 0) return sev;
          return new Date(b.date).getTime() - new Date(a.date).getTime();
        })
        .slice(0, 100),
    };
  }

  private static async storedAlerts(): Promise<OverviewAlertItem[]> {
    const rows = await queryRows<{
      id: number;
      type: string;
      severity: string;
      title: string;
      message: string | null;
      source: string | null;
      status: string;
      data: Record<string, unknown> | null;
      created_at: Date | string;
      acknowledged_at: Date | string | null;
      resolved_at: Date | string | null;
    }>(`
      SELECT id, type, severity, title, message, source, status, data,
             created_at, acknowledged_at, resolved_at
        FROM alerts
       ORDER BY created_at DESC
       LIMIT 50
    `);

    return rows.map((row) => {
      const status = clean(row.status).toLowerCase();
      const data = row.data ?? {};
      const company = clean(data.company ?? data.companyName);
      const location = clean(data.location ?? data.province ?? data.checkpoint);
      return {
        id: `alert-${row.id}`,
        type: normalizeType(row.type),
        severity: normalizeSeverity(row.severity),
        title: { lo: clean(row.title), en: clean(row.title) },
        detail: {
          lo: clean(row.message) || clean(row.source) || "ກວດສອບລາຍການແຈ້ງເຕືອນນີ້",
          en: clean(row.message) || clean(row.source) || "Review this alert",
        },
        date: isoDate(row.created_at),
        read: !!row.acknowledged_at || status === "acknowledged" || status === "resolved",
        resolved: !!row.resolved_at || status === "resolved",
        company: company || undefined,
        location: location || undefined,
        action: { lo: "ກວດສອບ", en: "Review" },
        source: "alerts",
        sourceId: row.id,
      };
    });
  }

  private static async quotaThresholdAlerts(
    year: number,
  ): Promise<OverviewAlertItem[]> {
    const rows = await queryRows<{
      id: number;
      company_name: string;
      tin: string | null;
      mineral_type: string | null;
      year: number;
      plan_amount: string | number;
      consumed: string | number;
      remaining: string | number;
      status: string | null;
      created_at: Date | string | null;
    }>(
      `
      SELECT id, company_name, tin, mineral_type, year, status, created_at,
             COALESCE(plan_amount, 0) AS plan_amount,
             COALESCE(quantity_consumed, 0) AS consumed,
             COALESCE(quantity_remaining, COALESCE(plan_amount, 0) - COALESCE(quantity_consumed, 0)) AS remaining
        FROM quota_plans
       WHERE year = $1
         AND COALESCE(approval_status, 'approved') = 'approved'
         AND COALESCE(status, 'active') NOT IN ('cancelled', 'rejected')
         AND COALESCE(plan_amount, 0) > 0
         AND (
           COALESCE(status, 'active') = 'exhausted'
           OR COALESCE(quantity_consumed, 0) >= COALESCE(plan_amount, 0) * 0.85
           OR COALESCE(quantity_remaining, COALESCE(plan_amount, 0)) <= COALESCE(plan_amount, 0) * 0.15
         )
       ORDER BY COALESCE(quantity_consumed, 0) / NULLIF(COALESCE(plan_amount, 0), 0) DESC NULLS LAST
       LIMIT 20
      `,
      [year],
    );

    return rows.map((row) => {
      const plan = asNumber(row.plan_amount);
      const consumed = asNumber(row.consumed);
      const remaining = Math.max(0, asNumber(row.remaining));
      const usedPct = plan > 0 ? Math.min(100, (consumed / plan) * 100) : 0;
      const severity =
        usedPct >= 95 || clean(row.status).toLowerCase() === "exhausted"
          ? "critical"
          : "warning";
      const mineral = clean(row.mineral_type) || "ແຮ່ທາດ";
      return {
        id: `quota-${row.id}`,
        type: "quota",
        severity,
        title: {
          lo: `ໂກຕ້າ ${mineral} ນຳໃຊ້ແລ້ວ ${usedPct.toFixed(1)}%`,
          en: `${mineral} quota is ${usedPct.toFixed(1)}% used`,
        },
        detail: {
          lo: `ນຳໃຊ້ ${consumed.toLocaleString()} / ${plan.toLocaleString()} ເຫຼືອ ${remaining.toLocaleString()} ຕ້ອງຕິດຕາມແຜນຈຳໜ່າຍ`,
          en: `Consumed ${consumed.toLocaleString()} / ${plan.toLocaleString()}, remaining ${remaining.toLocaleString()}. Monitor sales plan consumption.`,
        },
        date: isoDate(row.created_at),
        read: false,
        resolved: clean(row.status).toLowerCase() === "exhausted",
        company: clean(row.company_name),
        action: { lo: "ໄປທີ່ໂກຕ້າ", en: "Open quota" },
        source: "quota_plans",
        sourceId: row.id,
      } satisfies OverviewAlertItem;
    });
  }

  private static async pendingQuotaFineAlerts(): Promise<OverviewAlertItem[]> {
    const rows = await queryRows<{
      id: number;
      fine_type: string;
      fine_amount: string | number;
      currency: string | null;
      fine_reason: string | null;
      created_at: Date | string | null;
      company_name: string | null;
      mineral_type: string | null;
    }>(`
      SELECT qf.id, qf.fine_type, qf.fine_amount, qf.currency, qf.fine_reason,
             qf.created_at, qp.company_name, qp.mineral_type
        FROM quota_fines qf
        LEFT JOIN quota_plans qp ON qp.id = qf.quota_plan_id
       WHERE COALESCE(qf.status, 'pending') = 'pending'
       ORDER BY qf.created_at DESC
       LIMIT 20
    `);

    return rows.map((row) => {
      const amount = asNumber(row.fine_amount);
      const currency = clean(row.currency) || "LAK";
      return {
        id: `quota-fine-${row.id}`,
        type: "financial",
        severity: amount >= 100_000_000 ? "critical" : "warning",
        title: {
          lo: "ຄ່າປັບໄໝໂກຕ້າຍັງຄ້າງຊຳລະ",
          en: "Pending quota fine payment",
        },
        detail: {
          lo: `${clean(row.fine_type) || "ຄ່າປັບ"} ${amount.toLocaleString()} ${currency}${clean(row.fine_reason) ? ` — ${clean(row.fine_reason)}` : ""}`,
          en: `${clean(row.fine_type) || "Fine"} ${amount.toLocaleString()} ${currency}${clean(row.fine_reason) ? ` — ${clean(row.fine_reason)}` : ""}`,
        },
        date: isoDate(row.created_at),
        read: false,
        resolved: false,
        company: clean(row.company_name) || undefined,
        action: { lo: "ກວດກາການຊຳລະ", en: "Review payment" },
        source: "quota_fines",
        sourceId: row.id,
      } satisfies OverviewAlertItem;
    });
  }

  private static async licenseExpiryAlerts(
    now: Date,
  ): Promise<OverviewAlertItem[]> {
    const rows = await queryRows<{
      id: number;
      company_name: string | null;
      license_title: string;
      license_type: string;
      license_no: string | null;
      expiry_date: string | null;
      province: string | null;
    }>(`
      SELECT id, company_name, license_title, license_type, license_no,
             expiry_date, province
        FROM licenses
       WHERE COALESCE(deleted, false) = false
         AND expiry_date IS NOT NULL
         AND TRIM(expiry_date) <> ''
       ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
       LIMIT 500
    `);

    return rows
      .map((row): OverviewAlertItem | null => {
        const expiry = parseDate(row.expiry_date);
        if (!expiry) return null;
        const days = daysBetween(now, expiry);
        if (days > 60 || days < -365) return null;
        const expired = days < 0;
        const severity: OverviewAlertSeverity =
          expired || days <= 15 ? "critical" : "warning";
        const titleLo = expired
          ? `${clean(row.license_title)} ໝົດອາຍຸແລ້ວ`
          : `${clean(row.license_title)} ໃກ້ໝົດອາຍຸ`;
        const titleEn = expired
          ? `${clean(row.license_title)} has expired`
          : `${clean(row.license_title)} expires soon`;
        return {
          id: `license-${row.id}`,
          type: "license",
          severity,
          title: { lo: titleLo, en: titleEn },
          detail: {
            lo: `ວັນໝົດອາຍຸ ${clean(row.expiry_date)}${expired ? ` — ເກີນກຳນົດ ${Math.abs(days)} ວັນ` : ` — ເຫຼືອ ${days} ວັນ`}`,
            en: `Expiry date ${clean(row.expiry_date)}${expired ? ` — overdue by ${Math.abs(days)} days` : ` — ${days} days left`}`,
          },
          date: new Date().toISOString().slice(0, 10),
          read: false,
          resolved: false,
          company: clean(row.company_name) || undefined,
          location: clean(row.province) || undefined,
          daysUntil: Math.max(0, days),
          action: { lo: "ຕໍ່ອາຍຸໃບອະນຸຍາດ", en: "Renew license" },
          source: "licenses",
          sourceId: row.id,
        };
      })
      .filter((row): row is OverviewAlertItem => !!row)
      .slice(0, 25);
  }

  private static async productionApprovalAlerts(): Promise<OverviewAlertItem[]> {
    const rows = await queryRows<{
      company_id: number | null;
      company_name: string | null;
      cnt: string | number;
      latest_recorded_at: Date | string | null;
    }>(`
      SELECT pa.company_id, c.name_lao AS company_name, COUNT(*) AS cnt,
             MAX(pa.recorded_at) AS latest_recorded_at
        FROM production_actuals pa
        LEFT JOIN companies c ON c.id = pa.company_id
       WHERE LOWER(COALESCE(pa.approval_status, 'approved')) NOT IN ('approved', 'rejected', 'cancelled')
       GROUP BY pa.company_id, c.name_lao
       ORDER BY COUNT(*) DESC, MAX(pa.recorded_at) DESC NULLS LAST
       LIMIT 20
    `);

    return rows.map((row) => {
      const count = asNumber(row.cnt);
      return {
        id: `production-pending-${row.company_id ?? "unknown"}`,
        type: "production",
        severity: count >= 5 ? "critical" : "warning",
        title: {
          lo: `ລາຍງານການຜະລິດລໍຖ້າກວດສອບ ${count} ລາຍການ`,
          en: `${count} production reports pending review`,
        },
        detail: {
          lo: "ມີລາຍງານການຜະລິດທີ່ບໍ່ທັນຜ່ານການອະນຸມັດ",
          en: "Production actual records are waiting for approval.",
        },
        date: isoDate(row.latest_recorded_at),
        read: false,
        resolved: false,
        company: clean(row.company_name) || undefined,
        action: { lo: "ກວດສອບລາຍງານ", en: "Review reports" },
        source: "production_actuals",
        sourceId: row.company_id ?? "unknown",
      } satisfies OverviewAlertItem;
    });
  }

  private static async mineralQualityAlerts(): Promise<OverviewAlertItem[]> {
    const rows = await queryRows<{
      id: number;
      company_name: string | null;
      mineral_type: string | null;
      grade: string | number | null;
      moisture: string | number | null;
      impurities: string | number | null;
      status: string | null;
      sample_date: Date | string | null;
      created_at: Date | string | null;
    }>(`
      SELECT mq.id, c.name_lao AS company_name, mq.mineral_type, mq.grade,
             mq.moisture, mq.impurities, mq.status, mq.sample_date, mq.created_at
        FROM mineral_quality mq
        LEFT JOIN companies c ON c.id = mq.company_id
       WHERE LOWER(COALESCE(mq.status, 'passed')) NOT IN ('passed', 'pass', 'approved')
          OR COALESCE(mq.grade, 100) < 70
          OR COALESCE(mq.moisture, 0) > 10
          OR COALESCE(mq.impurities, 0) > 5
       ORDER BY COALESCE(mq.sample_date, mq.created_at) DESC NULLS LAST
       LIMIT 20
    `);

    return rows.map((row) => {
      const grade = asNumber(row.grade, 100);
      const moisture = asNumber(row.moisture);
      const impurities = asNumber(row.impurities);
      const critical =
        clean(row.status).toLowerCase().includes("fail") ||
        grade < 50 ||
        moisture > 20 ||
        impurities > 10;
      return {
        id: `quality-${row.id}`,
        type: "environmental",
        severity: critical ? "critical" : "warning",
        title: {
          lo: `ຄຸນນະພາບ ${clean(row.mineral_type) || "ແຮ່ທາດ"} ຕ້ອງກວດສອບ`,
          en: `${clean(row.mineral_type) || "Mineral"} quality needs review`,
        },
        detail: {
          lo: `ສະຖານະ ${clean(row.status) || "N/A"}, grade ${grade}, moisture ${moisture}, impurities ${impurities}`,
          en: `Status ${clean(row.status) || "N/A"}, grade ${grade}, moisture ${moisture}, impurities ${impurities}`,
        },
        date: isoDate(row.sample_date ?? row.created_at),
        read: false,
        resolved: false,
        company: clean(row.company_name) || undefined,
        action: { lo: "ກວດຄຸນນະພາບ", en: "Review quality" },
        source: "mineral_quality",
        sourceId: row.id,
      } satisfies OverviewAlertItem;
    });
  }

  private static async transportVarianceAlerts(): Promise<OverviewAlertItem[]> {
    const rows = await queryRows<{
      id: string;
      company: string | null;
      mineral: string | null;
      plate: string | null;
      declared_weight: string | number;
      actual_weight: string | number;
      origin: string | null;
      destination: string | null;
      created_at: Date | string | null;
    }>(`
      SELECT id, company, mineral, plate, declared_weight, actual_weight,
             origin, destination, created_at
        FROM transport_manifests
       WHERE declared_weight IS NOT NULL
         AND actual_weight IS NOT NULL
         AND COALESCE(declared_weight, 0) > 0
         AND ABS(COALESCE(actual_weight, 0) - COALESCE(declared_weight, 0))
             / NULLIF(COALESCE(declared_weight, 0), 0) >= 0.03
       ORDER BY created_at DESC NULLS LAST
       LIMIT 20
    `);

    return rows.map((row) => {
      const declared = asNumber(row.declared_weight);
      const actual = asNumber(row.actual_weight);
      const diffPct =
        declared > 0 ? (Math.abs(actual - declared) / declared) * 100 : 0;
      return {
        id: `manifest-variance-${row.id}`,
        type: "transport",
        severity: diffPct >= 10 ? "critical" : "warning",
        title: {
          lo: `ນ້ຳໜັກຂົນສົ່ງແຕກຕ່າງ ${diffPct.toFixed(1)}%`,
          en: `Transport weight variance ${diffPct.toFixed(1)}%`,
        },
        detail: {
          lo: `Manifest ${row.id}: ແຈ້ງ ${declared.toLocaleString()} ທຽບກັບຊັ່ງຈິງ ${actual.toLocaleString()}`,
          en: `Manifest ${row.id}: declared ${declared.toLocaleString()} vs actual ${actual.toLocaleString()}`,
        },
        date: isoDate(row.created_at),
        read: false,
        resolved: false,
        company: clean(row.company) || undefined,
        location:
          clean(row.destination) || clean(row.origin)
            ? `${clean(row.origin)}${clean(row.destination) ? ` → ${clean(row.destination)}` : ""}`
            : undefined,
        action: { lo: "ກວດສອບ Manifest", en: "Review manifest" },
        source: "transport_manifests",
        sourceId: row.id,
      } satisfies OverviewAlertItem;
    });
  }

  private static async expiredTransportPermitAlerts(
    now: Date,
  ): Promise<OverviewAlertItem[]> {
    const rows = await queryRows<{
      id: number;
      permit_no: string;
      company_name: string | null;
      mineral_type: string | null;
      plate: string | null;
      status: string | null;
      expires_at: Date | string | null;
    }>(`
      SELECT id, permit_no, company_name, mineral_type, plate, status, expires_at
        FROM transport_permits
       WHERE expires_at IS NOT NULL
         AND expires_at < NOW()
         AND LOWER(COALESCE(status, '')) NOT IN ('exported', 'cancelled', 'closed', 'expired')
       ORDER BY expires_at DESC
       LIMIT 20
    `);

    return rows.map((row) => {
      const expiry = parseDate(row.expires_at) ?? now;
      const overdue = Math.max(0, Math.abs(daysBetween(now, expiry)));
      return {
        id: `transport-permit-expired-${row.id}`,
        type: "transport",
        severity: overdue >= 7 ? "critical" : "warning",
        title: {
          lo: `ໃບຂົນສົ່ງ ${clean(row.permit_no)} ໝົດອາຍຸ`,
          en: `Transport permit ${clean(row.permit_no)} expired`,
        },
        detail: {
          lo: `ໝົດອາຍຸ ${isoDate(row.expires_at)} ແລະຍັງຢູ່ສະຖານະ ${clean(row.status) || "N/A"}`,
          en: `Expired ${isoDate(row.expires_at)} and is still in status ${clean(row.status) || "N/A"}`,
        },
        date: new Date().toISOString().slice(0, 10),
        read: false,
        resolved: false,
        company: clean(row.company_name) || undefined,
        action: { lo: "ກວດສອບການຂົນສົ່ງ", en: "Review transport" },
        source: "transport_permits",
        sourceId: row.id,
      } satisfies OverviewAlertItem;
    });
  }
}
