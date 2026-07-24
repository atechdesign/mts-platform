import React from "react";
import {
  View, Text, StyleSheet, ScrollView, Platform, Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons, MaterialCommunityIcons, Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import Colors from "@/constants/colors";

export default function ManagementScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const { colors, isDark } = useTheme();
  const { t, language } = useLanguage();

  const menuSections = [
    {
      title: t.admin.mainManagement,
      items: [
        {
          id: "org",
          title: t.admin.orgManagement,
          subtitle: t.admin.orgManagementDesc,
          icon: "business",
          iconFamily: "MaterialIcons",
          color: "#3b82f6",
          bg: "rgba(59,130,246,0.1)",
          route: "/admin-org",
        },
        {
          id: "modules",
          title: t.admin.moduleManagement,
          subtitle: t.admin.moduleManagementDesc,
          icon: "apps",
          iconFamily: "MaterialIcons",
          color: "#8b5cf6",
          bg: "rgba(139,92,246,0.1)",
          route: "/admin-modules",
        },
        {
          id: "users",
          title: t.admin.userManagement,
          subtitle: t.admin.userManagementDesc,
          icon: "people",
          iconFamily: "MaterialIcons",
          color: "#6366f1",
          bg: "rgba(99,102,241,0.1)",
          route: "/admin-users",
        },
      ],
    },
  ];

  const renderIcon = (iconName: string, iconFamily: string, color: string) => {
    const size = 26;
    switch (iconFamily) {
      case "MaterialCommunityIcons":
        return <MaterialCommunityIcons name={iconName as any} size={size} color={color} />;
      case "Ionicons":
        return <Ionicons name={iconName as any} size={size} color={color} />;
      default:
        return <MaterialIcons name={iconName as any} size={size} color={color} />;
    }
  };

  return (
    <GradientBackground>
      <View style={[styles.fixedHeader, { paddingTop: insets.top + webTopInset + 16 }]}>
        <Text style={[styles.headerLabel, { color: colors.headerLabel }]}>{t.admin.superAdmin}</Text>
        <Text style={[styles.headerTitle, { color: colors.text }]}>{t.admin.managementMenu}</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 120 }}
        showsVerticalScrollIndicator={false}
      >
        {menuSections.map((section, sIndex) => (
          <View key={sIndex} style={styles.menuSection}>
            <Text style={[styles.menuSectionTitle, { color: colors.textMuted }]}>{section.title}</Text>
            {section.items.map((item) => (
              <GlassCard
                key={item.id}
                style={styles.menuCard}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  if (item.route) {
                    router.push(item.route as any);
                  }
                }}
              >
                <View style={styles.menuRow}>
                  <View style={[styles.iconCircle, { backgroundColor: item.bg }]}>
                    {renderIcon(item.icon, item.iconFamily, item.color)}
                  </View>
                  <View style={styles.menuText}>
                    <Text style={[styles.menuTitle, { color: colors.text }]}>{item.title}</Text>
                    <Text style={[styles.menuSubtitle, { color: colors.textSecondary }]}>{item.subtitle}</Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={22} color={colors.chevron} />
                </View>
                {!item.route && (
                  <View style={styles.comingSoon}>
                    <Text style={styles.comingSoonText}>{t.common.comingSoon}</Text>
                  </View>
                )}
              </GlassCard>
            ))}
          </View>
        ))}
      </ScrollView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  fixedHeader: { paddingHorizontal: 20, paddingBottom: 12, paddingTop: 6 },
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
  menuSection: { paddingHorizontal: 20, marginBottom: 8 },
  menuSectionTitle: {
    fontSize: 13,
    fontFamily: "NotoSansLao_600SemiBold",
    marginBottom: 10,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  menuCard: { marginBottom: 12, padding: 18 },
  menuRow: { flexDirection: "row", alignItems: "center" },
  iconCircle: { width: 52, height: 52, borderRadius: 16, justifyContent: "center", alignItems: "center" },
  menuText: { flex: 1, marginLeft: 16 },
  menuTitle: { fontSize: 16, fontFamily: "NotoSansLao_600SemiBold" },
  menuSubtitle: { fontSize: 12, fontFamily: "NotoSansLao_400Regular", marginTop: 3 },
  comingSoon: {
    marginTop: 10,
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 3,
    backgroundColor: "rgba(245,158,11,0.12)",
    borderRadius: 8,
  },
  comingSoonText: { fontSize: 11, fontFamily: "NotoSansLao_500Medium", color: "#f59e0b" },
});
