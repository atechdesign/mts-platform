"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { NotificationsNoneOutlined } from "@mui/icons-material";
import { Button } from "@mui/material";

interface Notification {
  id: number;
  type: string;
  titleLo: string;
  titleEn: string;
  messageLo: string;
  messageEn: string;
  link: string | null;
  isRead: boolean | string;
  createdAt: string;
  entityId: string | null;
}

function isRead(n: Notification): boolean {
  return n.isRead === true || n.isRead === "true";
}

function timeAgo(dateStr: string): string {
  const diff = Math.max(0, Date.now() - new Date(dateStr).getTime());
  const m = Math.floor(diff / 60000);
  const h = Math.floor(diff / 3600000);
  const d = Math.floor(diff / 86400000);
  if (m < 1) return "ຫາກໍ";
  if (m < 60) return `${m} ນາທີກ່ອນ`;
  if (h < 24) return `${h} ຊົ່ວໂມງກ່ອນ`;
  if (d < 7) return `${d} ມື້ກ່ອນ`;
  return new Date(dateStr).toLocaleDateString("lo-LA");
}

function typeColor(type: string): string {
  switch (type) {
    case "annual_plan_approved":
    case "calculation_approved":
    case "user_approved":
      return "#00c853";
    case "annual_plan_submitted":
    case "calculation_created":
      return "#4f46e5";
    case "calculation_rejected":
    case "user_rejected":
      return "#ef4444";
    default:
      return "#0891b2";
  }
}

export function PortalNotificationPanel() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const panelRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data) ? data : []);
      }
    } catch {
      // silently ignore
    }
  }, []);

  // Initial fetch + 30-second poll (skipped when tab is hidden).
  useEffect(() => {
    fetchNotifications();
    const iv = setInterval(() => {
      if (document.visibilityState !== "hidden") fetchNotifications();
    }, 30000);
    return () => clearInterval(iv);
  }, [fetchNotifications]);

  // Refresh on open.
  useEffect(() => {
    if (open) fetchNotifications();
  }, [open, fetchNotifications]);

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onMouse = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onMouse);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onMouse);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = items.filter((n) => !isRead(n)).length;

  const markRead = async (id: number) => {
    try {
      await fetch(`/api/notifications/${id}/read`, { method: "PATCH", credentials: "include" });
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    } catch { /* ignore */ }
  };

  const markAllRead = async () => {
    try {
      await fetch("/api/notifications/read-all", { method: "POST", credentials: "include" });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch { /* ignore */ }
  };

  const handleClick = (n: Notification) => {
    if (!isRead(n)) markRead(n.id);
    if (n.link) {
      setOpen(false);
      router.push(n.link);
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      {/* Bell button — matches existing portal header button style */}
      <div className="relative inline-flex">
        <Button
          variant="outlined"
          className="!text-primary !border-[#DEDDFF] dark:!border-slate-700 !rounded-lg !h-8 !w-8 lg:!h-10 lg:!w-12 !min-w-8 !p-0"
          onClick={() => setOpen((o) => !o)}
          data-testid="notifications-button"
          aria-label="ການແຈ້ງເຕືອນ"
        >
          <NotificationsNoneOutlined className="!text-xl lg:!text-[28px]" />
        </Button>
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center px-1 border-2 border-white dark:border-slate-800 z-10 pointer-events-none">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </div>

      {/* Dropdown panel */}
      {open && (
        <div className="absolute right-0 top-12 w-[360px] max-w-[92vw] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 z-50 shadow-xl overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-700">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[15px] text-slate-800 dark:text-slate-100">
                ກິດຈະກຳລ່າສຸດ
              </span>
              {unread > 0 && (
                <span className="bg-red-500 text-white text-[10px] font-bold px-1.5 py-0 h-5 rounded-full flex items-center">
                  {unread}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unread > 0 && (
                <button
                  onClick={markAllRead}
                  className="text-xs text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950 rounded-lg px-2 py-1 transition-colors"
                >
                  ອ່ານທັງໝົດ
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="w-7 h-7 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 transition-colors"
                aria-label="ປິດ"
              >
                ✕
              </button>
            </div>
          </div>

          {/* List */}
          <div className="max-h-[400px] overflow-y-auto">
            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4 gap-3">
                <NotificationsNoneOutlined className="!text-4xl text-slate-300" />
                <p className="text-sm text-slate-400">ບໍ່ມີການແຈ້ງເຕືອນ</p>
              </div>
            ) : (
              items.map((n) => {
                const color = typeColor(n.type);
                const read = isRead(n);
                return (
                  <div
                    key={n.id}
                    onClick={() => handleClick(n)}
                    className={`flex items-start gap-3 px-4 py-3 border-b border-slate-50 dark:border-slate-800 transition-colors ${n.link ? "cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60" : "cursor-default"} ${!read ? "bg-indigo-50/40 dark:bg-indigo-950/20" : ""}`}
                  >
                    {/* color dot */}
                    <div
                      className="w-2 h-2 rounded-full mt-2 shrink-0"
                      style={{ backgroundColor: read ? "#cbd5e1" : color }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-[13px] text-slate-800 dark:text-slate-100 truncate">
                          {n.titleLo}
                        </p>
                        {!read && (
                          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                        {n.messageLo}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">{timeAgo(n.createdAt)}</p>
                    </div>
                    {!read && (
                      <button
                        onClick={(e) => { e.stopPropagation(); markRead(n.id); }}
                        className="shrink-0 text-[10px] text-indigo-500 hover:text-indigo-700 mt-1"
                        title="ໝາຍວ່າອ່ານແລ້ວ"
                      >
                        ✓
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
