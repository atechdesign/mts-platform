import React, { useCallback, useMemo, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import Colors from "@/constants/colors";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const H_PAD = 16;
const ONLINE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const ONLINE_COLOR = "#059669";
const OFFLINE_COLOR = "#94a3b8";

const isOnline = (lastSeenAt: any): boolean => {
  if (!lastSeenAt) return false;
  const t = new Date(lastSeenAt).getTime();
  if (!Number.isFinite(t)) return false;
  return Date.now() - t <= ONLINE_WINDOW_MS;
};

const fmtDateTime = (v: any): string => {
  if (!v) return "—";
  const t = new Date(v).getTime();
  if (!Number.isFinite(t)) return "—";
  const d = new Date(t);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function FleetStatusScreen() {
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const lo = language === "lo";
  const qc = useQueryClient();

  const [refreshing, setRefreshing] = useState(false);

  const { data: raw, isLoading } = useQuery<any>({ queryKey: ["/api/gps/devices"] });

  const devices: any[] = Array.isArray(raw) ? raw : (raw && raw.data ? raw.data : []);

  const { total, online, offline } = useMemo(() => {
    let on = 0;
    for (const d of devices) {
      if (isOnline(d?.lastSeenAt)) on += 1;
    }
    return { total: devices.length, online: on, offline: devices.length - on };
  }, [devices]);

  const haptic = useCallback(() => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await qc.invalidateQueries({ queryKey: ["/api/gps/devices"] });
    setRefreshing(false);
  }, [qc]);

  const cardBg = isDark ? "rgba(255,255,255,0.05)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)";

  const stats = useMemo(
    () => [
      { label: lo ? "ອຸປະກອນທັງໝົດ" : "Total Devices", value: total, icon: "hardware-chip" as const, color: PRIMARY },
      { label: lo ? "ອອນລາຍ" : "Online", value: online, icon: "wifi" as const, color: ONLINE_COLOR },
      { label: lo ? "ອອບລາຍ" : "Offline", value: offline, icon: "cloud-offline" as const, color: OFFLINE_COLOR },
    ],
    [total, online, offline, lo]
  );

  return (
    <GradientBackground>
      <View style={[s.header, { paddingTop: insets.top + 4 }]}>
        <Pressable
          onPress={() => { haptic(); router.back(); }}
          style={[s.backBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.07)" : "rgba(0,53,189,0.07)" }]}
          hitSlop={8}
        >
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[s.headerTitle, { color: colors.text }]} numberOfLines={1}>
            {lo ? "ສະຖານະຍານພາຫະນະ / GPS" : "Fleet & GPS Status"}
          </Text>
          <Text style={[s.headerSub, { color: colors.textMuted }]} numberOfLines={1}>
            {lo ? "ສະຖານະອຸປະກອນ GPS ຕິດລົດ" : "GPS device connectivity"}
          </Text>
        </View>
      </View>

      {isLoading && !raw ? (
        <View style={s.loadingWrap}>
          <ActivityIndicator size="large" color={PRIMARY} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: H_PAD, paddingBottom: insets.bottom + 100, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />}
        >
          {/* KPI cards */}
          <View style={s.kpiGrid}>
            {stats.map((k) => (
              <View key={k.label} style={[s.kpiCard, { backgroundColor: cardBg, borderColor: cardBorder }]}>
                <View style={[s.kpiIcon, { backgroundColor: k.color + "18" }]}>
                  <Ionicons name={k.icon} size={16} color={k.color} />
                </View>
                <Text style={[s.kpiValue, { color: colors.text }]}>{k.value}</Text>
                <Text style={[s.kpiLabel, { color: colors.textMuted }]} numberOfLines={1}>{k.label}</Text>
              </View>
            ))}
          </View>

          {/* Device list */}
          <Text style={[s.sectionHeader, { color: colors.text }]}>
            {lo ? "ອຸປະກອນ" : "Devices"} ({formatNumber(total)})
          </Text>
          {total === 0 ? (
            <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder, alignItems: "center", paddingVertical: 28 }]}>
              <Ionicons name="hardware-chip-outline" size={40} color={colors.textMuted} />
              <Text style={[s.muted, { color: colors.textMuted, marginTop: 8 }]}>
                {lo ? "ບໍ່ມີອຸປະກອນ GPS" : "No GPS devices"}
              </Text>
            </View>
          ) : (
            <View style={[s.card, { backgroundColor: cardBg, borderColor: cardBorder, padding: 0 }]}>
              {devices.map((d, i) => {
                const on = isOnline(d?.lastSeenAt);
                const dotColor = on ? ONLINE_COLOR : OFFLINE_COLOR;
                const title = d?.label || d?.deviceId || (lo ? "ບໍ່ມີຊື່" : "Unnamed");
                return (
                  <View
                    key={String(d?.id ?? d?.deviceId ?? i)}
                    style={[s.devRow, i > 0 && { borderTopWidth: 1, borderTopColor: cardBorder }]}
                  >
                    <View style={[s.dot, { backgroundColor: dotColor }]} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text style={[s.devName, { color: colors.text }]} numberOfLines={1}>{title}</Text>
                      <View style={s.metaRow}>
                        {!!d?.vehicleId && (
                          <View style={s.metaChip}>
                            <Ionicons name="car-outline" size={11} color={colors.textMuted} />
                            <Text style={[s.metaChipText, { color: colors.textMuted }]} numberOfLines={1}>
                              {String(d.vehicleId)}
                            </Text>
                          </View>
                        )}
                        <Text style={[s.muted, { color: colors.textMuted }]} numberOfLines={1}>
                          {lo ? "ເຫັນຫຼ້າສຸດ" : "Last seen"}: {fmtDateTime(d?.lastSeenAt)}
                        </Text>
                      </View>
                    </View>
                    <Text style={[s.statusText, { color: dotColor }]}>
                      {on ? (lo ? "ອອນລາຍ" : "Online") : (lo ? "ອອບລາຍ" : "Offline")}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Footnote — live map & history live on web admin; this is a list only */}
          <Text style={[s.footNote, { color: colors.textMuted }]}>
            {lo
              ? "ແຜນທີ່ຕິດຕາມສົດ ແລະ ປະຫວັດແຕ່ລະອຸປະກອນ ເຮັດຢູ່ໜ້າເວັບແອັດມິນ"
              : "Live map tracking & per-device history are on the web admin."}
          </Text>
        </ScrollView>
      )}
    </GradientBackground>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: H_PAD, paddingBottom: 12, gap: 10 },
  backBtn: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  headerTitle: { fontSize: 18, fontWeight: "800", letterSpacing: -0.2 },
  headerSub: { fontSize: 11, marginTop: 2 },
  loadingWrap: { flex: 1, alignItems: "center", justifyContent: "center" },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8, columnGap: 8 },
  kpiCard: { width: "32%", borderRadius: 14, borderWidth: 1, padding: 12, gap: 4 },
  kpiIcon: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center", marginBottom: 4 },
  kpiValue: { fontSize: 20, fontWeight: "800", letterSpacing: -0.3 },
  kpiLabel: { fontSize: 11, fontWeight: "500" },
  card: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 8 },
  sectionHeader: { fontSize: 14, fontWeight: "800", marginTop: 6, marginBottom: 2, paddingHorizontal: 2 },
  muted: { fontSize: 11 },
  devRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, paddingHorizontal: 14 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  devName: { fontSize: 14, fontWeight: "700" },
  metaRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  metaChip: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: "rgba(0,0,0,0.04)", paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  metaChipText: { fontSize: 10, fontWeight: "600" },
  statusText: { fontSize: 11, fontWeight: "800" },
  footNote: { fontSize: 11, textAlign: "center", paddingHorizontal: 20, lineHeight: 16, marginTop: 4 },
});
