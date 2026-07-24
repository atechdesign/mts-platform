"use client";
/**
 * Read-only "dossier" building blocks for the company-portal quota-detail
 * page (quota-management/quota-detail). Ported from mts-admin-v3's
 * QuotaFullDetailPage.tsx — the Lao-only subset (the admin version also
 * supports an English toggle; the portal is Lao-only, so `t()` isn't
 * needed here).
 */
import type { ReactNode } from "react";

export const fmt = (n: number | string | null | undefined) => {
  const x = Number(String(n).replace(/,/g, ""));
  return Number.isFinite(x) && x !== 0
    ? x.toLocaleString("en-US", { maximumFractionDigits: 2 })
    : "—";
};

const NUMERIC_MINERAL_SPEC_KEYS = new Set([
  "estimatedOreVolume",
  "estimatedWasteVolume",
  "waterUsedProcessing",
  "waterReusedAfterTreatment",
  "wastewaterDischarged",
  "tailingsVolume",
  "estimatedExcavationArea",
  "estimatedRehabilitationArea",
]);

export function formatMineralSpecValue(
  key: string,
  value: number | string | null | undefined,
) {
  if (value === null || value === undefined || value === "") return "—";
  if (NUMERIC_MINERAL_SPEC_KEYS.has(key)) {
    return fmt(value);
  }
  return String(value) || "—";
}

/* ─── FormSection card ─────────────────────────────────────────────── */

type SectionTone =
  | "indigo"
  | "emerald"
  | "amber"
  | "violet"
  | "cyan"
  | "sky"
  | "rose"
  | "slate";

const SECTION_TONES: Record<
  SectionTone,
  { bg: string; border: string; icon: string }
> = {
  indigo: { bg: "bg-[#eef2ff]", border: "border-[#deddff]", icon: "text-[#4f46e5]" },
  emerald: { bg: "bg-[#ecfdf5]", border: "border-[#a7f3d0]", icon: "text-[#059669]" },
  amber: { bg: "bg-[#fffbeb]", border: "border-[#fde68a]", icon: "text-[#d97706]" },
  violet: { bg: "bg-[#f5f3ff]", border: "border-[#ddd6fe]", icon: "text-[#7c3aed]" },
  cyan: { bg: "bg-[#ecfeff]", border: "border-[#a5f3fc]", icon: "text-[#0891b2]" },
  sky: { bg: "bg-[#eff6ff]", border: "border-[#bfdbfe]", icon: "text-[#2563eb]" },
  rose: { bg: "bg-[#fff1f2]", border: "border-[#fecdd3]", icon: "text-[#e11d48]" },
  slate: { bg: "bg-[#f1f5f9]", border: "border-[#cbd5e1]", icon: "text-[#475569]" },
};

export function FormSection({
  id,
  icon: Icon,
  title,
  subtitle,
  tone = "indigo",
  children,
}: {
  id?: string;
  icon: any;
  title: string;
  subtitle?: string;
  tone?: SectionTone;
  children: ReactNode;
}) {
  const palette = SECTION_TONES[tone];
  return (
    <section
      id={id}
      className={`scroll-mt-[80px] bg-white rounded-2xl border ${palette.border} p-5 sm:p-6`}
    >
      <header className="flex items-start gap-3 mb-4">
        <div
          className={`size-9 rounded-xl ${palette.bg} flex items-center justify-center shrink-0`}
        >
          <Icon className={`size-5 ${palette.icon}`} />
        </div>
        <div className="flex-1 min-w-0">
          <h2 className="text-sm font-semibold text-[#1e293b]">{title}</h2>
          {subtitle && (
            <p className="text-[11px] text-[#94a3b8] mt-0.5">{subtitle}</p>
          )}
        </div>
      </header>
      {children}
    </section>
  );
}

/* ─── Read-only field ──────────────────────────────────────────────── */

export function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const isEmpty = children === "—" || children === "" || children == null;
  return (
    <div>
      <p className="text-xs font-semibold text-[#64748b] mb-1">{label}</p>
      <div
        className={`min-h-[40px] w-full px-3 py-2 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] text-sm tabular-nums ${
          isEmpty ? "text-[#cbd5e1]" : "text-[#1e293b]"
        }`}
      >
        {children}
      </div>
    </div>
  );
}

export function EmptyHint({ text }: { text: string }) {
  return (
    <div className="rounded-xl border border-dashed border-[#e2e8f0] bg-[#f8fafc] py-8 text-center text-xs text-[#94a3b8]">
      {text}
    </div>
  );
}

/* ─── PlanMatrix (read-only) ───────────────────────────────────────── */

const CCY_SHORT: Record<string, string> = {
  LAK: "ກີບ",
  THB: "ບາດ",
  USD: "USD",
  CNY: "ຢວນ",
};

