/**
 * AnnualQuotaLetter
 * -----------------
 * Print-ready preview of ໜັງສືອະນຸມັດແຜນໂຄຕ້າການຈຳໜ່າຍແຮ່ທາດປະຈຳປີ —
 * the ministry letter that approves a company's annual mineral quota
 * plan (ແຜນໂຄຕ້າປະຈຳປີ).
 *
 * Modelled 1:1 on SalesDeclarationLetter so the two documents read as a
 * matched pair: same Lao emblem letterhead, ministry / department block,
 * doc-no + date, subject, references, a details table, and a signature
 * block. Uses inline styles so it survives html2canvas / PDF capture
 * without depending on Tailwind classes that may purge at build time.
 *
 * Data is pre-computed by the caller (QuotaFullDetailPage) from the
 * annualPlan blob and passed in as a flat record — this component is
 * purely presentational.
 */
// Portal (Next.js) serves static images from /public as plain string
// paths — unlike Vite's webpack alias import used in admin, which
// resolves to a StaticImageData OBJECT under Next.js and breaks a
// plain <img src>.
const laoEmblemPath = "/emblem/laos-emblem.webp";

export interface AnnualQuotaLetterRow {
  mineral?: string | null;
  unit?: string | null;
  grade?: string | null;
  domesticQty?: number | null;
  exportQty?: number | null;
  totalQty?: number | null;
  totalValue?: number | null;
}

export interface AnnualQuotaLetterRecord {
  docNumber?: string | null;
  issueDate?: string | null;
  companyName?: string | null;
  companyTin?: string | null;
  projectName?: string | null;
  location?: string | null;
  year?: string | number | null;
  budgetTotal?: number | string | null;
  currency?: string | null;
  annualPlan?: unknown;
  rows?: AnnualQuotaLetterRow[];
  totalDomesticQty?: number | null;
  totalExportQty?: number | null;
  totalQty?: number | null;
  totalValue?: number | null;
}

export type AnnualQuotaPreviewPage =
  | "main"
  | "appendixProject"
  | "appendixPlan"
  | "appendixCompliance";

interface Props {
  record: AnnualQuotaLetterRecord;
  /** When true, applies a fixed A4-ish width so the preview reads as a page. */
  fitPage?: boolean;
  previewPage?: AnnualQuotaPreviewPage;
}

const fmtNum = (v: number | string | null | undefined) =>
  v == null || v === ""
    ? "—"
    : Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 });

const fmtDate = (iso: string | null | undefined) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return iso;
  return d.toLocaleDateString("lo-LA", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
};

/** Prefix "ບໍລິສັດ" only when the name doesn't already carry it. */
const companyLabel = (n: string | null | undefined) => {
  const s = String(n ?? "").trim();
  if (!s) return "—";
  return s.startsWith("ບໍລິສັດ") ? s : `ບໍລິສັດ ${s}`;
};

const asRecord = (value: unknown): Record<string, any> =>
  value && typeof value === "object" ? (value as Record<string, any>) : {};

const displayValue = (value: unknown) => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") return fmtNum(value);
  // The annualPlan blob (quota_sales.remark) stores numeric fields as
  // strings ("60000"), so format numeric strings too — otherwise they
  // render without thousand separators. Non-numeric strings (currency
  // codes, grades) fall through untouched.
  if (typeof value === "string") {
    const n = Number(value.replace(/,/g, ""));
    if (value.trim() !== "" && Number.isFinite(n)) return fmtNum(n);
  }
  return String(value);
};

const CCY_SHORT: Record<string, string> = {
  LAK: "ກີບ",
  THB: "ບາດ",
  USD: "USD",
  CNY: "ຢວນ",
};

const appendixTitleStyle: React.CSSProperties = {
  marginTop: 22,
  paddingTop: 12,
  borderTop: "2px solid #1e293b",
  fontWeight: 700,
  fontSize: 12,
  color: "#111827",
};

const appendixSubTitleStyle: React.CSSProperties = {
  marginTop: 12,
  marginBottom: 6,
  fontWeight: 700,
  fontSize: 11,
  color: "#1e293b",
};

const appendixTh: React.CSSProperties = {
  background: "#f8fafc",
  padding: "6px 7px",
  border: "1px solid #cbd5e1",
  fontWeight: 700,
  fontSize: 9.5,
  color: "#1e293b",
  textAlign: "center",
};

