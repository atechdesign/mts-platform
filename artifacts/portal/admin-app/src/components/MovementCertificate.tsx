import { useEffect, useState } from "react";
import TransferCertificate from "@admin/components/certificate/transfer/TransferCertificate";
import { fetchCalculationExportFields } from "@admin/lib/movementCertFields";
import type { ESignatureSnapshot } from "@admin/lib/calculation-workflow";

export interface PermitData {
  id: string;
  company: string;
  companyEn?: string;
  mineral: string;
  mineralEn?: string;
  qty: string | number;
  qtyUnit?: string;
  plate: string;
  origin: string;
  destination: string;
  driver: string;
  driverLicense?: string;
  concession?: string;
  quotaRef?: string;
  requestDate: string;
  permitDate?: string;
  approvedBy?: string;
  eSignature?: ESignatureSnapshot;
  movementCertNumber?: string;
  /** Public-verify QR ref for the movement cert (from API permit.verify.mov). */
  verifyUrl?: string;
  verifyCode?: string | null;
  // Link to the resource calculation; MovementCertificate fetches it to fill
  // the export fields below (so in-list previews match the document page).
  calculationId?: string;
  calcRefId?: string;
  // ── Export-style fields (optional; filled from the linked calculation).
  //    See spec docs/superpowers/specs/2026-06-08-epermit-export-cert-design.md.
  movementRound?: string | number;
  qualityPercent?: string | number;
  moisturePercent?: string | number;
  sizeRange?: string;
  transitRoute?: string;
  foreignBuyer?: string;
  foreignBuyerEn?: string;
  exportCountry?: string;
  royaltyAmount?: string | number;
  royaltyAmountWords?: string;
  royaltyPaymentRef?: string;
  royaltyPaymentRefDate?: string;
  royaltyNoticeRef?: string;
  royaltyNoticeRefDate?: string;
  signedDocument?: {
    url: string;
    fileName: string;
    sizeBytes: number;
    mimeType?: string;
    uploadedAt?: string;
    uploadedByUserId?: string;
    uploadedByName?: string;
    certRefNumber?: string;
    certRefDate?: string;
  };
}

interface Props {
  permit: PermitData;
  docNumber?: string;
  docDate?: string;
  zoom?: number;
  qrData?: string;
}

export default function MovementCertificate({
  permit,
  docNumber,
  docDate,
  zoom = 100,
}: Props) {
  // When the permit links to a resource calculation, fetch and merge its
  // export-style fields so in-list previews show the same bound data as the
  // printable document page. Non-fatal — failures just leave dotted blanks.
  const [calcFields, setCalcFields] = useState<Partial<PermitData>>({});
  const calcId = permit.calculationId || permit.calcRefId;

  useEffect(() => {
    let cancelled = false;
    if (!calcId) {
      setCalcFields({});
      return;
    }
    void fetchCalculationExportFields(calcId).then((fields) => {
      if (!cancelled) setCalcFields(fields);
    });
    return () => {
      cancelled = true;
    };
  }, [calcId]);

  // The verify-QR ref (signed token) lives on the API permit but EPermitPage's
  // local transforms drop it, so fetch it directly when the caller didn't pass
  // one. This single fetch covers every e-permit view that renders via here.
  const [verify, setVerify] = useState<{
    verifyUrl?: string;
    verifyCode?: string | null;
  }>({});
  useEffect(() => {
    if (permit.verifyUrl || !permit.id) return;
    let cancelled = false;
    fetch(`/api/permits/${encodeURIComponent(permit.id)}`, {
      credentials: "include",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.verify?.mov) {
          setVerify({
            verifyUrl: d.verify.mov.url,
            verifyCode: d.verify.mov.code ?? null,
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [permit.id, permit.verifyUrl]);

  const mergedPermit = { ...permit, ...calcFields, ...verify };

  return (
    <div
      style={{
        width: "794px",
        minHeight: "1123px",
        background: "#ffffff",
        colorScheme: "light",
      }}
    >
      <TransferCertificate
        permit={mergedPermit}
        docNumber={docNumber}
        docDate={docDate}
        zoom={zoom}
      />
    </div>
  );
}
