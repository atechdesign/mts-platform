import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ClipboardCheckIcon,
  DownloadIcon,
  FileSignatureIcon,
  FlaskConicalIcon,
  RefreshCwIcon,
} from "lucide-react";
import { Button } from "@admin/components/ui/button";
import { Card } from "@admin/components/ui/card";
import { useToast } from "@admin/hooks/use-toast";
import { useLanguage } from "@admin/lib/useLanguage";
import {
  apiJson,
  approvalClass,
  formatDate,
  toDisplayNumber,
  unwrapArray,
} from "@admin/lib/companyCompliance";
import { WorkflowPaymentStepCard } from "@admin/components/workflow/WorkflowPaymentStepCard";

type QualityInspectionRequest = {
  id: string;
  lotNumber?: string | null;
  lot_number?: string | null;
  mineralNormalized?: string | null;
  mineral_normalized?: string | null;
  requestedQuantity?: string | number | null;
  requested_quantity?: string | number | null;
  unit?: string | null;
  requestStatus?: string | null;
  request_status?: string | null;
  resultOutcome?: string | null;
  result_outcome?: string | null;
  issuanceStatus?: string | null;
  issuance_status?: string | null;
  qualityPaymentOrderId?: string | null;
  quality_payment_order_id?: string | null;
  completedAt?: string | null;
  completed_at?: string | null;
  createdAt?: string | null;
  created_at?: string | null;
};

type PaymentView = {
  id?: string;
  paymentOrderId?: string;
  payment_order_id?: string;
  status?: string | null;
  amount?: string | number | null;
  currency?: string | null;
  paidAt?: string | null;
  paid_at?: string | null;
};

type SignedResultView = {
  requestId?: string;
  inspectionId?: string | null;
  status?: string | null;
  signatureStatus?: string | null;
  signature_status?: string | null;
  signedAt?: string | null;
  signed_at?: string | null;
  contentHash?: string | null;
  content_hash?: string | null;
  signedHash?: string | null;
  signerName?: string | null;
  signer_name?: string | null;
};

const queryKey = ["/api/quality-inspection-requests/me", "portal-company"];

function requestStatus(row: QualityInspectionRequest): string {
  return String(row.requestStatus ?? row.request_status ?? "draft");
}

function resultOutcome(row: QualityInspectionRequest): string {
  return String(row.resultOutcome ?? row.result_outcome ?? "pending");
}

function issuanceStatus(row: QualityInspectionRequest): string {
  return String(row.issuanceStatus ?? row.issuance_status ?? "not_ready");
}

function paymentOrderId(payment: PaymentView | null | undefined): string | null {
  const id = payment?.paymentOrderId ?? payment?.payment_order_id ?? payment?.id;
  return id ? String(id) : null;
}

async function fetchQualityRequests(): Promise<QualityInspectionRequest[]> {
  const payload = await apiJson<unknown>("/api/quality-inspection-requests/me?pageSize=20");
  return unwrapArray<QualityInspectionRequest>(payload);
}

async function fetchQualityPayment(requestId: string): Promise<PaymentView | null> {
  try {
    const payload = await apiJson<unknown>(
      `/api/quality-inspection-requests/${encodeURIComponent(requestId)}/quality-payment`,
    );
    return (payload as { data?: PaymentView })?.data ?? (payload as PaymentView);
  } catch {
    return null;
  }
}

async function fetchSignedResult(requestId: string): Promise<SignedResultView | null> {
  try {
    const payload = await apiJson<unknown>(
      `/api/quality-inspection-requests/${encodeURIComponent(requestId)}/signed-result`,
    );
    return (payload as { data?: SignedResultView })?.data ?? (payload as SignedResultView);
  } catch {
    return null;
  }
}

