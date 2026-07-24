import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import {
  FileEdit,
  ChevronRight,
  Phone,
  Mail,
  Globe,
  Pencil,
  ClipboardList,
  Briefcase,
  FileText,
  Wrench,
  Cpu,
  Users,
  Eye,
  Download,
  Plus,
  Trash2,
  MapPin,
} from "lucide-react";
import { Button } from "@admin/components/ui/button";
import { Card, CardContent } from "@admin/components/ui/card";
import { Badge } from "@admin/components/ui/badge";
import { cn , formatNumber} from "@admin/lib/utils";

// ────────────────────────────────────────────────────────────────────────────
// Verify state — kept identical to before; CompanyVerifyWizard imports
// readVerifyState / writeVerifyState / VERIFY_STEPS from this file.
// ────────────────────────────────────────────────────────────────────────────

// allowed: ephemeral cross-page bridge — company verify state cached for in-progress wizard; no API for drafts yet
const VERIFY_STORAGE_KEY = "mts_company_verify";

export interface CompanyVerifyState {
  completedStep: number;
  status: "not_started" | "in_progress" | "submitted" | "verified" | "rejected";
  lastUpdated: string | null;
}

const DEFAULT_STATE: CompanyVerifyState = {
  completedStep: 1,
  status: "in_progress",
  lastUpdated: null,
};

