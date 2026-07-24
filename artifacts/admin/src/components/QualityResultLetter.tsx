import laoEmblemPath from "@assets/Emblem_of_Laos.png_1774981900452.webp";
import { DocumentQrStamp } from "@/components/DocumentQrStamp";

/**
 * Official ໃບຢັ້ງຢືນຜົນກວດຄຸນນະພາບແຮ່ທາດ (Flow 02).
 *
 * Same printed format as the resource-calculation letter (`ResourceCalcLetter`):
 * Lao government letterhead, bordered data tables, signature block, verify QR.
 */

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

const AUTHORITY = {
  ministry: "ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່",
  department: "ກົມຄຸ້ມຄອງບໍ່ແຮ່",
  city: "ນະຄອນຫຼວງວຽງຈັນ",
  suffix: "ກຄບ",
} as const;

export type LetterAnswer = "pass" | "fail" | "na";

export interface LetterTemplateItem {
  key: string;
  label?: string;
  labelLo?: string;
  labelEn?: string;
  required?: boolean;
  blocksOnFail?: boolean;
  blocks_on_fail?: boolean;
  unit?: string | null;
}

export interface LetterResultItem {
  key: string;
  result: LetterAnswer | null;
  value: unknown;
}

export interface QualityResultLetterData {
  documentNumber: string | null;
  companyName: string | null;
  companyTin: string | null;
  mineral: string | null;
  quantity: string | null;
  unit: string | null;
  lotNumber: string | null;
  destinationCountry: string | null;
  buyer: string | null;
  route: string | null;
  inspectedAt: string | null;
  location: string | null;
  templateItems: LetterTemplateItem[];
  items: LetterResultItem[];
  measurementGroups: unknown;
  outcome: string | null;
  signerName: string | null;
  signerRole: string | null;
  signatureImage: string | null;
  stampImage: string | null;
  signedAt: string | null;
  signedHash: string | null;
  verifyUrl: string | null;
  verifyCode: string | null;
}

interface Props {
  data: QualityResultLetterData;
  /** Drives the base font size so the whole letter scales coherently in `em`. */
  zoom?: number;
}

