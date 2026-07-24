import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  FileWarning,
  Wallet,
  ScanLine,
  Route as RouteIcon,
  Layers,
  QrCode,
  Scale,
  FileCheck,
  Video,
  Plane,
  Map as MapIcon,
  BrainCircuit,
  Landmark,
  Building2,
  Smartphone,
  LayoutDashboard,
  Activity,
  ShieldCheck,
  Truck,
  Pickaxe,
  Coins,
  BarChart3,
  Settings,
  KeyRound,
  ScrollText,
  GitPullRequestArrow,
  Gavel,
  Lock,
  ArrowRight,
  ChevronDown,
  Menu,
  Sparkles,
  Phone,
  Mail,
  Clock,
  MapPin,
  Check,
  Loader2,
  Eye,
  EyeOff,
  ArrowUp,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@admin/components/ui/button";
import { Badge } from "@admin/components/ui/badge";
import { Separator } from "@admin/components/ui/separator";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@admin/components/ui/accordion";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@admin/components/ui/sheet";
import { cn } from "@admin/lib/utils";
import { ROLE_LABEL_TO_ID } from "@admin/lib/moduleConfig";
import { useLanguage } from "@admin/lib/useLanguage";
import { LanguageToggle } from "@admin/components/landing/LanguageToggle";
import { ThemeToggle } from "@admin/components/landing/ThemeToggle";
import { GridConstellation } from "@admin/components/landing/GridConstellation";
import { SpotlightCard } from "@admin/components/landing/SpotlightCard";
import { LandingProfileMenu } from "@admin/components/landing/LandingProfileMenu";
import { CompanyProjectsBand } from "@admin/components/landing/CompanyProjectsBand";
import { useLandingAuthUser } from "@admin/components/landing/landingAuth";
import { goToAdminPortal } from "@admin/lib/portalView";
import { logoutAndReturnToWebsite } from "@admin/lib/session";
import {
  NAV_ANCHORS,
  PROBLEM_VALUES,
  FEATURES,
  TECH,
  ROLES,
  MODULES,
  SECURITY_ITEMS,
  FAQS,
  SLOTS,
  tx,
  type Bi,
} from "@admin/components/landing/landingContent";

// ── NEW FLOW — the 5-step end-to-end mineral chain shown in "How it works".
// Each step animates through its sub-tasks (sending/loading style) so the
// visitor can see what actually happens inside every stage.
const FLOW_STEPS: {
  title: { lo: string; en: string };
  items: { lo: string; en: string }[];
}[] = [
  {
    title: {
      lo: "ແຜນໂຄຕ້າປະຈຳປີ ແລະ ແຜນການຈຳໜ່າຍ",
      en: "Annual quota & distribution plan",
    },
    items: [
      { lo: "ອອກແບບ / ແຜນການຈຳໜ່າຍ ປະຈຳປີ", en: "Draft the annual distribution plan" },
      { lo: "ພິຈາລະນາ ແລະ ອອກໃບຮັບຮອງແຜນການຈຳໜ່າຍ", en: "Review & issue the plan certificate" },
    ],
  },
  {
    title: { lo: "ການດຳເນີນການຂຸດຄົ້ນ", en: "Mining operation" },
    items: [{ lo: "ດຳເນີນການຂຸດຄົ້ນ", en: "Carry out extraction" }],
  },
  {
    title: { lo: "ການຂໍໃບອະນຸຍາດເຄື່ອນຍ້າຍ", en: "Movement permit" },
    items: [
      { lo: "ສະເໜີແຈ້ງຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ", en: "Submit the sales declaration" },
      { lo: "ການກວດກາພາກສະໜາມ", en: "Field inspection" },
      { lo: "ອອກໜັງສືແຈ້ງຈຳໜ່າຍຜະລິດຕະພັນແຮ່ທາດ", en: "Issue the sales notice" },
      { lo: "ອອກໃບຄິດໄລ່ຄ່າທຳນຽມ", en: "Issue the fee calculation" },
      { lo: "ອອກໃບແຈ້ງມອບ", en: "Issue the payment order" },
      { lo: "ຈ່າຍຄ່າຊັບພະຍາກອນແຮ່ທາດ", en: "Pay the mineral royalty" },
      { lo: "ອອກໃບຢັ້ງຢືນການມອບຄ່າຊັບພະຍາກອນແຮ່ທາດ", en: "Issue the royalty receipt" },
      { lo: "ອອກໃບຢັ້ງຢືນການເຄື່ອນຍ້າຍແຮ່ທາດ", en: "Issue the movement certificate" },
    ],
  },
  {
    title: {
      lo: "ການກວດສອບກ່ອນອອກຈາກເໝືອງແຮ່ ແລະ ການຕິດຕາມ",
      en: "Pre-departure check & tracking",
    },
    items: [
      { lo: "ການ Load ແຮ່ທາດ", en: "Load the minerals" },
      { lo: "ກວດສອບສິນຄ້າກ່ອນເຄື່ອນຍ້າຍແຮ່ທາດ", en: "Inspect cargo before movement" },
    ],
  },
  {
    title: { lo: "ການຂົນສົ່ງ–ດ່ານພາສີ–ສົ່ງອອກ", en: "Transport – customs – export" },
    items: [
      { lo: "ດຳເນີນການສົ່ງສິນຄ້າ", en: "Dispatch the shipment" },
      { lo: "MOF Weight Scale", en: "MOF weight scale" },
      { lo: "ຊຳລະພາສີທີ່ຕິດພັນກັບການສົ່ງອອກ", en: "Pay export-related duties" },
      { lo: "ກວດສອບສິນຄ້າຕົວຈິງກ່ອນສົ່ງອອກ", en: "Physical inspection before export" },
      { lo: "ດ່ານສົ່ງອອກ", en: "Export gate" },
    ],
  },
];

// Hero "mts · dashboard" gallery — cycles through mining-operation shots.
const HERO_GALLERY: { src: string; label: Bi }[] = [
  {
    src: "/landing/dashboard-mining.png",
    label: { lo: "ຕິດຕາມການຂຸດຄົ້ນ ແລະ ຂົນສົ່ງແຮ່ທາດ", en: "Mine & haul tracking" },
  },
  {
    src: "/landing/gallery-1.jpg",
    label: { lo: "ຕິດຕາມການຜະລິດແບບ Real-time", en: "Real-time production metrics" },
  },
  {
    src: "/landing/gallery-2.jpg",
    label: { lo: "ສຳຫຼວດທໍລະນີສາດດ້ວຍ AI", en: "AI geological survey" },
  },
  {
    src: "/landing/gallery-3.webp",
    label: { lo: "ການດຳເນີນງານໜ້າບໍ່", en: "Open-pit operations" },
  },
  {
    src: "/landing/gallery-4.jpg",
    label: { lo: "ຕິດຕາມກອງຍານພາຫະນະອັດສະລິຍະ", en: "Smart fleet tracking" },
  },
];

const ICONS: Record<string, LucideIcon> = {
  AlertTriangle, FileWarning, Wallet, ScanLine,
  Route: RouteIcon, Layers, QrCode, Scale, FileCheck,
  Video, Plane, Map: MapIcon, BrainCircuit,
  Landmark, Building2, Smartphone,
  LayoutDashboard, Activity, ShieldCheck, Truck, Pickaxe, Coins, BarChart3, Settings,
  KeyRound, ScrollText, GitPullRequestArrow, Gavel,
};

const GRAD = "bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400 bg-clip-text text-transparent";

function Icon({ name, className }: { name: string; className?: string }) {
  const C = ICONS[name] ?? LayoutDashboard;
  return <C className={className} aria-hidden />;
}

// Gradient-tinted icon tile shared by cards.
function IconTile({ name, className }: { name: string; className?: string }) {
  return (
    <div className="grid size-12 place-items-center rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 ring-1 ring-primary/20">
      <Icon name={name} className={cn("size-6 text-primary", className)} />
    </div>
  );
}

