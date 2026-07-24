import {
  cleanCompanyPhone,
  type SavedCalculation,
} from "@admin/lib/calculationStore";
import laoEmblemAsset from "@admin/assets/Emblem_of_Laos.png_1774981900452.webp";
import { getCalculationDocumentNumbers } from "@admin/lib/documentNumber";
import { formatCertRef } from "@admin/lib/formatCertRef";
import borderImageAsset from "@admin/assets/certificate/certificate-border.png";
import TaxRISLogoAsset from "@admin/assets/certificate/TaxLogo.png";
import { DocumentQrStamp } from "@admin/components/DocumentQrStamp";
import { getObligationSignature, formatSignedDate } from "@admin/lib/eSignature";
import { assetUrl } from "@admin/lib/assetUrl";

const laoEmblemPath = assetUrl(laoEmblemAsset);
const borderImagePath = assetUrl(borderImageAsset);
const TaxRISLogo = assetUrl(TaxRISLogoAsset);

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

const LAO_MONTHS_FULL = [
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

function laoDateFull(d: Date) {
  return `${d.getDate()} ${LAO_MONTHS_FULL[d.getMonth()]} ${d.getFullYear()}`;
}

function shortDate(d: Date) {
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

function formatQuantity2dp(raw: string): string {
  const n = parseFloat(String(raw).replace(/,/g, ""));
  if (!Number.isFinite(n)) return String(raw ?? "");
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function laoIntToWords(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "ສູນ";
  const n = Math.floor(value);
  if (n === 0) return "ສູນ";

  const ones = [
    "",
    "ໜຶ່ງ",
    "ສອງ",
    "ສາມ",
    "ສີ່",
    "ຫ້າ",
    "ຫົກ",
    "ເຈັດ",
    "ແປດ",
    "ເກົ້າ",
  ];

  // Lao uses "ເອັດ" (not "ໜຶ່ງ") for the units digit when preceded by a tens
  // digit — so 11 = "ສິບເອັດ", 21 = "ຊາວເອັດ", 31 = "ສາມສິບເອັດ".
  const sayBelow100 = (num: number): string => {
    if (num === 0) return "";
    if (num < 10) return ones[num];
    if (num < 20)
      return num === 10 ? "ສິບ" : num === 11 ? "ສິບເອັດ" : `ສິບ${ones[num - 10]}`;
    if (num < 30)
      return num === 20 ? "ຊາວ" : num === 21 ? "ຊາວເອັດ" : `ຊາວ${ones[num - 20]}`;
    const t = Math.floor(num / 10);
    const u = num % 10;
    const head = `${ones[t]}ສິບ`;
    if (u === 0) return head;
    if (u === 1) return `${head}ເອັດ`;
    return `${head}${ones[u]}`;
  };

  const sayBelow1000 = (num: number): string => {
    if (num < 100) return sayBelow100(num);
    const h = Math.floor(num / 100);
    const r = num % 100;
    return `${ones[h]}ຮ້ອຍ${r > 0 ? sayBelow100(r) : ""}`;
  };

  const sayBelow10000 = (num: number): string => {
    if (num < 1000) return sayBelow1000(num);
    const k = Math.floor(num / 1000);
    const r = num % 1000;
    return `${ones[k]}ພັນ${r > 0 ? sayBelow1000(r) : ""}`;
  };

  const say = (num: number): string => {
    if (num < 10_000) return sayBelow10000(num);
    if (num < 100_000) {
      const k = Math.floor(num / 10_000);
      const r = num % 10_000;
      return `${ones[k]}ໝື່ນ${r > 0 ? sayBelow10000(r) : ""}`;
    }
    if (num < 1_000_000) {
      const k = Math.floor(num / 100_000);
      const r = num % 100_000;
      return `${ones[k]}ແສນ${r > 0 ? say(r) : ""}`;
    }
    const m = Math.floor(num / 1_000_000);
    const r = num % 1_000_000;
    return `${say(m)}ລ້ານ${r > 0 ? say(r) : ""}`;
  };

  return say(n);
}

// Spell out a USD value as a Lao currency phrase, including "ໂດລາສະຫະລັດ"
// and cents (".97" → " ແລະ ເກົ້າສິບເຈັດເຊັນ"). Mirrors the convention used
// by ResourceCalcLetter.laoUsdWords so the pledge certificate and the
// calculation letter print the same spelled-out total for the same value.
// Canonicalise via toFixed(2) so values like 38,083,453.97 don't lose a
// cent to IEEE 754 drift before being split into integer/decimal parts.
function laoUsdWords(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "ສູນໂດລາສະຫະລັດ";
  const [intStr, decStr = "0"] = value.toFixed(2).split(".");
  const intPart = parseInt(intStr, 10);
  const decimalPart = parseInt(decStr, 10);
  let result = laoIntToWords(intPart) + "ໂດລາສະຫະລັດ";
  if (decimalPart > 0) {
    result += " ແລະ " + laoIntToWords(decimalPart) + "ເຊັນ";
  }
  return result;
}

interface Props {
  calc: SavedCalculation;
  zoom?: number;
}

export default function IssueCertificate({ calc, zoom = 100 }: Props) {
  const fs = zoom <= 75 ? 10 : zoom <= 100 ? 12 : 13.5;
  // OTP-verified e-signature applied at OBL (commitment) approval, injected
  // into the ຫົວໜ້າກົມ signer slot below (base64 inline for print fidelity).
  const oblSig = getObligationSignature(calc.workflowSteps);
  const itemList = Array.isArray(calc.items) ? calc.items : [];
  const item = itemList.length > 0 ? itemList[0] : null;

  // One row per calc item, NOT per mineral name. Multiple shipments of
  // the same mineral with different quality / moisture (e.g. two gold
  // entries at 90% and 95%) are real distinct shipments and must stay
  // visually separate on the certificate — collapsing them into one row
  // with "X + Y" quantities hides the per-shipment quality grade.
  type MineralRow = {
    mineral: string;
    quality: string;
    quantity: string;
    unit: string;
  };
  // Localize the unit code stored on calc items ("oz" / "gram" / "ton")
  // into the Lao label the official certificate body needs. Anything we
  // don't recognise passes through verbatim so legacy units keep showing
  // something instead of an empty cell.
  const laoQuantityUnit = (raw: string): string => {
    const u = String(raw || "").trim().toLowerCase();
    if (u === "oz") return "ອອນ";
    if (u === "gram" || u === "g") return "ກຣາມ";
    if (u === "ton" || u === "mt" || u === "tonne" || u === "tonnes")
      return "ໂຕນ";
    return String(raw || "").trim();
  };
  const mineralRows: MineralRow[] = (() => {
    const rows: MineralRow[] = [];
    for (const it of itemList) {
      const mineral = String(it?.mineralLabel || it?.mineralType || "").trim();
      if (!mineral) continue;
      rows.push({
        mineral,
        quality: String(it?.quality || "").trim(),
        quantity: String(it?.quantity || "").trim(),
        unit: laoQuantityUnit(it?.quantityUnit || ""),
      });
    }
    if (rows.length === 0 && calc.mineral) {
      rows.push({
        mineral: String(calc.mineral),
        quality: String(item?.quality || ""),
        quantity: String(calc.quantity || ""),
        unit: laoQuantityUnit(item?.quantityUnit || ""),
      });
    }
    return rows;
  })();
  // Joined mineral label used in titles/refs ("ຄຳ ແລະ ເງີນ" for two,
  // comma-joined for three+). Falls back to calc.mineral for legacy
  // calcs where items didn't parse. Deduplicated because two shipments
  // of the same mineral show as separate rows in the body but should
  // only be named once in the title.
  const mineralNames = Array.from(
    new Set(mineralRows.map((r) => r.mineral).filter(Boolean)),
  );
  const mineralLabel =
    mineralNames.length === 0
      ? String(calc.mineral || "")
      : mineralNames.length === 1
        ? mineralNames[0]
        : mineralNames.length === 2
          ? `${mineralNames[0]} ແລະ ${mineralNames[1]}`
          : `${mineralNames.slice(0, -1).join(", ")} ແລະ ${mineralNames[mineralNames.length - 1]}`;

  // Format total value to string properly
  const totalValueNum = calc.grandTotalNumeric || 0;
  const formattedValue = totalValueNum.toLocaleString("en-US", {
    minimumFractionDigits: totalValueNum % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  });

  // Per-mineral USD totals — surfaces ມູນຄ່າລວມ per ແຮ່ above the grand
  // total bullet so reviewers can verify the breakdown without flipping
  // back to the calc letter. Grouped by mineral label (same key the
  // letter uses) so two shipments of the same mineral collapse into one
  // line. Only rendered when the calc has more than one mineral —
  // single-mineral calcs already have a single total bullet so the
  // breakdown would be redundant.
  const mineralTotals = (() => {
    const groups = new Map<string, { label: string; total: number }>();
    for (const it of itemList) {
      const label = String(
        it?.mineralLabel || it?.mineralType || "",
      ).trim();
      if (!label) continue;
      const key = label.toLowerCase();
      const existing = groups.get(key);
      const value = Number(it?.totalValue) || 0;
      if (existing) {
        existing.total += value;
      } else {
        groups.set(key, { label, total: value });
      }
    }
    return Array.from(groups.values());
  })();
  const showMineralBreakdown = mineralTotals.length > 1;
  const formatUsd = (n: number | string) => {
    const x = Number(String(n).replace(/,/g, ""));
    const safe = Number.isFinite(x) ? x : 0;
    return safe.toLocaleString("en-US", {
      minimumFractionDigits: safe % 1 !== 0 ? 2 : 0,
      maximumFractionDigits: 2,
    });
  };

  const createdDate = parseDate(calc.createdAt);
  const companyPhone = cleanCompanyPhone(calc.companyPhone, calc.companyTin);
  const taxrisDate = calc.taxrisPaidAt
    ? parseDate(calc.taxrisPaidAt)
    : createdDate;
  // Period number ("ຄັ້ງທີ") and year — must mirror what the linked
  // calculation letter (ResourceCalcLetter) renders so the certificate
  // doesn't drift from its source. The legacy `letterCallNumber` field
  // was never wired by the create form; the canonical value lives on
  // `calc.quarter`, falling back to the calendar quarter of createdAt.
  const periodNumber: number =
    typeof calc.quarter === "number" && calc.quarter > 0
      ? calc.quarter
      : Math.floor(createdDate.getMonth() / 3) + 1;
  const periodYear: number =
    calc.calculationYear ?? createdDate.getFullYear();
  const taxrisPaymentRef = calc.taxrisPaymentRef || "";
  const taxrisTrackingNumber = calc.taxrisTrackingNumber || "";
  // Route info: rendered ONLY from the explicit broken-down fields that
  // staff confirms in the OBL re-check modal — no fallback to
  // transportPrefill (which holds raw OCR strings that may not have been
  // verified yet). Empty fields render as a dotted underline placeholder.
  const originParts = [
    calc.originVillage?.trim() && `ບ້ານ${calc.originVillage.trim()}`,
    calc.originDistrict?.trim() && `ເມືອງ${calc.originDistrict.trim()}`,
    calc.originProvince?.trim() && `ແຂວງ${calc.originProvince.trim()}`,
  ].filter(Boolean);
  const routeOrigin = originParts.length > 0 ? originParts.join(", ") : "";
  const routeDestination = calc.destinationCountry?.trim() || "";
  const exportCheckpoint = calc.exportCheckpoint?.trim() || "";
  const transitCountry = calc.transitCountry?.trim() || "";
  const amountInWords = laoUsdWords(totalValueNum);
  const { calculationNumber } = getCalculationDocumentNumbers(calc);
  // Sales-notice ref ("ໜັງສືແຈ້ງຈຳໜ່າຍ") comes from the create form's
  // per-item contract number/date — staff can edit in the OBL re-check modal.
  const salesNoticeNumber = item?.contractNumber?.trim() || "";
  const salesNoticeDate = item?.date?.trim()
    ? parseDate(item.date.trim())
    : null;
  // Calc-letter ref ("ໜັງສືຄິດໄລ່") prefers the official number staff filled
  // in via the re-check modal (e.g. "7969/ກສອ"); falls back to the system's
  // auto-generated internal code when not yet set.
  const calcLetterNumber =
    calc.letterDocNumber?.trim() || calculationNumber || "";
  const calcLetterDate = calc.letterDocDate?.trim()
    ? parseDate(calc.letterDocDate.trim())
    : createdDate;

  return (
    <div
      className="mts-printable-doc font-phetsarath bg-white mx-auto relative p-10 border-[3px] border-[#d1901f]"
      style={{
        width: "100%",
        minHeight: "297mm",
        boxSizing: "border-box",
        // No overflow:hidden — multi-mineral calcs need to grow past A4
        // rather than clip silently. Browser print mode will paginate
        // along the natural content flow.
        pageBreakInside: "auto",
      }}
      data-print-page="mts-edge-to-edge-a4"
    >
      <img
        src={borderImagePath}
        alt="certificate-bg"
        style={{
          position: "absolute",
          top: "-5px",
          right: "-5px",
          width: "auto",
          height: "150px",
          pointerEvents: "none",
        }}
      />
      <img
        src={borderImagePath}
        alt="certificate-bg"
        style={{
          position: "absolute",
          top: "-5px",
          left: "-5px",
          width: "auto",
          height: "150px",
          zIndex: 0,
          pointerEvents: "none",
          transform: "scaleX(-1)",
        }}
      />
      <img
        src={borderImagePath}
        alt="certificate-bg"
        style={{
          position: "absolute",
          bottom: "-5px",
          left: "-5px",
          width: "auto",
          height: "150px",
          zIndex: 0,
          pointerEvents: "none",
          transform: "scaleX(-1) scaleY(-1)",
        }}
      />
      <img
        src={borderImagePath}
        alt="certificate-bg"
        style={{
          position: "absolute",
          bottom: "-5px",
          right: "-5px",
          width: "auto",
          height: "150px",
          zIndex: 0,
          pointerEvents: "none",
          transform: "scaleY(-1)",
        }}
      />
      <img
        src={TaxRISLogo}
        alt="logo-bg"
        style={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: "auto",
          height: "600px",
          zIndex: 0,
          pointerEvents: "none",
          opacity: 0.03,
        }}
      />

      <div
        style={{
          fontFamily: "'Phetsarath OT','Noto Sans Lao','Times New Roman',serif",
          fontSize: `${fs}px`,
          lineHeight: 1.75,
          color: "#111",
          position: "relative",
          zIndex: 10,
        }}
      >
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
          <p style={{ fontWeight: 700, fontSize: "11px", marginTop: 4 }}>
            ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
          </p>
          <p style={{ fontWeight: 600, fontSize: "11px" }}>
            ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ວັດທະນະຖາວອນ
          </p>
        </div>

        {/* ═══ SUB-HEADER (Left/Right) ═══ */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 24,
            marginBottom: 24,
            fontSize: "11px",
          }}
        >
          <div style={{ textAlign: "center", width: "150px" }}>
            <p style={{ fontWeight: 700 }}>ກະຊວງການເງິນ</p>
            <p style={{ fontWeight: 700 }}>ກົມສ່ວຍສາອາກອນ</p>
          </div>
          <div style={{ textAlign: "right" }}>
            <p>
              {/* Legacy rows stored just the numeric part ("0312") — the
                  formatter appends "/ກສອ" for them. New rows now carry
                  the full ref the officer typed (e.g. "0312/ກສອ" or a
                  different agency code) and render as-is. */}
              ເລກທີ:{" "}
              <FillSlot
                value={formatCertRef(calc.certDocNumber)}
                minWidth={80}
              />
            </p>
            <p>
              ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ:{" "}
              <FillSlot
                value={
                  calc.certDocDate
                    ? laoDateFull(parseDate(calc.certDocDate))
                    : ""
                }
                minWidth={110}
              />
            </p>
          </div>
        </div>

        {/* ═══ TITLE ═══ */}
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <p
            style={{
              fontWeight: 700,
              fontSize: "14px",
              textDecoration: "underline",
            }}
          >
            ໃບຢັ້ງຢືນ
          </p>
          <p style={{ fontWeight: 700, fontSize: "14px", marginTop: 8 }}>
            ການມອບເງິນຄ່າຊັບພະຍາກອນ{mineralLabel}
          </p>
          <p style={{ fontWeight: 700, fontSize: "14px" }}>
            (ຄັ້ງທີ {periodNumber} ປະຈຳປີ {periodYear})
          </p>
        </div>

        {/* ═══ REFERENCE POINTS ═══ */}
        <div style={{ textAlign: "justify", marginBottom: 16, fontSize: "12px" }}>
          <div style={{ display: "flex", marginBottom: 4 }}>
            <span style={{ marginRight: 8 }}>-</span>
            <span>
              ອີງຕາມ ຂໍ້ຕົກລົງຂອງລັດຖະມົນຕີກະຊວງການເງິນ ສະບັບເລກທີ 2999/ກງ,
              ລົງວັນທີ 22 ສິງຫາ 2024 ວ່າດ້ວຍການຈັດຕັ້ງ ແລະ ການເຄື່ອນໄຫວ
              ຂອງກົມສ່ວຍສາອາກອນ;
            </span>
          </div>
          <div style={{ display: "flex", marginBottom: 4 }}>
            <span style={{ marginRight: 8 }}>-</span>
            <span>
              ອີງຕາມ ຄຳແນະນຳ ຂອງລັດຖະມົນຕີກະຊວງການເງິນ ສະບັບເລກທີ 3333/ກງ,
              ລົງວັນທີ 18 ກັນຍາ 2024;
            </span>
          </div>
          <div style={{ display: "flex", marginBottom: 4 }}>
            <span style={{ marginRight: 8 }}>-</span>
            <span>
              ອີງຕາມ ໜັງສືແຈ້ງຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ{" "}
              ຂອງກົມຄຸ້ມຄອງບໍ່ແຮ່ ສະບັບເລກທີ{" "}
              <strong>{salesNoticeNumber || "(-)"}</strong>, ລົງວັນທີ{" "}
              <strong>{salesNoticeDate ? shortDate(salesNoticeDate) : "(-)"}</strong>;
            </span>
          </div>
          <div style={{ display: "flex", marginBottom: 4 }}>
            <span style={{ marginRight: 8 }}>-</span>
            <span>
              ອີງຕາມ ໜັງສືຄິດໄລ່ ຄ່າຊັບພະຍາກອນ<strong>{mineralLabel}</strong> (ຄັ້ງທີ{" "}
              <strong>{periodNumber}</strong> ປະຈຳປີ <strong>{periodYear}</strong>), ສະບັບເລກທີ{" "}
              <strong>{calcLetterNumber || "(-)"}</strong>, ລົງວັນທີ <strong>{shortDate(calcLetterDate)}</strong>.
            </span>
          </div>
        </div>

        {/* ═══ BODY TEXT ═══ */}
        <div
          style={{
            textAlign: "justify",
            textIndent: "40px",
            marginBottom: 16,
            lineHeight: 1.8,
            fontSize: "12px",
          }}
        >
          ກົມສ່ວຍສາອາກອນ ກະຊວງການເງິນ ຂໍຢັ້ງຢືນວ່າ: ບໍລິສັດ{" "}
          <strong>{calc.company}</strong> ຈຳກັດຜູ້ດຽວ, ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ{" "}
          <strong>{calc.companyTin}</strong>, ເບີໂທ{" "}
          <strong>{companyPhone}</strong>, ໄດ້ອອກໃບຄິດໄລ່ຄ່າຊັບພະຍາກອນ{" "}
          <strong>{mineralLabel}</strong> (ຄັ້ງທີ <strong>{periodNumber}</strong> ປະຈຳປີ{" "}
          <strong>{periodYear}</strong>){" "}
          {mineralRows.length <= 1 ? (
            <>
              ຄຸນນະພາບ <strong>{mineralRows[0]?.quality || item?.quality || 0}%</strong>,
              ຈຳນວນ <strong>{formatQuantity2dp(String(calc.quantity ?? ""))}</strong>,
            </>
          ) : (
            <>
              ປະກອບດ້ວຍ{" "}
              {mineralRows.map((r, idx) => (
                <span key={`${r.mineral}-${idx}`}>
                  ແຮ່ <strong>{r.mineral}</strong> ຄຸນນະພາບ{" "}
                  <strong>{r.quality || 0}%</strong> ຈຳນວນ{" "}
                  <strong>
                    {formatQuantity2dp(r.quantity)}
                    {r.unit ? ` ${r.unit}` : ""}
                  </strong>
                  {idx < mineralRows.length - 1 ? ", " : ", "}
                </span>
              ))}
            </>
          )}{" "}
          ໄດ້ມອບເງິນຄ່າຊັບພະຍາກອນ
          <strong>{mineralLabel}</strong>ຈຳນວນ <strong>{formattedValue}</strong> ໂດລາສະຫະລັດ,
          ໂດຍອ້າງອີງເສັ້ນທາງການຂົນສົ່ງຈາກ <FillSlot value={routeOrigin} minWidth={180} />
          {exportCheckpoint && (
            <>
              {" "}ສົ່ງອອກຜ່ານດ່ານ <strong>{exportCheckpoint}</strong>
            </>
          )}
          {transitCountry && (
            <>
              {" "}ຜ່ານປະເທດ <strong>{transitCountry}</strong>
            </>
          )}{" "}
          ໄປຫາ <FillSlot value={routeDestination} minWidth={120} />{" "}
          ຕາມເອກະສານປະກອບ ລາຍລະອຽດ ດັ່ງນີ້:
        </div>

        {/* ═══ BULLETS ═══ */}
        <div style={{ paddingLeft: "40px", marginBottom: 16, lineHeight: 1.8, fontSize: "12px" }}>
          <div style={{ display: "flex" }}>
            <span style={{ marginRight: 8 }}>✔</span>
            <span>
              ເລກບາໂຄດໃບແຈ້ງມອບ:{" "}
              {taxrisTrackingNumber ? (
                <strong style={{ textDecoration: "underline" }}>
                  {taxrisTrackingNumber}
                </strong>
              ) : (
                <span
                  style={{
                    display: "inline-block",
                    minWidth: 140,
                    color: "#888",
                    letterSpacing: "2px",
                    position: "relative",
                    top: "4px",
                  }}
                >
                  ································
                </span>
              )}
              , ລົງວັນທີ{" "}
              <strong>
                {shortDate(
                  calc.taxrisTrackingDate
                    ? parseDate(calc.taxrisTrackingDate)
                    : createdDate,
                )}
              </strong>;
            </span>
          </div>
          <div style={{ display: "flex" }}>
            <span style={{ marginRight: 8 }}>✔</span>
            <span>
              ເລກທີໃບຮັບເງິນ{" "}
              {taxrisPaymentRef ? (
                <strong style={{ textDecoration: "underline" }}>
                  {taxrisPaymentRef}
                </strong>
              ) : (
                <span
                  style={{
                    display: "inline-block",
                    minWidth: 140,
                    color: "#888",
                    letterSpacing: "2px",
                    position: "relative",
                    top: "4px",
                  }}
                >
                  ································
                </span>
              )}
              , ລົງວັນທີ <strong>{shortDate(taxrisDate)}</strong>;
            </span>
          </div>
          {showMineralBreakdown &&
            mineralTotals.map((m) => (
              <div key={m.label} style={{ display: "flex" }}>
                <span style={{ marginRight: 8 }}>✔</span>
                <span>
                  ມູນຄ່າລວມ ຂອງ{m.label} ເປັນສະກຸນເງິນຕາຕ່າງປະເທດ:{" "}
                  <strong>{formatUsd(m.total)}</strong> ໂດລາສະຫະລັດ;
                </span>
              </div>
            ))}
          <div style={{ display: "flex" }}>
            <span style={{ marginRight: 8 }}>✔</span>
            <span>
              ມອບພັນທະລວມທັງໝົດ ເປັນສະກຸນເງິນຕາຕ່າງປະເທດ:{" "}
              <strong>{formattedValue}</strong> ໂດລາສະຫະລັດ;
            </span>
          </div>
          <div style={{ display: "flex" }}>
            <span style={{ marginRight: 8 }}>✔</span>
            <span>
              ຮວມເປັນຕົວໜັງສື:{" "}
              <strong>({amountInWords})</strong>.
            </span>
          </div>
        </div>

        {/* ═══ CONCLUSION ═══ */}
        <div
          style={{
            textAlign: "justify",
            textIndent: "40px",
            marginBottom: 32,
            fontSize: "12px",
          }}
        >
          ດັ່ງນັ້ນ, ຈຶ່ງອອກໃບຢັ້ງຢືນການມອບພັນທະ<strong>{mineralLabel}</strong> ສະບັບນີ້
          ເພື່ອເປັນຫຼັກຖານ.
        </div>

        {/* ═══ SIGNATURE ═══ */}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginTop: 20,
          }}
        >
          <div style={{ textAlign: "center", width: "250px" }}>
            <p style={{ fontWeight: 700, marginBottom: oblSig ? 8 : 120 }}>
              ຫົວໜ້າກົມ
            </p>
            {oblSig ? (
              <div>
                <div
                  style={{
                    position: "relative",
                    height: 88,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {oblSig.stampImage && (
                    <img
                      src={oblSig.stampImage}
                      alt=""
                      style={{
                        position: "absolute",
                        left: "50%",
                        top: "50%",
                        transform: "translate(-50%, -50%)",
                        width: 96,
                        height: 96,
                        objectFit: "contain",
                        opacity: 0.9,
                      }}
                    />
                  )}
                  <img
                    src={oblSig.signatureImage}
                    alt="ລາຍເຊັນ"
                    style={{
                      position: "relative",
                      maxWidth: 150,
                      maxHeight: 72,
                      objectFit: "contain",
                    }}
                  />
                </div>
                <p style={{ fontWeight: 700 }}>{oblSig.approverName}</p>
                <p style={{ fontSize: "0.85em", color: "#475569" }}>
                  ລົງວັນທີ {formatSignedDate(oblSig.signedAt)}
                </p>
              </div>
            ) : (
              <span
                style={{
                  display: "inline-block",
                  minWidth: 180,
                  color: "#888",
                  letterSpacing: "2px",
                  position: "relative",
                  top: "4px",
                }}
              >
                ········································
              </span>
            )}
          </div>
        </div>
        {calc.verify?.cer ? (
          <div
            style={{ display: "flex", justifyContent: "flex-end", marginTop: 28 }}
          >
            <DocumentQrStamp
              variant="inline"
              url={calc.verify.cer.url}
              code={calc.verify.cer.code}
              createdAt={calc.createdAt}
            />
          </div>
        ) : null}
      </div>
      {/* ═══ FOOTER ═══ */}
      <div
        style={{
          position: "absolute",
          bottom: "5%",
          left: "50%",
          transform: "translate(-50%, 50%)",
          textAlign: "center",
          fontSize: "0.6em",
          lineHeight: 1.4,
          fontWeight: 700,
          width: "100%",
        }}
      >
        <p>
          Ministry of Finance, Tax Department 23 Singha Road, Saysetha District,
          Vientiane Capital, Lao PDR
        </p>
        <p>Tel: 856-21-217025, 020 96328855 http://taxservice.mof.gov.la</p>
      </div>
    </div>
  );
}

/**
 * Renders a value as bold text when present; otherwise renders a dotted
 * underline placeholder so the printed cert has room for handwriting.
 */
function FillSlot({
  value,
  minWidth = 100,
}: {
  value: string;
  minWidth?: number;
}) {
  if (value) return <strong>{value}</strong>;
  // An empty inline-block has no in-flow baseline, so browsers (and
  // worse, the html2canvas-backed PDF export) place the dotted border
  // near the top of the line instead of at the text baseline. Filling
  // the box with a non-breaking space gives it a real baseline so the
  // underline sits flush with the surrounding "ເລກທີ" / "ວັນທີ" text.
  return (
    <span
      style={{
        display: "inline-block",
        minWidth,
        color: "#888",
        letterSpacing: "2px",
        position: "relative",
        top: "4px",
      }}
    >
      {"·".repeat(Math.max(6, Math.round(minWidth / 4)))}
    </span>
  );
}
