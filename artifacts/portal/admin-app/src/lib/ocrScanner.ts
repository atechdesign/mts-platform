import Tesseract from "tesseract.js";
// Webpack/Next.js doesn't support Vite's `?url` import syntax. Load the
// pdf.js worker from a CDN at runtime instead. Pin the version to the
// installed pdfjs-dist major to avoid worker/main-thread mismatches.
const pdfWorkerSrc =
  "https://cdn.jsdelivr.net/npm/pdfjs-dist@5.5.207/build/pdf.worker.min.mjs";

export interface OcrExtractedData {
  engine?: "gemini" | "vision";
  documentNumber?: string;
  contractNumber?: string;
  /** Issue date of the document — prefers letter date over contract date. */
  date?: string;
  mineralType?: string;
  quantity?: string;
  moisture?: string;
  quality?: string;
  companyName?: string;
  origin?: string;
  destination?: string;
  exportCheckpoint?: string;
  transitCountry?: string;
  destinationCountry?: string;
  plate?: string;
  driver?: string;
  driverLicense?: string;
  buyerName?: string;
  contractDate?: string;
  hsCode?: string;
  productSize?: string;
  productType?: string;
  projectName?: string;
  batchNumber?: number;
  concessionLicense?: string;
  concessionLicenseDate?: string;
  rawText: string;
}

const LAO_MONTHS: Record<string, number> = {
  "ມ.ກ": 1,
  ມກ: 1,
  January: 1,
  Jan: 1,
  "ກ.ຜ": 2,
  ກຜ: 2,
  February: 2,
  Feb: 2,
  "ມ.ນ": 3,
  ມນ: 3,
  March: 3,
  Mar: 3,
  "ເ.ສ": 4,
  ເສ: 4,
  April: 4,
  Apr: 4,
  "ພ.ພ": 5,
  ພພ: 5,
  May: 5,
  "ມ.ຖ": 6,
  ມຖ: 6,
  June: 6,
  Jun: 6,
  "ກ.ລ": 7,
  ກລ: 7,
  July: 7,
  Jul: 7,
  "ສ.ຫ": 8,
  ສຫ: 8,
  August: 8,
  Aug: 8,
  "ກ.ຍ": 9,
  ກຍ: 9,
  September: 9,
  Sep: 9,
  Sept: 9,
  "ຕ.ລ": 10,
  ຕລ: 10,
  October: 10,
  Oct: 10,
  "ພ.ຈ": 11,
  ພຈ: 11,
  November: 11,
  Nov: 11,
  "ທ.ວ": 12,
  ທວ: 12,
  December: 12,
  Dec: 12,
};

const MINERAL_KEYWORDS: Record<string, string> = {
  "iron ore": "iron",
  "iron ore crushed": "iron",
  "iron ore lump": "iron",
  "iron ore fines": "iron",
  "hs code: 26.01": "iron",
  "hs code:26.01": "iron",
  "26.01": "iron",
  แร่เหล็ก: "iron",
  iron: "iron",
  ເຫຼັກ: "iron",
  ແຮ່ເຫຼັກ: "iron",
  ແຮ່ຄ: "iron",
  "ແຮ່ ຄ": "iron",
  gold: "gold",
  ຄຳ: "gold",
  ທອງຄຳ: "gold",
  ແຮ່ທອງຄຳ: "gold",
  copper: "copper",
  ທອງແດງ: "copper",
  ແຮ່ທອງແດງ: "copper",
  silver: "silver",
  ເງິນ: "silver",
  ແຮ່ເງິນ: "silver",
  coal: "coal",
  ຖ່ານຫີນ: "coal",
  tin: "tin",
  ດີບຸກ: "tin",
  ແຮ່ດີກົ່ວ: "tin",
  ແຮ່ກົ່ວ: "tin",
  lead: "lead",
  ກົ່ວ: "lead",
  zinc: "zinc",
  ສັງກະສີ: "zinc",
  potash: "potash",
  ໂພແທດ: "potash",
  ແຮ່ໂພແທດ: "potash",
  gypsum: "gypsum",
  ຢິບຊຽມ: "gypsum",
  ຫີນກາວ: "gypsum",
  bauxite: "bauxite",
  ບັອກໄຊ: "bauxite",
  ແຮ່ບັອກໄຊ: "bauxite",
  limestone: "limestone",
  ຫີນປູນ: "limestone",
};

