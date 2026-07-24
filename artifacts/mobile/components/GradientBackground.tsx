import React, { ReactNode } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useTheme } from "@/lib/theme-context";

// Compact-desktop width — wide enough to comfortably fit 2-3 column grids on
// a desktop browser without bar charts and KPI cards stretching into ribbon
// shapes. Was 768 (tablet-portrait); bumped to 1024 so wide screens use the
// available width rather than rendering as a narrow phone strip.
const WEB_CONTENT_MAX = 1024;

export function GradientBackground({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const isWeb = Platform.OS === "web";
  return (
    <LinearGradient
      colors={colors.gradientColors as unknown as [string, string, string]}
      style={[styles.container, isWeb && styles.containerWebCentered]}
    >
      {isWeb ? <View style={styles.webFrame}>{children}</View> : children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  // Web only: gradient stays full-bleed, children get centred in a column.
  containerWebCentered: { alignItems: "center" },
  webFrame: {
    flex: 1,
    width: "100%",
    maxWidth: WEB_CONTENT_MAX,
  },
});
