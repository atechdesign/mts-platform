import { useEffect } from "react";
import { useLanguage, type Language } from "@/lib/useLanguage";

const AUTO_SUMMARY_FOOTER_ATTR = "data-auto-summary-footer";
const AUTO_SUMMARY_ROW_ATTR = "data-auto-summary-row";
const SUMMARY_IGNORE_ATTR = "data-summary-ignore";

const NON_SUMMABLE_HEADER_PATTERN =
  /^(?:#|no\.?|id|year|month|day|date|time|tin|phone|tel|code|ref\.?|reference|route|vehicle|plate|license|permit|document|invoice|serial|batch|lot)$/i;
const NON_SUMMABLE_HEADER_KEYWORDS =
  /ລຳດັບ|ລໍາດັບ|ປີ|ເດືອນ|ວັນ|ວັນທີ|ເວລາ|ລະຫັດ|ເບີ|ເບີໂທ|ອ້າງອີງ|ທະບຽນ|ໃບອະນຸຍາດ|ເສັ້ນທາງ|ເອກະສານ|ໃບແຈ້ງໜີ້|barcode|ບາໂຄດ|ບາໂຄ້ດ|บาร์โค้ด|เลขที่|ลำดับ|วันที่|เวลา|ปี|เดือน|รหัส|เบอร์|อ้างอิง|ทะเบียน|ใบอนุญาต|เส้นทาง|เอกสาร|ใบแจ้งหนี้/i;

// Identifier columns (barcodes, declaration numbers, tax codes, reference IDs)
// render as long, ungrouped, decimal-less integers. Real quantities/amounts in
// this app are always comma-grouped or carry decimals, so a column whose values
// are all large bare integers is an ID column and must not be summed.
const IDENTIFIER_MIN_VALUE = 1_000_000;
const PERCENT_COLUMN_PATTERN =
  /%|percent|pct|ratio|share|rate|compliance|ອັດຕາ|ສັດສ່ວນ|เปอร์เซ็น|ร้อยละ/i;
// Magnitude-abbreviated values (e.g. "4.4 ລ້ານກີບ" = 4.4 million) display a
// scaled-down number, so the raw digits cannot be summed. If a value's unit
// carries one of these multiplier words, the column is not auto-summable.
const MAGNITUDE_SUFFIX_PATTERN =
  /ລ້ານ|ຕື້|ພັນ|ໝື່ນ|ແສນ|ล้าน|พัน|หมื่น|แสน|million|billion|trillion|thousand/i;

type ParsedNumeric = {
  value: number;
  decimals: number;
  prefixRaw: string;
  prefixNormalized: string;
  suffixRaw: string;
  suffixNormalized: string;
  hasPercent: boolean;
  grouped: boolean;
};

type SummaryColumn = {
  formatted: string;
};

export function TableSummaryEnhancer() {
  const { language } = useLanguage();

  useEffect(() => {
    if (typeof document === "undefined") return;

    let frameId: number | null = null;
    let observer: MutationObserver;

    const run = () => {
      frameId = null;
      refreshTableSummaries(language);
      // Discard the mutation records our own footer writes just produced.
      // Without this (and the idempotency check in applySummaryToTable), the
      // remove+re-append of every summary footer re-triggers this very
      // observer → schedules another frame → writes again … an infinite
      // MutationObserver→rAF→DOM-write reflow loop that pegs the CPU on any
      // page that has a summable table.
      observer.takeRecords();
    };

    const schedule = () => {
      if (frameId !== null) return;
      frameId = window.requestAnimationFrame(run);
    };

    observer = new MutationObserver(() => {
      schedule();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["class", "style", "hidden", "data-state", "aria-hidden"],
    });

    schedule();

    return () => {
      observer.disconnect();
      if (frameId !== null) {
        window.cancelAnimationFrame(frameId);
      }
    };
  }, [language]);

  return null;
}

function refreshTableSummaries(language: Language) {
  const tables = Array.from(document.querySelectorAll("table"));

  for (const table of tables) {
    applySummaryToTable(table, language);
  }
}

const SUMMARY_SIGNATURE_ATTR = "data-summary-sig";

type SummaryCell = {
  colSpan: number;
  align: "left" | "right";
  text: string;
};

function applySummaryToTable(table: HTMLTableElement, language: Language) {
  if (table.getAttribute(SUMMARY_IGNORE_ATTR) === "true") return;

  const autoFooter = table.querySelector<HTMLTableSectionElement>(
    `tfoot[${AUTO_SUMMARY_FOOTER_ATTR}="true"]`,
  );

  // A table has at most one <tfoot>. If that slot is occupied by anything
  // other than our own auto footer, the page renders its own — never override
  // it; just drop any stale auto footer we may have added.
  const hasManualFooter = !!table.tFoot && table.tFoot !== autoFooter;

  const cells = hasManualFooter
    ? null
    : computeSummaryCells(table, language);

  // Nothing to summarise → remove any stale auto footer and stop.
  if (!cells) {
    autoFooter?.remove();
    return;
  }

  // Idempotency guard: if the existing auto footer already shows exactly this,
  // do NOT touch the DOM. This is what lets repeated observer passes settle
  // instead of thrashing — a remove+re-append every frame forever.
  const signature = `${language}|${cells
    .map((cell) => `${cell.colSpan}:${cell.align}:${cell.text}`)
    .join("|")}`;
  if (autoFooter?.getAttribute(SUMMARY_SIGNATURE_ATTR) === signature) return;

  const footer = document.createElement("tfoot");
  footer.setAttribute(AUTO_SUMMARY_FOOTER_ATTR, "true");
  footer.setAttribute(SUMMARY_SIGNATURE_ATTR, signature);
  footer.className = "border-t bg-slate-50 dark:bg-[#0f111a]/90 dark:bg-slate-900/40";

  const row = document.createElement("tr");
  row.setAttribute(AUTO_SUMMARY_ROW_ATTR, "true");
  row.className = "border-t border-[#e2e8f0] dark:border-[#334155]";

  for (const cell of cells) {
    const td = document.createElement("td");
    td.colSpan = cell.colSpan;
    td.className =
      cell.align === "left"
        ? "p-2 text-left align-middle font-semibold text-slate-900 dark:text-slate-100"
        : "p-2 text-right align-middle font-semibold text-slate-900 dark:text-slate-100";
    td.textContent = cell.text;
    row.appendChild(td);
  }

  footer.appendChild(row);
  autoFooter?.remove();
  table.appendChild(footer);
}

/**
 * Pure computation of the summary-row cells for a table, or null when the table
 * isn't summable. Kept side-effect-free so applySummaryToTable can compare the
 * result against the already-rendered footer before writing to the DOM.
 */
function computeSummaryCells(
  table: HTMLTableElement,
  language: Language,
): SummaryCell[] | null {
  const dataRows = getVisibleDataRows(table);
  if (dataRows.length < 2) return null;

  const columnCount = getColumnCount(table, dataRows);
  if (columnCount < 2) return null;

  const headerTexts = getHeaderTexts(table, columnCount);
  const summaries = Array.from({ length: columnCount }, (_, index) =>
    summarizeColumn(dataRows, headerTexts[index] ?? "", index),
  );
  const numericColumnIndexes = summaries.reduce<number[]>((acc, summary, index) => {
    if (summary) acc.push(index);
    return acc;
  }, []);

  if (numericColumnIndexes.length === 0) return null;

  const cells: SummaryCell[] = [];
  const firstNumericColumn = numericColumnIndexes[0];
  if (firstNumericColumn > 0) {
    cells.push({
      colSpan: firstNumericColumn,
      align: "left",
      text: language === "en" ? "Total" : "ລວມ",
    });
  }

  for (let columnIndex = firstNumericColumn; columnIndex < columnCount; columnIndex += 1) {
    cells.push({
      colSpan: 1,
      align: "right",
      text: summaries[columnIndex]?.formatted ?? "",
    });
  }

  return cells;
}

function getVisibleDataRows(table: HTMLTableElement) {
  return Array.from(table.tBodies)
    .flatMap((tbody) => Array.from(tbody.rows))
    .filter((row) => {
      if (!row.isConnected) return false;
      if (row.getAttribute(AUTO_SUMMARY_ROW_ATTR) === "true") return false;
      if (!normalizeText(row.textContent)) return false;
      if (Array.from(row.cells).some((cell) => cell.colSpan !== 1)) return false;
      if (row.getClientRects().length === 0) return false;

      const style = window.getComputedStyle(row);
      if (style.display === "none" || style.visibility === "hidden") {
        return false;
      }

      return true;
    });
}

function getColumnCount(table: HTMLTableElement, dataRows: HTMLTableRowElement[]) {
  const headerRow = table.tHead?.rows[table.tHead.rows.length - 1];

  if (headerRow) {
    return getRowColumnCount(headerRow);
  }

  if (dataRows[0]) {
    return getRowColumnCount(dataRows[0]);
  }

  return 0;
}

function getRowColumnCount(row: HTMLTableRowElement) {
  return Array.from(row.cells).reduce(
    (total, cell) => total + Math.max(1, cell.colSpan || 1),
    0,
  );
}

function getHeaderTexts(table: HTMLTableElement, columnCount: number) {
  const headerRow = table.tHead?.rows[table.tHead.rows.length - 1];
  const headerTexts = Array.from({ length: columnCount }, () => "");

  if (!headerRow) return headerTexts;

  let columnIndex = 0;
  for (const cell of Array.from(headerRow.cells)) {
    const span = Math.max(1, cell.colSpan || 1);
    const text = normalizeText(cell.textContent);

    for (let offset = 0; offset < span && columnIndex + offset < columnCount; offset += 1) {
      headerTexts[columnIndex + offset] = text;
    }

    columnIndex += span;
  }

  return headerTexts;
}

function summarizeColumn(
  rows: HTMLTableRowElement[],
  headerText: string,
  columnIndex: number,
): SummaryColumn | null {
  const parsedValues = rows.reduce<ParsedNumeric[]>((acc, row) => {
    const cell = row.cells.item(columnIndex);
    if (!cell) return acc;

    const parsed = parseNumericCell(normalizeText(cell.textContent));
    if (parsed) acc.push(parsed);
    return acc;
  }, []);

  if (parsedValues.length < 2) return null;
  if (parsedValues.length / rows.length < 0.5) return null;
  if (isNonSummableHeader(headerText)) return null;
  if (PERCENT_COLUMN_PATTERN.test(headerText)) return null;
  if (parsedValues.some((value) => value.hasPercent)) return null;

  const numbers = parsedValues.map((value) => value.value);
  if (looksLikeYearColumn(numbers)) return null;
  if (looksLikeRunningIndex(numbers)) return null;
  if (looksLikeIdentifierColumn(parsedValues)) return null;
  if (hasInconsistentUnits(parsedValues)) return null;
  if (hasAbbreviatedMagnitude(parsedValues)) return null;

  const decimals = Math.min(
    parsedValues.reduce((max, value) => Math.max(max, value.decimals), 0),
    4,
  );
  const prefix = getSharedAffix(
    parsedValues.map((value) => ({
      raw: value.prefixRaw,
      normalized: value.prefixNormalized,
    })),
  );
  const suffix = getSharedAffix(
    parsedValues.map((value) => ({
      raw: value.suffixRaw,
      normalized: value.suffixNormalized,
    })),
  );

  const total = numbers.reduce((sum, value) => sum + value, 0);

  return {
    formatted: formatSummaryValue(total, decimals, prefix, suffix),
  };
}

function isNonSummableHeader(headerText: string) {
  const normalized = normalizeText(headerText).toLowerCase();
  if (!normalized) return false;

  return (
    NON_SUMMABLE_HEADER_PATTERN.test(normalized) ||
    NON_SUMMABLE_HEADER_KEYWORDS.test(normalized)
  );
}

function looksLikeYearColumn(values: number[]) {
  return values.every(
    (value) =>
      Number.isInteger(value) &&
      Math.abs(value) >= 1900 &&
      Math.abs(value) <= 2100,
  );
}

function hasAbbreviatedMagnitude(values: ParsedNumeric[]) {
  return values.some(
    (value) =>
      MAGNITUDE_SUFFIX_PATTERN.test(value.suffixRaw) ||
      MAGNITUDE_SUFFIX_PATTERN.test(value.prefixRaw),
  );
}

function hasInconsistentUnits(values: ParsedNumeric[]) {
  // A column is only summable when every value carries the same unit. Mixed
  // prefixes/suffixes mean mixed magnitudes (e.g. "90,000 ກີບ" alongside the
  // abbreviated "4.4 ລ້ານກີບ") or mixed currencies, so the raw digits cannot be
  // added meaningfully — skip rather than render a nonsense total.
  const prefixes = new Set(values.map((value) => value.prefixNormalized));
  const suffixes = new Set(values.map((value) => value.suffixNormalized));
  return prefixes.size > 1 || suffixes.size > 1;
}

function looksLikeIdentifierColumn(values: ParsedNumeric[]) {
  // Barcodes / declaration numbers / tax codes / reference IDs: large integers
  // with no decimals and no thousands separators. Summing them is meaningless.
  return values.every(
    (value) =>
      value.decimals === 0 &&
      !value.grouped &&
      Math.abs(value.value) >= IDENTIFIER_MIN_VALUE,
  );
}

function looksLikeRunningIndex(values: number[]) {
  if (values.some((value) => !Number.isInteger(value))) return false;
  if (values.length < 2) return false;

  const deltas = values.slice(1).map((value, index) => value - values[index]);
  return deltas.every((delta) => delta === 1 || delta === -1);
}

function parseNumericCell(rawText: string): ParsedNumeric | null {
  if (!rawText) return null;
  if (!/\d/.test(rawText)) return null;
  if (/^\d{1,4}[/-]\d{1,2}[/-]\d{1,4}$/.test(rawText)) return null;
  if (/^\d{1,2}:\d{2}(?::\d{2})?$/.test(rawText)) return null;

  const wrappedNegative = rawText.startsWith("(") && rawText.endsWith(")");
  const text = wrappedNegative ? rawText.slice(1, -1).trim() : rawText;

  const firstDigitIndex = text.search(/\d/);
  if (firstDigitIndex < 0) return null;

  let lastDigitIndex = -1;
  for (let index = text.length - 1; index >= 0; index -= 1) {
    if (/\d/.test(text[index])) {
      lastDigitIndex = index;
      break;
    }
  }

  if (lastDigitIndex < 0 || lastDigitIndex < firstDigitIndex) return null;

  const prefixRaw = text.slice(0, firstDigitIndex);
  const suffixRaw = text.slice(lastDigitIndex + 1);
  const numberPart = text.slice(firstDigitIndex, lastDigitIndex + 1);

  if (/[^0-9.,\s+\-]/.test(numberPart)) return null;

  const normalizedNumber = normalizeNumberPart(numberPart);
  if (!normalizedNumber) return null;

  const numericValue = Number(normalizedNumber);
  if (!Number.isFinite(numericValue)) return null;

  const negative = wrappedNegative || prefixRaw.includes("-") || numberPart.startsWith("-");
  const absoluteValue = Math.abs(numericValue);
  const decimals = normalizedNumber.includes(".")
    ? normalizedNumber.split(".")[1]?.length ?? 0
    : 0;

  return {
    value: negative ? -absoluteValue : absoluteValue,
    decimals,
    prefixRaw: normalizeAffix(prefixRaw.replace(/-/g, "")),
    prefixNormalized: normalizeAffix(prefixRaw.replace(/-/g, "")),
    suffixRaw: normalizeAffix(suffixRaw),
    suffixNormalized: normalizeAffix(suffixRaw),
    hasPercent: prefixRaw.includes("%") || suffixRaw.includes("%"),
    grouped: numberPart.includes(","),
  };
}

function normalizeNumberPart(value: string) {
  const compact = value.replace(/\s+/g, "");
  const hasComma = compact.includes(",");
  const hasDot = compact.includes(".");

  if (hasComma && hasDot) {
    if (compact.lastIndexOf(".") > compact.lastIndexOf(",")) {
      return compact.replace(/,/g, "");
    }

    return compact.replace(/\./g, "").replace(",", ".");
  }

  if (hasComma) {
    const commaCount = (compact.match(/,/g) ?? []).length;
    const trailing = compact.split(",").at(-1) ?? "";

    if (commaCount === 1 && trailing.length > 0 && trailing.length !== 3) {
      return compact.replace(",", ".");
    }

    return compact.replace(/,/g, "");
  }

  if (hasDot) {
    const dotCount = (compact.match(/\./g) ?? []).length;
    if (dotCount > 1) {
      return compact.replace(/\./g, "");
    }
  }

  return compact;
}

function getSharedAffix(
  affixes: Array<{ raw: string; normalized: string }>,
) {
  const candidates = affixes.filter((affix) => affix.normalized);
  if (candidates.length === 0) return "";

  const first = candidates[0];
  const shared = candidates.every(
    (candidate) => candidate.normalized === first.normalized,
  );

  return shared ? first.raw : "";
}

function formatSummaryValue(
  value: number,
  decimals: number,
  prefix: string,
  suffix: string,
) {
  const rounded = Number(value.toFixed(decimals));
  const formattedNumber = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(rounded));

  const content = `${formatPrefix(prefix)}${formattedNumber}${formatSuffix(suffix)}`;
  return rounded < 0 ? `-${content}` : content;
}

function normalizeAffix(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function formatPrefix(value: string) {
  if (!value) return "";
  return /[A-Za-z\u0E00-\u0EFF]$/.test(value) ? `${value} ` : value;
}

function formatSuffix(value: string) {
  if (!value) return "";
  return /^[A-Za-z\u0E00-\u0EFF]/.test(value) ? ` ${value}` : value;
}

function normalizeText(value: string | null | undefined) {
  return (value ?? "").replace(/\u00A0/g, " ").replace(/\s+/g, " ").trim();
}
