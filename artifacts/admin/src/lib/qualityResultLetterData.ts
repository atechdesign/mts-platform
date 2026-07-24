import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type {
  LetterResultItem,
  LetterTemplateItem,
  QualityResultLetterData,
} from "@/components/QualityResultLetter";

/**
 * Composes the ໃບຢັ້ງຢືນຜົນກວດຄຸນນະພາບ from the three endpoints that each own a
 * slice of it: the request detail (who/what), the inspection result (checklist +
 * measurements), and the signed result (signer + hash + verify QR).
 *
 * Kept out of the letter component so the same shape can be assembled from the
 * company portal, which has its own fetch wrapper.
 */

interface RequestDetailResponse {
  request: {
    id: string;
    companyId: number;
    lotNumber: string | null;
    mineralNormalized: string | null;
    unit: string | null;
    requestedQuantity: string | null;
    route: string | null;
    destinationCountry: string | null;
    buyer: string | null;
    completedAt?: string | null;
  };
  company: { name: string | null; tin: string | null } | null;
  appointment: { scheduledStart: string | null; location: string | null } | null;
}

interface ResultResponse {
  resultOutcome: string;
  inspection: { completedAt: string | null; measurementGroups: unknown } | null;
  template: { items: unknown } | null;
  items: LetterResultItem[];
}

interface SignedResultResponse {
  outcome: string;
  signatureStatus: string;
  signerName: string | null;
  signerRole: string | null;
  signatureImage: string | null;
  stampImage: string | null;
  signedHash: string | null;
  signedAt: string | null;
  documentNumber: string | null;
  verify: { token: string; url: string; code: string | null } | null;
}

async function jsonGet<T>(url: string): Promise<T> {
  const res = await apiRequest("GET", url);
  const json = await res.json();
  return (json?.data ?? json) as T;
}

export function normalizeLetterTemplateItems(raw: unknown): LetterTemplateItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
    .map((item) => ({
      key: String(item.key ?? ""),
      label: item.label != null ? String(item.label) : undefined,
      labelLo: item.labelLo != null ? String(item.labelLo) : undefined,
      labelEn: item.labelEn != null ? String(item.labelEn) : undefined,
      required: Boolean(item.required),
      blocksOnFail: Boolean(item.blocksOnFail ?? item.blocks_on_fail),
      unit: item.unit != null ? String(item.unit) : null,
    }))
    .filter((item) => item.key.length > 0);
}

/** Assemble the letter payload from the three already-fetched responses. */
export function buildQualityResultLetterData(
  detail: RequestDetailResponse,
  result: ResultResponse | null,
  signed: SignedResultResponse | null,
): QualityResultLetterData {
  const request = detail.request;
  return {
    documentNumber: signed?.documentNumber ?? request.lotNumber ?? null,
    companyName: detail.company?.name ?? null,
    companyTin: detail.company?.tin ?? null,
    mineral: request.mineralNormalized ?? null,
    quantity: request.requestedQuantity ?? null,
    unit: request.unit ?? null,
    lotNumber: request.lotNumber ?? null,
    destinationCountry: request.destinationCountry ?? null,
    buyer: request.buyer ?? null,
    route: request.route ?? null,
    inspectedAt: result?.inspection?.completedAt ?? detail.appointment?.scheduledStart ?? null,
    location: detail.appointment?.location ?? null,
    templateItems: normalizeLetterTemplateItems(result?.template?.items ?? []),
    items: result?.items ?? [],
    measurementGroups: result?.inspection?.measurementGroups ?? null,
    outcome: signed?.outcome ?? result?.resultOutcome ?? null,
    signerName: signed?.signerName ?? null,
    signerRole: signed?.signerRole ?? null,
    signatureImage: signed?.signatureImage ?? null,
    stampImage: signed?.stampImage ?? null,
    signedAt: signed?.signedAt ?? null,
    signedHash: signed?.signedHash ?? null,
    verifyUrl: signed?.verify?.url ?? null,
    verifyCode: signed?.verify?.code ?? null,
  };
}

export function useQualityResultLetterData(requestId: string) {
  return useQuery({
    queryKey: ["/api/quality-inspection-requests", requestId, "letter"],
    enabled: !!requestId,
    refetchOnWindowFocus: false,
    queryFn: async (): Promise<QualityResultLetterData> => {
      const base = `/api/quality-inspection-requests/${encodeURIComponent(requestId)}`;
      // The request detail is the only hard requirement — a result that is not
      // yet completed or signed still prints as a blank-fields form.
      const detail = await jsonGet<RequestDetailResponse>(base);
      const [result, signed] = await Promise.all([
        jsonGet<ResultResponse>(`${base}/result`).catch(() => null),
        jsonGet<SignedResultResponse>(`${base}/signed-result`).catch(() => null),
      ]);
      return buildQualityResultLetterData(detail, result, signed);
    },
  });
}
