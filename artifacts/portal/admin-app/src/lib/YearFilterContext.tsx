import { createContext, useContext, useState, type ReactNode } from "react";

export type YearValue = 2024 | 2025 | 2026 | "all";

interface YearFilterCtx {
  selectedYear: YearValue;
  setSelectedYear: (y: YearValue) => void;
  yearParam: string;
  is2026: boolean;
}

const YearFilterContext = createContext<YearFilterCtx | null>(null);

export function YearFilterProvider({ children }: { children: ReactNode }) {
  const [selectedYear, setSelectedYear] = useState<YearValue>("all");
  const yearParam = selectedYear === "all" ? "" : String(selectedYear);
  const is2026 = selectedYear === 2026;
  return (
    <YearFilterContext.Provider
      value={{ selectedYear, setSelectedYear, yearParam, is2026 }}
    >
      {children}
    </YearFilterContext.Provider>
  );
}

export function useYearFilter() {
  const ctx = useContext(YearFilterContext);
  if (!ctx) throw new Error("useYearFilter must be inside YearFilterProvider");
  return ctx;
}
