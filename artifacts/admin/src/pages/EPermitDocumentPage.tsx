import { useState, useRef, useEffect } from "react";
import {
  ArrowLeftIcon,
  PrinterIcon,
  DownloadIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link, useParams } from "wouter";
import MovementCertificate, {
  type PermitData,
} from "@/components/MovementCertificate";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";
import { handlePrintByElementId } from "@/lib/printUtils";
import TransferCertificate from "@/components/certificate/transfer/TransferCertificate";
import { fetchCalculationExportFields } from "@/lib/movementCertFields";

interface PermitApiRecord extends PermitData {
  qtyUnit?: string;
  calculationId?: string;
  verify?: { mov?: { url: string; code: string | null } };
}

interface MovementRequestApiRecord {
  id: string;
  company: string;
  companyEn?: string;
  mineral: string;
  mineralEn?: string;
  requestedTons: number;
  plate: string;
  origin: string;
  destination: string;
  driver: string;
  driverLicense?: string;
  concession?: string;
  certNumber?: string;
  createdDate: string;
  issuedDate?: string;
  approvedBy?: string;
  calcRefId?: string;
}

function getPermitIdCandidates(id: string): string[] {
  const trimmed = id.trim();
  if (!trimmed) return [];
  return Array.from(
    new Set([
      trimmed,
      trimmed.startsWith("MM-") ? trimmed : `MM-${trimmed}`,
      trimmed.replace(/^MM-/, ""),
    ]),
  );
}

function getMovementRequestIdCandidates(id: string): string[] {
  const trimmed = id.trim();
  if (!trimmed) return [];
  return Array.from(
    new Set([
      trimmed,
      trimmed.startsWith("MR-") ? trimmed : `MR-${trimmed}`,
      trimmed.replace(/^MR-/, ""),
    ]),
  );
}

function mapPermitRecordToDocument(permit: PermitApiRecord): PermitData {
  return {
    id: permit.id,
    company: permit.company,
    companyEn: permit.companyEn,
    mineral: permit.mineral,
    mineralEn: permit.mineralEn,
    qty: permit.qty,
    qtyUnit: permit.qtyUnit,
    plate: permit.plate,
    origin: permit.origin,
    destination: permit.destination,
    driver: permit.driver,
    driverLicense: permit.driverLicense,
    concession: permit.concession,
    quotaRef: permit.quotaRef,
    requestDate: permit.requestDate,
    permitDate: permit.permitDate,
    approvedBy: permit.approvedBy,
    movementCertNumber: permit.movementCertNumber,
    signedDocument: permit.signedDocument,
    verifyUrl: permit.verify?.mov?.url,
    verifyCode: permit.verify?.mov?.code ?? null,
  };
}

function mapMovementRequestToDocument(
  movementRequest: MovementRequestApiRecord,
): PermitData {
  return {
    id: movementRequest.id,
    company: movementRequest.company,
    companyEn: movementRequest.companyEn,
    mineral: movementRequest.mineral,
    mineralEn: movementRequest.mineralEn,
    qty: movementRequest.requestedTons,
    qtyUnit: "ໂຕນ",
    plate: movementRequest.plate,
    origin: movementRequest.origin,
    destination: movementRequest.destination,
    driver: movementRequest.driver,
    driverLicense: movementRequest.driverLicense,
    concession: movementRequest.concession,
    quotaRef: movementRequest.certNumber,
    requestDate: movementRequest.createdDate,
    permitDate: movementRequest.issuedDate,
    approvedBy: movementRequest.approvedBy,
    movementCertNumber: movementRequest.certNumber,
  };
}

