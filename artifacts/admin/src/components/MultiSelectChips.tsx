/**
 * MultiSelectChips — overlay dropdown with checkboxes for multi-select.
 *
 * The trigger shows the selected values as compact chips inside a
 * button-shaped surface that matches the height + styling of the other
 * form inputs (Input.tsx h-9, indigo focus ring, etc.). Click to open
 * a portal-rendered overlay (via AnchoredDropdown) listing options
 * with checkboxes. Type in the overlay's search box to narrow.
 *
 * Value model: an array of strings. The hosting form is free to map
 * that to / from a comma-separated string for backward compat
 * (concession-project's minerals field works that way).
 */
import { useMemo, useRef, useState } from "react";
import {
  ChevronDownIcon,
  XIcon,
  SearchIcon,
  CheckIcon,
} from "lucide-react";
import { AnchoredDropdown } from "@/components/AnchoredDropdown";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";


interface Option {
  value: string;
  label: string;
}

interface Props {
  value: string[];
  onChange: (next: string[]) => void;
  options: Option[];
  placeholder?: string;
  /** Forwarded to the trigger for testing. */
  "data-testid"?: string;
  /** Soft cap on selected chips shown inline; the rest collapse to "+N". */
  maxChipsShown?: number;
}

export function MultiSelectChips({
  value,
  onChange,
  options,
  placeholder = "ເລືອກ...",
  "data-testid": testId,
  maxChipsShown = 6,
}: Props) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  // Show chips in the order they were selected so the user's mental
  // model of "I added X, then Y" stays intact.
  const selectedSet = useMemo(() => new Set(value), [value]);
  const visibleChips = value.slice(0, maxChipsShown);
  const overflowCount = Math.max(0, value.length - maxChipsShown);

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    const q = normalizeSearchText(search);
    return options.filter(
      (o) =>
        normalizeSearchText(o.label).includes(q) ||
        normalizeSearchText(o.value).includes(q),
    );
  }, [options, search]);

  const toggle = (val: string) => {
    if (selectedSet.has(val)) onChange(value.filter((v) => v !== val));
    else onChange([...value, val]);
  };
  const removeOne = (val: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(value.filter((v) => v !== val));
  };
  const clearAll = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange([]);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full min-h-9 px-2 py-1 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-sm text-left flex items-center gap-1.5 flex-wrap hover:border-[#cbd5e1] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] ${open ? "ring-2 ring-[#4f46e5]/20 border-[#4f46e5]" : ""}`}
        data-testid={testId}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {value.length === 0 ? (
          <span className="text-[#94a3b8] flex-1 px-1">{placeholder}</span>
        ) : (
          <>
            {visibleChips.map((v) => (
              <span
                key={v}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#eef2ff] text-[#4f46e5] text-[11.5px] font-medium"
              >
                {v}
                <span
                  role="button"
                  tabIndex={-1}
                  onClick={(e) => removeOne(v, e)}
                  className="size-3.5 rounded-full hover:bg-[#4f46e5]/20 flex items-center justify-center cursor-pointer"
                  aria-label={`Remove ${v}`}
                >
                  <XIcon className="size-2.5" />
                </span>
              </span>
            ))}
            {overflowCount > 0 && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#f1f5f9] text-[#64748b] text-[11px] font-medium">
                +{formatNumber(overflowCount)}
              </span>
            )}
          </>
        )}
        <span className="ml-auto flex items-center gap-1 shrink-0 pr-1">
          {value.length > 0 && (
            <span
              role="button"
              tabIndex={-1}
              onClick={clearAll}
              className="size-5 rounded-full hover:bg-[#f1f5f9] flex items-center justify-center text-[#94a3b8] cursor-pointer"
              title="ລ້າງທັງໝົດ"
            >
              <XIcon className="size-3" />
            </span>
          )}
          <ChevronDownIcon
            className={`size-3.5 text-[#94a3b8] transition-transform ${open ? "rotate-180" : ""}`}
          />
        </span>
      </button>

      <AnchoredDropdown
        open={open}
        anchorRef={triggerRef}
        onClose={() => {
          setOpen(false);
          setSearch("");
        }}
      >
        <div className="bg-white dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2a2d3e] rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[320px]">
          {/* Search */}
          <div className="p-2 border-b border-[#f1f5f9] dark:border-[#1e2235]">
            <div className="relative">
              <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-[#94a3b8]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ຄົ້ນຫາ..."
                className="w-full h-8 pl-8 pr-2 rounded-lg bg-[#f8fafc] dark:bg-[#0f111a] border border-[#e2e8f0] dark:border-[#2d3348] text-[12px] outline-none focus:ring-1 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5]"
                autoFocus
              />
            </div>
          </div>
          {/* Counter + clear */}
          <div className="px-3 py-1.5 text-[10.5px] text-[#94a3b8] flex items-center justify-between border-b border-[#f1f5f9]">
            <span>
              {value.length} / {options.length} ເລືອກແລ້ວ
            </span>
            {value.length > 0 && (
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-[#dc2626] hover:underline"
              >
                ລ້າງທັງໝົດ
              </button>
            )}
          </div>
          {/* Options */}
          <div className="overflow-y-auto flex-1">
            {filteredOptions.length === 0 ? (
              <p className="text-center text-[11px] text-[#94a3b8] py-6">
                ບໍ່ພົບລາຍການ
              </p>
            ) : (
              filteredOptions.map((o) => {
                const checked = selectedSet.has(o.value);
                return (
                  <button
                    key={o.value}
                    type="button"
                    onClick={() => toggle(o.value)}
                    role="option"
                    aria-selected={checked}
                    className={`w-full px-3 py-2 text-left text-[12.5px] flex items-center gap-2 transition-colors ${checked ? "bg-[#eef2ff] text-[#4f46e5] font-medium" : "text-[#1e293b] dark:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"}`}
                  >
                    <span
                      className={`size-4 rounded border flex items-center justify-center shrink-0 ${checked ? "bg-[#4f46e5] border-[#4f46e5]" : "bg-white dark:bg-[#1a1d2e] border-[#cbd5e1]"}`}
                    >
                      {checked && <CheckIcon className="size-3 text-white" />}
                    </span>
                    <span className="truncate flex-1">{o.label}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </AnchoredDropdown>
    </>
  );
}
