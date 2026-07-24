/**
 * Knowledge store — thin client wrapper around /api/ai-knowledge.
 * Replaces the previous localStorage-only implementation. Knowledge entries
 * now live in PostgreSQL (table: ai_knowledge_entries) so they persist
 * across sessions, sync between users, and feed into /api/ai/chat.
 *
 * Backend retrieval (full-text search) lives in apps/api/src/routes/ai-chat.ts.
 */

export type KnowledgeCategory = "quota" | "sales" | "transport" | "other";
export type KnowledgeTargetRole = "company" | "dgm" | "all";
export type KnowledgeStatus = "draft" | "published";

export interface KnowledgeEntry {
  id: string;
  title: string;
  titleEn: string;
  category: KnowledgeCategory;
  targetRole: KnowledgeTargetRole;
  content: string;
  referenceRoute?: string;
  referenceLabel?: string;
  attachedFiles?: string[];
  keywords?: string[];
  status: KnowledgeStatus;
  createdAt: number;
  updatedAt: number;
}

export interface UnansweredQuestion {
  id: string;
  question: string;
  role: string;
  userId?: string;
  userName?: string;
  page?: string;
  status?: "pending" | "resolved" | "dismissed";
  askedAt: number;
  resolved: boolean;
  resolvedAt?: number;
}

const API_BASE = (import.meta as any).env?.VITE_MTS_API_BASE || "/api";

interface HttpInit {
  method?: string;
  headers?: Record<string, string>;
  body?: any;
  signal?: AbortSignal;
}

async function http<T>(path: string, init?: HttpInit): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init?.headers ?? {}),
  };
  const res = await fetch(`${API_BASE}${path}`, { credentials: "include",
    method: init?.method,
    headers,
    signal: init?.signal,
    body:
      init?.body === undefined
        ? undefined
        : typeof init.body === "string"
          ? init.body
          : JSON.stringify(init.body),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

// ---------- Knowledge entries ----------

export async function fetchKnowledge(opts?: {
  category?: string;
  role?: string;
  status?: string;
  q?: string;
}): Promise<KnowledgeEntry[]> {
  const params = new URLSearchParams();
  if (opts?.category) params.set("category", opts.category);
  if (opts?.role) params.set("role", opts.role);
  if (opts?.status) params.set("status", opts.status);
  if (opts?.q) params.set("q", opts.q);
  const qs = params.toString();
  const data = await http<{ items: KnowledgeEntry[] }>(
    `/ai-knowledge${qs ? `?${qs}` : ""}`,
  );
  return data.items;
}

export async function createKnowledgeEntry(
  entry: Omit<KnowledgeEntry, "id" | "createdAt" | "updatedAt">,
): Promise<KnowledgeEntry> {
  return http<KnowledgeEntry>("/ai-knowledge", {
    method: "POST",
    body: entry,
  });
}

export async function updateKnowledgeEntry(
  id: string,
  patch: Partial<KnowledgeEntry>,
): Promise<KnowledgeEntry> {
  return http<KnowledgeEntry>(`/ai-knowledge/${id}`, {
    method: "PUT",
    body: patch,
  });
}

export async function deleteKnowledgeEntry(id: string): Promise<void> {
  await http(`/ai-knowledge/${id}`, { method: "DELETE" });
}

export async function togglePublishEntry(
  id: string,
  next: KnowledgeStatus,
): Promise<KnowledgeEntry> {
  return http<KnowledgeEntry>(`/ai-knowledge/${id}/publish`, {
    method: "POST",
    body: { status: next },
  });
}

// ---------- Unanswered questions ----------

export async function fetchUnanswered(opts?: {
  status?: string;
}): Promise<UnansweredQuestion[]> {
  const qs = opts?.status ? `?status=${opts.status}` : "";
  const data = await http<{ items: any[] }>(
    `/ai-knowledge/unanswered/list${qs}`,
  );
  return data.items.map((r) => ({
    id: r.id,
    question: r.question,
    role: r.role || "",
    userId: r.userId,
    userName: r.userName,
    page: r.page,
    status: r.status,
    askedAt: r.askedAt,
    resolvedAt: r.resolvedAt,
    resolved: r.status === "resolved",
  }));
}

export async function addUnansweredQuestion(
  question: string,
  role: string,
  extra?: { userId?: string; userName?: string; page?: string },
): Promise<void> {
  try {
    await http("/ai-knowledge/unanswered", {
      method: "POST",
      body: { question, role, ...(extra ?? {}) },
    });
  } catch (err) {
    // Non-fatal: don't break the chat UX if backend log fails
    console.warn("[knowledgeStore] addUnansweredQuestion failed:", err);
  }
}

export async function resolveUnansweredQuestion(
  id: string,
  status: "resolved" | "dismissed" = "resolved",
  resolvedKnowledgeId?: string,
): Promise<void> {
  await http(`/ai-knowledge/unanswered/${id}`, {
    method: "PUT",
    body: { status, resolvedKnowledgeId },
  });
}

// ---------- Chat log ----------

export async function logChatTurn(payload: {
  userId?: string;
  userName?: string;
  role?: string;
  page?: string;
  userMessage: string;
  assistantMessage?: string;
  knowledgeUsed?: number[];
  model?: string;
  feedback?: string;
  answered?: boolean;
}): Promise<void> {
  try {
    await http("/ai-knowledge/chat-log", { method: "POST", body: payload });
  } catch (err) {
    console.warn("[knowledgeStore] logChatTurn failed:", err);
  }
}

// ---------- Backward-compat shims ----------
// The chatbot used to build knowledge context client-side. Now the backend
// (ai-chat.ts) does retrieval over the DB, so we no longer need this. We
// keep a stub returning "" so callers don't break during the transition.

export function buildKnowledgeContext(_query: string, _role: string): string {
  return "";
}

// Old localStorage helpers were used directly by AIKnowledgeManagementPage.
// Pages should migrate to fetchKnowledge() + the create/update/delete helpers
// above. These are kept for any straggler callers but throw if used.

export function loadKnowledge(): KnowledgeEntry[] {
  console.warn(
    "[knowledgeStore] loadKnowledge() is deprecated; use fetchKnowledge() instead",
  );
  return [];
}

export function saveKnowledge(_entries: KnowledgeEntry[]): void {
  console.warn(
    "[knowledgeStore] saveKnowledge() is deprecated; use createKnowledgeEntry/updateKnowledgeEntry instead",
  );
}

export function loadUnanswered(): UnansweredQuestion[] {
  console.warn(
    "[knowledgeStore] loadUnanswered() is deprecated; use fetchUnanswered() instead",
  );
  return [];
}

export function saveUnanswered(_items: UnansweredQuestion[]): void {
  console.warn(
    "[knowledgeStore] saveUnanswered() is deprecated; use resolveUnansweredQuestion() instead",
  );
}
