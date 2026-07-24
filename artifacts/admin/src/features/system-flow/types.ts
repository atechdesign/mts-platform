// System Flow Diagram — data contract.
// Flow content lives in data/*.flow.ts as hand-curated TypeScript conforming
// to these types. Every endpoint / table / status named in flow data must
// exist in mts-api-v3 — verify against the route files before authoring.

export interface Bi {
  lo: string;
  en: string;
}

export type FlowActor =
  | "company"
  | "officer"
  | "director"
  | "system"
  | "external";

export type FlowApp = "portal" | "admin" | "mobile" | "api";

export type FlowEdgeKind = "data" | "status" | "trigger";

export type FlowNodeKind = "step" | "external" | "status";

/** Keys into STAT_SOURCES — one entry per reusable list endpoint. */
export type StatSourceId =
  | "calculations"
  | "permits"
  | "quotaInbox"
  | "regisPendingCount"
  | "paymentCerts";

export interface LiveStatDef {
  source: StatSourceId;
  /** Derive THIS node's count from the shared rows of `source`. */
  count: (rows: Record<string, unknown>[]) => number;
  /** Badge caption, e.g. { lo: "ລໍຖ້າອະນຸມັດ", en: "pending approval" } */
  label: Bi;
  /** count >= warnAt → amber, >= criticalAt → red. */
  thresholds?: { warnAt?: number; criticalAt?: number };
}

export interface FlowNodeDef {
  id: string;
  kind?: FlowNodeKind; // default "step"
  label: Bi;
  description: Bi;
  actor: FlowActor;
  app: FlowApp;
  /** Swimlane row — defaults to `actor`. */
  lane?: FlowActor;
  /** Column, 0-based. */
  step: number;
  /** Parallel row within one lane cell (0,1,2…). */
  laneOffset?: number;
  /** Wouter link target — admin routes only. */
  pageRoute?: string;
  apiEndpoints?: string[];
  dbTables?: string[];
  /** Server-side preconditions, e.g. "TaxRIS ຕ້ອງ paid". Shown with a 🔒. */
  gates?: Bi[];
  liveStat?: LiveStatDef;
  /** Jump to a detail flow from this node's panel. */
  linkToFlow?: string;
  /** Status-node fill color (statuses view). */
  color?: string;
}

export interface FlowEdgeDef {
  id?: string; // defaults to `${source}->${target}`
  source: string;
  target: string;
  label?: Bi;
  kind?: FlowEdgeKind; // default "data"
}

export interface FlowDefinition {
  id: string;
  title: Bi;
  description?: Bi;
  category: "overview" | "module" | "status";
  /** Ordered swimlane rows. Omitted ⇒ no lanes (state-machine views). */
  lanes?: FlowActor[];
  nodes: FlowNodeDef[];
  edges: FlowEdgeDef[];
}

export interface NodeStat {
  count: number;
  severity: "ok" | "warn" | "critical";
  label: Bi;
}

export const ACTOR_LABELS: Record<FlowActor, Bi> = {
  company: { lo: "ບໍລິສັດ", en: "Company" },
  officer: { lo: "ເຈົ້າໜ້າທີ່", en: "Officer" },
  director: { lo: "ຫົວໜ້າກົມ", en: "Director" },
  system: { lo: "ລະບົບ", en: "System" },
  external: { lo: "ພາຍນອກ", en: "External" },
};

/** Accent colors per actor — light / dark variants tuned for #f8faff / #0f111a. */
export const ACTOR_COLORS: Record<FlowActor, { light: string; dark: string }> = {
  company: { light: "#2563eb", dark: "#60a5fa" },
  officer: { light: "#d97706", dark: "#fbbf24" },
  director: { light: "#7c3aed", dark: "#a78bfa" },
  system: { light: "#4f46e5", dark: "#818cf8" },
  external: { light: "#0d9488", dark: "#2dd4bf" },
};

export const APP_LABELS: Record<FlowApp, string> = {
  portal: "Portal",
  admin: "Admin",
  mobile: "Mobile",
  api: "API",
};

export const APP_COLORS: Record<FlowApp, string> = {
  portal: "#0ea5e9",
  admin: "#4f46e5",
  mobile: "#10b981",
  api: "#64748b",
};
