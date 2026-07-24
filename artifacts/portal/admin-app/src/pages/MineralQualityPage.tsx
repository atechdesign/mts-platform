import { useMemo, type ElementType } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  ClipboardCheckIcon,
  DownloadIcon,
  FileSignatureIcon,
  FlaskConicalIcon,
  GemIcon,
  PlusIcon,
  RefreshCwIcon,
} from "lucide-react";
import { useLocation } from "wouter";
import { Button } from "@admin/components/ui/button";
import { Card } from "@admin/components/ui/card";
import { useToast } from "@admin/hooks/use-toast";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { useLanguage } from "@admin/lib/useLanguage";
import {
  apiJson,
  approvalClass,
  formatDate,
  toDisplayNumber,
  unwrapArray,
} from "@admin/lib/companyCompliance";
import { WorkflowPaymentStepCard } from "@admin/components/workflow/WorkflowPaymentStepCard";

interface QualityInspectionRequest {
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
  submittedAt?: string | null;
  submitted_at?: string | null;
  createdAt?: string | null;
  created_at?: string | null;
}

interface PaymentView {
  id?: string;
  paymentOrderId?: string;
  payment_order_id?: string;
  status?: string | null;
  amount?: string | number | null;
  currency?: string | null;
  paidAt?: string | null;
  paid_at?: string | null;
}

interface SignedResultView {
  status?: string | null;
  signatureStatus?: string | null;
  signature_status?: string | null;
  signedAt?: string | null;
  signed_at?: string | null;
  contentHash?: string | null;
  content_hash?: string | null;
  signedHash?: string | null;
}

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

function qualityStatusLabel(status: string, lang: "lo" | "en"): string {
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
  return labels[status]?.[lang] ?? status;
}

function outcomeLabel(outcome: string, lang: "lo" | "en"): string {
  const labels: Record<string, { lo: string; en: string }> = {
    pending: { lo: "ລໍຖ້າຜົນ", en: "Pending" },
    passed: { lo: "ຜ່ານ", en: "Passed" },
    failed: { lo: "ບໍ່ຜ່ານ", en: "Failed" },
  };
  return labels[outcome]?.[lang] ?? outcome;
}

function KpiCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: ElementType;
  label: string;
  value: string;
  tone: string;
}) {
  return (
    <Card className="border border-[#e2e8f0] bg-white p-4 dark:border-[#334155] dark:bg-[#1a1d2e]">
      <div className="flex items-center gap-3">
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${tone}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">{label}</p>
          <p className="mt-1 text-xl font-bold text-[#1e293b] dark:text-white">
            {value}
          </p>
        </div>
      </div>
    </Card>
  );
}

async function fetchQualityRows(): Promise<QualityInspectionRequest[]> {
  const payload = await apiJson<unknown>("/api/quality-inspection-requests/me?pageSize=50");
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

function QualityPaymentCell({ request }: { request: QualityInspectionRequest }) {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "lo";
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const requestId = String(request.id);
  const canPay =
    requestStatus(request) === "completed" ||
    resultOutcome(request) !== "pending" ||
    Boolean(request.qualityPaymentOrderId ?? request.quality_payment_order_id);

  const paymentQ = useQuery({
    queryKey: ["/api/quality-inspection-requests/quality-payment", requestId],
    queryFn: () => fetchQualityPayment(requestId),
    enabled: canPay,
    staleTime: 15_000,
  });
  const payment = paymentQ.data ?? null;
  const orderId =
    paymentOrderId(payment) ??
    (request.qualityPaymentOrderId ?? request.quality_payment_order_id ?? null);
  const status = String(payment?.status ?? (orderId ? "pending" : "not_created"));

  const createSession = useMutation({
    mutationFn: () =>
      apiJson(
        `/api/quality-inspection-requests/${encodeURIComponent(requestId)}/quality-payment-session`,
        { method: "POST" },
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["/api/quality-inspection-requests/me"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["/api/quality-inspection-requests/quality-payment", requestId],
      });
    },
    onError: (err) =>
      toast({
        title:
          lang === "lo"
            ? "ສ້າງໃບຊຳລະບໍ່ສຳເລັດ"
            : "Payment session failed",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive" as any,
      }),
  });

  const devConfirm = useMutation({
    mutationFn: () =>
      apiJson(`/api/dev/quality-payment-orders/${encodeURIComponent(String(orderId))}/confirm`, {
        method: "POST",
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["/api/quality-inspection-requests/me"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["/api/quality-inspection-requests/quality-payment", requestId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["/api/quality-inspection-requests/signed-result", requestId],
      });
    },
    onError: (err) =>
      toast({
        title:
          lang === "lo"
            ? "ຢືນຢັນການຊຳລະບໍ່ສຳເລັດ"
            : "Payment confirmation failed",
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive" as any,
      }),
  });

  if (!canPay) return <span className="text-xs text-[#94a3b8]">—</span>;

  return (
    <WorkflowPaymentStepCard
      title="Quality fee"
      providerLabel={lang === "lo" ? "Payment API" : "Payment API"}
      providerBadge="DEV"
      status={paymentQ.isLoading ? "loading" : status}
      amount={payment?.amount ?? null}
      currency={payment?.currency ?? "LAK"}
      reference={orderId}
      paidAt={payment?.paidAt ?? payment?.paid_at ?? null}
      qrValue={String(orderId || requestId)}
      language={lang}
      description={
        lang === "lo"
          ? "ສ້າງ QR / payment session ສຳລັບຄ່າກວດຄຸນນະພາບ"
          : "Generate a QR / payment session for the quality inspection fee"
      }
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
  const lang = language === "en" ? "en" : "lo";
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
    return (
      <span className="text-xs text-[#94a3b8]">
        {lang === "lo" ? "ກຳລັງໂຫຼດ..." : "Loading..."}
      </span>
    );
  }

  return (
    <div className="flex min-w-[180px] flex-col gap-1">
      <span
        className={`inline-flex w-fit rounded-full border px-2 py-0.5 text-xs ${approvalClass(
          signatureStatus === "signed" ? "approved" : "pending_review",
        )}`}
      >
        {signatureStatus}
      </span>
      {contentHash ? (
        <span className="truncate font-mono text-[11px] text-[#64748b] dark:text-[#94a3b8]">
          {contentHash}
        </span>
      ) : null}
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
          {lang === "lo" ? "ດາວໂຫຼດຜົນເຊັນ" : "Download result"}
        </a>
      ) : null}
    </div>
  );
}

