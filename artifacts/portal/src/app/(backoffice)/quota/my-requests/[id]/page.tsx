"use client";
import { useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import {
  Box,
  Card,
  CardContent,
  Typography,
  Chip,
  Stack,
  Button,
  CircularProgress,
  Alert,
  Divider,
  Avatar,
} from "@mui/material";
import {
  HomeOutlined,
  NavigateNext,
  ArrowBack,
  CheckCircle,
  Cancel,
  Replay,
  Send,
  Comment,
  ErrorOutline,
  CheckCircleOutlined,
  RadioButtonUnchecked,
  Pending,
  QrCode2,
  Payment,
  Refresh,
  AssignmentOutlined,
} from "@mui/icons-material";
import {
  getRequestDetail,
  createQuotaPaymentSession,
  getQuotaPayment,
} from "@/features/quotaRequests/api";
import type {
  ApprovalHistoryItem,
  MyRequest,
  ApprovalStatus,
  QuotaPaymentView,
} from "@/features/quotaRequests/types";

const WORKFLOW_STEPS = [
  {
    label: "ອະນຸມັດແຜນໂຄຕ້າ ແລະ ແຜນຈຳໜ່າຍ",
    actor: "ກົມທໍລະນີ ແລະ ແຮ່ທາດ",
  },
  {
    label: "ຊຳລະຄ່າແຜນໂຄຕ້າ ແລະ ແຜນຈຳໜ່າຍ",
    actor: "ກົມທໍລະນີ ແລະ ແຮ່ທາດ",
  },
  {
    label: "ລົງລາຍເຊັນ ແລະ ອອກໃບຢັ້ງຢືນແຜນປະຈຳປີ",
    actor: "API (MTS QR)",
  },
] as const;

const STATUS_CHIP: Record<
  ApprovalStatus,
  { label: string; color: "default" | "success" | "warning" | "error" | "info" }
> = {
  draft: { label: "Draft", color: "default" },
  pending_review: { label: "ລໍຖ້າທົບທວນ", color: "warning" },
  approved: { label: "ອະນຸມັດແລ້ວ", color: "success" },
  rejected: { label: "ປະຕິເສດ", color: "error" },
  revision_requested: { label: "ສົ່ງກັບແກ້ໄຂ", color: "info" },
};

function actionIcon(action: ApprovalHistoryItem["action"]) {
  const sx = { fontSize: 18 };
  switch (action) {
    case "submit":
      return <Send sx={{ ...sx, color: "#4f46e5" }} />;
    case "approve":
      return <CheckCircle sx={{ ...sx, color: "success.main" }} />;
    case "reject":
      return <Cancel sx={{ ...sx, color: "error.main" }} />;
    case "request_revision":
      return <Replay sx={{ ...sx, color: "info.main" }} />;
    default:
      return <Comment sx={{ ...sx, color: "text.secondary" }} />;
  }
}

const actionLabel = (a: ApprovalHistoryItem["action"]) =>
  a === "submit"
    ? "ສົ່ງຄຳຮ້ອງ"
    : a === "approve"
      ? "ອະນຸມັດ"
      : a === "reject"
        ? "ປະຕິເສດ"
        : a === "request_revision"
          ? "ສົ່ງກັບແກ້ໄຂ"
          : "ໝາຍເຫດ";

function fmtDate(v: string | null | undefined) {
  if (!v) return "—";
  try {
    return new Intl.DateTimeFormat("lo-LA", {
      dateStyle: "medium",
      timeZone: "Asia/Vientiane",
    }).format(new Date(v));
  } catch {
    return v;
  }
}

function fmtAmount(v: string | number | null | undefined) {
  if (v == null || v === "") return "—";
  const n = Number(v);
  return Number.isFinite(n) ? n.toLocaleString("en-US") : String(v);
}

function PaymentQrCard({
  data,
  recordType,
}: {
  data: MyRequest;
  recordType: "quota_plan" | "quota_sale";
}) {
  const [payment, setPayment] = useState<QuotaPaymentView | null>(null);
  const [loadingCreate, setLoadingCreate] = useState(false);
  const [loadingCheck, setLoadingCheck] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const loadPayment = useCallback(async () => {
    try {
      setLoadingCheck(true);
      const p = await getQuotaPayment(data.id, recordType);
      setPayment(p ?? null);
    } catch {
      // no payment yet — that's fine
    } finally {
      setLoadingCheck(false);
    }
  }, [data.id, recordType]);

  useEffect(() => {
    loadPayment();
  }, [loadPayment]);

  const handleGenerate = async () => {
    setErr(null);
    setLoadingCreate(true);
    try {
      const p = await createQuotaPaymentSession(data.id, recordType);
      setPayment(p);
    } catch (e: any) {
      setErr(e?.message || "ສ້າງ QR ບໍ່ສຳເລັດ");
    } finally {
      setLoadingCreate(false);
    }
  };

  const isPaid = payment?.status === "paid";
  const hasPending = payment && !isPaid;

  const qrImageUrl = payment?.qrPayload
    ? `https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(payment.qrPayload)}&size=180x180&ecc=M&margin=6`
    : null;

  return (
    <Box
      sx={{
        mt: 2,
        p: 2.5,
        borderRadius: 2,
        border: "1px solid",
        borderColor: isPaid ? "#bbf7d0" : hasPending ? "#fde68a" : "#e0e7ff",
        bgcolor: isPaid ? "#f0fdf4" : hasPending ? "#fffbeb" : "#f8faff",
      }}
    >
      <Stack direction="row" alignItems="center" spacing={1} mb={1.5}>
        <Payment sx={{ color: isPaid ? "success.main" : "#4f46e5", fontSize: 20 }} />
        <Typography fontWeight={700} fontSize={14}>
          ຊຳລະຄ່າທຳນຽມ
        </Typography>
        {payment && (
          <Chip
            label={
              isPaid
                ? "ຊຳລະແລ້ວ"
                : payment.status === "pending"
                  ? "ລໍຖ້າຊຳລະ"
                  : payment.status
            }
            size="small"
            color={isPaid ? "success" : "warning"}
            sx={{ height: 20, fontSize: 11 }}
          />
        )}
      </Stack>

      <Typography variant="body2" color="text.secondary" mb={2}>
        ຫຼັງຈາກອະນຸມັດ ບໍລິສັດຕ້ອງຊຳລະຄ່າທຳນຽມກ່ອນ. ລະບົບຈະອອກໃບຢັ້ງຢືນ
        ໃຫ້ຫຼັງຊຳລະສຳເລັດ.
      </Typography>

      {err && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {err}
        </Alert>
      )}

      {!payment && !loadingCheck && (
        <Button
          variant="contained"
          startIcon={
            loadingCreate ? (
              <CircularProgress size={16} color="inherit" />
            ) : (
              <QrCode2 />
            )
          }
          onClick={handleGenerate}
          disabled={loadingCreate}
          size="small"
          data-testid="btn-generate-qr"
        >
          {loadingCreate ? "ກຳລັງສ້າງ QR..." : "ສ້າງ QR ເພື່ອຊຳລະ"}
        </Button>
      )}

      {loadingCheck && (
        <Stack direction="row" spacing={1} alignItems="center">
          <CircularProgress size={16} />
          <Typography variant="caption" color="text.secondary">
            ກຳລັງໂຫຼດ...
          </Typography>
        </Stack>
      )}

      {payment && (
        <Box>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "auto 1fr" },
              gap: 2,
              alignItems: "start",
            }}
          >
            {qrImageUrl && !isPaid && (
              <Box
                sx={{
                  p: 1,
                  border: "1px solid #e2e8f0",
                  borderRadius: 2,
                  bgcolor: "white",
                  display: "inline-flex",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrImageUrl}
                  alt="Payment QR"
                  width={180}
                  height={180}
                  style={{ display: "block" }}
                />
              </Box>
            )}
            {isPaid && (
              <Box
                sx={{
                  width: 180,
                  height: 180,
                  borderRadius: 2,
                  bgcolor: "#f0fdf4",
                  border: "2px solid #bbf7d0",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexDirection: "column",
                  gap: 1,
                }}
              >
                <CheckCircle sx={{ fontSize: 48, color: "success.main" }} />
                <Typography
                  variant="caption"
                  fontWeight={700}
                  color="success.main"
                >
                  ຊຳລະສຳເລັດ
                </Typography>
              </Box>
            )}

            <Stack spacing={0.5}>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  ຍອດທີ່ຕ້ອງຊຳລະ
                </Typography>
                <Typography fontWeight={700} fontSize={18} color="primary.main">
                  {fmtAmount(payment.amount)} {payment.currency}
                </Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">
                  Reference
                </Typography>
                <Typography variant="body2" fontFamily="monospace" fontSize={11}>
                  {payment.id}
                </Typography>
              </Box>
              {payment.qrPayload && (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    QR Payload
                  </Typography>
                  <Typography variant="body2" fontFamily="monospace" fontSize={11}>
                    {payment.qrPayload}
                  </Typography>
                </Box>
              )}
              {payment.expiresAt && !isPaid && (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    ໝົດອາຍຸ
                  </Typography>
                  <Typography variant="body2">
                    {fmtDate(payment.expiresAt)}
                  </Typography>
                </Box>
              )}
              {isPaid && payment.paidAt && (
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    ຊຳລະເມື່ອ
                  </Typography>
                  <Typography variant="body2">{fmtDate(payment.paidAt)}</Typography>
                </Box>
              )}
            </Stack>
          </Box>

          <Stack direction="row" spacing={1} mt={2}>
            {!isPaid && (
              <Button
                variant="outlined"
                size="small"
                startIcon={
                  loadingCheck ? (
                    <CircularProgress size={14} />
                  ) : (
                    <Refresh />
                  )
                }
                onClick={loadPayment}
                disabled={loadingCheck}
              >
                ກວດສອບສະຖານະ
              </Button>
            )}
          </Stack>
        </Box>
      )}
    </Box>
  );
}

