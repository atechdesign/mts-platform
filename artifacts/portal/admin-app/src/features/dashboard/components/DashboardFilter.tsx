import React, { useState, useRef, useEffect, useMemo } from "react";
import { useLanguage } from "@admin/lib/useLanguage";
import {
  SearchIcon,
  CalendarIcon,
  ChevronDownIcon,
  CheckIcon,
  FilterIcon,
  Building2Icon,
} from "lucide-react";

const font = "font-['Noto_Sans_Lao','Inter',sans-serif]";

type Option = { val: string; lo: string; en: string };

const TAX_TYPES: Option[] = [
  { val: "", lo: "ອາກອນທັງໝົດ", en: "All Taxes" },
  { val: "royalty", lo: "ຄ່າພາກຫຼວງ", en: "Royalty" },
  { val: "concession", lo: "ຄ່າສຳປະທານ", en: "Concession Fee" },
  { val: "income", lo: "ອາກອນລາຍໄດ້", en: "Income Tax" },
  { val: "vat", lo: "ມູນຄ່າເພີ່ມ (VAT)", en: "VAT" },
  { val: "customs", lo: "ພາສີສາຫາກອນ", en: "Customs Duty" },
  { val: "fines", lo: "ຄ່າປັບໃໝ", en: "Fines & Penalties" },
];

const PROVINCES: Option[] = [
  { val: "", lo: "ທຸກແຂວງ", en: "All Provinces" },
  { val: "vientiane-capital", lo: "ນະຄອນຫຼວງວຽງຈັນ", en: "Vientiane Capital" },
  { val: "vientiane", lo: "ວຽງຈັນ", en: "Vientiane" },
  { val: "luang-prabang", lo: "ຫຼວງພະບາງ", en: "Luang Prabang" },
  { val: "savannakhet", lo: "ສະຫວັນນະເຂດ", en: "Savannakhet" },
  { val: "champasak", lo: "ຈຳປາສັກ", en: "Champasak" },
  { val: "xieng-khouang", lo: "ຊຽງຂວາງ", en: "Xieng Khouang" },
  { val: "oudomxay", lo: "ອຸດົມໄຊ", en: "Oudomxay" },
  { val: "bokeo", lo: "ບໍ່ແກ້ວ", en: "Bokeo" },
  { val: "luang-namtha", lo: "ຫຼວງນ້ຳທາ", en: "Luang Namtha" },
  { val: "phongsaly", lo: "ຜົ້ງສາລີ", en: "Phongsaly" },
  { val: "houaphanh", lo: "ຫົວພັນ", en: "Houaphanh" },
  { val: "xayaboury", lo: "ໄຊຍະບູລີ", en: "Xayaboury" },
  { val: "borikhamxay", lo: "ບໍລິຄຳໄຊ", en: "Borikhamxay" },
  { val: "khammouane", lo: "ຄຳມ່ວນ", en: "Khammouane" },
  { val: "salavan", lo: "ສາລະວັນ", en: "Salavan" },
  { val: "sekong", lo: "ເຊກອງ", en: "Sekong" },
  { val: "attapeu", lo: "ອັດຕະປື", en: "Attapeu" },
  { val: "xaysomboun", lo: "ໄຊສົມບູນ", en: "Xaysomboun" },
];

function getYearOptions(lo: boolean): Option[] {
  const current = new Date().getFullYear();
  const list: Option[] = [
    { val: "", lo: "ທຸກປີ", en: "All Years" },
  ];
  for (let y = current; y >= current - 6; y--) {
    list.push({ val: String(y), lo: String(y), en: String(y) });
  }
  return list;
}

function useClickOutside(
  ref: React.RefObject<HTMLElement>,
  onClose: () => void,
) {
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [ref, onClose]);
}