export function readVerifyState(): CompanyVerifyState {
  try {
    const raw = localStorage.getItem(VERIFY_STORAGE_KEY); // allowed: ephemeral cross-page bridge — company verify wizard draft
    if (raw) return { ...DEFAULT_STATE, ...JSON.parse(raw) };
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
  return DEFAULT_STATE;
}

export function writeVerifyState(next: Partial<CompanyVerifyState>): void {
  const merged = {
    ...readVerifyState(),
    ...next,
    lastUpdated: new Date().toISOString(),
  };
  try {
    localStorage.setItem(VERIFY_STORAGE_KEY, JSON.stringify(merged)); // allowed: ephemeral cross-page bridge — company verify wizard draft
  } catch (err) {
    console.warn("[Ignored Error]", err);
  }
}

export const VERIFY_STEPS: {
  id: number;
  titleLao: string;
  titleEn: string;
  descLao: string;
}[] = [
  { id: 1, titleLao: "ປະເພດຜູ້ໃຊ້", titleEn: "User Type", descLao: "ເລືອກປະເພດການໃຊ້ງານ" },
  { id: 2, titleLao: "ທີ່ຢູ່ ແລະ ບັນຊີທະນາຄານ", titleEn: "Address & Banking", descLao: "ສຳນັກງານໃຫຍ່, ສາຂາ, ບັນຊີ" },
  { id: 3, titleLao: "ການລົງທຶນ ແລະ ໂຄງການ", titleEn: "Investment & Project", descLao: "ທຶນ, ຜູ້ຖືຫຸ້ນ, ພື້ນທີ່" },
  { id: 4, titleLao: "ເອກະສານ ແລະ ພັນທະ", titleEn: "Documents & Obligations", descLao: "ສັນຍາ, ໃບອະນຸຍາດ, ພັນທະ" },
  { id: 5, titleLao: "ເຄື່ອງຈັກຂຸດຄົ້ນ", titleEn: "Mining Machinery", descLao: "ລາຍການກົນຈັກໜັກ" },
  { id: 6, titleLao: "ໂຄງລ່າງ IT", titleEn: "IT Infrastructure", descLao: "ອິນເຕີເນັດ, CCTV, ດ່ານຊັ່ງ" },
  { id: 7, titleLao: "ບຸກຄະລາກອນ ແລະ ເງິນເດືອນ", titleEn: "Staff & Salary", descLao: "ແຮງງານລາວ, ຕ່າງປະເທດ, ເງິນເດືອນ" },
  { id: 8, titleLao: "ສຳເລັດ", titleEn: "Confirmation", descLao: "ຢັ້ງຢືນ ແລະ ສົ່ງ" },
];

// ────────────────────────────────────────────────────────────────────────────
// Mock company data (AIDC Technology) — replaces what would normally come
// from a `GET /api/companies/me` endpoint.
// ────────────────────────────────────────────────────────────────────────────

const COMPANY = {
  nameEn: "AIDC TECHNOLOGY CO., LTD",
  nameLao: "ບໍລິສັດ ເອໄອດີຊີ ເທັກໂນໂລຍີ ຈຳກັດຜູ້ດຽວ",
  phone: "(856) 21 412 001",
  email: "info@aidctech.com",
  website: "www.aidctech.com",
  enterpriseId: "328287258-0-00",
  registeredBy: "ທ້າວ ພົດສະພາ ພູມມະສັກ",
  registeredAt: "08/08/2022",
  taxId: "775457283000",
  taxRegisteredAt: "08/08/2022",
  taxStatus: "active" as const,
  vatStatus: "registered" as const,
  companyStatus: "active" as const,
  officeAddress: "Phonsinouan, Sisattanak, Vientiane Capital",
  registryPhone: "+85620 99999141",
  registryEmail: "info@aidctech.com",
  registryDoc: { name: "ໃບທະບຽນວິສາຫະກິດ.pdf", size: "422KB" },
  // Owner / personal info
  owner: {
    fullName: "ທ້າວ ຈັນທິ ສິທາລາດ",
    contactPhone: "+85620 99999141",
    currentAddress: "ບ້ານໂພນສີມວນ, ເມືອງຈັນທະບູລີ, ນະຄອນຫຼວງວຽງຈັນ",
    idNumber: "19290930209-01",
    idExpiresAt: "12/02/2030",
    idDoc: { name: "ບັດປະຈຳຕົວ.pdf", size: "344 KB" },
    idPhoto: { name: "Photo.jpg", size: "422KB" },
  },
  // Headquarters address (separate from postal/registered address)
  headquarters: {
    address: "ບ້ານໂພນສີມວນ, ເມືອງຈັນທະບູລີ, ນະຄອນຫຼວງວຽງຈັນ",
    phone: "+85620 99999141",
    website: "https://www.aidctech.com",
    email: "info@aidctech.com",
    mapLabel: "NNN BLDG",
    mapLat: 17.9619,
    mapLng: 102.6131,
  },
  // Local/branch offices — dynamic array
  localOffices: [
    {
      id: 1,
      name: "AIDC Champasack",
      address: "Champasak, Laos",
      phone: "+85620 99999141",
      email: "info@aidctech.com",
      mapLabel: "AIDC Champasak",
      mapLat: 14.8718,
      mapLng: 105.8736,
    },
  ],

  // ── Concession-tab data (read-only review view) ─────────────────────────
  investment: {
    investmentForm: "ວິສາຫະກິດປະສົມ",
    enterpriseType: "ຫຸ້ນສ່ວນ/ວິສາຫະກິດປະສົມ",
    investmentValue: 300_000_000,
    permitDate: "10/10/2024",
    projectType: "ພັດທະນາ/ກໍ່ສ້າງ",
    capital: 40_000_000_000,
    countryPartners: "ລາວ - ສປ ຈິນ",
    sharePartners: "ລາວ (40%) - ສປ ຈິນ (60%)",
    permitNumber: "044-20/ຜທ.ລທ4",
    stage: "ກຳລັງດຳເນີນການຍຸດຄິ້ງ - ປຸງແຕ່ງ",
    detailDoc: { name: "ລາຍລະອຽດການລົງທຶນ.pdf", size: "344 KB" },
  },
  concessionProject: {
    code: "EST00089",
    name: "Cardabia Phospate/ Southern",
    mineralType: "ແຮ່ເຫຼັກ",
    area: "20,250 Hectare",
    period: "12/02/2020 - 12/02/2030",
    location: "Muang Phalan, Champhon, Vientiane Capital",
    projectType: "ພັດທະນາ/ກໍ່ສ້າງ",
    projectStage: "ກຳລັງດຳເນີນການຜະລິດ",
    coordinates:
      "[102.59414382040552, 19.921500421108107], [102.59414382040552, 19.918706223771196], [102.59702508895532, 19.918706223771196], [102.59702508895532, 19.921500421108107], [102.59414382040552, 19.921500421108107],",
    doc: { name: "ເອກະສານທີ່ກ່ຽວຂ້ອງ.pdf", size: "344 KB" },
  },
  stockyards: [
    {
      id: 1,
      name: "ລານພັກແຮ່ທາດທ້ວຍຂາດ",
      type: "ຢູ່ນອກເມືອງ",
      typeColor: "rose" as const,
      address: "ບ້ານທຸ່ມຕົ້ມ, ເມືອງເລົ່າງານ, ແຂວງໄຊສົມບູນ",
      mapUrl: "https://www.googlemap.com",
      area: "10 Hectare",
      capacity: "2,000 ໂຕນ",
      ownership: "ລານເຊົ່າ",
      doc: { name: "ເອກະສານທີ່ກ່ຽວຂ້ອງ.pdf", size: "344 KB" },
    },
    {
      id: 2,
      name: "ລານພັກແຮ່ທາດທ້ວຍຂາດ",
      type: "ຢູ່ນອກເມືອງ",
      typeColor: "rose" as const,
      address: "ບ້ານທຸ່ມຕົ້ມ, ເມືອງເລົ່າງານ, ແຂວງໄຊສົມບູນ",
      mapUrl: "https://www.googlemap.com",
      area: "10 Hectare",
      capacity: "2,000 ໂຕນ",
      ownership: "ລານເຊົ່າ",
      doc: { name: "ເອກະສານທີ່ກ່ຽວຂ້ອງ.pdf", size: "344 KB" },
    },
  ],
};

// ────────────────────────────────────────────────────────────────────────────
// Tab definitions — six data sections matching the screenshot
// ────────────────────────────────────────────────────────────────────────────

type TabKey =
  | "company"
  | "concession"
  | "documents"
  | "machinery"
  | "equipment"
  | "labor";

interface TabDef {
  key: TabKey;
  label: string;
  icon: React.ElementType;
}

const TABS: TabDef[] = [
  { key: "company", label: "ຂໍ້ມູນບໍລິສັດ", icon: Briefcase },
  { key: "concession", label: "ຂໍ້ມູນໂຄງການສຳປະທານ", icon: ClipboardList },
  { key: "documents", label: "ເອກະສານສັນຍາ ແລະ ໃບອະນຸຍາດ", icon: FileText },
  { key: "machinery", label: "ຂໍ້ມູນກົນຈັກໜັກ", icon: Wrench },
  { key: "equipment", label: "ຂໍ້ມູນອຸປະກອນພາຍໃນໂຄງການ", icon: Cpu },
  { key: "labor", label: "ແຜນການໃຊ້ງານແຮງງານ", icon: Users },
];

// ────────────────────────────────────────────────────────────────────────────
// Sub-components
// ────────────────────────────────────────────────────────────────────────────

function StatusPill({
  status,
}: {
  status: CompanyVerifyState["status"];
}) {
  const cfg: Record<string, { label: string; cls: string }> = {
    not_started: {
      label: "ຍັງບໍ່ໄດ້ເລີ່ມ",
      cls: "bg-slate-100 text-slate-700",
    },
    in_progress: {
      label: "ກຳລັງດຳເນີນການຍຸດຄິ້ງ - ປຸງແຕ່ງ",
      cls: "bg-emerald-100 text-emerald-700",
    },
    submitted: {
      label: "ສົ່ງເພື່ອທົບທວນ",
      cls: "bg-blue-100 text-blue-700",
    },
    verified: { label: "ຢັ້ງຢືນແລ້ວ", cls: "bg-emerald-100 text-emerald-700" },
    rejected: { label: "ປະຕິເສດ", cls: "bg-red-100 text-red-700" },
  };
  const c = cfg[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-3 py-1.5 text-sm font-semibold",
        c.cls,
      )}
    >
      {c.label}
    </span>
  );
}

