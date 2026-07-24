// Maps a resource-calculation API record (GET /api/calculations/:id) onto the
// export-style fields the movement certificate (TransferCertificate) renders.
//
// The permit already supplies company / mineral / qty / origin / destination /
// dates / signer; this only fills the EXTRA export fields that live on the
// linked calculation (quality, moisture, size, foreign buyer, transit route,
// royalty amount, and the royalty notice / payment references).
//
// See spec docs/superpowers/specs/2026-06-08-epermit-export-cert-design.md.
import type { PermitData } from "@admin/components/MovementCertificate";
import { detectCurrency, laoCurrencyInWords } from "@admin/lib/laoNumberWords";

export interface CalculationItem {
  quality?: string;
  moisture?: string;
}

export interface CalculationApiRecord {
  id?: string;
  calculationYear?: number;
  quarter?: number;
  batchNumber?: number;
  letterDocNumber?: string;
  letterDocDate?: string;
  certDocNumber?: string;
  certDocDate?: string;
  documentNumber?: string;
  originVillage?: string;
  originDistrict?: string;
  originProvince?: string;
  exportCheckpoint?: string;
  transitCountry?: string;
  destinationCountry?: string;
  buyerName?: string;
  productSize?: string;
  grandTotalNumeric?: number;
  totalValue?: string;
  taxrisPaymentRef?: string;
  taxrisPaidAt?: string;
  items?: CalculationItem[];
}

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

function trimOrUndef(value?: string): string | undefined {
  const text = value?.trim();
  return text ? text : undefined;
}

function toLaoDate(value?: string): string | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;
  const matched = raw.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!matched) return raw;
  const date = new Date(
    Number(matched[1]),
    Number(matched[2]) - 1,
    Number(matched[3]),
  );
  if (Number.isNaN(date.getTime())) return raw;
  return `${date.getDate()} ${LAO_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function mapCalculationToExportFields(
  calc: CalculationApiRecord,
): Partial<PermitData> {
  const item = Array.isArray(calc.items) ? calc.items[0] : undefined;

  const transitRoute =
    [trimOrUndef(calc.exportCheckpoint), trimOrUndef(calc.transitCountry)]
      .filter(Boolean)
      .join(" → ") || undefined;

  // grand_total_numeric is the computed resource fee (salesValue × rate%) — i.e.
  // the obligation/royalty amount the certificate states.
  const hasRoyalty =
    typeof calc.grandTotalNumeric === "number" && calc.grandTotalNumeric > 0;
  const royaltyAmount = hasRoyalty
    ? calc.grandTotalNumeric!.toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : trimOrUndef(calc.totalValue);
  // Spell the amount in Lao words for the "(…)" slot.
  const royaltyAmountWords = hasRoyalty
    ? laoCurrencyInWords(
        calc.grandTotalNumeric!,
        detectCurrency(calc.totalValue),
      )
    : undefined;

  return {
    movementRound: calc.quarter ?? calc.batchNumber,
    qualityPercent: trimOrUndef(item?.quality),
    moisturePercent: trimOrUndef(item?.moisture),
    sizeRange: trimOrUndef(calc.productSize),
    transitRoute,
    foreignBuyer: trimOrUndef(calc.buyerName),
    exportCountry: trimOrUndef(calc.destinationCountry),
    royaltyAmount,
    royaltyAmountWords,
    royaltyNoticeRef: trimOrUndef(calc.letterDocNumber),
    royaltyNoticeRefDate: toLaoDate(calc.letterDocDate),
    royaltyPaymentRef:
      trimOrUndef(calc.certDocNumber) || trimOrUndef(calc.taxrisPaymentRef),
    royaltyPaymentRefDate:
      toLaoDate(calc.certDocDate) || toLaoDate(calc.taxrisPaidAt),
  };
}

// Fetch the linked resource calculation (GET /api/calculations/:id) and map its
// export-style fields onto the certificate. Non-fatal: returns {} when there is
// no calc id or the request fails, so the cert simply keeps its dotted blanks.
export async function fetchCalculationExportFields(
  calcId?: string,
): Promise<Partial<PermitData>> {
  const id = calcId?.trim();
  if (!id) return {};
  try {
    const response = await fetch(
      `/api/calculations/${encodeURIComponent(id)}`,
      { credentials: "include" },
    );
    if (!response.ok) return {};
    const calc = (await response.json()) as CalculationApiRecord;
    return mapCalculationToExportFields(calc);
  } catch {
    return {};
  }
}