// Faint tech grid used behind dark sections.
function GridPattern() {
  // Tiny diamond sitting on every grid-line intersection. The SVG tile is the
  // same 44px as the grid; shifting it by half a cell (22px) puts the diamond
  // exactly where the lines cross.
  const diamond = encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='44' height='44'><path d='M22 17.5 L26.5 22 L22 26.5 L17.5 22 Z' fill='rgba(167,139,250,0.4)'/></svg>`,
  );
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-[0.35]"
      style={{
        backgroundImage: `url("data:image/svg+xml,${diamond}"), linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)`,
        backgroundSize: "44px 44px, 44px 44px, 44px 44px",
        backgroundPosition: "22px 22px, 0 0, 0 0",
        maskImage: "radial-gradient(ellipse 80% 60% at 50% 30%, black 40%, transparent 100%)",
        WebkitMaskImage: "radial-gradient(ellipse 80% 60% at 50% 30%, black 40%, transparent 100%)",
      }}
    />
  );
}

function Orb({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute rounded-full blur-3xl", className)}
    />
  );
}

// Amber "awaiting official content" marker used by every locked SLOT.
function PendingBadge({ label }: { label: string }) {
  return (
    <Badge variant="outline" className="border-amber-400/60 text-amber-500">
      ⧗ {label}
    </Badge>
  );
}

function Section({
  id,
  className = "",
  children,
}: {
  id?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      id={id}
      className={"scroll-mt-16 " + className}
      initial={reduce ? false : { opacity: 0, y: 20 }}
      whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5, ease: "easeOut" }}
    >
      {children}
    </motion.section>
  );
}

// Staggered "pop up" reveal for individual cards inside a grid — each card
// fades + slides up into place as it crosses into the viewport, offset by a
// small delay per index so a row cascades in rather than appearing at once.
function Reveal({
  children,
  index = 0,
  className = "",
  as = "div",
}: {
  children: React.ReactNode;
  index?: number;
  className?: string;
  as?: "div" | "li";
}) {
  const reduce = useReducedMotion();
  const MotionTag = as === "li" ? motion.li : motion.div;
  return (
    <MotionTag
      className={className}
      initial={reduce ? false : { opacity: 0, y: 28, scale: 0.96 }}
      whileInView={reduce ? undefined : { opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{
        duration: 0.45,
        ease: [0.22, 1, 0.36, 1],
        delay: Math.min(index, 8) * 0.08,
      }}
    >
      {children}
    </MotionTag>
  );
}

function Kicker({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-center gap-2">
      <span className="h-px w-6 bg-gradient-to-r from-transparent to-primary" />
      <span className="font-mono text-xs uppercase tracking-[0.2em] text-primary">
        {children}
      </span>
      <span className="h-px w-6 bg-gradient-to-l from-transparent to-primary" />
    </div>
  );
}

function SectionHeading({
  kicker,
  children,
}: {
  kicker?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="text-center">
      {kicker && <Kicker>{kicker}</Kicker>}
      <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-tight tracking-tight">
        {children}
      </h2>
    </div>
  );
}

export function LandingPage() {
  const { lo } = useLanguage();
  const t = (b: Bi) => tx(b, lo);

  // The landing is reachable in two states: as the public marketing page, and
  // as the "website view" of a signed-in session (reached from the admin
  // topbar's ໄປທີ່ໜ້າເວັບໄຊ໌). In the second case the header shows the profile
  // menu instead of Sign in, and the company's own projects surface below the
  // hero — the session and its company scope are still intact.
  const authUser = useLandingAuthUser();

  const [scrolled, setScrolled] = useState(false);
  const [showTop, setShowTop] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  // Dashboard-mock photo gallery — auto-advances through the mining shots;
  // clicking a dot jumps to that slide (and the timer keeps rolling).
  const [slide, setSlide] = useState(0);
  useEffect(() => {
    const id = setInterval(
      () => setSlide((v) => (v + 1) % HERO_GALLERY.length),
      4500,
    );
    return () => clearInterval(id);
  }, []);
  const [mobileNav, setMobileNav] = useState(false);
  // Scrollspy — which section the viewport is currently inside; drives the
  // animated active underline in the desktop nav ("hero" = ໜ້າຫຼັກ).
  const [activeAnchor, setActiveAnchor] = useState("hero");
  // Inline sign-in: swaps the marketing body for the login card (header +
  // footer stay), so no full page load is needed. Auto-opens when the
  // middleware bounced an unauthenticated deep link here (?returnUrl=...).
  const [loginOpen, setLoginOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    return new URLSearchParams(window.location.search).has("returnUrl");
  });

  // System name (Lao + English) from admin System Settings
  // (GET /api/system-config/system_settings — public read).
  const [sysName, setSysName] = useState({
    lo: "ລະບົບຕິດຕາມແຮ່ທາດ",
    en: "Mineral Tracking System",
  });
  const [sysAddress, setSysAddress] = useState({
    lo: "ຖະໜົນລ້ານຊ້າງ, ນະຄອນຫຼວງວຽງຈັນ",
    en: "Lane Xang Avenue, Vientiane Capital, Lao PDR",
  });
  const [sysLogo, setSysLogo] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/system-config/system_settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d) return;
        setSysName((prev) => ({
          lo: String(d.systemNameLo || "").trim() || prev.lo,
          en: String(d.systemNameEn || "").trim() || prev.en,
        }));
        setSysAddress((prev) => ({
          lo: String(d.addressLo || "").trim() || prev.lo,
          en: String(d.addressEn || "").trim() || prev.en,
        }));
        const b64 = String(d.logoBase64 || "");
        if (b64.startsWith("data:image/")) setSysLogo(b64);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
      setShowTop(window.scrollY > 480);
      // Read-progress for the 1px primary line under the header: 0% at the
      // top of the page, exactly 100% when scrolled to the bottom.
      const max =
        document.documentElement.scrollHeight - window.innerHeight;
      setScrollProgress(
        max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0,
      );
      // Scrollspy: the active section is the LAST one whose top edge has
      // passed under the fixed header (~130px tall incl. contact strip).
      const probe = window.scrollY + 140;
      let current = "hero";
      for (const id of ["hero", ...NAV_ANCHORS.map((a) => a.id)]) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= probe) current = id;
      }
      setActiveAnchor(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Overscroll (rubber-band) shows the document canvas color — paint it the
  // banner navy while the landing is mounted so bouncing past the top never
  // flashes a white strip above the hero.
  useEffect(() => {
    const html = document.documentElement;
    const prev = html.style.backgroundColor;
    html.style.backgroundColor = "#0a0a1f";
    return () => {
      html.style.backgroundColor = prev;
    };
  }, []);

  // ── NEW FLOW stepper: auto-runs through the 5 stages; the active stage
  // "loads" its sub-tasks one by one (progress 0–100 per stage), then the
  // packet moves on to the next stage. Clicking a stage jumps to it.
  const [flowActive, setFlowActive] = useState(0);
  const [flowProgress, setFlowProgress] = useState(0);
  useEffect(() => {
    const durMs = 1800 + FLOW_STEPS[flowActive].items.length * 650;
    const inc = 100 / (durMs / 50);
    const iv = setInterval(() => {
      setFlowProgress((p) => {
        if (p + inc >= 100) {
          setFlowActive((a) => (a + 1) % FLOW_STEPS.length);
          return 0;
        }
        return p + inc;
      });
    }, 50);
    return () => clearInterval(iv);
  }, [flowActive]);
  const selectFlowStep = (i: number) => {
    setFlowActive(i);
    setFlowProgress(0);
  };

  // "Sign in" goes straight to the portal login page (no chooser modal).
  const openChooser = () => {
    setMobileNav(false);
    setLoginOpen(true);
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  };

  const scrollTo = (id: string) => {
    setMobileNav(false);
    if (loginOpen) {
      // Leave the inline login first, then jump after the sections remount.
      setLoginOpen(false);
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      }, 50);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-[#eef0f9] text-foreground dark:bg-background">
      <a
        href="#hero"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        {t({ lo: "ຂ້າມໄປເນື້ອຫາ", en: "Skip to content" })}
      </a>

      {/* 0. Header ---------------------------------------------------------- */}
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-40 transition-shadow duration-300",
          scrolled && "shadow-lg shadow-indigo-950/15",
        )}
      >
        {/* top contact strip — transparent over the hero; scrolled it becomes
            the indigo tab above the white menu row. No divider lines. */}
        <div
          className={cn(
            "text-xs transition-colors duration-300",
            scrolled
              ? "bg-gradient-to-r from-indigo-500 to-violet-600 text-white"
              : "text-white/70",
          )}
        >
          <div className="mx-auto flex h-9 max-w-7xl items-center justify-end gap-4 px-6 sm:gap-6">
            <a
              href="tel:+85621412001"
              className="flex items-center gap-1.5 transition-opacity hover:opacity-70"
            >
              <Phone className="size-3.5" aria-hidden />
              (856) 21 412 001
            </a>
            <a
              href="mailto:info@mts.com"
              className="flex items-center gap-1.5 transition-opacity hover:opacity-70"
            >
              <Mail className="size-3.5" aria-hidden />
              info@mts.com
            </a>
            <span className="hidden items-center gap-1.5 md:flex">
              <Clock className="size-3.5" aria-hidden />
              {t({ lo: "ຈັນ–ສຸກ 08:30–17:00", en: "Mon–Fri 08:30–17:00" })}
            </span>
          </div>
        </div>

        <div
          className={cn(
            "transition-colors duration-300",
            scrolled ? "bg-white/95 backdrop-blur-xl dark:bg-[#12142e]/95" : "bg-transparent",
          )}
        >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <a
            href="#hero"
            className={cn(
              "flex items-center gap-2 font-bold tracking-tight",
              scrolled ? "text-slate-900 dark:text-white" : "text-white",
            )}
          >
            <img
              src={sysLogo || "/mts-logo.png"}
              alt="MTS"
              className="size-9 rounded-lg bg-white object-contain p-0.5 shadow-lg shadow-primary/30"
            />
            <span className="flex flex-col leading-tight">
              <span className="text-sm font-bold">{sysName.lo}</span>
              <span
                className={cn(
                  "text-[11px] font-medium",
                  scrolled ? "text-slate-500 dark:text-white/60" : "text-white/60",
                )}
              >
                {sysName.en}
              </span>
            </span>
          </a>

          <nav
            aria-label={t({ lo: "ເມນູຫຼັກ", en: "Primary" })}
            className="hidden items-center gap-1 md:flex"
          >
            {[
              { id: "hero", label: { lo: "ໜ້າຫຼັກ", en: "Home" } },
              ...NAV_ANCHORS,
            ].map((a) => {
              const active = !loginOpen && activeAnchor === a.id;
              return (
                <div key={a.id} className="relative">
                  {/* active pill — one shared background that slides
                      between buttons via framer-motion layout animation */}
                  {active && (
                    <motion.span
                      layoutId="nav-active-pill"
                      className={cn(
                        "absolute inset-0 rounded-md",
                        scrolled
                          ? "bg-indigo-50 dark:bg-white/15"
                          : "bg-white/15",
                      )}
                      transition={{ type: "spring", stiffness: 500, damping: 40 }}
                    />
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => scrollTo(a.id)}
                    data-testid={`nav-anchor-${a.id}`}
                    className={cn(
                      "relative z-10 hover:bg-transparent",
                      scrolled
                        ? "text-slate-600 hover:text-indigo-600 dark:text-white/80 dark:hover:text-white"
                        : "text-white/80 hover:text-white",
                      active &&
                        (scrolled
                          ? "font-semibold text-indigo-600 dark:text-white"
                          : "font-semibold text-white"),
                    )}
                  >
                    {t(a.label)}
                  </Button>
                </div>
              );
            })}
          </nav>

          <div className="flex items-center gap-1">
            <LanguageToggle
              className={cn(
                "hidden sm:inline-flex",
                scrolled
                  ? "text-slate-600 hover:bg-slate-100 hover:text-indigo-600 dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white"
                  : "text-white/80 hover:bg-white/10 hover:text-white",
              )}
            />
            <ThemeToggle
              className={cn(
                scrolled
                  ? "text-slate-600 hover:bg-slate-100 hover:text-indigo-600 dark:text-white/80 dark:hover:bg-white/10 dark:hover:text-white"
                  : "text-white/80 hover:bg-white/10 hover:text-white",
              )}
            />
            {/* Signed in → the profile menu (which offers ໄປທີ່ໜ້າຈັດການລະບົບ,
                the return half of the admin topbar's ໄປທີ່ໜ້າເວັບໄຊ໌).
                Signed out → the usual sign-in button. */}
            {authUser ? (
              <div className="hidden md:block">
                <LandingProfileMenu user={authUser} scrolled={scrolled} />
              </div>
            ) : (
              <Button
                className="ml-1 hidden bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-lg shadow-primary/30 hover:opacity-90 md:inline-flex"
                onClick={() => openChooser()}
              >
                {t({ lo: "ເຂົ້າສູ່ລະບົບ", en: "Sign in" })}
              </Button>
            )}

            <Sheet open={mobileNav} onOpenChange={setMobileNav}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn(
                    "md:hidden",
                    scrolled
                      ? "text-slate-600 hover:bg-slate-100 dark:text-white dark:hover:bg-white/10"
                      : "text-white hover:bg-white/10",
                  )}
                  aria-label={t({ lo: "ເປີດເມນູ", en: "Open menu" })}
                >
                  <Menu aria-hidden />
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="w-72">
                <SheetHeader>
                  <SheetTitle>MTS</SheetTitle>
                </SheetHeader>
                <div className="mt-4 flex flex-col gap-1">
                  {NAV_ANCHORS.map((a) => (
                    <Button
                      key={a.id}
                      variant="ghost"
                      className="justify-start"
                      onClick={() => scrollTo(a.id)}
                    >
                      {t(a.label)}
                    </Button>
                  ))}
                  <Separator className="my-2" />
                  <LanguageToggle className="justify-start" />
                  {authUser ? (
                    <>
                      <Button
                        onClick={() => {
                          setMobileNav(false);
                          goToAdminPortal();
                        }}
                        data-testid="landing-mobile-go-to-admin"
                      >
                        {t({
                          lo: "ໄປທີ່ໜ້າຈັດການລະບົບ",
                          en: "Go to Admin Portal",
                        })}
                      </Button>
                      <Button
                        variant="outline"
                        className="border-[#fecaca] text-[#dc2626] hover:bg-[#fef2f2]"
                        onClick={() => {
                          setMobileNav(false);
                          void logoutAndReturnToWebsite();
                        }}
                        data-testid="landing-mobile-logout"
                      >
                        {t({ lo: "ອອກຈາກລະບົບ", en: "Log out" })}
                      </Button>
                    </>
                  ) : (
                    <Button onClick={() => { setMobileNav(false); openChooser(); }}>
                      {t({ lo: "ເຂົ້າສູ່ລະບົບ", en: "Sign in" })}
                    </Button>
                  )}
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
        </div>
        {/* 2px read-progress line on the BOTTOM edge of the header — the
            site's primary gradient, eased so it glides smoothly behind the
            actual scroll position rather than snapping: 0% at the top of
            the page, exactly 100% at the bottom. */}
        <div className="h-[2px] w-full bg-transparent" aria-hidden>
          <div
            className="h-[2px] rounded-r-full bg-gradient-to-r from-indigo-500 via-violet-500 to-sky-400 transition-[width] duration-500 ease-[cubic-bezier(0.22,0.61,0.36,1)] will-change-[width]"
            style={{ width: `${scrollProgress}%` }}
            data-testid="scroll-progress-line"
          />
        </div>
      </header>

      {loginOpen ? (
        <InlineLogin t={t} logo={sysLogo || "/mts-logo.png"} />
      ) : (
        <>
      {/* 1. Hero banner ----------------------------------------------------- */}
      <section
        id="hero"
        className="relative flex min-h-svh items-center overflow-hidden bg-[#0a0a1f] pb-24 pt-36 text-white"
      >
        {/* layered background — mine photo sits UNDER the hover canvas */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#0a0a1f] via-[#141235] to-[#1e1b4b]" />
        <img
          src="/landing/hero-bg-digital.webp"
          alt=""
          aria-hidden
          className="absolute inset-0 h-full w-full object-cover object-center opacity-[0.55]"
          style={{ filter: "brightness(0.55) saturate(1.1) contrast(1.05)" }}
        />
        {/* dark indigo wash so the headline stays readable */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#0a0a1f]/80 via-[#141235]/55 to-[#1e1b4b]/75" />
        {/* slow-moving golden shimmer — two radial glows drift across the
            image on independent timers, echoing the amber data-towers in the
            background photo */}
        <div className="hero-gold-a pointer-events-none absolute inset-0" aria-hidden />
        <div className="hero-gold-b pointer-events-none absolute inset-0" aria-hidden />
        <Orb className="orb-float-a left-[-10%] top-[-10%] size-[420px] bg-indigo-600/30" />
        <Orb className="orb-float-b right-[-8%] top-[10%] size-[380px] bg-violet-600/25" />
        <Orb className="orb-float-c bottom-[-20%] left-[30%] size-[420px] bg-sky-500/15" />
        {/* ONE grid layer only: no full-surface pattern — the canvas draws a
            localized "connection grid" (lines + diamonds) around the cursor,
            so the grid appears exactly where the mouse hovers. */}
        <GridConstellation
          ambient={false}
          className="absolute inset-0 h-full w-full"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-sm backdrop-blur">
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex size-2 rounded-full bg-emerald-400" />
              </span>
              {t({ lo: "ລະບົບທາງການຂອງພາກລັດ", en: "Official government platform" })}
            </div>

            <h1 className="text-[clamp(2.5rem,5.5vw,4rem)] font-bold leading-[1.05] tracking-tight">
              {t({ lo: "ລະບົບຕິດຕາມ", en: "Mineral" })}{" "}
              <span className={GRAD}>
                {t({ lo: "ແຮ່ທາດ", en: "tracking system" })}
              </span>
              {/* sub-line — smaller, sits under the main title */}
              <span className="mt-3 block text-[clamp(1.25rem,2.4vw,1.75rem)] font-semibold text-white/80">
                {t({
                  lo: "ຕັ້ງແຕ່ຂຸດຄົ້ນ ຈົນ ສົ່ງອອກ",
                  en: "from mine to export",
                })}
              </span>
            </h1>

            <p className="mt-6 max-w-xl text-lg text-white/70">
              {t({
                lo: "ຄຸ້ມຄອງ ໂຄຕາ, ການຜະລິດ, ການຂົນສົ່ງ ແລະ ລາຍຮັບຂອງລັດ ໄວ້ໃນລະບົບດຽວ — ໂປ່ງໃສ ແລະ ກວດສອບໄດ້ທຸກຂັ້ນຕອນ",
                en: "One system to manage mineral quotas, production, transport and state revenue — transparent and auditable at every step.",
              })}
            </p>

            {/* capability chips (facts, not stats) */}
            <div className="mt-10 flex flex-wrap gap-2 text-xs text-white/60">
              {["QR Manifest", "WIM", "CCTV", "GIS", "AI Analytics"].map((chip) => (
                <span
                  key={chip}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono backdrop-blur"
                >
                  {chip}
                </span>
              ))}
            </div>
          </div>

          {/* glass product frame */}
          <div className="relative">
            <div className="absolute -inset-4 rounded-3xl bg-gradient-to-br from-indigo-500/20 to-violet-600/10 blur-2xl" />
            <div className="relative rounded-2xl border border-white/15 bg-white/[0.06] p-3 shadow-2xl backdrop-blur-xl">
              <div className="relative aspect-[4/3] overflow-hidden rounded-xl border border-white/15">
                {/* photo gallery — every slide stays mounted; opacity
                    crossfade with a slow Ken-Burns zoom on the active one */}
                {HERO_GALLERY.map((g, i) => (
                  <img
                    key={g.src}
                    src={g.src}
                    alt={t(g.label)}
                    loading="eager"
                    className={cn(
                      "absolute inset-0 h-full w-full object-cover transition-all duration-[1200ms] ease-in-out",
                      i === slide
                        ? "scale-105 opacity-100"
                        : "scale-100 opacity-0",
                    )}
                  />
                ))}
                {/* soft indigo grade so the photos sit in the dark theme */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a1f]/60 via-transparent to-[#1e1b4b]/20" />
                {/* caption follows the active slide */}
                <div className="absolute right-2 top-2 flex items-center gap-1.5 rounded-full bg-black/45 px-2.5 py-1 text-[11px] text-white/85 backdrop-blur">
                  <Sparkles className="size-3.5 text-amber-300" aria-hidden />
                  {t(HERO_GALLERY[slide].label)}
                </div>
                {/* dot navigation */}
                <div className="absolute inset-x-0 bottom-2 flex items-center justify-center gap-1.5">
                  {HERO_GALLERY.map((g, i) => (
                    <button
                      key={g.src}
                      type="button"
                      onClick={() => setSlide(i)}
                      aria-label={`slide ${i + 1}`}
                      data-testid={`hero-gallery-dot-${i}`}
                      className={cn(
                        "h-1.5 rounded-full transition-all duration-300",
                        i === slide
                          ? "w-5 bg-primary"
                          : "w-1.5 bg-white/40 hover:bg-white/70",
                      )}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* scroll-down cue — bottom-center of the hero, label above a
            bouncing down-arrow, drawing the eye toward the next section. */}
        <button
          type="button"
          onClick={() => scrollTo("how-it-works")}
          data-testid="hero-how-it-works-button"
          className="hero-scroll-cue absolute inset-x-0 bottom-6 z-10 mx-auto flex w-fit flex-col items-center gap-1 text-white/75 transition-colors hover:text-white"
        >
          <span className="text-sm font-medium">
            {t({ lo: "ເບິ່ງວິທີການເຮັດວຽກ", en: "See how it works" })}
          </span>
          <ChevronDown className="hero-scroll-cue-icon size-5" aria-hidden />
        </button>
      </section>

      {/* 1b. The signed-in company's own projects — only rendered for a company
             session, so the public marketing page is unchanged for guests. */}
      <CompanyProjectsBand user={authUser} lo={lo} />

      {/* 3. Problem → Value ------------------------------------------------- */}
      <Section id="features" className="mx-auto max-w-7xl px-6 py-24">
        <SectionHeading kicker={t({ lo: "ບັນຫາ & ຄຸນຄ່າ", en: "Problem & value" })}>
          {t({ lo: "ບັນຫາທີ່ MTS ແກ້ໄຂ", en: "Problems MTS solves" })}
        </SectionHeading>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {PROBLEM_VALUES.map((pv, i) => (
            <Reveal key={i} index={i}>
              <SpotlightCard className="p-6">
                <div className="flex items-center gap-3">
                  <div className="grid size-10 place-items-center rounded-lg bg-amber-500/10 ring-1 ring-amber-500/20">
                    <Icon name={pv.icon} className="size-5 text-amber-500" />
                  </div>
                  <span className="font-semibold">{t(pv.problem)}</span>
                </div>
                <Separator className="my-4" />
                <div className="flex items-start gap-2 text-sm text-muted-foreground">
                  <ArrowRight className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <span>{t(pv.value)}</span>
                </div>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* 4. Core features --------------------------------------------------- */}
      <Section className="relative overflow-hidden bg-[#e6e9f6] dark:bg-muted/30">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <SectionHeading kicker={t({ lo: "ຄວາມສາມາດຫຼັກ", en: "Core capability" })}>
            {t({ lo: "ຄຸນສົມບັດການຕິດຕາມແຮ່", en: "Mineral-tracking features" })}
          </SectionHeading>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <Reveal key={i} index={i}>
                <SpotlightCard className="p-6">
                  <IconTile name={f.icon} />
                  <h3 className="mt-4 text-lg font-semibold">{t(f.title)}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{t(f.desc)}</p>
                </SpotlightCard>
              </Reveal>
            ))}
          </div>
        </div>
      </Section>

      {/* 5. How it works — NEW FLOW animated stepper ----------------------- */}
      <Section id="how-it-works" className="mx-auto max-w-7xl px-6 py-24">
        <SectionHeading kicker={t({ lo: "ຂັ້ນຕອນ", en: "The chain" })}>
          {t({ lo: "ວິທີການເຮັດວຽກ", en: "How it works" })}
        </SectionHeading>

        <div className="relative mt-14">
          {/* rail + travelling packet (desktop) */}
          <div className="relative mb-6 hidden lg:block">
            <div className="absolute left-[10%] right-[10%] top-6 h-[3px] rounded-full bg-border" />
            {/* filled portion of the rail */}
            <div
              className="absolute left-[10%] top-6 h-[3px] rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-[width] duration-150 ease-linear"
              style={{
                width: `${((flowActive + flowProgress / 100) / FLOW_STEPS.length) * 80}%`,
              }}
            />
            {/* the moving packet */}
            <span
              className="absolute top-6 z-10 -translate-x-1/2 -translate-y-1/2 transition-[left] duration-150 ease-linear"
              style={{
                left: `${10 + ((flowActive + flowProgress / 100) / FLOW_STEPS.length) * 80}%`,
              }}
            >
              <span className="block size-3 rounded-full bg-violet-400 shadow-[0_0_12px_4px_rgba(139,92,246,0.65)]" />
            </span>
            {/* step nodes on the rail */}
            <ol className="relative grid grid-cols-5">
              {FLOW_STEPS.map((s, i) => {
                const done = i < flowActive;
                const active = i === flowActive;
                return (
                  <li key={i} className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => selectFlowStep(i)}
                      aria-label={t(s.title)}
                      className={`grid size-12 place-items-center rounded-full border font-mono text-sm font-bold shadow-sm transition-all duration-300 ${
                        done
                          ? "border-primary bg-primary text-primary-foreground"
                          : active
                            ? "border-primary bg-background text-primary ring-4 ring-primary/20"
                            : "border-border bg-background text-muted-foreground hover:border-primary/40"
                      }`}
                    >
                      {done ? (
                        <Check className="size-5" aria-hidden />
                      ) : active ? (
                        <Loader2 className="size-5 animate-spin" aria-hidden />
                      ) : (
                        i + 1
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>

          {/* step cards — the active one "loads" its sub-tasks one by one */}
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5 lg:gap-4">
            {FLOW_STEPS.map((s, i) => {
              const done = i < flowActive;
              const active = i === flowActive;
              const bulletPos = flowProgress / 100 * s.items.length;
              return (
                <li key={i} className="relative">
                  <SpotlightCard
                    className={`h-full cursor-pointer p-5 transition-all duration-300 ${
                      active ? "border-primary/60 ring-1 ring-primary/30" : ""
                    }`}
                  >
                    <div onClick={() => selectFlowStep(i)}>
                      <div className="mb-3 flex items-center gap-2 lg:hidden">
                        <Badge>{i + 1}</Badge>
                        {active && (
                          <Loader2 className="size-4 animate-spin text-primary" aria-hidden />
                        )}
                        {done && <Check className="size-4 text-primary" aria-hidden />}
                      </div>
                      <h3 className="text-sm font-semibold leading-snug">
                        {i + 1}. {t(s.title)}
                      </h3>
                      <ul className="mt-3 space-y-1.5">
                        {s.items.map((item, j) => {
                          const itemDone = done || (active && j < Math.floor(bulletPos));
                          const itemLoading = active && j === Math.floor(bulletPos);
                          return (
                            <li
                              key={j}
                              className={`flex items-start gap-2 text-xs leading-snug transition-colors duration-300 ${
                                itemDone
                                  ? "text-foreground"
                                  : itemLoading
                                    ? "text-primary"
                                    : "text-muted-foreground/60"
                              }`}
                            >
                              <span className="mt-0.5 shrink-0">
                                {itemDone ? (
                                  <Check className="size-3 text-primary" aria-hidden />
                                ) : itemLoading ? (
                                  <Loader2 className="size-3 animate-spin" aria-hidden />
                                ) : (
                                  <span className="block size-1.5 translate-y-1 rounded-full bg-muted-foreground/40" />
                                )}
                              </span>
                              {t(item)}
                            </li>
                          );
                        })}
                      </ul>
                      {/* per-step sending/loading bar */}
                      <div className="mt-4 h-1 overflow-hidden rounded-full bg-border">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 ${
                            active ? "transition-[width] duration-150 ease-linear" : ""
                          }`}
                          style={{ width: done ? "100%" : active ? `${flowProgress}%` : "0%" }}
                        />
                      </div>
                    </div>
                  </SpotlightCard>
                </li>
              );
            })}
          </ol>
        </div>
      </Section>

      {/* 6. Technology (dark showcase) ------------------------------------- */}
      <Section className="relative overflow-hidden bg-[#0a0a1f] py-24 text-white">
        <Orb className="left-[10%] top-0 size-[360px] bg-indigo-600/20" />
        <Orb className="bottom-0 right-[5%] size-[320px] bg-sky-500/15" />
        <GridPattern />
        <div className="relative mx-auto max-w-7xl px-6">
          <SectionHeading kicker={t({ lo: "ເບື້ອງຫຼັງ", en: "Under the hood" })}>
            {t({ lo: "ເທັກໂນໂລຢີເບື້ອງຫຼັງ", en: "Technology behind it" })}
          </SectionHeading>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TECH.map((tech, i) => (
              <Reveal key={i} index={i}>
                <div className="group relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur transition-colors hover:border-primary/40 hover:bg-white/[0.07]">
                  <div className="flex items-start gap-4">
                    <div className="grid size-11 place-items-center rounded-lg bg-gradient-to-br from-indigo-500/30 to-violet-600/10 ring-1 ring-white/10">
                      <Icon name={tech.icon} className="size-6 text-indigo-300" />
                    </div>
                    <div>
                      <h3 className="font-semibold">{t(tech.name)}</h3>
                      <p className="mt-1 text-sm text-white/60">{t(tech.desc)}</p>
                    </div>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </Section>

      {/* 7. Roles ----------------------------------------------------------- */}
      <Section id="roles" className="mx-auto max-w-7xl px-6 py-24">
        <SectionHeading kicker={t({ lo: "ຜູ້ໃຊ້ງານ", en: "Audiences" })}>
          {t({ lo: "ກຸ່ມຜູ້ໃຊ້ / ບົດບາດ", en: "Who uses MTS" })}
        </SectionHeading>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {ROLES.map((r, i) => (
            <Reveal key={i} index={i}>
              <SpotlightCard className="flex h-full flex-col p-6">
                <IconTile name={r.icon} />
                <h3 className="mt-4 text-lg font-semibold">{t(r.title)}</h3>
                <ul className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                  {r.tasks.map((task, j) => (
                    <li key={j} className="flex items-start gap-2">
                      <ArrowRight className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                      {t(task)}
                    </li>
                  ))}
                </ul>
                <Badge variant="secondary" className="mt-4 w-fit font-mono">{t(r.surface)}</Badge>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => openChooser()}
                >
                  {t(r.cta)}
                  <ArrowRight aria-hidden />
                </Button>
              </SpotlightCard>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* 8. Modules --------------------------------------------------------- */}
      <Section id="modules" className="bg-[#e6e9f6] dark:bg-muted/30">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <SectionHeading kicker={t({ lo: "ຂອບເຂດລະບົບ", en: "Scope" })}>
            {t({ lo: "ໂມດູນຂອງລະບົບ", en: "System modules" })}
          </SectionHeading>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((m, i) => (
              <Reveal key={i} index={i}>
                <SpotlightCard className="flex items-center gap-4 p-5">
                  <div className="grid size-11 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary/15 to-primary/5 ring-1 ring-primary/20">
                    <Icon name={m.icon} className="size-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold">{t(m.title)}</h3>
                    <p className="text-sm text-muted-foreground">{t(m.desc)}</p>
                  </div>
                </SpotlightCard>
              </Reveal>
            ))}
          </div>
        </div>
      </Section>

      {/* 9. Security & governance ------------------------------------------ */}
      <Section id="security" className="mx-auto max-w-7xl px-6 py-24">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Kicker>{t({ lo: "ຄວາມໜ້າເຊື່ອຖື", en: "Trust" })}</Kicker>
            <h2 className="text-[clamp(1.75rem,3vw,2.5rem)] font-bold leading-tight tracking-tight">
              {t({ lo: "ຄວາມປອດໄພ ແລະ ການກຳກັບດູແລ", en: "Security & governance" })}
            </h2>
            <p className="mt-4 text-muted-foreground">
              {t({
                lo: "ອອກແບບໃຫ້ຕິດຕາມ ແລະ ຮັບຜິດຊອບໄດ້ທຸກຂັ້ນຕອນ — ອະທິບາຍເປັນຄວາມສາມາດຂອງລະບົບ ບໍ່ອ້າງມາດຕະຖານຈົນກວ່າຈະຢືນຢັນ",
                en: "Built to be traceable and accountable at every step — described as system capabilities, with no standards claimed until confirmed.",
              })}
            </p>
          </div>
          <div className="lg:col-span-7">
            <ul className="space-y-3">
              {SECURITY_ITEMS.map((s, i) => (
                <Reveal as="li" key={i} index={i}>
                  <SpotlightCard className="flex items-center gap-3 p-4">
                    <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary/15 to-primary/5 ring-1 ring-primary/20">
                      <Icon name={s.icon} className="size-5 text-primary" />
                    </div>
                    <span className="text-sm">{t(s.label)}</span>
                  </SpotlightCard>
                </Reveal>
              ))}
              {!SLOTS.securityCert.ready && (
                <li className="flex items-center gap-3 rounded-xl border border-dashed border-border p-4">
                  <PendingBadge
                    label={t({ lo: "ໃບຮັບຮອງ — ລໍຖ້າຢືນຢັນ", en: "Certifications — pending" })}
                  />
                </li>
              )}
            </ul>
          </div>
        </div>
      </Section>

      {/* 10. FAQ ------------------------------------------------------------ */}
      <Section className="bg-[#e6e9f6] dark:bg-muted/30">
        <div className="mx-auto max-w-3xl px-6 py-24">
          <SectionHeading kicker={t({ lo: "ຄຳຖາມ", en: "FAQ" })}>
            {t({ lo: "ຄຳຖາມທີ່ພົບເລື້ອຍ", en: "Frequently asked questions" })}
          </SectionHeading>
          <Accordion type="single" collapsible className="mt-10">
            {FAQS.map((faq, i) => (
              <Reveal key={i} index={i}>
                <AccordionItem
                  value={`faq-${i}`}
                  className="mb-3 overflow-hidden rounded-xl border border-border/70 bg-white px-4 dark:bg-card/80"
                >
                  <AccordionTrigger className="text-left hover:no-underline">
                    <span className="flex items-center gap-2">
                      {t(faq.q)}
                      {faq.draft && (
                        <Badge variant="outline" className="border-amber-400/60 text-amber-500">
                          {t({ lo: "draft — ລໍຖ້າ sign-off", en: "draft — pending sign-off" })}
                        </Badge>
                      )}
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="text-muted-foreground">
                    {t(faq.a)}
                  </AccordionContent>
                </AccordionItem>
              </Reveal>
            ))}
          </Accordion>
        </div>
      </Section>

      {/* 11. Closing CTA + contact ----------------------------------------- */}
      <Section id="contact" className="relative overflow-hidden bg-[#0a0a1f] text-white">
        <Orb className="left-[20%] top-[-30%] size-[420px] bg-indigo-600/30" />
        <Orb className="bottom-[-40%] right-[10%] size-[420px] bg-violet-600/25" />
        <GridPattern />
        <div className="relative mx-auto max-w-3xl px-6 py-24 text-center">
          <h2 className="text-[clamp(1.75rem,3.5vw,2.75rem)] font-bold tracking-tight">
            {t({ lo: "ພ້ອມເຂົ້າໃຊ້ງານ ", en: "Ready to use " })}
            <span className={GRAD}>MTS</span>
            {t({ lo: " ແລ້ວບໍ?", en: "?" })}
          </h2>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button
              size="lg"
              className="bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-xl shadow-primary/30 hover:opacity-90"
              onClick={() => openChooser()}
            >
              {t({ lo: "ເຂົ້າສູ່ລະບົບ", en: "Sign in" })}
              <ArrowRight aria-hidden />
            </Button>
            <Button
              size="lg"
              variant="outline"
              disabled={!SLOTS.contact.ready}
              className="border-white/25 bg-white/5 text-white hover:bg-white/10 hover:text-white disabled:opacity-40"
              onClick={() => {
                if (SLOTS.contact.ready && SLOTS.contact.email) {
                  window.location.href = `mailto:${SLOTS.contact.email}`;
                }
              }}
            >
              {t({ lo: "ຕິດຕໍ່ໜ່ວຍງານ", en: "Contact the agency" })}
            </Button>
          </div>
          {!SLOTS.contact.ready && (
            <div className="mt-6 flex justify-center">
              <PendingBadge
                label={t({
                  lo: "ຊ່ອງທາງຕິດຕໍ່ທາງການ (ລໍຖ້າຢືນຢັນ)",
                  en: "Official contact channel (pending)",
                })}
              />
            </div>
          )}
        </div>
      </Section>

        </>
      )}

      {/* 12. Footer — indigo info panel (contact / links / online support)
          mirroring the classic portal footer, followed by a bottom bar. */}
      <footer className="bg-gradient-to-br from-indigo-500 to-violet-600 text-white dark:from-[#1e1b4b] dark:to-[#312e81]">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 md:grid-cols-3">
          {/* Contact info */}
          <div>
            <h3 className="mb-5 text-lg font-bold">
              {t({ lo: "ຂໍ້ມູນຕິດຕໍ່", en: "Contact info" })}
            </h3>
            <ul className="space-y-3 text-sm text-white/85">
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                {t(sysAddress)}
              </li>
              <li>
                <a href="tel:+85621412001" className="flex items-center gap-3 hover:text-white">
                  <Phone className="size-4 shrink-0" aria-hidden />
                  (856) 21 412 001
                </a>
              </li>
              <li>
                <a href="mailto:info@mts.com" className="flex items-center gap-3 hover:text-white">
                  <Mail className="size-4 shrink-0" aria-hidden />
                  info@mts.com
                </a>
              </li>
              <li className="flex items-center gap-3">
                <Clock className="size-4 shrink-0" aria-hidden />
                {t({ lo: "ຈັນ–ສຸກ 08:30–17:00", en: "Mon–Fri 08:30–17:00" })}
              </li>
            </ul>
          </div>

          {/* Quick links */}
          <div>
            <h3 className="mb-5 text-lg font-bold">
              {t({ lo: "ເຊື່ອມຕໍ່", en: "Links" })}
            </h3>
            <ul className="space-y-2.5 text-sm text-white/85">
              {NAV_ANCHORS.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => scrollTo(a.id)}
                    className="hover:text-white hover:underline underline-offset-4"
                  >
                    {t(a.label)}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Online support blurb */}
          <div>
            <h3 className="mb-5 text-lg font-bold">
              {t({ lo: "ຊ່ອງທາງອອນໄລນ໌", en: "Online support" })}
            </h3>
            <p className="text-sm leading-7 text-white/85">
              {t({
                lo: "ພວກເຮົາພ້ອມໃຫ້ບໍລິການ ແລະ ຕອບຄຳຖາມຂອງທ່ານ ກະລຸນາລະບຸລາຍລະອຽດຂອງທ່ານ ເພື່ອໃຫ້ພວກເຮົາສາມາດຊ່ວຍເຫຼືອທ່ານໄດ້ຢ່າງດີທີ່ສຸດ ຂອບໃຈທີ່ໃຊ້ບໍລິການຂອງພວກເຮົາ.",
                en: "We are ready to help and answer your questions. Share your details so we can support you as best we can — thank you for using our services.",
              })}
            </p>
          </div>
        </div>

        {/* amber divider + bottom bar (subtle darken over the gradient) */}
        <div className="h-[3px] w-full bg-amber-400/90" />
        <div className="bg-black/15">
          <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-6 py-5 sm:flex-row sm:justify-between">
            <div className="flex items-center gap-2">
              <img
                src={sysLogo || "/mts-logo.png"}
                alt="MTS"
                className="size-9 rounded-lg bg-white object-contain p-0.5"
              />
              <span className="flex flex-col leading-tight">
                <span className="text-sm font-bold">{sysName.lo}</span>
                <span className="text-[11px] font-medium text-white/70">
                  {sysName.en}
                </span>
              </span>
            </div>
            <p className="text-sm text-white/85">
              © 2026 MTS. {t({ lo: "ສະຫງວນລິຂະສິດ.", en: "All Rights Reserved." })}
            </p>
            <div className="flex items-center gap-1">
              <LanguageToggle className="text-white/80 hover:bg-white/10 hover:text-white" />
              <ThemeToggle className="text-white/80 hover:bg-white/10 hover:text-white" />
            </div>
          </div>
        </div>
      </footer>

      {/* Go to top — floating button, fades/slides in once the page has
          been scrolled a bit so it never overlaps the hero. */}
      <motion.button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label={t({ lo: "ຂຶ້ນເທິງສຸດ", en: "Go to top" })}
        initial={false}
        animate={
          showTop
            ? { opacity: 1, y: 0, scale: 1, pointerEvents: "auto" }
            : { opacity: 0, y: 16, scale: 0.85, pointerEvents: "none" }
        }
        transition={{ duration: 0.25, ease: "easeOut" }}
        whileHover={{ scale: 1.08 }}
        whileTap={{ scale: 0.94 }}
        className="fixed bottom-6 right-6 z-40 grid size-11 place-items-center rounded-full bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-lg shadow-primary/30 ring-1 ring-white/20 sm:bottom-8 sm:right-8"
      >
        <ArrowUp className="size-5" aria-hidden />
      </motion.button>

    </div>
  );
}

