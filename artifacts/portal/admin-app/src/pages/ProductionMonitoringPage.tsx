import { useMemo, useState, type ElementType } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangleIcon,
  BarChart3Icon,
  CalendarIcon,
  CheckCircle2Icon,
  FactoryIcon,
  PickaxeIcon,
  PlusIcon,
  RefreshCwIcon,
} from "lucide-react";
import { Button } from "@admin/components/ui/button";
import { Card } from "@admin/components/ui/card";
import { Input } from "@admin/components/ui/input";
import { useToast } from "@admin/hooks/use-toast";
import { useLanguage } from "@admin/lib/useLanguage";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { formatNumber } from "@admin/lib/utils";
import {
  apiJson,
  approvalClass,
  approvalLabel,
  fetchApprovedConcessions,
  firstMineral,
  formatDate,
  monthLabel,
  normalizeApprovalStatus,
  toDisplayNumber,
  toNumber,
  unwrapArray,
} from "@admin/lib/companyCompliance";

interface ProductionPlanRow {
  id: number;
  companyId?: number | null;
  concessionProjectId?: number | null;
  concession_project_id?: number | null;
  year?: number | null;
  mineralType?: string | null;
  mineral_type?: string | null;
  plannedVolume?: string | number | null;
  planned_volume?: string | number | null;
  unit?: string | null;
  status?: string | null;
  approvalStatus?: string | null;
  approval_status?: string | null;
  createdAt?: string | null;
  created_at?: string | null;
}

interface ProductionActualRow {
  id: number;
  planId?: number | null;
  plan_id?: number | null;
  companyId?: number | null;
  concessionProjectId?: number | null;
  concession_project_id?: number | null;
  mineralType?: string | null;
  mineral_type?: string | null;
  month?: number | null;
  actualVolume?: string | number | null;
  actual_volume?: string | number | null;
  unit?: string | null;
  approvalStatus?: string | null;
  approval_status?: string | null;
  recordedAt?: string | null;
  recorded_at?: string | null;
}

const FALLBACK_MINERALS = [
  "ທອງຄຳ",
  "ທອງແດງ",
  "ແຮ່ເຫຼັກ",
  "ແຮ່ດີບຸກ",
  "ຖ່ານຫີນ",
  "ຫີນກາວ",
  "ໂພແທດ",
];

const CURRENT_YEAR = new Date().getFullYear();
const CURRENT_MONTH = new Date().getMonth() + 1;

function getPlanConcessionId(row: ProductionPlanRow): number | null {
  return toNumber(row.concessionProjectId ?? row.concession_project_id);
}

function getActualPlanId(row: ProductionActualRow): number | null {
  return toNumber(row.planId ?? row.plan_id);
}

function getPlanMineral(row: ProductionPlanRow): string {
  return String(row.mineralType ?? row.mineral_type ?? "—");
}

function getActualMineral(row: ProductionActualRow, plans: ProductionPlanRow[]): string {
  const planId = getActualPlanId(row);
  const plan = plans.find((item) => Number(item.id) === planId);
  return String(row.mineralType ?? row.mineral_type ?? getPlanMineral(plan ?? ({} as ProductionPlanRow)));
}

function getApprovalStatus(row: {
  approvalStatus?: string | null;
  approval_status?: string | null;
}): string {
  return normalizeApprovalStatus(row.approvalStatus ?? row.approval_status);
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Unexpected error";
}

