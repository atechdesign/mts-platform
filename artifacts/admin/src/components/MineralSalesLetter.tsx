import { useRef } from "react";
import { XIcon, DownloadIcon, PrinterIcon } from "lucide-react";
import laoEmblemPath from "@assets/Emblem_of_Laos.png.webp";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

interface SalesDeclarationRow {
  id: string;
  company: string;
  companyEn: string;
  mineral: string;
  mineralEn: string;
  qty: number;
  pricePerTon: number;
  royalty: number;
  taxValue: number;
  buyer: string;
  concession: string;
  stockpile: string;
  stockpileQty: number;
  status: string;
  date: string;
}

interface Props {
  row: SalesDeclarationRow;
  lang: "lo" | "en";
  onClose: () => void;
}

function formatDate(dateStr: string) {
  try {
    const d = new Date(dateStr);
    const dd = d.getDate().toString().padStart(2, "0");
    const mm = (d.getMonth() + 1).toString().padStart(2, "0");
    const yyyy = d.getFullYear();
    return {
      lo: `${dd}/${mm}/${yyyy}`,
      en: `${dd}/${mm}/${yyyy}`,
      day: dd,
      month: mm,
      year: yyyy,
    };
  } catch {
    return { lo: dateStr, en: dateStr, day: "01", month: "01", year: "2026" };
  }
}

function laoYear(year: number) {
  return year + 543;
}

// Mineral → HS Code mapping
const HS_CODES: Record<string, string> = {
  Gold: "26.16",
  ທອງຄຳ: "26.16",
  Copper: "26.03",
  ທອງແດງ: "26.03",
  "Iron Ore": "26.01",
  ແຮ່ເຫຼັກ: "26.01",
  Coal: "27.01",
  ຖ່ານຫີນ: "27.01",
  Tin: "26.09",
  ແຮ່ດີບຸກ: "26.09",
  Potash: "31.04",
  ໂປແຕດ: "31.04",
  Gypsum: "25.20",
  ຢິບຊຽມ: "25.20",
  Limestone: "25.21",
  ຫີນປູນ: "25.21",
};

const MINERAL_INTL: Record<string, string> = {
  Gold: "Gold ore crushed",
  ທອງຄຳ: "Gold ore crushed",
  Copper: "Copper ore crushed",
  ທອງແດງ: "Copper ore crushed",
  "Iron Ore": "Iron ore crushed",
  ແຮ່ເຫຼັກ: "Iron ore crushed",
  Coal: "Coal (bituminous)",
  ຖ່ານຫີນ: "Coal (bituminous)",
  Tin: "Tin ore concentrate",
  ແຮ່ດີບຸກ: "Tin ore concentrate",
};

const MINERAL_TYPE_LO: Record<string, string> = {
  Gold: "ແຮ່ຕັ້ງຈາກການຂຸດ, ດ້ວຍວິທີທາງໄຟຟ້າ ແລະ ໂດຍຜ່ານຂະບວນການ",
  ທອງຄຳ: "ແຮ່ຕັ້ງຈາກການຂຸດ, ດ້ວຍວິທີທາງໄຟຟ້າ ແລະ ໂດຍຜ່ານຂະບວນການ",
  Copper: "ແຮ່ຕັ້ງຈາກການຂຸດ, ດ້ວຍຂະໜາດ ແລະ ໂດຍຜ່ານກໍ່ລະຄ",
  ທອງແດງ: "ແຮ່ຕັ້ງຈາກການຂຸດ, ດ້ວຍຂະໜາດ ແລະ ໂດຍຜ່ານກໍ່ລະຄ",
  "Iron Ore": "ແຮ່ຕັ້ງຈາກການຂຸດ, ດ້ວຍຂະໜາດ ແລະ ໂດຍຜ່ານກໍ່ລະຄ",
  ແຮ່ເຫຼັກ: "ແຮ່ຕັ້ງຈາກການຂຸດ, ດ້ວຍຂະໜາດ ແລະ ໂດຍຜ່ານກໍ່ລະຄ",
};

