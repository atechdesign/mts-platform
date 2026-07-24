import { PaletteOptions } from "@mui/material/styles";

export const getPalette = (mode: "light" | "dark"): PaletteOptions => ({
  mode,
  primary: {
    main: "#4F46E5", // Exporter blue
    light: "#6366F1",
    dark: "#4338CA",
    contrastText: "#ffffff",
  },
  secondary: {
    main: "#dc004e", // Accent red
    light: "#ff5983",
    dark: "#9a0036",
    contrastText: "#ffffff",
  },
  error: {
    main: "#FF3B30",
    light: "#FF6961",
    dark: "#D70015",
  },
  warning: {
    main: "#ff9800",
    light: "#ffb74d",
    dark: "#f57c00",
  },
  info: {
    main: "#2196f3",
    light: "#64b5f6",
    dark: "#1976d2",
  },
  success: {
    main: "#34C759",
    light: "#30D158",
    dark: "#28CD41",
  },
  background: {
    default: mode === "light" ? "#f5f5f5" : "#0f172a", // Slate 900 for dark background
    paper: mode === "light" ? "#ffffff" : "#1e293b",   // Slate 800 for dark paper
  },
  text: {
    primary: mode === "light" ? "#171717" : "#f8fafc",
    secondary: mode === "light" ? "#616161" : "#cbd5e1",
    disabled: mode === "light" ? "#9e9e9e" : "#64748b",
  },
  divider: mode === "light" ? "#DEDDFF" : "#334155", // Slate 700 for dark divider
});

export const palette: PaletteOptions = getPalette("light");
