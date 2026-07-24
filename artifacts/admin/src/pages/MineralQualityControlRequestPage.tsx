/**
 * MineralQualityControlRequestPage
 * --------------------------------
 * Workflow detail for a single mineral quality-inspection request
 * (wf_mqc, AI-264/AI-265). Drives the 5-step lifecycle end-to-end against
 * the real backend (/api/mineral-quality-control/...):
 *
 *   1. ບໍລິສັດ ຂໍກວດຄຸນນະພາບ + ນັດໝາຍ           (created upstream from the sales plan)
 *   2. ກົມ ຕອບຮັບການນັດໝາຍ                       → confirm-appointment
 *   3. ກົມ ສົ່ງລາຍງານຄຸນນະພາບ + ອອກ QR ຊຳລະ      → quality-report
 *   4. ບໍລິສັດ ສະແກນ QR ຊຳລະ                     → poll payment + simulate-payment (dev mockup)
 *   5. ກົມ ອອກ ໜັງສືແຈ້ງຈຳໜ່າຍ + ລົງລາຍເຊັນ      → issue-document
 *
 * Actor-gated in production (company vs ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່); here every
 * current-step action is surfaced with a clear actor label so the flow is
 * drivable end-to-end for review/QA. Payment step 4 uses the dev
 * `simulate-payment` mockup — the production BCEL One / LAPNet gateway is a
 * DevOps follow-up and is intentionally not wired here.
 */
import { useMemo, useState } from "react";
import { useRoute, useLocation } from "wouter";
import {
  useQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  ArrowLeftIcon,
  CheckCircle2Icon,
  CircleIcon,
  ClockIcon,
  XCircleIcon,
  QrCodeIcon,
  FileCheck2Icon,
  BadgeCheckIcon,
  Loader2Icon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePickerField } from "@/components/DatePickerField";
import { RealQrCode } from "@/components/RealQrCode";
import {
  fetchRequest,
  fetchReferenceData,
  confirmAppointment,
  submitQualityReport,
  simulatePayment,
  issueDocument,
  type MqcRequest,
  type MqcReferenceData,
} from "@/lib/mineralQualityControlApi";

type Lang = "lo" | "en";
const t = (lo: string, en: string, isLo: boolean) => (isLo ? lo : en);

const inputCls =
  "w-full h-10 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] focus:ring-2 focus:ring-[#4f46e5]/15 transition-colors";
const labelCls =
  "text-[13px] font-medium text-[#334155] dark:text-[#cbd5e1] mb-1.5 block";

interface StepDef {
  n: number;
  lo: string;
  en: string;
  actorLo: string;
  actorEn: string;
}
const STEPS: StepDef[] = [
  { n: 1, lo: "ຂໍກວດຄຸນນະພາບ ແລະ ນັດໝາຍ", en: "Request & appointment", actorLo: "ບໍລິສັດ", actorEn: "Company" },
  { n: 2, lo: "ຕອບຮັບການນັດໝາຍ", en: "Confirm appointment", actorLo: "ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່", actorEn: "Dept. of Geology & Mines" },
  { n: 3, lo: "ລາຍງານຄຸນນະພາບ + ອອກ QR", en: "Quality report + QR", actorLo: "ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່", actorEn: "Dept. of Geology & Mines" },
  { n: 4, lo: "ສະແກນ QR ຊຳລະເງິນ", en: "Scan QR & pay", actorLo: "ບໍລິສັດ", actorEn: "Company" },
  { n: 5, lo: "ອອກໜັງສືແຈ້ງຈຳໜ່າຍ + ລົງລາຍເຊັນ", en: "Issue letter + sign", actorLo: "ກົມທໍລະນີສາດ ແລະ ບໍ່ແຮ່", actorEn: "Dept. of Geology & Mines" },
];

