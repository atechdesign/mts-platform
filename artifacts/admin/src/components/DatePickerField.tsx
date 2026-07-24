/**
 * DatePickerField — Lao-localized 3-level date picker (days / months /
 * years) implemented from scratch. Drop-in replacement for
 * `<input type="date">`: accepts and emits YYYY-MM-DD strings.
 *
 * UX (matches uploaded HTML spec):
 *   • Trigger: text input that accepts dd/mm/yyyy keyboard entry,
 *     trailing calendar icon, inline clear (X) when filled.
 *   • Popover opens below the field. Three view levels:
 *       Days   — 7×6 grid, weekday header (ອາ ຈ ອັ ພ ພຫ ສຸ ເສ),
 *                today = indigo ring outline, selected = filled indigo.
 *       Months — 3×4 grid of short month names. Click jumps to days.
 *       Years  — 3×4 grid showing 10 years + 1 lead-in + 1 lead-out.
 *                Click jumps to months.
 *     Click month/year heading on the days view to step UP a level.
 *   • Nav arrows ‹ › step ±1 unit at the current level (1 month at
 *     days, 1 year at months, 10 years at years).
 *   • Footer: ມື້ນີ້ (jump to today) / ລ້າງ (clear).
 *
 * Why not react-day-picker?
 *   v9's table-based layout + opaque className schema kept producing
 *   the "70 75 80 ..." ghost row, and the dropdown caption didn't
 *   match the click-the-heading interaction pattern from the spec.
 *   A hand-rolled component is shorter than the override gymnastics
 *   and gives us 1:1 visual control.
 */
import * as React from "react";
import { CalendarIcon, XIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface DatePickerFieldProps {
  /** YYYY-MM-DD string, or "" for empty. */
  value: string;
  /** Emits "" when the user clears the field. */
  onChange: (value: string) => void;
  className?: string;
  /** Forwarded to the trigger button as `data-testid`. */
  testId?: string;
  /** Defaults to `dd/mm/yyyy`. */
  placeholder?: string;
  /** Restrict the selectable range. */
  fromDate?: Date;
  toDate?: Date;
  disabled?: boolean;
}

const LAO_MONTHS = [
  "ມັງກອນ",
  "ກຸມພາ",
  "ມີນາ",
  "ເມສາ",
  "ພຶດສະພາ",
  "ມິຖຸນາ",
  "ກໍລະກົດ",
  "ສິງຫາ",
  "ກັນຍາ",
  "ຕຸລາ",
  "ພະຈິກ",
  "ທັນວາ",
];

const LAO_MONTHS_SHORT = [
  "ມັງ",
  "ກຸມ",
  "ມີນ",
  "ເມ",
  "ພຶດ",
  "ມິຖ",
  "ກໍ",
  "ສິງ",
  "ກັນ",
  "ຕຸ",
  "ພະ",
  "ທັນ",
];

// Sun..Sat per uploaded HTML.
const LAO_DOW = ["ອາ", "ຈ", "ອັ", "ພ", "ພຫ", "ສຸ", "ເສ"];

/* ─── String <-> Date helpers ─────────────────────────────────── */

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function parseIso(value: string): Date | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function toIso(value: Date | null): string {
  if (!value) return "";
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

/** Accept either `dd/mm/yyyy` or `yyyy-mm-dd` from the input field. */
function parseTyped(value: string): Date | null {
  const s = value.trim();
  if (!s) return null;
  const dmy = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (dmy) {
    const d = new Date(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]));
    if (
      d.getDate() === Number(dmy[1]) &&
      d.getMonth() === Number(dmy[2]) - 1 &&
      d.getFullYear() === Number(dmy[3])
    ) {
      return d;
    }
  }
  return parseIso(s);
}

function formatDdMmYyyy(d: Date): string {
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
}