function qualityStatusLabel(status: string, isLo: boolean): string {
  const labels: Record<string, { lo: string; en: string }> = {
    draft: { lo: "ຮ່າງ", en: "Draft" },
    pending_review: { lo: "ລໍຖ້າກວດສອບ", en: "Pending review" },
    waiting_inspection: { lo: "ນັດກວດແລ້ວ", en: "Scheduled" },
    inspection_in_progress: { lo: "ກຳລັງກວດ", en: "In inspection" },
    completed: { lo: "ກວດສຳເລັດ", en: "Completed" },
    changes_requested: { lo: "ຂໍແກ້ໄຂ", en: "Changes requested" },
    rejected: { lo: "ປະຕິເສດ", en: "Rejected" },
    cancelled: { lo: "ຍົກເລີກ", en: "Cancelled" },
  };
  return labels[status]?.[isLo ? "lo" : "en"] ?? status;
}

function QualityPaymentCell({ request }: { request: QualityInspectionRequest }) {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const label = (lo: string, en: string) => (isLo ? lo : en);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const requestId = String(request.id);
  const canPay = resultOutcome(request) !== "pending";

  const paymentQ = useQuery({
    queryKey: ["/api/quality-inspection-requests/quality-payment", requestId],
    queryFn: () => fetchQualityPayment(requestId),
    enabled: canPay || Boolean(request.qualityPaymentOrderId ?? request.quality_payment_order_id),
    staleTime: 15_000,
  });
  const payment = paymentQ.data ?? null;
  const orderId = paymentOrderId(payment);
  const status = String(payment?.status ?? (orderId ? "pending" : "not_created"));

  const createSession = useMutation({
    mutationFn: () =>
      apiJson(
        `/api/quality-inspection-requests/${encodeURIComponent(requestId)}/quality-payment-session`,
        { method: "POST" },
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey });
      await queryClient.invalidateQueries({
        queryKey: ["/api/quality-inspection-requests/quality-payment", requestId],
      });
    },
    onError: (err) =>
      toast({
        title: label("ສ້າງໃບຊຳລະບໍ່ສຳເລັດ", "Payment session failed"),
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      }),
  });

  const devConfirm = useMutation({
    mutationFn: () =>
      apiJson(`/api/dev/quality-payment-orders/${encodeURIComponent(String(orderId))}/confirm`, {
        method: "POST",
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey });
      await queryClient.invalidateQueries({
        queryKey: ["/api/quality-inspection-requests/quality-payment", requestId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["/api/quality-inspection-requests/signed-result", requestId],
      });
    },
    onError: (err) =>
      toast({
        title: label("ຢືນຢັນການຊຳລະບໍ່ສຳເລັດ", "Payment confirmation failed"),
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      }),
  });

  if (!canPay) return <span className="text-xs text-[#94a3b8]">—</span>;

  return (
    <WorkflowPaymentStepCard
      title="Quality fee"
      providerLabel={label("Payment API", "Payment API")}
      providerBadge="DEV"
      status={paymentQ.isLoading ? "loading" : status}
      amount={payment?.amount ?? null}
      currency={payment?.currency ?? "LAK"}
      reference={orderId}
      paidAt={payment?.paidAt ?? payment?.paid_at ?? null}
      qrValue={String(orderId || requestId)}
      language={isLo ? "lo" : "en"}
      description={label(
        "ສ້າງ QR / payment session ສຳລັບຄ່າກວດຄຸນນະພາບ; ຫຼັງຈາກຈຳລອງຊຳລະແລ້ວ signed result ຈະຖືກກວດຕໍ່ໄປ",
        "Generate a QR / payment session for the quality fee; after simulated payment the signed result can continue.",
      )}
      generateAction={
        !orderId
          ? {
              loading: createSession.isPending,
              disabled: createSession.isPending,
              onClick: () => createSession.mutate(),
            }
          : null
      }
      checkAction={{
        onClick: () =>
          queryClient.invalidateQueries({
            queryKey: ["/api/quality-inspection-requests/quality-payment", requestId],
          }),
      }}
      simulateAction={
        orderId && status !== "paid"
          ? {
              loading: devConfirm.isPending,
              disabled: devConfirm.isPending,
              onClick: () => devConfirm.mutate(),
            }
          : null
      }
    />
  );
}

