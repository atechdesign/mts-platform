/**
 * seed-quota-letter-template.ts
 * ─────────────────────────────
 * Idempotent seed: creates (or updates) the 4-page
 * ໜັງສືອະນຸມັດແຜນໂຄຕ້າການຈຳໜ່າຍແຮ່ທາດ template in document_templates.
 * Called once at API-server startup; safe to call multiple times.
 */
import { eq } from "drizzle-orm";
import { db } from "./index";
import { documentTemplatesTable } from "./schema/document-templates";

const TEMPLATE_NAME = "ໜັງສືອະນຸມັດແຜນໂຄຕ້າການຈຳໜ່າຍແຮ່ທາດ";
const MODULE_TYPE   = "quota_request";

// ── shared inline styles ────────────────────────────────────────────────────
const BASE_FONT =
  "font-family:'Phetsarath OT','Noto Sans Lao','Times New Roman',serif;color:#111;line-height:1.55;";
const TH_STYLE =
  "background:#eef2ff;padding:7px 8px;border:1px solid #94a3b8;font-weight:700;font-size:10.5px;color:#1e293b;text-align:center;";
const TD_STYLE =
  "padding:6px 8px;border:1px solid #94a3b8;font-size:10.5px;color:#111827;";
const CELL_LABEL =
  "background:#f8fafc;padding:8px 10px;border:1px solid #94a3b8;font-weight:700;font-size:11px;width:32%;vertical-align:top;";
const CELL_VALUE =
  "padding:8px 10px;border:1px solid #94a3b8;font-size:11px;vertical-align:top;color:#111827;";
const APP_TH =
  "background:#f8fafc;padding:6px 7px;border:1px solid #cbd5e1;font-weight:700;font-size:9.5px;color:#1e293b;text-align:center;";
const APP_TD =
  "padding:5px 7px;border:1px solid #cbd5e1;font-size:9.5px;color:#111827;vertical-align:top;";
const PAGE =
  "display:block;box-sizing:border-box;background:#fff;padding:32px 36px;";

// ── helper ──────────────────────────────────────────────────────────────────
function page(content: string) {
  return `<div class="mts-page-sheet" style="${PAGE}${BASE_FONT}">${content}</div>`;
}

function sectionTitle(text: string) {
  return `<p style="margin-top:22px;padding-top:12px;border-top:2px solid #1e293b;font-weight:700;font-size:12px;color:#111827;">${text}</p>`;
}

function subTitle(text: string) {
  return `<p style="margin-top:12px;margin-bottom:6px;font-weight:700;font-size:11px;color:#1e293b;">${text}</p>`;
}

function labeledTable(rows: [string, string][]): string {
  const trs = rows
    .map(
      ([l, v]) =>
        `<tr><td style="${CELL_LABEL}">${l}</td><td style="${CELL_VALUE}">${v}</td></tr>`,
    )
    .join("");
  return `<table style="width:100%;border-collapse:collapse;margin-top:10px;"><tbody>${trs}</tbody></table>`;
}

