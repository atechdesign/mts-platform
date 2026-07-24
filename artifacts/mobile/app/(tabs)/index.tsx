import React, { useMemo, useState } from "react";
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
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery } from "@tanstack/react-query";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useNotifications } from "@/lib/notification-context";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { usePermitRequests } from "@/lib/use-permit-requests";
import Colors from "@/constants/colors";

const PRIMARY = Colors.primary;
const SCREEN_W = Dimensions.get("window").width;
const H_PAD = 20;

// Mineral-name → color/icon palette. Hardcoded because the backend stores
// minerals as Lao strings and the visual mapping is a frontend concern.
const MINERAL_COLORS: Record<string, string> = {
  ທອງຄຳ: "#d97706",
  Gold: "#d97706",
  ທອງແດງ: "#b45309",
  Copper: "#b45309",
  ໂປຕາດ: "#0f766e",
  Potash: "#0f766e",
  ດີນ: "#65a30d",
  Bauxite: "#65a30d",
};
function colorFor(mineral: string | undefined): string {
  if (!mineral) return PRIMARY;
  for (const key of Object.keys(MINERAL_COLORS)) {
    if (mineral.includes(key)) return MINERAL_COLORS[key];
  }
  return PRIMARY;
}
function formatLak(n: number | string | null | undefined): string {
  const v = Number(n ?? 0);
  if (!Number.isFinite(v) || v === 0) return "₭ 0";
  if (v >= 1_000_000_000) return `₭ ${(v / 1_000_000_000).toFixed(1)}B`;
  if (v >= 1_000_000) return `₭ ${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 1_000) return `₭ ${(v / 1_000).toFixed(0)}K`;
  return `₭ ${v.toFixed(0)}`;
}
// Billing-notice `type` from the API is a raw enum ("concession" | "fund"),
// not a display label — map it to a bilingual string with a safe default.
function billingTypeLabel(type: string | null | undefined, lo: boolean): string {
  switch (type) {
    case "concession":
      return lo ? "ຄ່າສຳປະທານ" : "Concession Fee";
    case "fund":
      return lo ? "ເງິນກອງທຶນ" : "Fund Contribution";
    default:
      return lo ? "ໃບແຈ້ງຊຳລະ" : "Billing Notice";
  }
}
function shortDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return `${String(d.getUTCDate()).padStart(2, "0")}/${String(d.getUTCMonth() + 1).padStart(2, "0")}/${d.getUTCFullYear()}`;
}

export default function CompanyOverview() {
  const insets = useSafeAreaInsets();
  const tabBarHeight = useBottomTabBarHeight();
  const webTopInset = Platform.OS === "web" ? 0 : 0;
  const { colors, isDark } = useTheme();
  const { t, language } = useLanguage();
  const { unreadCount } = useNotifications();
  const { user } = useAuth();
  const lo = language === "lo";

  // Concession row selected for the detail bottom-sheet (null = closed).
  const [detailItem, setDetailItem] = useState<any | null>(null);

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const statusCfg = {
    active: { color: "#059669", bg: "rgba(5,150,105,0.12)", lo: "ດຳເນີນງານ", en: "Active" },
    review: { color: "#d97706", bg: "rgba(217,119,6,0.12)", lo: "ກວດສອບ", en: "Under Review" },
    expired: { color: "#dc2626", bg: "rgba(220,38,38,0.12)", lo: "ໝົດອາຍຸ", en: "Expired" },
    pending: { color: "#f59e0b", bg: "rgba(245,158,11,0.12)", lo: "ລໍຖ້າ", en: "Pending" },
    overdue: { color: "#dc2626", bg: "rgba(220,38,38,0.12)", lo: "ເກີນກຳໜົດ", en: "Overdue" },
    paid: { color: "#059669", bg: "rgba(5,150,105,0.12)", lo: "ຊຳລະ", en: "Paid" },
    approved: { color: "#059669", bg: "rgba(5,150,105,0.12)", lo: "ອະນຸມັດ", en: "Approved" },
    rejected: { color: "#dc2626", bg: "rgba(220,38,38,0.12)", lo: "ປະຕິເສດ", en: "Rejected" },
  };

  // ── Real data from mts-api ───────────────────────────────────────────────
  // Concessions: top 5 (no company-scope until User type carries TIN).
  // Endpoint is /api/concession-projects (okPaginated envelope: { data: [...] });
  // the plain /api/concessions path does not exist and 404s.
  const { data: concessionsRaw } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/concession-projects"],
    enabled: !!user,
  });
  const concessionRows: any[] = useMemo(() => {
    const rows = Array.isArray(concessionsRaw) ? concessionsRaw : (concessionsRaw?.data ?? []);
    return rows.slice(0, 5);
  }, [concessionsRaw]);

  // Billing notices → "My Payments" card.
  // Endpoint is /api/notifications/billing-notices (returns a bare array);
  // the plain /api/billing-notices path does not exist and 404s.
  const { data: billingRaw } = useQuery<any[] | { data: any[] }>({
    queryKey: ["/api/notifications/billing-notices"],
    enabled: !!user,
  });
  const billingRows: any[] = useMemo(() => {
    const rows = Array.isArray(billingRaw) ? billingRaw : (billingRaw?.data ?? []);
    return rows.slice(0, 5);
  }, [billingRaw]);

  // Recent permit requests via shared hook.
  const { data: requestsList } = usePermitRequests({ enabled: !!user });
  const requestRows: any[] = useMemo(
    () => ((requestsList as unknown as any[] | undefined) ?? []).slice(0, 5),
    [requestsList]
  );

  const totalDueLak = useMemo(
    () => billingRows.filter(b => (b.status ?? "pending") !== "paid").reduce((sum, b) => sum + Number(b.amountLAK ?? 0), 0),
    [billingRows]
  );
  const totalDue = formatLak(totalDueLak);
  const pendingRequests = requestRows.filter(r => r.status === "pending").length;

  return (
    <GradientBackground>
      <View style={[st.header, { paddingTop: insets.top + webTopInset + 12 }]}>
        <View style={st.headerRow}>
          <View>
            <Text style={[st.headerLabel, { color: isDark ? "rgba(160,180,255,0.6)" : "rgba(0,53,189,0.5)" }]}>Mineral Tracking System</Text>
            <Text style={[st.headerTitle, { color: colors.text }]}>{lo ? "ພາບລວມ" : "Overview"}</Text>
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
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: tabBarHeight + 20, paddingTop: 4, gap: 14 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Identity card */}
        <LinearGradient colors={["#0035BD", "#1a56db", "#2563eb"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.identityCard}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
            <View style={st.avatarBox}>
              <Ionicons name="business" size={26} color="#fff" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff" }}>
                {[user?.firstName, user?.lastName].filter(Boolean).join(" ") || (lo ? "ບໍລິສັດ" : "Company")}
              </Text>
              <Text style={{ fontSize: 12, color: "rgba(255,255,255,0.72)", marginTop: 2 }}>
                {lo ? "ສຳປະທານ ແຮ່ທາດ · MTS" : "Mining Concession Holder · MTS"}
              </Text>
            </View>
            <View style={[st.rolePill, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
              <Text style={{ fontSize: 10, fontWeight: "700", color: "#fff" }}>COMPANY</Text>
            </View>
          </View>
          <View style={[st.summaryRow, { borderTopColor: "rgba(255,255,255,0.2)" }]}>
            {[
              { label: lo ? "ໂຄງການ" : "Mines", value: String(concessionRows.length) },
              { label: lo ? "ລໍຖ້າ" : "Pending", value: String(pendingRequests) },
              { label: lo ? "ຕ້ອງຊຳລະ" : "Due", value: totalDue },
            ].map((s, i) => (
              <View key={i} style={{ flex: 1, alignItems: "center" }}>
                <Text style={{ fontSize: 16, fontWeight: "800", color: "#fff" }}>{s.value}</Text>
                <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.7)", marginTop: 2 }}>{s.label}</Text>
              </View>
            ))}
          </View>
        </LinearGradient>

        {/* My concessions */}
        <Text style={[st.sectionTitle, { color: colors.text }]}>{lo ? "ສຳປະທານຂອງຂ້ອຍ" : "My Concessions"}</Text>
        {concessionRows.length === 0 ? (
          <GlassCard><Text style={{ fontSize: 12, color: colors.textMuted, textAlign: "center", paddingVertical: 12 }}>{lo ? "ບໍ່ມີຂໍ້ມູນ" : "No concessions"}</Text></GlassCard>
        ) : concessionRows.map((c: any) => {
          const color = colorFor(c.mineralType);
          const sc = statusCfg.active;
          return (
            <GlassCard key={c.id} style={{ marginBottom: 8 }}>
              <Pressable onPress={() => { haptic(); setDetailItem(c); }}>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
                  <View style={[st.mineralDot, { backgroundColor: color + "14" }]}>
                    <Ionicons name="diamond" size={18} color={color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[{ fontSize: 14, fontWeight: "700" }, { color: colors.text }]} numberOfLines={1}>{c.companyName}</Text>
                    <Text style={[{ fontSize: 11 }, { color: colors.textMuted }]}>{c.province || c.district || ""}</Text>
                    <Text style={[{ fontSize: 11, marginTop: 3 }, { color: colors.textMuted }]}>
                      {lo ? "ໝົດອາຍຸ" : "Exp"} {c.endDate || "—"}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 6 }}>
                    <View style={[{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, backgroundColor: sc.bg }]}>
                      <Text style={{ fontSize: 10, fontWeight: "700", color: sc.color }}>{c.mineralType || (lo ? "ແຮ່" : "Mineral")}</Text>
                    </View>
                  </View>
                </View>
              </Pressable>
            </GlassCard>
          );
        })}

        {/* Payments due */}
        <Text style={[st.sectionTitle, { color: colors.text }]}>{lo ? "ການຊຳລະ" : "Payments"}</Text>
        {billingRows.length === 0 ? (
          <GlassCard><Text style={{ fontSize: 12, color: colors.textMuted, textAlign: "center", paddingVertical: 12 }}>{lo ? "ບໍ່ມີລາຍການຊຳລະ" : "No payment notices"}</Text></GlassCard>
        ) : billingRows.map((b: any) => {
          const status = (b.status ?? "pending") as keyof typeof statusCfg;
          const sc = statusCfg[status] ?? statusCfg.pending;
          const color = status === "paid" ? "#059669" : "#d97706";
          return (
            <GlassCard key={b.id} style={{ marginBottom: 8 }}>
              <Pressable onPress={() => router.push("/(tabs)/payments")}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={[{ width: 38, height: 38, borderRadius: 11, alignItems: "center", justifyContent: "center" }, { backgroundColor: color + "14" }]}>
                    <Ionicons name="card" size={18} color={color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[{ fontSize: 13, fontWeight: "700" }, { color: colors.text }]} numberOfLines={1}>{billingTypeLabel(b.type, lo)}</Text>
                    <Text style={[{ fontSize: 11 }, { color: colors.textMuted }]}>{b.id} · {lo ? "ກຳໝົດ" : "Due"} {shortDate(b.dueDate)}</Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 4 }}>
                    <Text style={{ fontSize: 13, fontWeight: "700", color }}>{formatLak(b.amountLAK)}</Text>
                    <View style={{ backgroundColor: sc.bg, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 7 }}>
                      <Text style={{ fontSize: 10, fontWeight: "700", color: sc.color }}>{lo ? sc.lo : sc.en}</Text>
                    </View>
                  </View>
                </View>
              </Pressable>
            </GlassCard>
          );
        })}

        {/* Recent requests */}
        <Text style={[st.sectionTitle, { color: colors.text }]}>{lo ? "ຄຳຂໍລ່າສຸດ" : "Recent Requests"}</Text>
        {requestRows.length === 0 ? (
          <GlassCard><Text style={{ fontSize: 12, color: colors.textMuted, textAlign: "center", paddingVertical: 12 }}>{lo ? "ບໍ່ມີຄຳຂໍ" : "No requests"}</Text></GlassCard>
        ) : requestRows.map((r: any) => {
          const key = r.status === "paid" || r.status === "in_transit" || r.status === "completed" ? "approved"
            : r.status === "rejected" ? "rejected"
            : "pending";
          const sc = statusCfg[key as keyof typeof statusCfg];
          return (
            <GlassCard key={r.id} style={{ marginBottom: 8 }}>
              <Pressable onPress={() => router.push("/(tabs)/requests")}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <View style={[{ width: 38, height: 38, borderRadius: 11, alignItems: "center", justifyContent: "center" }, { backgroundColor: sc.bg }]}>
                    <Ionicons name="document-text" size={18} color={sc.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[{ fontSize: 13, fontWeight: "700" }, { color: colors.text }]} numberOfLines={1}>{r.mineralType} · {r.companyName}</Text>
                    <Text style={[{ fontSize: 11 }, { color: colors.textMuted }]}>{r.ref} · {r.submittedDate}</Text>
                  </View>
                  <View style={{ backgroundColor: sc.bg, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                    <Text style={{ fontSize: 11, fontWeight: "700", color: sc.color }}>{lo ? sc.lo : sc.en}</Text>
                  </View>
                </View>
              </Pressable>
            </GlassCard>
          );
        })}

        {/* Quick actions */}
        <Text style={[st.sectionTitle, { color: colors.text }]}>{lo ? "ການດຳເນີນງານດ່ວນ" : "Quick Actions"}</Text>
        <View style={{ flexDirection: "row", gap: 10, flexWrap: "wrap" }}>
          {[
            { icon: "document-text" as const, lo: "ຍື່ນຄຳຂໍ", en: "New Request", color: PRIMARY, route: "/(tabs)/requests" as const },
            { icon: "card" as const, lo: "ຊຳລະຄ່າ", en: "Make Payment", color: "#059669", route: "/(tabs)/payments" as const },
            { icon: "construct" as const, lo: "ອັບໂຫຼດ", en: "Upload Docs", color: "#0f766e", route: "/(tabs)/documents" as const },
          ].map((a, i) => (
            <Pressable key={i} onPress={() => { haptic(); router.push(a.route); }}
              style={({ pressed }) => [st.actionBtn, { flex: 1, backgroundColor: isDark ? `${a.color}20` : `${a.color}0d`, borderColor: isDark ? `${a.color}40` : `${a.color}22`, opacity: pressed ? 0.8 : 1 }]}>
              <Ionicons name={a.icon} size={22} color={a.color} />
              <Text style={{ fontSize: 11, fontWeight: "700", color: a.color, textAlign: "center" }}>{lo ? a.lo : a.en}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {/* Concession detail bottom-sheet — opened by tapping a "My Concessions"
          card. Renders every meaningful field the /api/concession-projects row
          carries; read-only (this is the company overview, not an editor). */}
      <Modal
        transparent
        animationType="slide"
        visible={!!detailItem}
        onRequestClose={() => setDetailItem(null)}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setDetailItem(null)}>
          <View style={st.sheetScrim} />
        </Pressable>
        {detailItem && (() => {
          const c = detailItem;
          const color = colorFor(c.mineralType);
          const sc =
            statusCfg[(c.approvalStatus as keyof typeof statusCfg)] ?? statusCfg.active;
          const areaVal = Number(c.concessionArea ?? 0);
          const area =
            Number.isFinite(areaVal) && areaVal > 0
              ? `${areaVal.toLocaleString()} ${lo ? "ເຮັກຕາ" : "ha"}`
              : "—";
          const location =
            [c.village, c.district, c.province].filter(Boolean).join(", ") || "—";
          const mineralsAllowed = Array.isArray(c.mineralsAllowed)
            ? c.mineralsAllowed.filter(Boolean)
            : [];
          return (
            <View style={[st.sheetCard, { backgroundColor: colors.background, paddingBottom: insets.bottom + 20 }]}>
              <View style={[st.grabber, { backgroundColor: isDark ? "rgba(255,255,255,0.2)" : "rgba(0,0,0,0.15)" }]} />
              <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 4 }}>
                <View style={[st.mineralDot, { backgroundColor: color + "14" }]}>
                  <Ionicons name="diamond" size={18} color={color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[st.sheetTitle, { color: colors.text }]} numberOfLines={2}>
                    {c.companyName || (lo ? "ບໍ່ມີຊື່" : "Unnamed")}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }} numberOfLines={1}>
                    {c.mineralType || (lo ? "ແຮ່ທາດ" : "Mineral")}
                  </Text>
                </View>
                <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, backgroundColor: sc.bg }}>
                  <Text style={{ fontSize: 11, fontWeight: "700", color: sc.color }}>{lo ? sc.lo : sc.en}</Text>
                </View>
              </View>

              <ScrollView
                style={{ marginTop: 8 }}
                contentContainerStyle={{ paddingBottom: 8 }}
                showsVerticalScrollIndicator={false}
              >
                <InfoRow label={lo ? "ຊື່ບໍລິສັດ" : "Company"} value={c.companyName || "—"} colors={colors} />
                {!!c.tin && <InfoRow label={lo ? "ເລກປະຈຳຕົວຜູ້ເສຍພາສີ" : "TIN"} value={String(c.tin)} colors={colors} />}
                <InfoRow label={lo ? "ປະເພດແຮ່" : "Mineral"} value={c.mineralType || "—"} colors={colors} />
                {mineralsAllowed.length > 0 && (
                  <InfoRow label={lo ? "ແຮ່ທີ່ອະນຸຍາດ" : "Allowed Minerals"} value={mineralsAllowed.join(", ")} colors={colors} />
                )}
                {!!c.businessType && <InfoRow label={lo ? "ປະເພດທຸລະກິດ" : "Business Type"} value={String(c.businessType)} colors={colors} />}
                {!!c.activity && <InfoRow label={lo ? "ກິດຈະກຳ" : "Activity"} value={String(c.activity)} colors={colors} />}
                <InfoRow label={lo ? "ເນື້ອທີ່ສຳປະທານ" : "Concession Area"} value={area} colors={colors} />
                <InfoRow label={lo ? "ສະຖານທີ່" : "Location"} value={location} colors={colors} />
                <InfoRow label={lo ? "ວັນເຊັນສັນຍາ" : "Sign Date"} value={c.signDate || "—"} colors={colors} />
                <InfoRow label={lo ? "ວັນໝົດອາຍຸ" : "End Date"} value={c.endDate || "—"} colors={colors} />
                {(c.projectValue != null && Number(c.projectValue) > 0) && (
                  <InfoRow
                    label={lo ? "ມູນຄ່າໂຄງການ" : "Project Value"}
                    value={`${Number(c.projectValue).toLocaleString()}${c.currency ? ` ${c.currency}` : ""}`}
                    colors={colors}
                  />
                )}
                {(c.rentRatePerHa != null && Number(c.rentRatePerHa) > 0) && (
                  <InfoRow
                    label={lo ? "ຄ່າເຊົ່າຕໍ່ເຮັກຕາ" : "Rent / ha"}
                    value={Number(c.rentRatePerHa).toLocaleString()}
                    colors={colors}
                  />
                )}
                <InfoRow label={lo ? "ສະຖານະ" : "Status"} value={lo ? sc.lo : sc.en} colors={colors} />
                {!!c.description && <InfoRow label={lo ? "ລາຍລະອຽດ" : "Description"} value={String(c.description)} colors={colors} multiline />}
              </ScrollView>
            </View>
          );
        })()}
      </Modal>
    </GradientBackground>
  );
}

// Label (left, muted) + value (right) row for the concession detail sheet.
function InfoRow({
  label,
  value,
  colors,
  multiline,
}: {
  label: string;
  value: string;
  colors: any;
  multiline?: boolean;
}) {
  return (
    <View style={st.infoRow}>
      <Text style={[st.infoLabel, { color: colors.textMuted }]}>{label}</Text>
      <Text
        style={[st.infoValue, { color: colors.text }]}
        numberOfLines={multiline ? undefined : 1}
      >
        {value}
      </Text>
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
  summaryRow: { flexDirection: "row", borderTopWidth: 1, paddingTop: 14, marginTop: 14 },
  sectionTitle: { fontSize: 15, fontWeight: "700", marginTop: 2 },
  mineralDot: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  actionBtn: { borderWidth: 1, borderRadius: 16, paddingVertical: 16, alignItems: "center", gap: 8 },
  // Concession detail bottom-sheet
  sheetScrim: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)" },
  sheetCard: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    maxHeight: "82%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  grabber: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 14 },
  sheetTitle: { fontSize: 16, fontWeight: "800" },
  infoRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "rgba(128,128,128,0.18)" },
  infoLabel: { fontSize: 12, fontWeight: "600", flexShrink: 0, maxWidth: "45%" },
  infoValue: { fontSize: 13, fontWeight: "600", flex: 1, textAlign: "right" },
});
