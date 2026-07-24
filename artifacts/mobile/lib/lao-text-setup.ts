import React from "react";
import { Text as RNText, Platform, StyleSheet } from "react-native";

/**
 * Global Noto Sans Lao font patch for the built-in React Native <Text>.
 *
 * Approach (defense-in-depth, in order of robustness):
 *   1. `Text.render` override — catches Text rendered via forwardRef
 *      (the standard path in modern RN). Maps fontWeight → variant.
 *   2. `React.createElement` override — last-resort intercept at the JSX
 *      layer. Catches ANY <Text> render, including in third-party libs
 *      that bypass forwardRef internals.
 *
 * `defaultProps` is intentionally omitted: React 19 ignores it for
 * function components, so it would be dead code with this RN version.
 *
 * Idempotent — guarded so repeated imports don't stack wrappers.
 */

// Names match what @expo-google-fonts/noto-sans-lao registers in expo-font
// (underscore notation: NotoSansLao_<weight><Name>).
const LAO_FONT_MAP: Record<string, string> = {
  "100": "NotoSansLao_400Regular",
  "200": "NotoSansLao_400Regular",
  "300": "NotoSansLao_400Regular",
  "400": "NotoSansLao_400Regular",
  normal: "NotoSansLao_400Regular",
  "500": "NotoSansLao_500Medium",
  "600": "NotoSansLao_600SemiBold",
  "700": "NotoSansLao_700Bold",
  "800": "NotoSansLao_700Bold",
  "900": "NotoSansLao_700Bold",
  bold: "NotoSansLao_700Bold",
};

function pickLaoFontFamily(weight: unknown): string {
  const key = weight == null ? "400" : String(weight);
  return LAO_FONT_MAP[key] || "NotoSansLao-Regular";
}

function getDefaultFontFamily(weight: unknown): string {
  return Platform.OS === "web"
    ? "'Noto Sans Lao', sans-serif"
    : pickLaoFontFamily(weight);
}

const TextAny = RNText as any;

// 1) Render override — for forwardRef-based Text impls.
if (!TextAny.__laoRenderPatched) {
  const originalRender = TextAny.render;
  if (typeof originalRender === "function") {
    TextAny.__laoRenderPatched = true;
    TextAny.render = function patchedTextRender(props: any, ref: any) {
      const flat = StyleSheet.flatten(props?.style) || {};
      const callerFF = flat.fontFamily;
      const isOurFamily =
        typeof callerFF === "string" &&
        (callerFF.startsWith("NotoSansLao_") || callerFF.includes("Noto Sans Lao"));

      if (callerFF && !isOurFamily) {
        return originalRender.call(this, props, ref);
      }

      const fontFamily = getDefaultFontFamily(flat.fontWeight);
      return originalRender.call(
        this,
        { ...props, style: [props?.style, { fontFamily }] },
        ref,
      );
    };
    if (__DEV__) {
      // eslint-disable-next-line no-console
      console.log("[lao-text-setup] Text.render override applied");
    }
  } else if (__DEV__) {
    // eslint-disable-next-line no-console
    console.warn(
      "[lao-text-setup] Text.render not found — falling back to createElement intercept",
    );
  }
}

// 2) React.createElement intercept — catches every <Text> JSX usage at the
//    React level. Runs once globally and is the most reliable path when
//    RN's internal Text impl changes shape across versions.
const ReactAny = React as any;
if (!ReactAny.__laoCreateElementPatched) {
  ReactAny.__laoCreateElementPatched = true;
  const originalCreateElement = ReactAny.createElement;

  ReactAny.createElement = function patchedCreateElement(
    type: any,
    props: any,
    ...children: any[]
  ) {
    // Bail fast for non-Text elements.
    if (type !== RNText) {
      return originalCreateElement.call(this, type, props, ...children);
    }

    const flat = StyleSheet.flatten(props?.style) || {};
    const callerFF = flat.fontFamily;
    const isOurFamily =
      typeof callerFF === "string" &&
      (callerFF.startsWith("NotoSansLao-") || callerFF.includes("Noto Sans Lao"));

    if (callerFF && !isOurFamily) {
      return originalCreateElement.call(this, type, props, ...children);
    }

    const fontFamily = getDefaultFontFamily(flat.fontWeight);
    const nextProps = {
      ...props,
      style: [props?.style, { fontFamily }],
    };
    return originalCreateElement.call(this, type, nextProps, ...children);
  };

  if (__DEV__) {
    // eslint-disable-next-line no-console
    console.log("[lao-text-setup] React.createElement Text intercept applied");
  }
}

export {};
