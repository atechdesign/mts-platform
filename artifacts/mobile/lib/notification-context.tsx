import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef, type ReactNode } from "react";
import { Platform, AppState, Linking } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { useAuth } from "./auth-context";
import { apiRequest, HttpError } from "./query-client";
import { addOneSignalListeners } from "./onesignal";

const NOTIF_KEY = "public_work_notifications";
const PUSH_TOKEN_KEY = "public_work_push_token";
const NOTIF_SETTINGS_KEY = "public_work_notif_settings";
const LOCAL_NOTIF_PREFIX = "pw_local_";

export type NotifType = "permit" | "payment" | "service" | "system" | "task" | "inspection" | "approval" | "warning";

export interface AppNotification {
  id: string;
  type: NotifType;
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  role?: string;
  data?: Record<string, string>;
}

export interface NotifSettings {
  enabled: boolean;
  sound: boolean;
  vibration: boolean;
  lockscreen: boolean;
  channels: Record<NotifType, boolean>;
}

const DEFAULT_SETTINGS: NotifSettings = {
  enabled: true,
  sound: true,
  vibration: true,
  lockscreen: true,
  channels: {
    permit: true,
    payment: true,
    service: true,
    system: true,
    task: true,
    inspection: true,
    approval: true,
    warning: true,
  },
};

const settingsRef: { current: NotifSettings } = { current: DEFAULT_SETTINGS };

if (Platform.OS !== "web") {
  Notifications.setNotificationHandler({
    handleNotification: async (notification) => {
      const data = notification.request.content.data;
      const notifType = (data?.notifType || data?.type) as NotifType | undefined;
      const s = settingsRef.current;

      if (!s.enabled) {
        return { shouldShowAlert: false, shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: false, shouldShowList: false };
      }

      if (notifType && !s.channels[notifType]) {
        return { shouldShowAlert: false, shouldPlaySound: false, shouldSetBadge: false, shouldShowBanner: false, shouldShowList: false };
      }

      return {
        shouldShowAlert: true,
        shouldPlaySound: s.sound,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: s.lockscreen,
      };
    },
  });
}

interface NotificationContextType {
  notifications: AppNotification[];
  unreadCount: number;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  addNotification: (notif: Omit<AppNotification, "id" | "createdAt" | "read">) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  clearAll: () => Promise<void>;
  expoPushToken: string | null;
  sendLocalNotification: (title: string, body: string, data?: Record<string, string>) => Promise<void>;
  scheduleNotification: (title: string, body: string, seconds: number, data?: Record<string, string>) => Promise<string | null>;
  cancelScheduledNotification: (id: string) => Promise<void>;
  settings: NotifSettings;
  updateSettings: (updates: Partial<NotifSettings>) => Promise<void>;
  toggleChannel: (channel: NotifType, enabled: boolean) => Promise<void>;
  permissionStatus: string;
  requestPermission: () => Promise<boolean>;
  openSystemSettings: () => void;
}

const NotificationContext = createContext<NotificationContextType>({
  notifications: [],
  unreadCount: 0,
  markAsRead: async () => {},
  markAllAsRead: async () => {},
  addNotification: async () => {},
  deleteNotification: async () => {},
  clearAll: async () => {},
  expoPushToken: null,
  sendLocalNotification: async () => {},
  scheduleNotification: async () => null,
  cancelScheduledNotification: async () => {},
  settings: DEFAULT_SETTINGS,
  updateSettings: async () => {},
  toggleChannel: async () => {},
  permissionStatus: "undetermined",
  requestPermission: async () => false,
  openSystemSettings: () => {},
});

export function useNotifications() {
  return useContext(NotificationContext);
}

const NOTIF_ICONS: Record<NotifType, { icon: string; color: string }> = {
  permit: { icon: "document-text", color: "#3b82f6" },
  payment: { icon: "card", color: "#10b981" },
  service: { icon: "construct", color: "#8b5cf6" },
  system: { icon: "settings", color: "#6b7280" },
  task: { icon: "clipboard", color: "#f59e0b" },
  inspection: { icon: "search", color: "#06b6d4" },
  approval: { icon: "checkmark-circle", color: "#10b981" },
  warning: { icon: "alert-circle", color: "#ef4444" },
};