function SignedResultCell({ request }: { request: QualityInspectionRequest }) {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const requestId = String(request.id);
  const signedQ = useQuery({
    queryKey: ["/api/quality-inspection-requests/signed-result", requestId],
    queryFn: () => fetchSignedResult(requestId),
    enabled: resultOutcome(request) !== "pending",
    staleTime: 30_000,
  });
  const signed = signedQ.data;
  const signatureStatus = String(
    signed?.signatureStatus ?? signed?.signature_status ?? signed?.status ?? "pending",
  );
  const contentHash = signed?.contentHash ?? signed?.content_hash ?? signed?.signedHash;

  if (signedQ.isLoading) {
    return <span className="text-xs text-[#94a3b8]">{isLo ? "ກຳລັງໂຫຼດ..." : "Loading..."}</span>;
  }

  return (
    <div className="flex min-w-[180px] flex-col gap-1">
      <span className={`inline-flex w-fit rounded-full border px-2 py-0.5 text-xs ${approvalClass(signatureStatus === "signed" ? "approved" : "pending_review")}`}>
        {signatureStatus}
      </span>
      {contentHash && (
        <span className="truncate font-mono text-[11px] text-[#64748b] dark:text-[#94a3b8]">
          {contentHash}
        </span>
      )}
      {signed?.signedAt || signed?.signed_at ? (
        <span className="text-[11px] text-[#94a3b8]">
          {formatDate(signed.signedAt ?? signed.signed_at)}
        </span>
      ) : null}
      {signatureStatus === "signed" ? (
        <a
          href={`/api/quality-inspection-requests/${encodeURIComponent(requestId)}/signed-result/document?download=1`}
          target="_blank"
          rel="noreferrer"
          data-testid={`company-quality-signed-result-document-${requestId}`}
          className="inline-flex w-fit items-center gap-1.5 rounded-md border px-2 py-1 text-[11px] font-semibold text-[#4f46e5] transition-colors hover:bg-[#eef2ff] dark:text-[#c4b5fd] dark:hover:bg-[#312e81]/30"
        >
          <DownloadIcon className="h-3.5 w-3.5" />
          {isLo ? "ດາວໂຫຼດຜົນເຊັນ" : "Download result"}
        </a>
      ) : null}
    </div>
  );
}

