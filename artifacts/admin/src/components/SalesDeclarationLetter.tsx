/**
 * SalesDeclarationLetter
 * ----------------------
 * Print-ready preview of ໜັງສືແຈ້ງຈຳໜ່າຍແຮ່ທາດ — modelled on the
 * physical letter the Ministry of Energy and Mines issues when a
 * mineral sale is approved.
 *
 * The component is purposely self-contained: it takes the
 * sales-declaration record + a few computed helpers, and renders the
 * letter using inline styles so it survives html2canvas / PDF capture
 * without dependencies on Tailwind classes that may purge during
 * the build pipeline.
 *
 * Layout (matches the reference photograph):
 *   ┌──── Lao emblem (centered)
 *   │   ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
 *   │   ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ...
 *   ├── Org block (left)            Doc no + date (right)
 *   ├── ── ── ── separator ── ── ──
 *   ├── ຫົວຂໍ້: ການແຈ້ງຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ
 *   ├── ຮຽນ: ...
 *   ├── ອີງຕາມ: ...
 *   ├── ┌──── Mineral details 2-col table ────┐
 *   │   │ ຊື່ຜະລິດຕະພັນ │ HS Code │ ປະລິມານ │ ...
 *   │   └──────────────────────────────────────┘
 *   ├── Closing paragraph + buyer details
 *   └── Signature block (bottom-right)
 */
import laoEmblemPath from "@assets/Emblem_of_Laos.png_1774981900452.webp";
import { formatNumber } from "@/lib/utils";


export interface SalesDeclarationLetterRecord {
  docNumber?: string | null;
  issueDate?: string | null;
  saleDate?: string | null;
  companyName?: string | null;
  companyTin?: string | null;
  mineralName?: string | null;
  mineralEn?: string | null;
  hsCode?: string | null;
  productType?: string | null;
  grade?: string | null;
  volume?: number | string | null;
  unit?: string | null;
  price?: number | string | null;
  totalValue?: number | string | null;
  miningLicenseId?: string | null;
  contractNo?: string | null;
  contractDate?: string | null;
  buyerName?: string | null;
  buyerType?: "domestic" | "export" | "" | null;
  destinationCountry?: string | null;
  customsOffice?: string | null;
  transportMode?: string | null;
}

