/**
 * MiniSelect — compact custom dropdown overlay used by report toolbars
 * in place of native <select>. Matches the report toolbar height (h-9)
 * and text size (text-xs). Closes on outside click. The selected option
 * is highlighted with an indigo background + checkmark on the right.
 *
 * Shared by ResourceCalcSummaryReport + ObligationCollectionSummaryReport
 * (and any future report that needs a dropdown overlay).
 */
import { useEffect, useRef, useState } from "react";
import { ChevronDownIcon, CheckIcon } from "lucide-react";

export interface MiniSelectOption {
  value: string;
  label: string;
}

interface Props {
  value: string | number;
  onChange: (val: string) => void;
  options: MiniSelectOption[];
  placeholder?: string;
  className?: string;
  menuClassName?: string;
  testId?: string;
}

export function MiniSelect({
  value,
  onChange,
  options,
  placeholder,
  className = "",
  menuClassName = "",
  testId,
}: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const selected = options.find((o) => o.value === String(value));

  return (
    <div className={`relative ${className}`} ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((p) => !p)}
        className="h-9 px-3 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-xs text-[#202020] dark:text-white flex items-center justify-between gap-2 min-w-[100px] hover:border-[#4f46e5]/40 focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5] transition-colors"
        data-testid={testId}
      >
        <span className={selected ? "text-[#202020] dark:text-white" : "text-[#94a3b8]"}>
          {selected?.label ?? placeholder ?? ""}
        </span>
        <ChevronDownIcon
          className={`size-3.5 text-[#94a3b8] transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && (
        <div
          className={`absolute right-0 top-full mt-1 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-lg z-50 max-h-60 overflow-y-auto py-1 min-w-full ${menuClassName}`}
        >
          {options.map((opt) => {
            const active = String(value) === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full text-left px-3 py-2 text-xs hover:bg-[#f8faff] dark:hover:bg-[#16192a] transition-colors flex items-center justify-between gap-3 ${
                  active
                    ? "text-[#4f46e5] font-semibold bg-[#eef2ff] dark:bg-[#1e1b4b]/40"
                    : "text-[#202020] dark:text-white"
                }`}
              >
                <span>{opt.label}</span>
                {active && <CheckIcon className="size-3.5 text-[#4f46e5]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