export const EPermitDocumentPage = (): JSX.Element => {
  const params = useParams<{ id: string }>();
  const rawId = params.id || "";
  const [zoom, setZoom] = useState(100);
  const [downloading, setDownloading] = useState(false);
  const docRef = useRef<HTMLDivElement>(null);
  const [permit, setPermit] = useState<PermitData | null>(null);
  const [backHref, setBackHref] = useState("/resource-calculation");

  useEffect(() => {
    let cancelled = false;

    const loadPermitDocument = async () => {
      for (const id of getPermitIdCandidates(rawId)) {
        const response = await fetch(`/api/permits/${encodeURIComponent(id)}`, { credentials: "include" });
        if (!response.ok) continue;
        const data = (await response.json()) as PermitApiRecord;
        const exportFields = await fetchCalculationExportFields(
          data.calculationId,
        );
        if (!cancelled) {
          setPermit({ ...mapPermitRecordToDocument(data), ...exportFields });
          const calcRef = String(data.calculationId || "").replace(/^#/, "");
          setBackHref(
            calcRef
              ? `/resource-calculation/${encodeURIComponent(calcRef)}?tab=movement`
              : "/resource-calculation",
          );
        }
        return;
      }

      for (const id of getMovementRequestIdCandidates(rawId)) {
        const response = await fetch(
          `/api/movement-requests/${encodeURIComponent(id)}`,
          { credentials: "include" },
        );
        if (!response.ok) continue;
        const data = (await response.json()) as MovementRequestApiRecord;
        const exportFields = await fetchCalculationExportFields(data.calcRefId);
        if (!cancelled) {
          setPermit({ ...mapMovementRequestToDocument(data), ...exportFields });
          const calcRef = String(data.calcRefId || "").replace(/^#/, "");
          setBackHref(
            calcRef
              ? `/resource-calculation/${encodeURIComponent(calcRef)}?tab=movement`
              : "/resource-calculation",
          );
        }
        return;
      }

      if (!cancelled) {
        setPermit(null);
      }
    };

    void loadPermitDocument();

    return () => {
      cancelled = true;
    };
  }, [rawId]);

  const handleDownload = async () => {
    if (!docRef.current || !permit) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(docRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#fff",
      });
      const imgData = canvas.toDataURL("image/png");
      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });
      // Preserve aspect ratio + add page margins so Lao text doesn't get
      // squished and doesn't touch the page edge.
      const pdfW = pdf.internal.pageSize.getWidth();
      const pdfH = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const contentW = pdfW - margin * 2;
      const contentH = pdfH - margin * 2;
      const imgRatio = canvas.height / canvas.width;
      const imgWmm = contentW;
      const imgHmm = contentW * imgRatio;
      if (imgHmm <= contentH) {
        pdf.addImage(imgData, "PNG", margin, margin, imgWmm, imgHmm);
      } else {
        let posY = 0;
        let remainH = imgHmm;
        while (remainH > 0) {
          if (posY > 0) pdf.addPage();
          pdf.addImage(
            imgData,
            "PNG",
            margin,
            margin - posY,
            imgWmm,
            imgHmm,
          );
          posY += contentH;
          remainH -= contentH;
        }
      }
      pdf.save(`ໃບຢັ້ງຢືນ-${permit.id}.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  if (!permit)
    return <div className="p-8 text-center">ກຳລັງໂຫຼດຂໍ້ມູນໂຕຈິງ...</div>;

  return (
    <div className="min-h-screen bg-[#f0ebe0] dark:bg-[#0f1117]">
      {/* ── Toolbar ── */}
      <div className="sticky top-0 z-10 flex items-center gap-3 px-4 py-3 bg-white dark:bg-[#1a1d2e] border-b border-[#e2e8f0] dark:border-[#2d3348] shadow-sm print:hidden">
        <Link to={backHref}>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg "
          >
            <ArrowLeftIcon className="w-4 h-4" />
            ກັບຄືນ
          </Button>
        </Link>

        <div className="flex-1 min-w-0">
          <p className="font-semibold text-[#1e293b] dark:text-white text-sm  truncate">
            ໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ — {permit.id}
          </p>
          <p className="text-[11px] text-[#64748b]  truncate">
            {permit.company}
          </p>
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
          <span className="text-xs  text-[#64748b] w-10 text-center">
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
          className="gap-1.5 text-xs rounded-lg border-[#e2e8f0] dark:border-[#2d3348] "
          onClick={() => handlePrintByElementId("transfer-certificate")}
        >
          <PrinterIcon className="w-3.5 h-3.5" />
          ພິມ
        </Button>

        <Button
          size="sm"
          className="gap-1.5 text-xs rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white "
          onClick={handleDownload}
          disabled={downloading}
        >
          <DownloadIcon className="w-3.5 h-3.5" />
          {downloading ? "ກຳລັງດາວໂຫຼດ..." : "ດາວໂຫຼດ PDF"}
        </Button>
      </div>

      {/* ── Document ── */}
      <div className="flex justify-center py-8 px-4 print:p-0 print:py-0">
        <div
          style={{
            transform: `scale(${zoom / 100})`,
            transformOrigin: "top center",
            marginBottom: `${(zoom / 100 - 1) * 1123}px`,
          }}
          className="print:transform-none print:m-0"
        >
          <div
            ref={docRef}
            className="shadow-2xl print:shadow-none w-[210mm] h-[297mm] "
          >
            <div id="transfer-certificate">
              <TransferCertificate
                permit={permit}
                docNumber={permit.signedDocument?.certRefNumber}
                docDate={permit.signedDocument?.certRefDate}
              />
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @media print {
          .print\\:hidden { display: none !important; }
          .print\\:shadow-none { box-shadow: none !important; }
          @page { size: A4; margin: 0; }
        }
      `}</style>
    </div>
  );
};