export function MineralQualityPage() {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "lo";
  const myCompany = useMyCompany();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();

  const qualityQ = useQuery({
    queryKey: ["/api/quality-inspection-requests/me", "company"],
    queryFn: fetchQualityRows,
    enabled: !myCompany.isLoading,
    staleTime: 20_000,
  });

  const rows = qualityQ.data ?? [];
  const pendingCount = rows.filter((row) => requestStatus(row) === "pending_review").length;
  const completedCount = rows.filter((row) => requestStatus(row) === "completed").length;
  const issuedCount = rows.filter((row) => issuanceStatus(row) === "issued").length;
  const rejectedCount = rows.filter((row) =>
    ["rejected", "cancelled"].includes(requestStatus(row)),
  ).length;
  const passedCount = rows.filter((row) => resultOutcome(row) === "passed").length;

  const riskItems = useMemo(
    () =>
      [
        pendingCount > 0
          ? lang === "lo"
            ? `${pendingCount} ຄຳຮ້ອງລໍຖ້າ Admin ທົບທວນ`
            : `${pendingCount} request(s) are waiting for Admin review`
          : "",
        rejectedCount > 0
          ? lang === "lo"
            ? `${rejectedCount} ຄຳຮ້ອງຖືກປະຕິເສດ/ຍົກເລີກ`
            : `${rejectedCount} request(s) were rejected or cancelled`
          : "",
        completedCount > passedCount
          ? lang === "lo"
            ? `${completedCount - passedCount} ຜົນກວດບໍ່ຜ່ານ ຫຼື ຍັງບໍ່ມີຜົນຜ່ານ`
            : `${completedCount - passedCount} completed inspection(s) are not passed yet`
          : "",
      ].filter(Boolean),
    [completedCount, lang, passedCount, pendingCount, rejectedCount],
  );

  return (
    <div className="min-h-screen flex-1 bg-[#f8faff] pt-[64px] dark:bg-[#0f111a]">
      <div className="sticky top-[64px] z-10 flex flex-col gap-3 bg-[#f8faff]/95 px-3 pb-3 pt-4 backdrop-blur dark:bg-[#0f111a]/95 sm:px-6">
        <nav className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
          <span>{lang === "lo" ? "ໜ້າຫຼັກ" : "Home"}</span>
          <span>&gt;</span>
          <span>{lang === "lo" ? "ຄຸ້ມຄອງແຮ່ທາດ" : "Mineral operations"}</span>
          <span>&gt;</span>
          <span className="font-medium text-[#4f46e5]">
            {lang === "lo" ? "ຄຸນນະພາບແຮ່" : "Mineral quality"}
          </span>
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white">
              {lang === "lo" ? "ຄຸນນະພາບແຮ່" : "Mineral Quality"}
            </h1>
            <p className="mt-1 text-sm text-[#64748b] dark:text-[#94a3b8]">
              {myCompany.companyName ||
                (lang === "lo" ? "ບໍລິສັດຂອງທ່ານ" : "Your company")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                queryClient.invalidateQueries({
                  queryKey: ["/api/quality-inspection-requests/me"],
                })
              }
              className="gap-2"
            >
              <RefreshCwIcon className="h-4 w-4" />
              {lang === "lo" ? "ໂຫຼດໃໝ່" : "Refresh"}
            </Button>
            <Button
              type="button"
              onClick={() => navigate("/mineral-quality/create")}
              className="gap-2 bg-[#4f46e5] text-white hover:bg-[#4338ca]"
              data-testid="btn-create-mineral-quality"
            >
              <PlusIcon className="h-4 w-4" />
              {lang === "lo" ? "ສົ່ງຄຳຮ້ອງກວດ" : "Request inspection"}
            </Button>
          </div>
        </div>
      </div>

      <main className="flex flex-col gap-5 px-3 py-5 sm:px-6">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            icon={ClipboardCheckIcon}
            label={lang === "lo" ? "ຄຳຮ້ອງທັງໝົດ" : "Total requests"}
            value={toDisplayNumber(rows.length)}
            tone="bg-blue-50 text-blue-700"
          />
          <KpiCard
            icon={FlaskConicalIcon}
            label={lang === "lo" ? "ລໍຖ້າກວດສອບ" : "Pending review"}
            value={toDisplayNumber(pendingCount)}
            tone="bg-amber-50 text-amber-700"
          />
          <KpiCard
            icon={GemIcon}
            label={lang === "lo" ? "ກວດຜ່ານ" : "Passed"}
            value={toDisplayNumber(passedCount)}
            tone="bg-emerald-50 text-emerald-700"
          />
          <KpiCard
            icon={FileSignatureIcon}
            label={lang === "lo" ? "ອອກໃບແຈ້ງແລ້ວ" : "Declaration issued"}
            value={toDisplayNumber(issuedCount)}
            tone="bg-violet-50 text-violet-700"
          />
        </div>

        {riskItems.length > 0 ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <div className="flex items-start gap-2">
              <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="flex flex-col gap-1">
                {riskItems.map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <div className="flex items-center gap-2">
              <CheckCircle2Icon className="h-4 w-4" />
              <span>
                {lang === "lo"
                  ? "ບໍ່ມີຄຳຮ້ອງທີ່ຕ້ອງແກ້ໄຂທັນທີ"
                  : "No immediate quality-inspection action is required"}
              </span>
            </div>
          </div>
        )}

        <Card className="border border-[#e2e8f0] bg-white dark:border-[#334155] dark:bg-[#1a1d2e]">
          <div className="border-b border-[#e2e8f0] px-5 py-4 dark:border-[#334155]">
            <h2 className="font-semibold text-[#1e293b] dark:text-white">
              {lang === "lo" ? "ປະຫວັດຜົນກວດ" : "Quality history"}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1180px] text-sm">
              <thead className="bg-[#f8faff] text-left text-xs uppercase text-[#64748b] dark:bg-[#12141f] dark:text-[#94a3b8]">
                <tr>
                  <th className="px-5 py-3">Lot</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ແຮ່" : "Mineral"}</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ປະລິມານ" : "Quantity"}</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ສະຖານະ" : "Status"}</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ຜົນກວດ" : "Outcome"}</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ຊຳລະ" : "Payment"}</th>
                  <th className="px-5 py-3">Signed result</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ວັນທີ" : "Date"}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const status = requestStatus(row);
                  const outcome = resultOutcome(row);
                  return (
                    <tr
                      key={row.id}
                      className="border-t border-[#eef2f7] text-[#1e293b] dark:border-[#263044] dark:text-white"
                    >
                      <td className="px-5 py-3 font-mono text-xs">
                        {row.lotNumber ?? row.lot_number ?? row.id.slice(0, 8)}
                      </td>
                      <td className="px-5 py-3 font-medium">
                        {row.mineralNormalized ?? row.mineral_normalized ?? "—"}
                      </td>
                      <td className="px-5 py-3">
                        {toDisplayNumber(row.requestedQuantity ?? row.requested_quantity)}{" "}
                        {row.unit ?? ""}
                      </td>
                      <td className="px-5 py-3">
                        <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${approvalClass(status)}`}>
                          {qualityStatusLabel(status, lang)}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs text-[#475569] dark:text-[#cbd5e1]">
                        {outcomeLabel(outcome, lang)}
                      </td>
                      <td className="px-5 py-3">
                        <QualityPaymentCell request={row} />
                      </td>
                      <td className="px-5 py-3">
                        <SignedResultCell request={row} />
                      </td>
                      <td className="px-5 py-3 text-xs text-[#64748b]">
                        {formatDate(
                          row.completedAt ??
                            row.completed_at ??
                            row.submittedAt ??
                            row.submitted_at ??
                            row.createdAt ??
                            row.created_at,
                        )}
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-[#64748b]">
                      {qualityQ.isLoading
                        ? lang === "lo"
                          ? "ກຳລັງໂຫຼດ..."
                          : "Loading..."
                        : lang === "lo"
                          ? "ຍັງບໍ່ມີຄຳຮ້ອງກວດຄຸນນະພາບ"
                          : "No quality inspection requests yet"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </main>
    </div>
  );
}
