/**
 * SalesPlanDetailPage
 * -------------------
 * Read-only document view of a single company's annual mineral sales
 * plan (ແຜນການຈຳໜ່າຍແຮ່ທາດ), reached from the Sales Plan tab of
 * /quota-management by clicking a plan row.
 *
 * Layout mirrors /sales-declaration/:id — a sticky toolbar (Back /
 * Print / Download PDF), an info card, then the official
 * SalesPlanLetter preview beside a status snapshot, followed by an
 * input-data summary. A "plan" is scoped by company + year (+ tin),
 * matching how the Sales Plan tab groups quota_sales rows.
 *
 * Data: /api/quota-sales rows filtered to this company + year. Each row
 * carries a JSON `remark` blob (source: "sales_plan") with buyer /
 * salesType / period / status, plus qtyExport / qtyDomestic / qtyTotal.
 */
import { useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  DownloadIcon,
  FileTextIcon,
  PackageIcon,
  PrinterIcon,
  MaximizeIcon,
  ChevronRightIcon,
  ClipboardCheckIcon,
} from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { useLanguage } from "@/lib/useLanguage";
import { fetchAllPages } from "@/lib/fetchAllPages";
import { Button } from "@/components/ui/button";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import {
  SalesPlanLetter,
  type SalesPlanLetterRecord,
  type SalesPlanLetterLine,
} from "@/components/SalesPlanLetter";
import {
  DocumentPreviewPager,
  type DocumentPreviewPage,
} from "@/components/DocumentPreviewPager";
import {
  RequestQualityInspectionModal,
  type QualityInspectionRequestPayload,
} from "@/components/RequestQualityInspectionModal";
import { uploadFiles, createRequest } from "@/lib/mineralQualityControlApi";

type Lang = "lo" | "en";
const t = (lo: string, en: string, isLo: boolean) => (isLo ? lo : en);

