import { useQuery } from "@tanstack/react-query";
import laoEmblemPath from "@assets/Emblem_of_Laos.png_1774981900452.webp";
import {
  cleanCompanyPhone,
  type SavedCalculation,
} from "@/lib/calculationStore";
import {
  DEFAULT_LEGAL_REFS,
  DEFAULT_SIGNERS,
  ISSUING_AUTHORITY,
  RESOURCE_FEE_RATE_REF,
  getQuarterLabel,
} from "@/lib/letterConfig";
import {
  FORMULA_CONFIG_API,
  fetchFormulaConfig,
  getPriceSourceUrl,
  type FormulaConfigPayload,
} from "@/lib/formulaConfig";
import { DocumentQrStamp } from "@/components/DocumentQrStamp";
import {
  getCalcLetterSignatures,
  formatSignedDate,
  type LetterColumn,
  type InjectedSignature,
} from "@/lib/eSignature";

// ── Lao number → words (ໂດລາ) ────────────────────────────────────────
// Lifted from CreateResourceCalculationPage so the official letter can
// print the "ຈຳນວນເງິນເປັນຕົວໜັງສື" line below the calc tables. We
// emit the US-dollar currency phrase "ໂດລາສະຫະລັດ" specifically (not
// the generic "ໂດລາ") to match government letter conventions.
const LAO_DIGITS = [
  "ສູນ",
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
function intToLaoWords(num: number): string {
  if (!Number.isFinite(num) || num < 0) return "";
  if (num === 0) return "ສູນ";
  let n = Math.floor(num);
  let result = "";
  if (n >= 1_000_000) {
    const m = Math.floor(n / 1_000_000);
    result += intToLaoWords(m) + "ລ້ານ";
    n %= 1_000_000;
  }
  if (n >= 100_000) {
    const s = Math.floor(n / 100_000);
    result += LAO_DIGITS[s] + "ແສນ";
    n %= 100_000;
  }
  if (n >= 10_000) {
    const m = Math.floor(n / 10_000);
    result += LAO_DIGITS[m] + "ໝື່ນ";
    n %= 10_000;
  }
  if (n >= 1_000) {
    const t = Math.floor(n / 1_000);
    result += LAO_DIGITS[t] + "ພັນ";
    n %= 1_000;
  }
  if (n >= 100) {
    const h = Math.floor(n / 100);
    result += LAO_DIGITS[h] + "ຮ້ອຍ";
    n %= 100;
  }
  if (n >= 20 && n < 30) {
    // 20–29 uses the special word "ຊາວ" — Lao reads 20 as ຊາວ,
    // 21 as ຊາວເອັດ, 22 as ຊາວສອງ… NOT "ສອງສິບ" (that's a Thai-style
    // construction that doesn't exist in spoken Lao).
    result += "ຊາວ";
    n %= 10;
  } else if (n >= 20) {
    const t = Math.floor(n / 10);
    result += LAO_DIGITS[t] + "ສິບ";
    n %= 10;
  } else if (n >= 10) {
    result += "ສິບ";
    n %= 10;
  }
  if (n > 0) {
    // 11 = ສິບເອັດ, 21 = ຊາວເອັດ, 31 = ສາມສິບເອັດ. Plain 1 stays "ໜຶ່ງ".
    if (n === 1 && result.length > 0) {
      result += "ເອັດ";
    } else {
      result += LAO_DIGITS[n];
    }
  }
  return result;
}
function laoUsdWords(value: number): string {
  if (!Number.isFinite(value) || value < 0) return "";
  // Canonicalize via toFixed(2) so values like 35,645.94 don't lose a
  // cent to IEEE 754 drift. The old subtract-and-multiply approach
  // computed `(35645.94 - 35645) * 100` as 93.9999... and floored to
  // 93 cents, printing "ເກົ້າສິບສາມເຊັນ" instead of "ເກົ້າສິບສີ່ເຊັນ".
  const [intStr, decStr = "0"] = value.toFixed(2).split(".");
  const intPart = parseInt(intStr, 10);
  const decimalPart = parseInt(decStr, 10);
  let result = intToLaoWords(intPart) + "ໂດລາສະຫະລັດ";
  if (decimalPart > 0) {
    result += " ແລະ " + intToLaoWords(decimalPart) + "ເຊັນ";
  }
  return result;
}

const formatNum = (n: number) =>
  isNaN(n) || n === 0
    ? "0"
    : n.toLocaleString("en-US", {
      minimumFractionDigits: n % 1 !== 0 ? 2 : 0,
      maximumFractionDigits: 2,
    });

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
  /**
   * Live preview of the pending approver's enrolled signature, shown at low
   * opacity with a "ຕົວຢ່າง" watermark before they actually sign. A committed
   * eSignature on the workflow step always takes precedence.
   */
  signaturePreview?: import("@/lib/eSignature").InjectedSignature | null;
}

