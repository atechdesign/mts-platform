import React, { useState, useRef, useEffect, useCallback } from "react";
import { useLocation } from "wouter";
import {
  X,
  Send,
  Bot,
  ChevronDown,
  ChevronLeft,
  Loader2,
  Sparkles,
  Trash2,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { usePreference } from "@/hooks/usePreference";
import { addUnansweredQuestion } from "@/lib/knowledgeStore";

// One-time cleanup of legacy localStorage keys
if (typeof window !== "undefined") {
  try {
    localStorage.removeItem("mts_chat_history"); // allowed: one-time legacy cleanup
    localStorage.removeItem("mts_chatbot_tucked"); // allowed: one-time legacy cleanup
  } catch { /* ignore */ }
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  ts: number;
}

interface AuthUser {
  name: string;
  role: string;
  email: string;
  roleDisplayLao?: string | null;
  roleDisplayEn?: string | null;
  department?: string;
  // For company-scoped users — required so backend AI tools can filter to
  // their own data (quotas, manifests, revenue, etc.).
  tin?: string;
}

function getBaseUrl() {
  return import.meta.env.BASE_URL?.replace(/\/$/, "") || "";
}

function getQuickReplies(
  role: string,
  page: string,
): { label: string; value: string }[] {
  const lowerRole = role.toLowerCase();
  const pageReplies: { label: string; value: string }[] = [];

  // ----- Page-specific shortcuts -----
  if (page.includes("transport-manifest") || page.includes("vehicle-tracking")) {
    pageReplies.push(
      {
        label: "🚚 ລົດເກີນນ້ຳໜັກ",
        value: "ສະຫຼຸບລົດທີ່ນ້ຳໜັກເກີນໃຫ້ຂ້ອຍ",
      },
      {
        label: "📋 ຮ່າງລາຍງານ Manifest",
        value: "ຮ່າງລາຍງານ Transport Manifest ສຳລັບມື້ນີ້",
      },
      {
        label: "⚠️ Manifest ຜິດພາດ",
        value: "Manifest ທີ່ຍັງມີຂໍ້ຜິດພາດວັນນີ້",
      },
    );
  }
  if (page.includes("wallet") || page.includes("company")) {
    pageReplies.push(
      { label: "💰 ຍອດເງິນ Wallet", value: "ກວດສອບຍອດເງິນ Wallet ປັດຈຸບັນ" },
      { label: "📄 ຂໍໂຄຕ້າ", value: "ຂັ້ນຕອນການຍື່ນໃບຂໍໂຄຕ້າແມ່ນຫຍັງ?" },
      { label: "📅 ກຳນົດຊຳລະ", value: "ວັນທີຄົບກຳນົດຊຳລະພາສີຄັ້ງຕໍ່ໄປ" },
    );
  }
  if (page.includes("quota") || page.includes("production")) {
    pageReplies.push(
      {
        label: "📊 ໂຄຕ້າຄົງເຫຼືອ",
        value: "ສະຫຼຸບໂຄຕ້າທີ່ຍັງເຫຼືອໃຫ້ຂ້ອຍ",
      },
      {
        label: "✅ ລໍຖ້າອະນຸມັດ",
        value: "ສະຫຼຸບຄຳຂໍໂຄຕ້າທີ່ລໍຖ້າອະນຸມັດ",
      },
    );
  }
  if (
    page.includes("tax") ||
    page.includes("revenue") ||
    page.includes("customs") ||
    page.includes("royalty")
  ) {
    pageReplies.push(
      { label: "💵 ສະຫຼຸບລາຍຮັບ", value: "ສະຫຼຸບຍອດລາຍຮັບລວມໃຫ້ຂ້ອຍ" },
      { label: "⚠️ ຄ້າງຊຳລະ", value: "ມີບໍລິສັດໃດທີ່ຄ້າງຊຳລະພັນທະ?" },
      {
        label: "📈 ປຽບທຽບເດືອນ",
        value: "ປຽບທຽບລາຍຮັບເດືອນນີ້ກັບເດືອນກ່ອນ",
      },
    );
  }
  if (page.includes("drone") || page.includes("field-maps") || page.includes("concession")) {
    pageReplies.push(
      { label: "🛸 ຜົນ Drone ຫຼ້າສຸດ", value: "ສະຫຼຸບການສຳຫຼວດ Drone ຫຼ້າສຸດ" },
      { label: "🗺️ ສຳປະທານໃໝ່", value: "ສະຫຼຸບການສຳຫຼວດແຫຼ່ງແຮ່ໃໝ່" },
    );
  }
  if (page.includes("kpi") || page.includes("staff")) {
    pageReplies.push(
      { label: "📊 KPI ທີມ", value: "ວິເຄາະ KPI ທີມງານໃຫ້ຂ້ອຍ" },
    );
  }
  if (page.includes("alert") || page.includes("audit")) {
    pageReplies.push(
      { label: "🔔 ແຈ້ງເຕືອນຫຼ້າສຸດ", value: "ສະຫຼຸບການແຈ້ງເຕືອນຫຼ້າສຸດ" },
    );
  }

  // ----- Role-specific shortcuts -----
  const roleReplies: { label: string; value: string }[] = [];
  if (lowerRole.includes("ບໍລິສັດ") || lowerRole === "company") {
    roleReplies.push(
      { label: "📄 ຂໍໂຄຕ້າ", value: "ຂັ້ນຕອນການຍື່ນໃບຂໍໂຄຕ້າແມ່ນຫຍັງ?" },
      { label: "💰 ຍອດ Wallet", value: "ກວດສອບຍອດເງິນ Wallet" },
      { label: "🚚 ອອກ Manifest", value: "ວິທີອອກໃບກຳກັບຂົນສົ່ງ?" },
      { label: "📦 ສະຕັອກແຮ່", value: "ສະຕັອກແຮ່ໃນສາງປັດຈຸບັນ" },
      { label: "🧾 ຮ່າງໃບແຈ້ງ", value: "ຊ່ວຍຮ່າງໃບແຈ້ງການຂົນສົ່ງແຮ່" },
    );
  } else if (lowerRole.includes("ທໍລະນີ") || lowerRole.includes("dgm")) {
    roleReplies.push(
      { label: "🚚 ກວດ WIM", value: "ສະຫຼຸບດ່ານ WIM ວັນນີ້" },
      { label: "📊 KPI ທີມ", value: "ວິເຄາະ KPI ທີມງານໃຫ້ຂ້ອຍ" },
      { label: "🛸 ຂໍ້ມູນ Drone", value: "ສະຫຼຸບການສຳຫຼວດ Drone ຫຼ້າສຸດ" },
      { label: "✅ ລໍອະນຸມັດ", value: "ສະຫຼຸບຄຳຂໍໂຄຕ້າທີ່ລໍຖ້າອະນຸມັດ" },
      { label: "⚠️ ກໍລະນີລະເມີດ", value: "ກໍລະນີລະເມີດທີ່ຕ້ອງດຳເນີນຄະດີ" },
    );
  } else if (lowerRole.includes("ສ່ວຍ") || lowerRole.includes("ອາກອນ") || lowerRole.includes("tax")) {
    roleReplies.push(
      { label: "💵 ລາຍຮັບມື້ນີ້", value: "ສະຫຼຸບລາຍຮັບພາສີມື້ນີ້" },
      { label: "🔗 LIFMIS Status", value: "ສະຖານະການເຊື່ອມຕໍ່ LIFMIS/CMS?" },
      { label: "⚠️ ຄ້າງຊຳລະ", value: "ສະຫຼຸບບໍລິສັດທີ່ຄ້າງຊຳລະ" },
      { label: "🏢 ແຍກບໍລິສັດ", value: "ສະຫຼຸບລາຍຮັບແຍກຕາມບໍລິສັດ" },
      { label: "📜 ໃບແຈ້ງເສຍພາສີ", value: "ສ້າງໃບແຈ້ງເສຍພາສີ" },
    );
  } else if (
    lowerRole.includes("ລັດຖະມົນຕີ") ||
    lowerRole.includes("minister") ||
    lowerRole.includes("exec")
  ) {
    roleReplies.push(
      { label: "📊 Executive Summary", value: "ສະຫຼຸບ Executive Dashboard" },
      { label: "💰 ລາຍຮັບລວມ", value: "ສະຫຼຸບລາຍຮັບລວມຂອງລັດ" },
      { label: "📈 KPI ລວມ", value: "ສະຫຼຸບ KPI ລວມຂອງລະບົບ" },
    );
  } else {
    roleReplies.push(
      {
        label: "📊 ສະຫຼຸບ Dashboard",
        value: "ສະຫຼຸບ Dashboard ປັດຈຸບັນໃຫ້ຂ້ອຍ",
      },
      { label: "❓ ຄຳຖາມ MTS", value: "ລະບົບ MTS ຊ່ວຍໄດ້ຫຍັງ?" },
      { label: "📋 ຮ່າງລາຍງານ", value: "ຊ່ວຍຮ່າງລາຍງານສະຫຼຸບ" },
      { label: "📚 ຄູ່ມືການໃຊ້ງານ", value: "ຄູ່ມືການໃຊ້ງານລະບົບ MTS" },
    );
  }

  const seen = new Set<string>();
  const all = [...pageReplies, ...roleReplies].filter((r) => {
    if (seen.has(r.label)) return false;
    seen.add(r.label);
    return true;
  });
  // Show up to 6 quick replies — gives users more options without flooding the UI.
  return all.slice(0, 6);
}

function getRoleDisplay(
  user:
    | {
        role?: string | null;
        roleDisplayLao?: string | null;
        roleDisplayEn?: string | null;
      }
    | string
    | null
    | undefined,
): string {
  // Guard against undefined/null slugs — a partial or legacy `mts_auth`
  // object with no `role` used to crash the whole app here (s.startsWith).
  const prettifySlug = (s: string | null | undefined): string => {
    if (!s) return "";
    if (!s.startsWith("custom_")) return s;
    const parts = s.split("_");
    if (parts.length < 3) return s;
    return parts.slice(1, -1).join(" ");
  };
  if (user && typeof user === "object") {
    return (
      user.roleDisplayLao ||
      user.roleDisplayEn ||
      prettifySlug(user.role) ||
      ""
    );
  }
  const map: Record<string, string> = {
    Admin: "Admin",
    "Super Admin": "Super Admin",
    Manager: "ຜູ້ຈັດການ",
    Officer: "ເຈົ້າໜ້າທີ່",
  };
  return map[user ?? ""] || prettifySlug(user);
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString("lo-LA", { hour: "2-digit", minute: "2-digit" });
}

function TypingDots() {
  return (
    <span className="inline-flex items-center gap-[3px] h-4">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-[5px] h-[5px] rounded-full bg-[#3b82f6] animate-bounce"
          style={{ animationDelay: `${i * 0.15}s`, animationDuration: "0.8s" }}
        />
      ))}
    </span>
  );
}

