/**
 * Helpers for matching an OCR-extracted Lao company name against rows in the
 * companies database.
 *
 * Why this exists:
 * Lao corporate names share generic vocabulary —  ບໍລິສັດ ("company"),
 * ຈຳກັດ ("limited"), ການຄ້າ ("trading"), ການລົງທຶນ ("investment"), etc. —
 * that appears in nearly every entry. A naïve word-overlap check matches
 * the wrong company first because every record contains "ບໍລິສັດ".
 *
 * The functions below filter out those stop words and use a simple scoring
 * model so the *most distinctive* overlap wins.
 */

import { normalizeSearchText } from "./searchText";

/**
 * Words that appear in nearly every Lao company name and don't help
 * distinguish one company from another.
 *
 * IMPORTANT — these are run through `normalizeSearchText` at module load so
 * the comparison is form-stable. Lao characters like `ຳ` are decomposed by
 * NFKC into `ໍ` + `າ` (so `ຈຳກັດ` becomes `ຈໍາກັດ`). Comparing the literal
 * code-point form below against normalized input would silently fail.
 */
const RAW_STOP_WORDS = [
  // Lao corporate vocabulary
  "ບໍລິສັດ",
  "ບ/ສ",
  "ຈຳກັດ",
  "ຈຳ", // sometimes OCR/data splits "ຈຳກັດ" into two tokens
  "ກັດ",
  "ຈ/ກ",
  "ຈ/ດ",
  "ມະຫາຊົນ",
  "ການ",
  "ແລະ",
  "ຂອງ",
  "ທີ່",
  "ຫຼື",
  "ກັບ",
  "ຫາ",
  // Generic mining / business terms — too common across mineral companies.
  // Real distinguishing words ("ເຊວ", "ພີຈິເຈມ", "ໂກເອໂກ") are kept.
  // IMPORTANT: split by whitespace tokenizes compound terms as a single
  // token, so we must list the *whole* compound here — adding "ຂຸດຄົ້ນ"
  // alone won't filter "ຂຸດຄົ້ນບໍ່ແຮ່".
  "ບໍ່ແຮ່",
  "ບໍ່",
  "ແຮ່",
  "ແຮ່ທາດ",
  "ການຄ້າ",
  "ການລົງທຶນ",
  "ຂຸດຄົ້ນ",
  "ຂຸດຄົ້ນບໍ່ແຮ່",
  "ຂຸດຄົ້ນແຮ່",
  "ຂຸດຄົ້ນແຮ່ທາດ",
  "ຂຸດຄົ້ນບໍ່ແຮ່ທາດ",
  "ຄຸ້ມຄອງ",
  "ສຳປະທານ",
  "ການພັດທະນາ",
  "ພັດທະນາ",
  // English corporate suffixes / generic words
  "co",
  "co.",
  "ltd",
  "ltd.",
  "limited",
  "company",
  "corp",
  "corp.",
  "trading",
  "investment",
  "mining",
  "mineral",
  "minerals",
];

const COMPANY_NAME_STOP_WORDS = new Set<string>(
  RAW_STOP_WORDS.map((w) => normalizeSearchText(w)),
);

/** A 3+-character word, lowercased & normalized, with stop words removed. */
export function getSignificantWords(text: string): string[] {
  if (!text) return [];
  return normalizeSearchText(text)
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !COMPANY_NAME_STOP_WORDS.has(w));
}

interface NamedCompany {
  nameLao?: string | null;
  nameEn?: string | null;
  concessionName?: string | null;
}

/** Detail returned by scoring — used for both ranking and gating auto-pick. */
export interface MatchScore {
  /** Total numeric score (higher = better). */
  score: number;
  /** Number of significant DB words that appeared in the OCR name. */
  matchedWords: number;
  /** Whether the entire DB name is embedded as a substring of the OCR name. */
  fullEmbed: boolean;
}

/**
 * How well the company in the DB matches the OCR-extracted name.
 *
 *  • Whole DB-name appearing as a substring of the OCR name → strong signal.
 *  • Each significant DB word that also appears in the OCR name adds to the
 *    score; longer words contribute more (more distinctive).
 *  • Partial substring matches add slightly less.
 *
 * `matchedWords` is exposed separately so callers can require multiple
 * distinctive overlaps (e.g. ≥2) before auto-picking — sharing one generic
 * term like ຂຸດຄົ້ນບໍ່ແຮ່ shouldn't be enough on its own.
 */
export function scoreCompanyMatch(
  ocrName: string | null | undefined,
  dbCompany: NamedCompany,
): MatchScore {
  const ocrNorm = normalizeSearchText(ocrName ?? "");
  if (!ocrNorm) return { score: 0, matchedWords: 0, fullEmbed: false };

  let score = 0;
  let matchedWords = 0;
  let fullEmbed = false;
  const ocrWords = new Set(getSignificantWords(ocrName ?? ""));

  // The companies API often returns the same Lao name in nameLao, nameEn, and
  // concessionName. Without dedup we'd triple-count every match. Dedup by
  // normalized form so identical fields contribute only once.
  const fieldsRaw = [
    dbCompany.nameLao,
    dbCompany.nameEn,
    dbCompany.concessionName,
  ];
  const seenFields = new Set<string>();
  const fields: string[] = [];
  for (const f of fieldsRaw) {
    const norm = normalizeSearchText(f ?? "");
    if (!norm || seenFields.has(norm)) continue;
    seenFields.add(norm);
    fields.push(f ?? "");
  }

  // Also dedup the words across fields so one field accidentally containing
  // the same proper noun as another doesn't double-count either.
  const seenWords = new Set<string>();

  for (const field of fields) {
    const dbNorm = normalizeSearchText(field);
    if (!dbNorm) continue;

    // Whole DB name embedded in OCR text — extremely strong signal.
    if (dbNorm.length >= 6 && ocrNorm.includes(dbNorm)) {
      score += dbNorm.length * 2;
      fullEmbed = true;
    }

    const dbWords = getSignificantWords(field);
    for (const w of dbWords) {
      if (seenWords.has(w)) continue;
      seenWords.add(w);
      if (ocrWords.has(w)) {
        score += w.length;
        matchedWords++;
      } else if (ocrNorm.includes(w)) {
        score += Math.max(0, w.length - 1);
        matchedWords++;
      }
    }
  }
  return { score, matchedWords, fullEmbed };
}

/**
 * Pick the best company in `pool` for the given OCR name, with strict gating
 * so we don't auto-pick the wrong company on a single generic-word overlap.
 *
 * Auto-pick requires EITHER:
 *   (a) the entire DB name appears verbatim inside the OCR text, OR
 *   (b) at least `minMatchedWords` significant words match (default 2), AND
 *       the total score clears `minScore`.
 *
 * Anything weaker → return null and let the caller surface suggestions for
 * the user to pick manually.
 */
export function findBestCompanyMatch<T extends NamedCompany>(
  ocrName: string | null | undefined,
  pool: ReadonlyArray<T>,
  minScore = 6,
  minMatchedWords = 2,
): T | null {
  if (!ocrName) return null;
  let best: { company: T; detail: MatchScore } | null = null;
  for (const c of pool) {
    const detail = scoreCompanyMatch(ocrName, c);
    if (detail.score <= 0) continue;
    if (!best || detail.score > best.detail.score) {
      best = { company: c, detail };
    }
  }
  if (!best) return null;
  const { detail } = best;
  if (detail.fullEmbed) return best.company;
  if (detail.matchedWords >= minMatchedWords && detail.score >= minScore) {
    return best.company;
  }
  return null;
}
