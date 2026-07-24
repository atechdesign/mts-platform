import { Tabs } from "expo-router";
import { BlurView } from "expo-blur";
import { Ionicons } from "@expo/vector-icons";
import { Image, Platform, StyleSheet, View } from "react-native";
import React from "react";
import { useAuth } from "@/lib/auth-context";
import { useBottomTabBarMetrics } from "@/lib/use-bottom-tab-bar-metrics";
import { useLanguage } from "@/lib/language-context";
import { useTheme } from "@/lib/theme-context";
import Colors, { roleColors } from "@/constants/colors";
import { usePermitRequests } from "@/lib/use-permit-requests";

const OPERATOR_COLOR = roleColors.operator.primary;

export default function OperatorLayout() {
  const { language } = useLanguage();
  const { isDark, colors } = useTheme();
  const { user } = useAuth();
  const isWeb = Platform.OS === "web";
  const isIOS = Platform.OS === "ios";
  const lo = language === "lo";
  const tabBarMetrics = useBottomTabBarMetrics();

  const { data: requestRows = [] } = usePermitRequests({ enabled: !!user });
  const requests = Array.isArray(requestRows) ? requestRows : [];
  const pendingTasks = requests.filter((r: any) => r.status === "pending" || r.status === "in_transit").length;

  return (
    <Tabs
      screenOptions={{
        // Cross-fade + lateral shift when the user taps another tab so the
        // app no longer feels static on web. "shift" comes from
        // @react-navigation/bottom-tabs v7 and gracefully degrades on older
        // platforms.
        animation: "shift",
        headerShown: false,
        tabBarActiveTintColor: isDark ? roleColors.operator.accentDark : OPERATOR_COLOR,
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
          backgroundColor: isIOS ? "transparent" : colors.tabBar,
          borderTopWidth: isWeb ? 1 : 0,
          borderTopColor: colors.tabBarBorder,
          elevation: 0,
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView
              intensity={100}
              tint={isDark ? "dark" : "light"}
              style={[StyleSheet.absoluteFill, { borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden" }]}
            />
          ) : isWeb ? (
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  borderTopLeftRadius: 24,
                  borderTopRightRadius: 24,
                  overflow: "hidden",
                  backgroundColor: isDark ? "rgba(21,23,40,0.95)" : "rgba(255,255,255,0.95)",
                },
              ]}
            />
          ) : null,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: lo ? "ພາບລວມ" : "Overview",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "map" : "map-outline"} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="revenue"
        options={{
          title: lo ? "ລາຍຮັບ" : "Revenue",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "bar-chart" : "bar-chart-outline"} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="workspace"
        options={{
          title: lo ? "ພື້ນທີ່ເຮັດວຽກ" : "Workspace",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "construct" : "construct-outline"} size={24} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="requests"
        options={{
          title: lo ? "ຄຳຂໍ" : "Requests",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "document-text" : "document-text-outline"} size={24} color={color} />
          ),
          tabBarBadge: pendingTasks > 0 ? pendingTasks : undefined,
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
        name="profile"
        options={{
          title: lo ? "ໂປຣໄຟລ" : "Profile",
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
              <Ionicons name={focused ? "person" : "person-outline"} size={24} color={color} />
            ),
        }}
      />
    </Tabs>
  );
}
