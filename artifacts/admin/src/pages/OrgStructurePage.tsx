import { useState, useEffect } from "react";
import {
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  SearchIcon,
  BuildingIcon,
  Building2Icon,
  LayersIcon,
  UsersIcon,
  BadgeCheckIcon,
  ChevronRightIcon,
} from "lucide-react";
import { useLanguage } from "@/lib/useLanguage";
import { normalizeSearchText } from "@/lib/searchText";
import { formatNumber } from "@/lib/utils";


const CARD =
  "bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] shadow-none";

type OrgTab = "ministry" | "department" | "division" | "unit" | "position";

interface Ministry {
  id: string;
  nameLao: string;
  nameEn: string;
  code: string;
  status: "active" | "inactive";
}
interface Department {
  id: string;
  ministryId: string;
  nameLao: string;
  nameEn: string;
  code: string;
  status: "active" | "inactive";
}
interface Division {
  id: string;
  departmentId: string;
  nameLao: string;
  nameEn: string;
  code: string;
  status: "active" | "inactive";
}
interface Unit {
  id: string;
  divisionId: string;
  nameLao: string;
  nameEn: string;
  code: string;
  status: "active" | "inactive";
}
interface Position {
  id: string;
  unitId: string;
  divisionId: string;
  departmentId: string;
  ministryId: string;
  nameLao: string;
  nameEn: string;
  level: number;
  status: "active" | "inactive";
}
interface OrgData {
  ministries: Ministry[];
  departments: Department[];
  divisions: Division[];
  units: Unit[];
  positions: Position[];
}

const LS_KEY = "mts_org_data";

function genId(prefix: string) {
  return prefix + "_" + Date.now();
}
function pluralKey(key: string): keyof OrgData {
  if (key === "ministry") return "ministries";
  return (key + "s") as keyof OrgData;
}

function loadData(): OrgData {
  try {
    const raw = localStorage.getItem(LS_KEY); // allowed: usePreference fast-paint cache (org structure data — no API yet)
    if (raw) return JSON.parse(raw);
  } catch (err) { console.warn("[Ignored Error]", err); }
  return {
    ministries: [
      {
        id: "min_1",
        nameLao: "ກະສວງການເງິນ",
        nameEn: "Ministry of Finance",
        code: "MOF",
        status: "active",
      },
      {
        id: "min_2",
        nameLao: "ກະສວງພະລັງງານ ແລະ ບອ່ແຮ່",
        nameEn: "Ministry of Energy & Mines",
        code: "MEM",
        status: "active",
      },
    ],
    departments: [
      {
        id: "dep_1",
        ministryId: "min_1",
        nameLao: "ກົມສ່ວຍສາອາກອນ",
        nameEn: "Tax Department",
        code: "TAX",
        status: "active",
      },
      {
        id: "dep_2",
        ministryId: "min_1",
        nameLao: "ກົມງົບປະມານ",
        nameEn: "Budget Department",
        code: "BUD",
        status: "active",
      },
      {
        id: "dep_3",
        ministryId: "min_2",
        nameLao: "ກົມບອ່ແຮ່",
        nameEn: "Department of Mines",
        code: "DOM",
        status: "active",
      },
    ],
    divisions: [
      {
        id: "div_1",
        departmentId: "dep_1",
        nameLao: "ພະແນກຄຸ້ມຄອງລາຍຮັບ",
        nameEn: "Revenue Management Division",
        code: "RMD",
        status: "active",
      },
      {
        id: "div_2",
        departmentId: "dep_1",
        nameLao: "ພະແນກນະໂຍບາຍ",
        nameEn: "Policy Division",
        code: "POL",
        status: "active",
      },
      {
        id: "div_3",
        departmentId: "dep_3",
        nameLao: "ພະແນກໝ0ດທີບອ່ແຮ່",
        nameEn: "Mine Registry Division",
        code: "MRD",
        status: "active",
      },
    ],
    units: [
      {
        id: "unit_1",
        divisionId: "div_1",
        nameLao: "ໝ4່ວງງານວິເຄາະ",
        nameEn: "Analysis Unit",
        code: "ANL",
        status: "active",
      },
      {
        id: "unit_2",
        divisionId: "div_1",
        nameLao: "ໝ4່ວງງານບອລິຫານ",
        nameEn: "Admin Unit",
        code: "ADM",
        status: "active",
      },
    ],
    positions: [
      {
        id: "pos_1",
        unitId: "unit_1",
        divisionId: "div_1",
        departmentId: "dep_1",
        ministryId: "min_1",
        nameLao: "ຫັວໝ1້າກົມ",
        nameEn: "Director General",
        level: 1,
        status: "active",
      },
      {
        id: "pos_2",
        unitId: "unit_1",
        divisionId: "div_1",
        departmentId: "dep_1",
        ministryId: "min_1",
        nameLao: "ຮອງຫັວໝ1້າກົມ",
        nameEn: "Deputy Director General",
        level: 2,
        status: "active",
      },
      {
        id: "pos_3",
        unitId: "unit_2",
        divisionId: "div_1",
        departmentId: "dep_1",
        ministryId: "min_1",
        nameLao: "ຫັວໝ1້າພະແນກ",
        nameEn: "Division Director",
        level: 3,
        status: "active",
      },
      {
        id: "pos_4",
        unitId: "unit_1",
        divisionId: "div_3",
        departmentId: "dep_3",
        ministryId: "min_2",
        nameLao: "ວິຊາການ",
        nameEn: "Technical Officer",
        level: 5,
        status: "active",
      },
    ],
  };
}

