import React from "react";
import { View, Pressable, StyleSheet, Platform } from "react-native";
import { useSegments, router } from "expo-router";
import * as Haptics from "expo-haptics";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RobotIcon } from "./RobotIcon";
import { useLanguage } from "@/lib/language-context";

/**
 * Global floating AI Assistant button.
 *
 * Mounted once in `app/_layout.tsx` so the assistant stays available on
 * lightweight/detail screens without covering role-tab workflows.
 * Tapping it routes to the existing /chatbot screen which owns the full
 * chat UI + /api/ai/chat integration.
 */
export function GlobalChatbotFAB() {
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const { language } = useLanguage();
  const first: string = segments[0] ?? "";
  const second: string = (segments[1] as string | undefined) ?? "";

  // Suppress on auth screens, the chatbot screen itself, utility pages, and
  // dense role-tab workflows where a floating button overlaps bottom actions,
  // cards, or the role tab bar.
  // Note: when on a tab group's default screen, expo-router returns just
  // ["(officer)"] (no "index" suffix), so an empty second segment is the
  // signal that we're on the dashboard tab.
  const HIDDEN = new Set(["(auth)", "chatbot", "notifications", "help", "about"]);
  const HIDDEN_TABS = new Set([
    "",
    "index",
    "requests",
    "profile",
    "revenue",
    "reports",
    "finance",
    "payments",
    "workspace",
    "mywork",
    "documents",
    "management",
    "messages",
    "tasks",
    "today",
  ]);
  if (HIDDEN.has(first)) return null;
  if (HIDDEN_TABS.has(second)) return null;

  const handlePress = () => {
    if (Platform.OS !== "web") Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push("/chatbot");
  };

  // Tab bar is ~80px tall on most role layouts; lift the FAB above it.
  const bottom = (insets.bottom > 0 ? insets.bottom : 12) + 80;

  const lo = language === "lo";
  return (
    <View pointerEvents="box-none" style={[st.wrap, { bottom }]}>
      <Pressable
        onPress={handlePress}
        style={st.fab}
        accessibilityRole="button"
        accessibilityLabel={lo ? "ເປີດຜູ້ຊ່ວຍ AI" : "Open AI assistant"}
        accessibilityHint={lo ? "ໄປຫາໜ້າສົນທະນາກັບ AI" : "Navigates to the AI chat screen"}
      >
        <RobotIcon size={32} color="#ffffff" bg="#2563EB" />
        <View style={st.onlineDot} />
      </Pressable>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: {
    position: "absolute",
    right: 16,
    zIndex: 999,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  onlineDot: {
    position: "absolute",
    top: 4,
    right: 4,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#10b981",
    borderWidth: 2,
    borderColor: "#ffffff",
  },
});
