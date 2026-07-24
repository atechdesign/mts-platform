import { Router } from "express";
import OpenAI from "openai";

const router = Router();

const AI_MODEL = process.env.AI_MODEL || "openai/gpt-4o-mini";
const AI_SITE_URL = process.env.AI_SITE_URL || "http://localhost:3000";
const AI_SITE_NAME = process.env.AI_SITE_NAME || "MTS Smart Assistant";

const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || "dummy",
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
  defaultHeaders: {
    "HTTP-Referer": AI_SITE_URL,
    "X-Title": AI_SITE_NAME,
  },
});

const MAX_INPUT_CHARS = 8000;
const MIN_INPUT_CHARS = 20;

const SYSTEM_PROMPT = `You are a structured-data extractor for Lao Ministry of Energy & Mines / Finance mineral export documents (ໜັງສືແຈ້ງການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ, ສັນຍາຊື້ຂາຍ, ໃບອະນຸຍາດສົ່ງອອກ, ໃບແຈ້ງມອບ).
Your job: read raw OCR text (Lao + English + numbers, often with OCR errors) and emit a SINGLE JSON object with the fields described below. No prose, no markdown — only the JSON object.

RULES:
- Output VALID JSON ONLY. No code fences, no comments, no trailing text.
- If a field is not clearly present, OMIT it (do NOT invent or guess).
- Lao numerals (໐໑໒໓໔໕໖໗໘໙) MUST be converted to ASCII digits (0123456789).
- Dates MUST be returned as YYYY-MM-DD (Gregorian year). If a Buddhist year ≥ 2500 appears, subtract 543.
- quantity, moisture, quality MUST be numeric strings only (no units, no %).
- mineralType MUST be one canonical lowercase token from this fixed set: iron, gold, copper, silver, coal, tin, lead, zinc, potash, gypsum, bauxite, limestone. Choose the closest match; OMIT if unclear.
- For free-text Lao fields (companyName, origin, destination, etc.), return Lao text as-is (trimmed, no trailing punctuation). Do not translate.
- OCR commonly misreads Lao tone marks and diacritics — be tolerant; match semantically (e.g. "ແຮ່ ຄ" + "HS Code 26.01" → iron).
- For Fe% quality on iron-ore documents: look for "Fe (62%)", "Fe 62.5%", "ຄຸນນະພາບສະເລ່ຍ 62%", "grade 62". Return the number only.

LAO KEYWORD HINTS:
- contractNumber: ສັນຍາຊື້-ຂາຍ + identifier (e.g. "sL001/DQ"), ໃບອະນຸຍາດ. NOT the letter's own ເລກທີ at the top (that's documentNumber, separate field).
- documentNumber: ເລກທີ NNNN/<dept code> at the header (top-right of the page, e.g. "0002/ພບ.ກຄບ6"). Skip body refs like "ສະບັບເລກທີ 31/ສພອ".
- date: header issue date (next to ວັນທີ at the top, e.g. "22 FEB 2024"). NOT the contract's own "ລົງວັນທີ" date — that's contractDate.
- contractDate: "ລົງວັນທີ" / "ສັນຍາ ... ລົງວັນທີ" (e.g. "29 ທັນວາ 2023").
- sellerName: the Lao seller — appears in body after "ອະນຸມັດໃຫ້ ບໍລິສັດ ... ຈຳກັດ" or in ເລື່ອງ: "... ຂອງ ບໍລິສັດ ... ຈຳກັດ". This is the authorized-to-sell party.
- buyerName: the foreign buyer in the table cell "ຜູ້ຮັບຊື້:" / "ຜູ້ຊື້:". Usually has an English name like "Fangchenggang dodge trading co. LTD".
- sourceCompany: the mining-source / concession-holder company — appears after "ທີ່ໄດ້ຊື້ຈາກ ບໍລິສັດ ... ຈຳກັດ" and is usually marked with "(ໂຄງການທົດລອງ)" or "(ໂຄງການຕິດດາວ)" etc. This is the royalty-paying party and the right counterparty for the resource-calculation form.
- companyName: ALIAS — copy from sourceCompany when present, otherwise sellerName, otherwise buyerName. (Front-end uses this as the default 'company' for auto-fill in the royalty/tax form, where the concession holder is the natural target.)
- mineralType: ແຮ່ເຫຼັກ=iron, ແຮ່ທອງຄຳ/ຄຳ=gold, ແຮ່ທອງແດງ=copper, ແຮ່ເງິນ=silver, ຖ່ານຫີນ=coal, ດີບຸກ=tin, ກົ່ວ=lead, ສັງກະສີ=zinc, ໂພແທດ/ໂປຕັສ=potash, ຢິບຊຽມ/ຫີນກາວ=gypsum, ບັອກໄຊ=bauxite, ຫີນປູນ=limestone.
- quantity: ນ້ຳໜັກ, ປະລິມານ, ຈຳນວນ + ໂຕນ/ton/MT.
- moisture: ຄວາມຊຸ່ມ + %.
- quality: ຄຸນນະພາບສະເລ່ຍ, Fe(...%), grade.
- origin: ຕົ້ນທາງ, ສະຖານທີ່ຕົ້ນທາງ, ຂົນສົ່ງແຕ່.
- destination: ປາຍທາງ, ສະຖານທີ່ປາຍທາງ, ໄປຫາ.
- exportCheckpoint: ດ່ານສົ່ງອອກ, ດ່ານ, border crossing.
- transitCountry: ຜ່ານ, ຜ່ານປະເທດ, transit, via.
- destinationCountry: ປະເທດປາຍທາງ, ປະເທດທີ່ຈຳໜ່າຍ.
- plate: ທະບຽນລົດ, ເລກທະບຽນ, license plate.
- driver: ຄົນຂັບ, ຊື່ຄົນຂັບ.
- driverLicense: ໃບຂັບຂີ່, ເລກທີໃບຂັບຂີ່.
- hsCode: "HS code:" / "HS Code" + a numeric code like "26.01". Return the dotted code as-is.
- productSize: ຂະໜາດ (e.g. "≤ 15 Cm", "<= 30 mm"). Return the value as written.
- productType: ປະເພດຜະລິດຕະພັນແຮ່ທາດ — usually a phrase like "ແຮ່ເຫຼັກນຳເຄາະຍາດ (Iron ore crushed)". Return the bilingual phrase if both present, else whichever side is given.
- projectName: ໂຄງການ + name in parentheses inside the "ທີ່ໄດ້ຊື້ຈາກ" clause, e.g. "ໂຄງການຕິດດາວ" or "ໂຄງການທົດລອງ". Return just the project name, no parentheses.
- batchNumber: ຄັ້ງທີ N (integer ≥ 1). Return the number only, not the word.
- concessionLicense: ໃບອະນຸຍາດດຳເນີນກິດຈະການສຳຫຼວດ-ສຳປະທານ / ໃບອະນຸຍາດ + reference like "001-24/ພນ.ກຄບ6". Different from contractNumber + documentNumber.
- concessionLicenseDate: ລົງວັນທີ on the concession-licence line (YYYY-MM-DD).

JSON SCHEMA (omit any field not confidently extracted):
{
  "documentNumber": "string (header — e.g. '0002/ພບ.ກຄບ6')",
  "contractNumber": "string (sale contract — e.g. 'sL001/DQ')",
  "date": "YYYY-MM-DD (document header issue date)",
  "contractDate": "YYYY-MM-DD (contract's own ລົງວັນທີ)",
  "mineralType": "iron|gold|copper|silver|coal|tin|lead|zinc|potash|gypsum|bauxite|limestone",
  "quantity": "numeric string",
  "moisture": "numeric string",
  "quality": "numeric string",
  "sellerName": "Lao authorized seller (ບໍລິສັດ ... ຈຳກັດ in ອະນຸມັດໃຫ້ clause)",
  "buyerName": "foreign buyer — usually has Latin name (e.g. 'ບໍລິສັດ Fangchenggang dodge trading co. LTD')",
  "sourceCompany": "mining-concession holder — appears after 'ທີ່ໄດ້ຊື້ຈາກ ບໍລິສັດ ... ຈຳກັດ', often marked '(ໂຄງການທົດລອງ)' / '(ໂຄງການຕິດດາວ)'. Royalty-paying party.",
  "companyName": "Lao text — alias = sourceCompany || sellerName || buyerName (UI auto-fill default for the royalty form)",
  "origin": "string",
  "destination": "string",
  "exportCheckpoint": "string",
  "transitCountry": "string",
  "destinationCountry": "string",
  "plate": "string",
  "driver": "string",
  "driverLicense": "string",
  "hsCode": "string (e.g. '26.01')",
  "productSize": "string (e.g. '≤ 15 Cm')",
  "productType": "string (Lao + English in parens if available)",
  "projectName": "string (e.g. 'ໂຄງການຕິດດາວ')",
  "batchNumber": "number (integer, e.g. 1)",
  "concessionLicense": "string (e.g. '001-24/ພນ.ກຄບ6')",
  "concessionLicenseDate": "YYYY-MM-DD",
  "confidence": { "<fieldName>": "high|medium|low" }
}

EXAMPLE INPUT:
"""
ໜັງສືແຈ້ງການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ
ເລກທີ 0002/ພບ.ກຄບ6
ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ 22 FEB 2024
ເລື່ອງ: ການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ເຫຼັກ ຄັ້ງທີ 1 ປະຈຳປີ 2024 ຈຳນວນ 20.000 ໂຕນ, ຄຸນນະພາບສະເລ່ຍ 56,04% ຂອງ ບໍລິສັດ ເຊວ ຂຸດຄົ້ນບໍ່ແຮ່ ແລະ ການຄ້າ ຈຳກັດ
ອີງຕາມ ໃບອະນຸຍາດດຳເນີນກິດຈະການສຳຫຼວດ-ສຳປະທານ ສະບັບເລກທີ 001-24/ພນ.ກຄບ6, ລົງວັນທີ 8 ກຸມພາ 2024
ກົມຄຸ້ມຄອງບໍ່ແຮ່ ... ອະນຸມັດໃຫ້ ບໍລິສັດ ເຊວ ຂຸດຄົ້ນບໍ່ແຮ່ ແລະ ການຄ້າ ຈຳກັດ ... ທີ່ໄດ້ຊື້ຈາກ ບໍລິສັດ ແຮ່ເຫຼັກ ໄກອໂດ ຄຳມ່ວນ ຈຳກັດ (ໂຄງການຕິດດາວ)
ປະເພດຜະລິດຕະພັນແຮ່ທາດ: ແຮ່ເຫຼັກນຳເຄາະຍາດ (Iron ore crushed)
HS code: 26.01
ຂະໜາດ: ≤ 15 Cm
ນໍ້າໜັກ: 20.000 ໂຕນ
ຄຸນນະພາບສະເລ່ຍ: Fe@56,04%
ສັນຍາຊື້-ຂາຍ: sL001/DQ, ລົງວັນທີ 29 ທັນວາ 2023
ຜູ້ຮັບຊື້: ບໍລິສັດ Fangchenggang dodge trading co. LTD
ດ່ານສາກົນ: ດ່ານສາກົນນາເພົ້າ-ຈາລໍ
ປະເທດປາຍທາງ: ສປ ຈີນ
"""

EXAMPLE INPUT (second clause showing source company):
"""
ກົມຄຸ້ມຄອງບໍ່ແຮ່ ... ອະນຸມັດໃຫ້ ບໍລິສັດ ເຊວ ຂຸດຄົ້ນບໍ່ແຮ່ ແລະ ການຄ້າ ຈຳກັດ ... ຈຳໜ່າຍຜະລິດຕະພັນແຮ່ເຫຼັກ ທີ່ໄດ້ຊື້ຈາກ ບໍລິສັດ ແຮ່ເຫຼັກ ໄກອໂດ ຄຳມ່ວນ ຈຳກັດ (ໂຄງການທົດລອງ) ...
"""

EXAMPLE OUTPUT:
{"documentNumber":"0002/ພບ.ກຄບ6","contractNumber":"sL001/DQ","date":"2024-02-22","contractDate":"2023-12-29","mineralType":"iron","quantity":"20000","quality":"56.04","sellerName":"ບໍລິສັດ ເຊວ ຂຸດຄົ້ນບໍ່ແຮ່ ແລະ ການຄ້າ ຈຳກັດ","buyerName":"ບໍລິສັດ Fangchenggang dodge trading co. LTD","sourceCompany":"ບໍລິສັດ ແຮ່ເຫຼັກ ໄກອໂດ ຄຳມ່ວນ ຈຳກັດ","companyName":"ບໍລິສັດ ແຮ່ເຫຼັກ ໄກອໂດ ຄຳມ່ວນ ຈຳກັດ","exportCheckpoint":"ດ່ານສາກົນນາເພົ້າ-ຈາລໍ","destinationCountry":"ສປ ຈີນ","hsCode":"26.01","productSize":"≤ 15 Cm","productType":"ແຮ່ເຫຼັກນຳເຄາະຍາດ (Iron ore crushed)","projectName":"ໂຄງການຕິດດາວ","batchNumber":1,"concessionLicense":"001-24/ພນ.ກຄບ6","concessionLicenseDate":"2024-02-08","confidence":{"documentNumber":"high","contractNumber":"high","date":"high","contractDate":"high","mineralType":"high","quantity":"high","quality":"high","sellerName":"high","buyerName":"high","sourceCompany":"high","companyName":"high","exportCheckpoint":"high","destinationCountry":"high","hsCode":"high","productSize":"high","productType":"high","projectName":"high","batchNumber":"high","concessionLicense":"high","concessionLicenseDate":"high"}}`;

