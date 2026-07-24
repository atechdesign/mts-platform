import { useState, useRef } from "react";
import { ChevronDownIcon, CheckCircleIcon } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { AnchoredDropdown } from "@/components/AnchoredDropdown";

const font = "";

export function DropdownFilter({
  value,
  options,
  onChange,
  icon: Icon,
  accentColor = "#4f46e5",
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  icon: LucideIcon;
  placeholder?: string;
  accentColor?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const isActive = value !== (options[0]?.value ?? "");
  const selected = options.find((o) => o.value === value) ?? options[0];

  // Outside-click / scroll / resize close is handled by AnchoredDropdown.

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2 pl-3 pr-2.5 py-2.5 text-sm rounded-xl border cursor-pointer transition-all focus:outline-none ${
          isActive
            ? "border-[#4f46e5] text-[#4f46e5] font-semibold bg-[#eef2ff] dark:bg-[#1e1b4b]"
            : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#0f111a] text-[#475569] dark:text-[#94a3b8] hover:border-[#4f46e5]/40"
        }`}
      >
        <Icon className="w-4 h-4 shrink-0" style={{ color: accentColor }} />
        <span className={`${font} whitespace-nowrap`}>{selected?.label}</span>
        <ChevronDownIcon
          className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>

      <AnchoredDropdown
        open={open}
        anchorRef={ref}
        onClose={() => setOpen(false)}
      >
        <div className="min-w-[200px] max-w-[340px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl shadow-xl overflow-hidden animate-in fade-in-0 zoom-in-95 duration-100">
          <div className="p-1.5 space-y-0.5 max-h-[280px] overflow-y-auto">
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`w-full flex items-start gap-2.5 px-3 py-2 rounded-lg text-sm text-left transition-colors ${font} ${
                    active
                      ? "text-white font-semibold"
                      : "text-[#475569] dark:text-[#cbd5e1] hover:bg-[#f1f5f9] dark:hover:bg-[#0f111a]"
                  }`}
                  style={active ? { background: accentColor } : {}}
                >
                  {active ? (
                    <CheckCircleIcon className="w-3.5 h-3.5 mt-0.5 shrink-0 opacity-80" />
                  ) : (
                    <span className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  )}
                  <span className="flex-1 min-w-0 leading-snug break-words">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </AnchoredDropdown>
    </div>
  );
}
