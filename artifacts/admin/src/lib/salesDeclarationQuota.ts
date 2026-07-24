export interface SalesPlanForDeclaration {
  id?: number | string | null;
  quotaPlanId?: number | string | null;
  quota_plan_id?: number | string | null;
  companyId?: number | string | null;
  company_id?: number | string | null;
  companyName?: string | null;
  company_name?: string | null;
  year?: number | string | null;
  mineralType?: string | null;
  mineral_type?: string | null;
  approvalStatus?: string | null;
  approval_status?: string | null;
  decisionNo?: string | null;
  decision_no?: string | null;
  unit?: string | null;
  qtyTotal?: number | string | null;
  qty_total?: number | string | null;
  qtyExport?: number | string | null;
  qty_export?: number | string | null;
  qtyDomestic?: number | string | null;
  qty_domestic?: number | string | null;
}

export interface AnnualQuotaForDeclaration {
  id?: number | string | null;
  companyId?: number | string | null;
  company_id?: number | string | null;
  companyName?: string | null;
  company_name?: string | null;
  year?: number | string | null;
  mineralType?: string | null;
  mineral_type?: string | null;
  approvalStatus?: string | null;
  approval_status?: string | null;
  status?: string | null;
  seqNo?: string | null;
  seq_no?: string | null;
  certNo?: string | null;
  cert_no?: string | null;
  agreementNo?: string | null;
  agreement_no?: string | null;
  unit?: string | null;
  planAmount?: number | string | null;
  plan_amount?: number | string | null;
  quantityRemaining?: number | string | null;
  quantity_remaining?: number | string | null;
}

export interface SalesDeclarationUsageRow {
  id?: number | string | null;
  salesPlanId?: number | string | null;
  sales_plan_id?: number | string | null;
  volume?: number | string | null;
  qty?: number | string | null;
  approvalStatus?: string | null;
  approval_status?: string | null;
  status?: string | null;
}

export interface SalesPlanQuotaSnapshot {
  planQuantity: number;
  declaredQuantity: number;
  remainingQuantity: number;
  requestedQuantity: number;
  remainingAfterRequest: number;
  exceedsRemaining: boolean;
  unit: string;
}

export interface SalesPlanQuotaLabelInput {
  planQuantity: number;
  declaredQuantity?: number;
  remainingQuantity: number;
}

