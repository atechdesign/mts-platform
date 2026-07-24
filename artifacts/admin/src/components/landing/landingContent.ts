// Content model for the public MTS landing page.
//
// Positioning (locked by PM decision on AI-258): public marketing + gateway to
// login — optimize for credibility, NOT conversion. No commercial growth
// patterns (no email capture, no demo counters). Phase 1 ships with NO
// published statistics: the numeric Trust bar and the Social-proof section are
// intentionally omitted until the system owner supplies audited figures.
//
// Every string is a bilingual pair (Lao is first-class; Lao text runs longer
// than English so layouts must reserve room). Components resolve the active
// language via useLanguage() and the tx() helper below.

export type Bi = { lo: string; en: string };

// Resolve a bilingual pair against the active language flag.
export const tx = (b: Bi, lo: boolean): string => (lo ? b.lo : b.en);

// ---------------------------------------------------------------------------
// Content Slot Registry — the four pieces of copy that are BLOCKED on the
// system owner (escalated to Mācky on AI-258). The layout reserves real space
// for each; until a real value is injected they render a placeholder + an
// amber "awaiting official content" badge, so nothing fake can leak to prod.
// ---------------------------------------------------------------------------
export const SLOTS = {
  // (a) Production domains for the 3 login surfaces. Dev fallbacks below.
  domains: {
    // Admin (this Vite SPA). The state/regulator login lives at /login.
    admin: "/login",
    // Company portal is a separate Next.js app/domain — dev fallback only.
    portal: "http://localhost:3001",
    // Mobile is an Expo app, NOT a web URL — store links, empty until published.
    mobileAppStore: "",
    mobilePlayStore: "",
  },
  // (b) Official contact channels — must be confirmed by the owning agency.
  contact: {
    ready: false as boolean,
    email: "",
    phone: "",
    address: "",
  },
  // (c) Named security standards / certifications — hidden until confirmed.
  securityCert: {
    ready: false as boolean,
    items: [] as Bi[],
  },
  // (d) FAQ #5 wording (tax/customs linkage) + supported-mineral list — draft,
  // pending sign-off.
  faqDraftPendingSignoff: true as boolean,
};

// ---------------------------------------------------------------------------
// Header anchor navigation
// ---------------------------------------------------------------------------
export const NAV_ANCHORS: { id: string; label: Bi }[] = [
  { id: "features", label: { lo: "ຄຸນສົມບັດ", en: "Features" } },
  { id: "how-it-works", label: { lo: "ວິທີການເຮັດວຽກ", en: "How it works" } },
  { id: "roles", label: { lo: "ບົດບາດ", en: "Roles" } },
  { id: "modules", label: { lo: "ໂມດູນ", en: "Modules" } },
  { id: "contact", label: { lo: "ຕິດຕໍ່", en: "Contact" } },
];

// ---------------------------------------------------------------------------
// Section 4 — Problem → Value (observation separated from solution)
// ---------------------------------------------------------------------------
export type ProblemValue = { icon: string; problem: Bi; value: Bi };
export const PROBLEM_VALUES: ProblemValue[] = [
  {
    icon: "AlertTriangle",
    problem: { lo: "ແຮ່ຮົ່ວໄຫຼ / ນອກໂຄຕາ", en: "Minerals leaking outside quota" },
    value: {
      lo: "ບັງຄັບໃຊ້ໂຄຕາລາຍປີຕໍ່ບໍລິສັດຕໍ່ຊະນິດແຮ່ ແລະ ກະທົບຍອດຂາຍຈິງກັບຜົນຜະລິດ",
      en: "Enforce annual per-company, per-mineral quotas and reconcile real sales against output",
    },
  },
  {
    icon: "FileWarning",
    problem: { lo: "ຂາດຫຼັກຖານແຫຼ່ງກຳເນີດ", en: "No proof of origin" },
    value: {
      lo: "ໃບຮັບຮອງແຫຼ່ງກຳເນີດແບບດິຈິຕອລ ພ້ອມ QR ຢືນຢັນໄດ້",
      en: "Digital Certificate of Origin with verifiable QR",
    },
  },
  {
    icon: "Wallet",
    problem: { lo: "ລາຍຮັບລັດຮົ່ວໄຫຼ / ຕິດຕາມເກັບຍາກ", en: "State revenue leaks, hard to collect" },
    value: {
      lo: "ກະເປົາເງິນບໍລິສັດ + ບັນຊີ (ledger) ລວມພາສີ / ຄ່າຊັບພະຍາກອນ / ຄ່າສຳປະທານ / ຄ່າປັບໃໝ",
      en: "Company wallet + ledger consolidating tax, royalty, concession and fines",
    },
  },
  {
    icon: "ScanLine",
    problem: { lo: "ດ່ານກວດແບບເຈ້ຍ ຊ້າ / ປອມໄດ້", en: "Paper checkpoints — slow and forgeable" },
    value: {
      lo: "manifest QR + ດ່ານຊັ່ງ WIM + CCTV ກວດສອບແບບເວລາຈິງ",
      en: "QR manifest + WIM weighbridge + real-time CCTV verification",
    },
  },
];

