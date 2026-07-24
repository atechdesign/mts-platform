import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  Pressable,
  Switch,
  Image,
  Modal,
  Animated,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { GradientBackground } from "@/components/GradientBackground";
import { NotificationBell } from "@/components/NotificationBell";
import { GlassCard } from "@/components/GlassCard";
import { useTheme } from "@/lib/theme-context";
import { useAuth } from "@/lib/auth-context";
import { useLanguage } from "@/lib/language-context";
import { getApiUrl, getQueryFn } from "@/lib/query-client";
import Colors from "@/constants/colors";

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { colors, isDark, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const { t, language, setLanguage } = useLanguage();

  const getProfileImageUrl = (imgPath: string | null | undefined) => {
    if (!imgPath) return null;
    if (imgPath.startsWith("http")) return imgPath;
    try {
      const base = getApiUrl();
      return `${base}${imgPath.startsWith("/") ? imgPath.slice(1) : imgPath}`;
    } catch { return null; }
  };

  const profileImageUrl = getProfileImageUrl(user?.profileImage);

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowLogoutModal(true);
  };

  const confirmLogout = async () => {
    setLoggingOut(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await logout();
    setShowLogoutModal(false);
    setLoggingOut(false);
    router.replace("/login");
  };

  const orgId = user?.orgId;

  const { data: orgData } = useQuery<any>({
    queryKey: ["/api/organization", orgId || ""],
    queryFn: getQueryFn({ on401: "throw" }),
    enabled: !!orgId,
  });

  const orgLogoUrl = orgData?.logo ? (orgData.logo.startsWith("http") ? orgData.logo : `${getApiUrl()}${orgData.logo.startsWith("/") ? orgData.logo.slice(1) : orgData.logo}`) : null;

  const { data: employeeData } = useQuery<any>({
    queryKey: [`/api/employee/me?userId=${user?.id}`],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!user?.id,
  });

  const { data: departments } = useQuery<any[]>({
    queryKey: [`/api/admin/departments?orgId=${orgId}`],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!orgId,
  });

  const { data: positions } = useQuery<any[]>({
    queryKey: [`/api/admin/positions?orgId=${orgId}`],
    queryFn: getQueryFn({ on401: "returnNull" }),
    enabled: !!orgId,
  });

  const empDeptName = departments?.find((d: any) => d.id === employeeData?.departmentId)?.name || "";
  const empPosName = positions?.find((p: any) => p.id === employeeData?.positionId)?.name || "";

  const empStatusLabel = (s: string) => {
    if (s === "active") return language === "lo" ? "ກຳລັງເຮັດວຽກ" : "Active";
    if (s === "inactive") return language === "lo" ? "ຢຸດເຮັດວຽກ" : "Inactive";
    if (s === "resigned") return language === "lo" ? "ລາອອກ" : "Resigned";
    return s || "-";
  };
  const empStatusColor = (s: string) => {
    if (s === "active") return "#22c55e";
    if (s === "inactive") return "#f59e0b";
    return "#ef4444";
  };

  const menuSections = [
    {
      title: language === "lo" ? "ທົ່ວໄປ" : "General",
      items: [
        { icon: "person-outline" as const, label: t.profile.editProfile, color: Colors.primary, route: "/edit-profile" },
        { icon: "settings-outline" as const, label: t.profile.accountSettings, color: "#6366f1", route: "/account-settings" },
        {
          icon: "language-outline" as const,
          label: t.common.language,
          color: "#10b981",
          isLanguage: true,
        },
        {
          icon: (isDark ? "moon" : "sunny-outline") as any,
          label: t.profile.darkMode,
          color: isDark ? "#8b5cf6" : "#f59e0b",
          isToggle: true,
        },
      ],
    },
    {
      title: language === "lo" ? "ອື່ນໆ" : "Other",
      items: [
        { icon: "help-circle-outline" as const, label: language === "lo" ? "ຊ່ວຍເຫຼືອ" : "Help", color: "#64748b", route: "/help" },
        { icon: "information-circle-outline" as const, label: t.profile.about, color: "#64748b", route: "/about" },
        { icon: "log-out-outline" as const, label: t.auth.logout, color: Colors.serviceColors.supplies.icon },
      ],
    },
  ];

  return (
    <GradientBackground>
      <View style={[styles.fixedHeader, { paddingTop: insets.top + webTopInset + 16 }]}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerLabel, { color: colors.headerLabel }]}>MAGIC SPACE</Text>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{t.profile.title}</Text>
          </View>
          <NotificationBell />
        </View>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom: 120,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <GlassCard style={styles.profileCard}>
          <View style={styles.profileContent}>
            <View style={styles.avatarContainer}>
              {profileImageUrl ? (
                <Image source={{ uri: profileImageUrl }} style={styles.avatarLarge} />
              ) : (
                <View style={[styles.avatarLarge, { backgroundColor: colors.avatarBg, borderColor: colors.avatarBorder }]}>
                  <Ionicons name="person" size={36} color={Colors.primary} />
                </View>
              )}
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={22} color="#3b82f6" />
              </View>
            </View>
            <View style={styles.profileInfo}>
              <Text style={[styles.profileName, { color: colors.text }]}>
                {employeeData ? `${employeeData.firstName} ${employeeData.lastName}` : user ? `${user.firstName} ${user.lastName}` : "ຜູ້ໃຊ້"}
              </Text>
              {(empDeptName || empPosName) ? (
                <Text style={[styles.profileRole, { fontFamily: "NotoSansLao_400Regular" }]} numberOfLines={1}>
                  {[empDeptName, empPosName].filter(Boolean).join(" · ")}
                </Text>
              ) : null}
              {employeeData?.employeeCode ? (
                <View style={styles.metaBadge}>
                  <Ionicons name="id-card-outline" size={12} color={Colors.primary} />
                  <Text style={[styles.metaBadgeText, { color: colors.textSecondary, fontFamily: "NotoSansLao_400Regular" }]}>
                    {employeeData.employeeCode}
                  </Text>
                </View>
              ) : null}
              {employeeData?.status ? (
                <View style={[styles.empStatusBadge, { backgroundColor: empStatusColor(employeeData.status) + "18" }]}>
                  <View style={[styles.empStatusDot, { backgroundColor: empStatusColor(employeeData.status) }]} />
                  <Text style={[styles.empStatusText, { color: empStatusColor(employeeData.status), fontFamily: "NotoSansLao_500Medium" }]}>
                    {empStatusLabel(employeeData.status)}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </GlassCard>

        <View style={styles.menuSection}>
          <Text style={[styles.menuSectionTitle, { color: colors.textMuted }]}>
            {language === "lo" ? "ຂໍ້ມູນບໍລິສັດ" : "Company Info"}
          </Text>
          <GlassCard style={styles.menuCard}>
            {orgData && (
              <Pressable
                style={({ pressed }) => [
                  styles.menuItem,
                  styles.menuItemBorder,
                  { borderBottomColor: colors.divider },
                  pressed && { opacity: 0.7 },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  router.push("/company-detail" as any);
                }}
              >
                {orgLogoUrl ? (
                  <Image source={{ uri: orgLogoUrl }} style={styles.companyLogo} />
                ) : (
                  <View style={[styles.menuItemIcon, { backgroundColor: isDark ? "rgba(0,53,189,0.15)" : "rgba(0,53,189,0.08)" }]}>
                    <MaterialIcons name="business" size={20} color={Colors.primary} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={[styles.menuItemLabel, { color: colors.text }]} numberOfLines={1}>
                    {orgData.name}
                  </Text>
                  {orgData.industry ? (
                    <Text style={[styles.companyMetaText, { color: colors.textSecondary }]} numberOfLines={1}>
                      {orgData.industry}
                    </Text>
                  ) : null}
                  <Text style={[styles.companyMetaText, { color: colors.textSecondary }]}>
                    {orgData.employeeCount || 0} {language === "lo" ? "ພະນັກງານ" : "Employees"}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.chevron} />
              </Pressable>
            )}
            <Pressable
              style={({ pressed }) => [
                styles.menuItem,
                styles.menuItemBorder,
                { borderBottomColor: colors.divider },
                pressed && { opacity: 0.7 },
              ]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/employee-info" as any);
              }}
            >
              <View style={[styles.menuItemIcon, { backgroundColor: isDark ? "rgba(16,185,129,0.15)" : "rgba(16,185,129,0.08)" }]}>
                <Ionicons name="id-card-outline" size={20} color="#10b981" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuItemLabel, { color: colors.text }]}>
                  {language === "lo" ? "ຂໍ້ມູນພະນັກງານ" : "Employee Info"}
                </Text>
                <Text style={[styles.companyMetaText, { color: colors.textSecondary }]}>
                  {language === "lo" ? "ເບິ່ງຂໍ້ມູນຂອງທ່ານ" : "View your information"}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.chevron} />
            </Pressable>
            <Pressable
              style={({ pressed }) => [
                styles.menuItem,
                pressed && { opacity: 0.7 },
              ]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push("/org-chart" as any);
              }}
            >
              <View style={[styles.menuItemIcon, { backgroundColor: isDark ? "rgba(99,102,241,0.15)" : "rgba(99,102,241,0.08)" }]}>
                <MaterialIcons name="account-tree" size={20} color="#6366f1" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.menuItemLabel, { color: colors.text }]}>
                  {language === "lo" ? "ແຜນຜັງອົງກອນ" : "Org Chart"}
                </Text>
                <Text style={[styles.companyMetaText, { color: colors.textSecondary }]}>
                  {language === "lo" ? "ໂຄງສ້າງບໍລິສັດ" : "Company structure"}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.chevron} />
            </Pressable>
          </GlassCard>
        </View>

        {menuSections.map((section, sIndex) => (
          <View key={sIndex} style={styles.menuSection}>
            <Text style={[styles.menuSectionTitle, { color: colors.textMuted }]}>{section.title}</Text>
            <GlassCard style={styles.menuCard}>
              {section.items.map((item, iIndex) => (
                <Pressable
                  key={iIndex}
                  style={({ pressed }) => [
                    styles.menuItem,
                    iIndex < section.items.length - 1 && [styles.menuItemBorder, { borderBottomColor: colors.divider }],
                    pressed && !("isToggle" in item) && { opacity: 0.7 },
                  ]}
                  onPress={() => {
                    if ("isToggle" in item && item.isToggle) {
                      toggleTheme();
                    } else if (item.label === t.auth.logout) {
                      handleLogout();
                      return;
                    } else if ("route" in item && item.route) {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      router.push(item.route as any);
                      return;
                    }
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                >
                  <View style={[styles.menuItemIcon, { backgroundColor: item.color + "18" }]}>
                    <Ionicons name={item.icon} size={20} color={item.color} />
                  </View>
                  <Text style={[styles.menuItemLabel, { color: colors.text }]}>{item.label}</Text>
                  {"isLanguage" in item && item.isLanguage ? (
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      <Pressable
                        onPress={() => { setLanguage("lo"); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                        style={{
                          paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8,
                          backgroundColor: language === "lo" ? "#0035BD" : "rgba(0,53,189,0.08)",
                        }}
                      >
                        <Text style={{ fontSize: 12, fontFamily: "NotoSansLao_600SemiBold", color: language === "lo" ? "#fff" : "#64748b" }}>ລາວ</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => { setLanguage("en"); Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); }}
                        style={{
                          paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8,
                          backgroundColor: language === "en" ? "#0035BD" : "rgba(0,53,189,0.08)",
                        }}
                      >
                        <Text style={{ fontSize: 12, fontFamily: "NotoSansLao_600SemiBold", color: language === "en" ? "#fff" : "#64748b" }}>EN</Text>
                      </Pressable>
                    </View>
                  ) : "isToggle" in item && item.isToggle ? (
                    <Switch
                      value={isDark}
                      onValueChange={() => {
                        toggleTheme();
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      }}
                      trackColor={{ false: "#e2e8f0", true: Colors.primary }}
                      thumbColor="#fff"
                    />
                  ) : (
                    <Ionicons name="chevron-forward" size={18} color={colors.chevron} />
                  )}
                </Pressable>
              ))}
            </GlassCard>
          </View>
        ))}

        <Text style={[styles.version, { color: colors.textMuted }]}>MAGIC SPACE v1.0.0</Text>
      </ScrollView>

      <Modal
        visible={showLogoutModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLogoutModal(false)}
      >
        <Pressable
          style={styles.logoutOverlay}
          onPress={() => !loggingOut && setShowLogoutModal(false)}
        >
          <Pressable
            style={[styles.logoutModal, {
              backgroundColor: isDark ? "rgba(22,25,42,0.97)" : "rgba(255,255,255,0.97)",
              borderColor: isDark ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.6)",
            }]}
            onPress={() => {}}
          >
            <View style={[styles.logoutIconCircle, { backgroundColor: "rgba(239,68,68,0.1)" }]}>
              <View style={[styles.logoutIconInner, { backgroundColor: "rgba(239,68,68,0.15)" }]}>
                <Ionicons name="log-out-outline" size={32} color="#ef4444" />
              </View>
            </View>

            <Text style={[styles.logoutTitle, { color: colors.text }]}>
              {language === "lo" ? "ອອກຈາກລະບົບ" : "Sign Out"}
            </Text>
            <Text style={[styles.logoutMessage, { color: colors.textSecondary }]}>
              {language === "lo"
                ? "ທ່ານແນ່ໃຈບໍ່ວ່າຕ້ອງການອອກຈາກລະບົບ?\nທ່ານຈະຕ້ອງເຂົ້າສູ່ລະບົບໃໝ່ອີກຄັ້ງ"
                : "Are you sure you want to sign out?\nYou'll need to log in again"}
            </Text>

            <View style={styles.logoutBtnRow}>
              <Pressable
                style={({ pressed }) => [
                  styles.logoutCancelBtn,
                  {
                    backgroundColor: isDark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
                    borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)",
                  },
                  pressed && { opacity: 0.7, transform: [{ scale: 0.97 }] },
                ]}
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setShowLogoutModal(false); }}
                disabled={loggingOut}
              >
                <Text style={[styles.logoutCancelText, { color: colors.textSecondary }]}>
                  {language === "lo" ? "ຍົກເລີກ" : "Cancel"}
                </Text>
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.logoutConfirmBtn,
                  pressed && { opacity: 0.85, transform: [{ scale: 0.97 }] },
                  loggingOut && { opacity: 0.6 },
                ]}
                onPress={confirmLogout}
                disabled={loggingOut}
              >
                <Ionicons name="log-out-outline" size={18} color="#fff" style={{ marginRight: 6 }} />
                <Text style={styles.logoutConfirmText}>
                  {loggingOut
                    ? (language === "lo" ? "ກຳລັງອອກ..." : "Signing out...")
                    : (language === "lo" ? "ອອກຈາກລະບົບ" : "Sign Out")}
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20 },
  fixedHeader: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 6 },
  headerRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  headerLabel: {
    fontSize: 11,
    fontFamily: "NotoSansLao_600SemiBold",
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: "NotoSansLao_700Bold",
    marginTop: 4,
  },
  profileCard: { padding: 20, marginBottom: 16 },
  companyLogo: {
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  companyMetaText: {
    fontSize: 12,
    fontFamily: "NotoSansLao_400Regular",
  },
  profileContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  avatarContainer: {
    position: "relative",
  },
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
  profileName: {
    fontSize: 20,
    fontFamily: "NotoSansLao_700Bold",
  },
  profileRole: {
    fontSize: 14,
    fontFamily: "NotoSansLao_500Medium",
    color: Colors.primary,
  },
  profileMeta: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4,
  },
  metaBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  metaBadgeText: {
    fontSize: 12,
    fontFamily: "NotoSansLao_400Regular",
  },
  empStatusBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
    gap: 6,
    marginTop: 4,
  },
  empStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  empStatusText: {
    fontSize: 11,
  },
  menuSection: { marginBottom: 20 },
  menuSectionTitle: {
    fontSize: 13,
    fontFamily: "NotoSansLao_600SemiBold",
    marginBottom: 8,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  menuCard: { overflow: "hidden" },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 12,
  },
  menuItemBorder: {
    borderBottomWidth: 1,
  },
  menuItemIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  menuItemLabel: {
    flex: 1,
    fontSize: 15,
    fontFamily: "NotoSansLao_500Medium",
  },
  version: {
    textAlign: "center",
    fontSize: 12,
    fontFamily: "NotoSansLao_400Regular",
    marginTop: 8,
    marginBottom: 20,
  },
  logoutOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 30,
  },
  logoutModal: {
    width: "100%",
    maxWidth: 340,
    borderRadius: 28,
    borderWidth: 1,
    padding: 28,
    alignItems: "center",
    ...Platform.select({
      ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.25, shadowRadius: 30 },
      android: { elevation: 20 },
      default: {},
    }),
  },
  logoutIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  logoutIconInner: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  logoutTitle: {
    fontSize: 20,
    fontFamily: "NotoSansLao_700Bold",
    marginBottom: 8,
  },
  logoutMessage: {
    fontSize: 14,
    fontFamily: "NotoSansLao_400Regular",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 28,
  },
  logoutBtnRow: {
    flexDirection: "row",
    gap: 12,
    width: "100%",
  },
  logoutCancelBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  logoutCancelText: {
    fontSize: 15,
    fontFamily: "NotoSansLao_600SemiBold",
  },
  logoutConfirmBtn: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#ef4444",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  logoutConfirmText: {
    fontSize: 15,
    fontFamily: "NotoSansLao_600SemiBold",
    color: "#fff",
  },
});
