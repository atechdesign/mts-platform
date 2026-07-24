"use client";
import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import Link from "next/link";
import {
  Box,
  Card,
  CardContent,
  Typography,
  Chip,
  Stack,
  Button,
  CircularProgress,
  Stepper,
  Step,
  StepLabel,
  Alert,
} from "@mui/material";
import {
  HomeOutlined,
  NavigateNext,
  AddCircleOutline,
  AssignmentOutlined,
  TrendingUpOutlined,
  CheckCircle,
  Cancel,
  HourglassEmpty,
  Replay,
  ErrorOutline,
} from "@mui/icons-material";
import { listMyRequests } from "@/features/quotaRequests/api";
import type { MyRequest, ApprovalStatus } from "@/features/quotaRequests/types";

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

const STATUS_ICON: Record<ApprovalStatus, ReactElement> = {
  draft: <HourglassEmpty fontSize="small" />,
  pending_review: <HourglassEmpty fontSize="small" />,
  approved: <CheckCircle fontSize="small" />,
  rejected: <Cancel fontSize="small" />,
  revision_requested: <Replay fontSize="small" />,
};

// Business-process workflow steps shown in the card stepper.
const STEP_NAMES = [
  "ອະນຸມັດແຜນໂຄຕ້າ ແລະ ແຜນຈຳໜ່າຍ",
  "ຊຳລະຄ່າແຜນໂຄຕ້າ ແລະ ແຜນຈຳໜ່າຍ",
  "ອອກໃບຢັ້ງຢືນແຜນໂຄຕ້າ ແລະ ແຜນຈຳໜ່າຍ",
] as const;
const TOTAL_STEPS = STEP_NAMES.length;