const TAB_CFG: Array<{
  key: OrgTab;
  lo: string;
  en: string;
  icon: React.ElementType;
  color: string;
}> = [
  {
    key: "ministry",
    lo: "ກະສວງ",
    en: "Ministry",
    icon: BuildingIcon,
    color: "text-[#4f46e5]",
  },
  {
    key: "department",
    lo: "ກົມ",
    en: "Department",
    icon: Building2Icon,
    color: "text-[#7c3aed]",
  },
  {
    key: "division",
    lo: "ພະແນກ",
    en: "Division",
    icon: LayersIcon,
    color: "text-emerald-600",
  },
  {
    key: "unit",
    lo: "ໝ4່ວງງານ",
    en: "Unit",
    icon: UsersIcon,
    color: "text-amber-500",
  },
  {
    key: "position",
    lo: "ຕຳແໝ4່ງ",
    en: "Position",
    icon: BadgeCheckIcon,
    color: "text-[#1e3a5f] dark:text-[#93c5fd]",
  },
];

const STATUS_CFG = {
  active: {
    lo: "ບັງໃຊ້ງານ",
    en: "Active",
    bg: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
  },
  inactive: {
    lo: "ບອ່ໃຊ້",
    en: "Inactive",
    bg: "bg-[#f1f5f9] text-[#64748b] dark:bg-[#1a2232] dark:text-[#94a3b8]",
  },
};

function StatusBadge({
  status,
  lang,
}: {
  status: "active" | "inactive";
  lang: string;
}) {
  const c = STATUS_CFG[status];
  return (
    <span
      className={
        "px-2 py-0.5 rounded-full text-[10px] font-semibold font-['Noto_Sans_Lao',sans-serif] " +
        c.bg
      }
    >
      {lang === "lo" ? c.lo : c.en}
    </span>
  );
}

function CRUDModal({
  open,
  onClose,
  children,
  title,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  title: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden shadow-2xl">
        <div className="bg-[#1e3a5f] px-5 py-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white font-['Noto_Sans_Lao',sans-serif]">
            {title}
          </h3>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white text-lg leading-none transition-colors"
          >
            &times;
          </button>
        </div>
        <div className="p-5 flex flex-col gap-3">{children}</div>
      </div>
    </div>
  );
}

function FormField({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
        {label}
      </label>
      {children}
    </div>
  );
}

const INPUT =
  "w-full h-10 px-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#0f111a] text-sm text-[#1e293b] dark:text-white outline-none focus:border-[#4f46e5] font-['Noto_Sans_Lao',sans-serif]";

