import type { OcrExtractedData } from "./ocrScanner";

export interface LlmExtractedFields {
  documentNumber?: string;
  contractNumber?: string;
  date?: string;
  contractDate?: string;
  mineralType?: string;
  quantity?: string;
  moisture?: string;
  quality?: string;
  /** Lao seller — taxable party (ບໍລິສັດ ... ຈຳກັດ in body) */
  sellerName?: string;
  /** Foreign buyer — usually Latin-named (e.g. "Fangchenggang ... co. LTD") */
  buyerName?: string;
  /** Mining-source / concession holder ('ທີ່ໄດ້ຊື້ຈາກ ບໍລິສັດ ...
   * (ໂຄງການທົດລອງ)'). This is the royalty-paying party. */
  sourceCompany?: string;
  /** Alias = sourceCompany || sellerName || buyerName (UI auto-fill). */
  companyName?: string;
  origin?: string;
  destination?: string;
  exportCheckpoint?: string;
  transitCountry?: string;
  destinationCountry?: string;
  plate?: string;
  driver?: string;
  driverLicense?: string;

  // ─── P2 supplemental fields ──────────────────────────────────────
  // (`buyerName` and `contractDate` are already declared above — they
  // existed before the P2 push, just unused by frontend until now.)
  hsCode?: string;
  productSize?: string;
  productType?: string;
  projectName?: string;
  /** Batch/dispatch number as JSON number, e.g. ຄັ້ງທີ 1 → 1. */
  batchNumber?: number;
  concessionLicense?: string;
  concessionLicenseDate?: string;

  confidence?: Record<string, "high" | "medium" | "low">;
}

const API_BASE = (
  (import.meta as any).env?.VITE_MTS_API_BASE || "/assets/api"
).replace(/\/+$/, "");

const LLM_TIMEOUT_MS = 15_000;

/**
 * Re-extract structured fields from raw Lao OCR text using Claude 3.5 Haiku
 * (via OpenRouter, server-side). Returns null on any failure — caller MUST
 * fall back to the regex result.
 */
export async function refineOcrWithLlm(
  rawText: string,
): Promise<LlmExtractedFields | null> {
  if (!rawText || rawText.trim().length < 20) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS);

  try {
    const res = await fetch(`${API_BASE}/ai/ocr-extract`, { credentials: "include",
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rawText }),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      ok?: boolean;
      data?: LlmExtractedFields;
    };
    if (!json.ok || !json.data) return null;
    return json.data;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

const pick = (
  primary: string | undefined,
  fallback: string | undefined,
): string | undefined => {
  const p = primary?.trim();
  if (p) return p;
  const f = fallback?.trim();
  return f || undefined;
};

/**
 * Merge LLM-extracted fields into a regex-derived OcrExtractedData.
 *
 * Priority:
 *   - Regex first for structural fields (contractNumber, date, quantity) —
 *     regex already validates format; LLM only fills gaps.
 *   - LLM first for semantic / free-text fields (mineralType, quality,
 *     moisture, companyName, origin, destination, checkpoints, plate,
 *     driver, driverLicense) — regex is brittle on Lao text.
 *   - rawText is always preserved from the regex result.
 */
export function mergeOcrResults(
  regex: OcrExtractedData,
  llm: LlmExtractedFields | null,
): OcrExtractedData {
  if (!llm) return regex;

  // Company display priority: prefer source_company (concession holder, the
  // royalty-paying party for the tax form), then Lao seller, then companyName
  // alias (whatever the prompt aliased), then foreign buyer, then regex.
  const llmCompany =
    llm.sourceCompany?.trim() ||
    llm.sellerName?.trim() ||
    llm.companyName?.trim() ||
    llm.buyerName?.trim() ||
    undefined;

  return {
    documentNumber: pick(regex.documentNumber, llm.documentNumber),
    contractNumber: pick(regex.contractNumber, llm.contractNumber),
    date: pick(regex.date, llm.date),
    quantity: pick(regex.quantity, llm.quantity),

    mineralType: pick(llm.mineralType, regex.mineralType),
    moisture: pick(llm.moisture, regex.moisture),
    quality: pick(llm.quality, regex.quality),

    companyName: pick(llmCompany, regex.companyName),
    origin: pick(llm.origin, regex.origin),
    destination: pick(llm.destination, regex.destination),
    exportCheckpoint: pick(llm.exportCheckpoint, regex.exportCheckpoint),
    transitCountry: pick(llm.transitCountry, regex.transitCountry),
    destinationCountry: pick(llm.destinationCountry, regex.destinationCountry),
    plate: pick(llm.plate, regex.plate),
    driver: pick(llm.driver, regex.driver),
    driverLicense: pick(llm.driverLicense, regex.driverLicense),

    // P2 fields — Gemini's prompt doesn't surface most of these yet,
    // so prefer the LLM (Haiku) extraction when available and fall back
    // to whatever the server returned (usually undefined for legacy
    // engines).
    buyerName: pick(llm.buyerName, regex.buyerName),
    contractDate: pick(llm.contractDate, regex.contractDate),
    hsCode: pick(llm.hsCode, regex.hsCode),
    productSize: pick(llm.productSize, regex.productSize),
    productType: pick(llm.productType, regex.productType),
    projectName: pick(llm.projectName, regex.projectName),
    // batchNumber stays a number — pick() works on strings only, so
    // do the priority check inline (LLM first, regex fallback).
    batchNumber:
      typeof llm.batchNumber === "number"
        ? llm.batchNumber
        : regex.batchNumber,
    concessionLicense: pick(llm.concessionLicense, regex.concessionLicense),
    concessionLicenseDate: pick(
      llm.concessionLicenseDate,
      regex.concessionLicenseDate,
    ),

    rawText: regex.rawText,
  };
}
