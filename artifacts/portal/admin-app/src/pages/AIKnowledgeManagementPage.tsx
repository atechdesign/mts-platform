import { useState, useRef, useEffect } from "react";
import { useLocation } from "wouter";
import { normalizeSearchText } from "@admin/lib/searchText";
import { formatNumber } from "@admin/lib/utils";
import {
  BrainCircuitIcon,
  PlusIcon,
  PencilIcon,
  Trash2Icon,
  SendIcon,
  CheckCircle2Icon,
  XCircleIcon,
  EyeIcon,
  BookOpenIcon,
  MessageSquareIcon,
  BarChart3Icon,
  SearchIcon,
  ExternalLinkIcon,
  RefreshCwIcon,
  ChevronRightIcon,
  Sparkles,
} from "lucide-react";
import {
  type KnowledgeEntry,
  type KnowledgeCategory,
  type KnowledgeTargetRole,
  type UnansweredQuestion,
  fetchKnowledge,
  createKnowledgeEntry,
  updateKnowledgeEntry,
  deleteKnowledgeEntry,
  togglePublishEntry,
  fetchUnanswered,
  resolveUnansweredQuestion,
} from "@admin/lib/knowledgeStore";

type PageTab = "list" | "editor" | "monitor";

const CATEGORIES: {
  key: KnowledgeCategory | "all";
  lo: string;
  en: string;
  color: string;
}[] = [
  { key: "all", lo: "ທັງໝົດ", en: "All", color: "bg-[#eef2ff] text-[#4f46e5]" },
  {
    key: "quota",
    lo: "ໂຄຕ້າ",
    en: "Quota",
    color: "bg-emerald-50 text-emerald-700",
  },
  {
    key: "sales",
    lo: "ການຈຳໜ່າຍ",
    en: "Sales",
    color: "bg-blue-50 text-blue-700",
  },
  {
    key: "transport",
    lo: "ເຄື່ອນຍ້າຍແຮ່ທາດ",
    en: "Transport",
    color: "bg-orange-50 text-orange-700",
  },
  {
    key: "other",
    lo: "ອື່ນໆ",
    en: "Other",
    color: "bg-slate-100 text-slate-600",
  },
];

const ROLES: { key: KnowledgeTargetRole; lo: string; en: string }[] = [
  { key: "all", lo: "ທັງໝົດ", en: "All Roles" },
  { key: "company", lo: "ບໍລິສັດ", en: "Company" },
  { key: "dgm", lo: "DGM", en: "DGM" },
];

const ROUTES = [
  { route: "/quota-management", label: "ໜ້າຈັດການໂຄຕ້າ" },
  { route: "/transport-manifest", label: "ໜ້າ Transport Manifest" },
  { route: "/production-report", label: "ໜ້າລາຍງານການຜະລິດ" },
  { route: "/mineral-declaration", label: "ໜ້າແຈ້ງຈຳໜ່າຍ" },
  { route: "/company-wallet", label: "ໜ້າ Wallet ບໍລິສັດ" },
];

function catBadge(cat: KnowledgeCategory) {
  const c = CATEGORIES.find((x) => x.key === cat);
  return c ? (
    <span
      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${c.color}`}
    >
      {c.lo}
    </span>
  ) : null;
}

function roleBadge(role: KnowledgeTargetRole) {
  const colors: Record<KnowledgeTargetRole, string> = {
    all: "bg-[#eef2ff] text-[#4f46e5]",
    company: "bg-emerald-50 text-emerald-700",
    dgm: "bg-amber-50 text-amber-700",
  };
  const label = ROLES.find((r) => r.key === role)?.lo ?? role;
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${colors[role]}`}
    >
      {label}
    </span>
  );
}

const statusBadge = (s: string) =>
  s === "published" ? (
    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700">
      ເຜີຍແຜ່
    </span>
  ) : (
    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500">
      Draft
    </span>
  );

const CARD =
  "bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-[20px] shadow-none";
const INPUT_CLS =
  "w-full border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl px-3 py-2 text-sm bg-white dark:bg-[#16192a] text-[#1e293b] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/40 font-['Phetsarath_OT','Noto_Sans_Lao',sans-serif]";

const blankEntry = (): Omit<
  KnowledgeEntry,
  "id" | "createdAt" | "updatedAt"