export { NOTIF_ICONS };

const ANDROID_CHANNELS: { id: string; name: string; type: NotifType; description: string }[] = [
  { id: "permit_channel", name: "ໃບອະນຸຍາດ / Permits", type: "permit", description: "Permit application updates" },
  { id: "payment_channel", name: "ການຊຳລະ / Payments", type: "payment", description: "Payment reminders and receipts" },
  { id: "service_channel", name: "ບໍລິການ / Services", type: "service", description: "Service updates and schedules" },
  { id: "system_channel", name: "ລະບົບ / System", type: "system", description: "System announcements" },
  { id: "task_channel", name: "ວຽກງານ / Tasks", type: "task", description: "Task assignments and updates" },
  { id: "inspection_channel", name: "ກວດກາ / Inspections", type: "inspection", description: "Inspection schedules" },
  { id: "approval_channel", name: "ອະນຸມັດ / Approvals", type: "approval", description: "Approval status updates" },
  { id: "warning_channel", name: "ແຈ້ງເຕືອນ / Warnings", type: "warning", description: "Important warnings and alerts" },
];

const NOTIF_TYPE_LABELS: Record<NotifType, string> = {
  permit: "ແຈ້ງເຕືອນໃບອະນຸຍາດ",
  payment: "ແຈ້ງເຕືອນການຊຳລະ",
  service: "ແຈ້ງເຕືອນບໍລິການ",
  system: "ການແຈ້ງເຕືອນລະບົບ",
  task: "ແຈ້ງເຕືອນວຽກງານ",
  inspection: "ແຈ້ງເຕືອນການກວດກາ",
  approval: "ແຈ້ງເຕືອນການອະນຸມັດ",
  warning: "ຄຳເຕືອນສຳຄັນ",
};

function firstText(...values: unknown[]): string {
  for (const value of values) {
    if (value == null) continue;
    const text = String(value).trim();
    if (text.length > 0) return text;
  }
  return "";
}

function coerceRead(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value > 0;
  const text = String(value ?? "").trim().toLowerCase();
  return text === "true" || text === "yes" || text === "read" || text === "1";
}

