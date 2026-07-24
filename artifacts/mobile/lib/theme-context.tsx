import React, { createContext, useContext, useState, useCallback, useMemo, useEffect, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Colors, { roleColors } from "@/constants/colors";

const THEME_KEY = "public_work_theme";

const lightColors = {
  background: "#F5F7FB",
  card: "#FFFFFF",
  cardBg: "#FFFFFF",
  cardBorder: "rgba(15,23,42,0.08)",
  text: "#1e293b",
  textSecondary: "#64748b",
  textMuted: "#94a3b8",
  textTertiary: "#cbd5e1",
  primary: Colors.primary,
  primaryMuted: "rgba(0,53,189,0.10)",
  companyPrimary: roleColors.company.primary as string,
  success: Colors.success,
  warning: Colors.warning,
  danger: Colors.error,
  info: roleColors.company.primary as string,
  surface: "#f8fafc",
  surfaceElevated: "#ffffff",
  headerLabel: "#0035BD",
  divider: "rgba(0,0,0,0.04)",
  chevron: "#94a3b8",
  avatarBg: "rgba(0,53,189,0.08)",
  avatarBorder: "rgba(0,53,189,0.2)",
  inputBg: "rgba(255,255,255,0.7)",
  tabBar: "#fff",
  tabBarBorder: "rgba(0,0,0,0.06)",
  gradientColors: ["#ffffff", "#eef4ff", "#f8fafc"] as readonly [string, string, string],
  modalBg: "rgba(255,255,255,0.97)",
  modalBorder: "rgba(255,255,255,0.6)",
  cancelBtnBg: "rgba(0,0,0,0.04)",
  cancelBtnBorder: "rgba(0,0,0,0.08)",
  searchBg: "rgba(255,255,255,0.7)",
  searchBorder: "rgba(0,53,189,0.1)",
  searchPlaceholder: "#94a3b8",
  isDark: false,
};

const darkColors = {
  background: "#030912",
  card: "rgba(6,16,34,0.92)",
  cardBg: "rgba(6,16,34,0.92)",
  cardBorder: "rgba(90,140,255,0.16)",
  text: "#f0f4ff",
  textSecondary: "#8ba8d4",
  textMuted: "#526080",
  textTertiary: "#334155",
  primary: "#7faaff",
  primaryMuted: "rgba(127,170,255,0.16)",
  companyPrimary: roleColors.company.accentDark as string,
  success: "#34d399",
  warning: "#fbbf24",
  danger: "#f87171",
  info: "#67e8f9",
  surface: "#07111f",
  surfaceElevated: "#0b1628",
  headerLabel: "#7faaff",
  divider: "rgba(90,140,255,0.08)",
  chevron: "#526080",
  avatarBg: "rgba(0,80,220,0.15)",
  avatarBorder: "rgba(0,80,220,0.3)",
  inputBg: "rgba(0,50,200,0.07)",
  tabBar: "#040a16",
  tabBarBorder: "rgba(90,140,255,0.12)",
  gradientColors: ["#030912", "#050e1e", "#08152c"] as readonly [string, string, string],
  modalBg: "rgba(3,9,18,0.98)",
  modalBorder: "rgba(90,140,255,0.16)",
  cancelBtnBg: "rgba(90,140,255,0.1)",
  cancelBtnBorder: "rgba(90,140,255,0.16)",
  searchBg: "rgba(0,50,200,0.07)",
  searchBorder: "rgba(90,140,255,0.14)",
  searchPlaceholder: "#526080",
  isDark: true,
};

export type ThemeColors = typeof lightColors;

interface ThemeContextValue {
  isDark: boolean;
  toggleTheme: () => void;
  colors: ThemeColors;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(THEME_KEY).then((val) => {
      if (val === "dark") setIsDark(true);
      setLoaded(true);
    }).catch(() => { setLoaded(true); });
  }, []);

  const toggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      AsyncStorage.setItem(THEME_KEY, next ? "dark" : "light").catch(() => {});
      return next;
    });
  }, []);

  const colors = isDark ? darkColors : lightColors;

  const value = useMemo(
    () => ({ isDark, toggleTheme, colors }),
    [isDark, toggleTheme, colors]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