router.post("/ai/ocr-extract", async (req, res) => {
  const rawText = typeof req.body?.rawText === "string" ? req.body.rawText : "";

  if (!rawText || rawText.trim().length < MIN_INPUT_CHARS) {
    return res
      .status(400)
      .json({ ok: false, error: "rawText too short or missing" });
  }

  const truncated = rawText.slice(0, MAX_INPUT_CHARS);

  try {
    const completion = await openai.chat.completions.create({
      model: AI_MODEL,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        {
          role: "user",
          content: `Extract structured fields from this Lao mineral document OCR text and return the JSON object as instructed. Omit any field you cannot extract with confidence — do not guess.\n\nOCR TEXT:\n"""\n${truncated}\n"""`,
        },
      ],
      response_format: { type: "json_object" },
      // Bumped from 800 → 1200 after adding 9 P2 fields (hsCode, productSize,
      // productType, projectName, batchNumber, concessionLicense, ...). The
      // confidence map duplicates each key so the total output grew by ~40%.
      max_tokens: 1200,
      temperature: 0,
    });

    const content = completion.choices?.[0]?.message?.content || "{}";
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(content);
    } catch {
      const match = content.match(/\{[\s\S]*\}/);
      if (!match) {
        return res
          .status(500)
          .json({ ok: false, error: "LLM returned non-JSON output" });
      }
      parsed = JSON.parse(match[0]);
    }

    return res.json({ ok: true, data: parsed });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn("[ai-ocr-extract] failed:", message);
    return res
      .status(500)
      .json({ ok: false, error: "LLM extraction failed" });
  }
});

export default router;