export function OrgStructurePage() {
  const { language } = useLanguage();
  const lang = language;
  const [tab, setTab] = useState<OrgTab>("ministry");
  const [data, setData] = useState<OrgData>(loadData);
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<{
    mode: "add" | "edit";
    target: OrgTab;
    item?: Record<string, string>;
  } | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [deleteId, setDeleteId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(data)); // allowed: usePreference fast-paint cache (org structure data — no API yet)
    } catch (err) { console.warn("[Ignored Error]", err); }
  }, [data]);

  function openAdd(target: OrgTab) {
    setForm({ status: "active" });
    setModal({ mode: "add", target });
  }
  function openEdit(target: OrgTab, item: Record<string, string>) {
    setForm({ ...item });
    setModal({ mode: "edit", target, item });
  }
  function closeModal() {
    setModal(null);
    setForm({});
  }

  function saveItem() {
    if (!modal) return;
    const { mode, target } = modal;
    if (mode === "add") {
      const newId = genId(target.slice(0, 3));
      const newItem = { ...form, id: newId };
      const addKey = pluralKey(target);
      setData((d) => ({
        ...d,
        [addKey]: [
          ...(d[addKey] as unknown as Record<string, string>[]),
          newItem as unknown as Record<string, string>,
        ],
      }));
    } else {
      const key = pluralKey(target);
      setData((d) => ({
        ...d,
        [key]: (d[key] as unknown as Record<string, string>[]).map((i) =>
          i.id === form.id
            ? ({ ...i, ...form } as unknown as Record<string, string>)
            : i,
        ),
      }));
    }
    closeModal();
  }

  function deleteItem(target: OrgTab, id: string) {
    const key = pluralKey(target);
    setData((d) => ({
      ...d,
      [key]: (d[key] as { id: string }[]).filter((i) => i.id !== id),
    }));
    setDeleteId(null);
  }

  const lo = lang === "lo";

  // Filtered items per tab
  const q = normalizeSearchText(search);
  const mList = data.ministries.filter(
    (i) =>
      i.nameLao.includes(q) ||
      normalizeSearchText(i.nameEn).includes(q) ||
      normalizeSearchText(i.code).includes(q),
  );
  const dList = data.departments.filter(
    (i) => i.nameLao.includes(q) || normalizeSearchText(i.nameEn).includes(q),
  );
  const vList = data.divisions.filter(
    (i) => i.nameLao.includes(q) || normalizeSearchText(i.nameEn).includes(q),
  );
  const uList = data.units.filter(
    (i) => i.nameLao.includes(q) || normalizeSearchText(i.nameEn).includes(q),
  );
  const pList = data.positions.filter(
    (i) => i.nameLao.includes(q) || normalizeSearchText(i.nameEn).includes(q),
  );

  const activeCfg = TAB_CFG.find((t) => t.key === tab)!;

  return (
    <div className="pt-[64px] min-h-screen bg-[#f4f6fb] dark:bg-[#0e1017]">
      {/* ── Header ── */}
      <div className="bg-[#1e3a5f] px-6 py-5 flex flex-col gap-1">
        <div className="flex items-center gap-2 text-[10px] text-[#93c5fd] font-['Noto_Sans_Lao',sans-serif] mb-1">
          <span>{lo ? "ໝ1້າຫລັກ" : "Home"}</span>
          <ChevronRightIcon className="w-3 h-3" />
          <span>{lo ? "ບອລິຫານພາຍໃນ" : "Internal Admin"}</span>
          <ChevronRightIcon className="w-3 h-3" />
          <span className="text-white">
            {lo ? "ໂຄງຮ່າງອງກອນ" : "Org Structure"}
          </span>
        </div>
        <h1 className="text-xl font-bold text-white font-['Noto_Sans_Lao',sans-serif]">
          {lo ? "ໂຄງຮ່າງອງກອນ" : "Organization Structure"}
        </h1>
        <p className="text-[#93c5fd] text-xs font-['Noto_Sans_Lao',sans-serif]">
          {lo
            ? "ຈັດການໂຄງຮ່າງອງກອນ 5 ລະດັບ ພ້ອມ CRUD"
            : "5-Level Cascading Org Structure Management with CRUD"}
        </p>
        {/* Stats */}
        <div className="grid grid-cols-5 gap-2 mt-3">
          {TAB_CFG.map((t) => {
            const count = (data[pluralKey(t.key)] as unknown[]).length;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={
                  "flex flex-col items-center gap-0.5 p-2 rounded-xl transition-all " +
                  (tab === t.key
                    ? "bg-white/15 ring-1 ring-white/30"
                    : "bg-white/5 hover:bg-white/10")
                }
              >
                <t.icon className="w-4 h-4 text-white" />
                <span className="text-lg font-bold text-white font-['Inter',sans-serif] leading-none">
                  {formatNumber(count)}
                </span>
                <span className="text-[9px] text-[#93c5fd] font-['Noto_Sans_Lao',sans-serif] text-center leading-tight">
                  {lo ? t.lo : t.en}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Tab Bar ── */}
      <div className="px-4 pt-4 pb-0 flex items-center gap-1 flex-wrap bg-transparent">
        <div className="flex items-center gap-1 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] p-1">
          {TAB_CFG.map((t, idx) => {
            const isActive = tab === t.key;
            const count = (data[pluralKey(t.key)] as unknown[]).length;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all font-['Noto_Sans_Lao',sans-serif] " +
                  (isActive
                    ? "bg-[#1e3a5f] text-white shadow-sm"
                    : "text-[#64748b] hover:text-[#1e293b] dark:text-white dark:hover:text-white hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640]")
                }
              >
                {idx > 0 && !isActive && (
                  <ChevronRightIcon className="w-2.5 h-2.5 opacity-40" />
                )}
                <t.icon className="w-3.5 h-3.5" />
                {lo ? t.lo : t.en}
                <span
                  className={
                    "text-[10px] px-1.5 py-0.5 rounded-full font-bold font-['Inter',sans-serif] " +
                    (isActive
                      ? "bg-white/20 text-white"
                      : "bg-[#f1f5f9] dark:bg-[#232640] text-[#64748b]")
                  }
                >
                  {formatNumber(count)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Main Content ── */}
      <div className="p-4 flex flex-col gap-4">
        {/* Toolbar */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lo ? "ຄ້ນຫາ..." : "Search..."}
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-sm outline-none text-[#1e293b] dark:text-white placeholder:text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif]"
            />
          </div>
          <button
            onClick={() => openAdd(tab)}
            className="flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#1e3a5f] hover:bg-[#163057] text-white text-sm font-semibold font-['Noto_Sans_Lao',sans-serif] transition-colors ml-auto"
          >
            <PlusIcon className="w-4 h-4" />
            {lo
              ? "ເພີ່ມ" + " " + (lo ? activeCfg.lo : activeCfg.en)
              : "Add " + activeCfg.en}
          </button>
        </div>

        {/* Table */}
        <div className={CARD + " overflow-hidden"}>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#f8fafc] dark:bg-[#151827] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  {tab === "ministry" && (
                    <>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b]">
                        {lo ? "ເລກທີ" : "Code"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ຊື່ລາວ" : "Name (Lao)"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b]">
                        {lo ? "ຊື່ອັງກິດ" : "Name (EN)"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ສະຖານະ" : "Status"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ຈັດການ" : "Actions"}
                      </th>
                    </>
                  )}
                  {tab === "department" && (
                    <>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b]">
                        {lo ? "ເລກທີ" : "Code"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ຊື່ລາວ" : "Name (Lao)"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ກະສວງ" : "Ministry"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ສະຖານະ" : "Status"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b]">
                        {lo ? "ຈັດການ" : "Actions"}
                      </th>
                    </>
                  )}
                  {tab === "division" && (
                    <>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b]">
                        {lo ? "ເລກທີ" : "Code"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ຊື່ລາວ" : "Name (Lao)"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ກົມ" : "Department"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ສະຖານະ" : "Status"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b]">
                        {lo ? "ຈັດການ" : "Actions"}
                      </th>
                    </>
                  )}
                  {tab === "unit" && (
                    <>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b]">
                        {lo ? "ເລກທີ" : "Code"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ຊື່ລາວ" : "Name (Lao)"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ພະແນກ" : "Division"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ສະຖານະ" : "Status"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b]">
                        {lo ? "ຈັດການ" : "Actions"}
                      </th>
                    </>
                  )}
                  {tab === "position" && (
                    <>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ຊື່ຕຳແໝ4່ງ" : "Position Name"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ກະສວງ" : "Ministry"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ກົມ" : "Department"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ພະແນກ" : "Division"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                        {lo ? "ສະຖານະ" : "Status"}
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-semibold text-[#64748b]">
                        {lo ? "ຈັດການ" : "Actions"}
                      </th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] dark:divide-[#2d3348]">
                {tab === "ministry" &&
                  (mList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-xs text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif]"
                      >
                        {lo ? "ບອ່ພົດຂ້ອມູນ" : "No records"}
                      </td>
                    </tr>
                  ) : (
                    mList.map((m) => (
                      <tr
                        key={m.id}
                        className="hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                      >
                        <td className="px-4 py-3 text-xs font-mono font-bold text-[#4f46e5]">
                          {m.code}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-[#1e293b] dark:text-white font-['Noto_Sans_Lao',sans-serif]">
                          {m.nameLao}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#64748b]">
                          {m.nameEn}
                        </td>
                        <td className="px-4 py-3">
                          <StatusBadge status={m.status} lang={lang} />
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() =>
                                  openEdit(
                                    "ministry",
                                    m as unknown as Record<string, string>,
                                  )
                              }
                              className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#232640] text-[#64748b] transition-colors"
                            >
                              <PencilIcon className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => setDeleteId(m.id)}
                              className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 text-[#64748b] hover:text-red-500 transition-colors"
                            >
                              <Trash2Icon className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  ))}
                {tab === "department" &&
                  (dList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-xs text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif]"
                      >
                        {lo ? "ບອ່ພົດຂ້ອມູນ" : "No records"}
                      </td>
                    </tr>
                  ) : (
                    dList.map((d) => {
                      const min = data.ministries.find(
                        (m) => m.id === d.ministryId,
                      );
                      return (
                        <tr
                          key={d.id}
                          className="hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                        >
                          <td className="px-4 py-3 text-xs font-mono font-bold text-[#7c3aed]">
                            {d.code}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-[#1e293b] dark:text-white font-['Noto_Sans_Lao',sans-serif]">
                            {d.nameLao}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                            {min ? min.nameLao : "-"}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={d.status} lang={lang} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() =>
                                  openEdit(
                                    "department",
                                    d as unknown as Record<string, string>,
                                  )
                                }
                                className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#232640] text-[#64748b] transition-colors"
                              >
                                <PencilIcon className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setDeleteId(d.id)}
                                className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 text-[#64748b] hover:text-red-500 transition-colors"
                              >
                                <Trash2Icon className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ))}
                {tab === "division" &&
                  (vList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-xs text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif]"
                      >
                        {lo ? "ບອ່ພົດຂ້ອມູນ" : "No records"}
                      </td>
                    </tr>
                  ) : (
                    vList.map((v) => {
                      const dep = data.departments.find(
                        (d) => d.id === v.departmentId,
                      );
                      return (
                        <tr
                          key={v.id}
                          className="hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                        >
                          <td className="px-4 py-3 text-xs font-mono font-bold text-emerald-600">
                            {v.code}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-[#1e293b] dark:text-white font-['Noto_Sans_Lao',sans-serif]">
                            {v.nameLao}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                            {dep ? dep.nameLao : "-"}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={v.status} lang={lang} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() =>
                                  openEdit(
                                    "division",
                                    v as unknown as Record<string, string>,
                                  )
                                }
                                className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#232640] text-[#64748b] transition-colors"
                              >
                                <PencilIcon className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setDeleteId(v.id)}
                                className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 text-[#64748b] hover:text-red-500 transition-colors"
                              >
                                <Trash2Icon className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ))}
                {tab === "unit" &&
                  (uList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-8 text-center text-xs text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif]"
                      >
                        {lo ? "ບອ່ພົດຂ້ອມູນ" : "No records"}
                      </td>
                    </tr>
                  ) : (
                    uList.map((u) => {
                      const div = data.divisions.find(
                        (v) => v.id === u.divisionId,
                      );
                      return (
                        <tr
                          key={u.id}
                          className="hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                        >
                          <td className="px-4 py-3 text-xs font-mono font-bold text-amber-600">
                            {u.code}
                          </td>
                          <td className="px-4 py-3 text-xs font-medium text-[#1e293b] dark:text-white font-['Noto_Sans_Lao',sans-serif]">
                            {u.nameLao}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                            {div ? div.nameLao : "-"}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={u.status} lang={lang} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() =>
                                  openEdit(
                                    "unit",
                                    u as unknown as Record<string, string>,
                                  )
                                }
                                className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#232640] text-[#64748b] transition-colors"
                              >
                                <PencilIcon className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setDeleteId(u.id)}
                                className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 text-[#64748b] hover:text-red-500 transition-colors"
                              >
                                <Trash2Icon className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ))}
                {tab === "position" &&
                  (pList.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-xs text-[#94a3b8] font-['Noto_Sans_Lao',sans-serif]"
                      >
                        {lo ? "ບອ່ພົດຂ້ອມູນ" : "No records"}
                      </td>
                    </tr>
                  ) : (
                    pList.map((p) => {
                      const min = data.ministries.find(
                        (m) => m.id === p.ministryId,
                      );
                      const dep = data.departments.find(
                        (d) => d.id === p.departmentId,
                      );
                      const div = data.divisions.find(
                        (v) => v.id === p.divisionId,
                      );
                      return (
                        <tr
                          key={p.id}
                          className="hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
                        >
                          <td className="px-4 py-3 text-xs font-medium text-[#1e293b] dark:text-white font-['Noto_Sans_Lao',sans-serif]">
                            {lo ? p.nameLao : p.nameEn}
                            <span className="ml-1 text-[10px] text-[#94a3b8] font-['Inter',sans-serif]">
                              L{p.level}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                            {min ? min.nameLao : "-"}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                            {dep ? dep.nameLao : "-"}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748b] font-['Noto_Sans_Lao',sans-serif]">
                            {div ? div.nameLao : "-"}
                          </td>
                          <td className="px-4 py-3">
                            <StatusBadge status={p.status} lang={lang} />
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() =>
                                  openEdit(
                                    "position",
                                    p as unknown as Record<string, string>,
                                  )
                                }
                                className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#232640] text-[#64748b] transition-colors"
                              >
                                <PencilIcon className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setDeleteId(p.id)}
                                className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-red-50 dark:hover:bg-red-950/20 text-[#64748b] hover:text-red-500 transition-colors"
                              >
                                <Trash2Icon className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ── ADD/EDIT MODAL ── */}
      <CRUDModal
        open={!!modal}
        onClose={closeModal}
        title={
          modal
            ? lo
              ? (modal.mode === "add" ? "ເພີ່ມ" : "ແກ້ໄຂ") +
                " " +
                TAB_CFG.find((t) => t.key === modal.target)!.lo
              : (modal.mode === "add" ? "Add" : "Edit") +
                " " +
                TAB_CFG.find((t) => t.key === modal.target)!.en
            : ""
        }
      >
        {modal && (
          <>
            {/* Ministry fields */}
            {modal.target === "ministry" && (
              <>
                <FormField label={lo ? "ເລກທີ (CODE) *" : "Code *"}>
                  <input
                    value={form.code || ""}
                    onChange={(e) =>
                      setForm({ ...form, code: e.target.value.toUpperCase() })
                    }
                    placeholder="MOF"
                    maxLength={10}
                    className={INPUT}
                  />
                </FormField>
                <FormField label={lo ? "ຊື່ລາວ *" : "Name (Lao) *"}>
                  <input
                    value={form.nameLao || ""}
                    onChange={(e) =>
                      setForm({ ...form, nameLao: e.target.value })
                    }
                    placeholder="ກະສວງ..."
                    className={INPUT}
                  />
                </FormField>
                <FormField label={lo ? "ຊື່ອັງກິດ" : "Name (English)"}>
                  <input
                    value={form.nameEn || ""}
                    onChange={(e) =>
                      setForm({ ...form, nameEn: e.target.value })
                    }
                    placeholder="Ministry of..."
                    className={INPUT}
                  />
                </FormField>
              </>
            )}

            {/* Department fields */}
            {modal.target === "department" && (
              <>
                <FormField label={lo ? "ກະສວງ *" : "Ministry *"}>
                  <select
                    value={form.ministryId || ""}
                    onChange={(e) =>
                      setForm({ ...form, ministryId: e.target.value })
                    }
                    className={INPUT}
                  >
                    <option value="">{lo ? "ເລືອກ..." : "Select..."}</option>
                    {data.ministries.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nameLao}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label={lo ? "ເລກທີ (CODE) *" : "Code *"}>
                  <input
                    value={form.code || ""}
                    onChange={(e) =>
                      setForm({ ...form, code: e.target.value.toUpperCase() })
                    }
                    placeholder="TAX"
                    maxLength={10}
                    className={INPUT}
                  />
                </FormField>
                <FormField label={lo ? "ຊື່ລາວ *" : "Name (Lao) *"}>
                  <input
                    value={form.nameLao || ""}
                    onChange={(e) =>
                      setForm({ ...form, nameLao: e.target.value })
                    }
                    placeholder="ກົມ..."
                    className={INPUT}
                  />
                </FormField>
                <FormField label={lo ? "ຊື່ອັງກິດ" : "Name (English)"}>
                  <input
                    value={form.nameEn || ""}
                    onChange={(e) =>
                      setForm({ ...form, nameEn: e.target.value })
                    }
                    placeholder="Department of..."
                    className={INPUT}
                  />
                </FormField>
              </>
            )}

            {/* Division fields */}
            {modal.target === "division" && (
              <>
                <FormField label={lo ? "ກົມ *" : "Department *"}>
                  <select
                    value={form.departmentId || ""}
                    onChange={(e) =>
                      setForm({ ...form, departmentId: e.target.value })
                    }
                    className={INPUT}
                  >
                    <option value="">{lo ? "ເລືອກ..." : "Select..."}</option>
                    {data.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nameLao}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label={lo ? "ເລກທີ (CODE) *" : "Code *"}>
                  <input
                    value={form.code || ""}
                    onChange={(e) =>
                      setForm({ ...form, code: e.target.value.toUpperCase() })
                    }
                    placeholder="RMD"
                    maxLength={10}
                    className={INPUT}
                  />
                </FormField>
                <FormField label={lo ? "ຊື່ລາວ *" : "Name (Lao) *"}>
                  <input
                    value={form.nameLao || ""}
                    onChange={(e) =>
                      setForm({ ...form, nameLao: e.target.value })
                    }
                    placeholder="ພະແນກ..."
                    className={INPUT}
                  />
                </FormField>
                <FormField label={lo ? "ຊື່ອັງກິດ" : "Name (English)"}>
                  <input
                    value={form.nameEn || ""}
                    onChange={(e) =>
                      setForm({ ...form, nameEn: e.target.value })
                    }
                    placeholder="Division of..."
                    className={INPUT}
                  />
                </FormField>
              </>
            )}

            {/* Unit fields */}
            {modal.target === "unit" && (
              <>
                <FormField label={lo ? "ພະແນກ *" : "Division *"}>
                  <select
                    value={form.divisionId || ""}
                    onChange={(e) =>
                      setForm({ ...form, divisionId: e.target.value })
                    }
                    className={INPUT}
                  >
                    <option value="">{lo ? "ເລືອກ..." : "Select..."}</option>
                    {data.divisions.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.nameLao}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label={lo ? "ເລກທີ (CODE) *" : "Code *"}>
                  <input
                    value={form.code || ""}
                    onChange={(e) =>
                      setForm({ ...form, code: e.target.value.toUpperCase() })
                    }
                    placeholder="ANL"
                    maxLength={10}
                    className={INPUT}
                  />
                </FormField>
                <FormField label={lo ? "ຊື່ລາວ *" : "Name (Lao) *"}>
                  <input
                    value={form.nameLao || ""}
                    onChange={(e) =>
                      setForm({ ...form, nameLao: e.target.value })
                    }
                    placeholder="ໝ4່ວງງານ..."
                    className={INPUT}
                  />
                </FormField>
                <FormField label={lo ? "ຊື່ອັງກິດ" : "Name (English)"}>
                  <input
                    value={form.nameEn || ""}
                    onChange={(e) =>
                      setForm({ ...form, nameEn: e.target.value })
                    }
                    placeholder="Unit..."
                    className={INPUT}
                  />
                </FormField>
              </>
            )}

            {/* Position fields with cascading dropdowns */}
            {modal.target === "position" &&
              (() => {
                const selMin = form.ministryId || "";
                const selDep = form.departmentId || "";
                const selDiv = form.divisionId || "";
                const filteredDeps = data.departments.filter(
                  (d) => !selMin || d.ministryId === selMin,
                );
                const filteredDivs = data.divisions.filter(
                  (v) => !selDep || v.departmentId === selDep,
                );
                const filteredUnits = data.units.filter(
                  (u) => !selDiv || u.divisionId === selDiv,
                );
                return (
                  <>
                    <FormField
                      label={
                        lo ? "ຊື່ຕຳແໝ4່ງ (ລາວ) *" : "Position Name (Lao) *"
                      }
                    >
                      <input
                        value={form.nameLao || ""}
                        onChange={(e) =>
                          setForm({ ...form, nameLao: e.target.value })
                        }
                        placeholder="ຫັວໝ1້າ..."
                        className={INPUT}
                      />
                    </FormField>
                    <FormField
                      label={
                        lo ? "ຊື່ຕຳແໝ4່ງ (ອັງກິດ)" : "Position Name (English)"
                      }
                    >
                      <input
                        value={form.nameEn || ""}
                        onChange={(e) =>
                          setForm({ ...form, nameEn: e.target.value })
                        }
                        placeholder="Director..."
                        className={INPUT}
                      />
                    </FormField>
                    <FormField
                      label={lo ? "ລະດັບ (1=ສູງສຸດ)" : "Level (1=Highest)"}
                    >
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={form.level || "5"}
                        onChange={(e) =>
                          setForm({ ...form, level: e.target.value })
                        }
                        className={INPUT}
                      />
                    </FormField>
                    <FormField label={lo ? "ກະສວງ *" : "Ministry *"}>
                      <select
                        value={selMin}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            ministryId: e.target.value,
                            departmentId: "",
                            divisionId: "",
                            unitId: "",
                          })
                        }
                        className={INPUT}
                      >
                        <option value="">
                          {lo ? "ເລືອກ..." : "Select..."}
                        </option>
                        {data.ministries.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nameLao}
                          </option>
                        ))}
                      </select>
                    </FormField>
                    <FormField label={lo ? "ກົມ" : "Department"}>
                      <select
                        value={selDep}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            departmentId: e.target.value,
                            divisionId: "",
                            unitId: "",
                          })
                        }
                        className={INPUT}
                        disabled={!selMin}
                      >
                        <option value="">
                          {lo ? "ເລືອກ..." : "Select..."}
                        </option>
                        {filteredDeps.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nameLao}
                          </option>
                        ))}
                      </select>
                    </FormField>
                    <FormField label={lo ? "ພະແນກ" : "Division"}>
                      <select
                        value={selDiv}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            divisionId: e.target.value,
                            unitId: "",
                          })
                        }
                        className={INPUT}
                        disabled={!selDep}
                      >
                        <option value="">
                          {lo ? "ເລືອກ..." : "Select..."}
                        </option>
                        {filteredDivs.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.nameLao}
                          </option>
                        ))}
                      </select>
                    </FormField>
                    <FormField label={lo ? "ໝ4່ວງງານ" : "Unit"}>
                      <select
                        value={form.unitId || ""}
                        onChange={(e) =>
                          setForm({ ...form, unitId: e.target.value })
                        }
                        className={INPUT}
                        disabled={!selDiv}
                      >
                        <option value="">
                          {lo ? "ເລືອກ..." : "Select..."}
                        </option>
                        {filteredUnits.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.nameLao}
                          </option>
                        ))}
                      </select>
                    </FormField>
                  </>
                );
              })()}

            {/* Status */}
            <FormField label={lo ? "ສະຖານະ" : "Status"}>
              <select
                value={form.status || "active"}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className={INPUT}
              >
                <option value="active">{lo ? "ບັງໃຊ້ງານ" : "Active"}</option>
                <option value="inactive">{lo ? "ບອ່ໃຊ້" : "Inactive"}</option>
              </select>
            </FormField>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={closeModal}
                className="h-10 px-5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors font-['Noto_Sans_Lao',sans-serif]"
              >
                {lo ? "ຍົກເລີກ" : "Cancel"}
              </button>
              <button
                onClick={saveItem}
                className="h-10 px-5 rounded-xl bg-[#1e3a5f] hover:bg-[#163057] text-white text-sm font-semibold font-['Noto_Sans_Lao',sans-serif] transition-colors"
              >
                {lo ? "ຊຳເລີດ" : "Save"}
              </button>
            </div>
          </>
        )}
      </CRUDModal>

      {/* ── DELETE CONFIRM ── */}
      {deleteId && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-6 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-100 dark:bg-red-950/30 flex items-center justify-center shrink-0">
                <Trash2Icon className="w-5 h-5 text-red-500" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#1e293b] dark:text-white font-['Noto_Sans_Lao',sans-serif]">
                  {lo ? "ຍືນຍັນການລົບ" : "Confirm Delete"}
                </p>
                <p className="text-xs text-[#64748b] mt-0.5 font-['Noto_Sans_Lao',sans-serif]">
                  {lo
                    ? "ການດຳເນີນນີ້ບອ່ສາມາຖຖອນຄືນໄດ້"
                    : "This action cannot be undone."}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setDeleteId(null)}
                className="h-9 px-4 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#232640] transition-colors font-['Noto_Sans_Lao',sans-serif]"
              >
                {lo ? "ຍົກເລີກ" : "Cancel"}
              </button>
              <button
                onClick={() => deleteItem(tab, deleteId)}
                className="h-9 px-4 rounded-xl bg-red-500 hover:bg-red-600 text-white text-sm font-semibold transition-colors font-['Noto_Sans_Lao',sans-serif]"
              >
                {lo ? "ລົບ" : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
