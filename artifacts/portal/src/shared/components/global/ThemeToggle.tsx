"use client";
import React from "react";
import { IconButton, Tooltip } from "@mui/material";
import { LightMode, DarkMode, SettingsBrightness } from "@mui/icons-material";
import { useAppDispatch, useAppSelector } from "@/shared/store/index";
import { selectTheme, setTheme, ThemeMode } from "@/shared/store/slices/uiSlice";

export default function ThemeToggle() {
  const dispatch = useAppDispatch();
  const theme = useAppSelector(selectTheme);

  const cycleTheme = () => {
    const nextTheme: Record<ThemeMode, ThemeMode> = {
      light: "dark",
      dark: "system",
      system: "light",
    };
    dispatch(setTheme(nextTheme[theme]));
  };

  const getIcon = () => {
    if (theme === "light") return <LightMode className="!text-yellow-500" />;
    if (theme === "dark") return <DarkMode className="!text-indigo-400" />;
    return <SettingsBrightness className="!text-gray-500 dark:!text-gray-400" />;
  };

  const getLabel = () => {
    if (theme === "light") return "Light Mode";
    if (theme === "dark") return "Dark Mode";
    return "System Theme";
  };

  return (
    <Tooltip title={getLabel()}>
      <IconButton onClick={cycleTheme} className="!border !border-[#DEDDFF] dark:!border-slate-700 !rounded-lg !h-8 !w-8 lg:!h-10 lg:!w-10 !min-w-8 lg:!min-w-10 !p-0 mx-1">
        {getIcon()}
      </IconButton>
    </Tooltip>
  );
}
