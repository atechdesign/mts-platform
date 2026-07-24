import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Image, Platform, StyleSheet, View } from "react-native";
import React from "react";
import Colors from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { useBottomTabBarMetrics } from "@/lib/use-bottom-tab-bar-metrics";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import { usePermitRequests } from "@/lib/use-permit-requests";

const PRIMARY = Colors.primary;

export default function CompanyLayout() {
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const { user } = useAuth();
  const isWeb = Platform.OS === "web";
  const lo = language === "lo";
  const tabBarMetrics = useBottomTabBarMetrics();

  const { data: requestRows = [] } = usePermitRequests({ enabled: !!user });
  const requests = Array.isArray(requestRows) ? requestRows : [];
  const pendingCount = requests.filter((r: any) => r.status === "pending").length;

  return (
    <Tabs
      screenOptions={{
        // Cross-fade + lateral shift when the user taps another tab so the
        // app no longer feels static on web. "shift" comes from
        // @react-navigation/bottom-tabs v7 and gracefully degrades on older
        // platforms.
        animation: "shift",
        headerShown: false,
        tabBarActiveTintColor: isDark ? "#6b9bff" : PRIMARY,
        tabBarInactiveTintColor: isDark ? "#4f5d8a" : "#94a3b8",
        tabBarLabelStyle: {
          fontSize: 9,
          fontWeight: "600" as const,
          // Tab labels are rendered by React Navigation's internal Text and
          // bypass the global Lao font patch, so set fontFamily explicitly.
          fontFamily: isWeb ? "'Noto Sans Lao', sans-serif" : "NotoSansLao_600SemiBold",
        },
        tabBarStyle: {
          position: "absolute" as const,
          height: tabBarMetrics.height,
          paddingTop: tabBarMetrics.paddingTop,
          paddingBottom: tabBarMetrics.paddingBottom,
          paddingLeft: 24,
          paddingRight: 24,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          // Web: match the GradientBackground content column so the bottom
          // tab bar lines up with the cards above instead of stretching
          // edge-to-edge across a desktop viewport.
          maxWidth: isWeb ? 1024 : undefined,
          alignSelf: isWeb ? "center" : undefined,
          left: isWeb ? 0 : undefined,
          right: isWeb ? 0 : undefined,
          // Solid 95% opacity background (no blur) — keeps tab labels readable
          // over busy content underneath. Conflict-free version of the
          // earlier merge — kept the no-blur design per design spec.
          backgroundColor: "transparent",
          borderTopWidth: isWeb ? 1 : 0,
          borderTopColor: colors.tabBarBorder,
          elevation: 0,
        },
        tabBarBackground: () => (
          <View
            style={[
              StyleSheet.absoluteFill,
              {
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                overflow: "hidden",
                backgroundColor: isDark
                  ? "rgba(21,23,40,0.95)"
                  : "rgba(255,255,255,0.95)",
              },
            ]}
          />
        ),
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: lo ? "ພາບລວມ" : "Overview",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "grid" : "grid-outline"} size={24} color={color} />
          ),
        }}
      />
      {/* Tab order for company role:
          ພາບລວມ → ຄຳຂໍ → Workspace → ການເງິນ → ໂປຣໄຟລ
          Requests sits early because incoming work is the primary trigger
          for company-side activity; Finance is parked toward the right
          since it's a periodic check-in rather than a daily entry point. */}
      <Tabs.Screen
        name="requests"
        options={{
          title: lo ? "ຄຳຂໍ" : "Requests",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "file-tray-full" : "file-tray-full-outline"} size={24} color={color} />
          ),
          tabBarBadge: pendingCount > 0 ? pendingCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: Colors.badge,
            color: "#fff",
            fontSize: 10,
            fontWeight: "700" as const,
            minWidth: 18,
            height: 18,
            borderRadius: 9,
          },
        }}
      />
      <Tabs.Screen
        name="mywork"
        options={{
          title: lo ? "ການຈັດການ" : "Management",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "briefcase" : "briefcase-outline"} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="finance"
        options={{
          title: lo ? "ການເງິນ" : "Finance",
          // Wallet icon — frames Finance as a money/cash hub, distinct from
          // the officer-side Revenue (trending-up) which is reporting-flavored.
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "wallet" : "wallet-outline"} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: lo ? "ໂປຣໄຟລ" : "Profile",
          // Show the user's profile photo when available; ring it with the
          // active tint when focused. Fall back to the icon glyph when no
          // photo is set so the slot never renders empty.
          tabBarIcon: ({ color, focused }) =>
            user?.profileImage ? (
              <Image
                source={{ uri: user.profileImage }}
                style={{
                  width: 26,
                  height: 26,
                  borderRadius: 13,
                  borderWidth: focused ? 2 : 0,
                  borderColor: color,
                }}
              />
            ) : (
              <Ionicons
                name={focused ? "person-circle" : "person-circle-outline"}
                size={24}
                color={color}
              />
            ),
        }}
      />
    </Tabs>
  );
}
