import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarIcon,
  ChevronDownIcon,
  XIcon,
} from "lucide-react";

/* ────────────────────────────────────────────────────────────────
 * DateRangeFilter — shared toolbar component for the overview +
 * revenue submodule pages (/customs, /tax-collection, /royalty-revenue,
 * /fees-services, /concession-fee, /fines-penalties).
 *
 * Looks like the ClickUp-style picker: trigger button shows the
 * current preset name + dates as a sub-label, popover has preset
 * shortcuts on the left and a real calendar grid on the right with
 * start/end date chips at the top.
 *
 * Designed to drop in next to a search input + Clear Filter button.
 * Pass `value` and `onChange` to control externally. For legacy
 * year-based callers, hook `onYearChange` to receive a derived year
 * string ("" = All Time, "2026" otherwise) whenever the range commits.
 * ──────────────────────────────────────────────────────────────── */

export type DatePresetKey =
  | "today"
  | "yesterday"
  | "this_week"
  | "last_week"
  | "this_month"
  | "last_month"
  | "this_year"
  | "last_year"
  | "all_time"
  | "custom";

export type DateRange = {
  start: Date | null;
  end: Date | null;
  preset: DatePresetKey;
};

/* Compute the absolute date range for a preset. Week starts Monday
 * (Lao convention). All-Time returns nulls so downstream callers can
 * skip the date filter entirely. */
export function computePreset(p: DatePresetKey): DateRange {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startOfDay = (d: Date) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x;
  };
  const addDays = (d: Date, n: number) => {
    const x = new Date(d);
    x.setDate(x.getDate() + n);
    return x;
  };
  const dayIndexMonStart = (today.getDay() + 6) % 7;
  const thisWeekStart = addDays(today, -dayIndexMonStart);
  const lastWeekEnd = addDays(thisWeekStart, -1);
  const lastWeekStart = addDays(lastWeekEnd, -6);

  switch (p) {
    case "today":
      return { start: today, end: today, preset: p };
    case "yesterday": {
      const y = addDays(today, -1);
      return { start: y, end: y, preset: p };
    }
    case "this_week":
      return { start: thisWeekStart, end: today, preset: p };
    case "last_week":
      return { start: lastWeekStart, end: lastWeekEnd, preset: p };
    case "this_month":
      return {
        start: startOfDay(new Date(today.getFullYear(), today.getMonth(), 1)),
        end: today,
        preset: p,
      };
    case "last_month": {
      const start = startOfDay(
        new Date(today.getFullYear(), today.getMonth() - 1, 1),
      );
      const end = startOfDay(
        new Date(today.getFullYear(), today.getMonth(), 0),
      );
      return { start, end, preset: p };
    }
    case "this_year":
      return {
        start: startOfDay(new Date(today.getFullYear(), 0, 1)),
        end: startOfDay(new Date(today.getFullYear(), 11, 31)),
        preset: p,
      };
    case "last_year":
      return {
        start: startOfDay(new Date(today.getFullYear() - 1, 0, 1)),
        end: startOfDay(new Date(today.getFullYear() - 1, 11, 31)),
        preset: p,
      };
    case "all_time":
      return { start: null, end: null, preset: p };
    case "custom":
      return { start: null, end: null, preset: p };
  }
}

/* Derive a year string ("" = All Time, "2026" otherwise) from a
 * range. Used by legacy callers whose backend queries take a year
 * filter — they just hook onYearChange. */
export function dateRangeToYearString(range: DateRange): string {
  if (range.preset === "all_time") return "";
  if (!range.end) return "";
  return String(range.end.getFullYear());
}

/* Format a Date as YYYY-MM-DD using LOCAL calendar fields. Never use
 * toISOString() here — in UTC+7 (Laos) it shifts local midnight back a
 * day, so 2025-01-15 would serialize as 2025-01-14. */
function toLocalIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/* Derive inclusive {startDate, endDate} query params (YYYY-MM-DD) from a
 * range, for the gov-revenue / customs APIs which now filter by real date
 * range. Returns {} for All Time (= no date filter). This is the modern
 * replacement for dateRangeToYearString — it preserves day precision so a
 * single-day or partial-month selection actually narrows the data. */
export function dateRangeToQueryParams(range: DateRange): {
  startDate?: string;
  endDate?: string;
} {
  if (range.preset === "all_time") return {};
  const out: { startDate?: string; endDate?: string } = {};
  if (range.start) out.startDate = toLocalIsoDate(range.start);
  if (range.end) out.endDate = toLocalIsoDate(range.end);
  return out;
}

/* Detect whether a range spans an entire calendar year — Jan 1 to
 * Dec 31 of the same year. Returns the year as a number, or null if
 * it's a partial / multi-year / unset range. Lets the trigger button
 * collapse to just "2025" for clean year-scoped views. */
export function dateRangeFullYear(range: DateRange): number | null {
  if (!range.start || !range.end) return null;
  if (range.start.getFullYear() !== range.end.getFullYear()) return null;
  if (range.start.getMonth() !== 0 || range.start.getDate() !== 1) return null;
  if (range.end.getMonth() !== 11 || range.end.getDate() !== 31) return null;
  return range.start.getFullYear();
}

/* Build a DateRange that covers an entire calendar year — used by the
 * year shortcut row in the popover and by callers who want to set
 * "this year" explicitly. */
export function yearToDateRange(year: number): DateRange {
  const start = new Date(year, 0, 1);
  start.setHours(0, 0, 0, 0);
  const end = new Date(year, 11, 31);
  end.setHours(0, 0, 0, 0);
  return { start, end, preset: "custom" };
}

/* Human-readable label for the active filter period — reused across the
 * revenue/customs overview pages to stamp each KPI card and chart with the
 * year or date range currently in effect, so the numbers are unambiguous
 * about which period they cover. Full calendar years collapse to "ປີ 2026",
 * All Time reads as "ທຸກປີ", and partial/custom ranges show the day range. */
export function formatPeriodLabel(range: DateRange, lo: boolean): string {
  const fullYear = dateRangeFullYear(range);
  if (fullYear !== null) return lo ? `ປີ ${fullYear}` : `Year ${fullYear}`;
  if (range.preset === "all_time") return lo ? "ທຸກປີ" : "All Time";
  const fmt = (d: Date | null) =>
    d
      ? `${String(d.getDate()).padStart(2, "0")}/${String(
          d.getMonth() + 1,
        ).padStart(2, "0")}/${d.getFullYear()}`
      : "—";
  if (range.start && range.end) {
    return range.start.getTime() === range.end.getTime()
      ? fmt(range.start)
      : `${fmt(range.start)} – ${fmt(range.end)}`;
  }
  return "";
}

/* Small pill showing the active filter period. Drop it into a KPI card or
 * chart-card header so each visual is self-documenting about the year / range
 * it covers. Renders nothing when there's no label. */
