import { useState, useRef } from "react";
import { ChevronDownIcon, CheckIcon } from "lucide-react";
import { AnchoredDropdown } from "@admin/components/AnchoredDropdown";

/**
 * Footer page-size selector rendered as a portaled overlay dropdown (via
 * AnchoredDropdown) so the menu floats on top and is never clipped by the
 * table card's `overflow`. Opens upward by default since it sits in a footer.
 *
 * Value `0` is the "show all" sentinel (ທັງໝົດ), matching the page contract.
 */
const OPTIONS = [
  { value: 10, label: "10 ລາຍການ" },
  { value: 30, label: "30 ລາຍການ" },
  { value: 50, label: "50 ລາຍການ" },
  { value: 0, label: "ທັງໝົດ" },
];

export function PageSizeSelect({
  value,
  onChange,
  "data-testid": testId,
}: {
  value: number;
  onChange: (v: number) => void;
  "data-testid"?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = OPTIONS.find((o) => o.value === value) ?? OPTIONS[0];

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`h-8 px-3 flex items-center gap-2 rounded-lg border bg-white dark:bg-[#1a1d2e] text-xs transition-colors cursor-pointer focus:outline-none ${
          open
            ? "border-[#4f46e5] text-[#4f46e5]"
            : "border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-[#e2e8f0] hover:border-[#4f46e5]/40"
        }`}
        data-testid={testId}
      >
        <span className="whitespace-nowrap">{current.label}</span>
        <ChevronDownIcon
          className={`w-3.5 h-3.5 text-[#94a3b8] transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      <AnchoredDropdown
        open={open}
        anchorRef={ref}
        onClose={() => setOpen(false)}
        placement="up"
        width={150}
      >
        <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-xl overflow-hidden py-1 animate-in fade-in-0 zoom-in-95 duration-100">
          {OPTIONS.map((opt) => {
            const active = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-xs text-left transition-colors ${
                  active
                    ? "bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5] font-semibold"
                    : "text-[#475569] dark:text-[#cbd5e1] hover:bg-[#f1f5f9] dark:hover:bg-[#0f111a]"
                }`}
              >
                <span>{opt.label}</span>
                {active && <CheckIcon className="w-3.5 h-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </AnchoredDropdown>
    </div>
  );
}

export default PageSizeSelect;