interface PlanShape {
  currency?: string;
  periods?: string[];
  rows?: Array<{
    mineral?: string;
    unit?: string;
    party?: string;
    grade?: string;
    total?: { qty?: number; val?: number };
    byPeriod?: Array<{ period?: string; qty?: string; val?: string }>;
  }>;
}

export function PlanMatrix({
  plan,
  partyLabel,
}: {
  plan: PlanShape | null;
  partyLabel?: string;
}) {
  if (!plan || !Array.isArray(plan.rows) || plan.rows.length === 0) {
    return <EmptyHint text="ບໍ່ມີຂໍ້ມູນແຜນ" />;
  }
  const periods = plan.periods || [];
  const ccyLabel = CCY_SHORT[plan.currency || "LAK"] || plan.currency || "";
  const showParty = !!partyLabel;
  return (
    <div className="overflow-x-auto rounded-xl border border-[#e2e8f0]">
      <table className="border-collapse text-xs min-w-max w-full">
        <thead>
          <tr className="bg-[#fafbfd]">
            <th
              rowSpan={2}
              className="sticky left-0 z-10 bg-[#fafbfd] px-3 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b] text-left min-w-[160px]"
            >
              ຊະນິດແຮ່
            </th>
            <th
              rowSpan={2}
              className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]"
            >
              ໜ່ວຍ
            </th>
            {showParty && (
              <th
                rowSpan={2}
                className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]"
              >
                {partyLabel}
              </th>
            )}
            <th
              rowSpan={2}
              className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]"
            >
              ຄຸນນະພາບ
            </th>
            <th
              colSpan={2}
              className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold bg-[#eef2ff] text-[#4f46e5]"
            >
              ລວມ
            </th>
            {periods.map((p, i) => (
              <th
                key={`${p}-${i}`}
                colSpan={2}
                className="px-2 py-2 border-b border-r border-[#eef0f5] font-semibold text-[#1e293b]"
              >
                {p}
              </th>
            ))}
          </tr>
          <tr className="bg-[#fafbfd] text-[11px] text-[#64748b]">
            <th className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium bg-[#eef2ff]">
              ຈຳນວນ
            </th>
            <th className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium bg-[#eef2ff]">
              ມູນຄ່າ ({ccyLabel})
            </th>
            {periods.flatMap((p, i) => [
              <th
                key={`qty-${p}-${i}`}
                className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium"
              >
                ຈຳນວນ
              </th>,
              <th
                key={`val-${p}-${i}`}
                className="px-2 py-1.5 border-b border-r border-[#eef0f5] font-medium"
              >
                ມູນຄ່າ ({ccyLabel})
              </th>,
            ])}
          </tr>
        </thead>
        <tbody>
          {plan.rows.map((row, i) => {
            const byPeriod = Array.isArray(row.byPeriod) ? row.byPeriod : [];
            return (
              <tr key={i} className={i % 2 === 1 ? "bg-[#f8fafc]/50" : ""}>
                <td className="sticky left-0 bg-inherit px-3 py-2 border-b border-r border-[#eef0f5] text-[#1e293b] font-medium">
                  {row.mineral || "—"}
                </td>
                <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-[#1e293b]">
                  {row.unit || "—"}
                </td>
                {showParty && (
                  <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-[#1e293b]">
                    {row.party || "—"}
                  </td>
                )}
                <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-[#1e293b]">
                  {row.grade || "—"}
                </td>
                <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-right tabular-nums font-semibold text-[#4f46e5] bg-[#eef2ff]/40">
                  {fmt(Number(row.total?.qty) || 0)}
                </td>
                <td className="px-2 py-2 border-b border-r border-[#eef0f5] text-right tabular-nums font-semibold text-[#4f46e5] bg-[#eef2ff]/40">
                  {fmt(Number(row.total?.val) || 0)}
                </td>
                {periods.flatMap((_p, pi) => {
                  const cell = byPeriod[pi] || { qty: "", val: "" };
                  return [
                    <td
                      key={`cqty-${i}-${pi}`}
                      className="px-2 py-2 border-b border-r border-[#eef0f5] text-right tabular-nums text-[#1e293b]"
                    >
                      {cell.qty ? fmt(Number(cell.qty)) : "—"}
                    </td>,
                    <td
                      key={`cval-${i}-${pi}`}
                      className="px-2 py-2 border-b border-r border-[#eef0f5] text-right tabular-nums text-[#1e293b]"
                    >
                      {cell.val ? fmt(Number(cell.val)) : "—"}
                    </td>,
                  ];
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ─── Obligations table (read-only) ────────────────────────────────── */

const OBLIGATION_ROWS: { key: string; lo: string }[] = [
  { key: "landRent", lo: "ຄ່າເຊົ່າທີ່ດິນ" },
  { key: "royalty", lo: "ຄ່າຊັບພະຍາກອນ" },
  { key: "vat", lo: "ອາກອນມູນຄ່າເພີ່ມ" },
  { key: "corpTax", lo: "ອາກອນກຳໄລນິຕິບຸກຄົນ" },
  { key: "personTax", lo: "ອາກອນລາຍໄດ້ຈາກເງິນເດືອນ" },
  { key: "dividend", lo: "ເງິນປັນຜົນ" },
  { key: "dividendTax", lo: "ອາກອນເງິນປັນຜົນ" },
  { key: "profitTax", lo: "ອາກອນກຳໄລ" },
  { key: "vatExploit", lo: "ຄ່າອາກອນມູນຄ່າເພີ່ມຂອງຂຸດຄົ້ນ" },
  { key: "transportTax", lo: "ອາກອນຂົນສົ່ງ" },
  { key: "exportDuty", lo: "ພາສີສົ່ງອອກ" },
  { key: "contractTax", lo: "ອັນຕະໂມງເໝົາ" },
  { key: "other", lo: "ການໃຊ້ຈ່າຍອື່ນໆ" },
  { key: "trainingFund", lo: "ກອງທຶນຝຶກອົບຮົມ" },
  { key: "pmFund", lo: "ກອງທຶນຄຸ້ມຄອງໂຄງການ" },
  { key: "socialFund", lo: "ກອງທຶນພັດທະນາສັງຄົມ" },
  { key: "envFund", lo: "ກອງທຶນປົກປັກຮັກສາສິ່ງແວດລ້ອມ" },
  { key: "communityFund", lo: "ກອງທຶນພັດທະນາຊຸມຊົນ" },
];

export function ObligationsTable({
  obligations,
}: {
  obligations: Record<
    string,
    { amount?: string; currency?: string; rateToLak?: number }
  >;
}) {
  const hasAny = OBLIGATION_ROWS.some((o) => obligations?.[o.key]?.amount);
  if (!hasAny) {
    return <EmptyHint text="ບໍ່ມີຂໍ້ມູນພັນທະ" />;
  }
  let grandTotal = 0;
  return (
    <div className="overflow-x-auto rounded-xl border border-[#e2e8f0]">
      <table className="w-full text-xs">
        <thead className="bg-[#f8fafc]">
          <tr>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium">
              ປະເພດພັນທະ
            </th>
            <th className="text-right py-2 px-3 text-[#64748b] font-medium">
              ຈຳນວນເງິນ
            </th>
            <th className="text-left py-2 px-3 text-[#64748b] font-medium w-[100px]">
              ສະກຸນເງິນ
            </th>
            <th className="text-right py-2 px-3 text-[#64748b] font-medium">
              ເທົ່າກັບ (LAK)
            </th>
          </tr>
        </thead>
        <tbody>
          {OBLIGATION_ROWS.map((o, i) => {
            const cell = obligations?.[o.key];
            const amount = Number(cell?.amount || 0);
            const rate = Number(cell?.rateToLak || 1);
            const lakEq = amount * rate;
            grandTotal += lakEq;
            return (
              <tr
                key={o.key}
                className={`border-t border-[#f1f5f9] ${i % 2 === 1 ? "bg-[#f8fafc]/50" : ""}`}
              >
                <td className="py-1.5 px-3 text-[#1e293b]">{o.lo}</td>
                <td className="py-1.5 px-3 text-right tabular-nums text-[#1e293b]">
                  {cell?.amount ? fmt(amount) : "—"}
                </td>
                <td className="py-1.5 px-3 text-[#475569]">
                  {cell?.currency || "—"}
                </td>
                <td className="py-1.5 px-3 text-right tabular-nums text-[10px] text-[#64748b]">
                  {cell?.amount && lakEq > 0 ? (
                    <>
                      ≈{" "}
                      <span className="font-semibold text-[#4f46e5]">
                        {lakEq.toLocaleString("en-US", {
                          maximumFractionDigits: 0,
                        })}
                      </span>{" "}
                      LAK
                    </>
                  ) : (
                    <span className="text-[#cbd5e1]">—</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr className="border-t-2 border-[#e2e8f0] bg-[#f8fafc] font-semibold">
            <td className="py-2 px-3" colSpan={3}>
              ລວມທັງໝົດ (LAK)
            </td>
            <td className="py-2 px-3 text-right tabular-nums text-[#4f46e5]">
              {grandTotal.toLocaleString("en-US", { maximumFractionDigits: 0 })}{" "}
              LAK
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/* ─── Workforce + Salary cards (read-only) ─────────────────────────── */

const STAFF_ROWS = [
  { key: "management", lo: "ພະນັກງານຄຸ້ມຄອງ ແລະ ບໍລິຫານ" },
  { key: "technical", lo: "ພະນັກງານວິຊາການ" },
  { key: "workers", lo: "ກຳມະກອນ" },
  { key: "daily", lo: "ກຳມະກອນລາຍວັນ" },
];

export function WorkforceCards({
  staff,
  salary,
}: {
  staff: Record<string, Record<string, string>>;
  salary: Record<string, Record<string, string>>;
}) {
  const hasAny = STAFF_ROWS.some((r) => {
    const s = staff?.[r.key];
    const sal = salary?.[r.key];
    return (
      Object.values(s || {}).some((v) => v && String(v).trim()) ||
      Object.values(sal || {}).some(
        (v) => v && String(v).trim() && !String(v).includes("LAK"),
      )
    );
  });
  if (!hasAny) {
    return <EmptyHint text="ບໍ່ມີຂໍ້ມູນແຮງງານ" />;
  }
  return (
    <div className="space-y-5">
      {STAFF_ROWS.map((r, idx) => {
        const s = staff?.[r.key] || {};
        const sal = salary?.[r.key] || {};
        const fmtSalary = (amtKey: string, ccyKey: string) => {
          const a = sal[amtKey];
          const c = sal[ccyKey] || "LAK";
          return a ? `${fmt(Number(a))} ${c}` : "—";
        };
        return (
          <div
            key={r.key}
            className="rounded-2xl border border-[#e2e8f0] bg-[#fafbfd]/40 p-4 sm:p-5"
          >
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[#4f46e5] font-bold text-sm tabular-nums">
                {idx + 1}.
              </span>
              <h3 className="text-sm font-semibold text-[#1e293b]">{r.lo}</h3>
            </div>

            <div className="bg-white rounded-xl border border-[#e2e8f0] p-4 mb-3">
              <p className="text-xs font-semibold text-[#1e293b] mb-2">
                ຄົນລາວ
              </p>
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] text-[#64748b] mb-1.5">
                    ຄົນລາວ (ນະຄອນເມືອງ ທີ່ແຂວງທີ່ໂຄງການຕັ້ງຢູ່)
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="ຈຳນວນຜູ້ຍິງ">{s.laoLocalF || "—"}</Field>
                    <Field label="ຈຳນວນຜູ້ຊາຍ">{s.laoLocalM || "—"}</Field>
                  </div>
                </div>
                <div>
                  <p className="text-[11px] text-[#64748b] mb-1.5">
                    ຄົນລາວ (ນະຄອນເມືອງ ທີ່ແຂວງອື່ນ)
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="ຈຳນວນຜູ້ຍິງ">{s.laoOtherF || "—"}</Field>
                    <Field label="ຈຳນວນຜູ້ຊາຍ">{s.laoOtherM || "—"}</Field>
                  </div>
                </div>
                <div>
                  <p className="text-[11px] text-[#64748b] mb-1.5">
                    ການຈ່າຍເງິນເດືອນ
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="ເງິນເດືອນຕ່ຳສຸດ">
                      {fmtSalary("laoMin", "laoMinCcy")}
                    </Field>
                    <Field label="ເງິນເດືອນສູງສຸດ">
                      {fmtSalary("laoMax", "laoMaxCcy")}
                    </Field>
                    <Field label="ເງິນເດືອນສະເລ່ຍ">
                      {fmtSalary("laoAvg", "laoAvgCcy")}
                    </Field>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-[#e2e8f0] p-4">
              <p className="text-xs font-semibold text-[#1e293b] mb-2">
                ຄົນຕ່າງປະເທດ
              </p>
              <div className="space-y-3">
                <div>
                  <p className="text-[11px] text-[#64748b] mb-1.5">
                    ຈຳນວນຄົນຕ່າງປະເທດ
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="ຈຳນວນຜູ້ຊາຍ">{s.expatM || "—"}</Field>
                    <Field label="ຈຳນວນຜູ້ຍິງ">{s.expatF || "—"}</Field>
                  </div>
                </div>
                <div>
                  <p className="text-[11px] text-[#64748b] mb-1.5">
                    ການຈ່າຍເງິນເດືອນ
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Field label="ເງິນເດືອນຕ່ຳສຸດ">
                      {fmtSalary("expatMin", "expatMinCcy")}
                    </Field>
                    <Field label="ເງິນເດືອນສູງສຸດ">
                      {fmtSalary("expatMax", "expatMaxCcy")}
                    </Field>
                    <Field label="ເງິນເດືອນສະເລ່ຍ">
                      {fmtSalary("expatAvg", "expatAvgCcy")}
                    </Field>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
