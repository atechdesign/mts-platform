import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Dimensions,
  Alert,
  Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { LaoText as Text } from "@/components/LaoText";
import { router } from "expo-router";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { useNotifications } from "@/lib/notification-context";
import { LinearGradient } from "expo-linear-gradient";
import { formatNumber } from "@/lib/format";


const OPERATOR_COLOR = "#059669";
const SCREEN_W = Dimensions.get("window").width;
const H_PAD = 20;

// Shape of one row produced by ACTIVE_TRUCKS.map(...) — reused by the detail
// sheet state so the tapped truck keeps its exact fields.
type TruckRow = {
  id: string;
  mineral: string;
  route: (lo: boolean) => string;
  status: string;
  eta: string;
  weight: string;
  origin: string;
  destination: string;
  driver: string;
};

// Empty in dev DB; the real list comes from /api/transport-permits +
// /api/transport-checkpoints + /api/audit-logs at component init time.

export default function OperatorDashboard() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { user } = useAuth();
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const { unreadCount } = useNotifications();

  const lo = language === "lo";

  // Detail bottom-sheet: holds the tapped truck row (shape = one ACTIVE_TRUCKS
  // entry) or null when closed.
  const [detailItem, setDetailItem] = useState<TruckRow | null>(null);

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const hour = new Date().getHours();
  const greeting = lo
    ? hour < 12 ? "ສະບາຍດີ ຕອນເຊົ້າ" : hour < 17 ? "ສະບາຍດີ ຕອນບ່າຍ" : "ສະບາຍດີ ຕອນແລງ"
    : hour < 12 ? "Good Morning" : hour < 17 ? "Good Afternoon" : "Good Evening";

  // Real data: /api/transport-manifests (operator's view of in-flight cargo),
  // /api/checkpoint-officer (border posts the operator can dispatch to), and
  // /api/permits filtered to active transport. /api/audit-logs feeds the
  // recent-activity rail. Dashboard summary comes from /api/dashboard-v2.
  const { data: vehiclesRaw } = useQuery<any[] | { data: any[] }>({ queryKey: ["/api/transport-manifests"] });
  const { data: checkpointsRaw } = useQuery<any[] | { data: any[] }>({ queryKey: ["/api/checkpoint-officer"] });
  const { data: permitsRaw } = useQuery<any[] | { data: any[] }>({ queryKey: ["/api/permits"] });
  const { data: logsRaw } = useQuery<{ items: any[] }>({ queryKey: ["/api/audit-logs", "?limit=10&sort=-created_at"] });
  const { data: summary } = useQuery<{ status: string; data: { taxes: number; concessions: number; resources: number; fees: number; fines: number; customs: number } }>({
    queryKey: ["/api/dashboard-v2/summary"],
  });

  const ACTIVE_TRUCKS = useMemo(() => {
    const rows: any[] = Array.isArray(vehiclesRaw) ? vehiclesRaw : (vehiclesRaw?.data ?? []);
    return rows.slice(0, 6).map((v: any) => {
      // /api/transport-manifests returns raw snake_case-less columns from
      // `SELECT * FROM transport_manifests`: mineral / plate / origin /
      // destination / declared_weight / actual_weight / status. There is no
      // cargo_type / weight / eta column, so read the real field names.
      const weight = v.actualWeight ?? v.declaredWeight ?? v.actual_weight ?? v.declared_weight;
      const weightNum = Number(weight);
      const origin = v.origin || "";
      const destination = v.destination || "";
      const row: TruckRow = {
        id: v.plate || `TP-${v.id}`,
        mineral: v.mineral || "",
        route: (_lo: boolean) => `${origin} → ${destination}`.trim().replace(/^→ |→ $/, "") || "—",
        status: (v.status === "in_transit" || v.status === "loading" || v.status === "checkpoint") ? v.status : "in_transit",
        eta: v.eta || "—",
        weight: Number.isFinite(weightNum) && weightNum > 0 ? `${weightNum.toLocaleString()}t` : "—",
        origin,
        destination,
        driver: v.driver || v.driverName || v.driver_name || "",
      };
      return row;
    });
  }, [vehiclesRaw]);

  const CHECKPOINTS = useMemo(() => {
    // /api/checkpoint-officer returns { status:"ok", data:{ CHECKPOINTS:[...],
    // INITIAL_PERMITS:[...] } } — an object under `data`, NOT a bare array.
    // Slicing `data` (an object) would throw; read data.CHECKPOINTS. Fields
    // are camelCase (name / nameEn / region / officers).
    const raw: any = checkpointsRaw;
    const rows: any[] = Array.isArray(raw)
      ? raw
      : Array.isArray(raw?.data?.CHECKPOINTS)
        ? raw.data.CHECKPOINTS
        : Array.isArray(raw?.data)
          ? raw.data
          : [];
    return rows.slice(0, 6).map((c: any) => ({
      id: String(c.id),
      name: (_lo: boolean) => c.name || c.nameEn || "—",
      region: (_lo: boolean) => c.region || "",
      trucks: Number(c.officers ?? 0),
      pending: 0,
    }));
  }, [checkpointsRaw]);

  const RECENT_LOGS = useMemo(() => {
    const rows: any[] = Array.isArray((logsRaw as any)?.items)
      ? (logsRaw as any).items
      : Array.isArray(logsRaw)
        ? (logsRaw as any[])
        : ((logsRaw as any)?.data ?? []);
    return rows.slice(0, 6).map((r: any) => {
      const a = (r.action || "").toUpperCase();
      const color = a === "CREATE" ? "#059669" : a === "DELETE" ? "#dc2626" : a === "UPDATE" ? "#3b82f6" : "#f59e0b";
      const icon: keyof typeof Ionicons.glyphMap =
        a === "CREATE" ? "checkmark-circle" :
        a === "DELETE" ? "trash" :
        a === "UPDATE" ? "create" :
        "document-text";
      const title = `${r.action || ""} · ${r.module_label || r.module_name || ""} ${r.record_id ?? ""}`.trim();
      // /api/audit-logs fromDb() emits `timestamp` + `createdAt` (ISO strings),
      // not `created_at`; reading created_at left every row's time blank.
      const rawTs = r.timestamp || r.createdAt || r.created_at;
      const ts = rawTs ? new Date(rawTs) : null;
      const time = ts && !isNaN(ts.getTime())
        ? ts.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : "";
      return { icon, color, lo: title, en: title, time };
    });
  }, [logsRaw]);

  const activePermits = (() => {
    const rows: any[] = Array.isArray(permitsRaw) ? permitsRaw : (permitsRaw?.data ?? []);
    return rows.filter(r => r.status === "in_transit" || r.status === "approved").length;
  })();

  const stats = [
    { icon: "car" as const, label: lo ? "ລົດຢູ່ໃນລະບົບ" : "Active Trucks", value: String((vehiclesRaw as any[])?.length ?? (vehiclesRaw as any)?.data?.length ?? 0), color: "#3b82f6", bg: "rgba(59,130,246,0.1)" },
    { icon: "scan" as const, label: lo ? "ດ່ານ" : "Checkpoints", value: String(CHECKPOINTS.length), color: OPERATOR_COLOR, bg: "rgba(5,150,105,0.1)" },
    { icon: "document-text" as const, label: lo ? "ໃບອະນຸຍາດເຄື່ອນທີ່" : "Permits Active", value: String(activePermits), color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
    { icon: "warning" as const, label: lo ? "ລາຍຮັບລວມ" : "Total Revenue", value: ((summary?.data?.taxes ?? 0) + (summary?.data?.customs ?? 0) >= 1e9 ? `${(((summary?.data?.taxes ?? 0) + (summary?.data?.customs ?? 0)) / 1e9).toFixed(1)}B ₭` : "0 ₭"), color: "#dc2626", bg: "rgba(220,38,38,0.1)" },
  ];

  const truckStatusCfg = {
    in_transit: { color: "#3b82f6", lo: "ກຳລັງເດີນທາງ", en: "In Transit" },
    checkpoint: { color: "#f59e0b", lo: "ຢູ່ດ່ານ", en: "At Checkpoint" },
    loading: { color: "#0891b2", lo: "ກຳລັງໂຫຼດ", en: "Loading" },
  };

  return (
    <GradientBackground>
      <View style={[st.header, { paddingTop: insets.top + webTopInset + 12 }]}>
        <View style={st.headerRow}>
          <View>
            <Text style={[st.headerLabel, { color: isDark ? "rgba(52,211,153,0.65)" : "rgba(5,150,105,0.55)" }]}>
              {lo ? "ຜູ້ດຳເນີນງານ" : "OPERATOR"}
            </Text>
            <Text style={[st.headerTitle, { color: colors.text }]}>
              {lo ? "ພາບລວມ" : "Overview"}
            </Text>
          </View>
          <Pressable
            style={[st.iconBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(5,150,105,0.07)", borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(5,150,105,0.18)" }]}
            onPress={() => { haptic(); router.push("/notifications"); }}
          >
            <Ionicons name="notifications-outline" size={20} color={colors.text} />
            {unreadCount > 0 && (
              <View style={st.notifDot}>
                <Text style={st.notifDotText}>{unreadCount > 9 ? "9+" : unreadCount}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: 110, paddingTop: 4, gap: 14 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Identity card */}
        <LinearGradient colors={["#065f46", "#059669", "#34d399"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.identityCard}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View style={st.avatarBox}>
              <Ionicons name="construct" size={26} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.72)", fontWeight: "600" }}>{greeting}</Text>
              <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff", marginTop: 1 }}>
                {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || (lo ? "ຜູ້ດຳເນີນງານ" : "Operator")}
              </Text>
            </View>
            <View style={[st.rolePill, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
              <Text style={{ fontSize: 10, fontWeight: "700", color: "#fff" }}>OPERATOR</Text>
            </View>
          </View>
          <View style={[st.aiStatusRow, { borderTopColor: "rgba(255,255,255,0.2)" }]}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: "#4ade80" }} />
            <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.85)", fontWeight: "600" }}>
              {lo ? `${ACTIVE_TRUCKS.length} ລົດກຳລັງເດີນທາງ · ດ່ານ 3 ຈຸດ` : `${ACTIVE_TRUCKS.length} trucks active · 3 checkpoints`}
            </Text>
          </View>
        </LinearGradient>

        {/* KPI grid */}
        <View style={st.kpiGrid}>
          {stats.map((s, i) => (
            <GlassCard key={i} style={st.kpiCard}>
              <View style={[st.kpiIconBox, { backgroundColor: s.bg }]}>
                <Ionicons name={s.icon} size={20} color={s.color} />
              </View>
              <Text style={[st.kpiValue, { color: colors.text }]}>{s.value}</Text>
              <Text style={[st.kpiLabel, { color: colors.textMuted }]} numberOfLines={2}>{s.label}</Text>
            </GlassCard>
          ))}
        </View>

        {/* Quick actions */}
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable onPress={() => { haptic(); router.push("/workspace"); }} style={({ pressed }) => [st.quickBtn, { flex: 1, backgroundColor: isDark ? "rgba(0,53,189,0.2)" : "rgba(0,53,189,0.07)", borderColor: isDark ? "rgba(0,53,189,0.5)" : "rgba(0,53,189,0.2)", opacity: pressed ? 0.8 : 1 }]}>
            <Ionicons name="qr-code" size={20} color="#0035BD" />
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#0035BD" }}>{lo ? "ສະແກນ QR" : "Scan QR"}</Text>
          </Pressable>
          {/* Log Entry: left as haptic-only — no create/log endpoint or target
              screen is defined for the operator role yet. */}
          <Pressable onPress={haptic} style={({ pressed }) => [st.quickBtn, { flex: 1, backgroundColor: isDark ? "rgba(5,150,105,0.2)" : "rgba(5,150,105,0.08)", borderColor: isDark ? "rgba(5,150,105,0.5)" : "rgba(5,150,105,0.2)", opacity: pressed ? 0.8 : 1 }]}>
            <Ionicons name="clipboard" size={20} color={OPERATOR_COLOR} />
            <Text style={{ fontSize: 12, fontWeight: "700", color: OPERATOR_COLOR }}>{lo ? "ບັນທຶກ" : "Log Entry"}</Text>
          </Pressable>
          <Pressable onPress={() => { haptic(); router.push("/field-incident" as any); }} style={({ pressed }) => [st.quickBtn, { flex: 1, backgroundColor: isDark ? "rgba(245,158,11,0.2)" : "rgba(245,158,11,0.08)", borderColor: isDark ? "rgba(245,158,11,0.5)" : "rgba(245,158,11,0.2)", opacity: pressed ? 0.8 : 1 }]}>
            <Ionicons name="document-text" size={20} color="#d97706" />
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#d97706" }}>{lo ? "ລາຍງານ" : "Report"}</Text>
          </Pressable>
        </View>

        {/* Active trucks */}
        <Text style={[st.sectionTitle, { color: colors.text }]}>{lo ? "ລົດບັນທຸກທີ່ເຄື່ອນໄຫວ" : "Active Trucks"}</Text>
        {ACTIVE_TRUCKS.length === 0 && (
          <GlassCard><Text style={{ fontSize: 12, color: colors.textMuted, textAlign: "center", paddingVertical: 12 }}>{lo ? "ບໍ່ມີລົດເຄື່ອນໄຫວ" : "No active trucks"}</Text></GlassCard>
        )}
        {ACTIVE_TRUCKS.map(truck => {
          const cfg = truckStatusCfg[truck.status as keyof typeof truckStatusCfg];
          return (
            <GlassCard key={truck.id} style={{ marginBottom: 8 }}>
              <Pressable onPress={() => { haptic(); setDetailItem(truck); }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={[st.truckIcon, { backgroundColor: cfg.color + "14" }]}>
                    <Ionicons name="car" size={20} color={cfg.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[{ fontSize: 14, fontWeight: "700" }, { color: colors.text }]}>{truck.id}</Text>
                    <Text style={[{ fontSize: 11 }, { color: colors.textMuted }]}>{truck.route(lo)} · {formatNumber(truck.weight)}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <View style={{ backgroundColor: cfg.color + "14", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 7 }}>
                      <Text style={{ fontSize: 10, fontWeight: "700", color: cfg.color }}>{lo ? cfg.lo : cfg.en}</Text>
                    </View>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>ETA {truck.eta}</Text>
                  </View>
                </View>
              </Pressable>
            </GlassCard>
          );
        })}

        {/* Checkpoints */}
        <Text style={[st.sectionTitle, { color: colors.text }]}>{lo ? "ດ່ານກວດ" : "Checkpoints"}</Text>
        <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
          {CHECKPOINTS.map(cp => (
            <GlassCard key={cp.id} style={{ flexBasis: "48%", flexGrow: 1, minWidth: 140, alignItems: "center", padding: 14, gap: 6 }}>
              <View style={[{ width: 40, height: 40, borderRadius: 12, backgroundColor: "rgba(5,150,105,0.12)", alignItems: "center", justifyContent: "center" }]}>
                <Ionicons name="scan" size={20} color={OPERATOR_COLOR} />
              </View>
              <Text style={[{ fontSize: 12, fontWeight: "700", textAlign: "center" }, { color: colors.text }]} numberOfLines={2}>{cp.name(lo)}</Text>
              <Text style={[{ fontSize: 11 }, { color: colors.textMuted }]}>{lo ? `${cp.trucks} ລົດ` : `${cp.trucks} trucks`}</Text>
              {cp.pending > 0 && (
                <View style={{ backgroundColor: "rgba(245,158,11,0.12)", paddingHorizontal: 8, paddingVertical: 2, borderRadius: 7 }}>
                  <Text style={{ fontSize: 10, fontWeight: "700", color: "#d97706" }}>{lo ? `${cp.pending} ລໍຖ້າ` : `${cp.pending} pending`}</Text>
                </View>
              )}
            </GlassCard>
          ))}
        </View>

        {/* Activity log */}
        <Text style={[st.sectionTitle, { color: colors.text }]}>{lo ? "ໄດອາລີ" : "Activity Log"}</Text>
        {RECENT_LOGS.length === 0 && (
          <GlassCard><Text style={{ fontSize: 12, color: colors.textMuted, textAlign: "center", paddingVertical: 12 }}>{lo ? "ບໍ່ມີກິດຈະກຳ" : "No activity"}</Text></GlassCard>
        )}
        {RECENT_LOGS.map((log, i) => (
          <GlassCard key={i} style={{ marginBottom: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={[{ width: 36, height: 36, borderRadius: 11, alignItems: "center", justifyContent: "center" }, { backgroundColor: log.color + "14" }]}>
                <Ionicons name={log.icon} size={18} color={log.color} />
              </View>
              <Text style={[{ fontSize: 13, fontWeight: "500", flex: 1 }, { color: colors.text }]} numberOfLines={1}>
                {lo ? log.lo : log.en}
              </Text>
              <Text style={[{ fontSize: 11 }, { color: colors.textMuted }]}>{log.time}</Text>
            </View>
          </GlassCard>
        ))}
      </ScrollView>

      {/* Active-truck detail bottom sheet */}
      <Modal
        transparent
        animationType="slide"
        visible={!!detailItem}
        onRequestClose={() => setDetailItem(null)}
      >
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDetailItem(null)} />
          {detailItem && (() => {
            const cfg = truckStatusCfg[detailItem.status as keyof typeof truckStatusCfg] ?? truckStatusCfg.in_transit;
            return (
              <View style={[st.sheet, { backgroundColor: isDark ? "#181a2a" : "#f8f9fc", paddingBottom: insets.bottom + 16 }]}>
                <View style={[st.grabber, { backgroundColor: isDark ? "rgba(255,255,255,0.18)" : "rgba(0,0,0,0.14)" }]} />
                <View style={st.sheetHeader}>
                  <View style={[st.truckIcon, { backgroundColor: cfg.color + "14" }]}>
                    <Ionicons name="car" size={22} color={cfg.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[{ fontSize: 17, fontWeight: "800" }, { color: colors.text }]}>{detailItem.id}</Text>
                    <Text style={[{ fontSize: 12 }, { color: colors.textMuted }]} numberOfLines={1}>{detailItem.route(lo)}</Text>
                  </View>
                  <View style={{ backgroundColor: cfg.color + "14", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 }}>
                    <Text style={{ fontSize: 11, fontWeight: "700", color: cfg.color }}>{lo ? cfg.lo : cfg.en}</Text>
                  </View>
                </View>
                <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ paddingTop: 6 }} showsVerticalScrollIndicator={false}>
                  <InfoRow icon="car-outline" label={lo ? "ປ້າຍທະບຽນ" : "Plate"} value={detailItem.id} colors={colors} />
                  <InfoRow icon="person-outline" label={lo ? "ຄົນຂັບ" : "Driver"} value={detailItem.driver || "—"} colors={colors} />
                  <InfoRow icon="pulse-outline" label={lo ? "ສະຖານະ" : "Status"} value={lo ? cfg.lo : cfg.en} colors={colors} />
                  <InfoRow icon="diamond-outline" label={lo ? "ແຮ່ທາດ" : "Mineral"} value={detailItem.mineral || "—"} colors={colors} />
                  <InfoRow icon="location-outline" label={lo ? "ຕົ້ນທາງ" : "Origin"} value={detailItem.origin || "—"} colors={colors} />
                  <InfoRow icon="flag-outline" label={lo ? "ປາຍທາງ" : "Destination"} value={detailItem.destination || "—"} colors={colors} />
                  <InfoRow icon="scale-outline" label={lo ? "ນ້ຳໜັກ" : "Weight"} value={detailItem.weight} colors={colors} />
                  <InfoRow icon="time-outline" label="ETA" value={detailItem.eta} colors={colors} />
                </ScrollView>
                <Pressable
                  onPress={() => { haptic(); setDetailItem(null); }}
                  style={({ pressed }) => [st.sheetCloseBtn, { backgroundColor: OPERATOR_COLOR, opacity: pressed ? 0.85 : 1 }]}
                >
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "#fff" }}>{lo ? "ປິດ" : "Close"}</Text>
                </Pressable>
              </View>
            );
          })()}
        </View>
      </Modal>
    </GradientBackground>
  );
}

