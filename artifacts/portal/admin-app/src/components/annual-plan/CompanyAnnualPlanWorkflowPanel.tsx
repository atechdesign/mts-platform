import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BadgeCheckIcon,
  CalendarDaysIcon,
  FileCheck2Icon,
  Loader2Icon,
  PlusIcon,
  RefreshCwIcon,
} from "lucide-react";
import { Button } from "@admin/components/ui/button";
import { Card } from "@admin/components/ui/card";
import { Input } from "@admin/components/ui/input";
import { useToast } from "@admin/hooks/use-toast";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { useLanguage } from "@admin/lib/useLanguage";
import {
  apiJson,
  approvalClass,
  approvalLabel,
  fetchApprovedConcessions,
  firstMineral,
  formatDate,
  toDisplayNumber,
  unwrapArray,
} from "@admin/lib/companyCompliance";
import { WorkflowPaymentStepCard } from "@admin/components/workflow/WorkflowPaymentStepCard";

type AnnualPlanApplication = {
  id: string;
  concessionProjectId?: number | null;
  concession_project_id?: number | null;
  planYear?: number | null;
  plan_year?: number | null;
  reviewStatus?: string | null;
  review_status?: string | null;
  currentPaymentOrderId?: string | null;
  current_payment_order_id?: string | null;
  currentCertificateId?: string | null;
  current_certificate_id?: string | null;
  submittedAt?: string | null;
  submitted_at?: string | null;
  updatedAt?: string | null;
  updated_at?: string | null;
  lockVersion?: number | null;
  lock_version?: number | null;
};

type PaymentView = {
  id?: string;
  paymentOrderId?: string;
  payment_order_id?: string;
  status?: string | null;
  amount?: string | number | null;
  currency?: string | null;
  qrPayload?: string | null;
  qr_payload?: string | null;
  paidAt?: string | null;
  paid_at?: string | null;
};

type FormState = {
  concessionProjectId: string;
  planYear: string;
  mineral: string;
  unit: string;
  periodId: string;
  requestedQuantity: string;
};

const annualPlanQueryKey = ["/api/annual-plan-applications/me", "portal-company"];

function normalizeStatus(row: AnnualPlanApplication): string {
  return String(row.reviewStatus ?? row.review_status ?? "draft");
}

function paymentOrderId(payment: PaymentView | null | undefined): string | null {
  const id = payment?.paymentOrderId ?? payment?.payment_order_id ?? payment?.id;
  return id ? String(id) : null;
}

async function fetchAnnualPlans(): Promise<AnnualPlanApplication[]> {
  const payload = await apiJson<unknown>("/api/annual-plan-applications/me?pageSize=20");
  return unwrapArray<AnnualPlanApplication>(payload);
}

async function fetchAnnualPayment(applicationId: string): Promise<PaymentView | null> {
  try {
    const payload = await apiJson<unknown>(
      `/api/annual-plan-applications/${encodeURIComponent(applicationId)}/payment`,
    );
    return (payload as { data?: PaymentView })?.data ?? (payload as PaymentView);
  } catch {
    return null;
  }
}

function makeCurrentYear(): string {
  return String(new Date().getFullYear());
}