const appendixTd: React.CSSProperties = {
  padding: "5px 7px",
  border: "1px solid #cbd5e1",
  fontSize: 9.5,
  color: "#111827",
  verticalAlign: "top",
};

const appendixTdNum: React.CSSProperties = {
  ...appendixTd,
  textAlign: "right",
};

function renderFieldGridAppendix(
  title: string,
  fields: Array<{ label: string; value: unknown }>,
) {
  const rows: Array<Array<{ label: string; value: unknown }>> = [];
  for (let i = 0; i < fields.length; i += 2) {
    rows.push(fields.slice(i, i + 2));
  }
  return (
    <div>
      <p style={appendixSubTitleStyle}>{title}</p>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((field) => (
                <td key={field.label} style={{ ...appendixTd, width: "50%" }}>
                  <span style={{ color: "#64748b", fontWeight: 700 }}>
                    {field.label}:{" "}
                  </span>
                  {displayValue(field.value)}
                </td>
              ))}
              {row.length === 1 && <td style={appendixTd}>—</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function renderBudgetAppendix(budget: Record<string, any>) {
  const quarters = Array.isArray(budget.q) ? budget.q : [];
  return (
    <div>
      {renderFieldGridAppendix("ພາກທີ 2: ແຜນງົບປະມານ", [
        { label: "ງົບປະມານທັງໝົດ (LAK)", value: budget.total },
      ])}
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 6 }}>
        <thead>
          <tr>
            <th style={appendixTh}>#</th>
            <th style={appendixTh}>ງວດ</th>
            <th style={appendixTh}>ງົບປະມານ (LAK)</th>
          </tr>
        </thead>
        <tbody>
          {quarters.length === 0 ? (
            <tr>
              <td style={{ ...appendixTd, textAlign: "center" }} colSpan={3}>
                ບໍ່ມີຂໍ້ມູນງົບປະມານ
              </td>
            </tr>
          ) : (
            quarters.map((amount, index) => (
              <tr key={index}>
                <td style={{ ...appendixTd, textAlign: "center" }}>
                  {index + 1}
                </td>
                <td style={appendixTd}>ງວດ {index + 1}</td>
                <td style={appendixTdNum}>{displayValue(amount)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

function renderPlanMatrixAppendix(
  title: string,
  plan: Record<string, any>,
  partyLabel?: string,
) {
  const rows = Array.isArray(plan.rows) ? plan.rows : [];
  const periods = Array.isArray(plan.periods) ? plan.periods : [];
  const currency = CCY_SHORT[plan.currency || "LAK"] || plan.currency || "LAK";
  const showParty = Boolean(partyLabel);
  return (
    <div>
      <p style={appendixSubTitleStyle}>{title}</p>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={appendixTh}>ຊະນິດແຮ່</th>
            <th style={appendixTh}>ໜ່ວຍ</th>
            {showParty && <th style={appendixTh}>{partyLabel}</th>}
            <th style={appendixTh}>ຄຸນນະພາບ</th>
            <th style={appendixTh}>ລວມ ຈຳນວນ</th>
            <th style={appendixTh}>ລວມ ມູນຄ່າ ({currency})</th>
            {periods.map((period, index) => (
              <th key={`${period}-${index}`} style={appendixTh}>
                {period}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                style={{ ...appendixTd, textAlign: "center" }}
                colSpan={6 + periods.length + (showParty ? 1 : 0)}
              >
                ບໍ່ມີຂໍ້ມູນແຜນ
              </td>
            </tr>
          ) : (
            rows.map((row: any, index: number) => {
              const byPeriod = Array.isArray(row.byPeriod)
                ? row.byPeriod
                : [];
              return (
                <tr key={index}>
                  <td style={appendixTd}>{row.mineral || "—"}</td>
                  <td style={appendixTd}>{row.unit || "—"}</td>
                  {showParty && <td style={appendixTd}>{row.party || "—"}</td>}
                  <td style={appendixTd}>{row.grade || "—"}</td>
                  <td style={appendixTdNum}>{displayValue(row.total?.qty)}</td>
                  <td style={appendixTdNum}>{displayValue(row.total?.val)}</td>
                  {periods.map((_period, periodIndex) => {
                    const cell = byPeriod[periodIndex] || {};
                    return (
                      <td key={periodIndex} style={appendixTd}>
                        <span style={{ fontWeight: 700 }}>ຈຳນວນ:</span>{" "}
                        {displayValue(cell.qty)}
                        <br />
                        <span style={{ fontWeight: 700 }}>ມູນຄ່າ:</span>{" "}
                        {displayValue(cell.val)}
                      </td>
                    );
                  })}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

const OBLIGATION_ROWS = [
  { key: "landRent", label: "ຄ່າເຊົ່າທີ່ດິນ" },
  { key: "royalty", label: "ຄ່າຊັບພະຍາກອນ" },
  { key: "vat", label: "ອາກອນມູນຄ່າເພີ່ມ" },
  { key: "corpTax", label: "ອາກອນກຳໄລນິຕິບຸກຄົນ" },
  { key: "personTax", label: "ອາກອນລາຍໄດ້ຈາກເງິນເດືອນ" },
  { key: "dividend", label: "ເງິນປັນຜົນ" },
  { key: "dividendTax", label: "ອາກອນເງິນປັນຜົນ" },
  { key: "profitTax", label: "ອາກອນກຳໄລ" },
  { key: "vatExploit", label: "ຄ່າອາກອນມູນຄ່າເພີ່ມຂອງຂຸດຄົ້ນ" },
  { key: "transportTax", label: "ອາກອນຂົນສົ່ງ" },
  { key: "exportDuty", label: "ພາສີສົ່ງອອກ" },
  { key: "contractTax", label: "ອັນຕະໂມງເໝົາ" },
  { key: "other", label: "ການໃຊ້ຈ່າຍອື່ນໆ" },
  { key: "trainingFund", label: "ກອງທຶນຝຶກອົບຮົມ" },
  { key: "pmFund", label: "ກອງທຶນຄຸ້ມຄອງໂຄງການ" },
  { key: "socialFund", label: "ກອງທຶນພັດທະນາສັງຄົມ" },
  { key: "envFund", label: "ກອງທຶນປົກປັກຮັກສາສິ່ງແວດລ້ອມ" },
  { key: "communityFund", label: "ກອງທຶນພັດທະນາຊຸມຊົນ" },
];

function renderObligationsAppendix(obligationsValue: unknown) {
  const obligations = asRecord(obligationsValue);
  return (
    <div>
      <p style={appendixSubTitleStyle}>
        ພາກທີ 7: ແຜນປະຕິບັດພັນທະຕໍ່ລັດ
      </p>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={appendixTh}>ປະເພດພັນທະ</th>
            <th style={appendixTh}>ຈຳນວນເງິນ</th>
            <th style={appendixTh}>ສະກຸນເງິນ</th>
            <th style={appendixTh}>ເທົ່າກັບ (LAK)</th>
          </tr>
        </thead>
        <tbody>
          {OBLIGATION_ROWS.map((row) => {
            const cell = asRecord(obligations[row.key]);
            const amount = Number(cell.amount || 0);
            const rate = Number(cell.rateToLak || 1);
            const lakEquivalent = amount * rate;
            return (
              <tr key={row.key}>
                <td style={appendixTd}>{row.label}</td>
                <td style={appendixTdNum}>{displayValue(cell.amount)}</td>
                <td style={appendixTd}>{displayValue(cell.currency)}</td>
                <td style={appendixTdNum}>
                  {amount > 0 ? `${fmtNum(lakEquivalent)} LAK` : "—"}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const STAFF_ROWS = [
  { key: "management", label: "ພະນັກງານຄຸ້ມຄອງ ແລະ ບໍລິຫານ" },
  { key: "technical", label: "ພະນັກງານວິຊາການ" },
  { key: "workers", label: "ກຳມະກອນ" },
  { key: "daily", label: "ກຳມະກອນລາຍວັນ" },
];

function renderWorkforceAppendix(staffValue: unknown, salaryValue: unknown) {
  const staff = asRecord(staffValue);
  const salary = asRecord(salaryValue);
  const fmtSalary = (salaryRow: Record<string, any>, key: string) => {
    const amount = salaryRow[key];
    const currency = salaryRow[`${key}Ccy`] || "LAK";
    return amount ? `${fmtNum(amount)} ${currency}` : "—";
  };
  return (
    <div>
      <p style={appendixSubTitleStyle}>
        ພາກທີ 8: ແຜນການໃຊ້ແຮງງານ ແລະ ການໃຊ້ຈ່າຍຄ່າແຮງງານ
      </p>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={appendixTh}>ປະເພດ</th>
            <th style={appendixTh}>ລາວ ຍິງ/ຊາຍ</th>
            <th style={appendixTh}>ລາວ ແຂວງອື່ນ ຍິງ/ຊາຍ</th>
            <th style={appendixTh}>ຕ່າງປະເທດ ຍິງ/ຊາຍ</th>
            <th style={appendixTh}>ເງິນເດືອນ ຕ່ຳ/ສູງ/ສະເລ່ຍ</th>
          </tr>
        </thead>
        <tbody>
          {STAFF_ROWS.map((row) => {
            const count = asRecord(staff[row.key]);
            const salaryRow = asRecord(salary[row.key]);
            return (
              <tr key={row.key}>
                <td style={appendixTd}>{row.label}</td>
                <td style={appendixTd}>
                  {displayValue(count.laoLocalF)} /{" "}
                  {displayValue(count.laoLocalM)}
                </td>
                <td style={appendixTd}>
                  {displayValue(count.laoOtherF)} /{" "}
                  {displayValue(count.laoOtherM)}
                </td>
                <td style={appendixTd}>
                  {displayValue(count.expatF)} / {displayValue(count.expatM)}
                </td>
                <td style={appendixTd}>
                  {fmtSalary(salaryRow, "laoMin")} /{" "}
                  {fmtSalary(salaryRow, "laoMax")} /{" "}
                  {fmtSalary(salaryRow, "laoAvg")}
                  <br />
                  ຕ່າງປະເທດ: {fmtSalary(salaryRow, "expatMin")} /{" "}
                  {fmtSalary(salaryRow, "expatMax")} /{" "}
                  {fmtSalary(salaryRow, "expatAvg")}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function renderTextBlockAppendix(title: string, fields: Array<{ label: string; value: unknown }>) {
  return (
    <div>
      <p style={appendixSubTitleStyle}>{title}</p>
      {fields.map((field) => (
        <div
          key={field.label}
          style={{
            border: "1px solid #cbd5e1",
            padding: "7px 8px",
            marginTop: 5,
            fontSize: 9.5,
          }}
        >
          <span style={{ color: "#64748b", fontWeight: 700 }}>
            {field.label}:{" "}
          </span>
          {displayValue(field.value)}
        </div>
      ))}
    </div>
  );
}

function renderAnnualPlanAppendix(
  annualPlanValue: unknown,
  previewPage?: AnnualQuotaPreviewPage,
) {
  const annualPlan = asRecord(annualPlanValue);
  if (Object.keys(annualPlan).length === 0) return null;

  const project = asRecord(annualPlan.project);
  const budget = asRecord(annualPlan.budget);
  const sales = asRecord(annualPlan.sales);
  const showProject = !previewPage || previewPage === "appendixProject";
  const showPlan = !previewPage || previewPage === "appendixPlan";
  const showCompliance = !previewPage || previewPage === "appendixCompliance";
  return (
    <div className={previewPage ? undefined : "mts-doc-page-break"}>
      <p style={appendixTitleStyle}>
        ຂໍ້ມູນແນບທ້າຍເອກະສານອະນຸມັດແຜນໂຄຕ້າ
      </p>
      {showProject && (
        <>
          {renderFieldGridAppendix("ພາກທີ 1: ລາຍລະອຽດໂຄງການ", [
            { label: "ບໍລິສັດ", value: project.company },
            { label: "ໂຄງການ", value: project.projectName },
            { label: "ສະຖານທີ່", value: project.location },
            { label: "ເນື້ອທີ່", value: project.area },
            { label: "ປະເພດວິສາຫະກິດ", value: project.enterpriseType },
            { label: "ສ່ວນແບ່ງ (%)", value: project.sharePercent },
            { label: "ປະເທດ", value: project.country },
            { label: "ມູນຄ່າການລົງທຶນ", value: project.investmentCost },
          ])}
          {renderBudgetAppendix(budget)}
          {renderFieldGridAppendix(
            "ພາກທີ 3: ປະເພດບໍ່ແຮ່ ແລະ ການປຸງແຕ່ງ",
            [
              { label: "ຄາດຄະເນບໍລິມາດແຮ່ທີ່ຈະຂຸດຄົ້ນ", value: project.estimatedOreVolume },
              { label: "ຄາດຄະເນປະລິມານດິນເຟືອຍ", value: project.estimatedWasteVolume },
              { label: "ອັດຕາສ່ວນດິນ ແຮ່ ແລະ ດິນເຟືອຍ", value: project.soilOreRatio },
              { label: "ຄຸນນະພາບກ່ອນປຸງແຕ່ງ", value: project.preProcessingQuality },
              { label: "ຄຸນນະພາບຫລັງປຸງແຕ່ງ", value: project.postProcessingQuality },
              { label: "ນໍ້າທີ່ໃຊ້ໃນການປຸງແຕ່ງ", value: project.waterUsedProcessing },
              { label: "ນໍ້າທີ່ໃຊ້ຄືນຫຼັງບໍາບັດ", value: project.waterReusedAfterTreatment },
              { label: "ນໍ້າເສຍທີ່ປ່ອຍອອກ", value: project.wastewaterDischarged },
              { label: "ບໍລິມາດຫາງແຮ່", value: project.tailingsVolume },
              { label: "ເນື້ອທີ່ຂຸດຄົ້ນ", value: project.estimatedExcavationArea },
              { label: "ເນື້ອທີ່ຟື້ນຟູ", value: project.estimatedRehabilitationArea },
            ],
          )}
        </>
      )}
      {showPlan && (
        <>
          {renderPlanMatrixAppendix("ພາກທີ 4: ແຜນການຂຸດຄົ້ນ", asRecord(annualPlan.mining))}
          {renderPlanMatrixAppendix("ພາກທີ 5: ແຜນການຜະລິດ", asRecord(annualPlan.production))}
          {renderPlanMatrixAppendix(
            "ພາກທີ 6: ແຜນການຈຳໜ່າຍ - ຂາຍພາຍໃນ",
            asRecord(sales.domestic),
            "ຈຳໜ່າຍໃຫ້ບໍລິສັດ",
          )}
          {renderPlanMatrixAppendix(
            "ພາກທີ 6: ແຜນການຈຳໜ່າຍ - ສົ່ງອອກ",
            asRecord(sales.export),
            "ສົ່ງອອກໄປປະເທດ",
          )}
        </>
      )}
      {showCompliance && (
        <>
          {renderObligationsAppendix(annualPlan.obligations)}
          {renderWorkforceAppendix(annualPlan.staff, annualPlan.salary)}
          {renderTextBlockAppendix(
            "ພາກທີ 9: ແຜນປົກປັກສິ່ງແວດລ້ອມ ແລະ ສັງຄົມ",
            [
              { label: "ສິ່ງແວດລ້ອມ", value: project.environment },
              { label: "ຄວາມປອດໄພ ແລະ ສຸຂະພາບ", value: project.safety },
              { label: "ແຜນການອື່ນໆ", value: project.otherPlans },
            ],
          )}
        </>
      )}
    </div>
  );
}

export function AnnualQuotaLetter({
  record,
  fitPage = true,
  previewPage,
}: Props) {
  const r = record;
  const rows = Array.isArray(r.rows) ? r.rows : [];
  const ccy = r.currency || "LAK";
  const cellLabel: React.CSSProperties = {
    background: "#f8fafc",
    padding: "8px 10px",
    border: "1px solid #94a3b8",
    fontWeight: 700,
    fontSize: 11,
    width: "32%",
    verticalAlign: "top",
  };
  const cellValue: React.CSSProperties = {
    padding: "8px 10px",
    border: "1px solid #94a3b8",
    fontSize: 11,
    verticalAlign: "top",
    color: "#111827",
  };
  const th: React.CSSProperties = {
    background: "#eef2ff",
    padding: "7px 8px",
    border: "1px solid #94a3b8",
    fontWeight: 700,
    fontSize: 10.5,
    color: "#1e293b",
    textAlign: "center",
  };
  const td: React.CSSProperties = {
    padding: "6px 8px",
    border: "1px solid #94a3b8",
    fontSize: 10.5,
    color: "#111827",
  };
  const tdNum: React.CSSProperties = { ...td, textAlign: "right" };

  return (
    <div
      className="mts-printable-doc font-lao bg-white text-black"
      style={{
        fontFamily:
          "'Phetsarath OT','Noto Sans Lao','Times New Roman',serif",
        // Force a white printable surface independent of the app dark theme
        // (bg-white is remapped to #1a1d2e in dark mode).
        backgroundColor: "#ffffff",
        colorScheme: "light",
        color: "#111",
        padding: "32px 36px",
        margin: "0 auto",
        boxSizing: "border-box",
        width: fitPage ? "190mm" : undefined,
        maxWidth: fitPage ? "190mm" : undefined,
        minHeight: fitPage ? "277mm" : undefined,
        lineHeight: 1.55,
      }}
    >
      {(!previewPage || previewPage === "main") && (
        <>
      {/* ── HEADER ─────────────────────────────────────────────── */}
      <div style={{ textAlign: "center", marginBottom: 8 }}>
        <img
          src={laoEmblemPath}
          alt="ກາໝາຍຊາດລາວ"
          style={{
            width: 60,
            height: 60,
            objectFit: "contain",
            display: "inline-block",
          }}
        />
        <p style={{ fontWeight: 700, fontSize: 12, marginTop: 4 }}>
          ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
        </p>
        <p style={{ fontWeight: 600, fontSize: 11 }}>
          ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ວັດທະນະຖາວອນ
        </p>
        <div
          style={{
            width: 90,
            height: 1,
            background: "#111",
            margin: "8px auto 0",
          }}
        />
      </div>

      {/* ── ORG + DOC NO ──────────────────────────────────────── */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          gap: 24,
          marginTop: 14,
          fontSize: 11,
        }}
      >
        <div style={{ lineHeight: 1.7 }}>
          <p style={{ fontWeight: 700 }}>ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່</p>
          <p style={{ fontWeight: 700 }}>ກົມຄຸ້ມຄອງບໍ່ແຮ່</p>
        </div>
        <div style={{ textAlign: "right", lineHeight: 1.7 }}>
          <p>
            ເລກທີ:{" "}
            <span style={{ fontWeight: 700 }}>{r.docNumber || "—"}</span>
            /ກຄບ
          </p>
          <p>
            ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ:{" "}
            <span style={{ fontWeight: 700 }}>{fmtDate(r.issueDate)}</span>
          </p>
        </div>
      </div>

      {/* ── SUBJECT ──────────────────────────────────────────── */}
      <div style={{ textAlign: "center", marginTop: 18 }}>
        <p
          style={{
            fontWeight: 700,
            fontSize: 14,
            textDecoration: "underline",
          }}
        >
          ໜັງສືອະນຸມັດແຜນໂຄຕ້າການຈຳໜ່າຍແຮ່ທາດ
        </p>
        <p style={{ fontSize: 11, marginTop: 6 }}>
          ແຜນໂຄຕ້າການຜະລິດ ແລະ ຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ ປະຈຳປີ {r.year || "—"}
        </p>
      </div>

      {/* ── RECIPIENT ───────────────────────────────────────── */}
      <div style={{ marginTop: 16, fontSize: 11, lineHeight: 1.8 }}>
        <p>
          <span style={{ fontWeight: 700 }}>ຮຽນ: </span>
          ທ່ານ ຫົວໜ້າພະແນກພະລັງງານ ແລະ ບໍ່ແຮ່ ປະຈຳແຂວງ;
        </p>
        <p>
          ທ່ານ ຜູ້ອຳນວຍການ {companyLabel(r.companyName)};
        </p>
      </div>

      {/* ── REFERENCES (ອີງຕາມ) ────────────────────────────── */}
      <div style={{ marginTop: 14, fontSize: 11, lineHeight: 1.9 }}>
        <p>
          <span style={{ fontWeight: 700 }}>ອີງຕາມ </span>
          ກົດໝາຍວ່າດ້ວຍແຮ່ທາດ (ສະບັບປັບປຸງ) ສະບັບເລກທີ 31/ສພຊ, ລົງວັນທີ 3 ທັນວາ 2017;
        </p>
        <p>
          ອີງຕາມ ແຜນການຜະລິດ ແລະ ຈຳໜ່າຍປະຈຳປີ {r.year || "—"} ຂອງ ໂຄງການ{" "}
          {r.projectName || "—"};
        </p>
        <p style={{ marginTop: 8 }}>
          ກົມຄຸ້ມຄອງບໍ່ແຮ່, ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່ ຕົກລົງອະນຸມັດແຜນໂຄຕ້າ
          ການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດໃຫ້{" "}
          <span style={{ fontWeight: 700 }}>{companyLabel(r.companyName)}</span>{" "}
          {r.companyTin && (
            <span style={{ color: "#475569" }}>(TIN: {r.companyTin})</span>
          )}{" "}
          ຕາມລາຍລະອຽດດັ່ງລຸ່ມນີ້:
        </p>
      </div>

      {/* ── HEADER FACTS (project / location / budget) ──────── */}
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          marginTop: 14,
          fontSize: 11,
        }}
      >
        <tbody>
          <tr>
            <td style={cellLabel}>ໂຄງການ</td>
            <td style={cellValue}>{r.projectName || "—"}</td>
            <td style={cellLabel}>ປະຈຳປີ</td>
            <td style={cellValue}>{r.year || "—"}</td>
          </tr>
          <tr>
            <td style={cellLabel}>ສະຖານທີ່</td>
            <td style={cellValue}>{r.location || "—"}</td>
            <td style={cellLabel}>ງົບປະມານທັງໝົດ</td>
            <td style={cellValue}>
              {fmtNum(r.budgetTotal)} {ccy}
            </td>
          </tr>
        </tbody>
      </table>

      {/* ── QUOTA TABLE (per mineral) ───────────────────────── */}
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          marginTop: 12,
          fontSize: 10.5,
        }}
      >
        <thead>
          <tr>
            <th style={{ ...th, textAlign: "left", width: "26%" }}>
              ຊະນິດແຮ່
            </th>
            <th style={th}>ໜ່ວຍ</th>
            <th style={th}>ຄຸນນະພາບ</th>
            <th style={th}>ຂາຍພາຍໃນ</th>
            <th style={th}>ສົ່ງອອກ</th>
            <th style={th}>ລວມ</th>
            <th style={th}>ມູນຄ່າ ({ccy})</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                style={{ ...td, textAlign: "center", color: "#94a3b8" }}
                colSpan={7}
              >
                ບໍ່ມີຂໍ້ມູນແຜນໂຄຕ້າ
              </td>
            </tr>
          ) : (
            rows.map((row, i) => (
              <tr key={i}>
                <td style={td}>{row.mineral || "—"}</td>
                <td style={{ ...td, textAlign: "center" }}>
                  {row.unit || "—"}
                </td>
                <td style={{ ...td, textAlign: "center" }}>
                  {row.grade || "—"}
                </td>
                <td style={tdNum}>{fmtNum(row.domesticQty)}</td>
                <td style={tdNum}>{fmtNum(row.exportQty)}</td>
                <td style={{ ...tdNum, fontWeight: 700 }}>
                  {fmtNum(row.totalQty)}
                </td>
                <td style={tdNum}>{fmtNum(row.totalValue)}</td>
              </tr>
            ))
          )}
        </tbody>
      {rows.length > 0 && (
        <tfoot>
            <tr style={{ background: "#eef2ff", fontWeight: 700 }}>
              <td style={{ ...td, fontWeight: 700 }} colSpan={3}>
                ລວມທັງໝົດ
              </td>
              <td style={{ ...tdNum, fontWeight: 700 }}>
                {fmtNum(r.totalDomesticQty)}
              </td>
              <td style={{ ...tdNum, fontWeight: 700 }}>
                {fmtNum(r.totalExportQty)}
              </td>
              <td style={{ ...tdNum, fontWeight: 700, color: "#4338ca" }}>
                {fmtNum(r.totalQty)}
              </td>
              <td style={{ ...tdNum, fontWeight: 700 }}>
                {fmtNum(r.totalValue)}
              </td>
            </tr>
          </tfoot>
        )}
      </table>

      {/* ── CLOSING ─────────────────────────────────────────── */}
      <p
        style={{
          marginTop: 14,
          fontSize: 11,
          lineHeight: 1.9,
          textIndent: 24,
        }}
      >
        ສະນັ້ນ, ຈຶ່ງແຈ້ງມາຍັງ ທ່ານ ຮັບຊາບ ແລະ ຈັດຕັ້ງປະຕິບັດຕາມລະບຽບການ.
      </p>

      {/* ── SIGNATURE ───────────────────────────────────────── */}
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          marginTop: 20,
          fontSize: 11,
        }}
      >
        <div style={{ textAlign: "center", minWidth: 240 }}>
          <p style={{ fontWeight: 700 }}>ຫົວໜ້າກົມຄຸ້ມຄອງບໍ່ແຮ່</p>
          <div style={{ height: 70 }} />
          <p style={{ borderTop: "1px dashed #64748b", paddingTop: 4 }}>
            ........................................
          </p>
        </div>
      </div>
        </>
      )}

      {(!previewPage || previewPage !== "main") &&
        renderAnnualPlanAppendix(r.annualPlan, previewPage)}
    </div>
  );
}

export default AnnualQuotaLetter;