export default function ResourceCalcLetter({
  calc,
  zoom = 100,
  signaturePreview = null,
}: Props) {
  // Guard malformed snapshots (legacy records or partial saves where `items`
  // is null/missing). Without this, the basis reducers (`calc.items.reduce`)
  // crash and take the whole detail page down — and orphaned records do
  // exist in the wild from earlier migrations.
  if (!Array.isArray(calc.items) || calc.items.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-gray-500">
        ບໍ່ມີລາຍການແຮ່ໃນເອກະສານນີ້
      </div>
    );
  }
  const itemContractNumber = calc.items?.[0]?.contractNumber?.trim();
  const itemDate = calc.items?.[0]?.date?.trim();
  const createdDate = parseDate(calc.createdAt);
  const companyPhone = cleanCompanyPhone(calc.companyPhone, calc.companyTin);
  // Letter ref number / date — staff fills these in via the OBL re-check
  // modal. When empty, the header keeps the dotted underline so the printed
  // form can be hand-filled instead.
  const docNum = calc.letterDocNumber?.trim() || "";
  const docDateStr = calc.letterDocDate?.trim();
  const docDateDisplay = docDateStr ? laoDateFull(parseDate(docDateStr)) : "";
  const mineral = calc.items[0]?.mineralLabel || "ແຮ່ທາດ";

  const { data: formulaConfig } = useQuery<FormulaConfigPayload>({
    queryKey: ["/api/system-config", "formula_config"],
    queryFn: fetchFormulaConfig,
    staleTime: 30_000,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
  });
  const totalQty = calc.items.reduce(
    (s, i) => s + (parseFloat(i.quantity) || 0),
    0,
  );
  const totalSales = calc.items.reduce((s, i) => s + (i.salesValue || 0), 0);
  const grandTotal =
    calc.grandTotalNumeric ||
    calc.items.reduce((s, i) => s + (i.totalValue || 0), 0);

  // ── Group items by mineral type ─────────────────────────────────────
  // The official letter renders a separate "basis" + "calc" table block
  // per mineral so reviewers can verify per-mineral inputs (quality,
  // moisture, market price are mineral-specific). Single-mineral calcs
  // produce one block; multi-mineral calcs produce N blocks.
  const itemsByMineral = (() => {
    const groups = new Map<
      string,
      { label: string; items: typeof calc.items }
    >();
    for (const it of calc.items) {
      // Group by user-facing mineral label first so legacy data
      // where two items share a label but have drifted mineralType
      // strings (e.g., "diamond_concentrate" vs "diamond") still
      // collapse into one block on the letter.
      const labelRaw = (it.mineralLabel || it.mineralType || "ແຮ່ທາດ").trim();
      const key = labelRaw.toLowerCase();
      const label = it.mineralLabel || it.mineralType || "ແຮ່ທາດ";
      const existing = groups.get(key);
      if (existing) {
        existing.items.push(it);
      } else {
        groups.set(key, { label, items: [it] });
      }
    }
    return Array.from(groups.entries()).map(([key, g]) => ({
      key,
      label: g.label,
      items: g.items,
      totalQty: g.items.reduce(
        (s, i) => s + (parseFloat(i.quantity) || 0),
        0,
      ),
      totalSales: g.items.reduce((s, i) => s + (i.salesValue || 0), 0),
      totalFee: g.items.reduce((s, i) => s + (i.totalValue || 0), 0),
      // Per-mineral basis values pulled from the first item of the
      // group. Items within the same mineral share the same basis
      // numbers (quality / moisture / market price) by data-entry
      // convention.
      basis: {
        quality: parseFloat(g.items[0]?.quality || "0"),
        moisture: parseFloat(g.items[0]?.moisture || "0"),
        marketPrice: parseFloat(
          (g.items[0]?.marketPrice || "0").replace(/,/g, ""),
        ),
        unitPrice: g.items[0]?.unitPrice || 0,
        rate: g.items[0]?.rate || 0,
        priceDate: g.items[0]?.priceDate || "",
      },
    }));
  })();
  const isMultiMineral = itemsByMineral.length > 1;

  // Joined mineral label for header/intro lines that previously hard-
  // coded items[0]'s mineralLabel. Lao convention: comma between
  // earlier entries, "ແລະ" before the last one.
  const mineralTitle = (() => {
    const names = itemsByMineral.map((g) => g.label).filter(Boolean);
    if (names.length === 0) return mineral; // legacy fallback
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} ແລະ ${names[1]}`;
    return `${names.slice(0, -1).join(", ")} ແລະ ${names[names.length - 1]}`;
  })();

  // Resolve signers: caller-provided override > config defaults.
  // The 3rd signer (calculator) gets its `name` overridden by `calc.createdBy`
  // so the actual logged-in creator is shown; the role/title fall back to config.
  const baseSigners = calc.signers ?? DEFAULT_SIGNERS;
  const [directorSigner, sectionSigner, calcSigner] = baseSigners;

  // OTP-verified e-signature applied at CAL approval. Only the approver's own
  // column is filled (base64 inline so it survives html2canvas/print). The
  // director column also overlays the stamp. `signaturePreview` (below) lets
  // the pending approver see where their signature will land before signing.
  // Each column fills independently from its own OTP-signed approve step
  // (officer→creator, section_head→section, director→director). Every filled
  // column overlays its signer's stamp (all three sign + stamp). base64 inline
  // so it survives html2canvas/print. `signaturePreview` lets the pending
  // approver see where their signature will land before signing.
  const committedSigs = getCalcLetterSignatures(calc.workflowSteps);
  const activeSigFor = (column: LetterColumn): InjectedSignature | null => {
    const committed = committedSigs[column];
    if (committed) return committed;
    if (signaturePreview && signaturePreview.column === column)
      return signaturePreview;
    return null;
  };
  const renderSignatureImgs = (column: LetterColumn) => {
    const sig = activeSigFor(column);
    if (!sig) return null;
    const isPreview = !committedSigs[column];
    return (
      <div
        style={{
          position: "absolute",
          left: "50%",
          top: "40%",
          transform: "translate(-50%, -50%)",
          pointerEvents: "none",
          opacity: isPreview ? 0.4 : 1,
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
              width: 82,
              height: 82,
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
            maxWidth: 120,
            maxHeight: 58,
            objectFit: "contain",
          }}
        />
        {isPreview && (
          <span
            style={{
              position: "absolute",
              left: "50%",
              bottom: -10,
              transform: "translateX(-50%)",
              fontSize: 8,
              color: "#9ca3af",
              whiteSpace: "nowrap",
            }}
          >
            ຕົວຢ່າງ
          </span>
        )}
      </div>
    );
  };
  const renderSignatureCaption = (column: LetterColumn) => {
    const sig = committedSigs[column];
    if (!sig) return null;
    return (
      <p style={{ fontSize: "0.82em", marginTop: 2, lineHeight: 1.3 }}>
        {sig.approverName}
        <br />
        <span style={{ color: "#475569" }}>
          ລົງວັນທີ {formatSignedDate(sig.signedAt)}
        </span>
      </p>
    );
  };
  const creatorName =
    calc.createdBy || calcSigner?.name || DEFAULT_SIGNERS[2].name;

  // The 3rd legal-ref line ("ອີງຕາມໜັງສືແຈ້ງຈຳໜ່າຍ ... ສະບັບເລກທີ ___, ລົງວັນທີ ___")
  // is rendered specially: when the create form provided a contract number /
  // date (items[0].contractNumber / items[0].date) we fill them inline; if
  // missing we render dotted underlines so the form can still be hand-filled.
  const baseLegalRefs = calc.legalRefs ?? DEFAULT_LEGAL_REFS;
  const legalRefs = baseLegalRefs;
  // Period number ("ຄັ້ງທີ"). Open-ended count from the form; fall back
  // to deriving the calendar quarter (1-4) from createdAt only when
  // there's no explicit value on the saved calculation.
  const periodNumber: number =
    typeof calc.quarter === "number" && calc.quarter > 0
      ? calc.quarter
      : (() => {
          const qLabel = getQuarterLabel(createdDate);
          return ["I", "II", "III", "IV"].indexOf(qLabel) + 1 || 1;
        })();
  const periodYear =
    calc.calculationYear ?? createdDate.getFullYear();

  const fs = zoom <= 75 ? 10 : zoom <= 100 ? 12 : 13.5;

  const tdStyle: React.CSSProperties = {
    border: "1px solid #333",
    padding: "4px 8px",
    textAlign: "center" as const,
  };
  const tdSeqStyle: React.CSSProperties = {
    ...tdStyle,
    padding: "4px 6px",
    width: 1,
    whiteSpace: "nowrap",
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
      className="mts-printable-doc font-phetsarath bg-white dark:bg-white dark:bg-[#1a1d2e] text-black w-full"
      style={{
        fontFamily: "'Phetsarath OT','Noto Sans Lao','Times New Roman',serif",
        fontSize: `${fs}px`,
        lineHeight: 1.5,
        // Force white printable surface + light color-scheme so the document
        // never renders dark when viewed/printed in the app's dark theme.
        backgroundColor: "#ffffff",
        colorScheme: "light",
        color: "#111",
        position: "relative",
      }}
    >
      <div>
        {/* Intro block (header → company paragraph) is treated as a
           single page section so smart pagination keeps the letter's
           opening matter together instead of splitting it across pages. */}
        <div data-page-section="intro">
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

        {/* ═══ ORG + DOC NUMBER ═══ */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginTop: 14,
            marginBottom: 8,
            fontSize: "11px",
          }}
        >
          <div style={{ lineHeight: 2 }}>
            <p style={{ fontWeight: 700 }}>{ISSUING_AUTHORITY.ministry}</p>
            <p style={{ fontWeight: 700 }}>{ISSUING_AUTHORITY.department}</p>
          </div>
          <div style={{ textAlign: "right", lineHeight: 2 }}>
            <p>
              ເລກທີ:{" "}
              {docNum ? (
                <span style={{ fontWeight: 700, color: "#000" }}>{docNum}</span>
              ) : (
                <span
                  style={{
                    display: "inline-block",
                    minWidth: 90,
                    color: "#888",
                    letterSpacing: "2px",
                    position: "relative",
                    top: "4px",
                  }}
                >
                  ······················
                </span>
              )}
              {" /ກສອ"}
            </p>
            <p>
              {ISSUING_AUTHORITY.city}, ວັນທີ:{" "}
              {docDateDisplay ? (
                <span style={{ fontWeight: 700, color: "#000" }}>
                  {docDateDisplay}
                </span>
              ) : (
                <span
                  style={{
                    display: "inline-block",
                    minWidth: 110,
                    color: "#888",
                    letterSpacing: "2px",
                    position: "relative",
                    top: "4px",
                  }}
                >
                  ··························
                </span>
              )}
            </p>
          </div>
        </div>

        {/* ═══ TITLE ═══ */}
        <div
          style={{
            textAlign: "center",
            margin: "0 0 10px",
          }}
        >
          <p
            style={{
              fontWeight: 700,
              fontSize: "14px",
              letterSpacing: "0.04em",
            }}
          >
            ໜັງສືຄິດໄລ່
          </p>
          <p style={{ fontWeight: 700, fontSize: "14px", marginTop: 2 }}>
            ຄ່າຊັບພະຍາກອນແຮ່{mineralTitle}
          </p>
          <p
            style={{
              fontWeight: 700,
              fontSize: "14px",
              marginTop: 4,
              letterSpacing: "0.01em",
            }}
          >
            ຄັ້ງທີ {periodNumber} ປະຈຳປີ {periodYear}
          </p>
        </div>

        {/* ═══ LEGAL BASIS ═══ */}
        <div
          style={{
            fontSize: "12px",
            lineHeight: 1.7,
            marginBottom: 8,
            paddingLeft: 12,
          }}
        >
          {legalRefs.map((ref, idx) => (
            <p key={idx} style={{ textIndent: "-12px", marginBottom: "4px" }}>
              {idx === 2 ? (
                <>
                  - ອີງຕາມໜັງສືແຈ້ງຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ ຂອງກົມຄຸ້ມຄອງບໍ່ແຮ່ ສະບັບເລກທີ{" "}
                  {itemContractNumber ? (
                    <span style={{ fontWeight: 700, color: "#000" }}>
                      {itemContractNumber}
                    </span>
                  ) : (
                    <span
                      style={{
                        display: "inline-block",
                        minWidth: 90,
                        color: "#888",
                        letterSpacing: "2px",
                        position: "relative",
                        top: "4px",
                      }}
                    >
                      ······················
                    </span>
                  )}
                  , ລົງວັນທີ{" "}
                  {itemDate ? (
                    <span style={{ fontWeight: 700, color: "#000" }}>
                      {laoDateFull(parseDate(itemDate))}
                    </span>
                  ) : (
                    <span
                      style={{
                        display: "inline-block",
                        minWidth: 130,
                        color: "#888",
                        letterSpacing: "2px",
                        position: "relative",
                        top: "4px",
                      }}
                    >
                      ······························
                    </span>
                  )}
                  ;
                </>
              ) : (
                <>- {ref.text}</>
              )}
            </p>
          ))}
        </div>

        {/* ═══ COMPANY PARAGRAPH ═══ */}
        <div style={{ fontSize: "12px", lineHeight: 1.7, marginBottom: 10 }}>
          <p style={{ textIndent: "40px" }}>
            ກົມສ່ວຍສາອາກອນ ເຫັນດີໃຫ້ ບໍລິສັດ <strong>{calc.company}</strong>{" "}
            ເລກປະຈຳຕົວເສຍອາກອນ: <strong>{calc.companyTin || "(-)"}</strong>;
            ເບີໂທ: <strong>{companyPhone || "(-)"}</strong>{" "}
            ມອບຄ່າຊັບພະຍາກອນແຮ່<strong>{mineralTitle}</strong> ລະອຽດດັ່ງນີ້:
          </p>
        </div>
        </div>
        {/* End intro page-section */}

        {/* ═══ I+II. PER-MINERAL TABLES ═══
           When the calculation has multiple minerals, each gets its
           own basis + calc table block. Single-mineral calcs render
           one block as before (no extra section heading). The basis
           table only renders rows for fields the user actually filled
           in — so a mineral without moisture/quality entered just
           collapses those rows. */}
        {itemsByMineral.map((g, gIdx) => {
          const groupQtyUnitShort =
            g.items[0]?.quantityUnit === "gram"
              ? "ກຣາມ"
              : g.items[0]?.quantityUnit === "oz"
                ? "ອອນ"
                : "ໂຕນ";

          return (
            <div
              key={g.key}
              data-page-section={`mineral-${g.key}`}
              style={{
                marginBottom: 12,
                pageBreakInside: "avoid",
                breakInside: "avoid",
              }}
            >
              {/* Mineral group label — only when there's more than
                 one mineral, to avoid a redundant heading on simple
                 single-mineral letters. */}
              {isMultiMineral && (
                <p
                  style={{
                    fontWeight: 700,
                    fontSize: "0.91em",
                    marginBottom: 6,
                    textDecoration: "underline",
                  }}
                >
                  {gIdx + 1}. ປະເພດແຮ່: {g.label}
                </p>
              )}

              {/* Calc table — rows of items for THIS mineral only.
                 data-summary-ignore prevents TableSummaryEnhancer
                 from appending its global "ລວມ" footer row (which
                 would sum every column including market price /
                 unit price, producing meaningless totals). */}
              <div
                style={{
                  // Keep the calc title + header + rows + total together.
                  // Without this, when the outer mineral section can't fit
                  // on the remaining page space, the browser splits this
                  // table — leaving the column header orphaned at the
                  // bottom of one page with the data on the next.
                  pageBreakInside: "avoid",
                  breakInside: "avoid",
                }}
              >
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
                  data-summary-ignore
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    fontSize: "0.82em",
                    pageBreakInside: "avoid",
                    breakInside: "avoid",
                  }}
                >
                  <thead>
                    <tr>
                      <th
                        style={{
                          ...thStyle,
                          width: 1,
                          whiteSpace: "nowrap",
                          padding: "5px 6px",
                        }}
                        rowSpan={2}
                      >
                        ລ/ດ
                      </th>
                      <th style={thStyle} rowSpan={2}>
                        ປະເພດແຮ່ທາດ
                      </th>
                      <th style={{ ...thStyle, fontWeight: 700 }}>
                        ຈຳນວນ
                        <br />({groupQtyUnitShort === "ໂຕນ" ? "ໂຕນ" : groupQtyUnitShort})
                      </th>
                      <th style={{ ...thStyle, fontWeight: 700 }}>
                        ລາຄາ
                        <br />
                        (ໂດລາ/{groupQtyUnitShort === "ໂຕນ" ? "ໂຕນ" : groupQtyUnitShort})
                      </th>
                      <th style={{ ...thStyle, fontWeight: 700 }}>
                        ມູນຄ່າ
                        <br />
                        ຈຳໜ່າຍ
                        <br />
                        (ໂດລາ)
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
                    </tr>
                    <tr>
                      <th style={{ ...thStyle, fontWeight: 500, padding: 4 }}>
                        1
                      </th>
                      <th style={{ ...thStyle, fontWeight: 500, padding: 4 }}>
                        2
                      </th>
                      <th style={{ ...thStyle, fontWeight: 500, padding: 4 }}>
                        3=1*2
                      </th>
                      <th style={{ ...thStyle, fontWeight: 500, padding: 4 }}>
                        4
                      </th>
                      <th style={{ ...thStyle, fontWeight: 500, padding: 4 }}>
                        5=3*4
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {g.items.map((item, idx) => {
                      const qty = parseFloat(item.quantity) || 0;
                      const unitP = item.unitPrice || 0;
                      const salesV = item.salesValue || 0;
                      const rate = item.rate || 0;
                      const resourceFee = item.totalValue || 0;
                      return (
                        <tr
                          key={idx}
                          style={{
                            background: idx % 2 === 1 ? "#fafafa" : "white",
                          }}
                        >
                          <td style={tdSeqStyle}>{idx + 1}</td>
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
                          <td style={{ ...tdStyle, textAlign: "center" }}>
                            {rate}%
                          </td>
                          <td
                            style={{
                              ...tdStyle,
                              textAlign: "right",
                              fontWeight: 700,
                            }}
                          >
                            {formatNum(resourceFee)}
                          </td>
                        </tr>
                      );
                    })}
                    {/* Per-mineral total row — sums the rightmost
                       ຄ່າຊັບພະຍາກອນ column. Other columns are merged
                       into the label cell because summing prices /
                       sales values across shipments at different
                       grades isn't meaningful. */}
                    <tr style={{ background: "#f1f5f9" }}>
                      <td
                        colSpan={6}
                        style={{
                          ...tdStyle,
                          textAlign: "right",
                          fontWeight: 700,
                          padding: "5px 8px",
                        }}
                      >
                        ລວມເປັນເງິນທັ້ງໝົດ
                      </td>
                      <td
                        style={{
                          ...tdStyle,
                          textAlign: "right",
                          fontWeight: 700,
                        }}
                      >
                        {formatNum(g.totalFee)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Per-mineral total in Lao words — printed directly
                 below the calc table, right-aligned to sit under
                 the rightmost (ຄ່າຊັບພະຍາກອນ) column so the spelled-
                 out value lines up with its digit value above. */}
              {g.totalFee > 0 && (
                <div
                  style={{
                    fontSize: "0.85em",
                    marginTop: 6,
                    marginBottom: isMultiMineral ? 12 : 16,
                    lineHeight: 1.7,
                    textAlign: "right",
                  }}
                >
                  <p>
                    <span style={{ fontWeight: 700 }}>
                      ຈຳນວນເງິນເປັນຕົວໜັງສືທີ່ຕ້ອງມອບເຂົ້າງົບປະມານແຫ່ງລັດ:
                    </span>{" "}
                    ({laoUsdWords(g.totalFee)});
                  </p>
                </div>
              )}
            </div>
          );
        })}

        {/* Grand total across all minerals — only meaningful when there
           is more than one mineral group, otherwise the single-mineral
           subtotal already covers it. */}
        {isMultiMineral && grandTotal > 0 && (
          <div
            data-page-section="grand-total"
            style={{
              marginTop: 4,
              marginBottom: 20,
              pageBreakInside: "avoid",
              breakInside: "avoid",
            }}
          >
            <table
              data-summary-ignore
              style={{
                width: "100%",
                borderCollapse: "collapse",
                fontSize: "0.85em",
              }}
            >
              <tbody>
                <tr style={{ background: "#e2e8f0" }}>
                  <td
                    style={{
                      ...tdStyle,
                      textAlign: "right",
                      fontWeight: 800,
                      padding: "6px 8px",
                      width: "82%",
                    }}
                  >
                    ການລວມທັງໝົດ (ທຸກປະເພດແຮ່)
                  </td>
                  <td
                    style={{
                      ...tdStyle,
                      textAlign: "right",
                      fontWeight: 800,
                      padding: "6px 8px",
                    }}
                  >
                    {formatNum(grandTotal)}
                  </td>
                </tr>
              </tbody>
            </table>
            <div
              style={{
                fontSize: "0.85em",
                marginTop: 6,
                lineHeight: 1.7,
                textAlign: "right",
              }}
            >
              <p>
                <span style={{ fontWeight: 700 }}>
                  ຈຳນວນເງິນລວມທັງໝົດເປັນຕົວໜັງສື:
                </span>{" "}
                ({laoUsdWords(grandTotal)});
              </p>
            </div>
          </div>
        )}

        {/* ═══ REMARKS & SIGNATURES (Grouped to avoid splitting) ═══ */}
        <div
          data-page-section="remarks-signatures"
          style={{ pageBreakInside: "avoid" }}
        >
          {/* ═══ III. REMARKS ═══ */}
          <div
            style={{
              fontSize: "0.8rem",
              lineHeight: 1.6,
              marginBottom: 14,
            }}
          >
            <p
              style={{
                fontWeight: 700,
                textDecoration: "underline",
                marginBottom: 4,
              }}
            >
              ໝາຍເຫດ:
            </p>
            {/* One market-price bullet per mineral group so multi-
                mineral calcs surface every basis figure that drove
                the per-mineral calc table above. Falls back to the
                top-level item for single-mineral / legacy data. */}
            {itemsByMineral.map((g) => {
              const headItem = g.items[0];
              const mineralTypeForUrl = headItem?.mineralType || "";
              const unitShort =
                headItem?.quantityUnit === "gram"
                  ? "ກຣາມ"
                  : headItem?.quantityUnit === "oz"
                    ? "ອອນ"
                    : "ໂຕນ";
              const priceDate = headItem?.priceDate
                ? parseDate(headItem.priceDate)
                : createdDate;
              return (
                <p key={`mp-${g.key}`}>
                  - ລາຄາຕະຫຼາດໂລກຂອງແຮ່{g.label} ສະເລ່ຍ{" "}
                  <strong>
                    {formatNum(g.basis.marketPrice)} ໂດລາ/{unitShort}
                  </strong>{" "}
                  ອ້າງອີງຕາມ{" "}
                  {(() => {
                    const url = getPriceSourceUrl(
                      formulaConfig,
                      mineralTypeForUrl,
                    );
                    return url ? (
                      <>
                        <span style={{ textDecoration: "underline" }}>
                          {url}
                        </span>{" "}
                        ວັນທີ {shortDate(priceDate)};
                      </>
                    ) : (
                      <span>
                        ລັດຖະບັນຍັດວ່າດ້ວຍອັດຕາຄ່າຊັບພະຍາກອນທຳມະຊາດ
                        ສະບັບເລກທີ 3333/ກອ, ລົງວັນທີ 18 ກັນຍາ 2024;
                      </span>
                    );
                  })()}
                </p>
              );
            })}
            {/* One royalty-rate bullet per mineral group. Rates differ
                by mineral (e.g. gold vs silver) so collapsing them
                hides the actual basis used in the calc above. When the
                admin configured a per-mineral source URL in Formula
                Management we render it as the citation — that's the
                preferred authoritative source. Otherwise we fall back
                to the static legal decree text (RESOURCE_FEE_RATE_REF). */}
            {itemsByMineral.map((g) => (
              <p key={`rt-${g.key}`}>
                - ອັດຕາຄ່າຊັບພະຍາກອນແຮ່{g.label}{" "}
                <strong>{g.basis.rate || 0}%</strong> ຂອງມູນຄ່າຈຳໜ່າຍ
                ອ້າງອີງຕາມ {RESOURCE_FEE_RATE_REF};
              </p>
            ))}
            <p>
              - ພາຍຫຼັງອອກໜັງສືຄິດໄລ່ແລ້ວ ຕ້ອງອອກໃບແຈ້ງມອບ ແລະ
              ຊຳລະເງິນເຂົ້າງົບປະມານແຫ່ງລັດ ພາຍໃນ 15 ວັນ.
            </p>
          </div>

          {/* ═══ SIGNATURES ═══ */}
          <div
            style={{
              fontSize: "0.84em",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                textAlign: "center",
                gap: 16,
              }}
            >
              {/* Sig 1 (LEFT): Director General with official stamp */}
              <div style={{ minWidth: 160, flex: 1 }}>
                <p
                  style={{
                    fontWeight: 700,
                    textDecoration: "underline",
                    marginBottom: 8,
                  }}
                >
                  {directorSigner.role}
                </p>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    marginBottom: 6,
                  }}
                >
                  <div
                    style={{ position: "relative", width: 60, height: 60 }}
                  >
                    {renderSignatureImgs("director")}
                  </div>
                </div>
                {renderSignatureCaption("director")}
              </div>

              {/* Sig 2 (MIDDLE): Section Head */}
              <div style={{ minWidth: 150, flex: 1 }}>
                <p
                  style={{
                    fontWeight: 700,
                    textDecoration: "underline",
                    marginBottom: 8,
                  }}
                >
                  {sectionSigner.role}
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
                      style={{ position: "relative", width: 60, height: 60 }}
                    >
                      {renderSignatureImgs("section")}
                    </div>
                  </div>
                </div>
                {renderSignatureCaption("section")}
              </div>

              {/* Sig 3 (RIGHT): Calculator/Creator with e-Signature badge */}
              <div style={{ minWidth: 150, flex: 1 }}>
                <p
                  style={{
                    fontWeight: 700,
                    textDecoration: "underline",
                    marginBottom: 8,
                  }}
                >
                  {calcSigner.role}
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
                      style={{ position: "relative", width: 60, height: 60 }}
                    >
                      {renderSignatureImgs("creator")}
                    </div>
                  </div>
                </div>
                {renderSignatureCaption("creator")}
              </div>
            </div>
          </div>
        </div>
        {/* End REMARKS & SIGNATURES grouped wrapper */}
      </div>
      {calc.verify?.cal ? (
        <div
          style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}
        >
          <DocumentQrStamp
            variant="inline"
            url={calc.verify.cal.url}
            code={calc.verify.cal.code}
            createdAt={calc.createdAt}
          />
        </div>
      ) : null}
    </div>
  );
}
