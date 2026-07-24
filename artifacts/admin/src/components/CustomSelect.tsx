// Cloned from the Public-Works platform's document-templates module
// (artifacts/public-works/web/src/components/CustomSelect.tsx) — a portal-
// mounted dropdown with search + smart above/below positioning. Only the
// theme hook and accent color were adapted to MTS conventions (useTheme +
// #4f46e5 instead of ThemeContext + --ws-primary).
import { useState, useEffect, useRef, ReactNode } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronUp, Check, Search } from "lucide-react";
import { useTheme } from "@/lib/useTheme";

export interface SelectOption {
  value: string;
  label: string;
  icon?: ReactNode;
  hint?: string;
}

interface Props {
  value: string;
  onChange: (v: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
  loading?: boolean;
  className?: string;
}

const PW = "#4f46e5";

export default function CustomSelect({
  value, onChange, options, placeholder = "-- ເລືອກ --",
  disabled = false, searchable = false, loading = false, className = "",
}: Props) {
  const { isDark } = useTheme();
  const [open, setOpen]         = useState(false);
  const [query, setQuery]       = useState("");
  const [pos, setPos]           = useState<{ top?: number; bottom?: number; left: number; width: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = options.find((o) => o.value === value);
  const filtered = query
    ? options.filter((o) => o.label.toLowerCase().includes(query.toLowerCase()))
    : options;

  const openMenu = () => {
    if (!btnRef.current || disabled || loading) return;
    const r = btnRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom - 8;
    const spaceAbove = r.top - 8;
    const dropH = Math.min(filtered.length * 44 + (searchable ? 52 : 8), 280);

    let newPos: typeof pos;
    if (spaceBelow >= dropH || spaceBelow >= spaceAbove) {
      newPos = { top: r.bottom + 4, left: r.left, width: r.width };
    } else {
      newPos = { bottom: window.innerHeight - r.top + 4, left: r.left, width: r.width };
    }
    setPos(newPos);
    setOpen(true);
    setQuery("");
    setTimeout(() => searchRef.current?.focus(), 30);
  };

  const closeMenu = () => { setOpen(false); setPos(null); setQuery(""); };

  // Recompute the panel position from the trigger's current rect — used to keep the
  // dropdown glued to the button while the surrounding container (e.g. a modal) scrolls.
  const reposition = () => {
    if (!btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom - 8;
    const spaceAbove = r.top - 8;
    const dropH = Math.min(options.length * 44 + (searchable ? 52 : 8), 280);
    setPos(spaceBelow >= dropH || spaceBelow >= spaceAbove
      ? { top: r.bottom + 4, left: r.left, width: r.width }
      : { bottom: window.innerHeight - r.top + 4, left: r.left, width: r.width });
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("[data-cs-menu]") ||
          (e.target as HTMLElement).closest("[data-cs-btn]")) return;
      closeMenu();
    };
    // Follow the trigger on scroll instead of closing — but ignore scrolls that
    // originate inside the menu's own option list so the list stays scrollable.
    const onScroll = (e: Event) => {
      if ((e.target as HTMLElement)?.closest?.("[data-cs-menu]")) return;
      reposition();
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", reposition);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", reposition);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, options.length, searchable]);

  const btn = `flex items-center gap-2 w-full rounded-xl px-3 py-2.5 text-sm border outline-none transition-all text-left ${
    disabled || loading
      ? isDark ? "bg-[#1c2128] border-[#30363d] text-white/40 cursor-not-allowed"
               : "bg-[#f8fafc] dark:bg-[#0f111a] border-[#e2e8f0] dark:border-[#2d3348] text-[#94a3b8] cursor-not-allowed"
      : open
      ? isDark ? "bg-[#1c2130] border-[#4f46e5] text-white"
               : "bg-white dark:bg-[#1a1d2e] border-[#4f46e5] text-[#0f172a] dark:text-white"
      : isDark ? "bg-[#1c2128] border-[#30363d] text-white hover:border-[rgba(79,70,229,0.5)]"
               : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#0f172a] dark:text-white hover:border-[rgba(79,70,229,0.5)]"
  } ${className}`;