function PaymentActions({ application }: { application: AnnualPlanApplication }) {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "lo";
  const label = (lo: string, en: string) => (lang === "lo" ? lo : en);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const applicationId = String(application.id);
  const paymentQ = useQuery({
    queryKey: ["/api/annual-plan-applications/payment", applicationId],
    queryFn: () => fetchAnnualPayment(applicationId),
    enabled: normalizeStatus(application) === "approved" || Boolean(application.currentPaymentOrderId ?? application.current_payment_order_id),
    staleTime: 15_000,
  });
  const payment = paymentQ.data ?? null;
  const orderId = paymentOrderId(payment);
  const status = String(payment?.status ?? (orderId ? "pending" : "not_created"));

  const createSession = useMutation({
    mutationFn: () =>
      apiJson(`/api/annual-plan-applications/${encodeURIComponent(applicationId)}/payment-session`, {
        method: "POST",
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: annualPlanQueryKey });
      await queryClient.invalidateQueries({
        queryKey: ["/api/annual-plan-applications/payment", applicationId],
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
      apiJson(`/api/dev/payment-orders/${encodeURIComponent(String(orderId))}/confirm`, {
        method: "POST",
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: annualPlanQueryKey });
      await queryClient.invalidateQueries({
        queryKey: ["/api/annual-plan-applications/payment", applicationId],
      });
    },
    onError: (err) =>
      toast({
        title: label("ຢືນຢັນການຊຳລະບໍ່ສຳເລັດ", "Payment confirmation failed"),
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      }),
  });

  if (normalizeStatus(application) !== "approved") {
    return <span className="text-xs text-[#94a3b8]">—</span>;
  }

  return (
    <WorkflowPaymentStepCard
      title="Annual Plan fee"
      providerLabel={label("Payment API", "Payment API")}
      providerBadge="DEV"
      status={paymentQ.isLoading ? "loading" : status}
      amount={payment?.amount ?? null}
      currency={payment?.currency ?? "LAK"}
      reference={orderId}
      paidAt={payment?.paidAt ?? payment?.paid_at ?? null}
      qrValue={String(orderId || applicationId)}
      language={lang}
      description={label(
        "ສ້າງ QR / payment session ສຳລັບຄ່າແຜນປະຈຳປີ; ຫຼັງຈາກຈຳລອງຊຳລະແລ້ວ ລະບົບຈະອອກໃບຢັ້ງຢືນອັດຕະໂນມັດ",
        "Generate a QR / payment session for the annual-plan fee; after simulated payment the system can issue the certificate automatically.",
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
            queryKey: ["/api/annual-plan-applications/payment", applicationId],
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

export function CompanyAnnualPlanWorkflowPanel() {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "lo";
  const label = (lo: string, en: string) => (lang === "lo" ? lo : en);
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const myCompany = useMyCompany();
  const [form, setForm] = useState<FormState>({
    concessionProjectId: "",
    planYear: makeCurrentYear(),
    mineral: "",
    unit: "ton",
    periodId: "Q1",
    requestedQuantity: "",
  });

  const plansQ = useQuery({
    queryKey: annualPlanQueryKey,
    queryFn: fetchAnnualPlans,
    staleTime: 20_000,
  });
  const concessionsQ = useQuery({
    queryKey: ["/api/concession-projects", "annual-plan-v2", myCompany.companyId],
    queryFn: () => fetchApprovedConcessions(myCompany.companyId),
    enabled: !myCompany.isLoading,
    staleTime: 60_000,
  });

  const concessions = concessionsQ.data ?? [];
  const selectedConcession = concessions.find((row) => String(row.id) === form.concessionProjectId);
  const mineralOptions = selectedConcession?.minerals?.length ? selectedConcession.minerals : [];
  const applications = plansQ.data ?? [];
  const latest = applications[0] ?? null;
  const approvedCount = applications.filter((row) => normalizeStatus(row) === "approved").length;
  const pendingCount = applications.filter((row) => normalizeStatus(row) === "pending_review").length;
  const hasCertificate = applications.some((row) => Boolean(row.currentCertificateId ?? row.current_certificate_id));

  const stats = useMemo(
    () => [
      { icon: CalendarDaysIcon, label: label("ແຜນທັງໝົດ", "Applications"), value: toDisplayNumber(applications.length) },
      { icon: BadgeCheckIcon, label: label("ອະນຸມັດ", "Approved"), value: toDisplayNumber(approvedCount) },
      { icon: RefreshCwIcon, label: label("ລໍຖ້າ", "Pending"), value: toDisplayNumber(pendingCount) },
      { icon: FileCheck2Icon, label: label("ໃບຢັ້ງຢືນ", "Certificates"), value: hasCertificate ? "1+" : "0" },
    ],
    [applications.length, approvedCount, hasCertificate, label, pendingCount],
  );

  const createPlan = useMutation({
    mutationFn: () => {
      const concessionProjectId = Number(form.concessionProjectId);
      const planYear = Number(form.planYear);
      const requestedQuantity = Number(form.requestedQuantity);
      if (!Number.isFinite(concessionProjectId) || concessionProjectId <= 0) {
        throw new Error(label("ກະລຸນາເລືອກສຳປະທານ", "Select a concession project"));
      }
      if (!form.mineral.trim() || !Number.isFinite(requestedQuantity) || requestedQuantity <= 0) {
        throw new Error(label("ລະບຸແຮ່ ແລະ ປະລິມານ", "Enter mineral and quantity"));
      }
      return apiJson("/api/annual-plan-applications", {
        method: "POST",
        json: {
          intent: "submit",
          concessionProjectId,
          planYear,
          fullPlan: {
            portal: "company",
            salesPlan: [
              {
                mineral: form.mineral,
                unit: form.unit,
                periodId: form.periodId,
                requestedQuantity,
              },
            ],
          },
          allocations: [
            {
              mineral: form.mineral,
              unit: form.unit,
              periodId: form.periodId,
              requestedQuantity,
            },
          ],
        },
      });
    },
    onSuccess: async () => {
      setForm((prev) => ({ ...prev, requestedQuantity: "" }));
      await queryClient.invalidateQueries({ queryKey: annualPlanQueryKey });
      toast({ title: label("ສົ່ງແຜນປະຈຳປີແລ້ວ", "Annual plan submitted") });
    },
    onError: (err) =>
      toast({
        title: label("ສົ່ງແຜນບໍ່ສຳເລັດ", "Annual plan failed"),
        description: err instanceof Error ? err.message : "Unknown error",
        variant: "destructive",
      }),
  });

  return (
    <Card className="border border-[#dbe4f0] bg-white p-4 dark:border-[#334155] dark:bg-[#1a1d2e]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#4f46e5]">
            {label("Flow 01", "Flow 01")}
          </p>
          <h2 className="mt-1 text-lg font-bold text-[#1e293b] dark:text-white">
            {label("ແຜນຜະລິດປະຈຳປີ", "Annual production plan")}
          </h2>
          <p className="mt-1 text-sm text-[#64748b] dark:text-[#94a3b8]">
            {myCompany.companyName || label("ບໍລິສັດຂອງທ່ານ", "Your company")}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="gap-2"
          onClick={() => queryClient.invalidateQueries({ queryKey: annualPlanQueryKey })}
        >
          <RefreshCwIcon className="h-4 w-4" />
          {label("ໂຫຼດໃໝ່", "Refresh")}
        </Button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-4">
        {stats.map((item) => (
          <div key={item.label} className="rounded-md border border-[#e2e8f0] px-3 py-2 dark:border-[#334155]">
            <div className="flex items-center gap-2 text-xs text-[#64748b] dark:text-[#94a3b8]">
              <item.icon className="h-4 w-4 text-[#4f46e5]" />
              {item.label}
            </div>
            <p className="mt-1 text-xl font-bold text-[#1e293b] dark:text-white">{item.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.8fr)]">
        <div className="overflow-x-auto rounded-md border border-[#e2e8f0] dark:border-[#334155]">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-[#f8faff] text-left text-xs uppercase text-[#64748b] dark:bg-[#12141f] dark:text-[#94a3b8]">
              <tr>
                <th className="px-3 py-2">{label("ປີ", "Year")}</th>
                <th className="px-3 py-2">{label("ສະຖານະ", "Status")}</th>
                <th className="px-3 py-2">{label("ຊຳລະ", "Payment")}</th>
                <th className="px-3 py-2">{label("ໃບຢັ້ງຢືນ", "Certificate")}</th>
                <th className="px-3 py-2">{label("ອັບເດດ", "Updated")}</th>
              </tr>
            </thead>
            <tbody>
              {applications.map((row) => {
                const status = normalizeStatus(row);
                const certId = row.currentCertificateId ?? row.current_certificate_id;
                return (
                  <tr key={row.id} className="border-t border-[#eef2f7] dark:border-[#263044]">
                    <td className="px-3 py-3 font-medium text-[#1e293b] dark:text-white">
                      {row.planYear ?? row.plan_year ?? "—"}
                    </td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs ${approvalClass(status)}`}>
                        {approvalLabel(status, lang)}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <PaymentActions application={row} />
                    </td>
                    <td className="px-3 py-3 text-xs text-[#475569] dark:text-[#cbd5e1]">
                      {certId ? String(certId) : "—"}
                    </td>
                    <td className="px-3 py-3 text-xs text-[#64748b]">
                      {formatDate(row.updatedAt ?? row.updated_at ?? row.submittedAt ?? row.submitted_at)}
                    </td>
                  </tr>
                );
              })}
              {applications.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-[#64748b]">
                    {plansQ.isLoading ? label("ກຳລັງໂຫຼດ...", "Loading...") : label("ຍັງບໍ່ມີແຜນ", "No annual plan yet")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="rounded-md border border-[#e2e8f0] p-3 dark:border-[#334155]">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm sm:col-span-2">
              <span className="text-[#64748b] dark:text-[#94a3b8]">{label("ໂຄງການສຳປະທານ", "Concession project")}</span>
              <select
                value={form.concessionProjectId}
                onChange={(event) => {
                  const concession = concessions.find((row) => String(row.id) === event.target.value);
                  setForm((prev) => ({
                    ...prev,
                    concessionProjectId: event.target.value,
                    mineral: firstMineral(concession),
                  }));
                }}
                className="h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-sm text-[#1e293b] dark:border-[#334155] dark:bg-[#12141f] dark:text-white"
              >
                <option value="">{label("ເລືອກສຳປະທານ", "Select concession")}</option>
                {concessions.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[#64748b] dark:text-[#94a3b8]">{label("ປີ", "Year")}</span>
              <Input
                value={form.planYear}
                onChange={(event) => setForm((prev) => ({ ...prev, planYear: event.target.value }))}
                inputMode="numeric"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[#64748b] dark:text-[#94a3b8]">{label("ງວດ", "Period")}</span>
              <select
                value={form.periodId}
                onChange={(event) => setForm((prev) => ({ ...prev, periodId: event.target.value }))}
                className="h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-sm text-[#1e293b] dark:border-[#334155] dark:bg-[#12141f] dark:text-white"
              >
                {["Q1", "Q2", "Q3", "Q4", "YEAR"].map((period) => (
                  <option key={period} value={period}>
                    {period}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[#64748b] dark:text-[#94a3b8]">{label("ຊະນິດແຮ່", "Mineral")}</span>
              <select
                value={form.mineral}
                onChange={(event) => setForm((prev) => ({ ...prev, mineral: event.target.value }))}
                className="h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-sm text-[#1e293b] dark:border-[#334155] dark:bg-[#12141f] dark:text-white"
              >
                <option value="">{label("ເລືອກແຮ່", "Select mineral")}</option>
                {mineralOptions.map((mineral) => (
                  <option key={mineral} value={mineral}>
                    {mineral}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[#64748b] dark:text-[#94a3b8]">{label("ປະລິມານ", "Quantity")}</span>
              <Input
                value={form.requestedQuantity}
                onChange={(event) => setForm((prev) => ({ ...prev, requestedQuantity: event.target.value }))}
                inputMode="decimal"
              />
            </label>
          </div>
          <div className="mt-3 flex justify-end">
            <Button
              type="button"
              className="gap-2"
              disabled={createPlan.isPending || concessionsQ.isLoading}
              onClick={() => createPlan.mutate()}
            >
              {createPlan.isPending ? <Loader2Icon className="h-4 w-4 animate-spin" /> : <PlusIcon className="h-4 w-4" />}
              {label("ສົ່ງແຜນ", "Submit plan")}
            </Button>
          </div>
          {latest && (
            <p className="mt-3 text-xs text-[#64748b] dark:text-[#94a3b8]">
              {label("ລ່າສຸດ", "Latest")}: {latest.id}
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}