function extractCompanyName(text: string): string | undefined {
  const patterns = [
    /ບໍລິສັດ\s+([^\n\r,]+?)(?:\s+(?:ຈຳກັດ|co\.|ltd|llc|limited|trading|co,ltd|co\.ltd).*)?(?:\n|$)/i,
    /company[:\s]+([^\n\r]+)/i,
    /(?:ຊື່ບໍລິສັດ|ຊື່ກິດຈະການ)[:\s]+([^\n\r]+)/i,
  ];
  for (const pat of patterns) {
    const match = text.match(pat);
    if (match) {
      const name = match[0].trim().replace(/\n.*$/s, "").trim();
      if (name.length > 3) return name;
    }
  }

  const laoCompanyIdx = text.indexOf("ບໍລິສັດ");
  if (laoCompanyIdx !== -1) {
    const snippet = text
      .slice(laoCompanyIdx, laoCompanyIdx + 120)
      .split(/\n/)[0]
      .trim();
    if (snippet.length > 5) return snippet;
  }
  return undefined;
}

function extractContractNumber(text: string): string | undefined {
  const patterns = [
    /ເລກທີ\s*[:\s]*(\d[\d\/\-\.]*\d)/i,
    /ເລກທີ\s+(\S+)/i,
    /(?:ສັນຍາ|contract|license|permit|ໃບອະນຸຍາດ|ສຳປະທານ)[^\d]*?(\d[\d\-\/\.]+\d)/i,
    /(?:No\.?)\s*[:：]?\s*(\d[\d\-\/\.]+\d)/i,
    /(\d{2,4}[\-\/]\d{2,4}[\-\/]\d{2,4}[\-\/]\w+)/,
    /([A-Z]{2,5}[\-\/]\d{3,})/i,
  ];
  for (const pat of patterns) {
    const match = text.match(pat);
    if (match) return match[1].trim();
  }
  return undefined;
}

