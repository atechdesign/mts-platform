import React from "react";
import { View, StyleSheet, Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LaoText as Text } from "@/components/LaoText";
import { useNetwork } from "@/lib/network-context";
import { useLanguage } from "@/lib/language-context";

export function OfflineBanner() {
  const { isConnected, isInternetReachable } = useNetwork();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();

  // Treat null (still probing) as connected — don't flash a banner on cold start.
  const offline = !isConnected || isInternetReachable === false;
  if (!offline) return null;

  const lo = language === "lo";
  return (
    <View
      pointerEvents="box-none"
      style={[styles.wrap, { paddingTop: insets.top + 4 }]}
      accessibilityRole="alert"
      accessibilityLabel={lo ? "ບໍ່ມີສັນຍານອິນເຕີເນັດ" : "Offline"}
    >
      <View style={styles.pill}>
        <Ionicons name="cloud-offline" size={14} color="#fff" />
        <Text style={styles.text}>
          {lo ? "ບໍ່ມີສັນຍານອິນເຕີເນັດ" : "You're offline"}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 9999,
    ...(Platform.OS === "web" ? { pointerEvents: "none" as const } : {}),
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ef4444",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  text: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
  },
});