> => ({
  title: "",
  titleEn: "",
  category: "quota",
  targetRole: "all",
  content: "",
  referenceRoute: "",
  referenceLabel: "",
  status: "draft",
});

export function AIKnowledgeManagementPage() {
  const [, navigate] = useLocation();
  const [tab, setTab] = useState<PageTab>("list");
  const [catFilter, setCatFilter] = useState<KnowledgeCategory | "all">("all");
  const [search, setSearch] = useState("");
  const [entries, setEntries] = useState<KnowledgeEntry[]>([]);
  const [unanswered, setUnanswered] = useState<UnansweredQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<KnowledgeEntry | null>(null);
  const [form, setForm] = useState(blankEntry());
  // ID of an unanswered question we're currently turning into a knowledge
  // entry. Set when admin clicks "ຝຶກ" on an unanswered question; cleared
  // on save (after we mark the UQ resolved) or on tab change.
  const [trainingFromUQ, setTrainingFromUQ] = useState<string | null>(null);
  const [refreshingUQ, setRefreshingUQ] = useState(false);
  const [previewMessages, setPreviewMessages] = useState<
    { role: "user" | "ai"; text: string }[]
  >([]);
  const [previewInput, setPreviewInput] = useState("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const previewEndRef = useRef<HTMLDivElement>(null);

  // Initial load from backend
  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const [kb, uq] = await Promise.all([
          fetchKnowledge(),
          fetchUnanswered(),
        ]);
        if (!cancelled) {
          setEntries(kb);
          setUnanswered(uq);
        }
      } catch (err) {
        console.error("[ai-knowledge] initial load failed", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function refresh() {
    try {
      const [kb, uq] = await Promise.all([fetchKnowledge(), fetchUnanswered()]);
      setEntries(kb);
      setUnanswered(uq);
    } catch (err) {
      console.error("[ai-knowledge] refresh failed", err);
    }
  }

  // Refetch unanswered list — used by the Refresh button on the Monitor
  // tab so admins can see new questions logged by the bot since page load.
  async function refreshUnanswered() {
    setRefreshingUQ(true);
    try {
      const uq = await fetchUnanswered();
      setUnanswered(uq);
    } catch (err) {
      console.error("[ai-knowledge] refreshUnanswered failed", err);
    } finally {
      setRefreshingUQ(false);
    }
  }

  // Auto-refresh unanswered list when entering the Monitor tab so admins
  // always see the latest pending questions without a hard reload.
  useEffect(() => {
    if (tab === "monitor") {
      void refreshUnanswered();
    }
  }, [tab]);

  useEffect(() => {
    previewEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [previewMessages]);

  function openEditor(entry?: KnowledgeEntry) {
    if (entry) {
      setEditing(entry);
      setForm({
        title: entry.title,
        titleEn: entry.titleEn,
        category: entry.category,
        targetRole: entry.targetRole,
        content: entry.content,
        referenceRoute: entry.referenceRoute ?? "",
        referenceLabel: entry.referenceLabel ?? "",
        status: entry.status,
      });
    } else {
      setEditing(null);
      setForm(blankEntry());
    }
    // Clear any in-flight "training from unanswered" link when manually
    // opening the editor for an unrelated entry.
    setTrainingFromUQ(null);
    setTab("editor");
    setPreviewMessages([]);
  }

  async function saveEntry() {
    if (!form.title.trim() || !form.content.trim()) return;
    try {
      let savedId: string;
      if (editing) {
        const updated = await updateKnowledgeEntry(editing.id, form);
        setEntries((prev) =>
          prev.map((e) => (e.id === editing.id ? updated : e)),
        );
        savedId = updated.id;
      } else {
        const created = await createKnowledgeEntry(form);
        setEntries((prev) => [created, ...prev]);
        savedId = created.id;
      }

      // If we were training from an unanswered question, resolve it now and
      // link it back to the new knowledge entry.
      if (trainingFromUQ) {
        try {
          await resolveUnansweredQuestion(trainingFromUQ, "resolved", savedId);
          setUnanswered((prev) =>
            prev.map((q) =>
              q.id === trainingFromUQ
                ? {
                    ...q,
                    resolved: true,
                    status: "resolved",
                    resolvedAt: Date.now(),
                  }
                : q,
            ),
          );
        } catch (err) {
          console.warn("[ai-knowledge] resolve linked UQ failed", err);
        }
        setTrainingFromUQ(null);
      }

      setTab("list");
      setEditing(null);
    } catch (err) {
      console.error("[ai-knowledge] saveEntry failed", err);
      alert("ບໍ່ສາມາດບັນທຶກໄດ້ — ກວດສອບ console");
    }
  }

  async function deleteEntry(id: string) {
    try {
      await deleteKnowledgeEntry(id);
      setEntries((prev) => prev.filter((e) => e.id !== id));
    } catch (err) {
      console.error("[ai-knowledge] deleteEntry failed", err);
    }
  }

  async function togglePublish(id: string) {
    const entry = entries.find((e) => e.id === id);
    if (!entry) return;
    const next = entry.status === "published" ? "draft" : "published";
    try {
      const updated = await togglePublishEntry(id, next);
      setEntries((prev) => prev.map((e) => (e.id === id ? updated : e)));
    } catch (err) {
      console.error("[ai-knowledge] togglePublish failed", err);
    }
  }

  async function resolveUnanswered(id: string) {
    try {
      await resolveUnansweredQuestion(id, "resolved");
      setUnanswered((prev) =>
        prev.map((q) =>
          q.id === id
            ? { ...q, resolved: true, status: "resolved", resolvedAt: Date.now() }
            : q,
        ),
      );
    } catch (err) {
      console.error("[ai-knowledge] resolveUnanswered failed", err);
    }
  }

  function trainFromQuestion(q: UnansweredQuestion) {
    setEditing(null);
    // Pre-fill the editor: use the question itself as the title and best-guess
    // the role scope from the asker's role string. We do NOT mark the UQ as
    // resolved yet — that happens in saveEntry() so cancelling here doesn't
    // lose the question.
    setForm({
      ...blankEntry(),
      title: q.question,
      targetRole:
        q.role.includes("DGM") || normalizeSearchText(q.role).includes("dgm")
          ? "dgm"
          : "company",
    });
    setTrainingFromUQ(q.id);
    setTab("editor");
  }

  async function sendPreview() {
    const msg = previewInput.trim();
    if (!msg || previewLoading) return;
    setPreviewInput("");
    setPreviewMessages((prev) => [...prev, { role: "user", text: msg }]);
    setPreviewLoading(true);

    // Call the real /api/ai/chat endpoint — backend will retrieve knowledge
    // from the DB, so admins see what the bot would actually reply with.
    let reply = "";
    try {
      const apiBase = (import.meta as any).env?.VITE_MTS_API_BASE || "/api";
      const res = await fetch(`${apiBase}/ai/chat`, { credentials: "include",
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [{ role: "user", content: msg }],
          userRole: "admin",
          userName: "Admin Preview",
          currentPage: "/ai-knowledge",
        }),
      });
      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6).trim();
          if (data === "[DONE]") break;
          try {
            const parsed = JSON.parse(data);
            if (parsed.content) reply += parsed.content;
          } catch {
            /* ignore non-JSON */
          }
        }
      }
      if (!reply) {
        reply =
          "ຂ້າພະເຈົ້າຍັງບໍ່ມີຂໍ້ມູນກ່ຽວກັບຄຳຖາມນີ້. ກະລຸນາເພີ່ມຂໍ້ມູນ Training ເພື່ອໃຫ້ AI ຕອບໄດ້ດີຂຶ້ນ.";
      }
    } catch (err) {
      console.error("[ai-knowledge] preview failed", err);
      reply =
        "ບໍ່ສາມາດເຊື່ອມຕໍ່ AI Service — ກວດສອບວ່າ /api/ai/chat ເຮັດວຽກ ແລະ AI_INTEGRATIONS_OPENAI_API_KEY ຖືກກຳນົດໃນ .env";
    }

    setPreviewMessages((prev) => [...prev, { role: "ai", text: reply }]);
    setPreviewLoading(false);
  }

  const filtered = entries.filter((e) => {
    const matchCat = catFilter === "all" || e.category === catFilter;
    const matchSearch =
      !search ||
      normalizeSearchText(e.title).includes(normalizeSearchText(search)) ||
      normalizeSearchText(e.titleEn).includes(normalizeSearchText(search));
    return matchCat && matchSearch;
  });

  const publishedCount = entries.filter((e) => e.status === "published").length;
  const pendingUQ = unanswered.filter((q) => !q.resolved).length;

  const tabBtn = (
    t: PageTab,
    icon: React.ReactNode,
    label: string,
    badge?: number,
  ) => (
    <button
      onClick={() => setTab(t)}
      className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all font-['Phetsarath_OT','Noto_Sans_Lao',sans-serif] ${
        tab === t
          ? "bg-[#4f46e5] text-white shadow-none"
          : "text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235]"
      }`}
    >
      {icon}
      {label}
      {badge != null && badge > 0 && (
        <span className="ml-1 px-1.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none">
          {formatNumber(badge, { maxDecimals: 0 })}
        </span>
      )}
    </button>
  );

  return (
    <div className="pt-[64px] px-3 pb-6 sm:px-6 flex flex-col gap-6 min-h-screen bg-[#f8faff] dark:bg-[#0f111a]">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-[14px] bg-gradient-to-br from-[#4f46e5] to-[#818cf8] flex items-center justify-center shadow-none">
            <BrainCircuitIcon className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#1e293b] dark:text-white font-['Phetsarath_OT','Noto_Sans_Lao',sans-serif]">
              ຈັດການຖານຄວາມຮູ້ AI
            </h1>
            <p className="text-xs text-[#64748b] mt-0.5 font-['Phetsarath_OT','Noto_Sans_Lao',sans-serif]">
              AI Knowledge Management MTS Chatbot Training
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className={`${CARD} px-4 py-2 flex items-center gap-2`}>
            <BookOpenIcon className="w-4 h-4 text-[#4f46e5]" />
            <span className="text-xs font-semibold text-[#1e293b] dark:text-white font-['Phetsarath_OT',sans-serif]">
              {formatNumber(publishedCount, { maxDecimals: 0 })} ທີ່ເຜີຍແຜ່
            </span>
          </div>
          {pendingUQ > 0 && (
            <div className={`${CARD} px-4 py-2 flex items-center gap-2`}>
              <MessageSquareIcon className="w-4 h-4 text-red-500" />
              <span className="text-xs font-semibold text-red-500 font-['Phetsarath_OT',sans-serif]">
                {formatNumber(pendingUQ, { maxDecimals: 0 })} ຄຳຖາມໃຫມ່
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Tab Bar */}
      <div className={`${CARD} p-1.5 flex items-center gap-1 flex-wrap`}>
        {tabBtn("list", <BookOpenIcon className="w-4 h-4" />, "ລາຍການຄວາມຮູ້")}
        {tabBtn(
          "editor",
          <PlusIcon className="w-4 h-4" />,
          editing ? "ແກ້ໄຂຂໍ້ມູນ" : "ເພີ່ມຂໍ້ມູນ",
        )}
        {tabBtn(
          "monitor",
          <BarChart3Icon className="w-4 h-4" />,
          "ຕິດຕາມ & ຝຶກ AI",
          pendingUQ,
        )}
      </div>

      {/* ── TAB: LIST ── */}
      {tab === "list" && (
        <div className="flex flex-col gap-4">
          <div className={`${CARD} p-4 flex flex-col gap-3`}>
            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative flex-1 min-w-[180px]">
                <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#94a3b8]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ຄ້ນຫາຊື່ອຫວຂໍ້..."
                  className={`${INPUT_CLS} pl-9`}
                />
              </div>
              <button
                onClick={() => openEditor()}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4f46e5] text-white text-sm font-semibold hover:bg-[#4338ca] transition-colors"
              >
                <PlusIcon className="w-4 h-4" />
                ເພີ່ມຂໍ້ມູນ
              </button>
            </div>

            {/* Category filter */}
            <div className="flex items-center gap-2 flex-wrap">
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  onClick={() =>
                    setCatFilter(c.key as KnowledgeCategory | "all")
                  }
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                    catFilter === c.key
                      ? "bg-[#4f46e5] text-white"
                      : "bg-[#f1f5f9] dark:bg-[#1e2235] text-[#64748b] hover:bg-[#e2e8f0]"
                  }`}
                >
                  {c.lo}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <div className={`${CARD} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#f8fafc] dark:bg-[#16192a] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                      ຫວຂໍ້
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                      ຫວມຫວູ່
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                      ຜູ້ໃຊ້
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                      ສະຖານະ
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                      ອັພເດດ
                    </th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-[#64748b]">
                      ຈັດການ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 && (
                    <tr>
                      <td
                        colSpan={6}
                        className="text-center py-12 text-[#94a3b8] text-sm font-['Phetsarath_OT',sans-serif]"
                      >
                        ບໍ່ມີຂໍ້ມູນ
                      </td>
                    </tr>
                  )}
                  {filtered.map((e, i) => (
                    <tr
                      key={e.id}
                      className={`border-b border-[#f1f5f9] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:hover:bg-[#16192a] transition-colors ${i === filtered.length - 1 ? "border-b-0" : ""}`}
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#1e293b] dark:text-white text-sm font-['Phetsarath_OT',sans-serif]">
                          {e.title}
                        </div>
                        <div className="text-[11px] text-[#94a3b8] mt-0.5">
                          {e.titleEn}
                        </div>
                      </td>
                      <td className="px-4 py-3">{catBadge(e.category)}</td>
                      <td className="px-4 py-3">{roleBadge(e.targetRole)}</td>
                      <td className="px-4 py-3">{statusBadge(e.status)}</td>
                      <td className="px-4 py-3 text-[11px] text-[#94a3b8]">
                        {new Date(e.updatedAt).toLocaleDateString("lo-LA")}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => togglePublish(e.id)}
                            title={
                              e.status === "published" ? "Unpublish" : "Publish"
                            }
                            className={`p-1.5 rounded-lg transition-colors ${e.status === "published" ? "text-emerald-600 hover:bg-emerald-50" : "text-[#94a3b8] hover:bg-[#f1f5f9]"}`}
                          >
                            {e.status === "published" ? (
                              <CheckCircle2Icon className="w-4 h-4" />
                            ) : (
                              <EyeIcon className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            onClick={() => openEditor(e)}
                            className="p-1.5 rounded-lg text-[#4f46e5] hover:bg-[#eef2ff] transition-colors"
                          >
                            <PencilIcon className="w-4 h-4" />
                          </button>
                          {e.referenceRoute && (
                            <button
                              onClick={() => navigate(e.referenceRoute!)}
                              className="p-1.5 rounded-lg text-[#64748b] hover:bg-[#f1f5f9] transition-colors"
                            >
                              <ExternalLinkIcon className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            onClick={() => deleteEntry(e.id)}
                            className="p-1.5 rounded-lg text-red-400 hover:bg-red-50 transition-colors"
                          >
                            <Trash2Icon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB: EDITOR ── */}
      {tab === "editor" && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {/* Form */}
          <div className={`${CARD} p-5 flex flex-col gap-4`}>
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-bold text-[#1e293b] dark:text-white font-['Phetsarath_OT','Noto_Sans_Lao',sans-serif]">
                {editing ? "ແກ້ໄຂຊຸດຄວາມຮູ້" : "ເພີ່ມຊຸດຄວາມຮູ້ໃຫມ່"}
              </h2>
              {trainingFromUQ && (
                <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 text-[11px] font-semibold flex items-center gap-1 font-['Phetsarath_OT','Noto_Sans_Lao',sans-serif]">
                  <Sparkles className="w-3 h-3" />
                  ກຳລັງຝຶກຈາກຄຳຖາມ #{trainingFromUQ}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                ຫວຂໍ້ (ລາວ) *
              </label>
              <input
                value={form.title}
                onChange={(e) =>
                  setForm((f) => ({ ...f, title: e.target.value }))
                }
                placeholder="ເຊ່ນ: ຂັ້ນຕອນການຍື່ນໃບຂໍໂຄຕ້າ"
                className={INPUT_CLS}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-[#64748b]">
                Title (English)
              </label>
              <input
                value={form.titleEn}
                onChange={(e) =>
                  setForm((f) => ({ ...f, titleEn: e.target.value }))
                }
                placeholder="e.g. Quota Application Steps"
                className={INPUT_CLS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                  ຫວມຫວູ່
                </label>
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      category: e.target.value as KnowledgeCategory,
                    }))
                  }
                  className={INPUT_CLS}
                >
                  {CATEGORIES.filter((c) => c.key !== "all").map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.lo}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                  ຜູ້ໃຊ້ເປ້າຫມາຍ
                </label>
                <select
                  value={form.targetRole}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      targetRole: e.target.value as KnowledgeTargetRole,
                    }))
                  }
                  className={INPUT_CLS}
                >
                  {ROLES.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.lo}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                ເນື້ອໃນ Step-by-Step *
              </label>
              <textarea
                value={form.content}
                onChange={(e) =>
                  setForm((f) => ({ ...f, content: e.target.value }))
                }
                rows={7}
                placeholder="1. ຂັ້ນທີ່ 1...  2. ຂັ້ນທີ່ 2...  3. ຂັ້ນທີ່ 3..."
                className={`${INPUT_CLS} resize-none`}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                  ລິງກໄປໜ້າ
                </label>
                <select
                  value={form.referenceRoute}
                  onChange={(e) => {
                    const found = ROUTES.find(
                      (r) => r.route === e.target.value,
                    );
                    setForm((f) => ({
                      ...f,
                      referenceRoute: e.target.value,
                      referenceLabel: found?.label ?? f.referenceLabel,
                    }));
                  }}
                  className={INPUT_CLS}
                >
                  <option value="">ບໍ່ລະບຸ</option>
                  {ROUTES.map((r) => (
                    <option key={r.route} value={r.route}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                  ຊື່ອປຸ່ມ
                </label>
                <input
                  value={form.referenceLabel}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, referenceLabel: e.target.value }))
                  }
                  placeholder="ເຊ່ນ: ເຂົ້ໜ້າໂຄຕ້າ"
                  className={INPUT_CLS}
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <label className="text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                ສະຖານະ:
              </label>
              <div className="flex gap-2">
                {(["draft", "published"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setForm((f) => ({ ...f, status: s }))}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${form.status === s ? "bg-[#4f46e5] text-white" : "bg-[#f1f5f9] text-[#64748b] hover:bg-[#e2e8f0]"}`}
                  >
                    {s === "published" ? "ເຜີຍແຜ່" : "Draft"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                onClick={saveEntry}
                disabled={!form.title.trim() || !form.content.trim()}
                className="flex-1 py-2.5 rounded-xl bg-[#4f46e5] text-white text-sm font-semibold hover:bg-[#4338ca] disabled:opacity-40 disabled:cursor-not-allowed transition-colors font-['Phetsarath_OT',sans-serif]"
              >
                {editing ? "ບັນທຶກການແກ້ໄຂ" : "ບັນທຶກ & ເພີ່ມ"}
              </button>
              <button
                onClick={() => {
                  setEditing(null);
                  setTab("list");
                }}
                className="px-4 py-2.5 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] text-sm text-[#64748b] hover:bg-[#f1f5f9] transition-colors"
              >
                ຍ້ເລຶກ
              </button>
            </div>
          </div>

          {/* AI Preview Chat */}
          <div className={`${CARD} p-5 flex flex-col gap-3`}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#1e293b] dark:text-white font-['Phetsarath_OT',sans-serif]">
                  AI Preview — ທອລອງຖາມຕອບ
                </h2>
                <p className="text-xs text-[#64748b] mt-0.5 font-['Phetsarath_OT',sans-serif]">
                  ທອລອງຖາມ AI ກ່ອນ Publish
                </p>
              </div>
              <button
                onClick={() => setPreviewMessages([])}
                className="p-1.5 rounded-lg text-[#94a3b8] hover:bg-[#f1f5f9] transition-colors"
              >
                <RefreshCwIcon className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-[300px] max-h-[380px] overflow-y-auto flex flex-col gap-3 bg-[#f8fafc] dark:bg-[#16192a] rounded-xl p-3">
              {previewMessages.length === 0 && (
                <div className="flex flex-col items-center justify-center h-full gap-2 text-center">
                  <BrainCircuitIcon className="w-8 h-8 text-[#c7d2fe]" />
                  <p className="text-xs text-[#94a3b8] font-['Phetsarath_OT',sans-serif]">
                    ຖາມ AI ເພື່ອທອລອງກ່ອນ Publish
                  </p>
                  <div className="flex flex-col gap-1 mt-2 w-full max-w-[220px]">
                    {["ຂອໂຄຕ້າແນວໃດ?", "ສ້າງແຜນຈຳນາຍໂດຍວິທີໃດ?"].map((q) => (
                      <button
                        key={q}
                        onClick={() => {
                          setPreviewInput(q);
                        }}
                        className="px-3 py-1.5 text-xs rounded-lg bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] text-[#4f46e5] hover:bg-[#eef2ff] transition-colors text-left font-['Phetsarath_OT',sans-serif]"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {previewMessages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[80%] px-3 py-2 rounded-xl text-xs leading-relaxed whitespace-pre-wrap font-['Phetsarath_OT',sans-serif] ${
                      m.role === "user"
                        ? "bg-[#4f46e5] text-white rounded-br-sm"
                        : "bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white rounded-bl-sm"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {previewLoading && (
                <div className="flex justify-start">
                  <div className="px-3 py-2 rounded-xl bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348]">
                    <div className="flex gap-1">
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className="w-1.5 h-1.5 rounded-full bg-[#4f46e5] animate-bounce"
                          style={{ animationDelay: `${i * 0.15}s` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
              <div ref={previewEndRef} />
            </div>

            <div className="flex gap-2">
              <input
                value={previewInput}
                onChange={(e) => setPreviewInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendPreview()}
                placeholder="ຖາມ AI..."
                className={`${INPUT_CLS} flex-1`}
              />
              <button
                onClick={sendPreview}
                disabled={!previewInput.trim() || previewLoading}
                className="px-4 py-2 rounded-xl bg-[#4f46e5] text-white hover:bg-[#4338ca] disabled:opacity-40 transition-colors"
              >
                <SendIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── TAB: MONITOR ── */}
      {tab === "monitor" && (
        <div className="flex flex-col gap-4">
          {/* Stats row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              {
                label: "ຄຳຖາມທັງໝົດ",
                val: unanswered.length,
                color: "text-[#4f46e5]",
              },
              { label: "ຄ້າງ", val: pendingUQ, color: "text-red-500" },
              {
                label: "ເກີດຂຶ້ນເທົ່າໄຫນແລ້ວ",
                val: unanswered.filter((q) => q.resolved).length,
                color: "text-emerald-600",
              },
              {
                label: "ຂໍ້ມູນ Published",
                val: publishedCount,
                color: "text-[#4f46e5]",
              },
            ].map((s) => (
              <div key={s.label} className={`${CARD} p-4 flex flex-col gap-1`}>
                <span className={`text-2xl font-bold ${s.color}`}>
                  {formatNumber(s.val, { maxDecimals: 0 })}
                </span>
                <span className="text-xs text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                  {s.label}
                </span>
              </div>
            ))}
          </div>

          <div className={`${CARD} overflow-hidden`}>
            <div className="p-4 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h2 className="text-sm font-bold text-[#1e293b] dark:text-white font-['Phetsarath_OT','Noto_Sans_Lao',sans-serif]">
                  ຄຳຖາມທີ່ AI ຍັງຕອບບໍ່ໄດ້
                </h2>
                <p className="text-xs text-[#64748b] mt-0.5 font-['Phetsarath_OT','Noto_Sans_Lao',sans-serif]">
                  ບັນທຶກຈາກການສົນທະນາຈິງໃນລະບົບ — ກົດ "ຝຶກ" ເພື່ອສ້າງ knowledge ໃໝ່
                </p>
              </div>
              <button
                onClick={refreshUnanswered}
                disabled={refreshingUQ}
                title="ໂຫລດຄຳຖາມລ້າສຸດ"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#eef2ff] text-[#4f46e5] text-xs font-semibold hover:bg-[#e0e7ff] disabled:opacity-50 transition-colors font-['Phetsarath_OT','Noto_Sans_Lao',sans-serif]"
              >
                <RefreshCwIcon
                  className={`w-3.5 h-3.5 ${refreshingUQ ? "animate-spin" : ""}`}
                />
                ໂຫລດໃໝ່
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#f8fafc] dark:bg-[#16192a] border-b border-[#e2e8f0] dark:border-[#2d3348]">
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                      ຄຳຖາມ
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                      ບອລິຜັດຂອງ
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                      ເວລາ
                    </th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                      ສະຖານະ
                    </th>
                    <th className="text-right px-4 py-3 text-xs font-semibold text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                      ຈັດການ
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {unanswered.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="text-center py-12 text-[#94a3b8] text-sm font-['Phetsarath_OT',sans-serif]"
                      >
                        ຄຳຖາມທີ່ຄ້າງບອ່ມີ
                      </td>
                    </tr>
                  )}
                  {unanswered.map((q, i) => (
                    <tr
                      key={q.id}
                      className={`border-b border-[#f1f5f9] dark:border-[#2d3348] hover:bg-[#f8fafc] dark:hover:bg-[#16192a] transition-colors ${i === unanswered.length - 1 ? "border-b-0" : ""} ${q.resolved ? "opacity-50" : ""}`}
                    >
                      <td className="px-4 py-3 max-w-[260px]">
                        <span className="text-sm text-[#1e293b] dark:text-white font-['Phetsarath_OT',sans-serif] line-clamp-2">
                          {q.question}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="text-xs text-[#64748b] font-['Phetsarath_OT',sans-serif]">
                          {q.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[11px] text-[#94a3b8]">
                        {new Date(q.askedAt).toLocaleString("lo-LA")}
                      </td>
                      <td className="px-4 py-3">
                        {q.resolved ? (
                          <span className="flex items-center gap-1 text-emerald-600 text-xs font-semibold font-['Phetsarath_OT',sans-serif]">
                            <CheckCircle2Icon className="w-3.5 h-3.5" />{" "}
                            ເກີດขຶ້ນເທົ່າໄຫນແລ້ວ
                          </span>
                        ) : (
                          <span className="flex items-center gap-1 text-red-500 text-xs font-semibold font-['Phetsarath_OT',sans-serif]">
                            <XCircleIcon className="w-3.5 h-3.5" /> ຄ້າງ
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {!q.resolved && (
                            <>
                              <button
                                onClick={() => trainFromQuestion(q)}
                                title="ເພີ່ມຂໍ້ມູນເພື່ອ Training"
                                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#eef2ff] text-[#4f46e5] text-xs font-semibold hover:bg-[#e0e7ff] transition-colors font-['Phetsarath_OT',sans-serif]"
                              >
                                <PlusIcon className="w-3 h-3" /> ຝກ
                              </button>
                              <button
                                onClick={() => resolveUnanswered(q.id)}
                                title="ໝ້ວ່າເກີດຂຶ້ນເທົ່າໄຫນແລ້ວ"
                                className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors"
                              >
                                <CheckCircle2Icon className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mini AI Preview in Monitor tab */}
          <div className={`${CARD} p-5 flex flex-col gap-3`}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-[#1e293b] dark:text-white font-['Phetsarath_OT',sans-serif]">
                  AI Chat Preview
                </h2>
                <p className="text-xs text-[#64748b] mt-0.5 font-['Phetsarath_OT',sans-serif]">
                  ຖາມ AI ຈາກຖານคວາມຮູ້ທີ່ Published
                </p>
              </div>
              <button
                onClick={() => setPreviewMessages([])}
                className="p-1.5 rounded-lg text-[#94a3b8] hover:bg-[#f1f5f9] transition-colors"
              >
                <RefreshCwIcon className="w-4 h-4" />
              </button>
            </div>
            <div className="min-h-[160px] max-h-[220px] overflow-y-auto flex flex-col gap-2 bg-[#f8fafc] dark:bg-[#16192a] rounded-xl p-3">
              {previewMessages.length === 0 && (
                <p className="text-xs text-[#94a3b8] text-center mt-4 font-['Phetsarath_OT',sans-serif]">
                  ຖາມ AI ແລ້ວດູການຕອບ
                </p>
              )}
              {previewMessages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[80%] px-3 py-2 rounded-xl text-xs whitespace-pre-wrap font-['Phetsarath_OT',sans-serif] ${m.role === "user" ? "bg-[#4f46e5] text-white" : "bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] text-[#1e293b] dark:text-white"}`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
              {previewLoading && (
                <div className="flex gap-1 px-3 py-2">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="w-1.5 h-1.5 rounded-full bg-[#4f46e5] animate-bounce"
                      style={{ animationDelay: `${i * 0.15}s` }}
                    />
                  ))}
                </div>
              )}
              <div ref={previewEndRef} />
            </div>
            <div className="flex gap-2">
              <input
                value={previewInput}
                onChange={(e) => setPreviewInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && sendPreview()}
                placeholder="ຖາມ AI..."
                className={`${INPUT_CLS} flex-1`}
              />
              <button
                onClick={sendPreview}
                disabled={!previewInput.trim() || previewLoading}
                className="px-4 py-2 rounded-xl bg-[#4f46e5] text-white hover:bg-[#4338ca] disabled:opacity-40 transition-colors"
              >
                <SendIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