export default function MyRequestsPage() {
  const [rows, setRows] = useState<MyRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listMyRequests()
      .then((r) => setRows(r))
      .catch((e) => setError(e?.message || "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="bg-[#f8faff] dark:bg-slate-800/50 min-h-screen">
      <div className="bg-[#F1F0FFFC] py-2">
        <div className="container max-w-screen-xl mx-auto px-4">
          <ul className="flex items-center gap-2 text-sm md:text-md">
            <li className="text-primary flex items-center gap-2">
              <HomeOutlined fontSize="small" /> ໜ້າຫຼັກ
            </li>
            <li><NavigateNext fontSize="small" /></li>
            <li className="text-[#616161] dark:text-slate-300">ຄຳຮ້ອງຂອງຂ້ອຍ</li>
          </ul>
        </div>
      </div>

      <div className="container max-w-screen-xl mx-auto px-4 py-6">
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          mb={3}
          flexWrap="wrap"
          gap={2}
        >
          <Typography variant="h5" fontWeight={700}>
            ຄຳຮ້ອງຂອງຂ້ອຍ
          </Typography>
          <Stack direction="row" spacing={1.5}>
            <Link href="/quota/request?type=annual" passHref legacyBehavior>
              <Button
                component="a"
                variant="contained"
                startIcon={<AddCircleOutline />}
              >
                ຂໍແຜນປະຈຳປີ
              </Button>
            </Link>
            <Link href="/quota/request?type=sales" passHref legacyBehavior>
              <Button
                component="a"
                variant="outlined"
                color="success"
                startIcon={<AddCircleOutline />}
              >
                ຂໍແຜນຈຳໜ່າຍ
              </Button>
            </Link>
          </Stack>
        </Stack>

        {loading && (
          <Box display="flex" justifyContent="center" py={6}>
            <CircularProgress />
          </Box>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 3 }}>
            {error}
          </Alert>
        )}

        {!loading && !error && rows.length === 0 && (
          <Card sx={{ borderRadius: 3, p: 4, textAlign: "center" }}>
            <Typography color="text.secondary">
              ຍັງບໍ່ມີຄຳຮ້ອງ — ກົດປຸ່ມຂ້າງເທິງເພື່ອສ້າງຄຳຮ້ອງໃໝ່
            </Typography>
          </Card>
        )}

        <Stack spacing={2}>
          {rows.map((r) => {
            const chip = STATUS_CHIP[r.approvalStatus] ?? STATUS_CHIP.draft;
            return (
              <Card
                key={`${r._recordType}-${r.id}`}
                sx={{
                  borderRadius: 3,
                  borderLeft: `4px solid`,
                  borderLeftColor:
                    r.approvalStatus === "approved"
                      ? "success.main"
                      : r.approvalStatus === "rejected"
                        ? "error.main"
                        : r.approvalStatus === "revision_requested"
                          ? "info.main"
                          : "warning.main",
                }}
              >
                <CardContent>
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="flex-start"
                    flexWrap="wrap"
                    gap={2}
                  >
                    <Box>
                      <Stack
                        direction="row"
                        alignItems="center"
                        spacing={1}
                        mb={1}
                      >
                        {r._recordType === "quota_plan" ? (
                          <AssignmentOutlined
                            sx={{ color: "primary.main", fontSize: 20 }}
                          />
                        ) : (
                          <TrendingUpOutlined
                            sx={{ color: "success.main", fontSize: 20 }}
                          />
                        )}
                        <Typography variant="body2" color="text.secondary">
                          {r._recordType === "quota_plan"
                            ? "ແຜນປະຈຳປີ"
                            : "ແຜນຈຳໜ່າຍ"}
                        </Typography>
                        <Chip
                          size="small"
                          icon={STATUS_ICON[r.approvalStatus]}
                          label={chip.label}
                          color={chip.color}
                        />
                      </Stack>
                      <Typography variant="h6" fontWeight={700}>
                        #{r.id} · {r.mineralType || "—"} · {r.year}
                      </Typography>
                      <Typography variant="body2" color="text.secondary" mt={0.5}>
                        ປະລິມານ:{" "}
                        <strong>
                          {Number(
                            r.planAmount ?? r.qtyTotal ?? 0,
                          ).toLocaleString()}{" "}
                          {r.unit ?? ""}
                        </strong>
                        {" · "}
                        ສົ່ງເມື່ອ:{" "}
                        {r.submittedAt
                          ? new Date(r.submittedAt).toLocaleDateString()
                          : "—"}
                      </Typography>
                      {r.rejectionReason && (
                        <Alert severity="warning" sx={{ mt: 1.5 }}>
                          {r.rejectionReason}
                        </Alert>
                      )}
                    </Box>
                    <Stack direction="row" gap={0.5} sx={{ alignSelf: "flex-start" }}>
                      {r._recordType === "quota_plan" && (
                        <Link
                          href={`/quota-management/quota-detail?year=${r.year}&mineral=${encodeURIComponent(r.mineralType || "")}`}
                          passHref
                          legacyBehavior
                        >
                          <Button component="a" variant="text" size="small">
                            ຄຸ້ມຄອງໂຄຕ້າ ແລະ ການຈຳໜ່າຍ
                          </Button>
                        </Link>
                      )}
                      <Link
                        href={`/quota/my-requests/${r.id}?type=${r._recordType}`}
                        passHref
                        legacyBehavior
                      >
                        <Button component="a" variant="text" size="small">
                          ເບິ່ງລາຍລະອຽດ →
                        </Button>
                      </Link>
                    </Stack>
                  </Stack>

                  {/* Step indicator (best-effort — workflow not joined in /me).
                      Backend submit() sets currentStep=0 (the "Submit" step,
                      already complete). For pending/revision the in-progress
                      step is currentStep+1. On final approve the backend
                      leaves currentStep at the last index but flips
                      approvalStatus='approved', so we render fully-complete.
                      On reject we highlight currentStep with an error icon. */}
                  {(() => {
                    if (r.approvalStatus === "draft") return null;
                    const currentStep = Number(r.currentStep ?? 0);
                    const isApproved = r.approvalStatus === "approved";
                    const isRejected = r.approvalStatus === "rejected";
                    const isPending =
                      r.approvalStatus === "pending_review" ||
                      r.approvalStatus === "revision_requested";

                    // Approved → all steps done (Stepper marks every step
                    // with index < activeStep as completed).
                    // Rejected → freeze on the step where it failed.
                    // Pending  → next-step-after-submit is in progress.
                    const activeStep = isApproved
                      ? TOTAL_STEPS
                      : isRejected
                        ? currentStep
                        : Math.min(currentStep + 1, TOTAL_STEPS - 1);

                    const captionLo = isApproved
                      ? "ສຳເລັດທຸກຂັ້ນຕອນ"
                      : isRejected
                        ? `ປະຕິເສດໃນຂັ້ນຕອນ ${currentStep + 1}/${TOTAL_STEPS}${
                            STEP_NAMES[currentStep]
                              ? ` — ${STEP_NAMES[currentStep]}`
                              : ""
                          }`
                        : `ຂັ້ນຕອນປັດຈຸບັນ: ${activeStep + 1}/${TOTAL_STEPS}${
                            STEP_NAMES[activeStep]
                              ? ` — ${STEP_NAMES[activeStep]}`
                              : ""
                          }`;

                    return (
                      <Box mt={2}>
                        <Typography variant="caption" color="text.secondary">
                          {captionLo}
                        </Typography>
                        <Stepper
                          activeStep={activeStep}
                          sx={{ mt: 1, px: 0 }}
                        >
                          {STEP_NAMES.map((name, idx) => {
                            const stepProps: Record<string, unknown> = {};
                            const labelProps: Record<string, unknown> = {};
                            if (isRejected && idx === currentStep) {
                              labelProps.error = true;
                              labelProps.StepIconComponent = ErrorOutline;
                            }
                            return (
                              <Step key={`${name}-${idx}`} {...stepProps}>
                                <StepLabel {...labelProps}>{name}</StepLabel>
                              </Step>
                            );
                          })}
                        </Stepper>
                      </Box>
                    );
                  })()}
                </CardContent>
              </Card>
            );
          })}
        </Stack>
      </div>
    </section>
  );
}