function extractDate(text: string): string | undefined {
  for (const [monthStr, monthNum] of Object.entries(LAO_MONTHS)) {
    const escapedMonth = monthStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(`(\\d{1,2})\\s*${escapedMonth}\\s*(\\d{4})`, "i"),
      new RegExp(`(\\d{1,2})\\s+${escapedMonth}\\s+(\\d{4})`, "i"),
    ];
    for (const pat of patterns) {
      const match = text.match(pat);
      if (match) {
        const day = parseInt(match[1], 10);
        const year = parseInt(match[2], 10);
        if (day >= 1 && day <= 31 && year >= 2000 && year <= 2100) {
          return `${year}-${String(monthNum).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        }
      }
    }
  }

  const numPatterns = [
    /(\d{4})[\-\/\.](\d{1,2})[\-\/\.](\d{1,2})/,
    /(\d{1,2})[\-\/\.](\d{1,2})[\-\/\.](\d{4})/,
    /(\d{1,2})[\-\/\.](\d{1,2})[\-\/\.](\d{2})(?!\d)/,
  ];
  for (const pat of numPatterns) {
    const match = text.match(pat);
    if (match) {
      const parts = match.slice(1).map(Number);
      if (parts[0] > 100) {
        const [y, m, d] = parts;
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31)
          return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      }
      if (parts[2] > 100) {
        const [d, m, y] = parts;
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31)
          return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      }
      if (parts[2] < 100) {
        const [d, m, y2] = parts;
        const y = y2 + 2000;
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31)
          return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      }
    }
  }
  return undefined;
}

function extractMineral(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const [keyword, type] of Object.entries(MINERAL_KEYWORDS)) {
    if (lower.includes(keyword.toLowerCase())) return type;
  }
  if (text.includes("ແຮ່ທາດ") && lower.includes("iron")) return "iron";
  return undefined;
}

function extractQuality(text: string): string | undefined {
  const fePatterns = [
    /Fe[\s]*\([\s]*([\d]+\.?[\d]*)[\s]*%\)/i,
    /Fe[\s]*([\d]+\.?[\d]*)[\s]*%/i,
    /(?:grade|fe)[:\s]*([5-9]\d\.?\d*)\s*%/i,
  ];
  for (const pat of fePatterns) {
    const match = text.match(pat);
    if (match) return match[1].trim();
  }

  const qualityKeywords = [
    "ຄຸນນະພາບສະເລ່ຍ",
    "ຄຸນະພາບສະເລ່ຍ",
    "ຄຸນະພາບ",
    "ຄຸນນະພາບ",
    "average quality",
    "quality",
    "grade",
    "purity",
  ];
  for (const kw of qualityKeywords) {
    const escapedKw = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(
      `${escapedKw}[^\\d]{0,20}?([\\d]+\\.?[\\d]*)\\s*%?`,
      "i",
    );
    const match = text.match(pattern);
    if (match) {
      const num = parseFloat(match[1]);
      if (num > 0 && num <= 100) return match[1].trim();
    }
  }
  return undefined;
}

function extractQuantity(text: string): string | undefined {
  const weightPatterns = [
    /ນ້ຳໜັກ[:\s]*([0-9][0-9,\.]*)\s*(?:ໂຕນ|ກ\.ໂ|ກກ|ton|kg)/i,
    /([0-9][0-9,\.]*)\s*ໂຕນ/i,
    /(?:ປະລິມານ|ຈຳນວນ|qty|quantity|net weight|weight)[:\s]*([0-9][0-9,\.]*)\s*/i,
    /([0-9][0-9,\.]*)\s*(?:tons?|ton|MT)/i,
  ];
  for (const pat of weightPatterns) {
    const match = text.match(pat);
    if (match) {
      const raw = match[1].replace(/,/g, "").trim();
      if (parseFloat(raw) > 0) return raw;
    }
  }
  return undefined;
}

function extractMoisture(text: string): string | undefined {
  const kwds = ["ຄວາມຊຸ່ມ", "moisture", "humidity"];
  for (const kw of kwds) {
    const escapedKw = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(
      `${escapedKw}[^\\d]{0,15}?([\\d]+\\.?[\\d]*)\\s*%?`,
      "i",
    );
    const match = text.match(pattern);
    if (match) {
      const num = parseFloat(match[1]);
      if (num >= 0 && num <= 100) return match[1].trim();
    }
  }
  return undefined;
}

function cleanLocationValue(value: string): string | undefined {
  const cleaned = value
    .replace(/\s+/g, " ")
    .replace(/[,:;.\-–]+$/g, "")
    .trim();
  return cleaned.length >= 3 ? cleaned : undefined;
}

function extractLocation(
  text: string,
  keywords: string[],
): string | undefined {
  for (const keyword of keywords) {
    const escapedKw = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const patterns = [
      new RegExp(
        `${escapedKw}[:\\s]*([^\\n\\r]{3,120}?)(?=\\s{2,}|\\n|\\r|$)`,
        "i",
      ),
      new RegExp(
        `${escapedKw}[^\\n\\r]{0,12}?[:：-]\\s*([^\\n\\r]{3,120})`,
        "i",
      ),
    ];
    for (const pattern of patterns) {
      const match = text.match(pattern);
      const value = cleanLocationValue(match?.[1] || "");
      if (value) return value;
    }
  }
  return undefined;
}

function extractPlate(text: string): string | undefined {
  const patterns = [
    /(?:plate|vehicle|truck|license\s*plate|ທະບຽນລົດ|ເລກທະບຽນ)[:\s]*([A-Za-z0-9ກ-ໝ\-\s]{3,20})/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const value = match?.[1]?.replace(/\s+/g, " ").trim();
    if (value && value.length >= 3) return value;
  }
  return undefined;
}

function extractDriver(text: string): string | undefined {
  const patterns = [
    /(?:driver|chauffeur|ຄົນຂັບ|ຊື່ຄົນຂັບ)[:\s]*([^\n\r,]{3,80})/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const value = match?.[1]?.replace(/\s+/g, " ").trim();
    if (value && value.length >= 3) return value;
  }
  return undefined;
}

function extractDriverLicense(text: string): string | undefined {
  const patterns = [
    /(?:driver\s*license|license\s*no|DL|ໃບຂັບຂີ່|ເລກທີໃບຂັບຂີ່)[:\s#-]*([A-Za-z0-9\-\/]{4,40})/i,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    const value = match?.[1]?.trim();
    if (value && value.length >= 4) return value;
  }
  return undefined;
}

export function parseOcrText(text: string): OcrExtractedData {
  const contractNumber = extractContractNumber(text);
  const date = extractDate(text);
  const mineralType = extractMineral(text);
  const quantity = extractQuantity(text);
  const moisture = extractMoisture(text);
  const quality = extractQuality(text);
  const companyName = extractCompanyName(text);
  const origin = extractLocation(text, [
    "origin",
    "from",
    "ຕົ້ນທາງ",
    "ສະຖານທີ່ຕົ້ນທາງ",
    "ຂົນສົ່ງແຕ່",
  ]);
  const destination = extractLocation(text, [
    "destination",
    "to",
    "ປາຍທາງ",
    "ສະຖານທີ່ປາຍທາງ",
    "ສົ່ງອອກຜ່ານດ່ານ",
    "ໄປຫາ",
  ]);
  const plate = extractPlate(text);
  const driver = extractDriver(text);
  const driverLicense = extractDriverLicense(text);

  return {
    contractNumber,
    date,
    mineralType,
    quantity,
    moisture,
    quality,
    companyName,
    origin,
    destination,
    plate,
    driver,
    driverLicense,
    rawText: text,
  };
}

export async function scanImageFile(file: File): Promise<OcrExtractedData> {
  const result = await Tesseract.recognize(file, "eng+lao", {
    logger: () => { },
  });
  return parseOcrText(result.data.text);
}

let pdfJsLibPromise: Promise<typeof import("pdfjs-dist")> | null = null;

async function loadPdfJs() {
  const pdfjsLib = await (pdfJsLibPromise ??= import("pdfjs-dist"));
  if (pdfjsLib.GlobalWorkerOptions.workerSrc !== pdfWorkerSrc) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerSrc;
  }
  return pdfjsLib;
}

async function renderPdfPageToCanvas(file: File): Promise<HTMLCanvasElement> {
  const pdfjsLib = await loadPdfJs();

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) })
    .promise;
  const page = await pdf.getPage(1);

  const scale = 2;
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to create PDF canvas context");
  }
  await page.render({ canvas, canvasContext: ctx, viewport }).promise;
  return canvas;
}

export async function scanPdfFile(file: File): Promise<OcrExtractedData> {
  const canvas = await renderPdfPageToCanvas(file);
  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob((b) => resolve(b!), "image/png");
  });
  if (!blob) {
    throw new Error("Unable to convert PDF page to image");
  }
  const imageFile = new File([blob], "page.png", { type: "image/png" });
  return scanImageFile(imageFile);
}

export async function scanFile(file: File): Promise<OcrExtractedData> {
  if (file.type === "application/pdf") {
    return scanPdfFile(file);
  }
  return scanImageFile(file);
}

// ─────────────────────────────────────────────────────────
// Real MTS OCR API (mts-ocr-api Flask service)
// Endpoint: POST {NEXT_PUBLIC_OCR_API_BASE}/api/ocr-sync[?engine=vision|gemini]
// Returns: { ok, text, data, engine, processedAt }
//   • text — raw OCR text
//   • data — server-side parsed fields (parser.py / parse_document or
//            Gemini-extracted structured JSON, same shape either way)
//
// Engine selection (in priority order):
//   1. `engine` argument passed to scanDocumentApi()
//   2. `NEXT_PUBLIC_OCR_ENGINE` env var
//   3. "gemini" (default — substantially more accurate on stylized Lao
//      fonts than Cloud Vision; requires GEMINI_API_KEY on the backend)
//
// We prefer the server's `data` and fall back to local parseOcrText() for
// fields the server doesn't extract (moisture, plate, driver, license).
// ─────────────────────────────────────────────────────────

export type OcrEngine = "vision" | "gemini";

function resolveEngine(explicit?: OcrEngine): OcrEngine {
  if (explicit === "vision" || explicit === "gemini") return explicit;
  const fromEnv = (process.env.NEXT_PUBLIC_OCR_ENGINE || "").toLowerCase();
  if (fromEnv === "vision" || fromEnv === "gemini") return fromEnv;
  return "gemini";
}

/** Shape returned by mts-ocr-api's /api/ocr-sync — the parsed-data half. */
interface ServerParsedData {
  // Issuer / header
  ministry?: string;
  department?: string;
  department_code?: string;
  // Document metadata
  document_type?: string;
  document_number?: string;
  document_date?: string;
  subject?: string;
  // Mineral product
  mineral_type?: string;
  mineral_name_lao?: string;
  mineral_name_en?: string;
  mineral_subtype?: string;
  hs_code?: string;
  quality?: string;
  quantity?: { value?: string; unit?: string; raw?: string } | string;
  size?: string;
  // Logistics
  origin?: string;
  destination?: string;
  border_crossing?: string;
  transport_method?: string;
  vehicle_count?: number;
  // Counterparties — Gemini distinguishes all three, parser.py only
  // populates `org_name` (alias = seller_name || buyer_name).
  seller_name?: string;     // Lao party authorized to sell (taxable)
  buyer_name?: string;      // Foreign buyer (e.g. "Fangchenggang ... co. LTD")
  source_company?: string;  // Mining-source company (ທີ່ໄດ້ຊື້ຈາກ ...)
  org_name?: string;        // legacy alias
  phone?: string;
  // Contract
  contract_number?: string;
  contract_date?: string;
  amount_usd?: { value?: string; currency?: string; raw?: string };
  // Misc
  signer?: string;
  year?: number;
  all_dates?: string[];
  legacy?: Record<string, string | undefined>;
}

interface OcrSyncResponse {
  ok: boolean;
  text?: string;
  data?: ServerParsedData;
  error?: string;
  processedAt?: string;
}

const OCR_API_BASE = (
  process.env.NEXT_PUBLIC_OCR_API_BASE || "http://10.0.100.41:8888"
).replace(/\/+$/, "");

/**
 * Map a normalized mineral_type from the server (already lowercased keys
 * like 'iron'/'gold'/...) into the same canonical key the rest of the app
 * uses. Falls back to MINERAL_KEYWORDS lookup if the server returned a
 * label-like string instead.
 */
function normalizeMineralType(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const lower = raw.toLowerCase();
  // Already canonical
  for (const t of Object.values(MINERAL_KEYWORDS)) {
    if (t === lower) return t;
  }
  // Match by keyword
  for (const [keyword, type] of Object.entries(MINERAL_KEYWORDS)) {
    if (lower.includes(keyword.toLowerCase())) return type;
  }
  return raw;
}

function pickQuantity(q: ServerParsedData["quantity"]): string | undefined {
  if (!q) return undefined;
  if (typeof q === "string") return q;
  return q.value || q.raw;
}

/**
 * Calls mts-ocr-api directly (Google Cloud Vision under the hood).
 * Returns OcrExtractedData shape — same as the local Tesseract scanner —
 * preferring server-side parsed fields and falling back to local parsing.
 * Timeout: 2 minutes (large documents can take a while).
 */
export async function scanDocumentApi(
  file: File,
  engine?: OcrEngine,
): Promise<OcrExtractedData> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("lang", "lo");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120_000);

  const chosenEngine = resolveEngine(engine);
  const url = `${OCR_API_BASE}/api/ocr-sync?engine=${encodeURIComponent(chosenEngine)}`;

  let rawResult: OcrSyncResponse;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        accept: "application/json, text/plain, */*",
        // NOT setting Content-Type so browser sets multipart boundary automatically
      },
      body: formData,
      signal: controller.signal,
      mode: "cors",
    });
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`OCR API error: ${res.status} ${res.statusText}`);
    }

    rawResult = (await res.json()) as OcrSyncResponse;
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }

  if (!rawResult.ok || !rawResult.text) {
    throw new Error(rawResult.error ?? "OCR API returned ok=false");
  }

  // Local parse is our fallback for fields the server doesn't extract
  // (moisture, plate, driver, driverLicense, origin/destination free text).
  const localParsed = parseOcrText(rawResult.text);
  const server = rawResult.data ?? {};

  // Prefer the LETTER's own issue date (document_date) over the referenced
  // contract date — the form field is labelled "ລົງວັນທີ" of the LETTER
  // (ໜັງສືແຈ້ງ), not of an inner sale-contract.
  const date = server.document_date || server.contract_date || localParsed.date;

  // Company display priority for resource-calculation context:
  //   1. source_company — mining-concession holder ('ທີ່ໄດ້ຊື້ຈາກ ບໍລິສັດ ...
  //      (ໂຄງການທົດລອງ)'). This is the royalty-paying party and the right
  //      counterparty for the tax/royalty form.
  //   2. seller_name — Lao authorized seller (also taxable)
  //   3. buyer_name — foreign buyer (Fangchenggang ... co. LTD)
  //   4. org_name — legacy alias
  //   5. local regex fallback
  const companyName =
    server.source_company ||
    server.seller_name ||
    server.buyer_name ||
    server.org_name ||
    localParsed.companyName;

  return {
    // The header letter number (e.g. "0002/ພບ.ກຄບ6") — separate from the
    // inner sale-contract number. Consumers that want the letter number
    // (form field "ເລກທີ່ໜັງສືແຈ້ງ") should prefer this.
    documentNumber: server.document_number,
    contractNumber: server.contract_number || localParsed.contractNumber,
    date,
    mineralType:
      normalizeMineralType(server.mineral_type) || localParsed.mineralType,
    quantity: pickQuantity(server.quantity) || localParsed.quantity,
    moisture: localParsed.moisture, // server doesn't extract this yet
    quality: server.quality || localParsed.quality,
    companyName,
    origin: server.origin || localParsed.origin,
    destination: server.destination || localParsed.destination,
    plate: localParsed.plate,
    driver: localParsed.driver,
    driverLicense: localParsed.driverLicense,
    rawText: rawResult.text,
  };
}
