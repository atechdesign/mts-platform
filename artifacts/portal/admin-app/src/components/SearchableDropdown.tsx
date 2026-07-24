import { useState, useRef, useEffect, useMemo, useCallback, useLayoutEffect } from "react";
import { createPortal } from "react-dom";
import { ChevronDownIcon, SearchIcon, CheckIcon, XIcon } from "lucide-react";
import { normalizeSearchText } from "@admin/lib/searchText";

export interface DropdownOption {
  value: string;
  label: string;
  checked?: boolean;
}

interface SearchableDropdownProps {
  options: DropdownOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  searchable?: boolean;
  disabled?: boolean;
  clearable?: boolean;
  closeOnSelect?: boolean;
  className?: string;
  portal?: boolean;
  "data-testid"?: string;
  name?: string;
}

export function SearchableDropdown({
  options,
  value,
  onChange,
  placeholder = "-- ເລືອກ --",
  searchable = true,
  disabled = false,
  clearable = false,
  closeOnSelect = true,
  className = "",
  portal = false,
  "data-testid": testId,
  name,
}: SearchableDropdownProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const [portalPosition, setPortalPosition] = useState({
    top: 0,
    left: 0,
    width: 0,
  });
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const selectedLabel = useMemo(() => {
    const found = options.find((o) => o.value === value);
    return found ? found.label : "";
  }, [options, value]);

  const showSearch = searchable && options.length > 4;

  const optionRenderKey = (opt: DropdownOption, idx: number): string => {
    const sourceIdx = options.indexOf(opt);
    const stableIdx = sourceIdx >= 0 ? sourceIdx : idx;
    return `${opt.value}::${opt.label}::${stableIdx}`;
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return options;
    const q = normalizeSearchText(search);
    return options.filter(
      (o) =>
        normalizeSearchText(o.label).includes(q) ||
        normalizeSearchText(o.value).includes(q),
    );
  }, [options, search]);

  useEffect(() => {
    if (open) {
      if (showSearch && searchInputRef.current) {
        setTimeout(() => searchInputRef.current?.focus(), 50);
      }
      const idx = filtered.findIndex((o) => o.value === value);
      setHighlightIdx(idx >= 0 ? idx : 0);
    } else {
      setSearch("");
      setHighlightIdx(-1);
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      setHighlightIdx((prev) => {
        if (filtered.length === 0) return -1;
        const idx = filtered.findIndex((o) => o.value === value);
        return idx >= 0 ? idx : 0;
      });
    }
  }, [search, filtered]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      const inTrigger = containerRef.current?.contains(e.target as Node);
      const inDropdown = dropdownRef.current?.contains(e.target as Node);
      if (!inTrigger && !inDropdown) {
        setOpen(false);
      }
    };
    if (open) document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open]);

  const updatePortalPosition = useCallback(() => {
    if (!portal || typeof window === "undefined" || !containerRef.current) {
      return;
    }
    const rect = containerRef.current.getBoundingClientRect();
    const viewportPadding = 8;
    const left = Math.min(
      Math.max(viewportPadding, rect.left),
      Math.max(viewportPadding, window.innerWidth - rect.width - viewportPadding),
    );
    // Flip the menu ABOVE the trigger when there isn't room below — so a
    // page-size dropdown sitting in a bottom footer opens upward instead of
    // spilling off-screen. Measures the rendered menu (estimate on first open).
    const menuH = dropdownRef.current?.offsetHeight || 240;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < menuH + 12 && rect.top > spaceBelow;
    setPortalPosition({
      top: openUp ? Math.max(viewportPadding, rect.top - menuH - 4) : rect.bottom + 4,
      left,
      width: rect.width,
    });
  }, [portal]);

  useLayoutEffect(() => {
    if (open && portal) updatePortalPosition();
  }, [open, portal, updatePortalPosition, filtered.length]);

  useEffect(() => {
    if (!open || !portal || typeof window === "undefined") return;
    updatePortalPosition();
    window.addEventListener("resize", updatePortalPosition);
    window.addEventListener("scroll", updatePortalPosition, true);
    return () => {
      window.removeEventListener("resize", updatePortalPosition);
      window.removeEventListener("scroll", updatePortalPosition, true);
    };
  }, [open, portal, updatePortalPosition]);

  const scrollToHighlight = useCallback((idx: number) => {
    if (listRef.current) {
      const items = listRef.current.querySelectorAll('[role="option"]');
      if (items[idx]) items[idx].scrollIntoView({ block: "nearest" });
    }
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!open) {
        if (
          e.key === "ArrowDown" ||
          e.key === "ArrowUp" ||
          e.key === "Enter" ||
          e.key === " "
        ) {
          e.preventDefault();
          setOpen(true);
        }
        return;
      }

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setHighlightIdx((prev) => {
            const next = prev < filtered.length - 1 ? prev + 1 : 0;
            scrollToHighlight(next);
            return next;
          });
          break;
        case "ArrowUp":
          e.preventDefault();
          setHighlightIdx((prev) => {
            const next = prev > 0 ? prev - 1 : filtered.length - 1;
            scrollToHighlight(next);
            return next;
          });
          break;
        case "Enter":
          e.preventDefault();
          if (highlightIdx >= 0 && highlightIdx < filtered.length) {
            onChange(filtered[highlightIdx].value);
            if (closeOnSelect) setOpen(false);
          }
          break;
        case "Escape":
          e.preventDefault();
          setOpen(false);
          break;
      }
    },
    [open, filtered, highlightIdx, onChange, closeOnSelect, scrollToHighlight],
  );

  const dropdownContent = open ? (
    <div
      ref={dropdownRef}
      className={`${portal ? "fixed" : "absolute mt-1 w-full"} z-[9999] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] rounded-xl shadow-[#4f46e5]/5 overflow-hidden animate-in fade-in-0 zoom-in-95 duration-100`}
      style={
        portal
          ? {
              top: portalPosition.top,
              left: portalPosition.left,
              width: portalPosition.width,
            }
          : undefined
      }
      role="listbox"
      data-portal={portal ? "true" : undefined}
      data-testid={testId ? `${testId}-dropdown` : undefined}
    >
      {showSearch && (
        <div className="p-2 border-b border-[#f1f5f9]">
          <div className="relative">
            <SearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-[#94a3b8]" />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ຄົ້ນຫາ..."
              className="w-full pl-8 pr-8 py-1.5 border border-[#e2e8f0] rounded-lg text-sm text-[#202020] placeholder:text-[#c0c7d1] focus:outline-none focus:ring-1 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5]"
              data-testid={testId ? `${testId}-search` : undefined}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded hover:bg-[#f1f5f9]"
              >
                <XIcon className="size-3 text-[#94a3b8]" />
              </button>
            )}
          </div>
        </div>
      )}
      <div
        ref={listRef}
        className="max-h-[220px] overflow-y-auto py-1 scrollbar-thin"
      >
        {filtered.length === 0 ? (
          <div className="px-3 py-4 text-center">
            <p className="text-xs text-[#94a3b8]">ບໍ່ພົບຜົນລັບ</p>
          </div>
        ) : (
          filtered.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isChecked = isSelected || Boolean(opt.checked);
            const isHighlighted = idx === highlightIdx;
            return (
              <button
                key={optionRenderKey(opt, idx)}
                type="button"
                role="option"
                aria-selected={isChecked}
                data-selected={isSelected}
                data-checked={isChecked}
                onClick={() => {
                  onChange(opt.value);
                  if (closeOnSelect) setOpen(false);
                }}
                onMouseEnter={() => setHighlightIdx(idx)}
                className={`w-full flex items-center gap-2 px-3 py-2 text-left text-sm transition-colors
 ${
   isSelected
     ? "bg-[#eeedff] text-[#4f46e5] font-medium"
     : isChecked
       ? "bg-[#f8f7ff] text-[#202020] font-medium"
     : isHighlighted
       ? "bg-[#f8f9fc] text-[#202020]"
       : "text-[#202020] hover:bg-[#f8f9fc]"
 }`}
                data-testid={
                  testId ? `${testId}-option-${opt.value}` : undefined
                }
              >
                <span className="flex-1 truncate">{opt.label}</span>
                {isChecked && (
                  <CheckIcon className="size-4 text-[#4f46e5] shrink-0" />
                )}
              </button>
            );
          })
        )}
      </div>
    </div>
  ) : null;

  return (
    <div
      ref={containerRef}
      className={`relative ${className}`}
      data-testid={testId}
      onKeyDown={handleKeyDown}
    >
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        onClick={() => {
          if (!disabled) setOpen(!open);
        }}
        disabled={disabled}
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        className={`w-full flex items-center justify-between gap-2 border rounded-xl px-3 py-2 text-sm transition-all
 ${disabled ? "bg-[#f1f5f9] text-[#94a3b8] cursor-not-allowed border-[#e2e8f0]" : "bg-white dark:bg-[#1a1d2e] text-[#202020] border-[#e2e8f0] hover:border-[#c7c6ef] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/20 focus:border-[#4f46e5]"}
 ${open ? "ring-2 ring-[#4f46e5]/20 border-[#4f46e5]" : ""}`}
        data-testid={testId ? `${testId}-trigger` : undefined}
      >
        <span
          className={`truncate text-left ${!selectedLabel ? "text-[#94a3b8]" : ""}`}
        >
          {selectedLabel || placeholder}
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {clearable && value && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              onClick={(e) => {
                e.stopPropagation();
                onChange("");
                setOpen(false);
              }}
              className="p-0.5 rounded hover:bg-[#f1f5f9]"
              aria-label="ລ້າງຄ່າ"
            >
              <XIcon className="size-3.5 text-[#94a3b8]" />
            </span>
          )}
          <ChevronDownIcon
            className={`size-4 text-[#94a3b8] transition-transform ${open ? "rotate-180" : ""}`}
          />
        </span>
      </button>

      {portal && dropdownContent && typeof document !== "undefined"
        ? createPortal(dropdownContent, document.body)
        : dropdownContent}
    </div>
  );
}