/* ── Generic Pill Dropdown ── */
function PillDropdown({
  value,
  options,
  onChange,
  lo,
  icon,
  minWidth = "min-w-[140px]",
}: {
  value: string;
  options: Option[];
  onChange: (v: string) => void;
  lo: boolean;
  icon: React.ReactNode;
  minWidth?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null!);
  useClickOutside(ref, () => setOpen(false));

  const selected = options.find((o) => o.val === value) ?? options[0];

  return (
    <div ref={ref} className={`relative ${minWidth}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full h-11 px-4 flex items-center justify-between gap-2 rounded-xl border text-sm transition-colors ${font} ${
          open
            ? "border-[#4f46e5] bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5]"
            : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#1e293b] dark:text-white hover:border-[#4f46e5]/60"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="shrink-0 text-[#64748b] dark:text-[#94a3b8]">
            {icon}
          </span>
          <span className="truncate">{lo ? selected.lo : selected.en}</span>
        </div>
        <ChevronDownIcon
          className={`w-4 h-4 shrink-0 text-[#94a3b8] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1.5 min-w-full max-h-72 overflow-y-auto z-50 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-xl">
          {options.map((opt) => (
            <button
              key={opt.val || "__all"}
              type="button"
              onClick={() => {
                onChange(opt.val);
                setOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 text-sm transition-colors text-left whitespace-nowrap ${font} ${
                value === opt.val
                  ? "bg-[#eef2ff] dark:bg-[#312e5f] text-[#4f46e5]"
                  : "hover:bg-[#f8faff] dark:hover:bg-[#16192a] text-[#1e293b] dark:text-white"
              }`}
            >
              <span className="flex-1">{lo ? opt.lo : opt.en}</span>
              {value === opt.val && (
                <CheckIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Main Component ── */
export const DashboardFilter = () => {
  const { language } = useLanguage();
  const lo = language === "lo";

  const [search, setSearch] = useState("");
  const [year, setYear] = useState("");
  const [taxType, setTaxType] = useState("");
  const [province, setProvince] = useState("");

  const yearOptions = useMemo(() => getYearOptions(lo), [lo]);

  return (
    <div
      className={`rounded-[20px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] p-5 ${font}`}
    >
      {/* Header */}
      <div className="flex items-start gap-2 mb-4">
        <SearchIcon className="w-5 h-5 mt-0.5 text-[#4f46e5] shrink-0" />
        <div>
          <h3
            className={`text-base font-bold text-[#1e293b] dark:text-white leading-tight ${font}`}
          >
            {lo ? "ຄົ້ນຫາຂໍ້ມູນ" : "Search Data"}
          </h3>
          <p
            className={`text-xs text-[#64748b] dark:text-[#94a3b8] mt-1 ${font}`}
          >
            {lo
              ? "ຄົ້ນຫາ ບໍລິສັດ, ເລກ TIN ຫຼື ປະເພດອາກອນ ໄດ້ທັນທີ"
              : "Search company, TIN or tax type instantly"}
          </p>
        </div>
      </div>

      {/* Search row */}
      <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center">
        {/* Search input */}
        <div className="relative flex-1 min-w-0">
          <SearchIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              lo ? "ຄົ້ນຫາ ບໍລິສັດ, TIN, ປະເພດ..." : "Search company, TIN, type..."
            }
            className={`w-full h-11 pl-11 pr-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348]
              bg-[#f8faff] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white
              placeholder:text-[#94a3b8] focus:outline-none focus:border-[#4f46e5] transition-colors ${font}`}
          />
        </div>

        {/* Dropdowns */}
        <div className="flex flex-wrap gap-2">
          <PillDropdown
            value={year}
            options={yearOptions}
            onChange={setYear}
            lo={lo}
            icon={<CalendarIcon className="w-4 h-4" />}
            minWidth="min-w-[120px]"
          />
          <PillDropdown
            value={taxType}
            options={TAX_TYPES}
            onChange={setTaxType}
            lo={lo}
            icon={<FilterIcon className="w-4 h-4" />}
            minWidth="min-w-[160px]"
          />
          <PillDropdown
            value={province}
            options={PROVINCES}
            onChange={setProvince}
            lo={lo}
            icon={<Building2Icon className="w-4 h-4" />}
            minWidth="min-w-[140px]"
          />
        </div>
      </div>
    </div>
  );
};
