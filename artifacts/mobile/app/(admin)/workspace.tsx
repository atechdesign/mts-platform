import React, { useState } from "react";
import {
  View,
  StyleSheet,
  ScrollView,
  Pressable,
  Platform,
  Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { GradientBackground } from "@/components/GradientBackground";
import { GlassCard } from "@/components/GlassCard";
import { LaoText as Text } from "@/components/LaoText";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import Colors from "@/constants/colors";
import { formatNumber } from "@/lib/format";


const PRIMARY = Colors.primary;
const H_PAD = 20;

interface AdminTool {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  lo: string;
  en: string;
  subLo: string;
  subEn: string;
  color: string;
  badge?: number;
}

const USER_MGMT_TOOLS: AdminTool[] = [
  { id: "users", icon: "people", lo: "ຈັດການຜູ້ໃຊ້", en: "User Management", subLo: "ສ້າງ / ແກ້ / ລຶບ", subEn: "Create / Edit / Delete", color: "#0035BD" },
  { id: "roles", icon: "shield-checkmark", lo: "ສິດ & ບົດບາດ", en: "Roles & Permissions", subLo: "Role-Based Access", subEn: "RBAC Control", color: "#0891b2" },
  { id: "companies", icon: "business", lo: "ຈັດການບໍລິສັດ", en: "Company Registry", subLo: "ລົງທະບຽນ / KYC", subEn: "Register / KYC", color: "#059669" },
  { id: "audit", icon: "eye", lo: "Audit Log", en: "Audit Trail", subLo: "ບັນທຶກກິດຈະກຳ", subEn: "Activity Tracking", color: "#0f766e" },
];

const MINERAL_MGMT_TOOLS: AdminTool[] = [
  { id: "quota_config", icon: "bar-chart", lo: "ຕັ້ງໂຄຕ້າ", en: "Quota Config", subLo: "ກຳໜົດໂຄຕ້າລາຍປີ", subEn: "Set Annual Limits", color: "#2563eb" },
  { id: "royalty_rates", icon: "calculator", lo: "ອັດຕາຊັບພະ", en: "Royalty Rates", subLo: "ຕາຕະລາງອັດຕາ", subEn: "Rate Tables", color: "#d97706" },
  { id: "license_mgmt", icon: "document-text", lo: "ໃບອະນຸຍາດ", en: "License Admin", subLo: "ອອກ / ຕໍ່ / ຍົກເລີກ", subEn: "Issue / Renew / Revoke", color: "#059669" },
  { id: "blacklist", icon: "ban", lo: "Blacklist", en: "Blacklist Mgmt", subLo: "ຄຸ້ມຄອງ Blacklist", subEn: "Blocked Entities", color: "#dc2626" },
];

const SYSTEM_TOOLS: AdminTool[] = [
  { id: "exchange_rate", icon: "swap-horizontal", lo: "ອັດຕາແລກປ່ຽນ", en: "Exchange Rate", subLo: "BCEL / KPL ຄ່າສົດ", subEn: "BCEL / KPL Live Rate", color: "#0891b2" },
  { id: "notifications", icon: "notifications", lo: "ການແຈ້ງເຕືອນ", en: "Notifications", subLo: "ຈັດການ Push / SMS", subEn: "Push / SMS Config", color: "#0f766e" },
  { id: "faq_knowledge", icon: "help-circle", lo: "FAQ / ຄວາມຮູ້", en: "FAQ & Knowledge", subLo: "ຖາມ-ຕອບ ແລະ ຄູ່ມື", subEn: "Q&A and Manuals", color: "#059669" },
  { id: "system_settings", icon: "settings", lo: "ການຕັ້ງຄ່າ", en: "System Settings", subLo: "Config ລະບົບ", subEn: "System Configuration", color: "#1a5ae8" },
];

interface SectionData {
  titleLo: string;
  titleEn: string;
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  tools: AdminTool[];
}

const SECTIONS: SectionData[] = [
  { titleLo: "ຈັດການຜູ້ໃຊ້ & ສິດ", titleEn: "Users & Permissions", icon: "people", color: "#0035BD", tools: USER_MGMT_TOOLS },
  { titleLo: "ຄຸ້ມຄອງແຮ່ທາດ", titleEn: "Mineral Administration", icon: "diamond", color: "#059669", tools: MINERAL_MGMT_TOOLS },
  { titleLo: "ເຄື່ອງມືລະບົບ", titleEn: "System Tools", icon: "settings", color: "#0f766e", tools: SYSTEM_TOOLS },
];

const WIRED_TOOL_IDS = new Set(["companies"]);

export default function AdminWorkspace() {
  const { colors, isDark } = useTheme();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const webTop = Platform.OS === "web" ? 0 : 0;
  const lo = language === "lo";

  // Real roster counts for the summary strip (replaces the former fixed
  // 156/42/28). pageSize=1 returns the pagination.total cheaply for paginated
  // endpoints; HR employees returns a flat data array we length.
  const { data: companiesRaw } = useQuery<any>({ queryKey: ["/api/companies", "?pageSize=1"] });
  const { data: concRaw } = useQuery<any>({ queryKey: ["/api/concession-projects", "?pageSize=1"] });
  const { data: hrRaw } = useQuery<any>({ queryKey: ["/api/hr/employees"] });
  const companiesCount = companiesRaw?.pagination?.total ?? (Array.isArray(companiesRaw) ? companiesRaw.length : (companiesRaw?.data?.length ?? 0));
  const sitesCount = concRaw?.pagination?.total ?? (Array.isArray(concRaw) ? concRaw.length : (concRaw?.data?.length ?? 0));
  const staffCount = Array.isArray(hrRaw) ? hrRaw.length : (hrRaw?.data?.length ?? 0);
  const fmtCount = (n: number) => (n > 0 ? n.toLocaleString("en-US") : "—");

  const haptic = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const handleTool = (tool: AdminTool) => {
    haptic();
    if (tool.id === "companies") {
      router.push("/company-registry" as any);
    }
  };

  const liveSections = SECTIONS.map(section => ({
    ...section,
    tools: section.tools.filter(tool => WIRED_TOOL_IDS.has(tool.id)),
  })).filter(section => section.tools.length > 0);
  const totalBadges = 0;
  const cardBg = isDark ? "rgba(255,255,255,0.06)" : "#ffffff";
  const cardBorder = isDark ? "rgba(255,255,255,0.08)" : "#f0f2f8";

  return (
    <GradientBackground>
      <View style={[st.header, { paddingTop: insets.top + webTop + 12 }]}>
        <Text style={[st.headerLabel, { color: isDark ? "rgba(160,180,255,0.6)" : "rgba(0,53,189,0.5)" }]}>
          {lo ? "ຜູ້ດູແລລະບົບ" : "SYSTEM ADMIN"}
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={[st.headerTitle, { color: colors.text }]}>{lo ? "ເຄື່ອງມືຈັດການ" : "Admin Workspace"}</Text>
          {totalBadges > 0 && (
            <View style={st.titleBadge}>
              <Text style={st.titleBadgeText}>{formatNumber(totalBadges)}</Text>
            </View>
          )}
        </View>

        {/* Summary strip */}
        <LinearGradient colors={["#0035BD", "#1a56db"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.summaryStrip}>
          {[
            { label: lo ? "ພະນັກງານ" : "Staff", value: fmtCount(staffCount) },
            { label: lo ? "ບໍລິສັດ" : "Companies", value: fmtCount(companiesCount) },
            { label: lo ? "ໂຄງການ" : "Projects", value: fmtCount(sitesCount) },
          ].map((s, i) => (
            <View key={i} style={{ flex: 1, alignItems: "center", borderRightWidth: i < 2 ? 1 : 0, borderRightColor: "rgba(255,255,255,0.2)" }}>
              <Text style={{ fontSize: 20, fontWeight: "900", color: "#fff" }}>{s.value}</Text>
              <Text style={{ fontSize: 11, color: "rgba(255,255,255,0.7)", marginTop: 2 }}>{s.label}</Text>
            </View>
          ))}
        </LinearGradient>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: H_PAD, paddingBottom: insets.bottom + 110, paddingTop: 8, gap: 18 }}
        showsVerticalScrollIndicator={false}
      >
        {liveSections.map((section, si) => (
          <View key={si}>
            <View style={st.sectionHeader}>
              <View style={[st.sectionIcon, { backgroundColor: section.color + "14" }]}>
                <Ionicons name={section.icon} size={16} color={section.color} />
              </View>
              <Text style={[st.sectionTitle, { color: colors.text }]}>{lo ? section.titleLo : section.titleEn}</Text>
              <View style={[st.sectionCount, { backgroundColor: section.color + "14" }]}>
                <Text style={[st.sectionCountText, { color: section.color }]}>{section.tools.length}</Text>
              </View>
            </View>
            <View style={st.grid}>
              {section.tools.map(tool => (
                <Pressable key={tool.id} onPress={() => handleTool(tool)}
                  style={({ pressed }) => [st.card, { backgroundColor: cardBg, borderColor: cardBorder, opacity: pressed ? 0.85 : 1, transform: pressed ? [{ scale: 0.97 }] : [] }]}>
                  <View style={[st.cardIcon, { backgroundColor: tool.color + "14" }]}>
                    <Ionicons name={tool.icon} size={22} color={tool.color} />
                  </View>
                  <Text style={[st.cardTitle, { color: colors.text }]} numberOfLines={2}>{lo ? tool.lo : tool.en}</Text>
                  <Text style={[st.cardSub, { color: colors.textMuted }]} numberOfLines={2}>{lo ? tool.subLo : tool.subEn}</Text>
                </Pressable>
              ))}
              {section.tools.length % 2 !== 0 && <View style={{ flexBasis: "48%", flexGrow: 1, minWidth: 150 }} />}
            </View>
          </View>
        ))}
      </ScrollView>
    </GradientBackground>
  );
}

