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
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { useLanguage } from "@/lib/useLanguage";
import { LanguageToggle } from "@/components/landing/LanguageToggle";
import { ThemeToggle } from "@/components/landing/ThemeToggle";
import { MineralField } from "@/components/landing/MineralField";
import { SpotlightCard } from "@/components/landing/SpotlightCard";
import { LoginChooser, type LoginSurface } from "@/components/landing/LoginChooser";
import {
  NAV_ANCHORS,
  PROBLEM_VALUES,
  FEATURES,
  STEPS,
  TECH,
  ROLES,
  MODULES,
  SECURITY_ITEMS,
  FAQS,
  SLOTS,
  tx,
  type Bi,
} from "@/components/landing/landingContent";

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
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 opacity-[0.35]"
      style={{
        backgroundImage:
          "linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)",
        backgroundSize: "44px 44px",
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

  const [chooserOpen, setChooserOpen] = useState(false);
  const [preselect, setPreselect] = useState<LoginSurface | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const overHero = !scrolled;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const openChooser = (surface: LoginSurface | null = null) => {
    setPreselect(surface);
    setChooserOpen(true);
  };

  const scrollTo = (id: string) => {
    setMobileNav(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#hero"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        {t({ lo: "ຂ້າມໄປເນື້ອຫາ", en: "Skip to content" })}
      </a>

      {/* 0. Header ---------------------------------------------------------- */}
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-40 transition-colors duration-300",
          scrolled
            ? "border-b border-border/60 bg-background/80 backdrop-blur-xl"
            : "bg-transparent",
        )}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <a
            href="#hero"
            className={cn(
              "flex items-center gap-2 font-bold tracking-tight",
              overHero && "text-white",
            )}
          >
            <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-primary/30">
              M
            </span>
            <span>MTS</span>
          </a>

          <nav
            aria-label={t({ lo: "ເມນູຫຼັກ", en: "Primary" })}
            className="hidden items-center gap-1 md:flex"
          >
            {NAV_ANCHORS.map((a) => (
              <Button
                key={a.id}
                variant="ghost"
                size="sm"
                onClick={() => scrollTo(a.id)}
                className={cn(
                  overHero && "text-white/80 hover:bg-white/10 hover:text-white",
                )}
              >
                {t(a.label)}
              </Button>
            ))}
          </nav>

          <div className="flex items-center gap-1">
            <LanguageToggle
              className={cn(
                "hidden sm:inline-flex",
                overHero && "text-white/80 hover:bg-white/10 hover:text-white",
              )}
            />
            <ThemeToggle
              className={cn(
                overHero && "text-white/80 hover:bg-white/10 hover:text-white",
              )}
            />
            <Button
              className="ml-1 hidden bg-gradient-to-r from-indigo-500 to-violet-600 text-white shadow-lg shadow-primary/30 hover:opacity-90 md:inline-flex"
              onClick={() => openChooser()}
            >
              {t({ lo: "ເຂົ້າສູ່ລະບົບ", en: "Sign in" })}
            </Button>

            <Sheet open={mobileNav} onOpenChange={setMobileNav}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className={cn("md:hidden", overHero && "text-white hover:bg-white/10")}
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
                  <Button onClick={() => { setMobileNav(false); openChooser(); }}>
                    {t({ lo: "ເຂົ້າສູ່ລະບົບ", en: "Sign in" })}
                  </Button>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>

      {/* 1. Hero banner ----------------------------------------------------- */}
      <section
        id="hero"
        className="relative overflow-hidden bg-[#0a0a1f] pb-24 pt-36 text-white"
      >
        {/* layered background */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#0a0a1f] via-[#141235] to-[#1e1b4b]" />
        <Orb className="left-[-10%] top-[-10%] size-[420px] bg-indigo-600/30" />
        <Orb className="right-[-8%] top-[10%] size-[380px] bg-violet-600/25" />
        <Orb className="bottom-[-20%] left-[30%] size-[420px] bg-sky-500/15" />
        <GridPattern />
        <MineralField className="absolute inset-0 h-full w-full" />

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
              {t({ lo: "ຕິດຕາມຍ້ອນກັບ", en: "Trace every load of" })}{" "}
              <span className={GRAD}>
                {t({ lo: "ແຮ່ທາດທຸກກ້ອນ", en: "mineral" })}
              </span>{" "}
              {t({ lo: "ຕັ້ງແຕ່ສຳປະທານເຖິງດ່ານສົ່ງອອກ", en: "from concession to export gate" })}
            </h1>

            <p className="mt-6 max-w-xl text-lg text-white/70">
              {t({
                lo: "ເຊື່ອມໂຍງໂຄຕາ–ຜະລິດ–ຂົນສົ່ງ–ລາຍຮັບລັດ ດ້ວຍ QR, WIM, GIS ແລະ AI ໃຫ້ໂປ່ງໃສ ແລະ ກວດສອບໄດ້",
                en: "Quota, production, transport and state revenue — unified with QR, WIM, GIS and AI into one transparent, auditable chain.",
              })}
            </p>

            <div className="mt-9 flex flex-wrap gap-3">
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
                className="border-white/25 bg-white/5 text-white backdrop-blur hover:bg-white/10 hover:text-white"
                onClick={() => scrollTo("how-it-works")}
              >
                {t({ lo: "ເບິ່ງວິທີການເຮັດວຽກ", en: "See how it works" })}
                <ChevronDown aria-hidden />
              </Button>
            </div>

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
              <div className="flex items-center gap-1.5 px-2 pb-3 pt-1">
                <span className="size-2.5 rounded-full bg-red-400/70" />
                <span className="size-2.5 rounded-full bg-amber-400/70" />
                <span className="size-2.5 rounded-full bg-emerald-400/70" />
                <span className="ml-3 font-mono text-xs text-white/40">mts · dashboard</span>
              </div>
              <div className="grid aspect-[4/3] place-items-center rounded-xl border border-dashed border-white/15 bg-gradient-to-br from-white/[0.03] to-transparent text-center text-sm text-white/50">
                <div className="flex flex-col items-center gap-2">
                  <Sparkles className="size-6 text-primary" aria-hidden />
                  {t({ lo: "ພາບໜ້າຈໍ dashboard / ແຜນທີ່ GIS", en: "Dashboard / GIS map preview" })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Trust signal ---------------------------------------------------- */}
      <div className="border-b bg-muted/30">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-5 text-sm text-muted-foreground sm:flex-row">
          <span className="inline-flex items-center gap-2 font-medium text-foreground">
            <ShieldCheck className="size-4 text-primary" aria-hidden />
            {t({ lo: "ລະບົບທາງການຂອງພາກລັດ", en: "Official government system" })}
          </span>
          <PendingBadge label={t({ lo: "ໂລໂກ້ໜ່ວຍງານ (ລໍຖ້າ)", en: "Agency logos (pending)" })} />
          <button
            type="button"
            onClick={() => scrollTo("security")}
            className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
          >
            <Lock className="size-4" aria-hidden />
            {t({ lo: "ເບິ່ງຄວາມປອດໄພ", en: "See security" })}
          </button>
        </div>
      </div>

      {/* 3. Problem → Value ------------------------------------------------- */}
      <Section id="features" className="mx-auto max-w-7xl px-6 py-24">
        <SectionHeading kicker={t({ lo: "ບັນຫາ & ຄຸນຄ່າ", en: "Problem & value" })}>
          {t({ lo: "ບັນຫາທີ່ MTS ແກ້ໄຂ", en: "Problems MTS solves" })}
        </SectionHeading>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {PROBLEM_VALUES.map((pv, i) => (
            <SpotlightCard key={i} className="p-6">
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
          ))}
        </div>
      </Section>

      {/* 4. Core features --------------------------------------------------- */}
      <Section className="relative overflow-hidden bg-muted/30">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <SectionHeading kicker={t({ lo: "ຄວາມສາມາດຫຼັກ", en: "Core capability" })}>
            {t({ lo: "ຄຸນສົມບັດການຕິດຕາມແຮ່", en: "Mineral-tracking features" })}
          </SectionHeading>
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f, i) => (
              <SpotlightCard key={i} className="p-6">
                <IconTile name={f.icon} />
                <h3 className="mt-4 text-lg font-semibold">{t(f.title)}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{t(f.desc)}</p>
              </SpotlightCard>
            ))}
          </div>
        </div>
      </Section>

      {/* 5. How it works ---------------------------------------------------- */}
      <Section id="how-it-works" className="mx-auto max-w-7xl px-6 py-24">
        <SectionHeading kicker={t({ lo: "ຂັ້ນຕອນ", en: "The chain" })}>
          {t({ lo: "ວິທີການເຮັດວຽກ", en: "How it works" })}
        </SectionHeading>
        <div className="relative mt-14">
          {/* connecting gradient line (desktop) */}
          <div
            aria-hidden
            className="absolute left-0 right-0 top-6 hidden h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent lg:block"
          />
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-6 lg:gap-4">
            {STEPS.map((s, i) => (
              <li key={i} className="relative">
                <div className="mb-4 hidden justify-center lg:flex">
                  <span className="grid size-12 place-items-center rounded-full border border-primary/30 bg-background font-mono text-sm font-bold text-primary shadow-sm">
                    {i + 1}
                  </span>
                </div>
                <SpotlightCard className="h-full p-5">
                  <Badge className="mb-3 lg:hidden">{i + 1}</Badge>
                  <h3 className="font-semibold">{t(s.title)}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{t(s.desc)}</p>
                  <p className="mt-3 font-mono text-xs font-medium text-primary">{t(s.actor)}</p>
                </SpotlightCard>
              </li>
            ))}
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
              <div
                key={i}
                className="group relative overflow-hidden rounded-xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur transition-colors hover:border-primary/40 hover:bg-white/[0.07]"
              >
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
            <SpotlightCard key={i} className="flex flex-col p-6">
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
                onClick={() => openChooser(r.target)}
              >
                {t(r.cta)}
                <ArrowRight aria-hidden />
              </Button>
            </SpotlightCard>
          ))}
        </div>
      </Section>

      {/* 8. Modules --------------------------------------------------------- */}
      <Section id="modules" className="bg-muted/30">
        <div className="mx-auto max-w-7xl px-6 py-24">
          <SectionHeading kicker={t({ lo: "ຂອບເຂດລະບົບ", en: "Scope" })}>
            {t({ lo: "ໂມດູນຂອງລະບົບ", en: "System modules" })}
          </SectionHeading>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((m, i) => (
              <SpotlightCard key={i} className="flex items-center gap-4 p-5">
                <div className="grid size-11 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary/15 to-primary/5 ring-1 ring-primary/20">
                  <Icon name={m.icon} className="size-5 text-primary" />
                </div>
                <div>
                  <h3 className="font-semibold">{t(m.title)}</h3>
                  <p className="text-sm text-muted-foreground">{t(m.desc)}</p>
                </div>
              </SpotlightCard>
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
                <SpotlightCard as="li" key={i} className="flex items-center gap-3 p-4">
                  <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-primary/15 to-primary/5 ring-1 ring-primary/20">
                    <Icon name={s.icon} className="size-5 text-primary" />
                  </div>
                  <span className="text-sm">{t(s.label)}</span>
                </SpotlightCard>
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
      <Section className="bg-muted/30">
        <div className="mx-auto max-w-3xl px-6 py-24">
          <SectionHeading kicker={t({ lo: "ຄຳຖາມ", en: "FAQ" })}>
            {t({ lo: "ຄຳຖາມທີ່ພົບເລື້ອຍ", en: "Frequently asked questions" })}
          </SectionHeading>
          <Accordion type="single" collapsible className="mt-10">
            {FAQS.map((faq, i) => (
              <AccordionItem
                key={i}
                value={`faq-${i}`}
                className="mb-3 overflow-hidden rounded-xl border border-border/70 bg-card/80 px-4 backdrop-blur-sm"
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

      {/* 12. Footer --------------------------------------------------------- */}
      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 font-bold">
            <span className="grid size-8 place-items-center rounded-lg bg-gradient-to-br from-indigo-500 to-violet-600 text-white">
              M
            </span>
            <span>Mineral Tracking System</span>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {NAV_ANCHORS.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => scrollTo(a.id)}
                className="px-2 hover:text-foreground"
              >
                {t(a.label)}
              </button>
            ))}
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>
        <Separator />
        <div className="mx-auto max-w-7xl px-6 py-4 font-mono text-xs text-muted-foreground">
          © 2026 · Mineral Tracking System
        </div>
      </footer>

      <LoginChooser
        open={chooserOpen}
        onOpenChange={setChooserOpen}
        preselect={preselect}
      />
    </div>
  );
}

export default LandingPage;
