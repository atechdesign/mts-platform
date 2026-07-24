import {
  ArrowLeftIcon,
  ZoomInIcon,
  ZoomOutIcon,
  DownloadIcon,
  PrinterIcon,
  FileTextIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useParams, useLocation } from "wouter";
import {
  useState,
  useRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
} from "react";
import {
  getCalculationById,
  type SavedCalculation,
} from "@/lib/calculationStore";
import ResourceCalcLetter from "@/components/ResourceCalcLetter";
import IssueCertificate from "@/components/certificate/IssueCertificate";
import { CommitmentNoticeViewer } from "@/components/CommitmentNoticeViewer";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import {
  getCalculationDocumentNumbers,
  sanitizeDocumentNumberForFilename,
} from "@/lib/documentNumber";
import { handlePrintByElementId } from "@/lib/printUtils";

// Tab keys mirror the detail page's docViewTab so the routing, URL
// query string, and toolbar all use one vocabulary across pages.
type DocTab = "letter" | "salesNotice" | "invoice" | "obligation";

const VALID_TABS: DocTab[] = ["letter", "salesNotice", "invoice", "obligation"];

// Extract the file extension from a URL (".pdf", ".jpg", etc.) — used
// when we direct-download the salesNotice tab's source file so the
// browser-saved filename keeps the right type.
function getFileExtension(url: string): string {
  try {
    const path = new URL(url, window.location.origin).pathname;
    const dot = path.lastIndexOf(".");
    if (dot < 0) return "";
    const ext = path.slice(dot).toLowerCase();
    return /^\.[a-z0-9]+$/.test(ext) ? ext : "";
  } catch {
    const m = url.match(/\.([a-z0-9]+)(?:\?|#|$)/i);
    return m ? `.${m[1].toLowerCase()}` : "";
  }
}

const TAB_LABELS: Record<DocTab, string> = {
  letter: "ໜັງສືຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
  salesNotice: "ໜັງສືແຈ້ງຈຳໜ່າຍ",
  invoice: "ຫຼັກຖານຊຳລະ TaxRIS",
  obligation: "ໃບຢັ້ງຢືນການມອບພັນທະ",
};

export const CalculationDocumentPage = (): JSX.Element => {
  const params = useParams<{ id: string }>();
  const [, navigate] = useLocation();
  const rawId = params.id || "";
  const isEmbed =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("embed") === "1";

  // ── Tab state ────────────────────────────────────────────────────────
  // Seeded from URL query, kept in state so the tab bar can flip it.
  // On change we replace (not push) the history entry so a real Back
  // press still exits the document view in one step rather than
  // crawling through every tab the user clicked.
  const readTabFromUrl = (): DocTab => {
    if (typeof window === "undefined") return "letter";
    const raw = new URLSearchParams(window.location.search).get("tab");
    // Back-compat: the ໃບແຈ້ງມອບ (TaxRIS notice) link was historically built with
    // `tab=certificate`, which predates the current `invoice` tab id. Permit
    // records created before the rename still carry that value in their stored
    // taxrisNoticeHref, so alias it to `invoice` instead of letting it fall
    // through to the default `letter` (which showed the wrong document).
    const normalized = raw === "certificate" ? "invoice" : raw;
    return (VALID_TABS as string[]).includes(normalized ?? "")
      ? (normalized as DocTab)
      : "letter";
  };
  const [tab, setTab] = useState<DocTab>(readTabFromUrl);
  const setActiveTab = useCallback((next: DocTab) => {
    setTab(next);
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    url.searchParams.set("tab", next);
    window.history.replaceState(null, "", url.toString());
  }, []);

  const [zoom, setZoom] = useState(100);
  const [calc, setCalc] = useState<SavedCalculation | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const docRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  // pageMaskRef wraps docRef and limits its visible height to the current
  // page's section range. We mutate its height directly during PDF download
  // so html2canvas captures per-page content even though the loop bypasses
  // React state.
  const pageMaskRef = useRef<HTMLDivElement>(null);
  const calcNumbers = calc ? getCalculationDocumentNumbers(calc) : null;

  // ── Pagination ──────────────────────────────────────────────────────
  // Letter / certificate / obligation content can exceed a single A4
  // page. Rather than letting content overflow the page outline (it
  // looked broken), we clip the viewport to one A4 page and let the
  // user flip between pages with prev/next buttons.
  //
  // We measure the viewport's actual pixel height from the DOM instead
  // of computing it from mm — browsers don't always render `h-[297mm]`
  // at the same CSS pixel count, and a mismatch between the translateY
  // shift and the viewport height leaves visible gaps at the bottom of
  // each page.
  const [pageHeightPx, setPageHeightPx] = useState(297 * (96 / 25.4));
  const [currentPage, setCurrentPage] = useState(1);
  // pageOffsets[i] is the translateY (px, negated for the shift) where
  // page i+1 starts. Smart pagination snaps page boundaries to natural
  // section breaks marked with `data-page-section`, so reviewers never
  // see a paragraph or table cut in half. When no marked sections are
  // found we fall back to fixed pageHeightPx chunks.
  const [pageOffsets, setPageOffsets] = useState<number[]>([0]);
  const totalPages = pageOffsets.length;

  useEffect(() => {
    const load = async () => {
      const tryId = rawId.startsWith("#") ? rawId : `#${rawId}`;
      let found = await getCalculationById(tryId);
      if (!found) {
        const decoded = decodeURIComponent(rawId);
        found = await getCalculationById(decoded);
      }
      setCalc(found);
      setLoading(false);
    };
    load();
  }, [rawId]);

  // Reset to page 1 whenever the tab changes — each tab renders a
  // different document, and we want users to start at the top.
  useEffect(() => {
    setCurrentPage(1);
  }, [tab]);

  // Measure the viewport's actual rendered height. `h-[297mm]` may
  // resolve to a fractional px value, so we capture offsetHeight and
  // use it consistently for both the page-count math and the
  // translateY shift between pages.
  useLayoutEffect(() => {
    const v = viewportRef.current;
    if (!v) return;
    const measure = () => {
      const h = v.offsetHeight;
      if (h > 0) setPageHeightPx((prev) => (prev !== h ? h : prev));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(v);
    return () => ro.disconnect();
  }, []);

  // Compute page-start offsets. Prefers natural section breaks (marked
  // with `data-page-section` on a child element); falls back to fixed-
  // pageHeight chunks for tabs/components that don't mark any sections.
  // Re-runs when content changes via a ResizeObserver attached both to
  // the container and each marked section so async data fetches (e.g.
  // formula config) trigger a re-measure.
  useLayoutEffect(() => {
    const el = docRef.current;
    if (!el) return;
    const arraysEqual = (a: number[], b: number[]) =>
      a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) < 0.5);
    const measure = () => {
      const sections = Array.from(
        el.querySelectorAll<HTMLElement>("[data-page-section]"),
      );
      let next: number[];
      if (sections.length === 0) {
        const total = el.scrollHeight;
        const n = Math.max(1, Math.ceil(total / pageHeightPx));
        next = Array.from({ length: n }, (_, i) => i * pageHeightPx);
      } else {
        // Compute positions relative to the container's content box so
        // we're invariant to any transforms applied by the surrounding
        // pagination viewport.
        const docTop = el.getBoundingClientRect().top;
        const rects = sections
          .map((s) => {
            const r = s.getBoundingClientRect();
            return { top: r.top - docTop, bottom: r.bottom - docTop };
          })
          .sort((a, b) => a.top - b.top);
        const offsets: number[] = [];
        let pageStart = rects[0].top;
        offsets.push(pageStart);
        for (let i = 1; i < rects.length; i++) {
          const s = rects[i];
          // Greedy pack: keep adding sections to the current page until
          // including one would overflow the viewport — at that point
          // break and start a new page at that section's top.
          if (s.bottom - pageStart > pageHeightPx) {
            pageStart = s.top;
            offsets.push(pageStart);
          }
        }
        next = offsets;
      }
      setPageOffsets((prev) => (arraysEqual(prev, next) ? prev : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    // Also observe each section so we re-measure when their heights
    // change (images load, async queries resolve, etc.). The container's
    // ResizeObserver alone misses cases where children resize without
    // changing the parent's overall scrollHeight.
    el.querySelectorAll<HTMLElement>("[data-page-section]").forEach((s) =>
      ro.observe(s),
    );
    return () => ro.disconnect();
  }, [tab, calc?.id, pageHeightPx]);

  // Clamp the current page when totalPages shrinks (e.g., switching
  // from a long multi-mineral calc to a short single-mineral one).
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  // Detail page route for the back button — strip any leading "#"
  // off the id so the URL is /resource-calculation/MTS-XXXXX, not
  // /resource-calculation/%23MTS-XXXXX.
  const detailPageHref = useMemo(() => {
    const cleanId = (calc?.id ?? rawId).replace(/^#/, "");
    return `/resource-calculation/${encodeURIComponent(cleanId)}`;
  }, [calc?.id, rawId]);

  const handleBack = useCallback(() => {
    // Prefer history.back when there's somewhere to go back TO inside
    // the SPA — that preserves any state the previous page had (e.g.
    // expanded tree, scroll position). Falls back to the detail route
    // when the doc page was opened directly (no history entry).
    if (
      typeof window !== "undefined" &&
      window.history.length > 1 &&
      document.referrer.includes(window.location.host)
    ) {
      window.history.back();
      return;
    }
    navigate(detailPageHref);
  }, [navigate, detailPageHref]);

  // Sales-notice tab renders the first uploaded supporting file. If
  // none exists we surface an empty-state instead of an empty page.
  const salesNoticeUrl = calc?.uploadedFiles?.[0];

  const handleDownload = useCallback(async () => {
    if (!calc) return;
    // salesNotice tab points at an uploaded file — download the source
    // directly via an anchor so the user gets the original PDF/image
    // intact instead of an html2canvas re-render.
    if (tab === "salesNotice") {
      if (!salesNoticeUrl) return;
      try {
        const anchor = document.createElement("a");
        anchor.href = salesNoticeUrl;
        anchor.download = `ໜັງສືແຈ້ງຈຳໜ່າຍ-${calc.id}${getFileExtension(salesNoticeUrl) || ""}`;
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
      } catch (err) {
        console.warn("[salesNotice download failed]", err);
      }
      return;
    }
    if (!docRef.current || !viewportRef.current) return;
    setDownloading(true);

    const letterNumber =
      calcNumbers?.calculationNumber || calc?.documentNumber || "document";
    const obligationNumber =
      calcNumbers?.royaltyCertificateNumber ||
      calc?.documentNumber ||
      "document";
    const fileName =
      tab === "letter"
        ? `ໜັງສືຄິດໄລ່-${calc.id}-${sanitizeDocumentNumberForFilename(letterNumber)}.pdf`
        : tab === "invoice"
          ? `ຫຼັກຖານຊຳລະ-TaxRIS-${calc.id}-${sanitizeDocumentNumberForFilename(letterNumber)}.pdf`
          : `ໃບຢັ້ງຢືນ-${calc.id}-${sanitizeDocumentNumberForFilename(obligationNumber)}.pdf`;

    // ── Obligation (certificate) — native browser print-to-PDF ──
    //
    // html2canvas + jsPDF reliably introduces sub-mm margin around the
    // captured image (browser DPI rounding, html2canvas internals, etc.).
    // The certificate's decorative gold border has to touch the page
    // edge so we bypass canvas-based rendering entirely: open a clean
    // popup window with `@page { size: A4; margin: 0 }`, paste the
    // certificate HTML + every active stylesheet, then auto-trigger
    // print. The user selects "Save as PDF" in the dialog → file
    // saves edge-to-edge. Same mechanism the concession-project
    // certificate already uses.
    if (tab === "obligation") {
      const source = document.getElementById("obligation-pdf");
      if (!source) {
        setDownloading(false);
        return;
      }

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

      const printWindow = window.open("", "_blank", "width=900,height=1100");
      if (!printWindow) {
        alert("ກະລຸນາອະນຸຍາດ popup ເພື່ອດາວໂຫລດໄຟລ໌");
        setDownloading(false);
        return;
      }
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
          <head>
            <title>${fileName.replace(/\.pdf$/, "")}</title>
            ${stylesHtml}
            <style>
              @page { size: A4; margin: 0; }
              html, body {
                margin: 0 !important;
                padding: 0 !important;
                background: #ffffff !important;
              }
              #obligation-pdf {
                width: 210mm !important;
                min-height: 297mm !important;
                margin: 0 !important;
                padding: 0 !important;
              }
              #obligation-pdf > * {
                width: 210mm !important;
                min-height: 297mm !important;
                margin: 0 !important;
                box-sizing: border-box !important;
              }
              * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            </style>
          </head>
          <body>
            ${source.outerHTML}
            <script>
              window.onload = () => {
                // Give images time to load before printing.
                setTimeout(() => {
                  window.focus();
                  window.print();
                  setTimeout(() => window.close(), 500);
                }, 700);
              };
            </script>
          </body>
        </html>
      `);
      printWindow.document.close();
      setDownloading(false);
      return;
    }

    // ── Letter / invoice — multi-page viewport capture ──
    const prevTransform = docRef.current.style.transform;
    const prevTransition = docRef.current.style.transition;
    const prevMaskHeight = pageMaskRef.current?.style.height ?? "";
    docRef.current.style.transition = "none";
    try {
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = pdf.internal.pageSize.getHeight();
      const offsets = pageOffsets.length > 0 ? pageOffsets : [0];

      for (let i = 0; i < offsets.length; i++) {
        docRef.current.style.transform = `translateY(-${offsets[i]}px)`;
        if (pageMaskRef.current) {
          const nextOff = offsets[i + 1];
          const h =
            nextOff != null
              ? Math.min(nextOff - offsets[i], pageHeightPx)
              : pageHeightPx;
          pageMaskRef.current.style.height = `${h}px`;
        }
        void docRef.current.offsetHeight;
        const canvas = await html2canvas(viewportRef.current, {
          scale: 2,
          useCORS: true,
          backgroundColor: "#ffffff",
        });
        const imgData = canvas.toDataURL("image/png");
        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, "PNG", 0, 0, pdfW, pdfH);
      }

      pdf.save(fileName);
    } finally {
      if (docRef.current) {
        docRef.current.style.transform = prevTransform;
        docRef.current.style.transition = prevTransition;
      }
      if (pageMaskRef.current) {
        pageMaskRef.current.style.height = prevMaskHeight;
      }
      setDownloading(false);
    }
  }, [tab, calc, calcNumbers, salesNoticeUrl, pageOffsets, pageHeightPx]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f0ebe0] dark:bg-[#0f1117] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[#4f46e5] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-[#616161]">ກຳລັງໂຫຼດ...</p>
        </div>
      </div>
    );
  }

  if (!calc) {
    return (
      <div className="min-h-screen bg-[#f0ebe0] dark:bg-[#0f1117] flex items-center justify-center">
        <div className="text-center bg-white dark:bg-[#1a1d2e] rounded-2xl p-12 shadow-lg">
          <FileTextIcon className="size-16 text-[#cbd5e1] mx-auto mb-4" />
          <p className="text-lg text-[#64748b] mb-2">ບໍ່ພົບຂໍ້ມູນເອກະສານ</p>
          <p className="text-sm text-[#94a3b8]">ID: {rawId}</p>
          <Button
            className="mt-6 bg-[#4f46e5] hover:bg-[#3f38b7] text-white"
            onClick={() => navigate("/resource-calculation")}
          >
            ກັບຄືນໜ້າລາຍການ
          </Button>
        </div>
      </div>
    );
  }

  const elementId =
    tab === "letter"
      ? "letter-pdf"
      : tab === "invoice"
        ? "certificate-pdf"
        : tab === "obligation"
          ? "obligation-pdf"
          : "salesnotice-pdf";

  const title = TAB_LABELS[tab];

  // Toolbar buttons are visible on every tab. For salesNotice the
  // download triggers an `<a download>` against the source file URL
  // (handled in handleDownload); print opens the file's URL in a new
  // tab where the user can use the browser's native print dialog.
  const showDownload = tab !== "salesNotice" || Boolean(salesNoticeUrl);

  return (
    <div className="min-h-screen bg-[#f0ebe0] dark:bg-[#0f1117]">
      {/* ── Toolbar ── */}
      <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3 bg-white dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2d3348] print:hidden">
        {!isEmbed && (
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg"
            onClick={handleBack}
            data-testid="button-back-doc"
          >
            <ArrowLeftIcon className="w-4 h-4" />
            ກັບຄືນ
          </Button>
        )}

        <div className="flex-1 min-w-0">
          <p className="font-semibold text-[#1e293b] dark:text-white text-sm truncate">
            {title} — {calc.id}
          </p>
          <p className="text-[11px] text-[#64748b] truncate">{calc.company}</p>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="w-8 h-8 p-0 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
            onClick={() => setZoom((z) => Math.max(60, z - 10))}
            disabled={zoom <= 60}
          >
            <ZoomOutIcon className="w-4 h-4" />
          </Button>
          <span className="text-xs text-[#64748b] w-10 text-center">
            {zoom}%
          </span>
          <Button
            variant="outline"
            size="sm"
            className="w-8 h-8 p-0 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
            onClick={() => setZoom((z) => Math.min(150, z + 10))}
            disabled={zoom >= 150}
          >
            <ZoomInIcon className="w-4 h-4" />
          </Button>
        </div>

        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
          onClick={() => {
            // salesNotice tab — open the source file in a new window so
            // the user can use the browser's native print dialog (which
            // handles PDFs/images natively).
            if (tab === "salesNotice") {
              if (!salesNoticeUrl) return;
              const w = window.open(salesNoticeUrl, "_blank", "noopener");
              if (w) {
                w.addEventListener("load", () => {
                  try {
                    w.print();
                  } catch {
                    // Some browsers (e.g. Safari with embedded PDF
                    // viewer) block scripted print — user can still hit
                    // Cmd/Ctrl+P themselves.
                  }
                });
              }
              return;
            }
            handlePrintByElementId(elementId);
          }}
          disabled={tab === "salesNotice" && !salesNoticeUrl}
        >
          <PrinterIcon className="w-3.5 h-3.5" />
          ພິມ
        </Button>

        {showDownload && (
          <Button
            size="sm"
            className="gap-1.5 text-xs rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white"
            onClick={handleDownload}
            disabled={downloading}
          >
            <DownloadIcon className="w-3.5 h-3.5" />
            {downloading ? "ກຳລັງດາວໂຫຼດ..." : "ດາວໂຫຼດ PDF"}
          </Button>
        )}
      </div>

      {/* ── Tab bar (mirrors the detail page so users can pivot
           between document types without going back to the list). ── */}
      {!isEmbed && (
        <div className="sticky top-[57px] z-[9] bg-white dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2d3348] print:hidden">
          <div className="flex items-center gap-1 px-4 overflow-x-auto">
            {VALID_TABS.map((t) => {
              const isActive = tab === t;
              const disabled = t === "salesNotice" && !salesNoticeUrl;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => !disabled && setActiveTab(t)}
                  disabled={disabled}
                  className={`relative px-4 py-4 text-sm font-semibold whitespace-nowrap transition-colors ${
                    isActive
                      ? "text-[#4f46e5]"
                      : disabled
                        ? "text-[#cbd5e1] cursor-not-allowed"
                        : "text-[#64748b] hover:text-[#1e293b] dark:text-white dark:hover:text-white"
                  }`}
                  data-testid={`doc-tab-${t}`}
                  title={
                    disabled ? "ບໍ່ມີໄຟລ໌ໜັງສືແຈ້ງຈຳໜ່າຍທີ່ອັບໂຫຼດ" : undefined
                  }
                >
                  {TAB_LABELS[t]}
                  {isActive && (
                    <span className="absolute left-0 right-0 bottom-0 h-0.5 bg-[#4f46e5]" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Document ── */}
      <div className="flex flex-col items-center py-8 px-4 print:p-0 print:py-0">
        <div
          style={{
            transform: `scale(${zoom / 100})`,
            transformOrigin: "top center",
            marginBottom: `${(zoom / 100 - 1) * 1123}px`,
          }}
          className="print:transform-none print:m-0"
        >
          {/* A4 viewport — fixed to exactly one printed page. The
             docRef wrapper inside holds the full content; we shift it
             up via translateY to show subsequent pages. salesNotice
             skips pagination since the iframe handles its own paging. */}
          <div
            ref={viewportRef}
            className={`page-viewport border border-[#e2e8f0] dark:border-[#2d3348] print:border-0 w-[210mm] h-[297mm] bg-white relative ${tab === "salesNotice" ? "" : "overflow-hidden"}`}
            style={{ backgroundColor: "#ffffff", colorScheme: "light" }}
          >
            {/* Page mask — clips the visible content to exactly this
               page's section range (currentOffset → nextOffset). Without
               this, the viewport's full 297mm height shows any content
               beyond the next section's break point, so the top of a
               section that was pushed to a new page still bleeds onto
               the bottom of the previous one. */}
            {(() => {
              const currentOffset = pageOffsets[currentPage - 1] ?? 0;
              const nextOffset = pageOffsets[currentPage];
              const maskHeight =
                tab === "salesNotice"
                  ? undefined
                  : nextOffset != null
                    ? Math.min(nextOffset - currentOffset, pageHeightPx)
                    : pageHeightPx;
              return (
            <div
              ref={pageMaskRef}
              style={{
                height:
                  tab === "salesNotice" ? undefined : `${maskHeight}px`,
                overflow: tab === "salesNotice" ? undefined : "hidden",
              }}
            >
            <div
              ref={docRef}
              style={{
                transform:
                  tab === "salesNotice"
                    ? undefined
                    : `translateY(-${currentOffset}px)`,
                transition: "transform 0.2s ease-out",
              }}
              className="doc-pages"
            >
              {tab === "letter" && (
                <div id="letter-pdf" className="p-10">
                  <ResourceCalcLetter calc={calc} zoom={100} />
                </div>
              )}
              {tab === "invoice" && (
                <div id="certificate-pdf" className="p-10">
                  <CommitmentNoticeViewer calc={calc} />
                </div>
              )}
              {tab === "obligation" && (
                <div id="obligation-pdf">
                  <IssueCertificate calc={calc} zoom={100} />
                </div>
              )}
              {tab === "salesNotice" && (
                <div
                  id="salesnotice-pdf"
                  className="h-[297mm] flex items-center justify-center bg-[#f8fafc] dark:bg-[#0f111a] p-4"
                >
                  {salesNoticeUrl ? (
                    // Use iframe so PDFs render inline; images still
                    // display because browsers route them through the
                    // native viewer. No download button on this tab — the
                    // operator already has the file locally.
                    <iframe
                      src={salesNoticeUrl}
                      title="ໜັງສືແຈ້ງຈຳໜ່າຍ"
                      className="w-full h-full border-0"
                    />
                  ) : (
                    <div className="text-center text-[#94a3b8] text-sm">
                      <FileTextIcon className="size-12 mx-auto mb-3 text-[#cbd5e1]" />
                      ບໍ່ມີໄຟລ໌ໜັງສືແຈ້ງຈຳໜ່າຍທີ່ອັບໂຫຼດໄວ້
                    </div>
                  )}
                </div>
              )}
            </div>
            </div>
              );
            })()}
          </div>
        </div>

        {/* Pagination controls — only render when content actually
           spans more than one page and the tab supports pagination. */}
        {tab !== "salesNotice" && totalPages > 1 && (
          <div className="mt-4 flex items-center gap-2 print:hidden">
            <Button
              variant="outline"
              size="sm"
              className="gap-1 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
              data-testid="button-doc-prev-page"
            >
              <ChevronLeftIcon className="w-4 h-4" />
              ກ່ອນໜ້າ
            </Button>
            <span className="text-sm text-[#64748b] font-medium min-w-[80px] text-center">
              ໜ້າ {currentPage} / {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              className="gap-1 rounded-lg border-[#e2e8f0] dark:border-[#2d3348]"
              onClick={() =>
                setCurrentPage((p) => Math.min(totalPages, p + 1))
              }
              disabled={currentPage >= totalPages}
              data-testid="button-doc-next-page"
            >
              ຖັດໄປ
              <ChevronRightIcon className="w-4 h-4" />
            </Button>
          </div>
        )}
      </div>

      <style>{`
        @media print {
          .print\\:hidden { display: none !important; }
          .print\\:shadow-none { box-shadow: none !important; }
          /* Drop the on-screen pagination clipping during print so all
             pages flow naturally and the browser handles page breaks. */
          .page-viewport {
            overflow: visible !important;
            height: auto !important;
            border: 0 !important;
          }
          .doc-pages {
            transform: none !important;
            transition: none !important;
          }
          @page { size: A4; margin: 0; }
        }
      `}</style>
    </div>
  );
};
