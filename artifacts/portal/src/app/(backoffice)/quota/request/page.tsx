"use client";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Box,
  Card,
  CardContent,
  Typography,
  TextField,
  MenuItem,
  Button,
  Alert,
  CircularProgress,
  Chip,
  Stack,
  Tabs,
  Tab,
} from "@mui/material";
import {
  HomeOutlined,
  NavigateNext,
  AssignmentOutlined,
  TrendingUpOutlined,
  SendOutlined,
} from "@mui/icons-material";
import {
  ApiError,
  listApprovedAnnualPlans,
  submitAnnualPlanRequest,
  submitSalesPlanRequest,
} from "@/features/quotaRequests/api";
import type {
  QuotaPlanRequestForm,
  QuotaSalesRequestForm,
} from "@/features/quotaRequests/types";
import { formatNumber } from "@/shared/hooks/global";

// Annual plan (quota_plan) and sales plan (quota_sale) submissions share
// a single merged approval workflow (module "quota_request" — see
// quotas-db.service.ts submitRequest). This page presents both request
// kinds as tabs of one coherent flow instead of two disconnected pages,
// so the portal UX matches the single underlying workflow.

const MINERAL_OPTIONS = [
  { value: "gold", label: "ທອງຄຳ / Gold" },
  { value: "copper", label: "ທອງແດງ / Copper" },
  { value: "iron", label: "ແຮ່ເຫຼັກ / Iron" },
  { value: "coal", label: "ຖ່ານຫີນ / Coal" },
  { value: "potash", label: "ໂພແທດ / Potash" },
  { value: "tin", label: "ກົ່ວ / Tin" },
  { value: "zinc", label: "ສັງກະສີ / Zinc" },
];

const UNIT_OPTIONS = ["ກຼາມ", "ໂຕນ", "kg"];

const CAPACITY_EXCEEDED_LO =
  "ປະລິມານທີ່ຮ້ອງຂໍເກີນປະລິມານທີ່ເຫຼືອຂອງແຜນປະຈຳປີ";

type TabKey = "annual" | "sales";