// ── Local copies of the quota-sales parse helpers (kept self-contained
//    to match SalesDeclarationDetailPage, which does the same). ──
function parseQuotaNumber(value: unknown): number {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const raw = String(value ?? "").trim();
  if (!raw) return 0;
  const parsed = Number(raw.replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

type SalesPlanStatus = "pending" | "approved" | "rejected";

interface SalesPlanMeta {
  buyer: string;
  salesType: "export" | "domestic" | "mixed";
  status: SalesPlanStatus;
  period: string;
}

function parseQuotaSaleMeta(value: unknown): SalesPlanMeta | null {
  if (typeof value !== "string") return null;
  try {
    const parsed = JSON.parse(value) as any;
    if (parsed?.source !== "sales_plan") return null;
    return {
      buyer: typeof parsed.buyer === "string" ? parsed.buyer : "",
      salesType:
        parsed.salesType === "export" ||
        parsed.salesType === "domestic" ||
        parsed.salesType === "mixed"
          ? parsed.salesType
          : "domestic",
      status:
        parsed.status === "approved" ||
        parsed.status === "rejected" ||
        parsed.status === "pending"
          ? parsed.status
          : "pending",
      period: typeof parsed.period === "string" ? parsed.period : "",
    };
  } catch {
    return null;
  }
}

/** Small read-only field cell for the input-data summary. */
function ReadField({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string | number | null | undefined;
  mono?: boolean;
}) {
  const display =
    value === null || value === undefined || value === "" ? "—" : value;
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[11px] font-medium text-[#64748b]">{label}</span>
      <span
        className={`text-sm text-[#1e293b] dark:text-white ${mono ? "font-mono" : ""}`}
      >
        {display}
      </span>
    </div>
  );
}

export function SalesPlanDetailPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [, setLocation] = useLocation();
  const [qcModalOpen, setQcModalOpen] = useState(false);

  const params = useMemo(
    () =>
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams(),
    [],
  );
  const company = params.get("company") || "";
  const year = params.get("year") || "";
  const tin = params.get("tin") || "";

  const back = () => setLocation("/quota-management?tab=salesPlan");

  const letterRef = useRef<HTMLDivElement | null>(null);
  const [downloading, setDownloading] = useState(false);

  // ── Data: pull quota-sales rows for this company + year ──────────
  const { data: rows = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/quota-sales", "sales-plan-detail", company, year],
    queryFn: async () => {
      const all = await fetchAllPages<any>("/api/quota-sales");
      const byName = all.filter(
        (r) => String(r.companyName || "").trim() === company.trim(),
      );
      const byYear = year
        ? byName.filter((r) => String(r.year) === String(year))
        : byName;
      // Keep only real sales-plan rows (exclude auto-deducted calc usage).
      return (byYear.length ? byYear : byName).filter((r) => {
        const decisionNo = String(r.decisionNo || "").toUpperCase();
        return (
          !decisionNo.startsWith("CALC-") && !decisionNo.startsWith("DEDUCT-")
        );
      });
    },
    enabled: Boolean(company),
  });

  // ── Build the letter lines + totals from the rows ────────────────
  const built = useMemo(() => {
    const lines: SalesPlanLetterLine[] = rows.map((r: any) => {
      const meta = parseQuotaSaleMeta(r.remark);
      const exportQty = parseQuotaNumber(r.qtyExport);
      const domesticQty = parseQuotaNumber(r.qtyDomestic);
      const totalQty = parseQuotaNumber(r.qtyTotal) || exportQty + domesticQty;
      const salesType =
        meta?.salesType ??
        (exportQty > 0 && domesticQty > 0
          ? "mixed"
          : exportQty > 0
            ? "export"
            : "domestic");
      return {
        mineral: r.mineralType || "—",
        buyer: meta?.buyer || "—",
        salesType,
        period: meta?.period || (r.year ? `${r.year} Q1` : ""),
        exportQty,
        domesticQty,
        totalQty,
        unit: r.unit || "ໂຕນ",
      };
    });
    const totalExportQty = lines.reduce((s, l) => s + (l.exportQty || 0), 0);
    const totalDomesticQty = lines.reduce(
      (s, l) => s + (l.domesticQty || 0),
      0,
    );
    const totalQty = lines.reduce((s, l) => s + (l.totalQty || 0), 0);
    // Group status: approved iff every row approved; rejected if any
    // rejected; else pending.
    const statuses = rows.map((r: any) => {
      const meta = parseQuotaSaleMeta(r.remark);
      return String(r.approvalStatus ?? meta?.status ?? "pending")
        .trim()
        .toLowerCase();
    });
    const status: SalesPlanStatus = statuses.some((s) => s === "rejected")
      ? "rejected"
      : statuses.length > 0 && statuses.every((s) => s === "approved")
        ? "approved"
        : "pending";
    // Stable doc number from the smallest row id in the group.
    const minId = rows.reduce(
      (m: number, r: any) =>
        Number.isFinite(Number(r.id)) ? Math.min(m, Number(r.id)) : m,
      Number.POSITIVE_INFINITY,
    );
    const docNumber = Number.isFinite(minId)
      ? `SP-${year || "----"}-${String(minId).padStart(4, "0")}`
      : `SP-${year || "----"}`;
    const submittedAt =
      rows
        .map((r: any) => r.createdAt || r.decisionDate)
        .filter(Boolean)
        .sort()[0] || null;
    return {
      lines,
      totalExportQty,
      totalDomesticQty,
      totalQty,
      status,
      docNumber,
      unit: rows[0]?.unit || "ໂຕນ",
      tin: tin || rows[0]?.tin || "",
      submittedAt,
    };
  }, [rows, year, tin]);

  const letterRecord: SalesPlanLetterRecord = useMemo(
    () => ({
      docNumber: built.docNumber,
      issueDate: built.submittedAt,
      companyName: company || null,
      companyTin: built.tin || null,
      year: year || null,
      unit: built.unit,
      lines: built.lines,
      status: built.status,
      lineCount: built.lines.length,
      createdAt: built.submittedAt,
      totalExportQty: built.totalExportQty,
      totalDomesticQty: built.totalDomesticQty,
      totalQty: built.totalQty,
    }),
    [built, company, year],
  );

  const salesPlanPreviewPages = useMemo<DocumentPreviewPage[]>(
    () => [
      {
        id: "main",
        label: t("ໜ້າສະຫຼຸບ", "Summary page", isLo),
        content: <SalesPlanLetter record={letterRecord} previewPage="main" />,
      },
      {
        id: "lines",
        label: t("ລາຍການແຜນຈຳໜ່າຍ", "Sales-plan lines", isLo),
        content: <SalesPlanLetter record={letterRecord} previewPage="lines" />,
      },
    ],
    [isLo, letterRecord],
  );

  // ── PDF download — same html2canvas → jsPDF flow as the sales
  //    declaration detail page. ──
  const handleDownload = async () => {
    const target = letterRef.current;
    if (!target) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(target, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
      });
      const img = canvas.toDataURL("image/png");
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const w = pageW - margin * 2;
      const h = (canvas.height * w) / canvas.width;
      if (h <= pageH - margin * 2) {
        pdf.addImage(img, "PNG", margin, margin, w, h);
      } else {
        const sliceH = ((pageH - margin * 2) * canvas.width) / w;
        let consumed = 0;
        while (consumed < canvas.height) {
          const slice = document.createElement("canvas");
          slice.width = canvas.width;
          slice.height = Math.min(sliceH, canvas.height - consumed);
          const ctx = slice.getContext("2d");
          if (!ctx) break;
          ctx.drawImage(
            canvas,
            0,
            consumed,
            canvas.width,
            slice.height,
            0,
            0,
            canvas.width,
            slice.height,
          );
          const pieceImg = slice.toDataURL("image/png");
          const pieceH = (slice.height * w) / canvas.width;
          if (consumed > 0) pdf.addPage();
          pdf.addImage(pieceImg, "PNG", margin, margin, w, pieceH);
          consumed += slice.height;
        }
      }
      pdf.save(`${letterRecord.docNumber || "sales-plan"}.pdf`);
    } catch (err) {
      console.warn("[SalesPlanDetailPage] download failed", err);
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    const target = letterRef.current;
    if (!target) return;
    const popup = window.open("", "_blank", "width=900,height=1100");
    if (!popup) return;
    let stylesHtml = "";
    for (const styleSheet of Array.from(document.styleSheets)) {
      try {
        if (styleSheet.href) {
          stylesHtml += `<link rel="stylesheet" href="${styleSheet.href}">`;
        } else {
          stylesHtml += "<style>";
          for (const rule of Array.from(styleSheet.cssRules)) {
            stylesHtml += rule.cssText;
          }
          stylesHtml += "</style>";
        }
      } catch {
        if (styleSheet.href) {
          stylesHtml += `<link rel="stylesheet" href="${styleSheet.href}">`;
        }
      }
    }
    popup.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8">
      <title>${letterRecord.docNumber || ""}</title>
      ${stylesHtml}
      <style>@page { size: A4; margin: 10mm; } body { background: #fff; margin: 0; } .mts-printable-doc { width: 190mm !important; max-width: 190mm !important; margin: 0 auto !important; box-shadow: none !important; } .mts-doc-page-break { break-before: page; page-break-before: always; } table, tr, td, th { break-inside: avoid; page-break-inside: avoid; }</style>
    </head><body>${target.outerHTML}</body></html>`);
    popup.document.close();
    setTimeout(() => popup.print(), 300);
  };

  // Step 1 of wf_mqc — upload the contract files, create the quality
  // inspection request, then jump to its workflow detail page.
  const handleRequestQualitySubmit = async (
    payload: QualityInspectionRequestPayload,
  ) => {
    const contractFileUrls = await uploadFiles(payload.contractFiles);
    // Anchor the request to the smallest numeric quota-sales row id in this
    // plan group (mirrors how `built.docNumber` is derived); optional.
    const minRowId = rows.reduce(
      (m: number, r: any) =>
        Number.isFinite(Number(r.id)) ? Math.min(m, Number(r.id)) : m,
      Number.POSITIVE_INFINITY,
    );
    const salesPlanId = Number.isFinite(minRowId) ? minRowId : undefined;
    const created = await createRequest({
      period: payload.period,
      route: payload.route,
      vehicle: payload.vehicle,
      borderGate: payload.borderGate,
      transitCountry: payload.transitCountry || undefined,
      destinationCountry: payload.destinationCountry,
      buyer: payload.buyer,
      pitPrice: Number(payload.pitPrice),
      currency: payload.currency,
      appointmentDate: payload.appointmentDate,
      appointmentTime: payload.appointmentTime,
      company: payload.company,
      year: year ? Number(year) : undefined,
      salesPlanId,
      contractFileUrls,
    });
    setLocation(`/mineral-quality-control-request/${created.id}`);
  };

  const statusMeta =
    built.status === "approved"
      ? {
          chipCls: "bg-[#dcfce7] text-[#16a34a]",
          textCls: "text-[#16a34a]",
          label: t("ອະນຸມັດແລ້ວ", "Approved", isLo),
        }
      : built.status === "rejected"
        ? {
            chipCls: "bg-[#fef2f2] text-[#dc2626]",
            textCls: "text-[#dc2626]",
            label: t("ຖືກປະຕິເສດ", "Rejected", isLo),
          }
        : {
            chipCls: "bg-[#fff3e1] text-[#f59e0b]",
            textCls: "text-[#f59e0b]",
            label: t("ລໍຖ້າອະນຸມັດ", "Pending Approval", isLo),
          };

  return (
    <div className="pt-[64px] flex-1 bg-[#f8faff] dark:bg-[#0f111a] min-h-screen">
      {/* ── Sticky toolbar ── */}
      <div className="sticky top-[64px] pt-[6px] z-[999] backdrop-blur-sm flex flex-col gap-1 pb-1 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex flex-col items-start gap-1 w-full pt-0 pb-0 mt-[2px] mb-[2px]">
          <nav className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
            <span className="hover:text-[#4f46e5] cursor-pointer" onClick={back}>
              {t("ໜ້າຫຼັກ", "Home", isLo)}
            </span>
            <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
            <span className="hover:text-[#4f46e5] cursor-pointer" onClick={back}>
              {t("ແຜນການຈຳໜ່າຍ", "Sales Plan", isLo)}
            </span>
            <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
            <span className="text-[#4f46e5] font-medium">
              {t("ລາຍລະອຽດແຜນການຈຳໜ່າຍ", "Sales Plan Detail", isLo)}
            </span>
          </nav>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 w-full">
            <Button
              variant="outline"
              size="icon"
              onClick={back}
              className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:text-[#4f46e5] hover:border-[#4f46e5] hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
              data-testid="btn-back"
            >
              <ArrowLeftIcon className="size-5" />
            </Button>
            <h1 className="flex items-center flex-1 min-w-0 font-semibold text-[#202020] dark:text-white text-base sm:text-[24px] leading-[1.334]">
              {t("ລາຍລະອຽດແຜນການຈຳໜ່າຍແຮ່ທາດ", "Mineral Sales Plan Detail", isLo)}
            </h1>
            <div className="ml-auto flex items-center gap-2">
              {built.status === "approved" && (
                <Button
                  onClick={() => setQcModalOpen(true)}
                  className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs sm:text-sm font-medium shadow-sm"
                  data-testid="btn-request-quality"
                >
                  <ClipboardCheckIcon className="size-4" />
                  {t("ຂໍກວດຄຸນນະພາບ", "Request Quality Inspection", isLo)}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={handlePrint}
                className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] hover:text-[#4f46e5] hover:border-[#4f46e5] text-xs sm:text-sm font-medium"
                data-testid="btn-print"
              >
                <PrinterIcon className="size-4" />
                {t("ພິມ", "Print", isLo)}
              </Button>
              <Button
                onClick={handleDownload}
                disabled={downloading}
                className="h-9 sm:h-10 gap-2 px-3 sm:px-4 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs sm:text-sm font-medium shadow-sm"
                data-testid="btn-download"
              >
                <DownloadIcon className="size-4" />
                {downloading
                  ? t("ກຳລັງດາວໂຫລດ...", "Downloading...", isLo)
                  : t("ດາວໂຫລດ PDF", "Download PDF", isLo)}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-6 p-3 sm:p-6">
        {isLoading ? (
          <div className="px-6 py-10 text-sm text-[#64748b]">
            {t("ກຳລັງໂຫລດ...", "Loading...", isLo)}
          </div>
        ) : rows.length === 0 ? (
          <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-6 text-sm text-[#b91c1c]">
            {t(
              "ບໍ່ພົບແຜນການຈຳໜ່າຍຂອງບໍລິສັດນີ້ສຳລັບປີ " + year,
              "No sales plan found for this company in " + year,
              isLo,
            )}
          </div>
        ) : (
          <>
            {/* ── Info card ── */}
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] dark:bg-[#1a1d2e] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <CompanyAvatar
                  src={undefined}
                  name={company || ""}
                  size={44}
                  className="mt-0.5"
                />
                <div className="flex flex-col gap-2.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#eef2ff] text-[#4f46e5] text-xs font-medium">
                      {t("ເລກທີເອກະສານ", "Doc No.", isLo)}: {built.docNumber}
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium ${statusMeta.chipCls}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                  <h2 className="font-bold text-[#202020] dark:text-white text-base sm:text-lg leading-snug">
                    {company || "—"}
                    {built.tin && (
                      <span className="ml-2 font-mono text-xs text-[#94a3b8]">
                        TIN: {built.tin}
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-[#64748b] dark:text-[#94a3b8] flex items-center gap-1.5 flex-wrap">
                    {t("ແຜນປະຈຳປີ", "Plan Year", isLo)}:{" "}
                    <span className="font-medium text-[#4338ca]">
                      {year || "—"}
                    </span>
                    <span className="text-[#cbd5e1]">|</span>
                    {t("ຈຳນວນລາຍການ", "Line items", isLo)}:{" "}
                    <span className="font-medium tabular-nums">
                      {built.lines.length}
                    </span>
                    <span className="text-[#cbd5e1]">|</span>
                    {t("ລວມ", "Total", isLo)}:{" "}
                    <span className="font-medium tabular-nums">
                      {built.totalQty.toLocaleString()} {built.unit}
                    </span>
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-start sm:items-end gap-1 shrink-0">
                <p className="text-[10px] text-[#94a3b8] uppercase tracking-wide">
                  {t("ສະຖານະປັດຈຸບັນ", "Current Status", isLo)}
                </p>
                <span className={`font-bold text-sm ${statusMeta.textCls}`}>
                  {statusMeta.label}
                </span>
              </div>
            </div>

            {/* ── Two-col: letter preview ◆ status snapshot ── */}
            <div className="flex flex-col lg:flex-row gap-6">
              <div className="flex-1 min-w-0 flex flex-col gap-6">
                {/* Letter preview card */}
                <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="size-7 rounded-md bg-[#eef2ff] flex items-center justify-center shrink-0">
                        <FileTextIcon className="size-4 text-[#4f46e5]" />
                      </span>
                      <h3 className="font-bold text-[#202020] dark:text-white text-base truncate">
                        {t(
                          "ໜັງສືອະນຸມັດແຜນການຈຳໜ່າຍແຮ່ທາດ",
                          "Mineral Sales Plan Approval",
                          isLo,
                        )}
                      </h3>
                    </div>
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={handlePrint}
                      className="size-8 border-[#e2e8f0] dark:border-[#2d3348] text-[#64748b] hover:border-[#4f46e5] hover:text-[#4f46e5]"
                      title={t("ເປີດໜ້າເຕັມ", "Open full page", isLo)}
                    >
                      <MaximizeIcon className="size-4" />
                    </Button>
                  </div>
                  <div className="relative px-4 sm:px-8 py-6 bg-[#f1f5f9] dark:bg-[#0f111a]">
                    <div
                      aria-hidden="true"
                      className="fixed left-[-10000px] top-0 pointer-events-none bg-white dark:bg-[#1a1d2e]"
                    >
                      <div ref={letterRef} className="bg-white dark:bg-[#1a1d2e]">
                        <SalesPlanLetter record={letterRecord} />
                      </div>
                    </div>
                    <DocumentPreviewPager
                      pages={salesPlanPreviewPages}
                      pageLabel={t("ໜ້າ", "Page", isLo)}
                      previousLabel={t("ກ່ອນໜ້າ", "Previous", isLo)}
                      nextLabel={t("ຖັດໄປ", "Next", isLo)}
                    />
                  </div>
                </div>

                {/* ── Line-item summary ── */}
                <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl overflow-hidden">
                  <div className="flex items-start gap-3 px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                    <span className="size-8 rounded-lg flex items-center justify-center shrink-0 bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]">
                      <PackageIcon className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="font-bold text-[#202020] dark:text-white text-sm">
                        {t("ລາຍການແຜນການຈຳໜ່າຍ", "Sales Plan Line Items", isLo)}
                      </h3>
                      <p className="text-xs text-[#64748b] mt-0.5">
                        {t(
                          "ຊະນິດແຮ່, ຜູ້ຊື້, ປະລິມານສົ່ງອອກ / ພາຍໃນ",
                          "Mineral, buyer, export / domestic quantity",
                          isLo,
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="px-2 sm:px-5 py-4 overflow-x-auto">
                    <table className="w-full text-sm min-w-[640px]">
                      <thead>
                        <tr className="text-left text-[11px] text-[#64748b] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                          <th className="py-2 px-2 font-medium">#</th>
                          <th className="py-2 px-2 font-medium">
                            {t("ຊະນິດແຮ່", "Mineral", isLo)}
                          </th>
                          <th className="py-2 px-2 font-medium">
                            {t("ຜູ້ຊື້", "Buyer", isLo)}
                          </th>
                          <th className="py-2 px-2 font-medium">
                            {t("ໄລຍະ", "Period", isLo)}
                          </th>
                          <th className="py-2 px-2 font-medium text-right">
                            {t("ສົ່ງອອກ", "Export", isLo)}
                          </th>
                          <th className="py-2 px-2 font-medium text-right">
                            {t("ພາຍໃນ", "Domestic", isLo)}
                          </th>
                          <th className="py-2 px-2 font-medium text-right">
                            {t("ລວມ", "Total", isLo)}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {built.lines.map((l, i) => (
                          <tr
                            key={i}
                            className="border-b border-[#f1f5f9] dark:border-[#1e293b]"
                          >
                            <td className="py-2 px-2 text-[#94a3b8] tabular-nums">
                              {i + 1}
                            </td>
                            <td className="py-2 px-2 text-[#1e293b] dark:text-white font-medium">
                              {l.mineral || "—"}
                            </td>
                            <td className="py-2 px-2 text-[#475569] dark:text-[#cbd5e1]">
                              {l.buyer || "—"}
                            </td>
                            <td className="py-2 px-2 text-[#475569] dark:text-[#cbd5e1]">
                              {l.period || "—"}
                            </td>
                            <td className="py-2 px-2 text-right tabular-nums">
                              {(l.exportQty || 0).toLocaleString()}
                            </td>
                            <td className="py-2 px-2 text-right tabular-nums">
                              {(l.domesticQty || 0).toLocaleString()}
                            </td>
                            <td className="py-2 px-2 text-right tabular-nums font-semibold text-[#4338ca]">
                              {(l.totalQty || 0).toLocaleString()} {l.unit}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="font-semibold text-[#1e293b] dark:text-white">
                          <td className="py-2 px-2" colSpan={4}>
                            {t("ລວມທັງໝົດ", "Grand Total", isLo)}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums">
                            {built.totalExportQty.toLocaleString()}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums">
                            {built.totalDomesticQty.toLocaleString()}
                          </td>
                          <td className="py-2 px-2 text-right tabular-nums text-[#4338ca]">
                            {built.totalQty.toLocaleString()} {built.unit}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>

              {/* ── Right: status snapshot ── */}
              <div className="w-full lg:w-[380px] flex flex-col gap-4">
                <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#64748b]">
                      {t("ສະຖານະປະຈຸບັນ", "Current Status", isLo)}
                    </span>
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                        built.status === "approved"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                          : built.status === "rejected"
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                      }`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#64748b]">
                      {t("ບໍລິສັດ", "Company", isLo)}
                    </span>
                    <span className="text-[#1e293b] dark:text-white font-medium text-right">
                      {company || "—"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#64748b]">
                      {t("ແຜນປະຈຳປີ", "Plan Year", isLo)}
                    </span>
                    <span className="text-[#1e293b] dark:text-white font-medium">
                      {year || "—"}
                    </span>
                  </div>
                  {built.submittedAt && (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#64748b]">
                        {t("ສ້າງເມື່ອ", "Created", isLo)}
                      </span>
                      <span className="text-[#1e293b] dark:text-white font-medium">
                        {new Date(built.submittedAt).toLocaleDateString("en-GB")}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-[#f1f5f9] dark:border-[#1e293b]">
                    <span className="text-[#64748b]">
                      {t("ລວມສົ່ງອອກ", "Total Export", isLo)}
                    </span>
                    <span className="text-[#1e293b] dark:text-white font-medium tabular-nums">
                      {built.totalExportQty.toLocaleString()} {built.unit}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#64748b]">
                      {t("ລວມພາຍໃນ", "Total Domestic", isLo)}
                    </span>
                    <span className="text-[#1e293b] dark:text-white font-medium tabular-nums">
                      {built.totalDomesticQty.toLocaleString()} {built.unit}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <RequestQualityInspectionModal
        open={qcModalOpen}
        onOpenChange={setQcModalOpen}
        lang={isLo ? "lo" : "en"}
        company={company}
        year={year}
        onSubmit={handleRequestQualitySubmit}
      />
    </div>
  );
}

export default SalesPlanDetailPage;
