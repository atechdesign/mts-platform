const Colors = {
  primary: "#0035BD",
  primaryLight: "#1a5ae8",
  primaryDark: "#0F317A",
  accent: "#0891b2",
  accentGlow: "#38bdf8",
  background: "#F5F7FB",
  backgroundDark: "#EDF0F7",
  card: "#FFFFFF",
  cardBorder: "rgba(0, 53, 189, 0.1)",
  text: "#1A1A2E",
  textSecondary: "rgba(26, 26, 46, 0.6)",
  textMuted: "rgba(26, 26, 46, 0.35)",
  inputBg: "rgba(0, 53, 189, 0.04)",
  inputBorder: "rgba(0, 53, 189, 0.15)",
  inputFocusBorder: "#0035BD",
  error: "#E53935",
  success: "#2E7D32",
  warning: "#f59e0b",
  badge: "#ef4444",
  white: "#FFFFFF",
  light: {
    text: "#1A1A2E",
    background: "#F5F7FB",
    tint: "#0035BD",
    tabIconDefault: "rgba(26, 26, 46, 0.4)",
    tabIconSelected: "#0035BD",
  },
  dark: {
    text: "#f0f4ff",
    background: "#030912",
    tint: "#7faaff",
    tabIconDefault: "#526080",
    tabIconSelected: "#7faaff",
  },
};

// Per-role brand colors. Use these instead of inline hex literals scattered
// across role-specific layouts/components — single source of truth for any
// future rebrand or dark-mode tuning.
export const roleColors = {
  citizen:    { primary: Colors.primary, accent: Colors.primaryLight, accentDark: "#7faaff" },
  company:    { primary: "#0891b2", accent: "#06b6d4", accentDark: "#67e8f9" },
  operator:   { primary: "#059669", accent: "#10b981", accentDark: "#34d399" },
  designer:   { primary: "#0891b2", accent: "#06b6d4", accentDark: "#22d3ee" },
  admin:      { primary: Colors.primary, accent: Colors.primaryLight, accentDark: "#7faaff" },
  officer:    { primary: Colors.primary, accent: Colors.primaryLight, accentDark: "#7faaff" },
} as const;

export type RoleColorKey = keyof typeof roleColors;

export default Colors;