/**
 * Render a single line with **bold**, `code` inline marks expanded into
 * React nodes. Tiny ad-hoc parser — full markdown libs are overkill for
 * the kinds of formatting the bot produces.
 */
function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  // Match **bold** OR `code` — first match wins
  const re = /(\*\*([^*]+)\*\*|`([^`]+)`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    if (match[2] !== undefined) {
      parts.push(
        <strong key={`b${key++}`} className="font-semibold">
          {match[2]}
        </strong>,
      );
    } else if (match[3] !== undefined) {
      parts.push(
        <code
          key={`c${key++}`}
          className="px-1 py-0.5 rounded bg-black/10 dark:bg-white/10 font-mono text-[12px]"
        >
          {match[3]}
        </code>,
      );
    }
    lastIndex = re.lastIndex;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

/**
 * Render the bot/user message body. Supports:
 *   - **bold**, `inline code`
 *   - numbered list lines: `1. ...`
 *   - bullet list lines: `- ...` / `* ...` / `• ...`
 *   - headers `# Heading` / `## Subhead`
 *   - blank lines → spacing
 * Lines that don't match any pattern just render as a paragraph.
 */
function MessageContent({ text, isUser }: { text: string; isUser: boolean }) {
  if (!text) return null;
  // Split into blocks: numbered+bullet list lines stay as siblings; the
  // rendering logic groups consecutive list items into <ol>/<ul> below.
  const lines = text.split("\n");
  const blocks: React.ReactNode[] = [];
  let listBuf: { kind: "ol" | "ul"; items: string[] } | null = null;

  function flushList(idx: number) {
    if (!listBuf) return;
    const Tag = listBuf.kind;
    blocks.push(
      <Tag
        key={`l${idx}`}
        className={`my-1 pl-5 ${listBuf.kind === "ol" ? "list-decimal" : "list-disc"} space-y-0.5`}
      >
        {listBuf.items.map((item, i) => (
          <li key={i}>{renderInline(item)}</li>
        ))}
      </Tag>,
    );
    listBuf = null;
  }

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trimEnd();
    const numbered = /^\s*(\d+)\.\s+(.*)$/.exec(line);
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const h2 = /^##\s+(.*)$/.exec(line);
    const h1 = /^#\s+(.*)$/.exec(line);

    if (numbered) {
      if (!listBuf || listBuf.kind !== "ol") {
        flushList(idx);
        listBuf = { kind: "ol", items: [] };
      }
      listBuf.items.push(numbered[2]);
      return;
    }
    if (bullet) {
      if (!listBuf || listBuf.kind !== "ul") {
        flushList(idx);
        listBuf = { kind: "ul", items: [] };
      }
      listBuf.items.push(bullet[1]);
      return;
    }
    flushList(idx);

    if (h1) {
      blocks.push(
        <p key={idx} className="font-bold text-[14px] mt-1 mb-1">
          {renderInline(h1[1])}
        </p>,
      );
      return;
    }
    if (h2) {
      blocks.push(
        <p key={idx} className="font-semibold text-[13px] mt-1 mb-0.5">
          {renderInline(h2[1])}
        </p>,
      );
      return;
    }
    if (line.trim() === "") {
      blocks.push(<div key={idx} className="h-1" />);
      return;
    }
    blocks.push(
      <p key={idx} className="leading-relaxed">
        {renderInline(line)}
      </p>,
    );
  });
  flushList(lines.length);

  return (
    <div
      className={`text-sm ${isUser ? "" : "[&_strong]:text-[#2563eb] dark:[&_strong]:text-[#60a5fa]"}`}
    >
      {blocks}
    </div>
  );
}

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"} mb-3`}>
      {!isUser && (
        <div className="w-7 h-7 rounded-full bg-[#2563eb] flex items-center justify-center mr-2 flex-shrink-0 mt-0.5">
          <Bot size={14} className="text-white" />
        </div>
      )}
      <div
        className={`max-w-[78%] ${isUser ? "items-end" : "items-start"} flex flex-col`}
      >
        <div
          className={`px-3 py-2 rounded-[14px] leading-relaxed ${
            isUser
              ? "bg-[#2563eb] text-white rounded-br-[4px]"
              : "bg-[#f1f5f9] dark:bg-[#1e2235] text-[#1e293b] dark:text-[#e2e8f0] rounded-bl-[4px]"
          }`}
          style={{
            fontFamily: "'Noto Sans Lao', 'Phetsarath OT', Inter, sans-serif",
          }}
        >
          <MessageContent text={msg.content} isUser={isUser} />
        </div>
        <span className="text-[10px] text-[#94a3b8] mt-0.5 px-1">
          {formatTime(msg.ts)}
        </span>
      </div>
    </div>
  );
}

