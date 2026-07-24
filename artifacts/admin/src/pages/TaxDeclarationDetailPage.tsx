/**
 * TaxDeclarationDetailPage
 * ------------------------
 * Read-only document view of a single tax declaration (ການແຈ້ງພາສີ),
 * reached from /tax-declaration by clicking a row.
 *
 * Layout mirrors /sales-declaration/:id — a sticky toolbar (Back /
 * Print / Download PDF), an info card, the official TaxDeclarationLetter
 * preview beside a status snapshot, then an input-data summary.
 *
 * The declaration id can contain "/" (e.g. TAX-QTM-2026-002-2/2) so this
 * page is keyed off a `?id=` query param instead of a path segment.
 * Data comes from /api/tax-declarations, matched by id.
 */
import { useMemo, useRef, useState } from "react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  DownloadIcon,
  FileTextIcon,
  PrinterIcon,
  MaximizeIcon,
  ChevronRightIcon,
  ReceiptTextIcon,
} from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { useLanguage } from "@/lib/useLanguage";
import { Button } from "@/components/ui/button";
import { CompanyAvatar } from "@/components/CompanyAvatar";
import { formatLaoDate } from "@/lib/datetime";
import {
  readTaxDeclarations,
  type TaxDeclaration,
} from "@/lib/useTaxDeclarations";
import {
  TaxDeclarationLetter,
  type TaxDeclarationLetterRecord,
} from "@/components/TaxDeclarationLetter";
import {
  DocumentPreviewPager,
  type DocumentPreviewPage,
} from "@/components/DocumentPreviewPager";

const t = (lo: string, en: string, isLo: boolean) => (isLo ? lo : en);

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

