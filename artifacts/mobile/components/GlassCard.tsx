import React, { ReactNode } from "react";
import { View, StyleSheet, ViewStyle, StyleProp } from "react-native";
import { useTheme } from "@/lib/theme-context";

type GlassCardVariant = "default" | "elevated" | "muted" | "outline";

interface GlassCardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: GlassCardVariant;
}

export function GlassCard({ children, style, variant = "default" }: GlassCardProps) {
  const { colors, isDark } = useTheme();
  const variantStyle = {
    default: {
      backgroundColor: colors.card,
      borderColor: colors.cardBorder,
    },
    elevated: {
      backgroundColor: colors.surfaceElevated,
      borderColor: isDark ? "rgba(127,170,255,0.18)" : "rgba(15,23,42,0.08)",
    },
    muted: {
      backgroundColor: colors.surface,
      borderColor: colors.divider,
    },
    outline: {
      backgroundColor: "transparent",
      borderColor: colors.cardBorder,
    },
  }[variant];

  return (
    <View
      style={[
        styles.card,
        variantStyle,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    elevation: 2,
    shadowColor: "#0f172a",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
});
