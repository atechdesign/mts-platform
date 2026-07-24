import { useState, useRef, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircleIcon,
  XIcon,
  PlusIcon,
  SendIcon,
  MessageSquareIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CheckCircle2Icon,
  ClockIcon,
  FlagIcon,
  UserCircleIcon,
  Loader2Icon,
} from "lucide-react";

// One-time cleanup: remove legacy localStorage keys on module load
// allowed: one-time legacy cleanup — sweeps mts_issue_log_* prefix keys migrated to issue_logs table
if (typeof window !== "undefined") {
  try {
    const prefix = "mts_issue_log_";
    for (let i = localStorage.length - 1; i >= 0; i--) { // allowed: one-time legacy cleanup
      const k = localStorage.key(i); // allowed: one-time legacy cleanup
      if (k?.startsWith(prefix)) localStorage.removeItem(k); // allowed: one-time legacy cleanup
    }
  } catch { /* ignore */ }
}

export type IssuePriority = "high" | "medium" | "low";
export type IssueStatus = "open" | "in_progress" | "resolved";

export interface IssueComment {
  id: string;
  text: string;
  author: string;
  createdAt: string;
}

export interface IssueEntry {
  id: string;
  title: string;
  description: string;
  status: IssueStatus;
  priority: IssuePriority;
  createdBy: string;
  createdAt: string;
  comments: IssueComment[];
}

interface Props {
  open: boolean;
  onClose: () => void;
  moduleKey: string;
  lang?: "lo" | "en";
}