// ── Inline sign-in ─────────────────────────────────────────────────────────
// One backend Quick Login tile (GET /api/quick-login?app=portal → mapRow).
interface PortalQuickTile {
  id: number | string;
  email: string;
  name: string;
  role: string;
  profileImage?: string | null;
  hasPassword: boolean;
  roleDisplayLao?: string | null;
  roleDisplayEn?: string | null;
}

// Rendered in place of the marketing sections when ເຂົ້າສູ່ລະບົບ is pressed —
// the header and footer stay mounted, so there is no full page load. Mirrors
// the Next.js /login flow exactly: same endpoint, same localStorage shape,
// same post-login landing per role.
function InlineLogin({
  t,
  logo,
}: {
  t: (b: Bi) => string;
  logo: string;
}) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Portal Quick Login — driven by the "portal" app flag + tile list managed
  // in the admin /quick-login-management "Portal" tab. Shown below the form
  // only when the portal flag is ON and at least one tile exists. Fetched
  // straight from the backend so it doesn't depend on the localStorage
  // quick-login fork the admin-app ships.
  const [quickEnabled, setQuickEnabled] = useState(false);
  const [quickList, setQuickList] = useState<PortalQuickTile[]>([]);
  const [autoLoginEmail, setAutoLoginEmail] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const [enRes, listRes] = await Promise.all([
          fetch("/api/quick-login-enabled?app=portal", {
            credentials: "include",
          }),
          fetch("/api/quick-login?app=portal", { credentials: "include" }),
        ]);
        const en = enRes.ok ? await enRes.json() : null;
        const rows = listRes.ok ? await listRes.json() : [];
        if (!alive) return;
        setQuickEnabled(Boolean(en?.enabled));
        setQuickList(Array.isArray(rows) ? (rows as PortalQuickTile[]) : []);
      } catch {
        if (alive) {
          setQuickEnabled(false);
          setQuickList([]);
        }
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Make a stored image reference usable directly as an <img src>: the profile
  // endpoint strips the leading /uploads/, so re-add it for bare filenames.
  // Absolute URLs and inline base64 data: URIs pass through untouched.
  const normLogo = (v: unknown): string | null => {
    if (typeof v !== "string" || !v.trim()) return null;
    const s = v.trim();
    if (s.startsWith("http") || s.startsWith("data:") || s.startsWith("/"))
      return s;
    return `/uploads/${s}`;
  };

  // Persist the session exactly like src/shared/hooks/auth.ts does so every
  // downstream consumer (admin SPA guards, company shell, landing profile
  // menu) agrees — including the account photo / company logo so the avatar
  // renders instead of falling back to initials.
  const persistSessionAndRedirect = (data: any, fallbackId: string) => {
    const u = data.user || {};
    const rawRole = String(u.role || "");
    const roleKey = ROLE_LABEL_TO_ID[rawRole] || rawRole;
    localStorage.setItem("auth_token", data.access_token);
    localStorage.setItem("refresh_token", data.refresh_token);
    localStorage.setItem(
      "mts_auth",
      JSON.stringify({
        id: u.id != null ? String(u.id) : undefined,
        name: u.name || fallbackId,
        role: rawRole,
        roleKey,
        // Role display labels so the profile chip shows the real role name.
        roleDisplayLao: u.roleDisplayLao ?? null,
        roleDisplayEn: u.roleDisplayEn ?? null,
        email: u.email || fallbackId,
        token: data.access_token,
        companyId: u.companyId ?? null,
        companyName: u.companyName ?? null,
        // Avatar sources so the landing profile menu (and every other
        // mts_auth reader) shows the company logo / photo, not initials.
        profileImage: u.profileImage ?? null,
        logoUrl: normLogo(u.logoUrl),
        companyType: u.companyType ?? null,
        tin: u.tin ?? u.companyTin ?? null,
      }),
    );
    try {
      localStorage.setItem("mts_theme", "light");
      document.documentElement.classList.remove("dark");
    } catch {
      /* ignore */
    }
    const isCompanyRole =
      roleKey === "company_user" || roleKey === "company_admin";
    // Honor ?returnUrl=... (set by middleware when it bounced a deep link
    // here) — same-origin paths only, mirroring the old /login page's
    // open-redirect guard.
    const rawReturn = new URLSearchParams(window.location.search).get(
      "returnUrl",
    );
    const safeReturn =
      rawReturn && rawReturn.startsWith("/") && !rawReturn.startsWith("//")
        ? rawReturn
        : null;
    window.location.href =
      safeReturn || (isCompanyRole ? "/?module=company" : "/?module=overview");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError(t({ lo: "ກະລຸນາປ້ອນອີເມວ ແລະ ລະຫັດຜ່ານ", en: "Enter email and password" }));
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setError(
          t({
            lo: "ອີເມວ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ",
            en: "Invalid email or password",
          }),
        );
        setLoading(false);
        return;
      }
      persistSessionAndRedirect(data, email.trim());
    } catch {
      setError(
        t({ lo: "ເຊື່ອມຕໍ່ບໍ່ໄດ້ — ລອງໃໝ່ອີກຄັ້ງ", en: "Connection failed — try again" }),
      );
      setLoading(false);
    }
  };

  // Quick Login tile click → server verifies the stored (encrypted) password
  // against the real account and issues the same session envelope as login.
  const onQuickPick = async (u: PortalQuickTile) => {
    if (autoLoginEmail || loading) return;
    if (!u.hasPassword) {
      setError(
        t({
          lo: "tile ນີ້ຍັງບໍ່ໄດ້ຕັ້ງລະຫັດ — ໃຫ້ admin ຕັ້ງໃນໜ້າ Quick Login Management",
          en: "This tile has no password yet — an admin must set it in Quick Login Management",
        }),
      );
      return;
    }
    setAutoLoginEmail(u.email);
    setError("");
    try {
      const res = await fetch(
        `/api/quick-login/${encodeURIComponent(u.email)}/auto-login`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ app: "portal" }),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) throw new Error("quick login failed");
      persistSessionAndRedirect(data, u.email);
    } catch {
      setError(
        t({
          lo: "ເຂົ້າລະບົບດ່ວນບໍ່ສຳເລັດ — ລອງໃໝ່ ຫຼື ໃຊ້ອີເມວ/ລະຫັດຜ່ານ",
          en: "Quick Login failed — try again or use email/password",
        }),
      );
      setAutoLoginEmail(null);
    }
  };

  return (
    <section className="relative flex min-h-svh items-center justify-center overflow-hidden bg-[#0a0a1f] px-4 pb-24 pt-40 text-white">
      {/* same hero-family backdrop so the swap feels seamless */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#0a0a1f] via-[#141235] to-[#1e1b4b]" />
      <img
        src="/landing/hero-mine-ai.jpg"
        alt=""
        aria-hidden
        className="absolute inset-0 h-full w-full object-cover object-center opacity-[0.25]"
        style={{ filter: "grayscale(0.45) brightness(0.5) saturate(0.85) contrast(1.05)" }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#0a0a1f]/85 via-[#141235]/70 to-[#1e1b4b]/85" />
      <Orb className="orb-float-a left-[-10%] top-[-10%] size-[420px] bg-indigo-600/30" />
      <Orb className="orb-float-b right-[-8%] top-[10%] size-[380px] bg-violet-600/25" />

      <div className="relative w-full max-w-[460px]">
        <div className="rounded-2xl bg-white p-8 sm:p-10 shadow-2xl dark:bg-[#12142e]">
          {/* framed logo + system names — mirrors the /login page card */}
          <div className="mb-3 flex items-center justify-center">
            <div className="inline-block rounded-2xl border-[8px] border-[#F8FAFF] p-2 dark:border-white/10">
              <img
                src={logo}
                alt="MTS"
                className="h-[60px] w-[60px] rounded-xl object-contain"
              />
            </div>
          </div>
          <div className="mb-6 text-center">
            <h2 className="text-[20px] font-bold text-slate-900 dark:text-white">
              Mineral Tracking System
            </h2>
            <h4 className="text-[#616161] dark:text-white/60">
              ລະບົບຕິດຕາມແຮ່ທາດ
            </h4>
          </div>
          <h3 className="mb-5 text-center text-3xl font-bold text-slate-900 dark:text-white sm:text-4xl">
            {t({ lo: "ເຂົ້າສູ່ລະບົບ", en: "Sign in" })}
          </h3>

          <form onSubmit={submit} className="flex flex-col gap-4">
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-white/70">
                {t({ lo: "ອີເມວ/ເບີໂທລະສັບ", en: "Email / phone" })}{" "}
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="username"
                data-testid="inline-login-email"
                placeholder={t({
                  lo: "ໃສ່ອີເມວ ຫຼື ເບີໂທລະສັບຂອງທ່ານ",
                  en: "Enter your email or phone",
                })}
                className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-[15px] text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-500 dark:border-white/15 dark:bg-white/5 dark:text-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-white/70">
                {t({ lo: "ລະຫັດຜ່ານ", en: "Password" })}{" "}
                <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  data-testid="inline-login-password"
                  placeholder={t({
                    lo: "ໃສ່ລະຫັດຜ່ານຂອງທ່ານ",
                    en: "Enter your password",
                  })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 pr-11 text-[15px] text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-indigo-500 dark:border-white/15 dark:bg-white/5 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:hover:text-white"
                  aria-label={showPw ? "Hide password" : "Show password"}
                >
                  {showPw ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              </div>
            </div>

            <a
              href="/forgot-password"
              className="-mt-1 self-end text-sm text-indigo-600 hover:underline dark:text-indigo-300"
            >
              {t({ lo: "ລືມລະຫັດຜ່ານ?", en: "Forgot password?" })}
            </a>

            {error && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600 dark:bg-red-500/10 dark:text-red-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              data-testid="inline-login-submit"
              className="mt-1 flex h-[50px] w-full items-center justify-center gap-2 rounded-lg bg-[#4f46e5] text-[15px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {t({ lo: "ເຂົ້າສູ່ລະບົບ", en: "Sign in" })}
            </button>
          </form>

          <p className="mt-6 text-center text-[15px] text-[#737373] dark:text-white/60">
            {t({ lo: "ທ່ານຍັງບໍ່ມີບັນຊີ ?", en: "No account yet?" })}{" "}
            <a
              href="/register"
              className="font-medium text-indigo-600 hover:underline dark:text-indigo-300"
            >
              {t({ lo: "ລົງທະບຽນທີ່ນີ້", en: "Register here" })}
            </a>
          </p>
        </div>

        {/* Portal Quick Login — tiles below the card, shown only when the
            portal flag is on (admin /quick-login-management → Portal tab) and
            at least one tile is configured. Same UX as the admin login. */}
        {quickEnabled && quickList.length > 0 && (
          <div className="mt-4 rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
            <div className="mb-3 flex items-center gap-2 px-1">
              <Zap className="size-4 text-yellow-300" />
              <span className="text-sm font-semibold text-white">
                {t({ lo: "ເຂົ້າລະບົບດ່ວນ", en: "Quick sign-in" })}
              </span>
              <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-white/80">
                {quickList.length}
              </span>
            </div>
            <div className="flex flex-col gap-2">
              {quickList.map((u, idx) => (
                <button
                  key={u.email}
                  type="button"
                  onClick={() => void onQuickPick(u)}
                  disabled={!!autoLoginEmail || loading}
                  data-testid={`portal-quick-login-${idx}`}
                  className="group relative flex w-full flex-row items-center gap-3 rounded-xl border border-white/20 bg-white/5 p-3 text-left transition-all duration-150 hover:bg-white/15 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[#4f46e5] to-[#7c3aed] shadow-lg ring-2 ring-white/20">
                    {u.profileImage ? (
                      <img
                        src={u.profileImage}
                        alt={u.name}
                        className="size-full object-cover"
                      />
                    ) : (
                      <span className="text-lg font-bold text-white">
                        {(u.name || u.email).charAt(0).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <p className="line-clamp-1 text-[13px] font-semibold leading-tight text-white">
                      {u.name || u.email}
                    </p>
                    <p className="line-clamp-1 break-all text-[11px] leading-tight text-white/60">
                      {u.email}
                    </p>
                    {!u.hasPassword && (
                      <span className="mt-0.5 self-start rounded-full border border-amber-300/30 bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-amber-200">
                        {t({ lo: "ຕັ້ງລະຫັດ", en: "set password" })}
                      </span>
                    )}
                  </div>
                  {autoLoginEmail === u.email ? (
                    <Loader2
                      className="size-4 shrink-0 animate-spin text-white"
                      aria-hidden
                    />
                  ) : (
                    <span className="line-clamp-1 max-w-[42%] shrink-0 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-semibold text-white">
                      {u.roleDisplayLao || u.roleDisplayEn || u.role}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default LandingPage;
