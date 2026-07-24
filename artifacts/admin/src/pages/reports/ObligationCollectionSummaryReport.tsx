/**
 * ObligationCollectionSummaryReport
 * ─────────────────────────────────────────────────────────────────
 * "ສັງລວມພັນທະຕ່າງໆ ທີ່ເກັບໄດ້ຈາກບັນດາໂຄງການຂຸດຄົ້ນແຮ່ທາດ"
 *
 * Variant of ResourceCalcSummaryReport with two extra yellow summary
 * rows at the top:
 *   1. ລວມນັບແຕ່ຊຸ່ມຈາກໂຄງການປົກກະຕິ — running total since project inception
 *      (every approved calc, no period filter)
 *   2. ລວມຈຸງມັດໃນເດືອນ — total for the period currently selected (month/year)
 *
 * Same A4 Landscape export path (html2canvas + jsPDF). Pulled into its
 * own file so the two reports can diverge later without forking — both
 * share the SavedCalculation data shape but the on-paper structure is
 * slightly different.
 */
import { useMemo, useRef, useState } from "react";
import {
  ArrowLeftIcon,
  DownloadIcon,
  Loader2Icon,
} from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { Button } from "@/components/ui/button";
import type { SavedCalculation } from "@/lib/calculationStore";
import { MiniSelect } from "./MiniSelect";
import { formatNumber } from "@/lib/utils";


const LAO_MONTHS = [
  "ມັງກອນ",
  "ກຸມພາ",
  "ມີນາ",
  "ເມສາ",
  "ພຶດສະພາ",
  "ມິຖຸນາ",
  "ກໍລະກົດ",
  "ສິງຫາ",
  "ກັນຍາ",
  "ຕຸລາ",
  "ພະຈິກ",
  "ທັນວາ",
];

