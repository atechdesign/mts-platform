import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  SearchIcon,
  XIcon,
  BuildingIcon,
  CalculatorIcon,
  GemIcon,
  MapPinIcon,
  FileTextIcon,
  LayoutDashboardIcon,
  ArrowRightIcon,
  ClockIcon,
  HashIcon,
  CommandIcon,
} from "lucide-react";
import { useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { type CompanyData } from "@admin/lib/companyData";
import type { SavedCalculation } from "@admin/lib/calculationStore";
import { usePreference } from "@admin/hooks/usePreference";
import { formatNumber } from "@admin/lib/utils";

// One-time migration: drop legacy recent-searches key
if (typeof window !== "undefined") {
  try { localStorage.removeItem("mts_recent_searches"); } catch { /* ignore */ } // allowed: one-time legacy cleanup
}

interface SearchResult {
  id: string;
  title: string;
  subtitle: string;
  category: "page" | "company" | "calculation" | "mineral" | "province";
  icon: "page" | "company" | "calculation" | "mineral" | "province";
  path: string;
  matchField?: string;
}

const PAGE_INDEX: {
  title: string;
  titleEn: string;
  path: string;
  keywords: string[];
}[] = [
  {
    title: "ພາບລວມ",
    titleEn: "Overview",
    path: "/",
    keywords: ["overview", "dashboard", "ພາບລວມ", "ໜ້າຫຼັກ", "ສະຖິຕິ"],
  },
  {
    title: "ຄ່າທຳນຽມ ແລະ ອາກອນ",
    titleEn: "Fees & Taxes Dashboard",
    path: "/dashboard",
    keywords: ["fee", "tax", "ຄ່າທຳນຽມ", "ອາກອນ", "dashboard"],
  },
  {
    title: "ໂຄງການສຳປະທານ",
    titleEn: "Concession Overview",
    path: "/concession-project",
    keywords: ["concession", "ສຳປະທານ", "ໂຄງການ", "ພາບລວມ"],
  },
  {
    title: "ການຄິດໄລ່ຄ່າຊັບພະຍາກອນ",
    titleEn: "Resource Calculation",
    path: "/resource-calculation",
    keywords: ["calculation", "resource", "ຄິດໄລ່", "ຊັບພະຍາກອນ", "ແຮ່ທາດ"],
  },
  {
    title: "ສ້າງການຄິດໄລ່ໃໝ່",
    titleEn: "New Calculation",
    path: "/resource-calculation/create",
    keywords: ["create", "new", "ສ້າງ", "ໃໝ່", "ຄິດໄລ່"],
  },
  {
    title: "ແຜນທີ່ດິຈິຕອລ",
    titleEn: "Digital Map",
    path: "/digital-map",
    keywords: ["map", "digital", "ແຜນທີ່", "ດິຈິຕອລ", "ທີ່ຕັ້ງ"],
  },
  {
    title: "ລາຍງານ",
    titleEn: "Reports",
    path: "/reports",
    keywords: ["report", "ລາຍງານ", "ສັງລວມ", "ສະຫຼຸບ"],
  },
  {
    title: "ການຄຸ້ມຄອງບໍລິສັດ",
    titleEn: "Company Management",
    path: "/company-management",
    keywords: ["company", "management", "ບໍລິສັດ", "ຄຸ້ມຄອງ"],
  },
  {
    title: "ຈັດການ Master Data",
    titleEn: "Master Data",
    path: "/master-data",
    keywords: ["master", "data", "ຈັດການ", "ຂໍ້ມູນ", "ແຮ່ທາດ", "ແຂວງ", "ອັດຕາ"],
  },
  {
    title: "Approval Workflow",
    titleEn: "Approval Workflow",
    path: "/approval-workflow",
    keywords: ["approval", "workflow", "ອະນຸມັດ", "ຂັ້ນຕອນ"],
  },
  {
    title: "ຈັດການອົງກອນ",
    titleEn: "Organization",
    path: "/organization",
    keywords: ["organization", "ອົງກອນ", "ກົມ", "ພະແນກ", "ກະຊວງ"],
  },
  {
    title: "ຕັ້ງຄ່າຜູ້ໃຊ້",
    titleEn: "User Settings",
    path: "/user-settings",
    keywords: ["settings", "user", "ຕັ້ງຄ່າ", "ຜູ້ໃຊ້", "ໂປຣໄຟລ"],
  },
];

const MINERAL_INDEX = [
  {
    nameLao: "ເພັດ",
    nameEn: "Diamond",
    code: "1.1",
    category: "ແກ້ວປະເສີດ ແລະ ຢົກ",
  },
  {
    nameLao: "ຣູບີ",
    nameEn: "Ruby",
    code: "1.2",
    category: "ແກ້ວປະເສີດ ແລະ ຢົກ",
  },
  {
    nameLao: "ຊັບຟາຍ",
    nameEn: "Sapphire",
    code: "1.3",
    category: "ແກ້ວປະເສີດ ແລະ ຢົກ",
  },
  {
    nameLao: "ມໍລະດົກ",
    nameEn: "Emerald",
    code: "1.4",
    category: "ແກ້ວປະເສີດ ແລະ ຢົກ",
  },
  {
    nameLao: "ຢົກ",
    nameEn: "Jade",
    code: "1.5",
    category: "ແກ້ວປະເສີດ ແລະ ຢົກ",
  },
  { nameLao: "ມຸກ", nameEn: "Pearl", code: "2.1", category: "ເຄີ່ງແກ້ວປະເສີດ" },
  { nameLao: "ເງີນ", nameEn: "Silver", code: "3.1", category: "ໂລຫະປະເສີດ" },
  { nameLao: "ຄໍາ", nameEn: "Gold", code: "3.2", category: "ໂລຫະປະເສີດ" },
  {
    nameLao: "ປລາຕີນ",
    nameEn: "Platinum",
    code: "3.3",
    category: "ໂລຫະປະເສີດ",
  },
  { nameLao: "ທອງ", nameEn: "Copper", code: "4.1", category: "ໂລຫະພື້ນຖານ" },
  { nameLao: "ຊືນ", nameEn: "Tin", code: "4.2", category: "ໂລຫະພື້ນຖານ" },
  { nameLao: "ກົ່ວ", nameEn: "Lead", code: "4.3", category: "ໂລຫະພື້ນຖານ" },
  { nameLao: "ສັງກະສີ", nameEn: "Zinc", code: "4.4", category: "ໂລຫະພື້ນຖານ" },
  {
    nameLao: "ອາລູມີນຽມ",
    nameEn: "Aluminium",
    code: "4.5",
    category: "ໂລຫະພື້ນຖານ",
  },
  {
    nameLao: "ເຫຼັກ",
    nameEn: "Iron Ore",
    code: "5.1",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
  },
  {
    nameLao: "ຕີຕານ",
    nameEn: "Titanium",
    code: "5.2",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
  },
  {
    nameLao: "ມັງການ",
    nameEn: "Manganese",
    code: "5.3",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
  },
  {
    nameLao: "ນິແກນ",
    nameEn: "Nickel",
    code: "5.6",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
  },
  {
    nameLao: "ໂຄບານ",
    nameEn: "Cobalt",
    code: "5.7",
    category: "ເຫຼັກ ແລະ ໂລຫະປະສົມ",
  },
  {
    nameLao: "ແຮ່ທາດຫາຍາກ",
    nameEn: "Rare Earth",
    code: "6.12",
    category: "ໂລຫະທີ່ມີໜ້ອຍ",
  },
  {
    nameLao: "ເກືອໂປຕັສ",
    nameEn: "Potash",
    code: "7.4",
    category: "ເກືອ ແລະ ແຮ່ທາດເຄມີ",
  },
  {
    nameLao: "ບາໄຣຕ",
    nameEn: "Barite",
    code: "8.2",
    category: "ແຮ່ທາດອຸດສາຫະກໍາ",
  },
  {
    nameLao: "ຫີນປູນ",
    nameEn: "Limestone",
    code: "9.1",
    category: "ດິນ-ຫີນອຸດສາຫະກໍາ",
  },
  { nameLao: "ຫີນອ່ອນ", nameEn: "Marble", code: "10.2", category: "ຫີນປະດັບ" },
  { nameLao: "ລິກໄນ", nameEn: "Lignite", code: "11.1", category: "ຖ່ານຫີນ" },
  {
    nameLao: "ບີທູມິນັດ",
    nameEn: "Bituminous",
    code: "11.3",
    category: "ຖ່ານຫີນ",
  },
  {
    nameLao: "ແອນຕຣາໄຊ",
    nameEn: "Anthracite",
    code: "11.4",
    category: "ຖ່ານຫີນ",
  },
  { nameLao: "ຖ່ານຕົມ", nameEn: "Peat", code: "11.5", category: "ຖ່ານຫີນ" },
];

const PROVINCE_LIST = [
  "ນະຄອນຫຼວງວຽງຈັນ",
  "ແຂວງຫຼວງພະບາງ",
  "ແຂວງສະຫວັນນະເຂດ",
  "ແຂວງຈຳປາສັກ",
  "ແຂວງວຽງຈັນ",
  "ແຂວງຫຼວງນໍ້າທາ",
  "ແຂວງບໍ່ແກ້ວ",
  "ແຂວງອຸດົມໄຊ",
  "ແຂວງຊຽງຂວາງ",
  "ແຂວງຄຳມ່ວນ",
  "ແຂວງໄຊຍະບູລີ",
  "ແຂວງຜົ້ງສາລີ",
  "ແຂວງບໍລິຄຳໄຊ",
  "ແຂວງເຊກອງ",
  "ແຂວງອັດຕະປື",
  "ແຂວງໄຊສົມບູນ",
  "ແຂວງຫົວພັນ",
  "ແຂວງສາລະວັນ",
];

function normalize(s: string): string {
  return s.toLowerCase().trim();
}

function matchScore(query: string, text: string): number {
  const q = normalize(query);
  const t = normalize(text);
  if (t === q) return 100;
  if (t.startsWith(q)) return 90;
  if (t.includes(q)) return 70;
  const words = q.split(/\s+/);
  const allMatch = words.every((w) => t.includes(w));
  if (allMatch) return 60;
  return 0;
}

interface SmartSearchProps {
  open: boolean;
  onClose: () => void;
}

export function SmartSearch({ open, onClose }: SmartSearchProps) {
  const [query, setQuery] = useState("");
  const [recentSearches, setRecentSearches] = usePreference<string[]>("recent_searches", []);
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [, navigate] = useLocation();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const { data: companiesData = [] } = useQuery<CompanyData[]>({
    queryKey: ["/api/companies"],
  });
  const { data: calculationsData = [] } = useQuery<SavedCalculation[]>({
    queryKey: ["/api/calculations"],
  });

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  const saveRecentSearch = useCallback(
    (term: string) => {
      const updated = [term, ...recentSearches.filter((s) => s !== term)].slice(
        0,
        8,
      );
      setRecentSearches(updated);
    },
    [recentSearches, setRecentSearches],
  );

  const results = useMemo((): SearchResult[] => {
    if (!query.trim()) return [];
    const q = query.trim();
    const all: (SearchResult & { score: number })[] = [];

    for (const page of PAGE_INDEX) {
      const titleScore = Math.max(
        matchScore(q, page.title),
        matchScore(q, page.titleEn),
        ...page.keywords.map((k) => matchScore(q, k)),
      );
      if (titleScore > 0) {
        all.push({
          id: `page-${page.path}`,
          title: page.title,
          subtitle: page.titleEn,
          category: "page",
          icon: "page",
          path: page.path,
          score: titleScore + 10,
        });
      }
    }

    for (const c of companiesData) {
      let bestScore = 0;
      let field = "";
      const checks: [string, string][] = [
        [c.nameLao || "", "ຊື່ບໍລິສັດ"],
        [c.concessionName || "", "ຊື່ສຳປະທານ"],
        [c.tin || "", "TIN"],
        [c.province || "", "ແຂວງ"],
        [c.district || "", "ເມືອງ"],
        [c.director || "", "ຜູ້ອໍານວຍການ"],
        ...(c.minerals || []).map((m) => [m, "ແຮ່ທາດ"] as [string, string]),
      ];
      for (const [text, f] of checks) {
        const s = matchScore(q, text);
        if (s > bestScore) {
          bestScore = s;
          field = f;
        }
      }
      if (bestScore > 0) {
        all.push({
          id: `company-${c.id}`,
          title: c.nameLao || c.concessionName || `ບໍລິສັດ #${c.id}`,
          subtitle: `${c.concessionName ? c.concessionName + " · " : ""}${c.province || ""}`,
          category: "company",
          icon: "company",
          path: `/company-management/${c.id}`,
          matchField: field,
          score: bestScore,
        });
      }
    }

    for (const calc of calculationsData) {
      let bestScore = 0;
      let field = "";
      const checks: [string, string][] = [
        [calc.company, "ບໍລິສັດ"],
        [calc.mineral, "ແຮ່ທາດ"],
        [calc.documentNumber || "", "ເລກທີ"],
        [calc.companyTin || "", "TIN"],
        [calc.statusLabel || "", "ສະຖານະ"],
      ];
      for (const [text, f] of checks) {
        const s = matchScore(q, text);
        if (s > bestScore) {
          bestScore = s;
          field = f;
        }
      }
      if (bestScore > 0) {
        all.push({
          id: `calc-${calc.id}`,
          title: `${calc.documentNumber || calc.id}`,
          subtitle: `${calc.company} · ${calc.mineral} · ${calc.totalValue}`,
          category: "calculation",
          icon: "calculation",
          path: `/resource-calculation/${calc.id}`,
          matchField: field,
          score: bestScore,
        });
      }
    }

    for (const m of MINERAL_INDEX) {
      const s = Math.max(
        matchScore(q, m.nameLao),
        matchScore(q, m.nameEn),
        matchScore(q, m.code),
        matchScore(q, m.category),
      );
      if (s > 0) {
        all.push({
          id: `mineral-${m.code}`,
          title: `${m.nameLao} (${m.nameEn})`,
          subtitle: `${m.category} · ລະຫັດ ${m.code}`,
          category: "mineral",
          icon: "mineral",
          path: "/master-data",
          score: s,
        });
      }
    }

    for (const prov of PROVINCE_LIST) {
      const s = matchScore(q, prov);
      if (s > 0) {
        const count = companiesData.filter((c) => c.province === prov).length;
        all.push({
          id: `prov-${prov}`,
          title: prov,
          subtitle: `${formatNumber(count, { maxDecimals: 0 })} ບໍລິສັດ`,
          category: "province",
          icon: "province",
          path: `/company-management`,
          score: s,
        });
      }
    }

    all.sort((a, b) => b.score - a.score);
    return all.slice(0, 20);
  }, [query, companiesData, calculationsData]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [results]);

  const handleSelect = useCallback(
    (result: SearchResult) => {
      saveRecentSearch(query);
      onClose();
      navigate(result.path);
    },
    [query, navigate, onClose, saveRecentSearch],
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && results[selectedIndex]) {
      e.preventDefault();
      handleSelect(results[selectedIndex]);
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  const categoryIcon = (icon: string) => {
    switch (icon) {
      case "page":
        return <LayoutDashboardIcon className="w-4 h-4" />;
      case "company":
        return <BuildingIcon className="w-4 h-4" />;
      case "calculation":
        return <CalculatorIcon className="w-4 h-4" />;
      case "mineral":
        return <GemIcon className="w-4 h-4" />;
      case "province":
        return <MapPinIcon className="w-4 h-4" />;
      default:
        return <FileTextIcon className="w-4 h-4" />;
    }
  };

  const categoryLabel = (cat: string) => {
    switch (cat) {
      case "page":
        return "ໜ້າ";
      case "company":
        return "ບໍລິສັດ";
      case "calculation":
        return "ການຄິດໄລ່";
      case "mineral":
        return "ແຮ່ທາດ";
      case "province":
        return "ແຂວງ";
      default:
        return cat;
    }
  };

  const categoryColor = (cat: string) => {
    switch (cat) {
      case "page":
        return "bg-[#eef2ff] text-[#4f46e5] dark:bg-[#312e5f] dark:text-[#a5b4fc]";
      case "company":
        return "bg-[#ecfdf5] text-[#059669] dark:bg-[#064e3b] dark:text-[#6ee7b7]";
      case "calculation":
        return "bg-[#fff7ed] text-[#ea580c] dark:bg-[#431407] dark:text-[#fdba74]";
      case "mineral":
        return "bg-[#fdf4ff] text-[#a855f7] dark:bg-[#3b0764] dark:text-[#d8b4fe]";
      case "province":
        return "bg-[#f0f9ff] text-[#0284c7] dark:bg-[#0c4a6e] dark:text-[#7dd3fc]";
      default:
        return "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300";
    }
  };

  if (!open) return null;

  const grouped = results.reduce<Record<string, SearchResult[]>>((acc, r) => {
    (acc[r.category] = acc[r.category] || []).push(r);
    return acc;
  }, {});

  const flatResults = results;

  // Portal to <body> so the fixed full-screen overlay escapes the shell's
  // stacking context (the header/content forms one below the sidebar) and
  // dims the ENTIRE viewport — sidebar included — instead of only the
  // content pane.
  return createPortal(
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[2000] bg-black/50 backdrop-blur-[4px] flex items-start justify-center pt-[8vh] sm:pt-[12vh] px-4"
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose();
      }}
      data-testid="smart-search-overlay"
    >
      <div
        className="w-full max-w-[680px] bg-white dark:bg-[#0f111a] rounded-2xl border border-[#dedcff] dark:border-[#1e2235] overflow-hidden animate-in fade-in zoom-in-95 duration-200 shadow-2xl"
        data-testid="smart-search-modal"
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#eef0f6] dark:border-[#1e2235]">
          <SearchIcon className="w-5 h-5 text-[#4f46e5] dark:text-[#a5b4fc] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="ຄົ້ນຫາບໍລິສັດ, ແຮ່ທາດ, ການຄິດໄລ່, ໜ້າ..."
            className="flex-1 bg-transparent text-[15px] text-[#202020] dark:text-[#e2e8f0] placeholder-[#94a3b8] outline-none "
            data-testid="input-smart-search"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="w-6 h-6 flex items-center justify-center rounded-full hover:bg-[#f1f5f9] dark:hover:bg-[#1e293b] transition-colors"
              data-testid="button-clear-search"
            >
              <XIcon className="w-4 h-4 text-[#94a3b8]" />
            </button>
          )}
          <kbd className="hidden sm:flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#f1f5f9] dark:bg-[#1e293b] text-[11px] text-[#94a3b8]  border border-[#e2e8f0] dark:border-[#334155]">
            ESC
          </kbd>
        </div>

        <div
          className="max-h-[60vh] overflow-y-auto overscroll-contain"
          data-testid="search-results-container"
        >
          {!query.trim() && (
            <div className="px-4 py-4">
              {recentSearches.length > 0 && (
                <div className="mb-4">
                  <p className="text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-2 ">
                    ຄົ້ນຫາຫຼ້າສຸດ
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {recentSearches.map((s, i) => (
                      <button
                        key={i}
                        onClick={() => setQuery(s)}
                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[13px] text-[#475569] dark:text-[#94a3b8] bg-[#f8f9fc] dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:border-[#c7d2fe] dark:hover:border-[#4338ca] transition-colors "
                        data-testid={`recent-search-${i}`}
                      >
                        <ClockIcon className="w-3 h-3" />
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <p className="text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider mb-2 ">
                  ຄົ້ນຫາດ່ວນ
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    {
                      label: "ບໍລິສັດທັງໝົດ",
                      q: "ບໍລິສັດ",
                      icon: <BuildingIcon className="w-3.5 h-3.5" />,
                    },
                    {
                      label: "ການຄິດໄລ່",
                      q: "ການຄິດໄລ່",
                      icon: <CalculatorIcon className="w-3.5 h-3.5" />,
                    },
                    {
                      label: "ແຮ່ທາດ",
                      q: "ແຮ່ທາດ",
                      icon: <GemIcon className="w-3.5 h-3.5" />,
                    },
                    {
                      label: "ລາຍງານ",
                      q: "ລາຍງານ",
                      icon: <FileTextIcon className="w-3.5 h-3.5" />,
                    },
                  ].map((item, i) => (
                    <button
                      key={i}
                      onClick={() => setQuery(item.q)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-[13px] text-[#475569] dark:text-[#94a3b8] bg-[#f8f9fc] dark:bg-[#16192a] border border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] hover:border-[#c7d2fe] dark:hover:border-[#4338ca] transition-colors  text-left"
                      data-testid={`quick-search-${i}`}
                    >
                      {item.icon}
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {query.trim() && results.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 px-4">
              <SearchIcon className="w-10 h-10 text-[#cbd5e1] dark:text-[#334155] mb-3" />
              <p className="text-[15px] text-[#475569] dark:text-[#94a3b8] ">
                ບໍ່ພົບຜົນການຄົ້ນຫາ
              </p>
              <p className="text-[13px] text-[#94a3b8] dark:text-[#475569] mt-1 ">
                ລອງໃຊ້ຄຳຄົ້ນຫາອື່ນ
              </p>
            </div>
          )}

          {query.trim() && results.length > 0 && (
            <div className="py-2">
              {(
                [
                  "page",
                  "company",
                  "calculation",
                  "mineral",
                  "province",
                ] as const
              ).map((cat) => {
                const items = grouped[cat];
                if (!items || items.length === 0) return null;
                return (
                  <div key={cat} className="mb-1">
                    <div className="px-4 pt-2 pb-1">
                      <p className="text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider ">
                        {categoryLabel(cat)} ({items.length})
                      </p>
                    </div>
                    {items.map((r) => {
                      const globalIdx = flatResults.indexOf(r);
                      const isSelected = globalIdx === selectedIndex;
                      return (
                        <button
                          key={r.id}
                          onClick={() => handleSelect(r)}
                          onMouseEnter={() => setSelectedIndex(globalIdx)}
                          className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                            isSelected
                              ? "bg-[#eef2ff] dark:bg-[#312e5f]"
                              : "hover:bg-[#f8f9fc] dark:hover:bg-[#16192a]"
                          }`}
                          data-testid={`search-result-${r.id}`}
                        >
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${categoryColor(r.category)}`}
                          >
                            {categoryIcon(r.icon)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[14px] text-[#202020] dark:text-[#e2e8f0] font-medium truncate ">
                              {r.title}
                            </p>
                            <p className="text-[12px] text-[#94a3b8] truncate ">
                              {r.subtitle}
                              {r.matchField && (
                                <span className="ml-1.5 text-[11px] text-[#4f46e5] dark:text-[#a5b4fc]">
                                  · {r.matchField}
                                </span>
                              )}
                            </p>
                          </div>
                          <ArrowRightIcon
                            className={`w-4 h-4 shrink-0 transition-opacity ${isSelected ? "text-[#4f46e5] dark:text-[#a5b4fc] opacity-100" : "opacity-0"}`}
                          />
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[#eef0f6] dark:border-[#1e2235] flex items-center justify-between">
          <div className="flex items-center gap-3 text-[11px] text-[#94a3b8] ">
            <span className="flex items-center gap-1">
              <kbd className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#f1f5f9] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] text-[10px]">
                ↑
              </kbd>
              <kbd className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#f1f5f9] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] text-[10px]">
                ↓
              </kbd>
              ນຳທາງ
            </span>
            <span className="flex items-center gap-1">
              <kbd className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#f1f5f9] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] text-[10px]">
                ↵
              </kbd>
              ເລືອກ
            </span>
            <span className="flex items-center gap-1">
              <kbd className="inline-flex items-center px-1.5 h-5 rounded bg-[#f1f5f9] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] text-[10px]">
                ESC
              </kbd>
              ປິດ
            </span>
          </div>
          <kbd className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#f1f5f9] dark:bg-[#1e293b] border border-[#e2e8f0] dark:border-[#334155] text-[11px] text-[#94a3b8] ">
            <CommandIcon className="w-3 h-3" />K
          </kbd>
        </div>
      </div>
    </div>,
    document.body,
  );
}
