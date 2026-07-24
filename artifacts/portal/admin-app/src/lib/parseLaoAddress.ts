/**
 * Split a Lao address string like "ບ້ານຫ້ວຍຊາຍ, ເມືອງໄຊເສດຖາ, ແຂວງຄຳມ່ວນ"
 * into its three administrative parts.
 *
 * Real-world inputs from the Gemini/Haiku OCR are tolerant of:
 *   - Mixed separators (`,` / `;` / `/` / newline / space-only)
 *   - Out-of-order parts (some letters list province first)
 *   - Missing parts (only village + province, or only province)
 *   - Prefix variations: "ບ້ານ "/assets/"ບ.", "ເມືອງ "/assets/"ມ.", "ແຂວງ "/assets/"ຂ."
 *   - Stray "ຢູ່ເຂດ" / "ຢູ່" prefixes before the village
 *   - Each part itself may contain spaces (e.g. "ບ້ານ ຫ້ວຍຊາຍ").
 *
 * The strategy: tokenize on common separators, then classify each chunk by
 * the prefix word it starts with. Anything we can't classify becomes a
 * fallback "village" candidate (since OCR often drops the ບ້ານ prefix on
 * the leading chunk).
 *
 * Returns `{}` for empty input — callers should treat missing keys as
 * "not extracted" and leave the corresponding form field empty.
 */
export interface LaoAddress {
  village?: string;
  district?: string;
  province?: string;
}

const SEPARATORS = /[,;/\n]+/;
const VILLAGE_PREFIXES = ["ບ້ານ", "ບ."];
const DISTRICT_PREFIXES = ["ເມືອງ", "ມ."];
const PROVINCE_PREFIXES = ["ແຂວງ", "ຂ.", "ນະຄອນຫຼວງ"];
const LEADING_NOISE = /^(?:ຢູ່ເຂດ|ຢູ່|ທີ່)\s*/u;

function stripPrefix(chunk: string, prefixes: string[]): string | null {
  for (const p of prefixes) {
    if (chunk.startsWith(p)) {
      return chunk.slice(p.length).trim();
    }
  }
  return null;
}

export function parseLaoAddress(input: string | undefined | null): LaoAddress {
  if (!input || typeof input !== "string") return {};
  const cleaned = input.replace(LEADING_NOISE, "").trim();
  if (!cleaned) return {};

  const chunks = cleaned
    .split(SEPARATORS)
    .map((s) => s.replace(LEADING_NOISE, "").trim())
    .filter(Boolean);
  if (chunks.length === 0) return {};

  const out: LaoAddress = {};
  const unclassified: string[] = [];

  for (const chunk of chunks) {
    const v = stripPrefix(chunk, VILLAGE_PREFIXES);
    if (v !== null) {
      // First village wins — if OCR somehow lists two ບ້ານ entries, the
      // first one is almost always the real source village; the rest are
      // either parsing noise or address-line continuations.
      if (!out.village) out.village = v;
      continue;
    }
    const d = stripPrefix(chunk, DISTRICT_PREFIXES);
    if (d !== null) {
      if (!out.district) out.district = d;
      continue;
    }
    const p = stripPrefix(chunk, PROVINCE_PREFIXES);
    if (p !== null) {
      if (!out.province) out.province = p;
      continue;
    }
    unclassified.push(chunk);
  }

  // Fallback: when prefixes are missing on the leading chunk (common when
  // OCR drops the small "ບ້ານ" word), assume the leftover chunks fill the
  // empty slots in village → district → province order. This mirrors the
  // canonical Lao address ordering.
  for (const chunk of unclassified) {
    if (!out.village) {
      out.village = chunk;
    } else if (!out.district) {
      out.district = chunk;
    } else if (!out.province) {
      out.province = chunk;
    }
  }

  return out;
}

/**
 * Reverse helper — join the three parts back into "ບ້ານ X, ເມືອງ Y, ແຂວງ Z"
 * shape. Used when prefilling form fields that expect the full address as
 * a single string (e.g. the e-permit modal's `origin` input).
 */
export function joinLaoAddress(parts: LaoAddress): string {
  const out: string[] = [];
  if (parts.village) out.push(`ບ້ານ${parts.village}`);
  if (parts.district) out.push(`ເມືອງ${parts.district}`);
  if (parts.province) out.push(`ແຂວງ${parts.province}`);
  return out.join(", ");
}
