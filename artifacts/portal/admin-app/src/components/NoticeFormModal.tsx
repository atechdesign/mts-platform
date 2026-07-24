import { useState, useMemo } from "react";
import {
  XIcon,
  FileTextIcon,
  PrinterIcon,
  CalculatorIcon,
  CheckCircleIcon,
  BuildingIcon,
  MapPinIcon,
  AlertTriangleIcon,
} from "lucide-react";
import {
  addDaysToIsoDate,
  BillingNoticeDraftPayload,
  BillingNoticeFundRow,
  BillingNoticeType,
  createBillingNoticeWorkflow,
  formatBillingWorkflowTimestamp,
  NOTICE_PAYMENT_WINDOW_DAYS,
} from "@admin/lib/billingNoticeStore";
import { formatNumber } from "@admin/lib/utils";

// ---- types ----
export type NoticeType = BillingNoticeType;

export interface NoticeFormState {
  type: NoticeType;
  companyId: number;
  companyName: string;
  concessionName: string;
  area: string; // hectares string
  minerals: string;
  province: string;
  district?: string;
  village?: string;
  tin: string;
  year?: number;
  previewDocumentNumber?: string;
  previewIssueDate?: string;
}

interface NoticeFormModalProps {
  state: NoticeFormState;
  onClose: () => void;
  onConfirm: (draft: BillingNoticeDraftPayload) => void;
  lang: "lo" | "en";
}

const FONT = "font-['Noto_Sans_Lao','Inter',sans-serif]";

const FUND_TYPES = [
  { key: "development", lo: "ກອງທຶນພັດທະນາ", en: "Development Fund" },
  { key: "environment", lo: "ກອງທຶນສິ່ງແວດລ້ອມ", en: "Environmental Fund" },
  { key: "rehabilitation", lo: "ກອງທຶນຟື້ນຟູ", en: "Rehabilitation Fund" },
  { key: "community", lo: "ກອງທຶນຊຸມຊົນ", en: "Community Fund" },
  { key: "training", lo: "ກອງທຶນຝຶກອົບຮົມ", en: "Training Fund" },
  { key: "research", lo: "ກອງທຶນຄົ້ນຄ້ວາ", en: "Research Fund" },
];

const CONCESSION_RATES = [
  { label: "20 USD/ha/yr", value: 20 },
  { label: "30 USD/ha/yr", value: 30 },
  { label: "50 USD/ha/yr", value: 50 },
  { label: "100 USD/ha/yr", value: 100 },
];
const LAK_PER_USD = 21_000;