// Maximum messages to request from the server on load
const CHAT_HISTORY_LIMIT = 50;

export function MTSChatbot() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  // Fullscreen toggle — when on, the panel expands to fill the viewport
  // so the user has more room for long Q/A.
  const [fullscreen, setFullscreen] = useState(false);
  // Tucked / peek state — persisted via user_preferences.
  const [tucked, setTuckedPref] = usePreference<boolean>("chatbot_tucked", false);
  const setTucked = (v: boolean) => setTuckedPref(v);

  // Esc key exits fullscreen back to docked panel (still open).
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [location] = useLocation();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Fetch chat history from DB on first open
  const { data: historyData } = useQuery<{ data: Array<{ id: number; role: string; content: string; createdAt: string }> }>({
    queryKey: ["/api/chat-history", CHAT_HISTORY_LIMIT],
    queryFn: async () => {
      const res = await fetch(`/api/chat-history?limit=${CHAT_HISTORY_LIMIT}`, { credentials: "include" });
      if (!res.ok) return { data: [] };
      return res.json();
    },
    enabled: open && !historyLoaded,
    staleTime: Infinity,
  });

  // Persist a single message to the DB (fire-and-forget)
  const postMessage = useMutation({
    mutationFn: async (msg: { role: string; content: string }) => {
      await fetch("/api/chat-history", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(msg),
      });
    },
  });

  // Clear chat history from DB
  const deleteHistory = useMutation({
    mutationFn: async () => {
      await fetch("/api/chat-history", { method: "DELETE", credentials: "include" });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/chat-history"] });
      setHistoryLoaded(false);
    },
  });

  useEffect(() => {
    try {
      const stored = localStorage.getItem("mts_auth"); // allowed: auth session state — must be local
      if (stored) setUser(JSON.parse(stored));
    } catch (err) { console.warn("[Ignored Error]", err); }
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail) return;
      setUser(detail);
      // If the user hasn't sent anything yet (only the auto-greeting is in the
      // history), regenerate it so a freshly-arrived roleDisplayLao replaces
      // the raw role slug interpolated into the cached greeting string.
      setMessages((prev) =>
        prev.length === 1 && prev[0]?.id === "greeting"
          ? [
              {
                id: "greeting",
                role: "assistant",
                content: `ສະບາຍດີ ທ່ານ ${detail.name}! ຂ້ອຍແມ່ນ MTS Smart Assistant ພ້ອມຊ່ວຍທ່ານ ${getRoleDisplay(detail)} ໃນທຸກຄຳຖາມ. ຂ້ອຍຊ່ວຍຫຍັງໄດ້?`,
                ts: Date.now(),
              },
            ]
          : prev,
      );
    };
    window.addEventListener("mts-auth-refreshed", handler);
    return () => window.removeEventListener("mts-auth-refreshed", handler);
  }, []);

  // Populate messages from DB history on first open, then show greeting if empty
  useEffect(() => {
    if (!historyLoaded && historyData) {
      const dbMessages: Message[] = (historyData.data ?? []).map((r) => ({
        id: String(r.id),
        role: r.role as "user" | "assistant",
        content: r.content,
        ts: new Date(r.createdAt).getTime(),
      }));
      if (dbMessages.length === 0 && user) {
        setMessages([
          {
            id: "greeting",
            role: "assistant",
            content: `ສະບາຍດີ ທ່ານ ${user.name}! ຂ້ອຍແມ່ນ MTS Smart Assistant ພ້ອມຊ່ວຍທ່ານ ${getRoleDisplay(user)} ໃນທຸກຄຳຖາມ. ຂ້ອຍຊ່ວຍຫຍັງໄດ້?`,
            ts: Date.now(),
          },
        ]);
      } else {
        setMessages(dbMessages);
      }
      setHistoryLoaded(true);
    }
  }, [historyData, historyLoaded, user]);

  // Show greeting when opened fresh (no history loaded yet and user just arrived)
  useEffect(() => {
    if (open && historyLoaded && messages.length === 0 && user) {
      setMessages([
        {
          id: "greeting",
          role: "assistant",
          content: `ສະບາຍດີ ທ່ານ ${user.name}! ຂ້ອຍແມ່ນ MTS Smart Assistant ພ້ອມຊ່ວຍທ່ານ ${getRoleDisplay(user)} ໃນທຸກຄຳຖາມ. ຂ້ອຍຊ່ວຍຫຍັງໄດ້?`,
          ts: Date.now(),
        },
      ]);
    }
  }, [open, historyLoaded, user]);

  // Clear chat history — DELETE from DB and reset in-memory state.
  async function clearChat() {
    if (!confirm("ລົບປະຫວັດການສົນທະນາທັງໝົດ?")) return;
    await deleteHistory.mutateAsync();
    if (user) {
      setMessages([
        {
          id: "greeting",
          role: "assistant",
          content: `ສະບາຍດີ ທ່ານ ${user.name}! ຂ້ອຍແມ່ນ MTS Smart Assistant ພ້ອມຊ່ວຍທ່ານ ${getRoleDisplay(user)} ໃນທຸກຄຳຖາມ. ຂ້ອຍຊ່ວຍຫຍັງໄດ້?`,
          ts: Date.now(),
        },
      ]);
    } else {
      setMessages([]);
    }
  }

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || streaming) return;
      const userMsg: Message = {
        id: Date.now().toString(),
        role: "user",
        content: text,
        ts: Date.now(),
      };
      const updatedMessages = [...messages, userMsg];
      setMessages(updatedMessages);
      setInput("");
      setStreaming(true);

      // Persist user message to DB (fire-and-forget)
      postMessage.mutate({ role: "user", content: text });

      const assistantId = (Date.now() + 1).toString();
      setMessages((prev) => [
        ...prev,
        { id: assistantId, role: "assistant", content: "", ts: Date.now() },
      ]);

      const ctrl = new AbortController();
      abortRef.current = ctrl;
      let accumulated = "";

      try {
        const base = getBaseUrl();
        const res = await fetch(`${base}/api/ai/chat`, { credentials: "include",
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: ctrl.signal,
          body: JSON.stringify({
            messages: updatedMessages.map((m) => ({
              role: m.role,
              content: m.content,
            })),
            userRole: user?.role || "",
            userName: user?.name || "",
            userTin: user?.tin || "",
            currentPage: location,
            // knowledgeContext is now built by the backend (ai-chat.ts)
            // via DB full-text search over ai_knowledge_entries. Backend
            // also runs live tools (Phase 5) when the question needs DB data.
          }),
        });

        if (!res.ok || !res.body) {
          throw new Error("API error");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6);
              if (data === "[DONE]") break;
              try {
                const parsed = JSON.parse(data);
                if (parsed.content) {
                  accumulated += parsed.content;
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === assistantId ? { ...m, content: accumulated } : m,
                    ),
                  );
                }
              } catch (err) { console.warn("[Ignored Error]", err); }
            }
          }
        }

        // Persist completed assistant response to DB (fire-and-forget)
        if (accumulated) {
          postMessage.mutate({ role: "assistant", content: accumulated });
        }
      } catch (err: any) {
        if (err.name !== "AbortError") {
          const errContent = "ຂໍໂທດ, ເກີດຂໍ້ຜິດພາດ. ກະລຸນາລອງໃໝ່ອີກຄັ້ງ.";
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? { ...m, content: errContent }
                : m,
            ),
          );
        }
      } finally {
        setStreaming(false);
        abortRef.current = null;
      }
    },
    [messages, streaming, user, location],
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  };

  // quickReplies derivation removed — the chips that consumed it were
  // taken out of the JSX at the user's request. `getQuickReplies` is
  // kept around so we can re-enable suggestions in the future without
  // re-deriving the role/page mapping logic from scratch.
  void getQuickReplies;

  if (!user) return null;

  return (
    <>
      {/* Floating launcher — round bot button when expanded, with a small
          X close handle that appears on hover at the top-right corner.
          Hidden entirely when the chat is open or when the user has
          tucked it away. */}
      {!tucked && (
        <div
          className={`fixed bottom-12 right-6 z-[9999] transition-all duration-300 ${
            open
              ? "scale-0 opacity-0 pointer-events-none"
              : "scale-100 opacity-100"
          }`}
        >
          <div className="relative group">
            {/* Pulsing halo — sits behind the button so the click target
                stays exactly 56×56 px. The slow pulse signals "click me"
                without being annoying. Disabled on hover so the lift
                effect on the button reads cleanly. */}
            <span
              aria-hidden
              className="absolute inset-0 rounded-full bg-[#4f46e5]/30 animate-ping group-hover:hidden"
              style={{ animationDuration: "2.5s" }}
            />
            {/* Soft outer glow — bloomed using a blurred radial — gives
                the FAB a premium "presence" without an overt drop shadow
                that fights the colored background. */}
            <span
              aria-hidden
              className="absolute inset-0 rounded-full opacity-60 group-hover:opacity-100 transition-opacity duration-300 -z-10 blur-xl"
              style={{
                background:
                  "radial-gradient(circle, #4f46e5 0%, #2563eb 60%, transparent 80%)",
              }}
            />
            <button
              onClick={() => setOpen(true)}
              title="MTS Smart Assistant"
              className="relative w-14 h-14 rounded-full active:scale-95 transition-all duration-200 flex items-center justify-center hover:scale-110"
              style={{
                // Indigo→blue→violet gradient for a modern AI vibe.
                background:
                  "linear-gradient(135deg, #6366f1 0%, #2563eb 50%, #7c3aed 100%)",
                // Multi-layer shadow: a soft ambient halo + a tighter
                // contact shadow. Both use the button's indigo so the
                // glow reads as "from the button" rather than "below it".
                boxShadow:
                  "0 12px 32px -8px rgba(79, 70, 229, 0.55), 0 6px 14px -4px rgba(37, 99, 235, 0.45), inset 0 1px 0 0 rgba(255, 255, 255, 0.25)",
                border: "1px solid rgba(255,255,255,0.15)",
              }}
              data-testid="btn-chatbot-launcher"
            >
              <Bot
                size={26}
                className="text-white drop-shadow-sm group-hover:scale-110 transition-transform duration-200"
              />
              {/* Online status dot — hidden on hover so the X close
                  button has clean room to render at the corner. */}
              <span className="absolute top-0 right-0 w-3.5 h-3.5 bg-[#22c55e] rounded-full border-2 border-white shadow-md animate-pulse group-hover:opacity-0 transition-opacity" />
            </button>
            {/* X close handle — top-right of the bot, hidden by default,
                fades in on hover. Clicking it tucks the bot away. */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setTucked(true);
              }}
              title="ເຊື່ອງ AI Chatbot"
              className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-[#fef2f2] hover:border-[#fecaca] shadow-md z-10"
              data-testid="btn-chatbot-tuck"
            >
              <X size={12} className="text-[#64748b]" />
            </button>
          </div>
        </div>
      )}

      {/* Tucked state — the bot button is gone, replaced by a small
          back-arrow tab pinned to the right edge. Clicking restores the
          full bot button. */}
      {tucked && !open && (
        <button
          onClick={() => setTucked(false)}
          title="ສະແດງ AI Chatbot"
          aria-label="ສະແດງ AI Chatbot"
          className="fixed bottom-12 right-0 z-[9999] w-7 h-12 rounded-l-xl bg-[#2563eb] hover:bg-[#1d4ed8] flex items-center justify-center shadow-lg active:scale-95 transition-all duration-300 animate-in slide-in-from-right-4"
          style={{ border: "none" }}
          data-testid="btn-chatbot-untuck"
        >
          <ChevronLeft size={16} className="text-white" />
        </button>
      )}

      {/* Backdrop — only visible in fullscreen so a click outside closes
          fullscreen mode (keeps the panel docked). */}
      {open && fullscreen && (
        <div
          className="fixed inset-0 z-[9998] bg-black/40 backdrop-blur-sm transition-opacity duration-300"
          onClick={() => setFullscreen(false)}
        />
      )}

      <div
        className={`fixed z-[9999] flex flex-col transition-all duration-300 bg-white dark:bg-[#131627] border border-[#e2e8f0] dark:border-[#2d3348] ${
          fullscreen
            ? "inset-4 sm:inset-8 origin-center"
            : "bottom-12 right-6 w-[360px] origin-bottom-right"
        } ${
          open
            ? "scale-100 opacity-100"
            : "scale-75 opacity-0 pointer-events-none"
        }`}
        style={{
          height: fullscreen ? undefined : "520px",
          maxWidth: fullscreen ? "1200px" : undefined,
          marginLeft: fullscreen ? "auto" : undefined,
          marginRight: fullscreen ? "auto" : undefined,
          borderRadius: fullscreen ? "16px" : "20px",
          overflow: "hidden",
          boxShadow: fullscreen
            ? "0 25px 60px -15px rgba(15, 23, 42, 0.35)"
            : "none",
        }}
      >
        <div className="mts-chatbot-root" style={{ display: "contents" }}>
          <div
            className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex-shrink-0"
            style={{
              background: "#2563eb",
              fontFamily: "'Noto Sans Lao', 'Phetsarath OT', Inter, sans-serif",
            }}
          >
            {/* Title cluster — shrinkable so the action cluster on the
                right is always fully visible. */}
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <Bot size={16} className="text-white" />
              </div>
              <div className="min-w-0">
                <p className="text-white font-semibold text-sm leading-tight truncate">
                  MTS Smart Assistant
                </p>
                <p className="text-blue-100 text-[11px] leading-tight truncate">
                  ສະບາຍດີ {user.name} ({getRoleDisplay(user)})
                </p>
              </div>
            </div>
            {/* Action cluster — never shrinks, so trash / fullscreen /
                close all stay reachable even on narrow panels. */}
            <div className="flex items-center gap-1 shrink-0">
              <span className="flex items-center gap-1 text-[10px] text-blue-100 bg-white/10 px-2 py-0.5 rounded-full shrink-0">
                <Sparkles size={10} />
                AI
              </span>
              <button
                onClick={clearChat}
                title="ລົບປະຫວັດການສົນທະນາ"
                className="ml-1 w-7 h-7 rounded-full hover:bg-white/20 flex items-center justify-center transition-colors shrink-0"
              >
                <Trash2 size={14} className="text-white" />
              </button>
              <button
                onClick={() => setFullscreen((v) => !v)}
                title={fullscreen ? "ອອກຈາກໂໝດເຕັມຈໍ" : "ຂະຫຍາຍເຕັມຈໍ"}
                className="ml-0.5 w-7 h-7 rounded-full hover:bg-white/20 flex items-center justify-center transition-colors shrink-0"
                data-testid="btn-chatbot-fullscreen"
              >
                {fullscreen ? (
                  <Minimize2 size={14} className="text-white" />
                ) : (
                  <Maximize2 size={14} className="text-white" />
                )}
              </button>
              <button
                onClick={() => {
                  setOpen(false);
                  setFullscreen(false);
                }}
                title="ປິດ"
                aria-label="ປິດ"
                className="ml-0.5 w-7 h-7 rounded-full hover:bg-white/20 flex items-center justify-center transition-colors shrink-0"
                data-testid="btn-chatbot-close"
              >
                <ChevronDown size={16} className="text-white" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 overflow-y-auto px-3 py-3 scrollbar-thin scrollbar-thumb-[#e2e8f0] dark:scrollbar-thumb-[#2d3348]"
            style={{ background: "transparent" }}
          >
            {messages.map((msg, idx) => {
              const isLast = idx === messages.length - 1;
              const isStreaming =
                isLast && streaming && msg.role === "assistant";
              return (
                <div key={msg.id}>
                  {msg.content === "" && isStreaming ? (
                    <div className="flex justify-start mb-3">
                      <div className="w-7 h-7 rounded-full bg-[#2563eb] flex items-center justify-center mr-2 flex-shrink-0 mt-0.5">
                        <Bot size={14} className="text-white" />
                      </div>
                      <div className="px-3 py-2 rounded-[14px] rounded-bl-[4px] bg-[#f1f5f9] dark:bg-[#1e2235]">
                        <TypingDots />
                      </div>
                    </div>
                  ) : (
                    <MessageBubble msg={msg} />
                  )}
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>

          {/* Suggested quick-reply chips removed at the user's request —
              they were noisy in the assistant box. The input field below
              remains the primary way to start a conversation. */}

          <div className="px-3 pb-3 flex-shrink-0 border-t border-[#e2e8f0] dark:border-[#2d3348]">
            <div className="flex items-center gap-2 pt-2">
              <input
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={streaming}
                placeholder="ພິມຄຳຖາມ..."
                className="flex-1 h-9 px-3 rounded-[10px] text-sm bg-[#f8faff] dark:bg-[#1e2235] border border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-[#e2e8f0] placeholder-[#94a3b8] outline-none focus:border-[#2563eb] transition-colors"
                style={{
                  fontFamily:
                    "'Noto Sans Lao', 'Phetsarath OT', Inter, sans-serif",
                  boxShadow: "none",
                }}
              />
              <button
                onClick={() => sendMessage(input)}
                disabled={!input.trim() || streaming}
                className="w-9 h-9 rounded-[10px] bg-[#2563eb] hover:bg-[#1d4ed8] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors flex-shrink-0"
                style={{ boxShadow: "none", border: "none" }}
              >
                {streaming ? (
                  <Loader2 size={15} className="text-white animate-spin" />
                ) : (
                  <Send size={15} className="text-white" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