export function PeriodBadge({
  label,
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  if (!label) return null;
  return (
    <span
      className={`inline-flex items-center gap-1 shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold tabular-nums bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5] dark:text-[#a5b4fc] ${className}`}
    >
      <CalendarIcon className="w-3 h-3 shrink-0" />
      {label}
    </span>
  );
}

interface DateRangeFilterProps {
  value: DateRange;
  onChange: (next: DateRange) => void;
  /**
   * Convenience callback for legacy callers whose data layer still
   * filters by a single year. Receives "" when All Time is selected,
   * or the end-of-range year as a string otherwise. */
  onYearChange?: (year: string) => void;
  lo?: boolean;
  className?: string;
  /**
   * Trigger button height. "md" = h-11 (44px, default — matches the
   * search inputs on the 6 revenue submodule pages). "lg" = h-14
   * (56px, matches the BCEL rate widget on the Overview toolbar). */
  size?: "md" | "lg";
  /**
   * Override the trigger label shown when the preset is "all_time"
   * (the "no filter active" state). Useful when the dropdown should
   * read as a noun like "ວັນທີ / Date" rather than the default
   * "ທັງໝົດ / All Time" — communicates the filter category instead
   * of its current state. Once the user picks a real range, the
   * normal preset/year label takes over.
   */
  idleLabel?: { lo: string; en: string };
  "data-testid"?: string;
}

export function DateRangeFilter({
  value,
  onChange,
  onYearChange,
  lo = true,
  className = "",
  size = "md",
  idleLabel,
  "data-testid": testId,
}: DateRangeFilterProps) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<DateRange>(value);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) setDraft(value);
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const fmtDate = useCallback(
    (d: Date | null) =>
      d
        ? `${String(d.getDate()).padStart(2, "0")}/${String(
            d.getMonth() + 1,
          ).padStart(2, "0")}/${d.getFullYear()}`
        : "—",
    [],
  );

  const presetLabels: Record<DatePresetKey, { lo: string; en: string }> = {
    today: { lo: "ມື້ນີ້", en: "Today" },
    yesterday: { lo: "ມື້ວານ", en: "Yesterday" },
    this_week: { lo: "ອາທິດນີ້", en: "This Week" },
    last_week: { lo: "ອາທິດແລ້ວ", en: "Last Week" },
    this_month: { lo: "ເດືອນນີ້", en: "This Month" },
    last_month: { lo: "ເດືອນແລ້ວ", en: "Last Month" },
    this_year: { lo: "ປີນີ້", en: "This Year" },
    last_year: { lo: "ປີແລ້ວ", en: "Last Year" },
    all_time: { lo: "ທັງໝົດ", en: "All Time" },
    custom: { lo: "ກຳນົດເອງ", en: "Custom" },
  };

  // Year-collapsing label logic: when the active range spans an
  // entire calendar year (Jan 1 → Dec 31 of one year), just show
  // the year. Strips out the preset name and sub-label dates so the
  // pill stays clean — user explicitly asked not to see "ປີນີ້ /
  // 01/01/2025 → 31/12/2025" both at once.
  const fullYear = useMemo(() => dateRangeFullYear(value), [value]);

  const dateRangeLabel = useMemo(() => {
    if (fullYear !== null) return String(fullYear);
    if (value.preset === "custom") {
      return `${fmtDate(value.start)} - ${fmtDate(value.end)}`;
    }
    // idleLabel override only kicks in for the "all_time" preset
    // (the no-filter state). All other presets keep their canonical
    // names so the trigger still tells the user what's actually
    // applied.
    if (value.preset === "all_time" && idleLabel) {
      return lo ? idleLabel.lo : idleLabel.en;
    }
    return lo ? presetLabels[value.preset].lo : presetLabels[value.preset].en;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, lo, fullYear, idleLabel]);

  const dateRangeSubLabel = useMemo(() => {
    // Full-year ranges show the year alone — no sub-label dates.
    if (fullYear !== null) return null;
    if (value.preset === "all_time") return null;
    if (value.preset === "custom") return null;
    if (!value.start || !value.end) return null;
    const sameDay = value.start.getTime() === value.end.getTime();
    return sameDay
      ? fmtDate(value.start)
      : `${fmtDate(value.start)} → ${fmtDate(value.end)}`;
  }, [value, fmtDate, fullYear]);

  const commit = useCallback(
    (next: DateRange) => {
      onChange(next);
      onYearChange?.(dateRangeToYearString(next));
    },
    [onChange, onYearChange],
  );

  return (
    <div
      ref={wrapperRef}
      className={`relative ${className}`}
      data-testid={testId}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:bg-[#f8faff] dark:hover:bg-[#1e293b] transition-colors ${
          size === "lg"
            ? "h-14 rounded-2xl px-4"
            : "h-11 px-3.5"
        }`}
        data-testid={testId ? `${testId}-trigger` : undefined}
      >
        <CalendarIcon className="w-4 h-4 text-[#4f46e5] shrink-0" />
        <div className="flex flex-col items-start leading-none gap-0">
          <span
            className={`text-[#1e293b] dark:text-white font-semibold text-left leading-none whitespace-nowrap ${
              fullYear !== null
                ? "text-sm tabular-nums"
                : "text-[13px]"
            }`}
          >
            {dateRangeLabel}
          </span>
          {dateRangeSubLabel && (
            <span className="text-[10px] text-[#94a3b8] tabular-nums text-left leading-none mt-[3px] whitespace-nowrap">
              {dateRangeSubLabel}
            </span>
          )}
        </div>
        <ChevronDownIcon
          className={`w-4 h-4 text-[#94a3b8] shrink-0 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <Popover
          draft={draft}
          setDraft={setDraft}
          fmtDate={fmtDate}
          onApply={() => {
            commit(draft);
            setOpen(false);
          }}
          onCancel={() => setOpen(false)}
          onClear={() => {
            const def = computePreset("this_year");
            setDraft(def);
            commit(def);
            setOpen(false);
          }}
          lo={lo}
        />
      )}
    </div>
  );
}

