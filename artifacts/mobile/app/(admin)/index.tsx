import React, { useCallback, useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Dimensions,
  RefreshControl,
  Modal,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { LaoText as Text } from "@/components/LaoText";
import { useNotifications } from "@/lib/notification-context";
import { router } from "expo-router";
import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import Colors from "@/constants/colors";
import { RevenueOverviewSection } from "@/components/RevenueOverviewSection";
import { useDashboardStats, useRecentActivity } from "@/lib/use-dashboard-stats";
import { useRevenueDetail } from "@/lib/use-revenue-detail";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const H_PAD = 20;

const PROVINCE_PALETTE = ["#2563eb", "#0f766e", "#059669", "#d97706", "#0891b2", "#dc2626", "#0ea5e9", "#0891b2"];

function actionToIcon(action: string): { icon: any; color: string } {
  const a = (action || "").toUpperCase();
  if (a === "CREATE") return { icon: "add-circle", color: "#059669" };
  if (a === "UPDATE") return { icon: "create", color: "#3b82f6" };
  if (a === "DELETE") return { icon: "trash", color: "#dc2626" };
  if (a === "APPROVE") return { icon: "checkmark-circle", color: "#059669" };
  if (a === "REJECT") return { icon: "close-circle", color: "#dc2626" };
  return { icon: "document-text", color: "#f59e0b" };
}

function timeAgo(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const sec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
  if (sec < 60) return `${sec}s`;
  if (sec < 3600) return `${Math.floor(sec / 60)}m`;
  if (sec < 86400) return `${Math.floor(sec / 3600)}h`;
  return `${Math.floor(sec / 86400)}d`;
}

function formatLakShort(n: number): string {
  if (!n || !Number.isFinite(n)) return "₭ 0";
  if (n >= 1e12) return `₭ ${(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9) return `₭ ${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `₭ ${(n / 1e6).toFixed(1)}M`;
  return `₭ ${n.toLocaleString()}`;
}

export default function AdminDashboard() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { user } = useAuth();
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const { unreadCount } = useNotifications();
  const lo = language === "lo";

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  // Live data — useDashboardStats normalizes /api/dashboard-v2/summary +
  // /api/financial-dashboard/summary + /api/permits into the shape this screen
  // expects. Auto-refetches every 30s.
  const stats = useDashboardStats();
  const { data: recentActivity } = useRecentActivity(6);
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["/api/dashboard-v2/summary"] }),
      qc.invalidateQueries({ queryKey: ["/api/financial-dashboard/summary"] }),
      qc.invalidateQueries({ queryKey: ["/api/permits"] }),
      qc.invalidateQueries({ queryKey: ["/api/audit-logs"] }),
    ]);
    setRefreshing(false);
  }, [qc]);

  const kpis = useMemo(() => {
    return [
      { icon: "business" as const, label: lo ? "ບໍລິສັດ" : "Companies", value: String(stats.counts.companies), color: "#1a5ae8", bg: "rgba(26,90,232,0.1)" },
      { icon: "diamond" as const, label: lo ? "ໂຄງການ" : "Projects", value: String(stats.counts.concession_projects), color: "#3b82f6", bg: "rgba(59,130,246,0.1)" },
      { icon: "document-text" as const, label: lo ? "ຄຳຂໍລໍຖ້າ" : "Pending", value: String(stats.pending.permit_requests + stats.pending.movement_requests), color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
      { icon: "alert-circle" as const, label: lo ? "ໃບອະນຸຍາດທັງໝົດ" : "Permits Total", value: String(stats.counts.permits_total), color: "#ef4444", bg: "rgba(239,68,68,0.1)" },
    ];
  }, [stats, lo]);

  // Province summary — real revenue-by-province aggregation. useRevenueDetail
  // groups the gov-revenue royalty (resources) rows by company province and
  // sums the LAK amount per province. There's no per-province project count in
  // that aggregate, so the subtitle shows the real share-of-total instead.
  const royaltyDetail = useRevenueDetail({ category: "royalty" });
  const provinceRows = useMemo(() => {
    const byProv = royaltyDetail.data?.by_province ?? [];
    const total = byProv.reduce((s, p) => s + (p.amount_lak || 0), 0);
    return byProv.slice(0, 8).map((p, i) => ({
      name: lo ? p.name_lo : p.name_en,
      share: p.share_pct,
      revenue: p.amount_short,
      amountLak: p.amount_lak,
      rank: i + 1,
      totalProvinces: byProv.length,
      totalRevenue: total,
      color: p.color || PROVINCE_PALETTE[i % PROVINCE_PALETTE.length],
    }));
  }, [royaltyDetail.data, lo]);
  type ProvinceRow = (typeof provinceRows)[number];
  const [detailItem, setDetailItem] = useState<ProvinceRow | null>(null);

  const eventRows = useMemo(() => {
    // Translate raw audit action codes to human-readable Lao/En labels +
    // hide the dangling " · " when module/record fields are empty.
    const ACTION_MAP: Record<string, { lo: string; en: string }> = {
      APPROVE:        { lo: "ອະນຸມັດ",          en: "Approved" },
      REJECT:         { lo: "ປະຕິເສດ",          en: "Rejected" },
      CREATE:         { lo: "ສ້າງລາຍການໃໝ່",   en: "Created" },
      UPDATE:         { lo: "ແກ້ໄຂ",            en: "Updated" },
      DELETE:         { lo: "ລຶບ",              en: "Deleted" },
      submit_permit:  { lo: "ຍື່ນຄຳຂໍໃບອະນຸຍາດ", en: "Permit submitted" },
      issue_permit:   { lo: "ອອກໃບອະນຸຍາດ",    en: "Permit issued" },
      LOGIN:          { lo: "ເຂົ້າສູ່ລະບົບ",      en: "Logged in" },
      LOGOUT:         { lo: "ອອກຈາກລະບົບ",     en: "Logged out" },
      customs_decl:   { lo: "ແຈ້ງພາສີ",         en: "Customs declared" },
    };
    const rows = recentActivity ?? [];
    return rows.slice(0, 6).map((r) => {
      const ic = actionToIcon(r.action);
      const a = String(r.action || "");
      const label = ACTION_MAP[a] ?? ACTION_MAP[a.toUpperCase()] ?? { lo: a, en: a };
      const recordPart = r.record_id ? ` · #${r.record_id}` : "";
      const userPart = r.user_name ? ` · ${r.user_name}` : "";
      // The /api/audit-logs mapper (fromDb) emits `timestamp` + `createdAt`
      // (camelCase), NOT `created_at`. Read those first so the "time ago"
      // label isn't silently blank; keep `created_at` as a last fallback.
      const rawDate =
        (r as { timestamp?: string; createdAt?: string }).timestamp ??
        (r as { timestamp?: string; createdAt?: string }).createdAt ??
        r.created_at ??
        "";
      return {
        icon: ic.icon,
        color: ic.color,
        lo: `${label.lo}${recordPart}${userPart}`,
        en: `${label.en}${recordPart}${userPart}`,
        time: timeAgo(rawDate),
      };
    });
  }, [recentActivity]);

  return (
    <GradientBackground>
      {/* ── Header ── */}
      <View style={[st.header, { paddingTop: insets.top + webTopInset + 12 }]}>
        <View style={st.headerRow}>
          <View>
            <Text style={[st.headerLabel, { color: isDark ? "rgba(160,180,255,0.6)" : "rgba(0,53,189,0.5)" }]}>
              {lo ? "ຜູ້ດູແລລະບົບ" : "SYSTEM ADMIN"}
            </Text>
            <Text style={[st.headerTitle, { color: colors.text }]}>
              {lo ? "ພາບລວມ MTS" : "MTS Overview"}
            </Text>
          </View>
          <Pressable
            style={[st.iconBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,53,189,0.07)", borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,53,189,0.12)" }]}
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
        contentContainerStyle={{ paddingBottom: 110, paddingTop: 8, gap: 16 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={PRIMARY} />
        }
      >
        {/* Identity card */}
        <LinearGradient
          colors={["#0035BD", "#1a56db"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[st.identityCard, { marginHorizontal: H_PAD }]}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View style={st.avatarBox}>
              <Ionicons name="shield-checkmark" size={28} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff" }}>
                {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || (lo ? "ຜູ້ດູແລ" : "Admin")}
              </Text>
              <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.75)", marginTop: 2 }}>
                {lo ? "ຜູ້ດູແລລະບົບສູງສຸດ" : "Super Administrator · MTS"}
              </Text>
            </View>
            <View style={[st.rolePill, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
              <Text style={{ fontSize: 11, fontWeight: "700", color: "#fff" }}>ADMIN</Text>
            </View>
          </View>
        </LinearGradient>

        {/* KPI grid */}
        <View style={[st.kpiGrid, { marginHorizontal: H_PAD }]}>
          {kpis.map((k, i) => (
            <GlassCard key={i} style={st.kpiCard}>
              <View style={[st.kpiIconBox, { backgroundColor: k.bg }]}>
                <Ionicons name={k.icon} size={20} color={k.color} />
              </View>
              <Text style={[st.kpiValue, { color: colors.text }]}>{k.value}</Text>
              <Text style={[st.kpiLabel, { color: colors.textMuted }]} numberOfLines={1}>{k.label}</Text>
            </GlassCard>
          ))}
        </View>

        {/* ── Revenue Overview: 6 KPI cards + Donut + Bar ── */}
        <RevenueOverviewSection primaryColor={PRIMARY} />

        {/* Province summary */}
        <Text style={[st.sectionTitle, { color: colors.text, marginHorizontal: H_PAD }]}>
          {lo ? "ສະຫຼຸບຕາມແຂວງ" : "Province Summary"}
        </Text>
        <View style={{ marginHorizontal: H_PAD, gap: 8 }}>
          {provinceRows.length === 0 ? (
            <GlassCard><Text style={{ fontSize: 12, color: colors.textMuted, textAlign: "center", paddingVertical: 12 }}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No data"}</Text></GlassCard>
          ) : provinceRows.map((prov, i) => (
            <GlassCard key={i}>
              <Pressable onPress={() => { haptic(); setDetailItem(prov); }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View style={[st.provDot, { backgroundColor: prov.color + "15", borderColor: prov.color + "40" }]}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: prov.color }} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[{ fontSize: 14, fontWeight: "700" }, { color: colors.text }]}>{prov.name}</Text>
                    <Text style={[{ fontSize: 11 }, { color: colors.textMuted }]}>
                      {lo ? `${prov.share.toFixed(1)}% ຂອງລາຍຮັບ` : `${prov.share.toFixed(1)}% of revenue`}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <Text style={{ fontSize: 13, fontWeight: "700", color: prov.color }}>{formatNumber(prov.revenue)}</Text>
                  </View>
                </View>
              </Pressable>
            </GlassCard>
          ))}
        </View>

        {/* Recent activity */}
        <Text style={[st.sectionTitle, { color: colors.text, marginHorizontal: H_PAD }]}>
          {lo ? "ກິດຈະກຳລ່າສຸດ" : "Recent Activity"}
        </Text>
        <View style={{ marginHorizontal: H_PAD, gap: 8 }}>
          {eventRows.length === 0 ? (
            <GlassCard><Text style={{ fontSize: 12, color: colors.textMuted, textAlign: "center", paddingVertical: 12 }}>{lo ? "ບໍ່ມີກິດຈະກຳ" : "No recent activity"}</Text></GlassCard>
          ) : eventRows.map((ev, i) => (
            <GlassCard key={i}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={[st.eventIcon, { backgroundColor: ev.color + "12" }]}>
                  <Ionicons name={ev.icon} size={18} color={ev.color} />
                </View>
                <Text style={[{ fontSize: 13, fontWeight: "500", flex: 1, lineHeight: 18 }, { color: colors.text }]} numberOfLines={2}>
                  {lo ? ev.lo : ev.en}
                </Text>
                <Text style={[{ fontSize: 11 }, { color: colors.textMuted }]}>{ev.time}</Text>
              </View>
            </GlassCard>
          ))}
        </View>
      </ScrollView>

      {/* Province detail bottom-sheet */}
      <Modal
        transparent
        animationType="slide"
        visible={!!detailItem}
        onRequestClose={() => setDetailItem(null)}
      >
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDetailItem(null)}>
            <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.45)" }]} />
          </Pressable>
          {detailItem && (
            <View
              style={[
                st.sheet,
                { backgroundColor: colors.background, paddingBottom: insets.bottom + 20 },
              ]}
            >
              <View style={[st.grabber, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.15)" }]} />
              <View style={st.sheetHead}>
                <View style={[st.provDot, { backgroundColor: detailItem.color + "15", borderColor: detailItem.color + "40" }]}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: detailItem.color }} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[st.sheetTitle, { color: colors.text }]}>{detailItem.name}</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                    {lo ? "ລາຍຮັບຄ່າພາກຫຼວງຕາມແຂວງ" : "Royalty revenue by province"}
                  </Text>
                </View>
                <View style={[st.rankPill, { backgroundColor: detailItem.color + "15" }]}>
                  <Text style={{ fontSize: 12, fontWeight: "800", color: detailItem.color }}>
                    {`#${detailItem.rank}`}
                  </Text>
                </View>
              </View>

              <ScrollView style={{ maxHeight: SCREEN_H * 0.5 }} showsVerticalScrollIndicator={false}>
                <InfoRow label={lo ? "ແຂວງ" : "Province"} value={detailItem.name} colors={colors} />
                <InfoRow
                  label={lo ? "ລາຍຮັບ" : "Revenue"}
                  value={detailItem.revenue}
                  colors={colors}
                  valueColor={detailItem.color}
                />
                <InfoRow
                  label={lo ? "ຈຳນວນເຕັມ (₭)" : "Amount (₭)"}
                  value={`₭ ${Math.round(detailItem.amountLak).toLocaleString()}`}
                  colors={colors}
                />
                <InfoRow
                  label={lo ? "ສ່ວນແບ່ງຂອງລາຍຮັບ" : "Share of revenue"}
                  value={`${detailItem.share.toFixed(1)}%`}
                  colors={colors}
                />
                <InfoRow
                  label={lo ? "ອັນດັບ" : "Rank"}
                  value={`${detailItem.rank} / ${detailItem.totalProvinces}`}
                  colors={colors}
                />
                <InfoRow
                  label={lo ? "ລາຍຮັບລວມທຸກແຂວງ" : "Total (all provinces)"}
                  value={formatLakShort(detailItem.totalRevenue)}
                  colors={colors}
                />
              </ScrollView>
            </View>
          )}
        </View>
      </Modal>
    </GradientBackground>
  );
}

