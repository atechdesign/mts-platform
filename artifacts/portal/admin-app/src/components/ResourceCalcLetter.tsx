import laoEmblemPath from "@admin/assets/Emblem_of_Laos.png_1774981900452.webp";
import type { SavedCalculation } from "@admin/lib/calculationStore";
import { getCalculationDocumentNumbers } from "@admin/lib/documentNumber";
import {
  getCalcLetterSignatures,
  type LetterColumn,
} from "@admin/lib/eSignature";

const formatNum = (n: number | string | null | undefined) => {
  const x = Number(String(n).replace(/,/g, ""));
  return !Number.isFinite(x) || x === 0
    ? "0"
    : x.toLocaleString("en-US", {
        minimumFractionDigits: x % 1 !== 0 ? 2 : 0,
        maximumFractionDigits: 2,
      });
};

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

function parseDate(raw: string): Date {
  if (!raw) return new Date();
  const parts = raw.split("/");
  if (parts.length === 3)
    return new Date(
      parseInt(parts[2]),
      parseInt(parts[1]) - 1,
      parseInt(parts[0]),
    );
  const d = new Date(raw);
  return isNaN(d.getTime()) ? new Date() : d;
}

function laoDateFull(d: Date) {
  return `${d.getDate()} ${LAO_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

function shortDate(d: Date) {
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

interface Props {
  calc: SavedCalculation;
  zoom?: number;
}

export default function ResourceCalcLetter({ calc, zoom = 100 }: Props) {
  const createdDate = parseDate(calc.createdAt);
  const { calculationNumber } = getCalculationDocumentNumbers(calc);
  const docNum = calculationNumber || "—";
  const items = Array.isArray(calc.items) ? calc.items : [];
  const firstItem = items[0];
  const mineral = calc.mineral || firstItem?.mineralLabel || "ແຮ່ທາດ";
  const qtyUnit =
    firstItem?.quantityUnit === "gram"
      ? "ກຣາມ"
      : firstItem?.quantityUnit === "oz"
        ? "ອອນ"
        : "ໂຕນ";
  const qtyUnitShort =
    firstItem?.quantityUnit === "gram"
      ? "g"
      : firstItem?.quantityUnit === "oz"
        ? "oz"
        : "ໂຕນ";
  const isPrecious =
    firstItem?.quantityUnit === "gram" || firstItem?.quantityUnit === "oz";

  const totalQty =
    items.reduce((s, i) => s + (parseFloat(i.quantity) || 0), 0) ||
    parseFloat(calc.quantity || "0") ||
    0;
  const totalSales =
    items.reduce((s, i) => s + (i.salesValue || 0), 0) ||
    Number(String(calc.totalValue || "").replace(/,/g, "")) ||
    0;
  const grandTotal =
    calc.grandTotalNumeric || items.reduce((s, i) => s + (i.totalValue || 0), 0);

  const quality = parseFloat(firstItem?.quality || "0");
  const moisture = parseFloat(firstItem?.moisture || "0");
  const marketPrice = parseFloat(
    (firstItem?.marketPrice || "0").replace(/,/g, ""),
  );
  const unitPrice = firstItem?.unitPrice || 0;

  const creatorName = calc.createdBy || "ທ. ສົມພອນ ພົມມາ";

  // Inject the three OTP-verified e-signatures captured on the calc-letter
  // approval steps (officer→creator, section_head→section, director→director),
  // each with its stamp. Columns stay blank until that official has signed.
  const committedSigs = getCalcLetterSignatures(calc.workflowSteps);
  const renderSig = (column: LetterColumn) => {
    const sig = committedSigs[column];
    if (!sig?.signatureImage) return null;
    return (
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "45%",
          transform: "translate(-50%, -50%)",
          pointerEvents: "none",
        }}
      >
        {sig.stampImage && (
          <img
            src={sig.stampImage}
            alt=""
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              transform: "translate(-50%, -50%)",
              width: 78,
              height: 78,
              objectFit: "contain",
              opacity: 0.9,
            }}
          />
        )}
        <img
          src={sig.signatureImage}
          alt="ລາຍເຊັນ"
          style={{
            position: "relative",
            maxWidth: 110,
            maxHeight: 54,
            objectFit: "contain",
          }}
        />
      </div>
    );
  };

  const fs = zoom <= 75 ? 10 : zoom <= 100 ? 12 : 13.5;

  const tdStyle: React.CSSProperties = {
    border: "1px solid #333",
    padding: "4px 8px",
    textAlign: "center" as const,
  };
  const thStyle: React.CSSProperties = {
    border: "1px solid #333",
    padding: "5px 8px",
    background: "#fff",
    fontWeight: 600,
    textAlign: "center" as const,
  };

  return (
    <div
      className="bg-white w-full"
      style={{
        fontSize: `${fs}px`,
        lineHeight: 1.75,
        color: "#111",
      }}
    >
      <div style={{ padding: "40px 56px 48px" }}>
        {/* ═══ HEADER ═══ */}
        <div style={{ textAlign: "center", marginBottom: 6 }}>
          <img
            src={laoEmblemPath}
            alt="ກາໝາຍ"
            style={{
              width: 64,
              height: 64,
              objectFit: "contain",
              display: "inline-block",
            }}
          />
          <p style={{ fontWeight: 700, fontSize: "1.05em", marginTop: 4 }}>
            ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
          </p>
          <p style={{ fontWeight: 600, fontSize: "0.88em" }}>
            ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ວັດທະນະຖາວອນ
          </p>
        </div>

        {/* ═══ ORG + DOC NUMBER ═══ */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginTop: 14,
            marginBottom: 8,
            fontSize: "0.87em",
          }}
        >
          <div style={{ lineHeight: 2 }}>
            <p style={{ fontWeight: 700 }}>ກະຊວງການເງິນ</p>
            <p style={{ fontWeight: 700 }}>ກົມສ່ວຍສາອາກອນ</p>
          </div>
          <div style={{ textAlign: "right", lineHeight: 2 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "flex-end",
                gap: 6,
              }}
            >
              <span>ເລກທີ</span>
              <span
                style={{
                  fontWeight: 800,
                  fontSize: "1.8em",
                  color: "#bb0000",
                  letterSpacing: "0.04em",
                }}
              >
                {docNum}
              </span>
            </div>
            <p>ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ {laoDateFull(createdDate)}</p>
          </div>
        </div>

        {/* ═══ TITLE ═══ */}
        <div
          style={{
            textAlign: "center",
            margin: "0 0 16px",
          }}
        >
          <p
            style={{
              fontWeight: 800,
              fontSize: "1.25em",
              letterSpacing: "0.04em",
            }}
          >
            ໜັງສືຄິດໄລ່
          </p>
          <p style={{ fontWeight: 700, fontSize: "1.5em", marginTop: 2 }}>
            ຄ່າຊັບພະຍາກອນແຮ່{mineral} ປະຈຳໄຕມາດ/ປີ {createdDate.getFullYear()}
          </p>
        </div>

        {/* ═══ LEGAL BASIS ═══ */}
        <div
          style={{
            fontSize: "0.8rem",
            lineHeight: 2.1,
            marginBottom: 12,
            paddingLeft: 12,
          }}
        >
          <p style={{ textIndent: "-12px", marginBottom: "4px" }}>
            - ອີງຕາມຂໍ້ຕົກລົງຂອງລັດຖະມົນຕີ ກະຊວງການເງິນ ວ່າດ້ວຍການຈັດຕັ້ງແລະ
            ການເຄື່ອນໄຫວຂອງກົມສ່ວຍສາອາກອນ ສະບັບເລກທີ 2999/ກງ , ລົງວັນທີ 22 ສິງຫາ
            2024;
          </p>
          <p style={{ textIndent: "-12px", marginBottom: "4px" }}>
            - ອີງຕາມ ລັດຖະບັນຍັດຂອງປະທານປະເທດສະບັບເລກທີ 002/ປປທ, ລົງວັນທີ
            28ກັນຍາ 2023;
          </p>
          <p style={{ textIndent: "-12px", marginBottom: "4px" }}>
            - ອີງຕາມໜັງສືແຈ້ງຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ ຂອງກົມຄຸ້ມຄອງບໍ່ແຮ່
            ສະບັບເລກທີ 4642/ພບ.ກຄລ6, ລົງວັນທີ 25 ທັນວາ 2024;
          </p>
        </div>

        {/* ═══ COMPANY PARAGRAPH ═══ */}
        <div style={{ fontSize: "0.8rem", lineHeight: 2.1, marginBottom: 16 }}>
          <p style={{ textIndent: "40px", fontWeight: 700 }}>
            ກົມສ່ວຍສາອາກອນ ເຫັນດີໃຫ້ ບໍລິສັດ {calc.company} ເລກປະຈຳຕົວເສຍອາກອນ:{" "}
            {calc.companyTin || "—"}; ເບີໂທ: {calc.companyPhone || "—"}{" "}
            ມອບຄ່າຊັບພະຍາກອນແຮ່{mineral} ລະອຽດດັ່ງນີ້:
          </p>
        </div>

        {/* ═══ I. QUALITY TABLE ═══ */}
        <div style={{ marginBottom: 16 }}>
          <table
            style={{
              width: "auto",
              borderCollapse: "collapse",
              fontSize: "0.85em",
            }}
          >
            <thead>
              <tr>
                <th style={{ ...thStyle, width: 36 }} rowSpan={2}>
                  ລ/ດ
                </th>
                <th style={thStyle} colSpan={2}>
                  ພື້ນຖານຂໍ້ມູນຄິດໄລ່
                </th>
                <th style={thStyle} rowSpan={2}>
                  ຄວາມຊຸ່ມ50%
                </th>
                <th style={thStyle} rowSpan={2}>
                  ລາຄາຕົວຈິງ
                </th>
              </tr>
              <tr>
                <th
                  style={{
                    ...thStyle,
                    textAlign: "left",
                    fontWeight: 500,
                    fontSize: "0.9em",
                  }}
                >
                  ລາຍການ
                </th>
                <th style={{ ...thStyle, fontWeight: 500, fontSize: "0.9em" }}>
                  ຄ່າ
                </th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ background: "white" }}>
                <td style={tdStyle}>1</td>
                <td style={{ ...tdStyle, textAlign: "left" }}>ຄຸນະພາບ</td>
                <td style={{ ...tdStyle, textAlign: "right" }}>
                  {quality.toFixed(2)}%
                </td>
                <td style={tdStyle}></td>
                <td style={tdStyle}></td>
              </tr>
              <tr style={{ background: "#fafafa" }}>
                <td style={tdStyle}>2</td>
                <td style={{ ...tdStyle, textAlign: "left" }}>ຄວາມຊຸ່ມ</td>
                <td style={{ ...tdStyle, textAlign: "right" }}>
                  {moisture.toFixed(2)}%
                </td>
                <td style={{ ...tdStyle, textAlign: "right" }}>
                  {(moisture * 0.5).toFixed(2)}%
                </td>
                <td style={tdStyle}></td>
              </tr>
              <tr style={{ background: "white" }}>
                <td style={tdStyle}>3</td>
                <td style={{ ...tdStyle, textAlign: "left" }}>
                  ຈຳນວນ({qtyUnit})
                </td>
                <td style={{ ...tdStyle, textAlign: "right" }}>
                  {formatNum(totalQty)}
                </td>
                <td style={tdStyle}></td>
                <td style={tdStyle}></td>
              </tr>
              <tr style={{ background: "#fafafa" }}>
                <td style={tdStyle}>4</td>
                <td style={{ ...tdStyle, textAlign: "left" }}>
                  ລາຄາແຕ່({qtyUnitShort === "ໂຕນ" ? "ໂດລາ" : qtyUnitShort})
                </td>
                <td style={{ ...tdStyle, textAlign: "right" }}>
                  {formatNum(marketPrice)}
                </td>
                <td style={tdStyle}></td>
                <td style={{ ...tdStyle, textAlign: "right", fontWeight: 700 }}>
                  {formatNum(unitPrice)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* ═══ II. MAIN CALCULATION TABLE ═══ */}
        <div style={{ marginBottom: 16 }}>
          <p
            style={{
              fontWeight: 700,
              textDecoration: "underline",
              fontSize: "0.91em",
              marginBottom: 6,
            }}
          >
            ຕາຕະລາງຄິດໄລ່
          </p>
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "0.82em",
            }}
          >
            <thead>
              <tr>
                <th style={{ ...thStyle, width: 30 }} rowSpan={2}>
                  ລ/ດ
                </th>
                <th style={thStyle} rowSpan={2}>
                  ປະເພດແຮ່ທາດ
                </th>
                <th style={{ ...thStyle, fontWeight: 700 }}>
                  ຈຳນວນ
                  <br />({qtyUnitShort === "ໂຕນ" ? "ໂຕນ" : qtyUnitShort})
                </th>
                <th style={{ ...thStyle, fontWeight: 700 }}>
                  ລາຄາ
                  <br />
                  (ໂດລາ/{qtyUnitShort === "ໂຕນ" ? "ໂຕນ" : qtyUnitShort})
                </th>
                <th style={{ ...thStyle, fontWeight: 700 }}>
                  ມູນຄ່າ
                  <br />
                  ຈຳໜ່າຍ
                </th>
                <th style={{ ...thStyle, fontWeight: 700 }}>
                  ອັດຕາຄິດໄລ່
                  <br />
                  ຊັບພະຍາກອນ
                </th>
                <th style={{ ...thStyle, fontWeight: 700 }}>
                  ຄ່າຊັບພະຍາກອນ
                  <br />
                  (ໂດລາ)
                </th>
                <th style={thStyle} rowSpan={2}>
                  ໝາຍເຫດ
                </th>
              </tr>
              <tr>
                <th style={{ ...thStyle, fontWeight: 500, padding: 4 }}>1</th>
                <th style={{ ...thStyle, fontWeight: 500, padding: 4 }}>2</th>
                <th style={{ ...thStyle, fontWeight: 500, padding: 4 }}>
                  3=1*2
                </th>
                <th style={{ ...thStyle, fontWeight: 500, padding: 4 }}>4</th>
                <th style={{ ...thStyle, fontWeight: 500, padding: 4 }}>
                  5=3*4
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item, idx) => {
                const qty = parseFloat(item.quantity) || 0;
                const unitP = item.unitPrice || 0;
                const salesV = item.salesValue || 0;
                const rate = item.rate || 0;
                const resourceFee = item.totalValue || 0;
                return (
                  <tr
                    key={idx}
                    style={{ background: idx % 2 === 1 ? "#fafafa" : "white" }}
                  >
                    <td style={tdStyle}>{idx + 1}</td>
                    <td style={{ ...tdStyle, textAlign: "left" }}>
                      {item.mineralLabel}
                    </td>
                    <td style={{ ...tdStyle, textAlign: "right" }}>
                      {formatNum(qty)}
                    </td>
                    <td style={{ ...tdStyle, textAlign: "right" }}>
                      {formatNum(unitP)}
                    </td>
                    <td style={{ ...tdStyle, textAlign: "right" }}>
                      {formatNum(salesV)}
                    </td>
                    <td style={{ ...tdStyle, textAlign: "center" }}>{rate}%</td>
                    <td
                      style={{
                        ...tdStyle,
                        textAlign: "right",
                        fontWeight: 700,
                      }}
                    >
                      {formatNum(resourceFee)}
                    </td>
                    <td style={tdStyle}></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* ═══ III. REMARKS ═══ */}
        <div style={{ fontSize: "0.8rem", lineHeight: 2.0, marginBottom: 28 }}>
          <p
            style={{
              fontWeight: 700,
              textDecoration: "underline",
              marginBottom: 4,
            }}
          >
            ໝາຍເຫດ:
          </p>
          <p>
            - ລາຄາຕະຫຼາດໂລກຂອງແຮ່{mineral} ສະເລ່ຍ{" "}
            <strong>
              {formatNum(unitPrice)} ໂດລາ/{qtyUnitShort}
            </strong>{" "}
            ອ້າງອີງຕາມ{" "}
            <span style={{ textDecoration: "underline" }}>
              {isPrecious ? "www.lbma.org.uk" : "www.lme.com"}
            </span>{" "}
            ວັນທີ {shortDate(createdDate)};
          </p>
          <p>
            - ອັດຕາຄ່າຊັບພະຍາກອນແຮ່{mineral}{" "}
            <strong>{firstItem?.rate || 0}%</strong> ຂອງມູນຄ່າຈຳໜ່າຍ
            ອ້າງອີງຕາມ ລັດຖະບັນຍັດ ສ.ປ.ປ.ລ ເລກທີ 002/ປປທ, ລົງວັນທີ 28 ກັນຍາ
            2023;
          </p>
          <p>
            - ພາຍຫຼັງອອກໜັງສືຄິດໄລ່ແລ້ວ ຕ້ອງອອກໃບແຈ້ງມອບ ແລະ
            ຊຳເງິນເຂົ້າງົບປະມານແຫ່ງລັດ ພາຍໃນ 15 ວັນ.
          </p>
        </div>

        {/* ═══ SIGNATURES ═══ */}
        <div style={{ fontSize: "0.84em" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              textAlign: "center",
              gap: 16,
            }}
          >
            {/* Sig 1 (LEFT): ຫົວໜ້າກົມ — Director General with official stamp */}
            <div style={{ minWidth: 160, flex: 1 }}>
              <p
                style={{
                  fontWeight: 700,
                  textDecoration: "underline",
                  marginBottom: 8,
                }}
              >
                ຫົວໜ້າກົມ
              </p>
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  marginBottom: 6,
                }}
              >
                <div
                  style={{ position: "relative", width: 80, height: 80 }}
                >
                  {renderSig("director")}
                </div>
              </div>
              <p
                style={{
                  borderTop: "1px solid #333",
                  paddingTop: 4,
                  color: "#222",
                  fontWeight: 600,
                }}
              >
                {committedSigs.director?.approverName ?? "ທ. ວິນລະນຸກ ສຸລິໄຊ"}
              </p>
              <p style={{ fontSize: "0.82em", color: "#666", marginTop: 2 }}>
                ຫົວໜ້າກົມສ່ວຍສາອາກອນ
              </p>
            </div>

            {/* Sig 2 (MIDDLE): ຫົວໜ້າພະແນກ — Section Head */}
            <div style={{ minWidth: 150, flex: 1 }}>
              <p
                style={{
                  fontWeight: 700,
                  textDecoration: "underline",
                  marginBottom: 8,
                }}
              >
                ຫົວໜ້າພະແນກ
              </p>
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  marginBottom: 6,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                  }}
                >
                  <div
                    style={{ position: "relative", width: 80, height: 80 }}
                  >
                    {renderSig("section")}
                  </div>
                </div>
              </div>
              <p
                style={{
                  borderTop: "1px solid #333",
                  paddingTop: 4,
                  color: "#222",
                  fontWeight: 600,
                }}
              >
                {committedSigs.section?.approverName ?? "ນ. ບຸນສະຫວ່າງ ວິໄລສອນ"}
              </p>
              <p style={{ fontSize: "0.82em", color: "#666", marginTop: 2 }}>
                ຫົວໜ້າພະແນກຄ່າຊັບພະຍາກອນ
              </p>
            </div>

            {/* Sig 3 (RIGHT): ຜູ້ຄິດໄລ່ — Creator with e-Signature badge */}
            <div style={{ minWidth: 150, flex: 1 }}>
              <p
                style={{
                  fontWeight: 700,
                  textDecoration: "underline",
                  marginBottom: 8,
                }}
              >
                ຜູ້ຄິດໄລ່ຄ່າຊັບພະຍາກອນ
              </p>
              <div
                style={{
                  display: "flex",
                  justifyContent: "center",
                  marginBottom: 6,
                  position: "relative",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                  }}
                >
                  <div
                    style={{ position: "relative", width: 80, height: 80 }}
                  >
                    {renderSig("creator")}
                  </div>
                </div>
              </div>
              <p
                style={{
                  borderTop: "1px solid #333",
                  paddingTop: 4,
                  color: "#222",
                  fontWeight: 600,
                }}
              >
                {committedSigs.creator?.approverName ?? creatorName}
              </p>
              <p style={{ fontSize: "0.82em", color: "#666", marginTop: 2 }}>
                ວິຊາການຄ່າຊັບພະຍາກອນ
              </p>
              <p style={{ fontSize: "0.75em", color: "#059669", marginTop: 2 }}>
                {laoDateFull(createdDate)}
              </p>
            </div>
          </div>
        </div>

        {/* ═══ FOOTER ═══ */}
        <div
          style={{
            marginTop: 28,
            paddingTop: 10,
            borderTop: "1px solid #ddd",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <p style={{ fontSize: "0.72em", color: "#999" }}>
            ສ້າງໂດຍ: ລະບົບ MTS (Mineral Tracking System) — ເລກທີ {calc.id}
          </p>
          <p style={{ fontSize: "0.72em", color: "#999" }}>
            ສະບັບນີ້ເປັນເອກະສານທາງການ / Official Document
          </p>
        </div>
      </div>
    </div>
  );
}
