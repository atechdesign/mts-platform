// Lao number-to-words for currency amounts (used to fill the "(…)" amount-in-words
// on the movement certificate). Native-Lao wording should be verified by a
// Lao speaker; the algorithm follows the standard ສິບ/ຮ້ອຍ/ພັນ/ໝື່ນ/ແສນ/ລ້ານ system
// with the ຊາວ (20) and ເອັດ (trailing 1) special cases.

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
const LAO_PLACE = ["", "ສິບ", "ຮ້ອຍ", "ພັນ", "ໝື່ນ", "ແສນ"];

// Read an integer in [0, 999999]. `hasHigher` = there is a non-zero group above
// this one (e.g. a ລ້ານ part), which turns a trailing 1 into ເອັດ.
function readUnderMillion(n: number, hasHigher: boolean): string {
  if (n === 0) return "";
  const digits = String(n);
  const len = digits.length;
  let out = "";
  for (let i = 0; i < len; i++) {
    const d = Number(digits[i]);
    const place = len - 1 - i; // 0=units … 5=ແສນ
    if (d === 0) continue;
    if (place === 1) {
      // tens: 1X → ສິບ, 2X → ຊາວ, else <digit>ສິບ
      out += d === 1 ? "ສິບ" : d === 2 ? "ຊາວ" : LAO_DIGITS[d] + "ສິບ";
    } else if (place === 0 && d === 1 && (len > 1 || hasHigher)) {
      out += "ເອັດ";
    } else {
      out += LAO_DIGITS[d] + LAO_PLACE[place];
    }
  }
  return out;
}

/** Integer → Lao words. e.g. 10_464_744 → "ສິບລ້ານສີ່ແສນຫົກໝື່ນສີ່ພັນເຈັດຮ້ອຍສີ່ສິບສີ່" */
export function laoIntegerToWords(value: number): string {
  const n = Math.floor(Math.abs(value));
  if (n === 0) return "ສູນ";
  const millions = Math.floor(n / 1_000_000);
  const rest = n % 1_000_000;
  let words = "";
  if (millions > 0) words += laoIntegerToWords(millions) + "ລ້ານ";
  words += readUnderMillion(rest, millions > 0);
  return words;
}

export type CertCurrency = "USD" | "LAK";

/** Detect currency from a calc total string ("$..." → USD, else LAK). */
export function detectCurrency(totalValue?: string): CertCurrency {
  return (totalValue ?? "").includes("$") ? "USD" : "LAK";
}

/**
 * Currency amount → Lao words, e.g.
 *   10_464_744, USD → "ສິບລ້ານ…ສີ່ ໂດລາສະຫະລັດ"
 *   74_545.49,  USD → "…ສີ່ສິບຫ້າ ໂດລາສະຫະລັດ ສີ່ສິບເກົ້າ ເຊັນ"
 *   10_000_000, LAK → "ສິບລ້ານ ກີບ"
 */
export function laoCurrencyInWords(
  amount: number,
  currency: CertCurrency = "USD",
): string {
  const safe = Math.max(0, amount);
  let whole = Math.floor(safe);
  let cents = Math.round((safe - whole) * 100);
  if (cents >= 100) {
    whole += 1;
    cents = 0;
  }

  if (currency === "LAK") {
    return `${laoIntegerToWords(whole)} ກີບ`;
  }

  const main = `${laoIntegerToWords(whole)} ໂດລາສະຫະລັດ`;
  return cents > 0 ? `${main} ${laoIntegerToWords(cents)} ເຊັນ` : main;
}
