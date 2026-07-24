import { useState } from "react";
import {
  PaletteIcon,
  TypeIcon,
  LayoutDashboardIcon,
  BoxIcon,
  CircleIcon,
  SlidersHorizontalIcon,
  TableIcon,
  SparklesIcon,
  CheckCircle2Icon,
  AlertTriangleIcon,
  XCircleIcon,
  ClockIcon,
  SearchIcon,
  PlusIcon,
  DownloadIcon,
  FilterIcon,
  RefreshCwIcon,
  TrendingUpIcon,
  TrendingDownIcon,
  MinusIcon,
  ChevronRightIcon,
  GemIcon,
  TruckIcon,
  WalletIcon,
  BarChart3Icon,
  ShieldCheckIcon,
  BellIcon,
  BotIcon,
  CopyIcon,
  MoonIcon,
  SunIcon,
} from "lucide-react";

const LAO_FONT = { fontFamily: "'Noto Sans Lao', 'Inter', sans-serif" };

function Section({
  id,
  title,
  icon: Icon,
  children,
}: {
  id: string;
  title: string;
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="mb-16">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 rounded-xl bg-[#4f46e5]/10 dark:bg-[#4f46e5]/20 flex items-center justify-center flex-shrink-0">
          <Icon
            className="w-4.5 h-4.5 text-[#4f46e5] dark:text-[#818cf8]"
            size={18}
          />
        </div>
        <h2
          className="text-xl font-bold text-[#1e2235] dark:text-white"
          style={LAO_FONT}
        >
          {title}
        </h2>
      </div>
      {children}
    </section>
  );
}

function Token({
  name,
  value,
  preview,
}: {
  name: string;
  value: string;
  preview?: React.ReactNode;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-3 py-2.5 border-b border-[#e2e8f0] dark:border-[#2d3348] last:border-0">
      {preview}
      <div className="flex-1 min-w-0">
        <p className="text-[12px] font-semibold text-[#1e2235] dark:text-white font-mono">
          {name}
        </p>
        <p className="text-[11px] text-[#6b7280] dark:text-[#8892b0] font-mono truncate">
          {value}
        </p>
      </div>
      <button
        onClick={() => {
          navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        }}
        className="flex-shrink-0 text-[10px] text-[#9ca3af] hover:text-[#4f46e5] transition-colors flex items-center gap-1"
      >
        {copied ? (
          <CheckCircle2Icon size={12} className="text-[#00b248]" />
        ) : (
          <CopyIcon size={12} />
        )}
      </button>
    </div>
  );
}

function ColorSwatch({
  name,
  light,
  dark,
  bg,
  text,
}: {
  name: string;
  light: string;
  dark?: string;
  bg: string;
  text?: string;
}) {
  return (
    <div className="rounded-[16px] border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden bg-white dark:bg-[#1a1d2e] shadow-none">
      <div className="h-16 w-full" style={{ background: bg }} />
      <div className="p-3">
        <p
          className="text-[12px] font-semibold text-[#1e2235] dark:text-white"
          style={LAO_FONT}
        >
          {name}
        </p>
        <p className="text-[10px] text-[#6b7280] dark:text-[#8892b0] font-mono mt-0.5">
          {light}
        </p>
        {dark && (
          <p className="text-[10px] text-[#9ca3af] font-mono">dark: {dark}</p>
        )}
      </div>
    </div>
  );
}

function NavItem({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left px-3 py-2 rounded-xl text-[13px] font-medium transition-colors ${
        active
          ? "bg-[#4f46e5]/10 dark:bg-[#4f46e5]/20 text-[#4f46e5] dark:text-[#818cf8]"
          : "text-[#6b7280] dark:text-[#8892b0] hover:text-[#1e2235] dark:hover:text-white hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e]"
      }`}
      style={LAO_FONT}
    >
      {label}
    </button>
  );
}

const NAV_SECTIONS = [
  { id: "colors", label: "🎨 ສີ (Colors)" },
  { id: "typography", label: "🔤 ຕົວໜັງສື (Typography)" },
  { id: "spacing", label: "📐 Spacing & Layout" },
  { id: "radius", label: "⬜ Radius & Border" },
  { id: "buttons", label: "🔘 ປຸ່ມ (Buttons)" },
  { id: "badges", label: "🏷️ ສະຖານະ (Badges)" },
  { id: "cards", label: "🪪 Cards & KPIs" },
  { id: "inputs", label: "🔍 Inputs & Search" },
  { id: "tables", label: "📋 ຕາຕະລາງ (Table)" },
  { id: "icons", label: "✨ Icons" },
  { id: "patterns", label: "📄 Page Patterns" },
];

export function DesignSystemPage() {
  const [activeSection, setActiveSection] = useState("colors");
  const [darkPreview, setDarkPreview] = useState(false);

  const scrollTo = (id: string) => {
    setActiveSection(id);
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div
      className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen"
      style={LAO_FONT}
    >
      {/* Sticky Header */}
      <div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8faff]/90 dark:bg-[#0f111a]/90 border-b border-[#e2e8f0] dark:border-[#2d3348] px-4 sm:px-6 pt-4 pb-3">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <SparklesIcon
                size={16}
                className="text-[#4f46e5] dark:text-[#818cf8]"
              />
              <h1 className="text-[15px] font-bold text-[#1e2235] dark:text-white">
                MTS Design System
              </h1>
            </div>
            <p className="text-[11px] text-[#6b7280] dark:text-[#8892b0]">
              Design tokens, components, ແລ່ patterns ທີ່ໃຊ້ໃນ MTS — v1.0
            </p>
          </div>
          <button
            onClick={() => setDarkPreview(!darkPreview)}
            className="h-9 px-3 rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#6b7280] dark:text-[#8892b0] text-[12px] font-semibold flex items-center gap-1.5 hover:border-[#4f46e5] hover:text-[#4f46e5] transition-colors"
          >
            {darkPreview ? <SunIcon size={13} /> : <MoonIcon size={13} />}
            {darkPreview ? "Light" : "Dark"} Preview
          </button>
        </div>
      </div>

      <div className="px-4 sm:px-6 pb-16">
        <div className="flex gap-6 mt-6">
          {/* Sidebar Nav */}
          <div className="w-52 flex-shrink-0 hidden lg:block">
            <div className="sticky top-[128px] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] p-3 shadow-none">
              <p className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider px-3 mb-2">
                Sections
              </p>
              <div className="space-y-0.5">
                {NAV_SECTIONS.map((s) => (
                  <NavItem
                    key={s.id}
                    label={s.label}
                    active={activeSection === s.id}
                    onClick={() => scrollTo(s.id)}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="flex-1 min-w-0 max-w-4xl">
            {/* ── COLORS ──────────────────────────────── */}
            <Section id="colors" title="ສີ (Color Palette)" icon={PaletteIcon}>
              <div className="space-y-8">
                {/* Primary */}
                <div>
                  <p className="text-[11px] font-bold text-[#9ca3af] uppercase tracking-wider mb-3">
                    Primary — Indigo
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <ColorSwatch
                      name="Primary 01"
                      light="#4f46e5"
                      dark="#818cf8"
                      bg="#4f46e5"
                    />
                    <ColorSwatch
                      name="Primary 02"
                      light="#4338ca"
                      dark="#6366f1"
                      bg="#4338ca"
                    />
                    <ColorSwatch
                      name="Primary 03"
                      light="#deddf"
                      dark="#312e5f"
                      bg="#deddff"
                    />
                    <ColorSwatch
                      name="Primary 04"
                      light="#f1f0ff"
                      dark="#232146"
                      bg="#f1f0ff"
                    />
                  </div>
                </div>

                {/* Backgrounds */}
                <div>
                  <p className="text-[11px] font-bold text-[#9ca3af] uppercase tracking-wider mb-3">
                    Background Layers
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <ColorSwatch
                      name="BG Surface"
                      light="#ffffff"
                      dark="#1a1d2e"
                      bg="white"
                    />
                    <ColorSwatch
                      name="BG App"
                      light="#f8faff"
                      dark="#0f111a"
                      bg="#f8faff"
                    />
                    <ColorSwatch
                      name="BG Subtle"
                      light="#f8fafc"
                      dark="#151827"
                      bg="#f8fafc"
                    />
                    <ColorSwatch
                      name="BG Layer 3"
                      light="#f1f0ff"
                      dark="#232146"
                      bg="#f1f0ff"
                    />
                  </div>
                </div>

                {/* Neutral */}
                <div>
                  <p className="text-[11px] font-bold text-[#9ca3af] uppercase tracking-wider mb-3">
                    Neutral / Text
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <ColorSwatch
                      name="Text Primary"
                      light="#1e2235"
                      dark="#e2e8f0"
                      bg="#1e2235"
                    />
                    <ColorSwatch
                      name="Text Secondary"
                      light="#6b7280"
                      dark="#8892b0"
                      bg="#6b7280"
                    />
                    <ColorSwatch
                      name="Text Muted"
                      light="#9ca3af"
                      dark="#64748b"
                      bg="#9ca3af"
                    />
                    <ColorSwatch
                      name="Border"
                      light="#e2e8f0"
                      dark="#2d3348"
                      bg="#e2e8f0"
                    />
                  </div>
                </div>

                {/* Semantic */}
                <div>
                  <p className="text-[11px] font-bold text-[#9ca3af] uppercase tracking-wider mb-3">
                    Semantic Colors
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <ColorSwatch
                      name="Success"
                      light="#00b248"
                      dark="#00e676"
                      bg="#00b248"
                    />
                    <ColorSwatch
                      name="Warning"
                      light="#ff9100"
                      dark="#ffab40"
                      bg="#ff9100"
                    />
                    <ColorSwatch
                      name="Danger"
                      light="#ff1744"
                      dark="#ff5252"
                      bg="#ff1744"
                    />
                    <ColorSwatch
                      name="Info"
                      light="#2196f3"
                      dark="#64b5f6"
                      bg="#2196f3"
                    />
                  </div>
                </div>

                {/* Token reference */}
                <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-5 shadow-none">
                  <p className="text-[11px] font-bold text-[#9ca3af] uppercase tracking-wider mb-4">
                    Design Tokens Reference
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8">
                    <div>
                      <Token
                        name="--mtsprimaryprimary-01"
                        value="#4f46e5 / dark:#818cf8"
                        preview={
                          <div
                            className="w-5 h-5 rounded-md flex-shrink-0"
                            style={{ background: "#4f46e5" }}
                          />
                        }
                      />
                      <Token
                        name="--mtsbackgroundbackground-01"
                        value="#fff / dark:#16192A"
                        preview={
                          <div
                            className="w-5 h-5 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] flex-shrink-0"
                            style={{ background: "white" }}
                          />
                        }
                      />
                      <Token
                        name="--mtsbackgroundbackground-02"
                        value="#f8faff / dark:#0f111a"
                        preview={
                          <div
                            className="w-5 h-5 rounded-md border border-[#e2e8f0] dark:border-[#2d3348] flex-shrink-0"
                            style={{ background: "#f8faff" }}
                          />
                        }
                      />
                      <Token
                        name="--mtsdangerdanger-01"
                        value="#ff1744"
                        preview={
                          <div
                            className="w-5 h-5 rounded-md flex-shrink-0"
                            style={{ background: "#ff1744" }}
                          />
                        }
                      />
                    </div>
                    <div>
                      <Token
                        name="--mtsneutralblack"
                        value="#202020 / dark:#e2e8f0"
                        preview={
                          <div
                            className="w-5 h-5 rounded-md flex-shrink-0"
                            style={{ background: "#202020" }}
                          />
                        }
                      />
                      <Token
                        name="--mtsneutralneutral-03"
                        value="#bdbdbd / dark:#64748b"
                        preview={
                          <div
                            className="w-5 h-5 rounded-md flex-shrink-0"
                            style={{ background: "#bdbdbd" }}
                          />
                        }
                      />
                      <Token
                        name="--primaryprimary-700-default"
                        value="#4338ca"
                        preview={
                          <div
                            className="w-5 h-5 rounded-md flex-shrink-0"
                            style={{ background: "#4338ca" }}
                          />
                        }
                      />
                      <Token
                        name="--secondarygreengreen-800"
                        value="#16a34a"
                        preview={
                          <div
                            className="w-5 h-5 rounded-md flex-shrink-0"
                            style={{ background: "#16a34a" }}
                          />
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>
            </Section>

            {/* ── TYPOGRAPHY ──────────────────────────── */}
            <Section
              id="typography"
              title="ຕົວໜັງສື (Typography)"
              icon={TypeIcon}
            >
              <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-6 shadow-none space-y-5">
                <div className="pb-4 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                  <p className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider mb-1">
                    Font Stack
                  </p>
                  <p className="text-sm font-mono text-[#4f46e5]">
                    'Noto Sans Lao', 'Inter', sans-serif
                  </p>
                  <p className="text-[12px] text-[#6b7280] dark:text-[#8892b0] mt-1">
                    Lao script: Noto Sans Lao · Latin: Inter · Fallback:
                    Helvetica
                  </p>
                </div>
                {[
                  {
                    label: "H1 — Page Title",
                    size: "text-[24px]",
                    weight: "font-bold",
                    sample: "ລາຍຊື່ໃບອະນຸຍາດ / License List",
                  },
                  {
                    label: "H2 — Section Title",
                    size: "text-[20px]",
                    weight: "font-bold",
                    sample: "ຂໍ້ມູນທົ່ວໄປ / General Info",
                  },
                  {
                    label: "H3 — Card Title",
                    size: "text-[15px]",
                    weight: "font-bold",
                    sample: "ໃບອະນຸຍາດສຳຫຼວດ / Exploration License",
                  },
                  {
                    label: "Body 1 — Default",
                    size: "text-[14px]",
                    weight: "font-normal",
                    sample:
                      "ລະບົບ MTS ຊ່ວຍຕິດຕາມການຂຸດຄົ້ນ ແລະ ຂົນສົ່ງແຮ່ທາດ ສປປ ລາວ",
                  },
                  {
                    label: "Body 2 — Small",
                    size: "text-[13px]",
                    weight: "font-normal",
                    sample: "ຂໍ້ມູນຄ່າສຳປະທານ, ວັນທີອອກ, ວັນໝົດອາຍຸ",
                  },
                  {
                    label: "Caption — Label",
                    size: "text-[11px]",
                    weight: "font-medium",
                    sample: "ສະຖານະ · ໝວດໝູ່ · ວັນທີ",
                  },
                  {
                    label: "Micro — Table Header",
                    size: "text-[10px]",
                    weight: "font-bold",
                    sample: "ລຳດັບ · ຊື່ · ປະເພດ · ສະຖານະ",
                  },
                  {
                    label: "Mono — ID / Code",
                    size: "text-[12px]",
                    weight: "font-mono",
                    sample: "MTS-2024-0001 · TIN: 3010000123",
                  },
                ].map((t) => (
                  <div key={t.label} className="flex items-baseline gap-4">
                    <div className="w-44 flex-shrink-0">
                      <p className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider">
                        {t.label}
                      </p>
                    </div>
                    <p
                      className={`${t.size} ${t.weight} text-[#1e2235] dark:text-white leading-snug`}
                      style={LAO_FONT}
                    >
                      {t.sample}
                    </p>
                  </div>
                ))}
              </div>
            </Section>

            {/* ── SPACING ─────────────────────────────── */}
            <Section
              id="spacing"
              title="Spacing & Layout"
              icon={LayoutDashboardIcon}
            >
              <div className="space-y-4">
                <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-5 shadow-none">
                  <p className="text-[11px] font-bold text-[#9ca3af] uppercase tracking-wider mb-4">
                    Page Structure
                  </p>
                  <div className="rounded-[16px] border-2 border-dashed border-[#4f46e5]/30 p-4 space-y-3">
                    <div className="bg-[#4f46e5]/10 rounded-xl p-2 text-center">
                      <p className="text-[11px] font-bold text-[#4f46e5]">
                        Navbar · fixed · h-[64px] · top-0 · z-20
                      </p>
                    </div>
                    <div className="flex gap-3">
                      <div className="bg-[#818cf8]/20 rounded-xl p-2 text-center w-36 flex-shrink-0">
                        <p className="text-[11px] font-bold text-[#818cf8]">
                          Sidebar
                          <br />
                          w-[250px]
                          <br />
                          fixed · left-0
                        </p>
                      </div>
                      <div className="flex-1 space-y-2">
                        <div className="bg-[#00b248]/10 rounded-xl p-2">
                          <p className="text-[11px] font-bold text-[#00b248]">
                            Sticky Header · sticky top-[64px] · z-10 ·
                            backdrop-blur-sm · px-4 sm:px-6 · pt-[18px] pb-3
                          </p>
                        </div>
                        <div className="bg-[#f8faff] dark:bg-[#151827] border border-dashed border-[#e2e8f0] dark:border-[#2d3348] rounded-xl p-3">
                          <p className="text-[11px] text-[#6b7280] dark:text-[#8892b0]">
                            Content Area · px-4 sm:px-6 pb-10
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { name: "XS", val: "4px", tw: "p-1" },
                    { name: "SM", val: "8px", tw: "p-2" },
                    { name: "MD", val: "12px", tw: "p-3" },
                    { name: "LG", val: "16px", tw: "p-4" },
                    { name: "XL", val: "24px", tw: "p-6" },
                    { name: "2XL", val: "40px", tw: "p-10" },
                  ].map((s) => (
                    <div
                      key={s.name}
                      className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[16px] p-3 shadow-none text-center"
                    >
                      <div className="flex justify-center mb-2">
                        <div
                          className="bg-[#4f46e5]/10 flex items-center justify-center"
                          style={{
                            width: `${parseInt(s.val) * 2}px`,
                            height: `${parseInt(s.val) * 2}px`,
                            minWidth: "8px",
                            minHeight: "8px",
                            maxWidth: "48px",
                            maxHeight: "48px",
                            borderRadius: "4px",
                          }}
                        >
                          <div
                            className="bg-[#4f46e5] rounded-sm"
                            style={{ width: "4px", height: "4px" }}
                          />
                        </div>
                      </div>
                      <p className="text-[12px] font-bold text-[#1e2235] dark:text-white">
                        {s.name}
                      </p>
                      <p className="text-[10px] text-[#9ca3af] font-mono">
                        {s.val} · {s.tw}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </Section>

            {/* ── RADIUS & BORDER ─────────────────────── */}
            <Section id="radius" title="Radius & Border" icon={BoxIcon}>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {[
                  {
                    name: "Pill",
                    desc: "Badges, tabs, filter buttons",
                    r: "9999px",
                    tw: "rounded-full",
                  },
                  {
                    name: "Large (MTS)",
                    desc: "Cards, containers, table wrappers",
                    r: "20px",
                    tw: "rounded-[20px]",
                  },
                  {
                    name: "Medium",
                    desc: "Inputs, search fields",
                    r: "12px",
                    tw: "rounded-xl",
                  },
                  {
                    name: "Small",
                    desc: "Inner chips, tags",
                    r: "8px",
                    tw: "rounded-lg",
                  },
                  {
                    name: "Extra Small",
                    desc: "Inline labels, dots",
                    r: "4px",
                    tw: "rounded",
                  },
                  {
                    name: "None",
                    desc: "Table cells, dividers",
                    r: "0px",
                    tw: "rounded-none",
                  },
                ].map((r) => (
                  <div
                    key={r.name}
                    className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] p-4 shadow-none"
                  >
                    <div
                      className="h-12 mb-3 border-2 border-[#4f46e5] bg-[#4f46e5]/5"
                      style={{ borderRadius: r.r }}
                    />
                    <p className="text-[12px] font-bold text-[#1e2235] dark:text-white">
                      {r.name}
                    </p>
                    <p className="text-[10px] text-[#6b7280] dark:text-[#8892b0] mt-0.5">
                      {r.desc}
                    </p>
                    <code className="text-[10px] text-[#4f46e5] dark:text-[#818cf8] font-mono mt-1 block">
                      {r.tw}
                    </code>
                  </div>
                ))}
              </div>

              <div className="mt-4 bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] p-5 shadow-none">
                <p className="text-[11px] font-bold text-[#9ca3af] uppercase tracking-wider mb-4">
                  Border Styles
                </p>
                <div className="space-y-3">
                  {[
                    {
                      name: "Default",
                      tw: "border border-[#e2e8f0] dark:border-[#2d3348]",
                      desc: "Cards, inputs, dividers",
                    },
                    {
                      name: "Active / Selected",
                      tw: "border border-[#4f46e5]",
                      desc: "Selected state",
                    },
                    {
                      name: "Accent",
                      tw: "border border-[#4f46e5]/30",
                      desc: "Soft accent borders",
                    },
                    {
                      name: "Danger",
                      tw: "border border-[#ff1744]/30",
                      desc: "Error state",
                    },
                    {
                      name: "Dashed",
                      tw: "border-2 border-dashed border-[#e2e8f0] dark:border-[#2d3348]",
                      desc: "Empty states, drop zones",
                    },
                  ].map((b) => (
                    <div key={b.name} className="flex items-center gap-4">
                      <div
                        className="w-32 h-8 rounded-xl flex-shrink-0"
                        style={{
                          border: "2px solid",
                          borderColor:
                            b.name === "Default"
                              ? "#e2e8f0"
                              : b.name === "Active / Selected"
                                ? "#4f46e5"
                                : b.name === "Accent"
                                  ? "#4f46e5"
                                  : b.name === "Danger"
                                    ? "#ff1744"
                                    : "#e2e8f0",
                          borderStyle: b.name === "Dashed" ? "dashed" : "solid",
                          opacity: b.name === "Accent" ? 0.4 : 1,
                        }}
                      />
                      <div>
                        <p className="text-[12px] font-semibold text-[#1e2235] dark:text-white">
                          {b.name}
                        </p>
                        <p className="text-[10px] text-[#9ca3af]">{b.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Section>

            {/* ── BUTTONS ─────────────────────────────── */}
            <Section id="buttons" title="ປຸ່ມ (Buttons)" icon={CircleIcon}>
              <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-6 shadow-none space-y-6">
                {[
                  {
                    group: "Primary — ປຸ່ມຫຼັກ",
                    items: [
                      {
                        label: "Primary",
                        cls: "bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-[20px] px-4 h-9 text-[12px] font-semibold",
                      },
                      {
                        label: "Primary SM",
                        cls: "bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-[20px] px-3 h-8 text-[11px] font-semibold",
                      },
                      {
                        label: "Primary LG",
                        cls: "bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-[20px] px-6 h-10 text-[13px] font-semibold",
                      },
                    ],
                  },
                  {
                    group: "Outline — ຂອບ",
                    items: [
                      {
                        label: "Outline",
                        cls: "border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#6b7280] dark:text-[#8892b0] hover:border-[#4f46e5] hover:text-[#4f46e5] rounded-[20px] px-4 h-9 text-[12px] font-semibold",
                      },
                      {
                        label: "Accent",
                        cls: "border border-[#4f46e5]/30 bg-[#4f46e5]/10 dark:bg-[#4f46e5]/20 text-[#4f46e5] dark:text-[#818cf8] rounded-[20px] px-4 h-9 text-[12px] font-semibold",
                      },
                      {
                        label: "Ghost",
                        cls: "bg-transparent text-[#6b7280] hover:bg-[#f8faff] dark:hover:bg-[#1a1d2e] hover:text-[#4f46e5] rounded-[20px] px-4 h-9 text-[12px] font-semibold",
                      },
                    ],
                  },
                  {
                    group: "Semantic — ຄວາມໝາຍ",
                    items: [
                      {
                        label: "Success",
                        cls: "bg-[#00b248]/10 border border-[#00b248]/30 text-[#00b248] rounded-[20px] px-4 h-9 text-[12px] font-semibold",
                      },
                      {
                        label: "Warning",
                        cls: "bg-[#ff9100]/10 border border-[#ff9100]/30 text-[#ff9100] rounded-[20px] px-4 h-9 text-[12px] font-semibold",
                      },
                      {
                        label: "Danger",
                        cls: "bg-[#ff1744]/10 border border-[#ff1744]/30 text-[#ff1744] rounded-[20px] px-4 h-9 text-[12px] font-semibold",
                      },
                    ],
                  },
                  {
                    group: "With Icons — ໃສ່ Icon",
                    items: [
                      {
                        label: (
                          <>
                            <PlusIcon size={13} /> ເພີ່ມໃໝ່
                          </>
                        ),
                        cls: "bg-[#4f46e5] hover:bg-[#4338ca] text-white rounded-[20px] px-4 h-9 text-[12px] font-semibold flex items-center gap-1.5",
                      },
                      {
                        label: (
                          <>
                            <SearchIcon size={13} /> ຄົ້ນຫາ
                          </>
                        ),
                        cls: "border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#6b7280] hover:text-[#4f46e5] rounded-[20px] px-4 h-9 text-[12px] font-semibold flex items-center gap-1.5",
                      },
                      {
                        label: (
                          <>
                            <DownloadIcon size={13} /> ດາວໂຫຼດ
                          </>
                        ),
                        cls: "border border-[#4f46e5]/30 bg-[#4f46e5]/10 text-[#4f46e5] dark:text-[#818cf8] rounded-[20px] px-4 h-9 text-[12px] font-semibold flex items-center gap-1.5",
                      },
                      {
                        label: (
                          <>
                            <RefreshCwIcon size={13} />
                          </>
                        ),
                        cls: "border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#6b7280] rounded-xl w-9 h-9 flex items-center justify-center",
                      },
                    ],
                  },
                ].map((group) => (
                  <div key={group.group}>
                    <p className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider mb-3">
                      {group.group}
                    </p>
                    <div className="flex flex-wrap gap-3 items-center">
                      {group.items.map((btn, i) => (
                        <button
                          key={i}
                          className={`transition-colors ${btn.cls}`}
                          style={LAO_FONT}
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </Section>

            {/* ── BADGES ──────────────────────────────── */}
            <Section
              id="badges"
              title="ສະຖານະ (Status Badges)"
              icon={ShieldCheckIcon}
            >
              <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-6 shadow-none">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <p className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider mb-3">
                      License / Status
                    </p>
                    <div className="space-y-2">
                      {[
                        {
                          label: "Active · ໃຊ້ງານໄດ້",
                          bg: "bg-[#00e676]/10 dark:bg-[#00e676]/10",
                          text: "text-[#00b248] dark:text-[#00e676]",
                          border: "border-[#00e676]/30",
                          icon: <CheckCircle2Icon size={11} />,
                        },
                        {
                          label: "Expiring · ໃກ້ໝົດ",
                          bg: "bg-[#ff9100]/10",
                          text: "text-[#ff9100]",
                          border: "border-[#ff9100]/30",
                          icon: <ClockIcon size={11} />,
                        },
                        {
                          label: "Expired · ໝົດອາຍຸ",
                          bg: "bg-[#ff1744]/10",
                          text: "text-[#ff1744]",
                          border: "border-[#ff1744]/30",
                          icon: <XCircleIcon size={11} />,
                        },
                        {
                          label: "Suspended · ໂຈະ",
                          bg: "bg-[#6b7280]/10",
                          text: "text-[#6b7280]",
                          border: "border-[#6b7280]/30",
                          icon: <AlertTriangleIcon size={11} />,
                        },
                        {
                          label: "Pending · ລໍຖ້າ",
                          bg: "bg-[#2196f3]/10",
                          text: "text-[#2196f3]",
                          border: "border-[#2196f3]/30",
                          icon: <ClockIcon size={11} />,
                        },
                      ].map((b) => (
                        <div key={b.label}>
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${b.bg} ${b.text} ${b.border}`}
                            style={LAO_FONT}
                          >
                            {b.icon} {b.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider mb-3">
                      WIM / Weight
                    </p>
                    <div className="space-y-2">
                      {[
                        {
                          label: "OK · ປົກກະຕິ",
                          cls: "bg-[#00b248]/10 text-[#00b248] border-[#00b248]/30",
                        },
                        {
                          label: "⚠️ ຕ້ອງກວດສອບ · Overweight",
                          cls: "bg-[#ff1744]/10 text-[#ff1744] border-[#ff1744]/30",
                        },
                        {
                          label: "Synced WIM ✓",
                          cls: "bg-[#4f46e5]/10 text-[#4f46e5] border-[#4f46e5]/30",
                        },
                        {
                          label: "No WIM Data",
                          cls: "bg-[#9ca3af]/10 text-[#9ca3af] border-[#9ca3af]/30",
                        },
                      ].map((b) => (
                        <div key={b.label}>
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${b.cls}`}
                            style={LAO_FONT}
                          >
                            {b.label}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider mt-5 mb-3">
                      Type Tags
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {["ທອງ", "ທອງແດງ", "ຜ·ເຫລັກ", "ຊ·ຊ·ສ", "ກອງ", "ທາດ"].map(
                        (m) => (
                          <span
                            key={m}
                            className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#f1f0ff] dark:bg-[#312e5f] text-[#4f46e5] dark:text-[#818cf8] border border-[#4f46e5]/20"
                            style={LAO_FONT}
                          >
                            {m}
                          </span>
                        ),
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </Section>

            {/* ── CARDS & KPIs ────────────────────────── */}
            <Section
              id="cards"
              title="Cards & KPI Components"
              icon={BarChart3Icon}
            >
              <div className="space-y-4">
                <p className="text-[11px] font-bold text-[#9ca3af] uppercase tracking-wider">
                  KPI Card Variants
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    {
                      icon: GemIcon,
                      label: "ໃບອະນຸຍາດ",
                      value: "142",
                      sub: "Active licenses",
                      color: "#4f46e5",
                      trend: "+12%",
                      up: true,
                    },
                    {
                      icon: TruckIcon,
                      label: "ລົດຂົນສົ່ງ",
                      value: "38",
                      sub: "Today trips",
                      color: "#00b248",
                      trend: "+5",
                      up: true,
                    },
                    {
                      icon: WalletIcon,
                      label: "E-Wallet",
                      value: "₭ 2.4B",
                      sub: "Total balance",
                      color: "#f59e0b",
                      trend: "-3%",
                      up: false,
                    },
                    {
                      icon: AlertTriangleIcon,
                      label: "ເກີນນ້ຳໜັກ",
                      value: "7",
                      sub: "Overweight today",
                      color: "#ff1744",
                      trend: "+2",
                      up: false,
                    },
                  ].map((kpi) => (
                    <div
                      key={kpi.label}
                      className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] p-4 shadow-none"
                    >
                      <div className="flex items-center justify-between mb-3">
                        <div
                          className="w-8 h-8 rounded-xl flex items-center justify-center"
                          style={{ background: `${kpi.color}18` }}
                        >
                          <kpi.icon size={15} style={{ color: kpi.color }} />
                        </div>
                        <span
                          className={`text-[10px] font-bold flex items-center gap-0.5 ${kpi.up ? "text-[#00b248]" : "text-[#ff1744]"}`}
                        >
                          {kpi.up ? (
                            <TrendingUpIcon size={10} />
                          ) : (
                            <TrendingDownIcon size={10} />
                          )}{" "}
                          {kpi.trend}
                        </span>
                      </div>
                      <p
                        className="text-[20px] font-bold text-[#1e2235] dark:text-white"
                        style={LAO_FONT}
                      >
                        {kpi.value}
                      </p>
                      <p
                        className="text-[11px] font-medium text-[#1e2235] dark:text-[#e2e8f0] mt-0.5"
                        style={LAO_FONT}
                      >
                        {kpi.label}
                      </p>
                      <p className="text-[10px] text-[#9ca3af] mt-0.5">
                        {kpi.sub}
                      </p>
                    </div>
                  ))}
                </div>

                <p className="text-[11px] font-bold text-[#9ca3af] uppercase tracking-wider mt-4">
                  Clickable Filter Cards
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    {
                      label: "ທັງໝົດ",
                      value: "142",
                      filter: "all",
                      active: true,
                    },
                    {
                      label: "ໃຊ້ງານໄດ້",
                      value: "98",
                      filter: "active",
                      active: false,
                    },
                    {
                      label: "ໃກ້ໝົດ",
                      value: "31",
                      filter: "expiring",
                      active: false,
                    },
                    {
                      label: "ໝົດອາຍຸ",
                      value: "13",
                      filter: "expired",
                      active: false,
                    },
                  ].map((c) => (
                    <div
                      key={c.label}
                      className={`rounded-[20px] border p-4 text-left cursor-pointer transition-all ${
                        c.active
                          ? "border-[#4f46e5] bg-[#4f46e5]/5 dark:bg-[#4f46e5]/10"
                          : "border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] hover:border-[#c7d2fe] dark:border-[#312e5f] dark:hover:border-[#4f46e5]/50"
                      }`}
                    >
                      <p
                        className={`text-[22px] font-bold ${c.active ? "text-[#4f46e5] dark:text-[#818cf8]" : "text-[#1e2235] dark:text-white"}`}
                        style={LAO_FONT}
                      >
                        {c.value}
                      </p>
                      <p
                        className="text-[11px] text-[#6b7280] dark:text-[#8892b0] mt-1"
                        style={LAO_FONT}
                      >
                        {c.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </Section>

            {/* ── INPUTS ──────────────────────────────── */}
            <Section id="inputs" title="Inputs & Search" icon={SearchIcon}>
              <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-6 shadow-none space-y-5">
                <div>
                  <p className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider mb-2">
                    Search Field
                  </p>
                  <div className="relative max-w-xs">
                    <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 size-3.5 text-[#9ca3af]" />
                    <input
                      readOnly
                      placeholder="ຄົ້ນຫາ... (Search)"
                      className="w-full h-9 pl-9 pr-3 text-sm rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#1e2235] dark:text-white placeholder:text-[#9ca3af] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
                      style={LAO_FONT}
                    />
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider mb-2">
                    Standard Input
                  </p>
                  <input
                    readOnly
                    placeholder="ປ້ອນຂໍ້ມູນ..."
                    className="w-full max-w-xs h-9 px-3 text-sm rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#131627] text-[#1e2235] dark:text-white placeholder:text-[#9ca3af] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30"
                    style={LAO_FONT}
                  />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider mb-2">
                    Filter Dropdown Pill
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {["ທັງໝົດ", "ໃຊ້ງານ", "ໃກ້ໝົດ", "ໝົດອາຍຸ"].map((f, i) => (
                      <button
                        key={f}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${i === 0 ? "bg-[#eef2ff] dark:bg-[#1e1b4b] text-[#4f46e5] border-[#c7d2fe] dark:border-[#4f46e5]/50" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#6b7280] hover:text-[#4f46e5] hover:border-[#c7d2fe] dark:border-[#312e5f]"}`}
                        style={LAO_FONT}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider mb-2">
                    Filter Bar Pattern
                  </p>
                  <div className="flex items-center gap-2 flex-wrap p-3 bg-[#f8faff] dark:bg-[#131627] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348]">
                    <FilterIcon className="w-3 h-3 text-[#9ca3af] flex-shrink-0" />
                    <div className="flex items-center gap-1.5 flex-wrap flex-1">
                      {["ທັງໝົດ", "ໃຊ້ງານ", "ໃກ້ໝົດ"].map((f, i) => (
                        <button
                          key={f}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${i === 0 ? "bg-[#eef2ff] text-[#4f46e5] border-[#c7d2fe] dark:border-[#312e5f]" : "bg-white dark:bg-[#1a1d2e] border-[#e2e8f0] dark:border-[#2d3348] text-[#6b7280]"}`}
                          style={LAO_FONT}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                    <span className="text-[11px] text-[#9ca3af] ml-auto">
                      142 ລາຍການ
                    </span>
                  </div>
                </div>
              </div>
            </Section>

            {/* ── TABLE ───────────────────────────────── */}
            <Section
              id="tables"
              title="ຕາຕະລາງ (Table Pattern)"
              icon={TableIcon}
            >
              <div className="bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] overflow-hidden shadow-none">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8fafc] dark:bg-[#151827]">
                      {["#", "ຊື່ບໍລິສັດ", "ໝວດ", "ວັນໝົດ", "ສະຖານະ", ""].map(
                        (h) => (
                          <th
                            key={h}
                            className="px-4 py-3 text-left text-[10px] font-bold text-[#6b7280] dark:text-[#8892b0] uppercase tracking-wider whitespace-nowrap"
                          >
                            {h}
                          </th>
                        ),
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      {
                        no: "001",
                        name: "ບໍລິສັດ ທອງ ລາວ",
                        type: "ສຳຫຼວດ",
                        expiry: "31/12/2025",
                        status: "active",
                      },
                      {
                        no: "002",
                        name: "ລາວ ມາຍນິ່ງ Co.",
                        type: "ຂຸດຄົ້ນ",
                        expiry: "15/03/2024",
                        status: "expiring",
                      },
                      {
                        no: "003",
                        name: "Sino-Lao Mining",
                        type: "ຂົນສົ່ງ",
                        expiry: "01/01/2023",
                        status: "expired",
                      },
                    ].map((row) => (
                      <tr
                        key={row.no}
                        className="border-b border-[#e2e8f0] dark:border-[#2d3348] hover:bg-[#f8faff] dark:hover:bg-[#1e2235]/50 transition-colors"
                      >
                        <td className="px-4 py-3 text-[11px] text-[#9ca3af] font-mono">
                          {row.no}
                        </td>
                        <td
                          className="px-4 py-3 text-[13px] font-semibold text-[#1e2235] dark:text-white"
                          style={LAO_FONT}
                        >
                          {row.name}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className="px-2.5 py-1 rounded-full text-[10px] font-semibold bg-[#f1f0ff] dark:bg-[#312e5f] text-[#4f46e5] dark:text-[#818cf8]"
                            style={LAO_FONT}
                          >
                            {row.type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[12px] text-[#6b7280] dark:text-[#8892b0] font-mono">
                          {row.expiry}
                        </td>
                        <td className="px-4 py-3">
                          {row.status === "active" && (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#00e676]/10 text-[#00b248] border border-[#00e676]/30"
                              style={LAO_FONT}
                            >
                              <CheckCircle2Icon size={10} /> ໃຊ້ງານ
                            </span>
                          )}
                          {row.status === "expiring" && (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ff9100]/10 text-[#ff9100] border border-[#ff9100]/30"
                              style={LAO_FONT}
                            >
                              <ClockIcon size={10} /> ໃກ້ໝົດ
                            </span>
                          )}
                          {row.status === "expired" && (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#ff1744]/10 text-[#ff1744] border border-[#ff1744]/30"
                              style={LAO_FONT}
                            >
                              <XCircleIcon size={10} /> ໝົດ
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <button className="w-7 h-7 rounded-lg border border-[#e2e8f0] dark:border-[#2d3348] hover:border-[#4f46e5] hover:text-[#4f46e5] flex items-center justify-center text-[#9ca3af] transition-colors">
                            <ChevronRightIcon size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>

            {/* ── ICONS ───────────────────────────────── */}
            <Section id="icons" title="Icons (Lucide)" icon={SparklesIcon}>
              <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] p-5 shadow-none">
                <p className="text-[11px] font-bold text-[#9ca3af] uppercase tracking-wider mb-4">
                  Standard Icon Library — Lucide React
                </p>
                <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-3">
                  {[
                    { icon: GemIcon, name: "Gem" },
                    { icon: TruckIcon, name: "Truck" },
                    { icon: WalletIcon, name: "Wallet" },
                    { icon: BarChart3Icon, name: "BarChart3" },
                    { icon: ShieldCheckIcon, name: "Shield" },
                    { icon: BellIcon, name: "Bell" },
                    { icon: BotIcon, name: "Bot" },
                    { icon: SearchIcon, name: "Search" },
                    { icon: FilterIcon, name: "Filter" },
                    { icon: PlusIcon, name: "Plus" },
                    { icon: DownloadIcon, name: "Download" },
                    { icon: RefreshCwIcon, name: "Refresh" },
                    { icon: CheckCircle2Icon, name: "Check" },
                    { icon: AlertTriangleIcon, name: "Warning" },
                    { icon: XCircleIcon, name: "XCircle" },
                    { icon: ClockIcon, name: "Clock" },
                  ].map((ic) => (
                    <div
                      key={ic.name}
                      className="flex flex-col items-center gap-1.5 p-2 rounded-xl hover:bg-[#f8faff] dark:hover:bg-[#1e2235] transition-colors"
                    >
                      <ic.icon
                        size={20}
                        className="text-[#4f46e5] dark:text-[#818cf8]"
                      />
                      <p className="text-[9px] text-[#9ca3af] font-mono text-center leading-tight">
                        {ic.name}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-3 items-center">
                  <p className="text-[10px] font-bold text-[#9ca3af] uppercase tracking-wider">
                    Sizes:
                  </p>
                  {[12, 14, 16, 18, 20, 24, 28].map((s) => (
                    <div key={s} className="flex items-center gap-1.5">
                      <GemIcon size={s} className="text-[#4f46e5]" />
                      <span className="text-[10px] text-[#9ca3af] font-mono">
                        {s}px
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Section>

            {/* ── PAGE PATTERNS ───────────────────────── */}
            <Section
              id="patterns"
              title="Page Patterns"
              icon={SlidersHorizontalIcon}
            >
              <div className="space-y-4">
                {/* Sticky Header Pattern */}
                <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden shadow-none">
                  <div className="bg-[#f8faff] dark:bg-[#151827] border-b border-[#e2e8f0] dark:border-[#2d3348] px-4 py-2.5 flex items-center justify-between">
                    <p className="text-[11px] font-bold text-[#9ca3af] uppercase tracking-wider">
                      Pattern: Sticky Page Header
                    </p>
                    <code className="text-[10px] font-mono text-[#4f46e5] dark:text-[#818cf8]">
                      sticky top-[64px] z-10 backdrop-blur-sm
                    </code>
                  </div>
                  <div className="p-4">
                    <div className="rounded-[16px] border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden">
                      <div className="bg-[#f8faff]/90 backdrop-blur-sm px-4 pt-4 pb-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
                        <div className="flex items-center justify-between">
                          <div>
                            <h2
                              className="text-[15px] font-bold text-[#1e2235] dark:text-white"
                              style={LAO_FONT}
                            >
                              ຊື່ໜ້າຈໍ
                            </h2>
                            <p
                              className="text-[11px] text-[#6b7280] dark:text-[#8892b0]"
                              style={LAO_FONT}
                            >
                              ຄຳອະທິບາຍສັ້ນ
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button className="h-9 px-3 rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[#6b7280] text-[12px] font-semibold flex items-center gap-1.5">
                              <RefreshCwIcon size={12} /> Sync
                            </button>
                            <button className="h-9 px-4 rounded-[20px] bg-[#4f46e5] text-white text-[12px] font-semibold flex items-center gap-1.5">
                              <PlusIcon size={12} /> ເພີ່ມໃໝ່
                            </button>
                          </div>
                        </div>
                      </div>
                      <div className="p-4 space-y-2">
                        <div className="h-8 bg-[#f8fafc] dark:bg-[#151827] rounded-xl" />
                        <div className="h-8 bg-[#f8fafc] dark:bg-[#151827] rounded-xl" />
                      </div>
                    </div>
                    <div className="mt-3 bg-[#f8faff] dark:bg-[#131627] rounded-xl p-3 font-mono text-[11px]">
                      <p className="text-[#4f46e5] dark:text-[#818cf8]">{`<div className="flex-1 bg-[#f8faff] dark:bg-[#0f111a] pt-[64px] min-h-screen">`}</p>
                      <p className="ml-4 text-[#00b248]">{`<div className="sticky top-[64px] z-10 backdrop-blur-sm bg-[#f8faff]/90 dark:bg-[#0f111a]/90 px-4 sm:px-6 pt-[18px] pb-3 border-b">`}</p>
                      <p className="ml-8 text-[#6b7280]">{`{/* Title + Buttons */}`}</p>
                      <p className="ml-4 text-[#00b248]">{`</div>`}</p>
                      <p className="ml-4 text-[#6b7280]">{`<div className="px-4 sm:px-6 pb-10">`}</p>
                      <p className="ml-8 text-[#6b7280]">{`{/* Content */}`}</p>
                      <p className="ml-4 text-[#6b7280]">{`</div>`}</p>
                      <p className="text-[#4f46e5] dark:text-[#818cf8]">{`</div>`}</p>
                    </div>
                  </div>
                </div>

                {/* Empty State */}
                <div className="bg-white dark:bg-[#1a1d2e] rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] overflow-hidden shadow-none">
                  <div className="bg-[#f8faff] dark:bg-[#151827] border-b border-[#e2e8f0] dark:border-[#2d3348] px-4 py-2.5">
                    <p className="text-[11px] font-bold text-[#9ca3af] uppercase tracking-wider">
                      Pattern: Empty State
                    </p>
                  </div>
                  <div className="p-8 flex flex-col items-center gap-3 text-center">
                    <div className="w-12 h-12 rounded-[20px] bg-[#f1f0ff] dark:bg-[#312e5f] flex items-center justify-center">
                      <GemIcon
                        size={22}
                        className="text-[#4f46e5] dark:text-[#818cf8]"
                      />
                    </div>
                    <div>
                      <p
                        className="text-[14px] font-semibold text-[#1e2235] dark:text-white"
                        style={LAO_FONT}
                      >
                        ບໍ່ພົບຂໍ້ມູນ
                      </p>
                      <p
                        className="text-[12px] text-[#6b7280] dark:text-[#8892b0] mt-1"
                        style={LAO_FONT}
                      >
                        ລອງປ່ຽນ filter ຫຼື ຄົ້ນຫາໃໝ່
                      </p>
                    </div>
                    <button
                      className="h-9 px-4 rounded-[20px] border border-[#e2e8f0] dark:border-[#2d3348] text-[12px] text-[#4f46e5] flex items-center gap-1.5 hover:bg-[#eef2ff] dark:hover:bg-[#312e5f]"
                      style={LAO_FONT}
                    >
                      <RefreshCwIcon size={12} /> Reset Filter
                    </button>
                  </div>
                </div>
              </div>

              {/* Summary Token Sheet */}
              <div className="mt-6 bg-[#1e2235] dark:bg-[#0f111a] rounded-[20px] p-6 text-white shadow-none border border-[#2d3348]">
                <p className="text-[11px] font-bold text-[#8892b0] uppercase tracking-wider mb-4">
                  Quick Reference — MTS Design Tokens
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1 font-mono text-[11px]">
                  {[
                    ["Primary", "#4f46e5 / dark:#818cf8"],
                    ["Background App", "#f8faff / dark:#0f111a"],
                    ["Surface", "#ffffff / dark:#1a1d2e"],
                    ["Table BG", "#f8fafc / dark:#151827"],
                    ["Border", "#e2e8f0 / dark:#2d3348"],
                    ["Text Primary", "#1e2235 / dark:#e2e8f0"],
                    ["Text Secondary", "#6b7280 / dark:#8892b0"],
                    ["Text Muted", "#9ca3af / dark:#64748b"],
                    ["Success", "#00b248 / dark:#00e676"],
                    ["Warning", "#ff9100"],
                    ["Danger", "#ff1744"],
                    ["Card Radius", "rounded-[20px]"],
                    ["Btn Radius", "rounded-[20px]"],
                    ["Shadow", "shadow-none"],
                    ["Font", "'Noto Sans Lao','Inter'"],
                    ["Navbar H", "64px"],
                  ].map(([k, v]) => (
                    <div key={k} className="flex gap-3 py-0.5">
                      <span className="text-[#8892b0] w-32 flex-shrink-0">
                        {k}
                      </span>
                      <span className="text-[#818cf8]">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Section>
          </div>
        </div>
      </div>
    </div>
  );
}
