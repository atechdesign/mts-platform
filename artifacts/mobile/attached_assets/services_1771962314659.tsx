import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import * as Haptics from "expo-haptics";
import { GradientBackground } from "@/components/GradientBackground";
import { NotificationBell } from "@/components/NotificationBell";
import { ServiceCard } from "@/components/ServiceCard";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { useAuth } from "@/lib/auth-context";
import { services } from "@/lib/services-data";
import { useQuery } from "@tanstack/react-query";
import { getQueryFn } from "@/lib/query-client";
import Colors from "@/constants/colors";

export default function ServicesScreen() {
  const insets = useSafeAreaInsets();
  const webTopInset = Platform.OS === "web" ? 67 : 0;
  const [searchQuery, setSearchQuery] = useState("");
  const { colors } = useTheme();
  const { t } = useLanguage();
  const { user } = useAuth();

  const { data: enabledKeysData } = useQuery<{ enabledKeys: string[] }>({
    queryKey: [`/api/org-modules/${user?.orgId}/enabled-keys`],
    queryFn: getQueryFn({ on401: "throw" }),
    enabled: !!user?.orgId,
  });

  const visibleServices = useMemo(() => {
    if (!user?.orgId || !enabledKeysData?.enabledKeys) return services;
    const enabledKeys = enabledKeysData.enabledKeys;
    return services.filter((s) => enabledKeys.includes(s.moduleKey));
  }, [user?.orgId, enabledKeysData]);

  const filteredServices = visibleServices.filter(
    (s) =>
      s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleServicePress = (serviceId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (serviceId === "projects") {
      router.push("/projects");
    } else if (serviceId === "tasks") {
      router.push("/tasks");
    } else if (serviceId === "rooms") {
      router.push("/meeting-rooms");
    } else if (serviceId === "vehicles") {
      router.push("/vehicles");
    } else if (serviceId === "finance") {
      router.push("/finance");
    } else if (serviceId === "budget") {
      router.push("/budget");
    } else if (serviceId === "accounting") {
      router.push("/accounting");
    } else if (serviceId === "procurement") {
      router.push("/procurement");
    } else if (serviceId === "construction-inspections") {
      router.push("/construction-inspections");
    } else {
      router.push({ pathname: "/service/[id]", params: { id: serviceId } });
    }
  };

  return (
    <GradientBackground>
      <View style={[styles.fixedHeader, { paddingTop: insets.top + webTopInset + 16 }]}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerLabel, { color: colors.headerLabel }]}>MAGIC SPACE</Text>
            <Text style={[styles.headerTitle, { color: colors.text }]}>{t.services.title}</Text>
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
        <View style={[styles.searchContainer, { backgroundColor: colors.searchBg, borderColor: colors.searchBorder }]}>
          <Ionicons name="search" size={20} color={colors.searchPlaceholder} style={styles.searchIcon} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder={t.services.searchServices}
            placeholderTextColor={colors.searchPlaceholder}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <Ionicons
              name="close-circle"
              size={20}
              color={colors.textMuted}
              onPress={() => setSearchQuery("")}
            />
          )}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          <View style={styles.sectionDot} />
          {"  "}ບໍລິການທັງໝົດ
        </Text>

        <View style={styles.grid}>
          {filteredServices.map((service) => (
            <View key={service.id} style={styles.gridItem}>
              <ServiceCard
                service={service}
                onPress={() => handleServicePress(service.id)}
              />
            </View>
          ))}
        </View>

        {filteredServices.length === 0 && (
          <View style={styles.emptyState}>
            <Ionicons name="search-outline" size={48} color={colors.chevron} />
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>ບໍ່ພົບບໍລິການ</Text>
          </View>
        )}
      </ScrollView>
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
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: Platform.OS === "ios" ? 14 : 8,
    marginBottom: 24,
    borderWidth: 1,
  },
  searchIcon: { marginRight: 10 },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "NotoSansLao_500Medium",
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: "NotoSansLao_700Bold",
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  sectionDot: {
    width: 3,
    height: 18,
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  gridItem: {
    width: "48%",
    flexGrow: 1,
    maxWidth: "50%",
  },
  emptyState: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
    gap: 12,
  },
  emptyText: {
    fontSize: 16,
    fontFamily: "NotoSansLao_500Medium",
  },
});