function StepRail({
  current,
  rejected,
  isLo,
}: {
  current: number;
  rejected: boolean;
  isLo: boolean;
}) {
  return (
    <ol className="flex flex-col sm:flex-row sm:items-stretch gap-2">
      {STEPS.map((s) => {
        const done = current > s.n || (current === 5 && s.n === 5);
        const active = current === s.n && !rejected;
        const isRejectedHere = rejected && s.n === 2;
        return (
          <li
            key={s.n}
            className={`flex-1 rounded-xl border px-3 py-2.5 ${
              isRejectedHere
                ? "border-[#fecaca] bg-[#fef2f2]"
                : done
                  ? "border-[#bbf7d0] bg-[#f0fdf4]"
                  : active
                    ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff]"
                    : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a]"
            }`}
          >
            <div className="flex items-center gap-2">
              {isRejectedHere ? (
                <XCircleIcon className="size-4 text-[#dc2626]" />
              ) : done ? (
                <CheckCircle2Icon className="size-4 text-[#16a34a]" />
              ) : active ? (
                <ClockIcon className="size-4 text-[#4f46e5]" />
              ) : (
                <CircleIcon className="size-4 text-[#94a3b8]" />
              )}
              <span className="text-[11px] font-semibold text-[#64748b]">
                {t("ຂັ້ນຕອນ", "Step", isLo)} {s.n}
              </span>
            </div>
            <div className="mt-1 text-[13px] font-medium text-[#1e293b] dark:text-white leading-snug">
              {isLo ? s.lo : s.en}
            </div>
            <div className="text-[11px] text-[#94a3b8] mt-0.5">
              {isLo ? s.actorLo : s.actorEn}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5">
      <span className="text-[13px] text-[#64748b] shrink-0">{label}</span>
      <span className="text-[13px] font-medium text-[#1e293b] dark:text-white text-right">
        {value || "—"}
      </span>
    </div>
  );
}

export function MineralQualityControlRequestPage() {
  const [, params] = useRoute<{ id: string }>(
    "/mineral-quality-control-request/:id",
  );
  const [, setLocation] = useLocation();
  const id = params?.id;
  const { language } = useLanguage();
  const isLo = language === "lo";
  const { toast } = useToast();
  const qc = useQueryClient();

  const {
    data: req,
    isLoading,
    error,
  } = useQuery<MqcRequest>({
    queryKey: ["mqc-request", id],
    queryFn: () => fetchRequest(id!),
    enabled: !!id,
    // Poll while the company is expected to pay so the UI reflects the
    // gateway/mockup callback without a manual refresh.
    refetchInterval: (q) => {
      const d = q.state.data as MqcRequest | undefined;
      const paying =
        d?.currentStep === 3 && (d?.payment?.status ?? "pending") === "pending";
      return paying ? 3000 : false;
    },
  });

  const { data: ref } = useQuery<MqcReferenceData>({
    queryKey: ["mqc-reference-data"],
    queryFn: fetchReferenceData,
    staleTime: 5 * 60 * 1000,
  });

  const labelOf = (
    list: MqcReferenceData[keyof MqcReferenceData] | undefined,
    value?: string | null,
  ) => {
    if (!value) return "";
    const hit = list?.find((o) => o.value === value);
    return hit ? (isLo ? hit.lo : hit.en) : value;
  };

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["mqc-request", id] });

  const onErr = (e: unknown) =>
    toast({
      title: t("ຜິດພາດ", "Error", isLo),
      description: String((e as Error)?.message ?? e),
      variant: "destructive",
    });

  // ── Step 2 — confirm appointment ──
  const [decision, setDecision] = useState<"confirm" | "reject">("confirm");
  const [apptDate, setApptDate] = useState("");
  const [apptTime, setApptTime] = useState("");
  const [reason, setReason] = useState("");
  const confirmMut = useMutation({
    mutationFn: () =>
      decision === "confirm"
        ? confirmAppointment(id!, {
            decision: "confirm",
            appointmentDate: apptDate || undefined,
            appointmentTime: apptTime || undefined,
          })
        : confirmAppointment(id!, { decision: "reject", reason }),
    onSuccess: () => {
      invalidate();
      toast({
        title:
          decision === "confirm"
            ? t("ຕອບຮັບການນັດໝາຍແລ້ວ", "Appointment confirmed", isLo)
            : t("ປະຕິເສດຄຳຂໍແລ້ວ", "Request rejected", isLo),
      });
    },
    onError: onErr,
  });

  // ── Step 3 — quality report ──
  const [grade, setGrade] = useState("");
  const [size, setSize] = useState("");
  const [moisture, setMoisture] = useState("");
  const [fee, setFee] = useState("");
  const reportMut = useMutation({
    mutationFn: () =>
      submitQualityReport(id!, {
        qualityGrade: grade,
        mineralSize: size,
        moisture: Number(moisture),
        feeAmount: fee ? Number(fee) : undefined,
      }),
    onSuccess: () => {
      invalidate();
      toast({
        title: t("ບັນທຶກລາຍງານ + ອອກ QR ແລ້ວ", "Report saved, QR issued", isLo),
      });
    },
    onError: onErr,
  });

  // ── Step 4 — simulate payment (dev mockup) ──
  const payMut = useMutation({
    mutationFn: () => simulatePayment(id!),
    onSuccess: () => {
      invalidate();
      toast({ title: t("ຊຳລະເງິນສຳເລັດ", "Payment completed", isLo) });
    },
    onError: onErr,
  });

  // ── Step 5 — issue document ──
  const issueMut = useMutation({
    mutationFn: () => issueDocument(id!),
    onSuccess: () => {
      invalidate();
      toast({
        title: t("ອອກໜັງສືແຈ້ງຈຳໜ່າຍແລ້ວ", "Declaration letter issued", isLo),
      });
    },
    onError: onErr,
  });

  const busy =
    confirmMut.isPending ||
    reportMut.isPending ||
    payMut.isPending ||
    issueMut.isPending;

  const step = req?.currentStep ?? 1;
  const rejected = req?.status === "rejected";

  return (
    <div className="min-h-screen bg-[#f8faff] dark:bg-[#0f111a] pb-16">
      <div className="sticky top-[64px] pt-[6px] z-[999] backdrop-blur-sm flex flex-col gap-1 pb-2 px-3 sm:px-6 w-full bg-[#f8faff]/90 dark:bg-[#0f111a]/90">
        <div className="flex items-center gap-2 sm:gap-3">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setLocation("/mineral-quality-control")}
            className="size-8 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#64748b] hover:text-[#4f46e5] hover:border-[#4f46e5]"
            data-testid="btn-back"
          >
            <ArrowLeftIcon className="size-5" />
          </Button>
          <h1 className="flex-1 min-w-0 font-semibold text-[#202020] dark:text-white text-base sm:text-[22px]">
            {t("ຄຳຂໍກວດຄຸນນະພາບແຮ່ທາດ", "Mineral Quality Inspection Request", isLo)}
            {req ? ` · #${req.id}` : ""}
          </h1>
        </div>
      </div>

      <div className="px-3 sm:px-6 max-w-[1000px] mx-auto flex flex-col gap-4 mt-2">
        {isLoading ? (
          <div className="flex items-center gap-2 text-[#64748b] py-16 justify-center">
            <Loader2Icon className="size-4 animate-spin" />
            {t("ກຳລັງໂຫລດ...", "Loading...", isLo)}
          </div>
        ) : error || !req ? (
          <div className="py-16 text-center text-[#dc2626]">
            {t("ບໍ່ພົບຄຳຂໍ", "Request not found", isLo)}
          </div>
        ) : (
          <>
            <StepRail current={step} rejected={rejected} isLo={isLo} />

            {rejected && (
              <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13px] text-[#b91c1c]">
                {t("ຄຳຂໍຖືກປະຕິເສດ", "Request was rejected", isLo)}
                {req.rejectionReason ? ` — ${req.rejectionReason}` : ""}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Request summary */}
              <section className="rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#161925] p-4 sm:p-5">
                <h2 className="text-sm font-semibold text-[#1e293b] dark:text-white mb-2">
                  {t("ຂໍ້ມູນຄຳຂໍ", "Request details", isLo)}
                </h2>
                <div className="divide-y divide-[#f1f5f9] dark:divide-[#232838]">
                  <InfoRow label={t("ບໍລິສັດ", "Company", isLo)} value={req.company || req.companyName} />
                  <InfoRow label={t("ງວດ", "Period", isLo)} value={req.period} />
                  <InfoRow label={t("ເສັ້ນທາງ", "Route", isLo)} value={labelOf(ref?.routes, req.route)} />
                  <InfoRow label={t("ຂົນສົ່ງດ້ວຍ", "Vehicle", isLo)} value={labelOf(ref?.vehicles, req.vehicle)} />
                  <InfoRow label={t("ດ່ານສົ່ງອອກ", "Border gate", isLo)} value={labelOf(ref?.borderGates, req.borderGate)} />
                  <InfoRow label={t("ຜ່ານ", "Transit", isLo)} value={labelOf(ref?.transitCountries, req.transitCountry)} />
                  <InfoRow label={t("ປາຍທາງ", "Destination", isLo)} value={labelOf(ref?.destinationCountries, req.destinationCountry)} />
                  <InfoRow label={t("ບໍລິສັດຮັບຊື້", "Buyer", isLo)} value={labelOf(ref?.buyers, req.buyer)} />
                  <InfoRow label={t("ລາຄາໜ້າບໍ", "Pit-head price", isLo)} value={req.pitPrice ? `${req.pitPrice} ${req.currency || "USD"}` : ""} />
                  <InfoRow label={t("ນັດໝາຍ", "Appointment", isLo)} value={[req.appointmentDate, req.appointmentTime].filter(Boolean).join(" ")} />
                  <InfoRow
                    label={t("ສັນຍາຊື້-ຂາຍ", "Contracts", isLo)}
                    value={
                      req.attachments?.length
                        ? req.attachments.map((a, i) => (
                            <a
                              key={a.id ?? i}
                              href={a.fileUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#4f46e5] hover:underline block"
                            >
                              {a.fileName || `#${i + 1}`}
                            </a>
                          ))
                        : ""
                    }
                  />
                </div>
              </section>

              {/* Current action */}
              <section className="rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#161925] p-4 sm:p-5">
                <div className="flex items-center gap-2 mb-3">
                  <h2 className="text-sm font-semibold text-[#1e293b] dark:text-white">
                    {t("ຂັ້ນຕອນປັດຈຸບັນ", "Current action", isLo)}
                  </h2>
                  {!rejected && step <= 5 && (
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#4f46e5] font-medium">
                      {isLo ? STEPS[Math.min(step, 5) - 1].actorLo : STEPS[Math.min(step, 5) - 1].actorEn}
                    </span>
                  )}
                </div>

                {rejected ? (
                  <p className="text-[13px] text-[#64748b]">
                    {t("ບໍ່ມີຂັ້ນຕອນຕໍ່ໄປ", "No further action.", isLo)}
                  </p>
                ) : step === 1 ? (
                  // Step 2 action: department confirms/rejects the appointment
                  <div className="space-y-3">
                    <div>
                      <label className={labelCls}>{t("ການຕັດສິນ", "Decision", isLo)}</label>
                      <Select value={decision} onValueChange={(v) => setDecision(v as "confirm" | "reject")}>
                        <SelectTrigger className={inputCls}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="confirm">{t("ຕອບຮັບການນັດໝາຍ", "Confirm appointment", isLo)}</SelectItem>
                          <SelectItem value="reject">{t("ປະຕິເສດ", "Reject", isLo)}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    {decision === "confirm" ? (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className={labelCls}>{t("ວັນທີ (ປັບໄດ້)", "Date (optional)", isLo)}</label>
                          <DatePickerField value={apptDate} onChange={setApptDate} placeholder={req.appointmentDate || "dd/mm/yyyy"} />
                        </div>
                        <div>
                          <label className={labelCls}>{t("ເວລາ", "Time", isLo)}</label>
                          <input type="time" value={apptTime} onChange={(e) => setApptTime(e.target.value)} className={inputCls} />
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className={labelCls}>{t("ເຫດຜົນ", "Reason", isLo)}</label>
                        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} className={`${inputCls} h-auto py-2`} />
                      </div>
                    )}
                    <Button
                      onClick={() => confirmMut.mutate()}
                      disabled={busy || (decision === "reject" && !reason.trim())}
                      className="w-full h-10 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white"
                    >
                      {confirmMut.isPending ? <Loader2Icon className="size-4 animate-spin" /> : t("ຢືນຢັນ", "Submit", isLo)}
                    </Button>
                  </div>
                ) : step === 2 ? (
                  // Step 3 action: department files the quality report
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className={labelCls}>{t("ຄຸນນະພາບແຮ່ທາດ", "Quality grade", isLo)}</label>
                        <input value={grade} onChange={(e) => setGrade(e.target.value)} placeholder="99.8%" className={inputCls} />
                      </div>
                      <div>
                        <label className={labelCls}>{t("ຂະໜາດແຮ່ທາດ", "Mineral size", isLo)}</label>
                        <input value={size} onChange={(e) => setSize(e.target.value)} placeholder="0-50mm" className={inputCls} />
                      </div>
                      <div>
                        <label className={labelCls}>{t("ຄວາມຊຸ່ມ (%)", "Moisture (%)", isLo)}</label>
                        <input type="number" step="0.1" value={moisture} onChange={(e) => setMoisture(e.target.value)} placeholder="8.5" className={inputCls} />
                      </div>
                      <div>
                        <label className={labelCls}>{t("ຄ່າກວດ (USD)", "Fee (USD)", isLo)}</label>
                        <input type="number" step="0.01" value={fee} onChange={(e) => setFee(e.target.value)} placeholder={t("ຄ່າເລີ່ມຕົ້ນ", "default", isLo)} className={inputCls} />
                      </div>
                    </div>
                    <Button
                      onClick={() => reportMut.mutate()}
                      disabled={busy || !grade.trim() || !size.trim() || !moisture}
                      className="w-full h-10 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white gap-2"
                    >
                      {reportMut.isPending ? <Loader2Icon className="size-4 animate-spin" /> : <QrCodeIcon className="size-4" />}
                      {t("ສົ່ງລາຍງານ + ອອກ QR", "Submit report + issue QR", isLo)}
                    </Button>
                  </div>
                ) : step === 3 ? (
                  // Step 4 action: company scans QR & pays (dev simulate)
                  <div className="space-y-3">
                    {req.payment?.qrPayload ? (
                      <div className="flex flex-col items-center gap-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] p-4">
                        <RealQrCode value={req.payment.qrPayload} size={168} />
                        <div className="text-center">
                          <div className="text-[15px] font-semibold text-[#1e293b] dark:text-white">
                            {req.payment.amount} {req.payment.currency}
                          </div>
                          <div className="text-[11px] text-[#94a3b8]">{req.payment.reference}</div>
                          <div className="text-[11px] mt-1 inline-flex items-center gap-1 text-[#d97706]">
                            <ClockIcon className="size-3" />
                            {t("ລໍຖ້າຊຳລະ", "Awaiting payment", isLo)}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[13px] text-[#64748b]">{t("ຍັງບໍ່ມີ QR", "No QR yet", isLo)}</p>
                    )}
                    <Button
                      onClick={() => payMut.mutate()}
                      disabled={busy}
                      className="w-full h-10 rounded-lg bg-[#059669] hover:bg-[#047857] text-white gap-2"
                    >
                      {payMut.isPending ? <Loader2Icon className="size-4 animate-spin" /> : <BadgeCheckIcon className="size-4" />}
                      {t("ຈຳລອງຈ່າຍເງິນ (dev)", "Simulate payment (dev)", isLo)}
                    </Button>
                    <p className="text-[11px] text-[#94a3b8] text-center">
                      {t(
                        "ຕົວຈິງໃຊ້ BCEL One / LAPNet — ຮໍ DevOps ຕັ້ງຄ່າ",
                        "Production uses BCEL One / LAPNet — pending DevOps",
                        isLo,
                      )}
                    </p>
                  </div>
                ) : step === 4 ? (
                  // Step 5 action: department issues the signed letter
                  <div className="space-y-3">
                    <div className="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3 text-[13px] text-[#15803d] flex items-center gap-2">
                      <CheckCircle2Icon className="size-4" />
                      {t("ຊຳລະເງິນແລ້ວ — ພ້ອມອອກເອກະສານ", "Paid — ready to issue", isLo)}
                    </div>
                    <Button
                      onClick={() => issueMut.mutate()}
                      disabled={busy}
                      className="w-full h-10 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white gap-2"
                    >
                      {issueMut.isPending ? <Loader2Icon className="size-4 animate-spin" /> : <FileCheck2Icon className="size-4" />}
                      {t("ອອກໜັງສືແຈ້ງຈຳໜ່າຍ + ລົງລາຍເຊັນ", "Issue letter + sign", isLo)}
                    </Button>
                  </div>
                ) : (
                  // Step 5 done — issued
                  <div className="space-y-3">
                    <div className="rounded-xl border border-[#bbf7d0] bg-[#f0fdf4] px-4 py-3">
                      <div className="flex items-center gap-2 text-[13px] font-semibold text-[#15803d]">
                        <BadgeCheckIcon className="size-4" />
                        {t("ອອກ ໜັງສືແຈ້ງຈຳໜ່າຍ ແລ້ວ", "Declaration letter issued", isLo)}
                      </div>
                      <div className="mt-2 divide-y divide-[#dcfce7]">
                        <InfoRow label={t("ເລກທີ", "Letter no.", isLo)} value={req.declarationLetterNo} />
                        <InfoRow label={t("ຜູ້ເຊັນ", "Signed by", isLo)} value={req.signerName} />
                        <InfoRow label={t("ວັນທີເຊັນ", "Signed at", isLo)} value={req.signedAt} />
                      </div>
                    </div>
                    {req.signedDocumentUrl && (
                      <Button
                        onClick={() => setLocation(req.signedDocumentUrl!)}
                        className="w-full h-10 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white gap-2"
                      >
                        <FileCheck2Icon className="size-4" />
                        {t("ເປີດ ໜັງສືແຈ້ງຈຳໜ່າຍ", "Open declaration letter", isLo)}
                      </Button>
                    )}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default MineralQualityControlRequestPage;