function InfoRow({ icon, label, value, colors }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; colors: any }) {
  return (
    <View style={st.infoRow}>
      <Ionicons name={icon} size={15} color={colors.textMuted} />
      <Text style={[st.infoLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text style={[st.infoValue, { color: colors.text }]} numberOfLines={1}>{value}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  header: { paddingHorizontal: H_PAD, paddingBottom: 12 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 2 },
  headerTitle: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  iconBtn: { width: 40, height: 40, borderRadius: 13, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  notifDot: { position: "absolute", top: -4, right: -4, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: "#ef4444", alignItems: "center", justifyContent: "center", paddingHorizontal: 3 },
  notifDotText: { fontSize: 9, fontWeight: "700", color: "#fff" },
  identityCard: { borderRadius: 22, padding: 18, overflow: "hidden" },
  avatarBox: { width: 50, height: 50, borderRadius: 15, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  rolePill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  aiStatusRow: { flexDirection: "row", alignItems: "center", gap: 6, borderTopWidth: 1, paddingTop: 12, marginTop: 14 },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpiCard: { flexBasis: "48%", flexGrow: 1, minWidth: 140, alignItems: "center", padding: 14, gap: 6 },
  kpiIconBox: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  kpiValue: { fontSize: 26, fontWeight: "800" },
  kpiLabel: { fontSize: 11, fontWeight: "600", textAlign: "center" },
  quickBtn: { borderWidth: 1, borderRadius: 15, paddingVertical: 13, alignItems: "center", gap: 6 },
  sectionTitle: { fontSize: 15, fontWeight: "700", marginTop: 2 },
  truckIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 10 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  sheetHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 },
  sheetCloseBtn: { marginTop: 14, borderRadius: 14, paddingVertical: 14, alignItems: "center" },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "rgba(128,128,128,0.18)" },
  infoLabel: { fontSize: 13, fontWeight: "500" },
  infoValue: { fontSize: 13, fontWeight: "600", marginLeft: "auto", textAlign: "right", flexShrink: 1 },
});
