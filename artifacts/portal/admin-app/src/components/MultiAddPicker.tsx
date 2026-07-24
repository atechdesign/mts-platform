import { useEffect, useMemo, useRef, useState } from "react";
import type { ComponentType } from "react";
import {
  CheckIcon,
  ChevronDownIcon,
  PlusIcon,
  SearchIcon,
  TruckIcon,
  UserRoundIcon,
} from "lucide-react";

export interface MultiAddOption {
  value: string;
  label: string;
  /** already committed to the table below — shown disabled + tagged */
  added?: boolean;
}

interface MultiAddPickerProps {
  options: MultiAddOption[];
  /** commit the checked (staged) values to the parent list */
  onAdd: (values: string[]) => void;
  /** label on the closed trigger button (the "click to reveal the list" affordance) */
  triggerLabel: string;
  /** label for the add button, receives the staged count */
  addButtonLabel: (count: number) => string;
  searchPlaceholder: string;
  selectAllLabel: string;
  clearLabel: string;
  addedTag: string;
  noMatchText: string;
  tone?: "amber" | "slate";
  testId?: string;
}

const TONES = {
  amber: {
    trigger: "border-amber-300 hover:border-amber-400 focus:border-amber-400",
    ring: "focus:border-amber-400",
    box: "text-amber-600 border-amber-500",
    btn: "bg-amber-500 hover:bg-amber-600",
    tag: "bg-amber-100 text-amber-700",
    avatar: "bg-amber-100 text-amber-600",
    // leading thumbnail icon standing in for a photo of the row's subject
    Icon: TruckIcon as ComponentType<{ className?: string }>,
  },
  slate: {
    trigger: "border-slate-300 hover:border-slate-400 focus:border-slate-400",
    ring: "focus:border-slate-400",
    box: "text-slate-700 border-slate-600",
    btn: "bg-slate-700 hover:bg-slate-800",
    tag: "bg-slate-200 text-slate-700",
    avatar: "bg-slate-200 text-slate-600",
    Icon: UserRoundIcon as ComponentType<{ className?: string }>,
  },
} as const;

/**
 * Click-to-open searchable checkbox list with a single batch "Add" button.
 * The list stays hidden behind a trigger button — press it and the panel
 * animates open (scales up from the trigger). Check several rows, then press
 * ເພີ່ມ (N) to add them all at once. Rows already in the parent table are
 * shown disabled with an "added" tag. Closes on outside-click / Escape.
 */
export function MultiAddPicker({
  options,
  onAdd,
  triggerLabel,
  addButtonLabel,
  searchPlaceholder,
  selectAllLabel,
  clearLabel,
  addedTag,
  noMatchText,
  tone = "slate",
  testId,
}: MultiAddPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [staged, setStaged] = useState<Set<string>>(new Set());
  const rootRef = useRef<HTMLDivElement>(null);
  const c = TONES[tone];

  // Close when clicking outside or pressing Escape.
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, search]);

  const selectable = useMemo(
    () => filtered.filter((o) => !o.added),
    [filtered],
  );
  const allChecked =
    selectable.length > 0 && selectable.every((o) => staged.has(o.value));

  const toggle = (value: string) =>
    setStaged((prev) => {
      const next = new Set(prev);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });

  const toggleAll = () =>
    setStaged((prev) => {
      const next = new Set(prev);
      if (allChecked) selectable.forEach((o) => next.delete(o.value));
      else selectable.forEach((o) => next.add(o.value));
      return next;
    });

  const commit = () => {
    if (staged.size === 0) return;
    onAdd([...staged]);
    setStaged(new Set());
    setSearch("");
    // The picked rows are committed to the table below — close the overlay
    // so the result is immediately visible (§3 machinery + §4 labor).
    setOpen(false);
  };

  return (
    <div className="relative" ref={rootRef} data-testid={testId}>
      {/* Trigger — the list only appears once this is pressed. */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`flex w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2 text-xs font-medium text-slate-600 outline-none transition-colors ${c.trigger}`}
        data-testid={testId ? `${testId}-trigger` : undefined}
      >
        <span className="flex items-center gap-1.5">
          <PlusIcon className="size-4" strokeWidth={2.5} />
          {triggerLabel}
        </span>
        <ChevronDownIcon
          className={`size-4 shrink-0 transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden
        />
      </button>

      {/* Overlay panel — anchored to the trigger, scales up out of it. */}
      <div
        className={`absolute left-0 right-0 top-full z-40 mt-2 origin-top rounded-xl border border-slate-200 bg-white p-2 shadow-xl transition-all duration-200 ${
          open
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none -translate-y-1 scale-95 opacity-0"
        }`}
        role="listbox"
      >
        {options.length > 4 && (
          <div className="relative mb-2">
            <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className={`w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs outline-none ${c.ring}`}
              data-testid={testId ? `${testId}-search` : undefined}
            />
          </div>
        )}

        <div className="flex items-center justify-between px-1 pb-1">
          <button
            type="button"
            onClick={toggleAll}
            disabled={selectable.length === 0}
            className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 disabled:opacity-40"
          >
            {selectAllLabel}
          </button>
          {staged.size > 0 && (
            <button
              type="button"
              onClick={() => setStaged(new Set())}
              className="text-[11px] font-medium text-slate-400 hover:text-slate-600"
            >
              {clearLabel}
            </button>
          )}
        </div>

        <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white">
          {filtered.length === 0 && (
            <div className="px-3 py-4 text-center text-xs text-slate-400">
              {noMatchText}
            </div>
          )}
          {filtered.map((o) => {
            const isStaged = staged.has(o.value);
            const on = o.added || isStaged;
            return (
              <label
                key={o.value}
                className={`flex items-center gap-2 px-3 py-2 text-xs ${
                  o.added
                    ? "cursor-default bg-slate-50/70"
                    : "cursor-pointer hover:bg-slate-50"
                }`}
              >
                <span
                  className={`flex size-4 shrink-0 items-center justify-center rounded border ${
                    o.added
                      ? "border-slate-300 bg-slate-200 text-slate-500"
                      : isStaged
                        ? c.box
                        : "border-slate-300 text-transparent"
                  }`}
                >
                  {on && <CheckIcon className="size-3" strokeWidth={3} />}
                </span>
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={on}
                  disabled={o.added}
                  onChange={() => !o.added && toggle(o.value)}
                />
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-md ${
                    o.added ? "bg-slate-100 text-slate-400" : c.avatar
                  }`}
                  aria-hidden
                >
                  <c.Icon className="size-4" />
                </span>
                <span
                  className={`flex-1 ${o.added ? "text-slate-400" : "text-slate-700"}`}
                >
                  {o.label}
                </span>
                {o.added && (
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${c.tag}`}
                  >
                    {addedTag}
                  </span>
                )}
              </label>
            );
          })}
        </div>

        <button
          type="button"
          onClick={commit}
          disabled={staged.size === 0}
          className={`mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-40 ${c.btn}`}
          data-testid={testId ? `${testId}-add-btn` : undefined}
        >
          <PlusIcon className="size-4" strokeWidth={2.5} />
          {addButtonLabel(staged.size)}
        </button>
      </div>
    </div>
  );
}
