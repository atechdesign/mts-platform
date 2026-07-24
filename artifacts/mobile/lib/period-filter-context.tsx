import React, { createContext, useContext, useState, ReactNode, useCallback } from "react";

/**
 * Period filter — page-level shared state that controls the time scope
 * of all dashboard widgets (KPI cards, charts, stats grid, etc.).
 *
 * Mounted once near the page root via PeriodFilterProvider. Consumed by
 * any descendant via usePeriodFilter().
 */

export type RevPeriod = "today" | "month" | "year";

export interface PeriodFilter {
  period: RevPeriod;
  year: number;
}

interface ContextValue {
  filter: PeriodFilter;
  setPeriod: (p: RevPeriod) => void;
  setYear: (y: number) => void;
  setFilter: (f: PeriodFilter) => void;
}

const Ctx = createContext<ContextValue | null>(null);

export const DEFAULT_PERIOD_FILTER: PeriodFilter = { period: "month", year: 2026 };
export const PERIOD_FILTER_YEAR_OPTS = [2026, 2025, 2024, 2023, 2022];

interface ProviderProps {
  children: ReactNode;
  initial?: Partial<PeriodFilter>;
}

export function PeriodFilterProvider({ children, initial }: ProviderProps) {
  const [filter, setFilterState] = useState<PeriodFilter>({
    ...DEFAULT_PERIOD_FILTER,
    ...initial,
  });

  const setPeriod = useCallback((p: RevPeriod) => {
    setFilterState((prev) => ({ ...prev, period: p }));
  }, []);

  const setYear = useCallback((y: number) => {
    setFilterState((prev) => ({ ...prev, year: y }));
  }, []);

  const setFilter = useCallback((f: PeriodFilter) => {
    setFilterState(f);
  }, []);

  return (
    <Ctx.Provider value={{ filter, setPeriod, setYear, setFilter }}>
      {children}
    </Ctx.Provider>
  );
}

/**
 * Hook returning the period filter. Falls back to a no-op state when used
 * outside a Provider — this lets components like RevenueOverviewSection
 * keep working in screens (e.g. admin) that haven't migrated to page-level
 * filtering yet.
 *
 * `isProvided` indicates whether a Provider was found, so consumers can
 * decide whether to render their own controls or rely on a page-level one.
 */
export function usePeriodFilter(): ContextValue & { isProvided: boolean } {
  const ctx = useContext(Ctx);
  const [localFilter, setLocalFilterState] = useState<PeriodFilter>(DEFAULT_PERIOD_FILTER);

  const setLocalPeriod = useCallback((p: RevPeriod) => {
    setLocalFilterState((prev) => ({ ...prev, period: p }));
  }, []);
  const setLocalYear = useCallback((y: number) => {
    setLocalFilterState((prev) => ({ ...prev, year: y }));
  }, []);

  if (ctx) {
    return { ...ctx, isProvided: true };
  }
  return {
    filter: localFilter,
    setPeriod: setLocalPeriod,
    setYear: setLocalYear,
    setFilter: setLocalFilterState,
    isProvided: false,
  };
}