function InfoRow({
  label,
  value,
  colors,
  valueColor,
}: {
  label: string;
  value: string;
  colors: { text: string; textMuted: string };
  valueColor?: string;
}) {
  return (
    <View style={st.infoRow}>
      <Text style={{ fontSize: 13, color: colors.textMuted, flexShrink: 1, marginRight: 12 }}>{label}</Text>
      <Text style={{ fontSize: 13, fontWeight: "700", color: valueColor ?? colors.text, textAlign: "right" }}>
        {value}
      </Text>
    </View>
  );
}

const SCREEN_W = Dimensions.get("window").width;
const SCREEN_H = Dimensions.get("window").height;

const st = StyleSheet.create({
  header: { paddingHorizontal: H_PAD, paddingBottom: 14 },
  headerRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  headerLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 2 },
  headerTitle: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  iconBtn: { width: 40, height: 40, borderRadius: 13, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  notifDot: { position: "absolute", top: -4, right: -4, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: "#ef4444", alignItems: "center", justifyContent: "center", paddingHorizontal: 3 },
  notifDotText: { fontSize: 9, fontWeight: "700", color: "#fff" },
  identityCard: { borderRadius: 22, padding: 18, overflow: "hidden" },
  avatarBox: { width: 52, height: 52, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  rolePill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  // 2-column responsive grid — on phone we get 2 cards per row, on tablet/web
  // the wider container (max 1024 from GradientBackground) gives 4 per row.
  // basis: "23%" + flexGrow:1 keeps each card ≥ ~1/4 width on wide screens
  // but lets them fill to 2-per-row on narrow ones via flexWrap.
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  kpiCard: { flexBasis: "23%", flexGrow: 1, minWidth: 140, alignItems: "center", padding: 14, gap: 6 },
  kpiIconBox: { width: 44, height: 44, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  kpiValue: { fontSize: 26, fontWeight: "800" },
  kpiLabel: { fontSize: 11, fontWeight: "600", textAlign: "center" },
  sectionTitle: { fontSize: 15, fontWeight: "700", marginTop: 4 },
  provDot: { width: 36, height: 36, borderRadius: 11, borderWidth: 1.5, alignItems: "center", justifyContent: "center" },
  eventIcon: { width: 38, height: 38, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: H_PAD, paddingTop: 10 },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: "center", marginBottom: 14 },
  sheetHead: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 8 },
  sheetTitle: { fontSize: 18, fontWeight: "800" },
  rankPill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  infoRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "rgba(128,128,128,0.18)" },
});
