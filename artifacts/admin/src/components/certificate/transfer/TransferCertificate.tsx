import type { ReactNode } from "react";
import laoEmblemPath from "@assets/Emblem_of_Laos.png_1774981900452.webp";
import taxLogoPath from "@assets/certificate/TaxLogo.png";
import borderImagePath from "@assets/certificate/certificate-border.png";
import { DocumentQrStamp } from "@/components/DocumentQrStamp";
import type { ESignatureSnapshot } from "@/lib/calculation-workflow";

// Decorative gold ornament anchored to each of the four corners. Sits behind
// the content (content uses a higher z-index).
const CORNER_BASE: React.CSSProperties = {
  position: "absolute",
  height: "150px",
  width: "auto",
  zIndex: 0,
  pointerEvents: "none",
};
const CORNERS: React.CSSProperties[] = [
  { ...CORNER_BASE, top: "-5px", right: "-5px" },
  { ...CORNER_BASE, top: "-5px", left: "-5px", transform: "scaleX(-1)" },
  { ...CORNER_BASE, bottom: "-5px", left: "-5px", transform: "rotate(180deg)" },
  { ...CORNER_BASE, bottom: "-5px", right: "-5px", transform: "scaleY(-1)" },
];

export interface TransferCertificatePermit {
  id?: string;
  company?: string;
  companyEn?: string;
  mineral?: string;
  mineralEn?: string;
  qty?: string | number;
  qtyUnit?: string;
  plate?: string;
  origin?: string;
  destination?: string;
  driver?: string;
  driverLicense?: string;
  concession?: string;
  quotaRef?: string;
  requestDate?: string;
  permitDate?: string;
  approvedBy?: string;
  eSignature?: ESignatureSnapshot;
  movementCertNumber?: string;
  verifyUrl?: string;
  verifyCode?: string | null;
  // ── Export-style fields (optional; render as a fillable dotted line when absent).
  //    Not yet wired to backend data — see spec 2026-06-08-epermit-export-cert-design.md.
  movementRound?: string | number;
  qualityPercent?: string | number;
  moisturePercent?: string | number;
  sizeRange?: string;
  transitRoute?: string;
  foreignBuyer?: string;
  foreignBuyerEn?: string;
  exportCountry?: string;
  royaltyAmount?: string | number;
  royaltyAmountWords?: string;
  royaltyPaymentRef?: string;
  royaltyPaymentRefDate?: string;
  royaltyNoticeRef?: string;
  royaltyNoticeRefDate?: string;
}

interface Props {
  permit?: TransferCertificatePermit;
  /** Explicit ເລກທີ — only set once the signed copy is uploaded (the officer's
   *  hand-written ref). Left undefined while the blank cert is printed/signed. */
  docNumber?: string;
  /** Explicit ວັນທີ (ISO yyyy-mm-dd) — same lifecycle as docNumber. */
  docDate?: string;
  zoom?: number;
}

// ──────────────────────────────────────────────────────────────────────────
// Static Lao text — reconstructed from the reference scan. Centralized here so
// any wording correction happens in one place. Verify exact legal phrasing
// against the reference document before treating as final.
// ──────────────────────────────────────────────────────────────────────────
const NATIONAL_LINE_1 = "ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ";
const NATIONAL_LINE_2 = "ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ວັດທະນະຖາວອນ";
const MINISTRY = "ກະຊວງການເງິນ";
const DEPARTMENT = "ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ";
const CITY = "ນະຄອນຫຼວງວຽງຈັນ";
const TITLE = "ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ";

// Reference #1 — founding decree of the department (same on every certificate).
const REF_DECREE_TEXT =
  "ອີງຕາມ ຂໍ້ຕົກລົງລັດຖະມົນຕີກະຊວງການເງິນ ວ່າດ້ວຍການຈັດຕັ້ງ ແລະ ການເຄື່ອນໄຫວຂອງ ກົມຄຸ້ມຄອງຊັບສິນແຫ່ງລັດ";
const REF_DECREE_NO = "2842/ກງ";
const REF_DECREE_DATE = "03 ກັນຍາ 2025";