function AnnualPlanForm() {
  const router = useRouter();
  const currentYear = new Date().getFullYear();
  const [concessions, setConcessions] = useState<any[]>([]);
  const [concessionsLoading, setConcessionsLoading] = useState(true);
  const [form, setForm] = useState<QuotaPlanRequestForm>({
    year: currentYear + 1,
    mineralType: "",
    unit: "ກຼາມ",
    planAmount: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ id: number } | null>(null);

  const update = <K extends keyof QuotaPlanRequestForm>(
    k: K,
    v: QuotaPlanRequestForm[K],
  ) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    let alive = true;
    const unwrap = (json: any) => json?.data ?? json?.user ?? json;
    const load = async () => {
      try {
        const profileRes = await fetch("/api/v1/auth/profile", {
          credentials: "include",
        }).catch(() => null);
        const profileJson = profileRes?.ok ? await profileRes.json() : null;
        const profile = unwrap(profileJson) ?? {};
        const companyId = profile.companyId ?? profile.company_id ?? null;
        let tin = profile.tin ?? null;
        if (companyId != null) {
          const companyRes = await fetch(`/api/companies/${companyId}`, {
            credentials: "include",
          });
          if (companyRes.ok) {
            const company = unwrap(await companyRes.json()) ?? {};
            tin = company.tin ?? tin;
          }
        }
        let rows: any[] = [];
        if (tin) {
          const res = await fetch(
            `/api/concession-projects/tin/${encodeURIComponent(String(tin))}`,
            { credentials: "include" },
          );
          if (res.ok) {
            const json = unwrap(await res.json());
            rows = Array.isArray(json) ? json : Array.isArray(json?.rows) ? json.rows : [];
          }
        }
        if (rows.length === 0) {
          const readBatch = (j: any): any[] =>
            Array.isArray(j?.data)
              ? j.data
              : Array.isArray(j?.rows)
                ? j.rows
                : Array.isArray(j)
                  ? j
                  : [];
          const firstRes = await fetch(
            "/api/concession-projects?pageSize=100&page=1",
            { credentials: "include" },
          );
          if (firstRes.ok) {
            const firstJson = await firstRes.json();
            rows.push(...readBatch(firstJson));
            const totalPages = Number(firstJson?.pagination?.totalPages) || 1;
            if (totalPages > 1) {
              const rest = await Promise.all(
                Array.from({ length: totalPages - 1 }, (_, i) =>
                  fetch(`/api/concession-projects?pageSize=100&page=${i + 2}`, {
                    credentials: "include",
                  })
                    .then((r) => (r.ok ? r.json() : null))
                    .then((j) => (j ? readBatch(j) : []))
                    .catch(() => [] as any[]),
                ),
              );
              rest.forEach((b) => rows.push(...b));
            }
          }
        }
        const approved = rows.filter(
          (r) => String(r.approvalStatus ?? r.approval_status ?? "approved") === "approved",
        );
        if (!alive) return;
        setConcessions(approved);
        if (approved.length === 1) {
          const c = approved[0];
          setForm((prev) => ({
            ...prev,
            concessionProjectId: Number(c.id),
            mineralType: c.mineralType || prev.mineralType,
            concessionArea: c.concessionArea != null ? String(c.concessionArea) : prev.concessionArea,
          }));
        }
      } catch (e) {
        console.warn("load concessions failed", e);
      } finally {
        if (alive) setConcessionsLoading(false);
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, []);

  const onSelectConcession = (id: number) => {
    const project = concessions.find((c) => Number(c.id) === id);
    setForm((prev) => ({
      ...prev,
      concessionProjectId: Number.isFinite(id) && id > 0 ? id : undefined,
      mineralType: project?.mineralType || prev.mineralType,
      concessionArea:
        project?.concessionArea != null
          ? String(project.concessionArea)
          : prev.concessionArea,
    }));
  };

  const onSubmit = async () => {
    setError(null);
    if (!form.mineralType) {
      setError("ກະລຸນາເລືອກປະເພດແຮ່ທາດ");
      return;
    }
    if (!form.concessionProjectId) {
      setError("ກະລຸນາເລືອກໂຄງການສຳປະທານທີ່ອະນຸມັດແລ້ວ");
      return;
    }
    if (!Number(form.planAmount) || Number(form.planAmount) <= 0) {
      setError("ກະລຸນາໃສ່ປະລິມານທີ່ຖືກຕ້ອງ");
      return;
    }
    setBusy(true);
    try {
      const res = await submitAnnualPlanRequest(form);
      setSuccess({ id: res.data?.id ?? 0 });
      setTimeout(() => router.push("/quota/my-requests"), 1500);
    } catch (e: any) {
      setError(e?.message || "ສົ່ງຄຳຮ້ອງລົ້ມເຫຼວ");
    } finally {
      setBusy(false);
    }
  };

  if (success) {
    return (
      <Card sx={{ borderRadius: 3 }}>
        <CardContent>
          <Alert severity="success" sx={{ mb: 2 }}>
            ສົ່ງຄຳຮ້ອງສຳເລັດ — ໝາຍເລກຄຳຮ້ອງ #{success.id}.{" "}
            ກຳລັງນຳທ່ານໄປໜ້າຕິດຕາມ...
          </Alert>
          <Button onClick={() => router.push("/quota/my-requests")}>
            ໄປໜ້າຄຳຮ້ອງຂອງຂ້ອຍ
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ borderRadius: 3 }}>
      <CardContent>
        <Typography variant="body2" color="text.secondary" mb={3}>
          ກະລຸນາປ້ອນຂໍ້ມູນຄຳຮ້ອງຂໍແຜນໂຄຕ້າປະຈຳປີ — ຫຼັງສົ່ງແລ້ວຄຳຮ້ອງຂອງທ່ານ
          ຈະຖືກສົ່ງເຂົ້າຂັ້ນຕອນກວດສອບອັດຕະໂນມັດ
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
            gap: 2,
          }}
        >
          <TextField
            select
            label="ໂຄງການສຳປະທານທີ່ອະນຸມັດແລ້ວ *"
            value={form.concessionProjectId ?? ""}
            onChange={(e) => onSelectConcession(Number(e.target.value) || 0)}
            fullWidth
            sx={{ gridColumn: { sm: "1 / -1" } }}
            disabled={concessionsLoading}
            helperText={
              concessionsLoading
                ? "ກຳລັງໂຫຼດໂຄງການ..."
                : `${formatNumber(concessions.length)} ໂຄງການ`
            }
          >
            <MenuItem value="">— ເລືອກ —</MenuItem>
            {concessions.map((c) => (
              <MenuItem key={c.id} value={c.id}>
                #{c.id} · {c.companyName || c.nameLao || "—"} ·{" "}
                {c.mineralType || "—"} · {c.province || "—"}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="ປີ *"
            type="number"
            value={form.year}
            onChange={(e) => update("year", Number(e.target.value))}
            inputProps={{ min: currentYear, max: currentYear + 5 }}
            fullWidth
          />
          <TextField
            select
            label="ປະເພດແຮ່ທາດ *"
            value={form.mineralType}
            onChange={(e) => update("mineralType", e.target.value)}
            fullWidth
          >
            <MenuItem value="">— ເລືອກ —</MenuItem>
            {MINERAL_OPTIONS.map((m) => (
              <MenuItem key={m.value} value={m.value}>
                {m.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="ປະລິມານ *"
            type="number"
            value={form.planAmount}
            onChange={(e) => update("planAmount", e.target.value)}
            inputProps={{ min: 0 }}
            fullWidth
          />
          <TextField
            select
            label="ໜ່ວຍວັດແທກ"
            value={form.unit}
            onChange={(e) => update("unit", e.target.value)}
            fullWidth
          >
            {UNIT_OPTIONS.map((u) => (
              <MenuItem key={u} value={u}>
                {u}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="ພື້ນທີ່ສຳປະທານ"
            value={form.concessionArea ?? ""}
            onChange={(e) => update("concessionArea", e.target.value)}
            fullWidth
          />
          <TextField
            label="ເລກສັນຍາ"
            value={form.agreementNo ?? ""}
            onChange={(e) => update("agreementNo", e.target.value)}
            fullWidth
          />
          <TextField
            label="ວັນທີສັນຍາ"
            type="date"
            value={form.agreementDate ?? ""}
            onChange={(e) => update("agreementDate", e.target.value)}
            InputLabelProps={{ shrink: true }}
            fullWidth
          />
          <TextField
            label="ເລກໃບຢັ້ງຢືນ"
            value={form.certNo ?? ""}
            onChange={(e) => update("certNo", e.target.value)}
            fullWidth
          />
          <TextField
            label="ວັນທີໃບຢັ້ງຢືນ"
            type="date"
            value={form.certDate ?? ""}
            onChange={(e) => update("certDate", e.target.value)}
            InputLabelProps={{ shrink: true }}
            fullWidth
          />
          <TextField
            label="ໝາຍເຫດ / ເຫດຜົນ"
            value={form.note ?? ""}
            onChange={(e) => update("note", e.target.value)}
            multiline
            rows={3}
            sx={{ gridColumn: { sm: "1 / -1" } }}
            fullWidth
          />
        </Box>

        <Stack direction="row" spacing={2} mt={3} justifyContent="flex-end">
          <Button
            variant="outlined"
            onClick={() => router.push("/quota/my-requests")}
            disabled={busy}
          >
            ຍົກເລີກ
          </Button>
          <Button
            variant="contained"
            startIcon={
              busy ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <SendOutlined />
              )
            }
            onClick={onSubmit}
            disabled={busy}
            data-testid="btn-submit-annual"
          >
            {busy ? "ກຳລັງສົ່ງ..." : "ສົ່ງຄຳຮ້ອງ"}
          </Button>
        </Stack>

        <Box mt={2}>
          <Chip
            label="ຄຳຮ້ອງຈະຖືກສົ່ງເຂົ້າຂັ້ນຕອນກວດສອບອັດຕະໂນມັດ"
            size="small"
            sx={{ bgcolor: "#F1F0FFFC", color: "primary.main" }}
          />
        </Box>
      </CardContent>
    </Card>
  );
}

function SalesPlanForm() {
  const router = useRouter();
  const currentYear = new Date().getFullYear();

  const [plans, setPlans] = useState<any[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [form, setForm] = useState<QuotaSalesRequestForm>({
    year: currentYear,
    mineralType: "",
    unit: "ກຼາມ",
    qtyExport: "0",
    qtyDomestic: "0",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ id: number } | null>(null);

  useEffect(() => {
    listApprovedAnnualPlans()
      .then((rows) => setPlans(rows))
      .catch((e) => console.warn("listApprovedAnnualPlans failed", e))
      .finally(() => setPlansLoading(false));
  }, []);

  const update = <K extends keyof QuotaSalesRequestForm>(
    k: K,
    v: QuotaSalesRequestForm[K],
  ) => setForm((f) => ({ ...f, [k]: v }));

  const total =
    (Number(form.qtyExport) || 0) + (Number(form.qtyDomestic) || 0);

  const onSelectPlan = (id: number) => {
    const plan = plans.find((p) => Number(p.id) === id);
    if (!plan) {
      update("quotaPlanId", undefined);
      return;
    }
    setForm((f) => ({
      ...f,
      quotaPlanId: plan.id,
      year: plan.year ?? f.year,
      mineralType: plan.mineralType ?? f.mineralType,
      unit: plan.unit ?? f.unit,
    }));
  };

  const onSubmit = async () => {
    setError(null);
    if (!form.mineralType) {
      setError("ກະລຸນາເລືອກປະເພດແຮ່ທາດ");
      return;
    }
    if (!form.quotaPlanId) {
      setError("ກະລຸນາເລືອກແຜນປະຈຳປີທີ່ອະນຸມັດແລ້ວ");
      return;
    }
    if (total <= 0) {
      setError("ປະລິມານສົ່ງອອກ + ພາຍໃນຕ້ອງມາກກວ່າ 0");
      return;
    }
    // Client-side capacity pre-check for instant feedback — the backend
    // (`inheritAndValidateParentQuotaForSale` → `assertQuotaSaleWithinRemaining`
    // in routes/quotas.ts) is the source of truth and rejects with
    // 409 QUOTA_OVERFLOW if the requested qty exceeds the plan's
    // remaining balance, so this is a UX nicety, not the enforcement.
    if (form.quotaPlanId) {
      const selectedPlan = plans.find(
        (p) => Number(p.id) === Number(form.quotaPlanId),
      );
      if (selectedPlan) {
        const remaining = Number(selectedPlan.quantityRemaining ?? 0);
        if (Number.isFinite(remaining) && total > remaining) {
          setError(
            `${CAPACITY_EXCEEDED_LO} (ຄົງເຫຼືອ ${remaining.toLocaleString()} ${
              selectedPlan.unit ?? form.unit ?? ""
            })`,
          );
          return;
        }
      }
    }
    setBusy(true);
    try {
      const res = await submitSalesPlanRequest(form);
      setSuccess({ id: res.data?.id ?? 0 });
      setTimeout(() => router.push("/quota/my-requests"), 1500);
    } catch (e: unknown) {
      if (
        e instanceof ApiError &&
        (e.code === "QUOTA_OVERFLOW" || e.code === "CAPACITY_EXCEEDED")
      ) {
        setError(CAPACITY_EXCEEDED_LO);
      } else {
        const msg = e instanceof Error ? e.message : String(e ?? "");
        setError(msg || "ສົ່ງຄຳຮ້ອງລົ້ມເຫຼວ");
      }
    } finally {
      setBusy(false);
    }
  };

  if (success) {
    return (
      <Card sx={{ borderRadius: 3 }}>
        <CardContent>
          <Alert severity="success" sx={{ mb: 2 }}>
            ສົ່ງຄຳຮ້ອງສຳເລັດ — #{success.id}. ກຳລັງນຳທ່ານໄປໜ້າຕິດຕາມ...
          </Alert>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ borderRadius: 3 }}>
      <CardContent>
        <Typography variant="body2" color="text.secondary" mb={3}>
          ກະລຸນາເລືອກແຜນປະຈຳປີທີ່ອະນຸມັດແລ້ວ ແລ້ວປ້ອນປະລິມານຈຳໜ່າຍ
          (ສົ່ງອອກ + ພາຍໃນ)
        </Typography>

        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
            gap: 2,
          }}
        >
          <TextField
            select
            label="ແຜນປະຈຳປີ (ໂຄຕ້າຕົ້ນທາງ)"
            value={form.quotaPlanId ?? ""}
            onChange={(e) => onSelectPlan(Number(e.target.value) || 0)}
            fullWidth
            sx={{ gridColumn: { sm: "1 / -1" } }}
            disabled={plansLoading}
            helperText={
              plansLoading ? "ກຳລັງໂຫຼດແຜນປະຈຳປີ..." : `${plans.length} ແຜນ`
            }
          >
            <MenuItem value="">— ເລືອກ —</MenuItem>
            {plans.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                #{p.id} · {p.companyName} · {p.mineralType} · {p.year} ·{" "}
                ຄົງເຫຼືອ {Number(p.quantityRemaining ?? 0).toLocaleString()}{" "}
                {p.unit ?? ""}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            label="ປີ *"
            type="number"
            value={form.year}
            onChange={(e) => update("year", Number(e.target.value))}
            fullWidth
          />
          <TextField
            label="ປະເພດແຮ່ທາດ *"
            value={form.mineralType}
            onChange={(e) => update("mineralType", e.target.value)}
            fullWidth
          />
          <TextField
            label="ປະລິມານສົ່ງອອກ *"
            type="number"
            value={form.qtyExport}
            onChange={(e) => update("qtyExport", e.target.value)}
            inputProps={{ min: 0 }}
            fullWidth
          />
          <TextField
            label="ປະລິມານພາຍໃນ *"
            type="number"
            value={form.qtyDomestic}
            onChange={(e) => update("qtyDomestic", e.target.value)}
            inputProps={{ min: 0 }}
            fullWidth
          />
          <TextField
            label="ໜ່ວຍ"
            value={form.unit}
            onChange={(e) => update("unit", e.target.value)}
            fullWidth
          />
          <Box
            sx={{
              bgcolor: "#F8FAFF",
              border: "1px solid #DEDDFF",
              borderRadius: 2,
              p: 2,
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
            }}
          >
            <Typography variant="caption" color="text.secondary">
              ປະລິມານລວມ
            </Typography>
            <Typography variant="h5" color="primary.main" fontWeight={700}>
              {total.toLocaleString()} {form.unit}
            </Typography>
          </Box>
          <TextField
            label="ເລກຕັດສິນ"
            value={form.decisionNo ?? ""}
            onChange={(e) => update("decisionNo", e.target.value)}
            fullWidth
          />
          <TextField
            label="ວັນທີຕັດສິນ"
            type="date"
            value={form.decisionDate ?? ""}
            onChange={(e) => update("decisionDate", e.target.value)}
            InputLabelProps={{ shrink: true }}
            fullWidth
          />
          <TextField
            label="ໝາຍເຫດ"
            value={form.remark ?? ""}
            onChange={(e) => update("remark", e.target.value)}
            multiline
            rows={3}
            sx={{ gridColumn: { sm: "1 / -1" } }}
            fullWidth
          />
        </Box>

        <Stack direction="row" spacing={2} mt={3} justifyContent="flex-end">
          <Button
            variant="outlined"
            onClick={() => router.push("/quota/my-requests")}
            disabled={busy}
          >
            ຍົກເລີກ
          </Button>
          <Button
            variant="contained"
            color="success"
            startIcon={
              busy ? (
                <CircularProgress size={16} color="inherit" />
              ) : (
                <SendOutlined />
              )
            }
            onClick={onSubmit}
            disabled={busy}
            data-testid="btn-submit-sales"
          >
            {busy ? "ກຳລັງສົ່ງ..." : "ສົ່ງຄຳຮ້ອງ"}
          </Button>
        </Stack>

        <Box mt={2}>
          <Chip
            label="ຄຳຮ້ອງຈະຖືກສົ່ງເຂົ້າຂັ້ນຕອນກວດສອບອັດຕະໂນມັດ"
            size="small"
            sx={{ bgcolor: "#E8F5E9", color: "success.dark" }}
          />
        </Box>
      </CardContent>
    </Card>
  );
}

function QuotaRequestPageInner() {
  const searchParams = useSearchParams();
  const initialType = searchParams?.get("type") === "sales" ? "sales" : "annual";
  const [tab, setTab] = useState<TabKey>(initialType);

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
            <li className="text-primary">ຄຸ້ມຄອງໂຄຕ້າ</li>
            <li>
              <NavigateNext fontSize="small" />
            </li>
            <li className="text-[#616161] dark:text-slate-300">ຂໍແຜນໂຄຕ້າ / ແຜນຈຳໜ່າຍ</li>
          </ul>
        </div>
      </div>

      <div className="container max-w-screen-lg mx-auto px-4 py-6">
        <Stack direction="row" alignItems="center" spacing={1.5} mb={1}>
          {tab === "annual" ? (
            <AssignmentOutlined sx={{ fontSize: 28, color: "primary.main" }} />
          ) : (
            <TrendingUpOutlined sx={{ fontSize: 28, color: "success.main" }} />
          )}
          <Typography variant="h5" fontWeight={700}>
            ຂໍແຜນໂຄຕ້າ ແລະ ແຜນຈຳໜ່າຍ
          </Typography>
        </Stack>
        <Typography variant="body2" color="text.secondary" mb={2}>
          ຄຳຮ້ອງທັງສອງປະເພດຖືກກວດສອບຜ່ານຂັ້ນຕອນອະນຸມັດອັນດຽວກັນ — ເລືອກແຖບ
          ດ້ານລຸ່ມນີ້ຕາມປະເພດຄຳຮ້ອງທີ່ຕ້ອງການຍື່ນ
        </Typography>

        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          sx={{ mb: 3, borderBottom: 1, borderColor: "divider" }}
        >
          <Tab
            value="annual"
            label="ແຜນໂຄຕ້າປະຈຳປີ"
            icon={<AssignmentOutlined fontSize="small" />}
            iconPosition="start"
            data-testid="tab-annual"
          />
          <Tab
            value="sales"
            label="ແຜນການຈຳໜ່າຍ"
            icon={<TrendingUpOutlined fontSize="small" />}
            iconPosition="start"
            data-testid="tab-sales"
          />
        </Tabs>

        {tab === "annual" ? <AnnualPlanForm /> : <SalesPlanForm />}
      </div>
    </section>
  );
}

export default function QuotaRequestPage() {
  return (
    <Suspense fallback={null}>
      <QuotaRequestPageInner />
    </Suspense>
  );
}
