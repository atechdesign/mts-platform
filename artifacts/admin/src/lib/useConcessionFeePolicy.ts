import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchSystemConfig } from "@/lib/systemConfig";

export type ConcessionPenaltyBase = "total" | "outstanding" | "annual";
export type ConcessionPenaltyStartFrom =
  | "contract_start"
  | "due_date"
  | "due_date_plus"
  | "contractStart"
  | "dueDate";
export type ConcessionPenaltyMonthBasis = "30days" | "calendar";

export interface ConcessionFeePolicy {
  noticeLeadMonths: number;
  penaltyRatePctPerMonth: number;
  penaltyBase: ConcessionPenaltyBase;
  penaltyCapEnabled: boolean;
  penaltyCapPct: number;
  penaltyStartFrom: ConcessionPenaltyStartFrom;
  penaltyMonthBasis: ConcessionPenaltyMonthBasis;
  usdToLakRate: number;
}

export interface ConcessionPenaltyResult {
  monthsLate: number;
  penaltyUSD: number;
  capped: boolean;
}

export const DEFAULT_CONCESSION_FEE_POLICY: ConcessionFeePolicy = {
  noticeLeadMonths: 3,
  penaltyRatePctPerMonth: 0.1,
  penaltyBase: "total",
  penaltyCapEnabled: false,
  penaltyCapPct: 100,
  penaltyStartFrom: "contract_start",
  penaltyMonthBasis: "30days",
  usdToLakRate: 21_000,
};

function toFiniteNumber(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function normalizePolicy(
  value: Partial<ConcessionFeePolicy> | null | undefined,
): ConcessionFeePolicy {
  const raw = value && typeof value === "object" ? value : {};
  const penaltyBase =
    raw.penaltyBase === "outstanding" || raw.penaltyBase === "annual"
      ? raw.penaltyBase
      : "total";
  const penaltyStartFrom =
    raw.penaltyStartFrom === "dueDate" || raw.penaltyStartFrom === "due_date"
      ? "due_date"
      : raw.penaltyStartFrom === "due_date_plus"
        ? "due_date_plus"
        : "contract_start";
  const penaltyMonthBasis =
    raw.penaltyMonthBasis === "calendar" ? "calendar" : "30days";

  return {
    noticeLeadMonths: Math.max(
      0,
      toFiniteNumber(
        raw.noticeLeadMonths,
        DEFAULT_CONCESSION_FEE_POLICY.noticeLeadMonths,
      ),
    ),
    penaltyRatePctPerMonth: Math.max(
      0,
      toFiniteNumber(
        raw.penaltyRatePctPerMonth,
        DEFAULT_CONCESSION_FEE_POLICY.penaltyRatePctPerMonth,
      ),
    ),
    penaltyBase,
    penaltyCapEnabled: Boolean(raw.penaltyCapEnabled),
    penaltyCapPct: Math.max(
      0,
      toFiniteNumber(
        raw.penaltyCapPct,
        DEFAULT_CONCESSION_FEE_POLICY.penaltyCapPct,
      ),
    ),
    penaltyStartFrom,
    penaltyMonthBasis,
    usdToLakRate: Math.max(
      1,
      toFiniteNumber(
        raw.usdToLakRate,
        DEFAULT_CONCESSION_FEE_POLICY.usdToLakRate,
      ),
    ),
  };
}

export function computeDueDate(
  contractStart: string,
  noticeLeadMonths: number,
): Date {
  const parsed = new Date(contractStart);
  const due = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  due.setMonth(due.getMonth() - Math.max(0, noticeLeadMonths));
  return due;
}

function diffMonths(from: Date, to: Date): number {
  const diffMs = to.getTime() - from.getTime();
  if (diffMs <= 0) return 0;
  return diffMs / (1000 * 60 * 60 * 24 * 30.4375);
}

function diffCalendarMonths(from: Date, to: Date): number {
  if (to.getTime() <= from.getTime()) return 0;
  const yearMonths =
    (to.getFullYear() - from.getFullYear()) * 12 +
    (to.getMonth() - from.getMonth());
  const dayFraction =
    (to.getDate() - from.getDate()) /
    new Date(to.getFullYear(), to.getMonth() + 1, 0).getDate();
  return Math.max(0, yearMonths + dayFraction);
}

export function computePenaltyUSD({
  contractStart,
  totalValueUSD,
  outstandingUSD,
  policy,
  asOf = new Date(),
}: {
  contractStart: string;
  totalValueUSD: number;
  outstandingUSD?: number;
  policy: ConcessionFeePolicy;
  asOf?: Date;
}): ConcessionPenaltyResult {
  const valueUSD = Math.max(0, Number(totalValueUSD) || 0);
  const unpaidUSD = Math.max(0, Number(outstandingUSD ?? totalValueUSD) || 0);
  if (valueUSD <= 0 || unpaidUSD <= 0) {
    return { monthsLate: 0, penaltyUSD: 0, capped: false };
  }

  const contractStartDate = new Date(contractStart);
  if (Number.isNaN(contractStartDate.getTime())) {
    return { monthsLate: 0, penaltyUSD: 0, capped: false };
  }

  const penaltyStart =
    policy.penaltyStartFrom === "dueDate" ||
    policy.penaltyStartFrom === "due_date"
      ? computeDueDate(contractStart, policy.noticeLeadMonths)
      : policy.penaltyStartFrom === "due_date_plus"
        ? // "due date + grace": start from the due date, then add the
          // notice-lead grace period. Previously this enum value fell through
          // to the contract_start branch silently. With computeDueDate
          // subtracting leadMonths, due date + leadMonths nets back to the
          // contract start, so the charged amount is unchanged — but the
          // branch is now explicit. NOTE: if "due_date_plus" is meant to
          // differ from contract_start, add a dedicated graceMonths field to
          // the policy and use it here instead of noticeLeadMonths.
          (() => {
            const d = computeDueDate(contractStart, policy.noticeLeadMonths);
            d.setMonth(d.getMonth() + Math.max(0, policy.noticeLeadMonths));
            return d;
          })()
        : contractStartDate;
  const monthsLate =
    policy.penaltyMonthBasis === "calendar"
      ? diffCalendarMonths(penaltyStart, asOf)
      : diffMonths(penaltyStart, asOf);
  const penaltyBaseUSD =
    policy.penaltyBase === "outstanding" ? unpaidUSD : valueUSD;
  const rawPenaltyUSD =
    penaltyBaseUSD * (policy.penaltyRatePctPerMonth / 100) * monthsLate;
  const capUSD = penaltyBaseUSD * (policy.penaltyCapPct / 100);
  const capped = policy.penaltyCapEnabled && rawPenaltyUSD > capUSD;

  return {
    monthsLate,
    penaltyUSD: capped ? capUSD : rawPenaltyUSD,
    capped,
  };
}

export function useConcessionFeePolicy(): ConcessionFeePolicy {
  const { data } = useQuery<Partial<ConcessionFeePolicy> | null>({
    queryKey: ["/api/system-config", "concession_fee_policy"],
    queryFn: () => fetchSystemConfig("concession_fee_policy"),
    staleTime: 30_000,
  });

  return useMemo(() => normalizePolicy(data), [data]);
}