function AidcLogo() {
  // Brand mark sketch — gold mineral-network with "AIDC TECH" wordmark.
  // Approximation of the uploaded logo so we don't need a binary asset.
  return (
    <div className="flex size-[140px] shrink-0 items-center justify-center">
      <svg viewBox="0 0 160 160" className="size-full">
        <defs>
          <linearGradient id="aidcGold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d4a017" />
            <stop offset="50%" stopColor="#f5c542" />
            <stop offset="100%" stopColor="#b88a14" />
          </linearGradient>
        </defs>
        {/* Network nodes (gold dots) */}
        <g fill="url(#aidcGold)">
          <circle cx="40" cy="50" r="6" />
          <circle cx="80" cy="30" r="6" />
          <circle cx="120" cy="50" r="6" />
          <circle cx="135" cy="80" r="6" />
          <circle cx="120" cy="110" r="6" />
          <circle cx="80" cy="125" r="6" />
          <circle cx="40" cy="110" r="6" />
          <circle cx="25" cy="80" r="6" />
        </g>
        {/* Connecting lines */}
        <g stroke="url(#aidcGold)" strokeWidth="1.4" fill="none" opacity="0.6">
          <path d="M40 50 L80 30 L120 50 L135 80 L120 110 L80 125 L40 110 L25 80 Z" />
          <path d="M40 50 L120 110 M120 50 L40 110 M80 30 L80 125 M25 80 L135 80" />
        </g>
        {/* Wordmark */}
        <text
          x="80"
          y="86"
          textAnchor="middle"
          fontFamily="Inter, sans-serif"
          fontSize="20"
          fontWeight="800"
          fill="#0e1a4a"
        >
          AIDC TECH
        </text>
        <text
          x="80"
          y="100"
          textAnchor="middle"
          fontFamily="Inter, sans-serif"
          fontSize="9"
          fill="#0e1a4a"
        >
          Sole Co.,Ltd
        </text>
      </svg>
    </div>
  );
}

function CompanyHero({ status }: { status: CompanyVerifyState["status"] }) {
  return (
    <div className="flex items-start gap-6 px-1 pb-2 pt-1">
      <AidcLogo />
      <div className="min-w-0 flex-1 pt-3">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          {COMPANY.nameEn}
        </h1>
        <p className="mt-1 text-base text-slate-600">{COMPANY.nameLao}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-8 gap-y-2 text-sm text-slate-700">
          <span className="inline-flex items-center gap-2">
            <Phone className="size-4 text-[#4f46e5]" />
            {COMPANY.phone}
          </span>
          <span className="inline-flex items-center gap-2">
            <Mail className="size-4 text-[#4f46e5]" />
            {COMPANY.email}
          </span>
          <span className="inline-flex items-center gap-2">
            <Globe className="size-4 text-[#4f46e5]" />
            {COMPANY.website}
          </span>
        </div>
      </div>
      <div className="shrink-0 pt-3">
        <StatusPill status={status} />
      </div>
    </div>
  );
}

