import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangleIcon,
  ArrowLeftIcon,
  FlaskConicalIcon,
  SaveIcon,
} from "lucide-react";
import { useLocation } from "wouter";
import { Button } from "@admin/components/ui/button";
import { Card } from "@admin/components/ui/card";
import { Input } from "@admin/components/ui/input";
import { useToast } from "@admin/hooks/use-toast";
import { useMyCompany } from "@admin/hooks/api/useMyCompany";
import { useLanguage } from "@admin/lib/useLanguage";
import {
  apiJson,
  fetchAllPages,
  formatDate,
  toDisplayNumber,
  toNumber,
} from "@admin/lib/companyCompliance";

interface QuotaPlanRow {
  id?: number | string | null;
  annualPlanApplicationId?: string | null;
  annual_plan_application_id?: string | null;
  mineralType?: string | null;
  mineral_type?: string | null;
  unit?: string | null;
  status?: string | null;
  approvalStatus?: string | null;
  approval_status?: string | null;
}

interface QuotaSaleRow {
  id?: number | string | null;
  quotaPlanId?: number | string | null;
  quota_plan_id?: number | string | null;
  mineralType?: string | null;
  mineral_type?: string | null;
  qtyTotal?: string | number | null;
  qty_total?: string | number | null;
  unit?: string | null;
  decisionNo?: string | null;
  decision_no?: string | null;
  decisionDate?: string | null;
  decision_date?: string | null;
  approvalStatus?: string | null;
  approval_status?: string | null;
}

interface QualityInspectionReadiness {
  applicationId: string;
  ready: boolean;
  certificate: { id: string; number: string | null; status: string } | null;
  allocations: Array<{
    id: string;
    mineral: string;
    unit: string;
    periodId: string;
    approvedQuantity: string | number | null;
    quotaPlanId: number | null;
  }>;
}

interface QualityCreateOption {
  key: string;
  label: string;
  applicationId: string;
  certificateId: string;
  certificateNumber: string | null;
  allocationId: string;
  quotaPlanId: number;
  salesPlanId: number;
  mineral: string;
  unit: string;
  maxQuantity: number;
  decisionNo: string | null;
  decisionDate: string | null;
}

function firstString(...values: unknown[]): string | null {
  for (const value of values) {
    if (value == null) continue;
    const text = String(value).trim();
    if (text) return text;
  }
  return null;
}