const st = StyleSheet.create({
  header: { paddingHorizontal: H_PAD, paddingBottom: 14 },
  headerLabel: { fontSize: 10, fontWeight: "700", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 2 },
  headerTitle: { fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  titleBadge: { backgroundColor: "#ef4444", borderRadius: 10, paddingHorizontal: 7, paddingVertical: 2, minWidth: 22, alignItems: "center" },
  titleBadgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  summaryStrip: { borderRadius: 16, padding: 16, flexDirection: "row", marginTop: 14 },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12, paddingHorizontal: 2 },
  sectionIcon: { width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  sectionTitle: { flex: 1, fontSize: 14, fontWeight: "700" },
  sectionCount: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  sectionCountText: { fontSize: 12, fontWeight: "800" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: {
    flexBasis: "48%", flexGrow: 1, minWidth: 150, borderRadius: 18, borderWidth: 1, padding: 14, gap: 8, minHeight: 130,
    ...Platform.select({ ios: { shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 10 }, android: { elevation: 3 }, default: {} }),
  },
  cardIcon: { width: 46, height: 46, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: 10, right: 10, backgroundColor: "#ef4444", borderRadius: 9, paddingHorizontal: 5, paddingVertical: 1, minWidth: 18, alignItems: "center" },
  badgeText: { color: "#fff", fontSize: 9, fontWeight: "800" },
  cardTitle: { fontSize: 13, fontWeight: "700", lineHeight: 17 },
  cardSub: { fontSize: 11, fontWeight: "500", lineHeight: 15 },
});
