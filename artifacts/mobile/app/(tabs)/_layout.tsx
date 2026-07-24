import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Image, Platform, StyleSheet, View } from "react-native";
import React from "react";
import Colors from "@/constants/colors";
import { useAuth } from "@/lib/auth-context";
import { useBottomTabBarMetrics } from "@/lib/use-bottom-tab-bar-metrics";
import { useTheme } from "@/lib/theme-context";
import { useLanguage } from "@/lib/language-context";
import { usePermitRequests } from "@/lib/use-permit-requests";

const PRIMARY = Colors.primary;

export default function TabLayout() {
  const { isDark, colors } = useTheme();
  const { language } = useLanguage();
  const { user } = useAuth();
  const isWeb = Platform.OS === "web";
  const isIOS = Platform.OS === "ios";
  const lo = language === "lo";
  const tabBarMetrics = useBottomTabBarMetrics({
    webHeight: 104,
    webBottomPadding: 40,
  });

  const { data: requestRows = [] } = usePermitRequests({ enabled: !!user });
  const requests = Array.isArray(requestRows) ? requestRows : [];
  const pendingRequests = requests.filter((r: any) => r.status === "pending").length;

  return (
    <Tabs
      screenOptions={{
        // Cross-fade + lateral shift when the user taps another tab so the
        // app no longer feels static on web. "shift" comes from
        // @react-navigation/bottom-tabs v7 and gracefully degrades on older
        // platforms.
        animation: "shift",
        headerShown: false,
        tabBarActiveTintColor: isDark ? "#7faaff" : PRIMARY,
        tabBarInactiveTintColor: isDark ? "#526080" : "#94a3b8",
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
          backgroundColor: isIOS ? "transparent" : (isDark ? "#040a16" : "#ffffff"),
          borderTopWidth: isWeb ? 1 : 0,
          borderTopColor: isDark ? "rgba(90,140,255,0.12)" : "#e2e8f0",
          elevation: 0,
        },
        tabBarBackground: () =>
          (isIOS || isWeb) ? (
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  borderTopLeftRadius: 24,
                  borderTopRightRadius: 24,
                  overflow: "hidden",
                  backgroundColor: isDark ? "#040a16" : "#ffffff",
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
            <Ionicons name={focused ? "map" : "map-outline"} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="payments"
        options={{
          title: lo ? "ລາຍຮັບ" : "Revenue",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "bar-chart" : "bar-chart-outline"} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="documents"
        options={{
          title: "Workspace",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "construct" : "construct-outline"} size={22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="requests"
        options={{
          title: lo ? "ຄຳຂໍ" : "Requests",
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? "document-text" : "document-text-outline"} size={22} color={color} />
          ),
          tabBarBadge: pendingRequests > 0 ? pendingRequests : undefined,
          tabBarBadgeStyle: {
            backgroundColor: Colors.warning,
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
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  borderWidth: focused ? 2 : 0,
                  borderColor: color,
                }}
              />
            ) : (
              <Ionicons name={focused ? "person" : "person-outline"} size={22} color={color} />
            ),
        }}
      />
    </Tabs>
  );
}
