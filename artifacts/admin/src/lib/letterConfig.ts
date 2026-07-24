/**
 * Letter Configuration
 * ────────────────────────────────────────────────────────────────
 * Centralized config for official documents (ResourceCalcLetter, etc.)
 *
 * NOTE: Currently stored as constants. When the system evolves,
 * these should be moved to:
 *   - DB table `system_settings` for legal references
 *   - DB table `officers` / `signers` for officer info
 *   - Org context / auth user for current creator
 *
 * Until then, override is supported per-document via the
 * `signers`, `legalRefs`, and `quarter` fields on SavedCalculation.
 */

const LAO_QUARTER_LABELS = ["I", "II", "III", "IV"] as const;

export interface LetterSigner {
  /** Position label, e.g. "ຫົວໜ້າກົມ" */
  role: string;
  /** Person's full name with title, e.g. "ທ. ວິນລະນຸກ ສຸລິໄຊ" */
  name: string;
  /** Department / position description shown under the name */
  title: string;
}

export interface LetterLegalRef {
  /** Bullet text shown in the legal-basis section */
  text: string;
}

/**
 * Default signers for ຄິດໄລ່ຄ່າຊັບພະຍາກອນແຮ່ document.
 * Order: [Director General, Section Head, Calculator/Creator]
 *
 * The 3rd signer (calculator) gets its `name` overridden by
 * `calc.createdBy` at render time — this entry only provides role/title.
 */
export const DEFAULT_SIGNERS: LetterSigner[] = [
  {
    role: "ຫົວໜ້າກົມ",
    name: "ທ. ວິນລະນຸກ ສຸລິໄຊ",
    title: "ຫົວໜ້າກົມສ່ວຍສາອາກອນ",
  },
  {
    role: "ຫົວໜ້າພະແນກ",
    name: "ນ. ບຸນສະຫວ່າງ ວິໄລສອນ",
    title: "ຫົວໜ້າພະແນກຄ່າຊັບພະຍາກອນ",
  },
  {
    role: "ຜູ້ຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    name: "ທ. ສົມພອນ ພົມມາ",
    title: "ວິຊາການຄ່າຊັບພະຍາກອນ",
  },
];

/**
 * Legal basis references shown at the top of the letter.
 * Each line is rendered as a bullet point ("- …").
 */
export const DEFAULT_LEGAL_REFS: LetterLegalRef[] = [
  {
    text: "ອີງຕາມຂໍ້ຕົກລົງຂອງລັດຖະມົນຕີ ກະຊວງການເງິນ ວ່າດ້ວຍການຈັດຕັ້ງແລະ ການເຄື່ອນໄຫວຂອງກົມສ່ວຍສາອາກອນ ສະບັບເລກທີ 2999/ກງ , ລົງວັນທີ 22 ສິງຫາ 2024;",
  },
  {
    text: "ອີງຕາມ ລັດຖະບັນຍັດຂອງປະທານປະເທດສະບັບເລກທີ 002/ປປທ, ລົງວັນທີ 28ກັນຍາ 2023;",
  },
  {
    text: "ອີງຕາມໜັງສືແຈ້ງຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ ຂອງກົມຄຸ້ມຄອງບໍ່ແຮ່ ສະບັບເລກທີ 4642/ພບ.ກຄລ6, ລົງວັນທີ 25 ທັນວາ 2024;",
  },
];

/** Reference to the resource-fee rate decree, used in the Remarks section. */
export const RESOURCE_FEE_RATE_REF =
  "ລັດຖະບັນຍັດ ສ.ປ.ປ.ລ ເລກທີ 002/ປປທ, ລົງວັນທີ 28 ກັນຍາ 2023";

/** Issuing authority shown in the letterhead (left side). */
export const ISSUING_AUTHORITY = {
  ministry: "ກະຊວງການເງິນ",
  department: "ກົມສ່ວຍສາອາກອນ",
  city: "ນະຄອນຫຼວງວຽງຈັນ",
} as const;

/** Compute Lao quarter (1–4) from a Date. */
export function getQuarter(date: Date): 1 | 2 | 3 | 4 {
  return (Math.floor(date.getMonth() / 3) + 1) as 1 | 2 | 3 | 4;
}

/** Roman numeral label for a quarter, e.g. "I", "II". */
export function getQuarterLabel(date: Date): string {
  return LAO_QUARTER_LABELS[getQuarter(date) - 1];
}
