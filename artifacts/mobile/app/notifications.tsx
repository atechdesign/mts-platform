import React, { useState, useCallback, useMemo } from "react";
import { View, StyleSheet, ScrollView, Platform, Pressable, Alert, Switch, Modal } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useNotifications, NOTIF_ICONS, type NotifType } from "@/lib/notification-context";
import Colors from "@/constants/colors";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const webTopInset = Platform.OS === "web" ? 0 : 0;

type FilterType = "all" | NotifType;
type ViewMode = "list" | "settings";
type DateRangeKey = "all" | "today" | "7d" | "month" | "quarter" | "year";

const DATE_RANGE_OPTIONS: { key: DateRangeKey; lo: string; en: string }[] = [
  { key: "all", lo: "ທັງໝົດ", en: "All time" },
  { key: "today", lo: "ມື້ນີ້", en: "Today" },
  { key: "7d", lo: "7 ວັນຜ່ານມາ", en: "Last 7 days" },
  { key: "month", lo: "ເດືອນນີ້", en: "This month" },
  { key: "quarter", lo: "ໄຕມາສນີ້", en: "This quarter" },
  { key: "year", lo: "ປີນີ້", en: "This year" },
];

// Inclusive lower bound (ms epoch) for a preset range; null = no lower bound.
function rangeStart(key: DateRangeKey, now: Date): number | null {
  switch (key) {
    case "today":
      return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    case "7d":
      return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() - 6 * 24 * 60 * 60 * 1000;
    case "month":
      return new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    case "quarter":
      return new Date(now.getFullYear(), Math.floor(now.getMonth() / 3) * 3, 1).getTime();
    case "year":
      return new Date(now.getFullYear(), 0, 1).getTime();
    default:
      return null;
  }
}

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const { isDark, colors } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const {
    notifications, unreadCount, markAsRead, markAllAsRead,
    deleteNotification, clearAll, settings, updateSettings,
    toggleChannel, permissionStatus, requestPermission, openSystemSettings,
  } = useNotifications();

  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [filterRange, setFilterRange] = useState<DateRangeKey>("all");
  // Which filter picker sheet is open (null = closed).
  const [filterSheet, setFilterSheet] = useState<null | "range">(null);

  const haptic = (style?: Haptics.ImpactFeedbackStyle) => {
    if (Platform.OS !== "web") Haptics.impactAsync(style || Haptics.ImpactFeedbackStyle.Light);
  };

  const filters: { key: FilterType; label: string }[] = [
    { key: "all", label: lo ? "ທັງໝົດ" : "All" },
    { key: "permit", label: lo ? "ໃບອະນຸຍາດ" : "Permits" },
    { key: "payment", label: lo ? "ການຊຳລະ" : "Payments" },
    { key: "service", label: lo ? "ບໍລິການ" : "Services" },
    { key: "task", label: lo ? "ວຽກງານ" : "Tasks" },
    { key: "approval", label: lo ? "ອະນຸມັດ" : "Approvals" },
    { key: "inspection", label: lo ? "ກວດກາ" : "Inspections" },
    { key: "warning", label: lo ? "ແຈ້ງເຕືອນ" : "Warnings" },
    { key: "system", label: lo ? "ລະບົບ" : "System" },
  ];

  const channelLabels: Record<NotifType, { lo: string; en: string; icon: string }> = {
    permit: { lo: "ໃບອະນຸຍາດ", en: "Permits", icon: "document-text" },
    payment: { lo: "ການຊຳລະເງິນ", en: "Payments", icon: "card" },
    service: { lo: "ບໍລິການ", en: "Services", icon: "construct" },
    system: { lo: "ການແຈ້ງເຕືອນລະບົບ", en: "System", icon: "settings" },
    task: { lo: "ວຽກງານ", en: "Tasks", icon: "clipboard" },
    inspection: { lo: "ການກວດກາ", en: "Inspections", icon: "search" },
    approval: { lo: "ການອະນຸມັດ", en: "Approvals", icon: "checkmark-circle" },
    warning: { lo: "ຄຳເຕືອນສຳຄັນ", en: "Warnings", icon: "alert-circle" },
  };

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const weekStart = todayStart - 6 * 24 * 60 * 60 * 1000;

  // Apply both the type chip and the date-range preset. createdAt is an ISO
  // string; guard against null/invalid dates so a bad row can't blank the list.
  const filtered = useMemo(() => {
    const lower = rangeStart(filterRange, now);
    return notifications.filter((n) => {
      if (activeFilter !== "all" && n.type !== activeFilter) return false;
      if (lower != null) {
        const t = new Date(n.createdAt).getTime();
        if (!Number.isFinite(t) || t < lower) return false;
      }
      return true;
    });
    // now is recreated each render; depend on its epoch instead of the object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifications, activeFilter, filterRange, todayStart]);

  const todayItems = filtered.filter((n) => new Date(n.createdAt).getTime() >= todayStart);
  const thisWeekItems = filtered.filter((n) => {
    const t = new Date(n.createdAt).getTime();
    return t >= weekStart && t < todayStart;
  });
  const earlierItems = filtered.filter((n) => new Date(n.createdAt).getTime() < weekStart);

  const handlePress = useCallback(async (id: string) => {
    haptic();
    await markAsRead(id);
  }, [markAsRead]);

  const handleMarkAllRead = useCallback(async () => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    await markAllAsRead();
  }, [markAllAsRead]);

  const handleDelete = useCallback(async (id: string) => {
    haptic(Haptics.ImpactFeedbackStyle.Medium);
    await deleteNotification(id);
  }, [deleteNotification]);

  const handleClearAll = useCallback(() => {
    Alert.alert(
      lo ? "ລ້າງທັງໝົດ" : "Clear All",
      lo ? "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການລ້າງແຈ້ງເຕືອນທັງໝົດ?" : "Are you sure you want to clear all notifications?",
      [
        { text: lo ? "ຍົກເລີກ" : "Cancel", style: "cancel" },
        { text: lo ? "ລ້າງ" : "Clear", style: "destructive", onPress: () => clearAll() },
      ]
    );
  }, [lo, clearAll]);

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const diff = now.getTime() - date.getTime();
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (mins < 1) return lo ? "ຫາກໍ່ນີ້" : "Just now";
    if (mins < 60) return lo ? `${mins} ນາທີກ່ອນ` : `${mins}m ago`;
    if (hours < 24) return lo ? `${hours} ຊມ ກ່ອນ` : `${hours}h ago`;
    if (days < 7) return lo ? `${days} ວັນກ່ອນ` : `${days}d ago`;
    return date.toLocaleDateString();
  };

  const renderNotification = (item: typeof notifications[0]) => {
    const iconInfo = NOTIF_ICONS[item.type] || NOTIF_ICONS.system;
    return (
      <Pressable key={item.id} onPress={() => handlePress(item.id)} onLongPress={() => handleDelete(item.id)}>
        <GlassCard style={styles.notificationCard}>
          <View style={styles.notificationRow}>
            <View style={styles.iconWrapper}>
              <View style={[styles.iconCircle, { backgroundColor: iconInfo.color + "1A" }]}>
                <Ionicons name={iconInfo.icon as any} size={20} color={iconInfo.color} />
              </View>
              {!item.read && <View style={[styles.unreadDot, { borderColor: isDark ? "#030912" : "#fff" }]} />}
            </View>
            <View style={styles.contentWrapper}>
              <Text style={[styles.notificationTitle, { color: colors.text, fontWeight: item.read ? "500" as const : "700" as const }]}>{item.title}</Text>
              <Text style={[styles.notificationBody, { color: colors.textSecondary }]} numberOfLines={2}>{item.body}</Text>
              <View style={styles.metaRow}>
                <Text style={[styles.notificationTime, { color: colors.textMuted }]}>{formatTime(item.createdAt)}</Text>
                <View style={[styles.typeBadge, { backgroundColor: iconInfo.color + "12" }]}>
                  <Text style={[styles.typeBadgeText, { color: iconInfo.color }]}>{channelLabels[item.type]?.[lo ? "lo" : "en"] || item.type}</Text>
                </View>
              </View>
            </View>
            {!item.read && (
              <View style={[styles.unreadIndicator, { backgroundColor: PRIMARY }]} />
            )}
          </View>
        </GlassCard>
      </Pressable>
    );
  };

  const renderGroup = (label: string, items: typeof notifications) => {
    if (items.length === 0) return null;
    return (
      <View style={styles.groupContainer}>
        <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>{label}</Text>
        {items.map(renderNotification)}
      </View>
    );
  };

  const renderSettingsView = () => (
    <ScrollView
      style={styles.scrollArea}
      contentContainerStyle={styles.scrollContent}
      showsVerticalScrollIndicator={false}
    >
      <GlassCard style={styles.settingsSection}>
        <View style={styles.settingsSectionHeader}>
          <View style={[styles.settingsIconWrap, { backgroundColor: PRIMARY + "12" }]}>
            <Ionicons name="notifications" size={20} color={PRIMARY} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.settingsSectionTitle, { color: colors.text }]}>{lo ? "ການແຈ້ງເຕືອນ" : "Notifications"}</Text>
            <Text style={[styles.settingsSectionDesc, { color: colors.textSecondary }]}>
              {lo ? "ເປີດ/ປິດການແຈ້ງເຕືອນທັງໝົດ" : "Enable/disable all notifications"}
            </Text>
          </View>
          <Switch
            value={settings.enabled}
            onValueChange={(v) => { updateSettings({ enabled: v }); haptic(); }}
            trackColor={{ false: "#ccc", true: PRIMARY + "60" }}
            thumbColor={settings.enabled ? PRIMARY : "#f4f3f4"}
          />
        </View>
      </GlassCard>

      {permissionStatus !== "granted" && Platform.OS !== "web" && (
        <Pressable onPress={permissionStatus === "denied" ? openSystemSettings : requestPermission}>
          <GlassCard style={[styles.settingsSection, { borderColor: "#ef4444" + "30" }]}>
            <View style={styles.permissionBanner}>
              <Ionicons name="warning" size={20} color="#ef4444" />
              <View style={{ flex: 1 }}>
                <Text style={[styles.permissionTitle, { color: "#ef4444" }]}>
                  {lo ? "ການອະນຸຍາດການແຈ້ງເຕືອນ" : "Notification Permission Required"}
                </Text>
                <Text style={[styles.permissionDesc, { color: colors.textSecondary }]}>
                  {permissionStatus === "denied"
                    ? (lo ? "ກົດເພື່ອເປີດການຕັ້ງຄ່າລະບົບ" : "Tap to open system settings")
                    : (lo ? "ກົດເພື່ອອະນຸຍາດການແຈ້ງເຕືອນ" : "Tap to grant notification permissions")}
                </Text>
              </View>
              <Ionicons name={permissionStatus === "denied" ? "open-outline" : "chevron-forward"} size={18} color="#ef4444" />
            </View>
          </GlassCard>
        </Pressable>
      )}

      <GlassCard style={styles.settingsSection}>
        <Text style={[styles.settingsGroupTitle, { color: colors.text }]}>{lo ? "ຮູບແບບການແຈ້ງເຕືອນ" : "Notification Style"}</Text>

        <View style={[styles.settingsRow, { borderBottomColor: colors.divider }]}>
          <View style={styles.settingsRowLeft}>
            <Ionicons name="volume-high" size={18} color={colors.textSecondary} />
            <Text style={[styles.settingsRowLabel, { color: colors.text }]}>{lo ? "ສຽງ" : "Sound"}</Text>
          </View>
          <Switch
            value={settings.sound}
            onValueChange={(v) => { updateSettings({ sound: v }); haptic(); }}
            trackColor={{ false: "#ccc", true: PRIMARY + "60" }}
            thumbColor={settings.sound ? PRIMARY : "#f4f3f4"}
          />
        </View>

        <View style={[styles.settingsRow, { borderBottomColor: colors.divider }]}>
          <View style={styles.settingsRowLeft}>
            <Ionicons name="phone-portrait" size={18} color={colors.textSecondary} />
            <Text style={[styles.settingsRowLabel, { color: colors.text }]}>{lo ? "ການສັ່ນ" : "Vibration"}</Text>
          </View>
          <Switch
            value={settings.vibration}
            onValueChange={(v) => { updateSettings({ vibration: v }); haptic(); }}
            trackColor={{ false: "#ccc", true: PRIMARY + "60" }}
            thumbColor={settings.vibration ? PRIMARY : "#f4f3f4"}
          />
        </View>

        <View style={styles.settingsRow}>
          <View style={styles.settingsRowLeft}>
            <Ionicons name="lock-closed" size={18} color={colors.textSecondary} />
            <View>
              <Text style={[styles.settingsRowLabel, { color: colors.text }]}>{lo ? "ສະແດງເທິງໜ້າຈໍລ໋ອກ" : "Show on Lock Screen"}</Text>
              <Text style={[styles.settingsRowDesc, { color: colors.textMuted }]}>{lo ? "ແຈ້ງເຕືອນຈະສະແດງເມື່ອໜ້າຈໍລ໋ອກ" : "Notifications appear when phone is locked"}</Text>
            </View>
          </View>
          <Switch
            value={settings.lockscreen}
            onValueChange={(v) => { updateSettings({ lockscreen: v }); haptic(); }}
            trackColor={{ false: "#ccc", true: PRIMARY + "60" }}
            thumbColor={settings.lockscreen ? PRIMARY : "#f4f3f4"}
          />
        </View>
      </GlassCard>

      <GlassCard style={styles.settingsSection}>
        <Text style={[styles.settingsGroupTitle, { color: colors.text }]}>{lo ? "ປະເພດການແຈ້ງເຕືອນ" : "Notification Categories"}</Text>
        <Text style={[styles.settingsGroupDesc, { color: colors.textSecondary }]}>{lo ? "ເລືອກປະເພດທີ່ຕ້ອງການຮັບແຈ້ງເຕືອນ" : "Choose which types of notifications to receive"}</Text>

        {(Object.keys(channelLabels) as NotifType[]).map((type, idx, arr) => {
          const info = channelLabels[type];
          const iconInfo = NOTIF_ICONS[type];
          return (
            <View key={type} style={[styles.channelRow, idx < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: isDark ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.04)" }]}>
              <View style={[styles.channelIcon, { backgroundColor: iconInfo.color + "12" }]}>
                <Ionicons name={info.icon as any} size={16} color={iconInfo.color} />
              </View>
              <Text style={[styles.channelLabel, { color: colors.text }]}>{lo ? info.lo : info.en}</Text>
              <Switch
                value={settings.channels[type]}
                onValueChange={(v) => { toggleChannel(type, v); haptic(); }}
                trackColor={{ false: "#ccc", true: iconInfo.color + "60" }}
                thumbColor={settings.channels[type] ? iconInfo.color : "#f4f3f4"}
              />
            </View>
          );
        })}
      </GlassCard>

      <View style={{ height: 40 }} />
    </ScrollView>
  );

  const hasResults = filtered.length > 0;

  return (
    <GradientBackground>
      <View style={[styles.container, { paddingTop: insets.top + webTopInset }]}>
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Pressable
              onPress={() => router.back()}
              style={[styles.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)" }]}
            >
              <Ionicons name="arrow-back" size={22} color={PRIMARY} />
            </Pressable>
            <View>
              <Text style={[styles.headerTitle, { color: colors.text }]}>
                {lo ? "ແຈ້ງເຕືອນ" : "Notifications"}
              </Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <Pressable
              onPress={() => { setViewMode(viewMode === "list" ? "settings" : "list"); haptic(); }}
              style={[styles.actionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)" }]}
            >
              <Ionicons name={viewMode === "list" ? "settings-outline" : "list"} size={20} color={PRIMARY} />
            </Pressable>
            {viewMode === "list" && unreadCount > 0 && (
              <Pressable onPress={handleMarkAllRead} style={[styles.actionBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)" }]}>
                <Ionicons name="checkmark-done" size={20} color={PRIMARY} />
              </Pressable>
            )}
            {viewMode === "list" && notifications.length > 0 && (
              <Pressable onPress={handleClearAll} style={[styles.actionBtn, { backgroundColor: "rgba(239,68,68,0.06)" }]}>
                <Ionicons name="trash-outline" size={20} color="#ef4444" />
              </Pressable>
            )}
          </View>
        </View>

        {viewMode === "list" && (
          <>
            {unreadCount > 0 && (
              <View style={styles.unreadBanner}>
                <View style={[styles.unreadBannerInner, { backgroundColor: PRIMARY + "12" }]}>
                  <Ionicons name="notifications" size={16} color={PRIMARY} />
                  <Text style={[styles.unreadBannerText, { color: PRIMARY }]}>
                    {lo ? `${unreadCount} ແຈ້ງເຕືອນທີ່ຍັງບໍ່ໄດ້ອ່ານ` : `${unreadCount} unread notification${unreadCount > 1 ? "s" : ""}`}
                  </Text>
                </View>
              </View>
            )}

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filterRow}
              contentContainerStyle={[styles.filterContent, { flexDirection: "row" }]}
            >
              {/* Date-range preset filter — opens a picker sheet */}
              <Pressable
                onPress={() => { setFilterSheet("range"); haptic(); }}
                style={[
                  styles.chip,
                  {
                    backgroundColor: filterRange !== "all"
                      ? PRIMARY
                      : isDark
                        ? "rgba(255,255,255,0.08)"
                        : "rgba(0,53,189,0.06)",
                    borderColor: filterRange !== "all"
                      ? PRIMARY
                      : isDark
                        ? "rgba(255,255,255,0.12)"
                        : "rgba(0,53,189,0.12)",
                  },
                ]}
              >
                <Ionicons
                  name="calendar-outline"
                  size={13}
                  color={filterRange !== "all" ? "#fff" : colors.textSecondary}
                />
                <Text style={[styles.chipText, { color: filterRange !== "all" ? "#fff" : colors.textSecondary }]}>
                  {filterRange === "all"
                    ? (lo ? "ຊ່ວງວັນທີ" : "Date range")
                    : (() => {
                        const opt = DATE_RANGE_OPTIONS.find((o) => o.key === filterRange);
                        return opt ? (lo ? opt.lo : opt.en) : (lo ? "ຊ່ວງວັນທີ" : "Date range");
                      })()}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={12}
                  color={filterRange !== "all" ? "#fff" : colors.textSecondary}
                />
              </Pressable>
              {filters.map((f) => {
                const isActive = activeFilter === f.key;
                const filterCount = f.key === "all" ? notifications.length : notifications.filter(n => n.type === f.key).length;
                return (
                  <Pressable
                    key={f.key}
                    onPress={() => { setActiveFilter(f.key); haptic(); }}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: isActive
                          ? PRIMARY
                          : isDark
                            ? "rgba(255,255,255,0.08)"
                            : "rgba(0,53,189,0.06)",
                        borderColor: isActive
                          ? PRIMARY
                          : isDark
                            ? "rgba(255,255,255,0.12)"
                            : "rgba(0,53,189,0.12)",
                      },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: isActive ? "#fff" : colors.textSecondary }]}>
                      {f.label}
                    </Text>
                    {filterCount > 0 && (
                      <View style={[styles.chipCount, { backgroundColor: isActive ? "rgba(255,255,255,0.25)" : PRIMARY + "15" }]}>
                        <Text style={[styles.chipCountText, { color: isActive ? "#fff" : PRIMARY }]}>{formatNumber(filterCount)}</Text>
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>

            <ScrollView
              style={styles.scrollArea}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
            >
              {hasResults ? (
                <>
                  {renderGroup(lo ? "ມື້ນີ້" : "Today", todayItems)}
                  {renderGroup(lo ? "ອາທິດນີ້" : "This Week", thisWeekItems)}
                  {renderGroup(lo ? "ກ່ອນໜ້ານີ້" : "Earlier", earlierItems)}
                </>
              ) : (
                <View style={styles.emptyState}>
                  <View style={[styles.emptyIconCircle, { backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,53,189,0.06)" }]}>
                    <Ionicons name="notifications-off-outline" size={40} color={colors.textMuted} />
                  </View>
                  <Text style={[styles.emptyTitle, { color: colors.text }]}>
                    {lo ? "ບໍ່ມີແຈ້ງເຕືອນ" : "No notifications"}
                  </Text>
                  <Text style={[styles.emptyDesc, { color: colors.textSecondary }]}>
                    {lo ? "ແຈ້ງເຕືອນໃໝ່ຈະສະແດງຢູ່ນີ້" : "New notifications will appear here"}
                  </Text>
                </View>
              )}
            </ScrollView>
          </>
        )}

        {viewMode === "settings" && renderSettingsView()}
      </View>

      {/* Date-range picker sheet */}
      <Modal
        visible={filterSheet !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setFilterSheet(null)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setFilterSheet(null)} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: isDark ? "#0f172a" : "#ffffff", paddingBottom: insets.bottom + 24 },
          ]}
        >
          <View style={[styles.sheetHandle, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.2)" }]} />
          <Text style={[styles.sheetTitle, { color: colors.text }]}>
            {lo ? "ເລືອກຊ່ວງວັນທີ" : "Select Date Range"}
          </Text>
          <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false}>
            {DATE_RANGE_OPTIONS.map((opt) => {
              const selected = filterRange === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => { setFilterRange(opt.key); setFilterSheet(null); haptic(); }}
                  style={({ pressed }) => [
                    styles.sheetRow,
                    {
                      borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
                      backgroundColor: selected
                        ? PRIMARY + "12"
                        : pressed
                          ? (isDark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.03)")
                          : "transparent",
                    },
                  ]}
                >
                  <Text style={[styles.sheetRowText, { color: selected ? PRIMARY : colors.text }]}>
                    {lo ? opt.lo : opt.en}
                  </Text>
                  {selected && <Ionicons name="checkmark" size={18} color={PRIMARY} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </Modal>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  headerLabel: {
    fontSize: 11,
    fontWeight: "700" as const,
    letterSpacing: 1.5,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: "700" as const,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 8,
  },
  actionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  unreadBanner: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  unreadBannerInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  unreadBannerText: {
    fontSize: 13,
    fontWeight: "600" as const,
  },
  filterRow: {
    marginTop: 12,
    maxHeight: 44,
  },
  filterContent: {
    paddingHorizontal: 20,
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "600" as const,
  },
  chipCount: {
    minWidth: 20,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  chipCountText: {
    fontSize: 10,
    fontWeight: "700" as const,
  },
  scrollArea: {
    flex: 1,
    marginTop: 8,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  groupContainer: {
    marginTop: 16,
  },
  groupLabel: {
    fontSize: 13,
    fontWeight: "600" as const,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  notificationCard: {
    marginBottom: 10,
    padding: 14,
  },
  notificationRow: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  iconWrapper: {
    position: "relative",
    marginRight: 12,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  unreadDot: {
    position: "absolute",
    top: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#3b82f6",
    borderWidth: 2,
  },
  contentWrapper: {
    flex: 1,
  },
  notificationTitle: {
    fontSize: 15,
    marginBottom: 3,
  },
  notificationBody: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 6,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  notificationTime: {
    fontSize: 11,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  typeBadgeText: {
    fontSize: 10,
    fontWeight: "600" as const,
  },
  unreadIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginTop: 6,
    marginLeft: 4,
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 80,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600" as const,
    marginBottom: 8,
  },
  emptyDesc: {
    fontSize: 14,
    textAlign: "center",
    paddingHorizontal: 40,
    lineHeight: 20,
  },
  settingsSection: {
    padding: 16,
    marginBottom: 12,
  },
  settingsSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  settingsIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  settingsSectionTitle: {
    fontSize: 15,
    fontWeight: "700" as const,
  },
  settingsSectionDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  settingsGroupTitle: {
    fontSize: 15,
    fontWeight: "700" as const,
    marginBottom: 4,
  },
  settingsGroupDesc: {
    fontSize: 12,
    marginBottom: 12,
  },
  settingsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  settingsRowLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  settingsRowLabel: {
    fontSize: 14,
    fontWeight: "500" as const,
  },
  settingsRowDesc: {
    fontSize: 11,
    marginTop: 2,
  },
  channelRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    gap: 10,
  },
  channelIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  channelLabel: {
    fontSize: 14,
    fontWeight: "500" as const,
    flex: 1,
  },
  permissionBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  permissionTitle: {
    fontSize: 14,
    fontWeight: "600" as const,
  },
  permissionDesc: {
    fontSize: 12,
    marginTop: 2,
  },

  // Filter picker sheet
  sheetBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  sheetTitle: { fontSize: 16, fontWeight: "800" as const, marginBottom: 12 },
  sheetRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  sheetRowText: { fontSize: 14, fontWeight: "700" as const },
});