function toNumber(value: unknown): number {
  const n = Number(String(value ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function normalizeId(value: unknown): number | null {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function getPlanId(plan: SalesPlanForDeclaration): number | null {
  return normalizeId(plan.id);
}

function getPlanAnnualQuotaId(plan: SalesPlanForDeclaration): number | null {
  return normalizeId(plan.quotaPlanId ?? plan.quota_plan_id);
}

function getPlanCompanyId(plan: SalesPlanForDeclaration): number | null {
  return normalizeId(plan.companyId ?? plan.company_id);
}

function getPlanMineral(plan: SalesPlanForDeclaration): string {
  return String(plan.mineralType ?? plan.mineral_type ?? "").trim();
}

function getPlanYear(plan: SalesPlanForDeclaration): number | null {
  const year = Number(plan.year);
  return Number.isFinite(year) && year > 0 ? year : null;
}

function getPlanApprovalStatus(plan: SalesPlanForDeclaration): string {
  return normalizeText(plan.approvalStatus ?? plan.approval_status);
}

function getAnnualQuotaId(quota: AnnualQuotaForDeclaration): number | null {
  return normalizeId(quota.id);
}

function getAnnualQuotaCompanyId(
  quota: AnnualQuotaForDeclaration,
): number | null {
  return normalizeId(quota.companyId ?? quota.company_id);
}

function getAnnualQuotaMineral(quota: AnnualQuotaForDeclaration): string {
  return String(quota.mineralType ?? quota.mineral_type ?? "").trim();
}

function getAnnualQuotaYear(quota: AnnualQuotaForDeclaration): number | null {
  const year = Number(quota.year);
  return Number.isFinite(year) && year > 0 ? year : null;
}

function getAnnualQuotaApprovalStatus(
  quota: AnnualQuotaForDeclaration,
): string {
  return normalizeText(quota.approvalStatus ?? quota.approval_status);
}

export function normalizeSalesPlanUnit(unit: unknown): string {
  const normalized = normalizeText(unit);
  if (!normalized) return "ton";
  if (
    normalized === "ton" ||
    normalized === "tons" ||
    normalized === "tonne" ||
    normalized === "tonnes" ||
    normalized.includes("ໂຕນ") ||
    normalized.includes("ຕັນ")
  ) {
    return "ton";
  }
  if (
    normalized === "kg" ||
    normalized.includes("kilo") ||
    normalized.includes("kilogram") ||
    normalized.includes("ກິໂລ")
  ) {
    return "kg";
  }
  if (normalized === "oz" || normalized.includes("ounce")) return "oz";
  return String(unit ?? "").trim() || "ton";
}

export function getSalesPlanQuantity(plan: SalesPlanForDeclaration): number {
  const total = toNumber(plan.qtyTotal ?? plan.qty_total);
  if (total > 0) return total;
  return (
    toNumber(plan.qtyExport ?? plan.qty_export) +
    toNumber(plan.qtyDomestic ?? plan.qty_domestic)
  );
}

export function getAnnualQuotaQuantity(quota: AnnualQuotaForDeclaration): number {
  return toNumber(quota.planAmount ?? quota.plan_amount);
}

export function getAnnualQuotaRemaining(
  quota: AnnualQuotaForDeclaration,
): number {
  const explicit = quota.quantityRemaining ?? quota.quantity_remaining;
  if (explicit != null && String(explicit).trim() !== "") return toNumber(explicit);
  return getAnnualQuotaQuantity(quota);
}

export function filterAnnualQuotasForDeclaration(
  quotas: AnnualQuotaForDeclaration[],
  opts: {
    companyId?: number | string | null;
    companyName?: string | null;
    year: number;
    mineralType?: string | null;
  },
): AnnualQuotaForDeclaration[] {
  const targetCompanyId = normalizeId(opts.companyId);
  const targetCompanyName = normalizeText(opts.companyName);
  const targetMineral = normalizeText(opts.mineralType);

  return quotas
    .filter((quota) => {
      if (getAnnualQuotaApprovalStatus(quota) !== "approved") return false;
      if (getAnnualQuotaYear(quota) !== opts.year) return false;
      if (normalizeText(quota.status) === "cancelled") return false;

      const quotaCompanyId = getAnnualQuotaCompanyId(quota);
      if (targetCompanyId && quotaCompanyId) {
        if (targetCompanyId !== quotaCompanyId) return false;
      } else if (targetCompanyName) {
        const quotaCompanyName = normalizeText(
          quota.companyName ?? quota.company_name,
        );
        if (quotaCompanyName !== targetCompanyName) return false;
      } else {
        return false;
      }

      if (
        targetMineral &&
        normalizeText(getAnnualQuotaMineral(quota)) !== targetMineral
      ) {
        return false;
      }

      return getAnnualQuotaQuantity(quota) > 0;
    })
    .sort((a, b) => {
      const mineralCompare = getAnnualQuotaMineral(a).localeCompare(
        getAnnualQuotaMineral(b),
      );
      if (mineralCompare !== 0) return mineralCompare;
      return (getAnnualQuotaId(a) ?? 0) - (getAnnualQuotaId(b) ?? 0);
    });
}

export function filterSalesPlansForDeclaration(
  plans: SalesPlanForDeclaration[],
  opts: {
    companyId?: number | string | null;
    companyName?: string | null;
    year: number;
    mineralType?: string | null;
    annualQuotaId?: number | string | null;
  },
): SalesPlanForDeclaration[] {
  const targetCompanyId = normalizeId(opts.companyId);
  const targetCompanyName = normalizeText(opts.companyName);
  const targetMineral = normalizeText(opts.mineralType);
  const targetAnnualQuotaId = normalizeId(opts.annualQuotaId);

  return plans
    .filter((plan) => {
      if (getPlanApprovalStatus(plan) !== "approved") return false;
      if (getPlanYear(plan) !== opts.year) return false;
      if (
        targetAnnualQuotaId &&
        getPlanAnnualQuotaId(plan) !== targetAnnualQuotaId
      ) {
        return false;
      }

      const planCompanyId = getPlanCompanyId(plan);
      if (targetCompanyId && planCompanyId) {
        if (targetCompanyId !== planCompanyId) return false;
      } else if (targetCompanyName) {
        const planCompanyName = normalizeText(
          plan.companyName ?? plan.company_name,
        );
        if (planCompanyName !== targetCompanyName) return false;
      } else {
        return false;
      }

      if (targetMineral && normalizeText(getPlanMineral(plan)) !== targetMineral) {
        return false;
      }

      return getSalesPlanQuantity(plan) > 0;
    })
    .sort((a, b) => {
      const mineralCompare = getPlanMineral(a).localeCompare(getPlanMineral(b));
      if (mineralCompare !== 0) return mineralCompare;
      return (getPlanId(a) ?? 0) - (getPlanId(b) ?? 0);
    });
}

export function getDeclaredQuantityForSalesPlan(
  declarations: SalesDeclarationUsageRow[],
  salesPlanId: number | string | null | undefined,
): number {
  const targetId = normalizeId(salesPlanId);
  if (!targetId) return 0;

  return declarations.reduce((sum, declaration) => {
    const declarationPlanId = normalizeId(
      declaration.salesPlanId ?? declaration.sales_plan_id,
    );
    if (declarationPlanId !== targetId) return sum;

    const approvalStatus = normalizeText(
      declaration.approvalStatus ?? declaration.approval_status,
    );
    const status = normalizeText(declaration.status);
    if (approvalStatus === "rejected" || status === "rejected") return sum;

    return sum + toNumber(declaration.volume ?? declaration.qty);
  }, 0);
}

export function buildSelectedSalesPlanQuota(args: {
  salesPlan: SalesPlanForDeclaration | null | undefined;
  declarations: SalesDeclarationUsageRow[];
  requestedVolume: number | string | null | undefined;
}): SalesPlanQuotaSnapshot | null {
  if (!args.salesPlan) return null;

  const planQuantity = getSalesPlanQuantity(args.salesPlan);
  const declaredQuantity = getDeclaredQuantityForSalesPlan(
    args.declarations,
    args.salesPlan.id,
  );
  const requestedQuantity = Math.max(0, toNumber(args.requestedVolume));
  const remainingQuantity = Math.max(0, planQuantity - declaredQuantity);
  const remainingAfterRequest = Math.max(
    0,
    remainingQuantity - requestedQuantity,
  );

  return {
    planQuantity,
    declaredQuantity,
    remainingQuantity,
    requestedQuantity,
    remainingAfterRequest,
    exceedsRemaining:
      requestedQuantity > 0 && requestedQuantity > remainingQuantity,
    unit: normalizeSalesPlanUnit(args.salesPlan.unit),
  };
}

export function buildSalesDeclarationQuotaPayload(
  salesPlan: SalesPlanForDeclaration,
  annualQuotaId?: number | string | null,
): {
  salesPlanId: number;
  quotaSaleId: number;
  annualQuotaId?: number;
  requireApprovedSalesPlan: true;
  companyId?: number;
  mineralType?: string;
  unit?: string;
} {
  const id = getPlanId(salesPlan);
  if (!id) {
    throw new Error("SALES_PLAN_REQUIRED");
  }

  const companyId = getPlanCompanyId(salesPlan);
  const mineralType = getPlanMineral(salesPlan);
  const selectedAnnualQuotaId =
    normalizeId(annualQuotaId) ?? getPlanAnnualQuotaId(salesPlan);

  return {
    salesPlanId: id,
    quotaSaleId: id,
    ...(selectedAnnualQuotaId ? { annualQuotaId: selectedAnnualQuotaId } : {}),
    requireApprovedSalesPlan: true,
    ...(companyId ? { companyId } : {}),
    ...(mineralType ? { mineralType } : {}),
    unit: normalizeSalesPlanUnit(salesPlan.unit),
  };
}

export function formatAnnualQuotaOptionLabel(
  annualQuota: AnnualQuotaForDeclaration,
): string {
  const ref = String(
    annualQuota.certNo ??
      annualQuota.cert_no ??
      annualQuota.seqNo ??
      annualQuota.seq_no ??
      annualQuota.agreementNo ??
      annualQuota.agreement_no ??
      annualQuota.id ??
      "",
  ).trim();
  const mineral = getAnnualQuotaMineral(annualQuota) || "—";
  const unit = normalizeSalesPlanUnit(annualQuota.unit);
  const planQuantity = getAnnualQuotaQuantity(annualQuota).toLocaleString(
    "en-US",
    { maximumFractionDigits: 2 },
  );
  const remainingQuantity = getAnnualQuotaRemaining(annualQuota).toLocaleString(
    "en-US",
    { maximumFractionDigits: 2 },
  );

  return `${ref || `AQ-${annualQuota.id}`} · ${mineral} · ${planQuantity} ${unit} · ຄົງເຫຼືອ ${remainingQuantity} ${unit}`;
}

export function formatSalesPlanOptionLabel(
  salesPlan: SalesPlanForDeclaration,
  quota: SalesPlanQuotaLabelInput,
): string {
  const decisionNo = String(
    salesPlan.decisionNo ?? salesPlan.decision_no ?? salesPlan.id ?? "",
  ).trim();
  const mineral = getPlanMineral(salesPlan) || "—";
  const unit = normalizeSalesPlanUnit(salesPlan.unit);
  const planQuantity = quota.planQuantity.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  });
  const remainingQuantity = quota.remainingQuantity.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  });

  return `${decisionNo || `SP-${salesPlan.id}`} · ${mineral} · ${planQuantity} ${unit} · ຄົງເຫຼືອ ${remainingQuantity} ${unit}`;
}