export default function MineralSalesLetter({ row, lang, onClose }: Props) {
  const docRef = useRef<HTMLDivElement>(null);
  const dateInfo = formatDate(row.date);
  const hsCode = HS_CODES[row.mineral] || HS_CODES[row.mineralEn] || "26.01";
  const mineralIntl =
    MINERAL_INTL[row.mineral] ||
    MINERAL_INTL[row.mineralEn] ||
    `${row.mineralEn} ore crushed`;
  const mineralTypeLo =
    MINERAL_TYPE_LO[row.mineral] ||
    MINERAL_TYPE_LO[row.mineralEn] ||
    "ແຮ່ຕັ້ງຈາກການຂຸດ ດ້ວຍວິທີປ.";
  const refNum = row.id.replace("MSD-", "");
  const laoYr = laoYear(parseInt(String(dateInfo.year), 10));

  // Determine export gate and route from concession/stockpile
  const exportGate =
    lang === "lo" ? "ດ່ານທ່ານາແລ້ງ–ໄຊ" : "Dansavanh–Savan Gate";
  const viaRoute =
    lang === "lo"
      ? "ອຸດດົມໄຊ, ເມືອງ ວຽງຈັນ, ແລະ ທ່ານາແລ້ງ ໄປຫາທ່ານຊາຍ ຊື່ ແລະ ທ່ານວຽງຈັນ"
      : "Via Vientiane Capital to Dansavanh Border Checkpoint";
  const destination = lang === "lo" ? "ຈີນ" : "China";

  // Grade by mineral
  const gradeMap: Record<string, string> = {
    Gold: "Au@5g/t",
    ທອງຄຳ: "Au@5g/t",
    Copper: "Cu@2.5%",
    ທອງແດງ: "Cu@2.5%",
    "Iron Ore": "Fe@55.07%",
    ແຮ່ເຫຼັກ: "Fe@55.07%",
    Coal: "CV@5500kcal/kg",
    ຖ່ານຫີນ: "CV@5500kcal/kg",
    Tin: "Sn@2.8%",
    ແຮ່ດີບຸກ: "Sn@2.8%",
  };
  const grade = gradeMap[row.mineral] || gradeMap[row.mineralEn] || "ຕາມໃບ COA";

  const handlePrint = () => {
    if (!docRef.current) return;
    const html = docRef.current.outerHTML;
    const printWin = window.open("", "_blank", "width=900,height=1100");
    if (!printWin) return;
    printWin.document.write(`<!DOCTYPE html><html><head>
   <meta charset="utf-8"/>
   <title>ໜັງສືແຈ້ງຈຳໜ່າຍ ${row.id}</title>
   <link rel="preconnect" href="https://fonts.googleapis.com">
   <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Lao:wght@400;600;700&family=Times+New+Roman&display=swap" rel="stylesheet">
   <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: white; font-family: 'Noto Sans Lao', serif; }
    @media print { body { -webkit-print-color-adjust: exact; } }
   </style>
  </head><body>${html}</body></html>`);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => {
      printWin.print();
      printWin.close();
    }, 800);
  };

  const handleDownloadPDF = async () => {
    if (!docRef.current) return;
    try {
      const canvas = await html2canvas(docRef.current, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
      });
      const imgData = canvas.toDataURL("image/png", 1.0);
      const pdf = new jsPDF("portrait", "mm", "a4");
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = pdf.internal.pageSize.getHeight();
      // Page margins so Lao text doesn't touch the page edge.
      const margin = 10;
      const contentW = pdfW - margin * 2;
      const contentH = pdfH - margin * 2;
      const imgRatio = canvas.height / canvas.width;
      const imgWmm = contentW;
      const imgHmm = contentW * imgRatio;
      let posY = 0;
      let remainH = imgHmm;
      while (remainH > 0) {
        if (posY > 0) pdf.addPage();
        pdf.addImage(imgData, "PNG", margin, margin - posY, imgWmm, imgHmm);
        posY += contentH;
        remainH -= contentH;
      }
      pdf.save(`ໜັງສືແຈ້ງຈຳໜ່າຍ-${row.id}.pdf`);
    } catch (err) {
      console.error("PDF generation failed:", err);
      handlePrint();
    }
  };

  return (
    <div
      className="fixed inset-0 z-[9999] flex flex-col bg-black/60 backdrop-blur-sm"
      data-testid="modal-sales-letter"
    >
      {/* ── Toolbar ── */}
      <div className="flex items-center justify-between px-5 py-3 bg-[#1e293b] shadow-md shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg bg-[#4f46e5]/20 flex items-center justify-center">
            <span className="text-[#818cf8] text-sm">📄</span>
          </div>
          <div>
            <p className="text-white text-sm font-bold ">
              ໜັງສືແຈ້ງຈຳໜ່າຍແຮ່ທາດ
            </p>
            <p className="text-[#94a3b8] text-[11px]">{row.id} · A4 Preview</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#334155] text-[#cbd5e1] text-xs hover:bg-[#475569] transition-colors "
            data-testid="btn-print-letter"
          >
            <PrinterIcon className="w-3.5 h-3.5" />
            ພິມ
          </button>
          <button
            onClick={handleDownloadPDF}
            className="flex items-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#4f46e5] text-white text-xs hover:bg-[#4338ca] transition-colors "
            data-testid="btn-download-pdf"
          >
            <DownloadIcon className="w-3.5 h-3.5" />
            ດາວໂຫຼດ PDF
          </button>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-[#334155] text-[#94a3b8] flex items-center justify-center hover:bg-[#475569] transition-colors"
            data-testid="btn-close-letter"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── A4 Scroll area ── */}
      <div className="flex-1 overflow-y-auto bg-[#374151] py-8 flex justify-center">
        {/* A4 Sheet */}
        <div
          ref={docRef}
          style={{
            width: "794px",
            minHeight: "1123px",
            background: "#ffffff",
            boxShadow: "0 4px 32px rgba(0,0,0,0.4)",
            fontSize: "13px",
            color: "#111",
            padding: "48px 56px 40px 56px",
            position: "relative",
            lineHeight: "1.65",
          }}
        >
          {/* ══ STAMP box (top-right) ══ */}
          <div
            style={{
              position: "absolute",
              top: "44px",
              right: "52px",
              border: "2px solid #8B0000",
              borderRadius: "4px",
              padding: "6px 10px",
              textAlign: "center",
              minWidth: "130px",
            }}
          >
            <p
              style={{
                fontSize: "10px",
                fontWeight: "800",
                color: "#8B0000",
                letterSpacing: "0.5px",
                marginBottom: "2px",
              }}
            >
              ກົດໝາຍ ສາດທາຮາດ
            </p>
            <div
              style={{
                display: "flex",
                gap: "10px",
                justifyContent: "center",
                fontSize: "10px",
                marginBottom: "2px",
              }}
            >
              <span>ຜລ</span>
              <span style={{ fontWeight: "700" }}>ເລກທີ {refNum}</span>
            </div>
            <p style={{ fontSize: "10px" }}>
              ວັນທີ {dateInfo.day}.{dateInfo.month}.{dateInfo.year}
            </p>
          </div>

          {/* ══ NATIONAL EMBLEM ══ */}
          <div style={{ textAlign: "center", marginBottom: "4px" }}>
            <img
              src={laoEmblemPath}
              alt="ກາໝາຍລາວ"
              style={{
                width: "72px",
                height: "72px",
                objectFit: "contain",
                display: "inline-block",
              }}
            />
          </div>

          {/* ══ GOVERNMENT HEADER ══ */}
          <div style={{ textAlign: "center", marginBottom: "6px" }}>
            <p style={{ fontWeight: "700", fontSize: "13px" }}>
              ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
            </p>
            <p style={{ fontSize: "11px", marginBottom: "4px" }}>
              ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ວັດທະນະຖາວອນ
            </p>
            <div
              style={{
                borderTop: "1.5px solid #111",
                margin: "4px auto",
                width: "60%",
              }}
            />
          </div>

          {/* ══ MINISTRY + DEPT HEADER (left side) ══ */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              marginBottom: "12px",
            }}
          >
            <div style={{ fontSize: "12px", lineHeight: "1.8" }}>
              <p style={{ fontWeight: "700" }}>ກະຊວງອຸດສາຫະກຳ ແລະ ການຄ້າ</p>
              <p style={{ fontWeight: "700" }}>
                ກົມທໍລະນີສາດ ແລະ ຄຸ້ມຄອງແຮ່ທາດ
              </p>
            </div>

            {/* Ref number + City/Date */}
            <div
              style={{
                textAlign: "right",
                fontSize: "12px",
                lineHeight: "1.8",
              }}
            >
              <p>
                <span style={{ fontWeight: "700" }}>ເລກທີ</span> {laoYr}——/ກຊ
              </p>
              <p>
                ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ {dateInfo.day}/{dateInfo.month}/
                {dateInfo.year}
              </p>
            </div>
          </div>

          {/* ══ TITLE ══ */}
          <div style={{ textAlign: "center", marginBottom: "14px" }}>
            <p
              style={{
                fontWeight: "700",
                fontSize: "16px",
                textDecoration: "underline",
              }}
            >
              ໜັງສືຢັ້ງຢືນ ຫຼື ຈ.ຕ.ລ
            </p>
            <p style={{ fontWeight: "700", fontSize: "14px" }}>
              ກ່ຽວກັບ: ການຈຳໜ່າຍ ແລະ ສົ່ງອອກ ແຮ່ທາດ
            </p>
          </div>

          {/* ══ ADDRESSED TO ══ */}
          <div
            style={{
              marginBottom: "12px",
              fontSize: "12px",
              lineHeight: "1.8",
            }}
          >
            <p style={{ fontWeight: "700" }}>ທ່ານ:</p>
            <div
              style={{
                paddingLeft: "20px",
                display: "flex",
                flexDirection: "column",
                gap: "2px",
              }}
            >
              <div style={{ display: "flex", gap: "8px" }}>
                <span>-</span>
                <span>
                  ທ່ານ ຫົວໜ້າ ກົດໝາຍ ອຸດສາຫະກຳ ແລະ ການຄ້າ, ກົດໝາຍ ສາດທາຮາດ ແລະ
                  ທ.ດ.ຫລ.
                </span>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <span>-</span>
                <span>ທ່ານ ຫົວໜ້າ ກໍ່ລ ທໍລະນີສາດ ແລະ ຄຸ້ມຄອງ ແລະ ທ.ດ.ຫລ.</span>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <span>-</span>
                <span>
                  ທ່ານ ຫົວໜ້າ ກົ້ມ ວ່ຍ ວ ຈ ໜ ການສ ສ ທ ໜ ກ.ວ.ທ, ຄ ກ ສ ສ ທ ນ ຕ.
                </span>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <span>-</span>
                <span>ທ່ານ ຫົວໜ້າ ກົດ ວ່ຽງ ວ ຈ ໜ ກ, ຄ ກ ສ ສ ທ ນ ຕ.</span>
              </div>
              <div style={{ display: "flex", gap: "8px" }}>
                <span>-</span>
                <span>ທ່ານ ຫົວໜ້າ ບ ລ ສ ດ ແລະ ການຄ້າ ແລ ທ.ດ.ຫ.</span>
              </div>
            </div>
          </div>

          {/* ══ REASON (ເຫດ) ══ */}
          <div
            style={{
              marginBottom: "12px",
              fontSize: "12px",
              lineHeight: "1.8",
            }}
          >
            <p>
              <span style={{ fontWeight: "700" }}>ເຫດ:</span>{" "}
              {lang === "lo"
                ? `ການອະນຸຍາດ ຈຳໜ່າຍ ແລະ ສົ່ງອອກ ແຮ່ທາດ ${row.mineral} ສຳລັບປີ ${dateInfo.year} ຊຶ່ງໄດ້ ຮ/ສ ໃນ ວັນທີ 10 ປ.ຕ ປີ ${dateInfo.year} ຊຶ່ງໝາຍ ລ ດ ດ ດ ດ ດ ລາດ ລ ດ ດ`
                : `Authorization to sell and export ${row.mineralEn} ore for ${dateInfo.year}, as recorded on 10 Jan ${dateInfo.year}, which is registered at Baan Dea-Sioum Port.`}
            </p>
          </div>

          {/* ══ LEGAL BASIS ══ */}
          <div
            style={{
              marginBottom: "14px",
              fontSize: "12px",
              lineHeight: "1.8",
            }}
          >
            <p style={{ fontWeight: "700" }}>ອ້າງ:</p>
            <div
              style={{
                paddingLeft: "20px",
                display: "flex",
                flexDirection: "column",
                gap: "3px",
              }}
            >
              {[
                `ດຳລັດ ກ່ຽວກັບ ການຄຸ້ມຄອງ ແຮ່ທາດ ສະບັບ ເລກທີ 31/ສພຊ, ລົງວັນທີ 3 ພ.ຈ 2017;`,
                `ດຳລັດ ຮັບຮອງ ສຳປະທານ ບໍ່ແຮ່ ໃຫ້ຢ່ ອ.ກ ແລະ ຜ.ດ. ຮ.ຊ, ເມືອງ ວ.ຈ, ແລະ ທ.ດ.ຫ.ລ ຢ ທ.ດ.ຫ.ລ ວັນທີ 18 ກ.ລ 2024;`,
                `ດຳລັດ ໜ້ງ ການ ຈຳໜ່າຍ ແຮ່ທາດ (ໃຫ້ຢ) ປະຈຳ ປີ ${dateInfo.year} ຈຳນວນ ${row.qty.toLocaleString()} ໂຕນ ສະບັບ ຮ.ຊ ວ.ຈ ທ.ດ ວັນທີ 29 ມ.ກ ${dateInfo.year};`,
                `ດຳລັດ ໃ ຢ ຮ ສ ເລກທີ 251211/ທ.ດ, ລົງ ວັນທີ 11 ທ.ວ ${dateInfo.year}.`,
              ].map((item, i) => (
                <div key={i} style={{ display: "flex", gap: "8px" }}>
                  <span>-</span>
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* ══ BODY PARAGRAPH ══ */}
          <div
            style={{
              marginBottom: "14px",
              fontSize: "12px",
              lineHeight: "1.8",
              textAlign: "justify",
            }}
          >
            <p>
              {lang === "lo"
                ? `ກົດໝາຍ ສາດ ທ ຮ ດ, ກ ດ ທ ທ ໍ ລ ະ ນ ສ າ ດ ແ ລ ະ ຄ ຸ້ ມ ຄ ອ ງ ແ ຮ່ ທ າ ດ ອ ະ ນ ຸ ຍ າ ດ ໃ ຫ້ ${row.company} ສ າ ມ າ ດ ດ ຳ ເ ນ ີ ນ ການ ຈ ຳ ໜ່ າ ຍ ແ ຮ່ ທ າ ດ, ດ ້ ວ ຍ ລ າ ຍ ລ ະ ອ ຽ ດ ດ ້ ານ ລ ຸ່ ມ ນ ້ ີ:`
                : `The Geology and Mineral Resources Management Department hereby authorizes ${row.companyEn} to conduct mineral sales and export operations, with details as follows:`}
            </p>
          </div>

          {/* ══ DETAILS TABLE ══ */}
          <table
            style={{
              width: "100%",
              borderCollapse: "collapse",
              fontSize: "12px",
              marginBottom: "16px",
            }}
          >
            <tbody>
              {[
                ["ຊື່ແຮ່ທາດ:", row.mineral, "ຊື່ສາກົນ:", mineralIntl],
                ["HS code:", hsCode, "ປະເພດ:", mineralTypeLo],
                ["ຄຸນນະພາບ:", grade, "ຂະໜາດ:", "1 Cm – 15 Cm"],
                [
                  "ປ້ານ:",
                  `${row.qty.toLocaleString()} ໂຕນ`,
                  "ຂ:",
                  "ລ ດ ຍ ່ ານ",
                ],
                ["ເສັ້ນທາງ:", viaRoute, "", ""],
                [
                  "ດ່ານ:",
                  exportGate,
                  "ປ ລ ຄ:",
                  lang === "lo" ? "ຫ.ດ.ໄ" : "Vietnam",
                ],
                [
                  "ຜ່ານ:",
                  lang === "lo" ? "ຕ ສ ລ າ ດ ຜ ລ" : "Lao Border",
                  "ປະເທດປາຍທາງ:",
                  destination,
                ],
                [
                  "ສັນຍາ-ຂາຍ:",
                  `SL.${refNum.slice(-3)}/DQ, ${row.date}`,
                  "ຜູ້ຊ:",
                  row.buyer,
                ],
              ].map((row, i) => (
                <tr
                  key={i}
                  style={{ background: i % 2 === 0 ? "#fff" : "#fafafa" }}
                >
                  <td
                    style={{
                      border: "1px solid #888",
                      padding: "5px 10px",
                      fontWeight: "700",
                      width: "18%",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {row[0]}
                  </td>
                  <td
                    style={{
                      border: "1px solid #888",
                      padding: "5px 10px",
                      width: "32%",
                    }}
                  >
                    {row[1]}
                  </td>
                  <td
                    style={{
                      border: "1px solid #888",
                      padding: "5px 10px",
                      fontWeight: "700",
                      width: "18%",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {row[2]}
                  </td>
                  <td
                    style={{
                      border: "1px solid #888",
                      padding: "5px 10px",
                      width: "32%",
                    }}
                  >
                    {row[3]}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* ══ CLOSING TEXT ══ */}
          <p
            style={{
              fontSize: "12px",
              marginBottom: "32px",
              lineHeight: "1.8",
            }}
          >
            {lang === "lo"
              ? `ກົດໝາຍ, ຈຶ່ງອອກ ແລະ ອ ນ ຸ ຍ າ ດ ດ ້ ວ ຍ ຂ ້ າ ພ ເ ຈ ້ ານ ໃ ຫ້ ດ ຳ ເ ນ ີ ນ ການ ຈ ຳ ໜ່ າ ຍ ແ ຮ ທ າ ດ ໄ ດ ້.`
              : `Therefore, this letter is issued and authorized by the department to proceed with the declared mineral sales and export operations.`}
          </p>

          {/* ══ SIGNATURE BLOCK ══ */}
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              marginBottom: "40px",
            }}
          >
            <div style={{ textAlign: "center", minWidth: "220px" }}>
              <p
                style={{
                  fontWeight: "700",
                  fontSize: "13px",
                  marginBottom: "2px",
                }}
              >
                ຫົວໜ້າ ກົດໝາຍ ທໍລະນີສາດ
              </p>
              <p
                style={{
                  fontWeight: "700",
                  fontSize: "13px",
                  marginBottom: "16px",
                }}
              >
                ແລະ ຄຸ້ມຄອງ ແຮ່ທາດ
              </p>

              {/* Signature + Stamp */}
              <div
                style={{
                  position: "relative",
                  display: "inline-block",
                  marginBottom: "8px",
                }}
              >
                {/* Official red stamp circle */}
                <div
                  style={{
                    position: "absolute",
                    top: "-18px",
                    right: "-28px",
                    width: "80px",
                    height: "80px",
                    border: "3px solid #8B0000",
                    borderRadius: "50%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "8px",
                    color: "#8B0000",
                    fontWeight: "800",
                    lineHeight: "1.3",
                    textAlign: "center",
                    padding: "8px",
                    opacity: 0.8,
                    background: "rgba(255,250,250,0.4)",
                  }}
                >
                  ກົດໝາຍ
                  <br />
                  ທໍລະນີ
                  <br />
                  ສາດ
                </div>
                {/* Signature SVG */}
                <div
                  style={{
                    border: "1px dashed #bbb",
                    borderRadius: "6px",
                    padding: "8px 12px",
                    background: "#fafeff",
                    width: "160px",
                  }}
                >
                  <svg
                    viewBox="0 0 120 50"
                    width="120"
                    height="50"
                    style={{ display: "block", opacity: 0.85 }}
                  >
                    <path
                      d="M5,38 Q18,12 30,24 Q42,35 55,20 Q68,5 80,22 Q92,36 105,18 Q110,12 118,28"
                      fill="none"
                      stroke="#1a1a6e"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M22,44 Q40,28 60,38 Q80,46 100,30"
                      fill="none"
                      stroke="#1a1a6e"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      opacity="0.6"
                    />
                  </svg>
                </div>
              </div>
              <p
                style={{
                  fontWeight: "700",
                  fontSize: "13px",
                  marginTop: "6px",
                }}
              >
                ທ. ວິນລະນຸກ ສຸລິໄຊ
              </p>
              <p style={{ fontSize: "11px" }}>ຫົວໜ້າ ກົດໝາຍ</p>
              <p style={{ fontSize: "11px" }}>ກົດທໍລະນີສາດ ແລະ ຄຸ້ມຄອງ</p>
            </div>
          </div>

          {/* ══ REMARKS ══ */}
          <div style={{ marginBottom: "24px" }}>
            <p
              style={{
                fontWeight: "700",
                fontSize: "11px",
                marginBottom: "4px",
              }}
            >
              ສ:
            </p>
            <ul
              style={{
                paddingLeft: "16px",
                fontSize: "10.5px",
                lineHeight: "1.7",
                listStyle: "disc",
              }}
            >
              <li>
                ໃ ດ ລ ດ ດ ດ ທ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ທ ດ ດ
                ດ ດ ດ ດ ດ ດ ດ ດ ດ 7 ວ;
              </li>
              <li>
                ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ
                ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ;
              </li>
              <li>
                ໄດ ທ ດ ດ ທ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ ດ
                ດ ດ ດ ດ ດ ດ ດ 3 ເດືອນ (ໂທ 020 97938673).
              </li>
            </ul>
          </div>

          {/* ══ FOOTER ══ */}
          <div
            style={{
              borderTop: "1px solid #aaa",
              paddingTop: "8px",
              textAlign: "center",
              fontSize: "10px",
              color: "#555",
            }}
          >
            <p>
              ກົດທໍລະນີສາດ ແລະ ຄຸ້ມຄອງ (ທ.ດ.10), ກ ດ ຄ ດ ທ ດ ຄ ທ ດ, ຕ.ໄປສະນີ
              4780; ໂທລະສັບ (856-21) 413001
            </p>
            <p>
              ກ ດ ດ ດ ດ ດ ດ, ນ ດ ຫ ລ ວ ງ ວ ຽ ງ ຈ ັ ນ, ສ ປ ປ ລ, Email:
              dom_reports@yahoo.com{" "}
              <span style={{ fontWeight: "700" }}>ໜ້າ 1</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