  return (
    <>
      <button ref={btnRef} data-cs-btn type="button"
        onClick={() => open ? closeMenu() : openMenu()}
        className={btn}
        style={open ? { boxShadow: `0 0 0 3px rgba(79,70,229,0.094)` } : {}}
        disabled={disabled || loading}
      >
        {selected?.icon && <span className="shrink-0 text-[#4f46e5]">{selected.icon}</span>}
        <span className="flex-1 truncate font-medium">
          {loading ? "ກຳລັງໂຫຼດ..." : (selected?.label ?? <span className={isDark ? "text-white/30" : "text-[#94a3b8]"}>{placeholder}</span>)}
        </span>
        {open
          ? <ChevronUp size={15} className="shrink-0" style={{ color: PW }} />
          : <ChevronDown size={15} className={`shrink-0 ${isDark ? "text-white/30" : "text-[#94a3b8]"}`} />}
      </button>

      {open && pos && createPortal(
        <div data-cs-menu
          className={`fixed z-[9999] rounded-2xl border shadow-2xl overflow-hidden flex flex-col ${
            isDark ? "bg-[#1c2128] border-[#30363d]" : "bg-white dark:bg-[#1a1d2e] border-[#e8edf5]"
          }`}
          style={{ ...pos, minWidth: pos.width, maxWidth: Math.max(pos.width, 320) }}
        >
          {searchable && (
            <div className={`px-3 pt-2.5 pb-1.5 border-b ${isDark ? "border-[#30363d]" : "border-[#f1f5f9]"}`}>
              <div className="relative">
                <Search size={13} className={`absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? "text-white/30" : "text-[#94a3b8]"}`} />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="ຄົ້ນຫາ..."
                  className={`w-full pl-8 pr-3 py-1.5 text-xs rounded-xl outline-none border transition-colors ${
                    isDark ? "bg-[#0d1117] border-[#30363d] text-white placeholder-white/30 focus:border-[rgba(79,70,229,0.6)]"
                           : "bg-[#f8fafc] dark:bg-[#0f111a] border-[#e2e8f0] dark:border-[#2d3348] text-[#0f172a] dark:text-white placeholder-[#94a3b8] focus:border-[rgba(79,70,229,0.4)]"}`}
                />
              </div>
            </div>
          )}
          <div className="overflow-y-auto" style={{ maxHeight: 240 }}>
            {filtered.length === 0 ? (
              <p className={`px-4 py-3 text-xs text-center ${isDark ? "text-white/30" : "text-[#94a3b8]"}`}>
                ບໍ່ພົບລາຍການ
              </p>
            ) : filtered.map((opt) => {
              const isSel = opt.value === value;
              return (
                <button
                  key={opt.value} type="button"
                  onClick={() => { onChange(opt.value); closeMenu(); }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm text-left transition-colors ${
                    isSel
                      ? isDark ? "bg-[rgba(79,70,229,0.2)] text-white" : "bg-[#eef2ff] text-[#4f46e5]"
                      : isDark ? "text-white/80 hover:bg-white/5" : "text-[#374151] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]"
                  }`}
                >
                  {opt.icon && <span className={`shrink-0 ${isSel ? "" : isDark ? "text-white/40" : "text-[#94a3b8]"}`}
                    style={isSel ? { color: PW } : {}}>{opt.icon}</span>}
                  <span className="flex-1 font-medium truncate">{opt.label}</span>
                  {opt.hint && !isSel && (
                    <span className={`text-[11px] shrink-0 ${isDark ? "text-white/30" : "text-[#94a3b8]"}`}>{opt.hint}</span>
                  )}
                  {isSel && <Check size={14} className="shrink-0" style={{ color: PW }} />}
                </button>
              );
            })}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