// ---------------------------------------------------------------------------
// Section 4b — Core traceability features
// ---------------------------------------------------------------------------
export type Feature = { icon: string; title: Bi; desc: Bi };
export const FEATURES: Feature[] = [
  {
    icon: "Route",
    title: { lo: "ຕິດຕາມການເຄື່ອນຍ້າຍແຮ່", en: "Mineral movement tracking" },
    desc: {
      lo: "ຕິດຕາມແຮ່ທຸກກ້ອນຕັ້ງແຕ່ຂຸດຄົ້ນຈົນເຖິງດ່ານສົ່ງອອກ ພ້ອມຄິດໄລ່ຊັບພະຍາກອນ",
      en: "Track every load from extraction to export gate, with resource-fee calculation",
    },
  },
  {
    icon: "Layers",
    title: { lo: "ບັນຊີແຮ່ + ລານກອງ", en: "Mineral ledger + stockyard" },
    desc: {
      lo: "ບັນຊີເຄື່ອນໄຫວແຮ່ ແລະ ສະຖານະລານກອງແບບເວລາຈິງ",
      en: "Live mineral ledger and stockyard inventory",
    },
  },
  {
    icon: "QrCode",
    title: { lo: "Transport Manifest ແບບ QR", en: "QR transport manifest" },
    desc: {
      lo: "ໃບຂົນສົ່ງດິຈິຕອລ ພ້ອມ QR ແລະ ສະຖານະລາຍຖ້ຽວ",
      en: "Digital transport manifest with QR and per-trip status",
    },
  },
  {
    icon: "Scale",
    title: { lo: "ດ່ານກວດ + ຊັ່ງນ້ຳໜັກ WIM", en: "Checkpoint + WIM weighing" },
    desc: {
      lo: "ຊັ່ງນ້ຳໜັກອັດຕະໂນມັດ ແລະ ເຄລຍຜ່ານດ່ານ ພ້ອມກ້ອງ CCTV",
      en: "Automated weighing and clearance at the gate, backed by CCTV",
    },
  },
  {
    icon: "FileCheck",
    title: { lo: "ໃບຮັບຮອງແຫຼ່ງກຳເນີດ + ໂຄຕາ", en: "Certificate of origin + quota" },
    desc: {
      lo: "ໃບຮັບຮອງແຫຼ່ງກຳເນີດ ຜູກກັບໂຄຕາ ແລະ ແຜນຂາຍ",
      en: "Certificate of origin tied to quota and the sales plan",
    },
  },
];