export function CompanyQualityInspectionWorkflowPanel() {
  const { language } = useLanguage();
  const isLo = language === "lo";
  const label = (lo: string, en: string) => (isLo ? lo : en);
  const queryClient = useQueryClient();
  const requestsQ = useQuery({
    queryKey,
    queryFn: fetchQualityRequests,
    staleTime: 20_000,
  });
  const rows = requestsQ.data ?? [];
  const completed = rows.filter((row) => resultOutcome(row) !== "pending").length;
  const paidReady = rows.filter((row) => issuanceStatus(row) === "issued").length;

  return (
    <Card className="border border-[#dbe4f0] bg-white p-4 dark:border-[#334155] dark:bg-[#1a1d2e]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#4f46e5]">
            {label("Flow 02", "Flow 02")}
          </p>
          <h2 className="mt-1 text-lg font-bold text-[#1e293b] dark:text-white">
            {label("ຄຳຮ້ອງກວດຄຸນນະພາບ", "Quality inspection workflow")}
          </h2>
          <p className="mt-1 text-sm text-[#64748b] dark:text-[#94a3b8]">
            {label("ຕິດຕາມຄ່າກວດ, ການຊຳລະ ແລະ signed result", "Track fee, payment and signed result")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="gap-2"
          onClick={() => queryClient.invalidateQueries({ queryKey })}
        >
          <RefreshCwIcon className="h-4 w-4" />
          {label("ໂຫຼດໃໝ່", "Refresh")}
        </Button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        <div className="rounded-md border border-[#e2e8f0] px-3 py-2 dark:border-[#334155]">
          <div className="flex items-center gap-2 text-xs text-[#64748b] dark:text-[#94a3b8]">
            <ClipboardCheckIcon className="h-4 w-4 text-[#4f46e5]" />
            {label("ຄຳຮ້ອງ", "Requests")}
          </div>
          <p className="mt-1 text-xl font-bold text-[#1e293b] dark:text-white">
            {toDisplayNumber(rows.length)}
          </p>
        </div>
        <div className="rounded-md border border-[#e2e8f0] px-3 py-2 dark:border-[#334155]">
          <div className="flex items-center gap-2 text-xs text-[#64748b] dark:text-[#94a3b8]">
            <FlaskConicalIcon className="h-4 w-4 text-[#4f46e5]" />
            {label("ກວດສຳເລັດ", "Completed")}
          </div>
          <p className="mt-1 text-xl font-bold text-[#1e293b] dark:text-white">
            {toDisplayNumber(completed)}
          </p>
        </div>
        <div className="rounded-md border border-[#e2e8f0] px-3 py-2 dark:border-[#334155]">
          <div className="flex items-center gap-2 text-xs text-[#64748b] dark:text-[#94a3b8]">
            <FileSignatureIcon className="h-4 w-4 text-[#4f46e5]" />
            {label("ອອກຜົນແລ້ວ", "Issued")}
          </div>
          <p className="mt-1 text-xl font-bold text-[#1e293b] dark:text-white">
            {toDisplayNumber(paidReady)}
          </p>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-md border border-[#e2e8f0] dark:border-[#334155]">
        <table className="w-full min-w-[920px] text-sm">
          <thead className="bg-[#f8faff] text-left text-xs uppercase text-[#64748b] dark:bg-[#12141f] dark:text-[#94a3b8]">
            <tr>
              <th className="px-3 py-2">{label("Lot", "Lot")}</th>
              <th className="px-3 py-2">{label("ແຮ່", "Mineral")}</th>
              <th className="px-3 py-2">{label("ສະຖານະ", "Status")}</th>
              <th className="px-3 py-2">{label("ຜົນກວດ", "Outcome")}</th>
              <th className="px-3 py-2">{label("ຊຳລະ", "Payment")}</th>
              <th className="px-3 py-2">{label("Signed result", "Signed result")}</th>
              <th className="px-3 py-2">{label("ວັນທີ", "Date")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const status = requestStatus(row);
              const outcome = resultOutcome(row);
              return (
                <tr key={row.id} className="border-t border-[#eef2f7] dark:border-[#263044]">
                  <td className="px-3 py-3 font-mono text-xs text-[#1e293b] dark:text-white">
                    {row.lotNumber ?? row.lot_number ?? row.id.slice(0, 8)}
                  </td>
                  <td className="px-3 py-3 text-[#1e293b] dark:text-white">
                    {row.mineralNormalized ?? row.mineral_normalized ?? "—"}{" "}
                    <span className="text-xs text-[#94a3b8]">
                      {toDisplayNumber(row.requestedQuantity ?? row.requested_quantity)} {row.unit ?? ""}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${approvalClass(status)}`}>
                      {qualityStatusLabel(status, isLo)}
                    </span>
                  </td>
                  <td className="px-3 py-3 text-xs text-[#475569] dark:text-[#cbd5e1]">
                    {outcome}
                  </td>
                  <td className="px-3 py-3">
                    <QualityPaymentCell request={row} />
                  </td>
                  <td className="px-3 py-3">
                    <SignedResultCell request={row} />
                  </td>
                  <td className="px-3 py-3 text-xs text-[#64748b]">
                    {formatDate(row.completedAt ?? row.completed_at ?? row.createdAt ?? row.created_at)}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-3 py-8 text-center text-[#64748b]">
                  {requestsQ.isLoading
                    ? label("ກຳລັງໂຫຼດ...", "Loading...")
                    : label("ຍັງບໍ່ມີຄຳຮ້ອງ Flow 02", "No Flow 02 requests yet")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