function ApprovalPill({
  status,
  lang,
}: {
  status: unknown;
  lang: "lo" | "en";
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${approvalClass(status)}`}
    >
      {approvalLabel(status, lang)}
    </span>
  );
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

async function fetchPlans(): Promise<ProductionPlanRow[]> {
  const payload = await apiJson<unknown>("/api/production/plans");
  return unwrapArray<ProductionPlanRow>(payload);
}

async function fetchActuals(): Promise<ProductionActualRow[]> {
  const payload = await apiJson<unknown>("/api/production/actuals");
  return unwrapArray<ProductionActualRow>(payload);
}

import { ProductionMonitoringPage as ProductionMonitoringPageGov } from "./ProductionMonitoringPageGov";
import { isCompanyView } from "@admin/lib/activeRole";

export const ProductionMonitoringPage = (): JSX.Element => {
  if (!isCompanyView()) return <ProductionMonitoringPageGov />;
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "lo";
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const myCompany = useMyCompany();

  const [planForm, setPlanForm] = useState({
    concessionProjectId: "",
    year: String(CURRENT_YEAR),
    mineralType: "",
    plannedVolume: "",
  });
  const [actualForm, setActualForm] = useState({
    planId: "",
    month: String(CURRENT_MONTH),
    actualVolume: "",
  });

  const concessionsQ = useQuery({
    queryKey: ["/api/concession-projects", "approved", myCompany.companyId],
    queryFn: () => fetchApprovedConcessions(myCompany.companyId),
    enabled: !myCompany.isLoading,
    staleTime: 60_000,
  });
  const plansQ = useQuery({
    queryKey: ["/api/production/plans", "company"],
    queryFn: fetchPlans,
    enabled: !myCompany.isLoading,
    staleTime: 30_000,
  });
  const actualsQ = useQuery({
    queryKey: ["/api/production/actuals", "company"],
    queryFn: fetchActuals,
    enabled: !myCompany.isLoading,
    staleTime: 30_000,
  });

  const concessions = concessionsQ.data ?? [];
  const plans = plansQ.data ?? [];
  const actuals = actualsQ.data ?? [];
  const approvedPlans = plans.filter(
    (row) => getApprovalStatus(row) === "approved",
  );

  const selectedConcession = concessions.find(
    (item) => String(item.id) === planForm.concessionProjectId,
  );
  const mineralOptions =
    selectedConcession?.minerals.length ? selectedConcession.minerals : FALLBACK_MINERALS;

  const actualVolumeByPlan = useMemo(() => {
    const totals = new Map<number, number>();
    actuals.forEach((row) => {
      const planId = getActualPlanId(row);
      if (!planId) return;
      totals.set(
        planId,
        (totals.get(planId) ?? 0) + (Number(row.actualVolume ?? row.actual_volume) || 0),
      );
    });
    return totals;
  }, [actuals]);

  const totalActualVolume = actuals.reduce(
    (sum, row) => sum + (Number(row.actualVolume ?? row.actual_volume) || 0),
    0,
  );
  const pendingCount =
    plans.filter((row) => getApprovalStatus(row) === "pending_review").length +
    actuals.filter((row) => getApprovalStatus(row) === "pending_review").length;
  const rejectedCount =
    plans.filter((row) => getApprovalStatus(row) === "rejected").length +
    actuals.filter((row) => getApprovalStatus(row) === "rejected").length;
  const overPlanCount = plans.filter((plan) => {
    const planned = Number(plan.plannedVolume ?? plan.planned_volume) || 0;
    return planned > 0 && (actualVolumeByPlan.get(Number(plan.id)) ?? 0) > planned;
  }).length;

  const createPlanMutation = useMutation({
    mutationFn: async () => {
      const concessionProjectId = Number(planForm.concessionProjectId);
      const mineralType = planForm.mineralType || firstMineral(selectedConcession);
      const plannedVolume = Number(planForm.plannedVolume);
      if (!Number.isFinite(concessionProjectId) || concessionProjectId <= 0) {
        throw new Error(
          lang === "lo"
            ? "ກະລຸນາເລືອກໂຄງການສຳປະທານທີ່ອະນຸມັດແລ້ວ"
            : "Please select an approved concession project",
        );
      }
      if (!mineralType.trim() || !Number.isFinite(plannedVolume) || plannedVolume <= 0) {
        throw new Error(
          lang === "lo"
            ? "ກະລຸນາລະບຸຊະນິດແຮ່ ແລະ ປະລິມານແຜນ"
            : "Please enter mineral type and planned volume",
        );
      }
      return apiJson("/api/production/plans", {
        method: "POST",
        json: {
          concessionProjectId,
          year: Number(planForm.year) || CURRENT_YEAR,
          mineralType,
          plannedVolume,
          unit: "ໂຕນ",
          status: "Pending",
        },
      });
    },
    onSuccess: async () => {
      setPlanForm({
        concessionProjectId: "",
        year: String(CURRENT_YEAR),
        mineralType: "",
        plannedVolume: "",
      });
      await queryClient.invalidateQueries({ queryKey: ["/api/production/plans"] });
      toast({
        title:
          lang === "lo"
            ? "ສົ່ງແຜນການຜະລິດແລ້ວ"
            : "Production plan submitted",
      });
    },
    onError: (err) =>
      toast({
        title: lang === "lo" ? "ສົ່ງແຜນບໍ່ສຳເລັດ" : "Plan submission failed",
        description: getErrorMessage(err),
        variant: "destructive" as any,
      }),
  });

  const createActualMutation = useMutation({
    mutationFn: async () => {
      const plan = approvedPlans.find((item) => String(item.id) === actualForm.planId);
      if (!plan) {
        throw new Error(
          lang === "lo"
            ? "ຕ້ອງມີແຜນການຜະລິດທີ່ອະນຸມັດແລ້ວກ່ອນ"
            : "An approved production plan is required",
        );
      }
      const actualVolume = Number(actualForm.actualVolume);
      if (!Number.isFinite(actualVolume) || actualVolume <= 0) {
        throw new Error(
          lang === "lo"
            ? "ກະລຸນາລະບຸປະລິມານການຜະລິດ"
            : "Please enter actual production volume",
        );
      }
      return apiJson("/api/production/actuals", {
        method: "POST",
        json: {
          planId: Number(plan.id),
          concessionProjectId: getPlanConcessionId(plan),
          mineralType: getPlanMineral(plan),
          month: Number(actualForm.month) || CURRENT_MONTH,
          actualVolume,
        },
      });
    },
    onSuccess: async () => {
      setActualForm({
        planId: "",
        month: String(CURRENT_MONTH),
        actualVolume: "",
      });
      await queryClient.invalidateQueries({ queryKey: ["/api/production/actuals"] });
      toast({
        title:
          lang === "lo"
            ? "ສົ່ງລາຍງານການຜະລິດແລ້ວ"
            : "Production actual submitted",
      });
    },
    onError: (err) =>
      toast({
        title:
          lang === "lo"
            ? "ສົ່ງລາຍງານບໍ່ສຳເລັດ"
            : "Actual submission failed",
        description: getErrorMessage(err),
        variant: "destructive" as any,
      }),
  });

  const riskItems = [
    concessions.length === 0
      ? lang === "lo"
        ? "ຍັງບໍ່ມີສຳປະທານທີ່ອະນຸມັດ ຈຶ່ງຍັງສົ່ງແຜນ production ບໍ່ໄດ້"
        : "No approved concession is available, so production cannot be submitted yet"
      : "",
    pendingCount > 0
      ? lang === "lo"
        ? `${formatNumber(pendingCount)} ລາຍການກຳລັງລໍຖ້າແອັດມິນກວດສອບ`
        : `${pendingCount} item(s) are pending officer review`
      : "",
    rejectedCount > 0
      ? lang === "lo"
        ? `${formatNumber(rejectedCount)} ລາຍການຖືກປະຕິເສດ ຕ້ອງກວດແກ້`
        : `${rejectedCount} rejected item(s) need correction`
      : "",
    overPlanCount > 0
      ? lang === "lo"
        ? `${overPlanCount} ແຜນມີ actual ເກີນ planned volume`
        : `${overPlanCount} plan(s) have actual volume above plan`
      : "",
  ].filter(Boolean);

  return (
    <div className="min-h-screen flex-1 bg-[#f8faff] pt-[64px] dark:bg-[#0f111a]">
      <div className="sticky top-[64px] z-10 flex flex-col gap-3 bg-[#f8faff]/95 px-3 pb-3 pt-4 backdrop-blur dark:bg-[#0f111a]/95 sm:px-6">
        <nav className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
          <span>{lang === "lo" ? "ໜ້າຫຼັກ" : "Home"}</span>
          <span>&gt;</span>
          <span>{lang === "lo" ? "ຄຸ້ມຄອງແຮ່ທາດ" : "Mineral operations"}</span>
          <span>&gt;</span>
          <span className="font-medium text-[#4f46e5]">
            {lang === "lo" ? "ຕິດຕາມການຜະລິດ" : "Production monitoring"}
          </span>
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white">
              {lang === "lo" ? "ຕິດຕາມການຜະລິດ" : "Production Monitoring"}
            </h1>
            <p className="mt-1 text-sm text-[#64748b] dark:text-[#94a3b8]">
              {myCompany.companyName ||
                (lang === "lo" ? "ບໍລິສັດຂອງທ່ານ" : "Your company")}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              queryClient.invalidateQueries({ queryKey: ["/api/production/plans"] });
              queryClient.invalidateQueries({ queryKey: ["/api/production/actuals"] });
            }}
            className="gap-2"
          >
            <RefreshCwIcon className="h-4 w-4" />
            {lang === "lo" ? "ໂຫຼດໃໝ່" : "Refresh"}
          </Button>
        </div>
      </div>

      <main className="flex flex-col gap-5 px-3 py-5 sm:px-6">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            icon={CalendarIcon}
            label={lang === "lo" ? "ສຳປະທານທີ່ໃຊ້ໄດ້" : "Approved concessions"}
            value={String(concessions.length)}
            tone="bg-blue-50 text-blue-700"
          />
          <KpiCard
            icon={FactoryIcon}
            label={lang === "lo" ? "ແຜນທີ່ອະນຸມັດ" : "Approved plans"}
            value={String(approvedPlans.length)}
            tone="bg-emerald-50 text-emerald-700"
          />
          <KpiCard
            icon={PickaxeIcon}
            label={lang === "lo" ? "Actual volume" : "Actual volume"}
            value={`${toDisplayNumber(totalActualVolume)} T`}
            tone="bg-cyan-50 text-cyan-700"
          />
          <KpiCard
            icon={BarChart3Icon}
            label={lang === "lo" ? "ລໍຖ້າກວດສອບ" : "Pending review"}
            value={String(pendingCount)}
            tone="bg-amber-50 text-amber-700"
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
                  ? "ຂໍ້ມູນ production ບໍ່ມີຄວາມສ່ຽງທີ່ຕ້ອງແກ້ໄຂທັນທີ"
                  : "No immediate production workflow risk detected"}
              </span>
            </div>
          </div>
        )}

        <div className="grid gap-4 xl:grid-cols-2">
          <Card className="border border-[#e2e8f0] bg-white p-5 dark:border-[#334155] dark:bg-[#1a1d2e]">
            <div className="mb-4 flex items-center gap-2">
              <FactoryIcon className="h-5 w-5 text-[#4f46e5]" />
              <h2 className="font-semibold text-[#1e293b] dark:text-white">
                {lang === "lo" ? "ສົ່ງແຜນການຜະລິດ" : "Submit Production Plan"}
              </h2>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-[#64748b] dark:text-[#94a3b8]">
                  {lang === "lo" ? "ໂຄງການສຳປະທານ" : "Concession project"}
                </span>
                <select
                  value={planForm.concessionProjectId}
                  onChange={(event) => {
                    const concession = concessions.find(
                      (item) => String(item.id) === event.target.value,
                    );
                    setPlanForm({
                      ...planForm,
                      concessionProjectId: event.target.value,
                      mineralType: firstMineral(concession),
                    });
                  }}
                  className="h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-sm text-[#1e293b] dark:border-[#334155] dark:bg-[#12141f] dark:text-white"
                >
                  <option value="">
                    {lang === "lo" ? "ເລືອກສຳປະທານ" : "Select concession"}
                  </option>
                  {concessions.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-[#64748b] dark:text-[#94a3b8]">
                  {lang === "lo" ? "ປີ" : "Year"}
                </span>
                <Input
                  value={planForm.year}
                  onChange={(event) =>
                    setPlanForm({ ...planForm, year: event.target.value })
                  }
                  inputMode="numeric"
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-[#64748b] dark:text-[#94a3b8]">
                  {lang === "lo" ? "ຊະນິດແຮ່" : "Mineral type"}
                </span>
                <select
                  value={planForm.mineralType}
                  onChange={(event) =>
                    setPlanForm({ ...planForm, mineralType: event.target.value })
                  }
                  className="h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-sm text-[#1e293b] dark:border-[#334155] dark:bg-[#12141f] dark:text-white"
                >
                  <option value="">
                    {lang === "lo" ? "ເລືອກແຮ່" : "Select mineral"}
                  </option>
                  {mineralOptions.map((mineral) => (
                    <option key={mineral} value={mineral}>
                      {mineral}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-[#64748b] dark:text-[#94a3b8]">
                  {lang === "lo" ? "ແຜນປະລິມານ (ໂຕນ)" : "Planned volume (tons)"}
                </span>
                <Input
                  value={planForm.plannedVolume}
                  onChange={(event) =>
                    setPlanForm({ ...planForm, plannedVolume: event.target.value })
                  }
                  inputMode="decimal"
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end">
              <Button
                type="button"
                className="gap-2"
                disabled={createPlanMutation.isPending}
                onClick={() => createPlanMutation.mutate()}
              >
                <PlusIcon className="h-4 w-4" />
                {lang === "lo" ? "ສົ່ງແຜນ" : "Submit plan"}
              </Button>
            </div>
          </Card>

          <Card className="border border-[#e2e8f0] bg-white p-5 dark:border-[#334155] dark:bg-[#1a1d2e]">
            <div className="mb-4 flex items-center gap-2">
              <PickaxeIcon className="h-5 w-5 text-[#0891b2]" />
              <h2 className="font-semibold text-[#1e293b] dark:text-white">
                {lang === "lo" ? "ສົ່ງຜົນຜະລິດປະຈຳເດືອນ" : "Submit Monthly Actual"}
              </h2>
            </div>
            <div className="grid gap-3 md:grid-cols-3">
              <label className="flex flex-col gap-1 text-sm md:col-span-3">
                <span className="text-[#64748b] dark:text-[#94a3b8]">
                  {lang === "lo" ? "ແຜນທີ່ອະນຸມັດແລ້ວ" : "Approved plan"}
                </span>
                <select
                  value={actualForm.planId}
                  onChange={(event) =>
                    setActualForm({ ...actualForm, planId: event.target.value })
                  }
                  className="h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-sm text-[#1e293b] dark:border-[#334155] dark:bg-[#12141f] dark:text-white"
                >
                  <option value="">
                    {lang === "lo" ? "ເລືອກແຜນ" : "Select plan"}
                  </option>
                  {approvedPlans.map((plan) => (
                    <option key={plan.id} value={plan.id}>
                      {getPlanMineral(plan)} · {toDisplayNumber(plan.plannedVolume ?? plan.planned_volume)}{" "}
                      {plan.unit || "ໂຕນ"} · {plan.year || CURRENT_YEAR}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="text-[#64748b] dark:text-[#94a3b8]">
                  {lang === "lo" ? "ເດືອນ" : "Month"}
                </span>
                <select
                  value={actualForm.month}
                  onChange={(event) =>
                    setActualForm({ ...actualForm, month: event.target.value })
                  }
                  className="h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-sm text-[#1e293b] dark:border-[#334155] dark:bg-[#12141f] dark:text-white"
                >
                  {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
                    <option key={month} value={month}>
                      {monthLabel(month, lang)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-sm md:col-span-2">
                <span className="text-[#64748b] dark:text-[#94a3b8]">
                  {lang === "lo" ? "ປະລິມານຈິງ (ໂຕນ)" : "Actual volume (tons)"}
                </span>
                <Input
                  value={actualForm.actualVolume}
                  onChange={(event) =>
                    setActualForm({ ...actualForm, actualVolume: event.target.value })
                  }
                  inputMode="decimal"
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end">
              <Button
                type="button"
                className="gap-2"
                disabled={createActualMutation.isPending || approvedPlans.length === 0}
                onClick={() => createActualMutation.mutate()}
              >
                <PlusIcon className="h-4 w-4" />
                {lang === "lo" ? "ສົ່ງຜົນຜະລິດ" : "Submit actual"}
              </Button>
            </div>
          </Card>
        </div>

        <Card className="border border-[#e2e8f0] bg-white dark:border-[#334155] dark:bg-[#1a1d2e]">
          <div className="border-b border-[#e2e8f0] px-5 py-4 dark:border-[#334155]">
            <h2 className="font-semibold text-[#1e293b] dark:text-white">
              {lang === "lo" ? "ແຜນການຜະລິດ" : "Production plans"}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-[#f8faff] text-left text-xs uppercase text-[#64748b] dark:bg-[#12141f] dark:text-[#94a3b8]">
                <tr>
                  <th className="px-5 py-3">{lang === "lo" ? "ສຳປະທານ" : "Concession"}</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ແຮ່" : "Mineral"}</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ປີ" : "Year"}</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ແຜນ" : "Plan"}</th>
                  <th className="px-5 py-3">Actual</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ສະຖານະ" : "Status"}</th>
                </tr>
              </thead>
              <tbody>
                {plans.map((plan) => {
                  const concession = concessions.find(
                    (item) => item.id === getPlanConcessionId(plan),
                  );
                  return (
                    <tr
                      key={plan.id}
                      className="border-t border-[#eef2f7] text-[#1e293b] dark:border-[#263044] dark:text-white"
                    >
                      <td className="px-5 py-3">{concession?.name || `#${getPlanConcessionId(plan) ?? "—"}`}</td>
                      <td className="px-5 py-3 font-medium">{getPlanMineral(plan)}</td>
                      <td className="px-5 py-3">{plan.year || CURRENT_YEAR}</td>
                      <td className="px-5 py-3">
                        {toDisplayNumber(plan.plannedVolume ?? plan.planned_volume)} {plan.unit || "ໂຕນ"}
                      </td>
                      <td className="px-5 py-3">
                        {toDisplayNumber(actualVolumeByPlan.get(Number(plan.id)) ?? 0)} {plan.unit || "ໂຕນ"}
                      </td>
                      <td className="px-5 py-3">
                        <ApprovalPill status={getApprovalStatus(plan)} lang={lang} />
                      </td>
                    </tr>
                  );
                })}
                {plans.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-[#64748b]">
                      {plansQ.isLoading
                        ? lang === "lo"
                          ? "ກຳລັງໂຫຼດ..."
                          : "Loading..."
                        : lang === "lo"
                          ? "ຍັງບໍ່ມີແຜນການຜະລິດ"
                          : "No production plans yet"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="border border-[#e2e8f0] bg-white dark:border-[#334155] dark:bg-[#1a1d2e]">
          <div className="border-b border-[#e2e8f0] px-5 py-4 dark:border-[#334155]">
            <h2 className="font-semibold text-[#1e293b] dark:text-white">
              {lang === "lo" ? "ລາຍງານຜົນຜະລິດ" : "Production actuals"}
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-[#f8faff] text-left text-xs uppercase text-[#64748b] dark:bg-[#12141f] dark:text-[#94a3b8]">
                <tr>
                  <th className="px-5 py-3">{lang === "lo" ? "ແຜນ" : "Plan"}</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ແຮ່" : "Mineral"}</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ເດືອນ" : "Month"}</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ປະລິມານ" : "Volume"}</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ສົ່ງເມື່ອ" : "Submitted"}</th>
                  <th className="px-5 py-3">{lang === "lo" ? "ສະຖານະ" : "Status"}</th>
                </tr>
              </thead>
              <tbody>
                {actuals.map((actual) => {
                  const planId = getActualPlanId(actual);
                  return (
                    <tr
                      key={actual.id}
                      className="border-t border-[#eef2f7] text-[#1e293b] dark:border-[#263044] dark:text-white"
                    >
                      <td className="px-5 py-3">#{planId ?? "—"}</td>
                      <td className="px-5 py-3 font-medium">{getActualMineral(actual, plans)}</td>
                      <td className="px-5 py-3">{monthLabel(actual.month, lang)}</td>
                      <td className="px-5 py-3">
                        {toDisplayNumber(actual.actualVolume ?? actual.actual_volume)} {actual.unit || "ໂຕນ"}
                      </td>
                      <td className="px-5 py-3">{formatDate(actual.recordedAt ?? actual.recorded_at)}</td>
                      <td className="px-5 py-3">
                        <ApprovalPill status={getApprovalStatus(actual)} lang={lang} />
                      </td>
                    </tr>
                  );
                })}
                {actuals.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-[#64748b]">
                      {actualsQ.isLoading
                        ? lang === "lo"
                          ? "ກຳລັງໂຫຼດ..."
                          : "Loading..."
                        : lang === "lo"
                          ? "ຍັງບໍ່ມີລາຍງານຜົນຜະລິດ"
                          : "No production actuals yet"}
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
};