export function TaxDeclarationDetailPage() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const [, setLocation] = useLocation();

  const id = useMemo(() => {
    const params =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search)
        : new URLSearchParams();
    return params.get("id") || "";
  }, []);

  const back = () => setLocation("/tax-declaration");

  const letterRef = useRef<HTMLDivElement | null>(null);
  const [downloading, setDownloading] = useState(false);

  const { data: list = [], isLoading } = useQuery<TaxDeclaration[]>({
    queryKey: ["/api/tax-declarations", "detail"],
    queryFn: readTaxDeclarations,
  });

  const row = useMemo(
    () => list.find((d) => d.id === id) ?? null,
    [list, id],
  );

  const letterRecord: TaxDeclarationLetterRecord = useMemo(
    () => ({
      docNumber: row?.id || null,
      issueDate: row?.createdAt || null,
      company: row?.company || null,
      permitId: row?.permitId || null,
      manifestId: row?.manifestId || null,
      mineral: row?.mineral || null,
      declaredQty: row?.declaredQty ?? null,
      taxedQty: row?.taxedQty ?? null,
      unitTaxRate: row?.unitTaxRate ?? null,
      taxAmount: row?.taxAmount ?? null,
      unit: "ໂຕນ",
      paymentStatus: row?.paymentStatus || null,
      paidAt: row?.paidAt || null,
      remark: row?.remark || null,
    }),
    [row],
  );

  const taxDeclarationPreviewPages = useMemo<DocumentPreviewPage[]>(
    () => [
      {
        id: "main",
        label: t("ໜ້າຫຼັກ", "Main letter", isLo),
        content: <TaxDeclarationLetter record={letterRecord} />,
      },
    ],
    [isLo, letterRecord],
  );

  const handleDownload = async () => {
    const target = letterRef.current;
    if (!target || !row) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(target, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
      });
      const img = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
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
      pdf.save(`${(row.id || "tax-declaration").replace(/\//g, "-")}.pdf`);
    } catch (err) {
      console.warn("[TaxDeclarationDetailPage] download failed", err);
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
      <title>${row?.id || ""}</title>
      ${stylesHtml}
      <style>@page { size: A4; margin: 10mm; } body { background: #fff; margin: 0; } .mts-printable-doc { width: 190mm !important; max-width: 190mm !important; margin: 0 auto !important; box-shadow: none !important; } .mts-doc-page-break { break-before: page; page-break-before: always; } table, tr, td, th { break-inside: avoid; page-break-inside: avoid; }</style>
    </head><body>${target.outerHTML}</body></html>`);
    popup.document.close();
    setTimeout(() => popup.print(), 300);
  };

  // ── Loading / not-found gates ──────────────────────────────────
  if (isLoading) {
    return (
      <div className="pt-[64px] px-6 py-10 text-sm text-[#64748b]">
        {t("ກຳລັງໂຫລດ...", "Loading...", isLo)}
      </div>
    );
  }
  if (!row) {
    return (
      <div className="pt-[64px] px-6 py-10">
        <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] p-6 text-sm text-[#b91c1c]">
          {t(
            "ບໍ່ພົບການແຈ້ງພາສີທີ່ຮ້ອງຂໍ.",
            "Tax declaration not found.",
            isLo,
          )}
        </div>
        <button
          onClick={back}
          className="mt-4 inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
        >
          <ArrowLeftIcon className="size-4" />
          {t("ກັບໄປຫາລາຍການ", "Back to list", isLo)}
        </button>
      </div>
    );
  }

  const statusMeta =
    row.paymentStatus === "paid"
      ? {
          chipCls: "bg-[#dcfce7] text-[#16a34a]",
          textCls: "text-[#16a34a]",
          label: t("ຊຳລະແລ້ວ", "Paid", isLo),
        }
      : row.paymentStatus === "cancelled"
        ? {
            chipCls: "bg-slate-100 text-slate-600",
            textCls: "text-slate-600",
            label: t("ຍົກເລີກ", "Cancelled", isLo),
          }
        : {
            chipCls: "bg-[#fff3e1] text-[#f59e0b]",
            textCls: "text-[#f59e0b]",
            label: t("ລໍຖ້າຊຳລະ", "Pending Payment", isLo),
          };

  const approval = String(row.approvalStatus || "").toLowerCase();
  const approvalLabel =
    approval === "approved"
      ? t("ອະນຸມັດແລ້ວ", "Approved", isLo)
      : approval === "rejected"
        ? t("ຖືກປະຕິເສດ", "Rejected", isLo)
        : t("ລໍຖ້າກວດສອບ", "Pending Review", isLo);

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
              {t("ການແຈ້ງພາສີ", "Tax Declaration", isLo)}
            </span>
            <ChevronRightIcon className="w-3.5 h-3.5 text-[#cbd5e1]" />
            <span className="text-[#4f46e5] font-medium">
              {t("ລາຍລະອຽດການແຈ້ງພາສີ", "Tax Declaration Detail", isLo)}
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
              {t("ລາຍລະອຽດການແຈ້ງເສຍພາສີແຮ່ທາດ", "Mineral Tax Declaration Detail", isLo)}
            </h1>
            <div className="ml-auto flex items-center gap-2">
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
        {/* ── Info card ── */}
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] dark:bg-[#1a1d2e] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <CompanyAvatar
              src={undefined}
              name={row.company || ""}
              size={44}
              className="mt-0.5"
            />
            <div className="flex flex-col gap-2.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg bg-[#eef2ff] text-[#4f46e5] text-xs font-medium font-mono">
                  {row.id}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-medium ${statusMeta.chipCls}`}
                >
                  {statusMeta.label}
                </span>
              </div>
              <h2 className="font-bold text-[#202020] dark:text-white text-base sm:text-lg leading-snug">
                {row.company || "—"}
              </h2>
              <p className="text-xs text-[#64748b] dark:text-[#94a3b8] flex items-center gap-1.5 flex-wrap">
                {t("ໃບອະນຸຍາດ", "Permit", isLo)}:{" "}
                <span className="font-mono text-[#4338ca]">{row.permitId}</span>
                <span className="text-[#cbd5e1]">|</span>
                {t("ປະເພດແຮ່", "Mineral", isLo)}:{" "}
                <span className="font-medium text-[#4338ca]">{row.mineral}</span>
                <span className="text-[#cbd5e1]">|</span>
                {t("ພາສີ", "Tax", isLo)}:{" "}
                <span className="font-medium tabular-nums">
                  {row.taxAmount.toLocaleString()} LAK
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
                      "ໜັງສືແຈ້ງເສຍພາສີສົ່ງອອກແຮ່ທາດ",
                      "Mineral Export Tax Declaration",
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
                    <TaxDeclarationLetter record={letterRecord} />
                  </div>
                </div>
                <DocumentPreviewPager
                  pages={taxDeclarationPreviewPages}
                  pageLabel={t("ໜ້າ", "Page", isLo)}
                  previousLabel={t("ກ່ອນໜ້າ", "Previous", isLo)}
                  nextLabel={t("ຖັດໄປ", "Next", isLo)}
                />
              </div>
            </div>

            {/* ── Input-data summary ── */}
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#deddff] rounded-xl overflow-hidden">
              <div className="flex items-start gap-3 px-5 py-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                <span className="size-8 rounded-lg flex items-center justify-center shrink-0 bg-[#ecfdf5] text-[#047857] border border-[#a7f3d0]">
                  <ReceiptTextIcon className="size-4" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-bold text-[#202020] dark:text-white text-sm">
                    {t("ຂໍ້ມູນການແຈ້ງເສຍພາສີ", "Tax Declaration Data", isLo)}
                  </h3>
                  <p className="text-xs text-[#64748b] mt-0.5">
                    {t(
                      "ໃບອະນຸຍາດ, ປະລິມານ, ອັດຕາ ແລະ ຈຳນວນເງິນພາສີ",
                      "Permit, quantity, rate and tax amount",
                      isLo,
                    )}
                  </p>
                </div>
              </div>
              <div className="px-5 py-5 grid grid-cols-1 sm:grid-cols-3 gap-5">
                <ReadField
                  label={t("ເລກທີເອກະສານ", "Document Number", isLo)}
                  value={row.id}
                  mono
                />
                <ReadField
                  label={t("ໃບອະນຸຍາດ (E-Permit)", "E-Permit", isLo)}
                  value={row.permitId}
                  mono
                />
                <ReadField
                  label={t("ໃບຂົນສົ່ງ", "Manifest", isLo)}
                  value={row.manifestId}
                  mono
                />
                <ReadField
                  label={t("ບໍລິສัດ", "Company", isLo)}
                  value={row.company}
                />
                <ReadField
                  label={t("ຊະນິດແຮ່", "Mineral", isLo)}
                  value={row.mineral}
                />
                <ReadField
                  label={t("ວັນທີສ້າງ", "Created", isLo)}
                  value={formatLaoDate(row.createdAt)}
                />
                <ReadField
                  label={t("ປະລິມານແຈ້ງເຄື່ອນຍ້າຍ", "Declared Qty", isLo)}
                  value={`${row.declaredQty.toLocaleString()} ໂຕນ`}
                />
                <ReadField
                  label={t("ປະລິມານເສຍພາສີ", "Taxed Qty", isLo)}
                  value={`${row.taxedQty.toLocaleString()} ໂຕນ`}
                />
                <ReadField
                  label={t("ອັດຕາພາສີ (LAK/ໂຕນ)", "Unit Tax Rate", isLo)}
                  value={row.unitTaxRate.toLocaleString()}
                />
                <ReadField
                  label={t("ຈຳນວນເງິນພາສີ (LAK)", "Tax Amount (LAK)", isLo)}
                  value={row.taxAmount.toLocaleString()}
                />
                <ReadField
                  label={t("ວັນທີຊຳລະ", "Paid At", isLo)}
                  value={row.paidAt ? formatLaoDate(row.paidAt) : "—"}
                />
                <ReadField
                  label={t("ໝາຍເຫດ", "Remark", isLo)}
                  value={row.remark}
                />
              </div>
            </div>
          </div>

          {/* ── Right: status snapshot ── */}
          <div className="w-full lg:w-[380px] flex flex-col gap-4">
            <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#64748b]">
                  {t("ສະຖານະການຊຳລະ", "Payment Status", isLo)}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                    row.paymentStatus === "paid"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : row.paymentStatus === "cancelled"
                        ? "bg-slate-100 text-slate-600 border border-slate-200 dark:border-[#2d3348]"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                  }`}
                >
                  {statusMeta.label}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#64748b]">
                  {t("ສະຖານະການອະນຸມັດ", "Approval Status", isLo)}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                    approval === "approved"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : approval === "rejected"
                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                        : "bg-amber-50 text-amber-700 border border-amber-200"
                  }`}
                >
                  {approvalLabel}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-[#f1f5f9] dark:border-[#1e293b]">
                <span className="text-[#64748b]">
                  {t("ຈຳນວນເງິນພາສີ", "Tax Amount", isLo)}
                </span>
                <span className="text-[#1e293b] dark:text-white font-semibold tabular-nums">
                  {row.taxAmount.toLocaleString()} LAK
                </span>
              </div>
              {row.paidAt && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#64748b]">
                    {t("ຊຳລະເມື່ອ", "Paid at", isLo)}
                  </span>
                  <span className="text-[#1e293b] dark:text-white font-medium">
                    {new Date(row.paidAt).toLocaleDateString("en-GB")}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default TaxDeclarationDetailPage;