function coerceCreatedAt(row: Record<string, unknown>): string {
  const raw = firstText(row.createdAt, row.created_at, row.created, row.timestamp, row.sentAt, row.sent_at);
  if (!raw) return new Date().toISOString();
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

function normalizeNotifType(value: unknown): NotifType {
  const key = String(value ?? "").trim().toLowerCase();
  if (key === "calculation_created" || key === "resource_calculation") return "approval";
  if (key === "movement" || key === "transport") return "permit";
  if (key in NOTIF_ICONS) return key as NotifType;
  return "system";
}

function normalizeRemoteNotification(row: Record<string, unknown>, fallbackId: string): AppNotification {
  const type = normalizeNotifType(row.type);
  const title = firstText(
    row.titleLo,
    row.title_lo,
    row.titleEn,
    row.title_en,
    row.title,
    row.heading,
    row.subject,
    NOTIF_TYPE_LABELS[type],
  );
  const body = firstText(
    row.messageLo,
    row.message_lo,
    row.messageEn,
    row.message_en,
    row.message,
    row.body,
    row.description,
    row.detail,
    row.link ? `ເປີດເບິ່ງລາຍລະອຽດ: ${row.link}` : "",
    title,
  );

  return {
    id: String(row.id ?? fallbackId),
    type,
    title,
    body,
    createdAt: coerceCreatedAt(row),
    read: coerceRead(row.isRead ?? row.is_read ?? row.read ?? row.status),
    role: firstText(row.recipientRole, row.recipient_role, row.targetRole, row.target_role) || undefined,
    data: typeof row.data === "object" && row.data !== null ? row.data as Record<string, string> : undefined,
  };
}

function getChannelId(type: NotifType): string {
  return ANDROID_CHANNELS.find(c => c.type === type)?.id || "default";
}

export function NotificationProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [settings, setSettings] = useState<NotifSettings>(DEFAULT_SETTINGS);
  const [permissionStatus, setPermissionStatus] = useState("undetermined");
  const notificationListener = useRef<any>(null);
  const responseListener = useRef<any>(null);
  const seeded = useRef(false);
  const appState = useRef(AppState.currentState);
  const userRef = useRef(user);
  const currentSettingsRef = useRef(settings);

  useEffect(() => { userRef.current = user; }, [user]);
  useEffect(() => { currentSettingsRef.current = settings; settingsRef.current = settings; }, [settings]);

  const loadNotifications = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(NOTIF_KEY);
      if (stored) {
        const parsed: any[] = JSON.parse(stored);
        const normalized = parsed.map((row, i) =>
          normalizeRemoteNotification(row, `stored_${i}`),
        );
        setNotifications(normalized);
      }
    } catch {}
  }, []);

  const saveNotifications = useCallback(async (notifs: AppNotification[]) => {
    await AsyncStorage.setItem(NOTIF_KEY, JSON.stringify(notifs));
    setNotifications(notifs);
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(NOTIF_SETTINGS_KEY);
      if (stored) {
        const parsed = { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
        setSettings(parsed);
        settingsRef.current = parsed;
        currentSettingsRef.current = parsed;
      }
    } catch {}
  }, []);

  const saveSettings = useCallback(async (newSettings: NotifSettings) => {
    await AsyncStorage.setItem(NOTIF_SETTINGS_KEY, JSON.stringify(newSettings));
    setSettings(newSettings);
    settingsRef.current = newSettings;
    currentSettingsRef.current = newSettings;

    if (Platform.OS === "android") {
      try {
        for (const ch of ANDROID_CHANNELS) {
          await Notifications.setNotificationChannelAsync(ch.id, {
            name: ch.name,
            description: ch.description,
            importance: ch.type === "warning" ? Notifications.AndroidImportance.MAX : Notifications.AndroidImportance.HIGH,
            vibrationPattern: newSettings.vibration ? [0, 250, 250, 250] : [0],
            lightColor: NOTIF_ICONS[ch.type].color,
            lockscreenVisibility: newSettings.lockscreen
              ? Notifications.AndroidNotificationVisibility.PUBLIC
              : Notifications.AndroidNotificationVisibility.SECRET,
            sound: newSettings.sound ? "default" : undefined,
            enableLights: true,
            enableVibrate: newSettings.vibration,
            showBadge: true,
          });
        }
      } catch {}
    }
  }, []);

  const updateSettings = useCallback(async (updates: Partial<NotifSettings>) => {
    const newSettings = { ...currentSettingsRef.current, ...updates };
    await saveSettings(newSettings);
  }, [saveSettings]);

  const toggleChannel = useCallback(async (channel: NotifType, enabled: boolean) => {
    const newChannels = { ...currentSettingsRef.current.channels, [channel]: enabled };
    await saveSettings({ ...currentSettingsRef.current, channels: newChannels });
  }, [saveSettings]);

  // Pull real data from mts-api: the generic notification feed
  // (/api/notifications) PLUS operational alerts (/api/alerts — quota-nearing,
  // license-expiring, compliance/anomaly). Both are merged into one list,
  // newest-first. If both are empty/unavailable, the screen keeps the local
  // cache or renders its empty state.
  const fetchRemoteNotifications = useCallback(async () => {
    const collected: AppNotification[] = [];

    // 1) Generic notification feed.
    try {
      const res = await apiRequest("GET", "/api/notifications");
      const json = await res.json();
      const rows: any[] = Array.isArray(json) ? json : (json?.data ?? []);
      rows.forEach((r, i) => {
        collected.push(normalizeRemoteNotification(r, `api_${i}`));
      });
    } catch {}

    // 2) Operational alerts → surfaced as warning/system notifications. status
    //    "new" maps to unread; acknowledged/resolved map to read.
    try {
      const res = await apiRequest("GET", "/api/alerts");
      const json = await res.json();
      const rows: any[] = Array.isArray(json) ? json : (json?.data ?? []);
      rows.forEach((r) => {
        const sev = String(r.severity ?? "info").toLowerCase();
        collected.push(normalizeRemoteNotification({
          ...r,
          id: `alert_${r.id}`,
          type: sev === "critical" || sev === "warning" ? "warning" : "system",
          read: String(r.status ?? "new").toLowerCase() !== "new",
          data: r.type ? { alertType: String(r.type) } : undefined,
        }, `alert_${r.id}`));
      });
    } catch {}

    if (collected.length === 0) return false;

    // Dedupe by id, newest first, cap at 200.
    const seen = new Set<string>();
    const merged = collected
      .filter((n) => (seen.has(n.id) ? false : (seen.add(n.id), true)))
      .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")))
      .slice(0, 200);
    await saveNotifications(merged);
    return true;
  }, [saveNotifications]);

  const seedDefaultNotifications = useCallback(async () => {
    if (seeded.current) return;
    seeded.current = true;

    // Pull real notifications from mts-api. If the API returns nothing AND the
    // local cache is empty, the list stays empty — the notifications screen
    // renders its own empty-state ("ບໍ່ມີແຈ້ງເຕືອນ" / "No notifications").
    await fetchRemoteNotifications();
  }, [fetchRemoteNotifications]);

  async function setupAndroidChannels(s?: NotifSettings) {
    if (Platform.OS !== "android") return;
    const cfg = s || currentSettingsRef.current;
    try {
      await Notifications.setNotificationChannelAsync("default", {
        name: "MTS",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: cfg.vibration ? [0, 250, 250, 250] : [0],
        lightColor: "#0035BD",
        lockscreenVisibility: cfg.lockscreen
          ? Notifications.AndroidNotificationVisibility.PUBLIC
          : Notifications.AndroidNotificationVisibility.SECRET,
        bypassDnd: false,
        sound: cfg.sound ? "default" : undefined,
        enableLights: true,
        enableVibrate: cfg.vibration,
        showBadge: true,
      });

      for (const ch of ANDROID_CHANNELS) {
        await Notifications.setNotificationChannelAsync(ch.id, {
          name: ch.name,
          description: ch.description,
          importance: ch.type === "warning" ? Notifications.AndroidImportance.MAX : Notifications.AndroidImportance.HIGH,
          vibrationPattern: cfg.vibration ? [0, 250, 250, 250] : [0],
          lightColor: NOTIF_ICONS[ch.type].color,
          lockscreenVisibility: cfg.lockscreen
            ? Notifications.AndroidNotificationVisibility.PUBLIC
            : Notifications.AndroidNotificationVisibility.SECRET,
          sound: cfg.sound ? "default" : undefined,
          enableLights: true,
          enableVibrate: cfg.vibration,
          showBadge: true,
        });
      }
    } catch {}
  }

  async function checkPermissionStatus() {
    if (Platform.OS === "web") {
      setPermissionStatus("granted");
      return;
    }
    try {
      const { status } = await Notifications.getPermissionsAsync();
      setPermissionStatus(status);
    } catch {}
  }

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (Platform.OS === "web") return true;
    try {
      const { status } = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
          allowCriticalAlerts: true,
          provideAppNotificationSettings: true,
        },
      });
      setPermissionStatus(status);
      return status === "granted";
    } catch {
      return false;
    }
  }, []);

  const openSystemSettings = useCallback(() => {
    if (Platform.OS === "ios") {
      Linking.openURL("app-settings:");
    } else if (Platform.OS === "android") {
      Linking.openSettings();
    }
  }, []);

  async function registerForPushNotifications() {
    try {
      if (Platform.OS === "web") return;

      const granted = await requestPermission();
      if (!granted) return;

      await setupAndroidChannels();

      // EAS projectId is required by SDK 49+ for getExpoPushTokenAsync — in
      // production EAS builds the call throws without it. Read from either
      // expoConfig.extra.eas.projectId (modern) or easConfig.projectId (legacy).
      const projectId =
        (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ||
        (Constants as any).easConfig?.projectId;

      if (!projectId) {
        console.warn("[notifications] EAS projectId missing — skipping push token registration. Set expo.extra.eas.projectId in app.json.");
        return;
      }

      const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
      const token = tokenData.data;
      setExpoPushToken(token);
      await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);

      // Send the token to mts-api so the backend can target this device for
      // push messages. Endpoint may not exist yet — treat 404 as "not wired
      // up" and keep going instead of crashing the provider.
      try {
        await apiRequest("POST", "/api/users/push-tokens", {
          token,
          platform: Platform.OS,
          deviceId: Constants.sessionId,
        });
      } catch (err) {
        if (err instanceof HttpError && err.status === 404) {
          console.warn("[notifications] /api/users/push-tokens not implemented yet — push token stored locally only.");
        } else {
          console.warn("[notifications] failed to register push token with backend:", err);
        }
      }
    } catch (err) {
      console.warn("[notifications] registerForPushNotifications failed:", err);
    }
  }

  useEffect(() => {
    loadNotifications();
    loadSettings();
    seedDefaultNotifications();
    registerForPushNotifications();
    checkPermissionStatus();

    // Refresh the in-app list whenever a OneSignal push is received in the
    // foreground or tapped (no-op on web / when OneSignal is disabled).
    const removeOneSignal = addOneSignalListeners(() => {
      seeded.current = false;
      seedDefaultNotifications();
    });

    if (Platform.OS !== "web") {
      notificationListener.current = Notifications.addNotificationReceivedListener((notification) => {
        const { title, body, data } = notification.request.content;
        if (data?._fromLocal) return;
        if (title) {
          const s = currentSettingsRef.current;
          const notifType = (data?.type as NotifType) || "system";
          if (!s.enabled || !s.channels[notifType]) return;

          addNotificationToStore({
            type: notifType,
            title: title,
            body: body || "",
            data: data as Record<string, string> | undefined,
          });
        }
      });

      responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data;
        if (data?.notifId) {
          markAsReadInternal(data.notifId as string);
        }
      });

      const subscription = AppState.addEventListener("change", (nextState) => {
        if (appState.current.match(/inactive|background/) && nextState === "active") {
          loadNotifications();
          checkPermissionStatus();
        }
        appState.current = nextState;
      });

      return () => {
        if (notificationListener.current) notificationListener.current.remove();
        if (responseListener.current) responseListener.current.remove();
        subscription.remove();
        removeOneSignal();
      };
    }

    return () => { removeOneSignal(); };
  }, []);

  async function markAsReadInternal(id: string) {
    try {
      const stored = await AsyncStorage.getItem(NOTIF_KEY);
      if (!stored) return;
      const list: AppNotification[] = JSON.parse(stored);
      const idx = list.findIndex(n => n.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], read: true };
        await AsyncStorage.setItem(NOTIF_KEY, JSON.stringify(list));
        setNotifications(list);
      }
    } catch {}
  }

  async function addNotificationToStore(notif: Omit<AppNotification, "id" | "createdAt" | "read">) {
    const newNotif: AppNotification = {
      ...notif,
      id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
      createdAt: new Date().toISOString(),
      read: false,
      role: userRef.current?.role,
    };
    const current = await AsyncStorage.getItem(NOTIF_KEY);
    const list: AppNotification[] = current ? JSON.parse(current) : [];
    list.unshift(newNotif);
    if (list.length > 200) list.splice(200);
    await saveNotifications(list);
  }

  const addNotification = useCallback(async (notif: Omit<AppNotification, "id" | "createdAt" | "read">) => {
    const s = currentSettingsRef.current;
    if (!s.enabled) return;
    if (!s.channels[notif.type]) return;
    await addNotificationToStore(notif);
  }, []);

  const markAsRead = useCallback(async (id: string) => {
    const current = [...notifications];
    const idx = current.findIndex((n) => n.id === id);
    if (idx !== -1) {
      current[idx] = { ...current[idx], read: true };
      await saveNotifications(current);
    }
    if (Platform.OS !== "web") {
      try {
        const badge = current.filter(n => !n.read).length;
        await Notifications.setBadgeCountAsync(badge);
      } catch {}
    }
  }, [notifications, saveNotifications]);

  const markAllAsRead = useCallback(async () => {
    const updated = notifications.map((n) => ({ ...n, read: true }));
    await saveNotifications(updated);
    if (Platform.OS !== "web") {
      try { await Notifications.setBadgeCountAsync(0); } catch {}
    }
  }, [notifications, saveNotifications]);

  const deleteNotification = useCallback(async (id: string) => {
    const filtered = notifications.filter((n) => n.id !== id);
    await saveNotifications(filtered);
  }, [notifications, saveNotifications]);

  const clearAll = useCallback(async () => {
    await saveNotifications([]);
    if (Platform.OS !== "web") {
      try {
        await Notifications.setBadgeCountAsync(0);
        await Notifications.dismissAllNotificationsAsync();
      } catch {}
    }
  }, [saveNotifications]);

  const sendLocalNotification = useCallback(async (title: string, body: string, data?: Record<string, string>) => {
    const notifType = (data?.type as NotifType) || "system";
    const s = currentSettingsRef.current;

    if (!s.enabled) return;
    if (!s.channels[notifType]) return;

    await addNotificationToStore({
      type: notifType,
      title,
      body,
      data,
    });

    if (Platform.OS !== "web") {
      try {
        const channelId = Platform.OS === "android" ? getChannelId(notifType) : undefined;
        const stored = await AsyncStorage.getItem(NOTIF_KEY);
        const currentCount = stored ? JSON.parse(stored).filter((n: AppNotification) => !n.read).length : 0;
        await Notifications.scheduleNotificationAsync({
          content: {
            title,
            body,
            data: { ...data, notifType, _fromLocal: "true" },
            sound: s.sound ? "default" : undefined,
            priority: Notifications.AndroidNotificationPriority.MAX,
            ...(channelId ? { channelId } : {}),
            badge: currentCount,
          },
          trigger: null,
        });
      } catch {}
    }
  }, []);

  const scheduleNotification = useCallback(async (title: string, body: string, seconds: number, data?: Record<string, string>): Promise<string | null> => {
    if (Platform.OS === "web") return null;
    const s = currentSettingsRef.current;
    if (!s.enabled) return null;

    try {
      const notifType = (data?.type as NotifType) || "system";
      const channelId = Platform.OS === "android" ? getChannelId(notifType) : undefined;
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          data: { ...data, notifType },
          sound: s.sound ? "default" : undefined,
          priority: Notifications.AndroidNotificationPriority.MAX,
          ...(channelId ? { channelId } : {}),
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds,
          repeats: false,
        },
      });
      return id;
    } catch {
      return null;
    }
  }, []);

  const cancelScheduledNotification = useCallback(async (id: string) => {
    if (Platform.OS === "web") return;
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch {}
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    if (Platform.OS !== "web" && unreadCount >= 0) {
      try { Notifications.setBadgeCountAsync(unreadCount); } catch {}
    }
  }, [unreadCount]);

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      markAsRead,
      markAllAsRead,
      addNotification,
      deleteNotification,
      clearAll,
      expoPushToken,
      sendLocalNotification,
      scheduleNotification,
      cancelScheduledNotification,
      settings,
      updateSettings,
      toggleChannel,
      permissionStatus,
      requestPermission,
      openSystemSettings,
    }),
    [
      notifications,
      unreadCount,
      markAsRead,
      markAllAsRead,
      addNotification,
      deleteNotification,
      clearAll,
      expoPushToken,
      sendLocalNotification,
      scheduleNotification,
      cancelScheduledNotification,
      settings,
      updateSettings,
      toggleChannel,
      permissionStatus,
      requestPermission,
      openSystemSettings,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}
