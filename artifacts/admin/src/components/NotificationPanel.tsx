import { useState, useEffect, useRef, useCallback } from "react";
import {
  BellIcon,
  CheckIcon,
  CheckCheckIcon,
  Trash2Icon,
  XIcon,
  FileTextIcon,
  UserCheckIcon,
  UserXIcon,
  UserPlusIcon,
  BuildingIcon,
  ClipboardCheckIcon,
  XCircleIcon,
  InfoIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/lib/useLanguage";
import { useLocation } from "wouter";
import { formatNumber } from "@/lib/utils";
import { playNotificationSound } from "@/lib/notificationSettings";


interface Notification {
  id: number;
  type: string;
  titleLo: string;
  titleEn: string;
  messageLo: string;
  messageEn: string;
  recipientEmail: string | null;
  recipientRole: string | null;
  link: string | null;
  isRead: boolean | string;
  createdAt: string;
  actorName: string | null;
  entityId: string | null;
}

function getNotificationIcon(type: string) {
  switch (type) {
    case "calculation_created":
      return <FileTextIcon className="w-4 h-4 text-[#4f46e5]" />;
    case "calculation_approved":
      return <CheckIcon className="w-4 h-4 text-[#00c853]" />;
    case "calculation_rejected":
      return <XCircleIcon className="w-4 h-4 text-[#ef4444]" />;
    case "workflow_step":
    case "step_approved":
      return <ClipboardCheckIcon className="w-4 h-4 text-[#0891b2]" />;
    case "user_registered":
      return <UserPlusIcon className="w-4 h-4 text-[#d97706]" />;
    case "user_approved":
      return <UserCheckIcon className="w-4 h-4 text-[#00c853]" />;
    case "user_rejected":
      return <UserXIcon className="w-4 h-4 text-[#ef4444]" />;
    case "company_created":
      return <BuildingIcon className="w-4 h-4 text-[#7c3aed]" />;
    case "annual_plan_submitted":
      return <FileTextIcon className="w-4 h-4 text-[#4f46e5]" />;
    case "annual_plan_approved":
      return <CheckIcon className="w-4 h-4 text-[#00c853]" />;
    default:
      return <InfoIcon className="w-4 h-4 text-[#94a3b8]" />;
  }
}

function getNotificationBg(type: string) {
  switch (type) {
    case "calculation_created":
      return "bg-[#eef2ff]";
    case "calculation_approved":
      return "bg-[#eefff5]";
    case "calculation_rejected":
      return "bg-[#fef2f2]";
    case "workflow_step":
    case "step_approved":
      return "bg-[#e0f2fe]";
    case "user_registered":
      return "bg-[#fef3c7]";
    case "user_approved":
      return "bg-[#eefff5]";
    case "user_rejected":
      return "bg-[#fef2f2]";
    case "company_created":
      return "bg-[#f5f3ff]";
    case "annual_plan_submitted":
      return "bg-[#eef2ff]";
    case "annual_plan_approved":
      return "bg-[#eefff5]";
    default:
      return "bg-[#f1f5f9]";
  }
}

function timeAgo(dateStr: string, lang: "lo" | "en"): string {
  const now = Date.now();
  const date = new Date(dateStr).getTime();
  const diff = Math.max(0, now - date);
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (lang === "lo") {
    if (minutes < 1) return "ຫາກໍ";
    if (minutes < 60) return `${minutes} ນາທີກ່ອນ`;
    if (hours < 24) return `${hours} ຊົ່ວໂມງກ່ອນ`;
    if (days < 7) return `${days} ມື້ກ່ອນ`;
    return new Date(dateStr).toLocaleDateString("lo-LA");
  }
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString("en-US");
}

function isNotificationRead(notification: Notification): boolean {
  return notification.isRead === true || notification.isRead === "true";
}

interface NotificationPanelProps {
  userEmail: string;
}

export function NotificationPanel({ userEmail }: NotificationPanelProps) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const { language } = useLanguage();
  const [, navigate] = useLocation();

  const fetchNotifications = useCallback(async () => {
    if (!userEmail) {
      setItems([]);
      return;
    }
    try {
      const res = await fetch("/api/notifications", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setItems(data);
      }
    } catch (err) { console.warn("[Ignored Error]", err); }
  }, [userEmail]);

  useEffect(() => {
    fetchNotifications();
    // Poll every 30s, but skip the round-trip when the tab is hidden — saves
    // bandwidth + DB load when users leave the dashboard open in background
    // tabs all day. Fresh data is fetched again as soon as the tab returns.
    const interval = setInterval(() => {
      if (document.visibilityState !== "hidden") fetchNotifications();
    }, 30000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  useEffect(() => {
    if (open) fetchNotifications();
  }, [open, fetchNotifications]);

  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const unreadCount = items.filter((n) => !isNotificationRead(n)).length;

  // Play the notification sound whenever the unread count grows (a new
  // notification arrived on a poll). Skips the first load so existing unread
  // items don't beep, and respects the user's mute/sound preference inside
  // playNotificationSound(). Browsers gate audio behind a user gesture — the
  // first beep after login may be silent until the user interacts, which is
  // expected and handled (the play() rejection is swallowed).
  const prevUnreadRef = useRef<number | null>(null);
  useEffect(() => {
    if (prevUnreadRef.current !== null && unreadCount > prevUnreadRef.current) {
      playNotificationSound();
    }
    prevUnreadRef.current = unreadCount;
  }, [unreadCount]);

  const handleMarkRead = async (id: number) => {
    try {
      await fetch(`/api/notifications/${id}/read`, {
        method: "PATCH",
        credentials: "include",
      });
      setItems((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      );
    } catch (err) { console.warn("[Ignored Error]", err); }
  };

  const handleMarkAllRead = async () => {
    setLoading(true);
    try {
      await fetch("/api/notifications/read-all", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (err) { console.warn("[Ignored Error]", err); }
    setLoading(false);
  };

  const handleDelete = async (id: number) => {
    const confirmMsg =
      language === "lo"
        ? "ລຶບການແຈ້ງເຕືອນນີ້ແທ້ບໍ?"
        : "Delete this notification?";
    if (!window.confirm(confirmMsg)) return;
    try {
      await fetch(`/api/notifications/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      setItems((prev) => prev.filter((n) => n.id !== id));
    } catch (err) { console.warn("[Ignored Error]", err); }
  };

  const handleClickNotification = (n: Notification) => {
    if (!isNotificationRead(n)) handleMarkRead(n.id);
    if (n.link) {
      setOpen(false);
      navigate(n.link);
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      <Button
        variant="ghost"
        size="icon"
        className="w-10 h-10 rounded-[14px] border border-[#dedcff] dark:border-[#312e5f] bg-white dark:bg-[#16192a] hover:bg-[#f0eeff] dark:hover:bg-[#1e2235] relative"
        onClick={() => setOpen(!open)}
        data-testid="button-notifications"
        aria-label={language === "lo" ? "ການແຈ້ງເຕືອນ" : "Notifications"}
      >
        <BellIcon className="w-5 h-5 text-[#4f46e5] dark:text-[#a5b4fc]" />
        {unreadCount > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-[#ef4444] text-white text-[10px] font-bold flex items-center justify-center px-1 border-2 border-white dark:border-[#16192a]"
            data-testid="badge-notification-count"
          >
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div
          className="absolute right-0 top-12 w-[380px] max-w-[90vw] bg-white dark:bg-[#0f111a] rounded-2xl border border-[#e2e8f0] dark:border-[#2d3348] z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200"
          data-testid="panel-notifications"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#e2e8f0] dark:border-[#2d3348]">
            <div className="flex items-center gap-2">
              <h3 className=" font-semibold text-[#202020] dark:text-[#e2e8f0] text-[15px]">
                {language === "lo" ? "ກິດຈະກຳລ່າສຸດ" : "Recent Activity"}
              </h3>
              {unreadCount > 0 && (
                <Badge className="bg-[#ef4444] text-white text-[10px] px-1.5 py-0 h-5 rounded-full hover:bg-[#ef4444]">
                  {formatNumber(unreadCount)}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-7 text-xs text-[#4f46e5] dark:text-[#a5b4fc] hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] rounded-lg gap-1"
                  onClick={handleMarkAllRead}
                  disabled={loading}
                  data-testid="button-mark-all-read"
                >
                  <CheckCheckIcon className="w-3.5 h-3.5" />
                  {language === "lo" ? "ອ່ານທັງໝົດ" : "Read all"}
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="w-7 h-7 rounded-lg hover:bg-[#f1f5f9] dark:hover:bg-[#1e2235]"
                onClick={() => setOpen(false)}
                data-testid="button-close-notifications"
                aria-label={language === "lo" ? "ປິດ" : "Close"}
              >
                <XIcon className="w-4 h-4 text-[#94a3b8]" />
              </Button>
            </div>
          </div>

          <div className="max-h-[420px] overflow-y-auto">
            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 px-4">
                <BellIcon className="w-10 h-10 text-[#cbd5e1] dark:text-[#475569] mb-3" />
                <p className=" text-sm text-[#94a3b8] text-center">
                  {language === "lo" ? "ບໍ່ມີການແຈ້ງເຕືອນ" : "No notifications"}
                </p>
              </div>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start gap-3 px-4 py-3 border-b border-[#f1f5f9] dark:border-[#1e2235] transition-colors ${n.link ? "cursor-pointer hover:bg-[#f8f9fc] dark:hover:bg-[#16192a]" : "cursor-default"} ${!isNotificationRead(n) ? "bg-[#fafbff] dark:bg-[#111427]" : ""}`}
                  onClick={() => handleClickNotification(n)}
                  data-testid={`notification-item-${n.id}`}
                  title={n.link ? (language === "lo" ? "ກົດເພື່ອເປີດ" : "Click to open") : undefined}
                >
                  <div
                    className={`w-8 h-8 rounded-full ${getNotificationBg(n.type)} dark:bg-opacity-20 flex items-center justify-center shrink-0 mt-0.5`}
                  >
                    {getNotificationIcon(n.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className=" font-medium text-[13px] text-[#202020] dark:text-[#e2e8f0] truncate">
                        {language === "lo" ? n.titleLo : n.titleEn}
                      </p>
                      {!isNotificationRead(n) && (
                        <span className="w-2 h-2 rounded-full bg-[#4f46e5] shrink-0" />
                      )}
                    </div>
                    <p className=" text-xs text-[#64748b] dark:text-[#94a3b8] mt-0.5 line-clamp-2">
                      {language === "lo" ? n.messageLo : n.messageEn}
                    </p>
                    <p className=" text-[11px] text-[#94a3b8] dark:text-[#64748b] mt-1">
                      {timeAgo(n.createdAt, language)}
                    </p>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    {!isNotificationRead(n) && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleMarkRead(n.id);
                        }}
                        className="w-6 h-6 rounded-md hover:bg-[#eef2ff] dark:hover:bg-[#312e5f] flex items-center justify-center transition-colors"
                        title={
                          language === "lo" ? "ໝາຍວ່າອ່ານແລ້ວ" : "Mark as read"
                        }
                        aria-label={
                          language === "lo" ? "ໝາຍວ່າອ່ານແລ້ວ" : "Mark as read"
                        }
                        data-testid={`button-mark-read-${n.id}`}
                      >
                        <CheckIcon className="w-3.5 h-3.5 text-[#4f46e5]" />
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(n.id);
                      }}
                      className="w-6 h-6 rounded-md hover:bg-[#fef2f2] dark:hover:bg-[#7f1d1d]/30 flex items-center justify-center transition-colors"
                      title={language === "lo" ? "ລຶບ" : "Delete"}
                      aria-label={language === "lo" ? "ລຶບ" : "Delete"}
                      data-testid={`button-delete-notification-${n.id}`}
                    >
                      <Trash2Icon className="w-3.5 h-3.5 text-[#ef4444]" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