// ─── Official Letter Preview ────────────────────────────────────────────────
function LetterPreview({
  state,
  amountLAK,
  type,
  fundRows,
  penaltyLAK,
  lang,
}: {
  state: NoticeFormState;
  amountLAK: number;
  type: NoticeType;
  fundRows: Array<Pick<BillingNoticeFundRow, "lo" | "en" | "lak">>;
  penaltyLAK: number;
  lang: "lo" | "en";
}) {
  const previewDate = state.previewIssueDate
    ? new Date(state.previewIssueDate)
    : new Date();
  const datetimeStr = previewDate.toLocaleDateString("lo-LA", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const noticeNo = state.previewDocumentNumber || "—";

  return (
    <div
      id="notice-print-area"
      className="bg-white dark:bg-[#1a1d2e] text-[#1e293b] p-8 rounded-xl text-sm leading-relaxed min-h-[600px]"
      style={{ fontFamily: "'Noto Sans Lao', 'Times New Roman', serif" }}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-6">
        <div className="text-[11px] text-[#475569] leading-5">
          <p className="font-bold text-[13px]">
            ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
          </p>
          <p className="font-semibold">
            ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ວັດທະນາຖາວອນ
          </p>
          <div className="border-b-2 border-[#1e293b] w-64 mt-1 mb-1" />
          <p className="font-semibold">ກະຊວງ ພະລັງງານ ແລະ ບໍ່ແຮ່</p>
          <p>ກົມທໍລະນີວິທະຍາ ແລະ ບໍ່ແຮ່</p>
        </div>
        {/* Official Seal SVG */}
        <div className="flex flex-col items-center gap-1">
          <svg
            width="64"
            height="64"
            viewBox="0 0 64 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <circle
              cx="32"
              cy="32"
              r="30"
              stroke="#4f46e5"
              strokeWidth="2.5"
              fill="none"
            />
            <circle
              cx="32"
              cy="32"
              r="24"
              stroke="#4f46e5"
              strokeWidth="1.5"
              fill="none"
            />
            <circle cx="32" cy="32" r="8" fill="#4f46e5" opacity="0.15" />
            <path
              d="M32 12 L34 20 L32 18 L30 20 Z"
              fill="#4f46e5"
              opacity="0.7"
            />
            <path
              d="M32 52 L34 44 L32 46 L30 44 Z"
              fill="#4f46e5"
              opacity="0.7"
            />
            <path
              d="M12 32 L20 30 L18 32 L20 34 Z"
              fill="#4f46e5"
              opacity="0.7"
            />
            <path
              d="M52 32 L44 30 L46 32 L44 34 Z"
              fill="#4f46e5"
              opacity="0.7"
            />
            <text
              x="32"
              y="30"
              textAnchor="middle"
              fontSize="7"
              fill="#4f46e5"
              fontWeight="bold"
            >
              ກ.ພ.ບ
            </text>
            <text
              x="32"
              y="38"
              textAnchor="middle"
              fontSize="5.5"
              fill="#4f46e5"
            >
              MEM
            </text>
          </svg>
          <span className="text-[9px] text-[#4f46e5] font-semibold text-center">
            ກາຈ້ຳທາງການ
          </span>
        </div>
      </div>

      {/* Title */}
      <div className="text-center mb-5">
        <p className="text-[10px] text-[#64748b] mb-1">ເລກທີ: {noticeNo}</p>
        <h2 className="font-bold text-[15px] underline">
          {type === "concession"
            ? "ໜັງສືແຈ້ງຊຳລະຄ່າສຳປະທານ"
            : "ໜັງສືແຈ້ງຊຳລະຄ່າກອງທຶນຮ່ວງທຶນ"}
        </h2>
        <p className="text-[11px] text-[#475569] mt-1">
          {lang === "lo" ? "ວັນທີ" : "Date"}: {datetimeStr}
        </p>
      </div>

      {/* Salutation */}
      <p className="mb-3 text-[12px]">
        {lang === "lo"
          ? "ສະເໜີ: ທ່ານ ຜູ້ອຳນວຍການ ບໍລິສັດ"
          : "To: Managing Director,"}{" "}
        <strong>{state.companyName}</strong>
      </p>
      {state.tin && (
        <p className="text-[11px] text-[#64748b] mb-3">TIN: {state.tin}</p>
      )}

      {/* Body */}
      <p className="mb-3 text-[12px] leading-6">
        {lang === "lo"
          ? `ອີງຕາມ ສັນຍາສຳປະທານ "${state.concessionName || state.companyName}" ໃນເນື້ອທີ່ ${parseFloat(state.area || "0").toLocaleString()} ເຮັກຕາ, ແຂວງ ${state.province || "—"}, ກະຊວງ ພະລັງງານ ແລະ ບໍ່ແຮ່ ຂໍແຈ້ງໃຫ້ຊາບວ່າ:`
          : `Pursuant to the concession agreement "${state.concessionName}" covering an area of ${parseFloat(state.area || "0").toLocaleString()} hectares in ${state.province || "—"} Province, the Ministry of Energy and Mines hereby notifies:`}
      </p>

      {/* Amount block */}
      {type === "concession" ? (
        <div className="border border-[#e2e8f0] rounded-lg p-3 mb-4 bg-[#f8faff]">
          <table className="w-full text-[11px]">
            <tbody>
              <tr className="border-b border-[#e2e8f0]">
                <td className="py-1.5 text-[#475569]">
                  {lang === "lo" ? "ເນື້ອທີ່ສຳປະທານ" : "Concession Area"}
                </td>
                <td className="py-1.5 text-right font-semibold">
                  {parseFloat(state.area || "0").toLocaleString()} ເຮັກຕາ
                </td>
              </tr>
              <tr className={penaltyLAK > 0 ? "border-b border-[#e2e8f0]" : "border-b border-[#e2e8f0]"}>
                <td className="py-1.5 text-[#475569]">
                  {lang === "lo" ? "ຄ່າສຳປະທານ" : "Concession Fee"}
                </td>
                <td className="py-1.5 text-right font-semibold text-[#4f46e5]">
                  {formatNumber((amountLAK - penaltyLAK) / 1_000_000_000, {
                    maxDecimals: 3,
                  })}{" "}
                  ຕື້₭
                </td>
              </tr>
              {penaltyLAK > 0 && (
                <tr className="border-b border-[#e2e8f0]">
                  <td className="py-1.5 text-[#dc2626]">
                    {lang === "lo" ? "ຄ່າປັບໄໝ" : "Penalty / Fine"}
                  </td>
                  <td className="py-1.5 text-right font-semibold text-[#dc2626]">
                    + {formatNumber(penaltyLAK / 1_000_000, { maxDecimals: 3 })}{" "}
                    ລ້ານ₭
                  </td>
                </tr>
              )}
              <tr className="border-b border-[#e2e8f0]">
                <td className="py-1.5 text-[#475569] font-bold">
                  {lang === "lo" ? "ຍອດລວມຊຳລະ" : "Total Due"}
                </td>
                <td className="py-1.5 text-right font-bold text-[#4f46e5] text-[13px]">
                  {formatNumber(amountLAK / 1_000_000_000, { maxDecimals: 3 })}{" "}
                  ຕື້₭
                </td>
              </tr>
              <tr>
                <td className="py-1.5 text-[#475569]">
                  {lang === "lo" ? "ທຽບເທົ່າ USD" : "Equivalent USD"}
                </td>
                <td className="py-1.5 text-right text-[#64748b]">
                  ${formatNumber(amountLAK / LAK_PER_USD / 1000, {
                    maxDecimals: 1,
                  })}
                  K
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <div className="border border-[#e2e8f0] rounded-lg p-3 mb-4 bg-[#f8faff]">
          <table className="w-full text-[11px]">
            <thead>
              <tr className="border-b border-[#e2e8f0] text-[#64748b]">
                <th className="text-left py-1">ປະເພດກອງທຶນ</th>
                <th className="text-right py-1">ຍອດ (₭)</th>
              </tr>
            </thead>
            <tbody>
              {fundRows
                .filter((r) => r.lak > 0)
                .map((row, i) => (
                  <tr key={i} className="border-b border-[#f1f5f9]">
                    <td className="py-1.5">
                      {lang === "lo" ? row.lo : row.en}
                    </td>
                    <td className="py-1.5 text-right font-mono">
                      {formatNumber(row.lak / 1_000_000, { maxDecimals: 1 })}{" "}
                      ລ້ານ₭
                    </td>
                  </tr>
                ))}
              {penaltyLAK > 0 && (
                <tr className="border-b border-[#f1f5f9]">
                  <td className="py-1.5 text-[#dc2626]">
                    {lang === "lo" ? "ຄ່າປັບໄໝ" : "Penalty / Fine"}
                  </td>
                  <td className="py-1.5 text-right font-mono text-[#dc2626] font-semibold">
                    + {formatNumber(penaltyLAK / 1_000_000, { maxDecimals: 3 })}{" "}
                    ລ້ານ₭
                  </td>
                </tr>
              )}
              <tr className="border-t-2 border-[#4f46e5]">
                <td className="py-2 font-bold text-[12px]">
                  {lang === "lo" ? "ລວມທັງໝົດ" : "Grand Total"}
                </td>
                <td className="py-2 text-right font-bold text-[#4f46e5] text-[13px]">
                  {formatNumber(amountLAK / 1_000_000_000, { maxDecimals: 3 })}{" "}
                  ຕື້₭
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      <p className="text-[12px] mb-5 leading-6">
        {lang === "lo"
          ? "ຈຶ່ງຂໍໃຫ້ທ່ານດຳເນີນການຊຳລະພາຍໃນ 15 ວັນ ນັບແຕ່ວັນໄດ້ຮັບໜັງສືສະບັບນີ້. ຖ້າພ້ນກຳນົດ ຈະຖືກດອກເບ້ຍ 0.1% ຕໍ່ມື້."
          : "Please complete payment within 15 days of receiving this notice. Overdue accounts will incur a penalty of 0.1% per day."}
      </p>

      {/* Signature */}
      <div className="flex justify-between items-end mt-8">
        <div className="text-[11px] text-[#94a3b8]">
          <p>{lang === "lo" ? "ໃຫ້ໂອນເງິນ:" : "Wire Transfer To:"}</p>
          <p className="font-semibold text-[#475569]">
            ທະນາຄານ BCEL — ບັນຊີ 01000100123456789
          </p>
          <p className="text-[10px]">
            {lang === "lo"
              ? "ໜ່ວຍງານ: ກົມທໍລະນີວິທະຍາ"
              : "Unit: Dept. of Geology & Mines"}
          </p>
        </div>
        <div className="text-right text-[11px]">
          <p className="text-[#475569] mb-6">
            {lang === "lo" ? "ຜູ້ອຳນວຍການ" : "Director General"}
          </p>
          {/* Digital Signature Line */}
          <div className="relative inline-block">
            <div className="border-b-2 border-dashed border-[#4f46e5] w-40 mb-1" />
            <div className="absolute -top-3 right-0 text-[9px] font-bold text-[#4f46e5] bg-white dark:bg-[#1a1d2e] px-1 rounded border border-[#4f46e5]/30">
              ✍ ລາຍເຊັນດີຈີຕອນ
            </div>
          </div>
          <p className="text-[10px] text-[#94a3b8]">ກ.ພ.ບ / MEM</p>
        </div>
      </div>
    </div>
  );
}

// ─── Main Modal ──────────────────────────────────────────────────────────────
export function NoticeFormModal({
  state,
  onClose,
  onConfirm,
  lang,
}: NoticeFormModalProps) {
  const lo = lang === "lo";
  const isConcession = state.type === "concession";
  const issueDate =
    state.previewIssueDate || new Date().toISOString().slice(0, 10);
  const dueDate = addDaysToIsoDate(issueDate, NOTICE_PAYMENT_WINDOW_DAYS);

  // Concession form fields
  const [ratePerHa, setRatePerHa] = useState("50");
  const [years, setYears] = useState("1");
  const [customRate, setCustomRate] = useState("");

  // Fund form fields
  const [fundAmounts, setFundAmounts] = useState<Record<string, string>>(() =>
    Object.fromEntries(FUND_TYPES.map((f) => [f.key, ""])),
  );

  // Fine/Penalty field (input in million LAK)
  const [penaltyMillion, setPenaltyMillion] = useState("");

  const [showPreview, setShowPreview] = useState(false);

  const areaHa = parseFloat(state.area || "0");
  const rateUSD = parseFloat(customRate || ratePerHa || "0");
  const yrs = parseFloat(years || "1");

  const concessionAmountLAK = useMemo(
    () => Math.round(areaHa * rateUSD * yrs * LAK_PER_USD),
    [areaHa, rateUSD, yrs],
  );

  const fundRows = useMemo(
    () =>
      FUND_TYPES.map((f) => ({
        key: f.key,
        lo: f.lo,
        en: f.en,
        lak: Math.round(parseFloat(fundAmounts[f.key] || "0") * 1_000_000),
      })),
    [fundAmounts],
  );

  const fundTotalLAK = useMemo(
    () => fundRows.reduce((s, r) => s + r.lak, 0),
    [fundRows],
  );

  const penaltyLAK = Math.round(parseFloat(penaltyMillion || "0") * 1_000_000);
  const baseAmountLAK = isConcession ? concessionAmountLAK : fundTotalLAK;
  const amountLAK = baseAmountLAK + penaltyLAK;
  const workflow = useMemo(
    () => createBillingNoticeWorkflow(formatBillingWorkflowTimestamp(issueDate)),
    [issueDate],
  );

  const buildDraftPayload = (): BillingNoticeDraftPayload => ({
    type: state.type,
    issueDate,
    dueDate,
    amountLAK,
    status: "pending",
    demandDate: null,
    workflowStatus: workflow.workflowStatus,
    workflowSteps: workflow.workflowSteps,
    currentStepIndex: workflow.currentStepIndex,
    formSnapshot: {
      companyId: state.companyId,
      companyName: state.companyName,
      concessionName: state.concessionName || state.companyName,
      area: state.area || "",
      minerals: state.minerals || "",
      province: state.province || "",
      district: state.district || "",
      village: state.village || "",
      tin: state.tin || "",
      ...(state.year != null ? { year: state.year } : {}),
      issueDate,
      dueDate,
      paymentWindowDays: NOTICE_PAYMENT_WINDOW_DAYS,
      previewDocumentNumber: state.previewDocumentNumber,
      previewIssueDate: issueDate,
      baseAmountLAK,
      penaltyLAK,
      amountLAK,
      concession: isConcession
        ? {
            areaHa,
            ratePerHaUSD: rateUSD,
            years: yrs,
            customRateUSD: customRate ? parseFloat(customRate || "0") : null,
          }
        : null,
      fund: isConcession
        ? null
        : {
            rows: fundRows,
          },
    },
  });

  const handlePrint = () => {
    const printArea = document.getElementById("notice-print-area");
    if (!printArea) return;
    const w = window.open("", "_blank", "width=800,height=900");
    if (!w) return;
    w.document.write(
      `<html><head><title>Notice</title>
      <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Lao:wght@400;600;700&display=swap" rel="stylesheet">
      <style>body{font-family:'Noto Sans Lao',serif;margin:40px;color:#1e293b}@media print{.no-print{display:none}}</style>
      </head><body>` +
        printArea.innerHTML +
        `</body></html>`,
    );
    w.document.close();
    setTimeout(() => {
      w.focus();
      w.print();
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] w-full max-w-[700px] max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div
          className={`px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between bg-gradient-to-r ${isConcession ? "from-[#4f46e5] to-[#6366f1]" : "from-[#7c3aed] to-[#9333ea]"}`}
        >
          <div className="flex items-center gap-2">
            <FileTextIcon className="size-5 text-white" />
            <div>
              <h3 className={`font-bold text-white text-[14px] ${FONT}`}>
                {isConcession
                  ? lo
                    ? "ຟອມໃບແຈ້ງຊຳລະຄ່າສຳປະທານ"
                    : "Concession Payment Notice Form"
                  : lo
                    ? "ຟອມໃບແຈ້ງຊຳລະຄ່າກອງທຶນຮ່ວງທຶນ"
                    : "JV Fund Payment Notice Form"}
              </h3>
              <p className="text-[11px] text-white/70 mt-0.5">
                {state.companyName}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPreview((p) => !p)}
              className={`flex items-center gap-1.5 h-8 px-3 rounded-xl bg-white/20 text-white text-[11px] font-semibold hover:bg-white/30 transition-colors ${FONT}`}
            >
              <PrinterIcon className="size-3.5" />
              {showPreview
                ? lo
                  ? "ປ້ອນຂໍ້ມູນ"
                  : "Edit Form"
                : lo
                  ? "Preview PDF"
                  : "Preview PDF"}
            </button>
            <button
              onClick={onClose}
              className="size-7 rounded-lg bg-white/20 text-white hover:bg-white/30 flex items-center justify-center"
            >
              <XIcon className="size-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1">
          {showPreview ? (
            <div className="p-4">
              <LetterPreview
                state={state}
                amountLAK={amountLAK}
                type={state.type}
                fundRows={fundRows}
                penaltyLAK={penaltyLAK}
                lang={lang}
              />
            </div>
          ) : (
            <div className="p-5 flex flex-col gap-4">
              {/* Auto-filled company info */}
              <div className="bg-[#f8fafc] dark:bg-[#0f111a] rounded-[16px] border border-[#e2e8f0] dark:border-[#2d3348] p-4">
                <p
                  className={`text-[10px] font-bold text-[#6b7280] uppercase tracking-wider mb-3 ${FONT}`}
                >
                  {lo ? "ຂໍ້ມູນໂຄງການ (Auto-fill)" : "Project Info (Auto-fill)"}
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    {
                      icon: BuildingIcon,
                      label: lo ? "ບໍລິສັດ" : "Company",
                      value: state.companyName,
                    },
                    {
                      icon: FileTextIcon,
                      label: lo ? "ຊື່ສຳປະທານ" : "Concession Name",
                      value: state.concessionName || "—",
                    },
                    {
                      icon: MapPinIcon,
                      label: lo ? "ແຂວງ" : "Province",
                      value: state.province || "—",
                    },
                    {
                      icon: CalculatorIcon,
                      label: lo ? "ເນື້ອທີ່" : "Area",
                      value: `${parseFloat(state.area || "0").toLocaleString()} ha`,
                    },
                  ].map((row, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <row.icon className="size-3.5 text-[#94a3b8] shrink-0" />
                      <div>
                        <p className="text-[9px] text-[#9ca3af] uppercase">
                          {row.label}
                        </p>
                        <p
                          className={`text-[12px] font-semibold text-[#1e2235] dark:text-white ${FONT}`}
                        >
                          {row.value}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Form fields */}
              {isConcession ? (
                /* Concession calculation form */
                <div className="flex flex-col gap-3">
                  <p
                    className={`text-[11px] font-bold text-[#6b7280] uppercase tracking-wider ${FONT}`}
                  >
                    {lo ? "ຄຳນວນຄ່າສຳປະທານ" : "Concession Fee Calculation"}
                  </p>
                  {/* Rate selector */}
                  <div>
                    <label
                      className={`block text-[11px] text-[#6b7280] mb-2 ${FONT}`}
                    >
                      {lo ? "ອັດຕາ (USD/ເຮັກຕາ/ປີ)" : "Rate (USD/ha/year)"}
                    </label>
                    <div className="flex flex-wrap gap-2 mb-2">
                      {CONCESSION_RATES.map((r) => (
                        <button
                          key={r.value}
                          onClick={() => {
                            setRatePerHa(String(r.value));
                            setCustomRate("");
                          }}
                          className={`h-8 px-3 rounded-xl text-[11px] font-semibold border transition-colors ${ratePerHa === String(r.value) && !customRate ? "bg-[#4f46e5] text-white border-[#4f46e5]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#6b7280] hover:text-[#4f46e5]"}`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={customRate}
                        onChange={(e) => {
                          setCustomRate(e.target.value);
                          setRatePerHa("");
                        }}
                        placeholder={lo ? "ໃສ່ອັດຕາເອງ..." : "Custom rate..."}
                        className={`flex-1 h-9 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] px-3 text-sm text-[#1e2235] dark:text-white placeholder:text-[#9ca3af] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 ${FONT}`}
                      />
                      <span className="text-[11px] text-[#9ca3af]">
                        USD/ha/yr
                      </span>
                    </div>
                  </div>
                  {/* Years */}
                  <div>
                    <label
                      className={`block text-[11px] text-[#6b7280] mb-2 ${FONT}`}
                    >
                      {lo ? "ຈຳນວນປີ" : "Number of Years"}
                    </label>
                    <div className="flex gap-2">
                      {["1", "2", "3", "5"].map((y) => (
                        <button
                          key={y}
                          onClick={() => setYears(y)}
                          className={`h-8 px-4 rounded-xl text-[11px] font-semibold border transition-colors ${years === y ? "bg-[#4f46e5] text-white border-[#4f46e5]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#6b7280] hover:text-[#4f46e5]"}`}
                        >
                          {y} {lo ? "ປີ" : "yr"}
                        </button>
                      ))}
                    </div>
                  </div>
                  {/* Calculation result */}
                  <div className="bg-[#eef2ff] dark:bg-[#1e1b4b] border border-[#c7d2fe] dark:border-[#4f46e5]/40 rounded-[16px] p-4">
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div>
                        <p className="text-[10px] text-[#6b7280]">
                          {lo ? "ເນື້ອທີ່" : "Area"}
                        </p>
                        <p
                          className={`text-[13px] font-bold text-[#4f46e5] ${FONT}`}
                        >
                          {areaHa.toLocaleString()} ha
                        </p>
                      </div>
                      <div className="flex items-center justify-center">
                        <span className="text-[#4f46e5] font-bold text-lg">
                          ×
                        </span>
                      </div>
                      <div>
                        <p className="text-[10px] text-[#6b7280]">
                          {lo ? "ອັດຕາ × ປີ" : "Rate × Years"}
                        </p>
                        <p
                          className={`text-[13px] font-bold text-[#4f46e5] ${FONT}`}
                        >
                          ${rateUSD} × {yrs}
                        </p>
                      </div>
                    </div>
                    <div className="border-t border-[#c7d2fe] dark:border-[#4f46e5]/40 mt-3 pt-3 text-center">
                      <p className="text-[10px] text-[#6b7280] mb-1">
                        {lo ? "ຍອດລວມທັງໝົດ" : "Grand Total"}
                      </p>
                      <p
                        className={`text-[22px] font-black text-[#4f46e5] ${FONT}`}
                      >
                        {formatNumber(concessionAmountLAK / 1_000_000_000, {
                          maxDecimals: 3,
                        })}{" "}
                        <span className="text-[14px]">ຕື້₭</span>
                      </p>
                      <p className="text-[11px] text-[#6b7280] mt-0.5">
                        $
                        {formatNumber(concessionAmountLAK / LAK_PER_USD / 1000, {
                          maxDecimals: 1,
                        })}
                        K USD
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                /* Fund multi-input table */
                <div className="flex flex-col gap-3">
                  <p
                    className={`text-[11px] font-bold text-[#6b7280] uppercase tracking-wider ${FONT}`}
                  >
                    {lo
                      ? "ປ້ອນຍອດກອງທຶນ (ລ້ານ₭)"
                      : "Enter Fund Amounts (Million LAK)"}
                  </p>
                  <div className="bg-white dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[16px] overflow-hidden">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-[#f8fafc] dark:bg-[#151827] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                          <th
                            className={`text-left px-4 py-2.5 text-[10px] font-bold text-[#6b7280] uppercase ${FONT}`}
                          >
                            {lo ? "ປະເພດກອງທຶນ" : "Fund Type"}
                          </th>
                          <th
                            className={`text-right px-4 py-2.5 text-[10px] font-bold text-[#6b7280] uppercase ${FONT}`}
                          >
                            {lo ? "ຍອດ (ລ້ານ₭)" : "Amount (M₭)"}
                          </th>
                          <th
                            className={`text-right px-4 py-2.5 text-[10px] font-bold text-[#6b7280] uppercase ${FONT}`}
                          >
                            {lo ? "ທຽບ USD" : "USD equiv."}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {FUND_TYPES.map((f, i) => {
                          const val = parseFloat(fundAmounts[f.key] || "0");
                          const lakVal = val * 1_000_000;
                          return (
                            <tr
                              key={f.key}
                              className={`border-b border-[#f1f5f9] dark:border-[#1e2235] ${i % 2 === 0 ? "" : "bg-[#fafbfd] dark:bg-[#0c0e17]"}`}
                            >
                              <td
                                className={`px-4 py-2.5 text-[12px] font-medium text-[#1e2235] dark:text-[#e2e8f0] ${FONT}`}
                              >
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`size-5 rounded-full bg-[#7c3aed]/10 text-[#7c3aed] text-[9px] font-bold flex items-center justify-center`}
                                  >
                                    {i + 1}
                                  </span>
                                  {lo ? f.lo : f.en}
                                </div>
                              </td>
                              <td className="px-4 py-2.5">
                                <input
                                  type="number"
                                  min="0"
                                  value={fundAmounts[f.key]}
                                  onChange={(e) =>
                                    setFundAmounts((prev) => ({
                                      ...prev,
                                      [f.key]: e.target.value,
                                    }))
                                  }
                                  placeholder="0.000"
                                  className="w-full h-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] px-2 text-right text-sm font-mono text-[#1e2235] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/30"
                                />
                              </td>
                              <td
                                className={`px-4 py-2.5 text-right text-[11px] text-[#6b7280] font-mono`}
                              >
                                {lakVal > 0
                                  ? `$${formatNumber(lakVal / LAK_PER_USD / 1000, { maxDecimals: 1 })}K`
                                  : "—"}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-[#7c3aed] bg-[#f5f3ff] dark:bg-[#1e1b4b]">
                          <td
                            className={`px-4 py-3 font-bold text-[13px] text-[#7c3aed] ${FONT}`}
                          >
                            {lo ? "ລວມທັງໝົດ" : "Grand Total"}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-black text-[15px] text-[#7c3aed] font-mono`}
                          >
                            {formatNumber(fundTotalLAK / 1_000_000, {
                              maxDecimals: 3,
                            })}{" "}
                            ລ້ານ₭
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-semibold text-[12px] text-[#7c3aed] font-mono`}
                          >
                            $
                            {formatNumber(fundTotalLAK / LAK_PER_USD / 1000, {
                              maxDecimals: 1,
                            })}
                            K
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              )}

              {/* ── ຄ່າປັບໄໝ / Penalty Field ── */}
              <div className="flex flex-col gap-2">
                <label className={`text-[11px] font-bold text-[#dc2626] uppercase tracking-wider ${FONT}`}>
                  {lo ? "ຄ່າປັບໄໝ (ລ້ານ₭) — ຖ້າມີ" : "Penalty / Fine (Million ₭) — if applicable"}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="0.001"
                    value={penaltyMillion}
                    onChange={(e) => setPenaltyMillion(e.target.value)}
                    placeholder={lo ? "0.000 — ປ່ອຍຫວ່າງຖ້າບໍ່ມີ" : "0.000 — leave empty if none"}
                    className={`flex-1 h-9 rounded-xl border border-[#fca5a5] dark:border-[#7f1d1d]/50 bg-white dark:bg-[#1a1d2e] px-3 text-sm font-mono text-[#1e2235] dark:text-white placeholder:text-[#9ca3af] focus:outline-none focus:ring-2 focus:ring-[#dc2626]/30 ${FONT}`}
                  />
                  <span className="text-[11px] text-[#dc2626] font-semibold whitespace-nowrap">ລ້ານ₭</span>
                </div>
                {penaltyLAK > 0 && (
                  <p className={`text-[10px] text-[#dc2626] ${FONT}`}>
                    {lo ? "ຄ່າປັບໄໝ:" : "Fine:"}{" "}
                    <strong>
                      {formatNumber(penaltyLAK / 1_000_000, { maxDecimals: 3 })}{" "}
                      ລ້ານ₭
                    </strong>
                    {" "}(${formatNumber(penaltyLAK / LAK_PER_USD, {
                      maxDecimals: 0,
                    })}{" "}
                    USD)
                    {" — "}{lo ? "ຈະລວມໃນຍອດທັງໝົດ" : "included in total"}
                  </p>
                )}
              </div>

              {/* Warning if amount is 0 */}
              {amountLAK === 0 && (
                <div
                  className={`flex items-center gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-900/10 border border-amber-200 dark:border-amber-800 ${FONT}`}
                >
                  <AlertTriangleIcon className="size-4 text-amber-600 shrink-0" />
                  <p className="text-[11px] text-amber-700 dark:text-amber-400">
                    {lo
                      ? "ກະລຸນາໃສ່ຂໍ້ມູນຄ່າໃຊ້ຈ່າຍກ່ອນອອກໃບແຈ້ງ"
                      : "Please enter amounts before issuing the notice"}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-4 border-t border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3 bg-[#f8fafc] dark:bg-[#151827]">
          <div className="text-[11px] text-[#6b7280]">
            {amountLAK > 0 && (
              <span className={FONT}>
                {lo ? "ຍອດທີ່ຈະອອກ:" : "Amount to issue:"}{" "}
                <strong
                  className={isConcession ? "text-[#4f46e5]" : "text-[#7c3aed]"}
                >
                  {formatNumber(amountLAK / 1_000_000_000, { maxDecimals: 3 })}{" "}
                  ຕື້₭
                </strong>
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {showPreview && (
              <button
                onClick={handlePrint}
                className={`flex items-center gap-1.5 h-9 px-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-[12px] font-semibold text-[#6b7280] hover:text-[#4f46e5] hover:border-[#4f46e5] transition-colors ${FONT}`}
              >
                <PrinterIcon className="size-3.5" />
                {lo ? "ພິມ PDF" : "Print PDF"}
              </button>
            )}
            <button
              onClick={onClose}
              className={`h-9 px-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-[12px] text-[#6b7280] hover:bg-[#f1f5f9] dark:hover:bg-[#1a1d2e] transition-colors ${FONT}`}
            >
              {lo ? "ຍົກເລີກ" : "Cancel"}
            </button>
            <button
              onClick={() => amountLAK > 0 && onConfirm(buildDraftPayload())}
              disabled={amountLAK === 0}
              className={`flex items-center gap-1.5 h-9 px-5 rounded-xl text-white text-[12px] font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${isConcession ? "bg-[#4f46e5] hover:bg-[#4338ca]" : "bg-[#7c3aed] hover:bg-[#6d28d9]"} ${FONT}`}
            >
              <CheckCircleIcon className="size-3.5" />
              {lo ? "ອອກໃບແຈ້ງ" : "Issue Notice"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