const EN_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function parseQty(raw: string | number | undefined): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  if (!raw) return 0;
  const m = String(raw).match(/-?\d[\d,]*(?:\.\d+)?/);
  if (!m) return 0;
  const n = Number(m[0].replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function isOzMineral(unit: string | undefined): boolean {
  return /oz/i.test(unit || "");
}

interface CalcRow {
  no: number;
  company: string;
  round: string;
  grade: string;
  moisture: string;
  qtyTon: string;
  qtyOz: string;
  unitPrice: string;
  totalValue: string;
  rate: string;
  usdAmount: number;
  docNumber: string;
  date: string;
}

interface MineralGroup {
  key: string;
  label: string;
  rows: CalcRow[];
  subtotalQtyTon: number;
  subtotalQtyOz: number;
  subtotalValue: number;
  subtotalUsd: number;
  subtotalRateAvg: number;
}

function buildGroups(calcs: SavedCalculation[]): MineralGroup[] {
  const map = new Map<string, MineralGroup>();
  for (const calc of calcs) {
    const dateRaw = calc.createdAt ? new Date(calc.createdAt) : null;
    const date =
      dateRaw && !isNaN(dateRaw.getTime())
        ? `${String(dateRaw.getDate()).padStart(2, "0")}/${String(dateRaw.getMonth() + 1).padStart(2, "0")}/${dateRaw.getFullYear()}`
        : "";
    // One report row per item — see ResourceCalcSummaryReport for the
    // same refactor; pre-refactor the loop read items[0] only and
    // dropped every other item from the printed obligation summary.
    const items = calc.items ?? [];
    if (items.length === 0) continue;
    for (const item of items) {
      const label =
        item.mineralLabel || item.mineralType || calc.mineral || "ບໍ່ລະບຸ";
      const key = String(label).trim();
      let g = map.get(key);
      if (!g) {
        g = {
          key,
          label: key,
          rows: [],
          subtotalQtyTon: 0,
          subtotalQtyOz: 0,
          subtotalValue: 0,
          subtotalUsd: 0,
          subtotalRateAvg: 0,
        };
        map.set(key, g);
      }
      const qty = parseQty(item.quantity);
      const unit = String(item.quantityUnit ?? "ton");
      const isOz = isOzMineral(unit);
      const rate = Number(item.rate) || 0;
      const unitPrice = Number(item.unitPrice) || 0;
      const salesValue =
        Number(item.salesValue) || (unitPrice && qty ? unitPrice * qty : 0);
      const usd = Number(item.totalValue) || 0;

      g.rows.push({
        no: g.rows.length + 1,
        company: calc.company || "",
        round: String(calc.quarter ?? ""),
        grade:
          item.quality !== undefined && item.quality !== ""
            ? `${item.quality}%`
            : "",
        moisture:
          item.moisture !== undefined && item.moisture !== ""
            ? `${item.moisture}%`
            : "",
        qtyTon: isOz ? "" : qty.toLocaleString(),
        qtyOz: isOz ? qty.toLocaleString() : "",
        unitPrice: unitPrice ? unitPrice.toLocaleString() : "",
        totalValue: salesValue ? salesValue.toLocaleString() : "",
        rate: rate ? `${rate}%` : "",
        usdAmount: usd,
        docNumber: calc.documentNumber || "",
        date,
      });
      if (isOz) g.subtotalQtyOz += qty;
      else g.subtotalQtyTon += qty;
      g.subtotalValue += salesValue;
      g.subtotalUsd += usd;
    }
  }
  for (const g of map.values()) {
    if (g.rows.length > 0) {
      const rateSum = g.rows.reduce(
        (s, r) => s + (parseFloat(r.rate) || 0),
        0,
      );
      g.subtotalRateAvg = rateSum / g.rows.length;
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    a.label.localeCompare(b.label, "lo"),
  );
}

function computeGrandTotal(groups: MineralGroup[]) {
  return groups.reduce(
    (acc, g) => ({
      qtyTon: acc.qtyTon + g.subtotalQtyTon,
      qtyOz: acc.qtyOz + g.subtotalQtyOz,
      value: acc.value + g.subtotalValue,
      usd: acc.usd + g.subtotalUsd,
    }),
    { qtyTon: 0, qtyOz: 0, value: 0, usd: 0 },
  );
}

interface Props {
  language: "lo" | "en";
  data: SavedCalculation[];
  initialYear?: number;
  initialMonth?: number;
  onBack: () => void;
  title?: { lo: string; en: string };
}

export function ObligationCollectionSummaryReport({
  language,
  data,
  initialYear = new Date().getFullYear(),
  initialMonth = new Date().getMonth(),
  onBack,
  title = {
    lo: "ສັງລວມພັນທະຕ່າງໆ ທີ່ເກັບໄດ້ຈາກບັນດາໂຄງການຂຸດຄົ້ນແຮ່ທາດ",
    en: "Obligation Collection Summary",
  },
}: Props) {
  const lo = language === "lo";
  const t = (loText: string, enText: string) => (lo ? loText : enText);
  const [period, setPeriod] = useState<"monthly" | "yearly">("monthly");
  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [busy, setBusy] = useState(false);
  const reportRef = useRef<HTMLDivElement | null>(null);

  // Approved-only calcs are the universe for both totals; the period
  // filter only affects the "monthly/yearly" half.
  const approvedAll = useMemo(
    () => data.filter((c) => c.status === "approved"),
    [data],
  );

  const periodCalcs = useMemo(() => {
    return approvedAll.filter((c) => {
      if (!c.createdAt) return true;
      const d = new Date(c.createdAt);
      if (isNaN(d.getTime())) return true;
      if (period === "monthly")
        return d.getMonth() === month && d.getFullYear() === year;
      return d.getFullYear() === year;
    });
  }, [approvedAll, period, month, year]);

  const groups = useMemo(() => buildGroups(periodCalcs), [periodCalcs]);
  const totalPeriod = useMemo(() => computeGrandTotal(groups), [groups]);

  // Running total = every approved calc regardless of period — same
  // grand-total math, just without the date filter.
  const totalRunning = useMemo(() => {
    const allGroups = buildGroups(approvedAll);
    return computeGrandTotal(allGroups);
  }, [approvedAll]);

  const periodLabel =
    period === "monthly"
      ? `${String(month + 1).padStart(2, "0")} / ${year}`
      : `${year}`;
  const titleLao =
    period === "monthly"
      ? `ສັງລວມການຄິດໄລ່ເກັບລາຍຮັບຈາກ ໂຄງການແຮ່ທາດປະຈຳ ເດືອນ ${String(month + 1).padStart(2, "0")} / ${year}`
      : `ສັງລວມການຄິດໄລ່ເກັບລາຍຮັບຈາກ ໂຄງການແຮ່ທາດປະຈຳ ປີ ${year}`;
  const titleEn =
    period === "monthly"
      ? `Mining Project Revenue Collection Summary — ${EN_MONTHS[month]} ${year}`
      : `Mining Project Revenue Collection Summary — Year ${year}`;

  const formattedDate = (() => {
    const d = new Date();
    return `${String(d.getDate()).padStart(2, "0")} ${EN_MONTHS[d.getMonth()].toUpperCase()} ${d.getFullYear()}`;
  })();

  const handleGeneratePdf = async () => {
    const el = reportRef.current;
    if (!el) return;
    setBusy(true);
    try {
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
      });
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: "a4",
      });
      const pageW = 297;
      const pageH = 210;
      const imgW = pageW;
      const imgH = (canvas.height * imgW) / canvas.width;
      let heightLeft = imgH;
      let position = 0;
      pdf.addImage(canvas, "PNG", 0, position, imgW, imgH, undefined, "FAST");
      heightLeft -= pageH;
      while (heightLeft > 0) {
        position = position - pageH;
        pdf.addPage();
        pdf.addImage(canvas, "PNG", 0, position, imgW, imgH, undefined, "FAST");
        heightLeft -= pageH;
      }
      pdf.save(
        `Obligation-Collection-Summary-${periodLabel.replace(/[\s/]/g, "-")}.pdf`,
      );
    } catch (err) {
      console.warn("[PDF export failed]", err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen">
      <div className="sticky top-[64px] z-10 bg-white dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2d3348] px-3 sm:px-6 py-3">
        {/* Breadcrumb */}
        <div className="text-[11px] text-[#94a3b8] mb-2 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onBack}
            className="hover:text-[#4f46e5] transition-colors"
          >
            {t("ໜ້າຫຼັກ", "Home")}
          </button>
          <span>›</span>
          <button
            type="button"
            onClick={onBack}
            className="hover:text-[#4f46e5] transition-colors"
          >
            {t("ການລາຍງານ", "Reports")}
          </button>
          <span>›</span>
          <span className="text-[#475569] dark:text-[#cbd5e1]">
            {t(title.lo, title.en)}
          </span>
        </div>
        {/* Title row */}
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={onBack}
            className="size-9 flex items-center justify-center rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] dark:hover:bg-[#16192a] text-[#475569] dark:text-[#cbd5e1] transition-colors"
            aria-label={t("ກັບຄືນ", "Back")}
          >
            <ArrowLeftIcon className="w-4 h-4" />
          </button>
          <h1 className="text-lg font-bold text-[#202020] dark:text-white truncate">
            {t(title.lo, title.en)}
          </h1>
          <div className="ml-auto flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 rounded-full border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] p-1 text-xs">
              <button
                type="button"
                onClick={() => setPeriod("monthly")}
                className={`px-4 h-7 rounded-full transition-colors ${
                  period === "monthly"
                    ? "bg-[#4f46e5] text-white font-semibold shadow-sm"
                    : "text-[#475569] dark:text-[#cbd5e1] hover:bg-[#f8faff] dark:hover:bg-[#16192a]"
                }`}
              >
                {t("ລາຍເດືອນ", "Monthly")}
              </button>
              <button
                type="button"
                onClick={() => setPeriod("yearly")}
                className={`px-4 h-7 rounded-full transition-colors ${
                  period === "yearly"
                    ? "bg-[#4f46e5] text-white font-semibold shadow-sm"
                    : "text-[#475569] dark:text-[#cbd5e1] hover:bg-[#f8faff] dark:hover:bg-[#16192a]"
                }`}
              >
                {t("ລາຍປີ", "Yearly")}
              </button>
            </div>
            {period === "monthly" && (
              <MiniSelect
                value={String(month)}
                onChange={(val) => setMonth(Number(val))}
                options={LAO_MONTHS.map((m, i) => ({
                  value: String(i),
                  label: t(m, EN_MONTHS[i]),
                }))}
                testId="select-obligation-summary-month"
              />
            )}
            <MiniSelect
              value={String(year)}
              onChange={(val) => setYear(Number(val))}
              options={Array.from({ length: 10 }).map((_, i) => {
                const y = new Date().getFullYear() - 5 + i;
                return { value: String(y), label: String(y) };
              })}
              testId="select-obligation-summary-year"
            />
            <Button
              onClick={handleGeneratePdf}
              disabled={busy || periodCalcs.length === 0}
              className="h-9 px-4 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-bold gap-1.5"
              data-testid="btn-generate-obligation-summary-pdf"
            >
              {busy ? (
                <Loader2Icon className="w-4 h-4 animate-spin" />
              ) : (
                <DownloadIcon className="w-4 h-4" />
              )}
              {t("ສ້າງລາຍງານ (PDF)", "Generate Report (PDF)")}
            </Button>
          </div>
        </div>
      </div>

      <div
        className="py-6 flex justify-center"
        style={{ paddingLeft: 24, paddingRight: 24 }}
      >
        <div
          ref={reportRef}
          className="bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-white w-full"
          style={{
            minWidth: 1123,
            minHeight: 794,
            padding: "32px 40px",
            fontFamily:
              "'Noto Sans Lao', 'Phetsarath OT', 'Saysettha OT', 'Inter', sans-serif",
          }}
          id="obligation-collection-summary-pdf"
        >
          {/* Header */}
          <div className="grid grid-cols-3 items-start gap-4 mb-3">
            <div className="text-[11px] leading-tight">
              <p className="font-bold">ກະຊວງການເງິນ</p>
              <p className="font-bold">ກົມສ່ວຍສາອາກອນ</p>
            </div>
            <div className="text-center">
              <img
                src="https://upload.wikimedia.org/wikipedia/commons/thumb/6/63/Emblem_of_Laos.svg/200px-Emblem_of_Laos.svg.png"
                alt="Lao Emblem"
                crossOrigin="anonymous"
                className="w-16 h-16 mx-auto object-contain"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
              <p className="text-[11px] font-bold mt-1">
                ສາທາລະນະລັດ ປະຊາທິປະໄຕ ປະຊາຊົນລາວ
              </p>
              <p className="text-[10px]">
                ສັນຕິພາບ ເອກະລາດ ປະຊາທິປະໄຕ ເອກະພາບ ວັດທະນາຖາວອນ
              </p>
              <div className="w-32 border-b border-[#1e293b] mx-auto my-1" />
            </div>
            <div className="text-[10px] text-right leading-tight">
              <p>
                <span className="font-bold text-[#dc2626]">0598</span>
                <span className="ml-2">ເລກທີ ____________ /ກສອ</span>
              </p>
              <p className="mt-1">
                ນະຄອນຫຼວງວຽງຈັນ, ວັນທີ{" "}
                <span className="font-bold">{formattedDate}</span>
              </p>
            </div>
          </div>

          <h2 className="text-center text-[13px] font-bold my-4">
            {lo ? titleLao : titleEn}
          </h2>

          <table className="w-full border-collapse text-[9px]">
            <thead>
              <tr className="bg-[#fff1f2]">
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[28px]">
                  ລ/ດ
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 text-left">
                  ຊື່ບໍລິສັດ
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[36px]">
                  ຄັ້ງທີ
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[60px]">
                  ຄຸນນະພາບ
                  <br />
                  ສະເລ່ຍ
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[55px]">
                  ຄວາມຊຸ່ມ
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[70px] text-right">
                  ຈຳນວນ(ໂຕນ)
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[55px] text-right">
                  ອອນ
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[60px] text-right">
                  ລາຄາ
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[100px] text-right">
                  ມູນຄ່າຈຳ
                  <br />
                  ໝາຍແຮ່ທາດ
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[45px]">
                  ອັດ
                  <br />
                  ຄິດໄລ່
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[100px] text-right">
                  ຄ່າຊັບພະຍາກອນ
                  <br />
                  ໂດລາ
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[60px]">
                  ໜັງສືຄິດໄລ່
                  <br />
                  ເລກທີ
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[60px]">
                  ລົງວັນທີ
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[100px] text-right">
                  ລວມ 01 ເດືອນ
                </th>
                <th className="border border-[#94a3b8] px-1 py-1.5 w-[55px]">
                  ໝາຍເຫດ
                </th>
              </tr>
              {/* Running grand total — every approved calc */}
              <tr className="bg-[#fef9c3] font-bold">
                <td
                  colSpan={5}
                  className="border border-[#94a3b8] px-2 py-1.5 text-left"
                >
                  ລວມນັບແຕ່ຊຸ່ມຈາກໂຄງການປົກກະຕິ
                </td>
                <td className="border border-[#94a3b8] px-1 py-1.5 text-right tabular-nums">
                  {totalRunning.qtyTon.toLocaleString()}
                </td>
                <td className="border border-[#94a3b8] px-1 py-1.5 text-right tabular-nums">
                  {totalRunning.qtyOz.toLocaleString()}
                </td>
                <td className="border border-[#94a3b8] px-1 py-1.5" />
                <td className="border border-[#94a3b8] px-1 py-1.5 text-right tabular-nums text-[#1d4ed8]">
                  {totalRunning.value.toLocaleString()}
                </td>
                <td className="border border-[#94a3b8] px-1 py-1.5" />
                <td className="border border-[#94a3b8] px-1 py-1.5 text-right tabular-nums text-[#15803d]">
                  {totalRunning.usd.toLocaleString()}
                </td>
                <td className="border border-[#94a3b8] px-1 py-1.5" />
                <td className="border border-[#94a3b8] px-1 py-1.5" />
                <td className="border border-[#94a3b8] px-1 py-1.5 text-right tabular-nums text-[#15803d]">
                  {totalRunning.usd.toLocaleString()}
                </td>
                <td className="border border-[#94a3b8] px-1 py-1.5" />
              </tr>
              {/* Period-only total */}
              <tr className="bg-[#fef9c3] font-bold">
                <td
                  colSpan={5}
                  className="border border-[#94a3b8] px-2 py-1.5 text-left"
                >
                  ລວມຈຸງມັດໃນເດືອນ
                </td>
                <td className="border border-[#94a3b8] px-1 py-1.5 text-right tabular-nums">
                  {totalPeriod.qtyTon.toLocaleString()}
                </td>
                <td className="border border-[#94a3b8] px-1 py-1.5 text-right tabular-nums">
                  {totalPeriod.qtyOz.toLocaleString()}
                </td>
                <td className="border border-[#94a3b8] px-1 py-1.5" />
                <td className="border border-[#94a3b8] px-1 py-1.5 text-right tabular-nums text-[#1d4ed8]">
                  {totalPeriod.value.toLocaleString()}
                </td>
                <td className="border border-[#94a3b8] px-1 py-1.5" />
                <td className="border border-[#94a3b8] px-1 py-1.5 text-right tabular-nums text-[#15803d]">
                  {totalPeriod.usd.toLocaleString()}
                </td>
                <td className="border border-[#94a3b8] px-1 py-1.5" />
                <td className="border border-[#94a3b8] px-1 py-1.5" />
                <td className="border border-[#94a3b8] px-1 py-1.5 text-right tabular-nums text-[#15803d]">
                  {totalPeriod.usd.toLocaleString()}
                </td>
                <td className="border border-[#94a3b8] px-1 py-1.5" />
              </tr>
            </thead>
            <tbody>
              {groups.length === 0 ? (
                <tr>
                  <td
                    colSpan={15}
                    className="border border-[#94a3b8] px-2 py-6 text-center text-[10px] text-[#94a3b8]"
                  >
                    ບໍ່ມີຂໍ້ມູນຄິດໄລ່ໃນເດືອນທີ່ເລືອກ
                  </td>
                </tr>
              ) : (
                groups.map((g, gi) => (
                  <GroupBlock key={g.key} group={g} index={gi + 1} />
                ))
              )}
            </tbody>
          </table>

          <p className="text-[9px] mt-3 leading-snug">
            <span className="font-bold">ໝາຍເຫດ:</span> ສຳລັບ - ຂໍ້ມູນທີ່ມີ{" "}
            <span className="text-[#dc2626]">"-"</span> ໝາຍເຖິງ
            ບໍ່ມີຄ່າຊັບພະຍາກອນທີ່ຄິດໄລ່ໃນເດືອນດັ່ງກ່າວ.
          </p>

          <div className="grid grid-cols-3 gap-4 mt-12 text-center text-[10px]">
            <div className="flex flex-col items-center">
              <p className="font-bold">ກວດຜ່ານພິມ</p>
              <div className="h-16" />
              <p className="border-t border-[#1e293b] w-full pt-1 font-bold">
                ຄຳພັນ ພັນທຸລັກ
              </p>
            </div>
            <div className="flex flex-col items-center">
              <p className="font-bold">ກວດຜ່ານ</p>
              <div className="h-16" />
              <p className="border-t border-[#1e293b] w-full pt-1 font-bold">
                ............................
              </p>
            </div>
            <div className="flex flex-col items-center">
              <p className="font-bold">ຜູ້ສັງລວມ</p>
              <div className="h-16" />
              <p className="border-t border-[#1e293b] w-full pt-1 font-bold">
                ............................
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Group block: red-underline mineral name header row + detail rows. */
function GroupBlock({
  group,
  index,
}: {
  group: MineralGroup;
  index: number;
}) {
  return (
    <>
      {/* Red label header — no yellow subtotal here (running totals
         live in the thead). Matches the source mockup. */}
      <tr>
        <td className="border border-[#94a3b8] px-1 py-1 text-center font-bold text-[#dc2626]">
          {index}
        </td>
        <td
          colSpan={14}
          className="border border-[#94a3b8] px-2 py-1 text-left font-bold text-[#dc2626] underline"
        >
          {group.label}
        </td>
      </tr>
      {group.rows.map((r) => (
        <tr key={`${group.key}-${r.no}-${r.docNumber}`}>
          <td className="border border-[#94a3b8] px-1 py-1 text-center tabular-nums">
            {r.no}
          </td>
          <td className="border border-[#94a3b8] px-2 py-1 text-left">
            {r.company}
          </td>
          <td className="border border-[#94a3b8] px-1 py-1 text-center tabular-nums">
            {r.round}
          </td>
          <td className="border border-[#94a3b8] px-1 py-1 text-center tabular-nums">
            {r.grade}
          </td>
          <td className="border border-[#94a3b8] px-1 py-1 text-center tabular-nums">
            {r.moisture}
          </td>
          <td className="border border-[#94a3b8] px-1 py-1 text-right tabular-nums">
            {formatNumber(r.qtyTon)}
          </td>
          <td className="border border-[#94a3b8] px-1 py-1 text-right tabular-nums">
            {formatNumber(r.qtyOz)}
          </td>
          <td className="border border-[#94a3b8] px-1 py-1 text-right tabular-nums">
            {r.unitPrice}
          </td>
          <td className="border border-[#94a3b8] px-1 py-1 text-right tabular-nums">
            {formatNumber(r.totalValue)}
          </td>
          <td className="border border-[#94a3b8] px-1 py-1 text-center tabular-nums">
            {r.rate}
          </td>
          <td className="border border-[#94a3b8] px-1 py-1 text-right tabular-nums">
            {r.usdAmount ? r.usdAmount.toLocaleString() : ""}
          </td>
          <td className="border border-[#94a3b8] px-1 py-1 text-center text-[#1d4ed8]">
            {r.docNumber}
          </td>
          <td className="border border-[#94a3b8] px-1 py-1 text-center tabular-nums">
            {r.date}
          </td>
          <td className="border border-[#94a3b8] px-1 py-1 text-right tabular-nums">
            {r.usdAmount ? r.usdAmount.toLocaleString() : ""}
          </td>
          <td className="border border-[#94a3b8] px-1 py-1" />
        </tr>
      ))}
    </>
  );
}

export default ObligationCollectionSummaryReport;