function simpleTable(heads: string[], rows: string[][]): string {
  const ths = heads.map((h) => `<th style="${APP_TH}">${h}</th>`).join("");
  const trs = rows
    .map(
      (row) =>
        `<tr>${row.map((c) => `<td style="${APP_TD}">${c}</td>`).join("")}</tr>`,
    )
    .join("");
  return `<table style="width:100%;border-collapse:collapse;margin-top:6px;"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
}

// ── 4 pages ─────────────────────────────────────────────────────────────────

/** Page 1 — Main approval letter */
const PAGE1 = page(`
  <!-- header -->
  <div style="text-align:center;margin-bottom:8px;">
    <div style="width:60px;height:60px;margin:0 auto;background:#e2e8f0;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:9px;color:#64748b;">ກາໝາຍ</div>
    <p style="font-weight:700;font-size:12px;margin-top:4px;">ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ</p>
    <p style="font-weight:600;font-size:11px;">ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ວັດທະນະຖາວອນ</p>
    <div style="width:90px;height:1px;background:#111;margin:8px auto 0;"></div>
  </div>

  <!-- org + doc no -->
  <div style="display:flex;justify-content:space-between;gap:24px;margin-top:14px;font-size:11px;">
    <div style="line-height:1.7;">
      <p style="font-weight:700;">ກະຊວງພະລັງງານ ແລະ ບໍ່ແຮ່</p>
      <p style="font-weight:700;">ກົມຄຸ້ມຄອງບໍ່ແຮ່</p>
    </div>
    <div style="text-align:right;line-height:1.7;">
      <p>ເລກທີ: <strong>{{ref_no}}</strong>/ກຄບ</p>
      <p>ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ: <strong>{{issue_date}}</strong></p>
    </div>
  </div>

  <!-- subject -->
  <div style="text-align:center;margin-top:18px;">
    <p style="font-weight:700;font-size:14px;text-decoration:underline;">ໜັງສືອະນຸມັດແຜນໂຄຕ້າການຈຳໜ່າຍແຮ່ທາດ</p>
    <p style="font-size:11px;margin-top:6px;">ແຜນໂຄຕ້າການຜະລິດ ແລະ ຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ ປະຈຳປີ {{issue_date}}</p>
  </div>

  <!-- recipient -->
  <div style="margin-top:16px;font-size:11px;line-height:1.8;">
    <p><strong>ຮຽນ:</strong> ທ່ານ ຫົວໜ້າພະແນກພະລັງງານ ແລະ ບໍ່ແຮ່ ປະຈຳແຂວງ;</p>
    <p>ທ່ານ ຜູ້ອຳນວຍການ {{company_name}};</p>
  </div>

  <!-- references -->
  <div style="margin-top:14px;font-size:11px;line-height:1.9;">
    <p><strong>ອີງຕາມ</strong> ກົດໝາຍວ່າດ້ວຍແຮ່ທາດ (ສະບັບປັບປຸງ) ສະບັບເລກທີ 31/ສພຊ, ລົງວັນທີ 3 ທັນວາ 2017;</p>
    <p>ອີງຕາມ ແຜນການຜະລິດ ແລະ ຈຳໜ່າຍ ຂອງ ໂຄງການ {{organization_name}};</p>
    <p style="margin-top:8px;">ກົມຄຸ້ມຄອງບໍ່ແຮ່ ຕົກລົງອະນຸມັດແຜນໂຄຕ້າ ການຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດໃຫ້
      <strong>{{company_name}}</strong> <span style="color:#475569;">(TIN: {{tin}})</span>
      ຕາມລາຍລະອຽດດັ່ງລຸ່ມນີ້:</p>
  </div>

  <!-- header facts -->
  ${labeledTable([
    ["ໂຄງການ", "{{organization_name}}"],
    ["ສະຖານທີ່", "{{location}}"],
  ])}

  <!-- quota table -->
  <table style="width:100%;border-collapse:collapse;margin-top:12px;font-size:10.5px;">
    <thead>
      <tr>
        <th style="${TH_STYLE}text-align:left;width:26%;">ຊະນິດແຮ່</th>
        <th style="${TH_STYLE}">ໜ່ວຍ</th>
        <th style="${TH_STYLE}">ຄຸນນະພາບ</th>
        <th style="${TH_STYLE}">ຂາຍພາຍໃນ</th>
        <th style="${TH_STYLE}">ສົ່ງອອກ</th>
        <th style="${TH_STYLE}">ລວມ</th>
        <th style="${TH_STYLE}">ມູນຄ່າ (LAK)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="${TD_STYLE}">{{mineral_type}}</td>
        <td style="${TD_STYLE}text-align:center;">ໂຕນ</td>
        <td style="${TD_STYLE}text-align:center;">—</td>
        <td style="${TD_STYLE}text-align:right;">—</td>
        <td style="${TD_STYLE}text-align:right;">—</td>
        <td style="${TD_STYLE}text-align:right;font-weight:700;">{{quantity}}</td>
        <td style="${TD_STYLE}text-align:right;">—</td>
      </tr>
    </tbody>
    <tfoot>
      <tr style="background:#eef2ff;font-weight:700;">
        <td style="${TD_STYLE}font-weight:700;" colspan="3">ລວມທັງໝົດ</td>
        <td style="${TD_STYLE}text-align:right;font-weight:700;">—</td>
        <td style="${TD_STYLE}text-align:right;font-weight:700;">—</td>
        <td style="${TD_STYLE}text-align:right;font-weight:700;color:#4338ca;">{{quantity}}</td>
        <td style="${TD_STYLE}text-align:right;font-weight:700;">—</td>
      </tr>
    </tfoot>
  </table>

  <!-- closing -->
  <p style="margin-top:14px;font-size:11px;line-height:1.9;text-indent:24px;">
    ສະນັ້ນ, ຈຶ່ງແຈ້ງມາຍັງ ທ່ານ ຮັບຊາບ ແລະ ຈັດຕັ້ງປະຕິບັດຕາມລະບຽບການ.
  </p>

  <!-- signature -->
  <div style="display:flex;justify-content:flex-end;margin-top:20px;font-size:11px;">
    <div style="text-align:center;min-width:240px;">
      <p style="font-weight:700;">ຫົວໜ້າກົມຄຸ້ມຄອງບໍ່ແຮ່</p>
      <div style="height:70px;"></div>
      <p style="border-top:1px dashed #64748b;padding-top:4px;">........................................</p>
    </div>
  </div>
`);

/** Page 2 — Appendix: Sections 1–3 (Project details, Budget, Ore processing) */
const PAGE2 = page(`
  ${sectionTitle("ຂໍ້ມູນແນບທ້າຍເອກະສານ — ພາກທີ 1–3")}

  ${subTitle("ພາກທີ 1: ລາຍລະອຽດໂຄງການ")}
  ${labeledTable([
    ["ບໍລິສັດ", "{{company_name}}"],
    ["ໂຄງການ", "{{organization_name}}"],
    ["ສະຖານທີ່", "{{location}}"],
    ["ເນື້ອທີ່", "—"],
    ["ປະເພດວິສາຫະກິດ", "—"],
    ["ສ່ວນແບ່ງ (%)", "—"],
    ["ປະເທດ", "ລາວ"],
    ["ມູນຄ່າການລົງທຶນ", "—"],
  ])}

  ${subTitle("ພາກທີ 2: ແຜນງົບປະມານ")}
  ${simpleTable(
    ["#", "ງວດ", "ງົບປະມານ (LAK)"],
    [
      ["1", "ງວດ 1", "—"],
      ["2", "ງວດ 2", "—"],
      ["3", "ງວດ 3", "—"],
      ["4", "ງວດ 4", "—"],
    ],
  )}

  ${subTitle("ພາກທີ 3: ປະເພດບໍ່ແຮ່ ແລະ ການປຸງແຕ່ງ")}
  ${labeledTable([
    ["ຄາດຄະເນບໍລິມາດແຮ່ທີ່ຈະຂຸດຄົ້ນ", "—"],
    ["ຄາດຄະເນປະລິມານດິນເຟືອຍ", "—"],
    ["ອັດຕາສ່ວນດິນ ແຮ່ ແລະ ດິນເຟືອຍ", "—"],
    ["ຄຸນນະພາບກ່ອນປຸງແຕ່ງ", "—"],
    ["ຄຸນນະພາບຫຼັງປຸງແຕ່ງ", "—"],
    ["ນໍ້າທີ່ໃຊ້ໃນການປຸງແຕ່ງ", "—"],
    ["ນໍ້າທີ່ໃຊ້ຄືນຫຼັງບໍາບັດ", "—"],
    ["ນໍ້າເສຍທີ່ປ່ອຍອອກ", "—"],
    ["ບໍລິມາດຫາງແຮ່", "—"],
    ["ເນື້ອທີ່ຂຸດຄົ້ນ", "—"],
    ["ເນື້ອທີ່ຟື້ນຟູ", "—"],
  ])}
`);

/** Page 3 — Appendix: Sections 4–6 (Mining, Production, Sales plans) */
const PAGE3 = page(`
  ${sectionTitle("ຂໍ້ມູນແນບທ້າຍເອກະສານ — ພາກທີ 4–6")}

  ${subTitle("ພາກທີ 4: ແຜນການຂຸດຄົ້ນ")}
  ${simpleTable(
    ["ຊະນິດແຮ່", "ໜ່ວຍ", "ຄຸນນະພາບ", "ລວມ ຈຳນວນ", "ລວມ ມູນຄ່າ (LAK)", "ງວດ 1", "ງວດ 2", "ງວດ 3", "ງວດ 4"],
    [["{{mineral_type}}", "ໂຕນ", "—", "{{quantity}}", "—", "—", "—", "—", "—"]],
  )}

  ${subTitle("ພາກທີ 5: ແຜນການຜະລິດ")}
  ${simpleTable(
    ["ຊະນິດແຮ່", "ໜ່ວຍ", "ຄຸນນະພາບ", "ລວມ ຈຳນວນ", "ລວມ ມູນຄ່າ (LAK)", "ງວດ 1", "ງວດ 2", "ງວດ 3", "ງວດ 4"],
    [["{{mineral_type}}", "ໂຕນ", "—", "{{quantity}}", "—", "—", "—", "—", "—"]],
  )}

  ${subTitle("ພາກທີ 6: ແຜນການຈຳໜ່າຍ — ຂາຍພາຍໃນ")}
  ${simpleTable(
    ["ຊະນິດແຮ່", "ໜ່ວຍ", "ຈຳໜ່າຍໃຫ້ບໍລິສັດ", "ຄຸນນະພາບ", "ລວມ ຈຳນວນ", "ລວມ ມູນຄ່າ (LAK)"],
    [["{{mineral_type}}", "ໂຕນ", "—", "—", "{{quantity}}", "—"]],
  )}

  ${subTitle("ພາກທີ 6: ແຜນການຈຳໜ່າຍ — ສົ່ງອອກ")}
  ${simpleTable(
    ["ຊະນິດແຮ່", "ໜ່ວຍ", "ສົ່ງອອກໄປປະເທດ", "ຄຸນນະພາບ", "ລວມ ຈຳນວນ", "ລວມ ມູນຄ່າ (LAK)"],
    [["{{mineral_type}}", "ໂຕນ", "—", "—", "{{quantity}}", "—"]],
  )}
`);

/** Page 4 — Appendix: Sections 7–9 (Obligations, Workforce, Environment) */
const PAGE4 = page(`
  ${sectionTitle("ຂໍ້ມູນແນບທ້າຍເອກະສານ — ພາກທີ 7–9")}

  ${subTitle("ພາກທີ 7: ແຜນປະຕິບັດພັນທະຕໍ່ລັດ")}
  ${simpleTable(
    ["ປະເພດພັນທະ", "ຈຳນວນເງິນ", "ສະກຸນເງິນ", "ເທົ່າກັບ (LAK)"],
    [
      ["ຄ່າເຊົ່າທີ່ດິນ", "—", "LAK", "—"],
      ["ຄ່າຊັບພະຍາກອນ", "—", "LAK", "—"],
      ["ອາກອນມູນຄ່າເພີ່ມ", "—", "LAK", "—"],
      ["ອາກອນກຳໄລນິຕິບຸກຄົນ", "—", "LAK", "—"],
      ["ພາສີສົ່ງອອກ", "—", "LAK", "—"],
      ["ກອງທຶນຝຶກອົບຮົມ", "—", "LAK", "—"],
      ["ກອງທຶນພັດທະນາສັງຄົມ", "—", "LAK", "—"],
      ["ກອງທຶນປົກປັກຮັກສາສິ່ງແວດລ້ອມ", "—", "LAK", "—"],
    ],
  )}

  ${subTitle("ພາກທີ 8: ແຜນການໃຊ້ແຮງງານ")}
  ${simpleTable(
    ["ປະເພດ", "ລາວ ຍິງ/ຊາຍ", "ລາວ ແຂວງອື່ນ ຍິງ/ຊາຍ", "ຕ່າງປະເທດ ຍິງ/ຊາຍ", "ເງິນເດືອນ ສະເລ່ຍ"],
    [
      ["ຄຸ້ມຄອງ ແລະ ບໍລິຫານ", "—/—", "—/—", "—/—", "—"],
      ["ວິຊາການ", "—/—", "—/—", "—/—", "—"],
      ["ກຳມະກອນ", "—/—", "—/—", "—/—", "—"],
      ["ກຳມະກອນລາຍວັນ", "—/—", "—/—", "—/—", "—"],
    ],
  )}

  ${subTitle("ພາກທີ 9: ແຜນປົກປັກສິ່ງແວດລ້ອມ ແລະ ສັງຄົມ")}
  <div style="border:1px solid #cbd5e1;padding:7px 8px;margin-top:5px;font-size:9.5px;">
    <span style="color:#64748b;font-weight:700;">ສິ່ງແວດລ້ອມ: </span>—
  </div>
  <div style="border:1px solid #cbd5e1;padding:7px 8px;margin-top:5px;font-size:9.5px;">
    <span style="color:#64748b;font-weight:700;">ຄວາມປອດໄພ ແລະ ສຸຂະພາບ: </span>—
  </div>
  <div style="border:1px solid #cbd5e1;padding:7px 8px;margin-top:5px;font-size:9.5px;">
    <span style="color:#64748b;font-weight:700;">ແຜນການອື່ນໆ: </span>—
  </div>

  <!-- bottom note -->
  <p style="margin-top:24px;font-size:10px;color:#64748b;text-align:center;">
    ເອກະສານສ້າງໂດຍລະບົບຄຸ້ມຄອງຊັບພະຍາກອນ MTS · {{issue_date}}
  </p>
`);

// ── full 4-page HTML ────────────────────────────────────────────────────────
const FOUR_PAGE_HTML = PAGE1 + PAGE2 + PAGE3 + PAGE4;

// ── seed function ───────────────────────────────────────────────────────────
export async function seedQuotaLetterTemplate() {
  try {
    const [existing] = await db
      .select({ id: documentTemplatesTable.id })
      .from(documentTemplatesTable)
      .where(eq(documentTemplatesTable.templateName, TEMPLATE_NAME))
      .limit(1);

    if (existing) {
      // Update HTML + page structure; preserve other fields (isActive, paperSize, etc.)
      await db
        .update(documentTemplatesTable)
        .set({
          filePathOrHtml: FOUR_PAGE_HTML,
          paperSize: "A4",
          orientation: "portrait",
          updatedAt: new Date(),
        })
        .where(eq(documentTemplatesTable.id, existing.id));
      console.log("[seed] quota-letter template updated →", existing.id);
    } else {
      const [row] = await db
        .insert(documentTemplatesTable)
        .values({
          templateName: TEMPLATE_NAME,
          moduleType: MODULE_TYPE,
          filePathOrHtml: FOUR_PAGE_HTML,
          paperSize: "A4",
          orientation: "portrait",
          isActive: true,
        })
        .returning({ id: documentTemplatesTable.id });
      console.log("[seed] quota-letter template created →", row.id);
    }
  } catch (e: any) {
    // Non-fatal: log but don't crash startup.
    console.warn("[seed] quota-letter template seed failed:", e.message);
  }
}
