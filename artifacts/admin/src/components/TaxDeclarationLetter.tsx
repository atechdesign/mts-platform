/**
 * TaxDeclarationLetter
 * --------------------
 * Print-ready preview of ໜັງສືແຈ້ງເສຍພາສີສົ່ງອອກແຮ່ທາດ — the tax
 * declaration document recorded in the movement workflow (E-Permit →
 * Tax Declaration → Transport Manifest).
 *
 * Matched visually to SalesDeclarationLetter (same Lao emblem
 * letterhead, ministry / department block, doc-no + date, subject,
 * references, details table, signature). Because it is a TAX document it
 * is issued under ກະຊວງການເງິນ / ກົມສ່ວຍສາອາກອນ rather than the mines
 * department. Inline styles keep it safe for html2canvas / PDF capture.
 */
import laoEmblemPath from "@assets/Emblem_of_Laos.png_1774981900452.webp";

export interface TaxDeclarationLetterRecord {
  docNumber?: string | null;
  issueDate?: string | null;
  company?: string | null;
  permitId?: string | null;
  manifestId?: string | null;
  mineral?: string | null;
  declaredQty?: number | string | null;
  taxedQty?: number | string | null;
  unitTaxRate?: number | string | null;
  taxAmount?: number | string | null;
  unit?: string | null;
  /** "pending" | "paid" | "cancelled" */
  paymentStatus?: string | null;
  paidAt?: string | null;
  remark?: string | null;
}

interface Props {
  record: TaxDeclarationLetterRecord;
  /** When true, applies a fixed A4-ish width so the preview reads as a page. */
  fitPage?: boolean;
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

const paymentLabel = (s: string | null | undefined) =>
  s === "paid" ? "ຊຳລະແລ້ວ" : s === "cancelled" ? "ຍົກເລີກ" : "ລໍຖ້າຊຳລະ";

/** Prefix "ບໍລິສັດ" only when the name doesn't already carry it, so a
 *  stored name like "ບໍລິສັດ AIDC …" doesn't render as "ບໍລິສັດ ບໍລິສັດ …". */
const companyLabel = (n: string | null | undefined) => {
  const s = String(n ?? "").trim();
  if (!s) return "—";
  return s.startsWith("ບໍລິສັດ") ? s : `ບໍລິສັດ ${s}`;
};

export function TaxDeclarationLetter({ record, fitPage = true }: Props) {
  const r = record;
  const unit = r.unit || "ໂຕນ";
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
          <p style={{ fontWeight: 700 }}>ກະຊວງການເງິນ</p>
          <p style={{ fontWeight: 700 }}>ກົມສ່ວຍສາອາກອນ</p>
        </div>
        <div style={{ textAlign: "right", lineHeight: 1.7 }}>
          <p>
            ເລກທີ:{" "}
            <span style={{ fontWeight: 700 }}>{r.docNumber || "—"}</span>
            /ກສອ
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
          ໜັງສືແຈ້ງເສຍພາສີສົ່ງອອກແຮ່ທາດ
        </p>
        <p style={{ fontSize: 11, marginTop: 6 }}>
          ການແຈ້ງເສຍພາສີສຳລັບການເຄື່ອນຍ້າຍຜະລິດຕະພັນແຮ່ທາດ ຈຳນວນ{" "}
          {fmtNum(r.taxedQty)} {unit}
        </p>
      </div>

      {/* ── RECIPIENT ───────────────────────────────────────── */}
      <div style={{ marginTop: 16, fontSize: 11, lineHeight: 1.8 }}>
        <p>
          <span style={{ fontWeight: 700 }}>ຮຽນ: </span>
          ທ່ານ ຫົວໜ້າກົມຄຸ້ມຄອງບໍ່ແຮ່, ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່;
        </p>
        <p>
          ທ່ານ ຫົວໜ້າດ່ານພາສີ ປະຈຳຈຸດຜ່ານແດນ;
        </p>
      </div>

      {/* ── REFERENCES (ອີງຕາມ) ────────────────────────────── */}
      <div style={{ marginTop: 14, fontSize: 11, lineHeight: 1.9 }}>
        <p>
          <span style={{ fontWeight: 700 }}>ອີງຕາມ </span>
          ກົດໝາຍວ່າດ້ວຍພາສີ ແລະ ກົດໝາຍວ່າດ້ວຍສ່ວຍສາອາກອນ ຂອງ ສ.ປ.ປ ລາວ;
        </p>
        <p>
          ອີງຕາມ ໃບອະນຸຍາດການເຄື່ອນຍ້າຍ (E-Permit) ສະບັບເລກທີ{" "}
          {r.permitId || "—"};
        </p>
        <p style={{ marginTop: 8 }}>
          ກົມສ່ວຍສາອາກອນ, ກະຊວງການເງິນ ຢັ້ງຢືນວ່າ{" "}
          <span style={{ fontWeight: 700 }}>{companyLabel(r.company)}</span>{" "}
          ໄດ້ດຳເນີນການແຈ້ງເສຍພາສີສຳລັບການເຄື່ອນຍ້າຍແຮ່ທາດ ຕາມລາຍລະອຽດດັ່ງລຸ່ມນີ້:
        </p>
      </div>

      {/* ── DETAIL TABLE ────────────────────────────────────── */}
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
            <td style={cellLabel}>ເລກທີໃບອະນຸຍາດ (E-Permit)</td>
            <td style={cellValue}>{r.permitId || "—"}</td>
            <td style={cellLabel}>ຊະນິດແຮ່</td>
            <td style={cellValue}>{r.mineral || "—"}</td>
          </tr>
          <tr>
            <td style={cellLabel}>ປະລິມານແຈ້ງເຄື່ອນຍ້າຍ</td>
            <td style={cellValue}>
              {fmtNum(r.declaredQty)} {unit}
            </td>
            <td style={cellLabel}>ປະລິມານເສຍພາສີ</td>
            <td style={cellValue}>
              {fmtNum(r.taxedQty)} {unit}
            </td>
          </tr>
          <tr>
            <td style={cellLabel}>ອັດຕາພາສີ (LAK / {unit})</td>
            <td style={cellValue}>{fmtNum(r.unitTaxRate)}</td>
            <td style={cellLabel}>ຈຳນວນເງິນພາສີ</td>
            <td style={{ ...cellValue, fontWeight: 700 }}>
              {fmtNum(r.taxAmount)} LAK
            </td>
          </tr>
          <tr>
            <td style={cellLabel}>ສະຖານະການຊຳລະ</td>
            <td style={cellValue}>{paymentLabel(r.paymentStatus)}</td>
            <td style={cellLabel}>ວັນທີຊຳລະ</td>
            <td style={cellValue}>{fmtDate(r.paidAt)}</td>
          </tr>
          {r.remark && (
            <tr>
              <td style={cellLabel}>ໝາຍເຫດ</td>
              <td style={cellValue} colSpan={3}>
                {r.remark}
              </td>
            </tr>
          )}
        </tbody>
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
        ສະນັ້ນ, ຈຶ່ງແຈ້ງມາຍັງ ທ່ານ ຮັບຊາບ ແລະ ປະຕິບັດຕາມລະບຽບການ.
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
          <p style={{ fontWeight: 700 }}>ຫົວໜ້າກົມສ່ວຍສາອາກອນ</p>
          <div style={{ height: 70 }} />
          <p style={{ borderTop: "1px dashed #64748b", paddingTop: 4 }}>
            ........................................
          </p>
        </div>
      </div>
    </div>
  );
}

export default TaxDeclarationLetter;