function normalizeStatus(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function unwrapData<T>(payload: unknown): T {
  const data = (payload as { data?: T })?.data;
  return (data ?? payload) as T;
}

function requestIdFrom(detail: unknown): string | null {
  const row = unwrapData<any>(detail);
  const id = row?.request?.id ?? row?.id ?? row?.requestId ?? row?.request_id;
  return id ? String(id) : null;
}

function lockVersionFrom(detail: unknown): number | undefined {
  const row = unwrapData<any>(detail);
  const raw =
    row?.request?.lockVersion ??
    row?.request?.lock_version ??
    row?.lockVersion ??
    row?.lock_version;
  const version = Number(raw);
  return Number.isFinite(version) ? version : undefined;
}

function buildCompanyQuery(companyId: number | null, tin: string | null): string {
  const params = new URLSearchParams({ pageSize: "100" });
  if (companyId != null) params.set("companyId", String(companyId));
  if (tin) params.set("tin", tin);
  return params.toString();
}

async function fetchReadiness(
  applicationId: string,
): Promise<QualityInspectionReadiness | null> {
  try {
    const payload = await apiJson<unknown>(
      `/api/annual-plan-applications/${encodeURIComponent(applicationId)}/quality-inspection-readiness`,
    );
    return unwrapData<QualityInspectionReadiness>(payload);
  } catch {
    return null;
  }
}

async function fetchQualityCreateOptions(
  companyId: number | null,
  tin: string | null,
): Promise<QualityCreateOption[]> {
  const query = buildCompanyQuery(companyId, tin);
  const [quotaPlans, quotaSales] = await Promise.all([
    fetchAllPages<QuotaPlanRow>(`/api/quota-plans?${query}`),
    fetchAllPages<QuotaSaleRow>(`/api/quota-sales?${query}`),
  ]);

  const planById = new Map<number, QuotaPlanRow>();
  for (const plan of quotaPlans) {
    const id = toNumber(plan.id);
    if (id != null) planById.set(id, plan);
  }

  const applicationIds = Array.from(
    new Set(
      quotaPlans
        .map((plan) =>
          firstString(plan.annualPlanApplicationId, plan.annual_plan_application_id),
        )
        .filter((id): id is string => Boolean(id)),
    ),
  );
  const readinessRows = await Promise.all(applicationIds.map(fetchReadiness));
  const readinessByApplication = new Map<string, QualityInspectionReadiness>();
  for (const readiness of readinessRows) {
    if (readiness?.ready && readiness.certificate?.id) {
      readinessByApplication.set(readiness.applicationId, readiness);
    }
  }

  const options: QualityCreateOption[] = [];
  for (const sale of quotaSales) {
    if (normalizeStatus(sale.approvalStatus ?? sale.approval_status) !== "approved") {
      continue;
    }
    const salesPlanId = toNumber(sale.id);
    const quotaPlanId = toNumber(sale.quotaPlanId ?? sale.quota_plan_id);
    if (salesPlanId == null || quotaPlanId == null) continue;

    const plan = planById.get(quotaPlanId);
    const applicationId = firstString(
      plan?.annualPlanApplicationId,
      plan?.annual_plan_application_id,
    );
    if (!applicationId) continue;

    const readiness = readinessByApplication.get(applicationId);
    if (!readiness?.certificate?.id) continue;

    const allocation = readiness.allocations.find(
      (item) => Number(item.quotaPlanId) === quotaPlanId,
    );
    if (!allocation) continue;

    const mineral =
      firstString(allocation.mineral, sale.mineralType, sale.mineral_type) ?? "—";
    const unit = firstString(allocation.unit, sale.unit, plan?.unit) ?? "";
    const maxQuantity =
      toNumber(sale.qtyTotal ?? sale.qty_total) ??
      toNumber(allocation.approvedQuantity) ??
      0;
    const decisionNo = firstString(sale.decisionNo, sale.decision_no);
    const decisionDate = firstString(sale.decisionDate, sale.decision_date);
    const certificateNumber = readiness.certificate.number ?? null;

    options.push({
      key: `${applicationId}:${quotaPlanId}:${salesPlanId}`,
      label: [
        mineral,
        `${toDisplayNumber(maxQuantity)} ${unit}`.trim(),
        decisionNo,
        certificateNumber,
      ]
        .filter(Boolean)
        .join(" · "),
      applicationId,
      certificateId: readiness.certificate.id,
      certificateNumber,
      allocationId: allocation.id,
      quotaPlanId,
      salesPlanId,
      mineral,
      unit,
      maxQuantity,
      decisionNo,
      decisionDate,
    });
  }

  return options.sort((a, b) => b.salesPlanId - a.salesPlanId);
}

function getErrorMessage(err: unknown): string {
  return err instanceof Error ? err.message : "Unexpected error";
}

export function MineralQualityCreatePage() {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "lo";
  const { toast } = useToast();
  const myCompany = useMyCompany();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();
  const [form, setForm] = useState({
    optionKey: "",
    requestedQuantity: "",
    route: "",
    transportMode: "road",
    vehicleType: "truck",
    destinationCountry: "",
    buyer: "",
    mineHeadPrice: "",
    priceCurrency: "LAK",
  });

  const optionsQ = useQuery({
    queryKey: [
      "/api/quality-inspection-requests/create-options",
      myCompany.companyId,
      myCompany.tin,
    ],
    queryFn: () => fetchQualityCreateOptions(myCompany.companyId, myCompany.tin),
    enabled: !myCompany.isLoading,
    staleTime: 60_000,
  });
  const options = optionsQ.data ?? [];
  const selectedOption = options.find((item) => item.key === form.optionKey) ?? null;

  useEffect(() => {
    if (form.optionKey || !options[0]) return;
    setForm((prev) => ({
      ...prev,
      optionKey: options[0].key,
      requestedQuantity: options[0].maxQuantity > 0 ? String(options[0].maxQuantity) : "",
    }));
  }, [form.optionKey, options]);

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!selectedOption) {
        throw new Error(
          lang === "lo"
            ? "ກະລຸນາເລືອກແຜນຈຳໜ່າຍທີ່ພ້ອມສົ່ງກວດ"
            : "Please select an inspection-ready sales plan",
        );
      }
      const requestedQuantity = Number(form.requestedQuantity);
      if (!Number.isFinite(requestedQuantity) || requestedQuantity <= 0) {
        throw new Error(
          lang === "lo"
            ? "ກະລຸນາລະບຸປະລິມານທີ່ຈະສົ່ງກວດ"
            : "Please enter a requested quantity",
        );
      }
      if (selectedOption.maxQuantity > 0 && requestedQuantity > selectedOption.maxQuantity) {
        throw new Error(
          lang === "lo"
            ? "ປະລິມານທີ່ສົ່ງກວດເກີນແຜນຈຳໜ່າຍທີ່ອະນຸມັດ"
            : "Requested quantity exceeds the approved sales plan",
        );
      }
      const mineHeadPrice = Number(form.mineHeadPrice);
      if (!form.buyer.trim() || !Number.isFinite(mineHeadPrice) || mineHeadPrice <= 0) {
        throw new Error(
          lang === "lo"
            ? "ກະລຸນາລະບຸຜູ້ຊື້ ແລະ ລາຄາໜ້າບໍ່"
            : "Please enter buyer and mine-head price",
        );
      }

      const created = await apiJson("/api/quality-inspection-requests", {
        method: "POST",
        json: {
          requestedQuantity: String(requestedQuantity),
          certificateId: selectedOption.certificateId,
          allocationId: selectedOption.allocationId,
          salesPlanId: selectedOption.salesPlanId,
          route: form.route.trim() || null,
          transportMode: form.transportMode.trim() || null,
          vehicleType: form.vehicleType.trim() || null,
          destinationCountry: form.destinationCountry.trim() || null,
          buyer: form.buyer.trim(),
          mineHeadPrice: String(mineHeadPrice),
          priceCurrency: form.priceCurrency.trim() || "LAK",
        },
      });
      const requestId = requestIdFrom(created);
      if (!requestId) throw new Error("Missing quality request id");
      const expectedVersion = lockVersionFrom(created);
      await apiJson(
        `/api/quality-inspection-requests/${encodeURIComponent(requestId)}/submit`,
        {
          method: "POST",
          json: expectedVersion != null ? { expectedVersion } : {},
        },
      );
      return { requestId };
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["/api/quality-inspection-requests/me"],
      });
      await queryClient.invalidateQueries({
        queryKey: ["/api/quality-inspection-requests/create-options"],
      });
      toast({
        title:
          lang === "lo"
            ? "ສົ່ງຄຳຮ້ອງກວດຄຸນນະພາບແລ້ວ"
            : "Quality inspection request submitted",
      });
      navigate("/mineral-quality");
    },
    onError: (err) =>
      toast({
        title:
          lang === "lo"
            ? "ສົ່ງຄຳຮ້ອງບໍ່ສຳເລັດ"
            : "Quality request failed",
        description: getErrorMessage(err),
        variant: "destructive" as any,
      }),
  });

  return (
    <div className="min-h-screen flex-1 bg-[#f8faff] pt-[64px] dark:bg-[#0f111a]">
      <div className="sticky top-[64px] z-10 flex flex-col gap-3 bg-[#f8faff]/95 px-3 pb-3 pt-4 backdrop-blur dark:bg-[#0f111a]/95 sm:px-6">
        <nav className="flex items-center gap-2 text-sm text-[#64748b] dark:text-[#94a3b8]">
          <span>{lang === "lo" ? "ໜ້າຫຼັກ" : "Home"}</span>
          <span>&gt;</span>
          <span>{lang === "lo" ? "ຄຸ້ມຄອງແຮ່ທາດ" : "Mineral operations"}</span>
          <span>&gt;</span>
          <span>{lang === "lo" ? "ຄຸນນະພາບແຮ່" : "Mineral quality"}</span>
          <span>&gt;</span>
          <span className="font-medium text-[#4f46e5]">
            {lang === "lo" ? "ສົ່ງຄຳຮ້ອງ" : "Create request"}
          </span>
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#1e293b] dark:text-white">
              {lang === "lo"
                ? "ສົ່ງຄຳຮ້ອງກວດຄຸນນະພາບແຮ່"
                : "Request Mineral Quality Inspection"}
            </h1>
            <p className="mt-1 text-sm text-[#64748b] dark:text-[#94a3b8]">
              {myCompany.companyName ||
                (lang === "lo" ? "ບໍລິສັດຂອງທ່ານ" : "Your company")}
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/mineral-quality")}
            className="gap-2"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            {lang === "lo" ? "ກັບຄືນ" : "Back"}
          </Button>
        </div>
      </div>

      <main className="px-3 py-5 sm:px-6">
        {options.length === 0 && !optionsQ.isLoading ? (
          <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            <div className="flex items-start gap-2">
              <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {lang === "lo"
                  ? "ຍັງບໍ່ມີແຜນຈຳໜ່າຍທີ່ພ້ອມສົ່ງກວດ: ຕ້ອງມີໃບຢັ້ງຢືນແຜນປະຈຳປີ, allocation ແລະ sales plan ທີ່ອະນຸມັດແລ້ວ"
                  : "No inspection-ready sales plan is available. You need an issued annual certificate, active allocation and approved sales plan."}
              </span>
            </div>
          </div>
        ) : null}

        <Card className="border border-[#e2e8f0] bg-white p-5 dark:border-[#334155] dark:bg-[#1a1d2e]">
          <div className="mb-4 flex items-center gap-2">
            <FlaskConicalIcon className="h-5 w-5 text-[#4f46e5]" />
            <h2 className="font-semibold text-[#1e293b] dark:text-white">
              {lang === "lo" ? "ຟອມຄຳຮ້ອງ Flow 02" : "Flow 02 Request Form"}
            </h2>
          </div>

          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <label className="flex flex-col gap-1 text-sm xl:col-span-2">
              <span className="text-[#64748b] dark:text-[#94a3b8]">
                {lang === "lo" ? "ແຜນຈຳໜ່າຍທີ່ຈະສົ່ງກວດ" : "Sales plan for inspection"}
              </span>
              <select
                value={form.optionKey}
                onChange={(event) => {
                  const next = options.find((item) => item.key === event.target.value);
                  setForm({
                    ...form,
                    optionKey: event.target.value,
                    requestedQuantity:
                      next?.maxQuantity && next.maxQuantity > 0
                        ? String(next.maxQuantity)
                        : "",
                  });
                }}
                className="h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-sm text-[#1e293b] dark:border-[#334155] dark:bg-[#12141f] dark:text-white"
              >
                <option value="">
                  {lang === "lo" ? "ເລືອກແຜນຈຳໜ່າຍ" : "Select sales plan"}
                </option>
                {options.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[#64748b] dark:text-[#94a3b8]">
                {lang === "lo" ? "ປະລິມານສົ່ງກວດ" : "Requested quantity"}
              </span>
              <Input
                value={form.requestedQuantity}
                onChange={(event) =>
                  setForm({ ...form, requestedQuantity: event.target.value })
                }
                inputMode="decimal"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[#64748b] dark:text-[#94a3b8]">
                {lang === "lo" ? "ສະກຸນເງິນ" : "Currency"}
              </span>
              <select
                value={form.priceCurrency}
                onChange={(event) =>
                  setForm({ ...form, priceCurrency: event.target.value })
                }
                className="h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-sm text-[#1e293b] dark:border-[#334155] dark:bg-[#12141f] dark:text-white"
              >
                <option value="LAK">LAK</option>
                <option value="USD">USD</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[#64748b] dark:text-[#94a3b8]">
                {lang === "lo" ? "ຜູ້ຊື້" : "Buyer"}
              </span>
              <Input
                value={form.buyer}
                onChange={(event) => setForm({ ...form, buyer: event.target.value })}
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[#64748b] dark:text-[#94a3b8]">
                {lang === "lo" ? "ລາຄາໜ້າບໍ່" : "Mine-head price"}
              </span>
              <Input
                value={form.mineHeadPrice}
                onChange={(event) =>
                  setForm({ ...form, mineHeadPrice: event.target.value })
                }
                inputMode="decimal"
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[#64748b] dark:text-[#94a3b8]">
                {lang === "lo" ? "ເສັ້ນທາງ" : "Route"}
              </span>
              <Input
                value={form.route}
                onChange={(event) => setForm({ ...form, route: event.target.value })}
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[#64748b] dark:text-[#94a3b8]">
                {lang === "lo" ? "ວິທີຂົນສົ່ງ" : "Transport mode"}
              </span>
              <select
                value={form.transportMode}
                onChange={(event) =>
                  setForm({ ...form, transportMode: event.target.value })
                }
                className="h-10 rounded-md border border-[#e2e8f0] bg-white px-3 text-sm text-[#1e293b] dark:border-[#334155] dark:bg-[#12141f] dark:text-white"
              >
                <option value="road">{lang === "lo" ? "ທາງບົກ" : "Road"}</option>
                <option value="rail">{lang === "lo" ? "ລົດໄຟ" : "Rail"}</option>
                <option value="river">{lang === "lo" ? "ທາງນ້ຳ" : "River"}</option>
              </select>
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[#64748b] dark:text-[#94a3b8]">
                {lang === "lo" ? "ປະເພດພາຫະນະ" : "Vehicle type"}
              </span>
              <Input
                value={form.vehicleType}
                onChange={(event) =>
                  setForm({ ...form, vehicleType: event.target.value })
                }
              />
            </label>

            <label className="flex flex-col gap-1 text-sm">
              <span className="text-[#64748b] dark:text-[#94a3b8]">
                {lang === "lo" ? "ປະເທດປາຍທາງ" : "Destination country"}
              </span>
              <Input
                value={form.destinationCountry}
                onChange={(event) =>
                  setForm({ ...form, destinationCountry: event.target.value })
                }
              />
            </label>
          </div>

          {selectedOption ? (
            <div className="mt-4 rounded-lg border border-[#e2e8f0] bg-[#f8faff] px-4 py-3 text-xs text-[#64748b] dark:border-[#334155] dark:bg-[#12141f] dark:text-[#94a3b8]">
              <div className="grid gap-2 md:grid-cols-4">
                <span>
                  {lang === "lo" ? "ແຮ່" : "Mineral"}:{" "}
                  <b className="text-[#1e293b] dark:text-white">{selectedOption.mineral}</b>
                </span>
                <span>
                  {lang === "lo" ? "ໃບຢັ້ງຢືນ" : "Certificate"}:{" "}
                  <b className="text-[#1e293b] dark:text-white">
                    {selectedOption.certificateNumber ?? selectedOption.certificateId.slice(0, 8)}
                  </b>
                </span>
                <span>
                  {lang === "lo" ? "ປະລິມານແຜນ" : "Plan quantity"}:{" "}
                  <b className="text-[#1e293b] dark:text-white">
                    {toDisplayNumber(selectedOption.maxQuantity)} {selectedOption.unit}
                  </b>
                </span>
                <span>
                  {lang === "lo" ? "ວັນທີແຜນ" : "Plan date"}:{" "}
                  <b className="text-[#1e293b] dark:text-white">
                    {formatDate(selectedOption.decisionDate)}
                  </b>
                </span>
              </div>
            </div>
          ) : null}

          <div className="mt-5 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate("/mineral-quality")}
            >
              {lang === "lo" ? "ຍົກເລີກ" : "Cancel"}
            </Button>
            <Button
              type="button"
              className="gap-2 bg-[#4f46e5] text-white hover:bg-[#4338ca]"
              disabled={createMutation.isPending || options.length === 0}
              onClick={() => createMutation.mutate()}
              data-testid="btn-submit-mineral-quality"
            >
              <SaveIcon className="h-4 w-4" />
              {createMutation.isPending
                ? lang === "lo"
                  ? "ກຳລັງສົ່ງ..."
                  : "Submitting..."
                : lang === "lo"
                  ? "ສົ່ງຄຳຮ້ອງກວດ"
                  : "Submit inspection request"}
            </Button>
          </div>
        </Card>
      </main>
    </div>
  );
}