function parseDate(raw: string): Date {
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? new Date() : d;
}
function laoDateFull(d: Date) {
  return `${d.getDate()} ${LAO_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}
function shortDateTime(raw: string | null): string {
  if (!raw) return "—";
  const d = parseDate(raw);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
function shortDate(raw: string | null): string {
  if (!raw) return "—";
  const d = parseDate(raw);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}
function fmtQty(value: string | null, unit: string | null): string {
  if (value == null || value === "") return "—";
  const n = Number(value);
  const qty = Number.isFinite(n) ? n.toLocaleString(undefined, { maximumFractionDigits: 3 }) : value;
  return unit ? `${qty} ${unit}` : qty;
}
function itemLabel(item: LetterTemplateItem): string {
  return item.labelLo || item.label || item.labelEn || item.key;
}
function answerLabel(result: LetterAnswer | null): string {
  if (result === "pass") return "ຜ່ານ";
  if (result === "fail") return "ບໍ່ຜ່ານ";
  if (result === "na") return "ບໍ່ກ່ຽວຂ້ອງ";
  return "—";
}

const TECHNICAL_SIGNER_ROLE_PATTERN = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/i;

function formatDocumentSignerRole(
  role: string | null | undefined,
  fallback: string,
): string {
  const value = String(role || "").trim();
  if (!value) return fallback;
  return TECHNICAL_SIGNER_ROLE_PATTERN.test(value) ? fallback : value;
}

function valueText(value: unknown): string {
  if (value == null || value === "") return "—";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}
/** Measurement groups are stored as `{ quality: { value: "100" }, ... }`. */
function groupText(value: unknown): string {
  if (value == null) return "—";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (typeof value !== "object" || Array.isArray(value)) return "—";
  const record = value as Record<string, unknown>;
  if (record.value != null && record.value !== "") return String(record.value);
  const parts = Object.entries(record)
    .filter(([, v]) => v != null && v !== "")
    .map(([k, v]) => `${k}: ${String(v)}`);
  return parts.length ? parts.join(", ") : "—";
}

const MEASUREMENT_ROWS: Array<{ key: string; label: string }> = [
  { key: "quality", label: "ຄຸນນະພາບ (quality)" },
  { key: "size", label: "ຂະໜາດ (size)" },
  { key: "concentration", label: "ຄວາມເຂັ້ມຂຸ້ນ (concentration)" },
];

export function QualityResultLetter({ data, zoom = 100 }: Props) {
  const fs = zoom <= 75 ? 10 : zoom <= 100 ? 12 : 13.5;
  const passed = data.outcome === "passed";
  const signed = !!data.signedAt;
  const hasSignatureAssets = Boolean(data.signatureImage || data.stampImage);
  const signerRoleLabel = formatDocumentSignerRole(
    data.signerRole,
    "ຜູ້ຮັບຜິດຊອບການກວດຄຸນນະພາບ",
  );

  const tdStyle: React.CSSProperties = {
    border: "1px solid #333",
    padding: "4px 8px",
    textAlign: "center",
  };
  const tdLeftStyle: React.CSSProperties = { ...tdStyle, textAlign: "left" };
  const thStyle: React.CSSProperties = {
    border: "1px solid #333",
    padding: "5px 8px",
    background: "#fff",
    fontWeight: 600,
    textAlign: "center",
  };
  const tableStyle: React.CSSProperties = {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "0.82em",
  };
  const sectionTitle: React.CSSProperties = {
    fontWeight: 700,
    fontSize: "0.9em",
    marginTop: 14,
    marginBottom: 6,
  };

  const groups =
    data.measurementGroups && typeof data.measurementGroups === "object"
      ? (data.measurementGroups as Record<string, unknown>)
      : {};

  // Print every checklist row the template defines, not just the answered ones —
  // an unanswered required row must be visible on paper, not silently dropped.
  const answerByKey = new Map(data.items.map((i) => [i.key, i]));

  return (
    <div
      className="mts-printable-doc font-phetsarath bg-white dark:bg-white text-black w-full"
      style={{
        fontFamily: "'Phetsarath OT','Noto Sans Lao','Times New Roman',serif",
        fontSize: `${fs}px`,
        lineHeight: 1.5,
        // Force a white printable surface + light color-scheme so the document
        // never renders dark when viewed/printed in the app's dark theme.
        backgroundColor: "#ffffff",
        colorScheme: "light",
        color: "#111",
        position: "relative",
      }}
    >
      <div data-page-section="intro">
        {/* ═══ HEADER ═══ */}
        <div style={{ textAlign: "center", marginBottom: 6 }}>
          <img
            src={laoEmblemPath}
            alt="ກາໝາຍຊາດລາວ"
            style={{ width: 60, height: 60, objectFit: "contain", display: "inline-block" }}
          />
          <p style={{ fontWeight: 700, fontSize: "1em", marginTop: 4 }}>
            ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
          </p>
          <p style={{ fontWeight: 600, fontSize: "0.92em" }}>
            ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ວັດທະນະຖາວອນ
          </p>
          <div style={{ width: 90, height: 1, background: "#111", margin: "8px auto 0" }} />
        </div>

        {/* ═══ ORG + DOC NO ═══ */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 24,
            marginTop: 14,
            fontSize: "0.92em",
          }}
        >
          <div style={{ lineHeight: 2 }}>
            <p style={{ fontWeight: 700 }}>{AUTHORITY.ministry}</p>
            <p style={{ fontWeight: 700 }}>{AUTHORITY.department}</p>
          </div>
          <div style={{ textAlign: "right", lineHeight: 2 }}>
            <p>
              ເລກທີ: <span style={{ fontWeight: 700 }}>{data.documentNumber || "—"}</span>/
              {AUTHORITY.suffix}
            </p>
            <p>
              {AUTHORITY.city}, ວັນທີ:{" "}
              <span style={{ fontWeight: 700 }}>
                {data.signedAt ? laoDateFull(parseDate(data.signedAt)) : "—"}
              </span>
            </p>
          </div>
        </div>

        {/* ═══ TITLE ═══ */}
        <div style={{ textAlign: "center", marginTop: 18 }}>
          <p style={{ fontWeight: 700, fontSize: "1.15em", letterSpacing: "0.04em" }}>
            ໃບຢັ້ງຢືນຜົນກວດຄຸນນະພາບແຮ່ທາດ
          </p>
          <p style={{ fontSize: "0.9em", marginTop: 6 }}>
            ອີງຕາມການກວດຄຸນນະພາບແຮ່ທາດ ລ໊ອດເລກທີ {data.lotNumber || "—"}
          </p>
        </div>

        {/* ═══ COMPANY ═══ */}
        <div style={{ marginTop: 16, fontSize: "0.92em", lineHeight: 1.9 }}>
          <p>
            ຊື່ບໍລິສັດ: <span style={{ fontWeight: 700 }}>{data.companyName || "—"}</span>
          </p>
          <p>ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ (TIN): {data.companyTin || "—"}</p>
        </div>
      </div>

      {/* ═══ 1. LOT DETAILS ═══ */}
      <div data-page-section="lot-details">
        <p style={sectionTitle}>1. ຂໍ້ມູນລາຍການທີ່ກວດ</p>
        <table style={tableStyle}>
          <tbody>
            <tr>
              <td style={{ ...tdLeftStyle, width: "28%", fontWeight: 600 }}>ປະເພດແຮ່</td>
              <td style={tdLeftStyle}>{data.mineral || "—"}</td>
              <td style={{ ...tdLeftStyle, width: "22%", fontWeight: 600 }}>ຈຳນວນ</td>
              <td style={tdLeftStyle}>{fmtQty(data.quantity, data.unit)}</td>
            </tr>
            <tr>
              <td style={{ ...tdLeftStyle, fontWeight: 600 }}>ປາຍທາງ</td>
              <td style={tdLeftStyle}>{data.destinationCountry || "—"}</td>
              <td style={{ ...tdLeftStyle, fontWeight: 600 }}>ຜູ້ຊື້</td>
              <td style={tdLeftStyle}>{data.buyer || "—"}</td>
            </tr>
            <tr>
              <td style={{ ...tdLeftStyle, fontWeight: 600 }}>ເສັ້ນທາງ</td>
              <td style={tdLeftStyle}>{data.route || "—"}</td>
              <td style={{ ...tdLeftStyle, fontWeight: 600 }}>ສະຖານທີ່ກວດ</td>
              <td style={tdLeftStyle}>{data.location || "—"}</td>
            </tr>
            <tr>
              <td style={{ ...tdLeftStyle, fontWeight: 600 }}>ວັນ-ເວລາທີ່ກວດ</td>
              <td style={tdLeftStyle} colSpan={3}>
                {shortDateTime(data.inspectedAt)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* ═══ 2. CHECKLIST ═══ */}
      <div data-page-section="checklist">
        <p style={sectionTitle}>2. ຜົນການກວດຕາມລາຍການ</p>
        <table style={tableStyle} data-summary-ignore>
          <thead>
            <tr>
              <th style={{ ...thStyle, width: 1, whiteSpace: "nowrap" }}>ລຳດັບ</th>
              <th style={{ ...thStyle, textAlign: "left" }}>ລາຍການກວດ</th>
              <th style={{ ...thStyle, width: "14%" }}>ຜົນ</th>
              <th style={{ ...thStyle, width: "28%" }}>ຄ່າ / ໝາຍເຫດ</th>
            </tr>
          </thead>
          <tbody>
            {data.templateItems.length === 0 ? (
              <tr>
                <td style={tdStyle} colSpan={4}>
                  —
                </td>
              </tr>
            ) : (
              data.templateItems.map((item, index) => {
                const answer = answerByKey.get(item.key);
                return (
                  <tr key={item.key} style={index % 2 === 1 ? { background: "#fafafa" } : undefined}>
                    <td style={tdStyle}>{index + 1}</td>
                    <td style={tdLeftStyle}>
                      {itemLabel(item)}
                      {item.blocksOnFail ?? item.blocks_on_fail ? (
                        <span style={{ color: "#b45309", fontSize: "0.85em" }}> (ມີຜົນຕໍ່ການຜ່ານ)</span>
                      ) : null}
                    </td>
                    <td style={{ ...tdStyle, fontWeight: 700 }}>{answerLabel(answer?.result ?? null)}</td>
                    <td style={tdStyle}>
                      {valueText(answer?.value)}
                      {item.unit ? ` ${item.unit}` : ""}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* ═══ 3. MEASUREMENTS ═══ */}
      <div data-page-section="measurements">
        <p style={sectionTitle}>3. ຄ່າວັດແທກ</p>
        <table style={tableStyle} data-summary-ignore>
          <thead>
            <tr>
              {MEASUREMENT_ROWS.map((row) => (
                <th key={row.key} style={thStyle}>
                  {row.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {MEASUREMENT_ROWS.map((row) => (
                <td key={row.key} style={{ ...tdStyle, fontWeight: 700 }}>
                  {groupText(groups[row.key])}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {/* ═══ 4. OUTCOME + SIGNATURE ═══ */}
      <div data-page-section="outcome-signatures">
        <p style={sectionTitle}>4. ຜົນສະຫຼຸບ</p>
        <div
          style={{
            border: "1px solid #333",
            padding: "10px 12px",
            textAlign: "center",
            background: passed ? "#f0fdf4" : "#fef2f2",
          }}
        >
          <p style={{ fontWeight: 700, fontSize: "1.1em" }}>
            {passed ? "ຜ່ານມາດຕະຖານຄຸນນະພາບ" : "ບໍ່ຜ່ານມາດຕະຖານຄຸນນະພາບ"}
          </p>
          <p style={{ fontSize: "0.85em", marginTop: 4 }}>
            {passed
              ? "ລ໊ອດແຮ່ທາດນີ້ຜ່ານການກວດຄຸນນະພາບ ແລະ ສາມາດດຳເນີນຂັ້ນຕອນຈຳໜ່າຍຕໍ່ໄປໄດ້"
              : "ລ໊ອດແຮ່ທາດນີ້ບໍ່ຜ່ານການກວດ ຈຶ່ງບໍ່ອອກໃບແຈ້ງຈຳໜ່າຍ"}
          </p>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 16,
            marginTop: 22,
          }}
        >
          {/* Content hash — the machine-checkable half of the proof. */}
          <div style={{ fontSize: "0.78em", color: "#475569", maxWidth: "55%" }}>
            <p style={{ fontWeight: 700, color: "#111" }}>ລະຫັດກວດສອບເອກະສານ</p>
            <p style={{ wordBreak: "break-all", fontFamily: "monospace", marginTop: 2 }}>
              {data.signedHash || "—"}
            </p>
            <p style={{ marginTop: 4 }}>
              ເອກະສານນີ້ຖືກລົງນາມທາງເອເລັກໂຕຣນິກ ສາມາດກວດສອບຄວາມຖືກຕ້ອງໄດ້ດ້ວຍການສະແກນ QR
            </p>
          </div>

          {/* Signer identity and the immutable signature/stamp snapshot captured when signed. */}
          <div style={{ minWidth: 200, textAlign: "center", fontSize: "0.84em" }}>
            <p style={{ fontWeight: 700, textDecoration: "underline", marginBottom: 8 }}>
              {signerRoleLabel}
            </p>
            {hasSignatureAssets ? (
              <div
                style={{
                  height: 96,
                  marginBottom: 6,
                  position: "relative",
                }}
              >
                {data.stampImage ? (
                  <img
                    src={data.stampImage}
                    alt="ຕາປະທັບຜູ້ລົງນາມ"
                    style={{
                      height: 88,
                      left: "50%",
                      objectFit: "contain",
                      opacity: 0.86,
                      position: "absolute",
                      top: 0,
                      transform: "translateX(-50%)",
                      width: 88,
                    }}
                  />
                ) : null}
                {data.signatureImage ? (
                  <img
                    src={data.signatureImage}
                    alt="ລາຍເຊັນຜູ້ລົງນາມ"
                    style={{
                      height: 58,
                      marginTop: 24,
                      maxWidth: 160,
                      objectFit: "contain",
                      position: "relative",
                      zIndex: 1,
                    }}
                  />
                ) : null}
              </div>
            ) : (
              <div
                style={{
                  border: "1px dashed #94a3b8",
                  borderRadius: 4,
                  padding: "10px 12px",
                  marginBottom: 6,
                  background: "#f8fafc",
                }}
              >
                <p style={{ fontWeight: 700, color: signed ? "#15803d" : "#94a3b8" }}>
                  {signed ? "ລົງນາມດິຈິຕອລແລ້ວ" : "ຍັງບໍ່ໄດ້ລົງນາມ"}
                </p>
                <p style={{ fontSize: "0.85em", color: "#64748b", marginTop: 2 }}>
                  Digitally signed · MTS
                </p>
              </div>
            )}
            <p style={{ fontWeight: 700 }}>{data.signerName || "—"}</p>
            <p style={{ fontSize: "0.92em", color: "#475569" }}>
              ລົງວັນທີ {shortDate(data.signedAt)}
            </p>
          </div>
        </div>

        {data.verifyUrl ? (
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
            <DocumentQrStamp
              variant="inline"
              url={data.verifyUrl}
              code={data.verifyCode}
              createdAt={data.signedAt ?? undefined}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default QualityResultLetter;
