import React from "react";
import {
  View, Text, StyleSheet, ScrollView, Platform, Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialIcons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { useQuery } from "@tanstack/react-query";
import { getQueryFn } from "@/lib/query-client";
import { useLanguage } from "@/lib/language-context";
import Colors from "@/constants/colors";

interface Stats {
  totalUsers: number;
  totalOrgs: number;
  totalBusinessUnits: number;
  totalDepartments: number;
  totalDivisions: number;
  totalPositions: number;
  totalEmployees: number;
  usersByStatus: { pending: number; approved: number; rejected: number };
}

export default function AdminHomeScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 20;
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
  const { t, language } = useLanguage();

  const { data: stats } = useQuery<Stats>({
    queryKey: ["/api/admin/stats"],
    queryFn: getQueryFn({ on401: "throw" }),
    refetchInterval: 30000,
  });

  const { data: employeeData } = useQuery<any>({
    queryKey: [`/api/employee/me?userId=${user?.id}`],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!user?.id,
  });

  const overviewCards = [
    { label: t.admin.totalUsers, value: stats?.totalUsers ?? 0, icon: "people", color: "#6366f1", bg: "rgba(99,102,241,0.1)" },
    { label: t.admin.organizations, value: stats?.totalOrgs ?? 0, icon: "business", color: "#3b82f6", bg: "rgba(59,130,246,0.1)" },
    { label: t.admin.employees, value: stats?.totalEmployees ?? 0, icon: "badge", color: "#10b981", bg: "rgba(16,185,129,0.1)" },
    { label: t.admin.departments, value: stats?.totalDepartments ?? 0, icon: "account-tree", color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
  ];

  const userStatusItems = [
    { label: t.admin.pendingApproval, value: stats?.usersByStatus.pending ?? 0, color: "#f59e0b", bg: "rgba(245,158,11,0.12)", icon: "hourglass-empty" },
    { label: t.admin.approved, value: stats?.usersByStatus.approved ?? 0, color: "#10b981", bg: "rgba(16,185,129,0.12)", icon: "check-circle" },
    { label: t.admin.rejected, value: stats?.usersByStatus.rejected ?? 0, color: "#ef4444", bg: "rgba(239,68,68,0.12)", icon: "cancel" },
  ];

  const masterDataItems = [
    { label: t.admin.businessUnits, value: stats?.totalBusinessUnits ?? 0, icon: "domain", color: "#8b5cf6" },
    { label: t.admin.departments, value: stats?.totalDepartments ?? 0, icon: "account-tree", color: "#3b82f6" },
    { label: t.admin.divisions, value: stats?.totalDivisions ?? 0, icon: "workspaces", color: "#06b6d4" },
    { label: t.admin.positions, value: stats?.totalPositions ?? 0, icon: "badge", color: "#f59e0b" },
  ];

  return (
    <GradientBackground>
      <View style={[styles.topBar, { paddingTop: insets.top + webTopInset + 16 }]}>
        <Text style={[styles.topBarLabel, { color: colors.headerLabel }]}>{t.admin.superAdmin}</Text>
        <View style={styles.topBarRow}>
          <Text style={[styles.topBarTitle, { color: colors.text }]}>{t.admin.dashboard || (language === "lo" ? "ແດັສບອດ" : "Dashboard")}</Text>
          <Pressable
            style={({ pressed }) => [styles.notifBtn, { backgroundColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(0,53,189,0.08)", borderColor: isDark ? "rgba(255,255,255,0.12)" : "rgba(0,53,189,0.12)" }, pressed && { opacity: 0.7 }]}
            onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
          >
            <Ionicons name="notifications-outline" size={22} color={colors.text} />
            {(stats?.usersByStatus.pending ?? 0) > 0 && (
              <View style={styles.notifBadge}>
                <Text style={styles.notifBadgeText}>{stats?.usersByStatus.pending}</Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.mainContent}>
          <GlassCard style={styles.profileCard}>
            <View style={styles.profileContent}>
              <View style={styles.avatarContainer}>
                <View style={[styles.avatarLarge, { backgroundColor: colors.avatarBg || (isDark ? "rgba(0,53,189,0.2)" : "rgba(0,53,189,0.08)"), borderColor: colors.avatarBorder || "rgba(0,53,189,0.2)" }]}>
                  <Ionicons name="shield-checkmark" size={36} color={Colors.primary} />
                </View>
                <View style={styles.verifiedBadge}>
                  <Ionicons name="checkmark-circle" size={22} color="#3b82f6" />
                </View>
              </View>
              <View style={styles.profileInfo}>
                <Text style={[styles.profileName, { color: colors.text }]} numberOfLines={1}>
                  {user ? `${user.firstName} ${user.lastName}` : "Admin"}
                </Text>
                <Text style={styles.profileRole} numberOfLines={1}>{t.admin.superAdmin}</Text>
                {employeeData?.employeeCode ? (
                  <View style={styles.empCodeBadge}>
                    <Ionicons name="id-card-outline" size={12} color={Colors.primary} />
                    <Text style={[styles.empCodeText, { color: colors.textSecondary }]}>{employeeData.employeeCode}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </GlassCard>

          <Text style={[styles.sectionTitle, { color: colors.text }]}>{t.admin.systemOverview}</Text>

          <View style={styles.statsGrid}>
            {overviewCards.map((card, i) => (
              <GlassCard key={i} style={styles.statCard}>
                <View style={[styles.statIcon, { backgroundColor: card.bg }]}>
                  <MaterialIcons name={card.icon as any} size={22} color={card.color} />
                </View>
                <Text style={[styles.statValue, { color: colors.text }]}>{card.value}</Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{card.label}</Text>
              </GlassCard>
            ))}
          </View>

          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t.admin.registrationStatus}</Text>
            <Pressable onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/admin-users");
            }}>
              <Text style={styles.viewAllText}>{t.admin.viewAll}</Text>
            </Pressable>
          </View>

          <GlassCard style={styles.statusCard}>
            {userStatusItems.map((item, i) => (
              <View key={i} style={[styles.statusRow, i < userStatusItems.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.divider }]}>
                <View style={[styles.statusIcon, { backgroundColor: item.bg }]}>
                  <MaterialIcons name={item.icon as any} size={20} color={item.color} />
                </View>
                <Text style={[styles.statusLabel, { color: colors.text }]}>{item.label}</Text>
                <View style={[styles.statusBadge, { backgroundColor: item.bg }]}>
                  <Text style={[styles.statusBadgeText, { color: item.color }]}>{item.value}</Text>
                </View>
              </View>
            ))}
          </GlassCard>

          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>{t.admin.masterData}</Text>
            <Pressable onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              router.push("/admin-master");
            }}>
              <Text style={styles.viewAllText}>{t.admin.manage}</Text>
            </Pressable>
          </View>

          <View style={styles.masterGrid}>
            {masterDataItems.map((item, i) => (
              <GlassCard key={i} style={styles.masterCard}>
                <View style={styles.masterRow}>
                  <MaterialIcons name={item.icon as any} size={20} color={item.color} />
                  <Text style={[styles.masterLabel, { color: colors.textSecondary }]}>{item.label}</Text>
                </View>
                <Text style={[styles.masterValue, { color: colors.text }]}>{item.value}</Text>
              </GlassCard>
            ))}
          </View>
        </View>
      </ScrollView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  topBar: { paddingHorizontal: 20, paddingBottom: 12 },
  topBarLabel: {
    fontSize: 11,
    fontFamily: "NotoSansLao_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  topBarRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 4 },
  topBarTitle: { fontSize: 28, fontFamily: "NotoSansLao_700Bold" },
  notifBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  notifBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#ef4444",
    borderWidth: 2,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  notifBadgeText: { fontSize: 9, fontFamily: "NotoSansLao_700Bold", color: "#fff" },
  mainContent: { paddingHorizontal: 20, paddingTop: 20 },
  profileCard: { padding: 20, marginBottom: 20 },
  profileContent: { flexDirection: "row", alignItems: "center", gap: 16 },
  avatarContainer: { position: "relative" },
  verifiedBadge: {
    position: "absolute",
    bottom: 0,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLarge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
    borderColor: "rgba(0,53,189,0.2)",
  },
  profileInfo: { flex: 1, gap: 2 },
  profileName: { fontSize: 15, fontFamily: "NotoSansLao_700Bold" },
  profileRole: { fontSize: 12, fontFamily: "NotoSansLao_500Medium", color: Colors.primary },
  empCodeBadge: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  empCodeText: { fontSize: 12, fontFamily: "NotoSansLao_400Regular" },
  sectionTitle: { fontSize: 17, fontFamily: "NotoSansLao_700Bold", marginBottom: 14 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14, marginTop: 8 },
  viewAllText: { fontSize: 13, fontFamily: "NotoSansLao_500Medium", color: Colors.primary },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12, marginBottom: 8 },
  statCard: { width: "47%", padding: 16, alignItems: "center" },
  statIcon: { width: 44, height: 44, borderRadius: 14, justifyContent: "center", alignItems: "center", marginBottom: 8 },
  statValue: { fontSize: 28, fontFamily: "NotoSansLao_700Bold" },
  statLabel: { fontSize: 12, fontFamily: "NotoSansLao_400Regular", marginTop: 2 },
  statusCard: { padding: 4, marginBottom: 8 },
  statusRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 14, gap: 12 },
  statusIcon: { width: 38, height: 38, borderRadius: 12, justifyContent: "center", alignItems: "center" },
  statusLabel: { flex: 1, fontSize: 14, fontFamily: "NotoSansLao_500Medium" },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10 },
  statusBadgeText: { fontSize: 14, fontFamily: "NotoSansLao_700Bold" },
  masterGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  masterCard: { width: "47%", padding: 14 },
  masterRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
  masterLabel: { fontSize: 11, fontFamily: "NotoSansLao_400Regular" },
  masterValue: { fontSize: 24, fontFamily: "NotoSansLao_700Bold" },
});
