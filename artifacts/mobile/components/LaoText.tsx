import React, { useEffect } from "react";
import { Text as RNText, TextProps, StyleSheet, Platform } from "react-native";

let webFontInjected = false;

function injectWebFont() {
  if (webFontInjected || Platform.OS !== "web") return;
  webFontInjected = true;
  if (!document.querySelector('link[href*="Noto+Sans+Lao"]')) {
    const link = document.createElement("link");
    link.href =
      "https://fonts.googleapis.com/css2?family=Noto+Sans+Lao:wght@400;500;600;700;800;900&display=swap";
    link.rel = "stylesheet";
    document.head.appendChild(link);
  }
}

// Names match what @expo-google-fonts/noto-sans-lao registers in expo-font
// (underscore notation: NotoSansLao_<weight><Name>).
const NATIVE_FONT_MAP: Record<string, string> = {
  "100": "NotoSansLao_400Regular",
  "200": "NotoSansLao_400Regular",
  "300": "NotoSansLao_400Regular",
  "400": "NotoSansLao_400Regular",
  "normal": "NotoSansLao_400Regular",
  "500": "NotoSansLao_500Medium",
  "600": "NotoSansLao_600SemiBold",
  "700": "NotoSansLao_700Bold",
  "800": "NotoSansLao_700Bold",
  "900": "NotoSansLao_700Bold",
  "bold": "NotoSansLao_700Bold",
};

if (Platform.OS === "web") {
  injectWebFont();
}

export function LaoText({ style, ...props }: TextProps) {
  useEffect(() => {
    if (Platform.OS === "web") injectWebFont();
  }, []);

  if (Platform.OS === "web") {
    return (
      <RNText
        style={[style, { fontFamily: "'Noto Sans Lao', sans-serif" }]}
        {...props}
      />
    );
  }

  const flat = StyleSheet.flatten(style) || {};
  const weight = (flat.fontWeight as string) || "400";
  const fontFamily = NATIVE_FONT_MAP[weight] || "NotoSansLao-Regular";

  return (
    <RNText
      style={[style, { fontFamily }]}
      {...props}
    />
  );
}