function sameDay(a: Date | null, b: Date | null): boolean {
  if (!a || !b) return false;
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

function isInRange(
  d: Date,
  fromDate?: Date,
  toDate?: Date,
): boolean {
  if (fromDate && d < startOfDay(fromDate)) return false;
  if (toDate && d > toDate) return false;
  return true;
}

type Level = "days" | "months" | "years";

export function DatePickerField({
  value,
  onChange,
  className,
  testId,
  placeholder = "dd/mm/yyyy",
  fromDate,
  toDate,
  disabled,
}: DatePickerFieldProps) {
  const [open, setOpen] = React.useState(false);
  const [level, setLevel] = React.useState<Level>("days");
  // `view` is the month/year currently being rendered. Independent of
  // the selected value so the user can browse without losing their
  // selection.
  const [view, setView] = React.useState<Date>(() => {
    const cur = parseIso(value);
    return cur ?? new Date();
  });
  // `typed` mirrors the input string so the user can keyboard-edit
  // freely; we only commit to onChange when parseTyped succeeds.
  const [typed, setTyped] = React.useState<string>(() => {
    const cur = parseIso(value);
    return cur ? formatDdMmYyyy(cur) : "";
  });

  // Sync from external value changes (e.g. parent reset).
  React.useEffect(() => {
    const cur = parseIso(value);
    setTyped(cur ? formatDdMmYyyy(cur) : "");
    if (cur) setView(cur);
  }, [value]);

  // Reset the level whenever the popover closes so reopening always
  // lands on the days view.
  React.useEffect(() => {
    if (!open) setLevel("days");
  }, [open]);

  const selected = parseIso(value);
  const today = startOfDay(new Date());

  const commit = (d: Date | null) => {
    onChange(toIso(d));
    setTyped(d ? formatDdMmYyyy(d) : "");
    if (d) setView(d);
  };

  /* ── Navigation ───────────────────────────────────────────────── */

  const step = (dir: -1 | 1) => {
    const next = new Date(view);
    if (level === "days") next.setMonth(next.getMonth() + dir);
    else if (level === "months") next.setFullYear(next.getFullYear() + dir);
    else next.setFullYear(next.getFullYear() + dir * 10);
    setView(next);
  };

  /* ── Render helpers ──────────────────────────────────────────── */

  const renderDays = () => {
    const y = view.getFullYear();
    const m = view.getMonth();
    const firstDay = new Date(y, m, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(y, m + 1, 0).getDate();
    const prevDays = new Date(y, m, 0).getDate();
    const cells: React.ReactNode[] = [];

    // Lead-in (previous month) — dimmed
    for (let i = firstDay - 1; i >= 0; i--) {
      const d = new Date(y, m - 1, prevDays - i);
      cells.push(
        <button
          key={`lead-${i}`}
          type="button"
          onClick={() => {
            if (!isInRange(d, fromDate, toDate)) return;
            commit(d);
            setOpen(false);
          }}
          className="aspect-square rounded-lg text-xs text-[#c3c9d4] hover:bg-[#f1f5f9] flex items-center justify-center"
        >
          {prevDays - i}
        </button>,
      );
    }

    // Current month
    for (let d = 1; d <= daysInMonth; d++) {
      const cur = new Date(y, m, d);
      const isToday = sameDay(cur, today);
      const isSelected = sameDay(cur, selected);
      const inRange = isInRange(cur, fromDate, toDate);
      cells.push(
        <button
          key={`d-${d}`}
          type="button"
          disabled={!inRange}
          onClick={() => {
            commit(cur);
            setOpen(false);
          }}
          className={cn(
            "aspect-square rounded-lg text-[13px] text-[#1e293b] dark:text-white flex items-center justify-center transition-colors",
            inRange
              ? "hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
              : "opacity-30 cursor-not-allowed",
            isToday &&
              !isSelected &&
              "ring-[1.5px] ring-[#6366f1] font-bold text-[#4f46e5]",
            isSelected &&
              "!bg-[#6366f1] !text-white font-bold hover:!bg-[#4f46e5]",
          )}
        >
          {d}
        </button>,
      );
    }

    // Lead-out (next month) — dimmed. Fill to a full week.
    const total = firstDay + daysInMonth;
    const tail = (7 - (total % 7)) % 7;
    for (let d = 1; d <= tail; d++) {
      const date = new Date(y, m + 1, d);
      cells.push(
        <button
          key={`tail-${d}`}
          type="button"
          onClick={() => {
            if (!isInRange(date, fromDate, toDate)) return;
            commit(date);
            setOpen(false);
          }}
          className="aspect-square rounded-lg text-xs text-[#c3c9d4] hover:bg-[#f1f5f9] flex items-center justify-center"
        >
          {d}
        </button>,
      );
    }

    return (
      <>
        <div className="grid grid-cols-7 gap-1 mb-1">
          {LAO_DOW.map((d, i) => (
            <div
              key={i}
              className="text-center text-[11px] font-bold text-[#7c8698] py-1.5"
            >
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">{cells}</div>
      </>
    );
  };

  const renderMonths = () => {
    const y = view.getFullYear();
    return (
      <div className="grid grid-cols-3 gap-1.5 py-1">
        {LAO_MONTHS_SHORT.map((mn, i) => {
          const isSelected =
            selected &&
            selected.getFullYear() === y &&
            selected.getMonth() === i;
          const isToday =
            today.getFullYear() === y && today.getMonth() === i;
          return (
            <button
              key={i}
              type="button"
              onClick={() => {
                const next = new Date(view);
                next.setMonth(i);
                setView(next);
                setLevel("days");
              }}
              className={cn(
                "rounded-lg text-[13px] text-[#1e293b] dark:text-white py-3 hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:text-[#4f46e5] transition-colors",
                isToday &&
                  !isSelected &&
                  "ring-[1.5px] ring-[#6366f1] font-bold text-[#4f46e5]",
                isSelected &&
                  "!bg-[#6366f1] !text-white font-bold hover:!bg-[#4f46e5]",
              )}
            >
              {mn}
            </button>
          );
        })}
      </div>
    );
  };

  const renderYears = () => {
    const y = view.getFullYear();
    const start = Math.floor(y / 10) * 10 - 1; // 12 cells: 1 before + 10 in + 1 after
    const cells: React.ReactNode[] = [];
    for (let i = 0; i < 12; i++) {
      const yr = start + i;
      const isSelected = selected && selected.getFullYear() === yr;
      const isToday = today.getFullYear() === yr;
      const isOutOfBlock = i === 0 || i === 11;
      cells.push(
        <button
          key={yr}
          type="button"
          onClick={() => {
            const next = new Date(view);
            next.setFullYear(yr);
            setView(next);
            setLevel("months");
          }}
          className={cn(
            "rounded-lg text-[13px] py-3 transition-colors",
            isOutOfBlock
              ? "text-[#c3c9d4] hover:bg-[#f1f5f9]"
              : "text-[#1e293b] dark:text-white hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:text-[#4f46e5]",
            isToday &&
              !isSelected &&
              "ring-[1.5px] ring-[#6366f1] font-bold !text-[#4f46e5]",
            isSelected &&
              "!bg-[#6366f1] !text-white font-bold hover:!bg-[#4f46e5]",
          )}
        >
          {yr}
        </button>,
      );
    }
    return <div className="grid grid-cols-3 gap-1.5 py-1">{cells}</div>;
  };

  /* ── Caption (title) ─────────────────────────────────────────── */

  const caption =
    level === "days" ? (
      <div className="flex items-center gap-1 justify-center">
        <button
          type="button"
          onClick={() => setLevel("months")}
          className="px-2.5 py-1 rounded-md text-[14px] font-bold text-[#1e293b] dark:text-white hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:text-[#4f46e5] transition-colors"
        >
          {LAO_MONTHS[view.getMonth()]}
        </button>
        <button
          type="button"
          onClick={() => setLevel("years")}
          className="px-2.5 py-1 rounded-md text-[14px] font-bold text-[#1e293b] dark:text-white hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:text-[#4f46e5] transition-colors"
        >
          {view.getFullYear()}
        </button>
      </div>
    ) : level === "months" ? (
      <button
        type="button"
        onClick={() => setLevel("years")}
        className="px-2.5 py-1 rounded-md text-[14px] font-bold text-[#1e293b] dark:text-white hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:text-[#4f46e5] transition-colors"
      >
        {view.getFullYear()}
      </button>
    ) : (
      <span className="px-2.5 py-1 text-[14px] font-bold text-[#1e293b] dark:text-white">
        {Math.floor(view.getFullYear() / 10) * 10} –{" "}
        {Math.floor(view.getFullYear() / 10) * 10 + 9}
      </span>
    );

  /* ── Render ──────────────────────────────────────────────────── */

  const trigger = (
    <div
      className={cn(
        "flex w-full items-center gap-2 rounded-lg border border-[#d1d5db] bg-white dark:bg-[#1a1d2e] px-3 py-1 transition-colors",
        open && "border-[#6366f1] ring-2 ring-[#eef2ff]",
        disabled && "opacity-60 cursor-not-allowed",
        className,
      )}
    >
      <input
        type="text"
        inputMode="numeric"
        placeholder={placeholder}
        value={typed}
        disabled={disabled}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => {
          const v = e.target.value;
          setTyped(v);
          const parsed = parseTyped(v);
          if (parsed) {
            setView(parsed);
            onChange(toIso(parsed));
          } else if (!v) {
            onChange("");
          }
        }}
        onFocus={() => !disabled && setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            e.currentTarget.blur();
          }
          if (e.key === "Enter") {
            e.preventDefault();
            const parsed = parseTyped(typed);
            if (parsed) {
              commit(parsed);
              setOpen(false);
            }
          }
        }}
        data-testid={testId}
        className="min-w-0 flex-1 border-0 outline-none bg-transparent text-sm text-[#1e293b] dark:text-white py-2 placeholder:text-[#94a3b8]"
      />
      {value && !disabled && (
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            commit(null);
          }}
          className="size-5 rounded hover:bg-[#f1f5f9] flex items-center justify-center text-[#94a3b8] hover:text-[#475569]"
          aria-label="Clear date"
        >
          <XIcon className="size-3.5" />
        </button>
      )}
      <CalendarIcon
        className="size-4 text-[#7c8698] cursor-pointer"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          !disabled && setOpen((v) => !v);
        }}
      />
    </div>
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        className="w-[300px] p-3.5 bg-white dark:bg-[#1a1d2e] border border-[#e5e8ef] rounded-2xl shadow-[0_10px_30px_rgba(16,24,40,0.12),0_2px_6px_rgba(16,24,40,0.06)] z-[1000]"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {/* Header — nav arrows + cycling caption */}
        <div className="flex items-center gap-1.5 mb-2.5">
          <button
            type="button"
            onClick={() => step(-1)}
            className="size-8 rounded-lg hover:bg-[#f5f6fa] flex items-center justify-center text-[#1e293b] dark:text-white"
            aria-label="Previous"
          >
            <ChevronLeftIcon className="size-4" />
          </button>
          <div className="flex-1 flex items-center justify-center">
            {caption}
          </div>
          <button
            type="button"
            onClick={() => step(1)}
            className="size-8 rounded-lg hover:bg-[#f5f6fa] flex items-center justify-center text-[#1e293b] dark:text-white"
            aria-label="Next"
          >
            <ChevronRightIcon className="size-4" />
          </button>
        </div>

        {/* Body */}
        {level === "days" && renderDays()}
        {level === "months" && renderMonths()}
        {level === "years" && renderYears()}

        {/* Footer — today / clear */}
        <div className="flex items-center justify-between mt-2.5 pt-2.5 border-t border-[#eef0f5]">
          <button
            type="button"
            onClick={() => {
              const t = new Date();
              t.setHours(0, 0, 0, 0);
              commit(t);
              setView(t);
              setLevel("days");
              setOpen(false);
            }}
            className="px-3 py-1.5 rounded-lg text-[13px] font-semibold text-[#4f46e5] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] transition-colors"
          >
            ມື້ນີ້
          </button>
          <button
            type="button"
            onClick={() => {
              commit(null);
              setOpen(false);
            }}
            className="px-3 py-1.5 rounded-lg text-[13px] font-semibold text-[#7c8698] hover:bg-[#f5f6fa] transition-colors"
          >
            ລ້າງ
          </button>
        </div>
      </PopoverContent>
    </Popover>
  );
}

export default DatePickerField;