const CLOSING_TEXT =
  "ດັ່ງນັ້ນ, ຈຶ່ງອອກໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ ສະບັບນີ້ ເພື່ອເປັນຫຼັກຖານ.";
const FOOTER_NOTE =
  "ຖ້າບໍ່ມີໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ ຫຼື ຂໍ້ມູນບໍ່ກົງກັນກັບລະບົບ ແມ່ນບໍ່ໃຫ້ເຄື່ອນຍ້າຍແຮ່ທາດເດັດຂາດ.";

const LAO_MONTHS = [
  "ມັງກອນ",
  "ກຸມພາ",
  "ມີນາ",
  "ເມສາ",
  "ພຶດສະພາ",
  "ມິຖຸນາ",
  "ກໍລະກົດ",
  "ສິງຫາ",
  "ກັນຍາ",
  "ຕຸລາ",
  "ພະຈິກ",
  "ທັນວາ",
];

function parseDate(value?: string): Date | null {
  if (!value || value === "-") {
    return null;
  }

  const normalized = value.trim();
  const matched = normalized.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (matched) {
    return new Date(
      Number(matched[1]),
      Number(matched[2]) - 1,
      Number(matched[3]),
    );
  }

  const fallback = new Date(normalized);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

function formatLaoDate(date: Date | null): string {
  if (!date) {
    return "—";
  }
  return `${date.getDate()} ${LAO_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

function formatQuantity(
  qty: string | number | undefined,
  qtyUnit: string | undefined,
): string | undefined {
  if (typeof qty === "number") {
    const unit = qtyUnit?.trim() || "ໂຕນ";
    return `${qty.toLocaleString("en-US")} ${unit}`;
  }

  const value = qty?.trim();
  if (!value) {
    return undefined;
  }

  // Numeric strings ("60000") should group like the number branch above,
  // otherwise they render without thousand separators.
  const asNum = Number(value.replace(/,/g, ""));
  if (Number.isFinite(asNum)) {
    const unit = qtyUnit?.trim() || "ໂຕນ";
    return `${asNum.toLocaleString("en-US")} ${unit}`;
  }

  if (qtyUnit && !value.includes(qtyUnit)) {
    return `${value} ${qtyUnit}`;
  }

  return value;
}

// Inline value slot: renders the bound value in bold, or a fillable dotted
// line when the value is empty (the "bind what exists, placeholder the rest"
// strategy).
function Slot({
  value,
  ch = 10,
  bold = true,
}: {
  value?: string | number;
  ch?: number;
  bold?: boolean;
}) {
  const text =
    typeof value === "number"
      ? value.toLocaleString("en-US")
      : value?.toString().trim();

  if (text) {
    return <span style={{ fontWeight: bold ? 800 : 600 }}>{text}</span>;
  }

  // Empty (no content) so the inline-block's baseline is its bottom edge — this
  // keeps the dotted fill-in line sitting flat on the text baseline. Adding any
  // content (even a zero-width space) makes the box full line-height tall and
  // drops the border down to the descender, which looks crooked in justified text.
  return (
    <span
      aria-hidden="true"
      style={{
        display: "inline-block",
        width: `${ch}ch`,
        borderBottom: "1px dotted #555",
        margin: "0 4px",
        verticalAlign: "baseline",
      }}
    />
  );
}

function Reference({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: "flex", gap: "0.5rem", marginTop: 5 }}>
      <span>-</span>
      <p style={{ margin: 0, textAlign: "justify" }}>{children}</p>
    </div>
  );
}

export default function TransferCertificate({
  permit,
  docNumber,
  docDate,
  zoom = 100,
}: Props) {
  const resolvedPermit: TransferCertificatePermit = {
    id: permit?.id?.trim() || "",
    company: permit?.company?.trim() || "",
    mineral: permit?.mineral?.trim() || "",
    qty: permit?.qty,
    qtyUnit: permit?.qtyUnit?.trim() || "",
    origin: permit?.origin?.trim() || "",
    destination: permit?.destination?.trim() || "",
    approvedBy: permit?.approvedBy?.trim() || "",
    eSignature: permit?.eSignature,
    movementCertNumber: permit?.movementCertNumber?.trim() || "",
    permitDate: permit?.permitDate?.trim() || "",
    requestDate: permit?.requestDate?.trim() || "",
    movementRound: permit?.movementRound,
    qualityPercent: permit?.qualityPercent,
    moisturePercent: permit?.moisturePercent,
    sizeRange: permit?.sizeRange?.trim() || "",
    transitRoute: permit?.transitRoute?.trim() || "",
    foreignBuyer: permit?.foreignBuyer?.trim() || "",
    exportCountry: permit?.exportCountry?.trim() || "",
    royaltyAmount: permit?.royaltyAmount,
    royaltyAmountWords: permit?.royaltyAmountWords?.trim() || "",
    royaltyPaymentRef: permit?.royaltyPaymentRef?.trim() || "",
    royaltyPaymentRefDate: permit?.royaltyPaymentRefDate?.trim() || "",
    royaltyNoticeRef: permit?.royaltyNoticeRef?.trim() || "",
    royaltyNoticeRefDate: permit?.royaltyNoticeRefDate?.trim() || "",
  };

  // Issued date drives only the body "ປະຈຳປີ ____" year — NOT the header date.
  const issuedDate = parseDate(
    resolvedPermit.permitDate || resolvedPermit.requestDate,
  );
  const issuedYear = issuedDate ? issuedDate.getFullYear() : undefined;
  const signedDate = parseDate(resolvedPermit.eSignature?.signedAt);
  // Header ເລກທີ / ວັນທີ are intentionally left blank until an official cert
  // ref is available. New approvals use OTP e-signature; old signedDocument refs
  // can still fill these fields for backwards-compatible historical records.
  const explicitDocNumber = docNumber?.trim() || "";
  const explicitDocDate = parseDate(docDate);
  const quantityValue = formatQuantity(
    resolvedPermit.qty,
    resolvedPermit.qtyUnit,
  );
  // The company name field usually already carries the "ບໍລິສັດ" prefix; strip
  // it so the template's own "ບໍລິສັດ" word isn't duplicated.
  const companyClean = resolvedPermit.company?.replace(/^ບໍລິສັດ\s*/, "") || "";

  const contentScale = zoom <= 75 ? 0.94 : zoom >= 115 ? 1.03 : 1;

  const paragraphStyle: React.CSSProperties = {
    textIndent: "3rem",
    textAlign: "justify",
    margin: "0 0 0.9rem",
    fontSize: "1em",
    lineHeight: 1.9,
  };

  return (
    <div
      className="mx-auto relative overflow-hidden"
      style={{
        width: "100%",
        minHeight: "1123px",
        boxSizing: "border-box",
        // Always a white printable document, independent of the app's dark
        // theme. Inline styles win over the dark-mode utility overrides.
        background: "#ffffff",
        color: "#111",
        colorScheme: "light",
        fontFamily: "'Noto Sans Lao','Times New Roman',serif",
        lineHeight: 1.8,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        fontSize: `${contentScale}em`,
      }}
    >
      {/* ── Decorative gold corner ornaments (all four corners) ── */}
      {CORNERS.map((style, i) => (
        <img key={i} src={borderImagePath} alt="" aria-hidden="true" style={style} />
      ))}

      <div style={{ padding: "48px 56px 16px", position: "relative", zIndex: 10 }}>
        {/* ── National header ── */}
        <div style={{ textAlign: "center" }}>
          <img
            src={laoEmblemPath}
            alt="ກາໝາຍ"
            style={{
              width: 58,
              height: 58,
              objectFit: "contain",
              display: "inline-block",
            }}
          />
          <p style={{ fontWeight: 700, fontSize: "1.05em", marginTop: 4 }}>
            {NATIONAL_LINE_1}
          </p>
          <p style={{ fontWeight: 600, fontSize: "0.9em", marginTop: -4 }}>
            {NATIONAL_LINE_2}
          </p>
        </div>

        {/* ── Ministry block (left) + number & date (right) ── */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginTop: 8,
            fontSize: "0.9em",
            gap: 16,
          }}
        >
          <div style={{ lineHeight: 1.5 }}>
            <img
              src={taxLogoPath}
              alt="tax-logo"
              style={{ width: 46, height: 46 }}
            />
            <p style={{ fontWeight: 700 }}>{MINISTRY}</p>
            <p style={{ fontWeight: 700 }}>{DEPARTMENT}</p>
          </div>

          <div style={{ textAlign: "right", lineHeight: 1.7 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: 6,
              }}
            >
              <span>ເລກທີ</span>
              {explicitDocNumber ? (
                <span
                  style={{
                    fontWeight: 800,
                    fontFamily: "'Inter',sans-serif",
                    letterSpacing: "0.04em",
                  }}
                >
                  {explicitDocNumber}
                </span>
              ) : (
                <Slot ch={12} />
              )}
            </div>
            <p>
              {CITY}, ວັນທີ{" "}
              {explicitDocDate ? (
                <span style={{ fontWeight: 700 }}>
                  {formatLaoDate(explicitDocDate)}
                </span>
              ) : (
                <Slot ch={14} />
              )}
            </p>
          </div>
        </div>

        {/* ── Title ── */}
        <div style={{ textAlign: "center", margin: "18px 0 14px" }}>
          <h1
            style={{
              fontWeight: 800,
              fontSize: "1.35em",
              letterSpacing: "0.04em",
            }}
          >
            {TITLE}
          </h1>
        </div>

        {/* ── References ── */}
        <div
          style={{
            paddingLeft: "1.25rem",
            marginBottom: "0.9rem",
            fontSize: "0.95em",
          }}
        >
          <Reference>
            {REF_DECREE_TEXT} ສະບັບເລກທີ <strong>{REF_DECREE_NO}</strong>,
            ລົງວັນທີ <strong>{REF_DECREE_DATE}</strong>.
          </Reference>
          <Reference>
            ອີງຕາມ ໜັງສືແຈ້ງການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ ສະບັບເລກທີ{" "}
            <Slot value={resolvedPermit.royaltyNoticeRef} ch={8} />, ລົງວັນທີ{" "}
            <Slot value={resolvedPermit.royaltyNoticeRefDate} ch={12} />.
          </Reference>
          <Reference>
            ອີງຕາມ ໃບຢັ້ງຢືນການມອບເງິນຄ່າຊັບພະຍາກອນ ສະບັບເລກທີ{" "}
            <Slot value={resolvedPermit.royaltyPaymentRef} ch={8} />, ລົງວັນທີ{" "}
            <Slot value={resolvedPermit.royaltyPaymentRefDate} ch={12} />.
          </Reference>
        </div>

        {/* ── Main paragraph ── */}
        <p style={paragraphStyle}>
          {DEPARTMENT} ຂໍຢັ້ງຢືນວ່າ ບໍລິສັດ{" "}
          <Slot value={companyClean} ch={16} /> ສາມາດເຄື່ອນຍ້າຍແຮ່{" "}
          <Slot value={resolvedPermit.mineral} ch={10} /> ຄັ້ງທີ{" "}
          <Slot value={resolvedPermit.movementRound} ch={4} /> ປະຈຳປີ{" "}
          <Slot value={issuedYear ? String(issuedYear) : undefined} ch={5} />{" "}
          ຈຳນວນ{" "}
          <Slot value={quantityValue} ch={10} />, ຄຸນນະພາບສະເລ່ຍ{" "}
          <Slot value={resolvedPermit.qualityPercent} ch={5} />%, ຄວາມຊຸ່ມສະເລ່ຍ{" "}
          <Slot value={resolvedPermit.moisturePercent} ch={5} />%, ຂະໜາດ{" "}
          <Slot value={resolvedPermit.sizeRange} ch={8} /> ຈາກ{" "}
          <Slot value={resolvedPermit.origin} ch={10} /> ໄປຫາ{" "}
          <Slot value={resolvedPermit.destination} ch={10} />{" "}
          <Slot value={resolvedPermit.transitRoute} ch={14} bold={false} />{" "}
          ເພື່ອໄປຈຳໜ່າຍໃຫ້ແກ່ບໍລິສັດ{" "}
          <Slot value={resolvedPermit.foreignBuyer} ch={18} /> ຢູ່ປະເທດ{" "}
          <Slot value={resolvedPermit.exportCountry} ch={8} />.
        </p>

        {/* ── Royalty / obligation-fee paragraph ── */}
        <p style={paragraphStyle}>
          ສຳລັບຄ່າຊັບພະຍາກອນ ຈຳນວນ{" "}
          <Slot value={resolvedPermit.royaltyAmount} ch={8} /> (
          <Slot value={resolvedPermit.royaltyAmountWords} ch={20} bold={false} />
          ) ບໍລິສັດໄດ້ມອບເງິນດັ່ງກ່າວເຂົ້າງົບປະມານແລ້ວຕາມໃບຢັ້ງຢືນການມອບເງິນຄ່າຊັບພະຍາກອນແຮ່<Slot value={resolvedPermit.mineral} ch={10} />  ສະບັບເລກທີ{" "}
          <Slot value={resolvedPermit.royaltyPaymentRef} ch={8} />, ລົງວັນທີ{" "}
          <Slot value={resolvedPermit.royaltyPaymentRefDate} ch={12} />.
          ສະນັ້ນ, ບໍລິສັດ ສາມາດເຄື່ອນຍ້າຍແຮ່ທາດຈຳນວນດັ່ງກ່າວ ໄດ້ຕາມລະບຽບການ.
        </p>

        {/* ── Closing ── */}
        <p style={{ ...paragraphStyle, marginBottom: "1.5rem" }}>{CLOSING_TEXT}</p>

        {/* ── Signature ── */}
        <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
          <div style={{ textAlign: "center", width: "260px" }}>
            <div style={{ height: "78px", position: "relative" }}>
              {resolvedPermit.eSignature?.stampImage && (
                <img
                  src={resolvedPermit.eSignature.stampImage}
                  alt="ຕາປະທັບ"
                  style={{
                    position: "absolute",
                    right: 28,
                    top: -2,
                    maxWidth: 84,
                    maxHeight: 78,
                    objectFit: "contain",
                    opacity: 0.92,
                  }}
                />
              )}
              {resolvedPermit.eSignature?.signatureImage && (
                <img
                  src={resolvedPermit.eSignature.signatureImage}
                  alt="ລາຍເຊັນ"
                  style={{
                    position: "absolute",
                    left: 44,
                    top: 18,
                    maxWidth: 156,
                    maxHeight: 54,
                    objectFit: "contain",
                  }}
                />
              )}
            </div>
            <p style={{ fontWeight: 700 }}>
              <Slot value={resolvedPermit.approvedBy} ch={18} />
            </p>
            {signedDate && (
              <p style={{ margin: "2px 0 0", fontSize: "0.82em" }}>
                ວັນທີ {formatLaoDate(signedDate)}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ── Footer note + verify QR ──
         Inset so neither the ໝາຍເຫດ note (left) nor the QR (right) touches the
         decorative gold corner ornaments. At the note/QR heights the solid gold
         only reaches ~x61 (left) and ~x732 (right), so 66px sits close to the
         edge with just a few px of clearance (the practical tight limit). */}
      <div
        style={{
          padding: "0 66px 36px",
          position: "relative",
          zIndex: 10,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 20,
        }}
      >
        <div style={{ fontSize: "0.82em", display: "flex", gap: 6, flex: 1 }}>
          <p
            style={{
              fontWeight: 700,
              textDecoration: "underline",
              whiteSpace: "nowrap",
              margin: 0,
            }}
          >
            ໝາຍເຫດ:
          </p>
          <p style={{ margin: 0 }}>{FOOTER_NOTE}</p>
        </div>
        {permit?.verifyUrl ? (
          <DocumentQrStamp
            variant="inline"
            url={permit.verifyUrl}
            code={permit.verifyCode || explicitDocNumber || undefined}
            createdAt={permit.permitDate || permit.requestDate}
          />
        ) : null}
      </div>
    </div>
  );
}