// ---------------------------------------------------------------------------
// Section 5 — How it works (6-step chain)
// ---------------------------------------------------------------------------
export type Step = { title: Bi; desc: Bi; actor: Bi };
export const STEPS: Step[] = [
  {
    title: { lo: "ສຳປະທານ", en: "Concession" },
    desc: { lo: "ຂອບເຂດ GIS polygon", en: "GIS polygon boundary" },
    actor: { lo: "ລັດ", en: "State" },
  },
  {
    title: { lo: "ໂຄຕາລາຍປີ", en: "Annual quota" },
    desc: { lo: "ຍື່ນ ແລະ ອະນຸມັດ", en: "Submit and approve" },
    actor: { lo: "ລັດ + ບໍລິສັດ", en: "State + Company" },
  },
  {
    title: { lo: "ຜະລິດ + ລານກອງ", en: "Produce + stockyard" },
    desc: { lo: "ບັນທຶກ ledger", en: "Ledger entries" },
    actor: { lo: "ບໍລິສັດ", en: "Company" },
  },
  {
    title: { lo: "ຂົນສົ່ງ", en: "Transport" },
    desc: { lo: "manifest QR", en: "QR manifest" },
    actor: { lo: "ຂົນສົ່ງ", en: "Transporter" },
  },
  {
    title: { lo: "ດ່ານກວດ", en: "Checkpoint" },
    desc: { lo: "WIM / CCTV ເຄລຍ", en: "WIM / CCTV clearance" },
    actor: { lo: "ດ່ານ", en: "Gate officer" },
  },
  {
    title: { lo: "ຂາຍ + ລາຍຮັບລັດ", en: "Sale + state revenue" },
    desc: { lo: "ຄ່າຊັບພະຍາກອນ / ພາສີ / ກະເປົາເງິນ", en: "Royalty / tax / wallet" },
    actor: { lo: "ລັດ + ບໍລິສັດ", en: "State + Company" },
  },
];

// ---------------------------------------------------------------------------
// Section 6 — Technology (verified present in the codebase)
// ---------------------------------------------------------------------------
export type Tech = { icon: string; name: Bi; desc: Bi };
export const TECH: Tech[] = [
  { icon: "QrCode", name: { lo: "QR Manifest", en: "QR Manifest" }, desc: { lo: "ໃບຂົນສົ່ງດິຈິຕອລ", en: "Digital transport manifest" } },
  { icon: "Scale", name: { lo: "WIM ຊັ່ງນ້ຳໜັກ", en: "WIM weighbridge" }, desc: { lo: "ຊັ່ງນ້ຳໜັກຂະນະເຄື່ອນທີ່", en: "Weigh-in-motion" } },
  { icon: "Video", name: { lo: "CCTV", en: "CCTV center" }, desc: { lo: "ສູນຕິດຕາມພາບ", en: "Video monitoring hub" } },
  { icon: "Plane", name: { lo: "Drone", en: "Drone" }, desc: { lo: "ຕິດຕາມທາງອາກາດ", en: "Aerial monitoring" } },
  { icon: "Map", name: { lo: "GIS ແຜນທີ່", en: "GIS maps" }, desc: { lo: "ແຜນທີ່ພາກສະໜາມ Leaflet", en: "Leaflet field maps" } },
  { icon: "BrainCircuit", name: { lo: "Analytics & AI", en: "Analytics & AI" }, desc: { lo: "ວິເຄາະ ແລະ ຄັງຄວາມຮູ້ AI", en: "Analytics and AI knowledge" } },
];

// ---------------------------------------------------------------------------
// Section 7 — User roles / surfaces
// ---------------------------------------------------------------------------
export type Role = {
  icon: string;
  title: Bi;
  tasks: Bi[];
  surface: Bi;
  cta: Bi;
  target: "admin" | "portal" | "mobile";
};
export const ROLES: Role[] = [
  {
    icon: "Landmark",
    title: { lo: "ໜ່ວຍງານລັດ", en: "Government agency" },
    tasks: [
      { lo: "ກຳກັບ ແລະ ອະນຸມັດ", en: "Regulate & approve" },
      { lo: "ເກັບລາຍຮັບລັດ", en: "Collect state revenue" },
      { lo: "ຄວບຄຸມດ່ານກວດ", en: "Run checkpoints" },
    ],
    surface: { lo: "surface: admin", en: "surface: admin" },
    cta: { lo: "ເຂົ້າສູ່ລະບົບ", en: "Sign in" },
    target: "admin",
  },
  {
    icon: "Building2",
    title: { lo: "ບໍລິສັດເໝືອງ / ຂົນສົ່ງ", en: "Mining / transport company" },
    tasks: [
      { lo: "ຍື່ນໂຄຕາ ແລະ ຂາຍ", en: "Submit quota & sales" },
      { lo: "ໃບຮັບຮອງ + ກະເປົາເງິນ", en: "Certificates + wallet" },
      { lo: "ຈັດການຂົນສົ່ງ", en: "Manage transport" },
    ],
    surface: { lo: "surface: portal", en: "surface: portal" },
    cta: { lo: "ຂໍສິດ / ເຂົ້າສູ່ລະບົບ", en: "Request access / sign in" },
    target: "portal",
  },
  {
    icon: "Smartphone",
    title: { lo: "ເຈົ້າໜ້າທີ່ພາກສະໜາມ", en: "Field officer" },
    tasks: [
      { lo: "ສ້າງ manifest", en: "Create manifests" },
      { lo: "ສະແກນ QR ທີ່ດ່ານ", en: "Scan QR at the gate" },
      { lo: "ແຜນທີ່ GIS + ກະເປົາເງິນ", en: "GIS maps + wallet" },
    ],
    surface: { lo: "surface: mobile", en: "surface: mobile" },
    cta: { lo: "ດາວໂຫຼດແອັບ", en: "Download the app" },
    target: "mobile",
  },
];