function TabNav({
  active,
  onChange,
}: {
  active: TabKey;
  onChange: (k: TabKey) => void;
}) {
  return (
    <div className="border-b border-slate-200">
      <div className="flex gap-1 overflow-x-auto">
        {TABS.map((t) => {
          const isActive = t.key === active;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => onChange(t.key)}
              className={cn(
                "inline-flex items-center gap-2 whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors relative",
                isActive
                  ? "text-[#4f46e5] font-semibold"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              <t.icon className="size-4" />
              {t.label}
              {isActive && (
                <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-[#4f46e5]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function VerifyBanner({
  completed,
  total,
  onStart,
}: {
  completed: number;
  total: number;
  onStart: () => void;
}) {
  // Render a circular SVG progress that mirrors the "1/6" indicator
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const pct = total > 0 ? completed / total : 0;
  const dash = circumference * pct;

  return (
    <div className="flex items-center gap-5 rounded-2xl border border-indigo-100 bg-indigo-50/50 px-6 py-5">
      {/* Circular progress */}
      <div className="relative size-14 shrink-0">
        <svg viewBox="0 0 56 56" className="size-full -rotate-90">
          <circle
            cx="28"
            cy="28"
            r={radius}
            stroke="#dedeff"
            strokeWidth="4"
            fill="none"
          />
          <circle
            cx="28"
            cy="28"
            r={radius}
            stroke="#4f46e5"
            strokeWidth="4"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference}`}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-xs font-bold text-[#4f46e5]">
          {completed}/{formatNumber(total)}
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-base font-bold text-slate-900">
          ຢືນຢັນຂໍ້ມູນບໍລິສັດ
        </div>
        <p className="mt-0.5 text-sm text-slate-600">
          ກະລຸນາຍືນຍັນຂໍ້ມູນບໍລິສັດຂອງທ່ານ ເພື່ອຂໍອະນຸຍາດດຳເນີນການຕ່າງໆຂອງພວກເຮົາຜ່ານລະບົບອອນລາຍ
        </p>
      </div>

      <Button
        variant="outline"
        onClick={onStart}
        className="rounded-2xl border-indigo-200 bg-white px-5 text-[#4f46e5] hover:bg-indigo-50"
        data-testid="verify-cta-button"
      >
        <FileEdit className="text-[#4f46e5]" />
        ຍືນຍັນຂໍ້ມູນ
      </Button>
    </div>
  );
}

function FieldRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="text-xs text-slate-500">{label}</div>
      <div className="mt-1.5 text-sm font-semibold text-slate-900">
        {children}
      </div>
    </div>
  );
}

function GreenStatus({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
      {children}
    </span>
  );
}

/**
 * File-attachment row — PDF/JPG icon + filename + size + view/download
 * actions. Used by both the registry doc and the identity docs sections.
 */
function FileAttachment({
  type,
  name,
  size,
}: {
  type: "PDF" | "JPG";
  name: string;
  size: string;
}) {
  const colour =
    type === "PDF"
      ? "bg-red-50 text-red-600 ring-red-200"
      : "bg-blue-50 text-blue-600 ring-blue-200";
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200/70 bg-white p-3">
      <div
        className={cn(
          "grid size-12 shrink-0 place-items-center rounded-xl text-[10px] font-bold ring-1",
          colour,
        )}
      >
        {type}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold text-slate-900">
          {name}
        </div>
        <div className="text-xs text-slate-500">{size}</div>
      </div>
      <Button
        variant="outline"
        size="sm"
        className="rounded-xl border-slate-200/80 bg-white text-[#4f46e5] hover:bg-slate-50"
      >
        <Eye className="text-[#4f46e5]" />
        ເບິ່ງ
      </Button>
      <Button
        variant="outline"
        size="sm"
        className="rounded-xl border-slate-200/80 bg-white text-[#4f46e5] hover:bg-slate-50"
      >
        <Download className="text-[#4f46e5]" />
        ດາວໂຫຼດ
      </Button>
    </div>
  );
}

/**
 * Section header inside a card — small title + optional action button.
 */
function CardSection({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-3 flex items-center gap-3">
        <h4 className="text-base font-semibold text-slate-900">{title}</h4>
        <div className="flex-1" />
        {actions}
      </div>
      {children}
    </section>
  );
}

/**
 * Map embed placeholder — full Google Maps integration TBD; for now we
 * render a stylised map-look div with a pin marker. Wire to Mapbox or
 * google-maps-react when API key + key gating are sorted out.
 */
function MapEmbed({
  label,
  lat,
  lng,
}: {
  label: string;
  lat?: number;
  lng?: number;
}) {
  return (
    <div className="relative h-[280px] overflow-hidden rounded-2xl border border-slate-200/70">
      {/* Map-style background — repeating pattern that reads as streets */}
      <div
        className="absolute inset-0"
        style={{
          background: `
            repeating-linear-gradient(45deg, transparent 0 28px, rgba(15,49,122,0.04) 28px 30px),
            repeating-linear-gradient(-45deg, transparent 0 56px, rgba(245,158,11,0.05) 56px 58px),
            linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)
          `,
        }}
      />
      {/* Diagonal "streets" */}
      <svg
        className="absolute inset-0 size-full"
        viewBox="0 0 800 280"
        preserveAspectRatio="none"
      >
        <g stroke="#cbd5e1" strokeWidth="1.5" fill="none">
          <path d="M0 90 L800 90" />
          <path d="M0 200 L800 200" />
          <path d="M150 0 L150 280" />
          <path d="M380 0 L380 280" />
          <path d="M620 0 L620 280" />
          <path d="M0 140 L800 140" strokeDasharray="4 4" />
        </g>
      </svg>
      {/* Pin marker — center */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full">
        <div className="flex flex-col items-center">
          <div className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 shadow-sm">
            {label}
          </div>
          <MapPin
            className="size-7 fill-red-500 text-red-600 drop-shadow"
            strokeWidth={1.5}
          />
        </div>
      </div>
      {/* Map controls (decorative) */}
      <div className="absolute bottom-3 right-3 flex flex-col overflow-hidden rounded-md bg-white shadow-sm">
        <button className="grid size-7 place-items-center text-sm font-bold text-slate-700 hover:bg-slate-100">
          +
        </button>
        <div className="h-px bg-slate-200" />
        <button className="grid size-7 place-items-center text-sm font-bold text-slate-700 hover:bg-slate-100">
          −
        </button>
      </div>
      {/* Coordinates label (small) */}
      {lat !== undefined && lng !== undefined && (
        <div className="absolute bottom-3 left-3 rounded-md bg-white/90 px-2 py-1 text-[10px] font-mono text-slate-600">
          {lat.toFixed(4)}, {lng.toFixed(4)}
        </div>
      )}
    </div>
  );
}

function CompanyTabContent({
  status,
  onEdit,
}: {
  status: CompanyVerifyState["status"];
  onEdit: () => void;
}) {
  const pendingBadge = (
    <Badge className="border-0 bg-amber-100 text-[11px] font-semibold text-amber-800 hover:bg-amber-100">
      {status === "verified" ? "ຢັ້ງຢືນແລ້ວ" : "ລໍຖ້າຍືນຍັນຂໍ້ມູນ"}
    </Badge>
  );

  const editButton = (
    <Button
      variant="outline"
      onClick={onEdit}
      className="rounded-2xl border-slate-200/80 bg-white px-4 hover:bg-slate-50"
    >
      <Pencil className="text-[#4f46e5]" />
      ແກ້ໄຂ
    </Button>
  );

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-900">ຂໍ້ມູນບໍລິສັດ</h2>

      {/* ═══════════ Card: ຂໍ້ມູນວິສາຫະກິດ ═══════════ */}
      <Card className="rounded-2xl border-slate-200/70 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <CardContent className="space-y-8 p-6">
          {/* Header */}
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-semibold text-slate-900">
              ຂໍ້ມູນວິສາຫະກິດ
            </h3>
            {pendingBadge}
            <div className="flex-1" />
            {editButton}
          </div>

          {/* Inner table */}
          <div className="overflow-hidden rounded-xl border border-slate-200/70">
            <table className="w-full">
              <thead className="bg-indigo-50/60">
                <tr>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-700">
                    ເລກທະບຽນວິສາຫະກິດ
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-700">
                    ຊື່ບໍລິສັດ
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-700">
                    ຜູ້ລົງທະບຽນ
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-700">
                    ວັນທີລົງທະບຽນວິສາຫະກິດ
                  </th>
                  <th className="px-5 py-3 text-left text-xs font-semibold text-slate-700">
                    ສະຖານະຂອງບໍລິສັດ
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-slate-100">
                  <td className="px-5 py-4 align-top text-sm font-mono text-slate-900">
                    {COMPANY.enterpriseId}
                  </td>
                  <td className="max-w-[280px] px-5 py-4 align-top text-sm">
                    <div className="font-semibold text-slate-900">
                      {COMPANY.nameLao}
                    </div>
                    <div className="text-xs text-slate-500">
                      {COMPANY.nameEn}
                    </div>
                  </td>
                  <td className="px-5 py-4 align-top text-sm text-slate-900">
                    {COMPANY.registeredBy}
                  </td>
                  <td className="px-5 py-4 align-top text-sm text-slate-900">
                    {COMPANY.registeredAt}
                  </td>
                  <td className="px-5 py-4 align-top">
                    <GreenStatus>ດຳເນີນທຸລະກິດຢູ່</GreenStatus>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Tax / VAT / Address grid */}
          <div className="grid grid-cols-1 gap-x-12 gap-y-5 md:grid-cols-2">
            <FieldRow label="ເລກປະຈຳຕົວຜູ້ເສຍອາກອນ">
              {COMPANY.taxId}
            </FieldRow>
            <FieldRow label="ວັນທີລົງທະບຽນຜູ້ເສຍອາກອນ">
              {COMPANY.taxRegisteredAt}
            </FieldRow>
            <FieldRow label="ສະຖານະອາກອນ">
              <span className="text-emerald-700">ດຳເນີນທຸລະກິດຢູ່</span>
            </FieldRow>
            <FieldRow label="ສະຖານະອາກອນມູນຄ່າເພີ່ມ">
              <span className="text-emerald-700">ຂຶ້ນທະບຽນແລ້ວ</span>
            </FieldRow>
            <FieldRow label="ທີ່ຕັ້ງສຳນັກງານ">{COMPANY.officeAddress}</FieldRow>
          </div>

          {/* Logo section (inside same card per latest spec) */}
          <div>
            <div className="mb-3 text-sm text-slate-500">ໂລໂກ້ບໍລິສັດ</div>
            <div className="size-[160px]">
              <AidcLogo />
            </div>
          </div>

          {/* Registry phone + email */}
          <div className="grid grid-cols-1 gap-x-12 gap-y-5 md:grid-cols-2">
            <FieldRow label="ຂໍ້ມູນເບີໂທລະສັບທີ່ຢູ່ໃນທະບຽນວິສາຫະກິດ">
              {COMPANY.registryPhone}
            </FieldRow>
            <FieldRow label="ອີເມວ (ຖ້າມີ)">{COMPANY.registryEmail}</FieldRow>
          </div>

          {/* Registry document */}
          <CardSection title="ໃບທະບຽນວິສາຫະກິດ">
            <FileAttachment
              type="PDF"
              name={COMPANY.registryDoc.name}
              size={COMPANY.registryDoc.size}
            />
          </CardSection>
        </CardContent>
      </Card>

      {/* ═══════════ Card: ຂໍ້ມູນສ່ວນບຸກຄົນ ═══════════ */}
      <Card className="rounded-2xl border-slate-200/70 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <CardContent className="space-y-8 p-6">
          {/* Header */}
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-semibold text-slate-900">
              ຂໍ້ມູນສ່ວນບຸກຄົນ
            </h3>
            {pendingBadge}
            <div className="flex-1" />
            {editButton}
          </div>

          {/* Owner sub-section */}
          <CardSection title="ຂໍ້ມູນເຈົ້າຂອງບໍລິສັດ">
            <div className="space-y-5">
              <FieldRow label="ຊື່ ແລະ ນາມສະກຸນ">{COMPANY.owner.fullName}</FieldRow>
              <div className="grid grid-cols-1 gap-x-12 gap-y-5 md:grid-cols-2">
                <FieldRow label="ເບີໂທຕິດຕໍ່ (ບໍລິສັດ/ສ່ວນຕົວ) ຫຼື WhatsApp">
                  {COMPANY.owner.contactPhone}
                </FieldRow>
                <FieldRow label="ທີ່ຢູ່ປັດຈຸບັນ">
                  {COMPANY.owner.currentAddress}
                </FieldRow>
              </div>
            </div>
          </CardSection>

          {/* Identity docs sub-section */}
          <CardSection title="ເອກະສານຍືນຍັນຕົວຕົນ">
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-x-12 gap-y-5 md:grid-cols-2">
                <FieldRow label="ເລກທີບັດປະຈຳຕົວ">
                  {COMPANY.owner.idNumber}
                </FieldRow>
                <FieldRow label="ວັນທີໝົດອາຍຸ">
                  {COMPANY.owner.idExpiresAt}
                </FieldRow>
              </div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <div className="mb-2 text-xs text-slate-500">
                    ໄຟລ໌ບັດປະຈຳຕົວ
                  </div>
                  <FileAttachment
                    type="PDF"
                    name={COMPANY.owner.idDoc.name}
                    size={COMPANY.owner.idDoc.size}
                  />
                </div>
                <div>
                  <div className="mb-2 text-xs text-slate-500">
                    ຮູບພາບຍືນຍັນຕົວຕົນ
                  </div>
                  <FileAttachment
                    type="JPG"
                    name={COMPANY.owner.idPhoto.name}
                    size={COMPANY.owner.idPhoto.size}
                  />
                </div>
              </div>
            </div>
          </CardSection>
        </CardContent>
      </Card>

      {/* ═══════════ Section: ຂໍ້ມູນທີ່ຢູ່ບໍລິສັດ ═══════════ */}
      <h3 className="pt-2 text-xl font-bold text-slate-900">ຂໍ້ມູນທີ່ຢູ່ບໍລິສັດ</h3>

      <Card className="rounded-2xl border-slate-200/70 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <CardContent className="space-y-6 p-6">
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-semibold text-slate-900">
              ທີ່ຢູ່ສຳນັກງານໃຫຍ່
            </h3>
            <div className="flex-1" />
            {editButton}
          </div>
          <div className="grid grid-cols-1 gap-x-12 gap-y-5 md:grid-cols-2">
            <FieldRow label="ທີ່ຢູ່ສຳນັກງານໃຫຍ່">
              {COMPANY.headquarters.address}
            </FieldRow>
            <FieldRow label="ເວັບໄຊທ໌">{COMPANY.headquarters.website}</FieldRow>
            <FieldRow label="ເບີໂທຕິດຕໍ່ (ບໍລິສັດ/ສ່ວນຕົວ) ຫຼື WhatsApp">
              {COMPANY.headquarters.phone}
            </FieldRow>
            <FieldRow label="ອີເມວ">{COMPANY.headquarters.email}</FieldRow>
          </div>
          <div>
            <div className="mb-2 text-xs text-slate-500">ແຜນທີ່</div>
            <MapEmbed
              label={COMPANY.headquarters.mapLabel}
              lat={COMPANY.headquarters.mapLat}
              lng={COMPANY.headquarters.mapLng}
            />
          </div>
        </CardContent>
      </Card>

      {/* ═══════════ Section: ຂໍ້ມູນຫ້ອງການສຳນັກງານທ້ອງຖິ່ນ ═══════════ */}
      <div className="flex items-center gap-3 pt-2">
        <h3 className="text-xl font-bold text-slate-900">
          ຂໍ້ມູນຫ້ອງການສຳນັກງານທ້ອງຖິ່ນ
        </h3>
        <div className="flex-1" />
        <Button
          variant="outline"
          className="rounded-2xl border-indigo-200 bg-white px-4 text-[#4f46e5] hover:bg-indigo-50"
        >
          <Plus className="text-[#4f46e5]" />
          ເພີ່ມຫ້ອງການທ້ອງຖິ່ນ
        </Button>
      </div>

      {COMPANY.localOffices.map((office, idx) => (
        <Card
          key={office.id}
          className="rounded-2xl border-slate-200/70 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
        >
          <CardContent className="space-y-6 p-6">
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-semibold text-slate-900">
                ຫ້ອງການທ້ອງຖິ່ນ #{idx + 1}
              </h3>
              <div className="flex-1" />
              <Button
                variant="outline"
                className="rounded-2xl border-slate-200/80 bg-white px-4 hover:bg-slate-50"
              >
                <Pencil className="text-[#4f46e5]" />
                ແກ້ໄຂ
              </Button>
              <Button
                variant="outline"
                className="rounded-2xl border-red-200 bg-white px-4 text-red-600 hover:bg-red-50"
              >
                <Trash2 className="text-red-500" />
                ລົບ
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-x-12 gap-y-5 md:grid-cols-2">
              <FieldRow label="ຊື່ຫ້ອງການສຳນັກງານທ້ອງຖິ່ນ">
                {office.name}
              </FieldRow>
              <FieldRow label="ທີ່ຢູ່ຫ້ອງການ">{office.address}</FieldRow>
              <FieldRow label="ເບີໂທຕິດຕໍ່ (ບໍລິສັດ/ສ່ວນຕົວ) ຫຼື WhatsApp">
                {office.phone}
              </FieldRow>
              <FieldRow label="ອີເມວ">{office.email}</FieldRow>
            </div>
            <div>
              <div className="mb-2 text-xs text-slate-500">ແຜນທີ່</div>
              <MapEmbed
                label={office.mapLabel}
                lat={office.mapLat}
                lng={office.mapLng}
              />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Concession tab — Investment + Project + Stockyards (read-only review view)
// ────────────────────────────────────────────────────────────────────────────

function CurrencyValue({
  ccy,
  amount,
}: {
  ccy: string;
  amount: number;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="rounded-md bg-violet-100 px-1.5 py-0.5 text-[10px] font-bold text-violet-700">
        {ccy}
      </span>
      <span className="text-sm font-semibold text-slate-900">
        {amount.toLocaleString("en-US")}
      </span>
    </span>
  );
}

function PillTag({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone: "violet" | "rose" | "emerald" | "amber";
}) {
  const cls: Record<typeof tone, string> = {
    violet: "bg-violet-100 text-violet-700",
    rose: "bg-rose-100 text-rose-700",
    emerald: "bg-emerald-100 text-emerald-700",
    amber: "bg-amber-100 text-amber-800",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold",
        cls[tone],
      )}
    >
      {children}
    </span>
  );
}

function ConcessionTabContent({ onEdit }: { onEdit: () => void }) {
  const inv = COMPANY.investment;
  const prj = COMPANY.concessionProject;

  const pendingPill = (
    <Badge className="border-0 bg-amber-100 text-[11px] font-semibold text-amber-800 hover:bg-amber-100">
      ລໍຖ້າຍຶນຍັນຂໍ້ມູນ
    </Badge>
  );

  const editButton = (
    <Button
      variant="outline"
      onClick={onEdit}
      className="rounded-2xl border-slate-200/80 bg-white px-4 hover:bg-slate-50"
    >
      <Pencil className="text-[#4f46e5]" />
      ແກ້ໄຂ
    </Button>
  );
  const deleteButton = (
    <Button
      variant="outline"
      className="rounded-2xl border-red-200 bg-white px-4 text-red-600 hover:bg-red-50"
    >
      <Trash2 className="text-red-500" />
      ລົບ
    </Button>
  );

  return (
    <div className="space-y-6">
      {/* ═══ Investment Info ═══ */}
      <Card className="rounded-2xl border-slate-200/70 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <CardContent className="space-y-6 p-6">
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-semibold text-slate-900">ຂໍ້ມູນການລົງທຶນ</h3>
            {pendingPill}
            <div className="flex-1" />
            {editButton}
            {deleteButton}
          </div>
          <div className="grid grid-cols-1 gap-x-12 gap-y-5 md:grid-cols-2">
            <FieldRow label="ຮູບການລົງທຶນ">{inv.investmentForm}</FieldRow>
            <FieldRow label="ທຶມຈັດທະບຽນ">
              <CurrencyValue ccy="LAK" amount={inv.capital} />
            </FieldRow>
            <FieldRow label="ປະເພດວິສາຫະກິດ">{inv.enterpriseType}</FieldRow>
            <FieldRow label="ປະເທດ">
              <span>
                {inv.countryPartners}
                <span className="ml-3 text-xs text-slate-500">
                  ຄຸ່ຮ່ວມ/ເປີເຊັນ:{" "}
                  <span className="font-semibold text-slate-700">
                    {inv.sharePartners}
                  </span>
                </span>
              </span>
            </FieldRow>
            <FieldRow label="ມູນຄ່າການລົງທຶນ">
              <CurrencyValue ccy="LAK" amount={inv.investmentValue} />
            </FieldRow>
            <FieldRow label="ໃບອະນຸຍາດການລົງທຶນ ເລກທີ">
              {inv.permitNumber}
            </FieldRow>
            <FieldRow label="ໃບອະນຸຍາດການລົງທຶນ ລົງວັນທີ">
              {inv.permitDate}
            </FieldRow>
            <FieldRow label="ຢູ່ໃນໄອຍະ">
              <PillTag tone="emerald">{inv.stage}</PillTag>
            </FieldRow>
            <FieldRow label="ປະເພດຂອງໂຄງການ">{inv.projectType}</FieldRow>
          </div>
          <CardSection title="ອັບໂຫຼດເອກະສານທີ່ກ່ຽວຂ້ອງ">
            <FileAttachment
              type="PDF"
              name={inv.detailDoc.name}
              size={inv.detailDoc.size}
            />
          </CardSection>
        </CardContent>
      </Card>

      {/* ═══ Concession Project Info ═══ */}
      <Card className="rounded-2xl border-slate-200/70 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <CardContent className="space-y-6 p-6">
          <div className="flex items-center gap-3">
            <h3 className="text-lg font-semibold text-slate-900">
              ຂໍ້ມູນໂຄງການສຳປະທານ
            </h3>
            {pendingPill}
            <div className="flex-1" />
            {editButton}
          </div>
          <div className="grid grid-cols-1 gap-x-12 gap-y-5 md:grid-cols-2">
            <FieldRow label="ເລກທີ່ໂຄງການສຳປະທານ">{prj.code}</FieldRow>
            <FieldRow label="ຊື່ໂຄງການສຳປະທານ">{prj.name}</FieldRow>
            <FieldRow label="ປະເພດແຮ່ທາດ">{prj.mineralType}</FieldRow>
            <FieldRow label="ຂະໜາດເນື້ອທີ່ສຳປະທານ">{formatNumber(prj.area)}</FieldRow>
            <FieldRow label="ໄລຍະເວລາຂອງໂຄງການ">{prj.period}</FieldRow>
            <FieldRow label="ທີ່ຕັ້ງໂຄງການສຳປະທານ">{prj.location}</FieldRow>
            <FieldRow label="ປະເພດຂອງໂຄງການ">{prj.projectType}</FieldRow>
            <FieldRow label="ຂັ້ນຕອນຂອງໂຄງການ">{prj.projectStage}</FieldRow>
          </div>

          <div>
            <div className="text-xs text-slate-500">
              ລາຍລະອຽດຈຸດທີ່ຕັ້ງຂອງເຫຼ່ມ
            </div>
            <p className="mt-1.5 break-all text-xs leading-relaxed text-slate-700">
              {prj.coordinates}
            </p>
          </div>

          <MapEmbed label="Muang Phalan" lat={16.5} lng={105.6} />

          <CardSection title="ອັບໂຫຼດເອກະສານທີ່ກ່ຽວຂ້ອງ">
            <FileAttachment
              type="PDF"
              name={prj.doc.name}
              size={prj.doc.size}
            />
          </CardSection>
        </CardContent>
      </Card>

      {/* ═══ Stockyards Section ═══ */}
      <div className="flex items-center gap-3 pt-2">
        <h3 className="text-xl font-bold text-slate-900">ຂໍ້ມູນລານພັກແຮ່ທາດ</h3>
        <div className="flex-1" />
        <Button
          variant="outline"
          className="rounded-2xl border-indigo-200 bg-white px-4 text-[#4f46e5] hover:bg-indigo-50"
        >
          <Plus className="text-[#4f46e5]" />
          ເພີ່ມລານພັກແຮ່ທາດ
        </Button>
      </div>

      {COMPANY.stockyards.map((s, idx) => (
        <Card
          key={s.id}
          className="rounded-2xl border-slate-200/70 shadow-[0_1px_3px_rgba(15,23,42,0.04)]"
        >
          <CardContent className="space-y-6 p-6">
            <div className="flex items-center gap-3">
              <h3 className="text-lg font-semibold text-slate-900">
                ລານພັກແຮ່ທາດ #{idx + 1}
              </h3>
              {pendingPill}
              <div className="flex-1" />
              {editButton}
              {deleteButton}
            </div>
            <div className="grid grid-cols-1 gap-x-12 gap-y-5 md:grid-cols-2">
              <FieldRow label="ຊື່ລານພັກແຮ່ທາດ">{s.name}</FieldRow>
              <FieldRow label="ປະເພດລານພັກແຮ່ທາດ">
                <PillTag tone={s.typeColor}>{s.type}</PillTag>
              </FieldRow>
              <FieldRow label="ທີ່ຕັ້ງ">{s.address}</FieldRow>
              <FieldRow label="ຕຳແໜ່ງທີ່ຕັ້ງ">
                <a
                  href={s.mapUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#4f46e5] underline-offset-2 hover:underline"
                >
                  {s.mapUrl}
                </a>
              </FieldRow>
              <FieldRow label="ຂະໜາດລານພັກແຮ່ທາດ">{s.area}</FieldRow>
              <FieldRow label="ປະລິມານທີ່ສາມາດຈັດເກັບໄດ້">{s.capacity}</FieldRow>
              <FieldRow label="ລັກສະນະການເປັນເຈົ້າຂອງ">
                <PillTag tone="violet">{s.ownership}</PillTag>
              </FieldRow>
            </div>
            <CardSection title="ເອກະສານທີ່ກ່ຽວຂ້ອງ">
              <FileAttachment
                type="PDF"
                name={s.doc.name}
                size={s.doc.size}
              />
            </CardSection>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function PlaceholderTabContent({ tab }: { tab: TabDef }) {
  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-slate-900">{tab.label}</h2>
      <Card className="rounded-2xl border-slate-200/70">
        <CardContent className="grid place-items-center p-16 text-center">
          <div className="grid size-14 place-items-center rounded-2xl bg-slate-100">
            <tab.icon className="size-7 text-slate-400" />
          </div>
          <div className="mt-3 font-semibold text-slate-900">{tab.label}</div>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            ສ່ວນນີ້ກຳລັງພັດທະນາ — ຂໍ້ມູນຈະຖືກເຕີມເຂົ້າມາຫຼັງຈາກທ່ານ submit ຄຳຮ້ອງຢືນຢັນ
          </p>
          <Button
            variant="outline"
            className="mt-4 rounded-2xl border-slate-200/80"
          >
            <Pencil className="text-[#4f46e5]" />
            ເລີ່ມຫົວ
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

// ────────────────────────────────────────────────────────────────────────────
// Page
// ────────────────────────────────────────────────────────────────────────────

import { CompanyManagementPage as CompanyManagementPageGov } from "./CompanyManagementPageGov";
import { isCompanyView } from "@admin/lib/activeRole";

function CompanyManagementPage() {
  // Company accounts get their OWN real detail page (CompanyDetailPage at
  // /company-management/:id); gov/internal roles get the officer console.
  if (!isCompanyView()) return <CompanyManagementPageGov />;
  return <CompanyOwnRedirect />;
}

/**
 * Company-account view: resolve the caller's companyId from /auth/profile and
 * redirect to their real CompanyDetailPage. Previously this branch rendered a
 * hardcoded `COMPANY` mock (AIDC) while/instead of redirecting — show a loading
 * state, then the real page, never the mock. (The mock `COMPANY` object and its
 * sub-components above are now dead code, kept only to minimise this diff.)
 */
function CompanyOwnRedirect() {
  const [, navigate] = useLocation();
  const [status, setStatus] = useState<"resolving" | "unlinked">("resolving");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const pr = await fetch("/api/v1/auth/profile", {
          credentials: "include",
        });
        const pj = pr.ok ? await pr.json() : null;
        const user = pj?.user ?? pj?.data ?? pj;
        const companyId = user?.companyId;
        if (cancelled) return;
        if (companyId) {
          navigate(`/company-management/${companyId}`);
        } else {
          setStatus("unlinked");
        }
      } catch (err) {
        console.warn("[Ignored Error]", err);
        if (!cancelled) setStatus("unlinked");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-6 pt-[64px]">
      {status === "resolving" ? (
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <div className="size-8 animate-spin rounded-full border-2 border-slate-300 border-t-[#4f46e5]" />
          <p className="text-sm">ກຳລັງໂຫຼດຂໍ້ມູນບໍລິສັດ...</p>
        </div>
      ) : (
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-base font-semibold text-slate-700">
            ບໍ່ພົບບໍລິສັດທີ່ຜູກກັບບັນຊີນີ້
          </p>
          <p className="mt-2 text-sm text-slate-500">
            ກະລຸນາຕິດຕໍ່ຜູ້ດູແລລະບົບ ຫຼື ຢືນຢັນທຸລະກິດກ່ອນ
          </p>
        </div>
      )}
    </div>
  );
}

export { CompanyManagementPage };
