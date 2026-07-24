/**
 * SalesPlanLetter
 * ---------------
 * Print-ready preview of ໜັງສືອະນຸມັດແຜນການຈຳໜ່າຍແຮ່ທາດ — the ministry
 * letter that approves a company's mineral sales plan (ແຜນການຈຳໜ່າຍ)
 * for a given year.
 *
 * Matched visually to SalesDeclarationLetter / AnnualQuotaLetter (same
 * Lao emblem letterhead, ministry / department block, doc-no + date,
 * subject, references, details table, signature). Inline styles keep it
 * safe for html2canvas / PDF capture.
 *
 * Data is pre-computed by the caller (SalesPlanDetailPage) from the
 * quota_sales rows and passed in as a flat record.
 */
import laoEmblemPath from "@assets/Emblem_of_Laos.png_1774981900452.webp";

export interface SalesPlanLetterLine {
  mineral?: string | null;
  buyer?: string | null;
  /** "export" | "domestic" | "mixed" */
  salesType?: string | null;
  period?: string | null;
  exportQty?: number | null;
  domesticQty?: number | null;
  totalQty?: number | null;
  unit?: string | null;
}

export interface SalesPlanLetterRecord {
  docNumber?: string | null;
  issueDate?: string | null;
  companyName?: string | null;
  companyTin?: string | null;
  year?: string | number | null;
  unit?: string | null;
  lines?: SalesPlanLetterLine[];
  status?: string | null;
  lineCount?: number | null;
  createdAt?: string | null;
  totalExportQty?: number | null;
  totalDomesticQty?: number | null;
  totalQty?: number | null;
}

export type SalesPlanPreviewPage = "main" | "lines";

