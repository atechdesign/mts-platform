"use client";
import React, { useMemo, useEffect, useState } from "react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import { CssBaseline } from "@mui/material";
import { useAppSelector, useAppDispatch } from "@/shared/store/index";
import { selectTheme, setTheme } from "@/shared/store/slices/uiSlice";
import { getPalette } from "./palette";
import { typography } from "./typography";
import { components } from "./components";

export default function AppThemeProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const themeMode = useAppSelector(selectTheme);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const savedTheme = localStorage.getItem("mts-theme-mode") as "light" | "dark" | "system" | null;
    if (savedTheme) {
      dispatch(setTheme(savedTheme));
    }
  }, [dispatch]);

  useEffect(() => {
    if (!mounted) return;
    const isDark = themeMode === "dark" || (themeMode === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("mts-theme-mode", themeMode);
  }, [themeMode, mounted]);

  const theme = useMemo(() => {
    const isDark = themeMode === "dark" || (themeMode === "system" && typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    return createTheme({
      palette: getPalette(isDark ? "dark" : "light"),
      typography,
      components,
      spacing: 8,
      shape: {
        borderRadius: 8,
      },
      breakpoints: {
        values: { xs: 0, sm: 600, md: 900, lg: 1200, xl: 1536 },
      },
      zIndex: {
        appBar: 1200,
        drawer: 1100,
        modal: 1300,
        snackbar: 1400,
      },
    });
  }, [themeMode]);

  // To prevent hydration mismatch on server, we could render something else, but CssBaseline helps
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  );
}