/* ─────────────────── Internal popover ─────────────────── */

interface PopoverProps {
  draft: DateRange;
  setDraft: React.Dispatch<React.SetStateAction<DateRange>>;
  fmtDate: (d: Date | null) => string;
  onApply: () => void;
  onCancel: () => void;
  onClear: () => void;
  lo: boolean;
}

function Popover({
  draft,
  setDraft,
  fmtDate,
  onApply,
  onCancel,
  onClear,
  lo,
}: PopoverProps) {
  const today = useMemo(() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }, []);
  const [calMonth, setCalMonth] = useState<Date>(() => {
    const anchor = draft.end ?? draft.start ?? today;
    return new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  });
  // Local state for the year dropdown at the top of the presets
  // column. Closing is handled by an outside-click handler scoped to
  // the dropdown wrapper so it can sit inside the bigger popover.
  const [yearDropOpen, setYearDropOpen] = useState(false);
  const yearDropRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!yearDropOpen) return;
    const handler = (e: MouseEvent) => {
      if (
        yearDropRef.current &&
        !yearDropRef.current.contains(e.target as Node)
      ) {
        setYearDropOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [yearDropOpen]);
  // The dropdown shows 11 years (current ± 5) — wider range than the
  // old 5-chip row because dropdowns can scroll cheaply.
  const yearOptions = useMemo(() => {
    const nowY = new Date().getFullYear();
    const out: number[] = [];
    for (let y = nowY + 2; y >= nowY - 8; y--) out.push(y);
    return out;
  }, []);
  const draftYear = useMemo(() => dateRangeFullYear(draft), [draft]);

  useEffect(() => {
    const anchor = draft.end ?? draft.start;
    if (anchor) {
      const newMonth = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
      if (newMonth.getTime() !== calMonth.getTime()) {
        setCalMonth(newMonth);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.preset]);

  const presets: { key: DatePresetKey; lo: string; en: string }[] = [
    { key: "today", lo: "ມື້ນີ້", en: "Today" },
    { key: "yesterday", lo: "ມື້ວານ", en: "Yesterday" },
    { key: "this_week", lo: "ອາທິດນີ້", en: "This Week" },
    { key: "last_week", lo: "ອາທິດແລ້ວ", en: "Last Week" },
    { key: "this_month", lo: "ເດືອນນີ້", en: "This Month" },
    { key: "last_month", lo: "ເດືອນແລ້ວ", en: "Last Month" },
    { key: "this_year", lo: "ປີນີ້", en: "This Year" },
    { key: "last_year", lo: "ປີແລ້ວ", en: "Last Year" },
    { key: "all_time", lo: "ທັງໝົດ", en: "All Time" },
  ];

  const renderPresetMeta = (key: DatePresetKey) => {
    if (key === "all_time") return "—";
    const r = computePreset(key);
    if (!r.start || !r.end) return "—";
    const sameDay = r.start.getTime() === r.end.getTime();
    if (sameDay) {
      return r.start.toLocaleDateString(lo ? "lo-LA" : "en-GB", {
        day: "2-digit",
        month: "short",
      });
    }
    if (key === "this_year" || key === "last_year") {
      return String(r.start.getFullYear());
    }
    if (
      r.start.getMonth() === r.end.getMonth() &&
      r.start.getFullYear() === r.end.getFullYear()
    ) {
      return `${String(r.start.getDate()).padStart(2, "0")}–${String(
        r.end.getDate(),
      ).padStart(2, "0")} ${r.start.toLocaleString(lo ? "lo-LA" : "en-GB", {
        month: "short",
      })}`;
    }
    return `${fmtDate(r.start)} → ${fmtDate(r.end)}`;
  };

  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstOfMonth = new Date(year, month, 1);
    const lastOfMonth = new Date(year, month + 1, 0);
    const startWeekday = firstOfMonth.getDay();
    const totalDays = lastOfMonth.getDate();
    const cells: { date: Date; inMonth: boolean }[] = [];
    for (let i = startWeekday - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      cells.push({ date: d, inMonth: false });
    }
    for (let d = 1; d <= totalDays; d++) {
      cells.push({ date: new Date(year, month, d), inMonth: true });
    }
    while (cells.length < 42) {
      const last = cells[cells.length - 1].date;
      const next = new Date(last);
      next.setDate(next.getDate() + 1);
      cells.push({ date: next, inMonth: next.getMonth() === month });
    }
    return cells;
  }, [calMonth]);

  const handleDayClick = (d: Date) => {
    const day = new Date(d);
    day.setHours(0, 0, 0, 0);
    setDraft((prev) => {
      if (!prev.start || (prev.start && prev.end)) {
        return { start: day, end: null, preset: "custom" };
      }
      if (day < prev.start) {
        return { start: day, end: prev.start, preset: "custom" };
      }
      return { ...prev, end: day, preset: "custom" };
    });
  };

  const goToPrevMonth = () =>
    setCalMonth(
      new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1),
    );
  const goToNextMonth = () =>
    setCalMonth(
      new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1),
    );

  const startTs = draft.start?.getTime() ?? null;
  const endTs = draft.end?.getTime() ?? null;
  const todayTs = today.getTime();
  const inRange = (t: number) =>
    startTs !== null && endTs !== null && t >= startTs && t <= endTs;

  const weekdays = lo
    ? ["ອາ", "ຈ", "ອ", "ພ", "ພຫ", "ສຸ", "ສ"]
    : ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

  return (
    <div className="absolute top-full right-0 z-40 mt-2 w-[560px] bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-2xl shadow-xl overflow-hidden animate-in fade-in-0 zoom-in-95 duration-100">
      <div className="grid grid-cols-[220px_minmax(0,1fr)]">
        {/* Presets column */}
        <div className="border-r border-[#e2e8f0] dark:border-[#334155] bg-[#f8faff] dark:bg-[#0f111a] p-2">
          <p className="text-[10px] font-bold uppercase tracking-wide text-[#94a3b8] px-2 pt-1 pb-1.5">
            {lo ? "ທາງລັດ" : "Presets"}
          </p>
          {/* ── Year dropdown ──
              Sits just below the ທາງລັດ label so it reads as the first
              shortcut — pick a year, then optionally narrow down with
              the preset shortcuts or the calendar grid. */}
          <div className="relative px-1 pb-2" ref={yearDropRef}>
            <button
              type="button"
              onClick={() => setYearDropOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2 h-9 px-2.5 rounded-lg border border-[#e2e8f0] dark:border-[#334155] bg-white dark:bg-[#1a1d2e] hover:border-[#c7d2fe] dark:border-[#312e5f] transition-colors"
              data-testid="year-dropdown-trigger"
            >
              <div className="flex items-center gap-1.5">
                <CalendarIcon className="size-3.5 text-[#4f46e5]" />
                <span className="text-xs font-semibold tabular-nums text-[#1e293b] dark:text-white">
                  {draftYear ?? "—"}
                </span>
              </div>
              <ChevronDownIcon
                className={`w-3.5 h-3.5 text-[#94a3b8] transition-transform ${yearDropOpen ? "rotate-180" : ""}`}
              />
            </button>
            {yearDropOpen && (
              <div
                className="absolute top-[calc(100%+4px)] left-1 right-1 z-50 max-h-[220px] overflow-y-auto bg-white dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] rounded-lg shadow-xl py-1"
                data-testid="year-dropdown-menu"
              >
                {yearOptions.map((y) => {
                  const active = draftYear === y;
                  return (
                    <button
                      key={y}
                      type="button"
                      onClick={() => {
                        const r = yearToDateRange(y);
                        setDraft(r);
                        setCalMonth(new Date(y, 0, 1));
                        setYearDropOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-1.5 text-xs tabular-nums transition-colors ${
                        active
                          ? "bg-[#eef2ff] text-[#4f46e5] font-semibold"
                          : "text-[#475569] hover:bg-[#f1f5f9]"
                      }`}
                      data-testid={`year-option-${y}`}
                    >
                      <span>{y}</span>
                      {active && (
                        <span className="text-[10px] text-[#4f46e5]">●</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          <div className="flex flex-col">
            {presets.map((p) => {
              const active = draft.preset === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setDraft(computePreset(p.key))}
                  className={`text-left px-2 py-2 rounded-lg text-xs flex items-center justify-between gap-2 min-w-0 transition-colors ${
                    active
                      ? "bg-[#eef2ff] text-[#4f46e5] font-semibold"
                      : "text-[#475569] dark:text-[#cbd5e1] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]/60 dark:hover:bg-[#334155]"
                  }`}
                >
                  <span className="min-w-0 truncate">{lo ? p.lo : p.en}</span>
                  <span
                    className={`text-[10px] tabular-nums shrink-0 whitespace-nowrap text-right ${active ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                  >
                    {renderPresetMeta(p.key)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Calendar column */}
        <div className="p-3 flex flex-col gap-3">
          {/* Start / End chips */}
          <div className="grid grid-cols-2 gap-2">
            {([
              {
                side: "start" as const,
                date: draft.start,
                lo: "ວັນເລີ່ມ",
                en: "Start date",
              },
              {
                side: "end" as const,
                date: draft.end,
                lo: "ວັນຈົບ",
                en: "End date",
              },
            ]).map((chip) => {
              const has = !!chip.date;
              return (
                <div
                  key={chip.side}
                  className={`flex items-center gap-1.5 h-8 px-2 rounded-lg border ${
                    has
                      ? "border-[#c7d2fe] dark:border-[#312e5f] bg-[#eef2ff] dark:border-[#3730a3] dark:bg-[#1e1b4b]/40"
                      : "border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:border-[#334155] dark:bg-[#0f111a]"
                  }`}
                >
                  <CalendarIcon
                    className={`size-3 shrink-0 ${has ? "text-[#4f46e5]" : "text-[#94a3b8]"}`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (chip.date) {
                        setCalMonth(
                          new Date(
                            chip.date.getFullYear(),
                            chip.date.getMonth(),
                            1,
                          ),
                        );
                      }
                    }}
                    className={`flex-1 text-left text-xs tabular-nums truncate ${
                      has
                        ? "text-[#4f46e5] font-semibold"
                        : "text-[#94a3b8]"
                    }`}
                  >
                    {chip.date ? fmtDate(chip.date) : lo ? chip.lo : chip.en}
                  </button>
                  {has && (
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          [chip.side]: null,
                          preset: "custom",
                        }))
                      }
                      className="size-4 rounded hover:bg-white/60 dark:bg-[#12141f]/60 dark:hover:bg-black/20 flex items-center justify-center text-[#4f46e5] shrink-0"
                    >
                      <XIcon className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Month header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#1e293b] dark:text-white">
                {calMonth.toLocaleString(lo ? "lo-LA" : "en-GB", {
                  month: "long",
                  year: "numeric",
                })}
              </span>
              <button
                type="button"
                onClick={() => setCalMonth(today)}
                className="text-[11px] text-[#4f46e5] hover:underline"
              >
                {lo ? "ມື້ນີ້" : "Today"}
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={goToPrevMonth}
                className="size-6 rounded-md hover:bg-[#f1f5f9] flex items-center justify-center text-[#64748b]"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={goToNextMonth}
                className="size-6 rounded-md hover:bg-[#f1f5f9] flex items-center justify-center text-[#64748b]"
              >
                ›
              </button>
            </div>
          </div>

          {/* Weekdays */}
          <div className="grid grid-cols-7 gap-0.5 text-[10px] text-[#94a3b8] font-semibold">
            {weekdays.map((w, i) => (
              <div key={i} className="h-7 flex items-center justify-center">
                {w}
              </div>
            ))}
          </div>

          {/* Day grid */}
          <div className="grid grid-cols-7 gap-0.5">
            {calendarDays.map(({ date, inMonth }, idx) => {
              const ts = date.getTime();
              const isStart = startTs !== null && ts === startTs;
              const isEnd = endTs !== null && ts === endTs;
              const within = inRange(ts) && !isStart && !isEnd;
              const isToday = ts === todayTs;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleDayClick(date)}
                  className={`h-8 rounded-md text-xs tabular-nums transition-colors relative ${
                    !inMonth
                      ? "text-[#cbd5e1]"
                      : isStart
                        ? "bg-[#4f46e5] text-white font-semibold"
                        : isEnd
                          ? "bg-[#ef4444] text-white font-semibold"
                          : within
                            ? "bg-[#eef2ff] text-[#4f46e5]"
                            : "text-[#1e293b] dark:text-white hover:bg-[#f1f5f9]"
                  } ${isToday && !isStart && !isEnd ? "ring-1 ring-[#4f46e5]/30" : ""}`}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>

          {/* Bottom summary */}
          <div className="mt-1 p-2 rounded-lg bg-[#f8faff] border border-[#eef2ff] text-[11px] text-[#475569]">
            <div className="flex items-center justify-between gap-2">
              <span>
                <span className="font-semibold text-[#4f46e5]">
                  {lo ? "ເລີ່ມ:" : "Start:"}
                </span>{" "}
                {fmtDate(draft.start)}
              </span>
              <span>
                <span className="font-semibold text-[#dc2626]">
                  {lo ? "ຈົບ:" : "End:"}
                </span>{" "}
                {fmtDate(draft.end)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 border-t border-[#e2e8f0] dark:border-[#334155] bg-[#f8faff] dark:bg-[#0f111a]">
        <button
          type="button"
          onClick={onClear}
          className="h-8 px-3 rounded-lg text-xs font-semibold text-[#ef4444] border border-[#fecaca] bg-[#fef2f2] hover:bg-[#fee2e2] transition-colors flex items-center gap-1.5"
        >
          <XIcon className="w-3 h-3" />
          {lo ? "ລ້າງ Filter" : "Clear Filter"}
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="h-8 px-3 rounded-lg text-xs font-semibold text-[#475569] hover:bg-[#e2e8f0] transition-colors"
          >
            {lo ? "ຍົກເລີກ" : "Cancel"}
          </button>
          <button
            type="button"
            onClick={onApply}
            disabled={
              draft.preset === "custom" && (!draft.start || !draft.end)
            }
            className="h-8 px-3 rounded-lg text-xs font-semibold text-white bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {lo ? "ບັນທຶກ" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