// ---------------------------------------------------------------------------
// Section 8 — System modules (mirrors the real sidebar groups; do not invent)
// ---------------------------------------------------------------------------
export type ModuleCard = { icon: string; title: Bi; desc: Bi };
export const MODULES: ModuleCard[] = [
  { icon: "LayoutDashboard", title: { lo: "ພາບລວມ", en: "Overview" }, desc: { lo: "ພາບລວມທັງລະບົບ", en: "System-wide overview" } },
  { icon: "Activity", title: { lo: "ໜ່ວຍງານປະຕິບັດງານ", en: "Operations Hub" }, desc: { lo: "ສູນປະຕິບັດການ", en: "Operations centre" } },
  { icon: "Building2", title: { lo: "ບໍລິສັດ & ສຳປະທານ", en: "Company & Concession" }, desc: { lo: "ຂໍ້ມູນບໍລິສັດ ແລະ ສຳປະທານ", en: "Companies and concessions" } },
  { icon: "ShieldCheck", title: { lo: "ຄຸ້ມຄອງແຮ່ / ໂຄຕາ", en: "Mineral / Quota control" }, desc: { lo: "ໂຄຕາ ແລະ ການຄຸ້ມຄອງແຮ່", en: "Quota and mineral protection" } },
  { icon: "Truck", title: { lo: "ໂລຈິສຕິກ & ຂົນສົ່ງ", en: "Logistics & Transport" }, desc: { lo: "ຂົນສົ່ງ ແລະ ດ່ານກວດ", en: "Transport and checkpoints" } },
  { icon: "Pickaxe", title: { lo: "ຕິດຕາມການຂຸດຄົ້ນ", en: "Production monitoring" }, desc: { lo: "ຕິດຕາມການຜະລິດ", en: "Track extraction" } },
  { icon: "Coins", title: { lo: "ລາຍຮັບ & ງົບປະມານ", en: "Revenue & Budget" }, desc: { lo: "ເຊື່ອມໂຍງລາຍຮັບລັດ", en: "State revenue linkage" } },
  { icon: "BarChart3", title: { lo: "ລາຍງານ & AI", en: "Reports & AI" }, desc: { lo: "ລາຍງານ ແລະ ວິເຄາະ", en: "Reporting and analytics" } },
  { icon: "Settings", title: { lo: "ຜູ້ດູແລລະບົບ", en: "Administration" }, desc: { lo: "ຕັ້ງຄ່າ ແລະ ສິດເຂົ້າໃຊ້", en: "Settings and access" } },
];

// ---------------------------------------------------------------------------
// Section 9 — Security & governance (described as system CAPABILITIES only;
// no standard/certification names until the owner confirms — see SLOTS.securityCert)
// ---------------------------------------------------------------------------
export type SecurityItem = { icon: string; label: Bi };
export const SECURITY_ITEMS: SecurityItem[] = [
  { icon: "KeyRound", label: { lo: "ສິດເຂົ້າໃຊ້ຕາມບົດບາດ (role + ລະດັບຜູ້ໃຊ້)", en: "Role- and user-level access control" } },
  { icon: "ScrollText", label: { lo: "Audit Log ທຸກການກະທຳ", en: "Audit log on every action" } },
  { icon: "GitPullRequestArrow", label: { lo: "ອະນຸມັດຫຼາຍຂັ້ນ + SLA", en: "Multi-step approval with SLA" } },
  { icon: "Gavel", label: { lo: "ບັງຄັບກົດ / ແຈ້ງໜີ້ຄ່າປັບໃໝ", en: "Rule enforcement / penalty invoicing" } },
];