function WorkflowStepRow({
  index,
  step,
  status,
  historyItem,
  isLast,
  data,
  recordType,
}: {
  index: number;
  step: (typeof WORKFLOW_STEPS)[number];
  status: "done" | "active" | "waiting" | "error";
  historyItem?: ApprovalHistoryItem;
  isLast: boolean;
  data: MyRequest;
  recordType: "quota_plan" | "quota_sale";
}) {
  const statusMeta: Record<
    string,
    { label: string; color: string; bg: string; border: string }
  > = {
    done: {
      label: "ສຳເລັດ",
      color: "#15803d",
      bg: "#f0fdf4",
      border: "#bbf7d0",
    },
    active: {
      label: "ກຳລັງດຳເນີນ",
      color: "#1d4ed8",
      bg: "#eff6ff",
      border: "#bfdbfe",
    },
    waiting: { label: "ລໍຖ້າ", color: "#92400e", bg: "#fffbeb", border: "#fde68a" },
    error: { label: "ປະຕິເສດ", color: "#991b1b", bg: "#fef2f2", border: "#fecaca" },
  };
  const meta = statusMeta[status] ?? statusMeta.waiting;

  const circleContent = () => {
    if (status === "done")
      return <CheckCircleOutlined sx={{ fontSize: 20, color: "#15803d" }} />;
    if (status === "error")
      return <ErrorOutline sx={{ fontSize: 20, color: "#991b1b" }} />;
    if (status === "active")
      return <Pending sx={{ fontSize: 20, color: "#1d4ed8" }} />;
    return (
      <Typography fontWeight={700} fontSize={13} color="#92400e">
        {index + 1}
      </Typography>
    );
  };

  return (
    <Box sx={{ display: "flex", gap: 2 }}>
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
        <Box
          sx={{
            width: 36,
            height: 36,
            borderRadius: "50%",
            border: "2px solid",
            borderColor: meta.border,
            bgcolor: meta.bg,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          {circleContent()}
        </Box>
        {!isLast && (
          <Box
            sx={{
              width: 2,
              flex: 1,
              minHeight: 24,
              bgcolor: "#e2e8f0",
              mt: 0.5,
              mb: 0.5,
            }}
          />
        )}
      </Box>

      <Box sx={{ flex: 1, pb: isLast ? 0 : 2 }}>
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          mb={0.5}
          flexWrap="wrap"
        >
          <Typography fontWeight={700} fontSize={14}>
            ຂັ້ນຕອນ {index + 1}: {step.label}
          </Typography>
          <Chip
            label={meta.label}
            size="small"
            sx={{
              height: 20,
              fontSize: 11,
              bgcolor: meta.bg,
              color: meta.color,
              border: `1px solid ${meta.border}`,
            }}
          />
        </Stack>

        <Typography variant="caption" color="text.secondary">
          {step.actor}
        </Typography>

        {historyItem && (
          <Box
            sx={{
              mt: 1,
              p: 1.5,
              borderRadius: 1.5,
              bgcolor: "#f8faff",
              border: "1px solid #e2e8f0",
            }}
          >
            <Stack direction="row" justifyContent="space-between" flexWrap="wrap">
              <Typography variant="caption" fontWeight={600}>
                {actionLabel(historyItem.action)} ·{" "}
                {historyItem.actorName ?? historyItem.actorRole ?? "ລະບົບ"}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {fmtDate(historyItem.createdAt)}
              </Typography>
            </Stack>
            {historyItem.comment && (
              <Typography
                variant="caption"
                sx={{ display: "block", mt: 0.5, fontStyle: "italic", color: "#475569" }}
              >
                &ldquo;{historyItem.comment}&rdquo;
              </Typography>
            )}
          </Box>
        )}

        {/* Step 2: show QR payment card once the plan is approved */}
        {index === 1 && data.approvalStatus === "approved" && (
          <PaymentQrCard data={data} recordType={recordType} />
        )}
      </Box>
    </Box>
  );
}

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const id = Number(params?.id);
  const recordType =
    (search?.get("type") as "quota_plan" | "quota_sale") ?? "quota_plan";

  const [data, setData] = useState<MyRequest | null>(null);
  const [history, setHistory] = useState<ApprovalHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [concession, setConcession] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (!Number.isFinite(id)) {
      setError("ໝາຍເລກບໍ່ຖືກຕ້ອງ");
      setLoading(false);
      return;
    }
    getRequestDetail(id, recordType)
      .then((j) => {
        setData(j.data);
        setHistory(j.history ?? []);
        const concId = (j.data as any).concessionProjectId ?? (j.data as any).concession_project_id;
        if (concId) {
          fetch(`/api/concession-projects/${concId}`, { credentials: "include" })
            .then((r) => (r.ok ? r.json() : null))
            .then((json) => {
              if (json) setConcession(json?.data ?? json);
            })
            .catch(() => null);
        }
      })
      .catch((e) => setError(e?.message || "Failed to load"))
      .finally(() => setLoading(false));
  }, [id, recordType]);

  const chip = data ? STATUS_CHIP[data.approvalStatus] : null;

  const getStepStatus = (
    stepIdx: number,
  ): "done" | "active" | "waiting" | "error" => {
    const isApproved = data?.approvalStatus === "approved";
    const isRejected = data?.approvalStatus === "rejected";
    if (stepIdx === 0) {
      if (isApproved) return "done";
      if (isRejected) return "error";
      return "active";
    }
    if (stepIdx === 1) {
      if (!isApproved) return "waiting";
      return "active";
    }
    if (stepIdx === 2) {
      return "waiting";
    }
    return "waiting";
  };

  const stepHistoryItem = (stepIdx: number) =>
    history.find((h) => h.stepIndex === stepIdx);

  const fields: { label: string; value: string | undefined | null }[] = data
    ? [
        { label: "ໂຄງການ", value: (concession as any)?.companyName ?? (concession as any)?.nameLao ?? (concession as any)?.name ?? null },
        { label: "ປະເພດແຮ່ທາດ", value: data.mineralType },
        {
          label: "ພື້ນທີ່ສຳປະທານ",
          value:
            (data as any).concessionArea ??
            (data as any).concession_area ??
            null,
        },
        {
          label: "ເລກສັນຍາ",
          value:
            (data as any).agreementNo ?? (data as any).agreement_no ?? null,
        },
        {
          label: "ວັນທີສັນຍາ",
          value:
            (data as any).agreementDate ?? (data as any).agreement_date ?? null,
        },
        {
          label: "ເລກໃບຢັ້ງຢືນ",
          value: (data as any).certNo ?? (data as any).cert_no ?? null,
        },
        {
          label: "ວັນທີໃບຢັ້ງຢືນ",
          value:
            (data as any).certDate ?? (data as any).cert_date ?? null,
        },
        {
          label: "ຫົວໜ່ວຍ",
          value: data.unit,
        },
        {
          label: "ປະລິມານ",
          value:
            data.planAmount != null || data.qtyTotal != null
              ? `${fmtAmount(data.planAmount ?? data.qtyTotal)} ${data.unit ?? ""}`
              : null,
        },
      ].filter((f) => f.value != null && f.value !== "")
    : [];

  return (
    <section className="bg-[#f8faff] dark:bg-slate-800/50 min-h-screen">
      <div className="bg-[#F1F0FFFC] py-2">
        <div className="container max-w-screen-lg mx-auto px-4">
          <ul className="flex items-center gap-2 text-sm md:text-md">
            <li className="text-primary flex items-center gap-2">
              <HomeOutlined fontSize="small" /> ໜ້າຫຼັກ
            </li>
            <li>
              <NavigateNext fontSize="small" />
            </li>
            <li className="text-primary">ຄຳຮ້ອງຂອງຂ້ອຍ</li>
            <li>
              <NavigateNext fontSize="small" />
            </li>
            <li className="text-[#616161] dark:text-slate-300">#{id}</li>
          </ul>
        </div>
      </div>

      <div className="container max-w-screen-lg mx-auto px-4 py-6">
        <Button startIcon={<ArrowBack />} onClick={() => router.back()} sx={{ mb: 2 }}>
          ກັບຄືນ
        </Button>

        {loading && (
          <Box display="flex" justifyContent="center" py={6}>
            <CircularProgress />
          </Box>
        )}

        {error && <Alert severity="error">{error}</Alert>}

        {data && (
          <>
            {/* ── ພາກທີ 1: ລາຍລະອຽດໂຄງການ ──────────────────────────────── */}
            <Card sx={{ borderRadius: 3, mb: 3 }}>
              <CardContent>
                <Stack direction="row" alignItems="center" spacing={1} mb={2.5}>
                  <AssignmentOutlined sx={{ color: "primary.main" }} />
                  <Typography variant="h6" fontWeight={700}>
                    ພາກທີ 1: ລາຍລະອຽດໂຄງການ
                  </Typography>
                </Stack>

                {fields.length > 0 ? (
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: {
                        xs: "1fr",
                        sm: "1fr 1fr",
                        md: "repeat(3, 1fr)",
                      },
                      gap: 2,
                    }}
                  >
                    {fields.map((f) => (
                      <Box key={f.label}>
                        <Typography variant="caption" color="text.secondary">
                          {f.label}
                        </Typography>
                        <Typography fontWeight={600}>{f.value}</Typography>
                      </Box>
                    ))}
                  </Box>
                ) : (
                  <Typography color="text.secondary" variant="body2">
                    ບໍ່ມີຂໍ້ມູນໂຄງການ
                  </Typography>
                )}
              </CardContent>
            </Card>

            {/* ── ສະຫຼຸບຄຳຮ້ອງ ──────────────────────────────────────── */}
            <Card sx={{ borderRadius: 3, mb: 3 }}>
              <CardContent>
                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  mb={2}
                  flexWrap="wrap"
                  gap={1.5}
                >
                  <Stack>
                    <Typography variant="caption" color="text.secondary">
                      {recordType === "quota_plan" ? "ແຜນປະຈຳປີ" : "ແຜນຈຳໜ່າຍ"}{" "}
                      · #{data.id}
                    </Typography>
                    <Typography variant="h5" fontWeight={700}>
                      {data.mineralType ?? "—"} · {data.year}
                    </Typography>
                  </Stack>
                  {chip && (
                    <Chip
                      label={chip.label}
                      color={chip.color}
                      sx={{ fontSize: 13, height: 28 }}
                    />
                  )}
                </Stack>

                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: {
                      xs: "1fr",
                      sm: "1fr 1fr",
                      md: "repeat(3, 1fr)",
                    },
                    gap: 2,
                  }}
                >
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      ບໍລິສັດ
                    </Typography>
                    <Typography fontWeight={600}>{data.companyName ?? "—"}</Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      ປະລິມານ
                    </Typography>
                    <Typography fontWeight={600} color="primary.main">
                      {Number(data.planAmount ?? data.qtyTotal ?? 0).toLocaleString()}{" "}
                      {data.unit ?? ""}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary">
                      ສົ່ງເມື່ອ
                    </Typography>
                    <Typography fontWeight={600}>
                      {data.submittedAt ? new Date(data.submittedAt).toLocaleString() : "—"}
                    </Typography>
                  </Box>
                </Box>

                {data.note && (
                  <Box mt={2} p={2} sx={{ bgcolor: "#F8FAFF", borderRadius: 2 }}>
                    <Typography variant="caption" color="text.secondary">
                      ໝາຍເຫດ
                    </Typography>
                    <Typography>{data.note}</Typography>
                  </Box>
                )}

                {data.rejectionReason && (
                  <Alert severity="error" sx={{ mt: 2 }}>
                    <strong>ເຫດຜົນ:</strong> {data.rejectionReason}
                  </Alert>
                )}
              </CardContent>
            </Card>

            {/* ── ການຕິດຕາມ Workflow ─────────────────────────────── */}
            <Card sx={{ borderRadius: 3, mb: 3 }}>
              <CardContent>
                <Typography variant="h6" fontWeight={700} mb={3}>
                  ການຕິດຕາມ Workflow
                </Typography>

                <Stack spacing={0}>
                  {WORKFLOW_STEPS.map((step, idx) => (
                    <WorkflowStepRow
                      key={idx}
                      index={idx}
                      step={step}
                      status={getStepStatus(idx)}
                      historyItem={stepHistoryItem(idx)}
                      isLast={idx === WORKFLOW_STEPS.length - 1}
                      data={data}
                      recordType={recordType}
                    />
                  ))}
                </Stack>
              </CardContent>
            </Card>

            {/* ── ປະຫວັດການອະນຸມັດ ──────────────────────────────── */}
            <Card sx={{ borderRadius: 3 }}>
              <CardContent>
                <Typography variant="h6" fontWeight={700} mb={2}>
                  ປະຫວັດການອະນຸມັດ ({history.length})
                </Typography>
                <Stack spacing={1.5}>
                  {history.length === 0 && (
                    <Typography color="text.secondary" textAlign="center" py={4}>
                      ບໍ່ມີຂໍ້ມູນ
                    </Typography>
                  )}
                  {history.map((h, i) => (
                    <Box
                      key={h.id}
                      sx={{
                        display: "flex",
                        gap: 2,
                        p: 2,
                        borderRadius: 2,
                        border: "1px solid",
                        borderColor: "#E5E7EB",
                      }}
                    >
                      <Avatar
                        sx={{
                          width: 36,
                          height: 36,
                          bgcolor:
                            h.action === "approve"
                              ? "#E8F5E9"
                              : h.action === "reject"
                                ? "#FFEBEE"
                                : h.action === "submit"
                                  ? "#EEF2FF"
                                  : "#F3F4F6",
                        }}
                      >
                        {actionIcon(h.action)}
                      </Avatar>
                      <Box flex={1}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="center"
                          flexWrap="wrap"
                          gap={1}
                        >
                          <Typography fontWeight={600}>
                            {h.stepName ?? `ຂັ້ນຕອນ ${h.stepIndex + 1}`} ·{" "}
                            {actionLabel(h.action)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {new Date(h.createdAt).toLocaleString()}
                          </Typography>
                        </Stack>
                        <Typography variant="caption" color="text.secondary">
                          ໂດຍ: {h.actorName ?? h.actorRole ?? "ລະບົບ"}{" "}
                          {h.actorRole && (
                            <span style={{ color: "#94a3b8" }}>
                              ({h.actorRole})
                            </span>
                          )}
                        </Typography>
                        {h.comment && (
                          <Typography
                            variant="body2"
                            sx={{ mt: 1, fontStyle: "italic", color: "#475569" }}
                          >
                            &ldquo;{h.comment}&rdquo;
                          </Typography>
                        )}
                      </Box>
                      {i < history.length - 1 && <Divider />}
                    </Box>
                  ))}
                </Stack>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </section>
  );
}