function formatDate(iso: string, lo: boolean) {
  try {
    const d = new Date(iso);
    if (lo) {
      return d.toLocaleDateString("lo-LA", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });
    }
    return d.toLocaleDateString("en-US", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

const PRIORITY_META: Record<
  IssuePriority,
  { lo: string; en: string; color: string; bg: string; dot: string }
> = {
  high: {
    lo: "ສູງ",
    en: "High",
    color: "text-red-600 dark:text-red-400",
    bg: "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800",
    dot: "bg-red-500",
  },
  medium: {
    lo: "ກາງ",
    en: "Medium",
    color: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800",
    dot: "bg-amber-400",
  },
  low: {
    lo: "ຕ່ຳ",
    en: "Low",
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800",
    dot: "bg-blue-400",
  },
};

const STATUS_META: Record<
  IssueStatus,
  { lo: string; en: string; color: string; bg: string }
> = {
  open: {
    lo: "ເປີດຢູ່",
    en: "Open",
    color: "text-red-600 dark:text-red-400",
    bg: "bg-red-50 dark:bg-red-950/30",
  },
  in_progress: {
    lo: "ກຳລັງແກ້",
    en: "In Progress",
    color: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-50 dark:bg-amber-950/30",
  },
  resolved: {
    lo: "ແກ້ໄຂແລ້ວ",
    en: "Resolved",
    color: "text-green-600 dark:text-green-400",
    bg: "bg-green-50 dark:bg-green-950/30",
  },
};

const L = {
  title: { lo: "Issue Log", en: "Issue Log" },
  subtitle: { lo: "ບັນທຶກບັນຫາ & ຄຳເຫັນ", en: "Record Issues & Comments" },
  newIssue: { lo: "ບັນຫາໃໝ່", en: "New Issue" },
  noIssues: { lo: "ຍັງບໍ່ມີບັນຫາທີ່ບັນທຶກ", en: "No issues logged yet" },
  noIssuesSub: {
    lo: "ກົດ «ບັນຫາໃໝ່» ເພື່ອເລີ່ມ",
    en: "Click «New Issue» to get started",
  },
  titlePlaceholder: { lo: "ຫົວຂໍ້ບັນຫາ…", en: "Issue title…" },
  descPlaceholder: {
    lo: "ອະທິບາຍລາຍລະອຽດ…",
    en: "Describe the issue in detail…",
  },
  priority: { lo: "ລະດັບຄວາມສຳຄັນ", en: "Priority" },
  status: { lo: "ສະຖານະ", en: "Status" },
  submit: { lo: "ບັນທຶກ", en: "Submit" },
  cancel: { lo: "ຍົກເລີກ", en: "Cancel" },
  addComment: { lo: "ຂຽນຄຳເຫັນ…", en: "Write a comment…" },
  send: { lo: "ສົ່ງ", en: "Send" },
  comments: { lo: "ຄຳເຫັນ", en: "comments" },
  comment: { lo: "ຄຳເຫັນ", en: "comment" },
  noComments: { lo: "ຍັງບໍ່ມີຄຳເຫັນ", en: "No comments yet" },
  you: { lo: "ທ່ານ", en: "You" },
  changeStatus: { lo: "ປ່ຽນສະຖານະ", en: "Change status" },
  issues: { lo: "ບັນຫາ", en: "issues" },
  issue: { lo: "ບັນຫາ", en: "issue" },
  open: { lo: "ເປີດ", en: "Open" },
  inProg: { lo: "ກຳລັງແກ້ໄຂ", en: "In Progress" },
  resolved: { lo: "ແກ້ໄຂແລ້ວ", en: "Resolved" },
};

function t(obj: { lo: string; en: string }, lo: boolean) {
  return lo ? obj.lo : obj.en;
}

export default function IssueLogPanel({
  open,
  onClose,
  moduleKey,
  lang = "lo",
}: Props) {
  const lo = lang === "lo";
  const qc = useQueryClient();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState<Record<string, string>>({});
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPriority, setNewPriority] = useState<IssuePriority>("medium");
  const [submitting, setSubmitting] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const commentInputRef = useRef<HTMLTextAreaElement>(null);

  const { data: issues = [] } = useQuery<IssueEntry[]>({
    queryKey: ["/api/issue-logs", moduleKey],
    queryFn: () =>
      fetch(`/api/issue-logs?module=${encodeURIComponent(moduleKey)}`)
        .then((r) => r.json())
        .then((j) => j.data ?? []),
    enabled: open,
  });

  useEffect(() => {
    if (!open) return;
    function handleClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open, onClose]);

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["/api/issue-logs", moduleKey] });

  const handleAddIssue = async () => {
    if (!newTitle.trim()) return;
    setSubmitting(true);
    try {
      await fetch("/api/issue-logs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          moduleKey,
          title: newTitle.trim(),
          description: newDesc.trim(),
          priority: newPriority,
        }),
      });
      await invalidate();
      setNewTitle("");
      setNewDesc("");
      setNewPriority("medium");
      setShowNewForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddComment = async (issueId: string) => {
    const text = (commentText[issueId] || "").trim();
    if (!text) return;
    await fetch(`/api/issue-logs/${issueId}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    await invalidate();
    setCommentText((prev) => ({ ...prev, [issueId]: "" }));
  };

  const handleStatusChange = async (issueId: string, status: IssueStatus) => {
    await fetch(`/api/issue-logs/${issueId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    await invalidate();
  };

  const openCount = issues.filter((i) => i.status !== "resolved").length;

  if (!open) return null;

  return (
    <div
      ref={panelRef}
      className="absolute right-0 top-full mt-2 w-[480px] max-w-[calc(100vw-2rem)] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-2xl shadow-2xl z-40 overflow-hidden flex flex-col"
      style={{ maxHeight: "80vh" }}
      data-testid="issue-log-panel"
    >
      {/* ── Header ── */}
      <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between bg-gradient-to-r from-[#fef2f2] to-white dark:from-red-950/20 dark:to-[#1a1d2e] shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-950/40 flex items-center justify-center shrink-0">
            <AlertCircleIcon className="w-4 h-4 text-red-500" />
          </div>
          <div>
            <p className="font-bold text-[13px] text-[#1e293b] dark:text-white leading-tight ">
              {t(L.title, lo)}
            </p>
            <p className="text-[10px] text-[#94a3b8] leading-tight ">
              {t(L.subtitle, lo)}
            </p>
          </div>
          {openCount > 0 && (
            <span className="inline-flex items-center justify-center bg-red-500 text-white text-[10px] font-bold rounded-full min-w-[20px] h-5 px-1.5 ">
              {openCount}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setShowNewForm((v) => !v);
              setExpandedId(null);
            }}
            className="flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white text-[11px] font-semibold transition-colors"
          >
            <PlusIcon className="w-3 h-3" />
            {t(L.newIssue, lo)}
          </button>
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-[#94a3b8] hover:text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348] transition-colors"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ── New Issue Form ── */}
      {showNewForm && (
        <div className="px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348] bg-[#f8faff] dark:bg-[#131627] shrink-0">
          <p className="text-[11px] font-bold text-[#4f46e5] mb-2.5 uppercase tracking-wide ">
            + {t(L.newIssue, lo)}
          </p>
          <div className="space-y-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={t(L.titlePlaceholder, lo)}
              className="w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[13px] text-[#1e293b] dark:text-white placeholder-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] "
            />
            <textarea
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder={t(L.descPlaceholder, lo)}
              rows={2}
              className="w-full px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[13px] text-[#1e293b] dark:text-white placeholder-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] resize-none "
            />
            <div className="flex items-center gap-2">
              <label className="text-[11px] text-[#64748b] font-medium shrink-0">
                {t(L.priority, lo)}:
              </label>
              <div className="flex gap-1">
                {(["high", "medium", "low"] as IssuePriority[]).map((p) => (
                  <button
                    key={p}
                    onClick={() => setNewPriority(p)}
                    className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-all ${newPriority === p ? PRIORITY_META[p].bg + " " + PRIORITY_META[p].color + " " + "border-current" : "bg-white dark:bg-[#1a1d2e] text-[#94a3b8] border-[#e2e8f0] dark:border-[#2d3348]"}`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${PRIORITY_META[p].dot}`}
                    />
                    {lo ? PRIORITY_META[p].lo : PRIORITY_META[p].en}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-0.5">
              <button
                onClick={() => {
                  setShowNewForm(false);
                  setNewTitle("");
                  setNewDesc("");
                }}
                className="h-7 px-3 rounded-lg text-[11px] text-[#64748b] hover:bg-[#f1f5f9] dark:hover:bg-[#2d3348] transition-colors "
              >
                {t(L.cancel, lo)}
              </button>
              <button
                onClick={handleAddIssue}
                disabled={!newTitle.trim() || submitting}
                className="h-7 px-3 rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-50 text-white text-[11px] font-semibold transition-colors flex items-center gap-1 "
              >
                {submitting ? (
                  <Loader2Icon className="w-3 h-3 animate-spin" />
                ) : (
                  <CheckCircle2Icon className="w-3 h-3" />
                )}
                {t(L.submit, lo)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Issue List ── */}
      <div className="overflow-y-auto flex-1 divide-y divide-[#f1f5f9] dark:divide-[#2d3348]">
        {issues.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 gap-2">
            <div className="w-12 h-12 rounded-full bg-[#f1f5f9] dark:bg-[#2d3348] flex items-center justify-center">
              <AlertCircleIcon className="w-6 h-6 text-[#cbd5e1]" />
            </div>
            <p className="text-sm text-[#64748b] dark:text-[#94a3b8] ">
              {t(L.noIssues, lo)}
            </p>
            <p className="text-[11px] text-[#94a3b8] ">
              {t(L.noIssuesSub, lo)}
            </p>
          </div>
        ) : (
          issues.map((iss) => {
            const pm = PRIORITY_META[iss.priority];
            const sm = STATUS_META[iss.status];
            const isExp = expandedId === iss.id;
            return (
              <div
                key={iss.id}
                className="hover:bg-[#f8fafc] dark:bg-[#0f111a] dark:hover:bg-[#16192a] transition-colors"
              >
                {/* Issue row */}
                <div
                  className="flex items-start gap-3 px-4 py-3 cursor-pointer"
                  onClick={() => setExpandedId(isExp ? null : iss.id)}
                >
                  {/* Priority dot strip */}
                  <div
                    className={`w-1 self-stretch rounded-full shrink-0 mt-0.5 ${pm.dot}`}
                  />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <p className="text-[13px] font-semibold text-[#1e293b] dark:text-white truncate leading-snug ">
                        {iss.title}
                      </p>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${sm.bg} ${sm.color} `}
                        >
                          {lo ? sm.lo : sm.en}
                        </span>
                      </div>
                    </div>
                    {iss.description && (
                      <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] line-clamp-2 mb-1.5 ">
                        {iss.description}
                      </p>
                    )}
                    <div className="flex items-center gap-3 text-[10px] text-[#94a3b8] flex-wrap">
                      <span className="flex items-center gap-0.5">
                        <FlagIcon className={`w-3 h-3 ${pm.color}`} />
                        <span className={pm.color + " font-medium "}>
                          {lo ? pm.lo : pm.en}
                        </span>
                      </span>
                      <span className="flex items-center gap-0.5">
                        <ClockIcon className="w-3 h-3" />
                        {formatDate(iss.createdAt, lo)}
                      </span>
                      <span className="flex items-center gap-0.5">
                        <UserCircleIcon className="w-3 h-3" />
                        {iss.createdBy}
                      </span>
                      <span className="flex items-center gap-0.5 ml-auto">
                        <MessageSquareIcon className="w-3 h-3" />
                        {iss.comments.length}{" "}
                        {iss.comments.length === 1
                          ? t(L.comment, lo)
                          : t(L.comments, lo)}
                      </span>
                      {isExp ? (
                        <ChevronUpIcon className="w-3 h-3" />
                      ) : (
                        <ChevronDownIcon className="w-3 h-3" />
                      )}
                    </div>
                  </div>
                </div>

                {/* Expanded: status changer + comments + reply */}
                {isExp && (
                  <div className="px-4 pb-3 pt-0 space-y-3 bg-[#f8fafc] dark:bg-[#131627] border-t border-[#f1f5f9] dark:border-[#2d3348]">
                    {/* Status changer */}
                    <div className="flex items-center gap-2 pt-2">
                      <span className="text-[11px] text-[#64748b] font-medium shrink-0 ">
                        {t(L.status, lo)}:
                      </span>
                      <div className="flex gap-1">
                        {(
                          ["open", "in_progress", "resolved"] as IssueStatus[]
                        ).map((s) => (
                          <button
                            key={s}
                            onClick={() => handleStatusChange(iss.id, s)}
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border transition-all ${iss.status === s ? STATUS_META[s].bg + " " + STATUS_META[s].color + " border-current" : "bg-white dark:bg-[#1a1d2e] text-[#94a3b8] border-[#e2e8f0] dark:border-[#2d3348]"}`}
                          >
                            {lo ? STATUS_META[s].lo : STATUS_META[s].en}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Comments */}
                    {iss.comments.length === 0 ? (
                      <p className="text-[11px] text-[#94a3b8] py-1 ">
                        {t(L.noComments, lo)}
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {iss.comments.map((c) => (
                          <div key={c.id} className="flex gap-2">
                            <div className="w-6 h-6 rounded-full bg-[#e0e7ff] dark:bg-[#312e81] flex items-center justify-center shrink-0 mt-0.5">
                              <UserCircleIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 mb-0.5">
                                <span className="text-[11px] font-semibold text-[#1e293b] dark:text-white ">
                                  {c.author}
                                </span>
                                <span className="text-[10px] text-[#94a3b8]">
                                  {formatDate(c.createdAt, lo)}
                                </span>
                              </div>
                              <p className="text-[12px] text-[#334155] dark:text-[#cbd5e1] bg-white dark:bg-[#1a1d2e] border border-[#e2e8f0] dark:border-[#2d3348] rounded-xl px-3 py-2 leading-relaxed ">
                                {c.text}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Reply input */}
                    <div className="flex gap-2 pt-0.5">
                      <div className="w-6 h-6 rounded-full bg-[#e0e7ff] dark:bg-[#312e81] flex items-center justify-center shrink-0 mt-1">
                        <UserCircleIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                      </div>
                      <div className="flex-1 flex gap-1.5">
                        <textarea
                          ref={
                            expandedId === iss.id ? commentInputRef : undefined
                          }
                          value={commentText[iss.id] || ""}
                          onChange={(e) =>
                            setCommentText((prev) => ({
                              ...prev,
                              [iss.id]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              void handleAddComment(iss.id);
                            }
                          }}
                          placeholder={t(L.addComment, lo)}
                          rows={2}
                          className="flex-1 px-3 py-2 rounded-xl border border-[#e2e8f0] dark:border-[#2d3348] bg-white dark:bg-[#1a1d2e] text-[12px] text-[#1e293b] dark:text-white placeholder-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#4f46e5]/30 focus:border-[#4f46e5] resize-none "
                        />
                        <button
                          onClick={() => void handleAddComment(iss.id)}
                          disabled={!(commentText[iss.id] || "").trim()}
                          className="self-end h-8 w-8 flex items-center justify-center rounded-xl bg-[#4f46e5] hover:bg-[#4338ca] disabled:opacity-40 text-white transition-colors shrink-0"
                        >
                          <SendIcon className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* ── Footer ── */}
      {issues.length > 0 && (
        <div className="px-4 py-2 border-t border-[#e2e8f0] dark:border-[#2d3348] flex items-center justify-between bg-[#f8faff] dark:bg-[#131627] shrink-0">
          <p className="text-[10px] text-[#94a3b8] ">
            {openCount} {t(openCount === 1 ? L.issue : L.issues, lo)}{" "}
            {lo ? "ທີ່ຍັງເປີດ" : "open"}
            {" · "}
            {issues.length - openCount} {lo ? "ແກ້ໄຂແລ້ວ" : "resolved"}
          </p>
          <span className="text-[10px] text-[#94a3b8]">MTS Issue Log</span>
        </div>
      )}
    </div>
  );
}
