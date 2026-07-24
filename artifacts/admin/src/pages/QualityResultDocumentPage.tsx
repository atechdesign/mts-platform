import { useCallback, useRef, useState } from "react";
import { useLocation, useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  DownloadIcon,
  FileTextIcon,
  PrinterIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { Button } from "@/components/ui/button";
import QualityResultLetter from "@/components/QualityResultLetter";
import { handlePrintByElementId } from "@/lib/printUtils";
import { useQualityResultLetterData } from "@/lib/qualityResultLetterData";

const DOC_ELEMENT_ID = "quality-result-pdf";

/**
 * Fullscreen ໃບຢັ້ງຢືນຜົນກວດຄຸນນະພາບ — the Flow 02 counterpart of
 * `CalculationDocumentPage`, and mounted the same way: OUTSIDE the app Layout so
 * the document owns the whole viewport (no sidebar/navbar).
 *
 * Deliberately simpler than the calc document page: one document, no tab bar and
 * no smart pagination. The letter's length varies with the checklist, so the A4
 * viewport grows (`min-h`) instead of clipping to exactly one page, and print
 * lets the browser break pages naturally.
 */
export function QualityResultDocumentPage() {
  const [, params] = useRoute<{ requestId: string }>(
    "/mineral-quality-control/quality/:requestId/document",
  );
  const [, navigate] = useLocation();
  const requestId = params?.requestId ?? "";
  const [zoom, setZoom] = useState(100);
  const [isExporting, setIsExporting] = useState(false);
  const docRef = useRef<HTMLDivElement | null>(null);

  const { data, isLoading, isError } = useQualityResultLetterData(requestId);

  const handleDownload = useCallback(async () => {
    const element = document.getElementById(DOC_ELEMENT_ID);
    if (!element) return;
    setIsExporting(true);
    try {
      const canvas = await html2canvas(element, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff",
      });
      const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgHeight = (canvas.height * pageWidth) / canvas.width;
      const image = canvas.toDataURL("image/png");
      let remaining = imgHeight;
      let position = 0;
      // Slice a tall capture across as many A4 pages as it needs.
      pdf.addImage(image, "PNG", 0, position, pageWidth, imgHeight);
      remaining -= pageHeight;
      while (remaining > 0) {
        position -= pageHeight;
        pdf.addPage();
        pdf.addImage(image, "PNG", 0, position, pageWidth, imgHeight);
        remaining -= pageHeight;
      }
      const name = (data?.documentNumber || requestId).replace(/[^A-Za-z0-9_.-]+/g, "_");
      pdf.save(`${name}.pdf`);
    } finally {
      setIsExporting(false);
    }
  }, [data?.documentNumber, requestId]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#f0ebe0] dark:bg-[#0f1117] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-[#4f46e5] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-[#616161]">ກຳລັງໂຫຼດ...</p>
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="min-h-screen bg-[#f0ebe0] dark:bg-[#0f1117] flex items-center justify-center">
        <div className="text-center bg-white dark:bg-[#1a1d2e] rounded-2xl p-12 shadow-lg">
          <FileTextIcon className="size-16 text-[#cbd5e1] mx-auto mb-4" />
          <p className="text-lg text-[#64748b] mb-2">ບໍ່ພົບຂໍ້ມູນເອກະສານ</p>
          <p className="text-sm text-[#94a3b8]">ID: {requestId}</p>
          <Button
            className="mt-6 bg-[#4f46e5] hover:bg-[#3f38b7] text-white"
            onClick={() => navigate("/mineral-quality-control")}
          >
            ກັບຄືນໜ້າລາຍການ
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f0ebe0] dark:bg-[#0f1117]">
      {/* ── Toolbar ── */}
      <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3 bg-white dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2d3348] print:hidden">
        <Button
          variant="ghost"
          size="sm"
          className="gap-1.5 text-[#4f46e5] hover:bg-[#eef2ff] rounded-lg"
          onClick={() =>
            navigate(`/mineral-quality-control/quality/${encodeURIComponent(requestId)}`)
          }
          data-testid="button-back-doc"
        >
          <ArrowLeftIcon className="w-4 h-4" />
          ກັບຄືນ
        </Button>

        <div className="flex-1 min-w-0">
          <p className="font-semibold text-[#1e293b] dark:text-white text-sm truncate">
            ໃບຢັ້ງຢືນຜົນກວດຄຸນນະພາບແຮ່ທາດ — {data.documentNumber || requestId}
          </p>
          <p className="text-[11px] text-[#64748b] truncate">{data.companyName || "—"}</p>
        </div>

        <div className="flex items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            className="w-8 h-8 p-0 rounded-lg border-[#e2e8f0]"
            onClick={() => setZoom((z) => Math.max(60, z - 10))}
            disabled={zoom <= 60}
          >
            <ZoomOutIcon className="w-4 h-4" />
          </Button>
          <span className="text-xs text-[#64748b] w-10 text-center">{zoom}%</span>
          <Button
            variant="outline"
            size="sm"
            className="w-8 h-8 p-0 rounded-lg border-[#e2e8f0]"
            onClick={() => setZoom((z) => Math.min(150, z + 10))}
            disabled={zoom >= 150}
          >
            <ZoomInIcon className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-lg border-[#e2e8f0]"
            onClick={() =>
              handlePrintByElementId(DOC_ELEMENT_ID, "ໃບຢັ້ງຢືນຜົນກວດຄຸນນະພາບແຮ່ທາດ")
            }
            data-testid="button-print-doc"
          >
            <PrinterIcon className="w-4 h-4" />
            ພິມ
          </Button>
          <Button
            size="sm"
            className="gap-1.5 rounded-lg bg-[#4f46e5] hover:bg-[#3f38b7] text-white"
            onClick={handleDownload}
            disabled={isExporting}
            data-testid="button-download-doc"
          >
            <DownloadIcon className="w-4 h-4" />
            {isExporting ? "ກຳລັງສ້າງ..." : "ດາວໂຫຼດ PDF"}
          </Button>
        </div>
      </div>

      {/* ── Document ── */}
      <div className="flex flex-col items-center py-8 px-4 print:p-0 print:py-0">
        <div
          style={{ transform: `scale(${zoom / 100})`, transformOrigin: "top center" }}
          className="print:transform-none print:m-0"
        >
          <div
            ref={docRef}
            className="page-viewport border border-[#e2e8f0] print:border-0 w-[210mm] min-h-[297mm] bg-white relative shadow-md"
            style={{ backgroundColor: "#ffffff", colorScheme: "light" }}
          >
            <div id={DOC_ELEMENT_ID} className="p-10">
              <QualityResultLetter data={data} zoom={100} />
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          .print\\:hidden { display: none !important; }
          .page-viewport {
            border: 0 !important;
            box-shadow: none !important;
            min-height: 0 !important;
          }
          @page { size: A4; margin: 0; }
        }
      `}</style>
    </div>
  );
}

export default QualityResultDocumentPage;