interface Props {
  record: SalesPlanLetterRecord;
  /** When true, applies a fixed A4-ish width so the preview reads as a page. */
  fitPage?: boolean;
  previewPage?: SalesPlanPreviewPage;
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

const salesTypeLabel = (t: string | null | undefined) =>
  t === "export"
    ? "ສົ່ງອອກ"
    : t === "mixed"
      ? "ສົ່ງອອກ + ພາຍໃນ"
      : t === "domestic"
        ? "ພາຍໃນ"
        : "—";

/** Prefix "ບໍລິສັດ" only when the name doesn't already carry it. */
const companyLabel = (n: string | null | undefined) => {
  const s = String(n ?? "").trim();
  if (!s) return "—";
  return s.startsWith("ບໍລິສັດ") ? s : `ບໍລິສັດ ${s}`;
};

const salesPlanStatusLabel = (status: string | null | undefined) => {
  const normalized = String(status || "").trim().toLowerCase();
  if (normalized === "approved") return "ອະນຸມັດແລ້ວ";
  if (normalized === "rejected") return "ຖືກປະຕິເສດ";
  return "ລໍຖ້າອະນຸມັດ";
};

export function SalesPlanLetter({
  record,
  fitPage = true,
  previewPage,
}: Props) {
  const r = record;
  const lines = Array.isArray(r.lines) ? r.lines : [];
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
      className="mts-printable-doc font-lao bg-white dark:bg-[#1a1d2e] text-black"
      style={{
        fontFamily:
          "'Phetsarath OT','Noto Sans Lao','Times New Roman',serif",
        // Force a white printable surface independent of the app dark theme
        // (bg-white dark:bg-[#1a1d2e] is remapped to #1a1d2e in dark mode).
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
          ໜັງສືອະນຸມັດແຜນການຈຳໜ່າຍແຮ່ທາດ
        </p>
        <p style={{ fontSize: 11, marginTop: 6 }}>
          ແຜນການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ ປະຈຳປີ {r.year || "—"}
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
          ອີງຕາມ ແຜນໂຄຕ້າການຈຳໜ່າຍປະຈຳປີ {r.year || "—"} ຂອງ ບໍລິສັດ;
        </p>
        <p style={{ marginTop: 8 }}>
          ກົມຄຸ້ມຄອງບໍ່ແຮ່, ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່ ຕົກລົງອະນຸມັດແຜນການ
          ຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດໃຫ້{" "}
          <span style={{ fontWeight: 700 }}>{companyLabel(r.companyName)}</span>{" "}
          {r.companyTin && (
            <span style={{ color: "#475569" }}>(TIN: {r.companyTin})</span>
          )}{" "}
          ຕາມລາຍລະອຽດດັ່ງລຸ່ມນີ້:
        </p>
      </div>

      {/* ── DETAIL PAGE SNAPSHOT ─────────────────────────────── */}
      <p
        style={{
          marginTop: 14,
          marginBottom: 6,
          fontWeight: 700,
          fontSize: 11,
          color: "#1e293b",
        }}
      >
        ຂໍ້ມູນສະຖານະແຜນການຈຳໜ່າຍ
      </p>
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          fontSize: 10.5,
        }}
      >
        <tbody>
          <tr>
            <td style={{ ...td, background: "#f8fafc", fontWeight: 700 }}>
              ສະຖານະ
            </td>
            <td style={td}>{salesPlanStatusLabel(r.status)}</td>
            <td style={{ ...td, background: "#f8fafc", fontWeight: 700 }}>
              ຈຳນວນລາຍການ
            </td>
            <td style={td}>{r.lineCount ?? lines.length}</td>
          </tr>
          <tr>
            <td style={{ ...td, background: "#f8fafc", fontWeight: 700 }}>
              ສ້າງເມື່ອ
            </td>
            <td style={td}>{fmtDate(r.createdAt || r.issueDate)}</td>
            <td style={{ ...td, background: "#f8fafc", fontWeight: 700 }}>
              ລວມທັງໝົດ
            </td>
            <td style={td}>
              {fmtNum(r.totalQty)} {r.unit || "ໂຕນ"}
            </td>
          </tr>
        </tbody>
      </table>
        </>
      )}

      {(!previewPage || previewPage === "lines") && (
        <>
      {/* ── SALES PLAN TABLE ────────────────────────────────── */}
      <table
        className={previewPage ? undefined : "mts-doc-page-break"}
        style={{
          width: "100%",
          borderCollapse: "collapse",
          marginTop: 12,
          fontSize: 10.5,
        }}
      >
        <thead>
          <tr>
            <th style={th}>#</th>
            <th style={{ ...th, textAlign: "left", width: "22%" }}>
              ຊະນິດແຮ່
            </th>
            <th style={{ ...th, textAlign: "left" }}>ຜູ້ຊື້</th>
            <th style={th}>ປະເພດ</th>
            <th style={th}>ໄລຍະ</th>
            <th style={th}>ສົ່ງອອກ</th>
            <th style={th}>ພາຍໃນ</th>
            <th style={th}>ລວມ</th>
          </tr>
        </thead>
        <tbody>
          {lines.length === 0 ? (
            <tr>
              <td
                style={{ ...td, textAlign: "center", color: "#94a3b8" }}
                colSpan={8}
              >
                ບໍ່ມີຂໍ້ມູນແຜນການຈຳໜ່າຍ
              </td>
            </tr>
          ) : (
            lines.map((line, i) => (
              <tr key={i}>
                <td style={{ ...td, textAlign: "center" }}>{i + 1}</td>
                <td style={td}>{line.mineral || "—"}</td>
                <td style={td}>{line.buyer || "—"}</td>
                <td style={{ ...td, textAlign: "center" }}>
                  {salesTypeLabel(line.salesType)}
                </td>
                <td style={{ ...td, textAlign: "center" }}>
                  {line.period || "—"}
                </td>
                <td style={tdNum}>{fmtNum(line.exportQty)}</td>
                <td style={tdNum}>{fmtNum(line.domesticQty)}</td>
                <td style={{ ...tdNum, fontWeight: 700 }}>
                  {fmtNum(line.totalQty)}{" "}
                  <span style={{ color: "#64748b", fontWeight: 400 }}>
                    {line.unit || r.unit || "ໂຕນ"}
                  </span>
                </td>
              </tr>
            ))
          )}
        </tbody>
        {lines.length > 0 && (
          <tfoot>
            <tr style={{ background: "#eef2ff", fontWeight: 700 }}>
              <td style={{ ...td, fontWeight: 700 }} colSpan={5}>
                ລວມທັງໝົດ
              </td>
              <td style={{ ...tdNum, fontWeight: 700 }}>
                {fmtNum(r.totalExportQty)}
              </td>
              <td style={{ ...tdNum, fontWeight: 700 }}>
                {fmtNum(r.totalDomesticQty)}
              </td>
              <td style={{ ...tdNum, fontWeight: 700, color: "#4338ca" }}>
                {fmtNum(r.totalQty)}{" "}
                <span style={{ color: "#64748b", fontWeight: 400 }}>
                  {r.unit || "ໂຕນ"}
                </span>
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
    </div>
  );
}

export default SalesPlanLetter;