// ---------------------------------------------------------------------------
// Section 10 — FAQ (items 1–4, 6 official; item 5 + mineral list = draft)
// ---------------------------------------------------------------------------
export type Faq = { q: Bi; a: Bi; draft?: boolean };
export const FAQS: Faq[] = [
  {
    q: { lo: "ຂໍສິດເຂົ້າໃຊ້ແນວໃດ?", en: "How do I get access?" },
    a: {
      lo: "ບໍລິສັດເໝືອງ / ຂົນສົ່ງ ລົງທະບຽນຜ່ານ portal ບໍລິສັດ; ເຈົ້າໜ້າທີ່ລັດໄດ້ຮັບສິດຈາກຜູ້ດູແລລະບົບຂອງໜ່ວຍງານຕາມບົດບາດ",
      en: "Mining/transport companies register through the company portal; state officers are granted access by their agency's administrator by role.",
    },
  },
  {
    q: { lo: "ຮອງຮັບແຮ່ຊະນິດໃດແດ່?", en: "Which minerals are supported?" },
    a: {
      lo: "ກຳນົດຕາມຊະນິດແຮ່ໃນໂຄຕາສຳປະທານຂອງແຕ່ລະບໍລິສັດ ໂດຍຜູກໂຄຕາລາຍປີຕໍ່ບໍລິສັດຕໍ່ຊະນິດແຮ່ (ລາຍຊື່ແຮ່ສະເພາະ ລໍຖ້າຢືນຢັນ)",
      en: "Defined by each company's concession quota; annual quotas are bound per company, per mineral (specific mineral list pending confirmation).",
    },
    draft: true,
  },
  {
    q: { lo: "ມີແອັບມືຖືບໍ?", en: "Is there a mobile app?" },
    a: {
      lo: "ມີ — ແອັບພາກສະໜາມສຳລັບເຈົ້າໜ້າທີ່ (ສ້າງ manifest, ສະແກນ QR ທີ່ດ່ານ, ແຜນທີ່ GIS, ກະເປົາເງິນ) ຮອງຮັບພາສາລາວ",
      en: "Yes — a field app for officers (create manifests, scan QR at gates, GIS maps, wallet), with Lao support.",
    },
  },
  {
    q: { lo: "ຂໍ້ມູນປອດໄພແຄ່ໃດ?", en: "How secure is the data?" },
    a: {
      lo: "ເຂົ້າໃຊ້ຕາມບົດບາດ ແລະ ລະດັບຜູ້ໃຊ້, ທຸກການກະທຳມີ audit log ແລະ ຜ່ານ workflow ອະນຸມັດຫຼາຍຂັ້ນ",
      en: "Role- and user-level access, an audit log on every action, and multi-step approval workflows.",
    },
  },
  {
    q: { lo: "ເຊື່ອມກັບລະບົບພາສີ / ສຸນລະກາກອນ / ລາຍຮັບລັດແນວໃດ?", en: "How does it link to tax / customs / state revenue?" },
    a: {
      lo: "ລະບົບມີ ledger ລວມຄ່າຊັບພະຍາກອນ / ພາສີ / ຄ່າສຳປະທານ / ຄ່າປັບໃໝ ຕໍ່ບໍລິສັດ (ຖ້ອຍຄຳການເຊື່ອມຕໍ່ລະບົບລັດພາຍນອກ ລໍຖ້າ sign-off)",
      en: "The system carries a per-company ledger consolidating royalty / tax / concession / fines (external-system linkage wording pending sign-off).",
    },
    draft: true,
  },
  {
    q: { lo: "ຮອງຮັບພາສາໃດແດ່?", en: "Which languages are supported?" },
    a: {
      lo: "ລາວ ແລະ ອັງກິດ ເປັນ first-class ທັງເວັບ ແລະ ມືຖື",
      en: "Lao and English as first-class languages across web and mobile.",
    },
  },
];