interface Props {
  record: SalesDeclarationLetterRecord;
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

export function SalesDeclarationLetter({ record, fitPage = true }: Props) {
  const r = record;
  const subjectQty = `${fmtNum(r.volume)} ${r.unit || "ໂຕນ"}`;
  const subjectGrade = r.grade ? `, ${r.grade}` : "";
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
          ໜັງສືແຈ້ງຈຳໜ່າຍແຮ່ທາດ
        </p>
        <p style={{ fontSize: 11, marginTop: 6 }}>
          ການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ ປະຈຳປີ{" "}
          {r.saleDate ? new Date(r.saleDate).getFullYear() : "—"} ຈຳນວນ{" "}
          {formatNumber(subjectQty)}
          {subjectGrade}
        </p>
      </div>

      {/* ── RECIPIENT ───────────────────────────────────────── */}
      <div style={{ marginTop: 16, fontSize: 11, lineHeight: 1.8 }}>
        <p>
          <span style={{ fontWeight: 700 }}>ຮຽນ: </span>
          ທ່ານ ຫົວໜ້າກົມພາສີ, ກະຊວງການເງິນ
        </p>
        <p>
          ທ່ານ ຫົວໜ້າດ່ານພາສີ {r.customsOffice || "ດ່ານປະຈຳຈັງຫວັດ"}, ກະຊວງການເງິນ;
        </p>
        <p>
          ທ່ານ ຫົວໜ້າພະແນກພະລັງງານ ແລະ ບໍ່ແຮ່ ປະຈຳແຂວງ;
        </p>
      </div>

      {/* ── REFERENCES (ອີງຕາມ) ────────────────────────────── */}
      <div style={{ marginTop: 14, fontSize: 11, lineHeight: 1.9 }}>
        <p>
          <span style={{ fontWeight: 700 }}>ອີງຕາມ </span>
          ກົດໝາຍວ່າດ້ວຍແຮ່ທາດ (ສະບັບປັບປຸງ) ສະບັບເລກທີ 31/ສພຊ, ລົງວັນທີ 3 ທັນວາ 2017;
        </p>
        <p>
          ອີງຕາມ ໃບອະນຸຍາດການຂຸດຄົ້ນ ແລະ ປຸງແຕ່ງແຮ່ທາດ ສະບັບເລກທີ{" "}
          {r.miningLicenseId || "—"};
        </p>
        <p>
          ອີງຕາມ ສັນຍາການຊື້-ຂາຍ ສະບັບເລກທີ {r.contractNo || "—"}, ລົງວັນທີ{" "}
          {fmtDate(r.contractDate || r.saleDate)}.
        </p>
        <p style={{ marginTop: 8 }}>
          ກົມຄຸ້ມຄອງບໍ່ແຮ່, ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່ ອະນຸຍາດໃຫ້ ບໍລິສັດ{" "}
          <span style={{ fontWeight: 700 }}>{r.companyName || "—"}</span>{" "}
          {r.companyTin && (
            <span style={{ color: "#475569" }}>(TIN: {r.companyTin})</span>
          )}{" "}
          ດຳເນີນການແຈ້ງຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດຕາມລາຍລະອຽດດັ່ງລຸ່ມນີ້:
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
            <td style={cellLabel}>ຊື່ຜະລິດຕະພັນແຮ່ທາດ</td>
            <td style={cellValue}>
              {r.mineralName || "—"}
              {r.mineralEn && (
                <span style={{ color: "#475569" }}> ({r.mineralEn})</span>
              )}
            </td>
            <td style={cellLabel}>ປະເພດ</td>
            <td style={cellValue}>{r.productType || "—"}</td>
          </tr>
          <tr>
            <td style={cellLabel}>ລະຫັດ HS Code</td>
            <td style={cellValue}>{r.hsCode || "—"}</td>
            <td style={cellLabel}>ຄຸນະພາບສະເລ່ຍ (Grade)</td>
            <td style={cellValue}>{r.grade || "—"}</td>
          </tr>
          <tr>
            <td style={cellLabel}>ປະລິມານ</td>
            <td style={cellValue}>
              {fmtNum(r.volume)} {r.unit || "ໂຕນ"}
            </td>
            <td style={cellLabel}>
              {r.buyerType === "export" ? "ຜູ້ນຳເຂົ້າ" : "ຜູ້ຊື້"}
            </td>
            <td style={cellValue}>{r.buyerName || "—"}</td>
          </tr>
          <tr>
            <td style={cellLabel}>ດ່ານສົ່ງອອກ</td>
            <td style={cellValue}>{r.customsOffice || "—"}</td>
            <td style={cellLabel}>ປະເທດປາຍທາງ</td>
            <td style={cellValue}>{r.destinationCountry || "—"}</td>
          </tr>
          <tr>
            <td style={cellLabel}>ສັນຍາການຊື້-ຂາຍ</td>
            <td style={cellValue}>{r.contractNo || "—"}</td>
            <td style={cellLabel}>ມູນຄ່າລວມ</td>
            <td style={cellValue}>
              {fmtNum(r.totalValue ?? Number(r.volume || 0) * Number(r.price || 0))} LAK
            </td>
          </tr>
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
          <p style={{ fontWeight: 700 }}>ຫົວໜ້າກົມຄຸ້ມຄອງບໍ່ແຮ່</p>
          <div style={{ height: 70 }} />
          <p style={{ borderTop: "1px dashed #64748b", paddingTop: 4 }}>
            ........................................
          </p>
        </div>
      </div>
    </div>
  );
}

export default SalesDeclarationLetter;
